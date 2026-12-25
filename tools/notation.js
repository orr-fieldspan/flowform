#!/usr/bin/env node
// The notation on one page: every sign beside the words that draw it. The tools draw all of it, so the page cannot promise a sign that
// no map gets. It is a map itself: a road with twelve stops, and a paper that gains a line at each of them. Behind the road there is one
// whole map, read aloud: the same letter stands on the picture, beside a sentence and beside the words that draw it.
// For a page that can show an image and nothing else there are two pictures: how to read a map, and every sign at a glance.
// usage: node tools/notation.js [out.html | read.svg | signs.svg]      "npm run pack" renews all three in docs/
const ff = require('./flowform.js'), { parse, linkKey, byId } = require('./parse.js'), { studio, n1 } = require('./solid.js'), { face } = require('./files.js'), { LIGHT, DARK, css, flat } = require('./theme.js');
const { figure, crew, token, placeTag, plus, badge, bead, pill, hatch, glyph, REVIEW } = require('./nodes.js'), { card, cards, coin, pile } = require('./pieces.js'), { LINE, sample, road } = require('./lines.js'), { text, wrap } = require('./type.js');
const { JOBS, WORN, jobOf } = require('./hats.js'), { signOf } = require('./gear.js'), { KINDS, VERB } = require('./language.js'), { conductors } = require('./path.js'), nest = require('./nest.js'), { oneText } = require('./text.js'), { marks } = require('./diff.js'), { header } = require('./page.js'), { esc } = ff;

// ---- the maps on the page: one shop that answers its mail. A child map is under the name that its drill: gives it ----
const top = (title, unit = 'mail') => `title: ${title}\nunit: ${unit}\nsource: invented example\n\n`;
const MAPS = {
  work: top('Answer the support mail') + `agent sorter "Mail sorter"   runtime: Claude Code
agent writer "Reply writer"  runtime: Claude Code
role  clerk  "Clerk"

trigger mail "New mail"
step sort    "Sort it"        by: sorter  ct: 5s
step draft   "Draft a reply"  by: writer  ct: 40s
step send    "Read and send"  by: clerk   ct: 2m  wait: 1h
end  sent    "Answered"       status: done

mail starts sort
sort -> draft    "sorted mail"
draft -> send    "draft"
send back draft  "wrong answer"  p: 15%
send -> sent`,
  question: top('What is in the mail?') + `agent sorter "Mail sorter"

trigger mail "New mail"
step sort    "Sort it"          by: sorter
gate kind    "What is it?"
end  sent    "Answered"         status: done
end  sales   "Passed to sales"  status: aside
end  lost    "Never answered"   status: dropped

mail starts sort
sort -> kind   "sorted mail"
kind -> sent   "a question"  p: 70%
kind -> sales  "an offer"    p: 25%
kind -> lost   "in the spam folder"  p: 5%`,
  both: top('Where is my parcel?') + `agent sorter "Mail sorter"
agent finder "Order finder"
agent caller "Courier caller"
agent writer "Reply writer"

trigger mail "Mail about a parcel"
step sort    "Read the mail"     by: sorter
step find    "Find the order"    by: finder
step call    "Ask the courier"   by: caller
step write   "Write the answer"  by: writer
end  sent    "Answered"

mail starts sort
sort -> find   "order number"
sort -> call   "parcel number"
find -> write  "order"
call -> write  "place of the parcel"
write -> sent  "answer"`,
  who: top('From the order to the money', 'order') + `agent    taker   "Order taker"
role     packer  "Packer"         holders: 3
external rider   "Courier"
system   shop    "Shop software"
person   maya    "Maya"

trigger order "Order comes in"
step take   "Take the order"     by: taker
step pack   "Pack it"            by: packer
step bring  "Bring it"           by: rider
step bill   "Send the bill"      by: shop
step look   "Look at the money"  by: maya
end  paid   "Paid"

order starts take
take -> pack   "order"
pack -> bring  "parcel"
bring -> bill  "delivered order"
bill -> look   "bill"
look -> paid`,
  how: top('Check the facts', 'reply') + `agent checker "Fact checker"  runtime: Claude Code  model: Claude Opus  tools: "web browser, web search"  how: "Is there a source? Does it say this? Is it still true?"  instructions: ./skills/facts/SKILL.md  limits: "never rewrites, only marks"

trigger reply "Reply is written"
step check    "Check the facts"  by: checker
end  ready    "Ready to send"

reply starts check
check -> ready  "checked reply"`,
  conduct: top('Answer with a team') + `agent lead    "Support lead"  orchestrator: true
agent sorter  "Mail sorter"
agent writer  "Reply writer"
agent checker "Fact checker"

trigger mail "New mail"
step sort    "Sort it"          by: sorter
step draft   "Draft a reply"    by: writer
step check   "Check the facts"  by: checker
end  sent    "Answered"

mail starts lead
lead runs sort
lead runs draft
lead runs check
sort -> draft   "sorted mail"
draft -> check  "draft"
check -> sent   "checked reply"`,
  things: top('Send the money back', 'refund') + `agent     writer "Reply writer"
role      clerk  "Clerk"
person    maya   "Maya"
store     orders "Order list"
knowledge rules  "House rules"
system    label  "Label printer"
external  bank   "Bank portal"  form: system  api: none

trigger wish "Customer wants money back"
step draft   "Draft a reply"   by: writer
step pay     "Send the money"  by: clerk
end  done    "Paid back"

wish starts draft
draft reads orders
draft reads rules
draft calls label  "return label"
draft -> pay       "draft"
pay asks maya      "over 200 EUR?"
pay writes bank    "refund"
pay -> done`,
  trust: top('Who may do what') + `zone cloud  "Our cloud"      kind: cloud
zone laptop "Maya's laptop"  kind: local

person maya   "Maya"
agent  sorter "Mail sorter"   on: cloud
agent  writer "Reply writer"  on: laptop  as: maya

trigger mail "New mail"
step sort    "Sort it"        by: sorter  review: rule
step draft   "Draft a reply"  by: writer  review: model
step send    "Read and send"  by: maya    review: human
end  sent    "Answered"

mail starts sort
sort -> draft  "sorted mail"
draft -> send  "draft"
send -> sent`,
  time: top('How long one mail takes') + `agent sorter "Mail sorter"
agent writer "Reply writer"
role  clerk  "Clerk"

trigger mail "New mail"
step sort    "Sort it"         by: sorter  ct: 1m
gate money   "Money back?"
step draft   "Draft a reply"   by: writer  ct: 10m?
step pay     "Send the money"  by: clerk   ct: unknown  wait: 20m
step send    "Read and send"   by: clerk   ct: 5m  wait: 30m
end  sent    "Answered"

mail starts sort
sort -> money    "sorted mail"
money -> draft   "no"   p: 80%
money -> pay     "yes"  p: 20%
pay -> draft     "paid refund"
draft -> send    "draft"
send back draft  "wrong answer"  p: 15%
send -> sent`,
  before: top('Answer the support mail') + `agent  writer  "Reply writer"  how: "What do they want?"  limits: "never sends"
role   clerk   "Clerk"
system post    "Mail program"

trigger mail "New mail"
step find    "Look up the order"  by: clerk   ct: 5m
step draft   "Draft a reply"      by: writer  ct: 10m  review: human
step send    "Send it"            by: post
end  sent    "Answered"

mail starts find
find -> draft  "order"
draft -> send  "signed draft"
send -> sent`,
  after: top('Answer the support mail') + `agent  writer  "Reply writer"  how: "What do they want? Is it polite?"  limits: "never sends"
agent  checker "Fact checker"  tools: "web search"  how: "Is it still true?"
system post    "Mail program"

trigger mail "New mail"
step draft   "Draft a reply"      by: writer   ct: 2m
step check   "Check the facts"    by: checker  ct: 1m
step send    "Send it"            by: post
end  sent    "Answered"

mail starts draft
draft -> check  "draft"
check -> send   "checked draft"
send -> sent`,
  inside: top('Answer the support mail') + `agent writer "Reply writer"
role  clerk  "Clerk"

trigger mail "New mail"
step draft   "Draft a reply"  by: writer  drill: ./draft.flow
step send    "Read and send"  by: clerk
end  sent    "Answered"

mail starts draft
draft -> send  "draft"
send -> sent`,
  whole: `title: Answer the support mail
unit: mail
volume: ~60 mails a day
source: invented example

# Who takes part. An agent is one job, so one program can run two of them.
system desk    "Claude Code"   model: Claude Haiku
agent  sorter  "Mail sorter"   runtime: desk  goal: "every mail has a label"  tools: "mailbox (read only)"  how: "Who wrote it? What do they want?"  limits: "never answers"
agent  writer  "Reply writer"  runtime: desk  model: Claude Opus  goal: "a reply the clerk can send"  tools: "web search"  instructions: ./skills/reply/SKILL.md  limits: "never sends"
role   clerk   "Clerk"         holders: 2
person maya    "Maya"          role: "owner"
store  answers "Old answers"

# What happens to one mail, in the order in which it happens.
trigger mail  "New mail"
trigger form  "Form on the website"
step sort     "Sort it"              by: sorter  ct: 5s
gate kind     "What is it?"
step money    "Decide on the money"  by: maya    ct: ~5m   wait: 2d
step draft    "Draft a reply"        by: writer  ct: 40s?
step send     "Read and send"        by: clerk   ct: 2m    wait: 1h  review: human
end  sent     "Answered"             status: done
end  sales    "Passed to sales"      status: aside
end  lost     "Never answered"       status: dropped

# Where the work goes next. The words in quotes say what it is by then.
mail starts sort
form starts sort
sort -> kind     "sorted mail"
kind -> draft    "a question"          p: 70%
kind -> money    "money back"          p: 15%
kind -> sales    "an offer"            p: 10%
kind -> lost     "in the spam folder"  p: 5%
money -> draft   "decision"
draft reads answers
draft -> send    "draft"
send back draft  "wrong answer"        p: 3/20
send -> sent     "reply"`,
  './draft.flow': top('Draft a reply') + `agent finder "Order finder"
agent writer "Reply writer"

trigger start "Mail"
step find  "Look up the order"  by: finder
step write "Write the answer"   by: writer
end  ready "Draft"

start starts find
find -> write  "order"
write -> ready`,
};

