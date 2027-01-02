// Isolate real XI transitions from the choice of receiver and the match RNG.
// All distances on screen use logical pixels on a 1,000-wide viewport.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const file of ['soccer','broadcast','world-camera'])await import('./'+file+'.js');
const g=PitchScale;
const match=(x,y)=>{
  const user={x:x-5,y:y+3,vx:0,vy:0,team:0};
  return {eleven:true,phase:'play',user,owner:user,possession:0,tempo:1.25,ball:{x,y,z:0},radius:g.ball};
};
function setup(w,h,right,top){
  const lens=Broadcast.makeLens(true,false,false,{dataset:right?
    {immersive:'true',padRight:right,padTop:top}:{}});
  const height=Math.round(1000*h/w),world=MatchLens3D.create();
  lens.viewport(w,height);
  const margin=p=>Math.min(p.x,1000-p.x,p.y,height-p.y,Math.max(lens.padX-p.x,lens.padY-p.y));
  const step=(s,t)=>{
    lens.move(s,t,false);world.adjust(lens,s,false,null,t);
    for(const q of [lens,world]){
      const p=q.point(s.ball,s.radius);
      if(q===lens)p.y-=p.k*s.radius;
      assert.ok(margin(p)>p.k*s.radius,'ball must clear the viewport and touch buttons');
      const u=q.point(s.user),v=q.inverse(u.x,u.y);
      assert.ok(Math.hypot(v.x-s.user.x,v.y-s.user.y)<.002,'pick the projected player');
    }
  };
  return {lens,world,height,margin,step};
}
const data=[];
for(const hz of [30,60,120]){
  // A kick selects the forward for one tick, then a defender blocks
  // the ball. The new selection lies behind the landscape buttons.
  const s=match(357,323),old=s.user,runner={x:516,y:343,team:0};
  const {lens,world,step,height,margin}=setup(667,375,176,184);
  step(s,0);
  const cameras=[lens,world].map(q=>({q,p:q.inverse(500,height/2),pan:0,zoom:0}));
  for(let i=1;i<=hz*.7;i++){
    const t=i/hz;
    s.user=runner;s.owner=null;
    if(i===1)s.flight={kind:'pass',from:old,receiver:runner,x:516,y:343,range:164,
      vx:160,vy:20,elapsed:t,travel:160*t};
    if(i===2)s.flight={kind:'loose',from:old,vx:150,vy:52};
    s.ball.x=357+150*t;s.ball.y=323+52*t;
    step(s,t);
    for(const c of cameras){
      const p=c.q.point(c.p);
      c.pan=Math.max(c.pan,Math.hypot(p.x-500,p.y-height/2)*hz/60);
      c.zoom=Math.max(c.zoom,Math.abs(Math.log(p.k/c.p.k))*hz/60);
      if(t>.28)assert.ok(margin(c.q.point(runner))>=0,'active player must clear the buttons');
      c.p=c.q.inverse(500,height/2);
    }
  }
  for(const [idx,{pan,zoom}] of cameras.entries()){
    const row={hz,mode:idx?'3D':'2D',pan,zoom};data.push(row);
    assert.ok(pan<28&&zoom<.035,JSON.stringify(row));
  }
  // A loft or shot hint must not widen and recenter the picture when
  // the best option is changing every tenth of a second.
  const plain=setup(844,390,184,232),hints=setup(844,390,184,232);
  const play=match(600,384),wing={x:781,y:104,team:0};
  for(let i=0;i<hz;i++){
    const t=i/hz;
    play.hint=null;plain.step(play,t);
    play.hint=Math.floor(10*t)%2?{kind:'shoot',x:g.right,y:g.mid}:
      {kind:'loft',x:wing.x,y:wing.y,receiver:wing,peak:65};
    hints.step(play,t);
    for(const key of ['lens','world'])assert.deepEqual(hints[key].point(play.ball),plain[key].point(play.ball));
  }
}
// Start charging from the centre circle. Widen before committing the
// pan, then include both posts by the time the shot reaches the box.
for(const screen of [[667,375,176,184],[844,390,184,232],[390,421],[1000,640]]){
  const s=match(500,g.mid),{lens,world,step,margin,height}=setup(...screen);
  step(s,0);
  const cameras=[lens,world].map(q=>({q,last:q.inverse(500,height/2),pan:0,zoom:0,goal:Infinity}));
  for(let i=1;i<=108;i++){
    if(i===1)s.aim={kind:'shoot',x:g.right,y:g.mid};
    if(i===24){
      s.aim=null;s.owner=null;
      s.flight={kind:'shot',from:s.user,vx:220,vy:0};
    }
    if(s.flight){
      s.flight.elapsed=(i-24)/60*s.tempo;
      s.ball.x=500+220*s.flight.elapsed;
    }
    step(s,i/60);
    for(const c of cameras){
      const p=c.q.point(c.last);
      c.pan=Math.max(c.pan,Math.hypot(p.x-500,p.y-height/2));
      c.zoom=Math.max(c.zoom,Math.abs(Math.log(p.k/c.last.k)));
      if(s.ball.x>g.right-19*g.unit){
        for(const y of [g.goalTop,g.goalBottom])for(const h of [0,g.goalHeight]){
          const q=c.q.point({x:g.right,y},h);
          if(c.q===lens)q.y-=q.k*h;
          c.goal=Math.min(c.goal,margin(q));
        }
      }
      c.last=c.q.inverse(500,height/2);
    }
  }
  for(const [i,{pan,zoom,goal}] of cameras.entries()){
    const r={width:screen[0],mode:i?'3D':'2D',pan,zoom,goal};data.push(r);
    assert.ok(pan<32&&zoom<.044&&goal>0,JSON.stringify(r));
  }
}
// On a tall phone the near upright moves outward in perspective.
// Check the four corners of the actual goal mouth, not just its centre.
for(const team of [0,1])for(const sign of [-1,1]){
  const x=team?g.left:g.right;
  const s=match(x+(team?4:-4),g.mid+sign*264);
  s.setPiece={kind:'corner',team};s.possession=team;
  s.owner=team?{team,x:s.ball.x,y:s.ball.y}:s.user;
  if(team)Object.assign(s.user,{x:x+63,y:g.mid+sign*174});
  const {world,step,margin}=setup(390,421);
  for(let i=0;i<=36;i++)step(s,i/60);
  for(const y of [g.goalTop,g.goalBottom])for(const h of [0,g.goalHeight]){
    const q=world.point({x,y},h);
    assert.ok(margin(q)>12,JSON.stringify({team,sign,y,h,q}));
  }
}
if(process.argv.includes('--report'))console.table(data);
console.log('✓ XI short-lived hints, blocked passes, touch projection and perspective corner framing');
