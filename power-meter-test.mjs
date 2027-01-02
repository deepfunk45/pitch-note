// Measure the painted charge gauge, including the fallback overlaid on WebGL.
// Move an actual panel over it without moving the carrier, then remove it.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','match-roles','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','broadcast','world-camera','five-field'])await import('./'+n+'.js');
const noop=()=>{},tags=[],bars=[],gradient={addColorStop:noop};
const box=(x,y,w,h)=>({x,y,w,h});
const ctx=new Proxy({
  getImageData:(x,y,w,h)=>({data:new Uint8Array(w*h*4)}),
  createImageData:(w,h)=>({data:new Uint8Array(w*h*4)}),
  createLinearGradient:()=>gradient,
  roundRect(...args){tags.push(box(...args))},
  fillRect(...args){
    if(this.fillStyle==='#05182ad9'||this.fillStyle===gradient)bars.push(box(...args));
  }
},{get:(o,k)=>o[k]??noop});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
globalThis.drawStadium=globalThis.drawFootballer=globalThis.drawMatchBall=noop;
globalThis.MatchWorld={create:()=>({camera:MatchLens3D.create(),rig:{begin:noop,add:noop},
  detail:0,available:true,adapt:()=>true,resize:noop,render:noop,visible:noop,dispose:noop})};
const clear=(a,b)=>a.x>=b.x+b.w||a.x+a.w<=b.x||a.y>=b.y+b.h||a.y+a.h<=b.y;
let frames=0;
for(const [width,height] of [[320,240],[390,360],[568,320],[844,390],[1280,720]]){
  for(const render of ['2d','3d'])for(const focus of [false,true]){
    const panels=[],canvas={clientWidth:width,clientHeight:height,getContext:()=>ctx,
      dataset:{render,immersive:'true',xiView:'follow'},
      getBoundingClientRect:()=>({left:0,top:0,width,height}),
      closest:()=>({querySelectorAll:()=>panels})};
    const draw=makeFiveField(canvas,false);
    const s=Five.make(false,0,30,Object.values(Squad.lineup(false)),755);
    Five.start(s);s.focusLabels=focus;
    const player=s.user,target=s.teams[0][8];
    const paint=(kind,power)=>{
      if(kind)Five.aim(s,kind,power,{},target);else s.aim=null;
      tags.length=bars.length=0;
      draw(s,1,false);
      assert.equal(canvas.dataset.world,render);
      if(!kind){assert.equal(bars.length,0);return}
      assert.equal(bars.length,2);
      const [meter,fill]=bars;
      assert(Math.abs((meter.w-6)*s.aim.power-fill.w)<.001);
      assert(meter.x>0&&meter.y>0&&meter.x+meter.w<1000&&meter.y+meter.h<draw.lens.height);
      for(const tag of tags)assert(clear(meter,tag),'gauge obscured number');
      assert.equal(player,s.user);
      assert(!s.flight);
      frames++;
      return meter;
    };
    for(const kind of ['pass','loft','through','shoot']){
      const meter=paint(kind,.3),k=Math.min(width/1000,height/draw.lens.height);
      assert.deepEqual(paint(kind,.5),meter,'charge must stay anchored');
      const panel={style:{transform:'translate(1px,0)'},getBoundingClientRect:()=>({
        left:(width-k*1000)/2+k*meter.x,top:(height-k*draw.lens.height)/2+k*meter.y,
        width:meter.w*k,height:meter.h*k
      })};
      panels.push(panel);draw.resize();
      const moved=paint(kind,.7);
      assert(clear(meter,moved),'gauge behind panel');
      assert.deepEqual(paint(kind,.8),moved);
      panels.length=0;draw.resize();paint(null);
    }
    draw.dispose();
  }
}
console.log('✓ '+frames+' painted gauges, tag and panel clearance, charge, release and camera modes');
