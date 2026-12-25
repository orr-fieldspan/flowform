# For agents

Flowform is a small text language for process maps, with tools that draw, check, compare and explain them. People look at the picture. You read and write the same file as text and never need the picture to understand it.

Everything runs with plain Node.js 18 or newer: nothing to install, nothing goes over the network.

## What brings you here?

| You are asked to | Do this |
|---|---|
| map how somebody works, from a call, notes, an SOP, or the instructions of other agents | follow [`plugins/flowform/skills/flowform/SKILL.md`](plugins/flowform/skills/flowform/SKILL.md). Its one script checks, draws and adds up |
| do a job in a process that has a map | `node tools/cli.js read map.flow --for <id>` prints your brief: goal, limits, what comes in, what you decide, who gets the result. `read map.flow` lists the ids |
| understand a map, or answer questions about it | `node tools/cli.js read map.flow`, with `--json` for data |
| write or repair a `.flow` file | `node tools/cli.js language` prints the whole language on one page, with an example. Then `node tools/cli.js check map.flow --json` until no error is left: each finding has its line and a ready-made edit, and `--fix` makes the safe ones |
| turn a Mermaid flowchart into a map, or work on a map as a flowchart | `node tools/cli.js mermaid chart.mmd map.flow`, then `check` lists what a flowchart leaves out, first of all who does each step: ask for it, or take it from the text you have. `mermaid map.flow chart.mmd` goes the other way. Change the flowchart and run the first one again: only the change goes into the map, and everything else in it stays. `diff old.mmd new.mmd folder/` compares two flowcharts as they are |
| show what a change does to a process | `node tools/cli.js diff old.flow new.flow folder/` |
| let people click through a map, or change it together with them | `node tools/cli.js play map.flow live.html` makes one file to open or send. Without `live.html` the page is served on this computer and linked to the file: they change one, you change the other. `--ask "Keep this?"` waits until a person decides, and prints the answer with what they wrote to you |
| show a map to somebody who speaks another language | `node tools/cli.js translate map.flow --to he` prints its words and the rules. Translate them, and `translate map.flow answer.txt --to he` writes `he/map.flow`: the same process in other words. After a change to the map it asks for the new words only |
| show people how their own words became the map | `node plugins/flowform/skills/flowform/scripts/flowform.js film today.flow call.md` makes a film of the call, upright for a phone: a line that somebody said, and below it what it became, line by line. [How to choose the lines](plugins/flowform/skills/flowform/references/film.md) |
| put that picture on every pull request of a repository | [`templates/pr-diff/`](templates/pr-diff) |
| find a finished map to learn from | `node plugins/flowform/skills/flowform/scripts/flowform.js examples <trade or kind of work>`, or the list in [`examples/`](examples/README.md) |
| show somebody all of them | `npm run gallery`, then open `out/gallery/index.html` |
| change this repository | the end of this page |

No shell where you are? [`docs/any-chat.md`](docs/any-chat.md) holds the method and the language in one text.

## Three rules that carry the rest

1. **Follow one piece of work** from the moment it comes in until it is over. Everything on its way is a `step`, `by:` says who does it, and an arrow says what the work is by then. A picture of who is connected to what explains nothing.
2. **An agent is one job,** with a goal and limits. "Claude Code" can do six jobs in one process, and "Gemini" can sit behind six agents: write six `agent` lines, with the program as `runtime:` and the model as `model:`. Say how each does its job: `tools:` is what it can open, `how:` what it goes through, `instructions:` where its skill stands.
3. **Never fill a gap with a number.** `15m` is what somebody said, `15m?` is your guess, `p: unknown` is a question for them.

```
title: Answer the support mail
system desk    "Claude Code"   as: clerk
agent  sorter  "Mail sorter"   runtime: desk  goal: "every mail has a label"        limits: "never answers"
agent  writer  "Reply writer"  runtime: desk  goal: "a reply the clerk can send"    limits: "never sends"
role   clerk   "Clerk"

trigger mail   "New mail"
step   sort    "Sort it"         by: sorter
step   draft   "Draft a reply"   by: writer
step   send    "Read and send"   by: clerk   ct: 2m   wait: 1h
end    sent    "Answered"        status: done

mail starts sort
sort -> draft  "sorted mail"
draft -> send  "draft"
send back draft "wrong answer"  p: 15%?
send -> sent
```

## Changing this repository

- **Everything here is public.** Only invented businesses, marked `(invented example)` in `source:`. No client's name, numbers or words, also not in a commit message.
- `npm install` once, for the validator, and `npm test` before you push. All of it has to pass.
- Leave copies alone and change what they are made from, then run `npm run pack`:

| To change | Edit | Made from it |
|---|---|---|
| the language | `tools/parse.js` and `tools/language.js`, `SPEC.md`, `schema/`; tests keep them in step | the sheet in `docs/any-chat.md` |
| the tools and the picture | `tools/` | `scripts/tools/` of the skill |
| what the tools add in another language | the file of the language, such as `tools/tongue-es.js`. A new language is a copy of one with other words, and a line in `tools/tongue.js`; `tools/test-tongue.js` says what is missing. A new sentence on the page or in the message goes through `tell()` and needs its words under `page` in every one of these files; one on the live page goes through `` tr`…` `` and needs them under `live`, and `node tools/phrases.js` says which are missing | `scripts/tools/` of the skill |
| the live page | `play/`; [`docs/live-editor.md`](docs/live-editor.md) says how it is built | `scripts/play/` of the skill |
| the notation sheet | `tools/notation.js` | `docs/notation.html`, `docs/img/read.svg`, `docs/img/signs.svg` |
| the film on the front page | `kit/film.js`, and the call and map in `examples/dental-cancellations/` | `docs/img/call-to-map.svg` |
| the skill | `plugins/flowform/skills/flowform/`: `SKILL.md`, `references/`, `scripts/flowform.js`, `scripts/kit/` | the example in `docs/any-chat.md` |
| an example | `examples/<name>/` and its entry in `examples/library.json`. Its `film.json` holds words of the call and ids of the map, so look at that too; `node kit/test-film.js` says what no longer fits | `scripts/library/` of the skill, the tables in `examples/README.md` |

- After a change to the skill, let an agent try it on a call it has never seen: [`evals/`](evals/README.md) holds six, with questions that pass or fail.
- [`plugins/flowform/`](plugins/flowform) is what people install, and its README is what they read first. Keep it inside the rules of the places that list plugins: no file over 256 KB, nothing that has to be installed, nothing that leaves the computer. `npm test` checks what a script can check. Its two pictures are made by hand, with a browser: the icon from `kit/icon.svg`, the other one from the last moment of the film.
- Keep the id of a thing when its name changes, so that a comparison shows one change and not two.
- [CONTRIBUTING.md](CONTRIBUTING.md) says how changes are reviewed.
