# The proposal

The proposal is today's map with a few things changed. The owner should see their own business, better, not somebody else's software. Follow the same piece of work along the same path: they should be able to say where it moves faster now, and who has it at each point.

## Where to look, in this order
Begin with what they wished for on the call, in their words, and with what they have tried already. What they tried without effect ("we text them all, nobody answers") comes back only if you can say what is different this time, on the map too: `# note: the mail in March asked for a reply; this one has a button`. `look` reminds you when both maps speak of the same means. What did help once and stopped is worth more than any new idea ("a student drew the simple ones for us that summer"): ask why it stopped, and bring it back in a way that lasts.

1. **What is dropped.** Runs that just stop are money already paid for and lost. Following up is cheap and rarely argued with.
2. **What lies waiting for one person.** A long `wait` before a short `ct` means the work is small and the queue is the problem. Let someone or something prepare it, so that the busy person only decides. The longest wait of today is the first thing they will ask about. When it has to stay, a `# note:` right below that step says why: "these days stay, because the owner puts gardens in the same village together". The client reads it under the picture, and `look` reminds you.
3. **What is typed twice.** Copying between tools is a `system` job.
4. **What only one person knows.** Write it down where the step can read it. Do this before any agent, because the agent needs it too.
5. **Work done from scratch each time.** Drafts from the last ten good ones.

Leave alone what works, what people enjoy, and what customers come for.

## Who does the new step
| The work | Give it to |
|---|---|
| always the same rule: remind after 3 days, copy a field, book a slot | `system` |
| reading free text, sorting, drafting, answering a common question | `agent` with `limits:` |
| a price, a promise, a refusal, anything about health, law, money or an upset customer | a person, with `review: human`, on work an agent prepared |
| rare, odd or angry cases | the person who does them today; keep that way on the map |

## Patterns that fit most small businesses
**Prepare, then sign.** The agent drafts, the person checks in a tenth of the time.
```
agent quoter "Quote drafter"    goal: "a price the owner can stand behind"  limits: "sends nothing by itself"
step  draft  "Draft the quote"  by: quoter
step  price  "Check the price"  by: owner   wait: 1d?  ct: 10m?  review: human
```
**Chase, then hand back.** Nobody is forgotten, and a person takes over when it matters.
```
system chaser "Reminder"  icon: clock
step   chase  "Ask again, twice"  by: chaser  wait: 1w?  channel: email  role: the same two messages for everyone
```
That is a fixed rule, so it is a `system`. It becomes an `agent` when it has to understand the answers. (The signs that `icon:` knows are listed in `language.md`, under "How it looks".)
**Sort at the door.** The agent reads what comes in, answers the plain ones, and passes on the rest with a summary.
```
gate sorted "Can it answer?"
sorted -> answer  "yes"              p: 60%?
sorted -> person  "no, with a summary"  p: 40%?
```
**Tell the one who needs it.** Two work at the same time, and one of them lacks what the other finds out. Then the change is an arrow: the one who finds it out goes first, and hands it over.
```
read -> price    "surface, metres"    # today both start with the tender alone, and the price is for the wrong surface
```
**Write it down once.** The memory becomes a `knowledge` thing that grows: each finished job adds what it really cost.
**Stop it before it starts.** A reminder the day before, so that fewer people cancel, happens before the trigger, so it is not a step on this map. Put the lower count you aim for into `volume:`, say in its comment what it was, and mention the reminder when you hand over. `numbers` then compares a month with a month.

