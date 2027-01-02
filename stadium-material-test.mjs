// Exercise the browser's generated-texture path, including geometry that a
// simple canvas stub skips. No external images or browser dependency needed.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['soccer','stadium','broadcast'])await import('./'+name+'.js');

function render(full,eleven){
  const layers=[],samples=[],grain=[],patterns=new Set();
  let sprites=0,paint=0;
  const ownerDocument={createElement(name){
    assert.equal(name,'canvas');
    const tile=canvas();
    layers.push(tile);return tile;
  }};
  function canvas(){
    const stack=[];
    const layer={width:0,height:0,ownerDocument,stack,getContext:()=>ctx};
    const number=(...args)=>assert(args.every(Number.isFinite));
    const gradient=(...args)=>{number(...args);return {addColorStop:t=>assert(t>=0&&t<=1)}};
    const ctx={
      canvas:layer,globalAlpha:1,scale:number,translate:number,setTransform:number,
      moveTo:number,lineTo:number,arc:number,ellipse:number,quadraticCurveTo:number,
      beginPath(){},closePath(){},fill(){},fillRect:number,
      save(){stack.push([this.globalAlpha,this.strokeStyle,this.lineWidth])},
      restore(){assert(stack.length);[this.globalAlpha,this.strokeStyle,this.lineWidth]=stack.pop()},
      createLinearGradient:gradient,createRadialGradient:gradient,
      stroke(){
        if(patterns.has(this.strokeStyle)){
          paint++;
          if(eleven)assert.equal(this.lineWidth,2*PitchScale.halfLine);
        }
      },
      createPattern(source,mode){
        assert(layers.includes(source));assert.equal(mode,'repeat');
        const pattern={source};patterns.add(pattern);return pattern;
      },
      createImageData(w,h){
        assert.equal(w,layer.width);assert.equal(h,layer.height);
        return {data:new Uint8ClampedArray(w*h*4)};
      },
      putImageData(image,x,y){assert.equal(x,0);assert.equal(y,0);grain.push(image.data)},
      drawImage(source,...args){
        assert(layers.includes(source));number(...args);
        assert(args.at(-2)>0&&args.at(-1)>0);
        if(args.length===8){
          const [x,y,w,h]=args;
          assert(x>=0&&y>=0&&w>0&&h>0);
          assert(x+w<=source.width&&y+h<=source.height,'supporter fits in atlas');
          if(++sprites%97===0)samples.push(args);
        }
      }
    };
    return layer;
  }
  const flat=canvas(),ctx=flat.getContext('2d');
  drawStadium(ctx,false,full,eleven);
  for(const layer of [flat,...layers])assert.equal(layer.stack.length,0);
  assert.equal(ctx.globalAlpha,1);
  assert(paint>=2&&sprites>1000,'grass on the lines and a populated stand');
  assert(layers.reduce((n,l)=>n+l.width*l.height,0)<1024**2,'less than 4 MiB of temporary RGBA art');
  assert.equal(grain.length,1);
  const pixels=grain[0];
  assert(pixels.some((v,i)=>i%4===3&&v>50),'texture contains highlights and cuts');
  return {pixels,samples,sprites};
}

const random=Math.random;
try{
  Math.random=()=>assert.fail('a repaint must never use the game random stream');
  const first=render(true,true);
  const small=render(true,false);
  render(false,false);
  assert(first.sprites>small.sprites,'XI includes the two goal-end stands');
  assert.deepEqual(render(true,true),first,'resizing or switching pitch must not shuffle the crowd or turf');
}finally{Math.random=random}
console.log('✓ Seeded stadium textures, material width, atlas crops and temporary memory on all pitches');
