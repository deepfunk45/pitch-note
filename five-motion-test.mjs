// Exercise world-space poses, first touches, net and keeper motion without a renderer.
import assert from 'node:assert/strict';
globalThis.window={};
for(const name of ['soccer','five-ai','five'])await import('./'+name+'.js');
const F=window.Five,dt=1/120;
function match(seed=12,kid=false){
  const s=F.make(kid,0,30,[],seed);
  F.start(s);
  return s;
}
function drive(sprint){
  const s=match(),p=s.user;
  s.kickoffTaker=null; // Open-play dribble.
  F.direction(s,1,0);
  s.dash=sprint;
  F.advance(s,dt);
  const first=p.vx;
  F.advance(s,.2);
  assert(first>0&&p.vx>first&&p.speed<=1);
  const gaps=[],lateral=[];
  for(let i=0;i<32;i++){
    const x=s.ball.x;
    F.advance(s,dt);
    assert.equal(s.owner,p);
    assert(s.ball.x>x,'the player runs up to a rolling ball');
    gaps.push(s.ball.x-p.x);lateral.push(s.ball.y-p.y);
  }
  assert(Math.max(...gaps)-Math.min(...gaps)>6,'the dribble has separate touches');
  assert(Math.min(...lateral)<-2&&Math.max(...lateral)>2,'both feet make contact');
  F.direction(s,-1,0);
  F.advance(s,dt);
  assert(p.vx>0,'an abrupt reversal needs a braking step');
  let turning=false;
  for(let i=0;i<54;i++){
    F.advance(s,dt);
    assert(Math.abs(Math.hypot(p.dx,p.dy)-1)<1e-8);
    if(Math.abs(p.dy)>.6)turning=true;
  }
  assert(turning&&p.dx<-.95&&p.vx<0,'the body turns through the change of heading');
  return Math.max(...gaps);
}
assert(drive(true)>drive(false)+3,'a sprint pushes the ball further ahead');

{
  const s=match(),p=s.user,q=s.teams[0][2];
  assert(F.kick(s,'pass',1,{},q));
  assert.equal(p.kick,1);
  const f=s.flight,speed=Math.hypot(f.vx,f.vy);
  F.advance(s,.08);
  assert(p.kick>0&&p.kick<1);
  assert(Math.hypot(f.vx,f.vy)<speed);
  for(let i=0;i<60&&!s.owner;i++)F.advance(s,dt);
  assert.equal(s.owner,q);
  assert.equal(q.trap,1);
  F.advance(s,.12);
  assert(q.trap>0&&q.trap<1);
  F.advance(s,.13);
  assert.equal(q.trap,0);
}

function shot(x,y,kid=false){
  const s=match(12,kid),from=s.user;
  s.owner=null;
  Object.assign(s.ball,{x,y});
  s.flight={from,receiver:null,vx:720,vy:0,kind:'shot',elapsed:0};
  return s;
}
{
  const s=shot(821,361),g=s.teams[1][0];
  for(let i=0;i<20&&!s.owner;i++)F.advance(s,dt);
  assert.equal(s.owner,g);
  assert(g.contact&&g.dive>0&&g.saveAge===0);
  for(let i=0;i<45;i++){
    F.advance(s,dt);
    assert.deepEqual(g.contact,{x:s.ball.x,y:s.ball.y});
  }
  F.advance(s,.35);
  assert(!g.contact&&g.dive===0&&g.kick>0);
}
for(const kid of [false,true]){
  const r=kid?9:8,cross=915+1.8+r;
  const s=shot(cross-6.1,310,kid);
  assert.equal(s.radius,r);
  for(const p of s.players)assert.equal(p.reach+r,p.gk?36.5:28.5);
  F.advance(s,dt);
  assert.equal(s.phase,'play','a sliver of the ball still touches the paint');
  F.advance(s,dt);
  assert.equal(s.phase,'goal');
  assert(s.user.celebrate);
  let deepest=s.ball.x;
  for(let i=0;i<90;i++){
    F.advance(s,dt);
    assert(s.ball.x>=cross-1e-7&&s.ball.x<980-r);
    deepest=Math.max(deepest,s.ball.x);
  }
  assert(deepest>s.ball.x+2);
  F.advance(s,1);
  assert(s.players.every(p=>!p.celebrate));
  assert.deepEqual(s.score,[1,0]);
}
{
  const openings=new Set();
  for(const seed of [12,450,980]){
    const s=match(seed);
    s.phase='half';s.clock=s.seconds;
    F.start(s);F.advance(s,.36);
    openings.add(s.flight?.receiver?.slot??'carry');
  }
  assert(!openings.has('carry')&&openings.size>1);
}
console.log('✓ Sprint touches, acceleration, turns, pass drag, traps, keeper contact, net rebound and varied kickoffs');
