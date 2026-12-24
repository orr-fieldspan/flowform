// Flowform: parse .flow text, lay it out, render SVG, and diff two versions.
const F=require('./lib.js');const {Q,K,E,GL,link,label,floor,plate,zone,actsAs,badge}=F;
const KINDS=['person','agent','model','system','store','item','resource','queue','pool','trigger'];
const VERBS={'->':'hand','hands':'hand','reads':'reads','writes':'writes','back':'rework','starts':'event','waits':'wait','runs':'runs'};
function attrs(s){const o={};s=(s||'').trim();if(!s)return o;for(const part of s.split(/\s+(?=[\w-]+:(?:\s|$))/)){const m=part.match(/^([\w-]+):\s*(.*)$/);if(!m)throw new Error('flowform: cannot read "'+part+'"');o[m[1]]=m[2].replace(/^"|"$/g,'').trim()}return o}
function parse(text){const g={zones:[],nodes:[],links:[],title:''};
 for(let raw of (text||'').split('\n')){const line=raw.replace(/\s+#(\s.*)?$/,'').replace(/^#.*$/,'').trim();if(!line)continue;
  let m;
  if((m=line.match(/^title:\s*(.+)$/))){g.title=m[1];continue}
  if((m=line.match(/^zone\s+(\w+)\s+"([^"]+)"\s*(.*)$/))){g.zones.push({id:m[1],name:m[2],...attrs(m[3])});continue}
  if((m=line.match(/^(\w+)\s+(\w+)\s+"([^"]+)"\s*(.*)$/))&&KINDS.includes(m[1])){g.nodes.push({id:m[2],kind:m[1],name:m[3],a:attrs(m[4])});continue}
  if((m=line.match(/^(\w+)\s+(->|hands|reads|writes|back|starts|waits|runs)\s+(\w+)\s*(?:"([^"]*)")?\s*(.*)$/))){g.links.push({from:m[1],type:VERBS[m[2]],to:m[3],label:m[4]||'',a:attrs(m[5]||'')});continue}
  throw new Error('flowform: cannot read line: '+raw)}
 const ids=new Set(g.nodes.map(n=>n.id));for(const l of g.links)for(const k of [l.from,l.to,l.a.via])if(k&&!ids.has(k))throw new Error(`flowform: link names unknown actor "${k}"`);
 return g}
// ---- layout: work flows left to right and wraps into rows; stores sit under whoever uses them ----
function layout(g,opt={}){const hub=g.links.find(l=>l.type=='runs')?.from;if(hub)return ring(g,hub,opt);const per=opt.perRow||5,DX=250,DY=200;
 const sat=new Set(g.nodes.filter(n=>['store','resource','pool'].includes(n.kind)&&g.links.every(l=>(l.from!=n.id&&l.to!=n.id)||l.type=='reads'||l.type=='writes')).map(n=>n.id));
 const core=g.nodes.map(n=>n.id).filter(i=>!sat.has(i));const E2=[];
 for(const l of g.links){if(l.type=='rework'||sat.has(l.from)||sat.has(l.to))continue;const e=l.type=='reads'?[l.to,l.from]:[l.from,l.to];if(e[0]!==e[1])E2.push(e)}
 const st={},keep=[];const visit=u=>{st[u]=1;for(const [a,b] of E2.filter(e=>e[0]==u)){if(st[b]==1)continue;keep.push([a,b]);if(!st[b])visit(b)}st[u]=2};
 core.filter(i=>!E2.some(e=>e[1]==i)).concat(core).forEach(i=>{if(!st[i])visit(i)});
 const inn={};core.forEach(i=>inn[i]=[]);keep.forEach(([a,b])=>inn[b].includes(a)||inn[b].push(a));
 const rank={};const R=i=>rank[i]??(rank[i]=inn[i].length?Math.max(...inn[i].map(R))+1:0);
 // time order wins: rank = first appearance in the ordered hand-offs (file order); the rest fall back to flow depth
 const seq=opt.seq?opt.seq.filter(k=>!sat.has(k)&&g.nodes.some(n=>n.id==k)):[];if(!opt.seq)for(const l of g.links)if(['hand','event','wait'].includes(l.type))for(const k of [l.from,l.to])if(!sat.has(k)&&!seq.includes(k))seq.push(k);
 seq.forEach((k,i)=>rank[k]=i);core.forEach(i=>{if(rank[i]==null){const nb=g.links.filter(l=>l.from==i||l.to==i).map(l=>l.from==i?l.to:l.from).filter(k=>rank[k]!=null);rank[i]=nb.length?Math.max(...nb.map(k=>rank[k])):0}});
 const cols=[];core.forEach(i=>{(cols[rank[i]]=cols[rank[i]]||[]).push(i)});for(let r=0;r<cols.length;r++)cols[r]=cols[r]||[];
 const satOf={};for(const id of sat){const l=g.links.find(l=>(l.from==id||l.to==id)&&!sat.has(l.from==id?l.to:l.from));const host=l?(l.from==id?l.to:l.from):core[0];(satOf[host]=satOf[host]||[]).push(id)}
 const rows=Math.ceil(cols.length/per),P={};let y0=150;
 for(let r=0;r<rows;r++){const cs=cols.slice(r*per,(r+1)*per),h=Math.max(...cs.map(c=>c.length));const hasSat=cs.some(c=>c.some(i=>satOf[i]));
  cs.forEach((c,k)=>c.forEach((id,m)=>{const kk=r%2?per-1-k:k,x=150+kk*DX,y=y0+m*DY+kk*14;P[id]=[x,y];(satOf[id]||[]).forEach((sid,q)=>{P[sid]=[x+(kk==per-1?-110:110)+(q%2?70:0),y+DY*.62+Math.floor(q/2)*90]})}));
  y0+=h*DY+(hasSat?DY*.8:0)+40}
 const xs=Object.values(P).map(p=>p[0]),ys=Object.values(P).map(p=>p[1]);const top=Math.min(...ys)-150;for(const k in P)P[k][1]-=top;return {P,W:Math.max(...xs)+170,H:Math.max(...ys)-top+130}}
// ---- time: "~5h", "40m", "1h10m", "2d" -> minutes ----
const mins=t=>{if(!t)return 0;let m=0,r=/(\d+(?:\.\d+)?)\s*(d|h|m|s)/g,x;while((x=r.exec(t)))m+=+x[1]*({d:1440,h:60,m:1,s:1/60})[x[2]];return m};
const fmt=m=>{m=Math.round(m);if(m<60)return m+'m';const h=Math.floor(m/60),r=m%60;return h>=48?`${(h/24).toFixed(1).replace(/\.0$/,'')}d`:h+'h'+(r?` ${r}m`:'')};
// the ordered run: file order of hand-offs, triggers and waits; each visit = wait before + work by the receiver
function run(g){const by=Object.fromEntries(g.nodes.map(n=>[n.id,n]));const hub=g.links.find(l=>l.type=='runs')?.from,ran=new Set(g.links.filter(l=>l.type=='runs').map(l=>l.to));const seq=hub?g.links.filter(l=>l.type=='runs'||(['hand','event','wait'].includes(l.type)&&!ran.has(l.to)&&l.from!==hub)):g.links.filter(l=>['hand','event','wait'].includes(l.type));const v=[];
 if(seq.length){const f=by[seq[0].from];if(f.kind!=='trigger')v.push({id:f.id,name:f.name,kind:f.kind,wait:0,ct:mins(f.a.ct)})}
 seq.forEach((l,i)=>{const n=by[l.to];v.push({id:n.id,name:n.name,kind:n.kind,wait:mins(l.a.wait),ct:mins(l.a.ct||n.a.ct),num:i+1,key:`${l.from}|${l.type}|${l.to}`})});
 const rw=g.links.filter(l=>l.type=='rework'&&l.a.rework);return {v,total:v.reduce((s,x)=>s+x.wait+x.ct,0),work:v.reduce((s,x)=>s+x.ct,0),rw}}
const KC={person:K.person,agent:'#3d4cf0',model:K.model,system:K.system,store:K.store,trigger:'#a8a29e',item:'#a8a29e',queue:'#a8a29e',pool:'#a8a29e',resource:'#a8a29e'};
function ribbon(R,x,y,w,title,scaleMax,hl,noNum){const tot=scaleMax||R.total||1,k=w/tot;let s=`<text x="${x}" y="${y-12}" font-size="14" font-weight="800" fill="var(--ink)">${title}</text><text x="${x+w}" y="${y-12}" text-anchor="end" font-size="14" font-weight="800" fill="var(--ink)">${fmt(R.total)} end to end<tspan font-weight="500" fill="var(--mute)">  ·  ${fmt(R.work)} working, ${fmt(R.total-R.work)} waiting</tspan></text>`;
 s+=`<rect x="${x}" y="${y}" width="${w}" height="34" rx="6" fill="var(--floor)"/>`;let cx=x;const pid='h'+Math.random().toString(36).slice(2,8);s+=`<defs><pattern id="${pid}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="var(--floor)"/><path d="M0,0V6" stroke="#a8a29e" stroke-width="2"/></pattern></defs>`;
 for(const v of R.v){if(v.wait){const ww=v.wait*k;s+=`<rect x="${cx}" y="${y+6}" width="${ww}" height="22" fill="url(#${pid})" rx="3"/>`+(ww>70?`<text x="${cx+ww/2}" y="${y+21}" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--mute)" paint-order="stroke" stroke="var(--floor)" stroke-width="4">waiting ${fmt(v.wait)}</text>`:'');cx+=ww}
  if(v.ct){const ww=Math.max(2,v.ct*k),c=KC[v.kind]||'#888',h=hl&&hl[v.key];s+=`<rect x="${cx}" y="${y}" width="${ww}" height="34" rx="4" fill="${c}" opacity=".9"${h?` stroke="${h}" stroke-width="3"`:''}/>`;
   const lab=`${v.num&&!noNum?v.num+' ':''}${v.name} · ${fmt(v.ct)}`;if(ww>lab.length*6.6+10)s+=`<text x="${cx+6}" y="${y+21.5}" font-size="11.5" font-weight="700" fill="#fff">${lab}</text>`;else if(ww>16&&v.num&&!noNum)s+=`<text x="${cx+ww/2}" y="${y+21.5}" text-anchor="middle" font-size="11.5" font-weight="800" fill="#fff">${v.num}</text>`;cx+=ww}}
 if(R.rw.length)s+=`<text x="${x}" y="${y+54}" font-size="12" font-weight="700" fill="var(--rework)">+ rework not shown: ${R.rw.map(l=>`${l.a.rework} sent back`).join(', ')}</text>`;
 return s}
// ---- orchestrated: the conductor in the middle, every step on an iso ring around it, clockwise in time order ----
function ring(g,hub,opt){const sat=new Set(g.nodes.filter(n=>['store','resource','pool'].includes(n.kind)&&g.links.every(l=>(l.from!=n.id&&l.to!=n.id)||l.type=='reads'||l.type=='writes')).map(n=>n.id));
 let seq=opt.seq||order(g);seq=seq.filter(k=>k!==hub&&!sat.has(k)&&g.nodes.some(n=>n.id==k));g.nodes.forEach(n=>{if(n.id!==hub&&!sat.has(n.id)&&!seq.includes(n.id))seq.push(n.id)});
 const n=seq.length,R=Math.max(380,n*50),rx=R,ry=R*.58,cx=rx+230,cy=ry+200,P={[hub]:[cx,cy+10]};
 seq.forEach((id,i)=>{const t=-Math.PI*.62+2*Math.PI*i/n;P[id]=[cx+rx*Math.cos(t),cy+ry*Math.sin(t)]});
 const used={};for(const id of sat){const l=g.links.find(l=>(l.from==id||l.to==id)&&!sat.has(l.from==id?l.to:l.from));const h=l?(l.from==id?l.to:l.from):hub;const [hx,hy]=P[h];const k=used[h]=(used[h]||0)+1;
  const dx=hx-cx,dy=(hy-cy)/.58,L=Math.hypot(dx,dy)||1;P[id]=h==hub?[cx+150*k,cy+60]:(()=>{const d=170+110*Math.abs(dy/L);return [hx+dx/L*d+(k-1)*70,hy+dy/L*d*.58+(k-1)*20]})()}
 const xs=Object.values(P).map(p=>p[0]),ys=Object.values(P).map(p=>p[1]),x0=Math.min(...xs)-170,y0=Math.min(...ys)-150;for(const k in P){P[k]=[P[k][0]-x0,P[k][1]-y0]}
 return {P,W:Math.round(Math.max(...xs)-x0+180),H:Math.round(Math.max(...ys)-y0+130),hub,c:[cx-x0,cy+10-y0]}}
// ---- render ----
const ST={added:'#16a34a',removed:'#dc2626',changed:'#d97706'};
function glyph(n,x,y){const a=n.a,o=(a.icon||a.image||a.initials)?{icon:a.icon,image:a.image,text:a.initials,tint:a.tint||'#444',fg:a.fg}:null;
 const s=+(a.scale||1);switch(n.kind){case 'system':return GL.system(x,y,s,o,a.api=='none');case 'resource':return GL.resource(x,y,s,o,+(a.load||2),+(a.capacity||4));default:return GL[n.kind](x,y,s,o)}}
const LT={runs:{col:'var(--agent)',w:1.6,op:.55,head:'open',dots:1,dur:1.8},reads:{col:'var(--agent)',head:'open',w:1.3,op:.6,tap:1,dots:3},writes:{col:'var(--agent)',w:2.6,op:.95,dots:2},hand:{col:E,w:3,dots:2,op:.85},
 rework:{col:'var(--rework)',w:2.2,dots:2,dur:3,op:.9},event:{col:E,w:1.6,dots:1,dash:'5 4',op:.7},wait:{col:K.thing,w:2,dots:0,dash:'0.1 6',op:.95},bridge:{col:K.person,w:2.2,dots:2}};
const actorCol=n=>n?.kind=='agent'?'var(--agent)':n?.kind=='person'?K.person:n?.kind=='system'?K.system:null;
function chip(x,y,t,col,sub){const w=sub?Math.max(30,sub.length*6.6+34):26;return `<g transform="translate(${x},${y})"><rect x="-13" y="-13" width="${w}" height="26" rx="13" fill="${col}"/><text x="0" y="5" text-anchor="middle" font-size="17" font-weight="800" fill="#fff">${t}</text>${sub?`<text x="10" y="4.5" font-size="11.5" font-weight="700" fill="#fff">${sub}</text>`:''}</g>`}
function render(g,opt={}){const L=opt.layout||layout(g),P=L.P,S=opt.status||{},byId=Object.fromEntries(g.nodes.map(n=>[n.id,n]));
 let zones='',plates='',nodes='',links='',labels='',marks='';
 const zc={cloud:'#0284c7',local:'#78716c'},zi={cloud:'cloud',local:'laptop'};
 for(const n of g.nodes){const z=g.zones.find(z=>z.id==n.a.on);if(!z||!P[n.id])continue;const [x,y]=P[n.id],c=zc[z.kind]||zc.local,r=58;
  zones+=`<path d="M${x},${y-r*Q}L${x+r},${y}L${x},${y+r*Q}L${x-r},${y}Z" fill="${c}" fill-opacity=".09" stroke="${c}" stroke-opacity=".5" stroke-width="1.3"/>`+
   `<g transform="translate(${x-r-2},${y-9})"><circle cx="9" cy="9" r="10" fill="${c}"/><path d="${F.IC[zi[z.kind]||'laptop']}" transform="translate(3.6,3.6) scale(.68)" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></g>`}
 if(L.hub){const [hx,hy]=P[L.hub];const c='#3d4cf0';let t='';for(let i=0;i<24;i++){const a=i*Math.PI/12,r1=70,r2=i%2?78:84;t+=`M${hx+r1*Math.cos(a)},${hy+r1*Q*Math.sin(a)}L${hx+r2*Math.cos(a)},${hy+r2*Q*Math.sin(a)}`}
  plates+=`<ellipse cx="${hx}" cy="${hy}" rx="96" ry="${96*Q}" fill="${c}" opacity=".08"/><ellipse cx="${hx}" cy="${hy}" rx="66" ry="${66*Q}" fill="${c}" fill-opacity=".1" stroke="${c}" stroke-opacity=".5"/><path d="${t}" stroke="${c}" stroke-opacity=".45" stroke-width="1.4"/>`}
 const G={};for(const n of g.nodes){const [x,y]=P[n.id];const st=S['n:'+n.id];
  if(n.a.step)plates+=plate(n.a.step,x,y,1.1);
  if(st=='added')plates+=`<ellipse cx="${x}" cy="${y}" rx="64" ry="${64*Q}" fill="${ST.added}" opacity=".16"/><ellipse cx="${x}" cy="${y}" rx="64" ry="${64*Q}" fill="none" stroke="${ST.added}" stroke-width="2"/>`;
  if(st=='removed')plates+=`<ellipse cx="${x}" cy="${y}" rx="64" ry="${64*Q}" fill="none" stroke="${ST.removed}" stroke-width="2" stroke-dasharray="6 5"/>`;
  if(st=='changed')plates+=`<ellipse cx="${x}" cy="${y}" rx="64" ry="${64*Q}" fill="${ST.changed}" opacity=".12"/><ellipse cx="${x}" cy="${y}" rx="64" ry="${64*Q}" fill="none" stroke="${ST.changed}" stroke-width="2"/>`;
  const gl=glyph(n,x,y);G[n.id]=gl;nodes+=st=='removed'?`<g opacity=".3" style="filter:grayscale(1)">${gl.svg}</g>`:gl.svg;
  const sub=n.a.role||({person:'Person',agent:'AI agent',model:'AI model',system:'Software',store:'Data store',item:'Work item',resource:'Resource',queue:'Queue',pool:'Pool',trigger:'Trigger'})[n.kind];
  labels+=label(x,y+46,n.name,(n.id==L.hub?'orchestrator · ':'')+sub+(n.a.ct?` · ${n.a.ct}`:''),n.kind=='agent'?'var(--agent)':null);if(n.a.as)labels+=actsAs(x,y+74,g.nodes.some(p=>p.kind=='person'&&p.id==n.a.as)?'human':'service','as '+n.a.as);
  if(st)marks+=chip(x+40,y+22,st=='added'?'+':st=='removed'?'−':'~',ST[st],st=='changed'?S['d:'+n.id]:'')}
 const LS=[...g.links.filter(l=>l.type=='runs'),...g.links.filter(l=>l.type!=='runs')];for(const l of LS){const st=S[`l:${l.from}|${l.type}|${l.to}`];const A=G[l.from],B=G[l.to];
  const base={...(l.a.via?LT.bridge:LT[l.type])},c=actorCol(byId[l.type=='reads'?l.from:l.from]);if((l.type=='reads'||l.type=='writes')&&c)base.col=c;
  if(st=='added')Object.assign(base,{col:ST.added,op:1,w:Math.max(base.w,2.6)});if(st=='removed')Object.assign(base,{col:ST.removed,op:.5,dash:'6 5',dots:0});if(st=='changed')Object.assign(base,{col:ST.changed,op:1});
  const lab=(l.label||'')+(l.a.rework?` · ${l.a.rework}`:'')+(l.a.wait?` · waits ${l.a.wait}`:'');
  let liftx=0,olx=null,oly=0;let lift=l.type=='rework'?-60:(A.c[0]>B.c[0]?-36:36);if(L.hub){if(l.type=='runs'||l.type!=='rework'&&(l.from==L.hub||l.to==L.hub))lift=0;else if(l.from!==L.hub&&l.to!==L.hub){const mx_=(A.c[0]+B.c[0])/2-L.c[0],my_=((A.c[1]+B.c[1])/2-L.c[1])/.58,ln=Math.hypot(mx_,my_)||1,m=l.type=='rework'?90:55;lift=-my_/ln*m*.58;liftx=-mx_/ln*m;olx=mx_/ln*34;oly=my_/ln*20+4}}
  if(l.a.via&&G[l.a.via]){const V=G[l.a.via];links+=link(A,V,{...base,lift:24})+link(V,B,{...base,lift:24,label:lab})}
  else links+=link(A,B,{...base,lift,liftx,label:lab,ly:olx!=null?oly:lift<0?22:-10,lx:olx,num:st=='removed'?undefined:(opt.order||{})[`${l.from}|${l.type}|${l.to}`]})}
 const W=opt.width||L.W,rb=opt.ribbons||[],RH=rb.length?rb.length*96+30:0,H=L.H+RH;let rib='';
 const mx=Math.max(...rb.map(r=>r.R.total),1);rb.forEach((r,i)=>{rib+=ribbon(r.R,40,L.H+40+i*96,W-80,r.title,mx,r.hl,r.noNum)});
 if(rb.length)rib=`<rect x="0" y="${L.H}" width="${W}" height="${RH}" fill="var(--card)"/><path d="M40,${L.H}H${W-40}" stroke="var(--line)"/>`+rib;
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Hanken Grotesk,system-ui,sans-serif">${STYLE}${F.DEFS}<rect width="${W}" height="${H}" fill="var(--card)"/>${floor(W,H)}${zones}${plates}${nodes}${links}${labels}${marks}${rib}</svg>`}
const STYLE=`<style>svg{--card:#fff;--ink:#151514;--mute:#6f6d67;--line:#e3e2dd;--floor:#efeee9;--grid:#efeee9;--edge:#1a1a19;--agent:#3d4cf0;--risk:#e5482d;--rework:#d61f69;--paper:#fbfaf7}text{font-family:"Hanken Grotesk",system-ui,sans-serif}</style>`;
// ---- diff ----
const sig=o=>JSON.stringify(o);
function diff(a,b){const S={},changes=[],U={zones:[...b.zones],nodes:[],links:[],title:b.title||a.title};
 const an=Object.fromEntries(a.nodes.map(n=>[n.id,n])),bn=Object.fromEntries(b.nodes.map(n=>[n.id,n]));
 for(const n of b.nodes){U.nodes.push(n);const o=an[n.id];if(!o){S['n:'+n.id]='added';changes.push(['+',`${n.kind} ${n.name}`])}
  else if(sig([o.kind,o.name,o.a])!==sig([n.kind,n.name,n.a])){S['n:'+n.id]='changed';const keys=[...new Set([...Object.keys(o.a),...Object.keys(n.a)])].filter(k=>o.a[k]!==n.a[k]);if(o.kind!==n.kind)keys.unshift('kind');if(o.name!==n.name)keys.unshift('name');S['d:'+n.id]=keys.slice(0,2).join(', ');
   changes.push(['~',`${n.name}: `+keys.map(k=>k=='kind'?`${o.kind} → ${n.kind}`:k=='name'?`"${o.name}" → "${n.name}"`:`${k} ${o.a[k]??'∅'} → ${n.a[k]??'∅'}`).join('; ')])}}
 for(const n of a.nodes)if(!bn[n.id]){U.nodes.push(n);S['n:'+n.id]='removed';changes.push(['−',`${n.kind} ${n.name}`])}
 for(const z of a.zones)if(!U.zones.some(x=>x.id==z.id))U.zones.push(z);
 const K2=l=>`${l.from}|${l.type}|${l.to}`,al=Object.fromEntries(a.links.map(l=>[K2(l),l])),bl=Object.fromEntries(b.links.map(l=>[K2(l),l]));
 const nm=id=>(bn[id]||an[id]).name,vb={runs:'runs',hand:'hands to',reads:'reads',writes:'writes',rework:'sends back to',event:'starts',wait:'waits on'};
 for(const l of b.links){U.links.push(l);const o=al[K2(l)];if(!o){S['l:'+K2(l)]='added';changes.push(['+',`${nm(l.from)} ${vb[l.type]} ${nm(l.to)}${l.label?` "${l.label}"`:''}`])}
  else if(sig([o.label,o.a])!==sig([l.label,l.a])){S['l:'+K2(l)]='changed';changes.push(['~',`${nm(l.from)} ${vb[l.type]} ${nm(l.to)}: `+[o.label!==l.label?`"${o.label}" → "${l.label}"`:'',...Object.keys({...o.a,...l.a}).filter(k=>o.a[k]!==l.a[k]).map(k=>`${k} ${o.a[k]??'∅'} → ${l.a[k]??'∅'}`)].filter(Boolean).join('; ')])}}
 for(const l of a.links)if(!bl[K2(l)]){U.links.push(l);S['l:'+K2(l)]='removed';changes.push(['−',`${nm(l.from)} ${vb[l.type]} ${nm(l.to)}`])}
 return {union:U,status:S,changes}}
const order=g=>{const s=[];for(const l of g.links)if(['hand','event','wait','runs'].includes(l.type))for(const k of [l.from,l.to])if(!s.includes(k))s.push(k);return s};
// merged time order for a diff: the new order, with nodes that only exist before slotted in after their old predecessor
const mergeOrder=(A,B)=>{const a=order(A),m=order(B);a.forEach((k,i)=>{if(m.includes(k))return;let j=i-1;while(j>=0&&!m.includes(a[j]))j--;m.splice(j<0?0:m.indexOf(a[j])+1+m.slice(m.indexOf(a[j])+1).filter(x=>!a.includes(x)).length*0,0,k)});return m};
module.exports={parse,layout,render,diff,run,fmt,mergeOrder};
