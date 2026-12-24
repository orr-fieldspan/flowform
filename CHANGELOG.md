# Changelog

## 0.0.2 (2026-12-22)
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
