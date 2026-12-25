# Flowform

**An open, vendor-neutral way to describe how people, AI agents, models, software and data work together, and to draw it.**

**Are you an AI agent?** Start with [AGENTS.md](AGENTS.md). **Do you map how clients work?** The [quickstart](docs/quickstart.md) takes you from a call to a map and a proposal.

![A film of 35 seconds. The manager of a dental practice says on a call: "Most of them get filled." Then the receptionist tells how a cancelled appointment is filled again, and with every line a part of the map appears: the phone, the paper waiting list, the ringing round, what only the receptionist knows, the rebooking. At the end 37% of the chairs are filled and 63% stay empty: it was 13 of 35. Below the map stand 6 questions to send, a proposal with its numbers and a page to show the client](docs/img/call-to-map.svg)

The call is invented. [Do the same with one of yours](#map-a-process-with-your-ai-agent): your AI agent needs one skill for it, and adding that takes a minute.

OpenAPI describes what an API is. Flowform describes what an agentic business process is: who does the work, how it flows, what each agent may do on its own, how we know it works, and what it costs. It sits above MCP, A2A and OpenTelemetry and points at them; it never redefines them.

The same file is a shared language between everyone with a stake in a process: the vendor who builds the agent, the operator who runs it, the consultant who improves it, the staff who work beside it, the auditor who checks it, and the customer it serves. Every change reaches all of them as a before/after process picture, reviewed like a pull request.

![What a pull request changes in the process that dubs an episode: what is new is green, what changed is blue, what is gone is grey and struck through, and what needs a second look comes first, in red. One episode now takes 11h 33m instead of 27h](docs/img/diff.svg)

> Status: **v0.0.2**, a public draft. Everything is at stability level *development*. Expect breaking changes before 0.1.0.

## How to read a map
Follow the paper: it is one piece of work, from the moment it comes in until it is over. The text below each sign is the line of the file that draws it.

![A map of three steps. A mail comes in at the gold button. Step 1: an AI agent, the mail sorter, sorts it in 5 seconds. Step 2: another agent, the reply writer, drafts a reply in 40 seconds. The draft waits for 1 hour. Step 3: a person, the clerk, reads it and sends it, 2 minutes of work, and sends 15% of the drafts back because the answer is wrong. It ends at a green sign: answered](docs/img/read.svg)

[The notation on one page](docs/notation.html) goes on from here in eleven more stops, each a small map with its text. Open the file in a browser. For a quick look there is [every sign in one picture](docs/img/signs.svg).

## Map a process with your AI agent
Give your agent the transcript of a call, and get back a map the client recognises, the questions that stay open, and a proposal with its numbers.

| You work in | Install it once |
|---|---|
| Claude, in the browser or on the desktop | **Plugins** > **Add marketplace** > `orr-fieldspan/flowform` > **Install** |
| Claude Code | `/plugin install flowform --marketplace orr-fieldspan/flowform` |
| Codex, Cursor, Gemini CLI and some 70 other agents | `npx skills add orr-fieldspan/flowform` |
| Any other chat | paste [this text](docs/any-chat.md) |

Then say: *"Map how they do it today"*, and add the transcript or your notes. The [quickstart](docs/quickstart.md) goes from the first call to the proposal. The map, the page and the message can be in your client's language: Spanish, German, French, Portuguese, Italian, Dutch and Hebrew so far.

## What is in this repository

| Path | What it is |
|---|---|
| [`SPEC.md`](SPEC.md) | The specification: model, profiles, conformance levels, extensions, versioning, mappings, governance |
| [`schema/flowform.schema.json`](schema/flowform.schema.json) | JSON Schema 2020-12 for Flowform documents (YAML or JSON) |
| [`tools/`](tools) | Zero-dependency renderer, checker, reader and diff for the `.flow` text form, plus a validator |
| [`play/`](play) | [The live page](docs/live-editor.md): follow the work, open steps and agents, change the map, and see every change as a before/after |
| [`templates/pr-diff/`](templates/pr-diff) | Drop-in GitHub Action that comments a before/after process picture on every pull request |
| [`plugins/flowform/`](plugins/flowform) | The plugin, with its skill for AI agents: from a client call to today's map, the questions to ask, a proposal, and one page to show it on |
| [`examples/`](examples/README.md) | 29 small businesses and teams of AI agents, each with the call, today's map, the message to the client and the proposal. Also a customer-service returns agent, a supplier bill process with a map inside a map, and an AI dubbing pipeline |
| [`docs/`](docs) | [The visual notation](docs/notation.html), a one-page overview of the spec, and the research behind it |

## Try it

```bash
npm install                 # only needed for the validator
npm run validate            # checks examples/*.yaml against the schema
node tools/cli.js check examples/*/*.flow      # lost time, shares that miss 100%, dead ends, each with what to write instead
node tools/cli.js render examples/dubbing/head.flow out.svg
node tools/cli.js diff examples/dubbing/base.flow examples/dubbing/head.flow out/
node tools/cli.js book examples/supplier-bills/today.flow page.html --with examples/supplier-bills/proposed.flow
```
`book` makes one page to send to a client: today, the proposal, what changes, and a click into every step that has its own map. The pictures also show where no script runs, as in the preview of a mail on a phone, and on paper each has a sheet of its own.
The renderer needs only Node 18+. `tools/shot.sh` turns the diff into PNGs with headless Chrome.

## Click through it, and change it together
```bash
node tools/cli.js play examples/newsletter/newsletter.flow --with examples/newsletter/today.flow
```
The live page follows one piece of work from step to step, opens the maps inside the map, and says how each agent does its job: what it goes through, what it can use, and where its skill is. Change something, and the page shows at once what that does to the work and to its time. It runs on this computer, linked to the file, so that a person on the page and an agent in the folder work on the same map. With a file name at the end, such as `page.html`, it is one file to open on a phone or to send.

![The live page on a desktop and on a phone. An AI fact checker now has a web browser and web search, goes through three more points and has a skill of its own, each marked with a green plus](docs/img/live-editor.webp)

Do you have a Mermaid flowchart, for example from ChatGPT? Paste it into the page. It becomes a map, and the page asks what the flowchart leaves out: who does each step, how often a decision goes each way, and how long a step takes. In a shell, `node tools/cli.js mermaid chart.mmd map.flow` makes the map, and `mermaid map.flow` turns a map into a flowchart. When a chat has changed that flowchart, paste it again: the page shows the change as a before/after, and everything a flowchart has no room for stays in your map.

[More about the live page](docs/live-editor.md), also for agents that want to ask a person: `play process.flow --since main --ask "Build this?"` shows the change, waits for the answer and prints it.

## Agents first
On a Flowform map an agent is a job, not a product. "Claude Code" can do six jobs in one process, and "Gemini" can be the model of six agents. Each job gets its own line, with its own goal and limits, and the picture shows what they share:
```
system cc         "Claude Code"     as: owner    model: Claude Opus
agent  translator "Translator"      runtime: cc  model: Gemini 3 Pro  goal: "English that keeps the jokes"     limits: "writes text only"
agent  critic     "Script checker"  runtime: cc                       goal: "no lost meaning, no wrong names"  limits: "sends back, never rewrites"

step translate "Translate the lines"  by: translator  ct: 5m
step check     "Check the script"     by: critic      ct: 10m
translate -> check   "English script"
check back translate "meaning lost"  p: 20%?
```
Agents also write and read these maps, and need no picture for it:
```bash
node tools/cli.js language                          # the whole language on one page, with a complete example
node tools/cli.js check map.flow --json             # every mistake with its line and a ready-made edit; --fix makes the edits
node tools/cli.js read map.flow                     # the map in words: who does what, what they share, how long it takes
node tools/cli.js read map.flow --for translator    # the brief of one agent: its goal and limits, what comes in, what it decides, who sees its work next
node tools/cli.js model map.flow                    # the map as a document in the model of the spec
```

A map also says how each agent does its job, so nobody has to guess whether it can open a browser:
```
agent checker "Fact checker"      runtime: cc  tools: "web browser, past issues (read only)"  instructions: ./skills/fact-check/SKILL.md
step  check   "Check every fact"  by: checker  how: "Is there a source? Does the source say this? Is the number right?"
```
`how:` can stand on the agent or on the step. A tap on the agent shows it on the page that `book` makes, with the skill as a link. The live page shows it with every step, and the pull request comment lists it. `--repo https://github.com/you/repo/blob/main` says where the files stand on the web.

## Add the process diff to your own repository
1. Copy `tools/` to `.flowform/` and `templates/pr-diff/.github/workflows/flowform.yml` into your repository. For the live page, also copy `play/` to `.flowform/play/`.
2. Write `process.flow` at the root (see [`examples/dubbing/head.flow`](examples/dubbing/head.flow)).
3. Paste `templates/pr-diff/AGENTS-flowform.md` into your `AGENTS.md` or `CLAUDE.md` so coding agents keep the map up to date.

Every pull request then gets one comment with the picture of what changed in the process.

## The model in one picture
```
 Extensions   ai.vendor/*  com.vendor/*            vendor-owned namespaces
 Bindings     MCP · A2A · OpenAPI/Arazzo · OTel GenAI · Open Agent Spec · tau-bench
 Profiles     CX Agent · Voice · Locale · Assurance (regulated) · Improvement (as-is/to-be)
 Core         participants · work · procedures, steps, gates, reviews · control · evidence · releases
```
Conformance levels: **L1 Map** (structure and flow), **L2 Contract** (bindings, typed policies, handoffs, releases), **L3 Evidence** (evals, outcomes, traces checked against the design).

## Contributing
Workflows, examples, extensions and spec changes all arrive as pull requests. See [CONTRIBUTING.md](CONTRIBUTING.md) and [GOVERNANCE.md](GOVERNANCE.md).

## License
Code and schema: [Apache-2.0](LICENSE). Specification text and notation: [CC BY 4.0](LICENSE-SPEC.md).
