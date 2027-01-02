// Reproduce manual passes with the real receivers, ball physics and interceptions.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['squad','soccer','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','broadcast'])await import('./'+name+'.js');
const cases=[
  {name:'short',to:6},
  {name:'through',kind:'through',to:8},
  {name:'wing',to:10},
  {name:'diagonal',kind:'loft',to:1},
  {name:'charged',kind:'loft',to:10,aim:25},
  {name:'switch',from:8,kind:'loft',to:10},
  {name:'intercept',from:6,kind:'through',to:9,intercept:true},
  {name:'cross',drill:'loft',kind:'loft',to:9},
  {name:'corner',drill:'corner',kind:'loft',to:9},
  {name:'5v5 pass',small:true,to:3},
  {name:'5v5 lob',small:true,kind:'loft',to:2}
];
const report=[];
function run({name,to,kind='pass',from,small,aim=0,drill,intercept,padSwitch},touch){
  const s=Five.make(false,1,30,small?[]:Object.values(Squad.lineup(false)),987);
  Five.start(s);
  if(drill)Five.practice(s,drill);
  else Five.setTempo(s,1.25);
  const canvas={dataset:touch?{immersive:'true',padRight:'184',padTop:padSwitch?'180':'232'}:{}};
  const camera=Broadcast.makeLens(true,false,false,canvas);
  const h=touch?462:640;
  camera.viewport(touch?844:1000,h);
  let frame=0;
  function view(){
    s.hint=Five.suggestion(s);
    camera.move(s,1+frame++/60,false);
  }
  const receiver=s.teams[0][to],power=from?.85:.75;
  if(padSwitch)Object.assign(receiver,{x:655,y:400});
  view();
  if(padSwitch){
    // The receiver starts behind the fifth action button. Selecting him on
    // release must not shrink the entire pitch before the ball gets there.
    const p=camera.point(receiver);
    assert(p.x*.844>844-184&&p.y*.844>180);
  }
  if(from){
    // Set up the next pass in live play, without teleporting anyone.
    assert(Five.kick(s,'pass',.75,{},s.teams[0][from]));
    for(let i=0;i<180&&s.flight;i++){Five.advance(s,1/60);view()}
    assert.equal(s.owner,s.teams[0][from]);
    for(let i=0;i<10;i++){Five.advance(s,1/60);view()}
  }
  const origin=Broadcast.project(s.ball),target=Broadcast.project(receiver);
  const dx=target.x-origin.x,dy=target.y-origin.y,length=Math.hypot(dx,dy);
  const label=(touch?'phone ':'standard ')+name;
  const start=camera.zoom;
  let zoom=start,x=camera.x,y=camera.y,vx=0,vy=0;
  let peakPan=0,peakAccel=0,peakZoom=0,travel=0,reverse=0,lag=0,margin=Infinity;
  let pass,received,zoomRate=0,postAccel=0;
  for(let i=-aim;i<=220;i++){
    if(i<0)Five.aim(s,kind,power,{},receiver);
    if(i===0){
      assert(Five.kick(s,kind,power,{},receiver));
      pass=s.flight;
    }
    if(i>0)Five.advance(s,1/60);
    if(i>0&&!received&&s.flight!==pass){
      received=i;
      assert.equal(s.owner?.team,intercept?1:0,label);
      if(!intercept)assert.equal(s.owner,receiver,label);
    }
    view();
    // Track the previous screen centre under the new camera. Raw offsets
    // include the zoom about (0,0) and overstate the speed of a real pan.
    const k=camera.zoom/zoom;
    const panX=500-(500-x)*k-camera.x,panY=h/2-(h/2-y)*k-camera.y;
    const rate=Math.log(k),step=Math.abs(rate);
    // The return to regular framing should not kick in abruptly once the
    // receiving player takes control. Follow it for another half second.
    if(received)postAccel=Math.max(postAccel,Math.abs(rate-zoomRate));
    zoomRate=rate;
    peakZoom=Math.max(peakZoom,step);
    travel+=step;
    peakPan=Math.max(peakPan,Math.hypot(panX,panY));
    peakAccel=Math.max(peakAccel,Math.hypot(panX-vx,panY-vy));
    vx=panX;vy=panY;x=camera.x;y=camera.y;zoom=camera.zoom;
    const b=camera.point(s.ball),r=s.radius*b.k;
    const top=b.y-((s.ball.z||0)+(s.eleven?s.radius:0))*b.k;
    margin=Math.min(margin,b.x-r,1000-b.x-r,top-r,h-b.y-r);
    if(i>=9&&!received){
      // Allow the camera to finish a previous move, then measure backwards
      // travel and the lead the ball gains on the camera during this pass.
      reverse+=Math.max(0,-(vx*dx+vy*dy)/length);
      lag=Math.max(lag,((b.x-500)*dx/1000+(b.y-h/2)*dy/h)/length);
    }
    if(received&&i===received+30)break;
  }
  assert(received,label);
  // A deliberate zoom can reframe a cross. Count only travel that is undone.
  const pump=Math.max(0,travel-Math.abs(Math.log(zoom/start)));
  report.push({label,peakPan,peakAccel,peakZoom,postAccel,pump,reverse,lag,margin});
}
for(const touch of [false,true])for(const scenario of cases)run(scenario,touch);
run({name:'pad switch',to:10,padSwitch:true},true);
if(process.argv.includes('--report'))console.table(report.map(row=>Object.fromEntries(
  Object.entries(row).map(([key,n])=>[key,typeof n==='number'?+n.toFixed(3):n]))));
