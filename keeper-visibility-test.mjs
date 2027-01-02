// A runner can screen the keeper after contact. Compare the line of sight
// to a real ball in flight on both goals, including late and partial cover.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const file of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
    'body-physics','net-physics','five'])await import('./'+file+'.js');
const F=Five,A=FiveAI,P=PitchScale,m=P.unit;
const near=(x,y)=>assert(Math.abs(x-y)<1e-7,x+' differs from '+y);
function shot(team=0,level=1,kid=false,mode=''){
  const s=F.make(kid,level,30,Object.values(Squad.lineup(kid)),3127);
  F.start(s);s.kickoffTaker=null;
  const g=s.teams[1-team][0],q=s.teams[1-team][4],p=s.teams[team][9];
  const dir=team?-1:1,goal=team?P.left:P.right;
  const at=(p,d,y=0)=>Object.assign(p,{x:goal-dir*d*m,y:P.mid+y*dir*m,
    dx:dir,dy:0,vx:0,vy:0});
  for(const a of s.players)at(a,40+20*a.team,4*a.slot-20);
  at(p,18.6);at(s.ball,18);at(g,2);at(q,11);
  Object.assign(s,{owner:p,user:p,possession:team,lastTouch:p});
  BallControl.acquire(s,p,null,true);
  if(mode==='corner')s.ballControl.corner={marker:q};
  if(mode==='drill')s.drill='shoot';
  if(mode==='fk')s.setPiece={kind:'freeKick'};
  if(mode==='penalty')s.setPiece={kind:mode,diveSide:1};
  assert(F.kick(s,'shoot',.61,{y:dir}));
  s.user=s.teams[0][9];
  const f=s.flight;
  function watch(ticks){
    for(let i=0;i<ticks;i++){
      f.elapsed+=1/120;A.mark(s);
    }
    return f.view?.delay||0;
  }
  return {s,b:s.ball,q,g,f,at,watch};
}
for(const team of [0,1])for(const level of [1,2]){
  const clear=shot(team,level);
  clear.at(clear.q,11,2);
  near(clear.watch(8),0);
  clear.at(clear.q,11);
  near(clear.watch(24),0); // Already tracked the initial flight.
  const part=shot(team,level);
  part.at(part.q,11,.28); // Project onto the shoulder.
  near(part.watch(6),.025);
  const low=shot(team,level);
  low.at(low.q,16);low.q.leap={z:.45};
  near(low.watch(6),0); // Below the raised boots.
  const high=shot(team,level);
  high.b.z=2.5*m;near(high.watch(9),0);
  for(const depth of [1,20]){
    const back=shot(team,level);
    back.at(back.q,depth);
    near(back.watch(12),0); // Behind the keeper or behind the ball.
  }
  const hidden=shot(team,level);
  near(hidden.watch(16),16/120);
  const {s,g,f,at,q}=hidden;
  at(q,11,2);
  const delay=(team?[0,.21,.25]:[0,.215,.16])[level];
  hidden.watch(Math.ceil(120*delay)-16);
  assert(!A.target(s,g).speed);
  const snapshot={...f.view};
  A.mark(s);assert.deepEqual(f.view,snapshot);
  f.y=2*P.mid-f.y;f.goalZ+=m;
  assert(!A.target(s,g).speed,'cannot see an intended destination');
  hidden.watch(15);assert(A.target(s,g).speed>0);
  const prolonged=shot(team,level);
  near(prolonged.watch(44),.18);
  for(const mode of ['fk','penalty','corner','drill']){
    const z=shot(team,level,false,mode);
    z.watch(10);assert(!z.f.view);
  }
  for(const [n,kid] of [[0,false],[level,true]]){
    const z=shot(team,n,kid);
    z.watch(10);assert(!z.f.view);
  }
}
for(const team of [0,1]){
  const {s,b,g,f,q,at}=shot(team);
  at(q,8); // Keep the screening player well beyond the first four metres.
  const initial={x:b.x,y:b.y,z:b.z};
  for(let j=0;j<12;j++)F.advance(s,1/(s.tempo*120));
  assert(s.flight===f&&Math.hypot(b.x-initial.x,b.y-initial.y)>1.5*m);
  assert(f.view.delay>.025&&f.view.delay<.11&&A.target(s,g).speed===0);
}
console.log('✓ XI screened shots, partial view, live motion, both goals and restarts');
