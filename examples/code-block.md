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
