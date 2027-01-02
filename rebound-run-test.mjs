// Real saves, then isolated races with the same roll at both ends.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit,tick=1/120;
function game(def=1,side=1,level=1){
  const s=F.make(false,level,30,Object.values(Squad.lineup(false)),44);
  F.start(s);s.kickoffTaker=null;
  const goal=def?P.right:P.left,dir=def?-1:1;
  const place=(p,d,y)=>Object.assign(p,{x:goal+dir*d*m,y:P.mid+side*y*m,vx:0,vy:0});
  const defend=s.teams[def],attack=s.teams[1-def],g=defend[0];
  for(const p of s.players)place(p,24+2*p.slot+4*p.team,-20+4*p.slot);
  place(g,3,0);
  return {s,place,g,attack,defend};
}
for(const side of [-1,1]){
  const {s,place,g}=game(1,side);
  place(s.owner,17.55,0);place(s.ball,17,0);
  BallControl.acquire(s,s.owner,null,true);
  assert(F.kick(s,'shoot',.32,{},null,P.mid+side*2*m));
  for(let i=0;i<145&&s.flight?.kind==='shot';i++)F.advance(s,tick);
  assert(s.flight?.parriedBy===g);
  F.advance(s,tick);
  assert(s.rebound?.flight===s.flight);
  for(const p of s.challengers){
    assert(!p.gk&&side*(FiveAI.target(s,p).y-s.ball.y)>0);
  }
}
function race(def=1,side=1,level=1){
  const a=game(def,side,level),{s,g,place,attack,defend}=a;
  const near=attack[9],runner=attack[8],cover=defend[3];
  place(g,2,-8);place(near,8,-2.5);place(runner,10,9);
  place(cover,18,7);place(s.ball,8,0);
  const vy=side*6*m;
  Object.assign(s,{owner:null,user:s.teams[0][4],possession:1-def,lastTouch:g});
  s.flight={kind:'loose',from:g,parriedBy:g,elapsed:.82,bounces:1,
    vx:0,vy,vz:0,wx:-vy/s.radius,wy:0,wz:0,drag:.072};
  return {...a,near,runner,cover};
}
for(const def of [0,1])for(const side of [-1,1]){
  const {s,runner,near,cover}=race(def,side);
  F.advance(s,tick);
  // A player a few metres behind the roll cannot catch it before the
  // teammate approaching from the side. The defender tries to clear it.
  assert(s.challengers[1-def]===runner&&s.challengers[def]===cover);
  assert(side*(FiveAI.target(s,runner).y-s.ball.y)>2*m);
  assert(side*(FiveAI.target(s,cover).y-s.ball.y)>2*m);
  for(let i=0;i<220&&!s.owner;i++)F.advance(s,tick);
  assert(s.owner===runner);
  F.advance(s,tick);assert(!s.rebound);

  const off=race(def,side);
  off.s.offside=[[],[]];off.s.offside[1-def].push(off.runner);
  F.advance(off.s,tick);
  assert(off.s.challengers[1-def]!==off.runner);
  const drop=race(def,side);
  drop.place(drop.runner,24,-22);drop.place(drop.cover,22,-12);
  drop.place(drop.near,19,-18);
  const t=drop.s;
  t.flight.elapsed=1.59;
  F.advance(t,.15);assert(!t.target&&t.flight?.parriedBy);
  const aim=()=>side*(FiveAI.target(t,t.challengers[def]).y-P.mid);
  const first=aim();F.advance(t,.45);
  assert(!t.target&&aim()>first+m,'follow the live roll past 1.6 seconds');
}
for(const command of ['switch','tap','stick','hard']){
  const {s,runner}=race(1,1,command==='hard'?2:1);
  if(command==='switch'){
    F.change(s);
    if(s.user===runner)F.change(s);
    assert(s.user!==runner);
  }
  if(command==='tap')F.run(s,500,P.mid);
  if(command==='stick')F.direction(s,-1,0);
  const user=s.user,target=s.target;
  F.advance(s,.3);
  assert(s.user===user&&s.target===target,'respect '+command);
}
// Ordinary loose balls and drills keep their existing assist.
for(const drill of [false,true]){
  const {s}=race();
  if(drill)s.drill='shoot';
  else delete s.flight.parriedBy;
  s.flight.elapsed=1.61;F.advance(s,tick);
  assert(!s.rebound&&s.target);
}
console.log('✓ XI parry reactions, both ends, moving targets, offside and manual controls');
