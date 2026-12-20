const { Plugin, PluginSettingTab, Setting, MarkdownRenderChild, debounce, parseYaml } = require("obsidian");

const SVG_NS = "http://www.w3.org/2000/svg";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DEFAULT_COLORS = { default: ["#c6e48b", "#7bc96f", "#49af5d", "#2e8840", "#196127"] };

const DEFAULT_SETTINGS = {
  zoomPadding: 0,
  zoomGap: 3,
  showToday: true,
  showSummary: true,
  noLook: "blank",
  colours: [...DEFAULT_COLORS.default],
  ringThickness: 100,
  startPosition: "top",
  layout: "single",
  highlightStreaks: false,
  shadeWeekends: false,
  goalEnabled: false,
  goalDaysPerWeek: 5,
  clickToOpenNote: false,
  styledTooltip: false,
};
// Current plugin settings; a calendar's own data options take priority over these.
let settings = { ...DEFAULT_SETTINGS };
// The Obsidian app, set when the plugin loads, for features that open notes.
let appRef = null;
// A calendar's own option if it set one, otherwise the plugin setting.
const opt = (data, key) => data[key] ?? settings[key];
// The default colour ramp: the colours setting if it is a non-empty list, otherwise the built-in ramp.
const defaultRamp = () => (Array.isArray(settings.colours) && settings.colours.length ? settings.colours : DEFAULT_COLORS.default);
// Angle of the first day of the year (radians; 0 is the right, angles run clockwise).
const START_ANGLES = { top: -Math.PI / 2, right: 0, bottom: Math.PI / 2, left: Math.PI };

const SIZE = 520;
const CENTRE = SIZE / 2;
const R_OUTER = 205;
// Width of the ring band at the default thickness (100 percent). The outer radius stays fixed.
const BAND_WIDTH = 80;
const R_LABEL = R_OUTER + 20;
const GAP = 0.004; // radians trimmed from each side of a slice

const el = (name, attrs = {}) => {
  const node = activeDocument.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
};

const point = (radius, angle) => [CENTRE + radius * Math.cos(angle), CENTRE + radius * Math.sin(angle)];

const slicePath = (a0, a1, rOuter, rInner) => {
  const [ox0, oy0] = point(rOuter, a0);
  const [ox1, oy1] = point(rOuter, a1);
  const [ix1, iy1] = point(rInner, a1);
  const [ix0, iy0] = point(rInner, a0);
  return `M${ox0} ${oy0}A${rOuter} ${rOuter} 0 0 1 ${ox1} ${oy1}L${ix1} ${iy1}A${rInner} ${rInner} 0 0 0 ${ix0} ${iy0}Z`;
};

const TRUE_WORDS = new Set(["true", "yes", "y", "1", "x", "✓"]);
const FALSE_WORDS = new Set(["", "false", "no", "n", "0"]);

/**
 * Turns a raw entry into one that pickColour can draw, according to the ring's type, or null to leave the day empty.
 *   "colour" (default): the entry already carries color/intensity.
 *   "boolean": `value` is yes/true/1 (drawn) or no/false/0/blank (left empty). An explicit `color` still applies,
 *              so statuses such as "sick" or "recovery" can have their own colour.
 *   "number":  `value` becomes the intensity, scaled by intensityScaleEnd.
 * In every type a value of 0 counts as a recorded "no": still drawn, but not counted as an active day.
 * With `aim: "no"` on a boolean ring a "no" is drawn in the ring colour and a "yes" in the `slip` colour.
 */
const resolveEntry = (entry, type, aim = "yes") => {
  if (type === "boolean") {
    if (entry.color !== undefined) return entry;
    const word = String(entry.value ?? true).trim().toLowerCase();
    // A kind set by the block parser wins; otherwise the words decide. A blank value is an unrecorded day.
    const isNo = entry.kind !== undefined ? entry.kind === "no" : FALSE_WORDS.has(word) && word !== "";
    const isYes = entry.kind !== undefined ? entry.kind === "yes" : TRUE_WORDS.has(word);
    if (aim === "no") {
      // An avoided habit: a recorded "no" is the good day, drawn in the ring colour; a "yes" is a slip, drawn in `slip`.
      if (isNo) return { ...entry, kind: "no" };
      return isYes ? { ...entry, color: "slip", kind: "yes" } : null;
    }
    if (isNo) return { ...entry, kind: "no", blank: true }; // recorded, but drawn blank
    return isYes ? entry : null;
  }
  if (type === "number") {
    const intensity = Number(entry.value ?? entry.intensity);
    return Number.isFinite(intensity) ? { ...entry, intensity, kind: entry.kind ?? (intensity === 0 ? "no" : undefined) } : null;
  }
  // Ready-made colours: a value (or intensity) of 0 is a recorded "no", so it isn't counted as an active day.
  const amount = entry.value ?? entry.intensity;
  return entry.kind === undefined && amount !== undefined && amount !== null && amount !== "" && Number(amount) === 0 ? { ...entry, kind: "no" } : entry;
};

// The colour of a slip (a recorded yes) on an `aim: no` boolean ring, unless the ring sets `slipColour`.
const SLIP_COLOUR = "hsl(0, 55%, 55%)";
const DEFAULT_LABELS = { yes: "yes days", no: "no days", recorded: "days logged" };

const dayOfYear = (year, month, day) => Math.round((Date.UTC(year, month, day) - Date.UTC(year, 0, 1)) / 86400000);

// Overlay helpers (streaks, weekend shading, goal arcs). Day indexes count from 0 on 1 January.
const isoOfDay = (year, index) => new Date(Date.UTC(year, 0, 1 + index)).toISOString().slice(0, 10);
const isActiveEntry = (entry) => Boolean(entry) && entry.kind !== "no" && !entry.blank;

/** `aim` as "yes" (build a habit, the default) or "no" (avoid one), or null if it is neither. */
const aimOf = (raw) => {
  if (raw === undefined || raw === null || raw === "") return "yes";
  const word = String(raw).trim().toLowerCase();
  return word === "yes" || word === "true" ? "yes" : word === "no" || word === "false" ? "no" : null;
};

/**
 * The good days of a ring, for streaks and the weekly goal. An `aim: yes` ring's good days are its active days. An
 * `aim: no` ring's good days are the days recorded as no or 0. Status days (sick, recovery) and days with nothing
 * recorded are never good days.
 */
