// Record joints emitted by the actual pitch renderer, before CSS scaling.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
globalThis.Path2D=class {};
for(const name of ['soccer','squad','players','five-ai','referee','ball-physics','ball-control','five'])
  await import('./'+name+'.js');
const near=(a,b)=>assert(Math.abs(a-b)<1e-5,a+' vs '+b);
function draw(actor,pose={}){
  let points,head;
  const toes=[],hands=[];
  const c=new Proxy({
    beginPath(){points=[]},
    createLinearGradient(){return {addColorStop(){}}},
    moveTo(x,y){points.push({x,y})},lineTo(x,y){points.push({x,y})},
    ellipse(x,y){head={x,y}},
    stroke(){
      for(const pt of points)assert(Number.isFinite(pt.x+pt.y));
      if(['#0c1830','#111c2b'].includes(this.strokeStyle))toes.push(points[1]);
      if(points.length===3)hands.push(points[2]);
    }
  },{get:(o,k)=>o[k]??(()=>{})});
  drawFootballer(c,Object.freeze({num:11,x:0,y:0,dx:1,dy:0,...actor}),0,1,null,
    {eleven:true,pixelHeight:17,skew:.15,depth:.75,...pose});
  assert.equal(toes.length,2);
  return {toes,hands,head};
}

// A cut is not a straight run along the new heading. Even while facing
// away, the planted toe stays at a fixed point on the grass.
for(const angle of [Math.PI/3,-Math.PI/2,Math.PI])for(const speed of [.5,.9]){
  const vx=Math.cos(angle),vy=Math.sin(angle),unit=(.72+1.28*speed)*67/1.78;
  let base;
  for(let i=0;i<=8;i++){
    const t=i*.05,step=Math.PI*(.5+t);
    const q=draw({vx,vy,speed,step}).toes[1];
    base??=q;
    near(base.x,q.x+unit*t*(vx+.15*vy));
    near(base.y,q.y+unit*t*vy*.75);
  }
}

for(const side of [-1,1]){
  const support=side===1?0:1;
  const swing=1-support;
  function strike(kind,kick,height=0,travel=0){
    // The broadcast camera has already transformed p.x,y, but p.source
    // and the strike are in the simulation's own coordinate system.
    const source=Object.freeze({x:350+travel*PitchScale.bodyScale,y:246});
    const strike=Object.freeze({kind,side,x:.6,y:.08*side,height,ox:350,oy:246,power:.7});
    return draw({kick,strike,source,x:900,y:633,speed:.8,vx:47});
  }
  const start=strike('shoot',1);
  for(const t of [1,4,8,12]){
    const planted=strike('shoot',1-t/40,0,t).toes[support];
    near(planted.x+t,start.toes[support].x);
    near(planted.y,start.toes[support].y);
  }
  const atPeak=kind=>strike(kind,.66).toes[swing];
  const pass=atPeak('pass'),through=atPeak('through'),shot=atPeak('shoot'),loft=atPeak('loft');
  assert(pass.x<through.x&&through.x<shot.x);
  assert(pass.y>through.y&&through.y>shot.y&&shot.y>loft.y);
  const volley=strike('shoot',1,.7);
  assert(volley.toes[swing].y<start.toes[swing].y-20);
  const header=strike('shoot',.66,1.47);
  assert(header.toes.every(t=>t.y>-10));
  assert(header.head.x>strike('shoot',1,1.47).head.x+4);
  const jump=strike('shoot',1,1.76);
  assert(jump.toes.every(t=>t.y<-8));
  assert(jump.head.y<strike('shoot',1,1.27).head.y-14);
  // Seeking to an earlier frame and stopping the clock are deterministic.
  assert.deepEqual(strike('shoot',1),start);
  assert.deepEqual(strike('shoot',0),strike('pass',0));
}
assert(draw({recover:.19}).head.y>draw({}).head.y+3);

// A release from either pitch keeps its own contact even when the live
// ball has moved or been taken by another player.
for(const xi of [true,false]){
  const s=Five.make(false,0,30,xi?Object.values(Squad.lineup(false)):[],107);
  Five.start(s);
  const p=s.user,x=s.ball.x,y=s.ball.y,m=xi?PitchScale.unit:35;
  assert(Five.kick(s,'pass',.55,{},s.teams[0][xi?8:2]));
  const a=p.strike;
  assert.equal(a.kind,'pass');
  near(a.ox+a.x*m,x);near(a.oy+a.y*m,y);
  const start=draw(p,{eleven:xi});
  s.flight=null;s.ball.x+=85;
  assert.deepEqual(draw(p,{eleven:xi}),start);
}
console.log('✓ Pivot and braking steps, two-foot strike types, planting, headers, volleys and frozen release frames');
