# Where things stand

`at: column,row`. Columns go right, rows go down. The main way is row 0. Half a column is fine to stand between two things; use whole rows, because smaller steps down get evened out.

**The habit that works every time:** write the path of the work first, one step to a column, and number the columns 0, 1, 2, 3 as you go. A reader should be able to run a finger along it from the start to the end and never have to jump. Then hang everything else below the step it belongs to.

## One gate, several ways out
The best outcome carries straight on. The next one drops to row 1, one column to the right. The one that goes nowhere drops straight down.
```
gate  reply   "What comes back?"    at: 5,0
end   won     "Job booked"          at: 6,0  status: done
end   lost    "Client says no"      at: 6,1  status: done
end   silent  "Nobody follows up"   at: 5,1  status: dropped
```
A fourth way goes to row 2: `at: 6,2`.

## Two rows
Any map that would be wider than seven columns needs this; a small one does not. The page is as wide as a laptop, so every column more makes every word smaller: six columns read well, seven is the most. Go back to column 0 and carry on below, best right after a gate, so that the second row is what happens after the yes. Leave row 1 free for the ends and stores that hang under the first row. When nothing hangs there, the second row can be row 1.
```
step  price  "Write the quote"      at: 3,0  by: owner   wait: 3d  ct: 1h
gate  yes    "Do they say yes?"     at: 4,0
end   lost   "Client says no"       at: 5,0  status: done
end   silent "Nobody follows up"    at: 5,1  status: dropped

step  order  "Order the units"      at: 0,2  by: office  ct: 30m
step  make   "Make the units"       at: 1,2  by: maker   wait: 4w
step  fit    "Fit the kitchen"      at: 2,2  by: fitters ct: 3d  people: 2
end   done   "Kitchen fitted"       at: 3,2  status: done

yes -> lost   "no"         p: 30%
yes -> silent "no answer"  p: 30%
yes -> order  "yes"        p: 40%
```
No gate in a good place? Break where the work changes hands. If a side way rejoins the main way there, break one step later, so that it rejoins in its own row. Stores of the second row go under it, in row 3.

**Is the second row long too, with ways of its own that come back?** Fourteen steps in two rows can be read if nothing hangs under them. Three rows are the point where a map stops being read. Before you add a third, give one stretch its own map: a step with `drill: ./detail.flow`, best the stretch that one person does alone, or the one that only a few runs reach. The reader sees the whole on one screen and opens the detail when they want it.

A new step in the first row, such as in a proposal? Shift what stands to its right by one column. If that makes eight, let the last thing of the first row start the second one. Only one or two steps too many? Let the last ones turn down the right-hand side: `at: 6,0`, then `at: 6,1`, then `at: 6,2`.

## A side way that comes back to the main way
Put the side way in row 1 under the gate, and let it rejoin one column further on. When both sides below are taken, an end may stand above, in row -1. Nearly every follow-up has this shape, and no line crosses another:
```
gate  reply   "What comes back?"   at: 4,0
step  book    "Book a week"        at: 5,0   by: office
end   won     "Job booked"         at: 6,0   status: done
end   lost    "Client says no"     at: 5,-1  status: done
step  chase   "Ask again, twice"   at: 4,1   by: reminder  wait: 1w?
gate  now     "And now?"           at: 5,1
end   closed  "Closed, no answer"  at: 6,1   status: aside

reply -> book   "yes"            p: 30%
reply -> lost   "no"             p: 25%
reply -> chase  "no answer"      p: 45%
chase -> now    "their answer"
now -> book     "yes"            p: 5%?
now -> closed   "still nothing"  p: 95%?
```
Is there another gate on the map already? Then keep this one out: put the reminder on the main way in front of "What comes back?", with `role: only if no answer, day 3 and day 7`. Leave its `wait:` out, because everybody passes there, also those who answered at once. The gate stays as it was, and "no answer" now leads to "Closed after two tries".

## Sent back to be done again
No gate. The step that finds the fault points back, and the arrow curves over the main way.
```
step  cost   "Work out the cost"  at: 2,0  by: sales
step  check  "Check the price"    at: 3,0  by: boss  review: human

cost -> check        "price"
check back cost      "too low"   p: 25%
```
When the second round has steps of its own, put them in the row below, in reading order, and let the last one rejoin the main way one column further on. If the main way turns down into the next row there, turn one step later.

## Tools and stores
Row 1, same column as the step that uses them, so the line is short and straight. When two steps share one store, put it between them: `at: 2.5,1`. When a side way, a long arrow or the second row already runs below the step, put the store above: `at: 3,-1`. Draw only the tools that matter to the story, usually two or three.

## When it does not fit
- More than 7 columns: use two rows, join steps done by the same person in one sitting, or move a stretch into its own map with `drill:`.
- More than 6 ways through: two gates in a row multiply. Ask the second question only where it matters, or put a small difference into the step's average.
- Words on words: shorten the words on the arrow first. Then put the lower thing one whole row further down, or one column to the side.
- A line through a thing: move that thing half a column, or let the side way start one column later.
- Two things on one spot: the step stays, the store or the tool moves, to the other side of the row (`-1`) or half a column on.
- Lines that cross each other: swap the two ends they lead to, or move the store above the row. `look` does not report these, so see for yourself.
- A large empty area: something stands far away on its own. Bring it back, or give everything an `at:`.
