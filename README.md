# Radial Year Calendar

An Obsidian plugin that draws a year as a circle, one slice per day, so runs of consistency are easy to spot. It takes the same data shape as [Heatmap Calendar](https://github.com/Richardsl/heatmap-calendar-obsidian) and is intended for use from DataviewJS.

## Usage

```js
renderRadialYear(this.container, {
  year: 2026,
  colors: { red: ["#c0392b"] },       // optional; name -> list of CSS colours
  intensityScaleEnd: 10,              // optional
  showToday: true,                    // optional
  showSummary: true,                  // optional
  entries: [{ date: "2026-03-01", color: "red", content: "tooltip text" }],
});
```

See `examples/drinking-tracker.md` for a full DataviewJS example.

## Install (manual)

Copy `main.js`, `manifest.json` and `styles.css` into `<vault>/.obsidian/plugins/radial-year-calendar/`, then enable it under Settings → Community plugins.

## Ideas

- Streak count in the centre
- Multiple concentric rings (one per habit)
- Configurable size and ring thickness
