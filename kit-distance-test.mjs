// Measure the printed area across both kits in local shirt coordinates.
// Numbers should gain a little height at a distance, never cover a seam
// or turn into a new label. Player and collision scale stay independent.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
globalThis.Path2D=class{};
await import('./soccer.js');
await import('./players.js');
function inspect(team,num,pixelHeight,angle=0){
  const player=Object.freeze({team,num,x:0,y:0,dx:Math.sin(angle),dy:-Math.cos(angle)});
  const pose=Object.freeze({eleven:true,pixelHeight});
  let path,x=0,y=0,w=1,h=1;
  const feet=[],digits=[],stack=[],fills=[];
  const c=new Proxy({
    beginPath(){path=[]},moveTo(a,b){path.push([a,b])},lineTo(a,b){path.push([a,b])},
    stroke(){if(this.strokeStyle==='#0c1830')feet.push(path)},
    scale(a,b){w*=a;h*=b},
    translate(a,b){x+=a*w;y+=b*h},
    save(){stack.push([x,y,w,h])},restore(){[x,y,w,h]=stack.pop()},
    createLinearGradient(){assert.fail('unexpected distant gradient')},
    fill(shape){
      const color=this.fillStyle;
      if(!shape)return;
      if(color==='#ffffff'||color==='#11182e')digits.push({x,y,w,h,color});
      else fills.push(color);
    }
  },{get:(o,key)=>o[key]??(()=>{})});
  drawFootballer(c,player,0,1,null,pose);
  assert.equal(stack.length,0);
  assert.equal(feet.length,2);
  return {feet,digits,fills};
}
const luminance=color=>{
  const rgb=color.slice(1).match(/../g).map(s=>parseInt(s,16)/255)
    .map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];
};
for(const team of [0,1])for(const num of [1,9,10,28,99]){
  const first=inspect(team,num,22);
  assert.equal(first.digits.length,num<10?1:2);
  assert.deepEqual(first,inspect(team,num,33));
  for(const px of [7,12,13,17,21]){
    const q=inspect(team,num,px);
    assert.deepEqual(q.feet,first.feet);
    assert.equal(q.digits.length,0);
  }
  const a=luminance(first.digits[0].color),b=luminance(first.fills.at(-1));
  assert((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>8,'ink versus backing');
  const [one,two]=first.digits;
  assert(one.h*9>11.2&&one.h*9<13.2);
  assert(one.w>(num<10?1.2:1.03));
  if(two)assert(two.x>one.x+5*one.w);
  const turned=inspect(team,num,24,.8);
  assert(turned.digits[0].w<one.w);
  for(const angle of [Math.PI/2,Math.PI])assert.equal(inspect(team,num,24,angle).digits.length,0);
}
console.log('✓ XI distant ink contrast, print size, turning and unchanged boot contacts');
