# Flowform

Turn a client call, your notes or an SOP into a process map that the client recognises, then into a proposal they can say yes to.

![A map made from a client call. A patient cancels, the receptionist rings round a paper waiting list, and 63% of the chairs stay empty: 13 of 35 were filled. Below it stand 6 questions to send, a proposal with its numbers, and one page to show the client](images/from-call-to-map.jpg)

You talk to the client. Claude writes the map, draws it, checks it and adds up the numbers. The dental practice in the picture is invented.

## Try it

- "Here is the transcript of my call with a garage. Map how a repair moves through it today, and write me the message with what I still have to ask."
- "These are the prompts of our six support agents. Show which one does what, and where nobody checks the result."
- "The client answered: it is three days, not five. Correct the map, then write the proposal and the page to show them."
- "Get me ready for a call with a dental practice about cancelled appointments."

No call at hand? Say: "Show me a finished example from a trade like mine." The kit brings some from many trades, all of them invented.

## What you get

- **Today's map.** One request, followed from the moment it comes in until it is over: who has it, how long it waits, where it comes back, where it gets lost.
- **A message to the client** with the open questions and the guesses that need a yes or a no, short enough to answer on a phone.
- **A proposal**, measured against today.
- **One page to show**, as a PDF for the mail and as a web page where every step can be opened. There is a live version too, for a meeting, in which you take a step out and see what that does to the time.
- **A film of the call**, if you want one: 40 seconds, upright, with what somebody said on top and what it became on the map below. For the start of a meeting or, with the client's yes, for a post.

What the client counted, what somebody guessed and what nobody knows look different on the map. Claude does not fill a gap with a number.

The map, the page and the message can be in English, Spanish, German, French, Portuguese, Italian, Dutch or Hebrew. If you don't read your client's language, ask for the same maps in yours. The words in the other languages were translated with the help of an AI, so read them once before you send them.

## What it runs, and where your data goes

- One skill with its own scripts. They need Node.js 18 or newer and nothing else, and they install nothing.
- **The scripts send nothing anywhere.** No account, no key, no tracking. They read the files that you or Claude hand them, and write the maps and pages into your folder.
- To look at a map as a picture and to make the PDF, they start a program that is on the computer already: Chrome, Edge or another browser, without a window, or a converter such as Inkscape. A video of the film needs `ffmpeg`, if that is there. Without them you still get the map and the pages. They call git only to compare a map with an earlier version of it.
- Ask for the live page with a link to your files, and a small server runs on your own computer until you close it. Only that computer can reach it.
- Claude itself reads what you give it, as in any other chat. Ask the client before you record a call, and follow your own rules for what may go to an AI.

## Install

In Claude, in the browser or on the desktop: **Plugins** > **Add marketplace** > `orr-fieldspan/flowform` > **Install**. In Claude Code:

```
/plugin install flowform --marketplace orr-fieldspan/flowform
```

Codex, Cursor, Gemini CLI and other agents take the skill alone: `npx skills add orr-fieldspan/flowform`.

## Help

The [quickstart](https://github.com/orr-fieldspan/flowform/blob/main/docs/quickstart.md) goes from the first call to the proposal. Questions and ideas belong in the [discussions](https://github.com/orr-fieldspan/flowform/discussions), mistakes in the [issues](https://github.com/orr-fieldspan/flowform/issues). Please never put a client's name or numbers there.

Flowform is open source under the Apache 2.0 license.
