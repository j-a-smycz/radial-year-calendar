# Radial Year Test

Test bed for the Radial Year Calendar plugin, using the drinking tracker data.

```dataviewjs
const noteYear = 2026;

const gradientStops = [
  { h: 102, s: 36, l: 48, a: 1 }, // green
  { h: 30, s: 85, l: 72, a: 1 },  // orange
  { h: 0, s: 66, l: 64, a: 1 },   // red
];

const lerp = (from, to, t) => from + (to - from) * t;
const hslaString = (from, to, t) => {
  const h = Math.round(lerp(from.h, to.h, t));
  const s = Math.round(lerp(from.s, to.s, t));
  const l = Math.round(lerp(from.l, to.l, t));
  const a = lerp(from.a, to.a, t).toFixed(2);
  return `hsla(${h}, ${s}%, ${l}%, ${a})`;
};

const gradientColors = {};
for (let value = 0; value <= 10; value++) {
  if (value <= 3) {
    gradientColors[`v${value}`] = [hslaString(gradientStops[0], gradientStops[1], value / 3)];
  } else {
    gradientColors[`v${value}`] = [hslaString(gradientStops[1], gradientStops[2], (value - 3) / 7)];
  }
}

const calendarData = {
  colors: gradientColors,
  year: noteYear,
  entries: [],
};

for (let page of dv.pages('"Daily Notes"').where(p => p.drinking)) {
  const date = moment(page.file.name, "YYYY-MM-DD-ddd");
  if (date.year() !== noteYear) continue;

  const fmtDate = date.format("YYYY-MM-DD");
  const valueText = String(page.drinking ?? "").trim().toLowerCase();

  const numericValue = valueText === "no" ? 0 : Number(page.drinking);
  if (Number.isFinite(numericValue)) {
    const clamped = Math.max(0, Math.min(10, Math.round(numericValue)));
    calendarData.entries.push({ date: fmtDate, color: `v${clamped}`, content: String(clamped) });
  }
}

if (typeof renderRadialYear === "function") {
  renderRadialYear(this.container, calendarData);
} else {
  dv.paragraph("Radial Year Calendar plugin is not enabled.");
}
```
