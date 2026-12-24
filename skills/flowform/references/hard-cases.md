# Awkward cases, and how to map them

Look for the heading that matches; there is no need to read it all.

- [Several processes in one call](#several-processes-in-one-call) · [Batches](#batches) · [A pile](#a-pile) · [Things done side by side](#things-done-side-by-side) · [Done again and again](#done-again-and-again) · [The second round is shorter](#the-second-round-is-shorter) · [Several ways in](#several-ways-in) · [It depends](#it-depends) · [Two people, two stories](#two-people-two-stories) · [The rule and what really happens](#the-rule-and-what-really-happens) · [Busy season](#busy-season) · [Time that is not clear](#time-that-is-not-clear) · [The steps and the total do not match](#the-steps-and-the-total-do-not-match) · [Shares that are not clear](#shares-that-are-not-clear) · [Shares count from the gate](#shares-count-from-the-gate) · [Nobody checks how it ended](#nobody-checks-how-it-ended) · [Called off at any time](#called-off-at-any-time) · [Waiting for the outside world](#waiting-for-the-outside-world) · ["Where is it?"](#where-is-it) · [Phone calls and interruptions](#phone-calls-and-interruptions) · [Rules in someone's head](#rules-in-someones-head) · [Old tools and paper](#old-tools-and-paper) · [Fixed rules or AI](#fixed-rules-or-ai) · [One very big process](#one-very-big-process)

## Several processes in one call
People jump from quoting to invoicing to hiring. Ask of each sentence: what is going through here? A quote, an invoice and a new hire are three units, so three maps. Map the one you were asked for, or the one with the most pain times volume. List the others when you hand over, with the best quote from each.

Watch for a change of rhythm. "For each booking I send a form, and at the end of the month I send the accountant everything" is two processes: one per booking, one per month.

## Batches
"Every Friday I do all the timesheets, about two hours for the thirty of them."
- Work for one: 2h / 30 = `ct: 4m  # "two hours for the thirty"`
- Waiting for one: they come in all week, so on average half the interval: `wait: ~3d?`
- The wait is your own sum from the rhythm, so it keeps its `?`.

The same goes for a fixed slot. "We order steel on Thursdays" means a request lies there half a week on average: `wait: ~3.5d?  # ordered once a week, on Thursdays`.

## A pile
"There are fifteen pairs in that drawer." A pile is not a share: it says how long things lie there, not how many go wrong. Divide it by how many come in: fifteen in the drawer and five new ones a day is `wait: 3d  # 15 in the drawer, 5 come in a day`. If they never move at all, ask how many end up there in a month.

When a pile comes in all at once ("sixty orders are there when I start at three, done by half past five"), each one waits half of the time the pile takes, on average: `ct: 2.5m`, `wait: ~75m?`.

## Things done side by side
The tools add everything on one way one after the other. When the office orders the parts while the crew books the van:
- If the same person does both and one of them is short, make it part of the other step.
- If both matter, draw both in line, give the long one its `wait:`, and leave the `wait:` off the short one. The calendar time then stays right and the work of both still counts.
- Say so on the arrow and on the thing itself, so that nobody misses it: `order -> permit "meanwhile"` and `role: panels take 3 weeks, while the papers are out`.

## Done again and again
- Sent back to be repaired: `back` with `rework:`. "One in five comes back" is `rework: 20%`.
- Chasing the same person three times: one step, "Chase the deposit", with the time of all the tries together: `ct: 15m  # "three calls, five minutes each"`, and the whole wait.
- Several rounds with the customer ("usually two rounds of changes"): one step for the round with the time of both, and the number of rounds in `role:` or the comment.
- The customer wants a change after seeing it: lead the `back` arrow to the step that makes the change, not to the one that sends it.

## The second round is shorter
`back` repeats every step in the loop at its full time. Often the second round is quicker: "they send it back, I add the page in ten minutes, and then it lies there another two weeks". Give it a gate and steps of its own, and let it rejoin the main way.
```
gate  miss   "Anything missing?"  at: 4,0
step  book   "Book the visit"     at: 5,0  by: office
step  fix    "Add what's missing" at: 4,1  by: office   ct: 10m   # "ten minutes"
step  again  "Check it again"     at: 5,1  by: council  wait: 14d # "another two weeks"

miss -> book  "no"   p: 75%
miss -> fix   "yes"  p: 25%   # "one in four"
fix -> again
again -> book
```

## Several ways in
Phone, web form and WhatsApp that lead to the same first step are one trigger with `role: phone, web form, WhatsApp`. Draw separate triggers only when they lead to different first steps.

## It depends
Take the usual case and say how usual: `ct: ~40m  # "anything from 20 minutes to two hours, mostly around 40"`. If two kinds of case really go different ways, that is a gate: "Big job?". If a kind of case is rare, leave it off and mention it.

## Two people, two stories
The owner says a reply goes out the same day; the assistant says Thursday. Take the one who does the work, mark it `?`, and keep both: `wait: 3d?  # owner: "same day"; assistant: "honestly, Thursday"`. The gap is a finding. Put it to them kindly, as a question.

A list, a tally or a till beats what anyone remembers, also when it is the boss who remembers. "Hardly ever", says the driver; one in fifteen, says the list: map the list, and ask whether the weeks it covers were normal ones.

The same person can also contradict themselves. Later and more exact usually wins ("about a week… well, last month it was nine days").

## The rule and what really happens
"We answer within 48 hours, that's the rule. Lately? Four days." Map the four days, and keep the rule in the comment. The distance between the two is a finding; it is not a number on the map.

What they wish for ("I'd love to say no within the hour") goes to the proposal, as a target with a `?`.

## Busy season
Map a normal month. Put the season in `volume:` ("~40 requests a month, 90 in May") and in what you hand over. A time that changes with the season gets the normal value, with the other one in its comment: `wait: 7d  # "a week, three in spring"`. If the process itself changes in season, that is a second map.

## Time that is not clear
| They say | Write |
|---|---|
| "a couple of minutes" | `ct: ~2m` |
| "ten to twenty minutes" | `ct: ~15m` |
| "half a day" of work | `ct: 4h` |
| "half a day" of lying there | `wait: ~0.5d` |
| "an hour, with the phone going all the time" | `ct: 1h`; the interruptions are part of it |
| "a full day" of work | `ct: 8h` |
| "takes me all of Friday" for one | `ct: 8h`; for a pile, divide it |
| "next morning" | `wait: ~16h` |
| "same day" | `wait: ~4h?` |
| "within the week" | `wait: ~5d` |
| "two weeks" | `wait: 14d` |
| "a month or so" | `wait: ~30d` |
| "it takes three days" from start to finish | take off the work you know; the rest is `wait` |
| "quick", "no time at all" | `ct: 5m?` |
| "forever", "drags on" | your best reading with `?`, and ask |
| "a while", "sometimes", "it varies" | nothing, unless a total tells you; you could be wrong by more than double, so ask |
| nothing | leave it out, and ask |

One wait that covers two steps ("four days until it is checked and sent") goes on the first of the two. Leave it off the second, and say so in the comment.

Time that a machine runs alone (an oven, an upload, a drying coat) is `wait` for the business, even though something is happening. So is a notice period or a cooling-off time: put it on the step or end it leads to, say in `role:` that it is agreed, and do not count it as a delay you could remove.

## The steps and the total do not match
"Two weeks, start to finish", but the steps they told you add up to ten days. Keep the steps, do not stretch them until they fit, and ask: `# ask: the steps come to 10 days and you said two weeks. Where do the other four go?` The missing days are usually a wait that nobody sees as a step, and often the best thing you find.

## Shares that are not clear
| They say | Write |
|---|---|
| "twelve out of forty" | `p: 30%` |
| "about half" | `p: ~50%` |
| "one or two a week", of forty a month | `p: ~15%  # "one or two a week", about 6 of 40` |
| "most" | `p: 80%?` and the rest `20%?` |
| "hardly ever" | leave the way off, or `3%?` if it hurts when it happens |
| "some" | `p: unknown`, and ask |
| "I have never counted" | `p: unknown`; ask them to keep a tally for two weeks |

When you know all the ways but one, the last one is the rest: `# the other 18 of 40`.

## Shares count from the gate
`p:` is a share of those who reach that gate. Sixty drawings come in, six are turned down at the first gate, and twelve become orders: the first gate gets `p: 10%`, and at the second it is 12 of the 54 that got a price, `p: 22%  # 12 of the 54 that get a price`. Not 20%.

- One total for several places ("half of them never buy", some before the visit and some after): put the whole share where most of them leave, or split it as best you can with a `?` on each. Say so in the comment, and `ask:` how it splits.
- In a proposal, a new way out in front of a gate changes the shares behind it, although nothing there has changed: the same 12 orders are now 12 of 50. Work them out again and mark them `?`.
- Following up on people nobody follows up today: nobody knows what it will bring. Use a low target, clearly below what the ones who answer by themselves do: `p: 5%?`. Say that it is a target, and do not turn it into money.

## Nobody checks how it ended
"We send it off and never hear." The run is `done` when their part is done. Write what nobody knows in the end's `role:` ("nobody checks if it worked") and ask: `# ask: would you know if it had not worked?` Only when they told you that things do get lost there is it an end of its own, with `status: dropped` and `p: unknown`.

## Called off at any time
"One in six gets cancelled, whenever." One gate is enough, not one after every step. Put it where the most work has already been done, lead it to an `aside` end, and write `role: can come at any point`.

## Waiting for the outside world
Give the outside party the step: `step sign "Sign the contract" by: client wait: 6d  # "they take about a week"`. It shows in grey, its waiting counts, and nobody in the business gets blamed for it. If some never answer, the step is followed by a gate, and one way out is `dropped`.

## "Where is it?"
Customers who ring to ask where things stand are the price of a long wait. Put them next to that wait. The short way is `role: customers ring to ask` on the waiting step. If the calls are part of what hurts, let the customer stand on the map under it with an arrow to whoever picks up: `client asks office "ten calls a day"` (both then need an `at:`). Count hours only if they said how long a call takes.

## Phone calls and interruptions
Being interrupted is real work without a unit. If they say how many calls a day, map "Answer the phone" as its own process with the call as its unit. Otherwise put it in what you hand over.

## Rules in someone's head
"I just know", "you get a feel for it", "only Ruth can do that": put a `knowledge` thing under the step, name whose head it is in, and fill it in in `notes.json` with `"k": "head"`. If the words show the rule ("if it's a north wall I add ten percent"), write the rule into `knows`. These rules are what an assistant would need, and most calls hold two or three.

## Old tools and paper
Paper, a whiteboard, a notebook: `store`, with `role: on paper`. Software nobody can connect to: `system … api: none`. Copying from one to the other by hand is a step of its own, and usually a good one to remove.

## Fixed rules or AI
A calendar reminder, an auto-reply, a form that fills a sheet, a payment link: these follow fixed rules. Draw them as `system`, and when they do a step, `by:` that system. An `agent` reads, judges, drafts or talks, and can be wrong in ways nobody planned, which is why it needs `limits:`.

## One very big process
Draw the whole thing with 6 to 8 steps first. Then give the one or two steps that matter their own map with `drill:`. A reader opens the detail when they want it.
