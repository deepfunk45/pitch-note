// IFAB 11.1–11.4: freeze positions at the touch, then judge involvement.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const file of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+file+'.js');
const R=Referee,g=PitchScale,m=g.unit;
function fixture(team){
  const s=Five.make(false,1,30,Object.values(Squad.lineup(false)),654);
  Five.start(s);s.kickoffTaker=null;
  const attack=s.teams[team],defence=s.teams[1-team];
  const x=metres=>500+(team?-1:1)*metres*m;
  const from=attack[7],runner=attack[9],wide=attack[8];
  for(const p of attack)p.x=x(-10);
  for(const p of defence)p.x=x(12);
  defence[0].x=x(48);defence[1].x=x(34);
  from.x=x(18);runner.x=x(36);wide.x=x(33);
  Object.assign(s.ball,{x:x(18.6),y:from.y});
  return {s,from,runner,wide,defence,x};
}
for(const team of [0,1]){
  {
    const {s,from,runner,wide,defence,x}=fixture(team);
    assert(R.isOffside(s,from,runner));
    assert(!R.isOffside(s,from,wide));
    assert(!R.isOffside(s,from,from));
    assert(!R.isOffside(s,from,defence[0]));
    // Count opponents, including a keeper who has come out past two defenders.
    defence[0].x=x(15);
    assert(R.isOffside(s,from,wide));
    defence[2].x=x(34);
    runner.x=x(34);assert(!R.isOffside(s,from,runner));
    runner.x=x(34.01);assert(R.isOffside(s,from,runner));
    s.ball.x=x(37);assert(!R.isOffside(s,from,runner));
    runner.x=x(37)+(team?-1:1)*g.ball;assert(!R.isOffside(s,from,runner));
    runner.x=x(37.2);assert(R.isOffside(s,from,runner));
    s.ball.x=x(-10);
    for(const p of defence)p.x=x(-5);
    for(const d of [-1,0,.04,.1]){
      runner.x=x(d);assert.equal(R.isOffside(s,from,runner),d===.1);
    }
  }
  {
    const {s,from,runner,wide,defence,x}=fixture(team);
    R.snapshot(s,from);
    assert.equal(s.setPiece,null);
    wide.x=x(45);runner.x=x(-1);defence[1].x=x(49);
    assert.equal(R.offence(s,wide),null,'onside run at release');
    assert.equal(R.offence(s,defence[1]),null,'interception');
    Object.assign(s.ball,{x:runner.x,y:runner.y});
    const call=R.offence(s,runner);
    assert.equal(call.team,1-team);assert.equal(call.kind,'indirect');
    assert.equal(call.reason,'offside');assert.equal(call.offender,runner);
    assert.equal(call.victim.team,1-team);assert(!call.victim.gk);
    assert.equal(call.x,s.ball.x);assert.equal(call.y,s.ball.y);
    // An onside teammate changes the reference instant with any touch.
    R.snapshot(s,wide,'deflection');
    assert.equal(R.offence(s,runner),null);
  }
  for(const kind of ['throwIn','corner','goalKick','freeKick','indirect',undefined]){
    const {s,from,runner,defence,x}=fixture(team);
    const exempt=['throwIn','corner','goalKick'].includes(kind);
    R.snapshot(s,from); // an old phase must never leak across a restart
    s.setPiece=kind?{kind}:null;
    assert.equal(R.isOffside(s,from,runner),!exempt);
    R.snapshot(s,from,kind);
    s.setPiece=null;
    assert.equal(!!R.offence(s,runner),!exempt);
    // A save/deflection by the opposition preserves the original judgement.
    // It also counts as a teammate's touch for a forward at the opposite end.
    defence[9].x=x(-40);
    R.snapshot(s,defence[0],'deflection');
    assert(R.offence(s,defence[9]));
    assert.equal(!!R.offence(s,runner),!exempt);
    R.snapshot(s,defence[0]);
    assert.equal(R.offence(s,runner),null,'deliberate play by opponent');
  }
  {
    const {s,from,runner}=fixture(team);
    s.eleven=false;R.snapshot(s,from);
    assert.equal(R.offence(s,runner),null);assert(!R.isOffside(s,from,runner));
    s.eleven=true;s.drill='loft';R.snapshot(s,from);
    assert.equal(R.offence(s,runner),null);
  }
}
// Leave the top lane free. With the outfield line 30 m past halfway, an
// explicitly selected receiver can be offside, but running onto a through
// ball from behind that line must still work in both profiles.
for(const kid of [false,true])for(const off of [true,false]){
  const s=Five.make(kid,0,30,Object.values(Squad.lineup(kid)),743);
  Five.start(s);s.kickoffTaker=null;
  const from=s.user,runner=s.teams[0][8];
  Object.assign(from,{x:500+18*m,y:g.mid});
  Object.assign(s.ball,{x:from.x+.6*m,y:from.y});
  for(const p of s.teams[1])if(!p.gk)
    Object.assign(p,{x:500+(p.slot%2?30:26)*m,y:g.mid+(10+p.slot*2)*m});
  Object.assign(runner,{x:500+(off?36:29)*m,y:g.mid-12*m});
  assert.equal(R.isOffside(s,from,runner),off);
  assert(Five.kick(s,off?'pass':'through',.55,{},runner));
  assert(!s.setPiece&&s.flight?.receiver===runner,'wait for actual involvement');
  for(let i=0;i<360&&s.phase==='play'&&!s.owner;i++)Five.advance(s,1/120);
  if(off){
    assert.equal(s.setPiece?.reason,'offside','whistle on offside reception');
    assert.equal(s.setPiece.kind,'indirect');
    assert.equal(s.setPiece.team,1);
    assert.equal(s.setPiece.offender,runner);
    assert.equal(s.stats[0].completed,0);
    assert.equal(s.score[0],0);
  }else{
    assert(!s.setPiece&&s.owner===runner&&runner.x>500+30*m);
    assert.equal(s.stats[0].completed,1);
  }
}
// The same shot must stay live when the offside winger is away from play,
// but a touch by that winger is an offence even if it is just a deflection.
for(const inPath of [true,false]){
  const s=Five.make(false,0,30,Object.values(Squad.lineup(false)),734);
  Five.start(s);s.kickoffTaker=null;
  const runner=s.teams[0][8];
  Object.assign(s.user,{x:500+34*m,y:g.mid});
  Object.assign(s.ball,{x:s.user.x+.6*m,y:g.mid});
  for(const p of s.teams[1])if(!p.gk)Object.assign(p,{x:500+36*m,y:g.mid+(10+p.slot*2)*m});
  Object.assign(runner,{x:500+38*m,y:g.mid+(inPath?0:12*m)});
  assert(R.isOffside(s,s.user,runner));
  assert(Five.kick(s,'shoot',.55,{},null,g.mid));
  Five.advance(s,.22);
  if(inPath)assert.equal(s.setPiece?.reason,'offside');
  else assert(s.phase==='play'&&!s.setPiece&&s.flight?.kind==='shot');
}
console.log('✓ XI offside in both directions, onside runs, involvement, rebounds, exemptions and indirect restarts');
