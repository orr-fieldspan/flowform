## Process map (process.flow)

`process.flow` is the map of how work moves through this agent or workflow: who does each step (people, AI agents, models, software), what they read and write, where each runs (`on:`) and whose identity it uses (`as:`).
Every pull request gets a before/after picture of this map in a comment.

When you change the process (a new step, a different model, a new check, a step moving between an agent, a script or a person), update `process.flow` in the same PR so the picture shows the change.
Time on a link (`ct:`) is the sender's work. Mark a number you guessed with `?`, give every way out of a gate a share (`p: 40%` or `p: unknown`), and finish every way at an `end`.
Keep ids stable: rename with `"Name"`, not by changing the id, so the diff shows a change instead of a removal and an addition.
Run `node .flowform/cli.js check process.flow` and fix what it reports. See the picture with `node .flowform/cli.js diff <(git show main:process.flow) process.flow /tmp/ff`.
