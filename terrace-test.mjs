// The two detail levels share vertices, sector extents and a draw per
// contiguous range. No WebGL implementation or screen is required.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
await import('./stand-model.js');
const noop=()=>{};
const ctx=new Proxy({createLinearGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]||noop});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const {groups,texture}=StandModel.create();
assert.equal(texture.width*texture.height,2048*1024);
let total=0,near=0,distant=0,boxes=0;
const poses=new Set();
for(const g of groups){
  const v=g.vertices;
  assert(v.length/12<65536,'all sector indices fit in 16 bits');
  near+=g.indices.length/3;
  distant+=(g.coarse||g.indices).length/3;
  total+=v.byteLength+2*(g.indices.length+(g.coarse?.length||0));
  if(!g.bays)continue;
  assert(g.coarse instanceof Uint16Array);
  assert(g.coarse.length<g.indices.length);
  let n=0,k=g.indices.length;
  for(const bay of g.bays){
    boxes++;
    assert.equal(bay.start,n);assert.equal(bay.coarseStart,k);
    const used=new Set(g.indices.subarray(bay.start,bay.end));
    for(const index of used){
      const p=index*12,kind=v[p+11],arm=kind>=1.5&&kind<2,cloth=kind>=2&&kind<3;
      const head=kind>=1&&kind<1.5,dx=cloth?.80:arm?.28:head?.08:0;
      const top=arm?.89:cloth?.37:head?.41:0;
      if(arm)poses.add(Math.floor((kind-1.5)*8));
      assert(v[p]-dx>=bay.x0&&v[p]+dx<=bay.x1,'horizontal culling bounds');
      assert(v[p+1]-(cloth?.40:.027)>=bay.y0&&v[p+1]+top<=bay.y1,'vertical culling bounds');
      assert(v[p+2]-dx>=bay.z0&&v[p+2]+dx<=bay.z1,'depth culling bounds');
    }
    for(let j=k-g.indices.length;j<bay.coarseEnd-g.indices.length;j+=3){
      const a=g.coarse[j],b=g.coarse[j+1],c=g.coarse[j+2];
      assert(used.has(a)&&used.has(b)&&used.has(c),'no simplified triangle crosses a sector boundary');
      const p=a*12,q=b*12,r=c*12;
      const dx=v[q]-v[p],dy=v[q+1]-v[p+1],dz=v[q+2]-v[p+2];
      const ux=v[r]-v[p],uy=v[r+1]-v[p+1],uz=v[r+2]-v[p+2];
      assert((dy*uz-dz*uy)*v[p+3]+(dz*ux-dx*uz)*v[p+4]+(dx*uy-dy*ux)*v[p+5]>1e-8,'winding');
    }
    n=bay.end;k=bay.coarseEnd;
    assert(n%3===0&&k%3===0);
  }
  assert.equal(n,g.indices.length);assert.equal(k,n+g.coarse.length);
}
assert.deepEqual([...poses].sort(),[0,1,2,3]);
assert(distant<.72*near&&total<5*1024*1024);
console.log('✓ Four supporter poses, two detail levels, animated culling bounds and compressed indices',
  {near,distant,boxes,bytes:total});
