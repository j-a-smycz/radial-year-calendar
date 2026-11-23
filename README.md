# Radial Year Calendar

An Obsidian plugin that draws a year as a circle, with one slice per day, so runs of consistency (and gaps) are easy to see at a glance. It is a circular alternative to a GitHub-style heatmap grid.

It takes the same data shape as [Heatmap Calendar](https://github.com/Richardsl/heatmap-calendar-obsidian), so an existing tracker can be switched over by changing one function name.

**Status:** early prototype (v0.1.0). Not yet in the Obsidian community plugin list.

## How it looks

- January starts at the top; days run clockwise.
- Each month has a tick mark and a label.
- Days with no entry are drawn as faint grey slices.
- A dot marks today (current year only).
- The centre shows the year and the number of days logged.
- Hovering a slice shows its date and value (browser tooltip).
- Colours follow Obsidian's theme variables, so it works in light and dark mode.

## Requirements

- Obsidian 0.12.0 or later.
- The [Dataview](https://github.com/blacksmithgu/obsidian-dataview) plugin, with **Enable JavaScript Queries** turned on (Dataview settings). The plugin is currently called from DataviewJS blocks.

## Installation (manual)

1. In your vault, create the folder `.obsidian/plugins/radial-year-calendar/`.
2. Copy `main.js`, `manifest.json` and `styles.css` into it.
3. In Obsidian, go to Settings → Community plugins, reload the plugin list, and enable **Radial Year Calendar**.

`.obsidian` is hidden in Finder. On macOS press `Cmd+Shift+.` to show hidden folders.

Once releases exist you will also be able to install it with [BRAT](https://github.com/TfTHacker/obsidian42-brat) by giving it this repository's URL.

## Usage

Enabling the plugin adds one function, `renderRadialYear(container, data)`. Call it from a `dataviewjs` block, passing `this.container`:

````markdown
```dataviewjs
renderRadialYear(this.container, {
  year: 2026,
  entries: [
    { date: "2026-03-01" },
    { date: "2026-03-02" },
  ],
});
```
````

### Options

| Option | Type | Default | Meaning |
| --- | --- | --- | --- |
| `year` | number | current year | The year to draw. |
| `entries` | array | `[]` | The days to colour in (see below). |
| `colors` | object | green ramp | Named colour ramps: `{ name: ["#aaa", "#bbb", ...] }`. |
| `intensityScaleEnd` | number | length of the ramp | The value that maps to the last colour in a ramp. |
| `showToday` | boolean | `true` | Show the dot marking today. |
| `showSummary` | boolean | `true` | Show "N days logged" under the year. |

### Entries

Each entry is an object:

| Field | Required | Meaning |
| --- | --- | --- |
| `date` | yes | `YYYY-MM-DD`. Entries outside `year` are ignored. |
| `color` | no | The name of a ramp in `colors`. Defaults to the built-in green ramp. |
| `intensity` | no | A number choosing a colour within the ramp. Higher means later in the ramp. Ignored if the ramp has one colour. |
| `content` | no | Text for the hover tooltip. Without it the tooltip shows just the date. |

### Colour ramps

A ramp with one colour gives a flat colour. A ramp with several colours is chosen by `intensity`:

```js
colors: { fitness: ["#9be9a8", "#40c463", "#30a14e", "#216e39"] },
intensityScaleEnd: 4,
entries: [{ date: "2026-05-01", color: "fitness", intensity: 3 }]
```

### Example: a habit from daily-note fields

This assumes daily notes named `YYYY-MM-DD-ddd` with an inline field such as `reading:: yes`.

````markdown
```dataviewjs
const year = 2026;
const entries = [];

for (const page of dv.pages('"Daily Notes"').where(p => p.reading)) {
  const date = moment(page.file.name, "YYYY-MM-DD-ddd");
  if (date.year() !== year) continue;
  entries.push({ date: date.format("YYYY-MM-DD"), content: "read" });
}

renderRadialYear(this.container, { year, entries });
```
````

A fuller example with a green-to-red gradient is in [`examples/drinking-tracker.md`](examples/drinking-tracker.md).

### Zooming into a month

Click a month label to zoom into that month: its days are drawn as larger slices with day numbers. Click the month name in the centre, or press Escape, to return to the full year.

### Switching from Heatmap Calendar

Replace `renderHeatmapCalendar(this.container, calendarData)` with `renderRadialYear(this.container, calendarData)`. The `year`, `entries`, `colors` and `intensityScaleEnd` fields behave the same. Heatmap-only options (such as `showCurrentDayBorder`) are ignored. If you used a hand-rolled tooltip, move the text into each entry's `content`.

## Troubleshooting

- **"Radial Year Calendar plugin is not enabled"** (or `renderRadialYear is not defined`): enable the plugin in Settings → Community plugins.
- **Nothing is drawn, and no error:** check that Dataview's JavaScript queries are enabled, and that your `date` strings really are `YYYY-MM-DD`.
- **Every slice is grey:** the dates don't fall in `year`, or the `entries` array is empty.

## Roadmap

Planned, roughly in order:

1. **Hover tooltip.** Replace the native browser tooltip with a styled one that appears instantly and shows the date and value.
2. ~~**Month zoom.**~~ Done: see [Zooming into a month](#zooming-into-a-month).
3. **Code block syntax.** A `radial-year` code block with plain YAML that reads from notes' frontmatter, so the plugin works without Dataview. DataviewJS stays supported as an option for people who have it, but is not required.
4. **Streaks (toggleable).** Highlight runs of consecutive logged days, with the longest and current run shown in the centre.
5. **Weekday/weekend cues (toggleable).** Faint shading to show weekly patterns.
6. **Goal arcs (user-configured).** Users define their own target (for example "5 days a week") in settings or in the block, and periods that miss it are marked.
7. **Settings tab.** Default colours, ring thickness, orientation, and the toggles above.
8. **Click a day to open its note.**
9. **Ring-per-month layout (option).** Twelve rings, one per month, as an alternative to the single year ring.
10. **Concentric rings (experimental).** One ring per habit. May get tight or messy, so to be tested before committing to it.

## Getting it into the community plugin list

Notes for when this is ready to go public:

1. Add a `LICENSE` file (MIT is the usual choice).
2. Add `versions.json` mapping each plugin version to its minimum Obsidian version, e.g. `{ "0.1.0": "0.12.0" }`.
3. Make sure `manifest.json` has a unique `id`, a `version`, a short `description` ending with a full stop, and an `authorUrl`.
4. Make a GitHub release whose **tag exactly matches the version** in `manifest.json` (no leading `v`), and attach `main.js`, `manifest.json` and `styles.css` as release assets.
5. Open a pull request against [obsidianmd/obsidian-releases](https://github.com/obsidianmd/obsidian-releases) adding an entry to `community-plugins.json`.
6. Check the [developer policies](https://docs.obsidian.md/Developer+policies) and [plugin guidelines](https://docs.obsidian.md/Plugins/Releasing/Plugin+guidelines) first. Review is manual and can take a while.

Until then, BRAT is the easiest way for others to try it.

## Development

There is no build step: `main.js` is plain JavaScript. To test changes, copy the three plugin files into a vault's `.obsidian/plugins/radial-year-calendar/` folder and reload Obsidian (or toggle the plugin off and on).

## Licence

To be decided before the first public release.
