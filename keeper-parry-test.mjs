// Isolate the final metres of a shot. Sweep the moving glove and ball
// together with the actual XI integrator, independently of AI positioning.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+n+'.js');
const {unit:m,mid}=PitchScale,dt=1/120;
function fire(team,side,{pace=25,y=.9,dive=.82,age=.45,vy=0,z=.4,drill=null,restart,spin=0}={}){
  const s=Five.make(false,1,30,Object.values(Squad.lineup(false)),183);
  Five.start(s);
  const k=s.teams[1-team][0],dir=team?-1:1,from=s.teams[team][9];
  Object.assign(k,{dive,vy:side*vy*m});
  s.kickoffTaker=s.owner=null;s.lastTouch=from;s.possession=team;s.drill=drill;
  Object.assign(s.ball,{x:k.x-dir*1.75*m,y:mid+side*y*m,z:z*m});
  const f=s.flight={kind:'shot',from,vx:dir*pace*m,vy:0,vz:0,wz:dir*side*spin,elapsed:age,drag:.065,restart};
  const hooks={message:(s,name)=>s.events.push(name),acquire:(s,p)=>{s.owner=p;s.flight=null}};
  for(let i=0;s.flight===f&&i<10;i++){
    k.ox=k.x;k.oy=k.y;k.y+=k.vy*dt;
    BallPhysics.step(s,dt,hooks);
  }
  if(s.owner){assert.equal(s.owner,k);assert.equal(s.stats[k.team].parries,0);return null}
  assert.equal(s.flight.kind,'loose');
  assert.equal(s.flight.parriedBy,k);
  assert.equal(s.flight.shotBy,from);
  assert.equal(s.lastTouch,k);
  assert.equal(s.stats[k.team].parries,1);
  assert.equal(s.stats[k.team].saves,1);
  assert.equal(s.events.at(-1),'parry');
  const {vx,vy:out,vz}=s.flight;
  return {forward:vx*dir/m,across:out*side/m,up:vz/m,speed:Math.hypot(vx,out,vz)/m};
}
const reference=fire(0,1);
for(const team of [0,1])for(const side of [-1,1]){
  const shot=opts=>fire(team,side,opts),palm=shot(),reflex=shot({age:0});
  for(const key in reference)assert(Math.abs(palm[key]-reference[key])<1e-8);
  assert.equal(shot({y:.1}),null);assert.equal(shot({pace:14}),null);
  assert(palm.across>Math.abs(palm.forward)&&palm.speed<.75*reflex.speed);
  assert(shot({pace:30}).speed>shot({pace:18}).speed);
  assert(shot({vy:3}).across>palm.across&&palm.across>shot({vy:-3}).across);
  assert(shot({spin:40}).across<shot({spin:-40}).across);
  // The rounded edge of the low reach envelope near chest height must
  // not launch the ball vertically when the keeper can present a palm.
  assert(Math.abs(shot({z:1.08}).up)<3);
  const tip=shot({y:1.58});
  assert(tip.forward>0&&tip.speed>palm.speed);
  assert.deepEqual(tip,shot({y:1.58,age:0}));
  for(const restart of ['penalty','corner','freeKick'])assert.deepEqual(shot({restart}),reflex);
  assert.deepEqual(shot({drill:'fk'}),reflex);
}
console.log('✓ XI parries on both gloves and goals, pace, dive, spin, reflexes, fingertips, restarts and practice');
