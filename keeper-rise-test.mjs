// Mirror a high drive across both goals. The gloves must move with a
// ballistic jump; neither preview coordinates nor a nominal power score
// can substitute for the first physical hit.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','match-replay','match-notes'])await import('./'+n+'.js');
const F=Five,g=PitchScale,m=g.unit,dt=1/120;
function strike(team,side,range,charge,target,level=2,opts={}){
  const s=F.make(false,level,30,Object.values(Squad.lineup(false)),101);
  F.start(s);
  const p=s.teams[team][9],k=s.teams[1-team][0],dir=team?-1:1,b=s.ball;
  const place=(p,x,y)=>Object.assign(p,{x:(team?g.left:g.right)-dir*x*m,y:g.mid+side*y*m,vx:0,vy:0});
  for(const q of s.players)place(q,45+12*q.team,4*q.slot-20);
  Object.assign(s,{kickoffTaker:null,user:p,owner:p,lastTouch:p,possession:team});
  place(p,range+.6,0);place(b,range,0);place(k,2.8,0);
  p.dx=dir;p.dy=0;k.dx=-dir;k.dy=0;
  if(opts.screen)place(s.teams[1-team][2],range-2,0);
  if(opts.empty)place(k,6,14);
  if(opts.pass)s.previousPass=s.teams[team][8];
  if(opts.away)p.dx=-dir;
  const r=MatchReplay.recorder(s);
  F.aim(s,'shoot',charge,{},null,g.mid+side*m*target);
  const aim=s.aim;
  assert(F.kick(s,'shoot',charge,{},null,g.mid+side*m*target));
  const flight=s.flight;
  assert.equal(aim.vx,flight.vx);
  let peak=0,jump=0;

  for(let i=0;i<260&&s.flight===flight&&s.phase==='play';i++){
    const {vx,vy}=k;
    F.advance(s,dt,null,r.tick);
    if(k.leap?.save){
      const {time,duration,z}=k.leap;
      if(!jump)jump=flight.elapsed;
      assert(Math.abs(Math.max(0,4.905*time*(duration-time))-z)<1e-7);
      peak=Math.max(peak,z);
      if(z>0)assert(Math.hypot(k.vx-vx,k.vy-vy)<1e-6);
    }
  }
  r.tick();
  const path=MatchReplay.route(s.shotLog[0]);
  const end=flight.stop;
  assert(end);
  assert.deepEqual(path.ball.slice(-2),[Math.round(end.x),Math.round(end.y)]);
  assert.equal(path.arc.cm.length,1+path.ball.length/2);
  assert.equal(path.arc.cm.at(-1),Math.round((end.z+g.ball)*100/m));
  assert.equal(path.arc.ms,Math.round(end.elapsed*1000));
  assert.equal(path.arc.kind,end.kind);
  assert(peak<=.3200001);
  const before=JSON.stringify(path);
  for(let i=0;i<105;i++)F.advance(s,dt,null,r.tick);
  assert.equal(JSON.stringify(path),before);
  return {end,peak,jump,pace:aim.speed/m,s};
}
for(const team of [0,1])for(const side of [1,-1]){
  const catchHigh=strike(team,side,24,.95,1.8);
  assert.equal(catchHigh.end.kind,'catch');
  assert(catchHigh.jump>.25&&catchHigh.peak>.27);
  assert(!catchHigh.s.teams[1-team][0].leap);
  const high=strike(team,side,24,.95,2.9);
  assert.equal(high.end.kind,team?'line':'parry');
  assert(high.peak>.27);
  assert.equal(strike(team,side,24,.95,3.8).end.kind,'post');
  const soft=strike(team,side,24,.27,1.5);
  assert.equal(soft.end.kind,'catch');assert(!soft.jump);
  for(const level of [0,1])assert(!strike(team,side,24,.95,1.8,level).jump);
  const noGK={empty:true};
  assert.equal(strike(team,side,24,.4,4.5,2,noGK).end.kind,'wide');
  assert.equal(strike(team,side,26,1,0,2,noGK).end.kind,'bar');
  assert.equal(strike(team,side,32,1,0,2,noGK).end.kind,'high');
  assert.equal(strike(team,side,24,.55,0,2,{screen:true}).end.kind,'block');
}
// Loading the planted leg after a completed pass adds pace only when
// the ball is in front, there is space and the hips are open to target.
for(const level of [0,1,2]){
  const attempt=(charge,opts)=>strike(0,1,18,charge,0,level,opts).pace;
  const base=attempt(.55,{});
  const set=attempt(.55,{pass:true});
  if(level===2)assert(set>base+2&&set<30);
  else assert.equal(set,base);
  assert.equal(attempt(.55,{pass:true,away:true}),base);
  assert.equal(attempt(1,{pass:true}),attempt(1,{}));
}
// The fixture above also leaves the keeper's entire team offside.
// He must hold the ball until someone drops back, then roll it out.
const waiting=strike(0,1,18,.55,0,0).s;
assert(waiting.owner?.gk&&waiting.held>.68);
assert(waiting.teams[1].slice(1).every(p=>Referee.isOffside(waiting,waiting.owner,p)));
for(let i=0;i<600&&waiting.owner?.gk;i++)F.advance(waiting,dt);
assert.equal(waiting.flight?.kind,'pass');
assert(!waiting.offside?.[1].includes(waiting.flight.receiver));
console.log('✓ High drives, mirrored keepers and frame hits, exact shot endpoints, easy and standard unchanged');
