# The language, where the sheet leaves a choice

`node "$KIT" language` prints the whole language on one page: every kind, verb and key, with an example. This page helps where two of them look alike, and says how the tools add things up.

- [Which kind](#which-kind) · [Which arrow](#which-arrow) · [How it ended](#how-it-ended) · [How time is added up](#how-time-is-added-up) · [Zones and logins](#zones-and-logins) · [A map inside a step](#a-map-inside-a-step) · [How it looks](#how-it-looks) · [What the tools say, and what to do](#what-the-tools-say-and-what-to-do) · [For programs](#for-programs)

## Which kind

| Write | For | And not |
|---|---|---|
| `role` | a seat: "Office manager". `holders: 3` when three people share it | `person`: one named human, rarely right on a client's map |
| `external` | their customer, a supplier, a bank, an insurer. Can do steps: `step sign "Sign the form" by: client wait: 3d?` | `role`, which is inside the business |
| `agent` | one job that AI does and that needs judgement: reads free text, drafts, sorts, talks. Named after the job; `agents.md` shows how to split | `system`: anything that follows fixed rules, such as a reminder or a form |
| `system` | software they use: calendar, till, accounting, web shop. Also the program that runs agents | `store`, when only the data in it matters |
| `store` | records: a list, a spreadsheet, a folder, a paper binder, a shared inbox | `knowledge`: what somebody must know to do the step, such as a price rule, a manual, a memory |
| `step` | one sitting of work by one performer. It changes something: the work comes out as something else | the person who does it |
| `trigger` | what sets off one run | the first step |
| `gate` | a question that sends runs different ways | a check that sends work back: that is a `back` arrow |
| `model` | an AI model that several agents share, or that has a cost: `model gemini "Gemini 3 Pro"  cost: 0.04 USD` | `agent`, which is a job |

`supervisor`, `resource`, `item`, `queue` and `pool` are rarely needed on a small-business map.

## Which arrow

- `->` is the path of the work. Out of a step it carries what the work is by then; out of a gate, one answer with its `p:`. Two arrows out of a step: both happen, side by side.
- `reads`, `writes` and `calls` go to the side: the step looks something up, saves it, or uses a tool and carries on. Always write the step first.
- `back` goes from the step that finds the fault to the step that repairs it, with the share that is sent back: `check back price "too low" p: 25%`. Add `max: 1` when it happens once and never again.
- `asks` means that somebody is asked and the work waits. A step done by an `external` usually says it better, because it shows what they do and how long it takes.
- `runs` is for a lead agent that starts a step and stays in charge: `lead runs draft`, the step and never the agent who does it. The picture puts the lead at the head of a stage with everybody it runs; see `agents.md`. `escalates` leaves the normal way for somebody more senior.

## How it ended

| Status | It means | Such as |
|---|---|---|
| `done` | it got where it was going, or there is a clear answer | booked, paid, collected, "no thanks" |
| `aside` | it ends here on purpose, and nobody is left with a loss | sent to a colleague or another firm, called off by the customer, an hour kept free on purpose, closed because they stayed silent after being asked twice |
| `dropped` | it is lost | nobody rang back, never billed, made and never paid, a visit that did not happen, an hour that stayed empty although three people were asked |

In doubt, ask: would the owner call it a loss? Then it is `dropped`, also when somebody tried hard. Only `dropped` is drawn as a loss, so it has to be true: someone who was asked twice and stays silent costs nothing more, and that is `aside`.

## How time is added up

- One run is followed from the trigger to an end. At a gate it goes one way only, so ways are never added together. An average needs a share on every way out of every gate.
- Two arrows out of a step (not a gate) run side by side. The clock counts the longer way, the work counts both, and the step where they meet waits for the slower one.
- Everything on one way is added one after the other. A time on an arrow comes on top of the time on the step.
- A day of `ct` is 8 hours of a person's work, a week 5 days, a month 21. A day of `wait` is 24 hours, a week 7 days, a month 30. `wait: until tue, thu` counts the average wait for the next one.
- `ct: 5m  times: 3` is three times five minutes, and a `wait` counts before each of them. `people: 2` doubles the work and not the clock. `batch: 30` shares the work among thirty, and the clock counts the whole sitting.
- `back` with `p: 20%` repeats every step in the loop, again and again: 1.25 times on average, or 1.2 times with `max: 1`. A `ct` or `wait` on the `back` line itself is what the whole extra round takes, instead of the steps it repeats, and the work counts for whoever does the step it leads to; see "The second round is shorter" in `hard-cases.md`.
- An arrow to the side, `visit asks client p: 30%`, counts for that share of the runs only.
- `mark: "Patient has it"` on a step gives the moment it is reached a name, and `numbers` and the picture show the time until then.
- The number at the top of the picture is the time to the first `end` with `status: done` in the file. So write the ending that people hope for, or that most of them reach, before the others.
- `numbers` counts people's work. A time on a `system` or an `agent` counts as time the run takes; leave it out unless it is long enough to matter.
- `income: ~1800 EUR` on the `end` where it comes in is what one of them is worth, and `cost: 40 EUR` is what something costs each time. `numbers` shows both, for one and for a month. Nobody said the currency? Take that of their country. If you do not know that either, keep the sum in a `# note:` and ask.

## Zones, logins and people's data

Only when it matters who can see the data, where it goes, or whose password is used.
```
zone   desk    "Practice computer"  kind: local                 # local, cloud, vendor, customer
zone   google  "Google cloud"       kind: vendor  region: US
system mail    "Mailbox"            on: desk  data: health      # personal, health, payment, secret, or a word of your own
model  gemini  "Gemini"             on: google
agent  helper  "Mail drafter"       on: desk  as: owner  model: gemini  limits: "drafts only"      # works with the owner's login
```
`look` then lists every place where such data leaves its zone, also on the way to the model behind an agent: "health data goes from Practice computer to Google cloud (US)". Tell the client before somebody else does. Write where a thing stands only when you know it; otherwise it is a question.

## A map inside a step

`step settle "Settle the claim" by: office drill: ./settle.flow` opens `settle.flow` on the page. The inner map has its own trigger and ends. Leave `ct` off the outer step: its time comes from the inner map. If the inner map drops work, the outer map must show a `dropped` end too.

## How it looks

Hats, colours and the signs of tools known by name, such as Gmail, WhatsApp or Shopify, are chosen for you. To change one: `initials: AB` on a seat, `tint: #15803d`, or `icon:` with one of doc, table, form, chat, mail, phone, calendar, clock, calc, chart, cart, truck, tool, shop, coin, search, check, pen, book, bell, shield, globe, key, laptop, cloud, building, user, unplug, none.

A value ends where the next `key:` begins. Put quotes around the whole of it when it holds a colon or a `#`, and use no double quotes inside it: `role: "says 'got it', the same day"`. A comment that holds `ask:` becomes a question in the message to the client: `# ask: who looks at the shared inbox when you are away?`

## What the tools say, and what to do

Every message says what to write instead, and `look <map> --fix` makes the repairs that leave no doubt. Those that need thought:

| It says | Do this |
|---|---|
| `there is no step on this map`, `the work goes to "Office" here` | people stand where steps should be. Follow one piece of work and write what each of them does to it |
| `does not say what the work has become` | put the thing that moves on the arrow: "signed form". If nothing changed, the two steps may be one |
| `shares add to 90%, not 100%` | somebody is missing: usually those nobody followed up |
| `needs at least two ways out` | it is a step, or the other answer was never asked about |
| `can stop after … without an end` | lead that way to an `end`; ask what happens to those |
| `never happens`, `nothing leads to` | an arrow is missing before it |
| `does nothing here` | give it a step, link it, or delete it. Someone who only sends the request belongs in the trigger's `role:` |
| `is named after a product` | ask which job it does, and name it after that; if it does two, write two agents |
| `checks its own work` | give the check to another agent or to a person |
| `a line crosses a node`, `words overlap at` | shorten the words, or leave out the tool that stands in the way. Two names in the message are the arrow between them |

## For programs

| Command | Answer |
|---|---|
| `check map.flow --json` | `[{ file, line, level, text, fix }]`, level `error`, `warn` or `note`; a `fix` is one line to replace or add |
| `check - --json` | the same for a map on standard input, without a file |
| `look map.flow --json` | the findings of `check` and the house rules together, the story, the ways with share and times, and where the picture is |
| `story map.flow --json` | the way of one piece of work, stop by stop: who has it, what they do, what it goes on as, where it waits, comes back or ends |
| `read map.flow --json` | the whole map with names resolved and sums worked out; add `--for <id>` for one participant |
| `numbers today.flow proposed.flow --json` | both maps and what differs, times in minutes |
| `model map.flow` | the map as a document in the model of the Flowform spec, to add bindings, policies and evals to |
