// At the first reading of a curling shot compare the keeper's target
// with the measured crossing at that depth, with no players in the way.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five'])await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit,members=Object.values(Squad.lineup(false));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function fixture(d,w,aim,power,team,bend){
  const s=F.make(false,1,30,members,4332);
  F.start(s);
  const dir=team?-1:1,goal=team?P.left:P.right;
  const g=s.teams[1-team][0],user=s.teams[team][9],b=s.ball;
  const point=(p,depth,y)=>Object.assign(p,{x:goal-dir*depth*m,y:P.mid+y*m,vx:0,vy:0,dx:dir,dy:0});
  for(const p of s.players)point(p,35+p.team*10,-29+5.8*p.slot);
  point(g,3,clamp(w*3/d,-3.6,3.6));g.dx=-dir;
  point(user,d+.6,w);point(b,d,w);
  Object.assign(s,{owner:user,user,possession:team,lastTouch:user,kickoffTaker:null});
  BallControl.acquire(s,user,null,true);
  if(bend)s.setPiece={kind:'freeKick'};
  assert(F.kick(s,'shoot',power,{x:dir*bend},null,P.mid+aim*m));
  const f=s.flight,elapsed=.3,at=BallPhysics.sample(b,f,elapsed);
  Object.assign(b,at);
  Object.assign(f,{vx:at.vx,vy:at.vy,vz:at.vz,elapsed});
  return {s,g,f,b,dir,goal};
}
const target=({s,g})=>FiveAI.target(s,g);
// Synthetic spin stress tests include short distances inside the box.
// Count the physically plausible free kicks outside it separately.
const errors=[[],[],[]];
let high=0,wrong=0;
for(const d of [8,10,12,14,16,18,20,22])for(const w of [-16,-12,-8,-4,4,8,12,16])
  for(const aim of [-3,-1.5,0,1.5,3])for(const power of [0,.33,.66])for(const spin of [0,-1,1]){
    const ball=fixture(d,w,aim,power,0,spin),{g,f,b}=ball;
    if(f.duration<=f.elapsed)continue;
    const t=target(ball),raw=(t.x-b.x)/f.vx;
    // Compare only within the original short look-ahead, before the
    // ball reaches the keeper or bounces. No wall in this isolated grid.
    if(!t.speed||raw<=0||raw>.95)continue;
    let lo=0,hi=f.duration-f.elapsed;
    for(let i=0;i<35;i++){
      const dt=(lo+hi)*.5;
      if(BallPhysics.sample(b,f,dt).x<t.x)lo=dt;else hi=dt;
    }
    const contact=BallPhysics.sample(b,f,hi);
    if(Math.abs(contact.x-t.x)>.001||!contact.z)continue;
    const y=clamp(contact.y,P.goalTop+1,P.goalBottom-1);
    errors[+!!spin].push(Math.abs(t.y-y)/m);
    if(spin&&d>16.5)errors[2].push(Math.abs(t.y-y)/m);
    if(t.x!==g.x){
      assert(Math.abs(t.x-P.right+.08*m)<1e-6);high++;
    }
    if(d===18&&w===-16&&power===0&&aim===3&&spin===1){
      assert(y>P.mid+2.5*m);
      assert(t.y>P.mid+2.5*m,'keeper moved to the opposite post');
      wrong++;
    }
  }
assert(high>100&&wrong===1);
for(const [i,list] of errors.entries()){
  list.sort((a,b)=>a-b);
  const p95=list[Math.floor(.95*list.length)],max=list.at(-1);
  assert(list.length>[800,1300,500][i]);
  assert(p95<(i?.01:.001)&&max<(i?.1:.005));
  console.log(['open play','free kick spin stress','free kicks outside box'][i],{count:list.length,p95M:p95,maxM:max});
}
// Mirroring the shot also reverses the physical spin. The wall can
// affect reaction time only where a body covers the visible ball.
for(const side of [-1,1]){
  const pair=[0,1].map(team=>fixture(18,side*16,-side*3,0,team,-side));
  const [one,two]=pair.map(target);
  assert(Math.abs(one.y-two.y)<1e-6&&Math.abs(one.x+two.x-1000)<1e-6);
  for(const c of pair){
    const {g,b,f}=c;
    f.elapsed=.1;
    assert.equal(target(c).speed,0);
    f.elapsed=.3;
    const obs=target(c);
    assert(obs.speed>0);
    f.wall=[{x:(b.x+g.x)/2,y:(b.y+g.y)/2+3*m}];
    f.y=P.mid+side*3*m;f.x=500;f.goalZ=10*m;
    assert.deepEqual(target(c),obs);
    f.wall[0].y=(b.y+g.y)/2;
    b.z=0;
    assert.equal(target(c).speed,0);
    f.y=P.mid-side*3*m;
    assert.equal(target(c).speed,0);
    b.z=3*m;
    assert(target(c).speed>0,'visible over the wall');
    f.restart='penalty';f.guess=side;
    assert.equal(target(c).y,P.mid+side*P.halfGoal);
    const dive=target(c);
    f.wz=-f.wz;f.y=P.mid+side*3*m;
    assert.deepEqual(target(c),dive);
  }
}
console.log('✓ Keeper reads curved flight on both sides, high balls, wall visibility and penalty guesses');

// Three defenders at the normal wall distance. Move only the foul spot,
// leaving player placement, shot, reaction delay and contact to the engine.
function wallKick(hz){
  const s=F.make(false,1,30,members,482);
  F.start(s);
  const setup=Referee.setup;
  try{
    Referee.setup=(state,call)=>setup(state,{...call,x:P.right-17*m,y:P.mid+18*m});
    F.practice(s,'fk');
  }finally{Referee.setup=setup}
  assert.equal(s.setPiece.wall.length,3);
  const g=s.teams[1][0],start=g.y,stick={x:-.72,y:-.48};
  F.aim(s,'shoot',.29,stick);
  assert(F.kick(s,'shoot',.29,stick));
  assert(s.flight.y<start-m);
  let opposite=0;
  for(let i=0;i<2*hz&&s.flight?.kind==='shot'&&s.phase==='play';i++){
    F.advance(s,1/hz);
    opposite=Math.max(opposite,(g.y-start)/m);
  }
  assert(opposite<.01,'first step follows the wrong post');
  assert(g.y<start-.8*m);
  assert(s.events.includes('save'));
}
for(const hz of [30,60,120])wallKick(hz);
console.log('✓ Curved direct free kick clears a three-player wall at 30, 60 and 120 Hz');
