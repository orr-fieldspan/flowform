# AI agents: one job each

- [Start from the work](#start-from-the-work) · [A job, not a product](#a-job-not-a-product) · [Finding the jobs](#finding-the-jobs) · [How it does the job](#how-it-does-the-job) · [Where the facts are](#where-the-facts-are) · [Shapes that work](#shapes-that-work) · [What it costs](#what-it-costs) · [When not to split](#when-not-to-split) · [Reading your own job off a map](#reading-your-own-job-off-a-map)

## Start from the work
A team of agents is mostly described as a list: this one does this, that one does that, and here is what they are connected to. Do not draw the list. It shows a dozen boxes with lines between them, and nobody can tell from it what happens to a bug between the report and the fix.

Take **one thing that goes through**, such as one bug, one mail or one clip, and follow it: what is it when it comes in, who has it first, what do they turn it into, who gets that, where does it wait for a person, where is it sent back, how does it end? "Report, then cause, then change, then remarks, then merged change" is the spine of the map, written on the arrows from step to step. The agents come second, as the ones who do the steps, and their tools and models last.

## A job, not a product
Three things get mixed up when people talk about AI:

| | Such as | On the map |
|---|---|---|
| the job | writes the fix, checks the fix, drafts the reply | the `agent`, named after it. In the picture it wears the hat of that job |
| what runs it | Claude Code, a help-desk product, a script on a server | `runtime:` on the agent |
| the model it uses | Gemini, Claude, GPT | `model:` on the agent, or on its runtime |

One Claude Code can do six jobs in a process, and one Gemini can sit behind six sub-agents. So "Claude Code" or "Gemini" as a single worker on the map hides exactly what the reader needs: which job is weak, who checks it, and what it may do alone. "We use Claude for everything" is where the work starts. Ask, or read, what "everything" is.

```
zone   laptop      "Lead's laptop"  kind: local
system claude_code "Claude Code"    on: laptop  as: lead  model: Claude Opus
agent  finder  "Bug finder"    runtime: claude_code  goal: "the cause, with the line it is on"  limits: "reads only"
agent  writer  "Fix writer"    runtime: claude_code  goal: "the smallest change that passes the tests"  limits: "a branch, never main"
agent  critic  "Fix reviewer"  runtime: claude_code  model: Gemini 3 Pro  goal: "nothing merged that breaks something else"  limits: "comments only"
```
Whatever several agents share is said once, on the line of the runtime: where it runs (`on:`), whose login it uses (`as:`), the model. An agent's own line wins over that, and what holds for only one of them, such as the login to one portal, stands only there. Nobody needs a `system` line for it, though: `runtime: Claude Code` with the plain name is enough.

| Key on an agent | Write |
|---|---|
| `goal` | what is true when the job is done, not what it does: "every invoice matched or explained" |
| `limits` | what it never does alone, in under 50 letters. The picture shows it on each of its steps |
| `runtime`, `model` | the name, or the short name of a `system` or `model` line. Nobody knows it? Leave it out and ask |
| `tools` | everything it can open or use, and in brackets what it may do there: `"web browser, mail (drafts only)"`. Or `none`, or `unknown` |
| `how` | what it goes through, in order: `"Does the source exist? Does it say this?"`. A question mark or a semicolon ends each point |
| `instructions` | where its prompt or its skill stands: `./skills/fact-check/SKILL.md`, or an https address. Several with commas |
| `icon` | another hat, if the one it gets does not fit: pen, search, check, mail, calendar, calc, shield, globe, chat, headset, helmet, captain |

What its steps `reads`, `writes` or `calls` counts as something it can open. Draw that arrow for the few things the reader should see in the picture; the rest stays in `tools:`.

## Finding the jobs
Go through every place where AI does something and answer seven questions. When two places differ in **any** of the last three, they are two jobs.

1. What sets it off, and what is it given?
2. What can it open by itself? (`tools:`)
3. What does it go through, and where is that written? (`how:`, `instructions:`)
4. What does it hand over, and to whom?
5. What may it never do alone? (`limits:`)
6. Who checks it, and against what?
7. What happens with a case it cannot do?

Name the job as you would name a seat: a thing and what happens to it. "Bug finder", "Fix writer", "Fix reviewer", "Reply drafter". Not "Agent 2", "Claude", "AI assistant" or "Sub-agent".

One person who does it all in a single chat window is the usual case. The jobs are still there: look for the moments where that person says "and now check that" or "now write it for the customer".

## How it does the job
A fact checker on a map raises three questions at once: can it open the web, what does it look at, and where is that written? Answer them on its line:
```
agent checker "Fact checker"  limits: "never rewrites, only marks"  tools: "web browser, past issues (read only)"  how: "Is there a source? Does the source say this? Are names, dates and numbers right?"  instructions: ./skills/fact-check/SKILL.md
```
- **`tools:` comes from its settings and permissions,** not from what its prompt hopes for. A sub-agent file of Claude Code without a `tools` line gets every tool there is, so "it only reads" is then a request and no lock. An agent that is handed a text and hands one back has `tools: none`, and the reader should know that.
- **`how:` is its prompt, boiled down** to three to five points in its own order. Tone, format and examples stay behind the link. What went wrong last month belongs in it.
- **`instructions:` is looked up from the folder of the map.** Maps in `maps/`, skills in `skills/`? Then it is `../skills/fact-check/SKILL.md`. It becomes a link on the page when you add `--repo https://github.com/you/repo/blob/main` to `book`. Whoever may not see that repository cannot open it, so for the client the points in `how:` have to do.
- **Nobody knows?** Leave it out, or write `tools: unknown`. `confirm` turns it into one question to the client.

Then hold the three against each other, and against the limits. This is where the findings are:
- **A limit in the prompt is a request. A limit in the tools is a lock.** It "never sends", but its access lets it send? Say so when you hand over.
- **A checker that can open nothing checks from memory.** That will do for tone. It will not do for facts.
- **One long chat has one set of tools.** The job that only judges could change what it judges.
- **What it opens has data in it.** Mail and customer lists go to its model too: see "Zones" in `language.md`.

A step that a person does can have `how:` as well: `step price "Price the job"  by: owner  how: "Which job was like it? How long did that take? What is different here?"`. Ask for it wherever only one person can do the step. In the proposal the same points move to the agent that prepares it, and they are the first draft of its instructions.

## Where the facts are
A team of agents can be mapped without a call, because it is written down. Treat these files as you would treat a transcript: they say what should happen. Logs, tickets and the person who runs it say what does.

| Look at | It tells you |
|---|---|
| `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, a system prompt | the job of the main agent, and rules for all of them |
| one file per sub-agent, such as `.claude/agents/*.md` | usually one job per file: its name, what it may use, what it must return |
| code that calls a model | one job per prompt with an aim of its own, not one per call. The same prompt run on 20 items is one job |
| a workflow in n8n, Zapier or Make | the AI blocks are jobs; the other blocks are fixed rules, so `system` |
| what such a file leaves out | In Claude Code, an agent without a `model` runs on the model of whoever starts it, so write that one. Without `tools` it can use everything there is. Nothing about what it may not do is `limits: none`. These are findings: say them when you hand over. What nobody said on a call is `unknown`, and a question |
| tool lists, connected accounts, permissions | `tools:`, with what it may do there in brackets |
| the numbered list in a prompt or a skill, "look at", "make sure" | `how:`, in its order |
| "never", "do not", "ask before" | `limits:` |
| evals, thresholds, retries, "if confidence is below" | gates, and `back` arrows. Of 22 drafts 11 went back, two of them twice: `p: 11/22  max: 2`, the share that is sent back and the most rounds it ever took |
| logs, bills, dashboards | `ct`, `wait`, `p`, `cost`, and how many a month |

Put the file or the line behind each fact, as you would a quote: `limits: "opens a pull request, never merges"  # agents/fix-writer.md, "do not merge"`. A number nobody measured gets a `?`. A file that nothing starts any more is not on the map; mention it when you hand over.

What you find in the logs belongs on the map where it happens: as the share on an arrow (`p: 4/26  # stopped before the end`), or in the `role:` of a step ("3 sources empty for 15 weeks"). How long a whole night run takes goes into the `role:` of its trigger: `role: Wednesday at 2, about 50 minutes`. On a step of the first agent it would read as if nothing happened for 50 minutes. The clock is on the person who takes it up: `wait: 7h  # "starts at two, one of us reads it at nine"`. What the single agents need is only worth a number when somebody waits for it. A run can stop at any of its steps: see "At any time" in `hard-cases.md`.

Names of people, keys, tokens and addresses in those files stay off the map.

## Shapes that work
**Whoever makes it does not check it.** A checker that has read the reasoning agrees with it. Give the check to another agent that gets only the result, or to a person. The same runtime may do both, the same conversation may not, and another model sees other mistakes.
```
step  fix      "Write the fix"  by: writer
step  review   "Review the fix" by: critic    # gets the change, not the chat that led to it
step  merge    "Merge it"       by: lead      review: human

fix -> review        "change"
review back fix      "misses a case"  p: 20%?  max: 3
review -> merge      "change, remarks"
```
**Sort first, cheaply.** One agent only sorts, on a small model. What it is unsure of goes to a person, and the way there is on the map with its share.

**One leads, others help.** "Claude plans the trip" can be one agent, or a lead that hands out the work and helpers that go off and look. Ask which. Leading is a job too, with steps of its own: where it hands out, and where it puts the parts together. The steps that it starts it `runs`:
```
agent lead    "Trip lead"     runtime: claude_code  tools: "its two helpers, web browser"
agent routes  "Route finder"  runtime: claude_code  tools: "web browser"
agent beds    "Bed finder"    runtime: claude_code  tools: "web browser"
step  split   "Hand out the work"       by: lead
step  fly     "Find the way there"      by: routes
step  sleep   "Find the beds"           by: beds
step  join    "Put the parts together"  by: lead

lead runs fly
lead runs sleep
split -> fly     "brief"
split -> sleep   "brief"
fly -> join      "flights"
sleep -> join    "beds"
```
A lead runs steps, not agents: with `lead runs routes` the route finder would stand on the map twice. Its own steps, such as handing out, need no `runs`. The picture puts the lead, in a captain's hat, at the head of a stage with everybody who works for it, and the work keeps its own road through them. An agent that only picks what comes next, such as the next bug, needs no `runs`. That is a step of its own, and the work moves on from there.

It goes wrong between the lead and its helpers, so ask about that:
- **What does each helper get, and what does it never see?** Helpers do not see each other's results. If the bed has to be where the train arrives, one of them goes first, or somebody reads the whole.
- **What does the lead do with the parts?** Put them under each other, or look whether they fit? If it does not look, a person finds out.
- **After a remark, who starts again?** All of them, so that what was right changes too, or only the one it concerns?
- **What can each of them open?** A helper whose file has no `tools` line can open whatever the lead can.

`node "$KIT" examples trip-plans` shows such a team from the call to the proposal, with its files and what changes in them.

**Many at a time.** Five copies that each read one contract are one job: one agent, one step, with `times: 5  parallel: 5`.

**A rule stays a rule.** "Send after three days", "refuse above 200 euros", "format as JSON" need no judgement. That is a `system`, also when a language model happens to run it. So is a fixed reply that goes out by itself, such as the emergency number at night: a step of its own by the `system`, or a few words in the `role:` of the step where it happens.

## What it costs
`cost: 0.04 USD` on the `model` line, or on the agent, counts each time a step uses it. Take it from the bill: what a month cost, divided by the runs. `numbers` then shows what one run and one month cost.

## When not to split
Draft, reread and tidy up in one go, with one limit and one reader, is one job and one step. Tools, prompts and retries are not jobs. If the reader would not miss it, leave it out: six agents on a map is a lot, and most small businesses need one or two.

## Reading your own job off a map
The map also works the other way round. An agent that is about to work in a process can ask it what its job is:

```bash
node "$KIT" read proposed.flow                # the whole process in words: who takes part, the steps, the ends
node "$KIT" read proposed.flow --for critic   # the brief of one of them: goal, limits, what it can use, how it goes about it, what reaches it, where its result goes
```
For an agent that does not exist yet, that brief is the first draft of its instructions. `node "$KIT" examples bug-reports` prints two such drafts, written as skills.

Give each agent only its own brief. If it leaves something open, such as what to do with a case the agent cannot handle, the map has a gap: close it on the map, not in the prompt, so that the people who read the map know it too. When the prompt of an agent changes, change the map in the same pull request; `node "$KIT" diff` shows the difference as a picture.
