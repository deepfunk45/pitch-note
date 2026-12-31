// Run with node rival-test.mjs. Same layouts, different choices and experience.
import assert from 'node:assert/strict';
globalThis.window={};
await import('./squad.js');
await import('./goalkeeping.js');
await import('./soccer.js');
const S=window.Soccer;
const n=100;
const seed=i=>(Math.imul(2654435761,i)+2831)>>>0;
function carry(s,x,y){
  S.run(s,x,y);
  for(let frame=0;s.target&&frame<300;frame++)S.advance(s,1/60);
  assert(!s.target);
  if(s.end?.kind==='tackle'){
    const p=s.contact.player;
    assert(p.team&&!p.gk);
    assert(S.dist(s.ball,p)<=p.reach+s.radius+1e-6);
    return true;
  }
  return false;
}
for(const type of [5,6]){
  let novice=0,expert=0,child=0,wide=0;
  for(let i=0;i<n;i++){
    const start=(rank,kid=false)=>S.make(type,seed(i),kid,rank,true);
    novice+=carry(start(0),720,344);
    expert+=carry(start(3),720,344);
    child+=carry(start(0,true),720,344);
    // The counter also accepts a run on the open side instead of a pass.
    if(type===5){
      const s=start(3);
      s.dash=true;
      carry(s,630,s.reds[1].y>344?160:528);
      carry(s,745,344);
      S.shoot(s);
      S.advance(s,1);
      if(s.end?.win)wide++;
    }
  }
  assert(expert>=90&&novice<50&&child<25);
  if(type===5)assert(wide>=90);
  console.log(`✓ Drill ${type+1}, direct runs stopped out of ${n}: kids ${child}, adults ${novice}, adults at rank 3 ${expert}.`+
    (type===5?` Open-side breakaways scored: ${wide}.`:''));
}

// Do not permit a permanent standstill after finding the unmarked runner.
// Practice time still stops if there is no movement or kick.
for(const live of [true,false])for(let i=0;i<40;i++){
  const s=S.make(2,seed(i),false,3,live);
  assert(S.pass(s));
  while(s.flight)S.advance(s,1/60);
  assert.equal(s.passes.length,1);
  const t=s.clock;
  S.advance(s,4);
  if(live)assert.equal(s.end?.kind,'tackle');
  else {
    assert.equal(s.clock,t);
    assert.equal(s.end,null);
  }
}
console.log('✓ Live pressure resumes after a switch. Study time is preserved.');