// ---- the twelve stops ----
// A line of a stop: [what draws it, what it means, the sign beside it]. What draws it is how a statement of the map begins, and which of
// its keys to show; the sign is that of the thing itself where nothing else is said. A line that no statement draws says so with ''.
const paper = n => k => cards(k, ['#8a2f6b', '#db3a8c', '#f3623f'].slice(0, n), 3, 1, true, 0, 15, 1.05), row = k => cards(k, ['#8a2f6b', '#db3a8c'], 3, 4, true, 0, 15, 1.05), at = (x, y, s, t) => `<g transform="translate(${x},${y}) scale(${s})">${t}</g>`;
const tokens = (...all) => k => all.map((t, i) => token(k, typeof t === 'string' ? { as: 'tool', sign: signOf(t) } : t, (i - (all.length - 1) / 2) * 26, 0, 12)).join(''), tag = (words, o) => () => pill(0, -11, words, { z: 1.05, ...o }), review = (who, o) => tag(REVIEW[who][0], { icon: REVIEW[who][1], ...o });
// a piece of road, laid by the tool that lays every road: [its width, its corners]
const laid = (x, y, s, ...ways) => at(x, y, s, road(ways.map(([w, ...pts]) => ({ w, wrap: t => t, q: { pts, seg: pts.slice(1).map((p, i) => [...pts[i], ...p, Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])]) } }))));
const ROAD = laid(-29, -2, .58, [24, [0, 0], [100, 0]]), AGAIN = laid(-29, 11, .52, [24, [0, 0], [112, 0]], [14, [94, 0], [94, -60], [18, -60], [18, 0]]), MEET = laid(-29, -1, .52, [22, [0, -32], [56, -32], [56, 0], [112, 0]], [22, [0, 32], [56, 32], [56, 0], [112, 0]]);
const stage = k => `<path d="M-34,-6h68v24a7,7 0 0 1 -7,7h-54a7,7 0 0 1 -7,-7z" fill="var(--stage-side)"/><rect x="-34" y="-14" width="68" height="35" rx="7" fill="var(--stage)" stroke="var(--stage-line)" stroke-width="1.4"/>${at(-17, 8, .4, `<g>${figure({ kind: 'agent', name: '', a: {} }, { hat: { job: 'captain', c: JOBS.captain[0] } }).draw(k)}</g>`)}`;
const bar = (fill, more = '') => k => `<rect x="-26" y="-9" width="52" height="18" rx="3" fill="${typeof fill === 'function' ? fill(k) : fill}"${more}/>`;
const HOW = () => [-10, 0, 10].map(y => `<circle cx="-18" cy="${y}" r="3" fill="var(--c)"/><path d="M-9,${y}H${y ? 20 : 12}" stroke="var(--mute)" stroke-width="3" stroke-linecap="round"/>`).join('');
const STOPS = [
  { map: 'work', title: 'The paper is the work', say: 'Follow it from the gold button to the green sign. A map tells what happens to one piece of work on its way, here to one mail.', moves: true, note: 'Three dots … stand for words that are left out there. The whole map as text has all of them.', lines: [
    ['trigger mail', 'It starts at the gold button.'],
    ['sort -> draft', 'The paper is the work, and the words say what it is by now. Every step fills in a line in its own colour, and the road behind glows in it.', paper(1)],
    ['step sort', 'A step has a number and somebody who does it. This one is done by an AI agent.'],
    ['step send wait', 'Work that waits stands in a row. The longer the row, the longer the wait.', row],
    ['send back draft', 'What is sent back is done again. The wider a road, the more of the work goes that way.', () => AGAIN],
    ['end sent', 'It is over at a sign, and green means done.']] },
  { map: 'question', title: 'At a question the road splits', say: 'Every mail takes one of the ways out, so their shares add up to 100%.', moves: true, lines: [
    ['gate kind', 'The dark sign asks a question.'],
    ['kind -> sent', 'The answer stands beside its road, and so does its share.', () => at(0, -8, 1, ROAD) + text(0, 21, 'yes · 70%', 14, { a: 'middle', w: 700 })],
    ['end sales', 'Grey: the work goes on somewhere else.'],
    ['end lost', 'Red: the work is dropped, and nobody finishes it.'],
    ['', 'The pile beside an end is as high as its share.', k => at(0, 24, 1.25, pile(k, 15, 'done'))]] },
  { map: 'both', title: 'Without a question, all start at once', say: 'Two arrows out of one place are two things that go on at the same time.', moves: true, lines: [
    [['sort -> find', 'sort -> call'], 'Both start at the same time, so they share a number: 2a and 2b.', k => bead(-16, 0, '2a', '#cc7a00', 1.1) + bead(18, 0, '2b', '#0891b2', 1.1)],
    [['find -> write', 'call -> write'], 'Where the roads meet, the next step waits for both. After a question it does not wait, for only one of them brings something.', () => MEET]] },
  { map: 'who', title: 'The figure says who does it', say: 'You see people, AI agents, software and outsiders apart before you read a word.', moves: true, lines: [
    ['agent taker', 'A robot is an AI agent with one job.'],
    ['role packer', 'A badge is a role. Here three people share it.'],
    ['person maya', 'Without a badge it is one person, known by name.'],
    ['external rider', 'Grey-blue is somebody outside the business.'],
    ['system shop', 'A window is software.']] },
  { hats: true, title: 'The hat says which job an agent has', say: 'An agent is its job, not the program that runs it. One Claude Code can wear six hats on one map. The words in the name pick the hat, and icon: picks another one.' },
  { map: 'how', cards: true, side: true, title: 'How an agent does its job', say: 'The small signs on its tile say what it works with. Below the map it has a card that says the rest.', lines: [
    [['agent checker runtime model'], 'What runs it, and what it thinks with.', k => ['Claude Code', 'Claude Opus'].map((t, i) => coin(k, signOf(t), i * 34 - 17, 0, 14)).join('')],
    ['agent checker tools', 'All that it can open and use, and nothing else.', tokens('web browser', 'web search')],
    ['agent checker instructions', 'The skill or the prompt that it follows. On a page this is a link.', tokens({ as: 'skill', sign: { icon: 'book' } })],
    ['agent checker how', 'What it goes through to do the job.', HOW],
    ['agent checker limits', 'What it may not do on its own.', tokens({ as: 'skill', sign: { icon: 'shield' } })]] },
  { map: 'conduct', title: 'One agent can run the others', say: 'It stands at the head of a stage. The work still takes its own road, across that stage.', moves: true, lines: [
    ['agent lead', 'The captain hands out the work and stays in charge until it is done.'],
    [['lead runs sort', 'lead runs draft', 'lead runs check'], 'The pale platform is the stage: whoever stands on it is run by the captain.', stage]] },
  { map: 'things', title: 'What they read, write and use', say: 'Thin lines are not the way of the work. They say what a step needs: brown is data, blue is a question or a tool.', lines: [
    [['draft reads orders', 'store orders'], 'Data that is read. The arrow points to the reader.'],
    [['draft reads rules', 'knowledge rules'], 'Knowledge: what they look things up in.'],
    [['pay writes bank'], 'Data that is written: a heavier line with a full head.', () => at(-34, 0, 1.6, sample(LINE.writes))],
    [['draft calls label', 'pay asks maya'], 'A tool that is used, or somebody who is asked. The work itself stays at the step.', () => at(-34, 0, 1.6, sample(LINE.control))],
    ['external bank', 'The mouse pointer: there is no API, so somebody has to click.']] },
  { map: 'trust', security: true, broad: true, title: 'Where it runs, whose login it uses, who checks it', say: 'Three things that a careful reader asks about every agent. Where a map does not say it, ask.', lines: [
    [['zone cloud', 'agent sorter on'], 'It runs in the cloud.', () => placeTag(0, 0, 'cloud', 1.5)],
    ['zone laptop', 'It runs on the computer of a person.', () => placeTag(0, 0, 'local', 1.5)],
    ['agent writer as', 'It logs in as Maya. A map shows logins when you ask for the security view, and a change always shows new ones.', tag('login of Maya', { icon: 'key', ink: 'var(--mute)' })],
    ['step sort review', 'A fixed rule checks the result.', review('rule')],
    ['step draft review', 'Another AI checks it.', review('model')],
    ['step send review', 'A person signs it off, at the step where this stands. It is the strongest of the three, so it is black.', review('human', { fill: 'var(--ink)', ink: 'var(--card)', line: 'var(--ink)' })]] },
  { map: 'time', times: true, title: 'How long it takes', say: 'Under a map there is a row for every way through it, and all rows have one scale.', lines: [
    ['step sort ct', 'Full colour is work: somebody is busy with it, and the colour says who.', bar(JOBS.funnel[0])],
    ['step send wait', 'Hatched is waiting: it lies there until somebody has time.', bar(hatch, ' stroke="var(--wait)" stroke-opacity=".6"')],
    ['send back draft', 'The round arrow is what is done again. 15% go back, and on average that is 8 more minutes for every mail, 3 of them work.', k => bar(JOBS.pen[0], ' fill-opacity=".3"')(k) + glyph('again', 0, 0, 12, 'var(--ink)', 2)],
    ['step draft ct', 'A question mark makes it a guess: the map says est. beside it.', tag('10m est.', {})],
    ['step pay ct', 'Nobody knows it yet, so the sum gets a plus. Below the rows it says which step has no time.', tag('1h 14m+', {})]] },
  { change: ['before', 'after'], title: 'What a change does', say: 'Two versions of a map make one picture. What stays the same turns pale and is told in short, so the change stands out.', lines: [
    ['+ step check', 'New.', () => badge(0, 0, 'added', 17)],
    [['- step draft ct', '+ step draft ct'], 'Changed, with what it was before.', () => badge(0, 0, 'changed', 17)],
    ['- step find', 'Gone. It stays in the picture, struck through.', () => badge(0, 0, 'removed', 17)],
    ['- step draft review', 'Look at this first: the change took away what made it safe. No person signs the reply off any more.', () => badge(0, -11, 'risk', 15) + pill(0, 11, 'sign-off', { icon: 'user', ink: 'var(--lost)', strike: true })],
    [['- agent writer how', '+ agent writer how'], 'Every agent that is new or works in another way has a card below the map: what it can use now, and what it goes through.', k => HOW(k) + badge(-18, 10, 'added', 7.5)]] },
  { map: 'inside', opens: true, title: 'A map inside a step', say: 'A map stays small, because a step can hold a map of its own.', lines: [
    ['step draft drill', 'The magnifier: there is a map inside.', () => at(0, 0, 1.6, plus(0, 0))],
    ['', 'Opened, it lies on a sheet of its own in the place of the step. Its steps are numbered 1.1, 1.2 and so on.', k => bead(-17, 0, '1.1', JOBS.search[0], 1.1) + bead(19, 0, '1.2', JOBS.pen[0], 1.1)]] },
];
// One whole map, read aloud: [what a reader says, which statements draw what it is about, where its letter stands if that is not at the
// first of them]. 'head', 'rows' and 'cards' are the parts above and below the map.
const TALE = [
  ['The map follows one mail. About 60 come in a day. The usual way takes 1h 14m, and 70% of them go that way.', ['title: Answer', 'unit: mail', 'volume: ~60'], ['head']],
  ['It starts at a gold button. A mail comes in, or somebody fills in the form: two buttons mean one or the other.', ['trigger mail', 'trigger form', 'mail starts sort', 'form starts sort'], ['trigger mail', 'trigger form']],
  ['The mail sorter is an AI agent, and Claude Code runs it. It sorts the mail in 5 seconds and fills in the first line of the paper. The shield is its limit: it never answers.', ['step sort', 'sort -> kind', 'system desk']],
  ['Now there is a question, and every mail takes one way out. 70% go straight on, so that road is the widest.', ['gate kind', 'kind -> draft']],
  ['10% are offers and go on to sales: that is the grey sign. 5% lie in the spam folder, and nobody ever answers them: that is the red one.', ['end sales', 'end lost', 'kind -> sales', 'kind -> lost'], ['end sales', 'end lost']],
  ['A person decides about money. These mails wait 2 days for Maya, the owner, who needs about 5 minutes for one: ~ means about.', ['kind -> money', 'person maya', 'step money', 'money -> draft'], ['kind -> money']],
  ['The reply writer reads old answers and drafts a reply. The same program runs it as the sorter, but with a larger model. 40s est. is a guess: nobody has measured it yet.', ['step draft', 'system desk', 'store answers', 'draft reads answers']],
  ['The draft waits an hour until a clerk has time. Work that waits stands in a row.', ['draft -> send', 'step send'], ['draft -> send']],
  ['A clerk reads it and sends it. The black sign says that a person signs it off: nothing goes out without one.', ['step send', 'role clerk']],
  ['3 of 20 drafts are wrong. They go back to step 3, and all that comes after it happens once more, the waiting too.', ['send back draft']],
  ['The green sign is the end: 85% of the mails are answered, the 70% and the 15% about money. The pile beside a sign is as high as its share.', ['end sent', 'send -> sent']],
  ['How long it takes, with a row for every way. Of the 1h 14m only 3m 13s are work. With money back it takes 2 days, because of the wait for Maya.', [], ['rows']],
  ['How each agent does its job: what it can use, what it goes through, the skill that it follows and what it may not do.', ['agent sorter', 'agent writer'], ['cards']],
];
// a name for every hat, as somebody could call an agent with that job
const NAMES = { captain: 'Team lead', helmet: 'Website builder', headset: 'Phone receptionist', scholar: 'Staff trainer', beret: 'Poster designer', check: 'Invoice checker', pen: 'Reply writer', search: 'Supplier finder', calendar: 'Shift planner', globe: 'Menu translator', mail: 'Newsletter sender', calc: 'Bookkeeper', shield: 'Fraud guard', funnel: 'Mail sorter', book: 'Contract reader', chart: 'Sales analyst', eye: 'Price watcher', bell: 'Payment reminder', chat: 'Chat assistant', mic: 'Podcast narrator', table: 'Data cleaner', coin: 'Fee collector', cart: 'Stock buyer', truck: 'Parcel shipper', tool: 'Price adjuster', user: 'Candidate screener' };

