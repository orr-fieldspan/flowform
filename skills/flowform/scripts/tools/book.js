// One self-contained page: a map, the maps inside it, and optionally a proposal with its changes.
// Tap a node for its notes; nodes with a map inside open it. notes: { "<map>": { "<node id>": { k, loop, knows, lives, learns } } }
const { esc } = require('./flowform.js');

function book({ main, proposed, changes, notes = {}, draw, font = '' }) {
  const pages = {}; let uid = 0;
  const add = (key, m) => {
    pages[key] = { title: m.g.title, sub: m.g.volume || '', svg: draw(m, { uid: 'p' + uid++ }), drill: {} };
    for (const [f, c] of Object.entries(m.maps)) { const k = f.replace(/^.*\//, '').replace(/\.flow$/, ''); pages[key].drill[f] = k; if (!pages[k]) add(k, c); }
  };
  add('main', main);
  if (proposed) add('proposed', proposed);
  if (changes) pages.changes = { title: proposed.g.title, sub: 'What the proposal adds, removes and changes', svg: changes, drill: pages.proposed.drill };
  const about = `An interactive, nested process map: ${main.g.title}. Tap a step to see what it knows, where that knowledge lives and whether it learns; steps marked with a plus open the map inside them.${proposed ? ' Switch between how it works today, the proposal, and what changes.' : ''} Isometric diagram with a legend and the time each way through takes.`;
  const data = JSON.stringify({ pages, notes }).replace(/</g, '\\u003c');
  const tabs = proposed ? `<div class="tabs" id="tabs"><button data-v="main">Today</button><button data-v="proposed">Proposed</button>${changes ? '<button data-v="changes">What changes</button>' : ''}</div>` : '';
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(main.g.title)}</title><meta name="claude:search" content="${esc(about)}">${font}
<style>
:root{color-scheme:light;--ink:#151514;--mute:#6f6d67;--line:#e3e2dd;--bg:#f6f6f3}
*{box-sizing:border-box}body{margin:0;background:var(--bg);font:15px/1.45 "Hanken Grotesk",system-ui,sans-serif;color:var(--ink)}
button{font:inherit;cursor:pointer}button:focus-visible,.ff-node:focus-visible{outline:3px solid #4f46e5;outline-offset:2px}
header{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;padding:14px 20px 0;min-height:52px}
.tabs{display:inline-flex;background:#fff;border:1px solid var(--line);border-radius:999px;padding:3px}.tabs button{border:0;background:none;font-size:14px;font-weight:600;padding:6px 14px;border-radius:999px;color:var(--mute)}.tabs button.on{background:var(--ink);color:#fff}
.crumbs{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:14px}.crumbs button{border:0;background:none;color:#4f46e5;font-weight:700;padding:4px 0}
main{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:14px;padding:12px 20px 20px}
.stage{background:#fff;border:1px solid var(--line);border-radius:18px;overflow:auto}.stage svg{display:block;width:100%;height:auto;min-width:860px;transition:opacity .2s}
.ff-node{cursor:pointer}.ff-node:focus:not(:focus-visible){outline:none}.ff-node:hover .ff-hit,.ff-node.sel .ff-hit{stroke:#4f46e5;stroke-width:2;stroke-dasharray:6 5;fill:rgba(79,70,229,.05)}
aside{background:#fff;border:1px solid var(--line);border-radius:18px;padding:18px;align-self:start;position:sticky;top:12px}aside h2{margin:0 0 4px;font-size:18px;line-height:1.25}aside p{margin:6px 0 0}
.k{font-size:13px;font-weight:700;color:var(--mute);margin-top:12px}.pill{display:inline-block;font-size:12.5px;font-weight:700;color:#fff;border-radius:999px;padding:2px 10px;margin:6px 6px 0 0}
.go{margin-top:14px;width:100%;border:0;background:#4f46e5;color:#fff;font-weight:700;padding:11px;border-radius:12px}.list{display:grid;gap:6px;margin-top:10px}.list div{display:flex;justify-content:space-between;border-top:1px solid var(--line);padding-top:6px;font-size:14px}
@media(max-width:900px){main{grid-template-columns:minmax(0,1fr);padding:12px}aside{position:static;grid-row:1}header{padding:12px 12px 0}}
@media(prefers-reduced-motion:reduce){.stage svg{transition:none}.anim{display:none}}
</style></head><body>
<header>${tabs}<nav class="crumbs" id="crumbs"></nav></header><main><div class="stage" id="stage"></div><aside id="side" aria-live="polite"></aside></main>
<script type="application/json" id="data">${data}</script>
<script>
const {pages,notes}=JSON.parse(document.getElementById('data').textContent),$=i=>document.getElementById(i);let stack=['main'],sel=null;
const WHERE={written:['Written down','#15803d'],head:['In someone\\'s head','#b45309'],lost:['Lost','#b91c1c'],external:['Outside the company','#57606f']},LOOP={closed:['Learns from every case','#15803d'],partial:['Learns sometimes','#b45309'],broken:['Does not learn','#b91c1c']};
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const top_=()=>stack[stack.length-1],noteOf=(m,id)=>(notes[m]||{})[id]||(m==='changes'?(notes.proposed||{})[id]||(notes.main||{})[id]:null);
function overview(m){const s=$('side');s.replaceChildren(el('h2','','Tap any step'));s.append(el('p','','Steps marked + open the map inside them.'));
 const v=Object.values(notes[m==='changes'?'proposed':m]||{});if(!v.length)return;s.append(el('div','k','Where the know-how lives'));const l=el('div','list');
 for(const k in WHERE){const n=v.filter(x=>x.k===k).length;if(!n)continue;const d=el('div');d.append(el('span','',WHERE[k][0]),el('b','',n));l.append(d)}
 const d=el('div');d.append(el('span','','Steps that do not learn'),el('b','',v.filter(x=>x.loop==='broken').length));l.append(d);s.append(l)}
function card(m,n){const id=n.dataset.id,k=noteOf(m,id),s=$('side');s.replaceChildren(el('h2','',n.dataset.name));
 if(k){for(const [t,c] of [WHERE[k.k],LOOP[k.loop]]){if(!t)continue;const p=el('span','pill',t);p.style.background=c;s.append(p)}for(const [h,t] of [['Knows',k.knows],['Where it lives',k.lives],['How it learns',k.learns]])if(t)s.append(el('div','k',h),el('div','',t))}else s.append(el('p','','No notes for this step yet.'));
 const d=pages[m].drill[n.dataset.drill];if(d){const b=el('button','go','Open the map inside');b.onclick=()=>dive(d);s.append(b)}}
function draw(){const m=top_();$('stage').innerHTML=pages[m].svg;$('stage').scrollTo(0,0);sel=null;
 document.querySelectorAll('#tabs button').forEach(b=>{b.classList.toggle('on',b.dataset.v===stack[0]);b.setAttribute('aria-pressed',b.dataset.v===stack[0])});
 const c=$('crumbs');c.replaceChildren();if(stack.length>1)stack.forEach((x,i)=>{if(i<stack.length-1){const b=el('button','',pages[x].title);b.onclick=()=>{stack=stack.slice(0,i+1);draw()};c.append(b,el('span','','›'))}else c.append(el('b','',pages[x].title))});
 document.querySelectorAll('#stage .ff-node').forEach(n=>{n.setAttribute('tabindex','0');n.setAttribute('role','button');n.setAttribute('aria-label',n.dataset.name);
  const pick=e=>{e.stopPropagation();const d=pages[m].drill[n.dataset.drill];if(sel===n&&d)return dive(d);document.querySelectorAll('.ff-node.sel').forEach(x=>x.classList.remove('sel'));n.classList.add('sel');sel=n;card(m,n)};
  n.onclick=pick;n.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();pick(e)}}});overview(m)}
function dive(k){stack.push(k);draw()}
$('stage').onclick=()=>{document.querySelectorAll('.ff-node.sel').forEach(x=>x.classList.remove('sel'));sel=null;overview(top_())};
if($('tabs'))$('tabs').onclick=e=>{const v=e.target.dataset.v;if(v){stack=[v];draw()}};
draw();
</script></body></html>`;
}
module.exports = { book };