const goodDay = (ring) => {
  if (ring.aim === "no") return (e) => Boolean(e) && e.kind === "no";
  // A status such as "sick" is recorded but is not a day of the habit. On a yes/no ring a coloured entry is a status.
  return (e) => isActiveEntry(e) && e.kind !== "status" && !(ring.type === "boolean" && e.color !== undefined);
};
/** The days an `aim: no` ring is trying to avoid: recorded yes, or a non-zero number. Statuses are neither good nor bad. */
const badDay = (ring) => (e) => Boolean(e) && (e.kind === undefined || e.kind === "yes") && !e.blank && !(ring.type === "boolean" && e.color !== undefined && e.color !== "slip");

/** Streaks over the whole year for one ring: the longest run of active days, and the run ending today (or yesterday if today is unrecorded). */
const streakInfo = (byDate, year, daysInYear, today, counted = isActiveEntry) => {
  let best = 0;
  let bestStart = 0;
  let run = 0;
  for (let d = 0; d < daysInYear; d++) {
    run = counted(byDate.get(isoOfDay(year, d))) ? run + 1 : 0;
    if (run > best) {
      best = run;
      bestStart = d - run + 1;
    }
  }
  let current = 0;
  if (today.slice(0, 4) === String(year)) {
    let d = dayOfYear(year, Number(today.slice(5, 7)) - 1, Number(today.slice(8, 10)));
    if (!byDate.has(isoOfDay(year, d))) d--;
    while (d >= 0 && counted(byDate.get(isoOfDay(year, d)))) {
      current++;
      d--;
    }
  }
  return { best, bestStart, current };
};

/** An arc (stroke only) round the circle at one radius. */
const arcPath = (a0, a1, radius) => {
  const [x0, y0] = point(radius, a0);
  const [x1, y1] = point(radius, a1);
  return `M${x0} ${y0}A${radius} ${radius} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1} ${y1}`;
};

const numberOrNaN = (value) => (value === undefined || value === null || value === "" ? NaN : Number(value));
/** Days per week an `aim: yes` ring aims for at least: its own `goal` if it has one, otherwise the plugin setting. */
const goalTarget = (ring, data) => {
  const own = numberOrNaN(ring.goal);
  return Number.isFinite(own) ? own : Number(opt(data, "goalDaysPerWeek"));
};
/** Most slips a week an `aim: no` ring allows, or null when it sets no `limit` (then it gets no goal arcs). */
const limitOf = (ring) => {
  const own = numberOrNaN(ring.limit);
  return Number.isFinite(own) ? own : null;
};

const pickColour = (entry, colors, scaleEnd) => {
  const ramp = colors[entry.color ?? "default"] ?? colors.default ?? defaultRamp();
  if (ramp.length === 1 || entry.intensity === undefined || entry.intensity === null) return ramp[ramp.length === 1 ? 0 : ramp.length - 1];
  const intensity = Number(entry.intensity);
  if (!Number.isFinite(intensity)) return ramp[ramp.length - 1];
  const index = Math.ceil((ramp.length * intensity) / (scaleEnd || ramp.length)) - 1;
  return ramp[Math.max(0, Math.min(ramp.length - 1, index))];
};

// The zoomed month of each container, so redrawing a calendar in place doesn't reset it.
const zoomMemory = new WeakMap();

/** Adds the tooltip text or data attributes and the click-to-open attributes to a day's slice. */
function tagSlice(path, iso, ring, entry, styledTip, clickOpen, openByDate) {
  const text = entry && entry.content !== undefined ? entry.content : null;
  if (styledTip) {
    path.setAttribute("data-date", iso);
    path.setAttribute("data-ring", ring.name ?? "");
    path.setAttribute("data-text", text ?? "");
  } else {
    const title = el("title");
    title.textContent = ring.name ? `${iso} · ${ring.name}${text !== null ? `: ${text}` : ""}` : text !== null ? `${iso}: ${text}` : iso;
    path.appendChild(title);
  }
  if (clickOpen && entry && !entry.blank) {
    if (entry.path) {
      path.setAttribute("data-path", entry.path);
      path.classList.add("ry-openable");
    } else if (openByDate) {
      // No path known (a DataviewJS chart): the click looks for a note whose name starts with this date.
      path.setAttribute("data-date", iso);
      path.classList.add("ry-openable");
    }
  }
}

const WEEKDAY_WORDS = "mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun|monday|tuesday|wednesday|thursday|friday|saturday|sunday";

/**
 * The note for a date when a chart gives no paths: a note named exactly the date, or the date followed by a weekday
 * (2026-05-01-Fri, "2026-05-01 Friday"). Other notes that merely start with the date, such as "2026-08-22 - Moon", are
 * not daily notes, so they are never opened.
 */
function noteForDate(date) {
  const files = appRef.vault.getMarkdownFiles();
  const weekday = new RegExp(`^${date}[-_ ]+(${WEEKDAY_WORDS})$`, "i");
  return files.find((f) => f.basename === date) ?? files.find((f) => weekday.test(f.basename));
}

// The styled tooltip of each wrapper, kept on the page body so no ancestor of the chart can clip or offset it.
const tooltipOf = new WeakMap();

/** Adds the delegated styled-tooltip and click-to-open listeners to a chart's svg, once it is in the wrapper. */
function clearTooltips(container) {
  for (const tip of tooltipOf.get(container) ?? []) tip.remove();
  tooltipOf.delete(container);
}

function attachSvgListeners(wrapper, svg, styledTip, clickOpen) {
  if (styledTip) {
    const doc = wrapper.ownerDocument;
    const tip = doc.createElement("div");
    tip.className = "ry-tooltip";
    tip.addClass("ry-hidden");
    doc.body.appendChild(tip);
    const container = wrapper.parentElement;
    tooltipOf.set(container, [...(tooltipOf.get(container) ?? []), tip]);
    const showTip = (event) => {
      if (!wrapper.isConnected) { tip.remove(); return; }
      const slice = event.target.closest && event.target.closest("path");
      if (!slice || !slice.hasAttribute("data-date")) { tip.addClass("ry-hidden"); return; }
      const ring = slice.getAttribute("data-ring");
      const text = slice.getAttribute("data-text");
      tip.textContent = "";
      tip.appendChild(doc.createTextNode(slice.getAttribute("data-date")));
      if (ring || text) {
        tip.appendChild(doc.createElement("br"));
        tip.appendChild(doc.createTextNode(ring ? `${ring}${text ? `: ${text}` : ""}` : text));
      }
      tip.removeClass("ry-hidden");
      const margin = 8;
      const w = tip.offsetWidth;
      const h = tip.offsetHeight;
      const vw = doc.defaultView.innerWidth;
      const vh = doc.defaultView.innerHeight;
      let x = event.clientX + 12;
      let y = event.clientY + 12;
      if (x + w + margin > vw) x = event.clientX - w - 12;
      if (y + h + margin > vh) y = event.clientY - h - 12;
      tip.setCssProps({ left: `${Math.max(margin, x)}px`, top: `${Math.max(margin, y)}px` });
    };
    svg.addEventListener("pointerover", showTip);
    svg.addEventListener("pointermove", showTip);
    svg.addEventListener("pointerleave", () => tip.addClass("ry-hidden"));
  }
  if (clickOpen) {
    svg.addEventListener("click", (event) => {
      const slice = event.target.closest && event.target.closest("path");
      if (!slice || !appRef) return;
      const path = slice.getAttribute("data-path");
      const date = slice.getAttribute("data-date");
      const file = path ? appRef.vault.getAbstractFileByPath(path) : slice.classList.contains("ry-openable") && date ? noteForDate(date) : null;
      if (file) appRef.workspace.getLeaf("tab").openFile(file);
    });
  }
}

