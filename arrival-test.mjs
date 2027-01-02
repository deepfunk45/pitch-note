// A midfield runner can arrive from the far side or follow their own pass.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five'])await import('./'+n+'.js');
const P=PitchScale,m=P.unit;
for(const kid of [false,true])for(const side of [-1,1]){
  function make(){
    const s=Five.make(kid,0,45,Object.values(Squad.lineup(kid)),871);
    Five.start(s);
    const [home,away]=s.teams;
    const runner=away[side>0?7:6],from=away[side>0?6:7],nine=away[9];
    const at=(x,y)=>({x:P.left+x*m,y:P.mid+y*m*side});
    for(const p of home)Object.assign(p,at(33+p.slot,p.slot*4-20));
    Object.assign(home[0],at(2,0));Object.assign(home[3],at(14,-6));
    Object.assign(runner,at(44,-12));Object.assign(from,at(45,13));Object.assign(nine,at(29,1));
    Object.assign(s,{possession:1,owner:null,kickoffTaker:null,flight:{kind:'pass',from,receiver:nine,
      elapsed:.21,vx:-15*m,vy:-9*m,range:20*m,travel:4*m,...at(29,1)}});
    Object.assign(s.ball,at(41,10));
    return {s,runner,nine,home,at};
  }
  const {s,runner,nine,home,at}=make();
  const pass=s.flight;
  FiveAI.mark(s);
  assert.equal(s.insideRun?.runner,runner);
  assert.equal(s.flight,pass);assert.equal(s.flight.receiver,nine);
  const t=FiveAI.target(s,runner);
  assert(t.x<runner.x&&t.x>=-Referee.offsideLine(s,1)+m);
  assert((t.y-P.mid)*side<0&&Math.abs(t.y-P.mid)<7*m);
  const end=s.insideRun.until;
  Object.assign(home[3],at(21,-5));s.owner=nine;s.flight=null;Object.assign(s.ball,at(29,1));
  FiveAI.mark(s);assert.equal(s.insideRun.until,end);assert(FiveAI.target(s,runner).x>t.x+5*m);
  s.motionTime=end+.05;FiveAI.mark(s);assert(!s.insideRun);
  for(const cancel of [
    ({s})=>s.level=1,({s})=>s.level=2,({s})=>s.flight.kind='shot',({s})=>s.drill=true,
    ({s})=>s.flight.restart='freeKick',({s})=>s.flight.elapsed=.05,({s})=>s.flight.loft=true,
    ({s})=>s.flight.through=true,({s})=>s.flight.vx=10*m,({s})=>s.possession=0,
    ({s,runner})=>s.flight.receiver=runner,({runner})=>runner.recover=.5,
    ({s})=>s.setPiece={kind:'freeKick'},({s})=>s.restartTouch={kind:'kickoff'},
    ({runner})=>runner.sentOff=true]){
    const scene=make();cancel(scene);FiveAI.mark(scene.s);assert(!scene.s.insideRun,cancel.toString());
  }
  for(const level of [0,1,2]){
    const pair=make(),q=pair.s.flight.from;
    pair.s.level=level;
    // The initial passer can overlap in the channel opposite the late run.
    FiveAI.mark(pair.s);
    const near=FiveAI.target(pair.s,q);
    assert((near.y-P.mid)*side>0&&Math.abs(near.y-P.mid)<8*m);
    assert(near.x<q.x&&near.x>=-Referee.offsideLine(pair.s,1));
    pair.s.previousPass=q;pair.s.owner=pair.nine;pair.s.held=.8;pair.s.flight=null;
    Object.assign(pair.s.ball,at(21,0));
    Object.assign(pair.nine,at(21.5,0));
    Object.assign(q,at(23,7),{vx:-4*m,vy:-side*m});
    Object.assign(pair.home[3],at(12,-13));
    const back=FiveAI.attack(pair.s);
    assert(back.kind==='pass'&&back.through&&back.receiver===q);
    const target=Five.throughPoint(pair.s,q,back.power);
    assert(target.x<pair.s.ball.x&&target.y!==P.mid);
    Object.assign(pair.home[2],target);
    const blocked=FiveAI.attack(pair.s);
    assert(!(blocked.through&&blocked.receiver===q));
    Object.assign(pair.home[2],at(37,20));
    Object.assign(q,at(11,7));
    assert(Referee.isOffside(pair.s,pair.nine,q));
    assert.notEqual(FiveAI.attack(pair.s).receiver,q);
  }
}
console.log('✓ Away interior arrival, live line, both flanks, both ages and exclusions');
