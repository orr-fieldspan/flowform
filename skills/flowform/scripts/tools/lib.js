// ---------- Flowform glyph library v3 ----------
const Q=0.577;               // iso ratio for every floor ellipse and box top
const K={person:'#f2603f',agent:'#3d4cf0',model:'#0fa39c',system:'#8b8a85',store:'#e0a106',thing:'#a8a29e',risk:'#e5482d',rework:'#d61f69',judge:'#8b5cf6',ok:'#16a34a',amber:'#f5b301'};
const KN={person:'Person',agent:'AI agent',model:'AI model',system:'Software',store:'Data store'};
const E='var(--edge)',PAPER='var(--paper)';
const HAIR=`stroke="${E}" stroke-opacity=".5" stroke-width="1" stroke-linejoin="round"`;
let _u=0;const uid=p=>p+(++_u);
const DEFS=`<defs>
<radialGradient id="gOrb" cx=".34" cy=".28" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".22" stop-color="#fff" stop-opacity=".28"/><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".32"/></radialGradient>
<linearGradient id="gCyl" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>
<radialGradient id="gSh"><stop offset="0" stop-color="#000" stop-opacity=".2"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<filter id="fBadge" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="1.5" stdDeviation="1.5" flood-opacity=".25"/></filter>
</defs>`;
const shade=(d,col,f)=>`<path d="${d}" fill="${col}"/>`+(f>0?`<path d="${d}" fill="#fff" opacity="${f}"/>`:`<path d="${d}" fill="#000" opacity="${-f}"/>`);
const shadow=(x,y,rx)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${rx*Q}" fill="url(#gSh)"/>`;
function box(x,y,a,h,col,o={}){const b=a*Q,t=y-h;
 const T=`M${x},${t-b}L${x+a},${t}L${x},${t+b}L${x-a},${t}Z`,L=`M${x-a},${t}L${x},${t+b}L${x},${y+b}L${x-a},${y}Z`,R=`M${x},${t+b}L${x+a},${t}L${x+a},${y}L${x},${y+b}Z`;
 return shade(L,col,.12)+shade(R,col,-.24)+shade(T,col,.4)+`<path d="${T}M${x},${t+b}V${y+b}M${x-a},${t}V${y}L${x},${y+b}L${x+a},${y}V${t}" fill="none" ${HAIR} ${o.dash?`stroke-dasharray="${o.dash}" stroke-opacity=".85"`:''}/>`}
function cyl(x,y,r,h,col,bands=3,lid=true){const ry=r*Q,t=y-h,side=`M${x-r},${t}V${y}A${r},${ry} 0 0 0 ${x+r},${y}V${t}Z`;let s=`<path d="${side}" fill="${col}"/><path d="${side}" fill="url(#gCyl)"/>`;
 for(let i=1;i<bands;i++){const yy=t+h*i/bands;s+=`<path d="M${x-r},${yy}A${r},${ry} 0 0 0 ${x+r},${yy}" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.2"/>`}
 if(lid)s+=shade(`M${x-r},${t}a${r},${ry} 0 1 0 ${2*r},0a${r},${ry} 0 1 0 ${-2*r},0`,col,.4)+`<ellipse cx="${x}" cy="${t}" rx="${r}" ry="${ry}" fill="none" ${HAIR}/>`;
 return s+`<path d="M${x-r},${t}V${y}A${r},${ry} 0 0 0 ${x+r},${y}V${t}" fill="none" ${HAIR}/>`}
// ---- icons, 16-unit grid, white ----
const IC={
 spark:'M8 1.5V14.5M1.5 8H14.5M3.4 3.4L12.6 12.6M12.6 3.4L3.4 12.6',
 star4:'M8 1C8.6 5.4 10.6 7.4 15 8C10.6 8.6 8.6 10.6 8 15C7.4 10.6 5.4 8.6 1 8C5.4 7.4 7.4 5.4 8 1Z',
 bolt:'M9.5 1L3 9H7.5L6.5 15L13 7H8.5Z',
 chat:'M2 3.5h12v7.5H7l-3.5 3v-3H2z',
 doc:'M3.5 1.5h6l3 3v10h-9zM9.5 1.5v3h3M5.5 8h5M5.5 11h5',
 table:'M1.5 3h13v10h-13zM1.5 6.5h13M1.5 10h13M6 3v10',
 wave:'M1 8h1.5M4 5v6M6.5 2.5v11M9 5v6M11.5 6.5v3M14 8h1',
 flow:'M2 4h4v4H2zM10 8h4v4h-4zM6 6h2.5v4H10',
 form:'M3 1.5h10v13H3zM5.5 5h5M5.5 8h5M5.5 11h3',
 clock:'M8 1.5a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13M8 4.5V8l2.5 1.8',
 unplug:'M5 2v3M9 2v3M3.5 5h7v3a3.5 3.5 0 0 1-7 0zM7 11.5V14M2 14L14 2',
 check:'M3 8.5l3 3l7-7',
 cloud:'M4.6 12.5h7a3 3 0 0 0 .5-6a4.2 4.2 0 0 0-8.1-.6A3.3 3.3 0 0 0 4.6 12.5z',
 laptop:'M3.5 3.5h9v6.5h-9zM1.5 12.5h13',
 user:'M8 2.2a2.7 2.7 0 1 0 0 5.4a2.7 2.7 0 1 0 0-5.4M2.8 14.2c.6-3.1 2.6-4.7 5.2-4.7s4.6 1.6 5.2 4.7',
 key:'M5.2 4.2a3.2 3.2 0 1 0 0 6.4a3.2 3.2 0 1 0 0-6.4M8.1 7.4h6.4M12.2 7.4v2.6M14.3 7.4v1.9',
 gpu:'M2 4h12v8H2zM5 4V2M8 4V2M11 4V2M5 12v2M8 12v2M11 12v2M5.5 6.5h5v3h-5z',
 dots4:'M4.5 4.5h.01M11.5 4.5h.01M4.5 11.5h.01M11.5 11.5h.01'
};
const FILLED={star4:1,bolt:1};
function badge(x,y,o,s=1){if(!o||!(o.icon||o.image||o.text))return '';const r=Math.max(10.5,13*s),c=o.tint||'#444',fg=o.fg||'#fff';let g=`<g filter="url(#fBadge)"><circle cx="${x}" cy="${y}" r="${r+2*s}" fill="#fff"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/></g>`;
 if(o.image){const cid=uid('c');g+=`<clipPath id="${cid}"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath><image href="${o.image}" x="${x-r}" y="${y-r}" width="${2*r}" height="${2*r}" clip-path="url(#${cid})" preserveAspectRatio="xMidYMid slice"/>`}
 else if(o.icon){const k=r*1.12/16;g+=`<path d="${IC[o.icon]}" transform="translate(${x-8*k},${y-8*k}) scale(${k})" fill="${FILLED[o.icon]?fg:'none'}" stroke="${fg}" stroke-width="${(o.icon=='dots4'?3.2:Math.max(1.5,1.25*r/13))/k}" stroke-linecap="round" stroke-linejoin="round"/>`}
 else g+=`<text x="${x}" y="${y+4.6*r/13}" text-anchor="middle" font-size="${(o.text.length>2?9:o.text.length>1?11:13)*r/13}" font-weight="800" fill="${fg}">${o.text}</text>`;
 return g}
// every glyph: {svg, c:[x,y] visual centre, rx, ry silhouette for line anchoring, bb:[x0,y0,x1,y1]}
// badges always sit at the bounding box's top-right corner
const G=(body,c,rx,ry,bb,o,s,bp)=>({svg:body+badge(bp?bp[0]:bb[2]-2*s,bp?bp[1]:bb[1]+4*s,o,s),c,rx,ry,bb});
const GL={
 person(x,y,s=1,o){const r=12*s,h=28*s,t=y-h,ry=r*Q,hy=t-r*.55-12*s;
  const dome=`M${x-r},${t}A${r},${r*.95} 0 0 1 ${x+r},${t}`;
  const body=shadow(x,y,22*s)+cyl(x,y,r,h,K.person,1,false)+shade(dome+`A${r},${ry} 0 0 1 ${x-r},${t}Z`,K.person,.3)+`<path d="${dome}" fill="none" ${HAIR}/>`+
   `<circle cx="${x}" cy="${hy}" r="${10*s}" fill="${K.person}"/><circle cx="${x}" cy="${hy}" r="${10*s}" fill="url(#gOrb)"/><circle cx="${x}" cy="${hy}" r="${10*s}" fill="none" ${HAIR}/>`;
  return G(body,[x,y-h*.45],r+6*s,(h+30*s)/2,[x-r,hy-10*s,x+r+8*s,y+ry],o,s,[x+23*s,hy-4*s])},
 agent(x,y,s=1,o){const r=22*s,cy=y-40*s,orb=uid('o'),rr=r*1.65;
  const oc=(o&&o.tint&&!o.fg)?o.tint:(o&&o.fg)||K.agent;const body=`<ellipse cx="${x}" cy="${y}" rx="${26*s}" ry="${26*s*Q}" fill="${K.agent}" fill-opacity=".1"/><ellipse cx="${x}" cy="${y}" rx="${14*s}" ry="${14*s*Q}" fill="${K.agent}" fill-opacity=".12"/><circle cx="${x}" cy="${cy}" r="${r*1.8}" fill="${K.agent}" opacity=".07"/>`+
   `<path d="M${x-rr},${cy}a${rr},${rr*Q} 0 0 1 ${2*rr},0" fill="none" stroke="${oc}" stroke-opacity="${o?.6:.4}" stroke-width="${(o?1.8:1.2)*s}"/>`+
   `<circle cx="${x}" cy="${cy}" r="${r}" fill="${K.agent}"/><circle cx="${x}" cy="${cy}" r="${r}" fill="url(#gOrb)"/><circle cx="${x}" cy="${cy}" r="${r}" fill="none" ${HAIR}/>`+
   `<path id="${orb}" d="M${x-rr},${cy}a${rr},${rr*Q} 0 1 0 ${2*rr},0" fill="none" stroke="${oc}" stroke-opacity="${o?1:.8}" stroke-width="${(o?2.4:1.4)*s}"/>`+
   `<circle r="${3.2*s}" fill="${oc}" class="anim"><animateMotion dur="6s" repeatCount="indefinite" path="M${x-rr},${cy}a${rr},${rr*Q} 0 1 0 ${2*rr},0a${rr},${rr*Q} 0 1 0 ${-2*rr},0"/></circle>`;
  return G(body,[x,cy],r+4*s,r+4*s,[x-r,cy-r,x+r,cy+r],o,s)},
 model(x,y,s=1,o){const a=30*s,h=9*s,b=a*Q,t=y-h;let p='';for(let i=1;i<=3;i++){const f=i/4;p+=`<path d="M${x-a+a*f},${y+b*f}l${-6*s},${6*s*Q}M${x+a*f},${y+b-b*f}l${6*s},${6*s*Q}" stroke="${E}" stroke-opacity=".55" stroke-width="${1.4*s}" stroke-linecap="round"/>`}
  const body=shadow(x,y+b*.5,44*s)+p+box(x,y,a,h,K.model)+`<path d="M${x},${t-b*.5}L${x+a*.5},${t}L${x},${t+b*.5}L${x-a*.5},${t}Z" fill="#fff" fill-opacity=".6" ${HAIR}/>`;
  return G(body,[x,t+b*.3],a,b+h,[x-a,t-b,x+a,y+b],o,s)},
 system(x,y,s=1,o,noapi){const W=52*s,H=42*s,d=7*s,lift=6*s,col=noapi?'#d6d4ce':K.system;
  // window panel standing in the left-face plane; F(u,v): u along the panel, v up
  const x0=x-W/2,y0=y-W*Q/2-lift,F=(u,v,z=0)=>[x0+u+z,y0+u*Q-v-z*Q].map(n=>+n.toFixed(2)).join(','),poly=(...p)=>'M'+p.join('L')+'Z';
  const front=poly(F(0,0),F(W,0),F(W,H),F(0,H)),side=poly(F(W,0),F(W,0,d),F(W,H,d),F(W,H)),top=poly(F(0,H),F(W,H),F(W,H,d),F(0,H,d));
  let body=shadow(x,y+2*s,40*s)+box(x,y,16*s,3*s,col)+`<path d="M${F(W/2-3*s,0,d/2)}L${F(W/2-3*s,-lift+3*s,d/2)}" stroke="${col}" stroke-width="${5*s}"/>`+
   shade(side,col,-.24)+shade(top,col,.4)+shade(front,col,.08)+`<path d="${front}${side}${top}" fill="none" ${HAIR}/>`;
  const m=3*s,bar=8*s,scr=poly(F(m,m),F(W-m,m),F(W-m,H-m),F(m,H-m));
  body+=`<path d="${scr}" fill="${noapi?'#eeece7':'#fbfaf7'}" ${HAIR}/>`+`<path d="${poly(F(m,H-m-bar),F(W-m,H-m-bar),F(W-m,H-m),F(m,H-m))}" fill="${noapi?'#c9c6bf':'#3a3936'}"/>`;
  [0,1,2].forEach(i=>{const [cx,cy]=F(m+4.5*s+i*4.5*s,H-m-bar/2).split(',').map(Number);body+=`<ellipse cx="${cx}" cy="${cy}" rx="${1.4*s}" ry="${1.4*s}" fill="${['#ff5f57','#febc2e','#28c840'][i]}" opacity="${noapi?.35:1}"/>`});
  const sb=W*.26;body+=`<path d="${poly(F(m,m),F(m+sb,m),F(m+sb,H-m-bar),F(m,H-m-bar))}" fill="${noapi?'#e2dfd8':'#e9e7e1'}"/>`;
  [[.42,.62],[.42,.48],[.42,.34]].forEach(([u0,v],i)=>{body+=`<path d="M${F(W*u0,H*v)}L${F(W*(i==2?.7:.86),H*v)}" stroke="${noapi?'#c9c6bf':(i==0?K.agent:'#8b8a85')}" stroke-width="${2*s}" stroke-linecap="round" opacity="${i==0&&!noapi?.85:.7}"/>`});
  [.7,.5,.3].forEach(v=>{body+=`<path d="M${F(m+3*s,H*v)}L${F(m+sb-3*s,H*v)}" stroke="#a8a29e" stroke-width="${1.6*s}" stroke-linecap="round"/>`});
  if(!noapi){// API port on the right edge: a socket with two pins
   const pc=(z,v)=>F(W,v,z);body+=`<path d="${poly(pc(1.5*s,H*.3),pc(d-1.5*s,H*.3),pc(d-1.5*s,H*.55),pc(1.5*s,H*.55))}" fill="#2a2927"/>`+
    `<path d="M${pc(d+0*s,H*.38)}L${F(W,H*.38,d+5*s)}M${pc(d,H*.47)}L${F(W,H*.47,d+5*s)}" stroke="#7fe3c9" stroke-width="${1.6*s}" stroke-linecap="round"/>`}
  const bb=[x0,y0-H-d*Q,x0+W+d,y+16*s*Q];
  const g=G(body,[x,y-lift-H*.45],W/2+4*s,H/2+10*s,bb,o,s,[x0+W+d-2*s,+F(W,H,d).split(',')[1]+2*s]);
  if(noapi)g.svg+=badge(o?x0+2*s:x0+W+d-2*s,o?y0-6*s:y-10*s,{icon:'unplug',tint:K.risk},s*.78);return g},
 store(x,y,s=1,o){const r=24*s,h=44*s,ry=r*Q;return G(shadow(x,y,34*s)+cyl(x,y,r,h,K.store),[x,y-h*.5],r+2*s,(h+2*ry)/2,[x-r,y-h-ry,x+r,y+ry],o,s)},
 item(x,y,s=1,o){const a=14*s,h=3*s,b=a*Q,t=y-h;
  const body=shadow(x,y,18*s)+box(x,y,a,h,PAPER)+`<path d="M${x+a*.35},${t-b*.65}L${x+a*.65},${t-b*.35}L${x+a*.35},${t-b*.35}Z" fill="#dcd8cf" ${HAIR}/>`+
   `<path d="M${x-a*.55},${t-b*.1}L${x+a*.05},${t-b*.45}M${x-a*.35},${t+b*.12}L${x+a*.35},${t-b*.3}M${x-a*.15},${t+b*.34}L${x+a*.3},${t+b*.08}" stroke="${E}" stroke-opacity=".45" stroke-width="${1.1*s}" stroke-linecap="round"/>`;
  return G(body,[x,t],a,b+h,[x-a,t-b,x+a,y+b],o,s)},
 resource(x,y,s=1,o,lv=3,cap=4){const a=16*s,h=7*s,g=3*s;let body=shadow(x,y+2*s,30*s);
  for(let i=0;i<cap;i++)body+=box(x,y-i*(h+g),a,h,i<lv?'#57534e':PAPER);
  const top=y-(cap-1)*(h+g)-h;
  return G(body,[x,y-cap*(h+g)/2],a+2*s,cap*(h+g)/2+a*Q,[x-a,top-a*Q,x+a,y+a*Q],o||{text:lv+'/'+cap,tint:'#fff',fg:'#57534e'},s,[x+a+6*s,top-2*s])},
 queue(x,y,s=1,o,dir='u'){const L=50*s,W=13*s,AX={u:[[1,Q],[1,-Q]],v:[[1,-Q],[1,Q]],'-u':[[-1,-Q],[1,-Q]],'-v':[[-1,Q],[1,Q]]}[dir],[eu,ev]=AX;
  const P=(u,v)=>[x+u*eu[0]+v*ev[0],y+u*eu[1]+v*ev[1]];
  const pt=p=>p.join(','),tr=[P(-L,-W),P(L,-W),P(L,W),P(-L,W)],poly=`M${pt(tr[0])}L${pt(tr[1])}L${pt(tr[2])}L${pt(tr[3])}Z`;
  let body=`<path d="${poly}" transform="translate(${4*s},${5*s})" fill="#000" opacity=".1"/><path d="${poly}" transform="translate(0,${3*s})" fill="#bdb9b0"/><path d="${poly}" fill="#e4e1da" ${HAIR}/>`;
  const st=22*s,its=[0,1,2,3].map(i=>P(-st*1.5+i*st,0)).sort((p,q)=>p[1]-q[1]);its.forEach(([px,py])=>{body+=box(px,py,9*s,9*s,PAPER)});
  const c1=P(L+5*s,-9*s),c2=P(L+17*s,0),c3=P(L+5*s,9*s);const m1=P(L+6*s,0),m2=P(L+20*s,0);body+=`<path d="M${pt(m1)}L${pt(m2)}" stroke="${E}" stroke-width="${2*s}" stroke-linecap="round"/><path d="M${pt(P(L+13*s,-6*s))}L${pt(m2)}L${pt(P(L+13*s,6*s))}Z" fill="${E}"/>`;
  const tail=P(-L,0),head=P(L+17*s,0),ys=tr.map(p=>p[1]),xs=tr.map(p=>p[0]);
  const g=G(body,[x,y-6*s],L*.9,L*.55,[Math.min(...xs),Math.min(...ys)-10*s,Math.max(...xs),Math.max(...ys)],o||{icon:'clock',tint:'#fff',fg:'#57534e'},s,[x+4*s,Math.min(...ys)-8*s]);
  g.tail=tail;g.head=head;return g},
 pool(x,y,s=1,o){const r=46*s,ry=r*Q;let body=shadow(x,y+4*s,56*s)+`<ellipse cx="${x}" cy="${y+3*s}" rx="${r}" ry="${ry}" fill="#cfccc4"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${ry}" fill="#e4e1da" ${HAIR}/>`;
  [[-22,-6],[0,-14],[22,-6],[-28,8],[-6,2],[16,10],[6,16]].forEach(([dx,dy],i)=>{body+=box(x+dx*s,y+dy*s,8*s,(4+(i%3)*4)*s,PAPER)});
  return G(body,[x,y-6*s],r,ry+10*s,[x-r,y-ry-18*s,x+r,y+ry],o||{icon:'dots4',tint:'#fff',fg:'#57534e'},s,[x+r*.75,y-ry-6*s])},
 trigger(x,y,s=1,o){const r=24*s,bolt=`M${x+3*s},${y-52*s}L${x-10*s},${y-24*s}L${x},${y-25*s}L${x-4*s},${y-6*s}L${x+11*s},${y-33*s}L${x+2*s},${y-32*s}Z`;
  const body=`<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r*Q}" fill="${PAPER}" stroke="${E}" stroke-opacity=".55" stroke-width="${1.6*s}"/>`+
   `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r*Q}" fill="none" stroke="${E}" stroke-opacity=".5" class="anim"><animate attributeName="rx" values="${r};${r*1.6}" dur="1.8s" repeatCount="indefinite"/><animate attributeName="ry" values="${r*Q};${r*1.6*Q}" dur="1.8s" repeatCount="indefinite"/><animate attributeName="opacity" values="1;0" dur="1.8s" repeatCount="indefinite"/></ellipse>`+
   `<path d="${bolt}" transform="translate(${2.5*s},${2.5*s*Q})" fill="#7a5600"/><path d="${bolt}" fill="${K.amber}"/><path d="${bolt}" fill="none" ${HAIR}/>`;
  return G(body,[x,y-24*s],r,30*s,[x-r,y-52*s,x+r,y+r*Q],o,s)}
};
// ---- 0.0.2 glyphs: seats, outsiders, knowledge, gates, end states ----
const OUT='#64748b',INK='#3a3936';
// recolour a glyph that is not ours: same shape, slate instead of the kind colour, on a dashed base
const outside=(g,x,y,s)=>({...g,svg:`<ellipse cx="${x}" cy="${y}" rx="${34*s}" ry="${34*s*Q}" fill="var(--card)" stroke="${OUT}" stroke-width="1.6" stroke-dasharray="5 4"/>`+g.svg.split(K.person).join(OUT)});
GL.role=(x,y,s=1,o,n=1)=>{const seat=`<ellipse cx="${x}" cy="${y+1}" rx="${27*s}" ry="${27*s*Q}" fill="${K.person}" fill-opacity=".14" stroke="${K.person}" stroke-opacity=".7" stroke-width="1.4"/>`;
 if(n<2){const g=GL.person(x,y,s,o);return {...g,svg:seat+g.svg}}
 const back=GL.person(x-13*s,y-7*s,s*.86),g=GL.person(x+5*s,y+1*s,s,o);return {...g,svg:seat+back.svg+g.svg,rx:g.rx+6*s,bb:[back.bb[0],Math.min(back.bb[1],g.bb[1]),g.bb[2],g.bb[3]]}};
GL.external=(x,y,s=1,o,form,noapi)=>outside(form=='system'?GL.system(x,y,s,o,noapi):GL.person(x,y,s,o),x,y,s);
GL.supervisor=(x,y,s=1,o)=>GL.agent(x,y,s,o||{icon:'check',tint:'#1e293b'});
GL.knowledge=(x,y,s=1,o)=>{const a=25*s,h=9*s,b=a*Q;let body=shadow(x,y,36*s);[['#7c4a21',0],['#b7791f',2],['#8a5a2b',-2]].forEach(([c,dx],i)=>{body+=box(x+dx*s,y-i*(h+1.5*s),a,h,c)+`<path d="M${x+dx*s-a*.92},${y-i*(h+1.5*s)-h*.5+b*.08}L${x+dx*s},${y-i*(h+1.5*s)-h*.5+b}" stroke="#fff" stroke-opacity=".75" stroke-width="${2.4*s}"/>`});
 const top=y-3*(h+1.5*s);return G(body,[x,y-15*s],a+3*s,b+15*s,[x-a,top-b,x+a,y+b],o||{icon:'doc',tint:'#7c4a21'},s)};
// a gate is a standing diamond: the run takes exactly one way out
GL.gate=(x,y,s=1,o)=>{const a=22*s,h=28*s,c=y-h-5*s,b=a*.3,f=(p,op)=>`<path d="M${p}Z" fill="#fff"/><path d="M${p}Z" fill="${INK}" fill-opacity="${op}"/>`;
 const body=shadow(x,y,26*s)+f(`${x},${c-h}L${x-a},${c}L${x},${c+b}`,.06)+f(`${x},${c-h}L${x+a},${c}L${x},${c+b}`,.26)+f(`${x},${c+h}L${x-a},${c}L${x},${c+b}`,.16)+f(`${x},${c+h}L${x+a},${c}L${x},${c+b}`,.42)+
  `<path d="M${x},${c-h}L${x+a},${c}L${x},${c+h}L${x-a},${c}ZM${x-a},${c}L${x},${c+b}L${x+a},${c}M${x},${c-h}V${c+h}" fill="none" ${HAIR}/>`;
 return G(body,[x,c],a+3*s,h+3*s,[x-a,c-h,x+a,y+6*s],o,s)};
const ENDS={done:{col:K.ok,d:'M-8 0l5.5 5.5L8 -6'},dropped:{col:K.risk,d:'M-6.5 -6.5l13 13M6.5 -6.5l-13 13'},aside:{col:'#78716c',d:'M-7 0h14M2 -5l5 5l-5 5'}};
GL.end=(x,y,s=1,o,st)=>{const e=ENDS[st]||ENDS.done,r=26*s;
 const body=shadow(x,y+3*s,40*s)+cyl(x,y,r,9*s,e.col,1)+`<ellipse cx="${x}" cy="${y-9*s}" rx="${r*.8}" ry="${r*.8*Q}" fill="#fff"/><path d="${e.d}" transform="translate(${x},${y-9*s}) scale(${1.05*s},${.8*s})" fill="none" stroke="${e.col}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>`;
 return G(body,[x,y-6*s],r+2*s,r*Q+7*s,[x-r,y-9*s-r*Q,x+r,y+r*Q],null,s)};
GL.step=(x,y,s=1)=>G(shadow(x,y,34*s)+box(x,y,22*s,20*s,'#cfccc4'),[x,y-10*s],24*s,24*s,[x-22*s,y-20*s-22*s*Q,x+22*s,y+22*s*Q],null,s);
// ---- links between glyphs: ends sit on each glyph's silhouette, arrow at the target ----
const edgePt=(g,tx,ty,gap)=>{const dx=tx-g.c[0],dy=ty-g.c[1],L=Math.hypot(dx/g.rx,dy/g.ry)||1;const px=g.c[0]+dx/L,py=g.c[1]+dy/L,l=Math.hypot(dx,dy)||1;return [px+dx/l*gap,py+dy/l*gap]};
function link(A,B,o={}){const lift=o.lift??40;const lx_=o.liftx||0,mx0=(A.c[0]+B.c[0])/2-lx_,my0=(A.c[1]+B.c[1])/2-lift;
 const a=o.from||edgePt(A,mx0,my0,4),b=o.to||edgePt(B,mx0,my0,7);const mx=(a[0]+b[0])/2-lx_,my=(a[1]+b[1])/2-lift,p=uid('p'),d=`M${a[0]},${a[1]}Q${mx},${my} ${b[0]},${b[1]}`;
 const col=o.col||E,n=o.dots??3,dur=o.dur||2.6,w=o.w||1.6;
 let s=`<path id="${p}" d="${d}" fill="none" stroke="${col}" stroke-opacity="${o.op??.75}" stroke-width="${w}" stroke-linecap="round" ${o.dash?`stroke-dasharray="${o.dash}"`:''}/>`;
 if(o.tap)s+=`<circle cx="${a[0]}" cy="${a[1]}" r="3.6" fill="var(--card)" stroke="${col}" stroke-width="1.6"/>`;
 if(o.carry)s+=`<g>${o.carry}<animateMotion dur="${dur*1.6}s" repeatCount="indefinite" keyPoints="0.2;0.8" keyTimes="0;1" calcMode="linear"><mpath href="#${p}"/></animateMotion></g>`;
 for(let i=0;i<n;i++)s+=`<circle r="${o.r||3}" fill="${o.dot||col}" class="anim"><animateMotion dur="${dur}s" begin="${(-i*dur/n).toFixed(2)}s" repeatCount="indefinite"><mpath href="#${p}"/></animateMotion></circle>`;
 const ang=Math.atan2(b[1]-my,b[0]-mx)*180/Math.PI,sz=Math.max(7,w*3.2);
 if(o.head!=='none')s+=o.head=='open'?`<path d="M${-sz},${-sz*.55}L0,0L${-sz},${sz*.55}" transform="translate(${b[0]},${b[1]}) rotate(${ang})" fill="none" stroke="${col}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`
  :`<path d="M${-sz},${-sz*.55}L0,0L${-sz},${sz*.55}Z" transform="translate(${b[0]},${b[1]}) rotate(${ang})" fill="${col}"/>`;
 if(o.num!=null){const nx=.25*a[0]+.5*mx+.25*b[0],ny=.25*a[1]+.5*my+.25*b[1];s+=`<g><circle cx="${nx}" cy="${ny}" r="11" fill="var(--card)" stroke="${col}" stroke-width="2"/><text x="${nx}" y="${ny+4.3}" text-anchor="middle" font-size="12" font-weight="800" fill="${col}">${o.num}</text></g>`}
 if(o.label){const t=.5,lx=.25*a[0]+.5*mx+.25*b[0],ly=.25*a[1]+.5*my+.25*b[1];s+=`<text x="${lx+(o.lx||0)}" y="${ly+(o.ly??(lift>=0?-10:20))}" text-anchor="middle" font-size="13" font-weight="700" fill="${col}" paint-order="stroke" stroke="var(--card)" stroke-width="5" stroke-linejoin="round">${o.label}</text>`}
 return s}
const label=(x,y,t,sub,col)=>`<text x="${x}" y="${y}" text-anchor="middle" font-size="15" font-weight="700" fill="var(--ink)" paint-order="stroke" stroke="var(--card)" stroke-width="5" stroke-linejoin="round">${t}</text>`+(sub?`<text x="${x}" y="${y+18}" text-anchor="middle" font-size="13" fill="${col||'var(--mute)'}" paint-order="stroke" stroke="var(--card)" stroke-width="5" stroke-linejoin="round">${sub}</text>`:'');
const floor=(w,h,st=56)=>{let s='';const k=1/Q;for(let i=-Math.ceil(h*k/st);i<Math.ceil(w/st)+2;i++){s+=`<path d="M${i*st},0L${i*st+h*k},${h}M${i*st},${h}L${i*st+h*k},0" stroke="var(--grid)" stroke-width="1"/>`}return s};
// plates: one iso diamond footprint, four treatments
function plate(k,x,y,s=1){const r=46*s,d=`M${x},${y-r*Q}L${x+r},${y}L${x},${y+r*Q}L${x-r},${y}Z`,cx=x+r*.62,cy=y+r*Q*.38+6*s;
 if(k=='do')return `<path d="${d}" fill="var(--floor)" stroke="${E}" stroke-opacity=".25"/>`;
 if(k=='check')return `<path d="${d}" fill="var(--card)" stroke="${E}" stroke-opacity=".9" stroke-width="${1.6*s}"/>`+badge(cx,cy,{icon:'check',tint:K.ok},s*.8);
 if(k=='judge')return `<ellipse cx="${x}" cy="${y}" rx="${r*1.25}" ry="${r*1.25*Q}" fill="${K.judge}" opacity=".1"/><path d="${d}" fill="${K.judge}" fill-opacity=".14" stroke="${K.judge}" stroke-opacity=".7"/><path d="M${x},${y-r*Q*1.14}L${x+r*1.14},${y}L${x},${y+r*Q*1.14}L${x-r*1.14},${y}Z" fill="none" stroke="${K.judge}" stroke-opacity=".35"/>`+badge(cx,cy,{text:'?',tint:K.judge},s*.8);
 return `<path d="${d}" fill="none" stroke="${E}" stroke-opacity=".55" stroke-dasharray="5 4"/>`+badge(cx,cy,{icon:'clock',tint:'#fff',fg:'#57534e'},s*.8)}

// ---- where it runs: an iso zone on the floor, tagged at its back corner ----
const ZONE={cloud:{col:'#0284c7',icon:'cloud'},local:{col:'#78716c',icon:'laptop'}};
function zone(kind,x,y,u,v,name){const z=ZONE[kind],P=(a,b)=>[x+a+b,y+(a-b)*Q].join(','),r=10;
 const d=`M${P(-u,-v)}L${P(u,-v)}L${P(u,v)}L${P(-u,v)}Z`;
 const [tx,ty]=[x-u+v,y+(-u-v)*Q];const w=name.length*7.4+44;
 return `<path d="${d}" fill="${z.col}" fill-opacity=".07" stroke="${z.col}" stroke-opacity=".55" stroke-width="1.4" stroke-linejoin="round"/>`+
  `<path d="M${P(-u,-v)}L${P(-u,v)}" stroke="${z.col}" stroke-width="3" stroke-opacity=".6" stroke-linecap="round"/>`+
  `<g transform="translate(${tx-4},${ty-30})"><rect width="${w}" height="26" rx="13" fill="${z.col}"/>`+
  `<path d="${IC[z.icon]}" transform="translate(9,5) scale(1)" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`+
  `<text x="32" y="17.5" font-size="12.5" font-weight="700" fill="#fff">${name}</text></g>`}
// ---- who it acts as: a credential tag hung under an actor ----
function actsAs(x,y,kind,name){const human=kind=='human',w=name.length*7+42,col=human?K.person:'#334155';
 return `<g transform="translate(${x-w/2},${y})"><rect width="${w}" height="24" rx="6" fill="${human?'var(--card)':col}" stroke="${col}" stroke-width="1.6"/>`+
  `<path d="M${w/2-4},0V-7M${w/2+4},0V-7" stroke="${col}" stroke-width="1.4" stroke-opacity=".6"/>`+
  `<path d="${IC[human?'user':'key']}" transform="translate(8,4)" fill="none" stroke="${human?col:'#fff'}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`+
  `<text x="30" y="16.5" font-size="12" font-weight="700" fill="${human?col:'#fff'}" font-family="JetBrains Mono,ui-monospace,monospace">${name}</text></g>`}
if(typeof module!=='undefined')module.exports={Q,K,E,PAPER,DEFS,GL,link,label,floor,plate,zone,actsAs,badge,IC};