## Keep it honest
- **Limits in plain words.** "Never sends a price the owner has not approved" beats "human in the loop". Write them once, on the agent; the picture repeats them on each of its steps.
- **One job, one agent.** Something that asks the suppliers and then compares their answers has two jobs with two different limits. Show both, and who checks what; `agents.md` has the shapes.
- **A check that comes after the moment they wait for,** such as a call after a month, makes the whole longer. Mark that moment in both maps: `hard-cases.md`, "A check weeks later".
- **Use what they have.** A message goes out on the channel they already use with their customers. A tool they would have to buy is a decision of its own: name it as an example when you hand over, not on the map.
- **Show where the agent fails.** If it can only do 60%, the other 40% still need a way, a person and a time. When the gates are used up already, say it on the step: `role: what it cannot read goes to the office`.
- **Take away the cause.** Say in one sentence why it goes wrong today. If that sentence is still true on the proposed map, the better number is only a wish.
- **New numbers are targets.** Mark them with `?`. Checking takes time too: a signed-off draft is not free.
- **Set low targets.** A few of the silent ones coming back is `p: 5%?`. What depends on somebody remembering gets rarer, not zero. If the result is better than you said, nobody minds.
- **Do not count agent minutes as savings.** `numbers` counts people's hours only.
- **Before a machine writes to anyone, ask who else reads that phone.** A reminder about a divorce, a test result or a debt can land in front of the wrong person. Then the message only says "please ring us".
- **A new daily task has its own price.** "Look at the list every morning" belongs to no single request, so no sum contains it. Say it in the message: "ten minutes every morning".
- **A shorter wait is worth as much as less work.** An answer in one day and not eight may win more jobs, but do not put a number on that unless the client did.
- **Money only from their mouth.** When they said what one is worth, write it on the end (`income: ~1800 EUR`), today and in the proposal. `numbers` then shows a month of both. The second one is a target, so say "if two more in ten say yes", never "you will earn".
- **Say what is not on the map:** setting it up, running cost, someone to look after it, and what a mistake would cost.
- **Remove chores, not people.** Everybody who works there today keeps something that is theirs: usually the sign-off, or the cases a machine cannot do. If somebody really has no step left on this map, delete their line, and say when you hand over what they now have time for.

## Keep the comparison readable
- What stays keeps its words: a `how:` that you only rephrase shows as a changed agent. Add your points behind the old ones. A fixed day stays a fixed day too: `until tue, thu` today and `wait: 3d` in the proposal differ on the picture though nothing has changed.
- Start from a copy of `today.flow`. Same id for the same thing, also when its name or its performer changes: a paper list that becomes a shared sheet is still `list`.
- One gate more than today at most. A follow-up can do without its own gate; `layout.md`, "A side way that comes back to the main way", shows both shapes.
- Delete the `dropped` end only if those runs really get an answer now; lead them to where they go. Silent after a reminder or two is an `aside` end, such as "Closed after two tries". What still is a loss stays `dropped`, only rarer.
- Following up takes time, so the ways that go through a reminder get longer, and with them the average. `numbers` says so when it happens; repeat it in your own words, because those runs just stopped before.
- Look at the `-changes.png` that `look` saves. What is new carries a plus, what changed an equals sign, and what goes is struck through. If most of it is marked, you changed too much for one step: keep the two or three changes that answer what hurts most.
- Two stages are often easier to agree to than one: `proposed.flow` for next month, `later.flow` for after that.

## What to say with it
One sentence each: what hurts today (with its number), what changes, what stays in human hands, what it might save (from `numbers`, with "about"), what to try first and how you will both know that it worked.

## What a step knows: `notes.json`
It fills the panel that opens when the client taps a step. Add it only for the steps the call told you about, two to four are enough. The names are the ids of the maps. Every entry needs both `k` (where the know-how is: `written`, `head`, `lost` or `external`) and `loop` (do they hear how it turned out, and does it change the next one: `closed`, `partial` or `broken`).

```json
{ "main":     { "price": { "k": "head", "loop": "broken", "knows": "What similar gardens really cost", "lives": "Only the owner knows", "learns": "Prices are not checked against what a job cost in the end" } },
  "proposed": { "price": { "k": "written", "loop": "closed", "knows": "The last jobs like this one", "lives": "Past quotes, with their real cost", "learns": "Each finished job adds its real cost" } } }
```

A map inside a step has its file name as the key: `"query": { ... }` for `drill: ./query.flow`.
