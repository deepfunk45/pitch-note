// Compare the same timed commands in each build. Use a copy of the easy
// guide to select a human action, never to change the match or the opponent.
// node rival-read-grid.mjs 456790831 120 --aim
// Add --raw for individual matches. Times on the ball use match seconds.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const file of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
    'body-physics','net-physics','five'])await import('./'+file+'.js');
const F=Five,P=PitchScale,m=P.unit;
const args=process.argv.slice(2),aimed=args.includes('--aim');
const [first=30100,count=72]=args.filter(a=>!a.startsWith('--')).map(Number);
const controls=['neutral','press','contain','forward','angle','held'];
function match(i){
  const style=controls[Math.floor(i/2)%6],level=1+i%2,side=Math.floor(i/12)%2?1:-1;
  const seed=Math.imul(i+first,2654435761)+2831;
  let timing=Math.imul(i+first,82371)>>>0;
  const next=()=>{
    timing=(Math.imul(timing,1664525)+1013904223)>>>0;
    return .72+timing/4294967296*.55;
  };
  const s=F.make(false,level,30,Object.values(Squad.lineup(false)),seed);
  F.start(s);F.setTempo(s,1.25);
  const row={i,seed,level,side,style,plan:s.rivalBlock,controlled:0,maxOff:0,
    cpuPasses:0,early:0,earlyLoss:0,lostCarrier:0,wonCarrier:0,wonPass:0,
    reads:0,stepWins:0,highPress:0,withdrawals:0,commit:0,commitMiss:0};
  let due=next(),without,lastLane,lastDrop,runner,lastFlight,challenger;
  function touch(){
    if(without!=null)row.maxOff=Math.max(row.maxOff,(s.motionTime-without)/s.tempo);
    without=null;
  }
  for(let t=0;t<6500&&s.phase!=='end';t++){
    if(s.phase==='half'){touch();F.start(s)}
    if(s.phase==='play'){
      // The held control stays tilted after a turnover. The forward and
      // angle cases release the stick while the opponent has the ball.
      const live=!s.setPiece&&!s.kickoffTaker,move=live&&(!s.possession||style==='held');
      const x=move?(style==='forward'?1:style==='angle'?.79:style==='held'?.92:0):0;
      const y=move?(style==='angle'?.46*side:style==='held'?.24*side:0):0;
      if(s.input.x!==x||s.input.y!==y)F.direction(s,x,y);
      if(live){
        if(s.owner===s.user){touch();row.controlled++}
        else without??=s.motionTime;
        const lane=s.passingLane;
        if(lane?.runner&&lane.flight!==lastLane){
          if(s.possession)row.reads++;else row.highPress++;
          lastLane=lane.flight;runner=lane.runner;
        }
        if(lane?.drop&&lane.flight!==lastDrop){
          row.withdrawals++;lastDrop=lane.flight;
        }
      }
      if(s.owner===s.user&&s.held>due){
        const hint=s.kickoffTaker?{kind:'pass'}:F.suggestion({...s,level:0},{x,y});
        if(hint||s.held>due+.32){
          const kind=hint?.kind||'pass',shoot=kind==='shoot';
          const aim=aimed&&shoot;
          const target=aim?{x:0,y:(Math.sign(P.mid-s.ball.y)||side)*.96}:{};
          if(F.kick(s,kind,aim?.58:0,shoot?target:{x,y}))due=next();
        }
      }
      s.press=style==='press'&&s.possession===1;
      s.contain=style==='contain'&&s.possession===1;
    }else if(s.phase==='goal'||s.phase==='half')touch();
    const a=s.owner,f=s.flight,h=s.held,home=s.stats[0].steals,away=s.stats[1].steals;
    F.advance(s,1/30);
    if(s.stats[0].steals>home&&s.owner?.team===0){
      if(a)row.wonCarrier++;
      else if(f?.kind==='pass'){
        row.wonPass++;
        if(f===lastLane&&s.owner===runner)row.stepWins++;
      }
    }
    if(s.stats[1].steals>away&&a?.team===0&&s.owner?.team===1){
      row.lostCarrier++;
      if(h<.75)row.earlyLoss++;
    }
    const flight=s.flight;
    if(flight&&flight!==lastFlight&&flight.kind==='pass'&&flight.from.team&&
        !flight.from.gk&&!flight.restart&&s.restartTouch?.kind!=='kickoff'){
      row.cpuPasses++;if(h<.4)row.early++;
    }
    lastFlight=flight;
    // A challenge can end in contact before the next observation.
    // Count all starts, then count the subset that ran their full course
    // with the home team still on the ball.
    if(challenger&&!(challenger.tackle>0)){
      if(!s.possession&&s.phase==='play'&&!s.setPiece)row.commitMiss++;
      challenger=null;
    }
    challenger??=s.teams[1].find(p=>p.tackle>0);
  }
  assert.equal(s.phase,'end');touch();
  row.commit=s.events.filter(e=>e==='tackle').length;
  row.score=s.score;row.stats=s.stats;row.controlled/=30;
  return row;
}
const rows=Array.from({length:count},(_,i)=>match(i));
if(args.includes('--raw'))console.log(JSON.stringify({first,count,aimed,rows}));
else for(const filter of [1,2,'held']){
  const data=rows.filter(r=>filter==='held'?r.style==='held':r.level===filter);
  if(!data.length)continue;
  const sum=f=>data.reduce((n,r)=>n+f(r),0);
  const avg=f=>+(sum(f)/data.length).toFixed(2);
  const goals=[0,1].map(t=>sum(r=>r.score[t])),shots=[0,1].map(t=>sum(r=>r.stats[t].shots));
  console.log({filter,games:data.length,goals,shots,blank:sum(r=>!r.stats[0].shots),
    meanLongestWait:avg(r=>r.maxOff),over15:sum(r=>r.maxOff>15),meanControl:avg(r=>r.controlled),
    earlyLoss:sum(r=>r.earlyLoss),earlyPass:sum(r=>r.early),cpuPasses:sum(r=>r.cpuPasses),
    tackles:sum(r=>r.commit),heldAfterTackle:sum(r=>r.commitMiss),
    interceptions:sum(r=>r.wonPass),laneWins:sum(r=>r.stepWins),withdrawals:sum(r=>r.withdrawals)});
}
