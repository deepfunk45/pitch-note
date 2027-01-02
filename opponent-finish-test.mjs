// Give the away forward a choice between a long effort, carrying the ball
// through an open channel and finding a better-placed teammate.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','formations','five-ai','referee','ball-physics','impact',
  'ball-control','body-physics','net-physics','five'])await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit,choose=FiveAI.attack;
function setup(kid,side,level=0){
  const s=F.make(kid,level,45,Object.values(Squad.lineup(kid)),457);
  Formations.set(s,1);F.start(s);
  const [home,away]=s.teams,wing=away[side>0?10:8],nine=away[9];
  const place=(p,x,y)=>Object.assign(p,{x:P.left+x*m,y:P.mid+side*y*m,vx:0,vy:0});
  for(const p of home.slice(1))place(p,47+p.slot,p.slot-5);
  for(const p of away.slice(1))place(p,37+p.slot,p.slot-5);
  place(home[0],2,0);place(home[2],9,-12);
  const receive=(x,y)=>{place(wing,x+.45,y);place(s.ball,x,y)};
  receive(18,8);place(nine,12,0);
  Object.assign(s,{kickoffTaker:null,owner:wing,possession:1,held:.75,think:0,random:()=>.5});
  return {s,nine,home,place,receive};
}
for(const side of [-1,1])for(const kid of [false,true]){
  const {s,nine,home,place,receive}=setup(kid,side);
  const square=choose(s);
  assert.equal(square.kind,'pass');assert(square.receiver===nine&&!square.through);
  place(nine,7,0);assert(Referee.isOffside(s,s.owner,nine));
  assert.equal(choose(s).kind,'carry');
  place(nine,12,0);place(home[3],15,4);
  assert.equal(choose(s).kind,'carry'); // a defender in the passing lane
  place(home[3],12,-1);
  assert.equal(choose(s).kind,'carry'); // a marked receiver
  place(home[3],40,0);
  nine.recover=.2;assert.equal(choose(s).kind,'carry');
  nine.recover=0;place(nine,13,7.8);nine.vy=side*6*m;
  assert.equal(choose(s).kind,'carry'); // moving away from the centre
  place(nine,12,0);
  receive(17,1);
  const drive=choose(s);
  assert(drive.kind==='carry'&&drive.x<s.ball.x&&drive.speed===(kid?116:123));
  receive(14,1);assert.equal(choose(s).kind,'shot');
  receive(17,1);
  place(home[3],17,2.4);assert.equal(choose(s).kind,'shot');
  place(home[3],40,0);
  for(const override of [{held:2.2},{lastPlay:true},{drill:true},{ballControl:{corner:true}}])
    assert.equal(choose({...s,...override}).kind,'shot');
  for(const level of [1,2])assert.equal(choose(setup(kid,side,level).s).kind,'shot');
  // Exercise the real decision timer, kick, flight and reception.
  receive(18,8);
  F.advance(s,1/60);
  assert(s.flight?.receiver===nine&&!s.flight.loft);
  for(let i=0;s.flight&&i<240;i++)F.advance(s,1/120);
  assert(s.owner===nine&&s.stats[1].completed===1);
}
console.log('OK: away forwards carry open lanes, square to an unmarked onside runner and finish under pressure');
