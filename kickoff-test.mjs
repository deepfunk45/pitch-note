// Reproduce actual kickoff controls, including a sprint held through a restart.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['soccer','squad','five-ai','referee','ball-physics','impact',
  'ball-control','body-physics','net-physics','five'])await import('./'+name+'.js');
const F=Five,P=PitchScale;
function match(small,kid,level){
  const s=F.make(kid,level,30,small?[]:Object.values(Squad.lineup(kid)),556);
  F.start(s);return s;
}
const powers=[0,.4,.55,.61,.68,.73,.75,.8,.82,.85,.9,.95,1];
for(const small of [false,true])for(const kid of [false,true])for(const level of [0,1,2]){
  const make=()=>match(small,kid,level);
  const s=make(),k=s.owner,q=s.teams[0][small?2:6];
  assert.equal(s.kickoffTaker,k);
  const atStart=s.players.map(p=>[p.x,p.y]);
  s.dash=true;
  F.run(s,800,344);
  assert.equal(s.target,null);
  for(const v of [[1,0],[.8,.6],[-1,0],[0,-1]]){
    F.direction(s,...v);F.advance(s,.8);
    assert.equal(s.clock,0);
    assert.deepEqual(s.players.map(p=>[p.x,p.y]),atStart);
    assert.deepEqual([s.ball.x,s.ball.y],[500,P.mid]);
  }
  F.direction(s,0,0);s.dash=false;
  assert(F.kick(s,'pass',.5,{},q));
  assert.equal(s.kickoffTaker,null);
  for(let i=0;!s.owner&&i<200;i++)F.advance(s,1/120);
  assert(s.clock>0&&s.owner===q&&s.user===q&&s.stats[0].completed===1);
  const x=q.x;
  F.direction(s,1,0);F.advance(s,.2);
  assert(q.x>x);
  // Restart after conceding; no residual input or old pass starts the clock.
  const time=s.clock;
  Object.assign(s,{phase:'goal',phaseTime:0,scorer:1});
  F.advance(s,2);
  assert(s.phase==='play'&&s.owner===k&&s.kickoffTaker===k&&s.clock===time);
  assert(F.kick(s,'through',.3));
  assert(!s.kickoffTaker&&s.flight.kind==='pass');
  s.phase='half';s.clock=s.seconds;F.start(s);
  const wing=s.kickoffWing;
  F.advance(s,.25);
  assert(s.owner.team===1&&s.owner===s.kickoffTaker&&s.clock===s.seconds);
  F.advance(s,.1);
  assert(!s.kickoffTaker&&s.flight.kind==='pass'&&s.flight.receiver===wing&&s.clock>s.seconds);

  const training=make();
  training.passFirst=true;
  assert(F.needsPass(training));
  F.aim(training,'shoot',.6);
  assert(!training.aim&&!F.kick(training,'shoot',.7));
  const suggestion=F.suggestion(training);
  assert(suggestion.kind==='pass'&&suggestion.receiver);
  assert(F.kick(training,'pass',.5,{},training.teams[0][small?2:6]));
  assert(F.needsPass(training),'sending alone is not a completion');
  for(let i=0;!training.owner&&i<200;i++)F.advance(training,1/120);
  assert(!F.needsPass(training)&&F.kick(training,'shoot',.6));
  Object.assign(training,{phase:'goal',phaseTime:0,scorer:1});
  F.advance(training,2);
  assert(F.needsPass(training),'a pass cannot carry over from the previous kickoff');

  for(const side of [0,-1,1])for(const power of powers){
    const a=make(),g=a.teams[1][0],gx=g.x;
    assert(F.kick(a,'shoot',power,{x:0,y:side}));
    assert(!a.kickoffTaker&&a.stats[0].shots===1&&a.flight.kind==='shot');
    F.advance(a,.1);
    if(!small)assert.equal(g.x,gx,'do not read the aim before reacting');
    for(let i=0;i<400&&a.flight&&a.phase==='play';i++)F.advance(a,1/120);
    const context=JSON.stringify({small,kid,level,side,power});
    assert.equal(a.score[0],0,context);
    if(!small&&!side&&power===.55){
      assert(g.x>gx+P.unit,'keeper retreats under the dipping ball');
      assert(a.stats[1].saves===1&&a.owner===g,context);
    }
  }
}
// Simulate a change of possession, automatic distribution and a keeper
// giving up a loose ball on the line. None is a completed manual pass.
for(const kid of [false,true]){
  const a=match(false,kid,0);
  assert(F.kick(a,'shoot',.55));
  a.passFirst=true;a.passComplete=true;
  for(let i=0;!a.owner&&i<400;i++)F.advance(a,1/120);
  assert(a.owner?.gk&&a.owner.team===1&&!a.passComplete);
  const b=match(false,kid,0);
  b.passFirst=true;
  assert(F.kick(b,'pass',.5,{},b.teams[0][0]));
  for(let i=0;!b.owner&&i<400;i++)F.advance(b,1/120);
  assert(b.owner.gk);
  b.passComplete=false;
  F.advance(b,.72);
  for(let i=0;!b.owner&&i<400;i++)F.advance(b,1/120);
  assert(b.user===b.owner&&b.stats[0].completed===2&&F.needsPass(b));
  const c=match(false,kid,0);
  c.passFirst=true;
  assert(F.kick(c,'pass',.4));
  c.teams[1][0].y=P.mid+90;
  Object.assign(c.ball,{x:P.right,y:P.mid,z:0});
  Object.assign(c.flight,{vx:P.unit*22,vy:0,vz:0});
  F.advance(c,.04);
  assert(c.phase==='restart'&&c.owner===c.teams[1][0]&&c.score[0]===0&&c.notice==='passFirst');
  for(const kind of ['pk','fk']){
    const d=match(false,kid,0);
    F.practice(d,kind);d.drill=null;d.passFirst=true;
    assert.equal(F.kick(d,'shoot',.6),kind==='pk');
    if(kind==='fk'){
      d.setPiece.wait=0;
      F.advance(d,1/120);
      assert(d.flight?.kind==='pass'&&!d.flight.manual);
    }
  }
}
for(const drill of ['fk','pk','loft']){
  const s=match(false,true,0);
  F.practice(s,drill);assert(!s.kickoffTaker);
  assert(F.kick(s,drill==='loft'?'loft':'shoot',.61));
  assert(s.flight);
}
console.log('✓ 12 kickoff and restart scenarios, 468 direct shots, reaction delay, GK retreat and practice modes');
