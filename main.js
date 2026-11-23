const { Plugin } = require("obsidian");

const SVG_NS = "http://www.w3.org/2000/svg";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DEFAULT_COLORS = { default: ["#c6e48b", "#7bc96f", "#49af5d", "#2e8840", "#196127"] };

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

const slicePath = (a0, a1) => {
  const [ox0, oy0] = point(R_OUTER, a0);
  const [ox1, oy1] = point(R_OUTER, a1);
  const [ix1, iy1] = point(R_INNER, a1);
  const [ix0, iy0] = point(R_INNER, a0);
  return `M${ox0} ${oy0}A${R_OUTER} ${R_OUTER} 0 0 1 ${ox1} ${oy1}L${ix1} ${iy1}A${R_INNER} ${R_INNER} 0 0 0 ${ix0} ${iy0}Z`;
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
 * data: { year, entries: [{ date: "YYYY-MM-DD", color?, intensity?, content? }],
 *         colors?: { name: [css colours] }, intensityScaleEnd?, showToday?, showSummary? }
 * Same shape as Heatmap Calendar's renderHeatmapCalendar.
 */
function renderRadialYear(container, data) {
  const year = Number(data.year) || new Date().getFullYear();
  const colors = { ...DEFAULT_COLORS, ...(data.colors ?? {}) };
  const daysInYear = dayOfYear(year, 12, 1);
  const step = (Math.PI * 2) / daysInYear;
  const start = -Math.PI / 2;

  const byDate = new Map();
  for (const entry of data.entries ?? []) {
    if (entry && entry.date) byDate.set(String(entry.date).slice(0, 10), entry);
  }

  container.empty ? container.empty() : (container.innerHTML = "");
  const wrapper = document.createElement("div");
  wrapper.className = "radial-year";
  const svg = el("svg", { viewBox: `0 0 ${SIZE} ${SIZE}`, role: "img", "aria-label": `${year} radial calendar` });

  let logged = 0;
  for (let i = 0; i < daysInYear; i++) {
    const date = new Date(Date.UTC(year, 0, 1 + i));
    const iso = date.toISOString().slice(0, 10);
    const entry = byDate.get(iso);
    const a0 = start + i * step + GAP;
    const a1 = start + (i + 1) * step - GAP;

    const path = el("path", { d: slicePath(a0, a1), class: entry ? "ry-slice" : "ry-empty" });
    if (entry) {
      logged++;
      path.setAttribute("fill", pickColour(entry, colors, data.intensityScaleEnd));
    }
    const title = el("title");
    title.textContent = entry && entry.content !== undefined ? `${iso}: ${entry.content}` : iso;
    path.appendChild(title);
    svg.appendChild(path);
  }

  for (let m = 0; m < 12; m++) {
    const first = dayOfYear(year, m, 1);
    const next = dayOfYear(year, m + 1, 1);
    const [tx0, ty0] = point(R_OUTER + 2, start + first * step);
    const [tx1, ty1] = point(R_OUTER + 9, start + first * step);
    svg.appendChild(el("line", { x1: tx0, y1: ty0, x2: tx1, y2: ty1, class: "ry-tick" }));

    const [lx, ly] = point(R_LABEL + 6, start + ((first + next) / 2) * step);
    const label = el("text", { x: lx, y: ly, class: "ry-month" });
    label.textContent = MONTHS[m];
    svg.appendChild(label);
  }

  if (data.showToday !== false) {
    const now = new Date();
    if (now.getFullYear() === year) {
      const i = dayOfYear(year, now.getMonth(), now.getDate());
      const [dx, dy] = point(R_INNER - 10, start + (i + 0.5) * step);
      svg.appendChild(el("circle", { cx: dx, cy: dy, r: 4, class: "ry-today" }));
    }
  }

  const yearText = el("text", { x: CENTRE, y: CENTRE - 2, class: "ry-year" });
  yearText.textContent = String(year);
  svg.appendChild(yearText);
  if (data.showSummary !== false) {
    const sub = el("text", { x: CENTRE, y: CENTRE + 20, class: "ry-sub" });
    sub.textContent = `${logged} days logged`;
    svg.appendChild(sub);
  }

  wrapper.appendChild(svg);
  container.appendChild(wrapper);
}

module.exports = class RadialYearCalendar extends Plugin {
  onload() {
    window.renderRadialYear = renderRadialYear;
  }
  onunload() {
    delete window.renderRadialYear;
  }
};
