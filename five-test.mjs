import assert from 'node:assert/strict';
globalThis.window=globalThis;
const store=new Map();
globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
for(const file of ['soccer','five-ai','five','squad','playbook','match','five-screen'])await import('./'+file+'.js');
const F=window.Five,options=window.FiveScreen.settings;
assert.equal(options(false).level,0);
assert.equal(options(true).level,0);
Squad.select(false,'cf',23);
assert.equal(options(false).nums[4],23);
const key='pitch-note:five:26-27:adult';
store.set(key,JSON.stringify({nums:[1,22,40,40,7],level:3,seconds:100,record:[3,-4,'5']}));
assert.deepEqual(options(false).nums,[1,22,40,28,23]);
assert.deepEqual(options(false).record,[3,0,0]);
assert.equal(options(false).seconds,45);
store.set(key,JSON.stringify({nums:[21,27,8,14,9],level:2,seconds:90,record:[3,4,5]}));
assert.deepEqual(options(false).nums,[21,27,8,14,9]);
assert.deepEqual(options(true).record,[0,0,0]);
assert.equal(options(false).level,2);
assert.equal(options(false,'easy').level,0);
assert.deepEqual(options(false,'easy').nums,options(false).nums);
assert.deepEqual(options(false,'easy').record,[3,4,5]);
assert.equal(options(false).level,2,'opening a link alone does not change saved preferences');
const members=options(false).nums.map(n=>Squad.byNum.get(n));
function setup(kid=false,level=1,seconds=30,seed=12){
  const s=F.make(kid,level,seconds,members,seed);
  F.start(s);
  return s;
}
const tick=1/120;
function flight(team,x,y,vx,vy=0){
  const s=setup();
  const from=s.teams[team][4];
  s.owner=null;s.lastTouch=from;s.possession=team;
  s.ball.x=x;s.ball.y=y;s.stats[team].shots=1;
  s.flight={from,receiver:null,vx,vy,kind:'shot',elapsed:0};
  return s;
}
// Keep the same overlap with the paint or gap to the post regardless
// of the ball art's size. A 300-unit/s shot crosses 2.5 units per tick.
const radius=setup().radius;
const endLine=915+1.8+radius,sideLine=82-1.8-radius;
const postEdge=915-3.7-radius;
for(const side of [0,1]){
  const dir=side?-1:1,x=a=>side?1000-a:a;
  const goal=flight(side,x(endLine-3.3),299,dir*300);
  F.advance(goal,tick);
  assert.equal(goal.phase,'play','ball is still on the line');
  F.advance(goal,tick);
  assert.equal(goal.phase,'goal');
  assert.equal(goal.score[side],1);
  const now=goal.clock;
  F.advance(goal,1);
  assert.equal(goal.clock,now);
  F.advance(goal,.7);
  assert.equal(goal.owner.team,1-side,'conceding team kicks off');
  assert.equal(goal.goals.length,1);
  const post=flight(side,x(postEdge-3.8),272,dir*900);
  F.advance(post,tick);
  assert.equal(post.notice,'post');
  assert.equal(post.flight.kind,'loose');
  assert(post.flight.vx*dir<0);
  const save=flight(side,x(825),344,dir*900);
  F.advance(save,.1);
  assert.equal(save.owner,save.teams[1-side][0]);
  assert.equal(save.stats[1-side].saves,1);
  assert.equal(save.goals.length,0);
  const blocker=save.teams[side][4];
  blocker.x=save.owner.x-dir*24;blocker.y=save.owner.y;
  F.advance(save,.55);
  assert(Math.hypot(blocker.x-save.owner.x,blocker.y-save.owner.y)>80,'distributing keeper has room');
  for(let n=0;n<22&&save.owner?.gk;n++)F.advance(save,tick);
  assert.equal(save.flight?.kind,'pass');
  assert.equal(save.flight.from.gk,true);
  const wide=flight(side,x(endLine-4.3),237,dir*850);
  F.advance(wide,tick);
  assert.equal(wide.notice,'goalKick');
  assert.equal(wide.owner.team,1-side);
  assert.equal(wide.owner.gk,true);
  const corner=flight(1-side,x(endLine-4.3),237,dir*850);
  F.advance(corner,tick);
  assert.equal(corner.notice,'corner');
  assert.equal(corner.owner.team,side);
  const line=flight(side,500,sideLine+2.3,0,-820);
  F.advance(line,tick);
  assert.equal(line.notice,'line');
  assert.equal(line.owner.team,1-side);
  const atWhistle=flight(side,x(900),295,dir*820);
  atWhistle.clock=atWhistle.seconds-.002;
  F.advance(atWhistle,.09);
  assert.equal(atWhistle.phase,'goal');
  F.advance(atWhistle,2);
  assert.equal(atWhistle.phase,'half');
  assert.equal(atWhistle.score[side],1);
}
{
  const s=setup();
  F.aim(s,'through',1,{x:-1,y:1});
  assert.equal(s.aim.receiver,s.teams[0][3]);
  assert.ok(s.aim.x>s.aim.receiver.x);
  assert(F.kick(s,'pass',1,{},s.teams[0][2]));
  F.advance(s,.34);
  assert.equal(s.owner,s.teams[0][2]);
  assert.equal(s.owner,s.user);
  assert.equal(s.stats[0].completed,1);
  F.select(s,s.teams[0][0]);assert.equal(s.user.slot,2);
  assert(!F.kick(s,'pass',1,{},s.teams[1][4]));
}
// Play each duration, skill and profile with a simple pressure / sprint / pass policy.
function match(kid,level,duration,hz){
  const s=setup(kid,level,duration,103+duration+level);
  let halves=0,frame=0,stuck=0,maxStuck=0,prev={...s.ball};
  while(s.phase!=='end'){
    if(s.phase==='half'){
      assert.equal(s.clock,duration);
      F.advance(s,3);
      assert.equal(s.phase,'half');
      F.start(s);assert.equal(s.owner.team,1);halves++;
    }
    if(s.phase==='play'){
      s.press=s.possession===1;s.dash=true;
      if(s.user===s.owner){
        const p=s.user;
        if(p.x>671&&s.held>.18)F.kick(s,'shoot',.96);
        else if(s.held>.45&&p.x<508)F.kick(s,'pass',.8,{x:1,y:0});
        else F.direction(s,1,(344-p.y)/230);
      }else F.direction(s,0,0);
    }
    F.advance(s,1/hz);
    assert.equal(s.players.length,10);
    assert.notEqual(!!s.owner,!!s.flight);
    for(const p of [...s.players,s.ball])assert.ok(Number.isFinite(p.x+p.y));
    assert(!s.user.team&&!s.user.gk);
    if(s.phase==='play'&&Math.hypot(s.ball.x-prev.x,s.ball.y-prev.y)<30)stuck+=1/hz;
    else{prev={...s.ball};stuck=0}
    maxStuck=Math.max(maxStuck,stuck);
    assert(++frame<hz*duration*5,'clock must reach full time');
  }
  assert(maxStuck<4,'no prolonged contact loops');
  assert.equal(halves,1);
  assert.equal(s.clock,duration*2);
  assert(Math.abs(s.stats[0].time+s.stats[1].time-2*duration)<.00001);
  for(const [i,t] of s.stats.entries()){
    assert(t.completed<=t.passes);
    assert.equal(s.score[i],s.goals.filter(g=>g.team===i).length);
  }
  F.advance(s,2);assert.equal(s.phase,'end');
  return s;
}
for(const kid of [true,false])for(const level of [0,1,2])for(const duration of [30,45,90])match(kid,level,duration,30);
const timeline=hz=>{
  const s=setup(false,1,30);
  for(let i=0;i<8*hz;i++)F.advance(s,1/hz);
  return [s.score,s.stats,s.ball,s.user.slot];
};
assert.deepEqual(timeline(30),timeline(60));
assert.deepEqual(timeline(30),timeline(120));
console.log('✓ 18 full matches, half-time, results, mirrored saves, posts, goals, restarts, last shots, clock rates, selection and profiles');

