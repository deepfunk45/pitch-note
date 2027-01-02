// Compare mirrored physical scenes before either AI has another decision.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const file of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+file+'.js');
const g=PitchScale,m=g.unit,xi=Object.values(Squad.lineup(false)),R=Referee,F=Five;
let n=569129;
const rand=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
function scene(team,z){
  const s=F.make(false,1,30,xi,234);
  F.start(s);s.kickoffTaker=null;s.shield=0;
  const dir=team?-1:1,goal=team?g.left:g.right;
  const a=s.teams[team][9],q=s.teams[1-team][z.keeper?0:2];
  for(const p of s.players)Object.assign(p,{x:500,y:g.mid+dir*30*m,vx:0,vy:0});
  Object.assign(a,{x:goal-dir*z.depth*m,y:g.mid+dir*z.width*m,
    vx:dir*z.speed*m*Math.cos(z.angle),vy:dir*z.speed*m*Math.sin(z.angle),dx:dir*Math.cos(z.angle),dy:dir*Math.sin(z.angle)});
  Object.assign(q,{x:a.x-dir*z.dist*m*Math.cos(z.contact),y:a.y-dir*z.dist*m*Math.sin(z.contact),
    vx:dir*z.toward*m*Math.cos(z.intent),vy:dir*z.toward*m*Math.sin(z.intent),
    tackle:z.tackle,tx:dir*Math.cos(z.intent),ty:dir*Math.sin(z.intent),minorFouls:z.fouls,yellows:z.yellow});
  if(z.cover)Object.assign(s.teams[1-team][3],{x:a.x+dir*z.gap*m,y:a.y+dir*z.flank*m});
  Object.assign(s.ball,{x:a.x+a.dx*m*z.control,y:a.y+a.dy*m*z.control,z:z.height*m});
  Object.assign(s,{possession:team,owner:a,lastTouch:a,user:team&&!q.gk?q:s.teams[0][1]});
  if(z.late){
    s.owner=null;s.flight={kind:'shot',from:a,elapsed:.09,vx:dir*20*m,vy:0,vz:0};
    s.ball.x+=dir*1.6*m;
  }
  const c=R.check(s);
  if(!c)return 'clean';
  const card=R.report(s,c);
  const benefit=!!R.benefit(s,c,card);
  R.issue(s);
  const shown=s.cards[0];
  return [c.kind,c.reason,benefit,shown?.reason,shown?.kind].join('/');
}
const buckets={};
for(let i=0;i<6000;i++){
  const contact=(rand()-.5)*Math.PI*2;
  const z={depth:3+rand()*38,width:rand()*36-18,dist:.46+rand()*.58,
    angle:(rand()-.5)*1.6,speed:rand()*7.5,contact,intent:contact+(rand()-.5)*1.4,
    toward:rand()*8.3,tackle:rand()<.6?.08+rand()*.2:0,cover:rand()<.45,
    gap:1+rand()*12,flank:rand()*14-7,control:.3+rand()*1.3,height:rand()<.8?0:rand(),
    fouls:Math.floor(rand()*3),yellow:+(rand()<.3),late:rand()<.15,keeper:rand()<.1};
  const l=scene(0,z),r=scene(1,z);
  assert.equal(l,r,JSON.stringify(z));
  const key=l==='clean'?'clean':l.split('/').at(-1)||'ordinary';
  buckets[key]=(buckets[key]||0)+1;
}
console.log('6000 mirrored pairs matched',buckets);
