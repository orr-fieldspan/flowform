# Flowform Open Process Specification v0.0.2

Status: v0.0.2, a public draft. Every element is at stability level *development*: expect breaking changes before 0.1.0. Comments and proposals are welcome as issues and pull requests.
License: spec CC-BY 4.0, schemas and tools Apache-2.0, patent non-assert (OWFa 1.0).

## 0. Pitch
OpenAPI says what an API is. Flowform says what an agentic business process is: who does the work (people, roles, AI agents, models, software, data), how it flows, what each agent may do alone, how we know it works, and what it costs. It is the design-time contract that sits above the runtime protocols (MCP, A2A, OTel) and binds to them. It works the same for a 3-person bakery and a bank's contact centre.

Agents come first, as workers on the map and as its writers and readers:
- **An agent is a job, not a product.** "Claude Code" can do six jobs in one process, and "Gemini" can be the model of six agents. The map shows the six, and what they share (2.1).
- **The text is the source.** An agent can write a map, check it, repair it and read it back without ever seeing the picture (6.1).
- **There is one plain way to write each thing.** Older spellings are still read, and a line that cannot be read gets an error that says what to write instead.
- **What nobody knows is said so.** A guess is marked, an unknown share is `unknown`, and no tool fills it in (2.6).

## 1. Architecture: core, profiles, bindings, extensions
```
 Extensions   ai.vendor/*  com.vendor/*   (vendor-owned namespaces)
 Bindings     MCP · A2A · OpenAPI/Arazzo · OTel GenAI · Open Agent Spec · tau-bench
 Profiles     CX Agent · Voice · Locale · Assurance (regulated) · Improvement (as-is/to-be)
 Core         participants · work · procedures & steps · control · evidence · releases
```
Core is small and universal. Profiles add required fields for a context. Bindings point at runtime twins. Extensions carry what is proprietary.

## 2. Core model

### 2.1 Participants
| Kind | Meaning | Key fields |
|---|---|---|
| person | a named human | `as` (identity), `cost` |
| role | a seat | `holders`: how many, or [{`who`, `from`, `to`}]; `raci`, `authority` (e.g. stop) |
| agent | AI with one job | `goal`, `instructions`, `how`, `tools`, `limits`, `runtime`, `model` or `route`, `procedures`, `action_limits`, `card` (A2A), `vendor` |
| model | AI used as a machine, or what agents think with | `provider`, `model` (its id), `version` (pinned) |
| route | model selection | `rules` (language, risk, cost), `fallback` chain |
| supervisor | watches agents at run time (model or human) | `scope`, `verdicts`: block, rewrite, escalate; `latency_budget` |
| system | software, also the program that runs agents | `interface`: api, mcp, browser, ui-only, email, file; `model` |
| store | data kept between runs | `data_classes`, `residency`, `refresh`, `lag`, `pool` (for books of clients) |
| knowledge | retrieval source for agents | `sources`, `refresh`, `owner` |
| external | counterpart outside the org | `sla`, `channel` |
| resource | limited capacity | `capacity`, `unit` |
| zone | where things run | `kind`: local, cloud, vendor, customer; `control_plane`, `data_plane`; `keys` (who holds them) |

**An agent is one job**: a goal, the instructions for it, what it may not do alone, and a place in the process. The program that runs it (`runtime`) and the model it thinks with (`model`) are facts about it, the way an employer and a language are facts about a person.
- "Claude Code" and "Gemini" are not agents. Claude Code is a program that can run six agents in one process, and Gemini is a model that six agents can think with. Each of the six has an entry of its own, because each is instructed, limited, checked and changed on its own.
- What they share stays visible. The runtime is a `system` and the model a `model`, and many agents can point at the same one. An agent takes its zone, its login and its model from its runtime, unless its own entry says otherwise.
- How it does the job is part of the map: `tools` is everything it can open or use, `how` what it goes through, in order, often as questions ("Does the source say this?"), and `instructions` where its prompt or skill stands. What it gets and what it hands on are the edges into and out of its step, and whom it turns to is an edge `asks` or `escalate`. A list of tools is complete: what is not on it, and on no edge `reads`, `writes` or `calls`, the agent cannot use. `none` says that it works from what it is given, and `unknown` that somebody still has to find out.
- An agent that `runs` others stays responsible for what they do. An agent that hands work on (`handoff`) is done with it.
- Whoever checks work should not be the one who did it, and a checker with the same model can make the same mistake. Tools SHOULD point out both.

