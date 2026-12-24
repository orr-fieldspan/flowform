# The `.flow` language, all of it

- [The first lines](#the-first-lines) · [Things](#things) · [Arrows](#arrows) · [Keys](#keys) · [Numbers](#numbers) · [How it ended](#how-it-ended) · [Zones and logins](#zones-and-logins) · [A map inside a step](#a-map-inside-a-step) · [How time is added up](#how-time-is-added-up) · [What the tools say, and what to do](#what-the-tools-say-and-what-to-do) · [For programs](#for-programs)

One statement per line. `#` starts a comment, also at the end of a line. The order of the arrows is the order of the work.

## The first lines
| Line | Example | Note |
|---|---|---|
| `title:` | `title: Quote a garden job` | verb and thing, like a step |
| `state:` | `state: as-is` | `as-is` or `proposed`, nothing else |
| `volume:` | `volume: Landscaper, 2 crews. ~40 requests a month` | who, how big, then the count as "N things a day, week, month, quarter or year"; `numbers` reads it |
| `unit:` | `unit: request` | what one run is about, singular |
| `source:` | `source: call with the owner, 3 Dec 2026` | who said it and when; printed under the picture |
| `baseline:` | `baseline: ./today.flow` | in a proposal: the map it is measured against |

## Things
`kind id "Name" key: value`

| Kind | Use it for | Often confused with |
|---|---|---|
| `role` | a seat: "Office manager". `holders: 3` when three people share it | `person`: one named human, rarely right on a client's map |
| `external` | a customer, supplier, bank, insurer. Can do steps: `step sign "Sign the form" by: client wait: 3d?` | `role`, which is inside the business |
| `agent` | one job done by AI that decides: reads free text, drafts, sorts, talks. Named after the job, not after Claude or Gemini; `agents.md` shows how to split | `system`: anything that follows fixed rules, such as a reminder or a form |
| `system` | software they use: calendar, till, accounting, web shop | `store`, when only the data matters |
| `store` | a list, a spreadsheet, a folder, a paper binder, a shared inbox | |
| `knowledge` | what somebody must know to do the step: a price rule, a manual, a memory | `store` holds records, `knowledge` holds know-how |
| `step` | one sitting of work by one performer | |
| `gate` | a question that sends runs different ways | a check that sends work back is a `back` arrow, not a gate |
| `trigger` | the event that starts one run | the first step |
| `end` | how a run finishes | |
| `model` | an AI model that several agents use, or that has a cost: `model gemini "Gemini 3 Pro"  cost: 0.04 USD` | `agent`, which is a job |
| `supervisor`, `resource`, `item`, `queue`, `pool` | something that watches agents; a machine or room; a thing being moved; a line of waiting work; a group of people work is drawn from | rarely needed on a small-business map |

## Arrows
`from verb to "words" key: value`

| Verb | Meaning |
|---|---|
| `->` | work moves on. From a gate: one answer, with `p:`. Two arrows out of a step: both happen, side by side |
| `starts` | a trigger sets off a step |
| `reads`, `writes` | the step looks something up, or saves it. Write the step first in both |
| `back` | sent back and done again, from the step that finds the fault to the step that repairs it: `check back price "too low" p: 25%` |
| `calls` | a step uses a tool and carries on |
| `asks` | someone is asked and the work waits. A step done by an `external` usually says it better |
| `escalates` | leaves the normal way for someone more senior |
| `runs` | a conductor starts a step and stays in charge; see `agents.md` |
| `pays` | money moves |
| `assigns`, `checks`, `waits` | work is given to someone; a supervisor watches; nothing happens until something else does |

## Keys
On a step:

| Key | Write |
|---|---|
| `by` | id of who does it: a role, a person, an agent, a system or an `external`. Required |
| `ct` | time somebody works on it: `45m`, `1h 30m`, `2d` (16 hours) |
| `wait` | time it lies there before this step: `3d`, `1w`, `until fri` |
| `times`, `parallel` | how often it is done in one run, and how many of these at once: `ct: 5m  times: 3` |
| `people` | how many do it together: `ct: 2h  people: 2` is 4 hours of work |
| `batch` | how many are done in one go: `ct: 2h  batch: 30` is 4 minutes each |
| `cost` | what it costs each time: `0.30 USD`, or `90 ILS/h` on a seat |
| `review` | `human` for a sign-off, `rule` for a fixed check, `model` for AI checking AI |
| `channel` | `email`, `phone`, `WhatsApp`; printed as "by email" |
| `drill` | `./detail.flow`, a map inside it |
| `mode: deterministic` | follows fixed rules |
| `mark` | names a moment on the time bar |

On an arrow:

| Key | Write |
|---|---|
| `p` | the share that goes this way: `40%`, `~40%`, `40%?`, `12/40` or `unknown`. Needed out of a gate and on `back` |
| `max` | on `back`: most rounds before it goes on. `max: 1` when it happens once and never again |
| `ct`, `wait`, `times`, `cost`, `channel`, `review` | as on a step, for what happens on the way |
| `via` | who carries it |

On an agent: `goal`, `limits`, `runtime`, `model`, `instructions`; see `agents.md`. `model:` also goes on a `system` that runs agents.

On anything:

| Key | Write |
|---|---|
| `role` | a few grey words under the name, under 60 letters |
| `at` | `column,row` |
| `source` | where one number comes from, when it is not the call: `source: "till report, Nov"` |
| `limits` | also on a system or a step: what it never does alone |
| `on`, `as` | the zone it lives in; whose login it uses |
| `status` | on an end: `done`, `dropped`, `aside`, see below. On a step: `live`, `partial`, `experiment`, `absent` |
| `holders` | on a role: how many people fill the seat |
| `api: none` | on a system or external: only a person can work it, no connection possible |
| `form: system` | on an external: draws it as software, such as a bank's website |

How it looks is chosen for you: hats, colours, and the signs of tools it knows by name, such as Gmail, WhatsApp or Shopify. To change it: `initials: AB` on a seat, `tint: #15803d`, and `icon:` with one of doc, table, form, chat, mail, phone, calendar, clock, calc, chart, cart, truck, tool, shop, coin, search, check, pen, book, bell, shield, globe, key, laptop, cloud, building, user, unplug, none. `image`, `fg`, `scale`, `orchestrator`, `load` and `capacity` exist too; a business map does not need them.

A value ends where the next `key:` begins. Put quotes around the whole of it when it holds a colon or a `#`, and use no double quotes inside it: `role: "says 'got it', the same day"`.

A comment that holds `ask:` becomes a question in the message to the client: `# ask: who looks at the shared inbox when you are away?`

## Numbers
| Sign | Means |
|---|---|
| `90m` | somebody said so, or counted it |
| `~90m` | they said "about" |
| `10m..20m` | "ten to twenty minutes"; counts as the middle |
| `90m?` | your own guess; prints as *est.* |
| `unknown` | you asked, or will ask; nothing is counted |

Units are `s m h d w mo y`. A day of `ct` is 8 hours, a week 5 days, a month 21 days; a day of `wait` is 24 hours, a week 7 days, a month 30 days.

## How it ended
| Status | It means | Such as |
|---|---|---|
| `done` | there is an answer, or the thing was delivered | booked, paid, collected, "no thanks" |
| `aside` | set aside on purpose | sent to a colleague or another firm, called off, closed after two reminders, an hour kept free on purpose, a gap nobody could fill although they tried |
| `dropped` | it should have gone on, and just stops; nobody decided that | nobody rang back, lost under other papers, never billed |

Only `dropped` is drawn as a loss, so it has to be true. Someone who was asked twice and stays silent is not dropped any more: that is `aside`.

## Zones and logins
Only when it matters who can see the data or whose password is used.
```
zone office "Our cloud"  kind: cloud        # local, cloud, vendor, customer
system crm "Client list" on: office
agent helper "Mail drafter" as: owner  limits: "drafts only"      # works with the owner's login
```

## A map inside a step
`step settle "Settle the claim" by: office drill: ./settle.flow` opens `settle.flow` on the page. The inner map has its own trigger and ends. Leave `ct` off the outer step: its time comes from the inner map. If the inner map drops work, the outer map must show a `dropped` end too.

## How time is added up
- One run is followed from the trigger to an end. At a gate it goes one way only, so ways are never added together.
- Two arrows out of a step (not a gate) run side by side. The clock counts the longer way, the work counts both, and the step where they meet waits for the slower one.
- Everything on one way is added one after the other. A time on an arrow comes on top of the time on the step.
- `back` with `p: 20%` repeats every step in the loop, again and again: 1.25 times on average, or 1.2 times with `max: 1`. A `ct` or `wait` on the `back` line itself is what the extra round takes, instead of the full loop.
- An arrow to the side, `visit asks client p: 30%`, counts for that share of the runs only.
- An average needs a share on every way out of every gate.
- `numbers` counts people's work only. A time on a `system` or an `agent` counts as time the run takes. Leave it out unless it is long enough to matter.

## What the tools say, and what to do
Every message says what to write instead, and `look <map> --fix` makes the repairs that leave no doubt. Those that need thought:

| It says | Do this |
|---|---|
| `shares add to 90%, not 100%` | somebody is missing: usually those nobody followed up |
| `needs at least two ways out` | it is a step, or the other answer was never asked about |
| `can stop after … without an end` | lead that way to an `end`; ask what happens to those |
| `never happens`, `nothing leads to` | an arrow is missing before it |
| `does nothing here` | give it a step, link it, or delete it. Someone who only sends the request belongs in the trigger's `role:` |
| `is named after a product` | ask which job it does, and name it after that; if it does two, write two agents |
| `checks its own work` | give the check to another agent or to a person |
| `a line crosses a node`, `words overlap at` | move one thing by a column or a row; shorten the words. Two names in the message are the arrow between them |

## For programs
| Command | Answer |
|---|---|
| `check map.flow --json` | `[{ file, line, level, text, fix }]`, level `error`, `warn` or `note`; a `fix` is one line to replace or add |
| `check - --json` | the same for a map on standard input, without a file |
| `look map.flow --json` | the findings of `check` and the house rules together, the ways with share and times, and where the picture is |
| `read map.flow --json` | the whole map with names resolved and sums worked out; add `--for <id>` for one participant |
| `numbers today.flow proposed.flow --json` | both maps and what differs, times in minutes |