// Delayed inputs are typical when a beginner scans the pitch after receiving a pass.
for(const kid of [false,true]){
  const easy=setup(kid,0);
  const hard=setup(kid,2);
  const opening=F.suggestion(easy);
  assert.equal(opening.kind,'pass');
  assert.equal(F.suggestion(hard),null);
  easy.kickoffTaker=hard.kickoffTaker=null; // Open-play pressure.
  F.advance(easy,1.5);F.advance(hard,1.5);
  assert.equal(easy.owner,easy.user);
  assert(hard.stats[1].steals>0);
  assert(F.kick(easy,'pass',0));
  F.advance(easy,.7);
  assert.equal(easy.stats[0].completed,1);
  const receiver=easy.owner;
  F.advance(easy,1.2);
  assert.equal(easy.owner,receiver);
  assert.equal(easy.owner.team,0);
  // On defence the selected player moves to cover without input; manual control wins.
  const defend=setup(kid,0);
  defend.phase='half';defend.clock=defend.seconds;F.start(defend);
  F.advance(defend,.32);assert.equal(defend.flight.kind,"pass");
  const d=defend.user,x=d.x;
  F.advance(defend,.15);
  assert(d.x>x);
  F.direction(defend,-1,0);
  F.advance(defend,.14);
  assert(d.vx<0);
  const scores=[];
  for(let i=0;i<8;i++){
    const s=setup(kid,0,30,i*7439);
    let touches=0;
    for(let t=0;t<6000&&s.phase!=='end';t++){
      if(s.phase==='half')F.start(s);
      if(s.phase==='play'&&s.owner===s.user&&s.held>1.35){
        const hint=F.suggestion(s);
        if(hint||s.held>1.8){
          const kind=hint?.kind||'pass';
          assert(F.kick(s,kind,0));
          if(hint?.receiver)assert.equal(s.flight.receiver,hint.receiver);
          if(kind==='shoot')assert.equal(s.flight.y,hint.y);
          touches++;
        }
      }
      F.advance(s,1/30);
    }
    assert.equal(s.phase,'end');
    assert(touches>5,'player needs time to respond');
    scores.push(s.stats[0].shots);
  }
  assert(scores.filter(n=>n>0).length>=6,'beginners should get shooting opportunities');
}
console.log('✓ Guided passing, delayed controls, automatic cover, manual override and 16 beginner matches');