### 2.2 Work
`work_item` and `unit` (what moves; what the economics multiply), optional `bom` with ranges or drivers (trays per order). `trigger`: event, schedule, message, or pool condition. A `funnel` view is derived from pools.

### 2.3 Procedures and steps
A `procedure` (journey, SOP, AOP, playbook) has goal, activation, instructions (natural language), conditions, tools, and optional steps. Procedures need not be flowcharts; steps are added where order matters.
Steps: do, move, wait (with `timeout`, `retries`, `escalate_to`), store, `end`, plus two first-class control steps:
- `gate` with `kind`: decision (branch on rule or model output), approval (named role must sign before the action; records approver and time), release (eval thresholds must pass before a change ships).
- `review` with `reviewer`: rule (automated check), model (judge with `rubric` and `threshold`), human (sign-off; options `four_eyes`, `sample` rate).
- `end` closes a way through the process, with `status`: done, dropped (work that stops with no result) or aside (it goes on outside this map). Every way out of a gate leads to an end.
Steps follow each other in the order of the list, unless a gate's `branches` or an edge says otherwise.
A gate is an exclusive choice. Each branch may carry a `share` of the runs and the `handoff` that says how the case is passed on; known shares of one gate add to 100%, and a share nobody knows is written `unknown`, never left out.
A step may point at a more detailed map with `drill`. The child's work and waiting roll up into the parent. When some runs of the child end as `dropped`, the parent needs a way for them too.
Each step has:
- `mode`: deterministic, reasoning, or human (one name everywhere).
- `verify`: how the output is checked (rule, model judge, human, none).
- `by`: one performer, or `{any: [a, b]}`, or `nobody`.
- `status`: live, partial, experiment, absent (holes are findings).
- `defects`: classes with severity (cosmetic, technical, fatal) and rate.
- numbers (optional): `ct` working time, `wait` waiting time, `times` it is done in one run, how many of these run in `parallel`, how many `people` do it together, how many units go in one `batch`, `cost` and `income` each time, `yield` first-pass, `volume`. ISO 8601 durations and ISO 4217 currencies. Section 2.9 says how they add up.
Edges: handoff, reads, writes, trigger, rework (with the `share` that is sent back and the `max` number of rounds), escalate, money, and four that say how work is given: runs (an orchestrator starts a step), calls (uses a tool), assigns (gives work to a person or role), asks (waits for an answer), plus checks (a supervisor watches). The `label` of a handoff out of a step says what the work is by then ("draft", "checked draft"). Edges carry data classes.

### 2.4 Control
- Policies in three tiers: instruction (text), rule (code; id appears in traces), supervisor (participant above).
- `action_limits` per action, not per agent: e.g. refund <= 200 EUR, once per case, else approval by role X; each limit has `report`: none, log, notify. Limits may key on defect severity ("never auto-submit where fatal is possible").
- `handoff`: target (queue, role, agent, phone number, A2A peer), triggers (rule, stall, customer asks, low confidence), context passed, warm or cold.
- `disclosure`: AI disclosure at first contact and at handoff, per locale.
- `oversight`: named role with stop authority; kill switch and degraded mode.

### 2.5 Evidence
- `eval`: tau-bench-compatible task: simulated user (persona, goal, locale), channel, mocked tools, k trials and pass^k, assertions on replies, tool calls, end state of the system of record; optional judge rubric with judge model binding and threshold. Results are signed artifacts with dataset hash.
- `outcome`: machine-checkable predicate over a system of record, verifier, attribution window, billing unit, dispute path.
- `telemetry` contract: every step's span carries release hash, procedure id, rule ids fired, model version, human override. Bound to OTel GenAI names; a binding table absorbs future OTel changes.
- `conformance check`: design vs observed, with a declared deviation threshold.

### 2.6 Values: uncertain and sourced
Any number may be exact, approximate (`~20k`, the source said "about"), a range (`3..5`, which counts as its middle), a guess by the map's author (`15m?`, shown as "est."), or `unknown`, with an optional `source` (document, transcript + timestamp, system) and, in the YAML model, a `confidence`. A target is a number on a map whose state is `proposed`; `?` marks it as a guess too, until somebody has measured it. A document that claims the Improvement profile gives every number a source, on its own line or for the whole document, or marks it as a guess; validators reject it otherwise.

