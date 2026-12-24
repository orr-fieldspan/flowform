#!/usr/bin/env node
// usage: flowform render in.flow out.svg | flowform diff base.flow head.flow outdir
const fs=require('fs'),path=require('path'),ff=require('./flowform.js');
const [,,cmd,...a]=process.argv;const ord=R=>Object.fromEntries(R.v.filter(v=>v.key).map(v=>[v.key,v.num]));const rd=p=>p&&fs.existsSync(p)?fs.readFileSync(p,'utf8'):'';
if(cmd=='render'){const g=ff.parse(rd(a[0])),R=ff.run(g);fs.writeFileSync(a[1],ff.render(g,{order:ord(R),ribbons:[{R,title:'Time for one run'}]}));process.exit(0)}
if(cmd=='diff'){const A=ff.parse(rd(a[0])),B=ff.parse(rd(a[1])),out=a[2];fs.mkdirSync(out,{recursive:true});
 const d=ff.diff(A,B);const L=ff.layout(d.union,{seq:ff.mergeOrder(A,B)});
 const sub=(g,keep)=>({...g,nodes:g.nodes.filter(n=>keep(n.id)),links:g.links})
 const inA=new Set(A.nodes.map(n=>n.id)),inB=new Set(B.nodes.map(n=>n.id));
 const RA=ff.run(A),RB=ff.run(B);const hl={};RB.v.forEach(v=>{if(v.key&&d.status['l:'+v.key]=='added')hl[v.key]='#16a34a'});
 const rbs=[{R:RA,title:'Before: one run'},{R:RB,title:'After: one run',hl}];
 const before=ff.render(A,{layout:L,order:ord(RA),ribbons:[rbs[0]]}),after=ff.render(B,{layout:L,order:ord(RB),ribbons:[rbs[1]]}),both=ff.render(d.union,{layout:L,status:d.status,order:ord(RB),ribbons:[{...rbs[0],noNum:1},rbs[1]]});
 const dl=RB.total-RA.total;const timeLine=RA.total||RB.total?`**Time for one run:** ${ff.fmt(RA.total)} → ${ff.fmt(RB.total)} (${dl<=0?'−':'+'}${ff.fmt(Math.abs(dl))}), working ${ff.fmt(RA.work)} → ${ff.fmt(RB.work)}, waiting ${ff.fmt(RA.total-RA.work)} → ${ff.fmt(RB.total-RB.work)}\n\n`:'';
 fs.writeFileSync(path.join(out,'before.svg'),before);fs.writeFileSync(path.join(out,'after.svg'),after);fs.writeFileSync(path.join(out,'diff.svg'),both);
 const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;');const col={'+':'#16a34a','−':'#dc2626','~':'#d97706'};
 const list=d.changes.map(([k,t])=>`<li><b style="background:${col[k]}">${k}</b>${esc(t)}</li>`).join('')||'<li>No change to the process map.</li>';
 fs.writeFileSync(path.join(out,'diff.html'),`<!DOCTYPE html><html><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;700;800&display=swap" rel="stylesheet"><style>body{margin:0;background:#f6f6f3;font:15px/1.5 "Hanken Grotesk",system-ui,sans-serif;color:#151514;padding:22px;width:${L.W+44}px}h1{font-size:22px;margin:0 0 4px}p{margin:0 0 12px;color:#6f6d67}.f{background:#fff;border:1px solid #e3e2dd;border-radius:18px;overflow:hidden;margin-bottom:14px}.f svg{display:block;width:100%;height:auto}ul{list-style:none;padding:0;margin:0 0 14px;columns:2}li{margin:0 0 6px;break-inside:avoid}li b{display:inline-block;width:20px;height:20px;border-radius:10px;color:#fff;text-align:center;line-height:20px;margin-right:8px}.lg{font-size:13px;color:#6f6d67}</style></head><body><h1>${esc(B.title||'Process map')}: what this PR changes</h1><p class="lg"><b style="color:#16a34a">green +</b> added · <b style="color:#dc2626">red −</b> removed · <b style="color:#d97706">amber ~</b> changed</p><ul>${list}</ul><div class="f">${both}</div></body></html>`);
 const cnt=k=>d.changes.filter(c=>c[0]==k).length,lst=d.changes.map(([k,t])=>`- **${k}** ${t}`).join('\n');
 const head=`**${cnt('+')} added · ${cnt('−')} removed · ${cnt('~')} changed**`;
 fs.writeFileSync(path.join(out,'summary.md'),timeLine+(!d.changes.length?'_No change to the process map._':d.changes.length>10?`${head}\n\n<details><summary>All changes</summary>\n\n${lst}\n</details>`:`${head}\n\n${lst}`));
 const pic=s=>`<!DOCTYPE html><html><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400;700;800&display=swap" rel="stylesheet"><style>body{margin:0}svg{display:block}</style></head><body>${s}</body></html>`;
 fs.writeFileSync(path.join(out,'diff-pic.html'),pic(both));fs.writeFileSync(path.join(out,'before-pic.html'),pic(before));fs.writeFileSync(path.join(out,'after-pic.html'),pic(after));
 fs.writeFileSync(path.join(out,'size.txt'),`${L.W} ${L.H+2*96+30}`);fs.writeFileSync(path.join(out,'size-one.txt'),`${L.W} ${L.H+96+30}`);
 console.log(d.changes.length+' changes');process.exit(0)}
console.error('usage: flowform render in.flow out.svg | flowform diff base.flow head.flow outdir');process.exit(2);
