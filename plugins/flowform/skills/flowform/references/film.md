# The call as a film

`node "$KIT" film today.flow call.md` makes a film of about 40 seconds, out of the call and its map. On top stands a line that somebody said, below it the part of the map that these words became. Line by line the road grows, and the last picture shows what came out of it, with the whole map. It stands upright, the way a phone is held. There are two good places for it:

- **The start of the meeting** in which you show the map. Whoever was not on the call sees at once that it was made of what their own people said.
- **A post, or your website,** with the client's yes, or with a call that you made up.

It needs a finished `today.flow` with their words behind the lines (`# "an hour and a half"`), because it can only show what is on the map.

## Two runs

The first run writes `film.json` beside the map, with a first choice of lines out of these quotes, and draws them. That shows you how it looks, and the choice is yours to make better: the quotes behind a map were picked to prove numbers, not to be remembered. Read the call once more, change the file, and run the same command again. This is what became of a call with a dental practice (`examples dental-cancellations`):

```json
{
  "title": "A call with a dental practice",
  "lines": [
    { "who": "Delroy, practice manager", "says": "Most of them get filled." },
    { "who": "Aoife, receptionist", "says": "Phone mostly. Or the answering machine", "shows": "cancel" },
    { "who": "Aoife, receptionist", "says": "It's a pad beside the phone, with people who want to come in sooner.", "shows": "pad" },
    { "who": "Aoife, receptionist", "says": "And I ring them. One after another until somebody says yes.", "shows": "ring" },
    { "who": "Aoife, receptionist", "says": "Some of it. Mostly I just know.", "shows": "memory" },
    { "who": "Aoife, receptionist", "says": "Then I change it in the booking system, and I cross out their note on the pad.", "shows": "rebook" },
    { "who": "Aoife, receptionist", "says": "Thirty-five cancelled. I filled thirteen.", "shows": "filled" },
    { "who": "Aoife, receptionist", "says": "Twenty-two stayed empty.", "shows": "empty" }
  ],
  "found": "\"Most of them get filled.\" It was 13 of 35.",
  "because": "The manager only sees the ones where someone turns up."
}
```

| Write | For |
|---|---|
| `title` | what this is, above the first line: "A call with a dental practice" |
| a line without `shows` | only the first one. It stands alone and in large letters |
| `shows` | what the words became: the id of a step, a question, an end, a list, a program or a person. `"price -> send"` is what stands on the road between the two. Several of them, written `["ok", "fix"]`, appear together, and the ring goes round the first one |
| `found`, `because` | the last picture: one sentence with what the map showed, and one with the reason |
| `end` | if you want it, one or two lines below the last map, such as `["Want to see yours?", "acme.example"]` |
| `credit` | the small line at the bottom. Without it, that is "Drawn with Flowform" and where to find it. Your own name and address can stand there instead, `["Acme Consulting", "acme.example"]`, and `[]` takes it off |
| `corner` | a few words in the corner of every picture. For a call that you made up: `"Invented example"` |

## Lines that people remember

- **Open with a belief, or with something they cannot forget.** "Most of them get filled." "Somebody always rings you." Fifteen words at most. Best of all is a belief that the numbers answer at the end: "Most of them get filled." It was 13 of 35.
- **Seven to ten lines, in the order of the road,** from what comes in to how it ends. Leave stops out: the road grows past them anyway.
- **Take the words as they fell.** "I cross out their note on the pad" is a picture, "about ten minutes" is not. Cut with `…`, never put two answers together that belong to two questions, and never make a sentence nicer. The command holds every line against the call and stops at a word that nobody said.
- **One line shows one thing,** and whoever hears the line has to see why that thing appears. A share comes onto the road with the line in which somebody counts it, so give the count a line of its own.
- **End with what gets lost,** and with a number in `found`. Take it from the call or from `numbers`, never from your own sums.

Then open the sheet with all the pictures, `film.jpg`, and look at each of them: does the ring stand round what the words mean? Would somebody who was not on the call understand the line?

## Before anybody else sees it

- **The client comes first.** Show it to them, also when it is only for their own meeting. Does a line make somebody look bad in front of their boss? Take it out. "Between us" stops the command by itself, but it cannot hear a tone.
- **A post needs their yes,** and the yes of whoever is quoted. For a post write the job alone in `who`, "Receptionist", and no name of a customer, an employee or the business in any line.
- No yes? Then take a call that you made up, and say so in `corner`.

`film.html` plays by itself. In a meeting the arrow keys go from line to line, so that you can talk about each one. `node "$KIT" film today.flow call.md film.mp4` records a video as well, 1080 by 1350 pixels, without sound. That takes about two seconds for every second of film, and it needs a browser and `ffmpeg` on the computer. Without them, show the page.

Two versions of one call, such as one for the meeting and one for a post, are two files. Name the second one in the command, and everything it makes gets that name too: `film today.flow call.md post.json post.mp4`.