### 2.7 Releases
`release`: immutable id, content hash over procedures, instructions, model versions and knowledge snapshot; eval runs that passed; approver and change-record reference; environment; traffic split; rollback target; signature (in-toto / Sigstore). A model swap is a new release.

### 2.8 States
A document may hold `states: {as_is, to_be}` and `kaizen` items linking step ids to the expected change in time, cost and yield. Renderers show the two side by side.

### 2.9 How a run adds up
Two tools that show times, work or money for the same map MUST give the same numbers. They read a run like this:
1. **Ways in.** A run starts at one trigger. Several triggers that lead to the same work are several ways in, and the shares on their arrows say how often each is used.
2. **Choices.** A run takes one way out of a gate. Every way through the gates is counted on its own and never added to another. Averages weigh the ways by their shares; without all the shares there is no average, and no total for a month. A tool that cannot count every way of a very large map counts the runs on the rarest ways with the most common way beside them, and MUST say so.
3. **At the same time.** Several arrows out of a step or a trigger go at the same time, after everything the step itself reads, writes, calls or asks. A person, agent or system that stands in the flow itself does one thing after the other, in the order of the file. A share on one of several arrows says how often that thing happens, so its time, work and cost count that often. Nobody waits for something that goes on beside the work in only some of the runs. If the work does have to wait for it, the runs differ, and that is a gate.
4. **Joins.** Where arrows meet, the run waits for all that are on their way. The time of a way is the longest chain to its last end, and its work is everything that is done. A branch that ends `aside` goes on elsewhere, and the run does not wait for it when another end is reached. An order (`runs`, `assigns`) to do something with work that somebody else hands over is no work by itself: on a run that takes another way at a gate, so that this work never comes, the order comes to nothing.
5. **Rework.** An arrow `back` repeats everything done since the step it leads to, with the same chance to be sent back again: with a share of r, 1/(1 - r) times in all, or 1 + r + ... + r^n with at most n extra rounds. One round is over before the next begins. A round that is sent back takes only until it is sent back; what goes on beside it is still done, up to where it would wait for the work that went back. A time on the arrow itself is the whole extra round instead, and it is work of whoever does the step the arrow leads to: with `ct: 10m` on that step and `p: 4/30 ct: 20m` on the arrow back to it, a run takes them 10m + 4/26 x 20m = 13.1m on average. A run that came in further on, and is sent back to a step it has not passed, goes on from there like any other.
6. **Work and time.** A step takes `ct` times `times` of work, multiplied by `people` and divided by `batch`. `wait` comes before each of the `times`. On the clock, `parallel` of them run side by side, and `people` and `batch` change nothing. A day is 24 hours on the clock. In a day of work a person works 8 hours, a machine 24.
7. **Arrows.** Times belong on the step. Where an arrow has some as well, they add up. `ct` on an arrow is work of the sender, after its own step. With `runs`, and where the sender cannot work (a gate, a trigger, a store), it is work of the receiver, as if it stood on the receiver's line. `wait` comes before the receiver gets it.
8. **Money.** `cost` counts each time, or for each hour of work when it is written as an hourly rate. A performer's own cost comes on top of the step's, and an agent also costs what its model and its runtime cost. `income` is what comes in, and it counts the same way: on the end `Paid` it counts for every run that ends there. What a customer pays is an income, not a cost.
9. **Maps inside.** A step with `drill` takes on the average waiting and cost of the inner map, and its work as well unless the step has its own `ct`. Where the inner map says what that work costs, the performer's own cost is not added on top. Where the inner map has no average, because shares are missing, the step takes the numbers of its most common way, and the tool MUST say so.
10. **The headline** is the time to the first `done` end in the file, on the way most runs take there. `dropped` runs are always shown and never count as finished. `aside` runs go on elsewhere and are not lost.

## 3. Stakeholders and disclosure (the spec is a shared language between them)
Vendor, operator (buyer), consultant, frontline staff, auditor or regulator, and end customer read the same file at different depths and communicate through it: releases, test results, diffs, policies, findings, handoff context and disclosure are all objects in the spec.

