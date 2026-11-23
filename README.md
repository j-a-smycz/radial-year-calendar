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
- Click a month label to zoom into that month, optionally with some of the neighbouring days dimmed either side.
- Several habits can be drawn at once as concentric rings, each read as yes/blank, numbers or ready-made colours.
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

`showToday`, `showSummary`, `zoomPadding` and `zoomGap` can also be set for every calendar in the plugin's settings (Settings → Radial Year Calendar). An option given in a calendar's own data overrides the setting.

| Option | Type | Default | Meaning |
| --- | --- | --- | --- |
| `year` | number | current year | The year to draw. |
| `entries` | array | `[]` | The days to colour in (see below). |
| `colors` | object | green ramp | Named colour ramps: `{ name: ["#aaa", "#bbb", ...] }`. |
| `intensityScaleEnd` | number | length of the ramp | The value that maps to the last colour in a ramp. |
| `rings` | array | none | Several concentric rings in one chart, each with its own entries and type. See [Rings and data types](#rings-and-data-types). |
| `showToday` | boolean | `true` | Show the dot marking today. |
| `showSummary` | boolean | `true` | Show "N days logged" under the year. |
| `zoomPadding` | number | `0` | Days of the neighbouring months to show, dimmed, either side of a zoomed month. See [Zooming into a month](#zooming-into-a-month). |
| `zoomGap` | number | `3` | Empty segments left at the top of a padded zoomed month, between the end of the padding after it and the start of the padding before it. |

### Entries

Each entry is an object:

| Field | Required | Meaning |
| --- | --- | --- |
| `date` | yes | `YYYY-MM-DD`. Entries outside `year` are ignored. |
| `color` | no | The name of a ramp in `colors`. Defaults to the built-in green ramp. |
| `value` | no | The raw value for a ring with a `type` of `"boolean"` or `"number"` (see below). |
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

A fuller single-ring example with a green-to-red gradient is in [`examples/drinking-tracker.md`](examples/drinking-tracker.md).

### Rings and data types

A calendar has one ring by default: the `entries` you pass at the top level, as in the examples above. To draw several habits at once, pass `rings` instead, and each becomes a concentric ring, the first on the outside. (A `rings` list with a single item is fine too, and is the way to give one ring a `type`, a `name` or its own `colors`.) Each ring is `{ name?, type?, entries, colors?, intensityScaleEnd? }`; top-level `entries` are ignored when `rings` is given. The ring `type` says how its entries are read:

| `type` | Entries carry | Result |
| --- | --- | --- |
| `"colour"` (default) | `color` and/or `intensity`, as above | Drawn with that colour. |
| `"boolean"` | `value`: `yes`, `true`, `y`, `1` or `x` | Drawn in the ring's colour. `no`, `false`, `0` or blank are left empty. An entry with a `color` is always drawn, so a status such as "sick" can have its own colour. |
| `"number"` | `value`: a number | Picks a colour along the ramp, scaled by `intensityScaleEnd` (the value that maps to the last colour). |

```js
renderRadialYear(this.container, {
  year: 2026,
  rings: [
    { name: "Drinking", type: "number", intensityScaleEnd: 10, entries: drinking },
    { name: "Physical", type: "boolean", colors: { default: ["#4c9be8"] }, entries: physical },
  ],
});
```

Rings share the space of a single ring, so each gets thinner as you add more; two or three work well. Hovering a slice shows the ring's name, and the centre summary lists each ring's count. Each ring's `colors` are merged over the top-level `colors`, and `intensityScaleEnd` falls back to the top-level value. Zooming into a month works on every ring at once. A full example, with drinking as numbers and physical activity as yes/blank, is in [`examples/drinking-and-physical.md`](examples/drinking-and-physical.md).

### Zooming into a month

Click a month label to zoom into that month: its days are drawn as larger slices with day numbers. Click the month name in the centre, or press Escape, to return to the full year.

Set `zoomPadding` to also show some of the neighbouring months, dimmed so the month itself stands out but runs of days that cross a month boundary stay visible:

```js
renderRadialYear(this.container, { year, entries, zoomPadding: 7 });
```

`zoomPadding` is the number of days to show either side of the month. The default is `0` (the month only). It is capped at the length of the neighbouring month, and never reaches beyond the start or end of `year`. The centre count covers the zoomed month only.

When padding is on, a small gap (`zoomGap`, default 3 segments) is left at the top of the circle where the last padding day meets the first, so a run ending in early September is not mistaken for one continuing from late July. Set `zoomGap` to `0` to remove it.

### Settings

Settings → Radial Year Calendar holds defaults for every calendar. An option given in a calendar's own data always overrides the matching setting, and changes apply the next time a note is rendered.

| Setting | Default | Meaning |
| --- | --- | --- |
| Zoom padding | 0 | Same as `zoomPadding`. |
| Zoom gap | 3 | Same as `zoomGap`. |
| Show today | on | Same as `showToday`. |
| Show summary | on | Same as `showSummary`. |

Below these is a **Planned features** section: styled tooltip, click a day to open its note, highlight streaks, shade weekends, colour ramp, ring thickness, start position, layout, goal arcs (and days per week). These are saved but do nothing yet; they are there so your choices are ready when each roadmap feature arrives.

### Switching from Heatmap Calendar

Replace `renderHeatmapCalendar(this.container, calendarData)` with `renderRadialYear(this.container, calendarData)`. The `year`, `entries`, `colors` and `intensityScaleEnd` fields behave the same. Heatmap-only options (such as `showCurrentDayBorder`) are ignored. If you used a hand-rolled tooltip, move the text into each entry's `content`.

## Troubleshooting

- **"Radial Year Calendar plugin is not enabled"** (or `renderRadialYear is not defined`): enable the plugin in Settings → Community plugins.
- **Nothing is drawn, and no error:** check that Dataview's JavaScript queries are enabled, and that your `date` strings really are `YYYY-MM-DD`.
- **Every slice is grey:** the dates don't fall in `year`, or the `entries` array is empty.
- **A `"boolean"` ring is empty:** its entries need a `value` of `yes`, `true`, `y`, `1` or `x`. Blank, `no`, `false` and `0` are deliberately left empty. Check the field name matches your note (Dataview lower-cases inline field names, so `Physical::` is `page.physical`).
- **A `"number"` ring is all one colour:** set `intensityScaleEnd` to the largest value you expect, so the values spread along the ramp.
- **A setting seems to have no effect:** an option in the calendar's own data overrides the setting, and open notes only pick up changes when they are next rendered.

## Roadmap

Planned, roughly in order:

1. **Hover tooltip.** Replace the native browser tooltip with a styled one that appears instantly and shows the date and value.
2. ~~**Month zoom.**~~ Done: see [Zooming into a month](#zooming-into-a-month).
3. **Code block syntax.** A `radial-year` code block with plain YAML that reads from notes' frontmatter, so the plugin works without Dataview. DataviewJS stays supported as an option for people who have it, but is not required.
4. **Streaks (toggleable).** Highlight runs of consecutive logged days, with the longest and current run shown in the centre.
5. **Weekday/weekend cues (toggleable).** Faint shading to show weekly patterns.
6. **Goal arcs (user-configured).** Users define their own target (for example "5 days a week") in settings or in the block, and periods that miss it are marked.
7. **Settings tab.** Started: zoom padding, zoom gap, show today and show summary are active. Options for the later roadmap items already appear in the settings under "Planned features" and are saved, but do nothing yet.
8. **Click a day to open its note.**
9. **Ring-per-month layout (option).** Twelve rings, one per month, as an alternative to the single year ring.
10. **Concentric rings (experimental).** Started: `rings` draws one ring per habit (see [Rings and data types](#rings-and-data-types)). Still to try: more than three rings, and per-ring settings.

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
