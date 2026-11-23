const { Plugin, PluginSettingTab, Setting } = require("obsidian");

const SVG_NS = "http://www.w3.org/2000/svg";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DEFAULT_COLORS = { default: ["#c6e48b", "#7bc96f", "#49af5d", "#2e8840", "#196127"] };

const DEFAULT_SETTINGS = {
  zoomPadding: 0,
  zoomGap: 3,
  showToday: true,
  showSummary: true,
  // Planned features: these are stored but not used yet.
  colours: [...DEFAULT_COLORS.default],
  ringThickness: 80,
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

const SIZE = 520;
const CENTRE = SIZE / 2;
const R_OUTER = 205;
const R_INNER = 125;
const R_LABEL = R_OUTER + 20;
const GAP = 0.004; // radians trimmed from each side of a slice

const el = (name, attrs = {}) => {
  const node = document.createElementNS(SVG_NS, name);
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
 */
const resolveEntry = (entry, type) => {
  if (type === "boolean") {
    if (entry.color !== undefined) return entry;
    const word = String(entry.value ?? true).trim().toLowerCase();
    if (FALSE_WORDS.has(word)) return null;
    return TRUE_WORDS.has(word) ? entry : null;
  }
  if (type === "number") {
    const intensity = Number(entry.value ?? entry.intensity);
    return Number.isFinite(intensity) ? { ...entry, intensity } : null;
  }
  return entry;
};

const dayOfYear = (year, month, day) => Math.round((Date.UTC(year, month, day) - Date.UTC(year, 0, 1)) / 86400000);

const pickColour = (entry, colors, scaleEnd) => {
  const ramp = colors[entry.color ?? "default"] ?? colors.default ?? DEFAULT_COLORS.default;
  if (ramp.length === 1 || entry.intensity === undefined || entry.intensity === null) return ramp[ramp.length === 1 ? 0 : ramp.length - 1];
  const intensity = Number(entry.intensity);
  if (!Number.isFinite(intensity)) return ramp[ramp.length - 1];
  const index = Math.ceil((ramp.length * intensity) / (scaleEnd || ramp.length)) - 1;
  return ramp[Math.max(0, Math.min(ramp.length - 1, index))];
};

/**
 * renderRadialYear(container, data)
 * data: { year, entries: [{ date: "YYYY-MM-DD", color?, intensity?, value?, content? }],
 *         colors?: { name: [css colours] }, intensityScaleEnd?, showToday?, showSummary?, zoomPadding?, zoomGap?,
 *         rings?: [{ name?, type?: "colour" | "boolean" | "number", entries, colors?, intensityScaleEnd? }] }
 * The single-ring shape is the same as Heatmap Calendar's renderHeatmapCalendar. With `rings`, each ring is drawn
 * as a concentric ring, the first on the outside, and the top-level entries are ignored.
 */
function renderRadialYear(container, data) {
  const year = Number(data.year) || new Date().getFullYear();
  const yearStart = -Math.PI / 2;
  const daysInYear = dayOfYear(year, 12, 1);
  const padding = Math.max(0, Math.floor(Number(data.zoomPadding ?? settings.zoomPadding)) || 0);
  const zoomGap = Math.max(0, Math.floor(Number(data.zoomGap ?? settings.zoomGap)) || 0);

  const rings = (Array.isArray(data.rings) && data.rings.length ? data.rings : [data]).map((ring) => {
    const byDate = new Map();
    for (const raw of ring.entries ?? []) {
      const entry = raw && raw.date ? resolveEntry(raw, ring.type) : null;
      if (entry) byDate.set(String(entry.date).slice(0, 10), entry);
    }
    return {
      name: ring.name,
      byDate,
      colors: { ...DEFAULT_COLORS, ...(data.colors ?? {}), ...(ring === data ? {} : ring.colors ?? {}) },
      scaleEnd: ring.intensityScaleEnd ?? data.intensityScaleEnd,
    };
  });
  // The rings share the band between R_INNER and R_OUTER, with a small gap between them.
  const RING_GAP = 4;
  const thickness = (R_OUTER - R_INNER - RING_GAP * (rings.length - 1)) / rings.length;

  container.empty ? container.empty() : (container.innerHTML = "");
  const wrapper = document.createElement("div");
  wrapper.className = "radial-year";
  wrapper.tabIndex = -1;
  container.appendChild(wrapper);

  let zoomed = null; // month index (0-11) while zoomed, otherwise null

  const setZoom = (month) => {
    zoomed = month;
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

    wrapper.replaceChildren();
    const label = zoomed === null ? `${year} radial calendar` : `${MONTHS[zoomed]} ${year} radial calendar`;
    const svg = el("svg", { viewBox: `0 0 ${SIZE} ${SIZE}`, role: "img", "aria-label": label });

    const logged = rings.map(() => 0);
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
          class: (entry ? "ry-slice" : "ry-empty") + (outside ? " ry-pad" : ""),
        });
        if (entry) {
          if (!outside) logged[r]++;
          path.setAttribute("fill", pickColour(entry, ring.colors, ring.scaleEnd));
        }
        const title = el("title");
        const text = entry && entry.content !== undefined ? entry.content : null;
        title.textContent = ring.name ? `${iso} · ${ring.name}${text !== null ? `: ${text}` : ""}` : text !== null ? `${iso}: ${text}` : iso;
        path.appendChild(title);
        svg.appendChild(path);
      });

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

    if ((data.showToday ?? settings.showToday) !== false) {
      const now = new Date();
      if (now.getFullYear() === year) {
        const i = dayOfYear(year, now.getMonth(), now.getDate()) - first;
        if (i >= 0 && i < count) {
          const [dx, dy] = point(R_INNER - 10, yearStart + slot(i + 0.5) * step);
          svg.appendChild(el("circle", { cx: dx, cy: dy, r: 4, class: "ry-today" }));
        }
      }
    }

    const heading = el("text", { x: CENTRE, y: CENTRE - 2, class: zoomed === null ? "ry-year" : "ry-year ry-clickable" });
    heading.textContent = zoomed === null ? String(year) : MONTHS[zoomed];
    svg.appendChild(heading);
    if (zoomed !== null) heading.addEventListener("click", () => setZoom(null));
    if ((data.showSummary ?? settings.showSummary) !== false) {
      // One line per ring: "N days logged", prefixed with the ring's name when there are several.
      rings.forEach((ring, r) => {
        const sub = el("text", { x: CENTRE, y: CENTRE + 20 + r * 16, class: "ry-sub" });
        const total = zoomed === null ? `${logged[r]} days` : `${logged[r]} of ${monthDays} days`;
        sub.textContent = rings.length > 1 && ring.name ? `${ring.name}: ${total}` : `${total} logged`;
        svg.appendChild(sub);
      });
    }

    wrapper.appendChild(svg);
  }

  draw();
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
      .setName("Show summary")
      .setDesc("Show the number of days logged in the centre.")
      .addToggle((toggle) =>
        toggle.setValue(this.plugin.settings.showSummary).onChange((value) => this.plugin.updateSetting("showSummary", value))
      );

    new Setting(containerEl).setName("Planned features").setHeading();
    containerEl.createEl("p", {
      text: "These options are saved but don't change anything yet. They're here so your choices are ready when each feature arrives (see the roadmap in the README).",
      cls: "setting-item-description",
    });

    const plugin = this.plugin;
    const toggle = (name, desc, key) =>
      new Setting(containerEl)
        .setName(name)
        .setDesc(desc)
        .addToggle((t) => t.setValue(plugin.settings[key]).onChange((value) => plugin.updateSetting(key, value)));

    toggle("Styled tooltip", "Replace the browser's hover tooltip with a styled one that appears instantly.", "styledTooltip");
    toggle("Click a day to open its note", "Open the matching daily note when you click a slice.", "clickToOpenNote");
    toggle("Highlight streaks", "Highlight runs of consecutive logged days, and show the longest and current run in the centre.", "highlightStreaks");
    toggle("Shade weekends", "Faint shading behind weekend days to show weekly patterns.", "shadeWeekends");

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

    toggle("Goal arcs", "Mark periods that miss a target you set.", "goalEnabled");
    new Setting(containerEl)
      .setName("Goal: days per week")
      .setDesc("The target used by goal arcs.")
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
    this.settings = { ...DEFAULT_SETTINGS, ...(await this.loadData()) };
    settings = this.settings;
    this.addSettingTab(new RadialYearSettingTab(this.app, this));
    window.renderRadialYear = renderRadialYear;
  }
  async updateSetting(key, value) {
    this.settings[key] = value;
    await this.saveData(this.settings);
  }
  onunload() {
    delete window.renderRadialYear;
  }
};
