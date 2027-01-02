// Opponent attacks left. Keep the same receiver and alter only the
// cover behind him, then let the normal movement and ball rules play out.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit;
const at=(d,y)=>({x:P.left+d*m,y:P.mid+y*m});
function move(p,d,y){Object.assign(p,at(d,y))}
function setup(level,side){
  const s=F.make(false,level,30,Object.values(Squad.lineup(false)),842);
  F.start(s);
  const [blue,red]=s.teams,g=blue[0],cb=blue[2],a=red[6],q=red[9];
  for(const p of blue.slice(1))move(p,42+p.slot,side*(p.slot-5)*3);
  for(const p of red.slice(1))move(p,79+p.slot,side*(p.slot-5)*3);
  move(g,2,0);move(cb,14,side*18);move(a,38,side*7);move(q,21,-side*2);
  q.vx=-2*m;q.vy=side*.8*m;
  Object.assign(s.ball,at(37.4,side*7));
  Object.assign(s,{possession:1,owner:a,lastTouch:a,kickoffTaker:null,user:cb,held:.72,think:0});
  BallControl.acquire(s,a,null,true);
  return {s,g,cb,q};
}
function receive(s){
  for(let i=0;i<400&&s.phase==='play'&&!s.owner;i++)F.advance(s,1/120);
  return s.owner;
}
for(const level of [0,1,2])for(const side of [-1,1]){
  const {s,q}=setup(level,side);
  const x=q.x;
  F.advance(s,1/120);
  const f=s.flight;
  assert(f?.through&&f.receiver===q&&!f.loft);
  assert(f.x<x-6*m&&(f.y-q.y)*side>0);
  assert.equal(receive(s),q);
  assert(q.x<x-4*m&&s.stats[1].completed===1);
  // Once the pass leaves the boot, steering the selected defender into
  // its path can still win it. No player positions are changed in flight.
  const race=setup(level,side);
  move(race.cb,14,side*4);
  const game=race.s;
  F.advance(game,1/120);
  assert(game.flight?.through&&game.user===race.cb);
  const meet=P.left+17*m;
  F.run(game,meet,game.ball.y+(meet-game.ball.x)*game.flight.vy/game.flight.vx);
  game.dash=true;
  assert.equal(receive(game),race.cb);
  assert.equal(game.stats[1].completed,0);
  // A defender closing the gap or a keeper already off his line makes
  // the pass into space risky. The short ball to feet remains available.
  for(const keeper of [false,true]){
    const {s,g,cb,q}=setup(level,side);
    move(keeper?g:cb,12,-side*2);
    F.advance(s,1/120);
    assert(s.flight?.receiver===q&&!s.flight.through&&!s.flight.loft);
  }
  const off=setup(level,side);
  move(off.cb,29,side*18);
  assert(Referee.isOffside(off.s,off.s.owner,off.q));
  F.advance(off.s,1/120);
  assert.notEqual(off.s.flight?.receiver,off.q);
}
// A high line has screened the feet but left a diagonal open. Only
// moving the marker, not reading a menu choice, should change the pass.
for(const level of [0,1,2])for(const side of [1,-1]){
  for(const test of ['open','screen','late','offside']){
    const {s,cb,q}=setup(level,side),blue=s.teams[0],marker=blue[3];
    for(const p of blue.slice(1))move(p,76+p.slot,side*(p.slot-5)*3);
    move(cb,31,side*21);move(s.owner,51,side*14);
    Object.assign(s.ball,at(50.4,side*14));move(q,35,-side*5);
    move(marker,35,-side*3.5);
    if(test==='screen')move(marker,33,.5*side);
    if(test==='late')move(marker,33,-side*5);
    if(test==='offside')move(q,30,-side*5);
    BallControl.acquire(s,s.owner,null,true);
    const line=-Referee.offsideLine(s,1),before=q.x;
    if(test==='offside'){
      FiveAI.mark(s);
      assert(FiveAI.target(s,q).x>=line+m);
      assert.equal(q.x,before);
      assert.notEqual(FiveAI.attack(s).receiver,q);
      continue;
    }
    F.advance(s,1/120);
    const f=s.flight;
    assert.equal(f?.receiver,q);
    if(test==='screen'){
      assert(!f.through&&f.x>line);
      assert.equal(receive(s),q);
    }else{
      assert(f.through&&f.x<line-m);
      assert.equal(receive(s),test==='late'?marker:q);
    }
  }
}
console.log('✓ CPU through balls, moving receivers, manual interceptions, keeper position and offside');
