# Examples
- `returns.yaml`: a customer-service returns agent with a supervisor, per-action limits, a typed handoff, AI disclosure, an outcome and a signed release (CX and Assurance profiles).
- `bakery-catering.yaml`: an invented three-person bakery taking catering orders, today and with two improvements: approximate and sourced values, an absent review step, defect severity, a money edge (Improvement profile).
- `returns.flow`: the map part of `returns.yaml` in text form (also in SPEC.md section 12; a test keeps them the same). One agent, a supervisor that watches it, and a person who takes the late cases.
- `supplier-bills/today.flow`, `query.flow` and `proposed.flow`: a fictional bakery chain paying supplier bills. Shows gates with shares, dropped work, a step with its own map, and a proposal with two agents, measured against today.
- `dubbing/base.flow` and `head.flow`: an AI dubbing pipeline. One Claude Code does several jobs, and each job is an agent of its own, two of them with Gemini as their model. The change adds one agent and a review dashboard; `tools/cli.js diff` draws it.
- `newsletter/newsletter.flow`: a weekly newsletter made by six agents and one editor. Shows how each agent does its job: what it can open, what it goes through, and the skill behind it.
