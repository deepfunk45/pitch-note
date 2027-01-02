// Two completed passes, then a choice between the same partner and
// another midfielder on the other side of the ball.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit,forward={x:1,y:0};
function start(i=0,level=1,kid=false){
  const s=F.make(kid,level,30,Object.values(Squad.lineup(kid)),Math.imul(i,2654435761)+2831);
  F.setTempo(s,1.25);F.start(s);
  return s;
}
function receive(s){
  for(let i=0;i<450&&s.phase==='play'&&!s.owner;i++)F.advance(s,1/150);
  return s.owner;
}
function exchange(side,first='kickoff',second='pass',kid=false){
  const s=start(0,1,kid),[blue,red]=s.teams;
  const a=s.owner,b=blue[side<0?6:7],c=blue[side<0?7:6],marker=red[2];
  const place=(p,x,y)=>Object.assign(p,{x:500+x*m,y:P.mid+side*y*m,vx:0,vy:0});
  // Reset the passing geometry before each leg, keeping the history of
  // actual receptions. All support players are behind the carrier.
  function arrange(q){
    for(const p of blue.slice(1))place(p,-32+p.slot,p.slot*4-25);
    for(const p of red.slice(1))place(p,30,p.slot*5-25);
    place(s.owner,0,0);place(s.ball,.5,0);place(q,-5,10);place(c,-5.7,-10);
  }
  function aim(v=forward,receiver=null,kind='pass'){
    F.aim(s,kind,0,v,receiver);
    return s.aim.receiver;
  }
  function leg(q,kind){
    arrange(q);
    if(kind!=='kickoff')s.kickoffTaker=null;
    if(kind==='freeKick')s.setPiece={kind,team:0};
    const kick=kind==='loft'||kind==='through'?kind:'pass';
    const explicit=kind==='pass'?null:q;
    assert(aim(forward,explicit,kick)===q,'first return stays available');
    assert(F.kick(s,kick,0,forward,explicit));
    assert(receive(s)===q,'receive '+kind);
  }
  leg(b,first);leg(a,second);arrange(b);
  return {s,a,b,c,marker,aim,place};
}
for(const side of [-1,1]){
  for(const kid of [false,true]){
    const {s,b,c,aim}=exchange(side,'kickoff','pass',kid);
    assert(aim()===c&&aim()===c,'repeated previews do not count as touches');
    assert(aim({})===b&&aim({x:-.5,y:side})===b&&aim(forward,b)===b);
    assert(F.kick(s,'pass',0,forward)&&s.flight.receiver===c);
    assert(receive(s)===c&&s.stats[0].completed===3);
  }
  const {s,b,c,marker,aim,place}=exchange(side,'pass');
  assert(aim()===c);
  place(marker,2,0);assert(aim()===b,'keep the familiar outlet under pressure');
  place(marker,-3,-5);assert(aim()===b,'blocked lane');
  place(marker,-6,-12.6);assert(aim()===b,'marked receiver');
  place(marker,30,0);place(c,-8,-10);assert(aim()===b,'clear first choice');
  place(c,6,-10);assert(aim()===c,'honour a forward run');
  place(c,-5.7,-10);assert(aim()===c);
  for(const kind of ['through','loft'])assert(aim(forward,null,kind)===b,kind);
  s.setPiece={kind:'freeKick',team:0};
  assert(aim()===b,'restart does not rotate');
  s.setPiece=null;
  place(marker,-2.5,5);
  assert(F.kick(s,'pass',0,forward,b));
  assert(receive(s)?.team===1&&!s.shortPass,'interception clears the pair');
}
// A restart, long ball or through pass on either leg breaks the pair.
for(const kind of ['freeKick','loft','through']){
  for(const legs of [[kind,'pass'],['pass',kind]]){
    const {b,aim}=exchange(1,...legs);assert(aim()===b,legs.join(' / '));
  }
}
console.log('✓ Standard XI third player, first return, pressure, explicit passes and restarts');

// Match the 48 release timings of passing-input-test. Count completed
// exchanges at contact, including a buffered one-touch pass in the same tick.
if(process.env.PASS_GRID==='1')for(const level of [0,1]){
  const totals={level,linked:0,shots:0,goals:0,first:0,thirdPlus:0,fourthPlus:0,routes:0};
  for(let i=0;i<48;i++){
    const s=start(i,level);
    let seed=i*82371;
    const timing=[.9,1.2,1.1].map(t=>{
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;
      return Math.round((t+(i?(seed/4294967296-.5)*.52:0))*60);
    });
    let due=timing[0],n=0,pending,last=s.owner,previous,legs=0,repeat=false;
    function received(){
      if(s.owner&&!s.possession&&s.previousPass===last){
        legs=s.owner===previous?legs+1:1;
        previous=last;last=s.owner;
        if(legs===2)totals.first++;
        if(legs>=3){totals.thirdPlus++;repeat=true}
        if(legs>=4)totals.fourthPlus++;
      }
      if(pending&&pending.player===s.owner)F.kick(s,pending.kind,0,forward);
      pending=null;
    }
    F.kick(s,'pass');F.direction(s,1,0);
    for(let frame=0;frame<1020&&s.phase==='play'&&!s.possession&&!s.setPiece;frame++){
      if(frame>=due){
        const shoot=n>=2&&Math.hypot(P.right-s.ball.x,P.mid-s.ball.y)<=22*m;
        const kind=shoot?'shoot':'pass';
        if(s.flight?.kind==='pass')pending={kind,player:s.flight.receiver};
        else F.kick(s,kind,0,forward);
        if(shoot){F.direction(s,0,0);due=Infinity}
        else due=frame+timing[Math.min(++n,2)];
      }
      F.advance(s,1/60,received);
      if(s.stats[0].shots&&s.owner)break;
    }
    if(repeat)totals.routes++;
    if(s.stats[0].completed>=3)totals.linked++;
    totals.shots+=s.stats[0].shots;totals.goals+=s.score[0];
  }
  console.log('XI forward passing sequences',totals);
  assert(totals.first>48&&totals.linked>=36&&totals.shots>=16&&totals.goals>0);
  if(level)assert(totals.thirdPlus<35&&totals.fourthPlus<15&&totals.routes<20);
}
