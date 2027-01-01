// Deterministic routes, not probabilities of scoring in a live game.
// SOLO_GRID=1 also replays 1,044 variations of the original exploit in open play.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit,goal={x:P.right,y:P.mid};
const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
function match(kid,level=0,small=false){
  const lineup=Squad.lineup(kid);
  const s=F.make(kid,level,30,small?[]:Squad.slots.map(slot=>lineup[slot.id]),556);
  // Recreate the original midfield routes as open play. A real kick-off
  // requires a kick and is covered by the separate restart tests.
  F.start(s);s.kickoffTaker=null;return s;
}
function steer(s,t){
  const p=s.owner,d=dist(p,t)||1;
  F.direction(s,(t.x-p.x)/d,(t.y-p.y)/d);
}
function solo(kid,dash,offset,depth=23,shot=16,level=0){
  const s=match(kid,level),route={x:500+depth*m,y:P.mid+offset*m};
  let turned=false,time=null;
  const pressers=new Set();
  for(let i=0;i<600&&s.phase==='play'&&!s.setPiece&&!s.possession;i++){
    const p=s.owner;
    if(p===s.user&&time===null){
      if(dist(s.ball,goal)<shot*m&&Math.abs(p.y-P.mid)<(goal.x-p.x)*1.18){
        assert(F.kick(s,'shoot',.55));
        time=s.clock;F.direction(s,0,0);
      }else{
        s.dash=dash;
        if(p.x>=route.x-.4*m)turned=true;
        steer(s,turned?goal:route);
      }
    }
    F.advance(s,1/30);
    const d=s.defence;
    if(d&&d.carrier.team===0){
      if(d.cover)assert.notEqual(d.press,d.cover);
      pressers.add(d.press.roleId);
    }
    if(time!==null&&s.clock-time>2.2)break;
  }
  assert.equal(s.stats[0].passes,0);
  return {goal:s.score[0],shots:s.stats[0].shots,fouls:s.stats[1].fouls,pressers};
}
function summary(results){
  const sum=field=>results.reduce((v,r)=>v+r[field],0);
  return {routes:results.length,shots:sum('shots'),goals:sum('goal'),fouls:sum('fouls')};
}
const attempts=[];
for(const kid of [false,true]){
  for(const dash of [false,true])for(const offset of [0,-2,2,-4,4,-6,6,-9,9,-13,13,-18,18,-23,23])
    attempts.push(solo(kid,dash,offset));
  const stages=solo(kid,true,9).pressers;
  assert(stages.has('cf')&&stages.has('dm')&&(stages.has('lcb')||stages.has('rcb')));
  for(const level of [1,2])for(const offset of [-6,0,6])assert.equal(solo(kid,true,offset,23,16,level).goal,0);

  // On easy, an approaching defender reveals a real outlet before contact.
  const s=match(kid),passer=s.user;
  s.dash=true;F.direction(s,1,0);F.advance(s,1);
  const hint=F.suggestion(s);
  assert(hint?.underPressure&&hint.receiver);
  assert(F.kick(s,'pass',.4,{},hint.receiver));F.direction(s,0,0);
  const x=passer.x;
  while(!s.owner&&s.clock<4)F.advance(s,1/120);
  assert.equal(s.owner,hint.receiver);
  assert(passer.x>x+5*m,'give and go run');

  // The passing route should still create a chance without speed boosts.
  const team=match(kid);
  for(let i=0;i<600&&team.phase==='play'&&!team.possession;i++){
    const hint=F.suggestion(team);
    if(team.owner===team.user&&team.held>.8&&(hint||team.held>1.18))
      F.kick(team,hint?.kind||'pass',.55,{},hint?.receiver);
    F.advance(team,1/30);
  }
  assert(team.stats[0].completed>=2&&team.stats[0].shots>0);

  // A breakaway is legal. Remove cover in a counterattack fixture while
  // preserving 22 moving bodies. The keeper should leave the line.
  const free=match(kid),p=free.owner,g=free.teams[1][0];
  for(const q of free.teams[1].slice(1))q.x=515;
  p.x=P.right-29*m;free.ball.x=p.x+.6*m;
  free.dash=true;F.direction(free,1,0);
  while(free.clock<4&&free.owner===p&&P.right-free.ball.x>13*m)F.advance(free,1/30);
  assert(P.right-g.x>4*m);assert(F.kick(free,'shoot',.55));F.advance(free,1);
  assert.equal(free.score[0],1);assert.equal(free.stats[0].passes,0);
}
const result=summary(attempts);
assert(result.goals<=6&&result.shots<=14&&result.fouls<=12);
console.log('✓ XI pressure and cover, handoffs, passing moves, 1v1 finishes. Midfield routes',result);

const shot=match(false);
shot.ball.x=P.right-17*m;shot.user.x=shot.ball.x-.6*m;
F.aim(shot,'shoot',.6);
const clean=shot.aim;
shot.user.vy=6*m;
Object.assign(shot.teams[1][2],{x:shot.ball.x+1.5*m,y:P.mid});
F.aim(shot,'shoot',.6);
const rushed=shot.aim;
assert(rushed.speed<clean.speed&&rushed.y>clean.y);
F.kick(shot,'shoot',.6);
assert.equal(shot.flight.y,rushed.y);assert.equal(shot.flight.vx,rushed.vx);

let count=0,goals=0;
for(const kid of [false,true])for(const finish of [630,700,770,840])
for(const slope of [0,.12,-.12,.25,-.25,.5,-.5,.78,-.78,1.1,-1.1])for(const turn of [590,650,710]){
  const s=match(kid,0,true),p=s.user;
  for(let frame=0;frame<300&&s.phase==='play'&&!s.possession;frame++){
    if(s.owner===p){
      const y=p.x>=turn?(344-p.y)/(904-p.x):slope,k=Math.hypot(1,y);
      F.direction(s,1/k,y/k);s.dash=true;
      if(p.x>finish)F.kick(s,'shoot',.82);
    }
    F.advance(s,1/60);
  }
  count++;goals+=s.score[0];
}
assert(goals<=16);
console.log('✓ 5v5 diagonal sprints and cuts',{routes:count,goals});

if(process.env.SOLO_GRID==='1'){
  const grid=[];
  for(const kid of [false,true])for(const depth of [12,17,21,25,29,32])
    for(let offset=0;offset<=28;offset++)for(const shot of [10,16,21])
      grid.push(solo(kid,true,offset,depth,shot));
  const totals=summary(grid);
  assert(totals.routes===1044&&totals.goals<52);
  console.log('✓ XI extended sprint and cutback grid',totals);
}
