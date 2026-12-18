# Radial Year Calendar

An Obsidian plugin that draws a year as a circle, with one slice per day, so runs of consistency (and gaps) are easy to see at a glance. It is a circular alternative to a GitHub-style heatmap grid.

It takes the same data shape as [Heatmap Calendar](https://github.com/Richardsl/heatmap-calendar-obsidian), so an existing tracker can be switched over by changing one function name.

**Status:** early prototype (v0.1.0). Not yet in the Obsidian community plugin list.

## How it looks

- January starts at the top; days run clockwise.
- Each month has a tick mark and a label.
- Days with no entry are drawn as faint grey slices.
- A dot marks today (current year only).
- The centre shows the year and a count for each ring, such as the number of days logged.
- Hovering a slice shows its date and value (browser tooltip).
- Click a month label to zoom into that month, optionally with some of the neighbouring days dimmed either side.
- Several habits can be drawn at once as concentric rings, each read as yes/blank, numbers or ready-made colours.
- Colours follow Obsidian's theme variables, so it works in light and dark mode.

## Quick start

You need daily notes whose names start with the date, such as `2026-03-01.md`, each with a field for the habit, either as frontmatter (`exercise: yes`) or as a line in the note (`Exercise:: yes`).

1. Install and enable the plugin (see [Installation](#installation)).
2. Paste this into any note, changing `source` to the folder that holds your daily notes:

````markdown
```radial-year
source: Daily Notes
rings:
  - name: Exercise
    field: exercise
```
````

3. Switch to reading view or live preview. Each day you wrote `yes` for is coloured in; days with no entry stay faint grey.

From there you can add more rings, numbers, colours and centre counts: see [The `radial-year` code block](#the-radial-year-code-block).

## Requirements

- Obsidian 0.12.0 or later.
- Nothing else for the [`radial-year` code block](#the-radial-year-code-block), which reads your notes directly.
- Optional: the [Dataview](https://github.com/blacksmithgu/obsidian-dataview) plugin, with **Enable JavaScript Queries** turned on, if you would rather call the plugin from a DataviewJS block (see [Using DataviewJS](#using-dataviewjs)).

## Installation

### With BRAT

[BRAT](https://github.com/TfTHacker/obsidian42-brat) installs plugins straight from GitHub and updates them for you. This works once a release exists.

1. Install and enable **Obsidian42 - BRAT** from Settings → Community plugins.
2. Run the command **BRAT: Add a beta plugin for testing** (or use BRAT's settings).
3. Paste `j-a-smycz/radial-year-calendar` and confirm.
4. Enable **Radial Year Calendar** in Settings → Community plugins.

### Manually

1. In your vault, create the folder `.obsidian/plugins/radial-year-calendar/`.
2. Copy `main.js`, `manifest.json` and `styles.css` into it.
3. In Obsidian, go to Settings → Community plugins, reload the plugin list, and enable **Radial Year Calendar**.

`.obsidian` is hidden in Finder. On macOS press `Cmd+Shift+.` to show hidden folders.

## Usage

There are two ways to draw a calendar: the `radial-year` code block (no other plugins needed), or the `renderRadialYear` function from DataviewJS. Both draw the same chart, with the same zooming, rings, settings and centre counts (`count`, `label` and `showUnrecorded`). They differ in where the data comes from and how much control you have over it.

### Choosing between them

| | `radial-year` code block | DataviewJS |
| --- | --- | --- |
| Needs Dataview | No | Yes, with JavaScript queries enabled |
| You write | A few lines of YAML | JavaScript |
| Where the data comes from | One field per ring, read from the notes in a folder: frontmatter or inline `Key:: value`, with the date from the filename or a frontmatter field | Anything you can code: any Dataview query, tasks, tags, several folders, computed or combined values |
| Colours | A colour, a list, or a gradient such as `green-orange-red`, with optional positions (`at`), plus a colour for each status | Any colour for any key you define: your own ramps, a fixed colour for one special value, discrete steps as well as gradients |
| Reading values | Built in: `yes` and `no` word lists, `words` to turn text into numbers, `max`, `statuses` | You decide in your own code |
| Days recorded as "no" | Blank, darker, desaturated or both (`noLook`), or your own `noColour` | Always left blank on boolean rings |
| Hover text | The field's value | Anything you put in `content` |
| Sharing a note | Self-contained and readable, so easy to copy as a template | Works, but the logic is code that others must understand |
| Moving from Heatmap Calendar | No | Yes, by changing one function name |
| Updating | Redraws shortly after a note in its `source` folder changes | Re-runs when Dataview refreshes its views (see its automatic view refreshing setting) |

In short: use the code block if you track simple habits in daily notes and want something short that anyone can read and edit. Use DataviewJS if you need data the block can't read, or colours it can't express, such as a fixed colour for one special value. A single note can use both.

### The `radial-year` code block

Put a `radial-year` block in any note. It reads a field from each daily note, as frontmatter (`drinking: 8`) or as an inline field (`Drinking:: 8`, or `[drinking:: 8]` inside a sentence), and draws one ring per habit. The block is the only place a chart is configured, so a note stays self-contained when you copy or share it.

````markdown
```radial-year
year: 2026
source: Daily Notes
date: filename
rings:
  - name: Drinking
    field: drinking
    type: number
    max: 10
    words: { no: 0 }
    colours: green-orange-red
    label: dry days
    count: zero
  - name: Physical
    field: physical
    type: boolean
    yes: [yes, done]
    colours: "#4c9be8"
    statuses: { sick: amber, recovery: grey }
    label: active days
    count: yes
```
````

The options for the block and for each ring are listed under [Block options](#block-options) and [Ring options](#ring-options) in the Reference section.

Without `count`, the centre shows the days that count towards the habit: a recorded "no", or 0 on a number ring, is not counted. Use `count: recorded` to include them.

**Three states.** A day with no value is unrecorded and drawn as a faint grey slice. By default a day recorded as "no" on a boolean ring is also left blank, so a "no" and a missed day look the same and the gaps are easy to see. Set `noLook` (or the plugin setting "Days recorded as no") to `darker`, `desaturated` or `both` if you want "no" and "forgot to log" to look different. On a number ring, 0 is a recorded value drawn at the start of the palette.

**Colours.** Colour names are `green`, `orange`, `red`, `amber`, `yellow`, `blue`, `teal`, `purple` and `grey`. For a number ring, two or more colours make a gradient across 0 to `max`, mixed in HSL so the in-between colours stay bright. They are spaced evenly unless you give positions:

```yaml
colours:
  - green
  - { colour: orange, at: 3 }
  - red
```

Known limits: the block has fewer colour controls than DataviewJS (see the table above). There is no per-value colour map, only gradients and statuses. The chart redraws about half a second after a note in its `source` folder changes, and keeps the month you have zoomed into. An example is in [`examples/code-block.md`](examples/code-block.md).

### Using DataviewJS

In a DataviewJS ring, an entry whose `value` or `intensity` is 0 is not counted in the centre (it is still drawn), so give ready-made colour entries a `value` as well as a `color`, as in the drinking example. `count`, `label` and `showUnrecorded` work on a ring here too.

Enabling the plugin also adds one function, `renderRadialYear(container, data)`. Call it from a `dataviewjs` block, passing `this.container`:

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

### Zooming into a month

Click a month label to zoom into that month: its days are drawn as larger slices with day numbers. Click the month name in the centre, or press Escape, to return to the full year.

Set `zoomPadding` to also show some of the neighbouring months, dimmed so the month itself stands out but runs of days that cross a month boundary stay visible:

```js
renderRadialYear(this.container, { year, entries, zoomPadding: 7 });
```

`zoomPadding` is the number of days to show either side of the month. The default is `0` (the month only). It is capped at the length of the neighbouring month, and never reaches beyond the start or end of `year`. The centre count covers the zoomed month only.

When padding is on, a small gap (`zoomGap`, default 3 segments) is left at the top of the circle where the last padding day meets the first, so a run ending in early September is not mistaken for one continuing from late July. Set `zoomGap` to `0` to remove it.

### Switching from Heatmap Calendar

Replace `renderHeatmapCalendar(this.container, calendarData)` with `renderRadialYear(this.container, calendarData)`. The `year`, `entries`, `colors` and `intensityScaleEnd` fields behave the same. Heatmap-only options (such as `showCurrentDayBorder`) are ignored. If you used a hand-rolled tooltip, move the text into each entry's `content`.

## Reference

### Block options

| Option | Meaning |
| --- | --- |
| `year` | The year to draw. Defaults to the current year. |
| `source` | The folder holding the daily notes. Leave out to search the whole vault. |
| `date` | `filename` (the default: the note's name starts with `YYYY-MM-DD`) or the name of a frontmatter field holding the date. |
| `showToday`, `showSummary`, `zoomPadding`, `zoomGap`, `noLook` | The same as the [settings](#settings), for this block only. |
| `rings` | The list of habits, first on the outside. Required. |

### Ring options

| Option | Meaning |
| --- | --- |
| `name` | Shown in the hover tooltip and, when there is no `label`, in the centre. |
| `field` | The field to read, matched without regard to case. Defaults to `name`. |
| `type` | `boolean` (the default) or `number`. |
| `yes`, `no` | Words that count as yes or no. Defaults: yes is `yes, true, y, 1, x`; no is `no, false, n, 0`. Boolean rings only. |
| `words` | Maps text to numbers on a number ring, for example `{ no: 0 }`. |
| `max` | The value at the end of the palette on a number ring. Defaults to the largest value found. |
| `colours` | A colour (`"#4c9be8"`, a name or `hsl(...)`), a list of colours, or a palette such as `green-orange-red`. See below. |
| `noLook` | How a day recorded as "no" looks on a boolean ring: `blank` (the default), `darker`, `desaturated` or `both`. Overrides the setting of the same name. |
| `noColour` | A colour for a recorded "no", used whatever `noLook` says. |
| `statuses` | Words that get their own colour, for example `{ sick: amber }`. |
| `label`, `count` | The centre text: `count` is `yes`, `no` (or `zero`), or `recorded` (or `any`, meaning every recorded day, statuses included), and `label` is the words after the number, such as "dry days". A `label` alone counts recorded days. |
| `showUnrecorded` | Add "· N unrecorded" (past days with nothing recorded) to the ring's centre line. |

### Settings

Settings → Radial Year Calendar holds defaults for every calendar. An option given in a calendar's own data always overrides the matching setting, and changes apply the next time a note is rendered.

| Setting | Default | Meaning |
| --- | --- | --- |
| Zoom padding | 0 | Same as `zoomPadding`. |
| Zoom gap | 3 | Same as `zoomGap`. |
| Show today | on | Same as `showToday`. |
| Show summary | on | Same as `showSummary`. |
| Days recorded as "no" | Leave blank | Same as `noLook`: leave blank, darker, desaturated or both. |

Below these is a **Planned features** section: styled tooltip, click a day to open its note, highlight streaks, shade weekends, colour ramp, ring thickness, start position, layout, goal arcs (and days per week). These are saved but do nothing yet; they are there so your choices are ready when each roadmap feature arrives.

### DataviewJS options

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

## Troubleshooting

- **"Radial Year Calendar plugin is not enabled"** (or `renderRadialYear is not defined`): enable the plugin in Settings → Community plugins.
- **Nothing is drawn, and no error:** check that Dataview's JavaScript queries are enabled, and that your `date` strings really are `YYYY-MM-DD`.
- **Every slice is grey:** the dates don't fall in `year`, or the `entries` array is empty.
- **A `"boolean"` ring is empty:** its entries need a `value` of `yes`, `true`, `y`, `1` or `x`. Blank, `no`, `false` and `0` are deliberately left empty. Check the field name matches your note (Dataview lower-cases inline field names, so `Physical::` is `page.physical`).
- **A `"number"` ring is all one colour:** set `intensityScaleEnd` to the largest value you expect, so the values spread along the ramp.
- **A `radial-year` block shows an error:** the message names the problem, usually a YAML indent or a missing `rings:` list.
- **A `radial-year` ring is empty:** check `source` is the right folder, the note names start with `YYYY-MM-DD` (or `date` names a real frontmatter field), and `field` matches the field name.
- **A setting seems to have no effect:** an option in the calendar's own data overrides the setting, and open notes only pick up changes when they are next rendered.

## Roadmap

Planned, roughly in order:

1. **Hover tooltip.** Replace the native browser tooltip with a styled one that appears instantly and shows the date and value.
2. ~~**Month zoom.**~~ Done: see [Zooming into a month](#zooming-into-a-month).
3. ~~**Code block syntax.**~~ Mostly done: see [The `radial-year` code block](#the-radial-year-code-block). Planned for after the first release: shared habit definitions, so a habit is defined once and reused.
4. **Streaks (toggleable).** Highlight runs of consecutive logged days, with the longest and current run shown in the centre.
5. **Weekday/weekend cues (toggleable).** Faint shading to show weekly patterns.
6. **Goal arcs (user-configured).** Users define their own target (for example "5 days a week") in settings or in the block, and periods that miss it are marked.
7. **Settings tab.** Started: zoom padding, zoom gap, show today and show summary are active. Options for the later roadmap items already appear in the settings under "Planned features" and are saved, but do nothing yet.
8. **Click a day to open its note.**
9. **Ring-per-month layout (option).** Twelve rings, one per month, as an alternative to the single year ring.
10. **Concentric rings (experimental).** Started: `rings` draws one ring per habit (see [Rings and data types](#rings-and-data-types)). Still to try: more than three rings, and per-ring settings.

## For maintainers

### Getting it into the community plugin list

Notes for when this is ready to go public:

1. ~~Add a `LICENSE` file (MIT is the usual choice).~~ Done.
2. ~~Add `versions.json` mapping each plugin version to its minimum Obsidian version, e.g. `{ "0.1.0": "0.12.0" }`.~~ Done.
3. ~~Make sure `manifest.json` has a unique `id`, a `version`, a short `description` ending with a full stop, and an `authorUrl`.~~ Done.
4. Make a GitHub release whose **tag exactly matches the version** in `manifest.json` (no leading `v`), and attach `main.js`, `manifest.json` and `styles.css` as release assets.
5. Open a pull request against [obsidianmd/obsidian-releases](https://github.com/obsidianmd/obsidian-releases) adding an entry to `community-plugins.json`.
6. Check the [developer policies](https://docs.obsidian.md/Developer+policies) and [plugin guidelines](https://docs.obsidian.md/Plugins/Releasing/Plugin+guidelines) first. Review is manual and can take a while.

Until then, BRAT is the easiest way for others to try it.

### Development

There is no build step: `main.js` is plain JavaScript. To test changes, copy the three plugin files into a vault's `.obsidian/plugins/radial-year-calendar/` folder and reload Obsidian (or toggle the plugin off and on).

## Licence

MIT. See [LICENSE](LICENSE).
