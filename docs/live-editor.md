# The live editor

One page that shows how the work moves, lets people and agents change it together, and draws every change as it is made. It works on a phone, needs no account and loads nothing from the network.

![The live editor on a desktop and on a phone. An AI fact checker now has a web browser and web search, goes through three more points and has a skill of its own, each marked with a green plus; an issue of the newsletter takes 3 h 49 min instead of 4 h 12 min](img/live-editor.webp)

## Open it
```bash
node tools/cli.js play map.flow                    # on this computer, linked to the file: change one and the other follows
node tools/cli.js play map.flow --since main       # compared with the version on main
node tools/cli.js play map.flow --with today.flow  # compared with another file
node tools/cli.js play map.flow page.html          # one file to open, send or put on a server
node tools/cli.js play map.flow https://you.example/live.html   # a link to such a page on a server, with the map in it
node tools/cli.js play editor.html                 # the editor with the examples
node tools/cli.js translate map.flow --to he       # the same map in Hebrew: see "In another language"
```
For a page that you send, add `--repo https://github.com/you/repo/blob/main`: it says where the folder you are in stands on the web, so that the skills of your agents become links.

**To a phone, send a link.** A phone shows a page that comes as an attachment in a preview, and a preview runs no script: the reader sees the map as still pictures, but cannot follow or change it. A link opens in the browser, with everything in it. **Copy a link to it** in the menu, or **Send it** on a phone, puts the whole map with its proposal into the address of a page that stands on a server, in about 1,600 to 4,000 letters. The part behind the `#` never reaches the server, and a link that was cut off on the way says so. Without the page, the last command above prints the same link; `write()` in `tools/link.js` makes the code behind `#z=`. An agent that can run nothing writes `#flow=` and the text of the map, URL-encoded.

**Browsers.** It is tried in Chromium, in Firefox and in WebKit, the engine of Safari and of every browser on an iPhone. One from before 2023 shows the map as still pictures.

Pasting works too, straight from a chat, with other text around the map. In the editor with the examples, an address that ends in `#garage-approvals` opens the example of that name, `#newsletter-he` opens the newsletter in Hebrew and `#summer-camp-en` the Hebrew summer camp in English.

A **Mermaid flowchart** becomes a map when you paste it. `node tools/cli.js mermaid chart.mmd map.flow` does the same without the page, and `node tools/cli.js mermaid map.flow` makes a flowchart of a map, for a README or a wiki. Paste two versions of a flowchart, and the page shows what changed.

It also works the other way round: **Copy it as a Mermaid flowchart**, let any chat or any flowchart tool change it, and paste it again. The page shows what is different, and you keep it or not. Only the difference goes into your map. The tools and limits of your agents, the times, and all else that a flowchart has no room for stay as they are. In a shell, `mermaid map.flow chart.mmd` and then `mermaid chart.mmd map.flow` do the same.

## For people
- **Follow one piece of work.** Step by step from start to end: what it is by then, who has it, how long it takes, how much of that is people's work, where it waits and where it goes back.
- **Open a step.** A step with a map inside opens in its place, and closes again to one line.
- **See how an agent does its job.** Every step shows what the agent goes through, what it can use, such as a web browser or your mail, and a link to its skill.
- **Start from a flowchart.** ChatGPT, Claude and many tools draw a process as a Mermaid flowchart. Paste one, and the page asks what it leaves out: who does each step, how often a decision goes each way, and how long a step takes. Pick the answers from a list. A share or a time you type there counts as a guess until you take the `?` away.
- **Compare.** Today, the changes and the proposal are one picture. **What changes** walks through them: a card for everybody whose work changes, one for what the new way needs, and one with where 100 of them end, before and after. Smaller changes are in the list. **Race them** sends one piece of work through both versions. A change to an agent shows as a change to its job: each new or dropped tool, question or skill has its own mark. What makes a change less safe, such as a limit or a sign-off that is gone, stands on top, also when an agent asks you to say yes.
- **See the team.** Every agent is a job. A lead stands above those it gives work to. The page shows which jobs share a program or a model, and who can use what: who has a browser, who reads the mail, who works only with what it is given. A box called "Claude Code" becomes its separate jobs with one press.
- **Change it.** Tap a step to edit it or to add what comes next, or write the text. **Fix all** makes every repair the check offers, also for a map that somebody pasted in the manner of YAML, JSON or plain lines. Everything can be undone.
- **In the client's own language.** With `language: he` at the top of a map the whole page speaks Hebrew, and page and map run from right to left. Spanish, German, French, Portuguese, Italian and Dutch work the same way. Times can be typed as people say them, such as "eine halbe Stunde" or "שעתיים". What an agent gets stays in English.
- **For somebody who does not read that language.** The globe on top turns the map over like a card and shows it in another one. The next part says how.

