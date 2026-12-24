// One self-contained page: a map at full width, the maps inside it, and optionally a proposal with its changes. A tap on
// anything opens what the map knows about it; a phone gets the upright drawing.
// notes: { "<map>": { "<node id>": { k, loop, knows, lives, learns } } }, every field optional
const ff = require('./flowform.js'), { linkKey, byId, endsAs, facts: resolve, shared, online } = require('./parse.js'), { KIND, ENDNAME, REVIEW, show, pick, effort, price } = require('./nodes.js'), { facts: told } = require('./lines.js'), { path } = require('./path.js'), { list, using } = require('./words.js'), { esc } = ff;

// What a map says about one of its nodes, as [heading, lines]. The numbers of the steps are those on the picture.
// A line is a string, or { text, href } where it leads somewhere. home: where the map stands on the web, as online() takes it.
function facts(n, { g, R }, { at, on } = path(g, R), home) {
  const by = byId(g.nodes), a = n.a, all = resolve(g), f = all[n.id], team = shared(g, all), own = n.kind === 'step' && by[a.by] ? by[a.by] : n, free = ['trigger', 'gate', 'end'].includes(n.kind), zone = g.zones.find(z => z.id === f.on);
  const kind = n.kind === 'end' ? ENDNAME[endsAs(n)] : n.kind === 'external' && a.form === 'system' ? 'Outside software' : own !== n ? `Done by ${own.name}` : KIND[n.kind];
  // what is read comes in, although the link starts at the reader
  const into = l => (l.type === 'reads' ? l.from : l.to) === n.id, tell = l => { const no = on[linkKey(l)], end = l.from === n.id ? l.to : l.from, other = `${at[end] ? at[end] + ' ' : ''}${by[end].name}`; return `${no ? no + '  ' : ''}${!l.label ? other : into(l) ? `${l.label}, from ${other}` : `${l.label} → ${other}`}${Object.values(told(l)).filter(Boolean).map(v => ', ' + v).join('')}`; }, mine = g.links.filter(l => l.from === n.id || l.to === n.id);
  const ends = R.paths.filter(p => p.end && p.end.id === n.id), times = [...new Set(ends.filter(p => p.total).map(p => ff.fmt(p.total)))], share = ends.length && R.paths.length > 1 && ends.every(p => p.share != null) ? ends.reduce((t, p) => t + p.share, 0) : null;
  // one product can run several agents, and one model can serve them: name the others
  const with_ = (k, does) => { const q = f[k], others = q ? (team[k].find(t => (q.id ? t.id === q.id : t.name === q.name)) || { agents: [] }).agents.filter(id => id !== own.id) : []; return q ? [q.name + (others.length ? `, which also ${does} ${list(others.map(id => by[id].name), 'and')}` : '')] : []; };
  const rest = [effort(a), price(a), a.wait && `waits ${show(a.wait)}`, +own.a.holders > 1 && `${own.a.holders} people`, pick(REVIEW, a.review) && REVIEW[a.review][0], own.a.api === 'none' && 'by hand, there is no API', f.as && `logs in as ${(by[f.as] || { name: f.as }).name}`].filter(Boolean);
  return { kind: [kind, zone && !free && `${zone.kind === 'local' ? 'on' : 'in'} ${zone.name}`].filter(Boolean).join(', '), role: a.role || (own !== n && own.a.role) || '', rows: [
    // first how the job is done, then what comes and goes, then what it stands on
    ['Goal', own.a.goal ? [own.a.goal] : []], ['How it is done', (f.way || []).map((p, i) => (f.way.length > 1 ? `${i + 1}  ` : '') + p.text)], ['Can use', using(f.uses)],
    ...[['Skill', true], ['Instructions', false]].map(([h, skill]) => [h, (f.links || []).filter(l => !!l.skill === skill).map(l => { const o = online(l, home); return o.href ? { text: l.name, href: o.href } : l.file || l.name; })]),
    ['Limits', f.limits ? [f.limits] : []], ['How often', share == null ? [] : [`${ff.pct(share, R.digits)} of ${ff.many(g.unit || 'run')}`]], ['After', n.kind === 'end' ? times : []],
    ['Comes in', mine.filter(into).map(tell)], [n.kind === 'gate' ? 'Ways out' : 'Goes out', mine.filter(l => !into(l)).map(tell)],
    ['Runs on', with_('runtime', 'runs')], ['Model', with_('model', 'serves')], ['Good to know', rest]].filter(r => r[1].length) };
}

