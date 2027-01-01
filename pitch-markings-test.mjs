// Trace the painted markings rather than taking a screenshot of a particular camera.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['soccer','stadium','broadcast'])await import('./'+name+'.js');
const {unit:u,left,right,top,bottom,mid}=PitchScale;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} ≠ ${b}`);
const noop=()=>{},gradient=()=>({addColorStop:noop});
function trace(full,eleven){
  const paint=[],poles=[],stack=[];
  let t=[1,1,0,0],d=[];
  const at=(x,y)=>[t[0]*x+t[2],t[1]*y+t[3]];
  const c={
    createLinearGradient:gradient,createRadialGradient:gradient,fillRect:noop,fill:noop,
    save(){stack.push(t.slice())},restore(){t=stack.pop()},
    translate(x,y){t[2]+=t[0]*x;t[3]+=t[1]*y},scale(x,y){t[0]*=x;t[1]*=y},
    beginPath(){d=[]},closePath:noop,ellipse:noop,quadraticCurveTo:noop,
    moveTo(x,y){d.push(['M',...at(x,y)])},lineTo(x,y){d.push(['L',...at(x,y)])},
    arc(x,y,r,a,b){d.push(['A',...at(x,y),r,a,b])},
    stroke(){
      if(this.strokeStyle==='#f9fff3f5')paint.push({width:this.lineWidth,d});
      if(this.strokeStyle==='#fffdf3')poles.push(d);
    }
  };
  drawStadium(c,false,full,eleven);
  assert.equal(stack.length,0);
  return {paint,poles};
}
const {paint,poles}=trace(true,true);
close((right-left)/u,105);close((bottom-top)/u,68);
assert.equal(paint.length,3);
paint.forEach(p=>close(p.width/u,.12));
const [outline,...ends]=paint.map(p=>p.d);
assert.deepEqual(outline.slice(0,6),[
  ['M',left,top],['L',right,top],['L',right,bottom],['L',left,bottom],
  ['M',500,top],['L',500,bottom]
]);
const centre=outline.find(([cmd])=>cmd==='A');
close(centre[1],500);close(centre[2],mid);close(centre[3]/u,9.15);
for(const [i,end] of ends.entries()){
  const goal=i?left:right;
  for(const [offset,depth] of [[0,5.5],[4,16.5]]){
    const [a,b,c,d]=end.slice(offset,offset+4);
    close(a[1],goal);close(d[1],goal);
    close(Math.abs(b[1]-goal)/u,depth);
    close((c[2]-b[2])/u,7.32+depth*2);
  }
  const [penalty,...corners]=end.filter(([cmd])=>cmd==='A');
  close(Math.abs(goal-penalty[1])/u,11);close(penalty[2],mid);close(penalty[3]/u,9.15);
  for(const angle of penalty.slice(4))close(11-Math.cos(angle)*9.15,16.5);
  assert.equal(corners.length,2);
  corners.forEach((a,j)=>{
    close(a[1],goal);close(a[2],j?bottom:top);close(a[3]/u,1);
    close(a[5]-a[4],Math.PI/2);
  });
}
assert.equal(poles.length,4);
for(const [a,b] of poles){
  const project=([,x,y])=>Broadcast.project({x,y});
  const base=project(a),tip=project(b);
  close(base.x,tip.x);close((base.y-tip.y)/base.k/u,1.5);
}
for(const full of [false,true])assert.equal(trace(full,false).paint.length,0);
console.log('✓ Regulation markings, both penalty areas, arcs, corners and four projected 1.5 m flags.');
