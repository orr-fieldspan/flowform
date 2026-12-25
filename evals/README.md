# Does an agent still work well with the kit?

`npm test` checks the scripts and the example maps. These six cases check what an agent makes of them: each one is a request with made-up
material, and pass or fail questions about the result. Run them after a change to the skill in `plugins/flowform/`.

| Case | The request | What makes it hard |
|---|---|---|
| [driving-school](driving-school/prompt.md) | a call becomes today's map and a message | the owner says eight, the office counts four, and three rules exist on paper only |
| [brewery-kegs](brewery-kegs/prompt.md) | a call becomes today's map and a message | times are told for a whole van, orders by the week, losses by the month |
| [wedding-photos](wedding-photos/prompt.md) | a call becomes a map, a message and a page to show | minutes for one picture, two partners who disagree, things said in confidence |
| [letting-agency](letting-agency/prompt.md) | a call becomes today's map and a message | two AI jobs in one chat, a second round that is shorter than the first, fewer contracts than the shares seem to give, and a thing that is not for the drawing |
| [sign-maker-answers](sign-maker-answers/prompt.md) | the client writes back, and both maps, the page and a reply follow | corrections that belong in the proposal too, a feeling against a count, and a question about a price that nobody knows |
| [weekly-brief](weekly-brief/prompt.md) | the instructions of a team of AI agents become a map | five jobs behind one program, one of them switched off, and a log that says how often it goes wrong |

[Claude Code](https://code.claude.com/docs/en/plugin-evals) runs them, from the folder of this repository:

```
npm run evals -- --case driving-school --ablation none
```

- Each run is a whole session of an agent on your account. It costs money and can take most of an hour, so begin with one case.
- Without `--ablation none`, the same request also runs without the kit, and the report shows the difference.
- The command stands in `package.json`. It first puts the plugin and the cases in one folder, `out/plugin`, because the plugin that people install comes without them. Then it calls `claude plugin eval` on that folder, puts the files of the case in place, and lets the agent write files and run the kit. On Linux that needs `bubblewrap` and `socat`. It stops at 10 dollars.
- Results land in `out/plugin/evals/results/`, which stays on your computer.

**With another agent:** give it a folder with the content of `<case>/files/`, the skill, and the text of `prompt.md` below the second `---`. Then answer the
questions in `<case>/graders/` yourself, or have an agent do it that has not seen the work.

**A new case** needs `prompt.md`, `case.yaml`, `place-files.sh`, the material in `files/`, and one question for each file in `graders/`. Ask only what the
material decides, say what passes and what fails, and invent everybody in it. `npm test` checks the form.
