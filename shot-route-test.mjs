// A trace must use only measured samples since the last turnover. Distinct
// shots by the same player, restarts and a missed kick share no state.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const file of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','match-replay','match-notes'])await import('./'+file+'.js');
for(const eleven of [true,false]){
  const members=Object.values(Squad.lineup(false));
  const s=Five.make(false,2,30,members.slice(0,eleven?11:5),231);
  Five.start(s);
  const {tick}=MatchReplay.recorder(s),p=s.user;
  s.kickoffTaker=null;s.owner=s.teams[1][1];
  Object.assign(s.ball,{x:215,y:110});tick();
  s.owner=p;
  for(let i=0;i<500;i++){
    s.clock=Math.min(30,28+i/120);s.addedTime=Math.max(0,i/120-2);
    s.ball.x=300+i;s.ball.y=324;
    tick();
  }
  assert(Five.kick(s,'shoot',.55));
  const a=s.shotLog[0],speed=s.lastShotKmh;
  tick();
  const path=MatchReplay.route(a);
  assert(path.lead.length>=40&&path.lead.length<=80);
  assert(path.lead.every((v,i)=>i%2?v===324:v>=439&&v<800));
  assert.equal(path.clock,30);assert.equal(path.added,2);
  assert.equal(path.speed,eleven?speed:undefined);
  for(let i=1;i<=32;i++){
    s.ball.x=799+i;s.ball.y=324+i;
    tick();
  }
  assert.deepEqual(path.ball,[807,332,815,340,823,348,831,356]);
  const frozen=JSON.stringify(path);
  s.phase='restart';s.flight=null;s.owner=p;
  Object.assign(s.ball,{x:500,y:344});tick();
  s.phase='play';
  assert(Five.kick(s,'shoot',.8));tick();
  const b=s.shotLog[1],later=MatchReplay.route(b);
  assert.notEqual(later,path);
  assert.deepEqual(later.lead,[]);
  s.ball.x=916;s.ball.y=344;
  s.phase='goal';b.goal=true;tick();
  assert.deepEqual(later.ball,[916,344]);
  assert.equal(JSON.stringify(path),frozen);
  assert(!('route' in a));
  const saved=MatchNotes.capture(s,1,{});
  assert.deepEqual(saved.shots[0].route,path);
  assert.notEqual(saved.shots[0].route.ball,path.ball);
  // Keep long reports compact. A shot with no stored trace still has
  // its original location, type and outcome.
  s.shotLog=Array(45).fill(a);
  const long=MatchNotes.capture(s,1,{});
  assert.equal(long.shots.length,45);
  assert.equal(long.shots.filter(p=>p.route).length,32);
}
console.log('✓ Ball traces use actual samples, isolate shots and stop at restarts and goals');
