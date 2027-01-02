// Support an opponent's diagonal outlet without changing the pass or
// moving the passer. Use both touchlines and keep the easy timing intact.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit;
function move(side,level=1,kind='pass',back=false){
  const s=F.make(false,level,30,Object.values(Squad.lineup(false)),288);
  F.start(s);
  const [blue,red]=s.teams;
  const p=red[5],wing=red[side>0?8:10],near=red[side>0?6:7],nine=red[9],far=red[side>0?10:8];
  const put=(q,d,y)=>Object.assign(q,{x:P.left+m*d,y:P.mid+side*m*y,vx:0,vy:0});
  for(const q of s.players)put(q,59+q.team*18,q.slot*5-24);
  // A screened nine and pressure on the pivot leave a wide outlet.
  put(blue[0],2,0);put(blue[2],10,10);put(blue[1],27,1);put(blue[3],39,6);
  put(nine,29,1);put(near,30,9);put(far,29,-19);
  put(wing,24,24);put(p,back?17:37,7);put(s.ball,back?16.4:36.4,7);
  Object.assign(s,{possession:1,owner:p,user:blue[4],lastTouch:p,kickoffTaker:null,held:.72,think:0});
  BallControl.acquire(s,p,null,true);
  if(kind==='pass'&&!back){
    F.advance(s,1/120);
    assert(s.flight?.receiver===wing&&!s.flight.through&&!s.flight.loft,'CPU plays to feet');
  }else{
    s.user=p;
    assert(F.kick(s,kind,.38,{},wing));
    s.user=blue[4];
  }
  const f=s.flight;
  return {s,p,f,wing,near,nine,far};
}

for(const side of [-1,1])for(const level of [0,1,2]){
  const {s,f,wing,near,nine,far}=move(side,level);
  const depth=p=>(p.x-P.left)/m,width=p=>side*(p.y-P.mid)/m;
  if(process.argv.includes('--report')){
    const fixed=x=>+x.toFixed(2);
    let start=null;
    for(let i=0;i<220&&s.flight===f;i++){
      F.advance(s,1/120);
      if(s.wideRuns)start??=fixed(s.motionTime);
    }
    console.log({side,level,start,receive:fixed(s.motionTime),
      depth:[nine,near].map(p=>fixed(depth(p))),farWidth:fixed(width(far))});
    continue;
  }
  const read=level===1?.22:.15;
  F.advance(s,read-.025);
  assert(!s.wideRuns,'do not react at release');
  F.advance(s,.06);
  if(level){
    assert(s.wideRuns?.carrier===wing,'winger should trigger support');
    const [a,b,c]=[nine,near,far].map(p=>FiveAI.target(s,p));
    assert(depth(a)<depth(b)&&width(a)<width(b)&&width(c)<0);
    assert([a,b,c].every(t=>t.x>-Referee.offsideLine(s,1)));
  }else assert(!s.wideRuns);
  for(let i=0;i<220&&s.flight===f;i++)F.advance(s,1/120);
  assert(s.owner===wing,'winger receives the ball');
  assert(s.motionTime>1.2&&s.motionTime<1.5);
  if(level){
    assert(depth(near)<26&&depth(nine)<depth(near)-1,'two forward lanes');
    assert(width(far)>-17.5&&width(far)<-14,'far wing comes inside');
    assert(width(near)>width(nine)+4);
    Object.assign(s,{owner:s.teams[0][2],possession:0});
    FiveAI.mark(s);assert(!s.wideRuns,'cancel on loss');
  }else{
    assert(!s.wideRuns&&depth(near)>30);
    FiveAI.mark(s);assert(s.wideRuns?.carrier===wing,'easy waits for control');
  }
  {
    const u=move(side,level);
    F.advance(u.s,.15);
    Object.assign(u.s.teams[0][3],{x:u.f.meet.x+2*m,y:u.f.meet.y});
    u.f.elapsed=.3;
    FiveAI.mark(u.s);
    assert(!u.s.wideRuns,'wait if the receiver is marked');
  }
  // A pass back into midfield, or inwards from the line, is not a
  // cue for the first run into the box.
  for(const inward of [false,true]){
    const u=move(side,level);
    F.advance(u.s,.15);
    if(inward)u.f.vy=-side*12*m;
    else u.f.meet.x=P.left+31*m;
    u.f.elapsed=.28;
    FiveAI.mark(u.s);
    assert(!u.s.wideRuns);
  }
  for(const [kind,back] of [['through',false],['loft',false],['pass',true]]){
    const u=move(side,level,kind,back);
    F.advance(u.s,.4);
    assert(u.s.flight===u.f,'pass is still in flight');
    assert(!u.s.wideRuns);
  }
}
if(!process.argv.includes('--report'))console.log('✓ XI opponent support to a wide receiver, both flanks, reaction time, easy delay and turnovers');
