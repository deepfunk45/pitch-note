import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
    'body-physics','net-physics','five'])await import('./'+n+'.js');
const {unit:m,mid}=PitchScale,dt=1/120;
// Isolate the last 1.75 m of the flight and move the goalkeeper's body
// across its path. Only preparation time changes between paired shots.
function send(team,side,age,{offset=1.76,pace=24,vy=3.5,level=1,restart,bounces=0}={}){
  const s=Five.make(false,level,30,Object.values(Squad.lineup(false)),183);
  Five.start(s);
  const k=s.teams[1-team][0],dir=team?-1:1,from=s.teams[team][9];
  Object.assign(k,{dive:1,vy:side*vy*m,x:(team?PitchScale.left:PitchScale.right)-dir*3.5*m,y:mid});
  s.kickoffTaker=s.owner=null;s.lastTouch=from;s.possession=team;
  Object.assign(s.ball,{x:k.x-dir*1.75*m,y:mid+side*offset*m,z:.7*m});
  const f=s.flight={kind:'shot',from,vx:dir*pace*m,vy:0,vz:0,wz:-7*dir*side,
    elapsed:age,drag:.065,restart,bounces};
  for(const p of s.players)if(!p.gk)p.x=500;
  const hooks={message:(s,name)=>s.events.push(name),acquire:(s,p)=>{s.owner=p;s.flight=null}};
  let ticks=0;
  for(;s.flight===f&&ticks<15;ticks++){
    k.ox=k.x;k.oy=k.y;k.y+=k.vy*dt;
    BallPhysics.step(s,dt,hooks);
  }
  const out=s.flight;
  if(!out||out===f)return {kind:!out?'hold':'out'};
  return {kind:out.kind,ticks,forward:dir*out.vx/m,side:side*out.vy/m,spin:dir*side*out.wz};
}
const reference=send(0,1,.37);
for(const team of [0,1])for(const side of [-1,1]){
  const shot=(age,options)=>send(team,side,age,options);
  // The ball arrives too soon for a second glove. A prepared leading
  // hand can still cushion a shot if moving in the same direction.
  const early=shot(.25),set=shot(.37),two=shot(.77);
  assert.equal(set.kind,'loose');assert.equal(early.kind,'loose');
  assert.equal(set.ticks,early.ticks);assert.equal(set.ticks,two.ticks);
  for(const k of ['forward','side','spin'])assert(Math.abs(set[k]-reference[k])<1e-8);
  assert(set.forward<early.forward&&set.forward>two.forward);
  assert(set.side>0&&Math.abs(set.spin)<Math.abs(early.spin));
  assert(Math.abs(set.spin)>Math.abs(two.spin));
  for(const more of [{level:0},{level:2},{bounces:1},{restart:'freeKick'},
        {vy:0,offset:1.45},{pace:31},{offset:1.9}])
    assert.deepEqual(shot(.25,more),shot(.37,more),JSON.stringify(more));
}
console.log('✓ XI wrist position, contact time, sidespin, both goals and protected trajectories');
