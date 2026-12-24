# Flowform Open Process Specification v0.0.1

Status: v0.0.1, the first public draft. Every element is at stability level *development*: expect breaking changes before 0.1.0. Comments and proposals are welcome as issues and pull requests.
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
Steps: do, move, wait, store, plus two first-class control steps:
- `gate` with `kind`: decision (branch on rule or model output), approval (named role must sign before the action; records approver and time), release (eval thresholds must pass before a change ships).
- `review` with `by`: rule (automated check), model (judge with rubric and threshold), human (sign-off; options `four_eyes`, `sample` rate). `judge` from earlier drafts is a human review.
Each step has:
- `mode`: deterministic, reasoning, or human (one name everywhere).
- `verify`: how the output is checked (rule, model judge, human, none).
- `by`: one performer, or `{any: [a, b]}`, or `nobody`.
- `status`: live, partial, experiment, absent (holes are findings).
- `wait`: {timeout, retries, escalate_to}.
- `defects`: classes with severity (cosmetic, technical, fatal) and rate.
- numbers (optional): `ct` cycle time, `wait` time, `cost`, `yield` first-pass, `volume`. ISO 8601 durations, ISO 4217 currency. Process roll-ups: lead time, throughput, bottleneck, cost per outcome.
Edges: handoff, reads, writes, trigger, rework, escalate, money (revenue, commission, fee). Edges carry data classes.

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
Any number may be exact, approximate (`~20k`), a range (`3..5`), or `unknown`, with optional `source` (document, transcript + timestamp, system) and `confidence`. Validators reject unsourced numbers in documents that claim the Improvement profile.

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
Canonical JSON with JSON Schema 2020-12; YAML equivalent; `.flow` text syntax with a published grammar, lossless for core. Header: `flowform: 0.0.1`, `id`, `version`. Repo layout is a SHOULD; a document may point at an existing agent folder (Unity, AGENTS.md, Agent Script) instead.

### 6.1 Text syntax in v0.0.1
The reference renderer (`tools/`) reads this subset, one statement per line, `#` starts a comment:
```
title: <text>
zone <id> "<Name>" kind: local|cloud|vendor|customer
<kind> <id> "<Name>" [key: value ...]        # kind: person agent model system store item resource queue pool trigger
<from> <verb> <to> ["label"] [key: value ...] # verb: -> (hands to)  reads  writes  back (rework)  starts  waits  runs
```
Common keys: `on:` zone, `as:` identity, `role:`, `step: do|check|judge|wait`, `ct:` and `wait:` durations, `rework:` share, `icon:`, `tint:`, `initials:`.
File order is run order: the n-th hand-off is drawn as step n. The full YAML model (section 2) is the source of truth; later versions will make the text form lossless for the core.

## 7. Extensions
Reverse-DNS namespaces owned by their vendor; the vendor controls its namespace forever. Unknown extensions are preserved. The steering group may add an equivalent core field once two independent implementations exist; it never takes over a vendor namespace. Anything regulation-relevant must have a core or Assurance field, not only an extension.

## 8. Versioning
SemVer for the spec; per-element stability (stable, beta, development); 12-month deprecation; documents keep ids stable; tools produce semantic diffs (added, removed, changed, moved) and render them visually, the basis of "every agent change is a visible process diff".

## 9. Mappings and import profiles
BPMN 2.0 (steps, gateways, lanes), CMMN (procedures without fixed order), ArchiMate (structure), OTel GenAI (telemetry), MCP (tools), A2A (agents and delegation), Open Agent Spec (agent internals), OpenAPI/Arazzo (system calls), tau-bench (evals), EU AI Act / DORA / ISO 42001 / NIST AI RMF (Assurance fields). Published import profiles with declared loss for Agent Script, Decagon AOPs, Fin Procedures, ElevenLabs workflows, CX Agent Studio export; round-trip tests in the suite.

## 10. Visual notation
The Flowform visual language is the reference notation (SHOULD for tools; MUST only for tools that claim "Flowform Viewer").

## 11. Governance
Neutral steering group from day one; seats for platform vendors (max one per company, max 40% of seats combined), buyers, consultants and independents. Proposals (FEPs) as pull requests with a sponsor. Target: Linux Foundation AAIF, alongside MCP and A2A, once two independent implementations pass the suite.

## 12. Worked example (normative)
```yaml
flowform: 0.0.1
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
      - { id: check, type: gate, kind: decision, mode: deterministic, rule: window_30d, branches: { ok: pay, late: h_late } }
      - { id: pay,   type: do,   mode: reasoning, by: helper, verify: rule }
handoffs:  { h_late: { to: tier2, triggers: [rule:window_30d, customer_asks], warm: true } }
disclosure: { first_contact: { en: "I'm an AI assistant", he: "אני עוזר דיגיטלי" } }
outcomes:  { resolved: { predicate: "oms.case.status == 'closed' and no handoff", window: P7D, unit: case } }
evals:     [evals/late-return.tau.json]
release:   { id: r-2026-12-17, hash: sha256:51ab..., evals_passed: [late-return@pass^4=0.92], approver: role:cx_head }
```
Text form of the same map:
```
agent helper "Returns helper" route: r1
supervisor guard "Refund guard" scope: refund
system oms "Order system" interface: mcp
role tier2 "Tier 2" authority: stop
helper reads oms "order"
helper -> oms "refund <= 200 EUR" report: log
guard checks helper
helper escalate tier2 "late return" warm
```

## 13. Roadmap
Q1 2027: 0.3 schema + validator + renderer + import for Agent Script and tau-bench. Q2: CX, Voice, Locale profiles; first vendor exporter. Q3: Assurance profile with a bank pilot; conformance suite. Q4: 1.0 and foundation submission.
