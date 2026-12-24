#!/usr/bin/env node
// usage: node tools/test-mermaid.js    checks that a Mermaid flowchart becomes the map it means, and a map a flowchart
const assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const { fromMermaid, toMermaid, isFlowchart } = require('./mermaid.js'), T = require('./text.js'), { parse } = require('./parse.js'), { findings } = require('./api.js'), { diff } = require('./diff.js');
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
    const c = 'flowchart TD\n  A[New mail] --> B[Read it]\n  B --> C[Closed]', files = t => { const u = T.unpack(t); return [Object.keys(u.files).length, u.main, u.before, !!u.chart, u.files[u.main].split('\n')[0]]; };
    for (const t of [c, '```mermaid\n' + c + '\n```', '```\n' + c + '\n```', `Here is how it goes:\n\n${c}\n\nIt has 2 arrows. Tell me what you think.`, c.replace(/^/gm, '> '), `%% The mail\n${c}`]) assert.deepEqual(files(t).slice(0, 4), [1, 'map.flow', null, true], t);
    assert.deepEqual(files(`Today:\n\`\`\`mermaid\n${c}\n\`\`\`\nThen:\n\`\`\`mermaid\n${c.replace('Read it', 'Mail reader sorts it')}\n\`\`\``).slice(0, 4), [2, 'map2.flow', 'map.flow', true]);
    // next to a map, a flowchart is only a picture of it
    assert.deepEqual(files(`\`\`\`\ntitle: Mail\nstep read "Read it"\n\`\`\`\n\`\`\`mermaid\n${c}\n\`\`\``), [1, 'map.flow', null, false, 'title: Mail']);
    assert.ok(!T.unpack('flowchart LR\ntitle: Mail\nstep read "Read it"\nread -> sent').chart);
    for (const t of ['The graph went up.', 'graph of sales', 'title: Mail\nstep a "Graph TD"', 'sequenceDiagram\nA->>B: Hi']) assert.ok(!isFlowchart(t) && !T.unpack(t).chart, t);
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
    const dir = path.join(__dirname, '../examples'); let n = 0;
    for (const d of fs.readdirSync(dir)) for (const f of fs.statSync(path.join(dir, d)).isDirectory() ? fs.readdirSync(path.join(dir, d)).filter(f => f.endsWith('.flow')) : []) {
      const g = parse(fs.readFileSync(path.join(dir, d, f), 'utf8'), []), who = x => x.nodes.filter(s => ['trigger', 'step', 'gate', 'end'].includes(s.kind)).map(s => `${s.kind} ${s.name}, ${(x.nodes.find(q => q.id === s.a.by) || {}).name || ''}, ${s.a.ct || ''}`).sort();
      const on = new Set(['trigger', 'step', 'gate', 'end', 'store', 'knowledge']), hub = g.links.some(l => !['reads', 'writes', 'calls'].includes(l.type) && [l.from, l.to].some(id => !on.has(g.nodes.find(x => x.id === id).kind))); if (hub) continue; // work that somebody hands on without a step
      const chart = toMermaid(g); assert.deepEqual(who(parse(fromMermaid(chart, T.freshId), [])), who(g), `${d}/${f}`); n++;
    }
    assert.ok(n > 50, `only ${n} maps`);
  },
  'a map as a flowchart: names in quotes, no word that Mermaid keeps for itself, and AI jobs in their own colour'() {
    const g = parse('title: Say "hi"\nagent bot "Mail bot"\nstore end2 "A <b> & c"\ntrigger graph "New mail"\nstep end1 "Read it" by: bot ct: 2m?\nend class "Closed"\ngraph starts end1\nend1 reads end2 "rows"\nend1 -> class "answer" p: 50%', []);
    assert.equal(toMermaid(g), ['---', 'title: "Say \\"hi\\""', '---', 'flowchart TD', '  end2[("A #lt;b#gt; & c")]', '  graph_(["New mail"])', '  end1["Read it<br/>by Mail bot · 2m?"]:::ai', '  class_(["Closed"])', '  graph_ --> end1', '  end2 -.->|"rows"| end1', '  end1 -->|"answer (50%)"| class_', '  classDef ai fill:#f1ecff,stroke:#7a5af8,color:#1f1147', ''].join('\n'));
  },
  'the command goes both ways, and says what a flowchart leaves out'() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flowform-')), at = f => path.join(dir, f), run = (...a) => spawnSync(process.execPath, [path.join(__dirname, 'cli.js'), ...a], { encoding: 'utf8' });
    fs.writeFileSync(at('chart.mmd'), 'flowchart TD\nA[New mail] --> B[Read it] --> C[Closed]');
    let r = run('mermaid', at('chart.mmd'), at('map.flow')); assert.equal(r.status, 0, r.stderr); assert.match(r.stderr, /flowform check .*map\.flow/); assert.match(run('check', at('map.flow')).stdout, /"Read it" has no performer/);
    r = run('mermaid', at('map.flow')); assert.equal(r.status, 0); assert.match(r.stdout, /^---\ntitle: "New mail"\n---\nflowchart TD\n {2}mail\(\["New mail"\]\)/); r = run('mermaid', at('nothing.flow')); assert.equal(r.status, 1); assert.match(r.stderr, /there is no map at/);
    fs.writeFileSync(at('next.mmd'), 'flowchart TD\nA[New mail] --> B[Mail bot reads it] --> C[Closed]');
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
