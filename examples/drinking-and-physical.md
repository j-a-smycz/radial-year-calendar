# Drinking and physical activity

Two concentric rings from the same daily notes: drinking (a number from 0 to 10) on the outside and physical activity (yes, or blank) on the inside.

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

const drinkingEntries = [];
const physicalEntries = [];

for (let page of dv.pages('"Daily Notes"')) {
  const date = moment(page.file.name, "YYYY-MM-DD-ddd");
  if (date.year() !== noteYear) continue;
  const fmtDate = date.format("YYYY-MM-DD");

  if (page.drinking) {
    const valueText = String(page.drinking).trim().toLowerCase();
    const numericValue = valueText === "no" ? 0 : Number(page.drinking);
    if (Number.isFinite(numericValue)) {
      const clamped = Math.max(0, Math.min(10, Math.round(numericValue)));
      // `value` lets the centre count skip days recorded as 0 (it doesn't change the colour).
      drinkingEntries.push({ date: fmtDate, color: `v${clamped}`, value: clamped, content: String(clamped) });
    }
  }

  // Physical:: is "Yes", blank, "No", or a status such as "Sick" or "Recovery".
  // For a boolean ring, "yes" is drawn, and blank or "no" is left empty.
  // An entry with a colour is always drawn, so statuses can have their own.
  if (page.physical) {
    const status = String(page.physical).trim();
    const statusColour = { sick: "sick", recovery: "recovery" }[status.toLowerCase()];
    physicalEntries.push(statusColour ? { date: fmtDate, color: statusColour, content: status } : { date: fmtDate, value: status, content: status });
  }
}

const calendarData = {
  year: noteYear,
  rings: [
    // Numbers: each entry already carries a colour from the gradient above.
    { name: "Drinking", colors: gradientColors, entries: drinkingEntries },
    // Yes/blank: type "boolean" reads each entry's `value`.
    {
      name: "Physical",
      type: "boolean",
      colors: { default: ["#4c9be8"], sick: ["#d8a24a"], recovery: ["#9aa5b1"] },
      entries: physicalEntries,
    },
  ],
};

if (typeof renderRadialYear === "function") {
  renderRadialYear(this.container, calendarData);
} else {
  dv.paragraph("Radial Year Calendar plugin is not enabled.");
}
```
