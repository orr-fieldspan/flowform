# Quickstart for consultants

From a call with a client to a map they recognise, and then to a proposal they can decide on. You talk, look and decide. Your AI agent writes, draws and adds up.

![A film of 35 seconds: a receptionist tells on a call how a cancelled appointment is filled again, and with every line a part of the map appears. At the end stand the questions to send, a proposal with its numbers and a page to show the client](img/call-to-map.svg)

## Set it up, once

| You work in | Do this |
|---|---|
| **Claude**, in the browser or on the desktop | Open **Plugins** (in some versions **Customize > Plugins**), choose **Add marketplace**, enter `orr-fieldspan/flowform` and press **Install**. In **Settings > Capabilities**, code execution has to be on |
| **Claude Code** | `/plugin install flowform --marketplace orr-fieldspan/flowform` |
| **Codex, Cursor, Gemini CLI** and some 70 other agents | `npx skills add orr-fieldspan/flowform` |
| **Any other chat** | paste the text in [any-chat.md](any-chat.md) |

Try it on an invented call first, such as [this landscaper](../examples/landscaping-quotes/call.md), or take [one from your client's trade](../examples/README.md).

## The whole job on one map

![One client from the call to the decision. You walk through the last case with them, your agent writes it as a map, you look at the picture, the client corrects it, your agent works out a proposal, and you go through the page together](img/quickstart.svg)

## Before the call

- Agree on **one process**, such as "how a request becomes a booked job". Not the whole company.
- Ask for the person who does the work, not only for the owner.
- Ask if you may record, and say what happens with the recording. In many places the law wants a yes from everybody on the call.
- Say to your agent: **"Get me ready for a call with a dental practice about cancelled appointments."** You get one page of questions in the words of that trade.

## On the call

Take the **last real case** and walk with it through the business until it is over. What came in, who had it, what did they make of it, who got it next?

Ask two questions at every stop, and always apart: *how long does that take you?* and *how long had it been lying there?* People answer "three days" and mean twenty minutes of work and three days in a pile. When they say "it depends", ask what it was the last time. 25 minutes are enough for one process.

## After the call

1. **"Here is the transcript. Map how they do it today, and write me the message to send back."** You get a picture, and a message with up to six questions and the guesses that need a yes or a no.
2. **Look at the picture for a minute.** Can you tell from it how one job moves, from the start to the end? Is there anything on it that they did not say?
3. **Send the message with the picture, the same day.** People correct a picture faster than they fill in a form.
4. **"They say it is three days, not five, and the office sends the invoices."** Pass on their answers as they come. The map and all its sums change with them.
5. **"Now write the proposal and the page."** You get a PDF to send: today, proposed, what changes, and how each AI job is done. Below the pictures it says what they leave out, which numbers are estimates, and what the change should bring. It opens on every phone, and it prints. The same page comes for a browser too, where every step can be tapped.
6. **"Make the live page for our meeting."** One more file, to open in the browser on the screen that you share. Press **Follow one request** and go through it together, stop by stop. When the client says "what if we skip that?", press the step, then **Edit** and **Delete**, and see what it does to the time.
7. **"Make a film of the call."** Forty seconds, upright, for a phone: on top a line that they said, below it what it became on the map, one after the other. It opens the meeting well, because everybody sees that the map is made of their own words. With the client's yes it is a good post, too.

**Does your client speak another language?** Say so once: *"Write it in Spanish."* The map, the page, the PDF and the message then speak Spanish. German, French, Portuguese, Italian, Dutch and Hebrew work the same way. You don't read it yourself? *"Give me the same maps in English."* The words were translated with the help of an AI, so read them once before you send them.

## How to read a map

- **Follow the road.** It starts at the top left and winds down to the green tick.
- **A tile is a step:** what is done, who does it, how long it takes.
- **The card on the road is the work.** Every step fills in a line of it. A stack of cards means that it lies there and waits.
- **The other ways** leave the road below. Red is work that gets lost, and it is often the most valuable thing on the page.
- **The bars at the bottom** show the time, one bar for each way. Hatched is waiting.
- **est.** stands behind every number that nobody has confirmed yet.

## When AI already does part of the work

"We use Claude for that" is where the questions start. One program can do six jobs, and a map that says "Claude" hides all of them. Give your agent the prompts and settings that they use, and say: **"Show me which agent does which job, and where nobody checks the result."** Each job gets its own place on the road, with its goal and its limits. [This software company](../examples/bug-reports/today.flow) is an example: one long chat writes the fix, writes the test and judges its own work. [This travel agency](../examples/trip-plans/today.flow) is another: "one very fast person" turned out to be a lead with three helpers, and none of them sees what the others found.

The next question is always the same: *how does it do that?* So ask your client three things about every AI job:

| Ask | What you often find |
|---|---|
| **What can it open by itself?** The web, your mail, your customers' data? | It "never sends anything", and nothing but its instructions stops it |
| **What does it look at before it is done?** | It checks facts, and has nothing to look them up in |
| **May I see its instructions?** | Half of what the owner thinks it does is not in there |

The picture shows the answers at its foot, one block for each job, and a tap on the page opens its instructions. [This newsletter](../examples/newsletter/newsletter.flow) has them all.

## What to know before you rely on it

- **Read the map against the call before you send it.** Agents leave things out, and now and then they get one wrong. The words behind every number stand in the `.flow` file, so checking takes minutes.
- **The tools use no network.** They draw where your agent runs, and nothing is uploaded. The transcript goes only to the AI you give it to.
- **Maps get forwarded.** They name roles and no people, and they leave out what was said in confidence. Look for that too before you send one.
- **A proposal shows targets, not promises.** Every new number carries *est.* until somebody has measured it.
