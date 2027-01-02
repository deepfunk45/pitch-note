// Follow the shirt print through a change of camera distance. Tracing
// cached paths avoids relying on any specific font or canvas rasterizer.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
globalThis.Path2D=class{constructor(path){this.path=path}};
await import('./players.js');

function shirt(num,pixelHeight,{team=0,dx=0,dy=-1,eleven=true}={}){
  const glyphs=[],stack=[];
  let scale={x:1,y:1};
  const ctx=new Proxy({
    save(){stack.push(scale)},restore(){scale=stack.pop()},
    createLinearGradient(){return {addColorStop(){}}},
    fillText(){assert.fail('kit must not depend on text measurement')},
    scale(x,y){scale={x,y}},
    fill(shape){
      if(shape&&['#ffffff','#11182e'].includes(this.fillStyle))
        glyphs.push({shape,ink:this.fillStyle,...scale});
    }
  },{get:(obj,key)=>obj[key]??(()=>{})});
  drawFootballer(ctx,Object.freeze({num,team,x:0,y:0,dx,dy}),0,1,null,{eleven,pixelHeight});
  assert.equal(stack.length,0);
  return glyphs;
}
const figures=new Set();
for(let num=1;num<=99;num++){
  const near=shirt(num,54),far=shirt(num,26);
  assert.equal(near.length,num<10?1:2);
  assert.deepEqual(far,near);
  const other=shirt(num,54,{team:1,eleven:false});
  assert.notEqual(other[0].ink,near[0].ink);
  const front=shirt(num,54,{dy:1});
  for(const [i,g] of near.entries()){
    assert.equal(g.shape,far[i].shape);
    assert.equal(g.shape,other[i].shape);
    assert.equal(g.shape,front[i].shape);
    assert(front[i].y<g.y);
  }
  figures.add(near.map(g=>g.shape.path).join('/'));
}
assert.equal(figures.size,99);
assert(shirt(10,54,{dx:.7,dy:-.7})[0].x<shirt(10,54)[0].x);
assert.deepEqual(shirt(10,16),[]);
assert.deepEqual(shirt(10,54,{dx:1,dy:-.25}),[]);
console.log('✓ 99 unique kit numbers, camera continuity, shoulder turns and contrasting home/away prints');