// ---- the parts of the page ----
const KINDS_ = { ...KINDS, zone: 'where things run: `kind:` local, cloud, vendor or customer' };
// A statement of a map by how it begins, and the keys of it that are worth showing: { text, line, left }
function find(id, what) {
  const words = what.split(' '), list = MAPS[id].split('\n').map((t, i) => ({ text: t.replace(/\s+/g, ' ').trim(), line: i + 1 }));
  for (let n = words.length; n > 1; n--) { const hit = list.filter(l => `${l.text} `.startsWith(words.slice(0, n).join(' ') + ' ')); if (hit.length === 1) return { ...hit[0], keys: words.slice(n) }; if (hit.length > 1) break; }
  throw new Error(`notation.js: no single statement of the map "${id}" begins with "${what}"`);
}
const PAIR = / ([a-z]+): ("[^"]*"|(?:(?! [a-z]+: ).)+)/g;
function shorten({ text, keys }) {
  if (!keys.length) return text; const head = text.replace(PAIR, ''), all = [...text.matchAll(PAIR)], some = all.filter(m => keys.includes(m[1]));
  for (const k of keys) if (!some.some(m => m[1] === k)) throw new Error(`notation.js: "${text}" has no ${k}:`);
  return head + (some.length < all.length ? ' …' : '') + some.map(m => m[0]).join('');
}
// one statement in colour: the kind or the verb, the names, the keys; the first lines of a map have a key and nothing else
const ink = t => (t.startsWith('#') ? `<em>${esc(t)}</em>` : /^[a-z]+: /.test(t) ? esc(t).replace(/^([a-z]+:)/, '<i>$1</i>') : esc(t).replace(/&quot;(.*?)&quot;/g, '<q>&quot;$1&quot;</q>').replace(/(^|\s)([a-z]+:)(?=\s|$)/g, '$1<i>$2</i>').replace(/^([+-] )?(\S+)( \S+)?/, (m, sign = '', a, b = '') => `${sign && `<s${sign === '+ ' ? ' class="new"' : ''}>${sign.trim()}</s> `}${a in KINDS_ ? `<b>${a}</b>${b}` : b ? `${a} <b>${b.trim()}</b>` : a}`));

// everything that the page knows about a map: who is on it, and what each of its statements draws
function about(id) {
  const g = parse(MAPS[id]), by = byId(g.nodes), team = crew(g, conductors(g)), steps = p => g.nodes.filter(n => n.a.by === p.id).map(n => n.id);
  const draws = line => { const l = g.links.find(l => l.line === line), n = g.nodes.find(n => n.line === line), z = g.zones.find(z => z.line === line), of = n => (steps(n).length ? steps(n) : [n.id]); return l ? [linkKey(l)] : n ? of(n) : z ? g.nodes.filter(n => n.a.on === z.id).flatMap(of) : []; };
  // the figure of whoever a statement speaks of; a step is known by who does it
  const sign = line => { const n = g.nodes.find(n => n.line === line); if (!n) return null; const p = by[n.a.by] || n; return figure(p, team[n.id] || team[steps(p)[0]]); };
  return { g, draws, sign };
}
// a sign that fits into the room that it gets
const fit = ({ box: [l, t, r, b], draw }, w = 66, h = 60) => k => { const s = Math.min(w / (r - l), h / (b - t), 1); return `<g transform="scale(${+s.toFixed(3)}) translate(${n1(-(l + r) / 2)},${n1(-(t + b) / 2)})">${draw(k)}</g>`; };

