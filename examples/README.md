# Examples
- `returns.yaml`: a customer-service returns agent with a supervisor, per-action limits, a typed handoff, AI disclosure, an outcome and a signed release (CX and Assurance profiles).
- `bakery-catering.yaml`: an invented three-person bakery taking catering orders, today and with two improvements: approximate and sourced values, an absent review step, defect severity, a money edge (Improvement profile).
- `returns.flow`: the map part of `returns.yaml` in text form (also in SPEC.md section 12; a test keeps them the same).
- `supplier-bills/today.flow`, `query.flow` and `proposed.flow`: a fictional bakery chain paying supplier bills. Shows gates with shares, dropped work, a step with its own map, and a proposal measured against today.
- `dubbing/base.flow` and `head.flow`: an AI dubbing pipeline before and after adding a review dashboard; `tools/cli.js diff` draws the change.