Every section is `public`, `partner` or `sealed`. Sealed content is a reference plus hash (journey body, supervisor logic, unit economics). Contract level allows sealed internals.
During the contract the buyer audits behaviour, not bodies: evals, signed releases, traces against design.
Every change between stakeholders travels as a semantic diff of the file, rendered as a before/after process picture and approved through gates.
Economics fields can be stripped on export; a stripped export is flagged and cannot claim the Improvement profile.

## 4. Profiles
| Profile | For | Adds required |
|---|---|---|
| CX Agent | contact-centre agents | procedures, handoffs, disclosure, evals, outcomes |
| Voice | phone and voice agents | latency budget, barge-in, DTMF, recording consent, warm transfer, audio fixtures in evals |
| Locale | multilingual agents | BCP 47 tags, dialect, code-switch, RTL text, per-locale evals and outcomes |
| Assurance | regulated buyers | owner, risk class, AI Act role (provider/deployer), DORA criticality, subprocessor chain (jurisdiction, transfer mechanism), data lineage (lawful basis, retention, no-training), signed releases, incident hooks, validator rules (below) |
| Improvement | consultants, SMBs | as-is/to-be, kaizen, units, sourced values, value-stream and bottleneck views |

Assurance validator rules: AI disclosure at first contact; no action with `report: none`; every oversight point names a role with stop authority; every model pinned to a version, and every agent with a `route` that has a fallback.

A claim can be checked: `npm run validate` tests a document that claims CX, Improvement or Assurance for what the table asks, and says what is missing. Nobody can check a claim to Voice or Locale yet. A document may hold facts for a profile without claiming it, as the example in section 12 does with its owner and risk class.

## 5. Conformance
Technical levels, independent of profiles:
| Level | Document | Tool |
|---|---|---|
| 1 Map | core structure + flow, schema-valid | renders map, value-stream and diff views |
| 2 Contract | bindings, typed policies, handoffs, releases; sealed internals allowed | exports without loss of core; import optional (required for tools claiming Assurance) |
| 3 Evidence | evals, outcomes, telemetry contract | runs evals; checks traces against design |
There is no conformance suite yet (section 13). Until then a claim is a self-declaration and names the tool and version that checked it. Later, claims are self-tested with the open suite; from 1.0, certification by third parties accredited by the steering group (audit firms, test labs). A claim reads "Flowform 1.x L3 + Assurance + CX, certified".

## 6. Serialization
Canonical JSON with JSON Schema 2020-12; YAML equivalent; `.flow` text syntax (6.1), which covers the map, not the contract. Header: `flowform: 0.0.2`, `id`, `version`. Repo layout is a SHOULD; a document may point at an existing agent folder (Unity, AGENTS.md, Agent Script) instead.

### 6.1 Text syntax
One statement per line. `#` starts a comment, except inside quotes and colours. A quote mark between two Hebrew letters is part of the word, as in מע"מ.
```
title: <text>
zone <id> "<Name>" [key: value ...]
<kind> <id> "<Name>" [key: value ...]
<from> <verb> <to> ["a few words"] [key: value ...]
```
Quote a value that contains a colon, such as `limits: "never pays: only drafts"`. `flowform language` prints this section on one page, with a complete example.

**How to write a map.** Follow one piece of work from its trigger to an end.
1. Say who takes part, one line each, and one line for every job an agent does.
2. Everything on the way of the work is a `step`, and `by:` says who does it. Nobody stands on the way themselves: not `clerk -> boss`, but `step approve "Approve it" by: boss`.
3. `ct:` and `wait:` stand on the step, and so do costs and repeats.
4. Each choice is a `gate`, and each way it can finish an `end`.
5. An arrow out of a step says what the work is by then: `write -> check "draft"`, `check -> send "checked draft"`. An arrow out of a gate says the answer and its share: `ok -> send "yes" p: 90%`.
```flow
system desk   "Claude Code"  as: support  model: Claude Haiku
agent  sorter "Mail sorter"  runtime: desk  goal: "every mail has a label"  limits: "never answers"
agent  writer "Reply writer" runtime: desk  model: Claude Opus  goal: "a reply the clerk can send"  limits: "never sends"
step   sort   "Sort it"        by: sorter  ct: 5s
step   draft  "Draft a reply"  by: writer  ct: 40s
sort -> draft "sorted mail"
```
An arrow straight from one participant to the next is the short form: `clerk -> boss "asks" ct: 5m` is five minutes of the clerk's work. It counts the same, but it does not show what happens to the work, so tools SHOULD point it out.

