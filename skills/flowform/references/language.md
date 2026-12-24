# The `.flow` language, all of it

- [The first lines](#the-first-lines) · [Things](#things) · [Arrows](#arrows) · [Keys](#keys) · [How it ended](#how-it-ended) · [Zones and logins](#zones-and-logins) · [A map inside a step](#a-map-inside-a-step) · [One conductor](#one-conductor) · [How time is added up](#how-time-is-added-up) · [What the tools say, and what to do](#what-the-tools-say-and-what-to-do)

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
| `model`, `supervisor`, `resource`, `item`, `queue`, `pool` | a bare AI model; something that watches agents; a machine or room; a thing being moved; a line of waiting work; a group of people work is drawn from | rarely needed on a small-business map |

## Arrows
`from verb to "words" key: value`

| Verb | Meaning |
|---|---|
| `->` | work moves on. From a gate: one answer, with `p:` |
| `starts` | a trigger sets off a step |
| `reads`, `writes` | the step looks something up, or saves it. Write the step first in both |
| `back` | sent back and done again, from the step that finds the fault to the step that repairs it: `check back price "too low" rework: 25%` |
| `asks` | someone is asked and the work waits. A step done by an `external` usually says it better |
| `escalates` | leaves the normal way for someone more senior |
| `calls` | a step uses a tool and carries on |
| `pays` | money moves |
| `runs`, `assigns`, `checks`, `waits` | an orchestrator starts a step; work is given to someone; a supervisor watches; nothing happens until something else does |

## Keys
| Key | On | Write |
|---|---|---|
| `by` | step | id of who does it: a role, a person, an agent, a system or an `external`. Required |
| `ct` | step | hours of work: `45m`, `1h 30m`, `8h` for a day |
| `wait` | step | time it lies there before this step: `3d`, `2h` |
| `p` | arrow out of a gate | `40%`, `~40%`, `40%?` or `unknown` |
| `rework` | `back` arrow | share that comes back: `20%` |
| `review` | step or arrow | `human` for a sign-off, `rule` for a fixed check, `model` for AI checking AI |
| `limits` | agent, step | what it never does alone, in quotes. On the step it is drawn; on the agent it is only kept |
| `channel` | step or arrow | `email`, `phone`, `WhatsApp`; printed as "by email" |
| `status` | end | `done`, `dropped`, `aside`; which is which stands below |
| `holders` | role | how many people fill the seat |
| `role` | any thing | a few grey words under the name, under 60 letters |
| `at` | any thing | `column,row` |
| `drill` | step or actor | `./detail.flow` |
| `api: none` | system, external | only a person can work it, no connection possible |
| `mode: deterministic` | system, step | follows fixed rules |
| `on`, `as` | actor | the zone it lives in; whose login it uses |
| `via` | arrow | who carries it |
| `icon`, `initials`, `tint`, `fg` | any thing | the badge. Icons: spark star4 bolt chat doc table wave flow form clock unplug check cloud laptop user key gpu dots4 |
| `form: system` | external | draws an outside party as software, such as a bank's website |
| `mark` | step | names a moment on the time bar |

A value ends where the next `key:` begins. Put quotes around the whole of it when it holds a colon or a `#`, and use no double quotes inside it: `role: "says 'got it', the same day"`.

`?` after a number is the author's own guess and prints as *est.* `~` means the source itself said "about". Units are `d h m s`; `3.5d` and `1h 30m` are fine, weeks and months are not read.

A comment that holds `ask:` becomes a question in the message to the client: `# ask: who looks at the shared inbox when you are away?`

## How it ended
| Status | It means | Such as |
|---|---|---|
| `done` | there is an answer, or the thing was delivered | booked, paid, collected, "no thanks" |
| `aside` | set aside on purpose | sent to a colleague or another firm, called off, closed after two reminders |
| `dropped` | it should have gone on, and just stops; nobody decided that | nobody rang back, lost under other papers, never billed |

Only `dropped` is drawn as a loss, so it has to be true. Someone who was asked twice and stays silent is not dropped any more: that is `aside`.

## Zones and logins
Only when it matters who can see the data or whose password is used.
```
zone office "Our cloud"  kind: cloud        # local, cloud, vendor, customer
system crm "Client list" on: office
agent helper "Mail assistant" as: owner  limits: "drafts only"      # works with the owner's login
```

## A map inside a step
`step settle "Settle the claim" by: office drill: ./settle.flow` opens `settle.flow` on the page. The inner map has its own trigger and ends. Leave `ct` off the outer step: its time comes from the inner map. If the inner map drops work, the outer map must show a `dropped` end too.

## One conductor
When one agent starts every step and collects every result, `lead runs draft` arrows draw a ring with the conductor in the middle. Use it for a map of a team of AI agents, not for a business.

## How time is added up
- One run is followed from the trigger to an end. At a gate it goes one way only, so ways are never added together.
- Everything else is added one after the other in the order of the lines. Work done side by side is therefore counted twice; see `hard-cases.md`.
- `back` with `rework: 20%` counts every step in the loop 1.25 times, at its full time. A `ct` or `wait` on the `back` line itself is not counted.
- An average needs a share on every way out of every gate.
- A time on a `system` or an `agent` counts as time the run takes, not as anyone's work. Leave it out unless it is long enough to matter.

## What the tools say, and what to do
| It says | Do this |
|---|---|
| `cannot read line` | one statement per line; ids without hyphens; names in double quotes; only the six header words end in a colon |
| `names unknown actor` | declare the thing before you use its id |
| `shares add to 90%, not 100%` | somebody is missing: usually those nobody followed up |
| `needs at least two ways out` | it is a step, or the other answer was never asked about |
| `way to … has no share` | write the share, a guess with `?`, or `p: unknown` |
| `can finish without an end state` | lead that way to an `end` |
| `time … is not reached from the start` | an arrow is missing before it |
| `does nothing here` | give it a step, link it, or delete it. Someone who only sends the request belongs in the trigger's `role:` |
| `… is not read here` | words that hold a colon need quotes around all of them: `role: "says: not before May"` |
| `a line runs through something` / `words sit on other words` | move one thing by a column or a row; shorten the words |
