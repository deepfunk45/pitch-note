// Paint the real projected flight with a recording canvas. Screen-space
// aids should never affect the ball, its contact point or the camera.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
globalThis.Path2D=class {};
for(const name of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','players','broadcast','world-camera','match-roles'])await import('./'+name+'.js');
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} differs from ${b}`);
const noop=()=>{},ops=[],stack=[],labels=[];
let path;
const c=new Proxy({
  globalAlpha:1,
  save(){stack.push(this.globalAlpha)},restore(){this.globalAlpha=stack.pop()},
  beginPath(){path=[]},moveTo(x,y){path.push({x,y})},lineTo(x,y){path.push({x,y})},
  ellipse(x,y,w,h){path.push({x,y,w,h})},
  roundRect(x,y,w,h){labels.push({x,y,w,h})},
  fill(){ops.push({path,fill:this.fillStyle,alpha:this.globalAlpha})},
  stroke(){ops.push({path,stroke:this.strokeStyle,alpha:this.globalAlpha})},
  getImageData:(x,y,w,h)=>({data:new Uint8Array(w*h*4)}),
  createImageData:(w,h)=>({data:new Uint8Array(w*h*4)})
},{get:(o,k)=>o[k]??noop});
globalThis.document={createElement:()=>({getContext:()=>c})};
globalThis.drawStadium=globalThis.drawFootballer=noop;
function panels(angle){
  ops.length=0;
  drawMatchBall(c,17,24,angle,2.5,2);
  assert.deepEqual(ops[0].path,[{x:17,y:24,w:2.5,h:2.5}]);
  assert.equal(stack.length,0);
  return ops.slice(1).map(op=>op.path[0]).filter(e=>e.w>1e-6);
}
const a=panels(.24),b=panels(.24+2*Math.PI);
assert(a.length&&a.length===b.length);
assert.notDeepEqual(a,panels(1),'panels should rotate');
for(let i=0;i<a.length;i++)for(const k of ['x','y','w','h'])near(a[i][k],b[i][k]);

let live;
globalThis.drawMatchBall=(ctx,x,y,angle,r,pixels)=>{live={x,y,angle,r,pixels}};
const F=Five;
for(const xi of [true,false])for(const view of ['follow','wide'])for(const width of [390,1000]){
  const s=F.make(false,1,30,xi?Object.values(Squad.lineup(false)):[],2831);
  F.start(s);s.kickoffTaker=null;
  const q=s.teams[0][xi?8:2];
  q.x=685;q.y=220;
  assert(F.kick(s,'loft',.76,{},q));
  F.advance(s,.65);
  assert(s.ball.z>0&&s.flight?.loft);
  const snap=JSON.stringify([s.ball,s.trail,s.flight]);
  const canvas={clientWidth:width,clientHeight:width*.64,dataset:{},getContext:()=>c};
  Broadcast.select(false,view);
  const cam=Broadcast.create(canvas,false,true);
  for(const reduced of [false,true]){
    cam.begin(s,1,reduced,-1);
    ops.length=0;
    cam.players(s,reduced?0:1,s.user,false,()=>({}));
    const p=cam.pt(s.ball),r=p.k*s.radius;
    near(live.x,p.x);near(live.y,p.y-p.k*s.ball.z-(xi?r:0));
    near(live.r,r);near(live.angle,s.ball.angle);
    assert.equal(stack.length,0);
    const streak=ops.find(o=>o.path.length===3);
    if(!xi){
      assert.equal(live.pixels,undefined);
      assert(!streak&&ops.length===1,'short pitch keeps its own shadow');
      continue;
    }
    near(live.pixels,r*width/1000);
    const shadow=ops.filter(o=>o.path[0].y===p.y);
    assert(shadow.length&&shadow.every(o=>o.fill&&o.path[0].w>o.path[0].h));
    assert(ops.some(o=>o.stroke&&o.path[0].y===live.y&&o.path[0].w>r));
    if(reduced){assert(!streak);continue}
    const tip=streak.path[1],past=s.trail.at(-4),then=cam.pt(past);
    const dx=tip.x-live.x,dy=tip.y-live.y;
    const x=then.x-live.x,y=then.y-(past.z+s.radius)*then.k-live.y;
    near(dx*y,dy*x);
    assert(dx*x+dy*y>0&&Math.hypot(dx,dy)*width/1000<=16.001);
  }
  assert.equal(JSON.stringify([s.ball,s.trail,s.flight]),snap);
}
// Use the actual WebGL projection and match simulation. Only mesh submission
// is stubbed so the transparent HUD can be measured without a GPU.
globalThis.MatchWorld={create:()=>({
  camera:MatchLens3D.create(),rig:{begin:noop,add:noop},detail:0,available:true,
  adapt:()=>true,resize:noop,render:noop,visible:noop,dispose:noop
})};
let frames=0;
for(const [width,height] of [[390,844],[844,390],[1000,640]])for(const side of [-1,1]){
  for(const reduced of [false,true]){
    const s=F.make(false,1,30,Object.values(Squad.lineup(false)),2831);
    F.start(s);s.kickoffTaker=null;
    const q=s.teams[0][8];
    q.x=500+185*side;q.y=220;
    const canvas={clientWidth:width,clientHeight:height,getContext:()=>c,
      dataset:{render:'3d',immersive:'true',xiView:'follow'}};
    Broadcast.select(false,'follow');
    const cam=Broadcast.create(canvas,false,true);
    let markers=0,trails=0,offset=0;
    function draw(t,show=true){
      const before=JSON.stringify([s.ball,s.trail,s.flight]);
      cam.begin(s,t,reduced,-1);
      ops.length=labels.length=0;
      cam.players(s,t,s.user,show,()=>({}));
      assert(cam.spatial);
      assert.equal(stack.length,0);
      assert.equal(JSON.stringify([s.ball,s.trail,s.flight]),before);
      const base=cam.pt(s.ball),u=cam.pt.atHeight(s.ball,s.ball.z+s.radius);
      const scale=Math.min(width/1000,height/cam.lens.height);
      const foot=ops.find(o=>o.fill&&o.path[0]?.w)?.path[0];
      const trail=ops.find(o=>o.fill==='#fffff4');
      if(!show){assert.equal(ops.length,0);return}
      if(!s.flight||!s.ball.z)assert(!foot&&!trail);
      if(foot){
        markers++;
        near(foot.x,base.x);near(foot.y,base.y);
        offset=Math.max(offset,Math.abs(u.x-base.x)*scale);
        assert(foot.w>foot.h&&foot.w*scale<=5.001);
        for(const tag of labels)assert(foot.x+foot.w<tag.x||foot.x-foot.w>tag.x+tag.w||
          foot.y+foot.h<tag.y||foot.y-foot.h>tag.y+tag.h,'label covered the projection');
      }
      if(reduced)assert(!trail);
      if(trail){
        trails++;
        const past=s.trail.at(-4),v=cam.pt.atHeight(past,past.z+s.radius);
        const [a,tip,b]=trail.path,dx=tip.x-u.x,dy=tip.y-u.y;
        near(dx*(v.y-u.y),dy*(v.x-u.x));
        assert(dx*(v.x-u.x)+dy*(v.y-u.y)>0&&Math.hypot(dx,dy)*scale<=16.001);
        near(Math.hypot((a.x+b.x)/2-u.x,(a.y+b.y)/2-u.y),u.k*s.radius);
      }
      frames++;
    }
    draw(1);
    assert(F.kick(s,'loft',.76,{},q));
    for(let i=1;i<=95&&s.flight?.loft;i++){
      F.advance(s,1/60);
      draw(1+i/60);
      if(i===40)draw(1+i/60,false);
    }
    assert(markers>0&&offset>.05,'use both coordinates of the projected ground point');
    if(!reduced)assert(trails>0);
    cam.dispose();
  }
}
console.log('✓ Ball rotation, radius, 2D + 3D flight and turf cues, labels, reduced motion, 5v5 and '+frames+' 3D frames');