// Months layout: 140 units of band for twelve rings (about 10 units each at 100 percent), and never less than this inner radius.
const MONTHS_BAND = 140;
const MONTHS_MIN_INNER = 50;
const MONTHS_RING_GAP = 1.5;
// Empty slots at the end of every ring, just before the start angle, that hold the ring's month label.
const MONTHS_LABEL_SLOTS = 2;

/**
 * Draws the months layout into the wrapper: one ring per month, January outside, each month's days spread round the
 * full circle from the start angle so day 1 of every month sits on the same radial line. A block with several rings
 * gets one such chart per ring. Streaks, weekend shading, goal arcs and zoom are not part of this layout.
 */
function drawMonthsLayout(wrapper, data, ring, ringCount, year, yearStart, thicknessPct) {
  const rInner = Math.max(MONTHS_MIN_INNER, R_OUTER - (MONTHS_BAND * thicknessPct) / 100);
  const thickness = (R_OUTER - rInner - MONTHS_RING_GAP * 11) / 12;
  const styledTip = opt(data, "styledTooltip") === true;
  const clickOpen = opt(data, "clickToOpenNote") === true;
  const svg = el("svg", { viewBox: `0 0 ${SIZE} ${SIZE}`, role: "img", "aria-label": `${year} radial calendar` });
  const today = new Date().toLocaleDateString("en-CA");
  const tally = { yes: 0, no: 0, active: 0, recorded: 0, unrecorded: 0 };
  let todayDot = null;

  for (let m = 0; m < 12; m++) {
    const days = new Date(Date.UTC(year, m + 1, 0)).getUTCDate();
    const step = (Math.PI * 2) / (days + MONTHS_LABEL_SLOTS);
    const rOuter = R_OUTER - m * (thickness + MONTHS_RING_GAP);
    const rIn = rOuter - thickness;
    for (let d = 1; d <= days; d++) {
      const iso = new Date(Date.UTC(year, m, d)).toISOString().slice(0, 10);
      const entry = ring.byDate.get(iso);
      const a0 = yearStart + (d - 1) * step + GAP;
      const a1 = yearStart + d * step - GAP;
      const path = el("path", { d: slicePath(a0, a1, rOuter, rIn), class: entry && !entry.blank ? "ry-slice" : "ry-empty" });
      if (entry) {
        tally.recorded++;
        if (entry.kind === "no") tally.no++;
        else {
          tally.active++;
          if (entry.kind === undefined || entry.kind === "yes") tally.yes++;
        }
      } else if (iso <= today) tally.unrecorded++;
      if (entry && !entry.blank) path.setAttribute("fill", pickColour(entry, ring.colors, ring.scaleEnd));
      tagSlice(path, iso, ring, entry, styledTip, clickOpen, data.pathsKnown !== true);
      svg.appendChild(path);
      // Today's dot sits at the middle of the slice (the only place that cannot touch the next ring), small enough to stay inside it.
      if (iso === today && opt(data, "showToday") !== false) {
        const [dx, dy] = point((rOuter + rIn) / 2, yearStart + (d - 0.5) * step);
        todayDot = el("circle", { cx: dx, cy: dy, r: Math.min(3, thickness / 3), class: "ry-today ry-today-ring" });
      }
    }
    // The label goes in the empty wedge before the start angle, so it never overlaps a slice, and is turned to run along the arc.
    const mid = yearStart - (MONTHS_LABEL_SLOTS / 2) * step;
    const [lx, ly] = point((rOuter + rIn) / 2, mid);
    let deg = (((mid * 180) / Math.PI + 90) % 360 + 360) % 360;
    if (deg > 90 && deg < 270) deg += 180;
    const label = el("text", { x: lx, y: ly, class: "ry-ringlabel", transform: `rotate(${deg} ${lx} ${ly})` });
    label.textContent = MONTHS[m];
    svg.appendChild(label);
  }
  if (todayDot) svg.appendChild(todayDot);

  // The centre is a circle of radius rInner (50 to 65 units). The year shrinks with it, and the summary line is
  // shrunk (to 9 units) and then dropped if its estimated corners would poke outside the circle, so it never overlaps a ring.
  const fit = rInner - 3;
  const yearSize = fit >= 60 ? 26 : 20;
  const heading = el("text", { x: CENTRE, y: CENTRE - 2, class: "ry-year", style: `font-size:${yearSize}px` });
  heading.textContent = String(year);
  svg.appendChild(heading);
  if (ringCount > 1 && ring.name) {
    // With several rings each gets its own chart, so name it above the circle.
    const title = el("text", { x: CENTRE, y: 22, class: "ry-year", style: "font-size:18px" });
    title.textContent = ring.name;
    svg.appendChild(title);
  }
  if (opt(data, "showSummary") !== false) {
    let text;
    if (ring.count) text = `${tally[ring.count]} ${ring.label ?? DEFAULT_LABELS[ring.count]}`;
    else text = ringCount > 1 && ring.name ? `${ring.name}: ${tally.active} days` : `${tally.active} days logged`;
    if (ring.showUnrecorded) text += ` · ${tally.unrecorded} unrecorded`;
    for (let size = 12; size >= 9; size--) {
      const halfWidth = (text.length * size * 0.55) / 2;
      const bottom = 4 + size; // text baseline below the centre, a close bound for the glyph bottoms
      if (Math.hypot(halfWidth, bottom) <= fit) {
        const sub = el("text", { x: CENTRE, y: CENTRE + 4 + size, class: "ry-sub", style: `font-size:${size}px` });
        sub.textContent = text;
        svg.appendChild(sub);
        break;
      }
    }
  }
  wrapper.appendChild(svg);
  attachSvgListeners(wrapper, svg, styledTip, clickOpen);
}

