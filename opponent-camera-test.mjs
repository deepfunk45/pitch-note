// Isolate framing from the CPU's choice of pass. Positions and flight
// lengths are taken from three 11v11 games at 1.25x in standard mode.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
await import('./soccer.js');
await import('./broadcast.js');
const g=PitchScale;
const plays=[
  // Ball, receiver, selected defender, frames at 60 Hz, peak height in metres.
  [480,463,511,252,533,458,72,0],   // -1253251787, 11 to 10
  [342,252,318,488,301,285,89,4],   // -1879879096, 10 to 11
  [808,398,592,178,513,175,103,6]   // -1640528704, switch to defender
];
const report=[];
for(const fps of [30,60,120])for(const [w,h,right,top] of [[844,390,184,232],[1000,640],[1080,425,184,272]]){
  for(const [x,y,rx,ry,ux,uy,frames,peak] of plays){
    const camera=Broadcast.makeLens(true,false,false,{dataset:right?
      {immersive:'true',padRight:right,padTop:top}:{}});
    const height=Math.round(h*1000/w);
    camera.viewport(w,height);
    const ball={x,y,z:0},from={x,y,team:1},receiver={x:rx,y:ry,team:1},user={x:ux,y:uy,team:0};
    const s={eleven:true,owner:from,user:peak===6?{x:x-24,y,team:0}:user,
      ball,phase:'play',tempo:1.25,possession:1,radius:g.ball};
    camera.move(s,1,false);
    const range=Math.hypot(rx-x,ry-y),duration=frames/60*s.tempo;
    s.user=user;s.owner=null;
    const f=s.flight={kind:'pass',from,receiver,x:rx,y:ry,loft:peak>0,
      range,vx:(rx-x)/duration,vy:(ry-y)/duration};
    let margin=Infinity,step=0,accel=0,vx=0,vy=0;
    for(let i=1;i<=Math.round(frames*fps/60);i++){
      const t=i/fps,a=Math.min(1,t*60/frames);
      f.elapsed=t*s.tempo;f.travel=a*range;
      ball.x=x+(rx-x)*a;ball.y=y+(ry-y)*a;ball.z=4*peak*g.unit*a*(1-a);
      const {x:tx,y:ty,zoom}=camera;
      camera.move(s,1+t,false);
      const k=camera.zoom/zoom;
      const dx=(500-(500-tx)*k-camera.x)*fps/60,dy=(height/2-(height/2-ty)*k-camera.y)*fps/60;
      accel=Math.max(accel,Math.hypot(dx-vx,dy-vy)*fps/60);
      step=Math.max(step,Math.abs(Math.log(k))*fps/60);
      vx=dx;vy=dy;
      const b=camera.point(ball),by=b.y-(ball.z+s.radius)*b.k;
      assert(Math.min(b.x,1000-b.x,by,height-by)>s.radius*b.k);
      if(t>.4)for(const p of [receiver,user]){
        const q=camera.point(p);
        margin=Math.min(margin,q.x-4*q.k,1000-q.x-4*q.k,q.y-g.height*q.k,height-q.y);
      }
    }
    const row={w,fps,frames,margin,step,accel};
    report.push(row);
  }
}
// After an interception near our goal, bringing the far post back into
// the touch layout must not force an abrupt change of zoom.
{
  const camera=Broadcast.makeLens(true,false,false,{dataset:{immersive:'true',padRight:184,padTop:232}});
  camera.viewport(844,462);
  const s={eleven:true,ball:{x:148,y:291,z:0},user:{x:143,y:90,team:0},
    phase:'play',tempo:1.25,possession:1,radius:g.ball};
  camera.move(s,1,false);
  s.user=s.owner={x:145,y:293,team:0};s.possession=0;
  let step=0;
  for(let i=1;i<=24;i++){
    const prev=camera.zoom;
    camera.move(s,1+i/60,false);
    step=Math.max(step,Math.abs(Math.log(camera.zoom/prev)));
  }
  assert(step<.025,JSON.stringify({step}));
}
if(process.argv.includes('--report'))console.table(report);
for(const row of report)assert(row.margin>0&&row.step<.065&&row.accel<24,JSON.stringify(row));
console.log('✓ XI opposition long passes, defender switches and touch framing at 30/60/120 Hz');
