#!/usr/bin/env node
// usage: node tools/test-mermaid.js    checks that a Mermaid flowchart becomes the map it means, a map a flowchart, and that a changed flowchart goes back into its map
const assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const { fromMermaid, toMermaid, isFlowchart } = require('./mermaid.js'), T = require('./text.js'), { parse } = require('./parse.js'), { findings, revise } = require('./api.js'), { diff } = require('./diff.js'), { redraw } = require('./redraw.js');
const EXAMPLES = path.join(__dirname, '../examples'), examples = fs.readdirSync(EXAMPLES).filter(d => fs.statSync(path.join(EXAMPLES, d)).isDirectory()).flatMap(d => fs.readdirSync(path.join(EXAMPLES, d)).filter(f => f.endsWith('.flow')).map(f => [`${d}/${f}`, fs.readFileSync(path.join(EXAMPLES, d, f), 'utf8')]));
// the lines of the map without its head, and every one of them can be read
const lines = chart => { const text = fromMermaid(chart, T.freshId), errors = []; parse(text, errors); assert.deepEqual(errors, [], text); return text.split('\n').filter(l => l && !/^(title:|# read from)/.test(l)); };
const is = (chart, want) => assert.deepEqual(lines(chart), want.trim().split('\n').map(l => l.trim()).filter(Boolean));

const tests = {
  'the shape of a box and its place on the way say what it is'() {
    is(`flowchart TD
      A([Order comes in]) --> B[Take the order]
      B --> C{In stock?}
      C -->|yes, 80%| D(Pack it)
      C -->|no| E[Told no]
      D --> F((Sent))
      B --> G[(Order book)]`, `
      trigger order "Order comes in"
      step take "Take the order"
      gate stock "In stock?"
      step pack "Pack it"
      end told "Told no"
      end sent "Sent"
      store order2 "Order book"
      order -> take
      take -> stock
      take writes order2
      stock -> pack "yes" p: 80%
      stock -> told "no"
      pack -> sent`);
  },
  'who does a step can stand in the sentence, before a colon, in brackets, on a line of its own, or in the name of the group'() {
    is(`flowchart LR
      a[New order] --> b[Baker checks the oven and mixes the dough] --> c["Price finder: look up the price"] --> d["Pack it<br/>by Shop team · ~5 min"] --> e["Send the bill (Bookkeeper)"]
      subgraph Drivers
        e --> f[Load the van] --> g{Van full?}
      end
      g -->|yes| h[Billing system books the trip]
      g -->|no| f
      h --> i[Done]`, `
      role baker "Baker"
      role price_finder "Price finder"
      role shop "Shop team"
      role bookkeeper "Bookkeeper"
      role drivers "Drivers"
      system billing "Billing system"
      trigger order "New order"
      step check "Check the oven and mix the dough" by: baker
      step look "Look up the price" by: price_finder
      step pack "Pack it" by: shop ct: ~5m
      step send "Send the bill" by: bookkeeper
      step load "Load the van" by: drivers
      gate van "Van full?" by: drivers
      step book "Book the trip" by: billing
      end done "Done"
      order -> check
      check -> look
      look -> pack
      pack -> send
      send -> load
      load -> van
      van -> book "yes"
      van back load "no"
      book -> done`);
  },
  'programs become agents and systems, and what a customer does first sets the work off'() {
    const l = lines('graph TD\nA[Customer sends a photo] --> B[Triage bot sorts the photo] --> C[Claude writes the answer] --> D[Support agent reads the answer] --> E[CRM stores the case]');
    assert.deepEqual(l.filter(x => / by: /.test(x) || /^(trigger|agent|role|system|end)/.test(x)), ['agent triage "Triage bot"', 'agent claude "Claude"', 'role support "Support agent"', 'system crm "CRM"', 'trigger customer "Customer sends a photo"', 'step sort "Sort the photo" by: triage', 'step write "Write the answer" by: claude', 'step read "Read the answer" by: support', 'step store2 "Store the case" by: crm', 'end finished "Finished"']);
  },
  'the name of a group that is nobody stays as a comment'() {
    is(`flowchart TB
      subgraph one [Phase 1: Intake]
        a[Mail received] --> b[Sort the mail]
      end
      subgraph Answering
        c[Write the answer]
      end
      one --> Answering --> d[Closed]`, `
      # Phase 1: Intake
      trigger mail "Mail received"
      step sort "Sort the mail"
      # Answering
      step write "Write the answer"
      end closed "Closed"
      mail -> sort
      sort -> write
      write -> closed`);
  },
  'every way to write an arrow'() {
    const way = arrow => lines(`flowchart LR\n a[New mail] --> b[Read it] ${arrow} c[Closed]`).find(l => l.startsWith('read '));
    for (const a of ['-->', '--->', '---', '==>', '-.->', '-..->', '--o', '--x', '<-->', 'e1@-->', '-->|" "|']) assert.equal(way(a), 'read -> closed', a);
    for (const a of ['-->|all good|', '-- all good -->', '-- "all good" -->', '== all good ==>', '-. all good .->', '-->|"all good"|', '--- |all good|', '<-- all good -->']) assert.equal(way(a), 'read -> closed "all good"', a);
    assert.equal(way('-->|all good 1/3|'), 'read -> closed "all good" p: 1/3'); assert.equal(way('-->|~20%?|'), 'read -> closed p: ~20%?');
    is('graph LR; a[New mail]-->b[Read it]&c[File it];b & c-->d[Closed];a~~~d', `
      trigger mail "New mail"
      step read "Read it"
      step file "File it"
      end closed "Closed"
      mail -> read
      mail -> file
      read -> closed
      file -> closed`);
  },
  'what a step reads, writes and uses; and work that goes on through a store'() {
    is(`flowchart LR
      a[New lead] --> b[Qualify the lead] --> db[(Leads)] --> c[Call the lead] --> d[Won]
      c -->|look up| r[(Price list)]
      c -.-> phone[Phone app]
      notes@{ shape: cyl, label: "Notes" } --> c`, `
      trigger lead "New lead"
      step qualify "Qualify the lead"
      store leads "Leads"
      step call "Call the lead"
      end won "Won"
      store price "Price list"
      system phone "Phone app"
      store notes "Notes"
      lead -> qualify
      qualify writes leads
      qualify -> call
      call reads leads
      call -> won
      call reads price
      call calls phone
      call reads notes`);
  },
  'what only says how it looks is left out, and a box without an arrow is named'() {
    is(`---
title: Water the plants
---
%%{init: {'theme': 'dark'}}%%
%% a note
flowchart-elk TD
  direction LR
  A(["🌱 **Monday**"]):::start e1@--> B["\`Water
the plants\`"]:::x --> C[fa:fa-check Plants are "happy"]
  D[Legend; colours]
  e1@{ animate: true }
  classDef x fill:#fff,stroke:#333; class A,B x
  style C fill:#9f9
  linkStyle 0 stroke:red
  click A "https://example.com" _blank`.replace('"happy"', '#quot;happy#quot;'), `
      # left out, because no arrow leads there: Legend; colours
      trigger monday "Monday"
      step water "Water the plants"
      end plants "Plants are 'happy'"
      monday -> water
      water -> plants`);
    assert.match(fromMermaid('---\ntitle: Water the plants\n---\ngraph TD\nA-->B', T.freshId), /^title: Water the plants\n/); assert.match(fromMermaid('%% Water the plants\ngraph TD\nA-->B', T.freshId), /^title: Water the plants\n/); assert.match(fromMermaid('graph TD\nA[Plants are dry]-->B[Water them]', T.freshId), /^title: Plants are dry\n/);
  },
  'what a flowchart leaves out is added: a start, an end, and the question between two answers'() {
    is('flowchart TD\nA[Check the cake] -->|ok| B[Sell the cake]\nA -->|not ok| C[Eat the cake]', `
      trigger begin "Start"
      step check "Check the cake"
      gate ok "Ok or not ok?"
      step sell "Sell the cake"
      step eat "Eat the cake"
      end finished "Finished"
      begin starts check
      check -> ok
      ok -> sell "ok"
      ok -> eat "not ok"
      sell -> finished
      eat -> finished`);
    // one answer goes on and the other sends the work back: that needs no question of its own
    assert.ok(!lines('flowchart TD\nA[Bake it] --> B[Taste it]\nB -->|good| C[Sold]\nB -->|bad| A').some(l => l.startsWith('gate')));
  },
  'a flowchart is found in a chat answer, with or without marks around it, and two of them are before and after'() {
    const c = 'flowchart TD\n  A[New mail] --> B[Read it]\n  B --> C[Closed]', files = t => { const u = T.unpack(t); return [Object.keys(u.files).length, u.main, u.before, !!u.charts, u.files[u.main].split('\n')[0]]; };
    for (const t of [c, '```mermaid\n' + c + '\n```', '```\n' + c + '\n```', `Here is how it goes:\n\n${c}\n\nIt has 2 arrows. Tell me what you think.`, c.replace(/^/gm, '> '), `%% The mail\n${c}`]) assert.deepEqual(files(t).slice(0, 4), [1, 'map.flow', null, true], t);
    assert.deepEqual(files(`Today:\n\`\`\`mermaid\n${c}\n\`\`\`\nThen:\n\`\`\`mermaid\n${c.replace('Read it', 'Mail reader sorts it')}\n\`\`\``).slice(0, 4), [2, 'map2.flow', 'map.flow', true]);
    const two = T.unpack(`Today:\n${c}\n\nThen:\n---\ntitle: The new way\n---\n${c.replace('Read it', 'Mail reader sorts it')}\n\nThat is all.`); assert.deepEqual([two.main, two.before, two.files['map2.flow'].split('\n')[0]], ['map2.flow', 'map.flow', 'title: The new way']);
    // next to a map, a flowchart is only a picture of it
    assert.deepEqual(files(`\`\`\`\ntitle: Mail\nstep read "Read it"\n\`\`\`\n\`\`\`mermaid\n${c}\n\`\`\``), [1, 'map.flow', null, false, 'title: Mail']);
    assert.ok(!T.unpack('flowchart LR\ntitle: Mail\nstep read "Read it"\nread -> sent').charts);
    for (const t of ['The graph went up.', 'graph of sales', 'title: Mail\nstep a "Graph TD"', 'sequenceDiagram\nA->>B: Hi']) assert.ok(!isFlowchart(t) && !T.unpack(t).charts, t);
    const errors = []; parse(c, errors); assert.equal(errors.length, 1); assert.match(errors[0].text, /Mermaid flowchart.*flowform mermaid/);
  },
  'a box that only says something else in the next version is still the same box'() {
    const a = 'flowchart TD\nA([New order]) --> B[Clerk checks the order] --> C{In stock?}\nC -->|yes| D[Clerk packs it] --> E((Sent))\nC -->|no| F((Told no))', said = b => { const [x, y] = T.asMaps([a, b]).map(t => parse(t, [])); return diff(x, y).changes.map(c => c.slice(0, 2).join(' ')); };
    assert.deepEqual(said(a), []);
    assert.deepEqual(said(a.replace('Clerk checks', 'Order bot checks').replace('In stock?', 'Is it in stock?')), ['+ Order bot (AI agent)', '~ Check the order: done by Clerk \u2192 Order bot', '~ Is it in stock?: was called "In stock?"']);
    // a new box in the middle moves all the letters behind it on by one: the words say what is still the same
    assert.deepEqual(said('flowchart TD\nA([New order]) --> B[Clerk checks the order] --> C[Clerk checks the address] --> D{In stock?}\nD -->|yes| E[Clerk packs it] --> F((Sent))\nD -->|no| G((Told no))').filter(t => !t.includes(' hands to ')), ['+ Check the address (step)']);
    // a map stays as it is, and the same words can stand on two boxes
    assert.deepEqual(T.asMaps(['title: X', a])[0], 'title: X'); assert.deepEqual(said(a.replace('F((Told no))', 'F[Clerk packs it] --> G((Told no))')).filter(t => /^. (Pack|Told)/.test(t) && !t.includes(' hands to ')), ['+ Pack it (step)']);
  },
  'every example goes into a flowchart and comes back with the same steps, done by the same'() {
    let n = 0;
    for (const [f, text] of examples) {
      const g = parse(text, []), who = x => x.nodes.filter(s => ['trigger', 'step', 'gate', 'end'].includes(s.kind)).map(s => `${s.kind} ${s.name}, ${(x.nodes.find(q => q.id === s.a.by) || {}).name || ''}, ${s.a.ct || ''}`).sort();
      const on = new Set(['trigger', 'step', 'gate', 'end', 'store', 'knowledge']), hub = g.links.some(l => !['reads', 'writes', 'calls'].includes(l.type) && [l.from, l.to].some(id => !on.has(g.nodes.find(x => x.id === id).kind))); if (hub) continue; // work that somebody hands on without a step
      const chart = toMermaid(g); assert.deepEqual(who(parse(fromMermaid(chart, T.freshId), [])), who(g), f); n++;
    }
    assert.ok(n > 50, `only ${n} maps`);
  },
  'a map as a flowchart: names in quotes, no word that Mermaid keeps for itself, and AI jobs in their own colour'() {
    const g = parse('title: Say "hi"\nagent bot "Mail bot"\nstore end2 "A <b> & c"\ntrigger graph "New mail"\nstep end1 "Read it" by: bot ct: 2m?\nend class "Closed"\ngraph starts end1\nend1 reads end2 "rows"\nend1 -> class "answer" p: 50%', []);
    assert.equal(toMermaid(g), ['---', 'title: "Say \\"hi\\""', '---', 'flowchart TD', '  end2[("A #lt;b#gt; & c")]', '  graph_(["New mail"])', '  end1["Read it<br/>by Mail bot · 2m?"]:::ai', '  class_(["Closed"])', '  graph_ --> end1', '  end2 -.->|"rows"| end1', '  end1 -->|"answer (50%)"| class_', '  classDef ai fill:#f1ecff,stroke:#7a5af8,color:#1f1147', ''].join('\n'));
  },
  'a lead and the steps it runs go there and back, and a dotted line on the way stays on the way'() {
    const chart = toMermaid(parse('agent lead "Trip lead"\nagent beds "Bed finder"\nstep split "Hand out" by: lead\nstep sleep "Find the beds" by: beds\nsplit -> sleep "brief"\nlead runs sleep', [])), back = fromMermaid(chart, T.freshId);
    assert.match(chart, /^ {2}lead\[\["Trip lead"\]\]:::ai$/m); assert.match(chart, /^ {2}lead -\.->\|runs\| sleep$/m); assert.match(back, /^agent lead "Trip lead"$/m); assert.match(back, /^step split "Hand out" by: lead$/m); assert.match(back, /^lead runs sleep$/m); assert.doesNotMatch(back, /trigger \w+ "Trip lead"|lead ->/);
    const way = fromMermaid('flowchart TD\nA([New mail]) --> B[Read it] -.->|runs| C[Sort it] --> D([Done])', T.freshId); assert.doesNotMatch(way, / runs /); assert.match(way, /^read -> sort/m);
  },
  'a flowchart that nobody changed changes nothing in its map'() { for (const [f, text] of examples) assert.equal(redraw(text, toMermaid(parse(text, []))), text, f); },
  'what somebody changed in the flowchart goes into the map, and all the rest of the map stays'() {
    const map = `title: Mail
system desk "Claude Code"
agent bot   "Mail bot"  runtime: desk  tools: "mail (read only)"  limits: "never sends"   # one of three
role  ann   "Ann"
trigger mail  "New mail"
step  sort    "Sort it"   by: bot  ct: 2m  how: "Is it urgent?"
gate  hurry   "Urgent?"
step  answer  "Answer it" by: ann  ct: 10m?  wait: 1d
end   sent    "Answered"
store box     "Mailbox"
mail starts sort
sort -> hurry   "sorted mail"
hurry -> answer "yes"  p: 20%
hurry -> sent   "no"   p: 80%
answer -> sent  "answer"   # by hand
sort reads box  "the mail"
`, chart = toMermaid(parse(map, [])), after = (...pairs) => { let c = chart; for (const [a, b] of pairs) { assert.ok(c.includes(a), a); c = c.replace(a, b); } const out = redraw(map, c), was = map.split('\n'), now = out.split('\n'); assert.equal(redraw(out, c), out); return [...now.filter(l => !was.includes(l)).map(l => '+ ' + l), ...was.filter(l => !now.includes(l)).map(l => '- ' + l)]; };
    // other words, somebody else, another time: the key changes and the rest of the line stays
    assert.deepEqual(after(['Sort it<br/>by Mail bot \u00b7 2m', 'Sort and label it<br/>by Mail bot \u00b7 3m'], ['by Ann', 'by Night bot']), ['+ agent night "Night bot"', '+ step  sort    "Sort and label it"   by: bot  ct: 3m  how: "Is it urgent?"', '+ step  answer  "Answer it" by: night  ct: 10m?  wait: 1d', '- role  ann   "Ann"', '- step  sort    "Sort it"   by: bot  ct: 2m  how: "Is it urgent?"', '- step  answer  "Answer it" by: ann  ct: 10m?  wait: 1d']);
    // a step in between: the arrow that led on leads there now, with its words and its note
    assert.deepEqual(after(['  answer -->|"answer"| sent', '  look["Read it once more<br/>by Editor"]\n  answer --> look\n  look -->|fine| sent\n  look -->|not fine| answer']), ['+ role editor "Editor"', '+ step look "Read it once more" by: editor', '+ answer -> look  "answer"   # by hand', '+ look -> sent "fine"', '+ look back answer "not fine"', '- answer -> sent  "answer"   # by hand']);
    // a step that is gone takes its arrows along, and whoever did nothing else
    assert.deepEqual(after([/ {2}answer\[.*\n/.exec(chart)[0], ''], ['  hurry -->|"yes (20%)"| answer\n', ''], ['  answer -->|"answer"| sent\n', '']).filter(l => l[0] === '-').map(l => l.slice(2, 14).trim()), ['role  ann', 'step  answer', 'hurry -> ans', 'answer -> se']);
    // a chat that writes it anew, with letters for names and without who and how long, takes nothing away
    assert.equal(redraw(map, 'flowchart LR\nA([New mail]) --> B[Sort it]\nB --> C{Urgent?}\nC -->|Yes| D[Answer it]\nC -->|No| E([Answered])\nD --> E\nF[(Mailbox)] -.-> B'), map);
    // almost the same words at the same place are the same thing, and a flowchart about something else is none of this map
    assert.match(redraw(map, 'flowchart LR\nA([New mail]) --> B[Sort it]\nB --> C{Is it urgent?}\nC -->|Yes| D[Answer it]\nC -->|No| E([Answered])\nD --> E\nF[(Mailbox)] -.-> B'), /^gate {2}hurry {3}"Is it urgent\?"$/m);
    assert.equal(redraw(map, 'flowchart LR\nA[New lead] --> B[Call the lead] --> C[Won]'), null); assert.equal(redraw('', chart), null); assert.equal(redraw(map, map), null);
    // an agent hands it over as the new text of the file
    const m = { main: 'mail.flow', files: { 'mail.flow': map } }, c2 = chart.replace('by Ann', 'by Night bot'); for (const files of [{ 'mail.flow': c2 }, c2, `Here:\n\`\`\`mermaid\n${c2}\n\`\`\``]) assert.equal(revise(m, { files }).next.files['mail.flow'], redraw(map, c2));
  },
  'whatever somebody does to a flowchart, the map says the same afterwards'() {
    let seed = 5; const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; }, pick = a => a[rnd(a.length)], beside = ['reads', 'writes', 'calls', 'asks', 'checks'];
    const way = text => { const g = parse(text, []), name = id => g.nodes.find(n => n.id === id).name.toLowerCase(); return [...new Set(g.links.filter(l => !beside.includes(l.type)).map(l => `${name(l.from)} > ${name(l.to)}`))].sort(); };
    for (let i = 0; i < 500; i++) {
      const [f, text] = pick(examples); let L = toMermaid(parse(text, [])).split('\n'); const id = l => l.match(/^ {2}(\w+)/)[1];
      for (let k = 1 + rnd(3); k; k--) {
        const arrows = L.filter(l => /^ {2}\w+ -->/.test(l)), steps = L.filter(l => /^ {2}\w+\["/.test(l)), a = pick(arrows), at = L.indexOf(a), what = rnd(5), n = `new${rnd(1000)}`; if (!a || steps.length < 3) break; const [, from, to] = a.match(/^ {2}(\w+) .*?(\w+)$/);
        if (what === 0) { const s = L.indexOf(pick(steps)); L[s] = L[s].replace(/"([^"<]*)/, '"$1 again'); }
        else if (what === 1) { const s = L.indexOf(pick(steps)); L[s] = L[s].replace(/<br\/>by [^"\u00b7]*?(?= \u00b7|")/, '<br/>by Night team'); }
        else if (what === 2) L.splice(at, 1, `  ${n}["Weigh the parcel<br/>by Robin"]`, a.replace(/\w+$/, n), `  ${n} --> ${to}`);
        else if (what === 3) L[at] = a.replace(/\w+$/, id(pick(steps)));
        else L.splice(at, 1, `  ${n}{"All there?"}`, `  ${from} --> ${n}`, a.replace(from, n), `  ${n} -->|no| ${id(pick(steps))}`);
      }
      const chart = L.join('\n'), out = redraw(text, chart), errors = []; assert.ok(out != null, `${f}\n${chart}`); parse(out, errors); assert.deepEqual(errors, [], f); assert.equal(redraw(out, chart), out, f); assert.deepEqual(way(fromMermaid(toMermaid(parse(out, [])), T.freshId)), way(fromMermaid(chart, T.freshId)), `${f}\n${chart}`);
    }
  },
  'the command goes both ways, and says what a flowchart leaves out'() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flowform-')), at = f => path.join(dir, f), run = (...a) => spawnSync(process.execPath, [path.join(__dirname, 'cli.js'), ...a], { encoding: 'utf8' });
    fs.writeFileSync(at('chart.mmd'), 'flowchart TD\nA[New mail] --> B[Read it] --> C[Closed]');
    let r = run('mermaid', at('chart.mmd'), at('map.flow')); assert.equal(r.status, 0, r.stderr); assert.match(r.stderr, /flowform check .*map\.flow/); assert.match(run('check', at('map.flow')).stdout, /"Read it" has no performer/);
    r = run('mermaid', at('map.flow')); assert.equal(r.status, 0); assert.match(r.stdout, /^---\ntitle: "New mail"\n---\nflowchart TD\n {2}mail\(\["New mail"\]\)/); r = run('mermaid', at('nothing.flow')); assert.equal(r.status, 1); assert.match(r.stderr, /there is no map at/);
    fs.writeFileSync(at('next.mmd'), 'flowchart TD\nA[New mail] --> B[Mail bot reads it] --> C[Closed]');
    // the map is there already: only the change goes in, and another map is left alone
    r = run('mermaid', at('next.mmd'), at('map.flow')); assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, /^2 changes in .*map\.flow\n/); assert.match(r.stdout, /\+ Mail bot \(AI agent\)/); assert.match(r.stdout, /~ Read it: done by .*Mail bot/); assert.match(run('mermaid', at('next.mmd'), at('map.flow')).stdout, /^No changes in/);
    fs.writeFileSync(at('other.flow'), 'title: Another map\nstep a "Bake"'); r = run('mermaid', at('next.mmd'), at('other.flow')); assert.equal(r.status, 1); assert.match(r.stderr, /another map/); assert.match(fs.readFileSync(at('other.flow'), 'utf8'), /Bake/);
    // two flowcharts can be compared as they are, and one can be drawn; the page needs a map, because it changes it
    r = run('diff', at('chart.mmd'), at('next.mmd'), at('out')); assert.equal(r.status, 0, r.stderr); assert.match(fs.readFileSync(at('out/summary.md'), 'utf8'), /\*\*Changed\*\* Read it: .*Mail bot/); assert.deepEqual(JSON.parse(run('diff', at('chart.mmd'), at('next.mmd'), '--json').stdout).changes.map(c => [c.change, c.id]), [['added', 'mail_bot'], ['changed', 'read']]);
    r = run('render', at('chart.mmd'), at('chart.svg')); assert.equal(r.status, 0, r.stderr); assert.match(fs.readFileSync(at('chart.svg'), 'utf8'), /^<svg/);
    r = run('play', at('chart.mmd'), at('page.html')); assert.equal(r.status, 1); assert.match(r.stderr, /chart\.mmd is a Mermaid flowchart.*flowform mermaid/); r = run('check', at('chart.mmd')); assert.equal(r.status, 1); assert.equal(r.stdout.trim().split('\n').length, 2, r.stdout);
    fs.writeFileSync(at('bad.flow'), 'title: X\nstp a "B"'); r = run('mermaid', at('bad.flow')); assert.equal(r.status, 1); assert.match(r.stderr, /bad\.flow line 2: cannot read line/); fs.rmSync(dir, { recursive: true });
  },
  'broken flowcharts never stop anything, and every line that comes out can be read'() {
    const C = ['flowchart TD\n  A([Mail comes in]) --> B[Clerk reads the mail]\n  B --> C{"Is it<br/>urgent?"}\n  C -->|yes, 20%| D[/"Boss: answer it"/]\n  C -- no --> E[(Pile)]\n  subgraph s1 [Night shift]\n    E --> F@{ shape: rect, label: "Sort the pile" }\n  end\n  D & F ==> G((Done))\n  classDef x fill:#fff\n'], bits = ['"', '[', ']', '(', ')', '{', '}', '-->', '|', '&', ';', '%%', 'end', 'subgraph ', '@{', ':::', '#', '\n', '~~~', 'constructor', '__proto__', '50%', 'by ', ':', '<br/>', '`', '$&', "'", '\\', 'é', 'א', '🎫']; let seed = 11; const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
    for (let i = 0; i < 3000; i++) {
      let t = C[0]; for (let k = 1 + rnd(6); k; k--) { const p = rnd(t.length); t = [t.slice(0, p) + t.slice(p + 1 + rnd(12)), t.slice(0, p) + bits[rnd(bits.length)] + t.slice(p), t.slice(0, p) + t.slice(p, p + rnd(50)) + t.slice(p)][rnd(3)]; }
      try { const out = fromMermaid(t, T.freshId), errors = []; if (out == null) continue; const g = parse(out, errors); assert.deepEqual(errors, []); findings({ files: { 'map.flow': out }, main: 'map.flow' }); toMermaid(g); } catch (e) { e.message += `\n     ${JSON.stringify(t)}`; throw e; }
    }
  },
};
let bad = 0; for (const [n, f] of Object.entries(tests)) { try { f(); console.log('ok   ' + n); } catch (e) { bad++; console.log('FAIL ' + n + '\n     ' + e.message); } }
process.exitCode = bad ? 1 : 0;