// draw(map, options) and changes(options) return pictures; both are drawn twice, across and upright
function book({ main, proposed, changes, notes = {}, home, draw, face = '', theme = 'light' }) {
  const pages = {}; let uid = 0;
  const twice = f => [f({ uid: `p${uid}`, theme: 'page', portrait: false }), f({ uid: `p${uid++}t`, theme: 'page', portrait: true })];
  const tell = m => { const way = path(m.g, m.R); return Object.fromEntries(m.g.nodes.map(n => [n.id, facts(n, m, way, home && home(m))])); };
  const add = (key, m) => {
    pages[key] = { title: m.g.title, svg: twice(o => draw(m, o)), about: tell(m), drill: {} };
    for (const [f, c] of Object.entries(m.maps)) { const k = f.replace(/^.*\//, '').replace(/\.flow$/, ''); pages[key].drill[f] = k; if (!pages[k]) add(k, c); }
  };
  add('main', main);
  if (proposed) add('proposed', proposed);
  if (proposed && changes) pages.changes = { title: proposed.g.title, svg: twice(changes), about: { ...pages.main.about, ...pages.proposed.about }, drill: { ...pages.main.drill, ...pages.proposed.drill } };
  const inside = Object.keys(pages.main.drill).length > 0, about = `An interactive process map: ${main.g.title}. Tap anything to read what it does, what it gets and how long it takes${inside ? '; steps with a magnifier open the map inside them' : ''}.${proposed ? ' Switch between how it works today, the proposal, and what changes.' : ''}`;
  const data = JSON.stringify({ pages, notes }).replace(/</g, '\\u003c');
  const tabs = proposed ? `<div class="tabs" id="tabs"><button data-v="main">Today</button><button data-v="proposed">Proposed</button>${changes ? '<button data-v="changes">What changes</button>' : ''}</div>` : '';
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(main.g.title || 'Process map')}</title><meta name="claude:search" content="${esc(about)}">
<style>${face}
${ff.css(theme, ':root')}
:root{color-scheme:${theme === 'auto' ? 'light dark' : theme}}
*{box-sizing:border-box}body{margin:0;background:var(--floor2);font:15px/1.45 "Hanken Grotesk",system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--ink);-webkit-text-size-adjust:100%}
button{font:inherit;color:inherit;cursor:pointer}button:focus-visible,.ff-node:focus-visible{outline:3px solid var(--drill);outline-offset:2px;border-radius:14px}
header{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;padding:12px 16px}header:not(:has(button:not([hidden]))){display:none}
.tabs{display:inline-flex;background:var(--card);border:1px solid var(--line);border-radius:999px;padding:3px}.tabs button{border:0;background:none;font-size:14px;font-weight:600;padding:7px 15px;border-radius:999px;color:var(--mute)}.tabs button.on{background:var(--ink);color:var(--card)}
.crumbs{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:14px}.crumbs button{border:0;background:none;color:var(--drill);font-weight:700;padding:6px 0}
.pause{margin-left:auto;display:flex;gap:7px;align-items:center;background:var(--card);border:1px solid var(--line);border-radius:999px;font-size:14px;font-weight:600;padding:7px 15px 7px 12px;color:var(--mute)}
.stage{overflow:hidden}.stage svg{display:block;width:100%;height:auto;margin:0 auto;animation:in .34s cubic-bezier(.2,.7,.2,1);transform-origin:var(--x,50%) var(--y,30%)}@keyframes in{from{opacity:0;transform:scale(var(--z,.985))}}
.ff-node{cursor:pointer}.ff-node:focus:not(:focus-visible){outline:none}.ff-node:hover .ff-hit,.ff-node.sel .ff-hit{stroke:var(--drill);stroke-width:2;fill:var(--drill);fill-opacity:.05}
.ff-team{cursor:pointer}.team .ff-node:not(.lit),.team .ff-tile:not(.lit),.team .ff-link,.team .ff-words,.team .anim{opacity:.22}.ff-node,.ff-tile,.ff-link,.ff-words{transition:opacity .2s}
.quiet .ff-float,.quiet .ff-eye{animation-play-state:paused!important}
aside{position:fixed;right:16px;top:16px;width:min(340px,calc(100vw - 32px));max-height:calc(100dvh - 32px);overflow:auto;background:var(--card);border:1px solid var(--line);border-radius:20px;padding:18px 20px 20px;box-shadow:0 18px 50px rgb(15 18 35/.22),0 2px 6px rgb(15 18 35/.1);transition:transform .26s cubic-bezier(.2,.7,.2,1),opacity .2s,visibility 0s .26s;transform:translateX(24px);opacity:0;visibility:hidden}
aside.on{transform:none;opacity:1;visibility:visible;transition-delay:0s}aside h2{margin:0 40px 2px 0;font-size:19px;line-height:1.25}aside p{margin:2px 0 0;color:var(--mute)}
.x{position:absolute;right:12px;top:12px;width:36px;height:36px;border:0;border-radius:18px;background:var(--floor2);font-size:20px;line-height:1}
h3{font-size:13px;font-weight:700;color:var(--mute);margin:14px 0 2px}aside ul{list-style:none;margin:0;padding:0}aside li{padding:2px 0;white-space:pre-wrap;overflow-wrap:anywhere}aside a{color:var(--drill);font-weight:700}
.pill{display:inline-block;font-size:12.5px;font-weight:700;color:var(--card);border-radius:999px;padding:3px 11px;margin:10px 6px 0 0}
.go{margin-top:16px;width:100%;border:0;background:var(--drill);color:var(--card);font-weight:700;padding:12px;border-radius:14px}
.know{display:flex;flex-wrap:wrap;gap:6px 26px;align-items:baseline;padding:14px 32px 22px}.know h3{margin:0}.know b{font-size:18px;margin-right:6px}
@media(max-width:700px){aside{left:8px;right:8px;top:auto;bottom:8px;width:auto;max-height:64dvh;transform:translateY(24px)}.know{padding:12px 16px 20px}}
@media(prefers-reduced-motion:reduce){.stage svg,aside{animation:none;transition:none}.pause{display:none!important}}
@media print{header,aside{display:none!important}body{background:none}}
</style></head><body>
<header>${tabs}<nav class="crumbs" id="crumbs" aria-label="Where this map is"></nav><button class="pause" id="pause" hidden></button></header>
<main><div class="stage" id="stage"></div><section class="know" id="know" hidden></section></main><aside id="side" aria-live="polite"></aside>
<script type="application/json" id="data">${data}</script>
<script>
const {pages,notes}=JSON.parse(document.getElementById('data').textContent),$=i=>document.getElementById(i),stage=$('stage'),side=$('side');let stack=['main'],sel=null,quiet=false,tall=null;
const WHERE={written:['Written down','added'],head:['In someone\\'s head','store'],lost:['Lost','lost'],external:['Outside the company','outside']},LOOP={closed:['Learns from every case','added'],partial:['Learns sometimes','store'],broken:['Does not learn','lost']};
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e},has=(o,k)=>k&&Object.hasOwn(o,k)?o[k]:null;
const here=()=>stack[stack.length-1],noteOf=(m,id)=>has(has(notes,m)||{},id)||(m==='changes'?has(notes.proposed||{},id)||has(notes.main||{},id):null);
const narrow=()=>innerWidth<700;
function close(){side.classList.remove('on');if(sel)sel.classList.remove('sel');sel=null}
function open(m,n){
  const id=n.dataset.id,f=pages[m].about[id]||{kind:'',role:'',rows:[]},k=noteOf(m,id)||{},x=el('button','x','×');if(sel)sel.classList.remove('sel');sel=n;n.classList.add('sel');x.setAttribute('aria-label','Close');x.onclick=()=>{const s=sel;close();if(s)s.focus({preventScroll:true})};
  side.replaceChildren(x,el('h2','',[n.dataset.no,n.dataset.name].filter(Boolean).join('  ')),el('p','',[f.kind,f.role].filter(Boolean).join(' · ')));
  for(const t of [has(WHERE,k.k),has(LOOP,k.loop)])if(t){const p=el('span','pill',t[0]);p.style.background='var(--'+t[1]+')';side.append(p)}
  for(const [h,t] of [['What it takes to know',k.knows],['Where that knowledge lives',k.lives],['How it learns',k.learns],...f.rows]){if(!t)continue;side.append(el('h3','',h));const u=el('ul');for(const s of [t].flat()){const i=el('li','',s.href?null:s);if(s.href){const a=el('a','',s.text+' ↗');a.href=s.href;a.target='_blank';a.rel='noopener noreferrer';i.append(a)}u.append(i)}side.append(u)}
  const d=has(pages[m].drill,n.dataset.drill);if(d){const b=el('button','go','Open the map inside');b.onclick=()=>dive(d,n);side.append(b)}
  side.classList.add('on');side.scrollTop=0}
function know(m){const s=$('know'),v=Object.values(notes[m==='changes'?'proposed':m]||{});s.hidden=!v.length;if(!v.length)return;s.replaceChildren(el('h3','','Where the know-how lives'));
  const put=(n,t)=>{if(!n)return;const d=el('span');d.append(el('b','',n),document.createTextNode(t));s.append(d)};for(const k in WHERE)put(v.filter(x=>x.k===k).length,WHERE[k][0].toLowerCase());{const n=v.filter(x=>x.loop==='broken').length;put(n,n===1?'step that does not learn':'steps that do not learn')}}
function still(){const s=stage.querySelector('svg'),b=$('pause'),moves=!!s.querySelector('.anim,.ff-float');b.hidden=!moves;stage.classList.toggle('quiet',quiet);if(quiet)s.pauseAnimations();else s.unpauseAnimations();b.innerHTML=(quiet?'<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1.5v11l9-5.5z" fill="currentColor"/></svg>':'<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M4 2v10M10 2v10" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>')+(quiet?'Play':'Pause')}
function draw(at){
  const m=here(),page=pages[m];tall=narrow();close();stage.style.cssText=at?'--z:.25;--x:'+at[0]+'px;--y:'+at[1]+'px':'';stage.innerHTML=page.svg[+tall];
  const s=stage.querySelector('svg');s.setAttribute('role','group');s.style.maxWidth=s.viewBox.baseVal.width*1.35+'px';
  document.querySelectorAll('#tabs button').forEach(b=>{b.classList.toggle('on',b.dataset.v===stack[0]);b.setAttribute('aria-pressed',b.dataset.v===stack[0])});
  const c=$('crumbs');c.replaceChildren();if(stack.length>1)stack.forEach((x,i)=>{if(i<stack.length-1){const b=el('button','',pages[x].title);b.onclick=()=>{stack=stack.slice(0,i+1);draw()};c.append(b,el('span','','›'))}else c.append(el('b','',pages[x].title))});
  stage.querySelectorAll('.ff-node').forEach(n=>{const f=page.about[n.dataset.id];n.setAttribute('tabindex','0');n.setAttribute('role','button');n.setAttribute('aria-label',[n.dataset.name,f&&f.kind].filter(Boolean).join(', '));
    const pick=e=>{e.stopPropagation();const d=has(page.drill,n.dataset.drill);if(d&&(sel===n||e.target.closest('.ff-plus')))return dive(d,n);if(sel===n)return close();open(m,n)};
    n.onclick=pick;n.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(e)}}});
  // everything that one product runs, or one model serves
  stage.querySelectorAll('.ff-team').forEach(t=>{const [k,v]=Object.entries(t.dataset)[0],on=y=>{stage.classList.toggle('team',y);stage.querySelectorAll('.ff-node,.ff-tile').forEach(n=>n.classList.toggle('lit',y&&n.dataset[k]===v))};let held=false;t.onmouseenter=()=>on(true);t.onmouseleave=()=>held||on(false);t.onclick=e=>{e.stopPropagation();held=!held;on(held)}});
  know(m);still()}
function dive(k,n){const a=stage.getBoundingClientRect(),b=n.getBoundingClientRect();stack.push(k);draw([b.left+b.width/2-a.left,b.top+b.height/2-a.top]);scrollTo({top:0})}
stage.onclick=close;$('pause').onclick=()=>{quiet=!quiet;still()};addEventListener('keydown',e=>{if(e.key==='Escape')close()});
addEventListener('resize',()=>{if(narrow()!==tall)draw()});
if($('tabs'))$('tabs').onclick=e=>{const v=e.target.dataset.v;if(v){stack=[v];draw()}};
draw();
</script></body></html>`;
}
module.exports = { book, facts };
