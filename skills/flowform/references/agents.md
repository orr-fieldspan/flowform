# AI agents: one job each

- [A job, not a product](#a-job-not-a-product) · [Finding the jobs](#finding-the-jobs) · [Where the facts are](#where-the-facts-are) · [Shapes that work](#shapes-that-work) · [When not to split](#when-not-to-split) · [Reading your own job off a map](#reading-your-own-job-off-a-map)

## A job, not a product
Three things get mixed up when people talk about AI:

| | Such as | On the map |
|---|---|---|
| the job | writes the fix, checks the fix, drafts the reply | an `agent`, named after it |
| what runs it | Claude Code, a help-desk product, a script on a server | a fact about that agent |
| the model it uses | Gemini, Claude, GPT | another fact about it |

One Claude Code can do six jobs in a process, and one Gemini can sit behind six sub-agents. So "Claude Code" or "Gemini" as a single worker on the map hides exactly what the reader needs: which job is weak, who checks it, and what it may do alone. Give each job its own agent, its own `limits:` and its own place in the order.

"We use Claude for everything" is where the work starts. Ask, or read, what "everything" is.

## Finding the jobs
Go through every place where AI does something and answer five questions. When two places differ in **any** of the last three, they are two jobs.

1. What sets it off, and what does it get to see?
2. What does it hand over, and to whom?
3. What may it never do alone?
4. Who checks it, and against what?
5. What happens with a case it cannot do?

Name the job as you would name a seat: a thing and what happens to it. "Bug finder", "Fix writer", "Fix reviewer", "Reply drafter". Not "Agent 2", "Claude", "AI assistant" or "Sub-agent".

## Where the facts are
A team of agents can be mapped without a call, because it is written down. Treat these files as you would treat a transcript: they say what should happen. Logs, tickets and the person who runs it say what does.

| Look at | It tells you |
|---|---|
| `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, a system prompt | the job of the main agent, and rules for all of them |
| one file per sub-agent, such as `.claude/agents/*.md` | usually one job per file: its name, what it may use, what it must return |
| code that calls a model | one job per prompt with an aim of its own, not one per call. The same prompt run on 20 items is one job |
| a workflow in n8n, Zapier or Make | the AI blocks are jobs; the other blocks are fixed rules, so `system` |
| tool lists, permissions, "never" and "ask before" | `limits:` |
| evals, thresholds, retries, "if confidence is below" | gates and `back` arrows |
| logs, bills, dashboards | `ct`, `wait`, `p`, `rework`, and how many a month |

Put the file or the line behind each fact, as you would a quote: `limits: "opens a pull request, never merges"  # agents/fix-writer.md, "do not merge"`. A number nobody measured gets a `?`.

## Shapes that work
**The one who makes it does not check it.** A checker that has read the reasoning agrees with it. Give the check to another agent that gets only the result, or to a person. The same model may do both; the same conversation may not.
```
agent writer   "Fix writer"    icon: spark  tint: #4f46e5  limits: "changes a branch, never merges"
agent reviewer "Fix reviewer"  icon: check  tint: #7c3aed  limits: "comments only, changes nothing"
step  fix      "Write the fix"  at: 2,0  by: writer    limits: "never merges"
step  review   "Review the fix" at: 3,0  by: reviewer  limits: "sees the change, not the chat"
step  merge    "Merge it"       at: 4,0  by: lead      review: human

fix -> review        "change"
review back fix      "misses a case"  rework: 20%?
review -> merge      "change, remarks"
```
**Sort first, cheaply.** One agent only sorts. What it is unsure of goes to a person, and the way there is on the map with its share.
**Someone conducts.** When one agent decides who works next, that is a job too: "Shift planner". On a business map, let it do one step and hand on. For a map of the team itself, `lead runs writer` draws a ring with the conductor in the middle.
**Many at a time.** Five sub-agents that each read one contract are one job: one agent, one step, with `role: five at a time`.
**A rule stays a rule.** "Send after three days", "refuse above 200 euros", "format as JSON" need no judgement. That is a `system`, also when a language model happens to run it.

## When not to split
Draft, reread and tidy up in one go, with one limit and one reader, is one job and one step. Tools, prompts and retries are not jobs. If the reader would not miss it, leave it out: six agents on a map is a lot, and most small businesses need one or two.

## Reading your own job off a map
The map also works the other way round. An agent that is about to work in a process can ask it what its job is:

```bash
node "$KIT" job proposed.flow            # who does which job
node "$KIT" job proposed.flow reviewer   # one job as a card: what starts it, what to look up, limits, who gets the result, who checks
```

Give each agent only its own card. If the card leaves something open, such as what to do with a case it cannot handle, the map has a gap: close it on the map, not in the prompt, so that the people who read the map know it too. When the prompt of an agent changes, change the map in the same pull request; `node "$KIT" diff` shows the difference as a picture.
