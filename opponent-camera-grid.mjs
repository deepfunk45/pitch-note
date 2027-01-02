// Compare lenses on identical plays. Optionally pass the path to a local
// checkout of the previous simulation, e.g. node opponent-camera-grid.mjs ../v56
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
globalThis.window=globalThis;
const spatial=process.argv.includes('--3d'),path=process.argv.slice(2).find(a=>a!=='--3d');
const dir=path?pathToFileURL(resolve(path)+'/'):new URL('.',import.meta.url);
for(const name of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
    'body-physics','net-physics','five'])await import(new URL(name+'.js',dir));
await import('./broadcast.js');
if(spatial)await import('./world-camera.js');
const F=Five,P=PitchScale,members=Object.values(Squad.lineup(false));
const screens=[[844,390,184,232],[1363,936,188,690],[1080,425,184,272],[2560,720,184,512]];
const stats=screens.map(([w,h])=>({w,h,passes:0,frames:0,receiverOut:0,tailOut:0,
  tailPasses:0,userOut:0,ballOut:0,maxZoomStep:0}));
function lens([w,h,right,top],i){
  const world=spatial?MatchLens3D.create():null;
  const c=Broadcast.makeLens(true,false,false,{dataset:{
    immersive:'true',padRight:String(right),padTop:String(top)}});
  const height=Math.round(h*1000/w),r=stats[i];
  c.viewport(w,height);
  let tail=[],prev;
  function finish(){
    const cut=tail.filter(Boolean).length;
    r.tailOut+=cut;
    if(cut)r.tailPasses++;
    tail=[];
  }
  function outside(player){
    const p=world?world.point(player):c.point(player);
    const head=world?world.point(player,P.height).y:p.y-P.height*p.k;
    return Math.min(p.x-4*p.k,1000-p.x-4*p.k,head,height-p.y)<=0;
  }
  return {finish,step(s,n){
    const z=world?world.lens[0]/world.distance:c.zoom,f=s.flight;
    c.move(s,1+n/60,false);
    if(world)world.adjust(c,s,false,null,1+n/60);
    const change=prev!==f;
    if(change){finish();prev=f}
    if(!(f?.from?.team&&f.receiver&&f.kind==='pass'&&!f.restart&&(f.loft||f.range>210)))return;
    if(change)r.passes++;
    const b=world?world.point(s.ball,s.ball.z+s.radius):c.point(s.ball),a=b.k*s.radius;
    const y=world?b.y+a:b.y-s.ball.z*b.k;
    if(Math.min(b.x-a,1000-b.x-a,y-2*a,height-y)<=0)r.ballOut++;
    if(outside(s.user))r.userOut++;
    const out=outside(f.receiver);
    if(f.elapsed>.32){
      r.frames++;
      if(out)r.receiverOut++;
    }
    tail.push(out);if(tail.length>24)tail.shift();
    const current=world?world.lens[0]/world.distance:c.zoom;
    if(z>0)r.maxZoomStep=Math.max(r.maxZoomStep,Math.abs(Math.log(current/z)));
  }};
}
for(const level of [1,0])for(let i=0;i<10;i++){
  const s=F.make(false,level,30,members,Math.imul(2654435761,i)+2831),wait=.75+(i%6)*.115;
  F.start(s);F.setTempo(s,1.25);
  const views=screens.map(lens);
  for(let n=0;n<7600&&s.phase!=='end';n++){
    if(s.phase==='half')F.start(s);
    if(!(n%2)&&s.phase==='play'&&s.owner===s.user&&s.held>wait){
      const a=s.kickoffTaker?{kind:'pass'}:F.suggestion({...s,level:0});
      if(a||s.held>wait+.32)F.kick(s,a?.kind||'pass',0);
    }
    F.advance(s,1/60);s.hint=F.suggestion(s);
    for(const v of views)v.step(s,n);
  }
  assert.equal(s.phase,'end');
  for(const v of views)v.finish();
}
for(const row of stats)console.log(JSON.stringify(row));