// ---- every sign in one place ----
const one = (kind, a = {}, job) => fit(figure({ kind, name: '', a }, job && { hat: { job, c: JOBS[job][0] } }), 72, 62), thin = v => () => at(-34, 0, 1.6, sample(v)), cap = t => t[0].toUpperCase() + t.slice(1);
const EVERY = {
  role: one('role', { holders: 3 }), agent: one('agent', {}, 'pen'), supervisor: one('supervisor', {}, 'shield'), resource: one('resource', { capacity: 4, load: 2 }), step: () => bead(0, 0, '1', JOBS.pen[0], 1.7),
  zone: () => placeTag(-15, 0, 'cloud', 1.3) + placeTag(15, 0, 'local', 1.3), end: k => ['done', 'aside', 'dropped'].map((status, i) => at((i - 1) * 24, i === 1 ? 6 : -2, .42, `<g>${figure({ kind: 'end', name: '', a: { status } }).draw(k)}</g>`)).join(''),
};
const LINES = {
  '->': ['sort -> draft "sorted mail"', k => ROAD + cards(k, ['#8a2f6b'], 3, 1, true, -4, -4, .62)], starts: ['mail starts sort', k => laid(-14, 8, .5, [24, [0, 0], [96, 0]]) + at(-20, 8, .5, `<g>${figure({ kind: 'trigger', name: '', a: {} }).draw(k)}</g>`)], back: ['send back draft p: 15%', () => AGAIN], runs: ['lead runs sort', stage],
  reads: ['draft reads orders', thin(LINE.reads)], writes: ['pay writes bank', thin(LINE.writes)], calls: ['draft calls label', thin(LINE.control)], asks: ['pay asks maya', thin(LINE.control)], checks: ['boss checks draft', thin(LINE.checks)],
  assigns: ['lead assigns clerk', () => ROAD], escalates: ['draft escalates maya', () => ROAD], pays: ['shop pays rider', () => ROAD],
};
const THINGS = { person: 'maya "Maya"', role: 'clerk "Clerk" holders: 2', agent: 'writer "Reply writer"', supervisor: 'guard "Chat guard"', model: 'opus "Claude Opus"', system: 'shop "Shop software"', store: 'orders "Order list"', knowledge: 'rules "House rules"', external: 'courier "Courier"', item: 'parcel "Parcel"', resource: 'ovens "Ovens" capacity: 4', queue: 'inbox "Inbox"', pool: 'past "Past customers"', trigger: 'mail "New mail"', step: 'draft "Draft a reply" by: writer', gate: 'kind "What is it?"', end: 'sent "Answered" status: done', zone: 'cloud "Our cloud" kind: cloud' };
// what somebody writes, what it means, and how the map says it
const share = (label, p) => () => text(0, 5, `${label} · ${p}`, 13.5, { a: 'middle', w: 700 }), below = (...t) => () => t.map((q, i) => text(0, -2 + i * 15, q, 12.6, { a: 'middle', w: 700 })).join(''), late = { icon: 'clock', fill: 'var(--ink)', ink: 'var(--card)', line: 'var(--ink)' };
const NUMBERS = [
  ['ct: 5m', 'How long somebody works on it: `40s`, `5m`, `3h 30m` or `2d`. A person works 8 hours a day', tag('5m work', {})], ['wait: 2d', 'How long it lies there before that. A day of waiting has 24 hours', tag('waits 2d', late)],
  ['wait: until tue, fri', 'Until the next Tuesday or Friday. A map counts it as 1d 19h, which is the average', tag('until Tue, Fri', { ...late, z: .8 })],
  ['ct: ~5m', 'About 5 minutes, as somebody said who knows it', tag('~5m work', {})], ['ct: 5m?', 'A guess, whoever made it. It says est. until somebody confirms it', tag('5m est.', {})], ['ct: 10m..15m', 'Between the two', tag('10m–15m', {})],
  ['ct: unknown', 'Nobody knows it yet, so it is a question to ask, and the sum gets a plus. It can stand for every number', below('no · ?%', '1h 14m+')], ['p: 15%', 'The share that goes this way, also as `3/20`. The ways out of a question make up 100%', share('yes', '15%')],
  ['kind back sort p: 15%', 'A way back from a question is one of its ways out, so its share is a part of the 100%', () => AGAIN],
  ['send back draft ct: 10m', 'What one more round takes in all. Without it, everything since that step is done again, the waiting too', below('each round:', '10m work')], ['send back draft max: 3', 'How many rounds there are at most', below('at most', '3 times')], ['ct: 4m times: 6', 'Done six times for one piece of work; `parallel:` says how many at once', tag('6 × 4m', {})],
  ['cost: 0.30 USD', 'What it costs each time, or `90 USD/h` for an hour of work', below('costs', '0.30 USD')], ['income: 900 USD', 'What comes in at an end, or at a step', below('brings in', '900 USD')], ['volume: ~60 mails a day', 'How many there are. This one stands at the top of the file, and of the picture', below('~60 mails', 'a day')],
];
const GLANCE = [['Who and what stands on a map', Object.entries(KINDS_).map(([kind, t]) => ({ lines: [`${kind} ${THINGS[kind]}`], say: cap(t), draw: EVERY[kind] || one(kind) }))], ['What goes between them', Object.entries(VERB).map(([verb, t]) => ({ lines: [LINES[verb][0]], say: cap(t), draw: LINES[verb][1] }))], ['How a number is written', NUMBERS.map(([line, say, draw]) => ({ lines: [line], say, draw }))]];

// The statements that a line of a stop shows, [{ id: of which map, line, text }]
const quoted = (stop, what) => [what].flat().filter(Boolean).map(w => { const [, diff = '', rest] = w.match(/^([+-] )?(.*)$/), id = stop.change ? stop.change[diff === '- ' ? 0 : 1] : stop.map, s = find(id, rest); return { id, line: s.line, text: diff + shorten(s) }; });
// the picture without the room around it
const cut = (svg, [x0, y0, x1, y1], pad = 14) => svg.replace(/viewBox="[^"]*" width="[^"]*" height="[^"]*"/, () => { const [x, y, w, h] = [x0 - pad, y0 - pad, x1 - x0 + 2 * pad, y1 - y0 + 2 * pad].map(Math.round); return `viewBox="${x} ${y} ${w} ${h}" width="${w}" height="${h}"`; });
const size = svg => svg.match(/ width="([\d.]+)" height="([\d.]+)"/).slice(1).map(Number);

// ---- letters on a picture ----
// A letter in a bubble that speaks to the side `a`, an angle
const bubble = (x, y, t, a) => { const R = 12.5, p = (r, d) => `${n1(Math.cos(a + d) * r)},${n1(Math.sin(a + d) * r)}`; return `<g transform="translate(${n1(x)},${n1(y)})"><path d="M${p(R, .55)}A${R},${R} 0 1 1 ${p(R, -.55)}L${p(R + 8, 0)}Z" fill="var(--drill)" stroke="var(--card)" stroke-width="4" stroke-linejoin="round" paint-order="stroke"/>${text(0, 4.8, t, 13.5, { a: 'middle', w: 800, c: 'var(--card)' })}</g>`; };
// The free place for a letter that is nearest to what it speaks of: { x, y, a: where to, box, on: how much of it covers something }.
// full: the boxes that are taken
function near([l, t, r, b], full, [min, max]) {
  let best; const R = 16, over = (x, y) => full.reduce((s, q) => s + Math.max(0, Math.min(q[2], x + R) - Math.max(q[0], x - R)) * Math.max(0, Math.min(q[3], y + R) - Math.max(q[1], y - R)), 0);
  for (let x = Math.max(min + R, l - 40); x <= Math.min(max - R, r + 40); x += 4) for (let y = t - 40; y <= b + 40; y += 4) {
    const to = [Math.max(l, Math.min(r, x)), Math.max(t, Math.min(b, y))], far = Math.hypot(to[0] - x, to[1] - y), cost = over(x, y) * 4 + Math.abs(far - 23) * 5 + (x - l) * .05 + (y - t) * .15;
    if (!best || cost < best.cost) best = { cost, on: over(x, y), x, y, a: far ? Math.atan2(to[1] - y, to[0] - x) : Math.PI / 2, box: [x - R, y - R, x + R, y + R] };
  }
  return best;
}

