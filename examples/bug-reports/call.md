# Tumbleturn Software: call with Marek and Noor
12 November 2026, 36 minutes. Made-up example.

**Consultant:** Can you both hear me?

**Marek (lead developer):** Yes. Noor's next to me, we're sharing the one good headset. Which means neither of us has it.

**Noor (customer support):** Hi. If a phone goes, that's me, sorry in advance.

**Consultant:** No problem. So what do you want to look at?

**Marek:** Bugs. We're six people, we make a booking program for swimming schools, lessons, makeup classes, which kid is in which lane. And the bug thing feels like it should be sorted by now, because Claude Code does all of it.

**Noor:** All of it.

**Marek:** Most of it.

**Consultant:** Tell me what "all of it" is.

**Marek:** I take the ticket, I paste it in, and it goes and finds what's wrong. Then it writes the fix. Then it writes a test for the fix, runs it, and tells me it's good. One long chat, start to finish.

**Consultant:** And you're doing what meanwhile?

**Marek:** Steering. "No, not that file." "Look at how the makeup credits are counted." It's maybe twenty minutes of me, per bug. I'm not sitting there typing code, but I can't walk away either.

**Consultant:** How many of these a month?

**Marek:** Thirty?

**Noor:** About thirty. September was worse because of term start, everybody re-enrolling at once, but thirty is a normal month.

**Noor:** And it's not spread out nicely. Monday morning is the worst, because every school has had a weekend of parents.

**Marek:** Parents find things at eleven at night.

**Consultant:** And where does the ticket come from?

**Noor:** Me. A school writes to us, usually email, sometimes it's a voice message, which, please don't. And I turn it into a ticket in GitHub. What they did, what they saw, which school, a screenshot if I'm lucky.

**Consultant:** How long does that take you?

**Noor:** Ten minutes. More if it's the voice message.

**Consultant:** And then Marek picks it up right away?

**Marek:** Ha.

**Noor:** It lies there about a day.

**Marek:** About a day, yes. I've got other things. I'm not going to drop everything because a lane label is the wrong colour.

**Noor:** It was not the colour. It said the lesson was in the small pool and it was in the big pool. A five-year-old, Marek.

**Marek:** Fine. That one was fair.

**Consultant:** When it says it's good, what happens?

**Marek:** I read the change and merge it.

**Consultant:** How long is the reading?

**Marek:** Ten minutes. Should be half an hour, if I'm honest. But it's explained the whole thing to me already, and there's a green test, and by then I sort of believe it.

**Consultant:** Who else looks?

**Marek:** Nobody. Jonah could, but Jonah's buried in the waitlist rebuild.

**Consultant:** What's that?

**Marek:** Big new feature. One waitlist across all of a school's pools, so a parent gets offered whatever opens first. That's been going since, what, August. Totally different animal, we design it on a whiteboard, there are meetings, I'm not asking about that one.

**Noor:** The customers are asking about that one.

**Marek:** They can ask.

**Consultant:** Okay. Once it's merged, is the school fixed?

**Marek:** No, it goes out Thursdays. There's a scheduled release, Thursday early morning, it just runs, nobody presses anything. So a fix lies there, on average, I don't know, half the week.

**Consultant:** And what does "lies there" look like from the school's side?

**Noor:** Looks like nothing happened.

*(phone rings)*

**Noor:** Sorry. That's one of my swim schools. Two minutes.

**Marek:** While she's gone, one thing. It's not completely loose, the Claude thing. It works on a branch, never on main, GitHub won't take a push straight to main from anyone. And it never touches the payments folder. That's written in our instructions and I watch for it.

**Consultant:** Good to know. Which model is it running?

**Marek:** Whatever it's set to. I haven't touched that.

**Consultant:** And what does it cost you a month?

**Marek:** Pia would know. She pays the bills. I just know nobody's shouted.

**Consultant:** Who's Pia?

**Marek:** She started the company. Sales, money, the invoices. Do not get her going on the invoices, she does them out of a spreadsheet on the last Friday and it's a whole day of swearing. Separate problem.

**Consultant:** I'll leave it alone.

**Noor:** Back. She wanted to know if her thing was fixed.

**Consultant:** Was it?

**Noor:** It was, as of last Thursday. She didn't know.

**Consultant:** How does a school normally find out?

**Noor:** I tell them. If I remember. I see the ticket's closed, and if I've got a minute and it clicks who reported it, I write.

**Consultant:** How often does it not click?

**Noor:** I couldn't tell you. Nobody's counted. Some of them, definitely.

**Marek:** They notice it's working.

**Noor:** Or they've stopped using that screen and they're doing it on paper, Marek.

**Consultant:** Does Claude Code always find the problem?

**Marek:** If it can make it happen. Some of them you can't make happen from what's in the ticket. "The booking disappeared." Which booking? Which parent? Phone or computer?

**Consultant:** How many of the thirty are like that?

**Marek:** Four? About four.

**Consultant:** And what happens to those?

**Marek:** They stay on the list.

**Consultant:** Does somebody go back to the school and ask?

**Noor:** No. I mean, I would, but I don't know it's stuck unless he says, and he doesn't say, he just moves to the next one.

**Marek:** I always mean to.

**Noor:** There's one on there about a disappearing booking that's old enough to take lessons itself.

**Consultant:** And the ones that do get fixed, do they stay fixed?

**Noor:** Oh, this is my favourite. "It said fixed. It wasn't."

**Consultant:** How often?

**Noor:** Six of the thirty, something like that. They write back, I reopen it, it goes on the pile again.

**Marek:** Sometimes it fixed a real thing, just not their thing.

**Consultant:** But the test passed.

**Marek:** The test always passes. It wrote the test.

**Consultant:** Did you try anything about that?

**Marek:** I did, actually. Same chat, at the end, I typed "now review your own work, be harsh." It said it looked fine. I tried it a few more times on other ones. Always fine. Very confident young man.

**Noor:** Like somebody else I sit next to.

**Marek:** I'm wounded.

**Consultant:** If you could change something, what would it be?

**Marek:** Whoever writes the fix shouldn't be the one who says it's good. I don't care if it's me, or a second Claude, or a trained otter. Just not the same one, in the same chat, having just talked itself into it.

**Consultant:** Noor?

**Noor:** The school hears back. Every time, not when I remember. And somebody asks for the missing stuff on the day it comes in. Not three weeks later, and not never. The day it comes in, when the parent still remembers which button.

**Consultant:** Would that be you asking?

**Noor:** Could be me, could be something that drafts it for me. I don't mind. I just don't always know what he's going to need.

**Consultant:** Marek, the run of the test, how long is that?

**Marek:** The test? Never timed it. I'm usually reading what it wrote while it goes.

**Consultant:** And the twenty minutes, is that the whole chat or your part?

**Marek:** My part. The chat's open longer, I drift off to Slack and come back. Don't ask me how long, I've no idea.

**Consultant:** Fine. Anything about this I haven't asked?

**Noor:** Only that the voice messages should be illegal.

**Marek:** Take it up with Pia. She'll put it on an invoice.

**Consultant:** I'll send you something next week and you can tell me where it's wrong.

**Noor:** Great. Phone again. Bye!
