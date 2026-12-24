# Flowform Open Process Specification v0.0.2

Status: v0.0.2, a public draft. Every element is at stability level *development*: expect breaking changes before 0.1.0. Comments and proposals are welcome as issues and pull requests.
License: spec CC-BY 4.0, schemas and tools Apache-2.0, patent non-assert (OWFa 1.0).

## 0. Pitch
OpenAPI says what an API is. Flowform says what an agentic business process is: who does the work (people, roles, AI agents, models, software, data), how it flows, what each agent may do alone, how we know it works, and what it costs. It is the design-time contract that sits above the runtime protocols (MCP, A2A, OTel) and binds to them. It works the same for a 3-person bakery and a bank's contact centre.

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
| person | a named human | as (identity), cost |
| role | a seat | holders: [{who, from, to}], raci, authority (e.g. stop) |
| agent | AI that decides | vendor, card (A2A), procedures, action_limits, route |
| model | AI used as a machine | provider, id, version (pinned) |
| route | model selection | rules (language, risk, cost), fallback chain |
| supervisor | runtime checker (model or human) | scope, verdicts: block, rewrite, escalate; latency budget |
| system | software | interface: api, mcp, browser, ui-only, email, file |
| store | data kept between runs | data classes, residency, refresh, lag, pool (for books of clients) |
| knowledge | retrieval source for agents | sources, refresh, owner |
| external | counterpart outside the org | sla, channel |
| resource | limited capacity | capacity, unit |
| zone | where things run | kind: local, cloud, vendor, customer; control vs data plane; key holder |

### 2.2 Work
`work_item` and `unit` (what moves; what the economics multiply), optional `bom` with ranges or drivers (trays per order). `trigger`: event, schedule, message, or pool condition. A `funnel` view is derived from pools.

### 2.3 Procedures and steps
A `procedure` (journey, SOP, AOP, playbook) has goal, activation, instructions (natural language), conditions, tools, and optional steps. Procedures need not be flowcharts; steps are added where order matters.
Steps: do, move, wait, store, `end`, plus two first-class control steps:
- `gate` with `kind`: decision (branch on rule or model output), approval (named role must sign before the action; records approver and time), release (eval thresholds must pass before a change ships).
- `review` with `by`: rule (automated check), model (judge with rubric and threshold), human (sign-off; options `four_eyes`, `sample` rate). `judge` from earlier drafts is a human review.
- `end` closes a way through the process, with `status`: done, dropped (work that stops with no result) or aside (it goes on outside this map). Every way out of a gate leads to an end.
A gate is an exclusive choice. Each branch may carry a `share` of the runs; known shares of one gate add to 100%, and a share nobody knows is written `unknown`, never left out.
A step may point at a more detailed map with `drill`. The child's work and waiting roll up into the parent, and work the child drops must be visible in the parent.
Each step has:
- `mode`: deterministic, reasoning, or human (one name everywhere).
- `verify`: how the output is checked (rule, model judge, human, none).
- `by`: one performer, or `{any: [a, b]}`, or `nobody`.
- `status`: live, partial, experiment, absent (holes are findings).
- `wait`: {timeout, retries, escalate_to}.
- `defects`: classes with severity (cosmetic, technical, fatal) and rate.
- numbers (optional): `ct` cycle time, `wait` time, `cost`, `yield` first-pass, `volume`. ISO 8601 durations, ISO 4217 currency. `rework` is the share sent back; it multiplies the work inside the loop by 1/(1 - rework). Process roll-ups are computed per way through the gates, never summed across them: lead time, throughput, bottleneck, cost per outcome.
Edges: handoff, reads, writes, trigger, rework, escalate, money (revenue, commission, fee), and four that say how work is given: runs (an orchestrator starts a step), calls (uses a tool), assigns (gives work to a person or role), asks (waits for an answer), plus checks (a supervisor watches). Edges carry data classes.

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
Any number may be exact, approximate (`~20k`, the source said "about"), a range (`3..5`), a guess by the map's author (`15m?`, shown as "est."), or `unknown`, with optional `source` (document, transcript + timestamp, system) and `confidence`. Validators reject unsourced numbers in documents that claim the Improvement profile.

### 2.7 Releases
`release`: immutable id, content hash over procedures, instructions, model versions and knowledge snapshot; eval runs that passed; approver and change-record reference; environment; traffic split; rollback target; signature (in-toto / Sigstore). A model swap is a new release.

