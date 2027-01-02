// Reproduce a stationary midfielder's two passing lanes and then play
// eight real attacks. Measure projected body bounds, not pixels or labels.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const file of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','broadcast'])await import('./'+file+'.js');
const sizes=[[1363,936,188,690],[1920,1080,188,834],[844,390,184,232],
  [844,390,0,0],[1024,768,188,522],[2560,720,184,512]];
function match(kid=false,seed=0){
  const s=Five.make(kid,0,45,Object.values(Squad.lineup(kid)),Math.imul(seed,2654435761)+2831);
  Five.setTempo(s,1.25);Five.start(s);
  return s;
}
function setup([w,h,right,top]){
  const camera=Broadcast.makeLens(true,false,false,{dataset:{
    immersive:'true',padRight:String(right),padTop:String(top)
  }});
  const height=Math.round(1000*h/w);
  camera.viewport(w,height);
  return {screen:w+'x'+h+(right?' touch':''),height,camera,
    limitX:1000-right*1000/w,limitY:top*1000/w,
    frames:0,cut:0,behind:0,wing:0,wingCut:0,peak:0,zoomStep:0};
}
const report=[],extra=process.argv.includes('--extra');
const trials=extra?[1,4,6,7,8,9,10,11,12,13,14,15]:[0,2,3,5];
for(const moving of [false,true]){
  const screens=sizes.map(setup);
  for(const kid of moving?[false,true]:[false])for(const seed of moving?trials:[0]){
    const s=match(kid,seed),delay=extra?.62+.057*seed:.75+.115*seed;
    let previous,age=0,t=1;
    for(let i=0;i<=(moving?900:510);i++){
      if(i===1||moving&&s.owner===s.user&&s.held>delay)
        Five.kick(s,s.hint?.kind||'pass',0,{});
      Five.advance(s,1/60);
      if(s.phase!=='play'||s.setPiece||moving&&s.possession)break;
      s.hint=Five.suggestion(s);
      const p=s.hint?.receiver;
      age=p&&p===previous?age+1:0;previous=p;
      for(const r of screens){
        const {camera:c,height:h}=r,{x,y,zoom}=c;
        c.move(s,t,false);
        if(!i)continue;
        // Project the previous centre through the current lens. This
        // separates pan from zoom, even near the corners of the pitch.
        const k=c.zoom/zoom;
        r.peak=Math.max(r.peak,Math.hypot(500-(500-x)*k-c.x,h/2-(h/2-y)*k-c.y));
        r.zoomStep=Math.max(r.zoomStep,Math.abs(Math.log(k)));
        const b=c.point(s.ball);
        assert(Math.min(b.x,1000-b.x,b.y-(s.ball.z||0)*b.k,h-b.y)>0);
        if(!p||age<30||s.kickoffTaker)continue;
        const q=c.point(p),head=q.y-PitchScale.height*q.k;
        const cut=q.x-4*q.k<0||q.x+4*q.k>1000||head<0||q.y>h;
        r.frames++;if(cut)r.cut++;
        if(!cut&&q.x>r.limitX&&q.y>r.limitY)r.behind++;
        if(p.num===23){r.wing++;if(cut)r.wingCut++}
      }
      t+=1/60;
    }
  }
  for(const r of screens){
    const wide=r.height<350;
    report.push({moving,screen:r.screen,cut:r.cut+'/'+r.frames,wing:r.wingCut+'/'+r.wing,
      behind:r.behind,peak:+r.peak.toFixed(2),zoomStep:+r.zoomStep.toFixed(3)});

    assert(r.frames>(moving?(extra?2000:600):200)&&r.wing>80,r.screen);
    assert(r.cut/r.frames<(wide?.13:.06)&&r.behind/r.frames<.02,r.screen);
    assert(r.zoomStep<(extra?.04:.03)&&r.peak<(extra?40:27),r.screen);
  }
}
if(process.argv.includes('--report'))console.table(report);
// Do not let a rapidly changing hint pan the camera or alter magnification.
for(const fps of [30,60,120]){
  const s=match();
  const [plain,flicker]=[setup(sizes[2]).camera,setup(sizes[2]).camera];
  for(let i=0;i<fps*3;i++){
    if(i===1)Five.kick(s,'pass',0,{});
    Five.advance(s,1/fps);
    s.hint=null;plain.move(s,1+i/fps,false);
    s.hint={kind:'pass',receiver:s.teams[0][Math.floor(i*10/fps)%2?8:10]};
    flicker.move(s,1+i/fps,false);
    assert.equal(plain.x,flicker.x);assert.equal(plain.y,flicker.y);assert.equal(plain.zoom,flicker.zoom);
  }
}
// When the pass is released the camera should not turn back to the kicker.
for(const screen of [sizes[0],sizes[2]])for(const kick of [152,275,423]){
  const s=match(),{camera:c,height:h}=setup(screen);
  let dx,dy,reverse=0;
  for(let i=0;i<=kick+75;i++){
    if(i===1||i===kick)Five.kick(s,'pass',0,{});
    if(i===kick){
      const a=c.point(s.ball),b=c.point(s.flight.receiver),d=Math.hypot(b.x-a.x,b.y-a.y);
      dx=(b.x-a.x)/d;dy=(b.y-a.y)/d;
    }
    const {x,y,zoom}=c;
    Five.advance(s,1/60);s.hint=Five.suggestion(s);c.move(s,1+i/60,false);
    if(i<kick||!s.flight)continue;
    const k=c.zoom/zoom;
    reverse+=Math.max(0,-dx*(500-(500-x)*k-c.x)-dy*(h/2-(h/2-y)*k-c.y));
  }
  assert(reverse<1);
}
console.log('✓ Stable pass options, frame bounds, touch insets and passing direction');
