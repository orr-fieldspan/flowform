## Process map (process.flow)

`process.flow` is the map of how work moves through this agent or workflow: who does each step (people, AI agents, models, software), what they read and write, where each runs (`on:`) and whose identity it uses (`as:`).
`node .flowform/cli.js language` prints the whole language on one page. `node .flowform/cli.js read process.flow` tells the map in words, and with `--for <agent>` the part of one agent.
Every pull request gets a before/after picture of this map in a comment.

When you change the process (a new step, a different model, a new check, a step moving between an agent, a script or a person), update `process.flow` in the same PR so the picture shows the change.
An agent is one job. Give every job its own `agent` line with a `goal:` and `limits:`, and say what runs it (`runtime: Claude Code`) and which model it uses (`model: Gemini 3 Pro`). Never call an agent "Claude Code" or "Gemini": six jobs in one program are six agents.
Say how it does the job: `tools:` is everything it can open or use (`none` and `unknown` are answers too), `how:` is what it goes through (`how: "Is there a source? Does it say this?"`), and `instructions:` is the file of its skill or prompt, which becomes a link. Change them here when you change them there.
Follow the work: everything on its way is a `step` with `by:` and its time (`ct: 15m`), never a person or an agent joined by arrows. Name each arrow out of a step after what the work is by then (`check -> send "checked draft"`). Mark a number you guessed with `?`, give every way out of a gate a share (`p: 40%` or `p: unknown`), and finish every way at an `end`.
Keep ids stable: rename with `"Name"`, not by changing the id, so the diff shows a change instead of a removal and an addition.
Run `node .flowform/cli.js check process.flow --fix`, which repairs what it can and says what is left. See the picture with `node .flowform/cli.js diff <(git show main:process.flow) process.flow /tmp/ff`.
When a person should decide before you build, change only `process.flow` and run `node .flowform/cli.js play process.flow --since main --ask "Build this?" --open`. It shows them the change, waits, and prints their answer as JSON, with everything they changed themselves.
