// A player holding Press follows the ball, so he cannot simultaneously
// occupy the covering lane or stay with an off-ball runner.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const file of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+file+'.js');
const F=Five,P=PitchScale,m=P.unit,dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)/m;
function setup(level,side){
  const s=F.make(false,level,30,Object.values(Squad.lineup(false)),271);
  F.start(s);s.phase='half';s.clock=30;F.start(s);
  s.kickoffTaker=null;s.space=0;
  const place=(p,x,y)=>Object.assign(p,{x:P.left+x*m,y:P.mid+side*y*m,vx:0,vy:0});
  const [blue,red]=s.teams;
  s.owner=red[6];place(red[6],27,2);place(s.ball,26.4,2);
  place(blue[6],24,4);place(blue[5],20,1);
  place(blue[3],15,4);place(blue[2],16,-5);place(blue[7],23,-7);
  place(blue[4],20,11);place(blue[1],17,-11);
  place(red[9],17,-6);place(red[8],20,9);
  BallControl.acquire(s,s.owner,null,true);
  s.think=1.2;
  F.select(s,blue[5]);FiveAI.mark(s);
  return s;
}
// Keep the pre-press covering point fixed. Measure actual team movement
// one second later, excluding the selected player following the ball.
function distanceToLane(level,side){
  const s=setup(level,side),target=s.defence.support;
  s.press=true;
  for(let i=0;i<5;i++)F.advance(s,.2);
  assert.equal(s.possession,1);
  return Math.min(...s.teams[0].slice(1).filter(p=>p!==s.user).map(p=>dist(p,target)));
}
if(process.argv.includes('--report')){
  console.log('Standard cover distance at 1 s (m)',[-1,1].map(side=>distanceToLane(1,side)));
  for(const level of [1,0])sample(level);
}else check();
function check(){
  for(const level of [0,1,2])for(const side of [-1,1]){
    const s=setup(level,side),blue=s.teams[0];
    const first=s.defence.press,original=s.defence.cover;
    assert.equal(original,s.user);
    assert.equal(first,blue[6]);
    const coords=s.players.map(p=>[p.x,p.y]);
    s.press=true;FiveAI.mark(s);
    const backup=s.defence.cover;
    assert(backup&&backup!==s.user&&backup!==first);
    assert.equal(s.defence.press,first);
    assert.equal(FiveAI.target(s,backup),s.defence.support);
    assert.deepEqual(coords,s.players.map(p=>[p.x,p.y]));
    assert.equal(s.user,original);
    // A deliberate switch to a marker must invalidate just that stale
    // assignment, even within the same simulation tick.
    const marker=blue[s.marking.lanes.findIndex(Boolean)];
    const runner=s.marking.lanes[marker.slot];
    F.select(s,marker);FiveAI.mark(s);
    assert.equal(s.user,marker);
    assert(!s.marking.lanes[marker.slot]);
    assert(s.marking.lanes.includes(runner));
    assert.equal(s.defence.cover,backup);
    assert(!s.marking.lanes[backup.slot]&&!s.marking.lanes[first.slot]);
    // The user has priority while pursuing a pass too.
    s.owner=null;s.flight={kind:'pass',from:s.teams[1][6],elapsed:.1,vx:-15*m,vy:0};
    FiveAI.mark(s);
    assert(!s.marking.lanes[marker.slot]);
    const play=setup(level,side);
    play.press=true;FiveAI.mark(play);
    const cover=play.defence.cover,target=play.defence.support;
    const gap=dist(cover,target),ball=dist(play.user,play.ball);
    F.advance(play,.4);
    assert(dist(cover,target)<gap-.3);
    assert(dist(play.user,play.ball)<ball-.3);
    assert.equal(play.user,play.teams[0][5]);
    assert(distanceToLane(level,side)<3);
  }
  console.log('✓ Manual press, inside cover and marker hand-off on both flanks, all XI levels');
}

// Run the same file on both revisions. Count frames with a live carrier
// every 1/30 s. A conflict describes the assigned job, not a goal or tackle.
function sample(level){
  const r={level,matches:24,frames:0,conflicts:0,afterLoss:0,earlyConflicts:0,
    shots:0,goals:0,conceded:0,fouls:0};
  for(let i=0;i<r.matches;i++){
    const s=F.make(false,level,30,Object.values(Squad.lineup(false)),Math.imul(i+283,2654435761)+2831);
    F.setTempo(s,1.25);F.start(s);
    let loss=-2;
    const wait=.75+(i%6)*.115;
    for(let t=0;t<4800&&s.phase!=='end';t++){
      if(s.phase==='half')F.start(s);
      if(s.phase==='play'){
        if(s.owner===s.user&&s.held>wait){
          const hint=s.kickoffTaker?{kind:'pass'}:F.suggestion({...s,level:0});
          if(hint||s.held>wait+.32)F.kick(s,hint?.kind||'pass',0);
        }
        s.press=s.possession===1&&s.motionTime-loss>.33;
        F.direction(s,!s.possession||s.motionTime-loss<.33?1:0,0);
      }
      const last=s.possession,steals=s.stats[1].steals;
      F.advance(s,1/30);
      if(s.phase!=='play')continue;
      if(!last&&s.possession===1&&!s.owner?.gk&&!s.setPiece&&s.stats[1].steals>steals)
        loss=s.motionTime;
      if(!s.possession||!s.owner?.team||!s.defence||s.setPiece||s.kickoffTaker)continue;
      const conflict=s.press&&s.defence.cover===s.user;
      r.frames++;if(conflict)r.conflicts++;
      if(s.motionTime-loss<2){r.afterLoss++;if(conflict)r.earlyConflicts++}
    }
    assert.equal(s.phase,'end');
    r.shots+=s.stats[0].shots;r.goals+=s.score[0];r.conceded+=s.score[1];r.fouls+=s.stats[0].fouls;
  }
  console.log(r);
}

// Live arrays get shorter after a red card, while the tactical slot
// numbers remain stable. A vacant role cannot take over the inside lane.
for(const slot of [1,2,3,4,6,7,8,9,10]){
  const s=setup(1,-1),out=s.bySlot[0][slot];
  out.sentOff=true;s.bySlot[0][slot]=null;
  s.teams[0]=s.bySlot[0].filter(Boolean);s.players=s.teams.flat();
  s.defence=s.marking=null;s.press=true;
  FiveAI.mark(s);
  assert(s.teams[0].includes(s.defence.press));
  assert(s.teams[0].includes(s.defence.cover)&&s.defence.cover!==s.user);
  assert(!s.marking.lanes[slot]&&!s.marking.lanes[s.user.slot]);
  Five.advance(s,.25);
  assert(s.players.every(q=>Number.isFinite(q.x+q.y)));
}
