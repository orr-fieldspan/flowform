# Awkward cases, and how to map them

Look for the heading that matches; there is no need to read it all. When nothing fits, go back to the one piece of work: where is it now, and what has it become?

- [Several processes in one call](#several-processes-in-one-call) · [Batches](#batches) · [A pile](#a-pile) · [Things done side by side](#things-done-side-by-side) · [Done again and again](#done-again-and-again) · [The second round is shorter](#the-second-round-is-shorter) · [Sent back past a gate](#sent-back-past-a-gate) · [Two at one step](#two-at-one-step) · [A check weeks later](#a-check-weeks-later) · [Several ways in](#several-ways-in) · [It depends](#it-depends) · [A time that holds for some of them](#a-time-that-holds-for-some-of-them) · [Two people, two stories](#two-people-two-stories) · [The rule and what really happens](#the-rule-and-what-really-happens) · [Busy season](#busy-season) · [Time that is not clear](#time-that-is-not-clear) · [The steps and the total do not match](#the-steps-and-the-total-do-not-match) · [Your shares and their count do not match](#your-shares-and-their-count-do-not-match) · [Shares that are not clear](#shares-that-are-not-clear) · [Shares count from the gate](#shares-count-from-the-gate) · [Nobody checks how it ended](#nobody-checks-how-it-ended) · [It comes in again as a new one](#it-comes-in-again-as-a-new-one) · [At any time](#at-any-time) · [Waiting for the outside world](#waiting-for-the-outside-world) · ["Where is it?"](#where-is-it) · [Phone calls and interruptions](#phone-calls-and-interruptions) · [Rules in someone's head](#rules-in-someones-head) · [Old tools and paper](#old-tools-and-paper) · [Fixed rules or AI](#fixed-rules-or-ai) · [One very big process](#one-very-big-process)

## Several processes in one call
People jump from quoting to invoicing to hiring. Ask of each sentence: what is going through here? A quote, an invoice and a new hire are three units, so three maps. Map the one you were asked for, or the one with the most pain times volume. List the others when you hand over, with the best quote from each.

Watch for a change of rhythm. "For each booking I send a form, and at the end of the month I send the accountant everything" is two processes: one per booking, one per month.

## Batches
"Every Friday I do all the timesheets, about two hours for the thirty of them." Write it as they said it: `ct: 2h  batch: 30  wait: until fri`. The tools make four minutes each of it, and half a week in the pile, because they come in all week.

- A fixed slot is the same thing. "We order steel on Thursdays": `wait: until thu`. Twice a week: `wait: until tue, thu`.
- Write a fixed day on one step only, the first that has to wait for it. The van goes out on Tuesday and Thursday and is packed the evening before: `wait: until mon, wed` on the packing, then `wait: 12h` on the delivery. With `until` on both, the days count twice.
- The pile may hold something else than your unit. "One round with the van takes two hours, for about seven orders": the unit is an order, so `ct: 2h  batch: 7`.
- "Last day of the month, all in one go" is `wait: 15d  # "last day of the month", so half a month on average`, with its `batch:`.
- Two days to dry, and then the crane on Thursday: no key says both. Write the average, and how you got there: `wait: 5.5d  # "two days", then half a week until the next Thursday`.
- When the whole pile is there from the start ("sixty orders when I sit down at three, done by half past five"), leave the wait out: `ct: 2h 30m  batch: 60`. The clock then counts the two and a half hours, the work two and a half minutes each.

## A pile
"There are fifteen pairs in that drawer." A pile is not a share: it says how long things lie there, not how many go wrong. Divide it by how many come in: fifteen in the drawer and five new ones a day is `wait: 3d  # 15 in the drawer, 5 come in a day`. If they never move at all, ask how many end up there in a month.

## Things done side by side
The office orders the parts while the crew applies for the permit. Two arrows out of a step mean exactly that, and the step where they meet waits for the slower one:
```
sign -> permit       "signed plan"
sign -> order        "parts list"
permit -> install    "approval"
order -> install     "parts"
```
The clock counts the longer way, the hours of work count both. Give each its own `wait:`. If one of the two is short and the same person does both, make it part of the other step.

The two have to meet again, at a step or at the same end. If each runs on to an end of its own, the picture counts a request only at the end it reaches last, and the shares at both are wrong.

## Done again and again
- Sent back to be repaired: `back` with its share. "One in five comes back" is `p: 20%`. If it never happens twice, add `max: 1`.
- Chasing the same person three times: one step, "Chase the deposit", with `ct: 5m  times: 3  # "three calls, five minutes each"`. `times:` repeats the `wait:` as well, so give the days between two calls, not all of them.
- Several rounds with the customer ("usually two rounds of changes"): one step for a round, with the time of both sides, and `times: 2`.
- The customer wants a change after seeing it: lead the `back` arrow to the step that makes the change, not to the one that sends it.

## The second round is shorter
`back` repeats every step in the loop at its full time. Often the second round is quicker: "one in four comes back, I add the page in ten minutes, and then it lies there another two weeks". Say on the arrow what the extra round takes, and that counts instead:
```
check back book  "page missing"  p: 25%  ct: 10m  wait: 2w  # "one in four", "ten minutes", "another two weeks"
```
The two times are the whole extra round, so write both: one that you leave out counts as nothing. The ten minutes count for whoever does the step it goes back to. When it takes another way or several people, give it a gate and steps of its own, and let it rejoin the main way.

## Sent back past a gate
A client looks at a proof and says yes, wants changes, or never answers. "Of twenty-four, ten came back with something, and four never said another word." Drawn as three answers of one gate, the ten meet that gate a second time, some of them stop answering then, and the picture says 29% where the call says 4 of 24. When the counts are of all requests, once each was over, let the way back start one step earlier. The gate then gets what comes out in the end:
```
look back draw   "changes"      p: 10/24  max: 2  ct: 20m  wait: 2d  # "ten", "three of those twice", "twenty minutes, and another two days"
look -> reply    "their answer"
reply -> make    "yes"          p: 20/24  # the other 20 of 24
reply -> silent  "no answer"    p: 4/24   # "four never said another word"
```
A quote goes the same way: "half want a change, and in the end six in ten sign". The change is a `back` out of the step where they look at it, and the gate behind that step asks only whether they sign. Then think what the round holds. When a new price has to wait for the supplier and for Sunday once more, those days belong into its `wait:`.

The same from further on. Six of thirty come back after the end, and on their way they meet the first gate a second time. There some of them leave as well, so the four that got stuck there show up as 17% and not as 13%. If the four were counted over everything that came in, write what the extra round takes on the arrow itself (`ct:`, `wait:`, as above). Then nobody passes that gate twice, and the shares stay as they were counted.

## Two at one step
- They do it together: `people: 2`. The hours count twice, the clock once.
- One does it and the other has to be there, holds the ladder or signs: `by:` the one whose hours count, the other one in the `role:`.
- Each has work of their own in it: two steps, one after the other or side by side.
- They take turns: one seat for both, named after what it is: `role lead "Lead of the day"  role: the two owners, by turns`.
- It gets done, but nobody could say which of the two does it: write the firm, `role shop "The shop"`, and ask.
- Each thinks that the other one does it: see "Two people, two stories".

## A check weeks later
"Four weeks on we ring and ask how they are." That call is part of the story, but it makes the whole thing four weeks longer, and nobody waits for that. Give the moment that counts a name, on the step where the work is really out:
```
step  give   "Hand over the pair"   by: tech  ct: 15m  mark: "Patient has them"
step  ask    "Ring after 4 weeks"   by: desk  wait: 4w  ct: 5m

give -> ask  "patient's number"
```
The picture and `numbers` then tell both times. Quote the first one. In a proposal that adds such a call, give today's map the same `mark:`, so that both show the time people wait for. The whole gets longer only because somebody rings now; say so. Do not lead the call to an end of its own beside the bill (see "Things done side by side").

## Several ways in
Phone, web form and WhatsApp that lead to the same first step are one trigger with `role: phone, web form, WhatsApp`. Draw separate triggers only when they lead to different first steps, and say how the runs split: `form starts read p: 70%`, `call starts note p: 30%`.

## It depends
Take the usual case and say how usual: `ct: ~40m  # "anything from 20 minutes to two hours, mostly around 40"`. If two kinds of case really go different ways, that is a gate: "Big job?". If a kind of case is rare, leave it off and mention it.

## A time that holds for some of them
The insurer pays after thirty days, private customers pay at the counter. One `wait: 30d` on "Pay the bill" is wrong for half of them. When the two ways already have an arrow or a step each, put the time there. If not, and the difference is big, it is a gate: "Insured?". And if nobody said how long the others take, theirs is a question, not the thirty days. If it is small, take the average and show the sum in the comment.

Extra work that only some of them need, before they all go on the same way, is no gate either. The average goes on the step, and what goes wrong into its `role:`, or the picture hides what you found: `step check "Check the price"  by: estimator  ct: 9m  role: 6 in 20 are wrong, half an hour each  # 30m times 6/20`.

Is it the very last thing on the map, and the call was not about getting paid? Then spare the gate: let the map end with the bill, write `role: firms pay after 30 days` on that end, and ask about the others.

The same goes for a gate at the end of a try: "a yes comes within ten minutes, and after half an hour I give up". Write `wait: 10m` on the arrow of the yes and `wait: 30m` on the arrow of the no, not half an hour for both.

## Two people, two stories
The owner says a reply goes out the same day; the assistant says Thursday. Take the one who does the work, mark it `?`, and keep both: `wait: 3d?  # owner: "same day"; assistant: "honestly, Thursday"`. The gap is a finding. Put it to them kindly, as a question.

A list, a tally or a till beats what anyone remembers, also when it is the boss who remembers. "Hardly ever", says the driver; one in fifteen, says the list: map the list, without a `?`, because somebody counted it. Ask whether the weeks it covers were normal ones.

Each says the other one does it? Then, as far as you know, nobody does. A step would tell the owner that it happens. So end the run where the work is really over, say there what is missing (`role: the call after four weeks: each thinks the other makes it`), and put it to both as a question. If things get lost that way, it is a `dropped` end.

Was one of them out of the room when the other spoke? What would surprise or embarrass the one who was out stays out of a message that both read; ask the one who spoke, alone. Plain facts, such as how long something takes, can go in.

The same person can also contradict themselves. Later and more exact usually wins ("about a week… well, last month it was nine days").

## The rule and what really happens
"We answer within 48 hours, that's the rule. Lately? Four days." Map the four days, and keep the rule in the comment. The distance between the two is a finding; it is not a number on the map.

A rule that nobody follows, such as a no-show fee that is never charged, is not a step. Write it in the `role:` of the place where it should happen, and mention it when you hand over.

What they wish for ("I'd love to say no within the hour") goes to the proposal, as a target with a `?`.

## Busy season
Map a normal month. Put the season in `volume:` ("~40 requests a month, 90 in May") and in what you hand over. A time that changes with the season gets the normal value, with the other one in its comment: `wait: 1w  # "a week, three in spring"`. If the process itself changes in season, that is a second map.

## Time that is not clear
| They say | Write |
|---|---|
| "two clicks", "no time at all" | `ct: 1m?` |
| "a couple of minutes" | `ct: ~2m` |
| "quick" | `ct: 5m?` |
| "ten to twenty minutes" | `ct: 10m..20m` |
| "an hour, with the phone going all the time" | `ct: 1h`; the interruptions are part of it |
| "half a day" of work, of lying there | `ct: 4h`, `wait: ~0.5d` |
| "a full day" of work | `ct: 1d` |
| "takes me all of Friday" | `ct: 1d`, and `batch:` when it is for a pile |
| "next morning" | `wait: ~16h` |
| "same day" | `wait: ~4h?` |
| "within the week" | `wait: ~5d` |
| "two weeks", "a month or so" | `wait: 2w`, `wait: ~1mo` |
| "it takes three days" from start to finish | take off the work you know; the rest is `wait` |
| "forever", "drags on" | your best reading with `?`, and ask |
| "a while", "sometimes", "it varies" | nothing, unless a total tells you; you could be wrong by more than double, so ask |
| nothing | leave it out, and ask |

One wait that covers two steps ("four days until it is checked and sent") goes on the first of the two. Leave it off the second, and say so in the comment.

What somebody outside does is `wait`, also when they work on it: an editor who needs a week is `by: editor  wait: 1w`. Their hours are not the hours of this business.

Time that a machine runs alone (an oven, an upload, a drying coat) is `wait` for the business, even though something is happening. So is a notice period or a cooling-off time: put it on the step or end it leads to, say in `role:` that it is agreed, and do not count it as a delay you could remove.

## The steps and the total do not match
"Two weeks, start to finish", but the steps they told you add up to ten days. Keep the steps, do not stretch them until they fit, and ask: `# ask: the steps come to 10 days and you said two weeks. Where do the other four go?` The missing days are usually a wait that nobody sees as a step, and often the best thing you find.

## Your shares and their count do not match
120 enquiries a month times the shares on the way makes 16 contracts, and they said "nine or ten". Look for three things, in this order:
- **Do some leave the way where the map does not show it?** "I say to the landlord, these two are good, take one": then about half of them end there. Give that place a gate and an end, and let the count give the share: `p: 60%  # "nine or ten" of the 16 that get this far`.
- **Do both speak of the same time?** The viewings of last month are not those of a normal month, and September is not March.
- **Is one of them a feeling?** What was counted stands.

Nothing of that? Ask what happens between the two numbers, and never for the count again: `# ask: about 16 a month get as far as the landlord, and nine or ten sign. What becomes of the others?`

## Shares that are not clear
| They say | Write |
|---|---|
| "twelve out of forty" | `p: 12/40` |
| "about half" | `p: ~50%` |
| "one or two a week", of forty a month | `p: ~15%  # "one or two a week", about 6 of 40` |
| "most", "most of them, I don't count" | `p: 80%?` and the rest `20%?`; it is a guess, and they can correct it |
| "hardly ever" | leave the way off, or `3%?` if it hurts when it happens |
| "some" | `p: unknown`, and ask |
| "I have never counted", and no word like "most" | `p: unknown`; ask them to keep a tally for two weeks |
| nothing about any of the ways | `p: unknown` on every one of them. The picture says so, and `numbers` gives the lowest and the highest it can be |

When you know all the ways but one, the last one is the rest: `# the other 18 of 40`.

## Shares count from the gate
`p:` is a share of those who reach that gate. Sixty drawings come in, six are turned down at the first gate, and twelve become orders: the first gate gets `p: 6/60`, and at the second it is 12 of the 54 that got a price, `p: 12/54`. Not 12 of 60.

- One total for several places ("half of them never buy", some before the visit and some after): put the whole share where most of them leave, or split it as best you can with a `?` on each. Say so in the comment, and `ask:` how it splits.
- In a proposal, a new way out in front of a gate changes the shares behind it, although nothing there has changed: the same 12 orders are now 12 of 50. Work them out again and mark them `?`.
- One in three also needs a phone call that takes a while? No gate needed: put it on the side, `visit asks client  p: 30%  ct: 10m`, or add a third of it to the step.
- Following up on people nobody follows up today: nobody knows what it will bring. Use a low target, clearly below what the ones who answer by themselves do: `p: 5%?`. Say that it is a target, and do not turn it into money.

## Nobody checks how it ended
"We send it off and never hear." The run is `done` when their part is done. Write what nobody knows in the end's `role:` ("nobody checks if it worked") and ask: `# ask: would you know if it had not worked?` Only when they told you that things do get lost there is it an end of its own, with `status: dropped` and `p: unknown`.

## It comes in again as a new one
The answer was wrong and the customer writes again; the tap still drips and the tenant sends a new report. Does somebody see that it is the same case? Then it is a `back` to the step that puts it right. If it goes through the door like any other, the first one ended there: an end of its own, `dropped`, "Wrong, they write again". It is also counted twice in the volume; say so in the comment.

## At any time
One gate is enough, not one after every step.

- "One in six gets cancelled, whenever." Put the gate where the most work has already been done, lead it to an `aside` end, and write `role: can come at any point`.
- "Sometimes the run just stops", and it can be at any of five steps that a program does. One gate after the last of them, "Did it finish?", with every way that happens: yes; stopped, and somebody finishes it by hand; stopped, and nobody noticed. The last one is `dropped`, and it is usually the one worth fixing first.

## Waiting for the outside world
Give the outside party the step: `step sign "Sign the contract" by: client wait: ~1w  # "they take about a week"`. It shows in grey, its waiting counts, and nobody in the business gets blamed for it. If some never answer, the step is followed by a gate, and one way out is `dropped`.

## "Where is it?"
Customers who ring to ask where things stand are the price of a long wait. Put them next to that wait. The short way is `role: customers ring to ask` on the waiting step. If the calls are part of what hurts, let the customer stand on the map under it with an arrow to whoever picks up: `client asks office "ten calls a day"` (both then need an `at:`). Count hours only if they said how long a call takes.

## Phone calls and interruptions
Being interrupted is real work without a unit. If they say how many calls a day, map "Answer the phone" as its own process with the call as its unit. Otherwise put it in what you hand over.

## Rules in someone's head
"I just know", "you get a feel for it", "only Ruth can do that": put a `knowledge` thing under the step and name whose head it is in. If the words show the rule ("if it's a north wall I add ten percent"), write it down behind the step: `# note: a north wall costs ten percent more`. These rules are what an assistant would need, and most calls hold two or three.

Somebody who goes down a fixed list ("code, stamp, which side") does an ordinary step, and the list goes in its `role:`. `review: rule` is for a check that a program makes.

## Old tools and paper
Paper, a whiteboard, a notebook: `store`, with `role: on paper`. Software nobody can connect to: `system … api: none`. Copying from one to the other by hand is a step of its own, and usually a good one to remove.

## Fixed rules or AI
A calendar reminder, an auto-reply, a form that fills a sheet, a payment link: these follow fixed rules. Draw them as `system`, and when they do a step, `by:` that system. An `agent` reads, judges, drafts or talks, and can be wrong in ways nobody planned, which is why it needs `limits:`.

## One very big process
Draw the whole thing with 6 to 8 steps first. Then give the one or two steps that matter their own map with `drill:`. A reader opens the detail when they want it.
