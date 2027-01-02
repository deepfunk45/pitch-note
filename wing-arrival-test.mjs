// 11v11. Start with a centre-to-wing ground pass, then isolate a square
// delivery and compare the two boots, body orientation and release speed.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
    'body-physics','net-physics','five'])await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit;
function fixture(side,level=1,kid=false){
  const s=F.make(kid,level,30,Object.values(Squad.lineup(kid)),139);
  F.start(s);s.kickoffTaker=null;
  const [blue,red]=s.teams;
  const wing=blue[side<0?8:10],near=blue[side<0?6:7],far=blue[side<0?7:6],nine=blue[9];
  const place=(p,d,y)=>Object.assign(p,{x:P.right-d*m,y:P.mid+side*y*m,vx:0,vy:0});
  for(const p of s.players)place(p,55+p.team*13,p.slot*5-28);
  place(red[0],2,0);place(red[1],6,14);
  const hold=(p,d,y)=>{
    place(p,d+.6,y);place(s.ball,d,y);
    Object.assign(s,{owner:p,user:p,lastTouch:p});
    BallControl.acquire(s,p,null,true);
  };
  return {s,wing,near,far,nine,red,place,hold};
}
function toWing(side,level=1,kid=false,kind='pass'){
  const f=fixture(side,level,kid),{s,hold,place,wing,near,far,nine}=f;
  hold(nine,31,1);place(wing,23,23);place(near,23,10);place(far,30,-10);
  assert(F.kick(s,kind,.4,{},wing));
  FiveAI.mark(s);
  return f;
}
for(const side of [-1,1])for(const kid of [false,true]){
  const {s,wing,nine,near,far}=toWing(side,1,kid);
  assert.equal(s.wideRuns?.carrier,wing);
  const runs=s.wideRuns.runs,a=runs[nine.slot],b=runs[near.slot],c=runs[far.slot];
  assert(a.x>b.x&&b.x>c.x,'near interior arrives between the nine and the covering midfielder');
  assert(side*(b.y-a.y)>3*m&&side*(wing.y-b.y)>5*m,'distinct lanes');
  const last=Referee.offsideLine(s,0);
  assert([a,b,c].every(t=>t.x<last));
  const x=near.x;
  F.advance(s,.65);
  assert.equal(s.flight?.receiver,wing);
  assert(near.x>x+m,'make the run before the winger takes his first touch');
  Object.assign(s,{flight:null,owner:s.teams[1][2],possession:1});
  FiveAI.mark(s);assert(!s.wideRuns,'clear on turnover');
  for(const level of [0,2])assert(!toWing(side,level,kid).s.wideRuns,'preserve other timing');
  assert(!toWing(side,1,kid,'through').s.wideRuns,'no anticipation of a through ball');
  assert(!toWing(side,1,kid,'loft').s.wideRuns,'no anticipation of an aerial duel');
}
function underlap(side,{level=1,marker,explicit=false,aim={},pace=6.8,depth=23}={}){
  const {s,wing,near,hold,place,red}=fixture(side,level);
  F.setTempo(s,1.25);
  hold(wing,22,23);place(near,depth,9);
  Object.assign(near,{vx:pace*m,vy:-1.3*side*m,dx:1,dy:0});
  if(marker)place(red[3],...marker);
  FiveAI.mark(s);
  const pick=explicit?near:null;
  F.aim(s,'pass',0,aim,pick);
  const preview=s.aim;
  assert.equal(preview.receiver,near);
  assert(F.kick(s,'pass',0,aim,pick));
  const f=s.flight;
  for(const k of ['receiver','x','y','onRun'])assert.equal(f[k],preview[k]);
  for(let i=0;i<300&&s.flight;i++)F.advance(s,1/120);
  assert.equal(s.owner,near);
  return {s,near,f};
}
for(const side of [-1,1]){
  const {s,near,f}=underlap(side);
  assert(f.onRun&&f.x>P.right-17*m);
  assert(near.vx>3*m,'carry the run through the first touch');
  const x=near.x;
  F.direction(s,1,0);F.advance(s,.2);
  assert(near.x>x+.7*m&&s.owner===near,'continue forward without breaking stride');
  const targeted=underlap(side,{explicit:true});
  assert(!targeted.f.onRun&&targeted.f.x<f.x-2*m);
  // An obstructed pass, a covered pocket and a manual command all
  // retain the shorter delivery. The same teammate still receives it.
  for(const options of [{marker:[18,14]},{marker:[15.9,8]},{aim:{x:0,y:-side}}]){
    const {f}=underlap(side,options);
    assert(!f.onRun);
    assert.equal(f.x,targeted.f.x);
    assert.equal(f.y,targeted.f.y);
  }
  for(const options of [{depth:28},{pace:3.4},{level:0},{level:2}])
    assert(!underlap(side,options).f.onRun);
}
function square(side,{level=1,marked=false,wide=20,depth=18}={}){
  const {s,wing,nine,hold,place,red}=fixture(side,level);
  hold(wing,depth,wide);place(nine,depth,0);
  if(marked)place(red[2],depth-2,-.6);
  assert(F.kick(s,'pass',.5,{},nine));
  return s;
}
for(const side of [-1,1]){
  for(const options of [{level:0},{level:2},{marked:true},{wide:4},{depth:35}])
    assert(!square(side,options).flight.meet.openToGoal);
  const s=square(side),p=s.flight.receiver;
  const b=s.ball,f=s.flight;
  assert(f.meet.openToGoal);
  assert(f.meet.x<f.x&&f.x-f.meet.x<.75*m);
  for(let i=0;i<300&&s.flight;i++)F.advance(s,1/120);
  assert.equal(s.owner,p);
  assert(p.dx>.7&&p.dy*side>0,'keep sight of both the delivery and goal');
  assert((b.x-p.x)>.4*m&&(b.y-p.y)*side>.4*m);
  const aim=charge=>{F.aim(s,'shoot',charge,{},null,P.mid);return s.aim};
  const first=aim(0),half=aim(.5),full=aim(1);
  assert(first.speed<half.speed&&half.speed<full.speed&&full.speed<=31*m+1e-6);
  const facing=p.dx;
  p.dx=-facing;
  assert(aim(0).speed<first.speed,'no clean strike with hips facing away');
  p.dx=facing;
  const q=s.teams[1][2],x=q.x,y=q.y;
  Object.assign(q,{x:b.x+1.1*m,y:b.y});
  assert(aim(0).speed<first.speed,'no free swing through pressure');
  Object.assign(q,{x,y});
  assert(F.kick(s,'shoot',0,{},null,P.mid));
  for(const k of ['x','y','vx','vy','vz'])assert.equal(s.flight[k],first[k]);
}
console.log('✓ XI wing deliveries, early inside support, open hips, pressure and first-time strikes');
