// Standard and hard XI. Replay the same football situations on both wings.
// Use the live match tick for tackles, possession changes and recorded poses.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','broadcast','match-replay'])await import('./'+n+'.js');
const P=PitchScale,F=Five,A=FiveAI,m=P.unit;
const near=(x,y)=>assert(Math.abs(x-y)<1e-5,`${x} ≠ ${y}`);
const place=(p,x,y=0,vx=0,vy=0)=>Object.assign(p,
  {x:P.left+x*m,y:P.mid+y*m,vx:vx*m,vy:vy*m});
function setup(level){
  const s=F.make(false,level,30,Object.values(Squad.lineup(false)),694);
  F.start(s);
  Object.assign(s,{clock:9,motionTime:9,blockSince:1,shield:0,space:0,
    kickoffWing:null,kickoffTaker:null,held:.94});
  if(level)s.rivalBlock='balance';
  for(const p of s.players){
    if(!p.gk)place(p,p.team?94+p.slot*.65:8+p.slot*.65,(p.slot-5)*4);
  }
  return s;
}
function carry(s,p){
  Object.assign(s,{possession:p.team,owner:p,lastTouch:p,flight:null});
  if(!p.team)s.user=p;
  place(s.ball,(p.x-P.left)/m+(p.team?-.63:.63),(p.y-P.mid)/m);
  BallControl.acquire(s,p,null,true);
}
const set=(level,side,help=true)=>{
  const s=setup(level),[blue,red]=s.teams;
  const a=blue[side<0?8:10],q=red[side<0?4:1],c=red[5];
  place(a,68,side*20,4.6);place(q,73.6,side*19,-1.2);
  if(help)place(c,76,side*15,-1);
  carry(s,a);return {s,a,q,c,blue,red};
};
for(const level of [1,2])for(const side of [-1,1]){
  // Stay on our feet with nobody behind us. Commit to closing after
  // the initial delay. A player passed on the outside has to turn.
  {
    const {s,a,q,c}=set(level,side,false);
    A.mark(s);
    assert.equal(s.defence.press,q);
    assert.equal(s.defence.action,'delay');
    const slow=s.defence.close.speed;
    s.motionTime+=.72;A.mark(s);
    assert.equal(s.defence.action,'close');
    assert(s.defence.close.speed>slow);
    place(c,76,side*16,-1);s.motionTime+=.32;A.mark(s);
    assert.equal(s.defence.cover,c);
    assert((s.defence.support.y-s.ball.y)*side<-2*m);
    place(q,67,side*20,-3);
    place(c,73,side*17,-1);
    s.motionTime+=.32;A.mark(s);
    assert.equal(s.defence.press,c);
    assert.equal(s.owner,a);
  }
  // Keep the marker distinct from the ball and cover pair. Track the
  // inside runner, then pass on an offside runner to guard the overlap.
  {
    const {s,q,c,blue,red}=set(level,side);
    const striker=blue[9],cb=red[3],full=red[2],overlap=blue[1];
    for(const p of red.slice(1))if(p!==q&&p!==c)place(p,51,-side*24);
    place(striker,83,side*5,3);place(cb,86,side*4);place(full,79,side*25);
    A.mark(s);
    const mark=s.flankCover;
    assert.equal(mark.press,q);assert.equal(mark.cover,c);
    assert.equal(mark.marker,cb);assert.equal(mark.runner,striker);
    const at=A.target(s,cb),base=A.target({...s,flankCover:null},cb);
    assert(Math.hypot(at.x-base.x,at.y-base.y)>.5*m);
    place(striker,89,side*5,3);place(overlap,74,side*24,4);
    s.motionTime+=.33;A.mark(s);
    assert.equal(s.flankCover.marker,full);assert.equal(s.flankCover.runner,overlap);
  }
  // Observe sustained entries, never count a single attack twice. A late
  // chase pushes the shape forward but cannot increase anyone's speed.
  {
    const {s,a,red}=set(level,side);
    place(a,73,side*21,4.6);carry(s,a);A.mark(s);
    assert.equal(s.rivalBias,0);s.motionTime+=.83;A.mark(s);
    assert.equal(s.rivalBias,0);
    carry(s,red[7]);A.mark(s);
    carry(s,a);A.mark(s);
    assert.equal(s.rivalBias,side);
    const p=red[6],shift=A.target(s,p),base=A.target({...s,rivalBias:0},p);
    assert((shift.y-base.y)*side>m);
    s.half=2;s.clock=56;s.score=[1,0];
    const chase=A.target(s,p);s.score=[0,1];
    const protect=A.target(s,p);
    assert(chase.x<protect.x-m);near(chase.speed,protect.speed);
    carry(s,red[7]);A.mark(s);place(a,73,-side*21,4.6);carry(s,a);A.mark(s);
    assert.equal(s.rivalBias,0);
  }
  // A short, exposed touch can draw a committed tackle. It cannot steer,
  // take over a tapped running target or change the ball on its own.
  {
    const {s,a,q}=set(level,side);
    place(q,70.1,side*20.1,-1);
    F.run(s,a.x+15*m,a.y);
    const target=s.target;
    s.shield=.2;A.mark(s);assert(!s.defence.challenge);
    s.shield=0;s.motionTime+=.4;A.mark(s);
    assert(s.defence.challenge);assert.equal(q.tackle,0);
    F.advance(s,1/120);
    assert.equal(s.target,target);assert.equal(s.owner,a);
    assert(q.tackle>0&&q.cooldown>.8);
    const {tx,ty}=q;
    assert.equal(s.events.filter(e=>e==='tackle').length,1);
    assert(F.kick(s,'pass',.5,{},s.teams[0][7]));
    F.advance(s,.04);
    near(q.tx,tx);near(q.ty,ty);
    assert.equal(s.events.filter(e=>e==='tackle').length,1);
  }
}
console.log('✓ XI delay, hand-offs, inside cover, overlap, flank bias and committed foot');
for(const level of [1,2])for(const side of [-1,1]){
  // Only the rolling path is visible. A receiver or a synthetic kick
  // destination on the opposite flank cannot change the decision.
  {
    const test=(alter=false)=>{
      const s=setup(level),[blue,red]=s.teams;
      s.owner=null;s.possession=0;place(s.ball,59,side*15);
      const p=red[5];place(p,54,side*15.4);place(blue[6],63,side*15);
      const f=s.flight={kind:'pass',from:blue[6],receiver:blue[alter?4:7],
        vx:-12*m,vy:0,elapsed:.04,drag:.29,x:30*m,y:P.mid+side*(alter?-17:13)*m};
      A.mark(s);assert(!s.passingLane);
      f.elapsed=.31;s.restartTouch={kind:'kickoff'};A.mark(s);
      assert(!s.passingLane);s.restartTouch=null;A.mark(s);
      assert.equal(s.passingLane.runner,p);
      const t=A.target(s,p);assert(t.x<s.ball.x-3*m);
      assert.equal(s.challengers[1],p);
      // A ball that runs past a player should send him back to shape.
      place(s.ball,52,side*15);s.motionTime+=.22;f.elapsed+=.22;A.mark(s);
      assert.equal(s.passingLane.drop,p);
      assert.deepEqual(A.target(s,p),A.target({...s,passingLane:null,challengers:[null,red[6]]},p));
      return t;
    };
    assert.deepEqual(test(),test(true));
  }
  // The selected player can track a runner. Hand pressure to a teammate
  // when the gap is opening, without inspecting the stick or moving him.
  {
    const s=setup(level),[blue,red]=s.teams;
    const a=red[6],p=blue[4],q=blue[5];
    place(a,40,0,-3.4);place(p,35,side*2,-6.4,side*2);place(q,33);
    carry(s,a);F.select(s,p);s.input={x:1,y:0};A.mark(s);
    assert.equal(s.defence.press,q);assert.equal(s.user,p);
    s.input={x:-1,y:-side};s.motionTime+=.29;A.mark(s);
    assert.equal(s.defence.press,q);
    s.press=true;s.motionTime+=.29;A.mark(s);
    assert.notEqual(s.defence.cover,p);
    // Closing quickly but on a line that misses is different from a
    // straight approach. The player at a sprint cannot also mark inside.
    s.press=false;s.defence=null;
    place(p,35,side*2,5.5,side*2.5);A.mark(s);
    assert.equal(s.defence.press,q);assert.notEqual(s.defence.cover,p);
    s.defence=null;place(p,35,side*2,5.5,-side*2);A.mark(s);
    assert.equal(s.defence.press,p);
  }
  // Take a clear forward lane before returning the ball backwards.
  // If the player is pressed, the same return is a legitimate escape.
  {
    const s=setup(level),[blue,red]=s.teams,a=red[6],q=red[7];
    place(a,44);place(q,48,side*12);place(blue[5],44,-side*8);
    carry(s,a);s.previousPass=q;s.random=()=>.5;
    assert.equal(A.attack(s).kind,'carry');
    place(blue[5],47,-side);s.motionTime+=.8;
    assert.equal(A.attack(s).receiver,q);
  }
  // A long turn needs a touch. A marker who breaks into the passing
  // lane after the scan is visible at the next glance.
  {
    const s=setup(level),[blue,red]=s.teams,a=red[6],q=red[9],marker=blue[5];
    for(const p of blue.slice(1))place(p,7+p.slot*.6,side*(p.slot-5)*4);
    place(a,45,0);place(q,26,side*14);place(blue[7],44,-side*9);
    place(marker,35,side*(level===1?10.6:11.22));carry(s,a);a.dx=1;
    s.held=.36;
    assert.equal(A.attack(s).kind,'carry');
    s.held+=.82;s.motionTime+=.82;
    assert.equal(A.attack(s).receiver,q);
    // Almost a third of a metre from rest over 0.30 s.
    marker.y-=side*.3*m;marker.vy=-side*2*m;
    s.held+=.3;s.motionTime+=.3;
    assert.equal(A.attack(s).receiver,q);
    s.held+=.8;s.motionTime+=.8;
    assert.notEqual(A.attack(s).receiver,q);
  }
}
console.log('✓ XI stepping into a lane, withdrawing, manual separation and a late interception');
function stumble(level,team,side,speed){
  const s=setup(level),a=s.teams[team][6],winner=s.teams[1-team][5];
  const dir=team?-1:1;
  place(a,52.5,side*4,dir*speed);place(winner,52.5+dir*1.52,side*4.2);
  winner.cooldown=.4;
  carry(s,a);
  s.think=1;
  if(team){
    s.choice={kind:'carry',x:a.x-15*m,y:a.y,speed:188};
    F.select(s,winner);
  }else F.direction(s,dir,0);
  const r=MatchReplay.recorder(s);r.tick();
  F.advance(s,1/120);r.tick();
  assert.equal(s.owner,winner);
  if(!level){
    near(a.recover,.38);
    return;
  }
  assert(a.recoverSpan>=.38&&a.recoverSpan<=.72);
  near(a.recover,a.recoverSpan);
  assert((a.recoverY-a.y)*side<0);
  // The later camera view must still have the original length, even
  // if a player has already recovered on the pitch.
  s.phase='goal';s.scorer=winner.team;s.goals.push({team:winner.team});r.tick();
  const i=s.players.indexOf(a),saved=r.clips.get(0).frames[1];
  const span=a.recoverSpan;
  a.recoverSpan=.38;a.recover=0;
  near(saved.special[i]?.recoverSpan,span);
  let actor;
  window.makeFiveField=()=>scene=>{actor=scene.players[i]};
  const replay=MatchReplay.player({dataset:{}},r.clips.get(0));
  replay.draw(2/120);near(actor.recoverSpan,span);near(actor.recover,span);
  replay.draw(1/120);near(actor.recover,0);
  return span;
}
for(const side of [-1,1])for(const team of [0,1]){
  stumble(0,team,side,5);
  for(const level of [1,2]){
    const quick=stumble(level,team,side,5);
    const slower=stumble(level,team,side,2);
    assert(quick>slower+.1);
    near(quick,stumble(level,team,-side,5));
  }
}
console.log('✓ XI recovery after a duel on both teams and flanks, replay and easy timing');
for(const level of [1,2])for(const side of [-1,1]){
  // An outlet near the touchline suits a high press. A low block can
  // turn a recovery into an early counter to a runner further ahead.
  for(const close of [true,false]){
    const s=setup(level),[blue,red]=s.teams,a=red[6],q=red[9];
    place(a,44);place(q,close?39:17,side*(close?12:5));place(blue[7],44,-side*9);
    carry(s,a);s.held=.36;s.random=()=>.5;
    s.rivalBlock=close?'screen':'press';
    assert.equal(A.attack(s).kind,'carry');
    s.rivalBlock=close?'press':'screen';
    assert.equal(A.attack(s).receiver,q);
  }
  // Facing the receiver lets the carrier keep watching a marker step out.
  const s=setup(level),[blue,red]=s.teams,a=red[6],q=red[9],marker=blue[5];
  place(a,45);place(q,26,side*14);place(blue[7],44,-side*9);
  place(marker,35,side*(level===1?10.6:11.22));carry(s,a);
  s.held=.36;assert.equal(A.attack(s).receiver,q);
  marker.y-=side*.3*m;marker.vy=-side*2*m;
  s.held+=.3;s.motionTime+=.3;
  assert.notEqual(A.attack(s).receiver,q);
}
console.log('✓ Early counter, short outlet and a defender in the sight line');