/**
 * renderRadialYear(container, data)
 * data: { year, entries: [{ date: "YYYY-MM-DD", color?, intensity?, value?, content? }],
 *         colors?: { name: [css colours] }, intensityScaleEnd?, showToday?, showSummary?, zoomPadding?, zoomGap?,
 *         rings?: [{ name?, type?: "colour" | "boolean" | "number", entries, colors?, intensityScaleEnd?,
 *                    count?: "yes" | "no" | "recorded", label?, showUnrecorded?, aim?: "yes" | "no", goal?, limit?, slipColour? }] }
 * An entry may carry kind: "yes" | "no" | "status", which `count` uses (no kind counts as "yes").
 * The single-ring shape is the same as Heatmap Calendar's renderHeatmapCalendar. With `rings`, each ring is drawn
 * as a concentric ring, the first on the outside, and the top-level entries are ignored.
 */
function renderRadialYear(container, data) {
  const year = Number(data.year) || new Date().getFullYear();
  const yearStart = START_ANGLES[opt(data, "startPosition")] ?? START_ANGLES.top;
  // Ring thickness as a percentage of the default, clamped to 50 to 150. Non-numbers use the default.
  const rawThickness = opt(data, "ringThickness");
  const thicknessNumber = rawThickness === "" || rawThickness === null ? NaN : Number(rawThickness);
  const thicknessPct = Number.isFinite(thicknessNumber) ? Math.min(150, Math.max(50, thicknessNumber)) : DEFAULT_SETTINGS.ringThickness;
  const rInner = R_OUTER - (BAND_WIDTH * thicknessPct) / 100;
  const daysInYear = dayOfYear(year, 12, 1);
  const padding = Math.max(0, Math.floor(Number(opt(data, "zoomPadding"))) || 0);
  const zoomGap = Math.max(0, Math.floor(Number(opt(data, "zoomGap"))) || 0);

  const rings = (Array.isArray(data.rings) && data.rings.length ? data.rings : [data]).map((ring) => {
    const aim = aimOf(ring.aim) ?? "yes";
    const byDate = new Map();
    for (const raw of ring.entries ?? []) {
      const entry = raw && raw.date ? resolveEntry(raw, ring.type, aim) : null;
      if (entry) byDate.set(String(entry.date).slice(0, 10), entry);
    }
    return {
      name: ring.name,
      byDate,
      colors: {
        ...DEFAULT_COLORS, default: defaultRamp(),
        ...(aim === "no" ? { slip: [ring.slipColour ?? SLIP_COLOUR] } : {}),
        ...(data.colors ?? {}), ...(ring === data ? {} : ring.colors ?? {}),
      },
      scaleEnd: ring.intensityScaleEnd ?? data.intensityScaleEnd,
      // An avoided habit counts its no days in the centre unless the ring says otherwise.
      count: ring.count ?? (aim === "no" && ring.label === undefined ? "no" : undefined),
      label: ring.label,
      showUnrecorded: ring.showUnrecorded,
      aim,
      type: ring.type,
      goal: ring.goal,
      limit: ring.limit,
    };
  });
  // The rings share the band between rInner and R_OUTER, with a small gap between them.
  const RING_GAP = 4;
  const thickness = (R_OUTER - rInner - RING_GAP * (rings.length - 1)) / rings.length;

  clearTooltips(container);
  container.replaceChildren();
  const wrapper = container.ownerDocument.createElement("div");
  wrapper.className = "radial-year";
  wrapper.tabIndex = -1;
  container.appendChild(wrapper);

  // The months layout draws one chart per ring, side by side (or stacked when narrow).
  if (opt(data, "layout") === "months") {
    if (rings.length > 1) wrapper.classList.add("ry-multi");
    for (const ring of rings) drawMonthsLayout(wrapper, data, ring, rings.length, year, yearStart, thicknessPct);
    return;
  }

  let zoomed = zoomMemory.get(container) ?? null; // month index (0-11) while zoomed, otherwise null

  const setZoom = (month) => {
    zoomed = month;
    zoomMemory.set(container, month);
    draw();
    wrapper.focus({ preventScroll: true });
  };
  wrapper.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && zoomed !== null) setZoom(null);
  });

  function draw() {
    // The days drawn: the whole year, or the zoomed month (plus any padding) spread round the full circle.
    let first = 0;
    let count = daysInYear;
    let monthDays = daysInYear;
    if (zoomed !== null) {
      const monthStart = dayOfYear(year, zoomed, 1);
      const monthEnd = dayOfYear(year, zoomed + 1, 1);
      const before = Math.min(padding, monthStart, monthStart - dayOfYear(year, zoomed - 1, 1));
      const after = Math.min(padding, daysInYear - monthEnd, dayOfYear(year, zoomed + 2, 1) - monthEnd);
      first = monthStart - before;
      count = monthEnd - monthStart + before + after;
      monthDays = monthEnd - monthStart;
    }
    // Padded months leave an empty gap (centred at the top) where the last padding day meets the first,
    // so the two ends don't read as one continuous run.
    const gapSlots = count > monthDays ? zoomGap : 0;
    const step = (Math.PI * 2) / (count + gapSlots);
    const slot = (i) => i + gapSlots / 2;

    clearTooltips(container);
    wrapper.replaceChildren();
    const styledTip = opt(data, "styledTooltip") === true;
    const clickOpen = opt(data, "clickToOpenNote") === true;
    const label = zoomed === null ? `${year} radial calendar` : `${MONTHS[zoomed]} ${year} radial calendar`;
    const svg = el("svg", { viewBox: `0 0 ${SIZE} ${SIZE}`, role: "img", "aria-label": label });

    // Per ring: days by kind of entry (active is every recorded day except "no" and 0), and past days with nothing recorded.
    const tally = rings.map(() => ({ yes: 0, no: 0, active: 0, recorded: 0, unrecorded: 0 }));
    const today = new Date().toLocaleDateString("en-CA");
    const streaks = opt(data, "highlightStreaks") ? rings.map((ring) => streakInfo(ring.byDate, year, daysInYear, today, goodDay(ring))) : null;
    const shadeWeekends = Boolean(opt(data, "shadeWeekends"));
    const goalOn = Boolean(opt(data, "goalEnabled"));
    for (let i = 0; i < count; i++) {
      const date = new Date(Date.UTC(year, 0, 1 + first + i));
      const iso = date.toISOString().slice(0, 10);
      const a0 = yearStart + slot(i) * step + GAP;
      const a1 = yearStart + slot(i + 1) * step - GAP;
      const outside = zoomed !== null && date.getUTCMonth() !== zoomed;

      rings.forEach((ring, r) => {
        const entry = ring.byDate.get(iso);
        const rOuter = R_OUTER - r * (thickness + RING_GAP);
        const path = el("path", {
          d: slicePath(a0, a1, rOuter, rOuter - thickness),
          class: (entry && !entry.blank ? "ry-slice" : "ry-empty") + (outside ? " ry-pad" : ""),
        });
        if (!outside) {
          const t = tally[r];
          if (entry) {
            t.recorded++;
            if (entry.kind === "no") t.no++;
            else {
              t.active++;
              if (entry.kind === undefined || entry.kind === "yes") t.yes++;
            }
          } else if (iso <= today) t.unrecorded++;
        }
        if (entry && !entry.blank) {
          path.setAttribute("fill", pickColour(entry, ring.colors, ring.scaleEnd));
        }
        if (streaks && streaks[r].best > 0 && first + i >= streaks[r].bestStart && first + i < streaks[r].bestStart + streaks[r].best) {
          path.classList.add("ry-streak");
        }
        tagSlice(path, iso, ring, entry, styledTip, clickOpen, data.pathsKnown !== true);
        svg.appendChild(path);
      });

      // Weekend strip: 4 units wide at rInner-5..rInner-1, inside the ring band and outside the today dot (which reaches rInner-6).
      if (shadeWeekends && (date.getUTCDay() === 0 || date.getUTCDay() === 6)) {
        svg.appendChild(el("path", { d: slicePath(a0, a1, rInner - 1, rInner - 5), class: outside ? "ry-weekend ry-pad" : "ry-weekend" }));
      }
      // Goal arcs, drawn on each Sunday for a week that is fully visible, inside the year and over (Sunday before today).
      if (goalOn && date.getUTCDay() === 0 && i >= 6 && iso < today) {
        const weekStart = first + i - 6;
        const arcStart = yearStart + slot(i - 6) * step + GAP;
        rings.forEach((ring, r) => {
          let missed;
          if (ring.aim === "no") {
            const limit = limitOf(ring);
            if (limit === null) return;
            let slips = 0;
            for (let k = 0; k < 7; k++) if (badDay(ring)(ring.byDate.get(isoOfDay(year, weekStart + k)))) slips++;
            missed = slips > limit;
          } else {
            const target = goalTarget(ring, data);
            let good = 0;
            for (let k = 0; k < 7; k++) if (goodDay(ring)(ring.byDate.get(isoOfDay(year, weekStart + k)))) good++;
            missed = good < target;
          }
          if (!missed) return;
          // Ring 0 sits at R_OUTER+1 (not +2) so it stays clear of the month ticks, which start at R_OUTER+2; other rings use the gap above them.
          const radius = R_OUTER - r * (thickness + RING_GAP) + (r === 0 ? 1 : 2);
          svg.appendChild(el("path", { d: arcPath(arcStart, a1, radius), class: outside ? "ry-goal-miss ry-pad" : "ry-goal-miss" }));
        });
      }

      if (zoomed !== null) {
        const [nx, ny] = point(R_LABEL, yearStart + slot(i + 0.5) * step);
        const num = el("text", { x: nx, y: ny, class: outside ? "ry-day ry-pad" : "ry-day" });
        num.textContent = String(date.getUTCDate());
        svg.appendChild(num);
      }
    }

    if (zoomed === null) {
      for (let m = 0; m < 12; m++) {
        const monthFirst = dayOfYear(year, m, 1);
        const next = dayOfYear(year, m + 1, 1);
        const [tx0, ty0] = point(R_OUTER + 2, yearStart + monthFirst * step);
        const [tx1, ty1] = point(R_OUTER + 9, yearStart + monthFirst * step);
        svg.appendChild(el("line", { x1: tx0, y1: ty0, x2: tx1, y2: ty1, class: "ry-tick" }));

        const [lx, ly] = point(R_LABEL + 6, yearStart + ((monthFirst + next) / 2) * step);
        const text = el("text", { x: lx, y: ly, class: "ry-month ry-clickable" });
        text.textContent = MONTHS[m];
        text.addEventListener("click", () => setZoom(m));
        svg.appendChild(text);
      }
    }

    if (opt(data, "showToday") !== false) {
      const now = new Date();
      if (now.getFullYear() === year) {
        const i = dayOfYear(year, now.getMonth(), now.getDate()) - first;
        if (i >= 0 && i < count) {
          const [dx, dy] = point(rInner - 10, yearStart + slot(i + 0.5) * step);
          svg.appendChild(el("circle", { cx: dx, cy: dy, r: 4, class: "ry-today" }));
        }
      }
    }

    const heading = el("text", { x: CENTRE, y: CENTRE - 2, class: zoomed === null ? "ry-year" : "ry-year ry-clickable" });
    heading.textContent = zoomed === null ? String(year) : MONTHS[zoomed];
    svg.appendChild(heading);
    if (zoomed !== null) heading.addEventListener("click", () => setZoom(null));
    if (opt(data, "showSummary") !== false) {
      // One line per ring. With a `count`: "N label". Otherwise "N days logged", prefixed with the ring's name when there are several.
      rings.forEach((ring, r) => {
        const sub = el("text", { x: CENTRE, y: CENTRE + 20 + r * 16, class: "ry-sub" });
        const t = tally[r];
        if (ring.count) {
          sub.textContent = `${t[ring.count]} ${ring.label ?? DEFAULT_LABELS[ring.count]}`;
        } else {
          const total = zoomed === null ? `${t.active} days` : `${t.active} of ${monthDays} days`;
          sub.textContent = rings.length > 1 && ring.name ? `${ring.name}: ${total}` : `${total} logged`;
        }
        if (ring.showUnrecorded) sub.textContent += ` · ${t.unrecorded} unrecorded`;
        svg.appendChild(sub);
      });
    }

    if (streaks) {
      // Streak lines go below the summary lines (if shown), one per ring.
      const startRow = opt(data, "showSummary") !== false ? rings.length : 0;
      rings.forEach((ring, r) => {
        const offset = 20 + (startRow + r) * 16;
        if (offset > rInner - 14) return; // would run outside the inner circle
        const line = el("text", { x: CENTRE, y: CENTRE + offset, class: "ry-sub" });
        const text = `streak ${streaks[r].current}, best ${streaks[r].best}`;
        line.textContent = rings.length > 1 && ring.name ? `${ring.name}: ${text}` : text;
        svg.appendChild(line);
      });
    }

    wrapper.appendChild(svg);
    attachSvgListeners(wrapper, svg, styledTip, clickOpen);
  }

  draw();
}