## In another language
Every map can be shown in English, Spanish, German, French, Portuguese, Italian, Dutch and Hebrew. Only the words change. Steps, times, shares and short names stay as they are, so it is the same process, a change between two versions is the same change, and the way back gives you your own text again, letter by letter.

Three of the examples have their words ready, so one tap is enough: the newsletter in all of these, the summer camp (in Hebrew) and the party rentals (in Spanish) in English. Another map needs somebody to translate its words once:
- **On the page.** Where Claude is on the page, it does this while you watch. Everywhere else, copy the words, paste them into any AI chat, and paste the whole answer back. When only a few are missing, such as a name that you have changed since, type them.
- **In a shell.** The first command prints the words, with the rules for whoever translates them, and the second one takes the answer:
```bash
node tools/cli.js translate map.flow --to he
node tools/cli.js translate map.flow answer.txt --to he
```
It writes `he/map.flow`, with the maps inside it and its `baseline:`, and keeps the words in `words.he.txt` beside the map. After a change to the map run both again: it asks for the new words only. To correct a word, change its line in that file.
- **As an agent in the page.** `translate_map({ language: 'he' })` answers with the texts that need words, and takes them in a second call.

A number that got lost on the way is noticed. A wrong word is not: let somebody who speaks the language read the map before a client sees it.

## For agents
Pick the way that fits where you run.

**You work in the folder.** Edit the file. The page follows, and the person sees what changed. To ask before you build something:
```bash
node tools/cli.js play process.flow --since main --ask "Build this?" --open
```
It waits until the person keeps or discards the change, prints one line of JSON and ends with exit code 0 (kept) or 3 (discarded):
```json
{"answer":"kept","comment":"Fine, from Monday on.","edited":["process.flow"],"changes":[{"change":"changed","what":"step","id":"check","text":"Check the facts: work 20m → 15m","from":{"ct":"20m"},"to":{"ct":"15m"},"file":"process.flow","line":12}]}
```
`comment` is what the person wrote to you with the answer, `edited` lists the files they changed while deciding, and `changes` says what. Read all three before you build, and after a no as well.

**You can run script in the page.** `window.flowform` has everything a person can do. Every function takes one object and returns a promise of plain JSON with `ok: true` or `false`. A browser with WebMCP offers the same functions as tools.

| Function | What it does |
|---|---|
| `read_map()` | The text of every map, the way of one piece of work, who does what and with which tools and skill, the times, what the person has picked, and whether they kept your change |
| `read_brief({ who })` | What one agent has to know to do its job |
| `read_language()` | The language, with an example |
| `check_map({ files, edits, repair })` | Every mistake with its line. `repair: true` also returns the repaired text |
| `list_changes()` | What the change brings in one line (`headline`), how many of 100 end where before and after (`where_100_end`, once the map says how often each way is taken), then what differs between the two versions: in words, as keys with their value before and after, and with the file and line. `risks` says what makes the change less safe |
| `propose_change({ reason, edits })` | Shows your version to the person, who keeps or discards it. `read_map()` tells you which, and what they wrote to you about it |
| `open_map({ files, before })` | Opens another map. `before` is the earlier version: its text, or the name of its file in `files`. The answer then says what differs, like `list_changes()` |
| `translate_map({ language, words })` | Shows the map and the page in another language. Without `words` it lists the texts that need them |
| `show_on_map({ step, view })` | Points the person to a step |

