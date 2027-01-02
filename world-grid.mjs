// Measure projection on the same real XI matches, across logical viewports.
// Run with node world-grid.mjs [games]. The camera never supplies game input.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['soccer','squad','match-roles','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','broadcast','world-camera'])await import('./'+name+'.js');
const F=Five,g=PitchScale;
const cases=[[1000,640],[390,421],[844,390,184,232],[2560,720],[667,375,176,184],[1024,768]];
const n=+(process.argv[2]||8);
const logs=cases.map(([w,h,right,top])=>{
  const height=Math.round(1000*h/w),padX=1000*(w-(right||0))/w,padY=1000*(top||h)/w;
  const lens=Broadcast.makeLens(true,false,false,{dataset:right?
    {immersive:'true',padRight:right,padTop:top}:{}});
  lens.viewport(w,height);
  const camera=MatchLens3D.create();
  const log={view:w+'x'+h,paints:0,user:0,hidden:0,hidden2d:0,ball:0,pad:0,pad2d:0,
    shot:0,out:0,out2d:0,options:0,off:0,off2d:0,peak:0,ray:0};
  const clear=q=>Math.min(q.x,1000-q.x,q.y,height-q.y);
  const under=q=>q.x>padX&&q.y>padY;
  let sample,last,previous,reset,hit,player;
  function measure(s,t){
    lens.move(s,t,false);
    camera.adjust(lens,s,false,null,t);
    if(s.phase!=='play'||!s.user){last=null;return}
    const b=camera.point(s.ball,s.ball.z+s.radius),b2=lens.point(s.ball),user=camera.point(s.user);
    const px=lens.point(s.user);
    log.paints++;
    if(!Number.isFinite(b.x+b.y+b.k)||b.d<.2||clear(b)<s.radius*b.k)log.ball++;
    if(under(b)){log.pad++;hit??=[s.ball.x,s.ball.y,b.x,b.y]}
    if(under(b2))log.pad2d++;
    if(s.user!==s.flight?.receiver){
      log.user++;
      if(clear(user)<0||user.d<.2||under(user))log.hidden++;
      if(clear(px)<0||under(px))log.hidden2d++;
    }
    if(s.hint?.receiver){
      log.options++;const p=s.hint.receiver;
      const a=camera.point(p),d=lens.point(p);
      if(clear(a)<0||a.d<.2||under(a))log.off++;
      if(clear(d)<0||under(d))log.off2d++;
    }
    if(s.flight?.kind==='shot'){
      log.shot++;
      const post={x:s.flight.from.team?g.left:g.right,y:g.mid};
      const a=camera.point(post),d=lens.point(post);
      if(clear(a)<0||a.d<.2||under(a))log.out++;
      if(clear(d)<0||under(d))log.out2d++;
    }
    const ground=camera.point(s.ball);
    const inverse=camera.inverse(ground.x,ground.y);
    log.ray=Math.max(log.ray,Math.hypot(inverse.x-s.ball.x,inverse.y-s.ball.y));
    if(last&&s===previous&&!reset&&!s.setPiece&&!s.kickoffTaker){
      const q=camera.point(last),pan=Math.hypot(q.x-500,q.y-height/2);
      if(pan>log.peak){
        log.peak=pan;sample=[game,s.clock,s.ball.x,s.ball.y,s.flight?.kind,s.user!==player];
      }
    }
    last=camera.inverse(500,height/2);previous=s;player=s.user;reset=!!(s.setPiece||s.kickoffTaker);
  }
  return {measure,log,spike:()=>[sample,hit]};
});
let game;
for(let seed=+(process.argv[3]||0);seed<n;seed++){
  game=seed;
  const s=F.make(false,seed%3===2?1:0,30,Object.values(Squad.lineup(false)),Math.imul(2654435761,seed)+2831);
  F.setTempo(s,1.25);F.setPlan(s,F.plans[seed%3]);F.start(s);
  for(let i=0;i<9000&&s.phase!=='end';i++){
    if(s.phase==='half')F.start(s);
    if(s.owner===s.user&&s.held>.78+(seed%6)*.083)F.kick(s,F.suggestion(s)?.kind||'pass',0);
    F.advance(s,1/60);
    s.hint=F.suggestion(s);
    for(const {measure} of logs)measure(s,i/60);
  }
  assert.equal(s.phase,'end');
}
for(const {log,spike} of logs){
  console.log(JSON.stringify({...log,peak:+log.peak.toFixed(2),ray:+log.ray.toFixed(6)}));
  if(process.env.WORLD_SPIKE)console.log(JSON.stringify(spike()));
  assert.equal(log.ball,0);assert.equal(log.pad,0);assert(log.ray<.002);
}
