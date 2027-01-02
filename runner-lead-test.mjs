// An angled pass towards a sprinting receiver. The marker is on the
// inside of the lane, so the easy pass may have to shorten its lead.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit;
function diagonal(kid,side,tempo,d,offset){
  const s=F.make(kid,0,30,Object.values(Squad.lineup(kid)),556);
  F.setTempo(s,tempo);F.start(s);s.kickoffTaker=null;
  for(const p of s.teams[1])Object.assign(p,{x:850,y:120+p.slot*40});
  const q=s.teams[0][side<0?6:7],marker=s.teams[1][side<0?10:8];
  const dx=Math.cos(Math.PI/6),dy=Math.sin(Math.PI/6);
  Object.assign(q,{x:500+d*m*dx,y:P.mid+side*d*m*dy,vx:6.8*m,vy:0});
  Object.assign(marker,{
    x:500+m*(d*.6*dx+offset*dy),
    y:P.mid+side*m*(d*.6*dy-offset*dx)
  });
  const x=q.x;
  F.aim(s,'pass',0,{},q);
  const aim=s.aim;
  assert(F.kick(s,'pass',0,{},q));
  const f=s.flight;
  assert.equal(q.x,x);assert.equal(q.reach,.9*m);
  assert.equal(f.x,aim.x);assert.equal(f.y,aim.y);
  let minSpeed=Infinity;
  while(s.flight===f&&f.kind==='pass'&&s.motionTime<3){
    F.advance(s,1/(120*tempo));
    minSpeed=Math.min(minSpeed,q.vx);
  }
  return {received:s.owner===q,intercepted:s.owner===marker,lead:(f.x-x)/m,minSpeed};
}
for(const kid of [true,false])for(const side of [-1,1])for(const tempo of F.tempos){
  // Outside the closing defender's reach the runner should never need
  // to reverse to catch a ball that was played at his former position.
  for(const d of [12,14,18,21,25]){
    const free=diagonal(kid,side,tempo,d,4.9);
    assert(free.received&&free.minSpeed>0&&free.lead>2);
  }
  const tight=diagonal(kid,side,tempo,12,2.8);
  assert(tight.received&&tight.lead>0&&tight.lead<2);
}
assert(diagonal(false,1,1.25,25,2.8).intercepted);
console.log('✓ XI angled passes lead a runner in space, shorten under pressure and allow interception');