### 2.8 States
A document may hold `states: {as_is, to_be}` and `kaizen` items linking step ids to the expected change in time, cost and yield. Renderers show the two side by side.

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

Assurance validator rules: AI disclosure at first contact; no customer-facing action with `report: none`; every oversight point names a role with stop authority; every model pinned with a fallback.

## 5. Conformance
Technical levels, independent of profiles:
| Level | Document | Tool |
|---|---|---|
| 1 Map | core structure + flow, schema-valid | renders map, value-stream and diff views |
| 2 Contract | bindings, typed policies, handoffs, releases; sealed internals allowed | exports without loss of core; import optional (required for tools claiming Assurance) |
| 3 Evidence | evals, outcomes, telemetry contract | runs evals; checks traces against design |
Claims are self-tested with the open conformance suite; from 1.0, certification by third parties accredited by the steering group (audit firms, test labs). A claim reads "Flowform 1.x L3 + Assurance + CX, certified".

## 6. Serialization
Canonical JSON with JSON Schema 2020-12; YAML equivalent; `.flow` text syntax (6.1), which covers the map, not the contract. Header: `flowform: 0.0.2`, `id`, `version`. Repo layout is a SHOULD; a document may point at an existing agent folder (Unity, AGENTS.md, Agent Script) instead.

### 6.1 Text syntax
One statement per line. `#` starts a comment, except inside quotes and colours. The reference tools (`tools/`) read exactly this, and stop with an error on anything else.
```
title: <text>                                  # also: state: as-is|proposed, volume:, unit:, source:, baseline: ./today.flow
zone <id> "<Name>" [key: value ...]            # kind: local|cloud|vendor|customer
<kind> <id> "<Name>" [key: value ...]
<from> <verb> <to> ["label"] [key: value ...]
```
Quote a value that contains `word:`, such as `limits: "never pays: only drafts"`.

| Kinds | |
|---|---|
| who and what | person, role, agent, model, supervisor, system, store, knowledge, external, resource, item, queue, pool, trigger |
| flow | step (needs `by:`), gate, end |

| Verb | Edge | Use it when |
|---|---|---|
| `->` or `hands` | handoff | work moves on |
| `starts` | trigger | an event begins a run |
| `runs` | runs | an orchestrator starts a step; the step does the work |
| `calls` | calls | a step uses a tool and carries on |
| `assigns` | assigns | work is given to a person or role |
| `asks` | asks | someone waits for an answer |
| `escalates` | escalate | the case leaves the normal way |
| `reads`, `writes` | reads, writes | data access |
| `back` | rework | work is sent back, with `rework: 10%` |
| `waits` | wait on the next step | nothing happens until something else does |
| `pays` | money | money moves |
| `checks` | checks | a supervisor watches |

| Keys | On | Meaning |
|---|---|---|
| `ct`, `wait` | both | working time and waiting time: `2d`, `3h`, `15m`, `40s`. On a link, `ct` is the sender's work (with `runs`, the step's) and `wait` is the time before the receiver gets it |
| `p` | link out of a gate | share of runs: `40%`, `~40%` or `unknown` |
| `review` | both | `rule`, `model` or `human` |
| `limits` | agent | what it may not do alone |
| `mode: deterministic` | system, step | scripted; an `agent` always decides |
| `on`, `as` | actor | zone, and whose login it uses |
| `by`, `via`, `channel` | step, link | who does the step, who carries the link, how |
| `holders` | role | how many people fill the seat |
| `status` | end | `done`, `dropped`, `aside` |
| `drill` | any actor or step | a more detailed map, `./child.flow` |
| `at` | actor | place on the picture, `column,row` |
| `orchestrator: true` | one actor | the conductor, drawn at the centre |
| `api: none` | system, external | only a person or a screen robot can use it |
| `role`, `icon`, `tint`, `fg`, `initials`, `form: system`, `mark` | display | short description and badge |

A `?` after any number marks the author's own guess. `step: check` and `step: judge` from 0.0.1 still work and are deprecated; use `review: rule` and `review: human`.

File order is run order, and gates split it. `flowform check` reports what a map gets wrong: shares that miss 100%, time that no run reaches, ways with no end, a child map that disagrees with its parent, a scripted "agent", a step with no performer.

What the text form does not carry: instructions, bindings, typed policies, evals, outcomes and releases. The YAML model (section 2) is the source of truth for those. There is no automatic converter between the two yet.

