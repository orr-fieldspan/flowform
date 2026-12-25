// The mistakes that people and AI models make, and what `flowform check` has to say about each. Every case is the good map below
// without the words on its arrows and with one thing changed: [what is wrong, text, what stands there instead, 'error' | 'warn' | 'note', words of the answer, the line after the repair].
const assert = require('node:assert'), { parse, READ } = require('./parse.js'), { run, fmt } = require('./time.js'), { check, mend, due } = require('./check.js');
const PLAIN = `title: Answer a request
state: as-is
zone office "Office" kind: local
role clerk "Clerk" on: office
system app "Claude Code" on: office model: Claude Opus
agent reader "Mail reader" runtime: app goal: "every mail has a label" limits: "never answers" tools: none how: "Who wrote it? What do they want?"
trigger mail "Mail comes in"
step read "Read it" by: reader ct: 1m
step answer "Answer it" by: clerk ct: 10m wait: 2h
gate ok "Is that all?"
end done "Answered" status: done
end lost "No reply" status: dropped
mail starts read
read -> answer
answer -> ok
ok back answer "one more thing" p: 20%
ok -> done "yes" p: 70%
ok -> lost "silence" p: 10%
source: made-up example
`, GOOD = PLAIN.replace('read -> answer', 'read -> answer "labelled mail"').replace('answer -> ok', 'answer -> ok "answer"');
const look = (text, more = {}) => { const errors = [], g = parse(text, errors); return check({ g, R: run(g, more.children), errors, text, ...more }, { icons: ['mail', 'robot'] }); };
const WRONG = [
  // ---- lines that cannot be read ----
  ['an arrow from Mermaid', 'read -> answer', 'read --> answer', 'error', /Write: read -> answer/, 'read -> answer'],
  ['an arrow with words from Mermaid', 'ok -> done "yes" p: 70%', 'ok -->|yes| done p: 70%', 'error', /Write: ok -> done "yes" p: 70%/, 'ok -> done "yes" p: 70%'],
  ['a label from Graphviz', 'read -> answer', 'read -> answer [label="text"]', 'error', /Write: read -> answer "text"/, 'read -> answer "text"'],
  ['words without quotes', 'read -> answer', 'read -> answer the text ct: 1m', 'error', /Write: read -> answer "the text" ct: 1m/, 'read -> answer "the text" ct: 1m'],
  ['another word for a kind', 'step read', 'task read', 'error', /Write: step read "Read it"/, 'step read "Read it" by: reader ct: 1m'],
  ['another word for a verb', 'read -> answer', 'read notifies answer', 'error', /Write: read -> answer/, 'read -> answer'],
  ['names instead of short names', 'read -> answer', '"Read it" -> "Answer it"', 'error', /Write: read -> answer/, 'read -> answer'],
  ['a hyphen in a short name', 'agent reader', 'agent mail-reader', 'error', /Write: agent mail_reader/],
  ['no quotes around a name', 'trigger mail "Mail comes in"', 'trigger mail Mail comes in', 'error', /Write: trigger mail "Mail comes in"/, 'trigger mail "Mail comes in"'],
  ['equal signs', 'by: reader ct: 1m', 'by=reader ct=1m', 'error', /by: reader ct: 1m/, 'step read "Read it" by: reader ct: 1m'],
  ['a list in Markdown', 'read -> answer', '- read -> answer', 'error', /Write: read -> answer/, 'read -> answer'],
  ['two arrows on one line', 'read -> answer', 'read -> answer -> ok', 'error', /one arrow on each line/, 'read -> answer\nanswer -> ok'],
  ['an arrow to two at once', 'read -> answer', 'read -> answer, ok', 'error', /one arrow on each line: read -> answer and read -> ok/, 'read -> answer\nread -> ok'],
  ['full names without quotes', 'read -> answer', 'Read it -> Answer it a mail', 'error', /Write: read -> answer "a mail"/, 'read -> answer "a mail"'],
  ['a colon behind the kind', 'trigger mail "Mail comes in"', 'trigger: Mail comes in', 'error', /Write: trigger mail_comes_in "Mail comes in"/, 'trigger mail_comes_in "Mail comes in"'],
  ['the title without its colon', 'title: Answer a request', 'title "Answer a request"', 'error', /Write: title: Answer a request/, 'title: Answer a request'],
  ['a heading instead of a title', 'title: Answer a request', '# Answer a request', 'warn', /no title/, 'title: Answer a request'],
  ['what somebody is, behind the name', 'role clerk "Clerk" on: office', 'role clerk "Clerk" (the owner) on: office', 'error', /Write: role clerk/, 'role clerk "Clerk" role: "the owner" on: office'],
  ['a program and a model behind the name', '"Mail reader" runtime: app', '"Mail reader" (Claude Code, Opus)', 'error', /Write: agent reader/, /^agent reader "Mail reader" runtime: "Claude Code" model: "Opus" goal: /],
  ['who and how long, behind the name', '"Answer it" by: clerk ct: 10m wait: 2h', '"Answer it" by clerk (10 min, wait 2 hours)', 'error', /Write: step answer/, 'step answer "Answer it" by: clerk ct: 10m wait: 2h'],
  // ---- keys ----
  ['keys on lines of their own', '"Answer it" by: clerk ct: 10m wait: 2h', '"Answer it"\n  by: clerk\n  ct: 10m\n  wait: 2h', 'error', /by: clerk and the 2 lines below it belong on the line of what they are about: step answer/, 'step answer "Answer it"  by: clerk  ct: 10m  wait: 2h'],
  ['a list below its key', ' tools: none how: "Who wrote it? What do they want?"', '\n  tools:\n    - web browser\n    - mail (read only)\n  how:\n    - Who wrote it?\n    - look at the label', 'error', /belong on the line/, /  tools: "web browser, mail \(read only\)"  how: "Who wrote it\? look at the label"$/],
  ['a list in several quotes', 'tools: none', 'tools: "web browser", "mail"', 'error', /tools: "web browser, mail"/, / tools: "web browser, mail" how: /],
  ['a list in several quotes with nothing between them', 'tools: none', 'tools: "web browser" "mail"', 'error', /tools: "web browser, mail"/, / tools: "web browser, mail" how: /],
  ['a list in square brackets', 'tools: none', 'tools: [web browser, mail]', 'error', /stands in square brackets/, / tools: "web browser, mail" how: /],
  ['an arrow written as a key', '"Read it" by: reader ct: 1m', '"Read it" by: reader ct: 1m writes: box\nstore box "Mailbox"', 'error', /write read writes box/, 'step read "Read it" by: reader ct: 1m\nread writes box'],
  ['the ways out as keys of a gate', 'gate ok "Is that all?"', 'gate ok "Is that all?" yes: done no: lost', 'error', /it is there already/, 'gate ok "Is that all?"'],
  ['the words of an arrow as a key', '"yes" p: 70%', 'label: yes p: 70%', 'error', /the words on an arrow have no key/, 'ok -> done "yes" p: 70%'],
  ['a key without its colon', 'ct: 10m wait: 2h', 'ct: 10m wait 2h', 'error', /"wait" needs a colon after it/, 'step answer "Answer it" by: clerk ct: 10m wait: 2h'],
  ['a comment behind a line, from another language', 'read -> answer', 'read -> answer // labelled', 'error', /starts with #/, 'read -> answer # labelled'],
  ['a time in words', 'wait: 2h', 'wait: about half an hour', 'error', /write ~30m/, 'step answer "Answer it" by: clerk ct: 10m wait: ~30m'],
  ['a share in words of its own', 'p: 10%', 'p: 1 in 10', 'error', /write 10%/, 'ok -> lost "silence" p: 10%'],
  ['two people for one step', 'step answer "Answer it" by: clerk ct', 'person boss "Owner"\nstep answer "Answer it" by: clerk, boss ct', 'error', /a step is done by one/, 'step answer "Answer it" by: clerk people: 2 ct: 10m wait: 2h'],
  ['reading written as an arrow', 'mail starts read', 'store box "Mailbox"\nread -> box "reads the address"\nmail starts read', 'warn', /write: read reads box "the address"/, 'read reads box "the address"'],
  ['a comment from another language', 'read -> answer', '// what comes next\nread -> answer', 'error', /starts with #/, '# what comes next'],
  ['a fence from a chat', 'title: Answer', '```flow\ntitle: Answer', 'error', /Leave this line out/, ''],
  ['another word for the title', 'title: Answer', 'name: Answer', 'error', /Write: title: Answer a request/, 'title: Answer a request'],
  ['a quote mark missing at the end', 'step read "Read it" by', 'step read "Read it by', 'error', /A quote mark is missing\. Write: step read "Read it" by: reader ct: 1m$/, 'step read "Read it" by: reader ct: 1m'],
  ['a quote mark missing at the start', 'gate ok "Is that all?"', 'gate ok Is that all?"', 'error', /A quote mark is missing/, 'gate ok "Is that all?"'],
  ['a quote mark missing on an arrow', 'ok -> done "yes" p: 70%', 'ok -> done "yes p: 70%   # "seven of ten"', 'error', /Write: ok -> done "yes" p: 70%$/, 'ok -> done "yes" p: 70%   # "seven of ten"'],
  ['a quote mark missing in the last value', 'What do they want?"', 'What do they want?', 'error', /A quote mark is missing/, /how: "Who wrote it\? What do they want\?"$/],
  ['a line nobody needs', 'zone office', 'flowchart LR\nzone office', 'error', /Leave this line out/, ''],
  ['words outside the quotes', 'by: clerk ct: 10m', 'by: clerk role: "got it" the same day ct: 10m', 'error', /stands outside the quotes/],
  // ---- names ----
  ['a name instead of a short name', 'by: reader', 'by: "Mail reader"', 'error', /did you mean reader\?/, 'step read "Read it" by: reader ct: 1m'],
  ['a slip in a short name', 'by: clerk', 'by: clrek', 'error', /did you mean clerk\?/, 'step answer "Answer it" by: clerk ct: 10m wait: 2h'],
  ['somebody nobody declared', 'by: clerk', 'by: accountant', 'error', /add a line for it, such as: person accountant "Accountant"/],
  ['a slip in a zone', 'clerk "Clerk" on: office', 'clerk "Clerk" on: ofice', 'error', /did you mean office\?/, 'role clerk "Clerk" on: office'],
  ['the same short name twice', 'step answer', 'step read "Again" by: clerk\nstep answer', 'error', /"read" is declared twice/],
  // ---- keys and values ----
  ['a key that does not exist', 'by: clerk ct: 10m', 'by: clerk duration: 10m', 'error', /no key duration:\. Did you mean ct:\?/, 'step answer "Answer it" by: clerk ct: 10m wait: 2h'],
  ['guardrails', 'limits: "never answers"', 'guardrails: "never answers"', 'error', /Did you mean limits:\?/, 'agent reader "Mail reader" runtime: app goal: "every mail has a label" limits: "never answers" tools: none how: "Who wrote it? What do they want?"'],
  // ---- how a job is done ----
  ['another word for what it goes through', 'how: "Who', 'checklist: "Who', 'error', /Did you mean how:\?/],
  ['a skill under its own name', 'tools: none', 'tools: none skill: ./s.md', 'error', /Did you mean instructions:\?/],
  ['an agent nobody can look into', ' tools: none how: "Who wrote it? What do they want?"', '', 'note', /does not say how "Mail reader" does its job or what it can open or use; write how: .* and tools:/],
  ['an agent whose tools are not told', ' tools: none', '', 'note', /does not say what "Mail reader" can open or use; write tools:/],
  ['a script as a link', 'tools: none', 'tools: none instructions: "javascript:alert(1)"', 'error', /cannot be a link/],
  ['an address with a login in it', 'tools: none', 'tools: none instructions: https://github.com@evil.example/skill', 'error', /not a file or an address|cannot be a link/],
  ['an address that is not safe', 'tools: none', 'tools: none instructions: http://acme.example/s.md', 'error', /write it with https/, 'agent reader "Mail reader" runtime: app goal: "every mail has a label" limits: "never answers" tools: none instructions: https://acme.example/s.md how: "Who wrote it? What do they want?"'],
  ['instructions that are the text itself', 'tools: none', 'tools: none instructions: "sort every mail"', 'warn', /Put what it goes through in how:/],
  ['no tools, and an arrow that uses one', 'mail starts read', 'store box "Mailbox"\nread reads box\nmail starts read', 'error', /has tools: none, but an arrow says that it reads "Mailbox"/],
  ['a tool with people\'s data and no arrow', 'tools: none', 'tools: box\nstore box "Mailbox" data: personal', 'warn', /can use "Mailbox", which holds personal data, .* write: read reads box/],
  ['a check from memory', 'step read "Read it"', 'step read "Check it"', 'note', /so it checks from memory/],
  ['a key in the wrong place', 'by: reader ct: 1m', 'by: reader ct: 1m model: Gemini', 'error', /belongs on an agent or a system: write it on line 6, agent reader/],
  ['a colon inside a value', 'by: clerk ct: 10m', 'by: clerk role: each day, early: mail first ct: 10m', 'error', /put them all in quotes/],
  ['a value that does not exist', 'status: dropped', 'status: failed', 'error', /did you mean status: dropped\?/, 'end lost "No reply" status: dropped'],
  ['a state that does not exist', 'state: as-is', 'state: today', 'error', /did you mean state: as-is\?/, 'state: as-is'],
  ['an icon that does not exist', 'agent reader "Mail reader"', 'agent reader "Mail reader" icon: robots', 'error', /did you mean robot\?/, 'agent reader "Mail reader" icon: robot runtime: app goal: "every mail has a label" limits: "never answers" tools: none how: "Who wrote it? What do they want?"'],
  ['a comma between keys', 'by: clerk ct: 10m', 'by: clerk, ct: 10m', 'error', /keys are separated by spaces/, 'step answer "Answer it" by: clerk ct: 10m wait: 2h'],
  ['no space after a colon', 'by: clerk ct: 10m wait: 2h', 'by: clerk role: first ct:10m wait: 2h', 'error', /"ct:" needs a space/, 'step answer "Answer it" by: clerk role: first ct: 10m wait: 2h'],
  ['a key with nothing behind it', 'by: clerk ct: 10m', 'by: ct: 10m', 'error', /"by:" has no value/],
  ['a key twice', 'ct: 10m', 'ct: 10m ct: 20m', 'error', /written twice/],
  // ---- numbers ----
  ['a time without a unit', 'ct: 10m', 'ct: 10', 'error', /add a unit: 10m, 10h or 10d/],
  ['a time in ISO 8601', 'ct: 10m', 'ct: PT1H30M', 'error', /write 1h 30m/, 'step answer "Answer it" by: clerk ct: 1h 30m wait: 2h'],
  ['a range with a hyphen', 'wait: 2h', 'wait: 1-3h', 'error', /write 1\.\.3h/, 'step answer "Answer it" by: clerk ct: 10m wait: 1..3h'],
  ['a decimal comma', 'wait: 2h', 'wait: 1,5h', 'error', /write 1\.5h/, 'step answer "Answer it" by: clerk ct: 10m wait: 1.5h'],
  ['a share without a percent sign', 'p: 70%', 'p: 70', 'error', /write 70%/, 'ok -> done "yes" p: 70%'],
  ['a share as a fraction', 'p: 70%', 'p: 0.7', 'error', /write 70%/, 'ok -> done "yes" p: 70%'],
  ['a cost without a currency', 'ct: 10m', 'ct: 10m cost: 5', 'error', /an amount and a currency/],
  ['a share in the words', '"yes" p: 70%', '"yes 70%"', 'warn', /write p: 70%/, 'ok -> done "yes"  p: 70%'],
  ['copies with nothing to do', 'by: reader ct: 1m', 'by: reader times: 6', 'warn', /no time or cost to count/],
  ['copies of an agent as people', 'by: reader ct: 1m', 'by: reader ct: 1m people: 3', 'warn', /write times: 3 parallel: 3/, 'step read "Read it" by: reader ct: 1m times: 3 parallel: 3'],
  ['one time in two places', 'answer -> ok', 'answer -> ok ct: 10m', 'warn', /both say ct: 10m, and both count/, 'answer -> ok'],
  // ---- agents ----
  ['an agent named after a program', 'agent reader "Mail reader"', 'agent reader "Claude Code"', 'warn', /named after a product.*write runtime: Claude Code/],
  ['an agent named after a model', 'agent reader "Mail reader"', 'agent reader "Gemini 3 Pro"', 'warn', /named after a product.*write model: Gemini 3 Pro/],
  ['a program declared as an agent', 'system app', 'agent app', 'error', /an agent is a job, so write system app "Claude Code"/, 'system app "Claude Code" on: office model: Claude Opus'],
  ['a runtime that no line declares', 'runtime: app', 'runtime: claude_code', 'warn', /add: system claude_code "Claude Code"/, 'system claude_code "Claude Code"'],
  ['an agent without limits', ' limits: "never answers"', '', 'warn', /has no limits:/],
  ['an agent nobody knows the model of', ' model: Claude Opus\nagent reader "Mail reader" runtime: app', '\nagent reader "Mail reader"', 'note', /does not say what runs "Mail reader"/],
  ['a script called an agent', 'agent reader', 'agent reader "Mail reader" mode: deterministic limits: x\nagent other', 'error', /is scripted, so it is a system/],
  ['a checker with the same blind spots', 'mail starts read', 'agent second "Second reader" runtime: app limits: "reads only"\nsecond checks reader\nmail starts read', 'note', /both use Claude Opus, so they can make the same mistake/],
  ['two spellings of one model', 'mail starts read', 'agent second "Second reader" model: Claude Opuss limits: "reads only"\nagent third "Third" model: Claude Opus limits: "x"\nsecond checks reader\nthird checks reader\nmail starts read', 'warn', /look like the same thing/],
  ['a name that fits any agent', 'agent reader "Mail reader"', 'agent reader "Our helper bot"', 'warn', /a name that fits any agent/],
  ['a model that does a step itself', 'mail starts read', 'model g "Gemini 3 Pro"\nstep sort "Sort it" by: g ct: 1m\nsort -> read\nmail starts sort', 'warn', /"Gemini 3 Pro" is a model, and it does "Sort it" here.*agent translator "Translator" model: g/],
  ['a program that does a step itself', 'by: clerk ct: 10m', 'by: app ct: 10m', 'warn', /"Claude Code" is a program that runs agents, and it does "Answer it" here.*runtime: app/],
  ['one agent with many jobs', 'mail starts read', 'step a "Sort it" by: reader\nstep b "Label it" by: reader\nmail starts a\na -> b\nb -> read', 'note', /"Mail reader" does 3 steps here: read, a and b/],
  ['an agent that checks its own work', 'read -> answer', 'step look "Check the label" by: reader ct: 1m\nread -> look\nlook -> answer', 'warn', /"Mail reader" checks its own work/],
  ['a check with the same model', 'read -> answer', 'agent second "Label checker" model: claude opus limits: "x"\nstep look "Check the label" by: second ct: 1m\nread -> look\nlook -> answer', 'note', /both use Claude Opus|both use claude opus/],
  ['a lead that runs an agent and not its step', 'mail starts read', 'agent lead "Mail lead" runtime: app limits: "never answers"\nlead runs reader\nlead runs answer\nmail starts read', 'warn', /puts "Mail reader" on the map twice, because what "Mail reader" does here is "Read it"; write: lead runs read/, /^lead runs read$/m],
  ['a lead that runs an agent with two steps', 'read -> answer', 'agent lead "Mail lead" runtime: app limits: "never answers"\nstep look "Look it up" by: reader ct: 1m\nlead runs reader\nread -> look\nlook -> answer', 'warn', /does here is "Read it" and "Look it up"; write: lead runs read and lead runs look/, 'lead runs read\nlead runs look'],
  ['an agent that reads instead of its step', 'mail starts read', 'store past "Past mails"\nreader  reads past "how we said it"\nmail starts read', 'warn', /puts "Mail reader" on the map twice.*write: read reads past/, 'read reads past "how we said it"'],
  ['an arrow for an agent beside the one for its step', 'mail starts read', 'store past "Past mails"\nreader reads past\nread reads past\nmail starts read', 'warn', /the arrow to the step is there already, so leave this one out/],
  // ---- choices and ways ----
  ['shares that miss 100%', 'p: 70%', 'p: 60%', 'error', /shares add to 90%, not 100%/],
  ['a way without a share', ' p: 10%', '', 'warn', /the others leave 10%, so write p: 10%/, 'ok -> lost "silence"  p: 10%'],
  ['an unknown share with nothing left', 'p: 70%', 'p: 80%\nok -> read "who knows" p: unknown', 'error', /nothing is left for the way to "Read it"|shares add to/],
  ['a loop with a plain arrow', 'ok back answer', 'ok -> answer', 'error', /To send work back write: ok back answer p: 20%/, 'ok back answer "one more thing" p: 20%'],
  ['work that always goes back', 'mail starts read', 'read back read "again" p: 100%\nmail starts read', 'error', /none gets past it/],
  ['a share on the only way out', 'read -> answer', 'read -> answer p: 30%', 'error', /the rest of the runs go nowhere/],
  ['a choice without a gate', 'answer -> ok', 'answer -> ok p: 60%\nanswer -> lost p: 40%', 'error', /put a gate behind it/],
  ['a way that ends nowhere', 'ok -> lost "silence" p: 10%', 'step file "File it" by: clerk ct: 1m\nok -> file "silence" p: 10%', 'warn', /can stop after "File it" without an end/],
  ['something nothing leads to', 'mail starts read', 'step extra "Extra work" by: clerk ct: 5m\nmail starts read', 'error', /nothing leads to "Extra work"/],
  ['time on an arrow nobody gets to', 'mail starts read', 'system crm "CRM"\nsystem mailer "Mailer"\nmailer -> crm ct: 5m\nmail starts read', 'error', /ct: 5m on the arrow from "Mailer" to "CRM" does not count/],
  ['a gate with one way', 'mail starts read', 'gate lone "Alone?"\nlone -> read\nmail starts lone', 'error', /needs at least two ways out/],
  ['an end in the middle of a run', 'answer -> ok', 'answer -> done\nanswer -> ok', 'warn', /ends at "Answered" and goes on at "Is that all\?" as well/],
  ['a step nobody does', ' by: clerk ct', ' ct', 'error', /has no performer/],
  ['somebody who takes no part', 'mail starts read', 'person boss "Owner"\nmail starts read', 'warn', /"Owner" takes no part/],
  ['a person who is a group', 'role clerk "Clerk"', 'person clerk "Office team"', 'warn', /use role/, 'role clerk "Office team" on: office'],
  ['a person with several holders', 'role clerk "Clerk"', 'person clerk "Clerk" holders: 3', 'warn', /"Clerk" is a seat or a group; use role/, 'role clerk "Clerk" holders: 3 on: office'],
  ['an agent that runs a person', 'mail starts read', 'reader runs clerk "please"\nmail starts read', 'warn', /use assigns or asks/, 'reader assigns clerk "please"'],
  ['a store that reads', 'mail starts read', 'store box "Mailbox"\nbox reads read\nmail starts read', 'warn', /does nothing itself; write: read writes box/, 'read writes box'],
  ['work that ends in a store', 'mail starts read', 'store box "Mailbox"\nread -> box "a copy"\nmail starts read', 'warn', /write: read writes box/, 'read writes box "a copy"'],
  ['no trigger', 'trigger mail "Mail comes in"', 'item mail "Mail"', 'warn', /nothing says what sets a run off/],
  ['two things on one place', 'on: office\nsystem', 'on: office at: 2, 0\nperson boss "Owner" at: 2,0\nboss checks clerk\nsystem', 'warn', /"Clerk" and "Owner" stand on the same place, at: 2,0/],
  ['arrows that do not say what the work is by then', 'read -> answer', 'read -> answer', 'note', /2 arrows out of a step do not say what the work is by then: read -> answer \(line 14\) and answer -> ok \(line 15\)/],
  ['somebody who stands on the way', 'read -> answer', 'read -> clerk "mail"\nclerk -> answer', 'note', /"Clerk" stands on the way of the work, .* by: clerk/],
  ['work sent back to what comes later', 'ok back answer', 'read back ok', 'error', /"Is that all\?" does not come before it.* write: read -> ok/, 'read -> ok "one more thing" p: 20%'],
  ['an arrow that should send work back', 'answer -> ok', 'step log "Write it down" by: clerk ct: 1m\nread -> log\nanswer -> log\nlog -> answer', 'error', /leads to something that has had its turn. To send work back write: log back answer/],
  ['a second visit that is not work sent back', 'read -> answer', 'read calls answer\nread -> answer', 'error', /the arrow from "Read it" to "Answer it" gets there when "Answer it" has had its turn, and a run does it only once/],
  ['a side job that the rest waits for', 'read -> answer', 'step ring "Ring the customer" by: clerk ct: 5m\nread -> ring p: 30%\nring -> answer\nread -> answer', 'warn', /only 30% of the runs take the arrow from "Read it" to "Ring the customer", but the rest of the work waits for it/],
  ['a key that is there already, but cannot be read', 'p: 10%', 'p: 10%end', 'error', /"p: 10%end" cannot be read/],
  ['a name whose own line cannot be read', 'agent reader "Mail reader"', 'agent reader "Mail reader" (new)', 'error', /by: on "read" names "reader", and the line that says what that is cannot be read: line 6/],
  ['a key that stands there already, with a name nobody has', 'by: clerk ct: 10m', 'by: human ct: 10m owner: model', 'error', /there is no key owner:\. If it is part of/],
  ['a slip in a name that stands twice on its line', 'by: clerk ct: 10m', 'by: answe ct: 10m', 'error', /names unknown actor "answe"/],
  ['numbers without a source', 'source: made-up example', '# nothing', 'note', /6 of 6 numbers have neither a source: nor a \?/],
  ['what a customer pays, written as a cost', '"Answer it" by: clerk ct: 10m', '"Answer it" by: clerk ct: 10m\nexternal buyer "Buyer"\nbuyer pays clerk "thanks" cost: 5 USD', 'error', /what "Buyer" pays comes in; write income: 5 USD on the step or the end where it arrives/],
  ['a share that the others leave', 'p: 10%', 'p: unknown', 'warn', /is known after all: the others leave 10%; write p: 10%/, 'ok -> lost "silence" p: 10%'],
  ['shares that nobody knows', 'ok -> done "yes" p: 70%\nok -> lost "silence" p: 10%', 'step file "File it" by: clerk ct: 5m\nok -> file "yes" p: unknown\nfile -> done "filed mail"\nok -> lost "silence" p: unknown\nunit: mail\nvolume: 40 mails a day', 'note', /nobody knows how often a run takes each way out of "Is that all\?", so there is no average/],
  ['work that nobody does', 'p: 10%', 'p: 10% ct: 5m', 'warn', /ct: 5m on the arrow from "Is that all\?" to "No reply" is work that nobody does/],
  ['a time that stands in words', '"Read it" by: reader ct: 1m', '"Read it for 5 minutes" by: reader', 'note', /has a time in its words, .* write ct: 5m; if it is a wait, wait: 5m/],
  ['a person whose work has no time', 'by: clerk ct: 10m', 'by: clerk', 'note', /no time on the map for "Answer it" \(line 9\), so the totals leave that work out/],
  ['three ways in without shares', 'mail starts read', 'trigger call "Phone rings"\ncall starts answer\nmail starts read', 'warn', /does not say how often each/],
];
const tests = {
  'the good map has nothing to say about it'() { assert.deepEqual(look(GOOD), []); const g = parse(GOOD); assert.equal(fmt(run(g).main.total), '2h 44m', 'a fifth of the answers is given again, with the wait before it'); },
  'every mistake is found, with its line and what to write'() {
    const bad = [];
    for (const [what, from, to, level, say, after] of WRONG) {
      if (PLAIN.split(from).length !== 2) { bad.push(`${what}: the test itself is wrong, "${from}" stands there ${PLAIN.split(from).length - 1} times`); continue; }
      const text = PLAIN.replace(from, () => to), found = look(text), hit = found.find(x => x.level === level && say.test(x.text));
      if (!hit) { bad.push(`${what}: not found among\n${found.map(x => `          ${x.level} ${x.line || ''}: ${x.text}`).join('\n') || '          nothing'}`); continue; }
      if (level !== 'note' && !hit.line && what !== 'no trigger') bad.push(`${what}: no line`);
      if (after === undefined) continue;
      const top = hit.fix && (hit.fix.after ?? hit.fix.line - 1), row = hit.fix && mend(text, [hit]).split('\n').slice(top, top + String(after).split('\n').length).join('\n');
      if (after instanceof RegExp ? !after.test(row) : row !== after) bad.push(`${what}: the repair gives ${JSON.stringify(row)}`);
    }
    assert(!bad.length, bad.length + ' cases\n       ' + bad.join('\n       '));
  },
  'a whole map in the way of YAML, JSON or D2, or in plain lines, comes out as it was meant'() {
    // what a map says, without its short names and the order of its lines
    const said = text => { const errors = [], g = parse(text, errors), name = id => (g.nodes.find(n => n.id === id) || {}).name; assert.deepEqual(errors, [], text); return [g.title, ...g.nodes.map(n => [n.kind, n.name, ...Object.entries({ ...n.a, ...(n.a.by && { by: name(n.a.by) }) }).map(([k, v]) => `${k}: ${READ[k] ? READ[k](v).v : v}`).sort()].join(' | ')), ...g.links.map(l => [name(l.from), l.type, name(l.to), l.label, l.a.p].join(' | '))].sort(); };
    const WANT = `title: Refund a customer
agent checker "Refund checker" runtime: "Claude Code" tools: "web browser, files" limits: "never pays"
person dana "Dana"
store db "Order list"
trigger ask "A customer asks"
step look "Look it up" by: checker ct: 4m
step pay "Send the money" by: dana ct: 5m wait: 2h
gate ok "Refund it?"
end done "Money is back"
end told "Told why not"
ask -> look
look reads db
look -> ok
ok -> pay "yes" p: 70%
ok -> told "no" p: 30%
pay -> done`;
    const WAYS = { YAML: `title: Refund a customer
agent checker "Refund checker"
  runtime: Claude Code
  tools:
    - web browser
    - files
  limits: never pays
person dana "Dana"
store db "Order list"
trigger ask "A customer asks"
  next: look
step look "Look it up"
  by: checker
  ct: 4m
  reads: db
  next: ok
gate ok "Refund it?"
step pay {
  name: Send the money
  by: dana
  ct: 5 minutes
  wait: 2 hours
  next: done
}
end done "Money is back"
end told "Told why not"
ok -> pay
  label: yes
  p: 70%
ok -> told
  label: no
  p: 30%`, JSON: `title = "Refund a customer"
agent checker = { name: "Refund checker", runtime: "Claude Code", tools: ["web browser", "files"], limits: "never pays" }
person dana = { name: "Dana" }
store db = { name: "Order list" }
trigger ask = { name: "A customer asks" }
step look = { name: "Look it up", by: checker, ct: "4m", reads: db }
step pay = { name: "Send the money", by: dana, ct: "5m", wait: "2h" }
gate ok = { name: "Refund it?" }
end done = { name: "Money is back" }
end told = { name: "Told why not" }
ask -> look
look -> ok
ok -> pay [label="yes", p=70%]
ok -> told [label="no", p=30%]
pay -> done`, D2: `# Refund a customer
checker: agent "Refund checker" { runtime: Claude Code, tools: [web browser, files], limits: never pays }
dana: person "Dana"
db: store "Order list"
ask: trigger "A customer asks"
look: step "Look it up" { by: checker, ct: 4m }
pay: step "Send the money" { by: dana, ct: 5m, wait: 2h }
ok: gate "Refund it?"
done: end "Money is back"
told: end "Told why not"
ask -> look -> ok
look -> db: reads
ok -> pay: yes (70%)
ok -> told: no (30%)
pay -> done`, 'plain lines': `Title: Refund a customer
- agent: Refund checker runtime: "Claude Code" tools: "web browser", "files" limits: "never pays"
- person: Dana
- store: Order list
1. trigger: A customer asks
2. step: Look it up by: Refund checker ct: 4 min
3. gate: Refund it?
4. step: Send the money by: Dana ct: 5 min wait: 2 hours
5. end: Money is back
6. end: Told why not
A customer asks -> Look it up
Look it up reads Order list
Look it up -> Refund it?
Refund it? -> Send the money: yes, 70%
Refund it? -> Told why not: no, 30%
Send the money -> Money is back` };
    for (const [way, text] of Object.entries(WAYS)) { let map = text; for (let n = 0; n < 30; n++) { const next = mend(map, due(map, look(map))); if (next === map) break; map = next; } assert.deepEqual(said(map), said(WANT), `${way}\n${map}`); }
  },
  'repairs never undo each other, and none is made twice'() {
    const mendAll = text => { let n = 0; for (; n < 30; n++) { const next = mend(text, due(text, look(text))); if (next === text) break; text = next; } return [n, text]; };
    // the share cannot be read, so it is not written a second time; two stores cannot do anything to each other; a name that is part of another name
    for (const [from, to, part] of [['p: 70%', 'p: 70%end', 'p: 70%end'], ['mail starts read', 'store a "A"\nstore b "B"\na reads b\nmail starts read', 'a reads b'], ['step answer "Answer it" by: clerk', 'step clerks "Answer it" by: clerc', 'step clerks "Answer it" by: clerk'], ['by: clerk ct', 'by: clerk agent: human ct', 'by: clerk']]) { const [n, text] = mendAll(PLAIN.replace(from, to)); assert(n < 9 && text.includes(part) && !text.includes(`${part}  p:`), `${to} became\n${text}`); }
    // two arrows that both have to turn around: turning one of them is enough, so they are turned one at a time
    const [n, text] = mendAll(GOOD.replace('answer -> ok "answer"', 'step file "File it" by: clerk ct: 1m\nanswer -> file "answer"\nfile back ok').replace('ok back answer "one more thing" p: 20%', 'ok -> answer "one more thing" p: 20%')); assert(n < 9, text); assert.deepEqual(look(text).filter(x => x.level === 'error'), [], text);
  },
  'a short name with an accent or in other letters is one mistake, and one repair makes the map right'() {
    const all = text => { for (let n = 0; n < 9; n++) { const next = mend(text, due(text, look(text))); if (next === text) break; text = next; } return text; }, put = (...names) => ['clerk', 'answer', 'ok'].reduce((t, id, i) => t.replace(new RegExp(`\\b${id}\\b(?!")`, 'g'), names[i]), PLAIN);
    for (const [names, want] of [[['dueña', 'señal', 'ok'], ['duena', 'senal', 'ok']], [['büro', 'schließen', 'ok'], ['buro', 'schliessen', 'ok']], [['משרד', 'תשובה', 'נגמר'], ['mshrd', 'tshvbh', 'ngmr']]]) {
      const text = put(...names), wrong = look(text).filter(x => x.level === 'error'); assert(wrong.length > 4 && wrong.every(x => / cannot be a short name/.test(x.text) && x.fix), `${names}: ${wrong.map(x => x.text).join('\n')}`);
      assert.equal(wrong.filter(x => /the name in quotes can be in any language/.test(x.text)).length, 1, 'the reason is said once'); assert.equal(all(text), put(...want));
    }
    // two names may not become one, a word in quotes or in a sentence stays as it is, and what nobody can say in our letters is left alone
    const two = all(PLAIN.replace('step answer', 'step señal "Dar la señal" by: clerk ct: 5m role: la señal, by: phone\nstep senal "Senal" by: clerk ct: 5m\nstep answer').replace('answer -> ok', 'answer -> señal "señal"\nseñal -> senal "x"\nsenal -> ok'));
    assert.match(two, /^step senal2 "Dar la señal" by: clerk ct: 5m role: la señal/m); assert.match(two, /^answer -> senal2 "señal"\nsenal2 -> senal "x"$/m); assert(look(PLAIN.replace('step answer', 'step шаг')).some(x => x.level === 'error' && !x.fix && /cannot read line: step шаг/.test(x.text)));
  },
  'a quote mark inside a Hebrew word is a part of it'() {
    const text = PLAIN.replace('role clerk "Clerk"', 'role clerk "מנכ"ל"').replace('step answer "Answer it"', 'step answer "חישוב מע"מ" role: "כולל דו"ח"').replace('read -> answer', 'read --> answer "דו"ח" # "עו"ד"'), g = parse(text, []), n = id => g.nodes.find(x => x.id === id);
    assert.deepEqual([n('clerk').name, n('answer').name, n('answer').a.role], ['מנכ״ל', 'חישוב מע״מ', 'כולל דו״ח']); assert.deepEqual(look(text).filter(x => x.fix).map(x => x.line), [text.split('\n').findIndex(l => l.includes('-->')) + 1], 'only the arrow from Mermaid');
    assert.match(mend(text, look(text)), /^read -> answer "דו״ח" # "עו״ד"$/m); assert.equal(parse(PLAIN.replace('"yes"', '"כן"p: 1%').replace(' p: 70%', ''), []).links.find(l => l.to === 'done').label, 'כן');
  },
  'names, shares and costs that are fine stay fine'() {
    const { product } = require('./words.js');
    for (const n of ['AI assistant', 'Our helper bot', 'Sub-agent 2', 'Gemini sub-agent', 'Claude (Sonnet)', 'AI agent', 'Claude Code', 'GPT-5.2 mini', 'n8n', 'Codex CLI', 'Agent 3']) assert(product(n), n);
    for (const n of ['Returns helper', 'Mail reader', 'Translator', 'Kitchen assistant', 'Code reviewer', 'Make the tea', 'Refund guard', 'Website agent', 'Second reader', 'Model trainer', 'סוכן תרגום']) assert(!product(n), n);
    assert.deepEqual([product('Claude (Sonnet)'), product('Claude Code'), product('Gemini 3 Pro agent')], [{ model: 'Claude Sonnet' }, { program: 'Claude Code' }, { model: 'Gemini 3 Pro' }]);
    const two = GOOD.replace('mail starts read', 'trigger call "Phone rings"\ncall starts answer p: 30%\nmail starts read p: 70%'), copies = GOOD.replace('model: Claude Opus', 'model: opus\nmodel opus "Claude Opus" cost: 0.10 USD').replace('by: reader ct: 1m', 'by: reader times: 10');
    const rule = GOOD.replace('"Answer it" by: clerk ct: 10m', '"Answer mails older than 30 days" by: clerk ct: unknown').replace('"yes"', '"within 5 days"'); assert(!look(rule).some(x => /in its words|no time on the map/.test(x.text)), 'a rule is no time that passes, and unknown is an answer');
    assert.deepEqual(look(two), [], 'shares on several ways in'); assert.deepEqual(look(copies), [], 'copies whose cost stands on the model');
  },
  'who has a place of their own on the map keeps their arrows'() {
    const twice = more => look(GOOD.replace('mail starts read', more + '\nmail starts read')).filter(x => /puts "Mail reader" on the map twice/.test(x.text)).length, book = 'store past "Past mails"\n';
    assert.equal(twice(book + 'reader reads past'), 1); assert.equal(twice(book + 'reader reads past\nclerk asks reader "what is this?"'), 0, 'the clerk asks for more than the step'); assert.equal(twice(book + 'reader reads past\nreader -> clerk "a mail in another language"'), 0, 'the reader hands something on as well');
    assert.equal(twice(book + 'step note "Note it" by: reader ct: 1m\nmail starts note\nreader reads past'), 0, 'nobody can tell which of the two steps it is for');
  },
  'a tool that is called like a start is still a tool'() {
    const { facts } = require('./parse.js'), g = parse(GOOD.replace('tools: none', 'tools: "mail (read only), Claude Code"')), { all } = facts(g).reader.uses; assert.deepEqual(all.map(t => [t.name, t.id, t.note]), [['mail', undefined, 'read only'], ['Claude Code', 'app', undefined]]);
  },
  'it says where data goes, and asks when the map does not'() {
    const { carried } = require('./parse.js'), notes = text => look(text).map(x => x.text).join('\n');
    const text = GOOD.replace('zone office "Office" kind: local', 'zone office "Office" kind: local region: EU\nzone lab "Lab abroad" kind: vendor region: Turkey\nzone far "Google cloud" kind: vendor region: US\nmodel big "Gemini" on: far\nexternal maker "Lab" on: lab\nstore files "Files" on: office data: health, personal')
      .replace('model: Claude Opus', 'model: big').replace('mail starts read', 'read reads files\nanswer asks maker "a scan" data: health channel: email\nmail starts read');
    assert.deepEqual(carried(parse(text)).map(d => [d.from.id, d.to.id, d.data.join(), (d.into || {}).id]), [['files', 'reader', 'health,personal', 'office'], ['files', 'big', 'health,personal', 'far'], ['clerk', 'maker', 'health', 'lab']]);
    assert.match(notes(text), /health and personal data goes from "Office" \(EU\) to "Google cloud" \(US\): "Files" to "Gemini" \(line \d+\)/); assert.match(notes(text), /health data goes from "Office" \(EU\) to "Lab abroad" \(Turkey\): "Clerk" to "Lab" by email/);
    assert.match(notes(text.replace('"Claude Code" on: office', '"Claude Code"')), /"Mail reader" gets health and personal data, and the map does not say where it runs; add on:/);
    assert.match(notes(text.replace('model: big', 'model: Claude Opus')), /"Mail reader" gets health and personal data, and so does the model, Claude Opus\. .* model opus "Claude Opus" on: us, and write model: opus/); assert.match(notes(text.replace('"Gemini" on: far', '"Gemini"')), /so does the model, Gemini\. .* add on: with a zone to line 6/);
    assert.doesNotMatch(notes(text.replace('model: big', 'model: Claude Opus').replace('answer asks maker', 'answer asks clerk')), /data goes from/, 'what stays in the office is no news');
  },
  'an agent can read the map without the picture, and its own part of it'() {
    const { load } = require('./files.js'), { read, tell, brief } = require('./read.js'), fs = require('fs'), os = require('os'), path = require('path');
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'flowform-')), 'map.flow'); fs.writeFileSync(file, GOOD);
    const o = read(load(file)), words = tell(o), mine = brief(o, 'reader');
    assert.deepEqual([o.agents.map(a => [a.id, a.runtime, a.model, a.on, a.does]), o.shared.runtime[0].agents], [[['reader', 'Claude Code', 'Claude Opus', 'Office', ['read']]], ['reader']], 'what the runtime says holds for the agent');
    fs.writeFileSync(file, GOOD.replace('state: as-is', 'unit: mail\nvolume: 90 mails a month').replace('by: clerk ct: 10m', 'by: clerk')); const bare = tell(read(load(file))); assert.match(bare, /No time on the map for answer "Answer it", so the totals leave that work out/);
    fs.writeFileSync(file, GOOD.replace('by: clerk ct: 10m', 'by: clerk ct: 10m cost: unknown').replace(/wait: \w+/, 'wait: unknown')); const open = read(load(file)), said = tell(open); assert.deepEqual([open.unknownWait, open.unknownCost, open.noTime], [['answer'], ['answer'], undefined]); assert.match(said, /Nobody knows how long the work waits before answer "Answer it", so it takes longer than the totals say\.\nNobody knows what answer "Answer it" costs, so a run costs more/); assert.match(said, /after a wait of unknown length, cost unknown/);
    fs.writeFileSync(file, GOOD.replace('state: as-is', 'unit: mail\nvolume: 90 mails a month')); assert.match(tell(read(load(file))), /A month adds up to 18\.8h of people's work\./); fs.writeFileSync(file, GOOD);
    assert.deepEqual(o.steps.map(s => s.id), ['mail', 'read', 'answer', 'ok'], 'in the order of a run'); assert.deepEqual(o.ends.map(e => [e.id, e.share]), [['done', .875], ['lost', .125]]);
    assert.equal(Math.round(o.run.total), 164); assert.match(words, /One run takes 2h 44m, of which 14m is work and 2h 30m is waiting/); assert.match(words, /hands on "labelled mail" to answer "Answer it"/); assert.match(words, /one more thing: back to answer "Answer it" \(20% of the time\)/);
    assert.match(mine.text, /^You are "Mail reader".*\nYour goal: every mail has a label\.\nYour limits: never answers\.\nYour setup: runs on Claude Code, uses Claude Opus, in Office\./s); assert.match(mine.text, /then hands on "labelled mail" to answer "Answer it", done by Clerk/);
    assert.match(mine.text, /After you\n- Clerk sees it in answer "Answer it"\n- when a case fits none of this, stop and give it to a person$/); assert.match(brief(o, 'clerk').text, /What you decide\n- ok "Is that all\?": answer "one more thing", "yes" or "silence"/); assert.deepEqual(brief(o, 'clerk').decides[0].answers, ['one more thing', 'yes', 'silence']);
    fs.writeFileSync(file, GOOD.replace('wait: 2h', 'wait: until tue, thu')); assert.match(tell(read(load(file))), /10m of work, after waiting until Tue, Thu/);
    fs.writeFileSync(file, GOOD.replace('by: clerk ct', 'by: reader ct') + 'reader escalates clerk "an angry mail"\n'); const alone = brief(read(load(file)), 'reader'); assert.match(alone.text, /no person sees it before done "Answered"/); assert.match(alone.text, /stop and give it to clerk "Clerk"/); assert.deepEqual([alone.endsUnseen, alone.whenStuck], [['done', 'lost'], ['clerk']]);
    assert.match(brief(o, 'clerk').text, /if silence: on to lost "No reply"/); assert.throws(() => brief(o, 'boss'), /use reader or clerk/);
  },
};
let failed = 0;
for (const [n, f] of Object.entries(tests)) { try { f(); console.log('ok   ' + n); } catch (e) { failed++; console.log('FAIL ' + n + '\n     ' + e.message); } }
process.exitCode = failed ? 1 : 0;