| On top | Says |
|---|---|
| `title:` | the name of the process |
| `state:` | `as-is` or `proposed` |
| `unit:` | what one run handles, such as bill. In a language other than English with its plural: Rechnung / Rechnungen |
| `volume:` | how many there are, such as 400 bills a month |
| `language:` | the language that the names are in, such as es or German, so that what a tool adds to them is in it too. English when nothing is said |
| `source:` | where the numbers come from |
| `baseline:` | the map this one is compared with, such as ./today.flow |

| Kind | What it is |
|---|---|
| `person` | a named human |
| `role` | a seat that one or more people fill |
| `agent` | AI with one job: a goal, limits and a way of working of its own |
| `supervisor` | watches agents while they work, and can stop them |
| `model` | AI used as a machine, or what agents think with |
| `system` | software, also the program that runs agents |
| `store` | data that is kept between runs |
| `knowledge` | what agents look things up in |
| `external` | somebody outside the organisation |
| `item` | what moves through the process |
| `resource` | something there is only so much of, such as ovens |
| `queue` | where work waits in line |
| `pool` | a stock of cases that work is picked from |
| `trigger` | what sets a run off |
| `step` | one piece of work; `by:` says who does it |
| `gate` | a choice: a run takes one of the ways out |
| `end` | where a run is over: `status:` done, dropped or aside |

A `zone` line says where things run, and `on:` puts a participant there.

| Verb | Edge in the model | Use it when |
|---|---|---|
| `->` | handoff | work moves on; the words in quotes say what it is by then |
| `starts` | trigger | a trigger begins a run |
| `runs` | runs | an agent has a step or another agent do something, and stays in charge |
| `calls` | calls | somebody uses a tool and carries on |
| `assigns` | assigns | work is given to a person or role |
| `asks` | asks | somebody is asked, and the answer is waited for |
| `escalates` | escalate | the case leaves the normal way |
| `reads` | reads | data is looked up |
| `writes` | writes | data is stored |
| `back` | rework | work is sent back and done again; `p:` says how often |
| `pays` | money | money moves |
| `checks` | checks | somebody watches the work of another |

*Who and what* are the kinds from `person` to `pool`. *Arrow* is any line with a verb, *back* only the ones with `back`.

| On an agent | On | Says |
|---|---|---|
| `goal` | agent, supervisor | what is true when its job is done |
| `how` | agent, supervisor, step | what it goes through to do the job, in order: "Is there a source? Does it say this?". A question mark or a semicolon ends each point |
| `tools` | agent, supervisor | everything it can open or use, such as "web browser, mail (read only)"; none, or unknown. What it reads, writes or calls by arrow counts as well |
| `instructions` | agent, supervisor, step | where its instructions or its skill stand: a file or an https address, or several with commas between them |
| `runtime` | agent, supervisor | what runs it, such as Claude Code: the name, or the short name of a system line |
| `model` | agent, supervisor, system | the model it uses, such as Gemini 3 Pro: the name, or the short name of a model line. On a system it holds for every agent that system runs |
| `limits` | who and what, step | what it may not do alone |

| Who, where, how | On | Says |
|---|---|---|
| `by` | step, gate | who does it: the short name of an actor, or nobody |
| `on` | who and what, step | the zone it runs in |
| `as` | who and what, step, arrow | the person whose login it uses |
| `holders` | role | how many people fill the seat |
| `review` | any line with a name, arrow | how the work is checked: rule, model or human |
| `mode` | system, step, gate, model, agent, supervisor | how it decides: deterministic, reasoning or human |
| `status` | end, step | on an end: done, dropped or aside. On a step: live, partial, experiment or absent |
| `drill` | who and what, step | a more detailed map of it, ./child.flow |
| `orchestrator` | who and what | true: it conducts the others, and stands at the head of their stage in the picture |
| `via` | arrow | who carries it: the short name of an actor |
| `channel` | step, arrow | how it travels, such as email |
| `data` | system, external, store, knowledge, item, arrow | what kind of data it holds or carries: personal, health, payment, secret, or a word of your own |
| `api` | system, external | none: only a person or a screen robot can use it |
| `form` | external | system: it is software of somebody else |

