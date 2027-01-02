// Trace projected joints and shading on the actual match draw path. No
// timestamps, mutable render caches or browser raster comparisons required.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
globalThis.Path2D=class{};
await import('./soccer.js');
await import('./players.js');

function render(actor,pose){
  let line,depth=0;
  const hands=[],toes=[],bootTrim=[],shade=[],ovals=[],transforms=[];
  const record=(...p)=>{for(const v of p)assert(Number.isFinite(v))};
  const c={
    save(){depth++},restore(){depth--},
    beginPath(){line=[]},moveTo(x,y){record(x,y);line.push({x,y})},
    lineTo(x,y){record(x,y);line.push({x,y})},
    stroke(){
      if(line.length===3)hands.push(line);
      if(this.strokeStyle==='#0c1830')toes.push(line[1]);
      else if(toes.length&&line[1]&&distance(line[1],toes.at(-1))<1e-6)bootTrim.push(this.strokeStyle);
    },
    fill(){if(this.fillStyle==='#0719256a')shade.push(...line)},
    ellipse(x,y,w,h){record(x,y,w,h);ovals.push({x,y,w,h,color:this.fillStyle})},
    createLinearGradient(...coords){record(...coords);return {addColorStop(){}}},
    rotate:record,translate:record,scale(x,y){record(x,y);transforms.push([x,y])},
    quadraticCurveTo:record,bezierCurveTo:record,arc:record,closePath(){},fillText(){}
  };
  const player=Object.freeze({x:0,y:0,dx:1,dy:0,num:3,team:0,...actor});
  drawFootballer(c,player,1,1,null,Object.freeze({eleven:true,pixelHeight:26,
    depth:.92,skew:.19,ballRadius:4,...pose}));
  assert.equal(depth,0);
  return {hands,toes,shade,bootTrim,ovals,transforms};
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
for(const team of [0,1])for(const side of [-1,1]){
  const dir=team?-1:1,base=60*side;
  const gk={team,gk:true,num:1,vx:0,vy:18*side};
  const shot=(x,dive,pixelHeight)=>render(gk,{dive,pixelHeight,ball:{x:x*dir,y:base-9,base}});
  // Once beaten, the keeper lands facing the field. He must not be pulled
  // backwards towards the net or leave his shadow at the old anchor.
  for(const size of [7,26,65]){
    const landed=shot(-100,1,size);
    assert.deepEqual(landed,shot(-210,1,size));
    assert(landed.shade.length>10);
    assert(landed.shade.some(p=>p.y*side>26));
    if(size===65)continue;
    assert.equal(landed.hands.length,2);
    const gloves=landed.hands.map(a=>a[2]);
    assert(gloves.some(p=>p.y*side>30&&p.x*dir>0));
    assert(distance(...gloves)>9);
    assert(gloves.every(p=>landed.shade.some(q=>distance(q,p)<10)));
    assert(landed.toes.every(p=>landed.shade.some(q=>distance(q,p)<11)));
  }
  // The torso turns through the dive without collapsing to zero length.
  for(let i=1;i<=20;i++){
    const k=i/20;
    for(const q of [shot(100*(1-k),k,26),shot(-100,k,26)]){
      const length=q.transforms[1][1]*22;
      assert(length>15&&length<26);
      for(const [shoulder,elbow,fist] of q.hands){
        assert(distance(shoulder,elbow)<16);
        assert(distance(elbow,fist)<18);
      }
    }
  }
}
const hair=new Set(),boots=new Set();
for(let num=1;num<=11;num++){
  const figure=render({num,speed:.82,step:.6},{});
  assert.deepEqual(figure,render({num,speed:.82,step:.6,slot:7},{}));
  hair.add(figure.ovals.at(-1).color);
  assert.equal(figure.bootTrim.length,2);
  boots.add(figure.bootTrim[0]);
}
assert(hair.size>=5&&boots.size>=4);
console.log('✓ Projected dive, grounded shadows, stable replay posture, connected limbs and individual kit details');
