// Measure the actual joints used at distant camera sizes, without a browser.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
globalThis.Path2D=class {};
await import('./soccer.js');
await import('./players.js');
const {bodyScale,height,ball,unit}=PitchScale;
const noop=()=>{};
function surface(){
  let path=[];
  return {
    lines:[],ovals:[],gradients:0,depth:0,
    save(){this.depth++},restore(){this.depth--},
    beginPath(){path=[]},moveTo(x,y){path.push([x,y])},lineTo(x,y){path.push([x,y])},
    stroke(){this.lines.push({color:this.strokeStyle,path})},
    ellipse(x,y,w,h){this.ovals.push({x,y,w,h})},
    createLinearGradient(){this.gradients++;return {addColorStop:noop}},
    translate:noop,scale:noop,rotate:noop,transform:noop,arc:noop,fill:noop,
    fillText:noop,closePath:noop,quadraticCurveTo:noop,bezierCurveTo:noop
  };
}
const base={team:0,num:9,x:0,y:0,dx:1,dy:0};
function render(p={},pose={},hit=null,scale=bodyScale){
  const c=surface();
  drawFootballer(c,{...base,...p},0,scale,hit,{eleven:true,pixelHeight:7,ballRadius:ball,...pose});
  assert.equal(c.depth,0);
  return c;
}
const wide=render();
const hair=wide.ovals.at(-1);
assert.ok(Math.abs((hair.h-hair.y)*bodyScale-height)<.25);
assert.equal(wide.gradients,0);
assert.ok(render({},{pixelHeight:48},null,bodyScale*3.4).gradients>0);
assert.ok(render({},{eleven:false}).gradients>0);
const c=surface();
drawMatchBall(c,0,0,0,ball);
assert.equal(c.ovals[0].w,ball);
assert.equal(c.ovals[0].h,ball);
const localRadius=ball/bodyScale;
for(let i=0;i<32;i++){
  const dx=Math.cos(i*Math.PI/16),dy=Math.sin(i*Math.PI/16);
  const target=m=>({x:m*dx*unit,y:m*dy*unit});
  const dist=(x,y,b)=>Math.hypot(x-b.x/bodyScale,y-b.y/bodyScale);
  for(const metres of [1.16,1.74]){
    const contact=target(metres);
    const save=render({gk:true},{},contact);
    const gloves=save.ovals.filter(o=>o.w===2.7);
    assert.equal(gloves.length,2);
    assert.ok(gloves.some(g=>dist(g.x,g.y,contact)<=localRadius+2.7));
  }
  for(const step of [-Math.PI/2,Math.PI/2]){
    const b=target(.49),p={dx,dy,step,speed:1};
    const foot=render(p,{ball:b}).lines.filter(l=>l.color==='#0c1830');
    assert.equal(foot.length,2);
    assert.ok(foot.some(l=>dist(...l.path[1],b)<localRadius+3));
    const sprint=render(p,{ball:target(1.14)});
    for(const l of sprint.lines.filter(l=>l.color==='#0c1830')){
      assert.ok(Math.hypot(...l.path[1])<34);
    }
  }
}
console.log('✓ Full-pitch body and ball scale, two detail levels, 64 footfalls and 64 saves.');
