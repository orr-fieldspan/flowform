# When a picture is hard to read

You write what happens, and the picture arranges itself. So it gets better by changing what you wrote, not by moving things about.

## How to read it, and how it is built
- **One road**, from the start to the good ending: the first `end` in the file with `status: done`. A long road winds. The first row runs to the right, the second back to the left, the third to the right again.
- **A number on every step**, in the order of the work. `4a` and `4b` stand on two ways out of one gate, or are done at the same time.
- **A card on the road** is the one piece of work. Every step writes a line on it, and the words beside it are the ones on your arrow. A stack of cards is a wait: the longer the wait, the more cards.
- **The width of the road** shows how many go there, once every arrow out of a gate has its share `p:`.
- **The other ways out** of a gate go below the road. Tools, stores and knowledge stand beside the step that uses them, on thin lines.
- **The bars under the picture** have one row for each way through, and its time.

## What helps against what
| You see | Change this |
|---|---|
| Small grey words, a page full of things | More than 18 things is too many. On a map of more than ten steps it is eight more than it has steps, and never more than 22. Leave out tools that do not matter to the story, two or three are enough. Join what one person does in one go. Or give one stretch a map of its own, see below |
| Roads that wander or cross | Usually a gate too many, or two ends that mean the same. Join answers that lead to the same place |
| More than six rows of bars | Two gates in a row multiply. Ask the second question only where it matters, or put a small difference into the step's average |
| Words on words, or a road through words | One to three words on an arrow, two to four in a name. The rest goes into `role:`, or behind the line as a `note:` |
| A name in three lines | "Check and approve the supplier's invoice" is "Approve the invoice" |
| A long thin line across the picture | Two steps far apart use the same store. Draw the use that matters to the story |
| The road ends at the wrong place | The good ending is not the first `done` end in the file. Move its line up |
| All roads have the same width | A share is missing: `p:` on every arrow out of a gate, or `p: unknown` when nobody knows |

## A long process: a map inside a step
Up to 14 steps can be read if few things hang on them. Before it gets more, give one stretch a map of its own: a step with `drill: ./detail.flow`. Best is the stretch that one person does alone, or one that only a few of them reach. The reader sees the whole on one page, and opens the detail when they want it.

## A side way that comes back to the main way
Nearly every follow-up has this shape:
```
gate  reply   "What comes back?"
step  book    "Book a week"        by: office
end   won     "Job booked"         status: done
end   lost    "Client says no"     status: done
step  chase   "Ask again, twice"   by: reminder  wait: 1w?
gate  now     "And now?"
end   closed  "Closed, no answer"  status: aside

reply -> book   "yes"            p: 30%
reply -> lost   "no"             p: 25%
reply -> chase  "no answer"      p: 45%
chase -> now    "their answer"
now -> book     "yes"            p: 5%?
now -> closed   "still nothing"  p: 95%?
```
Is there another gate on the map already? Then keep this one out: put the reminder on the main way in front of "What comes back?", with `role: only if no answer, day 3 and day 7`. Everybody passes there on the picture, also those who answered at once, so give it no time, or the average when the reminding takes weeks: one in four needs eight weeks more is `wait: 2w?`. The gate stays as it was, and "no answer" now leads to "Closed after two tries".

## Sent back to be done again
No gate. The step that finds the fault points back, and a dashed line shows it.
```
step  cost   "Work out the cost"  by: sales
step  check  "Check the price"    by: boss  review: human

cost -> check        "price"
check back cost      "too low"   p: 25%
```
When the second round has steps of its own, write them as steps, and lead the last one back into the main way.

## The last resort: `at:`
`at: column,row` puts a thing in a fixed place, such as `at: 2,0`. One of them switches the arranging off for the whole map, so it is all or nothing: the road on row 0, one column to a step, seven columns at most, everything else on whole rows below. It is rarely worth it, because the next change to the map means placing it all again.
