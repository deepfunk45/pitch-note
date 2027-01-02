// Validate the native, renderer-independent stadium buffers without GL.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
await import('./stand-model.js');

function build(){
  let stack=0;
  const letters=[];
  const numbers=(...args)=>assert(args.every(Number.isFinite));
  const context={
    fillRect:numbers,ellipse:numbers,translate:numbers,rect:numbers,moveTo:numbers,lineTo:numbers,
    beginPath(){},closePath(){},fill(){},stroke(){},clip(){},
    save(){stack++},restore(){assert(stack>0);stack--},
    fillText(text,...args){letters.push(text);numbers(...args)},
    createLinearGradient(...args){numbers(...args);return {addColorStop(t){assert(t>=0&&t<=1)}}}
  };
  const atlas={getContext(type,opts){assert.equal(type,'2d');assert.equal(opts.alpha,false);return context}};
  globalThis.document={createElement(tag){assert.equal(tag,'canvas');return atlas}};
  const {texture,groups}=StandModel.create();
  assert.equal(texture,atlas);assert.equal(stack,0);
  assert(texture.width>0&&texture.height>0&&Math.max(texture.width,texture.height)<=2048);
  assert.deepEqual([...new Set(letters)],['PITCH NOTE']);
  return groups;
}

const original=Math.random;
try{
  Math.random=()=>assert.fail('Building stands must not consume match randomness');
  const groups=build();
  assert.deepEqual(groups,build(),'Same stadium after a device reset or orientation change');
  assert.deepEqual(groups.map(g=>g.side).sort(),['all','far','left','near','right']);
  let bytes=0,triangles=0;
  for(const {side,vertices:v,indices:I} of groups){
    assert(v instanceof Float32Array&&v.length%12===0&&v.every(Number.isFinite));
    assert(I instanceof Uint32Array&&I.length%3===0&&I.every(i=>i*12<v.length));
    bytes+=v.byteLength+I.byteLength;
    triangles+=I.length/3;
    const kinds=new Set();
    for(let i=0;i<v.length;i+=12){
      const x=v[i],y=v[i+1],z=v[i+2];
      assert(Math.abs(x)>52.5||Math.abs(z)>34,'Stand intrudes onto the playing field');
      if(side==='far')assert(z<0);
      if(side==='near')assert(z>0);
      if(side==='left')assert(x<0);
      if(side==='right')assert(x>0);
      if(side==='all')assert(y<1,'Camera-safe group must stay below eye level');
      assert(Math.abs(Math.hypot(v[i+3],v[i+4],v[i+5])-1)<1e-4,'Unit normals');
      for(let j=6;j<11;j++)assert(v[i+j]>=0&&v[i+j]<=1,'Colour or UV outside [0,1]');
      const kind=v[i+11];
      assert(kind>=0&&kind<=3);kinds.add(Math.floor(kind));
    }
    assert.deepEqual([...kinds].sort(),side==='all'?[0,3]:[0,1,2,3]);
    for(let j=0;j<I.length;j+=3){
      const a=I[j]*12,b=I[j+1]*12,c=I[j+2]*12;
      assert(Math.floor(v[a+11])===Math.floor(v[b+11])&&Math.floor(v[a+11])===Math.floor(v[c+11]));
      const dx=v[b]-v[a],dy=v[b+1]-v[a+1],dz=v[b+2]-v[a+2];
      const ux=v[c]-v[a],uy=v[c+1]-v[a+1],uz=v[c+2]-v[a+2];
      const nx=dy*uz-dz*uy,ny=dz*ux-dx*uz,nz=dx*uy-dy*ux;
      assert(nx*v[a+3]+ny*v[a+4]+nz*v[a+5]>1e-8,'Zero-area or reversed face');
    }
  }
  assert(bytes<8*1024*1024,'Stand vertex and index buffers stay under 8 MiB');
  console.log('✓ Stand sectors, atlas, deterministic rebuild, motion ranges, normals and winding',triangles,'triangles,',bytes,'bytes');
}finally{Math.random=original}