| Numbers | On | Says |
|---|---|---|
| `ct` | any line with a name, arrow | time somebody or something works on it: 15m, 3h, 2d. On a back line, the work of a whole extra round, instead of the steps it repeats |
| `wait` | any line with a name, arrow | time it lies there before that |
| `p` | arrow | share of the runs that take this arrow: 40%, 12/40 or unknown. On a back line, the share that is sent back |
| `max` | back | most rounds before the run goes on |
| `times` | any line with a name, arrow | how often it is done in one run, such as 4 for four photos |
| `parallel` | any line with a name, arrow | how many of these times run side by side |
| `people` | any line with a name, arrow | how many people do it together |
| `batch` | any line with a name, arrow | how many units are done in one go; work and cost are shared between them |
| `cost` | any line with a name, arrow | what it costs you each time, 0.30 USD, or 90 ILS/h for an hour of its work |
| `income` | step, end, arrow | what comes in each time, written like a cost |
| `source` | zone, any line with a name, arrow | where a number or a fact comes from |

| The picture | On | Says |
|---|---|---|
| `role` | any line with a name | a few words under the name: what it does here |
| `icon` | any line with a name | badge: the name of an icon |
| `initials` | any line with a name | badge: one to three letters |
| `image` | any line with a name | badge: the address of a picture |
| `tint` | any line with a name | badge colour |
| `fg` | any line with a name | colour on the badge |
| `at` | any line with a name | place on the picture: column,row |
| `scale` | any line with a name | size, 1 is normal |
| `mark` | any line with a name | a milestone, shown with the time it is reached |
| `load` | resource | how much of it is in use |
| `capacity` | resource | how much of it there is |

| On a zone | On | Says |
|---|---|---|
| `kind` | zone | local, cloud, vendor or customer |
| `region` | zone | where it stands: a country, or EU |

| A number | Is written |
|---|---|
| time | `40s`, `15m`, `3h 30m`, `2d`, and on `wait:` also `until tue, thu`. A day of waiting is 24 hours, a day of work 8, or 24 for a machine |
| share | `40%`, `12/40` |
| count | `4` |
| money | `0.30 USD` each time, `90 ILS/h` for an hour of work |
| any number | `~20` when the source said "about", `10m..15m` for a range, `0d..14d` for "within two weeks", `15m?` for a guess of yours, `unknown` when nobody knows |

**Maps inside maps.** `drill: ./child.flow` puts a more detailed map inside a step or an agent. The inner map can name the programs and models of the maps around it, in `runtime:` and `model:`, without a line of its own for them.

**How a job is done.** `tools:` takes a list with commas, and brackets after a tool say what it may do there: `tools: "web browser, mail (read only)"`. A name that has a line on the map means that line. `how:` takes points that end in a question mark or a semicolon: `how: "Is there a source? Does it say this? mark what is wrong"`. `instructions:` takes a file beside the map or an https address, or several with commas; a file called SKILL.md is shown by the name of its folder. A step that has its own `how:` goes before that of its agent, and its `instructions:` come on top.
```flow
agent checker "Fact checker"  runtime: Claude Code  tools: "web browser, past issues (read only)"  how: "Is there a source? Does the source say this? Is the number right?"  instructions: ./skills/fact-check/SKILL.md  limits: "never rewrites, only marks"
```
A map can come from a stranger. Tools MUST make a link only of an https address without a name or password in it, or of a file beside the map joined to an address that the reader gave, MUST show everything else as text, and MUST NOT copy the content of such a file into a picture or a page.

**Who decides.** `by:` on a gate names who answers its question. Without it that is whoever did the step before the gate, or a fixed rule when the gate says `mode: deterministic`.

**Where data goes.** `data: personal` on a store or a system says what kind of data it holds, and on an arrow what kind it carries. `on:` says where somebody works, and `region:` on a zone where that is. `flowform check` then lists every place where such data goes to another zone or to somebody outside. What an agent gets, its model gets as well: when that runs somewhere else, give the model a line with an `on:` of its own.

**Maps in any language.** Names, labels and everything in quotes can be in any language and script. `language:` says which one it is, as a code (`es`, `pt-BR`) or by its name, and a tool that adds words of its own to a map, such as times, shares or "nobody knows yet", SHOULD write them in it. What the map says itself MUST stay as it is. Kinds, verbs, keys and the ids of things stay as they are in every language, so every tool reads every map, and numbers and times are written as above.
```flow
title: Presupuesto para un jardín
language: es
unit: solicitud / solicitudes
volume: ~40 solicitudes al mes
```
A tool that has no words for a language SHOULD say so and use English.

