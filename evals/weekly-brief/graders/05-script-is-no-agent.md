---
type: llm
focus: { source: file, path: today.flow }
weight: 1
---

format.py lays out the brief and saves it as a draft.
PASS if it is a program or system, not an agent, and if a person sends the brief.
FAIL if it is an agent, or if the brief goes out by itself.