// Named colours as [hue, saturation %, lightness %]. Gradients are mixed in HSL so green-orange-red stays bright.
const COLOUR_NAMES = {
  green: [102, 36, 48], orange: [30, 85, 72], red: [0, 66, 64], amber: [40, 85, 55], yellow: [50, 85, 62],
  blue: [212, 76, 60], teal: [175, 45, 45], purple: [270, 45, 60], grey: [210, 5, 62], gray: [210, 5, 62],
};

/** Reads a colour name, #hex or hsl() into [h, s, l], or null if it isn't one of those. */
const parseColour = (value) => {
  const text = String(value).trim().toLowerCase();
  if (COLOUR_NAMES[text]) return COLOUR_NAMES[text];
  const hsl = text.match(/^hsla?\(\s*([\d.]+)[\s,]+([\d.]+)%[\s,]+([\d.]+)%/);
  if (hsl) return [Number(hsl[1]), Number(hsl[2]), Number(hsl[3])];
  const hex = text.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
  if (!hex) return null;
  const digits = hex[1].length === 3 ? [...hex[1]].map((d) => d + d).join("") : hex[1];
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(digits.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l * 100];
  const d = max - min;
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s * 100, l * 100];
};
const hslCss = ([h, s, l]) => `hsl(${Math.round(h)}, ${Math.round(s)}%, ${Math.round(l)}%)`;
const colourOf = (value) => {
  const hsl = parseColour(value);
  return COLOUR_NAMES[String(value).trim().toLowerCase()] && hsl ? hslCss(hsl) : String(value);
};
const mixColour = (from, to, t) => {
  const turn = ((((to[0] - from[0]) % 360) + 540) % 360) - 180; // shortest way round the colour wheel
  return [(from[0] + turn * t + 360) % 360, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t];
};