**What tools do with a mistake.** `flowform check` lists every mistake of a file at once, each with its line and what to write instead, and `--json` gives the same as data with a ready-made edit. An edit marked `alone` can change what the other mistakes are about: make it on its own, then check again. `--fix` makes the edits that way until none is left. A tool MUST NOT skip a line it cannot read, or a key it does not know, without saying so. Older spellings are still read: `hands` and `waits` for `->`, `rework:` for `p:` on a `back` line, `step: check` and `step: judge` for `review: rule` and `review: human`.

**What the text form does not carry**: bindings, typed policies, evals, outcomes and releases. The YAML model (section 2) is the source of truth for those. `flowform model` turns a text map into a document of that model, where the rest is added; there is no way back yet.

## 7. Extensions
Reverse-DNS namespaces owned by their vendor; the vendor controls its namespace forever. Unknown extensions are preserved. The steering group may add an equivalent core field once two independent implementations exist; it never takes over a vendor namespace. Anything regulation-relevant must have a core or Assurance field, not only an extension.

## 8. Versioning
SemVer for the spec; per-element stability (stable, beta, development); 12-month deprecation; documents keep ids stable; tools produce semantic diffs (added, removed, changed, moved) and render them visually, the basis of "every agent change is a visible process diff".

## 9. Mappings and import profiles
BPMN 2.0 (steps, gateways, lanes), CMMN (procedures without fixed order), ArchiMate (structure), OTel GenAI (telemetry), MCP (tools), A2A (agents and delegation), Open Agent Spec (agent internals), OpenAPI/Arazzo (system calls), tau-bench (evals), EU AI Act / DORA / ISO 42001 / NIST AI RMF (Assurance fields). Planned: import profiles with declared loss for Agent Script, Decagon AOPs, Fin Procedures, ElevenLabs workflows and CX Agent Studio export, with round-trip tests in the suite (section 13).

## 10. Visual notation
The Flowform visual language is the reference notation (SHOULD for tools; MUST only for tools that claim "Flowform Viewer"). [docs/notation.html](docs/notation.html) shows every sign beside the text that draws it. The tools of this repository draw that page, so it shows what they do.

![Every sign of the notation: the kinds of things that stand on a map and the lines that go between them, each with its word in the text form](docs/img/signs.svg)

- A picture follows one piece of work from the moment it comes in until it is over. Everything on its way stands on one road, in order and with a number. Between two steps stands the work itself, named after what it is by then. Whatever the steps read, use or ask stands beside the road and is smaller. Whoever has seen the picture can retell the way of the work, not only who is connected to whom.
- Shape says what kind of thing it is. Agents look alike, and each wears the sign of its job and a colour of its own, which comes back on its number, on its line on the work and in the time row. What runs it and which model it uses are small marks, the same on every agent that shares them.
- A road is as wide as the share of the work that takes it, also one that leads back.
- The look of every other line follows its verb, never its actor, so the same line always means the same thing. A read points from the store to the reader.
- Numbers show run order. After a gate they split (4a, 4b) and resume where the ways meet.
- Work that waits looks different from work that is done, on the road and in the time row, and says how long it waits.
- Every picture has a title, a legend of the symbols it uses, and one time row per way through the gates, all of them on one scale.
- On a narrow page, such as a phone, the road runs straight down with one step under the other, and a step says itself what it reads and writes and where work goes back to. Steps, numbers, signs and colours are the same as on a wide page.
- Guessed numbers are marked, and a sum with a gap in it says so. Dropped work is shown.
- A picture of a change keeps what was beside what is now. New, changed and gone each have a sign and not only a colour. What makes the process less safe comes first and is red: a sign-off or a limit that is gone, or a new use of a person's login.
- Logins (`as:`) are hidden unless the reader asks for the security view. A picture of a change shows those that are new or changed.
- Nothing is said only by colour or by motion, and the picture carries its story in words for people who listen to it and for agents.

