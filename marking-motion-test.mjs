// Trace the actual distant kit. Coordinates are in body units before the
// camera transform, using the same local pitch derivatives as Broadcast.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
globalThis.Path2D=class{};
await import('./soccer.js');
await import('./players.js');
const noop=()=>{};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function draw(actor,pose,t=1){
  const boots=[],arms=[],ovals=[];
  let path,depth=0;
  const ctx=new Proxy({
    save(){depth++},restore(){depth--},
    beginPath(){path=[]},
    moveTo(x,y){path.push({x,y})},lineTo(x,y){path.push({x,y})},
    stroke(){
      if(this.strokeStyle==='#0c1830')boots.push(path);
      if(path.length===3)arms.push(path);
      for(const q of path)assert(Number.isFinite(q.x+q.y));
    },
    ellipse(x,y,w,h){ovals.push({x,y,w,h})},
    createLinearGradient:()=>({addColorStop:noop})
  },{get:(o,k)=>o[k]??noop});
  drawFootballer(ctx,Object.freeze({team:0,num:4,x:0,y:0,dx:1,dy:0,...actor}),t,1,null,
    Object.freeze({eleven:true,pixelHeight:27,skew:.14,depth:.94,...pose}));
  assert.equal(depth,0);
  return {boots,arms,head:ovals.find(p=>p.w===4.16),ovals};
}

// Near the ball the chest stays square, including when both feet are
// moving back towards goal. Each planted toe stays put for its stance.
for(const team of [0,1])for(const speed of [.21,.35])for(const side of [-1,1]){
  const sign=team?-1:1,watch=team?Math.PI:0;
  for(const [dx,dy] of [[-sign,0],[0,1],[0,-1],[-.8*sign,.6]]){
    const actor={team,dx,dy,vx:dx*speed,vy:dy*speed,speed};
    const pose={watch,marking:6};
    let planted;
    for(let i=0;i<=12;i++){
      const phase=i*.06,step=Math.PI*(1-side*.5+phase)/2;
      const {boots}=draw({...actor,step},pose);
      assert.equal(boots.length,2);
      const [ankle,toe]=boots[side*sign>0?1:0];
      assert((toe.x-ankle.x)*sign>3,'retreat facing the opponent');
      const travel=phase*(.72+1.28*speed)*67/1.78/2;
      const world={x:toe.x+travel*(dx+.14*dy),y:toe.y+travel*.94*dy};
      planted??=world;
      assert(dist(world,planted)<.01,'the pivot boot must not slide');
    }
    const dash={...actor,speed:.95,step:.45};
    assert.deepEqual(draw(dash,pose),draw(dash,{watch}),'turn into the recovery sprint');
  }
}
const still=draw({},{watch:0}),low=draw({},{watch:0,marking:4});
assert(low.head.y>still.head.y+3);
assert(dist(...low.boots.map(b=>b[1]))>dist(...still.boots.map(b=>b[1]))+2);
assert.deepEqual(draw({},{watch:0,marking:35}),still);

// Crossing the angle wrap should not swap shoulders mid-retreat.
for(const speed of [.28,.53,.69]){
  const actor={vx:speed,speed,step:.32};
  const left=draw(actor,{watch:Math.PI-.0001,marking:7});
  const right=draw(actor,{watch:-Math.PI+.0001,marking:7});
  assert(dist(left.head,right.head)<.01);
  for(const [i,boot] of left.boots.entries())assert(dist(boot[1],right.boots[i][1])<.01);
}

// Check the lane with the head only, then return to the running line.
const run={dx:0,dy:1,vx:0,vy:1,speed:.8,step:0};
const first=draw(run,{watch:0}),next=draw({...run,step:2*Math.PI},{watch:0});
assert(next.head.x>first.head.x+.5);
for(const key of ['boots','arms'])for(const [i,limb] of first[key].entries())
  for(const [j,joint] of limb.entries())assert(dist(joint,next[key][i][j])<.01);
assert.deepEqual(first,draw(run,{watch:0}),'seeking back restores the exact glance');
for(const actor of [{gk:true},{kick:.5},{recover:.2},{tackle:.17},{throwIn:true}])
  assert.deepEqual(draw(actor,{watch:1,marking:3}),draw(actor,{watch:1}));
for(const extra of [{ball:{x:3,y:0}},{receive:.5},{reaction:.8},{eleven:false}])
  assert.deepEqual(draw({},{watch:1,marking:3,...extra}),draw({},{watch:1,...extra}));
console.log('✓ XI marking, planted shuffles and backpedals, recovery sprints and repeatable shoulder checks');
