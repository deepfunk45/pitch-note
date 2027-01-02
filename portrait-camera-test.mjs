// A tall 5v5 viewport is opt-in. Switching cameras or reducing the render
// resolution must keep touch input on the same projected ground plane.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const file of ['soccer','squad','five-ai','referee','ball-physics','impact',
  'ball-control','body-physics','net-physics','five','broadcast'])await import('./'+file+'.js');
const noop=()=>{},ctx=new Proxy({
  getImageData:(x,y,w,h)=>({data:new Uint8Array(w*h*4)}),
  createImageData:(w,h)=>({data:new Uint8Array(w*h*4)})
},{get:(obj,key)=>obj[key]??noop});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
window.drawStadium=noop;

function match(kid,seed){
  const s=Five.make(kid,0,30,[1,22,40,28,9].map(n=>Squad.byNum.get(n)),seed);
  Five.start(s);Five.setTempo(s,1.25);
  return s;
}
const surface={dataset:{fiveView:'follow'},getContext:()=>ctx,
  getBoundingClientRect(){return {left:10,top:121,width:this.clientWidth,height:this.clientHeight}}};
const cam=Broadcast.create(surface,false,true),c=cam.lens,s=match(false,2831);
function pick(p,body=false){
  const q=c.point(p),r=surface.getBoundingClientRect(),k=Math.min(r.width/1000,r.height/c.height);
  const touch=Broadcast.touch(surface,{
    clientX:r.left+r.width/2+(q.x-500)*k,
    clientY:r.top+r.height/2+(q.y-c.height/2-(body?32*q.k:0))*k
  });
  assert((body?Broadcast.playerDistance(surface,p,touch):Math.hypot(touch.x-p.x,touch.y-p.y))<1e-6);
}
let t=1;
function size(w,h,expected,reduce=false){
  surface.clientWidth=w;surface.clientHeight=h;cam.resize();
  cam.begin(s,t+=.1,reduce,-1);
  assert.equal(c.height,expected);
  for(const p of s.players)pick(p,true);
  for(const y of [287,401])pick({x:950,y});
}
size(370,355,959);
assert.equal(c.zoom,959/640);
const before=c.point(s.user);
s.kickoffTaker=null;s.clock=1;
for(let i=0;i<20;i++)cam.begin(s,t+=1/30,false,-1);
assert.equal(surface.width,800);
assert.equal(surface.height,Math.round(.8*959));
assert.deepEqual(c.point(s.user),before);pick(s.user,true);
Broadcast.select(false,'wide');surface.dataset.fiveView='wide';
size(370,237,640);assert.equal(c.zoom,1);
Broadcast.select(false,'follow');surface.dataset.fiveView='follow';
size(370,355,640,true);assert.equal(c.zoom,1);
size(340,218,640); // 641 after rounding on a short landscape phone
surface.dataset.immersive='true';size(844,390,462);
delete surface.dataset.immersive;size(300,288,960);
delete surface.dataset.fiveView;size(370,355,640); // replays keep their own composition

let frames=0,shots=0;
for(const kid of [false,true])for(const seed of [2831,987]){
  const game=match(kid,seed),lens=Broadcast.makeLens(true,kid,false,{dataset:{fiveView:'follow'}});
  lens.viewport(375,960);
  function visible(p,margin){
    const q=lens.point(p);
    assert(Math.min(q.x,1000-q.x,q.y,960-q.y)>=margin,JSON.stringify({kid,seed,q}));
  }
  for(let i=0;i<850;i++){
    if(game.phase==='play'&&game.owner===game.user&&game.held>.5){
      const hint=Five.suggestion(game);
      if(hint||game.kickoffTaker)Five.kick(game,hint?.kind||'pass',0);
    }
    Five.advance(game,1/60);game.hint=Five.suggestion(game);
    lens.move(game,1+i/60,false);
    if(game.phase!=='play')continue;
    frames++;
    assert.equal(lens.zoom,1.5);
    const b=lens.point(game.ball);
    assert(Math.min(b.x,1000-b.x,b.y-(game.ball.z||0)*b.k,960-b.y)>=game.radius*b.k);
    visible(game.user,15);
    if(game.hint?.receiver)visible(game.hint.receiver,10);
    if(game.hint?.kind==='shoot'){
      shots++;
      for(const y of [287,401])visible({x:950,y},4);
    }
  }
}
assert(frames>2000&&shots>50);
console.log('✓ 5v5 portrait, wide, rotated, reduced, lightweight, picks and shots',frames,shots);
