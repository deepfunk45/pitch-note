// Trace the same projected joints that the XI renderer sends to Canvas.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
globalThis.Path2D=class{};
for(const name of ['soccer','ball-control','players'])await import('./'+name+'.js');
const noop=()=>{},surface=methods=>new Proxy(methods,{get:(o,k)=>o[k]??noop});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const {unit,ball:radius,bodyScale:k}=PitchScale;
const base={x:0,y:0,dx:1,dy:0,num:9,team:0};
function draw(actor,pose={}){
  let path,head;
  const boots=[],arms=[],knees=[];
  const pen=surface({
    beginPath(){path=[]},
    moveTo(x,y){path.push({x,y})},lineTo(x,y){path.push({x,y})},
    stroke(){
      if(this.strokeStyle==='#0c1830')boots.push(path);
      if(this.lineWidth===5.8)knees.push(path[1]);
      if(path.length===3)arms.push(path);
    },
    ellipse(x,y,w,h){if(w===4.16&&h===4.92)head={x,y}}
  });
  drawFootballer(pen,Object.freeze({...base,...actor}),1,k,null,
    Object.freeze({eleven:true,pixelHeight:25,ballRadius:radius,depth:.93,skew:.13,...pose}));
  assert.equal(boots.length,2);assert.equal(arms.length,2);assert.equal(knees.length,2);assert(head);
  return {boots,arms,knees,head};
}

// Sprinting elbows stay below the shoulder line with some allowance
// for the oblique projection. Passing through full extension must not
// produce a discontinuity in the trajectory of either knee.
for(const speed of [.65,1])for(let a=0;a<12;a++){
  const dx=Math.cos(a*Math.PI/6),dy=Math.sin(a*Math.PI/6);
  let previous,older;
  for(let i=0;i<=64;i++){
    const frame=draw({dx,dy,vx:60*dx*speed,vy:60*dy*speed,speed,step:i*Math.PI/32});
    for(const [shoulder,elbow] of frame.arms){
      assert(elbow.y>shoulder.y-1.5,'elbow folding over the shoulder');
      assert(distance(shoulder,elbow)<14,'upper arm stretched');
    }
    if(older)for(const [j,knee] of frame.knees.entries()){
      const a=older[j],b=previous[j];
      assert(distance(knee,{x:2*b.x-a.x,y:2*b.y-a.y})<2,'knee snapped straight');
    }
    older=previous;previous=frame.knees;
  }
}

// Exercise both directions of play and both touchlines. Use the actual
// first-touch path, including the deceleration of an incoming pass.
for(const team of [0,1])for(const skew of [-.2,.2])for(let i=0;i<16;i++){
  const watch=i*Math.PI/8,x=Math.cos(watch),y=Math.sin(watch),depth=skew<0?.78:1.04;
  const actor={...base,team,dx:team?-1:1,step:.2,vx:0,vy:0,
    touchX:x*1.01*unit,touchY:y*1.01*unit,touchZ:0};
  const s={eleven:true,ball:{x:actor.touchX,y:actor.touchY,z:0,vx:-12*x*unit,vy:-12*y*unit}};
  BallControl.acquire(s,actor,null,false);
  const pose={watch,skew,depth};
  const sample=trap=>{
    const b=s.ball,base=depth*b.y;
    const ball=Object.freeze({x:b.x+skew*b.y,y:base-b.z-radius,base});
    const frame=draw(actor,{...pose,trap,ball});
    const target={x:ball.x/k,y:ball.y/k};
    assert(frame.boots.flat().some(q=>distance(q,target)<radius/k+3),'first touch missed');
    return frame;
  };
  const ready=draw(actor,{...pose,receive:1}),touch=sample(1);
  for(const [j,boot] of ready.boots.entries())
    assert(distance(boot[1],touch.boots[j][1])<7,'changed receiving foot on contact');
  BallControl.carry(s,actor,.055);
  const cushioned=sample(.75);
  assert.notDeepEqual(cushioned.boots,touch.boots);
  assert.deepEqual(draw(actor,{...pose,receive:1}),ready,'replay seek changed the approach');

  // A cross may come from either side of the outgoing header. Keep
  // contact through a frozen frame, even after a different pose.
  const strike=Object.freeze({kind:'shoot',side:y<0?-1:1,x:.41*x,y:.41*y,height:1.51});
  const ball={x:unit*(strike.x+skew*strike.y)/k,y:(unit*(depth*strike.y-strike.height)-radius)/k};
  const hit=()=>draw({...actor,kick:1,strike},pose);
  const header=hit();
  assert(distance(header.head,ball)<radius/k+4.8,'head missed the incoming cross');
  draw({...actor,kick:.4,strike},pose);
  assert.deepEqual(hit(),header);
}

// Keep the receiving foot when a forward turns away from a pass just
// after impact. The ball and the athlete's orientation are independent.
for(const team of [0,1]){
  const sign=team?-1:1,touchX=-sign*unit;
  const ball={x:touchX,y:-radius,base:0};
  let previous;
  for(let i=0;i<=16;i++){
    const angle=sign*(.48-.06*i);
    const actor={team,touchX,touchY:0,dx:sign*Math.cos(angle),dy:Math.sin(angle)};
    const {boots}=draw(actor,{ball,trap:1-i*.02,watch:team?0:Math.PI});
    if(previous)for(let j=0;j<2;j++)
      assert(distance(boots[j][1],previous[j][1])<2,'changed feet while cushioning');
    previous=boots;
  }
}

// Near figures reuse only the shaded materials. A repeated pose must
// use the same cells, and a context without a sheet must still draw.
let sheets=0,gradients=0;
const finish=()=>{gradients++;return {addColorStop:noop}};
const doc={createElement(){
  sheets++;
  const canvas={getContext:()=>surface({canvas,createLinearGradient:finish})};
  return canvas;
}};
function materials(actor,cache=true){
  const cells=[];
  const c=surface({canvas:cache?{ownerDocument:doc}:null,createLinearGradient:finish,
    drawImage(sheet,x,y,w,h){
      assert(x>0&&y>0&&x+w<sheet.width&&y+h<sheet.height);
      cells.push([x,y,w,h]);
    }});
  drawFootballer(c,{...base,num:8,...actor},1,1,null,{eleven:true,pixelHeight:78});
  return cells;
}
const first=materials({});
assert(first.length&&gradients>0);
assert.notDeepEqual(first,materials({team:1}));
const warm=gradients;
assert.deepEqual(first,materials({}));
assert.equal(gradients,warm);
assert(sheets<=2);
assert.equal(materials({},false).length,0);
assert(gradients>warm);
console.log('✓ Running joints, cushioned receptions, directed headers, repeatable poses and kit cache fallback');
