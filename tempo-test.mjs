// Wall-clock controls and match duration must be independent of simulation pace.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
const storage=new Map();
globalThis.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','playbook','match','five-screen'])await import('./'+n+'.js');
const F=Five,m=PitchScale.unit,near=(a,b)=>assert(Math.abs(a-b)<1e-8,a+' vs '+b);
const key='pitch-note:five:26-27:adult';
const settings=FiveScreen.settings;
assert.equal(settings(true).tempo,1.25);
for(const tempo of [0,1,1.25,1.45,3,null,'2']){
  storage.set(key,JSON.stringify({tempo,passFirst:1}));
  assert.equal(settings(false).tempo,F.tempos.includes(tempo)?tempo:1.25);
  assert.equal(settings(false).passFirst,1);
  assert.equal(settings(true).tempo,1.25);
}
function make(kid,rate,small=false){
  const s=F.make(kid,0,30,small?[]:Object.values(Squad.lineup(kid)),556);
  F.setTempo(s,rate);F.start(s);
  return s;
}
function drive(kid,rate){
  const s=make(kid,rate),p=s.owner,x=p.x;
  // Recreate a clear run in open play, without a tackle during the turn.
  for(const q of s.teams[1].slice(1))q.x=800;
  s.kickoffTaker=null;
  s.dash=true;F.direction(s,1,0);
  let first;
  for(let i=1;i<=600;i++){
    F.advance(s,1/600);
    if(p.x>=x+m&&!first)first=i/600;
    assert(Math.hypot(p.vx,p.vy)<=7.25*m+1e-6);
  }
  near(s.clock,1);near(s.motionTime,rate);
  const turn=p.x;
  F.direction(s,-1,0);let brake=0;
  while(p.vx>0&&brake<1){F.advance(s,1/600);brake+=1/600}
  assert(s.owner===p&&p.x>turn&&p.vx<=0);
  return {first,brake};
}
function oneTwo(kid,rate){
  const s=make(kid,rate),p=s.owner,q=s.teams[0][6];
  s.passFirst=true;
  assert(!F.kick(s,'shoot',.55));
  const times=[];
  for(const dst of [q,p]){
    assert(F.kick(s,'pass',.28,{},dst));
    while(s.clock<3&&!s.owner)F.advance(s,1/600);
    assert(s.owner===dst&&!F.needsPass(s));
    times.push(s.clock);
  }
  return times;
}
for(const kid of [false,true]){
  const runs=F.tempos.map(rate=>drive(kid,rate));
  const combos=F.tempos.map(rate=>oneTwo(kid,rate));
  const [old,normal,fast]=runs;
  assert(normal.first<.33&&normal.first<old.first*.8&&fast.first<normal.first);
  assert(normal.brake>.2&&normal.brake<old.brake*.7&&fast.brake<normal.brake);
  for(const i of [0,1])assert(combos[1][i]<combos[0][i]*.78&&combos[2][i]<combos[1][i]);
  console.log(kid?'Child':'Adult','one-two (ms)',combos.map(([,t])=>Math.round(t*1000)));
  for(const rate of F.tempos){
    for(const small of [false,true]){
      const s=make(kid,rate,small);
      F.advance(s,2);near(s.clock,0);near(s.motionTime,0);
      assert(F.kick(s,'pass',.4,{},s.teams[0][small?2:6]));
      F.advance(s,.1);
      near(s.clock+s.acc,.1);near(s.motionTime+s.acc*rate,.1*rate);
      // Changing during a pass must not jump the ball or alter its velocity.
      const b={...s.ball},vx=s.flight.vx,start=s.motionTime,carry=s.acc;
      F.setTempo(s,1.45);
      assert.deepEqual(s.ball,b);near(s.flight.vx,vx);
      F.advance(s,.1);near(s.clock+s.acc,.2);near(s.motionTime+s.acc*1.45,start+(.1+carry)*1.45);
      s.clock=29.9;
      F.advance(s,.11);assert.equal(s.phase,'half');near(s.clock,30);
      F.start(s);F.advance(s,.30);assert(s.kickoffTaker);
      F.advance(s,.05);assert(!s.kickoffTaker&&s.flight?.kind==='pass');
      assert(s.clock>30&&s.clock<30.05);
    }
    const long=make(kid,rate);
    assert(F.kick(long,'shoot',.55));F.advance(long,2.45/rate);
    assert(long.stats[1].saves===1&&long.score[0]===0);
    const restart=make(kid,rate);
    Object.assign(restart,{phase:'goal',phaseTime:0,scorer:1});
    F.advance(restart,1.6);assert.equal(restart.phase,'goal');
    F.advance(restart,.1);assert(restart.kickoffTaker);near(restart.clock,0);
    for(const drill of ['fk','pk','loft']){
      const d=make(kid,rate);F.practice(d,drill);F.setTempo(d,rate);
      assert.equal(d.tempo,1);
      if(drill==='loft')continue;
      // Turn the practice fixture into a live free kick or penalty.
      d.drill=null;d.setPiece.wait=9;F.setTempo(d,rate);
      F.advance(d,8.95);assert(d.setPiece&&!d.flight);near(d.clock,0);
      F.advance(d,.1);assert(!d.setPiece&&d.flight);
    }
  }
}
console.log('✓ Match pace, first strides, turns, one-twos, real-time clocks, restarts, saves and penalty delays');
