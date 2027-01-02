// XI keeper handling diagnostics. Isolate location, angle and power from
// player movement, then run normal physics until a recovery or restart.
// All positions below are in metres. A second group varies keeper depth.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
    'body-physics','net-physics','five'])await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit,members=Object.values(Squad.lineup(false));
const groups={home:{},away:{},mixed:{}};
function add(map,name){map[name]=(map[name]||0)+1}
function shot(i,group,team,depth,wide,aim,power,gap,ky){
  const s=F.make(false,1,30,members,Math.imul(2654435761,i)+2831);
  F.start(s);F.setTempo(s,1.25);
  const dir=team?-1:1,goal=team?P.left:P.right;
  const own=s.teams[team],opp=s.teams[1-team];
  const point=(p,d,y)=>Object.assign(p,{x:goal-dir*d*m,y:P.mid+y*m,vx:0,vy:0,dx:dir,dy:0});
  for(const p of s.players)point(p,35+p.team*10,-30+5.8*p.slot);
  point(opp[0],gap,ky);opp[0].dx=-dir;
  point(own[0],92,0);
  const user=own[9];
  point(user,depth+.6,wide);point(s.ball,depth,wide);
  point(own[8],15,-18);point(own[10],15,18);
  point(opp[2],10,-11);point(opp[3],10,11);
  // Force the chosen team to strike. Return the controlled player to
  // the home side immediately so both teams react to any loose ball.
  Object.assign(s,{owner:user,user,possession:team,lastTouch:user,kickoffTaker:null});
  BallControl.acquire(s,user,null,true);
  assert(F.kick(s,'shoot',power,{},null,P.mid+aim*m));
  s.user=s.teams[0][9];s.random=()=>.5;
  const at=s.events.length;
  for(let j=0;j<120&&s.phase==='play'&&s.flight?.kind==='shot';j++)F.advance(s,1/30);
  const hit=s.events.slice(at).find(v=>['parry','goal','save','block','post','bar'].includes(v));
  add(group.firstTouches??={},hit||s.setPiece?.kind||'other');
  if(hit!=='parry')return;
  for(let j=0;j<150&&s.phase==='play'&&!s.owner;j++)F.advance(s,1/30);
  const result=s.setPiece?.kind||(s.phase==='goal'?'goal':
    s.owner?.gk?'keeper':s.owner?s.owner.team===team?'attack':'defence':'unresolved');
  add(group.parryResults??={},result);
}
for(const team of [0,1]){
  let i=0;
  const group=team?groups.away:groups.home;
  for(const d of [10,14,18,22,26])for(const y of [-9,-4,0,4,9])
    for(const goal of [-3.1,-1.8,1.8,3.1])for(const power of [0,.4,.75]){
      const g=Math.min(4.6,Math.max(1.5,1.5+.14*(25-d)));
      shot(i++,group,team,d,y,goal,power,g,g*y/d);
    }
}
let seed=8887;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
for(let i=0;i<400;i++){
  const d=8+rand()*20,y=(rand()-.5)*20,g=1+rand()*5,ky=y*g/d+(rand()-.5)*2;
  shot(i,groups.mixed,i%2,d,y,(rand()-.5)*7,rand()*.94,g,ky);
}
const sum=map=>Object.values(map).reduce((n,v)=>n+v,0);
for(const [name,group] of Object.entries(groups)){
  assert.equal(sum(group.firstTouches),name==='mixed'?400:300);
  assert.equal(sum(group.parryResults),group.firstTouches.parry);
  console.log(name,group);
}
