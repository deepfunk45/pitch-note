// A wing switch can hand control to a defender far outside the current crop.
// Use the real pass and interception, then isolate near-goal framing and cuts.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const file of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','broadcast'])await import('./'+file+'.js');

const report=[],screens=[[1000,640],[844,390,184,232],[393,424],[2560,720]];
function setup([w,h,right,top]){
  const c=Broadcast.makeLens(true,false,false,{dataset:right?
    {immersive:'true',padRight:right,padTop:top}:{}});
  const height=Math.round(h*1000/w);
  c.viewport(w,height);
  let x=0,y=0,zoom=1,vx=0,vy=0;
  function move(s,t){
    c.move(s,t,false);
    const k=c.zoom/zoom;
    // Pan of the old screen centre, in logical pixels (1,000 wide).
    const dx=500-(500-x)*k-c.x,dy=height/2-(height/2-y)*k-c.y;
    const acc=Math.hypot(dx-vx,dy-vy);
    x=c.x;y=c.y;zoom=c.zoom;vx=dx;vy=dy;
    const b=c.point(s.ball),by=b.y-((s.ball.z||0)+s.radius)*b.k;
    assert(Math.min(b.x,1000-b.x,by,height-by)>b.k*s.radius);
    const u=c.point(s.user);
    return {dy,acc,pan:Math.hypot(dx,dy),step:Math.abs(Math.log(k)),
      margin:Math.min(u.x,1000-u.x,u.y,height-u.y)};
  }
  return {screen:w+'x'+h,move,peak:0,accel:0,step:0,margin:Infinity};
}
for(const through of [false,true]){
  const s=Five.make(false,0,30,Object.values(Squad.lineup(false)),Math.imul(2654435761,3)+2831);
  Five.start(s);Five.setTempo(s,1.25);
  const views=screens.map(setup);
  let passFrames=0;
  for(let i=0;i<(through?570:373);i++){
    if(i===16)assert(Five.kick(s,'pass',0,{},s.teams[0][8]));
    if(s.owner===s.user&&s.user.slot===8){
      if(through&&i===123)assert(Five.kick(s,'through',.9,{},s.teams[0][9]));
      else Five.direction(s,1,s.user.y>96?-1:0);
    }
    Five.advance(s,1/60);s.hint=Five.suggestion(s);
    const f=s.flight,switching=f?.kind==='pass'&&f.from.team&&f.range>225;
    if(switching)passFrames++;
    for(const r of views){
      const m=r.move(s,1+i/60);
      if(!switching)continue;
      r.peak=Math.max(r.peak,m.pan);
      r.accel=Math.max(r.accel,m.acc);
      r.step=Math.max(r.step,m.step);
      if(f.elapsed>=.32)r.margin=Math.min(r.margin,m.margin);
    }
  }
  for(const {screen,peak,accel,step,margin} of views){
    assert(passFrames>20&&Number.isFinite(margin)&&margin>0,screen);
    assert(peak<53&&accel<14&&step<.085,JSON.stringify({screen,through,peak,accel,step}));
    report.push({scene:through?'through':'wing',screen,passFrames,peak,accel,step,margin});
  }
}
// Play toward the lower touchline while the right goal stays in the shot.
for(const size of screens){
  const {screen,move}=setup(size);
  const u={x:814,y:395,team:0},p={x:792,y:536,team:0};
  const b={x:813,y:394},s={eleven:true,user:u,owner:u,ball:b,phase:'play',tempo:1,possession:0,radius:PitchScale.ball};
  const range=Math.hypot(p.x-b.x,p.y-b.y);
  move(s,1);
  const f={kind:'pass',from:u,receiver:p,x:p.x,y:p.y,range,vx:p.x-b.x,vy:p.y-b.y};
  s.owner=null;s.user=p;s.flight=f;
  let margin=Infinity,peak=0,accel=0;
  for(let i=1;i<=60;i++){
    f.elapsed=i/60;f.travel=range*f.elapsed;
    b.x=813+f.vx*f.elapsed;b.y=394+f.vy*f.elapsed;
    const m=move(s,1+f.elapsed);
    if(range-f.travel<8*PitchScale.unit)margin=Math.min(margin,m.margin);
    peak=Math.max(peak,m.pan);
    if(i>1)accel=Math.max(accel,m.acc);
  }
  assert(margin>20&&peak<16&&accel<9,JSON.stringify({screen,margin,peak,accel}));
  report.push({scene:'receive',screen,margin,peak,accel});
}
// The ball carrier turns twice. Measure how long the pan continues in the old direction.
for(const fps of [30,60,120])for(const size of screens){
  const {screen,move}=setup(size);
  const u={x:450,y:344,team:0},b={x:455,y:344};
  const s={eleven:true,user:u,owner:u,ball:b,phase:'play',tempo:1,possession:0,radius:PitchScale.ball};
  let lag=0,age=0,last=0,accel=0,turns=0;
  for(let i=0;i<fps*3;i++){
    const t=i/fps,phase=t*2.4;
    u.vy=48*Math.cos(phase);u.y=b.y=344+20*Math.sin(phase);
    if(last*u.vy<0){age=1;turns++}
    const m=move(s,1+t);
    if(age&&u.vy*m.dy>0){lag=Math.max(lag,(age-1)/fps);age=0}
    if(age)age++;
    if(t>.5)accel=Math.max(accel,m.acc);
    last=u.vy;
  }
  assert(turns===2&&!age&&lag<.1&&accel<.55,JSON.stringify({screen,fps,lag,accel}));
  report.push({scene:'cut '+fps,screen,lagSeconds:lag,accel});
}
if(process.argv.includes('--report')){
  for(const row of report)for(const key in row){
    if(typeof row[key]==='number')row[key]=+row[key].toFixed(3);
  }
  console.table(report);
}
console.log('✓ XI defensive switches, receiving near goal and lateral tracking');
