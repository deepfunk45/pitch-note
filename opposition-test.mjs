// Bay City's formation is a target, never a teleport. Check both
// flanks, time to organise and the half-time score / shot response.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five'])await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit;
function kick(seed=112,level=1,small=false,kid=false){
  const s=F.make(kid,level,30,small?[]:Object.values(Squad.lineup(kid)),seed);
  F.start(s);return s;
}
for(const kid of [false,true]){
  const seed=0xfeed0456;
  assert(!kick(seed,0,false,kid).rivalBlock);
  assert(!kick(seed,1,true,kid).rivalBlock);
  const f=kick(seed,1,false,kid);
  assert.equal(f.rivalBlock,'press');
  const same=kick(seed,1,false,kid);
  for(let i=0;i<15;i++)F.aim(f,'pass');
  assert.equal(f.random(),same.random());
  F.practice(f,'loft');assert(!f.rivalBlock);
}
for(const seed of [0xf0000012,0xfe002334]){
  const s=kick(seed),red=s.teams[1],positions=red.map(q=>[q.x,q.y]);
  const read=plan=>{
    s.rivalBlock=plan;
    return red.map(q=>FiveAI.target(s,q));
  };
  const normal=read('balance');
  assert.deepEqual(read('press'),normal);
  assert.deepEqual(read('screen'),normal);
  s.kickoffTaker=null;
  assert.deepEqual(read('press'),read('balance'));
  s.motionTime=10;
  const base=read('balance'),compact=read('screen'),high=read('press');
  const a=s.rivalSide===1?6:7;
  assert(high[a].x<base[a].x-8*m&&high[13-a].x>high[a].x+6*m);
  assert(Math.abs(high[a].x-high[9].x)<3*m);
  assert(Math.abs(high[5].x-high[13-a].x)<3*m);
  assert(compact[2].x>base[2].x+m&&high[2].x<base[2].x-m);
  for(const j of [8,10]){
    assert(compact[j].x>base[j].x+9*m);
    assert(high[j].x>base[j].x+6*m);
  }
  for(const plan of [compact,high])for(let j=0;j<11;j++)assert.equal(plan[j].speed,base[j].speed);
  assert.deepEqual(red.map(q=>[q.x,q.y]),positions);
  s.ball.x=P.right-12*m;
  assert.deepEqual(read('screen'),read('balance'),'near goal protect the box');
  s.ball.x=500;s.ballControl.corner={};
  assert.deepEqual(read('press'),read('balance'),'corner coverage stays in charge');
}
function halftime(seed,home,away,centralShots,expected){
  const s=kick(seed),before=s.rivalBlock;
  s.clock=s.seconds;s.phase='goal';s.phaseTime=1.64;
  s.score=[home,away];s.centralShots=centralShots;
  F.advance(s,.1);
  assert.equal(s.phase,'half');
  assert.equal(s.firstBlock,before);
  assert.equal(s.rivalBlock,expected);
  F.start(s);
  assert(s.half===2&&s.rivalBlock===expected);
}
halftime(55,1,0,2,'press');
halftime(0xf0000000,1,2,0,'screen');
halftime(55,0,0,2,'screen');
halftime(55,0,0,1,'balance');
halftime(0x70000000,0,0,0,'balance');
console.log('✓ XI defensive shapes, no instant shifts or speed boosts, score and central pressure at half-time');

// On hard, facing the release point lets a defender react sooner.
// Changing the destination or turning afterwards cannot change that read.
for(const kind of ['pass','through','loft']){
  const s=kick(42,2),[blue,red]=s.teams;
  s.kickoffTaker=null;
  for(const q of red.slice(1))Object.assign(q,{x:800,y:P.mid+20*(q.slot-6)});
  Object.assign(blue[6],{x:s.ball.x+12*m,y:P.mid});
  Object.assign(red[6],{dx:-1,dy:0});
  Object.assign(red[7],{dx:1,dy:0,y:P.mid});
  assert(F.kick(s,kind,0,{},blue[6]));
  FiveAI.mark(s);
  const f=s.flight;
  if(kind!=='pass'){assert(!f.readTimes);continue}
  assert(Math.abs(f.readTimes[6]-.1)<1e-6&&Math.abs(f.readTimes[7]-.22)<1e-6);
  const times=[...f.readTimes],y=f.y;
  red[6].dx=1;f.y+=m;
  FiveAI.mark(s);assert.deepEqual(f.readTimes,times);f.y=y;
  for(let j=0;j<150&&s.flight;j++)F.advance(s,1/120);
  assert.equal(s.owner,blue[6]);
  F.advance(s,.12);assert(s.regroup&&!s.defence);
  s.owner.vx=4*m;FiveAI.mark(s);
  assert(!s.regroup&&s.defence);
  s.owner.vx=0;s.held=.43;FiveAI.mark(s);
  assert(!s.regroup&&s.defence);
}
console.log('✓ XI hard press, sight of release, reaction on receiving, dribbling and exclusions');