/**
 * Turns a ring's `colours` into gradient stops [{ at, hsl }] spread over 0..max, or null if any colour can't be read
 * (the ring then falls back to stepping through the raw CSS colours). It can be a list, each item a colour or
 * { colour, at }, or a string such as "green-orange-red" or "#4c9be8".
 */
const gradientStops = (spec, max) => {
  const parts = Array.isArray(spec) ? spec : typeof spec === "string" && !parseColour(spec) ? spec.split("-") : [spec];
  const stops = parts.map((part, i) => {
    const given = typeof part === "object" && part !== null;
    const hsl = parseColour(given ? part.colour : part);
    const at = given && part.at !== undefined ? Number(part.at) : (i / Math.max(1, parts.length - 1)) * max;
    return hsl && Number.isFinite(at) ? { at, hsl } : null;
  });
  return stops.every(Boolean) ? stops : null;
};
const colourAt = (stops, value) => {
  if (value <= stops[0].at) return stops[0].hsl;
  for (let i = 1; i < stops.length; i++) {
    if (value <= stops[i].at) {
      const span = stops[i].at - stops[i - 1].at;
      return mixColour(stops[i - 1].hsl, stops[i].hsl, span ? (value - stops[i - 1].at) / span : 1);
    }
  }
  return stops[stops.length - 1].hsl;
};

const wordList = (value, fallback) => new Set((Array.isArray(value) ? value : value === undefined ? fallback : [value]).map((w) => String(w).trim().toLowerCase()));
const DEFAULT_YES = ["yes", "true", "y", "1", "x"];
const NO_LOOKS = ["blank", "darker", "desaturated", "both"];
const DEFAULT_NO = ["no", "false", "n", "0"];
const COUNT_ALIASES = { yes: "yes", no: "no", zero: "no", recorded: "recorded", any: "recorded" };

// Inline fields per note, keyed by path and reused until the note's modified time changes.
const inlineCache = new Map();
const LINE_FIELD = /^[ \t]*(?:[-*][ \t]+)?([^\s:[\]()][^:\n[\]()]*?)::[ \t]*(.*)$/gm;
const BRACKET_FIELD = /[[(]([^:\n[\]()]+?)::[ \t]*([^\])\n]*)[\])]/g;

/** Reads Dataview-style `Key:: value` fields (own line, `[key:: value]` or `(key:: value)`) from a note's text. */
async function inlineFields(app, file) {
  const cached = inlineCache.get(file.path);
  if (cached && cached.mtime === file.stat.mtime) return cached.fields;
  const text = (await app.vault.cachedRead(file)).replace(/^---\r?\n[\s\S]*?\r?\n---/, "").replace(/```[\s\S]*?```/g, "");
  const fields = {};
  for (const pattern of [LINE_FIELD, BRACKET_FIELD]) {
    for (const match of text.matchAll(pattern)) {
      const name = match[1].trim().toLowerCase();
      if (name && !(name in fields)) fields[name] = match[2].trim();
    }
  }
  inlineCache.set(file.path, { mtime: file.stat.mtime, fields });
  return fields;
}

/**
 * Turns the parsed YAML of a `radial-year` block into the data renderRadialYear expects, reading each daily
 * note's frontmatter or inline fields. The options are listed in the README.
 */
const sourceFolder = (config) => String(config.source ?? "").replace(/^\/+|\/+$/g, "");

