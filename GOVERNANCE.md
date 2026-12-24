# Governance

Flowform aims to be neutral: no single vendor controls it.

## Roles
- **Maintainers** review and merge pull requests. Initial maintainer: @orr-fieldspan. New maintainers are added by existing maintainers after sustained contribution.
- **Steering group** (formed when there are three or more adopting organizations): seats for platform vendors, buyers and operators, consultants, and independents. One seat per company; vendors together hold at most 40% of seats.

## Decisions
- Fixes and examples: one maintainer approval.
- Spec and schema changes: a FEP (see CONTRIBUTING.md), two maintainer approvals, 7-day objection window.
- A field graduates from a vendor extension to the core only after two independent implementations. Vendors keep their namespaces.

## Versioning
- Semantic Versioning for the spec, schema and tools together. Before 1.0.0, minor versions may break.
- Each element has a stability level: development, beta, stable. Stable elements are deprecated with 12 months' notice.
- Every document declares the version it follows in its `flowform:` field.

## Home
The goal is to move the project to a neutral foundation (for example the Linux Foundation's Agentic AI Foundation, home of MCP and A2A) once two independent implementations pass a conformance suite.