for(const r of report){
  const details=JSON.stringify(r);
  assert(r.margin>0,details);
  assert(r.peakPan<24&&r.peakAccel<7,details);
  assert(r.peakZoom<.025&&r.postAccel<.013&&r.pump<.55,details);
  assert(r.reverse<36&&r.lag<.39,details);
}
// At kickoff, painting can idle for 65 ms while the inputs and simulation
// keep polling at 60 Hz. The waiting time is not part of the first pass.
for(const small of [false,true]){
  const s=Five.make(false,1,30,small?[]:Object.values(Squad.lineup(false)),987);
  Five.start(s);Five.setTempo(s,1.25);
  const [regular,idle]=[1/60,.065].map(gap=>{
    const camera=Broadcast.makeLens(true,false);
    camera.viewport(844,462);camera.move(s,1-gap,false);return camera;
  });
  assert(Five.kick(s,'pass',.75,{},s.teams[0][small?3:10]));
  Five.advance(s,1/60);
  regular.move(s,1,false);idle.move(s,1,false);
  const a=regular.point(s.ball),b=idle.point(s.ball);
  assert(Math.hypot(a.x-b.x,a.y-b.y)<1&&Math.abs(Math.log(a.k/b.k))<.002,
    'Idle frame time leaked into the first '+(small?'5v5':'XI')+' pass');
}
// A deflection carrying the ball to the wing can put both posts far
// behind play. Keep the ball and chasing defender large on short screens.
for(const end of [0,1])for(const side of [-1,1]){
  const s=Five.make(false,0,30,Object.values(Squad.lineup(false)),17);
  Five.start(s);
  const g=PitchScale,camera=Broadcast.makeLens(true,false);
  camera.viewport(1080,393);
  s.kickoffTaker=s.owner=null;s.possession=end;
  const gk=s.teams[1-end][0];
  s.flight={kind:'loose',parriedBy:gk,from:gk,vx:0,vy:side*11*g.unit};
  const x=(end?g.left:g.right)+(end?1:-1)*6*g.unit;
  let previous;
  for(let i=0;i<=120;i++){
    const y=g.mid+side*(2+11*i/60)*g.unit;
    Object.assign(s.ball,{x,y,z:0});
    Object.assign(s.user,{x:x+4*g.unit,y:y-side*3*g.unit});
    camera.move(s,1+i/60,false);
    for(const p of [s.ball,s.user]){
      const a=camera.point(p);
      assert(a.x>12&&a.x<988&&a.y>12&&a.y<381);
    }
    if(previous)assert(Math.abs(camera.zoom-previous)<.04,'no sudden pullback on a parry');
    assert(camera.zoom>1.88,'keep a close view of a wide rebound');
    previous=camera.zoom;
  }
}
console.log('✓ Smooth pass camera for '+report.length+' standard and landscape touch scenarios, plus wide rebounds');