async function blockToData(app, config) {
  const year = Number(config.year) || new Date().getFullYear();
  const folder = sourceFolder(config);
  const dateField = String(config.date ?? "filename");
  const candidates = [];
  for (const file of app.vault.getMarkdownFiles()) {
    if (folder && !file.path.startsWith(folder + "/")) continue;
    const frontmatter = app.metadataCache.getFileCache(file)?.frontmatter ?? {};
    const raw = dateField.toLowerCase() === "filename" ? file.basename : frontmatter[dateField];
    const date = String(raw ?? "").match(/^\d{4}-\d{2}-\d{2}/)?.[0];
    if (date && Number(date.slice(0, 4)) === year) candidates.push({ file, date, frontmatter });
  }
  // Fields by lower-cased name. Inline fields are read from the note text; frontmatter wins if both exist.
  const notes = await Promise.all(
    candidates.map(async ({ file, date, frontmatter }) => {
      const fields = { ...(await inlineFields(app, file)) };
      for (const [name, value] of Object.entries(frontmatter)) fields[name.toLowerCase()] = value;
      return { date, fields, path: file.path };
    })
  );

  const rings = (config.rings ?? []).map((def) => {
    const type = def.type === "number" ? "number" : "boolean";
    const key = String(def.field ?? def.name ?? "").toLowerCase();
    const yes = wordList(def.yes, DEFAULT_YES);
    const no = wordList(def.no, DEFAULT_NO);
    const words = Object.fromEntries(Object.entries(def.words ?? {}).map(([word, value]) => [word.toLowerCase(), value]));
    const statuses = new Set(Object.keys(def.statuses ?? {}).map((name) => name.toLowerCase()));
    // A `label` alone counts recorded days, or the no days on an avoided habit (so "dry days" counts dry days).
    const count = def.count !== undefined ? COUNT_ALIASES[String(def.count).toLowerCase()] : def.label !== undefined ? (aimOf(def.aim) === "no" ? "no" : "recorded") : undefined;
    const aim = aimOf(def.aim);
    if (!aim) throw new Error(`ring "${def.name ?? def.field}": aim must be yes or no`);
    if (aim === "no" && def.goal !== undefined) throw new Error(`ring "${def.name ?? def.field}": an aim: no ring uses limit (most slips a week), not goal`);
    if (aim === "yes" && def.limit !== undefined) throw new Error(`ring "${def.name ?? def.field}": limit needs aim: no; use goal for the least days a week`);
    if (def.count !== undefined && !count) throw new Error(`ring "${def.name ?? def.field}": count must be yes, no, zero, recorded or any`);

    // What each day holds: a status, a yes, a recorded no, or (for numbers) a value. Blank or unreadable stays unrecorded.
    const found = [];
    for (const { date, fields, path } of notes) {
      const value = fields[key];
      if (value === undefined || value === null || value === "") continue;
      const content = String(value).trim();
      const word = content.toLowerCase();
      if (statuses.has(word)) found.push({ path, date, kind: "status", word, content });
      else if (type === "number") {
        const number = Number(words[word] ?? value);
        if (Number.isFinite(number)) found.push({ path, date, kind: number === 0 ? "no" : "yes", number, content });
      } else if (yes.has(word)) found.push({ path, date, kind: "yes", content });
      else if (no.has(word)) found.push({ path, date, kind: "no", content });
    }

    const max = Number(def.max) || Math.max(1, ...found.map((f) => f.number ?? 0));
    const spec = def.colours ?? defaultRamp();
    const stops = gradientStops(spec, type === "number" ? max : 1);
    const colors = {};
    for (const [name, colour] of Object.entries(def.statuses ?? {})) colors[`status:${name.toLowerCase()}`] = [colourOf(colour)];
    // The "yes" colour is the end of the palette. A recorded "no" is left blank (like a missed day) unless noLook asks for
    // a darker and/or desaturated version of it, or noColour gives a colour outright.
    const yesHsl = stops ? stops[stops.length - 1].hsl : null;
    const look = String(def.noLook ?? settings.noLook);
    if (!NO_LOOKS.includes(look)) throw new Error(`ring "${def.name ?? def.field}": noLook must be ${NO_LOOKS.join(", ")}`);
    const blankNo = look === "blank" && def.noColour === undefined;
    const dim = { darker: [1, 0.5], desaturated: [0.35, 1], both: [0.35, 0.5] }[look] ?? [1, 1];
    const noColour = def.noColour !== undefined ? colourOf(def.noColour) : yesHsl ? hslCss([yesHsl[0], yesHsl[1] * dim[0], yesHsl[2] * dim[1]]) : "#555";
    colors.no = [noColour];
    if (stops) colors.default = [hslCss(yesHsl)];
    else colors.default = [].concat(spec).map(colourOf);

    const entries = found.map((f) => {
      const entry = entryOf(f);
      entry.path = f.path;
      return entry;
    });
    function entryOf(f) {
      if (f.kind === "status") return { date: f.date, color: `status:${f.word}`, content: f.content, kind: "status" };
      if (type === "number") {
        if (!stops) return { date: f.date, value: f.number, content: f.content, kind: f.kind };
        const clamped = Math.max(0, Math.min(max, f.number));
        colors[`value:${clamped}`] = [hslCss(colourAt(stops, clamped))];
        return { date: f.date, color: `value:${clamped}`, value: f.number, content: f.content, kind: f.kind };
      }
      // On an avoided habit the "no" days are the good ones: drawn in the ring colour, with a "yes" drawn as a slip.
      if (aim === "no") return { date: f.date, content: f.content, kind: f.kind };
      return f.kind === "yes" ? { date: f.date, value: true, content: f.content, kind: "yes" } : { date: f.date, color: "no", blank: blankNo, content: f.content, kind: "no" };
    }
    return {
      name: def.name, type, entries, colors, intensityScaleEnd: max, count, label: def.label,
      showUnrecorded: def.showUnrecorded === true, aim, goal: def.goal, limit: def.limit,
      slipColour: def.slipColour !== undefined ? colourOf(def.slipColour) : undefined,
    };
  });
  return {
    year, rings, pathsKnown: true, showToday: config.showToday, showSummary: config.showSummary, zoomPadding: config.zoomPadding, zoomGap: config.zoomGap,
    startPosition: config.startPosition, ringThickness: config.ringThickness, layout: config.layout,
    styledTooltip: config.styledTooltip, clickToOpenNote: config.clickToOpenNote, highlightStreaks: config.highlightStreaks,
    shadeWeekends: config.shadeWeekends, goalEnabled: config.goalEnabled, goalDaysPerWeek: config.goalDaysPerWeek,
  };
}

class RadialYearSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();
    containerEl.createEl("p", {
      text: "Defaults for every calendar. An option set in a calendar's own data overrides these. Changes apply the next time a note is rendered.",
      cls: "setting-item-description",
    });

    new Setting(containerEl)
      .setName("Zoom padding")
      .setDesc("Days of the neighbouring months to show, dimmed, either side of a month when you zoom into it. 0 shows the month only.")
      .addSlider((slider) =>
        slider
          .setLimits(0, 31, 1)
          .setValue(this.plugin.settings.zoomPadding)
          .setDynamicTooltip()
          .onChange((value) => this.plugin.updateSetting("zoomPadding", value))
      );

    new Setting(containerEl)
      .setName("Zoom gap")
      .setDesc("Empty segments left between the end of the padding after a month and the start of the padding before it, so they don't read as one run. Only applies when zoom padding is above 0.")
      .addSlider((slider) =>
        slider
          .setLimits(0, 10, 1)
          .setValue(this.plugin.settings.zoomGap)
          .setDynamicTooltip()
          .onChange((value) => this.plugin.updateSetting("zoomGap", value))
      );

    new Setting(containerEl)
      .setName("Show today")
      .setDesc("Mark today with a dot inside the ring.")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.showToday).onChange((value) => this.plugin.updateSetting("showToday", value))
      );

    new Setting(containerEl)
      .setName("Days recorded as \"no\"")
      .setDesc("How a day recorded as no looks on a yes/no ring in a radial-year block. Blank treats it like a missed day, which makes gaps easiest to see.")
      .addDropdown((dropdown) =>
        dropdown
          .addOptions({ blank: "Leave blank", darker: "Darker", desaturated: "Desaturated", both: "Darker and desaturated" })
          .setValue(this.plugin.settings.noLook)
          .onChange((value) => this.plugin.updateSetting("noLook", value))
      );

    new Setting(containerEl)
      .setName("Show summary")
      .setDesc("Show the number of days logged in the centre.")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.showSummary).onChange((value) => this.plugin.updateSetting("showSummary", value))
      );

    const plugin = this.plugin;
    const toggle = (name, desc, key) =>
      new Setting(containerEl)
        .setName(name)
        .setDesc(desc)
        .addToggle((t) => t.setValue(plugin.settings[key]).onChange((value) => plugin.updateSetting(key, value)));

    new Setting(containerEl).setName("Appearance").setHeading();

    new Setting(containerEl)
      .setName("Colour ramp")
      .setDesc("Default colours, from lightest to darkest.")
      .then((setting) => {
        plugin.settings.colours.forEach((colour, index) =>
          setting.addColorPicker((picker) =>
            picker.setValue(colour).onChange((value) => {
              const colours = [...plugin.settings.colours];
              colours[index] = value;
              plugin.updateSetting("colours", colours);
            })
          )
        );
      });

    new Setting(containerEl)
      .setName("Ring thickness")
      .setDesc("How thick the ring of slices is, as a percentage of the default.")
      .addSlider((slider) =>
        slider
          .setLimits(50, 150, 5)
          .setValue(plugin.settings.ringThickness)
          .setDynamicTooltip()
          .onChange((value) => plugin.updateSetting("ringThickness", value))
      );

    new Setting(containerEl)
      .setName("Start position")
      .setDesc("Where the first day of the year sits on the circle.")
      .addDropdown((dropdown) =>
        dropdown
          .addOptions({ top: "Top", right: "Right", bottom: "Bottom", left: "Left" })
          .setValue(plugin.settings.startPosition)
          .onChange((value) => plugin.updateSetting("startPosition", value))
      );

    new Setting(containerEl)
      .setName("Layout")
      .setDesc("One ring for the whole year, or a ring for each month.")
      .addDropdown((dropdown) =>
        dropdown
          .addOptions({ single: "Single ring", months: "Ring per month" })
          .setValue(plugin.settings.layout)
          .onChange((value) => plugin.updateSetting("layout", value))
      );

    new Setting(containerEl).setName("Interaction").setHeading();
    toggle("Styled tooltip", "Replace the browser's hover tooltip with a styled one that appears instantly.", "styledTooltip");
    toggle("Click a day to open its note", "Open the matching daily note when you click a slice.", "clickToOpenNote");

    new Setting(containerEl).setName("Highlights").setHeading();
    toggle("Highlight streaks", "Highlight runs of consecutive logged days, and show the longest and current run in the centre.", "highlightStreaks");
    toggle("Shade weekends", "Faint shading behind weekend days to show weekly patterns.", "shadeWeekends");
    toggle("Goal arcs", "Mark periods that miss a target you set.", "goalEnabled");
    new Setting(containerEl)
      .setName("Goal: days per week")
      .setDesc("The least days a week a yes ring should reach. Rings that avoid something use their own limit instead.")
      .addSlider((slider) =>
        slider
          .setLimits(1, 7, 1)
          .setValue(plugin.settings.goalDaysPerWeek)
          .setDynamicTooltip()
          .onChange((value) => plugin.updateSetting("goalDaysPerWeek", value))
      );
  }
}

module.exports = class RadialYearCalendar extends Plugin {
  async onload() {
    const saved = (await this.loadData()) ?? {};
    this.settings = { ...DEFAULT_SETTINGS, ...saved };
    // Before settings version 1 the ring thickness slider did nothing and defaulted to 80; 100 is now the default look.
    if (!saved.settingsVersion) {
      if (this.settings.ringThickness === 80) this.settings.ringThickness = 100;
      this.settings.settingsVersion = 1;
      await this.saveData(this.settings);
    }
    settings = this.settings;
    appRef = this.app;
    this.addSettingTab(new RadialYearSettingTab(this.app, this));
    // Deliberate global: DataviewJS blocks call renderRadialYear directly (see the README).
    window.renderRadialYear = renderRadialYear;
    this.registerMarkdownCodeBlockProcessor("radial-year", async (source, el, ctx) => {
      const showError = (error) => {
        el.empty();
        el.createEl("pre", { text: `radial-year: ${error.message}` });
      };
      let config;
      try {
        config = parseYaml(source) ?? {};
        if (!Array.isArray(config.rings) || !config.rings.length) throw new Error("add at least one entry under `rings:`");
      } catch (error) {
        return showError(error);
      }

      let latest = 0; // only the newest draw is shown, in case an older one finishes late
      let alive = true;
      const draw = async () => {
        const run = ++latest;
        try {
          const data = await blockToData(this.app, config);
          if (run === latest && alive) renderRadialYear(el, data);
        } catch (error) {
          if (run === latest && alive) showError(error);
        }
      };
      await draw();

      // Redraw when a note in the source folder changes, once typing has paused. The child removes the listeners
      // when Obsidian unloads the block.
      const folder = sourceFolder(config);
      const inSource = (path) => path.endsWith(".md") && (!folder || path.startsWith(folder + "/"));
      const refresh = debounce(draw, 500, true);
      const child = new MarkdownRenderChild(el);
      child.onunload = () => {
        alive = false;
      };
      child.registerEvent(this.app.metadataCache.on("changed", (file) => inSource(file.path) && refresh()));
      child.registerEvent(this.app.vault.on("delete", (file) => inSource(file.path) && refresh()));
      child.registerEvent(this.app.vault.on("rename", (file, oldPath) => (inSource(file.path) || inSource(oldPath)) && refresh()));
      ctx.addChild(child);
    });
  }
  async updateSetting(key, value) {
    this.settings[key] = value;
    await this.saveData(this.settings);
  }
  onunload() {
    appRef = null;
    delete window.renderRadialYear;
  }
};
