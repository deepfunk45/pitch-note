// Place an open attack just before the whistle. All subsequent movement,
// passes, first-time kicks and interceptions use the normal match engine.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const file of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five','full-time'])
  await import('./'+file+'.js');
const F=Five,m=PitchScale.unit,mid=PitchScale.mid;
function attack(xi,tempo,team=0,half=2){
  const s=F.make(false,1,30,xi?Object.values(Squad.lineup(false)):[],791);
  F.setTempo(s,tempo);
  if(team)s.phase='half';
  F.start(s);
  s.half=half;s.clock=half*s.seconds-.04;s.kickoffTaker=null;
  const dir=team?-1:1;
  for(const q of s.teams[1-team].slice(1))q.x=500+dir*45;
  s.owner.x=500+dir*((xi?PitchScale.right-13*m:795)-500);
  s.ball.x=s.owner.x+dir*(xi?.6*m:22);
  return s;
}
const endings=s=>s.events.filter(e=>e==='halfTime'||e==='fullTime');

for(const tempo of F.tempos){
  for(const xi of [false,true])for(const team of [0,1])for(const half of [1,2]){
    const s=attack(xi,tempo,team,half),p=s.owner,start=p.x,dir=team?-1:1;
    s.teams[1-team][0].y=mid-64;
    p.vx=dir*(xi?4*m:126);p.speed=.55;
    if(team){
      // Let the CPU finish its current run before choosing the next action.
      s.think=.5;s.choice={kind:'carry',x:90,y:mid,speed:161};
    }else F.direction(s,1,0);
    F.advance(s,.16);
    assert.equal(s.phase,'play','do not cut off a clear run at goal');
    assert(s.owner===p&&dir*(p.x-start)>0);
    assert.deepEqual(endings(s),[]);
    assert.equal(s.clock,half*s.seconds);
    assert(Math.abs(s.addedTime-.12)<.01,'count live real time independently of match speed');
  }

  for(const kind of ['loft','through']){
    const s=attack(true,tempo),q=s.teams[0][6];
    // Keep a defender level with the keeper's end of the pitch, away
    // from the delivery, so the intended runner is onside at release.
    Object.assign(s.teams[1][1],{x:900,y:142});
    if(kind==='loft'){
      s.ball.y=s.owner.y=mid-18*m;
      Object.assign(q,{x:PitchScale.right-10*m,y:mid});
    }else{
      s.ball.x=PitchScale.right-25*m;s.owner.x=s.ball.x-.6*m;
      Object.assign(q,{x:PitchScale.right-17*m,y:mid+2*m});
    }
    assert(F.kick(s,kind,.5,{},q));
    if(kind==='through'){
      // A pending advantage must not be recalled just because the clock ran out.
      s.advantage={team:0,kind:'freeKick',x:s.ball.x,y:s.ball.y,victim:s.lastTouch,since:s.motionTime};
    }
    let touches=0;
    F.advance(s,.15);
    assert.equal(s.flight?.kind,'pass');
    assert.equal(s.phase,'play',kind+' into the box must stay live');
    if(kind==='through')assert(s.advantage);
    for(let i=0;i<120&&!touches;i++)F.advance(s,1/60,()=>{
      touches++;
      assert(s.owner===q&&F.kick(s,'shoot',.58),'allow the first-time shot after zero');
    });
    assert.equal(touches,1);
    assert.equal(s.flight?.kind,'shot');
    assert.deepEqual(endings(s),[]);
    F.advance(s,6);
    assert.deepEqual(endings(s),['fullTime']);
    assert.equal(s.clock,2*s.seconds);
    if(kind==='loft'){
      assert.equal(s.score[0],1);
      if(s.addedTime>=1)assert.equal(s.goals[0].added,Math.floor(s.addedTime));
      assert.deepEqual(s.events.filter(e=>e==='goal'||e==='fullTime'),['goal','fullTime']);
    }
  }

  {
    const s=attack(true,tempo);
    F.advance(s,.23);
    const back=s.teams[0][1];
    Object.assign(back,{x:485,y:mid});
    assert(F.kick(s,'pass',.4,{},back));
    F.advance(s,.05);
    assert.equal(s.phase,'end','recycling the ball into midfield ends the attack');
    assert(s.addedTime<.22);
    assert.deepEqual(endings(s),['fullTime']);
  }
  {
    const s=attack(true,tempo);
    // A ball running out for a throw should not line the players up again.
    F.advance(s,.23);
    assert(F.kick(s,'pass',.4,{},s.teams[0][6]));
    s.ball.y=PitchScale.top+.03*m;
    Object.assign(s.flight,{vx:0,vy:-13*m,y:PitchScale.top-4*m,x:880});
    F.advance(s,.2);
    assert.equal(s.phase,'end');
    assert(!s.setPiece&&!s.events.includes('line'));
    assert.deepEqual(endings(s),['fullTime']);
  }
  {
    const s=attack(true,tempo);
    s.clock=2*s.seconds-.005;
    s.lastTouch=s.owner;s.owner=null;
    Object.assign(s.ball,{x:871,y:mid,z:0});
    s.flight={from:s.lastTouch,kind:'shot',vx:25*m,vy:0,vz:0,elapsed:0,drag:.065};
    F.advance(s,.15);
    assert(s.owner?.gk&&s.stats[1].saves===1);
    assert.deepEqual(s.events.slice(-2),['save','fullTime']);
  }

  // A controlled interception ends the move before the defending team
  // can launch a new attack. The second half starts with a fresh clock.
  {
    const s=attack(true,tempo,0,1),q=s.teams[0][6],defender=s.teams[1][2];
    Object.assign(q,{x:PitchScale.right-7*m,y:mid});
    Object.assign(defender,{x:PitchScale.right-10*m,y:mid});
    Object.assign(s.teams[1][1],{x:900,y:142});
    assert(F.kick(s,'pass',.5,{},q));
    F.advance(s,.6);
    assert.equal(s.stats[1].steals,1);
    assert.equal(s.phase,'half');
    assert.deepEqual(endings(s),['halfTime']);
    assert.deepEqual(s.events.filter(e=>e==='lost'||e==='halfTime'),['lost','halfTime']);
    F.start(s);
    assert.equal(s.addedTime,0);
  }
  {
    const s=attack(true,tempo);
    for(const p of s.teams[1].slice(1))p.x=245;
    F.advance(s,5);
    assert(Math.abs(s.addedTime-s.stats[0].added)<1e-8);
    assert.equal(s.phase,'end','holding still cannot keep the last attack alive indefinitely');
    assert.deepEqual(endings(s),['fullTime']);
  }
}
const stats=[{time:45,added:5},{time:45,added:0}];
assert.deepEqual(FullTime.stats({stats},false).at(-1).slice(1,3),['53%','47%']);
console.log('✓ Last attacks in both halves, mirrored dribbles, crosses, through balls, interceptions and stalling');