## 7. Extensions
Reverse-DNS namespaces owned by their vendor; the vendor controls its namespace forever. Unknown extensions are preserved. The steering group may add an equivalent core field once two independent implementations exist; it never takes over a vendor namespace. Anything regulation-relevant must have a core or Assurance field, not only an extension.

## 8. Versioning
SemVer for the spec; per-element stability (stable, beta, development); 12-month deprecation; documents keep ids stable; tools produce semantic diffs (added, removed, changed, moved) and render them visually, the basis of "every agent change is a visible process diff".

## 9. Mappings and import profiles
BPMN 2.0 (steps, gateways, lanes), CMMN (procedures without fixed order), ArchiMate (structure), OTel GenAI (telemetry), MCP (tools), A2A (agents and delegation), Open Agent Spec (agent internals), OpenAPI/Arazzo (system calls), tau-bench (evals), EU AI Act / DORA / ISO 42001 / NIST AI RMF (Assurance fields). Published import profiles with declared loss for Agent Script, Decagon AOPs, Fin Procedures, ElevenLabs workflows, CX Agent Studio export; round-trip tests in the suite.

## 10. Visual notation
The Flowform visual language ([docs/notation.html](docs/notation.html)) is the reference notation (SHOULD for tools; MUST only for tools that claim "Flowform Viewer").
- Shape says what kind of thing it is; the badge says which one.
- The look of a line follows its verb, never its actor, so the same line always means the same thing. A read points from the store to the reader.
- Numbers show run order. After a gate they split (4a, 4b) and resume where the ways meet.
- Every picture has a title, a legend of the symbols it uses, and one time row per way through the gates.
- Guessed numbers are marked. Dropped work is shown.
- Logins (`as:`) are hidden unless the reader asks for the security view, and always shown in a diff.

## 11. Governance
Neutral steering group from day one; seats for platform vendors (max one per company, max 40% of seats combined), buyers, consultants and independents. Proposals (FEPs) as pull requests with a sponsor. Target: Linux Foundation AAIF, alongside MCP and A2A, once two independent implementations pass the suite.

## 12. Worked example (normative)
```yaml
flowform: 0.0.2
id: acme.returns
version: 14
profiles: [cx, assurance]
assurance: { owner: role:cx_head, risk_class: limited, ai_act_role: deployer, dora_critical: false }
zones: { eu: { kind: vendor, region: eu-west, data_plane: customer, keys: customer } }
participants:
  helper:  { kind: agent, card: https://agents.acme.example/helper.json, route: r1 }
  r1:      { kind: route, rules: [{ when: "locale=he", model: m_he }], fallback: [m_main] }
  guard:   { kind: supervisor, scope: [refund], verdicts: [block, escalate] }
  oms:     { kind: system, interface: mcp, binding: { mcp: { server: oms, tool: refund } } }
  tier2:   { kind: role, authority: [stop], holders: [{ who: dana, from: "2026-01-01" }] }
procedures:
  returns:
    goal: "Resolve a return within policy"
    instructions: { sealed: sha256:9f2c... }
    action_limits: [{ action: oms.refund, max: "200 EUR", per: case, else: tier2, report: log }]
    steps:
      - { id: find,  type: do,   mode: reasoning, by: helper, ct: PT40S }
      - { id: check, type: gate, kind: decision, mode: deterministic, rule: window_30d, branches: { ok: { to: pay, share: unknown }, late: { to: h_late, share: unknown } } }
      - { id: pay,   type: do,   mode: reasoning, by: helper, verify: rule }
      - { id: closed, type: end, status: done }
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
zone eu "EU cloud" kind: vendor
trigger ask "Customer asks"
agent helper "Returns helper" on: eu limits: "refunds up to 200 EUR per case"
supervisor guard "Refund guard" on: eu role: can block or escalate
system oms "Order system"
gate window "Within 30 days?" mode: deterministic
role tier2 "Tier 2" role: may stop the agent
end resolved "Case closed" status: done
end handed "With a person" status: aside
ask starts helper
helper reads oms "order" ct: 40s
guard checks helper
helper -> window
window -> resolved "refund" p: unknown review: rule
window -> tier2 "late return, warm handoff" p: unknown
tier2 -> handed
```

## 13. Roadmap
Q1 2027: 0.3 schema + validator + renderer + import for Agent Script and tau-bench. Q2: CX, Voice, Locale profiles; first vendor exporter. Q3: Assurance profile with a bank pilot; conformance suite. Q4: 1.0 and foundation submission.
