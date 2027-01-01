// XI calls use simulation time. Reproduce the same contests in both directions.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const file of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+file+'.js');
const F=Five,R=Referee,g=PitchScale,m=g.unit,dt=1/120;
const near=(v,w)=>assert(Math.abs(v-w)<1e-6,v+' vs '+w);
function duel(team=0,depth=52.5){
  const s=F.make(false,1,30,Object.values(Squad.lineup(false)),1234);
  F.start(s);s.kickoffTaker=null;s.shield=0;
  for(const p of s.players){
    p.x=p.team?842:158;p.y=g.mid+(p.slot-5)*4*m;
  }
  const dir=team?-1:1,end=team?g.left:g.right;
  const a=s.teams[team][9],q=s.teams[1-team][2],r=s.teams[team][7];
  Object.assign(a,{x:end-dir*depth*m,y:g.mid,dx:dir,dy:0});
  Object.assign(q,{x:a.x-dir*.66*m,y:a.y,vx:dir*4.8*m,vy:0});
  Object.assign(r,{x:a.x+dir*9*m,y:a.y});
  Object.assign(s.ball,{x:a.x+dir*.62*m,y:a.y});
  s.possession=team;s.owner=s.lastTouch=a;s.user=team?q:a;
  BallControl.acquire(s,a,null,true);
  return {s,a,q,r,b:s.ball,dir,end};
}
for(const team of [0,1]){
  // The same .64 m body sweep meets a ball just before or just after
  // contact. The whole difference is contained within one physics tick.
  for(const delta of [.006,-.006]){
    const {s,a,q,b,dir}=duel(team);
    Object.assign(a,{ox:a.x,oy:a.y});
    Object.assign(q,{ox:a.x,oy:a.y+.665*m,x:a.x,y:a.y+.625*m,vx:0,vy:-4.8*m});
    b.x=a.x+dir*Math.sqrt((q.reach+s.radius)**2-((.64+delta)*m)**2);
    const list=R.contacts(s,dt),hit=Impact.first(s,b,b);
    near(list[0].t,.625);near(hit.t,.625-delta/.04);
    const call=R.check(s,list,hit,hit.t);
    if(delta>0)assert.equal(call,null);
    else assert.equal(call.reason,'charge');
    assert.equal(R.check(s,list,{kind:'side'},.4),null,'wholly out before contact');
    assert.equal(R.check(s,list,{kind:'end'},.8).offender,q);
  }
  // Include the separation impulse in the live engine. Resolving it before
  // the ball sweep would reverse this pair of calls.
  for(const delta of [.003,-.003]){
    const {s,a,q,b,dir}=duel(team);
    Object.assign(q,{x:a.x,y:a.y+.665*m,vx:0,vy:-4.8*m});
    b.x=a.x+dir*Math.sqrt((q.reach+s.radius)**2-((.64+delta)*m)**2);
    s.ballControl.wait=1;
    F.advance(s,dt);
    if(delta>0)assert.equal(s.owner,q);
    else assert.equal(s.setPiece?.reason,'charge');
  }
  // Crossing into the penalty area after first contact cannot create a PK.
  for(const inside of [true,false]){
    const {s,a,q,dir,end}=duel(team);
    const line=end-dir*(16.5*m+g.halfLine);
    a.ox=line-dir*(inside?.002:.012)*m;a.oy=a.y;a.x=a.ox+dir*.016*m;a.vx=dir*1.92*m;
    q.ox=a.ox-dir*.652*m;q.oy=q.y;q.x=q.ox+dir*.04*m;
    const c=R.contacts(s,dt)[0];
    near(c.t,.5);near(c.x,a.ox+dir*.008*m);
    assert.equal(c.kind,inside?'penalty':'freeKick');
  }
  {
    const {s,q,a,b,dir}=duel(team);
    // A near miss by the designated presser is never contact.
    q.x=a.x-dir*.82*m;s.challengers=[];s.challengers[q.team]=q;
    assert.equal(R.check(s),null);
    q.tackle=.17;q.tx=-dir;q.ty=0;assert.equal(R.check(s),null,'lunge pointing away');
    q.tx=dir;assert.equal(R.check(s).reason,'behind');
    q.tackle=0;q.x=a.x-dir*.63*m;
    // Close enough in 2D, but the carrier's standing leg is in the way.
    b.x=a.x+dir*.25*m;assert.equal(Impact.first(s,b,b),null);
    assert.equal(R.check(s).reason,'behind');
    // A playable ball to the side, then the same ground position in the air.
    b.x=a.x-dir*.22*m;b.y=a.y+.5*m;
    assert.equal(R.check(s),null);
    b.z=1.2*m;assert.equal(R.check(s).reason,'behind');
    // Hard follow-through still counts after the ball was touched.
    b.z=0;q.vx=dir*7*m;q.tackle=.2;
    assert.equal(R.check(s).reason,'danger');
  }
  {
    const {s,q,a,b,dir}=duel(team);
    b.x+=dir*m;
    Object.assign(q,{x:a.x,y:a.y-.63*m,vx:dir*6*m,vy:3.6*m});
    a.vx=dir*6*m;assert.equal(R.check(s),null,'parallel shoulder contact');
    q.vy=5*m;assert.equal(R.check(s).reason,'charge');
    Object.assign(q,{x:a.x+dir*.63*m,y:a.y,vx:0,vy:0});
    b.y+=1.4*m;
    const call=R.check(s);
    assert.equal(call.reason,'push');assert.equal(call.offender,a);assert.equal(call.victim,q);
    a.vx=dir*2*m;assert.equal(R.check(s),null,'stationary opponent');
  }
  {
    const {s,q,a,r,b,dir}=duel(team);
    s.owner=null;s.flight={kind:'pass',from:a,elapsed:.5,receiver:r};
    b.x=r.x-dir*4*m;q.x=r.x-dir*.63*m;
    assert.equal(R.check(s).reason,'early');
    s.flight.kind='loose';b.x=r.x+dir*m;
    assert.equal(R.check(s).offender,q);
    q.vx=0;assert.equal(R.check(s),null);
  }
  {
    const {s,q,b,dir}=duel(team);
    const gk=s.teams[team][0];
    s.owner=gk;gk.y=g.mid;
    q.x=gk.x+dir*.7*m;q.vx=-dir*4*m;
    b.x=gk.x+dir*.45*m;b.y=g.mid;
    F.advance(s,dt);
    assert.equal(s.setPiece.reason,'keeper');assert.equal(s.setPiece.kind,'freeKick');
    assert.equal(s.setPiece.taker.gk,false);
  }
  // A fair foot-first tackle can turn into a dangerous collision on the
  // next ticks, but clean steals at jogging pace must stand.
  for(const fast of [false,true]){
    const {s,q,a,dir}=duel(team);
    Object.assign(q,{x:a.x+dir*1.4*m,vx:-dir*(fast?8:3)*m,tackle:.2,tx:-dir,ty:0});
    F.advance(s,dt);assert.equal(s.owner,q);
    F.advance(s,.16);
    if(fast){
      assert.equal(s.setPiece?.reason,'danger');assert.equal(s.setPiece.team,team);
      assert.equal(s.stats[q.team].steals,0);
    }else assert.equal(s.stats[q.team].fouls,0);
  }
}
function delivery(team=0,shot=false){
  const scene=duel(team,shot?10:52.5);
  const {s,a,r,b,dir}=scene;
  s.owner=null;
  s.flight={kind:shot?'shot':'pass',from:a,receiver:shot?null:r,x:r.x,y:r.y,
    elapsed:.08,vx:dir*(shot?22:14)*m,vy:0,vz:0,travel:m,range:9*m};
  b.x=a.x+dir*1.7*m;
  return scene;
}
for(const team of [0,1]){
  for(const mode of ['complete','intercept','out','offside']){
    const {s,a,q,b,dir,r}=delivery(team);
    const x=a.x;
    F.advance(s,dt);
    assert.equal(s.phase,'play');assert.equal(s.advantage.reason,'late');
    assert.equal(s.events.includes('foul'),false);
    if(mode==='intercept')Object.assign(s.teams[q.team][4],{x:a.x+dir*4*m,y:a.y});
    if(mode==='out'){b.y=g.top;s.flight.vy=-10*m}
    if(mode==='offside'){s.offside=[[],[]];s.offside[team].push(r)}
    F.advance(s,.86);
    assert.equal(s.stats[q.team].fouls,1);assert.equal(s.advantage,null);
    if(mode==='complete'){
      assert.equal(s.stats[team].completed,1);assert.equal(s.setPiece,null);
      assert.equal(s.events.includes('foul'),false);
    }else{
      assert.equal(s.phase,'restart');assert.equal(s.setPiece.recalled,true);
      assert.equal(s.setPiece.kind,'freeKick');assert.equal(s.setPiece.team,team);
      assert(Math.abs(x-s.setPiece.x)<.01*m);
      assert.equal(s.events.filter(e=>e==='foul').length,1);
      assert.equal(s.stats[q.team].steals,0);
    }
  }
  // A last-tick shot can deflect off the gloves and post before going in.
  {
    const {s,b,a,q,dir}=delivery(team,true);
    const base=F.make(false,0,30,Object.values(Squad.lineup(false)),101);
    const keeper=s.teams[1-team][0];
    Object.assign(keeper,base.teams[1-team][0]);
    s.level=0;
    s.teams[team][7].y=g.mid-12*m;
    for(const p of s.teams[1-team])if(!p.gk&&p!==q)p.x=500;
    Object.assign(b,{x:team?129:871,y:g.mid+1.08*m});
    a.y=q.y=b.y;
    Object.assign(s.flight,{vx:dir*25*m,drag:.065});
    s.clock=s.seconds-.06;
    F.advance(s,.55);
    assert.deepEqual(s.events.slice(-3),['parry','post','goal']);
    assert.equal(s.stats[q.team].fouls,1);
    assert.equal(s.advantage,null);
  }
  // A shot already on its way when a foul happens can go in. A miss
  // brings the play back to the spot even at the end of the half.
  for(const goal of [true,false]){
    const {s,b}=delivery(team,true);
    s.teams[1-team][0].y=g.mid+16*m;
    s.teams[team][7].y=g.mid+10*m;
    for(const p of s.teams[1-team])if(!p.gk&&p.slot!==2)p.x=500;
    if(!goal)b.y=g.mid-7*m;
    s.clock=s.seconds-dt;
    F.advance(s,.55);
    assert.equal(s.score[team],Number(goal));
    assert.equal(s.phase,goal?'goal':'restart');
    if(!goal)assert.equal(s.setPiece.kind,'penalty');
    assert.equal(s.advantage,null);
  }
}
// Long passes must have time to land. A deliberate one-touch pass by
// the advanced receiver secures the benefit immediately.
for(const metres of [32,40])for(const tempo of F.tempos){
  const {s,r,a,q}=duel();
  F.setTempo(s,tempo);
  r.x=a.x+metres*m;
  for(const p of s.teams[1])if(p!==q)p.y=g.mid+Math.sign(p.slot-4.5)*25*m;
  assert(F.kick(s,'loft',.65,{},r));
  F.advance(s,dt);
  assert(s.advantage);
  for(let i=0;i<480&&!s.owner;i++)F.advance(s,dt);
  assert.equal(s.owner,r);
  assert.equal(s.stats[0].completed,1);
  if(metres===32)assert(F.kick(s,'pass',.5,{},a));
  else F.advance(s,.25);
  assert.equal(s.advantage,null);assert.equal(s.setPiece,null);
  assert.equal(s.events.includes('foul'),false);
}
// A new, deliberate shot consumes a pending advantage, without a second
// opportunity after a miss. No advantage for idling or a penalty-area trip.
for(const mode of ['shot','wait','box','run']){
  const {s,a,q,dir}=duel(0,mode==='box'?12:28);
  a.vx=3.1*m;q.vx=5.5*m;q.x=a.x-dir*.65*m;
  F.direction(s,1,0);
  F.advance(s,dt);
  if(mode==='box'){assert.equal(s.setPiece.kind,'penalty');continue}
  assert(s.advantage);
  if(mode==='shot'){
    assert(F.kick(s,'shoot',.6));assert.equal(s.advantage,null);
  }else if(mode==='wait'){
    F.direction(s,0,0);q.x=200;F.advance(s,2.1);
    assert.equal(s.setPiece?.recalled,true);
  }else{
    F.advance(s,.8);assert.equal(s.advantage,null);assert.equal(s.setPiece,null);
  }
}
console.log('✓ XI contact order, fair runs, keeper, lunges, late hits, attacking fouls, advantage, goals and recalls in both directions');