// ---- two pictures: 'read', the first stop with all of its lines, and 'signs' ----
function picture(which) {
  const W = 1120, EDGE = 36, COLS = 3, wide = (W - 2 * EDGE) / COLS, room = wide - 110, SAY = [17, 22], CODE = [13.4, 19], k = studio(`${which}-`), read = which === 'read'; let y = 0, svg = '';
  // lines of about the same length
  const even = s => { let w = room, now = wrap(s, SAY[0], w, 500); for (const n = now.length; ;) { const next = wrap(s, SAY[0], w -= 6, 500); if (w < 90 || next.length > n) return now; now = next; } };
  // a statement that is too long goes on in the next line, a little to the right
  const fold = s => { const out = ['']; for (const w of s.match(/"[^"]*"|\w+: \S+|\S+/g)) { const l = out.at(-1), more = l ? `${l} ${w}` : w; if (l && more.length > 30) out.push(w); else out[out.length - 1] = more; } return out.map((s, i) => [s, i ? 16 : 0]); };
  const code = (x, y, s) => `<text x="${n1(x)}" y="${n1(y)}" font-size="${CODE[0]}" fill="var(--mute)" style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,'DejaVu Sans Mono',monospace">${esc(s)}</text>`;
  const table = list => { for (let i = 0; i < list.length; i += COLS) {
    const row = list.slice(i, i + COLS).map(q => { const say = even(q.say.replace(/`/g, '')).map(s => [SAY[1], (x, y) => text(x, y - 5.5, s, SAY[0])]), text_ = q.lines.flatMap(fold).map(([s, dx]) => [CODE[1], (x, y) => code(x + dx, y - 5, s)]), all = read ? [...say, ...text_] : [...text_, ...say]; return { q, all, h: all.reduce((a, [h]) => a + h, 0) }; }), tall = Math.max(68, ...row.map(r => r.h));
    for (const [j, { q, all, h }] of row.entries()) { const x = EDGE + j * wide; let at_ = y + (tall - h) / 2; svg += at(x + 42, n1(y + tall / 2), 1, q.draw(k)); for (const [h, line] of all) svg += line(x + 94, at_ += h); }
    y += tall + 24;
  } };
  if (read) {
    const stop = STOPS[0], { g, sign } = about(stop.map), report = {}, map = cut(ff.render(g, { bare: true, minW: 0, theme: 'page', store: k, uid: 'read', report, ribbons: [{ R: ff.run(g) }] }), report.ink), [w, h] = size(map), f = Math.min(1.24, (W - 2 * EDGE) / w); y = 30;
    svg += map.replace('<svg ', `<svg x="${n1((W - w * f) / 2)}" y="${y}" `).replace(/ width="[\d.]+" height="[\d.]+"/, ` width="${n1(w * f)}" height="${n1(h * f)}"`); y += h * f + 26; svg += `<path d="M${EDGE},${n1(y)}H${W - EDGE}" stroke="var(--line)" stroke-width="1"/>`; y += 26;
    table(stop.lines.map(([what, say, draw]) => { const list = quoted(stop, what); return { lines: list.map(q => q.text), say, draw: draw || fit(list.map(q => sign(q.line)).find(Boolean)) }; }));
  } else { y = 14; for (const [name, list] of GLANCE) { svg += text(EDGE, y + 32, name, 22, { w: 800 }); y += 58; table(list); } }
  const h = Math.ceil(y + 6), floor = `<rect width="${W}" height="${h}" rx="28" fill="${k.linear([[0, 'var(--floor)'], [.55, 'var(--floor2)'], [1, 'var(--floor3)']], 0, 0, .8, 1)}"/>`;
  return flat(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${h}" width="${W}" height="${h}" class="ff" role="img" aria-label="${read ? 'How to read a map' : 'Every sign at a glance'}"><style>${css('auto')}.ff text{font-family:"Hanken Grotesk",system-ui,-apple-system,"Segoe UI",Arial,sans-serif}</style>${floor}${svg}${k.defs()}</svg>`, 'auto').replace('<style>', '<style>' + face()) + '\n';
}

// ---- the page ----
function sheet({ live, repo = 'https://github.com/orr-fieldspan/flowform' } = {}) {
  const k = studio('n-'), known = byId(Object.keys(MAPS).map(id => ({ id })), ({ id }) => about(id));
  const abc = i => String.fromCharCode(65 + i);
  // equal signs are drawn once
  const sign = (draw, w = 72) => { const s = draw(k); return `<svg class="sign" viewBox="${-w / 2} -32 ${w} 64" aria-hidden="true"><use href="#${k.mould('sign' + s, () => s)}"/></svg>`; };
  // on a wide page a small picture is shown larger than it was drawn, as far as there is room
  const grow = (svg, room) => { const [w, h] = size(svg), f = Math.max(1, Math.min(1.3, room / w)); return svg.replace(/ width="[\d.]+" height="[\d.]+"/, ` width="${Math.round(w * f)}" height="${Math.round(h * f)}"`); }, block = ({ svg, h }, w) => `<svg xmlns="http://www.w3.org/2000/svg" class="ff" viewBox="0 0 ${w} ${n1(h)}" width="${w}" height="${n1(h)}" aria-hidden="true">${svg}</svg>`;
  // the pictures of a stop, for a wide page and for a phone: [wide, tall], each a list of drawings
  let uid = 0; const both = (f, foot = 720) => [false, true].map(portrait => { const report = {}, o = { bare: true, minW: 0, theme: 'page', motion: false, portrait, uid: `n${uid++}`, store: k, report, foot: portrait ? 400 : foot }; return f(o, svg => (portrait ? cut(svg, [14, report.ink[1], report.w - 14, report.ink[3]]) : cut(svg, report.ink)), report); });
  const draw = stop => {
    if (stop.change) { const [a, b] = stop.change.map(id => known[id].g), d = ff.diff(a, b), [A, B] = [ff.run(a), ff.run(b)]; return both((o, trim, report) => [trim(ff.render(d.union, { ...o, status: d.status, security: true, ribbons: [{ R: A }, { R: B, hl: marks(A, B) }] })), block(report.cast, o.foot)], 800); }
    if (stop.opens) { const m = nest.load(f => MAPS[f] || MAPS['./' + f] || null, stop.map); return both((o, trim) => [new Set(), new Set(nest.openable(m))].map((opened, i) => { const r = nest.draw(m, { ...o, uid: `${o.uid}${'ab'[i]}`, opened, ribbons: [{ R: m.R }] }); Object.assign(o.report, r.report); return trim(r.svg); })); }
    const { g } = known[stop.map], R = ff.run(g);
    return both((o, trim, report) => { const svg = ff.render(g, { ...o, motion: !!stop.moves, security: stop.security, ribbons: [{ R }] }); return stop.times ? report.times.map(t => block(t, o.foot)) : [trim(svg), ...(stop.cards ? [block(report.cast, o.foot)] : [])]; }, stop.cards ? 576 : 720);
  };
  const entry = (stop, [what, say, picture]) => {
    const list = quoted(stop, what), on = [...new Set(list.flatMap(q => known[q.id].draws(q.line)))];
    const own = list.map(q => known[q.id].sign(q.line)).find(Boolean); if (!picture && !own) throw new Error(`notation.js: "${say}" needs a sign`);
    return `<li${on.length && !stop.times ? ` data-on="${esc(JSON.stringify(on))}"` : ''}>${sign(picture || fit(own), stop.broad ? 118 : 72)}<div><p>${esc(say)}</p>${list.map(q => `<code>${ink(q.text)}</code>`).join('')}</div></li>`;
  };
  const whole = (id, name, tale = []) => `<pre aria-label="${esc(name)}">${MAPS[id].split('\n').map((t, i) => { const by = tale.filter(q => q.lines.includes(i + 1)), on = t ? [...known[id].draws(i + 1), ...by.flatMap(q => q.own)] : []; return `<span${on.length ? ` data-on="${esc(JSON.stringify(on))}"` : ''}${by.length ? ` data-by="${by.map(q => abc(q.i)).join('')}"` : ''}>${ink(t.replace(/\s+/g, ' ')) || ' '}</span>`; }).join('')}</pre>`;
  // the same map on the live page, with the map inside it: the address carries the text
  const open = id => { if (!live) return ''; const inside = (MAPS[id].match(/ drill: (\S+)/) || [])[1], text = inside ? oneText({ main: id, files: { [id]: MAPS[id], [inside.replace('./', '')]: MAPS[inside] } }) : MAPS[id]; return `<a href="${esc(live)}#flow=${encodeURIComponent(text)}">Change it on the live page</a>`; };
  const COLOURS = ['#8a2f6b', '#db3a8c', '#e2502f', '#b86a00', '#5d7d0b', '#0b7f86', '#22327d', '#985d06', '#3b4256', '#0880a3', '#15803d', '#8b3fd9'];
  const hat = ([job, [c]]) => { const n = NAMES[job]; if (jobOf(n) !== job) throw new Error(`notation.js: "${n}" does not call for the hat "${job}"`); return `<li>${sign(fit(figure({ kind: 'agent', name: n, a: {} }, { hat: { job, c } }), 72, 64))}<span>${esc(n)}</span><code>${job}</code></li>`; };
  const hats = () => `<div class="hats">${[['Five wear what everybody knows them by.', true], ['The others wear a cap with the sign of their job.', false]].map(([say, own]) => `<p>${say}</p><ul>${Object.entries(JOBS).filter(([job]) => job in WORN === own).map(hat).join('')}</ul>`).join('')}</div>`;
  const stops = STOPS.map((stop, i) => {
    const pics = stop.hats ? null : draw(stop), [w, h] = pics ? size(pics[0][0]) : [0, 0], side = pics && !stop.opens && (stop.side || w / h < 1.45), files = stop.change ? stop.change.map((id, j) => [id, ['Before', 'After'][j]]) : stop.opens ? [[stop.map, 'The map'], ['./draft.flow', 'draft.flow, the map inside']] : stop.map ? [[stop.map, 'The map']] : [];
    const shown = (list, tall) => `<div class="${tall ? 'tall' : 'wide'}">${stop.opens ? `<div class="two" style="grid-template-columns:${list.map(s => `${size(s)[0]}fr`).join(' ')}">${list.map((s, j) => `<div><h3>${['Closed', 'Opened'][j]}</h3>${s}</div>`).join('')}</div>` : list.map(s => (tall ? s : grow(s, side ? 672 : 1108))).join('\n')}</div>`;
    return `<section class="stop${side ? ' side' : ''}${stop.broad ? ' broad' : ''}" id="${stop.map || (stop.change ? 'change' : 'hats')}" style="--c:${COLOURS[i]}"><h2><b class="bead">${i + 1}</b>${esc(stop.title)}</h2><p class="say">${esc(stop.say)}</p>
${pics ? `<div class="show"><figure class="pic">${pics.map(shown).join('')}</figure><ul class="signs">${stop.lines.map(l => entry(stop, l)).join('\n')}</ul></div>${stop.note ? `<p class="note">${esc(stop.note)}</p>` : ''}
<details><summary>${files.length > 1 && stop.change ? 'Both maps as text' : 'The whole map as text'}</summary><div class="texts">${files.map(([id, name]) => `<div><h3>${esc(name)}</h3>${whole(id, name)}${open(id)}</div>`).join('')}</div></details>` : hats()}</section>`;
  });
  // ---- one whole map, read aloud ----
  // As the tool gives it: the numbers, the map, the signs on it, the time rows and the agents, with a letter at everything that is told
  const PARTS = ['head', 'rows', 'cards'], mark = i => `class="ff-node ff-say" data-id="say-${i}"`;
  const tale = TALE.map(([say, what, at = what.slice(0, 1)], i) => { const lines = what.map(w => find('whole', w).line), parts = at.filter(p => PARTS.includes(p)).map(p => `part-${p}`), own = [...parts, `say-${i}`]; return { say, at, i, lines, own, on: esc(JSON.stringify([...new Set(parts.length ? own : [...lines.flatMap(known.whole.draws), ...own])])) }; });
  const aloud = both((o, trim, report) => {
    const { g } = known.whole, by = byId(g.nodes), R = ff.run(g), W = o.foot, map = ff.render(g, { ...o, ribbons: [{ R }], legendW: W }), { box, said, full } = report; let marks_ = '';
    for (const t of tale) for (const w of t.at) if (!PARTS.includes(w)) {
      const { line } = find('whole', w), l = g.links.find(l => l.line === line), n = g.nodes.find(n => n.line === line), q = near(l ? said[linkKey(l)].at(-1) : box[n.id].glyph, full, o.portrait ? [14, report.w - 14] : [0, report.w]);
      if (q.on > 0) throw new Error(`notation.js: no room for the letter ${abc(t.i)}`);
      full.push(q.box); report.ink = report.ink.map((v, i) => (i < 2 ? Math.min : Math.max)(v, q.box[i])); marks_ += `<g ${mark(t.i)} data-on="${t.on}">${bubble(q.x, q.y, abc(t.i), q.a)}</g>`;
    }
    // the letter of a part stands before its name, or behind it where the page is narrow
    const part = (name, { svg, h }) => { const t = tale.find(t => t.at.includes(name)), left = o.portrait ? 0 : 24, [x, y, a] = o.portrait ? [W - 18, 27, Math.PI] : [4, 27 + (name === 'head' ? 6 : 0), 0]; return `<svg xmlns="http://www.w3.org/2000/svg" class="ff" viewBox="${-left} 0 ${W + left} ${n1(h)}" width="${W + left}" height="${n1(h)}" aria-hidden="true"><g class="ff-node" data-id="part-${name}">${svg}</g>${t ? `<g ${mark(t.i)} data-on="${t.on}">${bubble(x, y, abc(t.i), a)}</g>` : ''}</svg>`; };
    return [part('head', header(g, R, W)), trim(map.replace(/<\/svg>$/, marks_ + '</svg>')), part('legend', report.legend), ...report.times.map(t => part('rows', t)), part('cards', report.cast)];
  }, 1120);
  const read = `<section class="band all" id="whole"><h2>One whole map, read aloud</h2><p class="say">All that the stops explained comes together here. Follow the letters: each has a sentence below, and stands beside the words that draw it.</p>
<figure class="pic">${aloud.map((list, i) => `<div class="${i ? 'tall' : 'wide'}">${list.join('\n')}</div>`).join('')}</figure>
<div class="aloud"><ol>${tale.map(t => `<li data-on="${t.on}" data-n="${t.i}">${sign(() => bubble(-6, 0, abc(t.i), 0), 56)}<p>${esc(t.say)}</p></li>`).join('')}</ol><div class="texts"><div><h3>The whole file</h3>${whole('whole', 'The whole file', tale)}${open('whole')}${live ? ` <a href="${esc(live)}">Draw one of your own</a>` : ''}</div></div></div></section>`;
  // ---- behind the road ----
  const code = t => esc(t).replace(/`([^`]*)`/g, '<code>$1</code>'), glance = GLANCE.map(([name, list], i) => `<h3${i === 1 ? ' id="between"' : ''}>${name}</h3><ul class="signs">${list.map(q => `<li>${sign(q.draw)}<div><code>${ink(q.lines[0])}</code><p>${code(q.say)}</p></div></li>`).join('')}</ul>`).join('');
  // for whoever draws it with a tool of their own: what it colours, and its name in tools/theme.js
  const COLOUR = {
    'The work and its road': { road: 'road', 'its edge': 'road-side', 'where it passes a step': 'strip', words: 'ink', 'small words': 'mute' },
    'Thin lines': { data: 'data', 'questions and tools': 'ask', checks: 'flow2' },
    'Who and what': { people: 'person', agents: 'agent', 'outside the business': 'outside', software: 'system', 'stored data': 'store', knowledge: 'book', models: 'model' },
    'Ends and changes': { 'done, new': 'added', changed: 'changed', 'passed on, gone': 'removed', 'dropped, a risk': 'lost', 'a map inside': 'drill' },
    'What lies on the floor': { 'the floor, far away': 'floor', 'the floor, close by': 'floor3', 'a step': 'card', 'its edge': 'side', 'the stage of a captain': 'stage', 'a stage on a stage': 'stage2', 'an opened map': 'sheet' },
  };
  const colours = Object.entries(COLOUR).map(([name, list]) => `<div><h3>${name}</h3><ul>${Object.entries(list).map(([what, c]) => `<li><i style="background:linear-gradient(90deg,${LIGHT[c]} 50%,${DARK[c]} 50%)"></i><b>${what}</b> <code>${LIGHT[c]}</code> <code>${DARK[c]}</code></li>`).join('')}</ul></div>`).join('');
  const vars = t => Object.entries(t).map(([n, v]) => `--${n}:${v}`).join(';'), figure_ = (kind, a) => sign(one(kind, a)), me = `<svg viewBox="-32 -30 64 68">${at(0, 27, 1.35, card(k, COLOURS, 12)).replace(/<rect (?=[^>]*rx=[^>]*fill="#)/g, '<rect class="n" ')}</svg>`;
  return `<!DOCTYPE html>
<!-- Made by tools/notation.js, so change it there and run "npm run pack". Every picture is an ordinary map, and its text stands below it. -->
<html lang="en"><head><meta charset="utf-8"><title>How to read a Flowform map</title>
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="Every sign of a Flowform map beside the words that draw it, in twelve stops along a road, and one whole map read aloud.">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 28 28' fill='none' stroke='%234f46e5' stroke-width='2.4' stroke-linejoin='round'%3E%3Cpath d='M14 3.500l10 5.300-10 5.300L4 8.800z' fill='%234f46e5'/%3E%3Cpath d='M4 14.200l10 5.300 10-5.300M4 19.600l10 5.300 10-5.300'/%3E%3C/svg%3E">
<style>${face()}
:root{${vars(LIGHT)}}@media(prefers-color-scheme:dark){:root:not([data-theme=light]){${vars(DARK)}}}:root[data-theme=dark]{${vars(DARK)}}
${CSS}</style></head><body>
<svg class="store" width="0" height="0" aria-hidden="true">${k.defs()}</svg>
<header class="band"><h1>How to read a map</h1><div><p>Twelve stops explain the signs of a Flowform map, each beside the words that draw it, and after them you read a whole map. People read the picture, agents read and write the words, and both have the same map.</p>
<nav><a class="go" href="#work">Start reading</a> <a href="#whole">One whole map</a> <a href="#signs">Every sign at a glance</a> <a href="#build">Colours and sizes</a></nav></div></header>
<main class="road"><div class="lane" aria-hidden="true"><div class="me">${me}</div></div>
<div class="start">${figure_('trigger')}<p><b>This page is a map too.</b> You are the one on the road. The paper beside you gains a line at every stop.</p></div>
${stops.join('\n')}
<div class="start last">${figure_('end', { status: 'done' })}<p><b>Those are the signs.</b> Now read a whole map with them.</p></div>
</main>
${read}
<section class="band all" id="signs"><h2>Every sign at a glance</h2>${glance}</section>
<section class="band all" id="build"><h2>If you build a tool that draws maps</h2>
<div class="rules">${RULES.map(([t, d]) => `<div><h3>${esc(t)}</h3><p>${esc(d)}</p></div>`).join('')}</div>
<h3>Colours, for a light and for a dark page</h3><div class="colours">${colours}</div>
<p class="say">You may use the notation for anything, also commercially: <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. The tools that draw it are open source under Apache 2.0: <a href="${esc(repo)}">${esc(repo.replace(/^https:\/\//, ''))}</a>. Marks of products come from Simple Icons and belong to their owners.</p></section>
<script>${SCRIPT}</script></body></html>
`;
}
const RULES = [
  ['One floor', 'Everything stands on the same floor and is seen from the same height. What lies flat is 0.58 as high as it is wide. Words always stand upright.'],
  ['The road', 'It is 24 pixels wide when all of the work comes by, and that times the square root of the share when less does, but never under 7.'],
  ['The paper', 'It has one line for every step of the usual way. The last line has the full colour of whoever did it, and the lines before it are paler.'],
  ['The row', 'Work that waits: two papers up to an hour, four up to a day, six when it is longer. The time stands above it in words.'],
  ['The colours of the agents', 'Every agent has one, the same on its number, on its line on the paper and in the time row. Coral is left to people, and green to what is done or new.'],
  ['Never by colour alone', 'Everything that a colour or a movement says is also said by a shape or a word, and the map tells its whole story in words to a screen reader.'],
];

const CSS = `:root{color-scheme:light;--paper:#fff;--gut:max(20px,calc((100vw - 1240px)/2));--lane:34px;--mono:ui-monospace,SFMono-Regular,Menlo,Consolas,"DejaVu Sans Mono",monospace}
:root[data-theme=dark]{color-scheme:dark;--paper:#16171f}@media(prefers-color-scheme:dark){:root:not([data-theme=light]){color-scheme:dark;--paper:#16171f}}
*{box-sizing:border-box;min-width:0}[hidden]{display:none!important}html{scroll-behavior:smooth;scroll-padding-top:24px}
body{margin:0;background:var(--paper);color:var(--ink);font:17px/1.5 "Hanken Grotesk",system-ui,-apple-system,"Segoe UI",Arial,sans-serif;overflow-x:clip;-webkit-text-size-adjust:100%}
h1,h2,h3,p,ul,figure,pre{margin:0;padding:0}ul{list-style:none}h1,h2,h3{font-weight:800;letter-spacing:-.018em;line-height:1.1;text-wrap:balance}p{text-wrap:pretty}
a{color:var(--drill);font-weight:600;text-underline-offset:3px}button{font:inherit;color:inherit;cursor:pointer}:focus-visible{outline:3px solid var(--drill);outline-offset:3px;border-radius:8px}
.store{position:absolute}.band{padding-inline:var(--gut)}
header{padding-block:clamp(30px,3.6vw,52px) clamp(14px,1.6vw,22px);display:grid;grid-template-columns:auto minmax(0,1fr);gap:18px 64px;align-items:center}
h1{font-size:clamp(38px,4.7vw,68px);line-height:.98;letter-spacing:-.03em;max-width:8em}header p{font-size:clamp(17px,1.4vw,19px);margin:0 0 16px;color:var(--mute);max-width:62ch}
nav{display:flex;flex-wrap:wrap;gap:8px 22px;align-items:center}nav a{padding:10px 0}nav .go{background:var(--ink);color:var(--paper);text-decoration:none;border-radius:999px;padding:11px 24px}
nav button{border:1px solid var(--edge);background:var(--card);border-radius:999px;font-weight:600;padding:9px 18px}nav button[aria-pressed=true]{background:var(--drill);border-color:var(--drill);color:var(--paper)}

/* the page is a road: a gold button, twelve stops and a green sign */
.road{position:relative;padding:34px var(--gut) 0 calc(var(--gut) + var(--lane) + 46px)}
.lane{position:absolute;left:var(--gut);top:70px;bottom:58px;width:var(--lane);border-right:5px solid var(--road-side);background:linear-gradient(var(--road-mark) 58%,transparent 0) 50% 0/3px 32px repeat-y,var(--road)}
.me{position:sticky;top:26vh;width:66px;margin-left:calc(var(--lane)/2 - 33px);z-index:1}.me svg{display:block;width:66px;height:auto;margin-top:58px;filter:drop-shadow(0 5px 7px rgb(0 0 0/.28))}.me .n{transition:fill .5s}
.start{position:relative;min-height:74px;display:flex;align-items:center;max-width:78ch}.start .sign{position:absolute;left:calc(-46px - var(--lane)/2 - 46px);width:92px;top:0}.start p{padding-left:8px}.start b{display:block;font-size:19px}
.stop{position:relative;padding-top:clamp(52px,6vw,84px)}.stop h2{font-size:clamp(27px,3.1vw,42px);letter-spacing:-.025em}
.bead{position:absolute;left:calc(-46px - var(--lane)/2 - 24px);width:48px;height:48px;border-radius:50%;background:var(--c);color:#fff;display:grid;place-items:center;font-size:20px;letter-spacing:0;border:4px solid var(--paper);box-shadow:0 4px 0 -1px color-mix(in srgb,var(--c) 45%,var(--road-side)),0 8px 14px rgb(15 18 35/.25);margin-top:-1px;z-index:2}
.say{font-size:clamp(17px,1.5vw,19px);color:var(--mute);max-width:68ch;margin-top:10px}
.last{padding-top:0;margin-top:clamp(52px,6vw,84px)}

/* a picture, and its signs one by one */
.show{display:grid;gap:26px;margin-top:22px}.side .show{grid-template-columns:minmax(320px,400px) minmax(0,1fr);gap:36px;align-items:center}.broad .show{grid-template-columns:minmax(360px,440px) minmax(0,1fr)}.side .pic{order:2}
.pic{background:linear-gradient(165deg,var(--floor),var(--floor2) 45%,var(--floor3));border-radius:32px;padding:26px;overflow:hidden}.pic svg{display:block;height:auto;max-width:100%;margin:0 auto}.pic svg+svg{margin-top:18px}.two{display:grid;gap:26px 34px;align-items:start}.two h3{font-size:15px;font-weight:700;color:var(--mute);letter-spacing:0;text-align:center;margin-bottom:10px}.tall{display:none}
.pic .ff-node,.pic .ff-tile,.pic .ff-link,.pic .ff-words,.pic .ff-shared,.pic .ff-stage,.pic .ff-aside,.pic .ff-light,.pic .anim{transition:opacity .25s}
.pick :is(.ff-node,.ff-tile,.ff-link:not(:has(>g[transform^=scale])),.ff-words,.ff-aside):not(.lit),.pick .ff-light{opacity:.17}svg.pick>.anim{display:none}svg.pick .still{display:inline}.pick>g:not([class],[pointer-events]){opacity:.05}
/* roads lie on top of each other, so those out of the light turn pale and stay solid */
.pic{--pale:color-mix(in srgb,var(--road) 20%,var(--floor2));--pale-side:color-mix(in srgb,var(--road-side) 20%,var(--floor2))}.pic :is(.ff-link,.ff-shared) path{transition:stroke .25s}.pick :is(.ff-link:has(>g[transform^=scale]),.ff-shared):not(.lit){--road:var(--pale);--road-side:var(--pale-side);--road-mark:transparent;--glow:transparent}.rest .ff-float,.rest .ff-eye{animation-play-state:paused!important}
.signs{display:grid;grid-template-columns:repeat(auto-fit,minmax(310px,1fr));gap:8px 22px}.side .signs{grid-template-columns:minmax(0,1fr)}
.signs li{display:grid;grid-template-columns:72px minmax(0,1fr);gap:16px;align-items:center;padding:12px 14px 12px 8px;border-radius:20px;transition:background .2s}.signs li[data-on]{cursor:pointer}.signs li.on,.signs li[data-on]:hover{background:var(--floor2)}
.sign{display:block;width:72px;height:auto;overflow:visible}.signs p{line-height:1.38}.broad .signs li{grid-template-columns:118px minmax(0,1fr)}.broad .sign{width:118px}
code,pre{font-family:var(--mono);font-size:13.5px;line-height:1.5}.signs code{color:var(--mute)}.signs div>code{display:block;margin-top:5px;padding-left:1.4em;text-indent:-1.4em;overflow-wrap:anywhere}
:is(code,pre) b{color:var(--drill);font-weight:700}:is(code,pre) i{font-style:normal;color:var(--data)}:is(code,pre) q{quotes:none;color:var(--ink)}:is(code,pre) s{text-decoration:none;font-weight:800;color:var(--lost)}:is(code,pre) s.new{color:var(--added)}
details{margin-top:14px}summary{cursor:pointer;font-weight:600;color:var(--drill);padding:10px 0;width:fit-content}.texts{display:flex;flex-wrap:wrap;gap:18px}.texts>div{flex:1 1 420px;position:relative}.texts h3{font-size:15px;margin:0 0 8px}
pre{background:var(--floor2);border-radius:18px;padding:16px 18px;color:var(--mute)}pre>span:first-of-type{padding-right:84px}pre span{display:block;white-space:pre-wrap;overflow-wrap:anywhere;padding-left:1.6em;text-indent:-1.6em;border-radius:6px}pre span[data-on]{cursor:pointer}pre span.on,pre span[data-on]:hover{background:color-mix(in srgb,var(--drill) 13%,transparent)}
.note{color:var(--mute);font-size:15px;margin-top:22px}.texts a{display:inline-block;padding:12px 0}.copy{position:absolute;right:10px;top:34px;border:1px solid var(--edge);background:var(--card);border-radius:999px;font-size:14px;font-weight:600;padding:6px 14px}
.hats{margin-top:22px;background:linear-gradient(165deg,var(--floor),var(--floor2) 45%,var(--floor3));border-radius:32px;padding:28px 22px 32px}.hats>p{text-align:center;color:var(--mute);font-size:15px}.hats ul+p{margin-top:30px}.hats ul{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:22px 10px;margin-top:16px}.hats p:first-child+ul{grid-template-columns:repeat(5,minmax(0,1fr));max-width:960px;margin-inline:auto}
.hats li{text-align:center;font-weight:600;font-size:16px;line-height:1.25}.hats .sign{width:92px;margin:0 auto 6px}.hats p:first-child+ul .sign{width:124px}.hats span{display:block}.hats code{color:var(--mute)}

/* one whole map, read aloud: the letters, and the sentences that follow each other below the picture like the words of a film */
#whole .pic{overflow:clip;margin-top:26px;padding:26px 26px 20px}#whole .pic svg+svg{margin-top:0}.ff-say{cursor:pointer}
.film{position:sticky;bottom:18px;z-index:3;display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;gap:14px;align-items:center;max-width:860px;min-height:76px;margin:20px auto 0;padding:12px 14px 12px 20px;border-radius:24px;background:var(--ink);color:var(--paper);box-shadow:0 14px 34px rgb(15 18 35/.34)}
.film b{min-width:34px;height:34px;padding:0 9px;border-radius:17px;background:var(--drill);color:var(--paper);display:grid;place-items:center}.film p{font-size:17px;line-height:1.35}.film button{width:46px;height:46px;border-radius:50%;border:0;background:color-mix(in srgb,var(--paper) 16%,transparent);font-size:20px;line-height:1}.film button:disabled{opacity:.35;cursor:default}.film button:last-child:not(:disabled){background:var(--paper);color:var(--ink)}
.aloud{display:grid;grid-template-columns:minmax(0,9fr) minmax(0,11fr);gap:34px 44px;margin-top:34px;align-items:start}.aloud ol{list-style:none;margin:0;padding:0}.aloud li{display:grid;grid-template-columns:44px minmax(0,1fr);gap:10px;align-items:center;padding:10px 14px 10px 4px;border-radius:18px;cursor:pointer;transition:background .2s}.aloud li.on,.aloud li:hover{background:var(--floor2)}.aloud .sign{width:44px}.aloud p{line-height:1.42}
pre em{font-style:normal;color:var(--done)}.aloud pre{padding-left:44px;position:relative}pre span[data-by]::before{content:attr(data-by);position:absolute;left:10px;box-sizing:border-box;min-width:22px;padding:0 5px;height:18px;margin-top:1px;border-radius:9px;background:var(--drill);color:var(--paper);font:800 11.5px/18px "Hanken Grotesk",system-ui,sans-serif;text-align:center;text-indent:0;letter-spacing:.02em}

/* behind the road */
.all{padding-block:clamp(56px,7vw,96px) 0}.all:last-of-type{padding-bottom:64px}.all h2{font-size:clamp(30px,4vw,52px);letter-spacing:-.025em}.all>h3{font-size:21px;margin:34px 0 12px}
.rules{display:grid;grid-template-columns:repeat(auto-fit,minmax(310px,1fr));gap:26px 36px;margin-top:26px}.rules h3{font-size:19px;margin-bottom:6px}.rules p{color:var(--mute)}
.colours{display:grid;grid-template-columns:repeat(auto-fit,minmax(310px,1fr));gap:26px 36px}.colours h3{font-size:16px;margin-bottom:8px}.colours li{display:flex;align-items:center;gap:10px;padding:4px 0}.colours i{width:52px;height:26px;border-radius:8px;border:1px solid var(--edge);flex:none}.colours b{flex:1;font-weight:600}.colours code{color:var(--mute)}
.colours+.say{margin-top:44px}
[data-view=phone] .wide{display:none}[data-view=phone] .tall{display:block}[data-view=phone] .tall svg{max-width:min(100%,430px)}[data-view=phone] .stop:not(#hats) .show{grid-template-columns:minmax(320px,400px) minmax(0,1fr);align-items:center}[data-view=phone] .pic{order:2}[data-view=phone] .stop .signs{grid-template-columns:minmax(0,1fr)}
@media(max-width:1000px){.aloud{grid-template-columns:minmax(0,1fr)}.side .show,[data-view=phone] .stop:not(#hats) .show{grid-template-columns:minmax(0,1fr)}.side .pic,[data-view=phone] .pic{order:0}.side .signs{grid-template-columns:repeat(auto-fit,minmax(310px,1fr))}header{grid-template-columns:minmax(0,1fr)}}
@media(max-width:700px){:root{--lane:14px}body{font-size:16px}.wide{display:none}.tall{display:block}
  .road{padding:22px 14px 0 calc(12px + var(--lane) + 20px)}.lane{left:12px;top:54px;border-right-width:3px;background-size:2px 24px,auto}.me{width:36px;margin-left:calc(var(--lane)/2 - 18px)}.me svg{width:36px;margin-top:44px}
  .start .sign{left:calc(-20px - var(--lane)/2 - 25px);width:50px;top:16px}.start p{padding-left:10px}.bead{left:calc(-20px - var(--lane)/2 - 15px);width:30px;height:30px;font-size:14px;border-width:3px}
  .stop h2{font-size:27px;padding-left:8px}.stop .say{padding-left:8px}.pic{border-radius:22px;padding:14px 4px;margin-inline:-6px -8px}.signs,.side .signs{grid-template-columns:minmax(0,1fr)}.signs li{grid-template-columns:58px minmax(0,1fr);gap:12px;padding:9px 6px 9px 2px}.sign{width:58px}.broad .signs li{grid-template-columns:104px minmax(0,1fr)}.broad .sign{width:104px}.hats{padding:18px 6px 22px;border-radius:22px}.hats ul,.hats p:first-child+ul{grid-template-columns:repeat(3,minmax(0,1fr));gap:16px 4px}.hats li{font-size:13.5px}.hats .sign,.hats p:first-child+ul .sign{width:76px}.view{display:none}#whole .pic{padding:14px 6px 12px;margin-inline:-10px}.film{gap:8px;min-height:0;margin-top:12px;padding:10px 10px 10px 12px;border-radius:20px;bottom:10px}.film p{font-size:15.5px}.film button{width:42px;height:42px}.aloud li{padding:8px 4px 8px 0}.two{grid-template-columns:minmax(0,1fr)!important}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}*{transition:none!important}}
@page{margin:10mm}@media print{*{-webkit-print-color-adjust:exact;print-color-adjust:exact}html:root{--paper:#fff;--gut:0px}body{font-size:14px}.lane,nav,.start,details,.copy,.film{display:none}.road{padding:0}header{padding:0 0 16px;grid-template-columns:minmax(0,1fr);gap:8px}h1{font-size:36px;max-width:none}header p{font-size:14px;margin:0;max-width:none}.wide{display:block!important}.tall{display:none!important}
  .stop{padding:0;break-inside:avoid}.stop+.stop{break-before:page}.stop h2{font-size:28px}.bead{position:static;display:inline-grid;width:38px;height:38px;font-size:16px;border:0;box-shadow:none;margin:0 10px 0 0;vertical-align:middle}.say{font-size:15px;margin-top:6px}
  .show,.side .show,.broad .show{grid-template-columns:minmax(0,1fr);gap:12px;margin-top:14px}.side .pic{order:0}.pic{border-radius:20px;padding:16px}.signs,.side .signs{grid-template-columns:repeat(2,minmax(0,1fr));gap:0 14px}.signs li{padding:7px 0;break-inside:avoid}code{font-size:11.5px}
  .all{padding:0;break-before:page}.all h2{font-size:34px}.rules{grid-template-columns:repeat(3,minmax(0,1fr));gap:16px 22px;margin-top:14px}.colours{grid-template-columns:repeat(3,minmax(0,1fr));gap:16px 22px}.colours i{width:30px}.colours code{font-size:9.5px}.rules>div,.colours>div{break-inside:avoid}#how .pic svg{max-width:76%}#trust .pic svg{max-width:84%}.colours+.say{margin-top:18px;font-size:12.5px;max-width:none}
  .all .signs{grid-template-columns:repeat(3,minmax(0,1fr))}.all .signs li{grid-template-columns:50px minmax(0,1fr);gap:10px}.all .sign{width:50px}.all .signs p{font-size:12.5px}#between{break-before:page;margin-top:0}.rules p{font-size:12.5px}.colours li{padding:1px 0}.colours i{height:20px}
  #whole .pic{padding:14px 12px;margin-top:14px;-webkit-box-decoration-break:clone;box-decoration-break:clone}.aloud{grid-template-columns:minmax(0,1fr);gap:0;margin-top:20px}.aloud ol{columns:2;column-gap:26px}.aloud li{break-inside:avoid;padding:6px 0;grid-template-columns:34px minmax(0,1fr)}.aloud p{font-size:13.5px}.aloud .texts{break-before:page;display:block}}`;
const SCRIPT = `const all=(q,e=document)=>[...e.querySelectorAll(q)],root=document.documentElement;
// a line of text and what it draws light each other up; a tap holds the light
for(const s of all('.stop,#whole')){
  const pics=all('.pic svg',s),words=all('[data-on]',s),ids=new Map(words.map(w=>[w,JSON.parse(w.dataset.on)]));if(!words.length)continue;let held=null;
  const light=on=>{for(const p of pics){p.classList.toggle('pick',!!on);for(const e of all('[data-id],[data-key],[data-keys]',p))e.classList.toggle('lit',!!on&&(on.includes(e.dataset.id)||on.includes(e.dataset.key)||(e.dataset.keys||'').split(' ').some(k=>on.includes(k))))}
    for(const w of words)w.classList.toggle('on',!!on&&ids.get(w).some(i=>on.includes(i)))};
  const at=e=>{const w=e.target.closest('[data-on]'),p=!w&&e.target.closest('.pic .ff-node,.pic .ff-tile,.pic .ff-words,.pic .ff-link');return w?ids.get(w):p?[p.dataset.id||p.dataset.key]:null};s.hold=on=>{held=on;light(on)};
  s.addEventListener('pointerover',e=>{if(e.pointerType!=='touch'&&!s.told)light(at(e)||held)});s.addEventListener('pointermove',()=>{s.told=false});s.addEventListener('pointerleave',()=>light(held));
  s.addEventListener('click',e=>{if(e.target.closest('.film'))return;const on=at(e);held=on&&String(on)!==String(held)?on:null;light(held)});
}
// the sentences about the whole map, one after the other: the light goes along, and what is told comes into view
const told=all('#whole li[data-n]');if(told.length){
  const s=document.querySelector('#whole'),film=document.createElement('div'),make=(t,name,f)=>{const b=document.createElement('button');b.textContent=t;b.setAttribute('aria-label',name);b.onclick=f;return b},sign=document.createElement('b'),say=document.createElement('p');let now=-1;
  const tell=(i,go=true)=>{now=Math.max(-1,Math.min(told.length-1,i));const li=told[now];sign.textContent=li?String.fromCharCode(65+now):'A–'+String.fromCharCode(64+told.length);say.textContent=li?li.lastElementChild.textContent:'This map, sentence by sentence.';back.disabled=now<0;on.disabled=now===told.length-1;s.hold(li?JSON.parse(li.dataset.on):null);s.told=true; // a page that scrolls under a pointer that rests moves no light
    if(!li||!go)return;
    const seen=all('.pic :is(.ff-node,.ff-words).lit',s).map(e=>e.getBoundingClientRect()).filter(r=>r.height),top=Math.min(...seen.map(r=>r.top)),end=Math.max(...seen.map(r=>r.bottom)),room=innerHeight-film.offsetHeight-60;if(top<30||end>room+20)scrollBy({top:top-Math.max(30,(room-end+top)/2)})};
  const back=make('←','Back',()=>tell(now-1)),on=make('→','Next',()=>tell(now+1));film.className='film';say.setAttribute('aria-live','polite');film.append(sign,say,back,on);document.querySelector('#whole .pic').append(film);tell(-1,false);
  s.addEventListener('click',e=>{const m=e.target.closest('.ff-say,li[data-n]');if(m)tell(+(m.dataset.n||m.dataset.id.slice(4)),!!m.dataset.id)});
}
// the paper beside the reader has a line for every stop that was passed
const lines=all('.me .n'),paper=document.querySelector('.me svg'),beads=all('.bead'),pass=()=>{const y=paper.getBoundingClientRect().bottom,n=beads.filter(b=>b.getBoundingClientRect().bottom<y).length;lines.forEach((l,i)=>{l.style.fill=i<n?'':'#d5dae6'})};
let due=0;addEventListener('scroll',()=>{due=due||requestAnimationFrame(()=>{due=0;pass()})},{passive:true});addEventListener('resize',pass);pass();
// pictures out of sight stand still
const eye=new IntersectionObserver(l=>{for(const {target:t,isIntersecting:y} of l){t.classList.toggle('rest',!y);y?t.unpauseAnimations():t.pauseAnimations()}},{rootMargin:'80px'});for(const s of all('.pic svg.ff'))if(s.querySelector('.anim'))eye.observe(s);
const button=(t,c,f)=>{const b=document.createElement('button');b.textContent=t;b.className=c;b.onclick=()=>f(b);return b},nav=document.querySelector('nav');
const dark=()=>(root.dataset.theme||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'))==='dark',press=(b,y)=>b.setAttribute('aria-pressed',y);
const night=button('Dark','night',b=>{root.dataset.theme=dark()?'light':'dark';press(b,dark())}),view=button('As on a phone','view',b=>{const y=root.dataset.view!=='phone';if(y)root.dataset.view='phone';else delete root.dataset.view;press(b,y);pass()});press(night,dark());press(view,false);nav.append(view,night);
for(const p of all('.texts>div'))p.append(button('Copy','copy',async b=>{await navigator.clipboard.writeText(all('span',p).map(s=>s.textContent.trim()).join('\\n'));b.textContent='Copied';setTimeout(()=>{b.textContent='Copy'},1600)}));`;
module.exports = { sheet, picture, MAPS, STOPS, GLANCE };
if (require.main === module) {
  const fs = require('fs'), path = require('path'), out = process.argv[2] || path.join(__dirname, '../docs/notation.html'), which = path.basename(out, '.svg');
  if (!/\.html$/i.test(out) && !['read', 'signs'].includes(which)) { console.log('usage: node tools/notation.js [out.html | read.svg | signs.svg]'); process.exit(process.argv[2] === '--help' ? 0 : 2); }
  const text = /\.html$/i.test(out) ? sheet() : picture(which); fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); fs.writeFileSync(out, text); console.log(`${out}: ${Math.round(text.length / 1024)} KB`);
}
