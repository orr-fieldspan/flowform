# Research brief behind the Flowform Open Process Spec (17 Dec 2026)

## What agent platforms ship (headline)
The market converged on "agent as files in Git, released only after simulations pass", but every vendor has its own format.
- Sierra: Agent SDK, Journeys (SOP-generated), Supervisors, simulations + regression tests in CI, tau/tau2-bench (open), immutable Releases, outcome-based pricing. Unity (11 Dec 2026): agent = folder (AGENTS.md, Journeys, Tools, Knowledge, Simulations), formats unpublished.
- Wonderful (IL): "AI OS" (Skills, Orchestrator, Workflows, Workspaces), A2A support, MCP gateways, multi-model AI gateway, evals with judge models, simulated journeys at scale, versioning/rollback/A-B, SOC2/ISO 42001/PCI/GDPR, BYOC, 35+ markets and dialects. Funding to ~$5B (Sep 2026).
- Decagon: AOPs (NL + code), versioned commits, workspaces, unit tests per AOP, Watchtower QA, MCP as tool registry.
- Intercom Fin: Procedures (NL + Python conditions), simulations with persona, channel, success criteria.
- Salesforce Agentforce: Agent Script (open source DSL -> Agent Graph), Subagents, Testing Center YAML, Session Trace OTel API.
- ElevenLabs: workflow graph nodes, tests, versions, branches, merge proposals, traffic split.
- Google CX Agent Studio: published export/import format, MCP + A2A tools.
- PolyAI ADK (YAML + Python, push/pull/diff), Kore.ai ABL (YAML, reasoning vs deterministic steps, compiled IR), Ada change sets, Cresta SDK.

Needs: mixed NL + deterministic steps; typed references; tool contracts bound to MCP/OpenAPI/A2A; 3-tier guardrails (policy text, hard rule, supervisor); handoff as an object; portable simulations/tests; releases/branches/traffic split; repo layout; channel + locale variants; contractual outcomes; governance metadata (owners, residency, AI Act role); multi-agent composition.
Buyer pain: lock-in now sits in the control plane (evals, guardrails, memory); gated formats; auditability; AI Act evidence; fragmented observability.

## Standards landscape
BPMN 2.0.2 (no agents, no autonomy), CMMN/DMN (case + decision concepts worth borrowing), ArchiMate (structure vocabulary), OTel GenAI semconv (still Development; invoke_agent, execute_tool, invoke_workflow), MCP (AAIF/LF; 2026-07-28; reverse-DNS extensions; 12-month deprecation), A2A v1.0 (AAIF; signed Agent Cards), Oracle Open Agent Spec (closest overlap: runtime agent/flow config), AGNTCY/OASF (skills taxonomy, directory), OpenAPI + Arazzo 1.1, CNCF Open Workflow Spec, AG-UI, AGENTS.md, NIST AI RMF + CAISI agent initiative, ISO 42001, EU AI Act (Art. 12/14/50; high-risk moved to Dec 2027/Aug 2028).
White space: organisation + agents in one model; autonomy and oversight as properties; deterministic + non-deterministic mix; data policy on edges; design vs run conformance; a visual notation; compliance annotations; bindings not reinvention.
Governance lessons: neutral home early; small core + namespaced extensions; per-element stability; deprecation policy; SemVer; proposal process; ship tooling; reuse JSON Schema/OTel/A2A; conformance profiles with tests; 2+ implementations before 1.0.

Sources: sierra.ai/blog/unity, wonderful.ai/ai-os, decagon.ai/product/aop, intercom.com Fin procedures + simulations, developer.salesforce.com Agent Script + test spec, elevenlabs.io versioning + workflows, docs.poly.ai/extend/adk, kore.ai ABL, modelcontextprotocol.io 2026-07-28 changelog, aaif.io A2A v1.0, opentelemetry.io gen-ai agent spans, github.com/oracle/agent-spec, openapis.org/arazzo-specification, cncf.io open-workflow-specification, nist.gov/caisi, iapp.org AI Act record-keeping.
