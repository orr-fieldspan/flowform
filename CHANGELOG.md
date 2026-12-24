# Changelog

## Unreleased
An agent is a job, not a product, and agents can write, repair and read maps on their own.
- **Agents.** One entry for each job. `runtime:` says what runs an agent and `model:` which model it uses, `goal:` and `instructions:` what it is there for. Many agents can share a runtime or a model, and the tools show who shares what. `flowform check` warns when an agent is named after a product, checks its own work, or checks with the model that did the work.
- **For agents.** `flowform language` prints the whole text form on one page. `flowform check` lists every mistake at once, each with its line and what to write instead; `--json` adds a ready-made edit and `--fix` makes it. It also understands lines in the manner of Mermaid, Graphviz, YAML and plain English, and says how to write them. `flowform read` tells a map in words or as data, `--for` gives one agent its brief: what comes in, what it decides, where its work goes, which person sees it next, and that a case that fits nothing goes to a person. `flowform model` turns a map into a document of the YAML model. Repairs come to rest: none is made twice, and none undoes another.
- **How an agent does its job.** `tools:` is everything it can open or use, with `none` and `unknown` as answers of their own. `how:` is what it goes through, on the agent or on a step. `instructions:` can name several files or addresses, also on a step, and becomes a link to the skill. The page that `book` makes shows it with a tap, `read --for` gives it to the agent, the pull request comment lists it, and `--repo` says where the files stand on the web. `flowform check` says once when a map leaves it out, and points out a checker that has nothing to look things up in. Only plain https addresses become links.
- **The way of the work.** A map follows one piece of work: everything on its way is a step, times stand on the step, and an arrow out of a step says what the work is by then ("draft", "checked draft"). `flowform check` points out arrows that do not say it, and people or agents who stand on the way themselves.
- **Picture.** It tells the story of one piece of work. Steps have numbers and lie along one road, and a card on the road says what the work is by then; every step fills in a line on it. The road is as wide as the share of runs that come by, work that waits lies in a row of cards, and ways that go at the same time fork and join. An agent has the hat of its job, with a small mark for what runs it and a line for its model. An orchestrator stands at the head of a stage that holds its steps. Moving pictures follow a run at the pace of its times. Dark pages, phones and people who listen instead of looking get a version of their own. Without `at:` on any line, the tools find the arrangement themselves, and it is usually the better one.
- **Numbers.** New keys `times`, `parallel`, `people`, `batch`, `cost`, `income`, `max` and `source`. Times can be ranges (`10m..15m`), weeks and months, or days of the week (`wait: until tue, thu`). Shares can be counts (`12/40`). A value that cannot be read is an error.
- **Time.** Section 2.9 of the spec says how a run adds up. Arrows out of one step go at the same time, joins wait, a loop repeats everything since the step it leads to, and several triggers are several ways in. Time on an arrow and on its step add up. A day of a person's work is 8 hours. A time on a `back` line is the whole extra round and counts for whoever does it again. Nobody waits for a side job that only some of the runs need, or for a branch that goes on elsewhere (`status: aside`). A map with very many choices is counted in a moment, and `flowform check` says when that count is not exact.
- **Money.** `cost:` is what something costs you and `income:` what comes in, each time or by the hour. A month adds up only when somebody knows how often each way is taken, and `flowform check` says which question is still open.
- **What is missing.** `flowform check` lists steps without a time, times that stand only in the words, and numbers without a source.
- **Data.** `data: health` on a store or an arrow and `region:` on a zone. `flowform check` lists every place where such data leaves its zone or your organisation, also when it goes to the model an agent uses.
- **Profiles.** `npm run validate` checks a document that claims CX, Improvement or Assurance for everything that profile asks for.
- **Maps inside maps.** An inner map can name the programs and models of the maps around it.
- **Any input.** Broken lines, very long loops and names such as `constructor` no longer stop the tools.
- **Schema:** the same names as the text form for all of this. Tests keep the spec, the schema and the tools in step.
- **From a call to a map.** `skills/flowform` teaches an AI agent to turn a client call, notes or the instructions of other agents into today's map, a message with the open questions, a proposal and one page to show it on. Its one script looks a map over, tells its story, drafts the message and adds up the hours. Below the picture, the page says how each AI job is done, with a link to its instructions. It installs as a Claude plugin, with `npx skills add orr-fieldspan/flowform`, or as a text to paste into any chat.
- **27 examples** of small businesses and teams of AI agents, all invented, each with the call it came from. `npm run gallery` makes a website of them, with a search by trade.
- **Cases for agents** in `evals/`: four requests with traps in them, and pass or fail questions about the result, for `claude plugin eval` or any other agent.
- **Start pages:** `AGENTS.md` for agents, `docs/quickstart.md` for people who map processes with clients.
- **Changed:** the share on a `back` line is `p:` as on every other arrow; `rework:` is still read. A key that no tool reads is an error, and so is a map that is not there.

## 0.0.2 (2026-12-24)
Maps now add up, and say what they do not know.
- **Time.** Each way through a gate gets its own row and is never added to the others. Every step with a time counts, whatever its verb. Rework repeats the loop. Child maps roll their work and waiting up. Work that never finishes is shown in red.
- **New in the text form:** kinds `step`, `gate`, `end`, `role`, `external`, `supervisor`, `knowledge`; verbs `calls`, `assigns`, `asks`, `escalates`, `pays`, `checks`; keys `p`, `drill`, `limits`, `review`, `by`, `at`, `status`; headers `state`, `volume`, `unit`, `source`, `baseline`; `?` for a guessed number.
- **Schema:** `end` steps, shares on gate branches, `rework` and `drill` on steps, five more edge types.
- **Picture:** title and legend on every map, lines routed around actors, labels kept apart, numbers that split and rejoin. The look of a line now follows its verb, not its actor. Logins are hidden outside `--security` and diffs.
- **Tools:** `flowform check`, `flowform book`, unit tests.
- **Breaking:** a line the parser cannot read is an error. A read now points from the store to the reader. `step: check` and `step: judge` are deprecated in favour of `review:`. The spec no longer claims the text form is lossless.

## 0.0.1 (2026-12-17)
First public draft.
- Specification: core model (participants, work, procedures with steps, gates and reviews, control, evidence, releases, states), stakeholders and disclosure, profiles (CX Agent, Voice, Locale, Assurance, Improvement), conformance levels L1 to L3, extensions, versioning, mappings to BPMN, CMMN, ArchiMate, MCP, A2A, OpenTelemetry GenAI, Open Agent Spec, OpenAPI/Arazzo, tau-bench, EU AI Act, DORA, ISO 42001 and NIST AI RMF.
- JSON Schema 2020-12 and a validator.
- Renderer and pull-request diff for the `.flow` text form, with a GitHub Action template.
- Visual notation and three examples.
- Shaped by a committee review in which reviewers role-played a customer-service agent platform, a challenger platform, an AI consultant and an EU bank buyer.
