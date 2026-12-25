#!/usr/bin/env node
// usage: node tools/test-phone.js    checks what a phone shows: one step under the other, and every card says what it uses
const assert = require('assert'), fs = require('fs'), path = require('path');
const N = require('./nest.js');
const { root, draw, change, real, words, all, node, stretch, groups, has, placed, spread, MAIL, chain, go } = require('./test-eyes.js');
const dirs = fs.readdirSync(root, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name), there = f => fs.existsSync(path.join(root, f + '.flow'));
const maps = [...dirs.flatMap(d => fs.readdirSync(path.join(root, d)).filter(f => f.endsWith('.flow')).map(f => `${d}/${f.slice(0, -5)}`)), 'returns'], pairs = dirs.flatMap(d => [['today', 'proposed'], ['base', 'head'], ['today', 'newsletter']].map(p => p.map(f => `${d}/${f}`))).filter(p => p.every(there));
const phone = (m, opt) => draw(m, { portrait: true, ...opt }), on = (r, id) => r.box[id].cx, top = (r, id) => r.box[id].all[1], foot = (r, id) => r.box[id].all[3];
const lines = svg => [...new Set([...svg.matchAll(/class="ff-link" data-key="([^"]*)"/g)].map(m => real(m[1])))].sort();
// what is wrong with a picture: roads that run over somebody, cross each other, and words on top of something
const faults = r => [r.crossings, r.bridges, ...r.covered, ...r.over].filter(Boolean).join(' ');
// today, what changes and the proposal, as the live page has them: on the same places. files: what a map is read from, or the names of two examples
const versions = (a, b, opened, files) => {
  const read = files ? f => files[f] ?? null : f => { try { return fs.readFileSync(path.join(root, f + (f.endsWith('.flow') ? '' : '.flow')), 'utf8'); } catch { return null; } }, name = f => (files ? f : f + '.flow');
  const A = N.load(read, name(a)), B = N.load(read, name(b)), D = N.compare(A, B), opt = { bare: true, minW: 0, portrait: true, motion: false, memory: {} }, open = new Set(opened ? N.openable(D) : []), like = N.open(D, open, opt); return [A, D, B].map(v => N.draw(v, { ...opt, opened: open, like }));
};
const inside = (outer, inner) => { const f = { 'out.flow': outer, 'in.flow': inner }; return N.load(n => f[n] ?? null, 'out.flow'); }, opened = (level, opt) => N.draw(level, { opened: N.openable(level), portrait: true, motion: false, ...opt });
// a lead with two agents, who do a step each. start: who gets the mail first
const LEAD = (more = '', start = 'mail starts sort') => `title: Answer the mail
agent lead "Mail lead" goal: "every mail has an answer" limits: "never sends"
agent sorter "Mail sorter" limits: "never answers"
agent writer "Reply writer" limits: "never sends"
role clerk "Clerk"
trigger mail "New mail"
step sort "Sort it" by: sorter ct: 1m
step draft "Draft a reply" by: writer ct: 2m
step send "Read and send" by: clerk ct: 2m wait: 1h
end sent "Answered" status: done
lead runs sort
lead runs draft
${start}
sort -> draft "sorted mail"
draft -> send "draft"
send -> sent${more}`;
// how far down the page the stage of the lead begins and ends
const stage = svg => { const y = [...groups(svg, 'class="ff-stage" data-id="lead"')[0].match(/ d="([^"]*)"/)[1].matchAll(/,(-?[\d.]+)/g)].map(m => +m[1]).filter(v => v > 20); return [Math.min(...y), Math.max(...y)]; };
const IN = 'agent a "Reader" runtime: Claude Code\ntrigger got "Page"\nstep read "Read a page" by: a ct: 1m\nstep note "Note it" by: a ct: 1m\nend done "Notes"\ngot starts read\nread -> note "facts"\nnote -> done "notes"';

const tests = {
  // ---- one under the other ----
  'every example fits a phone: no roads cross, nobody is in the way, and all words stay on the page'() {
    for (const n of maps) { const { svg, report } = phone(n), [l, a, r, b] = spread(svg); assert.equal(faults(report), '', n); assert(report.w <= 612, `${n} is ${report.w} wide`); assert(l >= 13, `${n}: “${a}” stands ${l.toFixed()} from the left`); assert(report.w - r >= 13, `${n}: “${b}” ends ${(report.w - r).toFixed()} from the right`); }
  },
  'the work goes straight down from card to card, and every card is as wide as the page'() {
    const { report: r } = phone(MAIL()), way = ['mail', 'sort', 'draft', 'send', 'sent']; assert.equal(new Set(way.map(id => on(r, id))).size, 1, 'one road'); way.slice(1).forEach((id, i) => assert(top(r, id) > foot(r, way[i]), `${id} stands under ${way[i]}`));
    for (const id of ['sort', 'draft', 'send']) { const [l, , w] = r.box[id].all; assert(l <= 60 && r.w - w <= 24, `${id} is as wide as the page`); }
    for (const n of maps) { const { g, report } = phone(n); assert.equal(new Set(g.nodes.filter(q => q.kind === 'step' && report.box[q.id]).map(q => Math.round(report.box[q.id].all[2]))).size, 1, `${n}: all cards end at the same line`); }
  },
  'places given for a wide page do not count on a phone'() {
    const { report: r } = phone('step a "A" at: 0,0\nstep b "B" at: 1,0\nstep c "C" at: 1,1\na -> b\nb -> c'); assert(top(r, 'b') > foot(r, 'a') && top(r, 'c') > foot(r, 'b')); assert.equal(on(r, 'a'), on(r, 'c'));
  },
  'side stories come first, a little to the right, and then what most of the work does'() {
    const t = 'role p "Pat"\ntrigger t "Order"\ngate g "In stock?"\nstep buy "Buy it" by: p ct: 5m\nstep pack "Pack it" by: p ct: 5m\nend out "Sent" status: done\nend no "Called off" status: dropped\nt -> g\ng -> pack "yes" p: 80%\ng -> buy "no" p: 20%\nbuy -> pack "it came"\nbuy -> no "sold out" p: 10%\npack -> out', { svg, report } = phone(t);
    assert(on(report, 'buy') > on(report, 'g') && on(report, 'pack') === on(report, 'g'), 'the detour stands to the right, the main way does not'); assert(top(report, 'buy') < top(report, 'pack'), 'the detour is told first'); has(all(svg), ['80%', '20%']); assert.equal(faults(report), '');
  },
  'an end right behind a question stands beside it'() {
    const { report: r } = phone('trigger t "Call"\ngate q "Taken?"\nstep x "Write it down" by: p ct: 1m\nrole p "Pat"\nend y "Done"\nend n "Nobody there" status: dropped\nt -> q\nq -> x "yes" p: 70%\nq -> n "no" p: 30%\nx -> y'); assert(on(r, 'n') > on(r, 'q') + 200, 'far to the right'); assert(top(r, 'n') < top(r, 'x'), 'before the story goes on');
  },
  // ---- what a card says ----
  'a card says what is used there and what is sent back, and no line runs from one card to another for it'() {
    const { svg, report } = phone(MAIL('\nstore box "Shared mailbox"\nsystem crm "Customer list"\nsort reads box "the new mail"\ndraft writes crm "what they asked"\nsend calls crm "address"'));
    for (const [k, id, list] of [['sort|reads|box', 'sort', ['reads', 'Shared mailbox', 'the new mail']], ['draft|writes|crm', 'draft', ['writes to', 'Customer list', 'what they asked']], ['send|calls|crm', 'send', ['uses', 'Customer list', 'address']], ['send|rework|draft', 'send', ['back to', 'Draft a reply', 'wrong answer', '15%']]]) {
      has(all(stretch(svg, k)), list); const y = +stretch(svg, k).match(/.*<g transform="translate\([-\d.]+,([-\d.]+)\)">/s)[1]; assert(y > top(report, id) && y < foot(report, id), `${k} is told on the card of ${id}`);
    }
    for (const id of ['box', 'crm']) assert(!groups(svg, `class="ff-tile" data-id="${id}"`).length, `${id} has no card of its own`);
  },
  'everything between two of them is in the picture, as on a wide page'() {
    for (const n of ['newsletter/newsletter', 'supplier-bills/proposed', 'dubbing/head', 'returns', 'homecare-cover/today', 'renovation-extras/proposed', 'auction-catalogue/proposed', 'solar-installs/proposed', 'agency-reports/proposed']) assert.deepEqual(lines(phone(n).svg), lines(draw(n).svg), n);
  },
  'a way out of a side story says where it goes on'() {
    for (const n of ['landscaping-quotes/proposed', 'law-intake/proposed', 'plant-shop-inbox/today']) has(all(phone(n).svg), ['on to']);
  },
  'whoever has to do with nobody on the way stands under the last step'() {
    const { svg, report: r } = phone(MAIL('\nexternal boss "Head office"\nstore log "Old log"\nboss reads log')); const y = +svg.match(/y="([\d.]+)"[^>]*>Also involved</)[1]; assert(y > foot(r, 'sent') && y < top(r, 'boss')); assert(top(r, 'boss') > foot(r, 'sent')); has(all(node(svg, 'boss')), ['Head office']); has(all(stretch(svg, 'boss|reads|log')), ['reads', 'Old log']); assert(!all(phone(MAIL()).svg).includes('Also involved'));
  },
  'a conductor stands above whoever it conducts, and all of them on one stage'() {
    const { svg, report: r } = phone(`agent lead "Lead" runtime: Claude Code\nagent a "Finder" runtime: Claude Code\ntrigger t "Monday"\nstep x "Find it" by: a ct: 5m\nstep y "Write it" by: a ct: 5m\nend e "Filed"\nt starts lead\nlead runs x "which"\nx -> lead "found"\nlead runs y "outline"\ny -> lead "text"\nlead -> e "report"`); assert(top(r, 'lead') < top(r, 'x') && top(r, 'x') < top(r, 'y')); assert(groups(svg, 'ff-stage').length || svg.includes('ff-stage')); assert.equal(faults(r), ''); has(all(svg), ['Lead', 'Find it', 'Write it']);
  },
  'a lead that sets off the work itself stands on the road'() {
    const { svg, report: r } = phone('title: A small team\nagent lead "Lead" limits: "never sends"\nagent a "Sorter" limits: "never sends"\nagent b "Writer" limits: "never sends"\nstore past "Past answers"\nlead runs a "mails"\nlead runs b "labels"\nlead reads past "how we said it"'); assert.equal(faults(r), ''); assert.equal(on(r, 'lead'), on(r, 'a')); assert(foot(r, 'lead') < top(r, 'a')); has(all(svg), ['mails', 'labels', 'reads', 'Past answers', 'how we said it']);
  },
  'the work goes past its lead, who says below its name what it reads, writes and asks'() {
    const { svg, report: r } = phone(LEAD('\nstore past "Past answers"\nstore log "Log"\nlead reads past "how we said it"\nlead writes log "who did what"\nlead asks clerk "which tone"', 'mail starts lead')); assert.equal(faults(r), ''); assert(!groups(svg, 'class="ff-tile" data-id="clerk"').length, 'whoever is only asked is told there and has no card'); assert.equal(new Set(['mail', 'sort', 'draft', 'send', 'sent'].map(id => on(r, id))).size, 1, 'one road'); assert(on(r, 'lead') > on(r, 'sort') + 60);
    for (const [k, list] of [['lead|reads|past', ['reads', 'Past answers', 'how we said it']], ['lead|writes|log', ['writes to', 'Log', 'who did what']], ['lead|asks|clerk', ['asks', 'Clerk', 'which tone']]]) { const t = stretch(svg, k), y = +t.match(/.*<g transform="translate\([-\d.]+,([-\d.]+)\)">/s)[1]; has(all(t), list); assert(y > top(r, 'lead') && y < top(r, 'sort'), `${k} is told right below the lead`); }
  },
  'the work stands before the stage and not beside what its lead says'() {
    for (const start of ['mail starts lead', 'mail starts sort']) { const { svg } = phone(LEAD('\nstore past "Past answers"\nlead reads past "how we said it"', start)), [from] = stage(svg), at = placed(svg).find(p => p.t === 'one run'); assert(at.y < from, `${start}: the work stands at ${at.y}, the stage begins at ${from}`); }
  },
  'a lead that does not begin stands beside the road, and whoever hands the work back to it says so'() {
    const { svg, report: r } = phone(LEAD().replace('draft -> send "draft"', 'draft -> lead "draft"').replace(/^(step send|end sent|send -> sent|role clerk).*$/gm, '')); assert.equal(faults(r), ''); assert(on(r, 'lead') > on(r, 'sort') + 60 && on(r, 'sort') === on(r, 'draft')); has(all(svg), ['hands to Mail lead']); assert.equal(words(svg).filter(t => /every mail has an answer/.test(t)).length, 1, 'the goal is said once');
  },
  'a question between two steps that a lead runs stands between them, on the same stage'() {
    const { svg, report: r } = phone(LEAD('\ngate kind "What does it say?"\nend no "No answer" status: aside').replace('sort -> draft "sorted mail"', 'sort -> kind "sorted mail"\nkind -> draft "a question" p: 60%\nkind -> draft "a complaint" p: 20% wait: 2h\nkind -> no "only thanks" p: 20%')), [from, till] = stage(svg); assert.equal(faults(r), '');
    assert(top(r, 'kind') > foot(r, 'sort') && foot(r, 'kind') < top(r, 'draft'), 'in the order of the work'); assert.equal(new Set(['sort', 'kind', 'draft', 'send'].map(id => on(r, id))).size, 1, 'one road'); assert(top(r, 'lead') > from && foot(r, 'draft') < till && top(r, 'send') > till, 'the stage ends where the lead has nobody any more');
    has(all(stretch(svg, 'kind|hand|draft')), ['a question', '60%']); has(all(stretch(svg, 'kind|hand|draft|2')), ['a complaint', '20%', 'waits 2h']); has(all(node(svg, 'lead')), ['runs steps 1 and 2']);
  },
  // ---- a change ----
  'today, what changes and the proposal stand on the same places, and none of the three has anything in its way'() {
    for (const [a, b] of pairs) {
      const all = versions(a, b), [was, both, now] = all.map(v => v.report), placed = all[1].svg.match(/(?<=class="ff-tile" data-id=")[^"]*/g); for (const [k, r] of [['today', was], ['changes', both], ['proposed', now]]) assert.equal([r.crossings, ...r.covered, ...r.over].filter(Boolean).join(' '), '', `${b}, ${k}`);
      for (const r of [was, now]) { assert.deepEqual([r.w, r.h], [both.w, both.h], `${b}: one page for all`); for (const id of placed) if (r.box[id]) assert.equal(on(r, id), on(both, id), `${b}: ${id} moves`); }
    }
  },
  'a proposal that changes the order of the steps leaves today its own roads'() {
    const [was, , now] = versions('renovation-extras/today', 'renovation-extras/proposed'); assert.equal(faults(now.report), ''); has(all(was.svg), ['on to']); assert(was.report.bridges <= 2, 'and they hardly cross');
  },
  'what is new, changed and gone has its sign on the card and on the road'() {
    const m = MAIL().replace('ct: 2m wait: 1h', 'ct: 1m wait: 1h').replace('draft "Draft a reply"', 'draft "Draft it"'), [was, both] = versions('a.flow', 'b.flow', false, { 'a.flow': MAIL('\nstep file "File it" by: clerk ct: 1m').replace('send -> sent', 'send -> file\nfile -> sent'), 'b.flow': m });
    has(all(node(both.svg, 'send')), ['Changed', 'was']); has(all(node(both.svg, 'file')), ['Gone']); has(all(node(both.svg, 'draft')), ['Changed', 'was “Draft a reply”']); assert(!all(node(was.svg, 'send')).includes('Changed'));
  },
  // ---- maps inside a step ----
  'the summary of a change ends between two facts and never within one, and a name is not cut at all'() {
    const now = MAIL('\nknowledge past "Past answers to the same question"\nsend reads past').replace('"Read and send" by: clerk ct: 2m wait: 1h', '"Read, correct and send" by: owner ct: 5m wait: until mon, tue, wed, thu, sat cost: 1200.50 EUR role: "knows the customers"') + '\nrole owner "Noa, owner of the bakery and its shop"', t = words(change(MAIL(), now, { portrait: true }).svg), at = t.indexOf('Changed'), says = t.slice(t.indexOf('What changes'), t.indexOf('New mail'));
    has(says.join(' '), ['was “Read and send” now by Noa, owner of the bakery and its shop, was Clerk', '5m work, was 2m · waits until Mon–Thu, Sat, was 1h costs 1200.50 EUR, no cost before']); assert(at > 0 && says.every(l => !l.includes('…') || / · …$|^…$/.test(l)), says.join(' | '));
    for (const [a, b] of pairs) for (const l of words(change(a, b, { portrait: true }).svg)) assert(!/^“[^”]*” (now|no longer)…$/.test(l), `${b}: ${l}`);
  },
  'a map inside a step opens in its place, and the work goes through it'() {
    const level = inside('role p "Pat"\ntrigger t "Book"\nstep a "Read the book" by: p drill: ./in.flow\nstep b "Tell others" by: p ct: 5m\nend e "Told"\nt starts a\na -> b "notes"\nb -> e', IN), { svg, report: r } = opened(level); assert.equal(faults(r), ''); assert(svg.includes('class="ff-minus"'), 'it can be closed again'); const ids = Object.keys(r.box), at = q => ids.find(id => id.endsWith(q));
    for (const [x, y] of [['t', 'read'], ['read', 'note'], ['note', 'b'], ['b', 'e']]) { const [p, q] = [x, y].map(k => (r.box[k] ? k : at('/' + k) || at(k))); assert(top(r, q) > top(r, p), `${y} under ${x}`); assert.equal(on(r, p), on(r, q), `${x} and ${y} on one road`); }
    has(all(svg), ['Read the book', 'Read a page', 'Note it', 'Tell others']); assert(spread(svg)[0] >= 12 && spread(svg)[2] <= r.w - 12);
  },
  'the examples with maps inside open as well, alone and as a change'() {
    for (const n of ['supplier-bills/today', 'supplier-bills/proposed']) { const read = f => { try { return fs.readFileSync(path.join(root, f), 'utf8'); } catch { return null; } }, { report } = opened(N.load(read, n + '.flow')); assert.equal(faults(report), '', n); assert(report.w <= 600); }
    for (const v of versions('supplier-bills/today', 'supplier-bills/proposed', true)) assert.equal(faults(v.report), '');
  },
  // ---- anything goes ----
  'the time rows say how much of it is work, as on a wide page'() {
    const rows = (portrait, m) => words(m({ portrait, bare: true, foot: portrait ? 400 : 1120 }).report.times.map(t => t.svg).join('')).filter(t => /work$/.test(t)).sort(), maps = [o => draw('supplier-bills/today', o), o => change('supplier-bills/today', 'supplier-bills/proposed', o)];
    for (const m of maps) { const [slim, wide] = [true, false].map(p => rows(p, m)); assert.deepEqual(slim, wide); has(slim.join(' '), ['13m of it work', '10m of work']); }
  },
  'a long map is drawn in a moment'() { const t = Date.now(), { report } = phone(chain(150)); assert(Date.now() - t < 5000); assert.equal(faults(report), ''); assert.equal(report.w, 540); },
  'a lead with any number of agents, however the work goes between them: nothing in the way, and nobody without a number'() {
    let seed = 7; const rnd = n => (seed = (seed * 48271) % 2147483647) % n, does = ['Sort it', 'Write the draft', 'Check the facts', 'Plan the week', 'Find the supplier'];
    for (let k = 0; k < 40; k++) {
      const n = 2 + rnd(4), hub = !rnd(3), asks = rnd(2) ? rnd(n - 1) : -1, ids = Array.from({ length: n }, (_, i) => `s${i}`), t = ['title: A team', 'agent lead "Team lead" goal: "all of it is answered" limits: "never sends"', 'role owner "Owner"', 'store past "Old answers"', 'trigger t "A mail comes in"', 'end e "Sent" status: done', 'step out "Read and send" by: owner ct: 3m wait: 5h', ...ids.flatMap((s, i) => [`agent a${i} "Agent ${i}" limits: "never sends"`, `step ${s} "${does[i]}" by: a${i}${rnd(3) ? ` ct: ${1 + rnd(9)}m` : ''}`]), ...(asks < 0 ? [] : ['gate g "What does it say?"', 'end no "No answer" status: aside'])];
      const go = (a, b, w) => (asks >= 0 && a === ids[asks] ? [`${a} -> g "${w}"`, `g -> ${b} "a question" p: 80%`, 'g -> no "only thanks" p: 20%'] : [`${a} -> ${b} "${w}"`]);
      if (hub) t.push('t starts lead', ...ids.flatMap((s, i) => [`lead runs ${s} "paper ${i}"`, ...go(s, 'lead', `paper ${i + 1}`)]), 'lead -> out "the answer"'); else t.push(rnd(2) ? 't starts lead' : 't starts s0', ...ids.map(s => `lead runs ${s}`), ...ids.flatMap((s, i) => go(s, ids[i + 1] || 'out', `paper ${i + 1}`)));
      t.push('out -> e "answer"', ...['lead reads past "how we answered"', 'lead asks owner "which tone"', `s${rnd(n)} reads past`, `out back s${rnd(n)} "wrong tone" p: 10%`].filter(() => rnd(2)));
      for (const portrait of [true, false]) { const { svg, report: r } = draw(t.join('\n'), { portrait }); assert.equal(faults(portrait ? r : { ...r, bridges: Math.max(0, r.bridges - 1) }), '', `${portrait ? 'on a phone' : 'wide'}:\n${t.join('\n')}`); ids.forEach((s, i) => assert.equal((node(svg, s).match(/ data-no="([^"]*)"/) || [])[1], String(i + 1), `${s} in\n${t.join('\n')}`)); has(all(node(svg, 'lead')), [`runs steps 1 ${n > 2 ? 'to' : 'and'} ${n}`]); }
    }
  },
  'maps of any shape can be drawn: nobody stands on anybody, and nobody is left out'() {
    let seed = 11; const rnd = n => (seed = (seed * 48271) % 2147483647) % n;
    for (let k = 0; k < 60; k++) {
      const n = 3 + rnd(9), kinds = Array.from({ length: n }, (_, i) => (i === n - 1 ? 'end' : ['step', 'step', 'step', 'gate', 'end', 'store', 'person'][rnd(7)])), t = ['role p "Pat"', 'trigger t "Go"', ...kinds.map((q, i) => `${q} n${i} "${q} ${i}"${q === 'step' ? ' by: p ct: 5m' : ''}`), 't -> n0'], met = new Set(['t|n0']);
      for (let e = 0; e < n + rnd(n); e++) { const a = rnd(n), b = rnd(n), key = `n${a}|n${b}`; if (a === b || met.has(key) || kinds[a] === 'end') continue; met.add(key); t.push(kinds[b] === 'store' ? `n${a} reads n${b} "it"` : rnd(6) ? `n${a} -> n${b} "paper ${e}"` : `n${a} back n${b} "again" p: 10%`); }
      const { g, svg, report: r } = phone(t.join('\n')), ids = Object.keys(r.box).filter(id => g.nodes.find(q => q.id === id).kind !== 'store' && svg.includes(`class="ff-tile" data-id="${id}"`)); assert(!/NaN|undefined|Infinity/.test(svg.replace(/>[^<]*</g, '><')), t.join('\n')); for (const q of g.nodes) if (q.kind !== 'role') has(all(svg), [q.name]);
      const card = id => r.box[id].glyph, over = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 3 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 3; ids.forEach((a, i) => ids.slice(i + 1).forEach(b => assert(!over(card(a), card(b)), `${a} and ${b} stand on each other: ${card(a).map(Math.round)} ${card(b).map(Math.round)} in\n${t.join('\n')}`)));
    }
  },
};
module.exports = go(tests);