## 11. Governance
Neutral steering group from day one; seats for platform vendors (max one per company, max 40% of seats combined), buyers, consultants and independents. Proposals (FEPs) as pull requests with a sponsor. Target: Linux Foundation AAIF, alongside MCP and A2A, once two independent implementations pass the suite.

## 12. Worked example (normative)
```yaml
flowform: 0.0.2
id: acme.returns
version: 14
source: made-up example
profiles: [cx]
assurance: { owner: role:cx_head, risk_class: limited, ai_act_role: deployer, dora_critical: false }
zones: { eu: { kind: vendor, region: eu-west, data_plane: customer, keys: customer } }
participants:
  helper:  { kind: agent, on: eu, runtime: desk, route: r1, procedures: [returns], limits: "refunds up to 200 EUR per case", card: https://agents.acme.example/helper.json }
  desk:    { kind: system, name: "Acme Desk", vendor: acme }
  r1:      { kind: route, rules: [{ when: "locale=he", model: m_he }], fallback: [m_main] }
  m_main:  { kind: model, provider: acme, model: acme-large, version: "2026-10-01" }
  m_he:    { kind: model, provider: acme, model: acme-large-he, version: "2026-10-01" }
  guard:   { kind: supervisor, on: eu, runtime: desk, model: m_guard, scope: [refund], verdicts: [block, escalate] }
  m_guard: { kind: model, provider: acme, model: acme-guard, version: "2026-10-01" }
  oms:     { kind: system, interface: mcp, binding: { mcp: { server: oms, tool: refund } } }
  tier2:   { kind: role, authority: [stop], holders: [{ who: dana, from: "2026-01-01" }] }
procedures:
  returns:
    goal: "Resolve a return within policy"
    instructions: { sealed: sha256:9f2c... }
    action_limits: [{ action: oms.refund, max: "200 EUR", per: case, else: tier2, report: log }]
    steps:
      - { id: find,  type: do,   mode: reasoning, by: helper, ct: PT40S }
      - { id: window, type: gate, kind: decision, mode: deterministic, rule: window_30d, branches: { ok: { to: pay, share: unknown }, late: { to: take, handoff: h_late, share: unknown } } }
      - { id: pay,   type: do,   mode: reasoning, by: helper, verify: rule }
      - { id: closed, type: end, status: done }
      - { id: take,  type: do,   mode: human, by: tier2, ct: unknown }
      - { id: handed, type: end, status: aside }
handoffs:  { h_late: { to: tier2, triggers: [rule:window_30d, customer_asks], warm: true } }
disclosure: { first_contact: { en: "I'm an AI assistant", he: "אני עוזר דיגיטלי" } }
outcomes:  { resolved: { predicate: "oms.case.status == 'closed' and no handoff", window: P7D, unit: case } }
evals:     [evals/late-return.tau.json]
release:   { id: r-2026-12-17, hash: sha256:51ab..., evals_passed: [late-return@pass^4=0.92], approver: role:cx_head }
```
The map part of it in text form (`examples/returns.flow`):
```flow
title: Resolve a return
unit: case
source: made-up example
zone eu "EU cloud" kind: vendor

agent helper "Returns helper" on: eu runtime: Acme Desk model: acme-large limits: "refunds up to 200 EUR per case"  how: "Is it their order? Is it within 30 days? Is the amount what they paid?"
supervisor guard "Refund guard" on: eu runtime: Acme Desk model: acme-guard role: can block or escalate  tools: none  how: "Is the refund within the limit? Has this case had one before?"
role tier2 "Tier 2" role: may stop the agent
system oms "Order system"

trigger ask "Customer asks"
step find "Find the order" by: helper ct: 40s
gate window "Within 30 days?" mode: deterministic
step pay "Refund" by: helper review: rule
step take "Take the case over" by: tier2 ct: unknown
end closed "Case closed" status: done
end handed "With a person" status: aside

ask starts find
find reads oms "order"
find -> window "case with its order"
window -> pay "yes" p: unknown
pay calls oms "refund"
guard checks pay
pay -> closed
window -> take "late, warm handoff" p: unknown
take -> handed
```

## 13. Roadmap
The schema, the validator and the renderer exist as drafts. Q1 2027: 0.1.0 of all three, and import for Agent Script and tau-bench. Q2: CX, Voice, Locale profiles; first vendor exporter. Q3: Assurance profile with a bank pilot; conformance suite. Q4: 1.0 and foundation submission.
