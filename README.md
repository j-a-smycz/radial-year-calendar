# Radial Year Calendar

See your whole year as one circle: one slice per day, one ring per habit.

<p align="center">
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/hero-dark.png"><img alt="A year drawn as three concentric rings, from the outside in: exercise, reading and drinking, one slice per day" src="docs/images/hero-light.png" width="460"></picture>
</p>

Radial Year Calendar turns the fields in your daily notes into a circular year heatmap, so runs of consistency and gaps are easy to see at a glance.

- Several habits in one chart, each as a concentric ring.
- Habits you build and habits you avoid, with streaks and weekly goals or limits.
- Reads frontmatter or inline fields from your daily notes. No Dataview needed and no new note format.
- Click a month to zoom, hover for the value, click a day to open its note. Follows your theme in light and dark.
- Coming from [Heatmap Calendar](https://github.com/Richardsl/heatmap-calendar-obsidian)? It takes the same data shape, so change `renderHeatmapCalendar` to `renderRadialYear` (see [Switching from Heatmap Calendar](#switching-from-heatmap-calendar)).

[Quick start](#quick-start) · [Install](#installation) · [Reference](#reference) · [Troubleshooting](#troubleshooting)

## How it looks

The chart at the top has three rings: exercise on the outside, then reading, then drinking on the inside. The rest of this page shows how to draw charts like it. All the pictures here use made-up data.

<p align="center">
<img alt="Clicking August on the year chart zooms into that month, hovering a day shows its value, and Escape returns to the full year" src="docs/images/zoom-demo.gif" width="460">
</p>

Click a month label to zoom in, hover a day for its value, and press Escape to return to the full year.

| | |
| --- | --- |
| <picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/yes-ring-dark.svg"><img alt="A single ring for a habit you build, exercise, with red arcs on weeks that missed the goal" src="docs/images/yes-ring-light.svg" width="340"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/no-ring-dark.svg"><img alt="A single ring for a habit you avoid, drinking, with red arcs on weeks with more than two drinking days" src="docs/images/no-ring-light.svg" width="340"></picture> |
| **A habit you build.** Exercise on one ring, with a goal of 3 days a week. The red arcs mark finished weeks that missed it. | **A habit you avoid.** Drinking on one ring with `aim: no`, from green (none) to red (a lot), and at most 2 drinking days a week. The red arcs mark weeks over that. |
| <picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/zoom-august-dark.png"><img alt="August zoomed in on three rings, with the days either side dimmed, weekends marked and a tooltip open" src="docs/images/zoom-august-light.png" width="340"></picture> | <picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/zoom-month-dark.svg"><img alt="August zoomed in, with weekends marked" src="docs/images/zoom-month-light.svg" width="340"></picture> |
| **Zoomed into a month, with padding.** Click a month label. Days from the neighbouring months are dimmed (`zoomPadding: 7`) and weekends are marked. | **Zoomed into a month.** The same view with no padding, for a habit you avoid. |

Also:

- January starts at the top (or the right, bottom or left, with the start position setting); days run clockwise.
- Each month has a tick mark and a label, and a dot marks today (current year only).
- Days with no entry are drawn as faint grey slices.
- The centre shows the year and a count for each ring, such as the number of days logged.
- A ring can read yes/blank, numbers or ready-made colours.
- Optional extras: highlight streaks, shade weekends, mark weeks that miss a goal, and draw one ring per month instead.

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

- Obsidian 1.1.0 or later.
- Nothing else for the [`radial-year` code block](#the-radial-year-code-block), which reads your notes directly.
- Optional: the [Dataview](https://github.com/blacksmithgu/obsidian-dataview) plugin, with **Enable JavaScript Queries** turned on, if you would rather call the plugin from a DataviewJS block (see [Using DataviewJS](#using-dataviewjs)).

## Installation

To install it by hand:

1. Download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/j-a-smycz/radial-year-calendar/releases/latest).
2. In your vault, create the folder `.obsidian/plugins/radial-year-calendar/` and copy the three files into it.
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
| Days recorded as "no" | Blank, darker, desaturated or both (`noLook`), or your own `noColour`; in the ring colour on an `aim: no` ring | Blank on boolean rings, or in the ring colour on an `aim: no` ring |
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

### Tracking things you do and things you avoid

A ring can track a habit you want to do (reading, running) or one you want to avoid (drinking, smoking). Tell it which with `aim`:

- `aim: yes` (the default) is for a habit you build. A day recorded as yes is the good day.
- `aim: no` is for a habit you avoid. A day recorded as no, or as 0 on a number ring, is the good day, and a yes or a non-zero number is a slip.

```radial-year
year: 2026
source: Daily Notes
rings:
  - name: Reading
    field: reading
    type: boolean
    colours: "#4c9be8"
    goal: 4
  - name: Drinking
    field: drinking
    type: number
    max: 10
    words: { no: 0 }
    aim: no
    limit: 2
    label: dry days
```

Here reading is good when it is yes, and the goal is at least 4 reading days a week. Drinking is good when it is no or 0, a streak counts dry days, and the goal is at most 2 drinking days a week.

| | `aim: yes` | `aim: no` |
| --- | --- | --- |
| Good day | recorded yes | recorded no, or 0 |
| Streak | consecutive good days | consecutive good days, so dry days |
| Goal | `goal: N`: at least N good days a week | `limit: N`: at most N slip days a week |
| Centre text, with no `count` or `label` | N days logged | N no days (set `label` for your own words, such as "dry days") |

Things to know:

- A day with nothing recorded is never a good day on either kind of ring. Blank is not "no", so log your no days explicitly. The one place blank helps is a limit: an unrecorded week has no logged slips, so it passes a `limit`, whereas it fails a `goal`.
- On an `aim: no` yes/no ring a recorded no is drawn in the ring colour and a recorded yes (a slip) in `slipColour` (a muted red unless you set it). `noLook` does not apply to these rings. On a number ring, 0 takes the start of the colour palette as usual.
- A status day (such as sick or recovery) is neither good nor a slip, on either kind of ring. It breaks a streak, does not count towards a `goal`, and does not count against a `limit`.
- `goal` belongs to `aim: yes` rings and `limit` to `aim: no` rings. A block that mixes them shows an error that says so. Goal arcs need the **Goal arcs** setting on for both. An `aim: no` ring with no `limit` gets no goal arcs.
- The "Goal: days per week" setting is the default `goal` for yes rings only.
- In DataviewJS, put `aim: "no"` (and `limit`, `slipColour`) on the ring object, next to `name` and `entries`, for example `{ name: "Smoking", type: "boolean", aim: "no", limit: 1, entries: smoking }`. On a boolean ring, entries with a `value` of `no` are the good days and `yes` are slips.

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

### Tooltip and opening notes

Turn on **Styled tooltip** to replace the browser's slow hover tooltip with an instant one showing the date, the ring name and the day's value. Turn on **Click a day to open its note** to open the matching daily note in a new tab when you click a slice. A day with no note does nothing: the plugin never creates notes. In a `radial-year` block the note is found for you. In DataviewJS, an entry with a `path` opens that note; an entry without one opens the note named exactly the day's date, or the date followed by a weekday (for example `2026-05-01-Fri` or `2026-05-01 Friday`). Other notes that merely start with the date, such as `2026-08-22 - Moon`, are never opened. For any other naming, give each entry a `path`, for example `path: page.file.path`. On a touch screen a tap opens the note if click to open is on and the day has a note; otherwise it shows the tooltip.

### Streaks, weekends and goals

- **Highlight streaks** outlines the longest run of consecutive good days in each ring and adds a "streak N, best M" line to the centre. The current streak is the run ending today (or yesterday, if today is not logged yet). On an `aim: yes` ring a day recorded as "no" or 0 breaks a run; on an `aim: no` ring those are the days that build it (see [Tracking things you do and things you avoid](#tracking-things-you-do-and-things-you-avoid)). Streaks always cover the whole year, even when zoomed.
- **Shade weekends** draws a thin strip just inside the ring over every Saturday and Sunday.
- **Goal arcs** marks, with a thin red arc just outside the ring, each complete week (Monday to Sunday, already finished) that misses the ring's goal: fewer good days than its `goal` on an `aim: yes` ring (the "Goal: days per week" setting is the default), or more slip days than its `limit` on an `aim: no` ring. Partial weeks at the ends of the year and the current week are not marked.

### Ring per month

Set the layout to `months` (setting, or `layout: months` in a block) to draw twelve rings, one per month, January on the outside. Every month's days are spread round the full circle, so day 1 of each month lines up. Limits: a block with several rings gets one chart per ring, each named above the circle, side by side or stacked when narrow; zoom is off; streaks, weekend shading and goal arcs are not drawn; a long centre line (for example with `showUnrecorded`) is dropped if it does not fit.

### Switching from Heatmap Calendar

Replace `renderHeatmapCalendar(this.container, calendarData)` with `renderRadialYear(this.container, calendarData)`. The `year`, `entries`, `colors` and `intensityScaleEnd` fields behave the same. Heatmap-only options (such as `showCurrentDayBorder`) are ignored. If you used a hand-rolled tooltip, move the text into each entry's `content`.

## Reference

### Block options

| Option | Meaning |
| --- | --- |
| `year` | The year to draw. Defaults to the current year. |
| `source` | The folder holding the daily notes. Leave out to search the whole vault. |
| `date` | `filename` (the default: the note's name starts with `YYYY-MM-DD`) or the name of a frontmatter field holding the date. |
| `showToday`, `showSummary`, `zoomPadding`, `zoomGap`, `noLook`, `ringThickness`, `startPosition`, `layout`, `styledTooltip`, `clickToOpenNote`, `highlightStreaks`, `shadeWeekends`, `goalEnabled`, `goalDaysPerWeek` | The same as the [settings](#settings), for this block only. |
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
| `label`, `count` | The centre text: `count` is `yes`, `no` (or `zero`), or `recorded` (or `any`, meaning every recorded day, statuses included), and `label` is the words after the number, such as "dry days". A `label` alone counts recorded days, or the no days on an `aim: no` ring. |
| `showUnrecorded` | Add "· N unrecorded" (past days with nothing recorded) to the ring's centre line. |
| `aim` | `yes` (the default) for a habit you build, or `no` for one you avoid. With `no`, a recorded no or 0 is the good day. See [Tracking things you do and things you avoid](#tracking-things-you-do-and-things-you-avoid). |
| `goal` | `aim: yes` rings: the least good days a week, used when goal arcs are on. Overrides the "Goal: days per week" setting for this ring. |
| `limit` | `aim: no` rings: the most slip days a week. A week with more gets a goal arc. |
| `slipColour` | `aim: no` yes/no rings: the colour of a slip (a recorded yes). Defaults to a muted red. |

### Settings

Settings → Radial Year Calendar holds defaults for every calendar. An option given in a calendar's own data always overrides the matching setting, and changes apply the next time a note is rendered.

| Setting | Default | Meaning |
| --- | --- | --- |
| Zoom padding | 0 | Same as `zoomPadding`. |
| Zoom gap | 3 | Same as `zoomGap`. |
| Show today | on | Same as `showToday`. |
| Show summary | on | Same as `showSummary`. |
| Days recorded as "no" | Leave blank | Same as `noLook`: leave blank, darker, desaturated or both. |
| Colour ramp | green | The default colours, lightest to darkest, for a calendar that gives none of its own. |
| Ring thickness | 100 | The width of the ring band as a percentage of the default (50 to 150). The ring grows inward. |
| Start position | Top | Where 1 January sits: top, right, bottom or left. Same as `startPosition`. |
| Layout | Single ring | `single` or `months`. See [Ring per month](#ring-per-month). |
| Styled tooltip | off | Same as `styledTooltip`. See [Tooltip and opening notes](#tooltip-and-opening-notes). |
| Click a day to open its note | off | Same as `clickToOpenNote`. |
| Highlight streaks | off | Same as `highlightStreaks`. See [Streaks, weekends and goals](#streaks-weekends-and-goals). |
| Shade weekends | off | Same as `shadeWeekends`. |
| Goal arcs | off | Same as `goalEnabled`. |
| Goal: days per week | 5 | The least good days a week for a yes ring. A ring's own `goal` overrides it, and `aim: no` rings use `limit` instead. |

### DataviewJS options

Every option below, and `ringThickness`, `startPosition`, `layout`, `styledTooltip`, `clickToOpenNote`, `highlightStreaks`, `shadeWeekends`, `goalEnabled` and `goalDaysPerWeek`, can also be set for every calendar in the plugin's settings (Settings → Radial Year Calendar). In DataviewJS, an entry may carry `path` (a note's path) for click to open, instead of matching by date, and a ring may carry `aim`, `goal`, `limit` and `slipColour`. An option given in a calendar's own data overrides the setting.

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
| `path` | no | The path of the day's note, for click to open. Without it a click opens the note whose name starts with the date. |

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
| `"boolean"` | `value`: `yes`, `true`, `y`, `1` or `x` | Drawn in the ring's colour. `no`, `false` and `0` are recorded but drawn blank, and a blank value is an unrecorded day. With `aim: "no"` a `no` is drawn in the ring colour and a `yes` as a slip. An entry with a `color` is always drawn, so a status such as "sick" can have its own colour. |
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
- **A `"boolean"` ring is empty:** its entries need a `value` of `yes`, `true`, `y`, `1` or `x`. Blank, `no`, `false` and `0` are deliberately drawn blank. Check the field name matches your note (Dataview lower-cases inline field names, so `Physical::` is `page.physical`).
- **A `"number"` ring is all one colour:** set `intensityScaleEnd` to the largest value you expect, so the values spread along the ramp.
- **A `radial-year` block shows an error:** the message names the problem, usually a YAML indent or a missing `rings:` list.
- **A `radial-year` ring is empty:** check `source` is the right folder, the note names start with `YYYY-MM-DD` (or `date` names a real frontmatter field), and `field` matches the field name.
- **The streak on a habit I avoid says 0:** set `aim: no` on that ring. Without it a recorded no (or 0) is not a good day. Also check the days are recorded: a day left blank is not a no.
- **A setting seems to have no effect:** an option in the calendar's own data overrides the setting, and open notes only pick up changes when they are next rendered.

## Roadmap

Done: styled tooltip, month zoom, the `radial-year` code block, streaks, weekend shading, goal arcs, the settings tab, click a day to open its note, ring per month and concentric rings (see [Rings and data types](#rings-and-data-types)).

Planned after the first release:

1. **Shared habit definitions.** Define a habit once and reuse it across blocks.
2. **More rings.** Try more than three concentric rings, and per-ring settings.
3. **Streaks and goals counted in weeks.** Count successful weeks, not days, for habits such as "3 workouts a week".
4. **Weekly caps for number rings.** A cap on the weekly total, such as no more than 10 drinks a week.

## Development

There is no build step: `main.js` is plain JavaScript. To test changes, copy the three plugin files into a vault's `.obsidian/plugins/radial-year-calendar/` folder and reload Obsidian (or toggle the plugin off and on).

## Project status

Version 0.1.x, in active development. See the [roadmap](#roadmap).

## Licence

MIT. See [LICENSE](LICENSE).
