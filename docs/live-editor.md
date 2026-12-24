# The live editor

One page that shows how the work moves, lets people and agents change it together, and draws every change as it is made. It works on a phone, needs no account and loads nothing from the network.

![The live editor on a desktop and on a phone: a supplier bill takes 2 days 2 h in the proposal instead of 4 days 12 h, with the changed steps marked in green, and the phone follows one bill to the step where an AI bill reader compares it with the order](img/live-editor.webp)

## Open it
```bash
node tools/cli.js play map.flow                    # on this computer, linked to the file: change one and the other follows
node tools/cli.js play map.flow --since main       # compared with the version on main
node tools/cli.js play map.flow --with today.flow  # compared with another file
node tools/cli.js play map.flow page.html          # one file to open, send or put on a server
node tools/cli.js play editor.html                 # the editor with the examples
```
A map can also travel in the address: put `#flow=` and the text of the map, URL-encoded, behind the address of the page. Pasting works too, straight from a chat, with other text around the map.

## For people
- **Follow one piece of work.** Step by step from start to end: what it is by then, who has it, how long it takes, where it waits and where it goes back.
- **Open a step.** A step with a map inside opens in its place, and closes again to one line.
- **Compare.** Today, the changes and the proposal are one picture. **What changes** walks through them one by one, and **Race them** sends one piece of work through both versions.
- **See the team.** Every agent is a job. The page shows which jobs share a program or a model, and turns a box called "Claude Code" into its separate jobs with one press.
- **Change it.** Tap a step to edit it or to add what comes next, or write the text. **Fix all** makes every repair the check offers. Everything can be undone.

## For agents
Pick the way that fits where you run.

**You work in the folder.** Edit the file. The page follows, and the person sees what changed. To ask before you build something:
```bash
node tools/cli.js play process.flow --since main --ask "Build this?" --open
```
It waits until the person keeps or discards the change, prints one line of JSON and ends with exit code 0 (kept) or 3 (discarded):
```json
{"answer":"kept","edited":["process.flow"],"changes":[{"change":"changed","what":"step","id":"check","text":"Check the facts: work 20m → 15m","file":"process.flow","line":12}]}
```
`edited` lists the files that the person changed while deciding, and `changes` says what. Read those before you build.

**You can run script in the page.** `window.flowform` has everything a person can do. Every function takes one object and returns a promise of plain JSON with `ok: true` or `false`. A browser with WebMCP offers the same functions as tools.

| Function | What it does |
|---|---|
| `read_map()` | The text of every map, the way of one piece of work, who does what, the times, and what the person has picked |
| `read_brief({ who })` | What one agent has to know to do its job |
| `read_language()` | The language, with an example |
| `check_map({ files, edits, repair })` | Every mistake with its line. `repair: true` also returns the repaired text |
| `list_changes()` | What differs between the two versions, in words, with the file and line |
| `propose_change({ reason, edits })` | Shows your version to the person, who keeps or discards it. `read_map()` tells you which |
| `open_map({ files, before })` | Opens another map |
| `show_on_map({ step, view })` | Points the person to a step |

`await flowform.help()` prints all of this with every parameter.

**You only have text.** `node tools/cli.js diff before.flow after.flow --json` prints the changes with file and line, the times of both versions and what the check found.

## What it may touch
The linked page is served to this computer only, under an address with a key that nobody can guess. It writes to the maps in the folder of the file you named and to nothing else. When a file and the page change at the same moment, both changes are kept where they are on different lines, and shown as a suggestion where they are not.

## How it is built
The page draws with the same code as `flowform render`, so a map looks the same everywhere.

| Part | Where |
|---|---|
| What is on the page, one file for each part | [`play/`](../play) |
| Maps inside maps: load, open, compare | `tools/nest.js` |
| The way of one piece of work, and every sentence about it | `tools/story.js` |
| Reading, repairing and editing the text line by line | `tools/text.js` |
| Who shares a program or a model; one box into several jobs | `tools/team.js`, `tools/jobs.js` |
| The answers for agents | `tools/api.js` |
| All of it in one file; the link to the files | `tools/bundle.js`, `tools/play.js` |

`node tools/test-play.js` tests what stands behind the page, also with hundreds of broken maps. In another project copy `play/` into the folder of `cli.js`.
