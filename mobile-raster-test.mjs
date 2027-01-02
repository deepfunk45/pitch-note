// Opening texture, LCD pixel budget and actual touch inverse without a DOM.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const file of ['squad','soccer','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','broadcast'])await import('./'+file+'.js');
const noop=()=>{},rows=[],near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b);
let reads=0,closed=0,pending,blocked=false;
class Surface{
  constructor(w,h){
    this.width=w;this.height=h;this.dataset={};
    this.ctx=new Proxy({
      canvas:this,
      setTransform:(x,xy,yx,y)=>{this.scale=x;assert.equal(x,y)},
      drawImage:(s,...a)=>{if(s.frozen)rows.push(a)},
      getImageData:(x,y,w,h)=>{reads++;return {data:new Uint8Array(w*h*4)}},
      createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})
    },{get:(o,k)=>o[k]??noop});
  }
  getContext(){return this.ctx}
  getBoundingClientRect(){return {left:0,top:0,width:this.clientWidth,height:this.clientHeight}}
}
globalThis.document={createElement:()=>new Surface()};
globalThis.OffscreenCanvas=class extends Surface{
  transferToImageBitmap(){
    if(blocked)throw new Error('Unavailable');
    return {frozen:true,close(){closed++}};
  }
};
globalThis.Worker=class {
  postMessage({res,eleven}){
    pending=()=>this.onmessage({data:{image:{width:res*1000,height:res*640},
      side:eleven?{width:540,height:640}:null}});
  }
  terminate(){}
};
window.drawStadium=Object.assign(()=>{},{install(){}});
const canvas=new Surface(),s=Five.make(false,0,30,Object.values(Squad.lineup(false)),2831);
Five.start(s);
Object.assign(canvas,{clientWidth:370,clientHeight:400});
Object.assign(canvas.dataset,{xiView:'follow',render:'2d'});
window.devicePixelRatio=2;
const cam=Broadcast.create(canvas,false,true);
cam.begin(s,0,false,-1);
assert.equal(canvas.dataset.surface,'preparing');
assert.equal(canvas.width,800);assert.equal(canvas.height,864);assert.equal(canvas.scale,.8);
assert.equal(reads,0);assert.equal(closed,1);assert.equal(rows.length,640);
for(const [row,[x,y,w,h,u,v,b,d]] of rows.entries()){
  assert.deepEqual([h,u,v,b,d],[1,0,row,1000,1]);
  for(const px of [.5,411.5,999.5]){
    const a=Broadcast.ground(px,row+.5);
    near(x+w*px/1000,150+a.x);near(y+.5,100+a.y);
  }
}
pending();cam.begin(s,1,false,-1);cam.begin(s,1.4,false,-1);
assert.equal(canvas.dataset.surface,'ready');
function viewport(width,height,dpr,pixels){
  window.devicePixelRatio=dpr;
  Object.assign(canvas,{clientWidth:width,clientHeight:height});
  cam.resize();cam.begin(s,2,false,-1);
  assert.equal(canvas.width,pixels);near(canvas.scale,pixels/1000);
  const p=cam.pt(s.ball),k=Math.min(width/1000,height/cam.lens.height);
  const touch=Broadcast.touch(canvas,{clientX:width/2+(p.x-500)*k,clientY:height/2+(p.y-cam.lens.height/2)*k});
  near(touch.x,s.ball.x);near(touch.y,s.ball.y);
  return p;
}
assert.deepEqual(viewport(370,400,1,800),viewport(370,400,3,1000));
viewport(428,460,2,900);viewport(844,390,2,1000);
viewport(370,400,2,800);
blocked=true;canvas.dataset.lighting='night';cam.begin(s,3,false,-1);
assert.equal(reads,1,'return to the software sampler on a failed transfer');
pending();cam.begin(s,4,true,-1);
assert.equal(canvas.dataset.surface,'ready');
cam.dispose();
console.log('Pitch projection, preview fallback, device pixels and tap inverse passed');