Wherever a function takes the text of a map, a Mermaid flowchart works too. A call that does not fit is answered in words: what to give, and what the function takes. `await flowform.help()` prints all of this with every parameter.

**You only have text.** `node tools/cli.js diff before.flow after.flow --json` prints the changes as data, each with its keys before and after, its file and its line, together with what the check found and, for both versions, the times, the share of the work that gets lost (`dropped`) and the steps that have no time yet (`no_time_yet`). `where_100_end` compares where 100 of them end.

## What it may touch
The linked page is served to this computer only, under an address with a key that nobody can guess. It writes to the maps in the folder of the file you named and to nothing else. It also shows the skill files that a map names in `instructions:`, as plain text, if they lie in the same project. No other file can be opened. When a file and the page change at the same moment, both changes are kept where they are on different lines, and shown as a suggestion where they are not.

## How it is built
The page draws with the same code as `flowform render`, so a map looks the same everywhere. It draws beside the page, in a worker, and rests while a person only looks. With 60 steps on a slow phone nothing holds the page for longer than 0.4 seconds; 300 steps take some seconds to draw, and the page says so.

| Part | Where |
|---|---|
| What is on the page, one file for each part | [`play/`](../play) |
| Maps inside maps: load, open, compare | `tools/nest.js` |
| Where every piece of a picture is, so that only what is near the window is there | `tools/extent.js`, `play/stage.js` |
| The papers on the road, moved by the browser itself | `play/moves.js` |
| The way of one piece of work, and every sentence about it | `tools/story.js` |
| How an agent does its job, today and after the change | `play/how.js`, with the words from `tools/story.js` |
| Reading, repairing and editing the text line by line | `tools/text.js` |
| What a map leaves open, asked one by one | `play/gaps.js` |
| Mermaid flowcharts, in both directions | `tools/mermaid.js` |
| A changed flowchart, back into its map | `tools/redraw.js` |
| Who shares a program, a model or a tool, who gives work to whom; one box into several jobs | `tools/team.js`, `tools/jobs.js` |
| The answers for agents | `tools/api.js` |
| All of it in one file; the link to the files | `tools/bundle.js`, `tools/play.js` |
| A whole map in an address | `tools/link.js` |
| The words of the page in other languages, and which are missing | `live` in `tools/tongue-*.js`, `tools/phrases.js` |
| A map in another language: what has to be translated, the request, the answer, and what is remembered of it | `tools/translate.js`, `play/tongues.js` |

**A sentence on the page** stands in the code in English, where the page says it: ``tr`Follow one ${name}` ``. Its words stand under `live` in the file of each language, in `tools/tongue-de.js` as `'Follow one {}': '{} begleiten'`. `node tools/phrases.js de` lists what has no words in German yet, and the tests fail while there is one. In a translation `{}` is the next value, `{2}` the second one, `{2:of}` stands for "of the orders", and any other name behind the colon, such as `{:dat}`, asks the file of the language for that form.

**An example that is there in other languages** has a file for each, such as `examples/newsletter/words.de.txt`: a line for every text, the English, a bar, the German. When you change such an example, the tests say which lines are missing and which are not needed any more.

**A map that is read from the right** is drawn like every other, with its words and signs turned round, and shown in a mirror. All places in `play/stage.js` are places on the screen; what a picture says about its own is turned once, in `pictures()`.

**The keyboard of a phone** makes the window lower in Chrome. An iPhone leaves the window as it is and pushes the page up behind the keyboard, so `clear()` in `play/app.js` moves the page into the part that can be seen, and `keep()` keeps the field in sight. Whatever stands at an edge of the window leaves room for `--above` and `--below`.

`node tools/test-play.js` tests what stands behind the page, also with hundreds of broken maps, and `node tools/test-mermaid.js` the flowcharts. In another project copy `play/` into the folder of `cli.js`.
