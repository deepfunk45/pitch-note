// A shot after a wide ground pass teaches one unoccupied defender to
// watch the runner on a later attack. No pass destination is visible.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','formations','five-ai','referee','ball-physics','impact',
  'ball-control','body-physics','net-physics','five'])await import('./'+n+'.js');
const F=Five,P=PitchScale,A=FiveAI,m=P.unit;
function setup(side,kid=false){
  const s=F.make(kid,0,45,Object.values(Squad.lineup(kid)),431);
  Formations.set(s,1);F.start(s);
  const [home,away]=s.teams,wing=home[side>0?10:8],nine=home[9];
  const place=(p,depth,width)=>Object.assign(p,{x:P.right-depth*m,y:P.mid+side*width*m,vx:0,vy:0});
  for(const p of home.slice(1))place(p,56+2*p.slot,p.slot-5);
  for(const p of away.slice(1))place(p,42+2*p.slot,p.slot-5);
  place(away[0],2,0);place(away[2],15,-11);
  place(nine,20,0);place(wing,29,20);place(s.ball,29,19.5);
  s.kickoffTaker=null;s.owner=s.user=wing;s.previousPass=nine;s.held=.12;
  return {s,nine,wing,away,place};
}
function shoot(side,kid){
  const {s,nine}=setup(side,kid);
  F.aim(s,'pass',0,{},nine);
  assert(!s.wingThreat);
  assert(F.kick(s,'pass',0,{},nine));
  for(let i=0;s.flight&&i<360;i++)F.advance(s,1/120);
  assert(s.owner===nine&&s.ballControl.fromWing&&!s.wingThreat);
  F.aim(s,'shoot');assert(!s.wingThreat);
  assert(F.kick(s,'shoot'));
  assert(s.wingThreat?.runner===nine);
  return s.wingThreat.until-s.motionTime;
}
for(const side of [-1,1])for(const kid of [false,true]){
  const span=shoot(side,kid);
  const {s,nine,away,place}=setup(-side,kid);
  const marker=away[3];
  place(marker,17,-5);
  s.space=2;
  A.mark(s);assert(!s.returnGuard);
  const shape=()=>away.map(p=>A.target(s,p));
  const before=shape();
  s.wingThreat={runner:nine,until:s.motionTime+span};
  A.mark(s);
  assert(s.returnGuard?.marker===marker);
  const after=shape();
  for(let i=0;i<away.length;i++){
    if(away[i]!==marker)assert.deepEqual(before[i],after[i]);
    else {
      assert.equal(after[i].speed,before[i].speed);
      assert((after[i].y-P.mid)*-side>0&&after[i].x>nine.x);
    }
  }
  // A tired or unavailable marker must not retain his assignment.
  for(const [obj,key,value] of [[marker,'tackle',.4],[marker,'recover',.1],[nine,'sentOff',true],
    [s,'drill','pass'],[s,'setPiece',{kind:'corner'}],[s,'level',1],[s,'level',2]]){
    const old=obj[key];obj[key]=value;
    A.mark(s);assert(s.returnGuard?.marker!==marker,key);obj[key]=old;
  }
  place(nine,8,0);A.mark(s);assert(!s.returnGuard,'ignore offside runs');
  place(nine,20,0);A.mark(s);assert(s.returnGuard);
  assert(F.kick(s,'pass',0,{},nine));
  A.mark(s);assert(s.returnGuard);
  const first=A.target(s,marker);
  s.flight.receiver=null;s.flight.x=P.left;s.flight.y=P.top;
  s.aim={kind:'shoot'};s.input.x=-1;
  s.motionTime+=.26;A.mark(s);
  assert.deepEqual(A.target(s,marker),first);
  s.motionTime+=span;A.mark(s);assert(!s.returnGuard);
}
console.log('✓ XI wide finish, mirrored cover, normal speed, release and no target knowledge');
