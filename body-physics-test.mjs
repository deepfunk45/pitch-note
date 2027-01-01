import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['soccer','body-physics'])await import('./'+name+'.js');
const g=PitchScale,u=g.unit,dt=1/120;
const near=(a,b,tol=1e-7)=>assert(Math.abs(a-b)<tol,a+' vs '+b);
const distance=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y)/u;
function player(x,y=0,vx=0,vy=0,gk=false){
  x=500+x*u;y=g.mid+y*u;
  return {x,y,ox:x,oy:y,vx:vx*u,vy:vy*u,gk,speed:0};
}
function advance(players,seconds=dt,state={}){
  for(const p of players){
    p.ox=p.x;p.oy=p.y;p.x+=p.vx*seconds;p.y+=p.vy*seconds;
  }
  BodyPhysics.resolve({eleven:true,players,...state},seconds);
}
// Normal movement and legacy small-sided matches must stay untouched.
{
  const a=player(0,0,4,-3),b=player(1,1);
  advance([a,b]);near(a.vx,4*u);near(a.vy,-3*u);near(a.speed,5/7.5);
  const pair=[player(0),player(0)];
  advance(pair,dt,{eleven:false});near(distance(...pair),0);
}
// A fast head-on impact that would completely swap the two positions.
// Momentum is conserved, very little relative kinetic energy survives.
for(const start of [.64,1.6]){
  const a=player(-start/2,0,8),b=player(start/2,0,-6);
  advance([a,b],.2);
  assert(a.x<b.x&&distance(a,b)>=.64);
  near(a.vx+b.vx,2*u);
  assert(b.vx>=a.vx&&b.vx-a.vx<1*u);
}
// Preserve lateral motion at an oblique contact. Once separating, an
// overlapping pair must receive position correction only.
{
  const a=player(-.32,0,2,4),b=player(.32);
  advance([a,b]);near(a.vy+b.vy,4*u);
  assert(a.vy>3.5*u&&b.vy>0);
  const c=player(-.2,0,-1),d=player(.2,0,1);
  advance([c,d]);near(distance(c,d),.64);near(c.vx,-u);near(d.vx,u);
}
// A keeper holding the ball and a planted free kick wall cannot be shoved.
// Neither creates a multi-metre exclusion zone.
for(const keeper of [true,false]){
  const a=player(0,0,0,0,keeper),b=player(.7,0,-7);
  advance([a,b],.02,keeper?{owner:a}:{flight:{wall:[a],elapsed:.15}});
  near(a.x,500);near(a.vx,0);
  assert(distance(a,b)>=(keeper ? .68 : .64)-1e-7&&distance(a,b)<.7&&b.vx>=0);
}
{
  const a=player(0),b=player(.66,0,-7);
  advance([a,b],dt,{flight:{wall:[a],elapsed:.6}});
  assert(a.vx<0);
}
// Both ends and both posts, without pushing the keeper off the penalty line.
for(const side of [-1,1]){
  const keeper=player(side*52.5,0,side*2,0,true);
  const postX=side<0?g.left:g.right;
  advance([keeper]);near(keeper.x,postX);near(keeper.vx,0);
  for(const postY of [g.goalTop-g.postR,g.goalBottom+g.postR]){
    const p=player(side*52.1,(postY-g.mid)/u,side*5,0,true);
    advance([p]);near(distance(p,{x:postX,y:postY}),.42);near(p.vx,0);
  }
  const p=player(0,side*34,2,side*3);
  advance([p]);near(p.y,side<0?g.top+2:g.bottom-2);near(p.vx,2*u);near(p.vy,0);
}
// Repeated pressure at the touchline. Every step reintroduces compression.
{
  const a=player(0,34),b=player(0,33.2);
  for(let i=0;i<120;i++){
    b.vy=6*u;
    advance([a,b]);
    assert(a.y<=g.bottom-2&&distance(a,b)>.639);
  }
}
// A restart with coincident positions should be stable, deterministic
// and must not generate spontaneous velocity.
function crowded(){
  const players=Array.from({length:22},()=>player(0));
  for(let k=0;k<12;k++)advance(players);
  for(const [i,a] of players.entries()){
    near(a.vx,0);near(a.vy,0);
    for(const b of players.slice(i+1))assert(distance(a,b)>.638);
  }
  return players;
}
assert.deepEqual(crowded(),crowded());
{
  const a=player(0,0,9,12),b=player(3,0,-2,6,true);
  advance([a,b]);near(Math.hypot(a.vx,a.vy),8.4*u);near(Math.hypot(b.vx,b.vy),5.2*u);
}
console.log('✓ XI body contacts, glancing slides, fast crossings, set pieces, posts, boundaries and 22-player pileups');
