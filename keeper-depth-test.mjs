// An open carrier squares it to a teammate. The keeper is already set
// off his line and has to shuffle across the goal as the ball travels.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five'])await import('./'+n+'.js');
const F=Five,A=FiveAI,P=PitchScale,m=P.unit;
function square(team=0,side=1,level=0,width=8,kid=false){
  const s=F.make(kid,level,30,Object.values(Squad.lineup(false)),2074);
  F.start(s);
  const goal=team?P.left:P.right,dir=team?-1:1;
  const end=d=>goal-dir*m*d,across=y=>P.mid+side*m*y;
  const g=s.teams[1-team][0],a=s.teams[team][6],r=s.teams[team][9];
  // Both attackers beat the last defensive line. The receiver stays
  // level with the ball. Retain all 22 players and the live offside rule.
  for(const p of s.players)if(!p.gk){
    const row=Math.floor((p.slot-1)/4);
    p.x=end(33+row*6+(p.team===team?2:0));
    p.y=across(((p.slot-1)%4-1.5)*11+(p.team===team?2:0));
  }
  s.kickoffTaker=null;s.ballControl=null;s.possession=team;
  s.owner=s.user=a;
  Object.assign(s.ball,{x:end(14),y:across(-width/2)});
  Object.assign(a,{x:end(14),y:s.ball.y-side*.56*m,dx:0,dy:side});
  Object.assign(r,{x:end(14),y:across(width/2),dx:0,dy:-side});
  const prior=A.target(s,g);
  Object.assign(g,{x:prior.x,y:prior.y});
  assert(F.kick(s,'pass',.45,{},r));
  if(team)s.user=s.teams[0][6];
  return {s,g,a,r,prior,dir,side,depth:p=>(goal-p.x)*dir/m};
}
function probe(team=0,side=1,level=0,width=8,kid=false){
  const {s,g,r,prior,depth}=square(team,side,level,width);
  const start=depth(prior),y=g.y;
  const target=depth(A.target(s,g));
  let steps=0;
  while(s.flight?.kind==='pass'&&steps<120){
    const {vx,vy}=g;
    F.advance(s,1/120);steps++;
    assert(Math.hypot(g.vx,g.vy)<=5.2*m+1e-6,'unchanged keeper pace limit');
    assert(Math.hypot(g.vx-vx,g.vy-vy)<=16*m/120+1e-6,'physical push-off');
  }
  return {team,side,level,start,target,at:depth(g),back:start-depth(g),across:side*(g.y-y)/m,steps,received:s.owner===r};
}
const near=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' vs '+b);
for(const level of [0,1,2])for(const team of [0,1]){
  const l=probe(team,-1,level),r=probe(team,1,level);
  assert(l.received&&r.received);
  near(l.start,l.target);near(r.start,r.target);
  near(l.at,r.at);near(l.across,r.across);near(l.steps,r.steps);
  assert(l.steps>=55&&l.steps<68);
  assert(l.across>.95&&l.back>=0&&l.back<.9);
  if(process.env.KEEPER_DEPTH_GRID)console.log('Square 8 m',l);
  for(const side of [-1,1]){
    const {s,g,prior,depth}=square(team,side,level);
    const f=s.flight,b=s.ball;
    const read=()=>A.target(s,g),at=t=>{f.elapsed=t;return depth(read())};
    const first=read();
    assert.equal(first.speed,118,'ordinary in-flight pace');
    near(first.x,prior.x);near(first.y,prior.y);
    // Hidden user commands and the nominal destination cannot move him.
    f.receiver=null;f.x=500;f.y=0;f.meet=null;
    s.input.x=1;s.input.y=-1;s.target={x:0,y:0};
    assert.deepEqual(read(),first);
    // Examine a stationary snapshot at different pass ages. Release
    // the extra depth gradually, without a step at either end.
    const base=at(.45),held=at(.15);
    assert(held>base+3);
    near(at(.30),.5*(base+held));
    near(at(.150001),held);near(at(.449999),base);
    const x=g.x;
    g.x=team?P.left+m:P.right-m;
    near(at(0),base); // No step out if still on his line.
    g.x=x;
    const cover=s.teams[1-team][2],old={x:cover.x,y:cover.y};
    Object.assign(cover,{x:(b.x+g.x)/2,y:(b.y+g.y)/2});
    near(at(0),base);
    Object.assign(cover,old);
    for(const [o,key,value] of [[s,'drill','shoot'],[s,'penaltyFlight',true],
      [s,'restartTouch',{}],[s,'setPiece',{}],[s,'ballControl',{corner:{}}],
      [f,'restart','throwIn'],[f,'loft',true],[f,'bounces',1],[f,'through',true],
      [f,'noHandsFor',g],[f,'vz',m],[b,'z',m],[f,'vx',f.vy],[f,'vx',-f.vy]]){
      const was=o[key];o[key]=value;near(at(0),base);o[key]=was;
    }
    near(at(0),held);
  }
}
console.log('✓ XI unopposed square passes, keeper shuffle and release, mirrored approaches and cover');

// Extra two-on-one probe. Measure opportunities and saves independently
// of the frozen keyboard opening, without tuning the score to a quota.
if(process.env.KEEPER_DEPTH_GRID)for(const kid of [false,true]){
  let count=0,goals=0,saves=0;
  for(const width of [5,8,11,14])for(const side of [-1,1])
  for(const y of [-1,-.5,0,.5,1])for(const power of [0,.45,.8]){
    const {s,r}=square(0,side,0,width,kid);
    for(let i=0;i<240&&s.flight?.kind==='pass';i++)F.advance(s,1/120);
    assert(s.owner===r);count++;
    assert(F.kick(s,'shoot',power,{y}));
    for(let i=0;i<180&&s.phase==='play'&&s.flight;i++)F.advance(s,1/120);
    goals+=s.score[0];saves+=s.stats[1].saves;
  }
  console.log('XI square finish',{kid,count,goals,saves});
}
