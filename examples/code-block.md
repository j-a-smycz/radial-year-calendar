# Code block example

Two concentric rings from the frontmatter of daily notes, with no Dataview needed. Drinking (a number from 0 to 10) is on the outside and physical activity (yes, or a status) is on the inside.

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
    showUnrecorded: true
```
````

Each ring's `field` is read from the note's frontmatter or from an inline `Key:: value` field (on its own line, or as `[key:: value]` or `(key:: value)`). Names are matched without regard to case, and frontmatter wins if a note has both. `green-orange-red` is a gradient across 0 to `max`; `count` and `label` set the centre text; a day recorded as "no" is drawn darker than a day with nothing recorded. See the README for every option.

## Options for the look and the extras

Everything below is optional and can also be set in the plugin's settings. This block starts the year at the right, makes the ring thicker, turns on the tooltip, click to open, streaks and goal arcs, and asks for four days a week from the Physical ring.

````markdown
```radial-year
year: 2026
source: Daily Notes
startPosition: right
ringThickness: 120
styledTooltip: true
clickToOpenNote: true
highlightStreaks: true
goalEnabled: true
rings:
  - name: Physical
    field: physical
    type: boolean
    colours: "#4c9be8"
    goal: 4
    label: active days
    count: yes
```
````

Add `layout: months` to draw one ring per month instead (a block with several rings gets one chart per ring).

## A habit you build and a habit you avoid

`aim: yes` (the default) is for something you do, and `aim: no` is for something you avoid. Here reading is good when it is yes, with a goal of at least 4 days a week. Drinking is good when it is no or 0, so the streak counts dry days, and the goal is at most 2 drinking days a week.

````markdown
```radial-year
year: 2026
source: Daily Notes
highlightStreaks: true
goalEnabled: true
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
````
