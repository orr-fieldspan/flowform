# Contributing to Flowform

Thank you for helping. Everything changes through pull requests, so every change is reviewed in the open.

## Start here
- New? Pick an issue labelled [good first issue](https://github.com/orr-fieldspan/flowform/labels/good%20first%20issue).
- Have a question or an idea? Ask in [Discussions](https://github.com/orr-fieldspan/flowform/discussions).
- Want to share a workflow? Use the **Share a process map** issue form.
- By taking part you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).

## What you can contribute
- **A process map** of a real or realistic workflow, human or AI, in `examples/`. Remove personal and client names. Mark every number you guessed with `?`.
- **An extension** for your product under your own reverse-DNS namespace (for example `ai.example/journey`). Document it in `extensions/<namespace>.md`. You own your namespace.
- **A change to the spec or schema** (a Flowform Enhancement Proposal, FEP). Open an issue first for anything beyond a fix.
- **Tools**: importers from other formats, exporters, renderers, validators.
- **The live page** in `play/`, one file for each part. [`docs/live-editor.md`](docs/live-editor.md) says how it is built. Look at a change on a phone too.
- **The kit for consultants and their agents** in [`plugins/flowform/`](plugins/flowform). Try a change on the cases in [`evals/`](evals/README.md), and add a case for whatever went wrong for you.

## Rules for a pull request
1. One topic per pull request.
2. If you change `SPEC.md`, change `schema/flowform.schema.json` and at least one example to match.
3. `npm test` must pass: unit tests pass, examples validate, and `flowform check` finds no errors.
4. Keep ids stable in `.flow` and YAML files. Rename with the display name, not the id, so diffs show a change and not a removal plus an addition.
5. Say who benefits: which stakeholder (vendor, operator, consultant, staff, auditor, customer) gets what.

## Flowform Enhancement Proposals (FEPs)
A FEP is a pull request that adds `proposals/NNNN-short-name.md` with: problem, proposal, example document, mapping to existing standards, and what breaks.
It needs one sponsor from the maintainers. It merges once two maintainers approve and no steering member objects within 7 days.

## Conduct
Be kind and specific. Disagree with ideas, not people. Maintainers may remove comments or contributors that make the project hostile.
