import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','stadium','broadcast','players'])await import('./'+n+'.js');
const g=PitchScale,roof=drawStadium.roof;
const colours=new Set();
let coords=[],count=0,stack=[],ink=[];
const mark=(...a)=>{assert(a.filter(x=>typeof x==='number').every(Number.isFinite));count++};
const gradient=()=>({addColorStop:(t,c)=>{assert(t>=0&&t<=1);colours.add(c)}});
const dummy=()=>{};
const ctx=new Proxy({
  canvas:{dataset:{}},globalAlpha:1,save(){stack.push([this.globalAlpha,this.fillStyle,this.lineWidth])},
  restore(){assert(stack.length);[this.globalAlpha,this.fillStyle,this.lineWidth]=stack.pop()},
  moveTo(x,y){coords.push(x,y);mark(x,y)},lineTo(x,y){coords.push(x,y);mark(x,y)},
  arc:mark,fillRect:mark,beginPath(){},stroke(){colours.add(this.strokeStyle)},
  fill(){colours.add(this.fillStyle);ink.push([this.fillStyle,this.globalAlpha])},
  createLinearGradient:gradient,createRadialGradient:gradient
},{get:(o,k)=>o[k]??dummy});
function draw(mode,eleven=true){
  colours.clear();coords=[];count=0;
  drawStadium(ctx,false,true,eleven,mode);
  assert.equal(stack.length,0);assert.equal(ctx.globalAlpha,1);
  return {count,n:coords.length,colors:[...colours].filter(v=>typeof v==='string'),sample:coords.filter((_,i)=>i%739===0)};
}
const random=Math.random;
Math.random=()=>assert.fail('draw consumed simulation RNG');
try{
  const day=draw('day'),eve=draw('evening'),night=draw('night'),small=draw('day',false);
  assert.deepEqual(draw(),day);assert.deepEqual(draw('other'),day);
  assert.deepEqual(draw('evening'),eve);assert.deepEqual(draw('night'),night);
  assert.notDeepEqual(day,eve);assert.notDeepEqual(day,night);assert.notDeepEqual(eve,night);
  assert.deepEqual(draw('evening',false),small);assert.deepEqual(draw('night',false),small);
  assert.equal(roof.shade({x:g.left,y:g.mid},'evening'),1);
  assert.equal(roof.shade({x:g.right,y:g.mid},'evening'),0);
  assert.equal(roof.shade({x:500,y:g.mid},'evening'),0);
  for(const x of [g.left,500,g.right])for(const y of [g.top,g.mid,g.bottom]){
    for(const mode of ['day','evening','night']){
      const shade=roof.shade({x,y},mode);
      assert(shade>=0&&shade<=1);
      const cast=roof.cast({x,y},mode);
      if(mode==='day')assert.equal(cast,null);
      else assert(Number.isFinite(cast.x+cast.y)&&cast.y>0);
    }
  }
  globalThis.Path2D=class{};
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  function actor(lighting,px){
    ctx.canvas.dataset.lighting=lighting;coords=[];ink=[];
    const p={x:500,y:300,num:8,team:0,dx:1,dy:0,source:{x:400,y:g.mid}};
    drawFootballer(ctx,p,1,1,null,{eleven:true,pixelHeight:px});
    assert.equal(stack.length,0);assert.equal(ctx.globalAlpha,1);
    return coords.join(',');
  }
  for(const px of [9,21,48]){
    assert.equal(actor('day',px),actor('',px));
    assert.notEqual(actor('evening',px),actor('day',px));
    assert.notEqual(actor('night',px),actor('evening',px));
  }
  console.log('✓ Ground, roof mask, shadows, 5v5, colours, unknown setting, random stream and 3 player detail levels');
}finally{Math.random=random}
