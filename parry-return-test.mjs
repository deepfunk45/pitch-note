// A low, glancing parry hits the post and comes back to the same glove.
// Feed whole render frames, including frames with more than one physics tick.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
    'body-physics','net-physics','five'])await import('./'+n+'.js');
const {unit:m,right,mid}=PitchScale,players=Object.values(Squad.lineup(false));
function test(tempo,hz,side){
  const s=Five.make(false,1,30,players,Math.imul(2654435761,358)+2831);
  Five.start(s);Five.setTempo(s,tempo);
  const [home,away]=s.teams,p=home[9],k=away[0];
  function point(q,d,y){
    Object.assign(q,{x:right-d*m,y:mid+y*m*side,vx:0,vy:0,dx:q===k?-1:1,dy:0});
  }
  for(const q of s.players)point(q,35+q.team*10,-30+5.8*q.slot);
  point(k,1.13,.14);point(home[0],92,0);
  point(p,10.24,-7.03);point(s.ball,9.64,-7.03);
  Object.assign(s,{owner:p,user:p,possession:0,lastTouch:p,kickoffTaker:null});
  BallControl.acquire(s,p,null,true);
  assert(Five.kick(s,'shoot',.26,{},null,mid-1.21*m*side));
  s.random=()=>.5;
  let hit=null,speed=0;
  while(!s.owner&&s.phase==='play'&&s.motionTime<2){
    Five.advance(s,1/hz);
    if(!k.parry)continue;
    hit??=s.motionTime-k.parry.age;
    if(k.parry.age>.19&&k.parry.age<.31)speed=Math.max(speed,Math.hypot(k.vx,k.vy)/m);
  }
  assert.deepEqual(s.events.filter(v=>['parry','post','goal'].includes(v)),['parry','post']);
  assert(speed>0&&speed<2,'the keeper was running through the landing');
  assert(s.owner===k&&k.contact&&!k.feetOnly,'the goalkeeper must gather the return');
  assert(k.touchZ<.1*m&&side*k.touchY<0);
  const age=s.motionTime-hit-k.saveAge;
  assert(age>.3&&age<.4,'the rising keeper reaches the low return');
  assert.equal(s.stats[1].parries,1);
  assert.equal(s.stats[1].saves,1);
  assert.equal(s.stats[1].steals,0);
  assert.equal(s.notice,"gather");
}
for(const tempo of [1,1.25,1.45])for(const hz of [24,30,60])for(const side of [-1,1])test(tempo,hz,side);
console.log('✓ XI parry, post and low second reach on both sides, across three tempos and frame rates');

// A bouncing ball still in the goal area. The airborne read uses only
// the ball in flight. A teammate who can reach it first must be respected.
for(const team of [0,1])for(const side of [-1,1]){
  const s=Five.make(false,1,30,players,2831),d=team?-1:1;
  Five.start(s);
  const goal=team?right:PitchScale.left,k=s.teams[team][0],cb=s.teams[team][2];
  for(const p of s.players)Object.assign(p,{x:370+p.team*180,y:130+p.slot*30,vx:0,vy:0});
  Object.assign(k,{x:goal+d*2*m,y:mid});
  Object.assign(s.ball,{x:goal+d*4.2*m,y:mid+side*.7*m,z:2*m});
  const f={kind:'loose',from:k,parriedBy:k,elapsed:.67,vx:0,vy:side*.2*m,vz:-m*.12};
  Object.assign(s,{kickoffTaker:null,owner:null,lastTouch:k,possession:1-team,flight:f});
  const depth=()=>d*(FiveAI.target(s,k).x-goal)/m;
  assert(depth()>4,'move to the dropping ball');
  const original={x:cb.x,y:cb.y};
  Object.assign(cb,{x:s.ball.x,y:s.ball.y});
  assert(depth()<3,'let the covering player reach it');
  Object.assign(cb,original);
  for(const change of [{parriedBy:null},{noHandsFor:k},{restart:'corner'},{elapsed:.05}]){
    s.flight={...f,...change};
    assert(depth()<3);
  }
  s.flight=f;
  Five.advance(s,.65);
  assert(s.owner===k&&s.ball.z>0&&k.contact);
  assert.equal(s.stats[team].steals,0);
  // At the same position a standing keeper can collect high. During
  // a low dive the second reach is on the original side and near the turf.
  const a={x:0,y:side*1.4*m,z:.1*m,dive:1,age:.19,rise:0};
  const query=(y,z)=>{
    const pt=t=>({x:k.x+d*m*t,y:k.y+side*m*y,z:z*m});
    k.ox=k.x;k.oy=k.y;
    return Impact.first({players:[k],radius:s.radius},pt(2),pt(0))?.part;
  };
  k.dive=0;
  assert.equal(query(0,1.9),'glove');
  k.parry=a;
  assert.equal(query(0,1.9),undefined);
  assert.equal(query(1.45,.12),'glove');
  assert.equal(query(-1.45,.12),undefined);
  k.parry.rise=1;
  assert.equal(query(0,1.9),'glove');
  assert.equal(query(1.45,.12),undefined);
}
console.log('✓ Both goal areas: second reaches, covered rebounds and over-the-shoulder returns');
