import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five'])await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit,dt=1/120;
const members=Object.values(Squad.lineup(false));
function receive(side,level=1,kind='pass',input=0){
  const s=F.make(false,level,30,members,0);
  F.start(s);s.kickoffTaker=null;
  const [blue,red]=s.teams;
  for(const p of [...blue.slice(1),...red.slice(1)])Object.assign(p,{x:350+p.team*70,y:135+p.slot*35});
  const p=blue[9],q=blue[side<0?8:10];
  s.user=s.owner=q;
  Object.assign(p,{x:P.right-16*m,y:P.mid,dx:0,dy:side});
  Object.assign(q,{x:p.x+3*m,y:P.mid+15*m*side});
  Object.assign(s.ball,{x:q.x,y:q.y-.6*m*side});
  assert(F.kick(s,kind,0,{},p));
  F.direction(s,input,0);
  for(let i=0;i<380&&s.flight;i++)F.advance(s,dt);
  assert.equal(s.owner,p);
  return s;
}
for(const side of [1,-1]){
  const s=receive(side),p=s.owner;
  assert(s.ballControl.turnToGoal);
  const start={x:p.x,y:p.y,dx:p.dx};
  for(let i=0;i<116;i++){
    const before={x:s.ball.x,y:s.ball.y};
    F.advance(s,dt);
    const reach=Math.hypot(s.ball.x-p.x,s.ball.y-p.y)/m;
    assert(reach>.39&&reach<1.05,'go around the supporting leg');
    assert(Math.hypot(s.ball.x-before.x,s.ball.y-before.y)/m<.12,'no teleport');
    assert.equal(s.owner,p);
  }
  assert(p.dx>start.dx+.5&&p.dx>.98);
  assert(s.ball.x-p.x>.42*m);
  assert(Math.hypot(p.x-start.x,p.y-start.y)<1.2*m);
  const keeper=s.teams[1][0];
  const aim=(dy,axis=0)=>{
    keeper.y=P.mid+dy*m;F.aim(s,'shoot',0,{y:axis});return s.aim.y;
  };
  assert((aim(.02)-P.mid)*(aim(-.02)-P.mid)>0,'tiny steps must not swap posts');
  assert(aim(-1)>P.mid&&aim(1)<P.mid,'open goal is still recognised');
  assert(aim(-1,-1)<P.mid&&aim(1,1)>P.mid,'manual aim wins');
  const auto=aim(0);assert.equal(s.centralShots,0);
  assert(F.kick(s,'shoot',0));assert.equal(s.flight.y,auto);assert.equal(s.centralShots,1);
  const a=receive(side),b=receive(side);
  F.advance(a,.85);F.advance(b,.85);
  F.aim(a,'shoot',0);F.advance(a,1/30);F.advance(b,1/30);
  F.aim(a,null);F.kick(a,'shoot');F.kick(b,'shoot');
  assert(Math.abs(a.flight.y-b.flight.y)<.01*m,'short hold agrees with equal wait');
  const turn=receive(side);
  F.direction(turn,0,side);F.advance(turn,dt);
  assert(!turn.ballControl.turnToGoal);
  const crowded=receive(side);
  Object.assign(crowded.teams[1][2],{x:crowded.owner.x+2*m,y:crowded.owner.y});
  F.advance(crowded,dt);assert(!crowded.ballControl.turnToGoal);
  assert(!receive(side,0).ballControl.turnToGoal);
  assert(!receive(side,1,'pass',1).ballControl.turnToGoal);
  assert(!receive(side,1,'loft').ballControl.turnToGoal);
}
console.log('✓ XI settled shots, free half-turns, pressure, manual aim and stable tap input');
