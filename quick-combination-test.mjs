// Return a normal pass as the centre forward leaves the centre circle.
// Use the same physics and real neutral input as the match, on both sides.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','formations','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit;
function setup(side,kid=false,tempo=1.25){
  const s=F.make(kid,0,45,Object.values(Squad.lineup(kid)),2831);
  F.setTempo(s,tempo);F.start(s);
  const nine=s.owner,first=s.teams[0][side<0?6:7];
  assert(F.kick(s,'pass',0,{},first));
  const step=()=>F.advance(s,1/(tempo*120));
  for(let n=0;s.flight&&n<300;n++)step();
  assert.equal(s.owner,first);
  assert.equal(s.previousPass,nine);
  return {s,nine,step};
}
for(const side of [-1,1])for(const kid of [false,true])for(const tempo of F.tempos){
  const {s,nine,step}=setup(side,kid,tempo);
  const hint=F.suggestion(s);
  const preview=(v={},q=null,kind='pass')=>{
    F.aim(s,kind,0,v,q);
    return s.aim;
  };
  const a=preview(),feet=preview({},nine);
  assert(a.onRun&&a.receiver===nine);
  assert(!feet.onRun&&a.x>feet.x+m);
  assert(Math.hypot(a.x-nine.x,a.y-nine.y)<=5*m+1e-7);
  if(hint){assert.equal(hint.x,a.x);assert.equal(hint.y,a.y)}
  for(const dir of [{x:1,y:0},{x:0,y:side}])assert(!preview(dir).onRun);
  for(const kind of ['through','loft'])assert(!preview({},null,kind).onRun);
  for(const [key,value] of [['level',1],['level',2],['drill','pass'],['previousPass',null],['held',.5]]){
    const keep=s[key];s[key]=value;
    assert(!preview().onRun,key);s[key]=keep;
  }
  for(const [key,value] of [['vx',m],['vy',-7*m],['recover',.3]]){
    const keep=nine[key];nine[key]=value;
    assert(!preview().onRun,key);nine[key]=keep;
  }
  const marker=s.teams[1][4],save={x:marker.x,y:marker.y,vx:marker.vx,vy:marker.vy};
  for(const point of [
    {x:a.x+2.1*m,y:a.y,vx:0,vy:0},
    {x:a.x+4*m,y:a.y,vx:-4*m,vy:0},
    {x:(s.ball.x+a.x)/2,y:(s.ball.y+a.y)/2,vx:0,vy:0}
  ]){
    Object.assign(marker,point);
    const alt=preview();assert(alt.receiver!==nine||!alt.onRun,'covered corridor');
  }
  Object.assign(marker,save);
  assert(F.kick(s,'pass'));
  assert(s.flight.onRun&&s.flight.x===a.x&&s.flight.y===a.y);
  for(let n=0;s.flight&&n<300;n++)step();
  assert(s.owner===nine&&nine.vx>2*m,'forward had to stop');
  const x=nine.x;
  F.direction(s,1,0);F.advance(s,.18/tempo);
  assert(nine.x>x+.45*m&&s.owner===nine);
}
console.log('✓ Quick XI returns, both sides and profiles, 3 tempos, blocked and directed passes');
