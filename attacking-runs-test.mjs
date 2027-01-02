// Wide attacks in both directions. Positions below are measured in metres
// from the opposing goal line, positive across the pitch towards the ball.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit;
const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)/m;

function attack(team,side,depth=6,kid=false,level=0){
  const s=F.make(kid,level,30,Object.values(Squad.lineup(kid)),351),dir=team?-1:1;
  F.start(s);
  const flank=dir*side,goal=team?P.left:P.right;
  const point=(d,y)=>({x:goal-dir*d*m,y:P.mid+flank*y*m});
  const own=s.teams[team],opp=s.teams[1-team];
  const carrier=own[side<0?8:10],nine=own[9],far=own[side<0?10:8];
  const inside=own[side<0?6:7],late=own[side<0?7:6];
  Object.assign(s,{owner:carrier,possession:team,kickoffTaker:null,space:team?0:2});
  if(!team)s.user=carrier;
  Object.assign(carrier,point(depth+.6,25));
  Object.assign(s.ball,point(depth,25));
  BallControl.acquire(s,carrier,null,true);
  Object.assign(nine,point(15,-1));Object.assign(far,point(18,-15));
  Object.assign(inside,point(21,11));Object.assign(late,point(27,-6));
  Object.assign(opp[0],point(1,0));
  for(const p of opp.slice(1))Object.assign(p,point(32+2*p.slot,3*p.slot-17));
  FiveAI.mark(s);
  return {s,opp,point,nine,far,inside,late,
    target:p=>FiveAI.target(s,p),depth:p=>dir*(goal-p.x)/m,width:p=>flank*(p.y-P.mid)/m};
}

for(const team of [0,1])for(const side of [-1,1]){
  const {s,opp,point,nine,far,inside,late,target,depth,width}=attack(team,side);
  const a=target(nine),b=target(far),c=target(inside),d=target(late);
  assert(width(a)>1&&width(a)<6&&width(b)<-4,'near and far runs');
  assert(depth(a)<depth(b)&&depth(b)+3<depth(c)&&depth(c)+3<depth(d),'staggered arrivals');
  assert(width(c)>width(a)&&width(d)<0,'cutback and supporting midfielder');
  // Moving a marker onto the preferred target changes the next decision,
  // without immediately making the forward zig-zag on successive frames.
  Object.assign(opp[2],point(depth(a),width(a)));
  s.motionTime+=.1; FiveAI.mark(s);assert.deepEqual(target(nine),a);
  s.motionTime+=.25; FiveAI.mark(s);assert(gap(a,target(nine))>1.5);
  // Pull up behind a high defensive line. Neither this decision nor the
  // referee can assume the keeper is the last player back.
  const build=attack(team,side,29);
  Object.assign(build.opp[0],build.point(23,2));
  Object.assign(build.opp[3],build.point(20,-4));
  build.s.motionTime+=.25; FiveAI.mark(build.s);
  const forwards=[build.nine,build.far,build.inside,build.late].map(build.target);
  for(const t of forwards)assert(build.depth(t)>23);
  assert(build.depth(forwards[0])<26&&build.width(forwards[1])<width(b)-3);
  // The carrier turns inside. No stale run on a turnover or a set play.
  Object.assign(s.ball,point(7,16));FiveAI.mark(s);assert(!s.wideRuns);
  Object.assign(s.ball,point(7,25));FiveAI.mark(s);assert(s.wideRuns);
  s.owner=null;s.flight={kind:'loose'};FiveAI.mark(s);assert(!s.wideRuns);
  const ck=attack(team,side);
  ck.s.setPiece={kind:'corner'};FiveAI.mark(ck.s);assert(!ck.s.wideRuns);
}
for(const kid of [false,true])for(const side of [-1,1]){
  // Let the actual acceleration and braking model play out. The short
  // backwards ball must reach the late runner on either flank.
  const {s,inside,nine,far,depth,width}=attack(0,side,6,kid);
  F.advance(s,1.67);
  assert(depth(nine)<10&&width(nine)>1&&width(far)>-11);
  assert(depth(inside)>12&&depth(inside)<16.5);
  assert(F.kick(s,'pass',.4,{},inside));
  F.advance(s,.2);assert(s.wideRuns&&s.flight?.receiver===inside);
  while(s.flight&&s.motionTime<4)F.advance(s,1/120);
  assert.equal(s.owner,inside);assert.equal(s.stats[0].completed,1);
}
const easy=attack(1,1,6,true,0),hard=attack(1,1,6,true,2);
assert(easy.target(easy.far).speed<hard.target(hard.far).speed);
console.log('✓ XI wide runs, marker reactions, offside restraint and live cutbacks on both flanks');
