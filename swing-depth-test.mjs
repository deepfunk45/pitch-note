// Project both boots, arms and the actual shadow path of the XI sprint.
// Compare in unscaled body units so a zoom cannot hide a missing limb.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
globalThis.Path2D=class{};
await import('./soccer.js');
await import('./players.js');

function frame(dx,dy,step,{pixelHeight=25,depth=.92,skew=0,team=0}={}){
  const boots=[],socks=[],hands=[];
  let path,hip,casts,gradients=0;
  const c=new Proxy({
    beginPath(){path=[]},moveTo(x,y){path.push({x,y})},lineTo(x,y){path.push({x,y})},
    translate(x,y){if(x||y)hip??={x,y}},
    stroke(){
      if(this.strokeStyle==='#0c1830')boots.push(path[1]);
      if(this.lineWidth===3.47)socks.push(this.strokeStyle);
      if(path.length===3)hands.push(path[2]);
    },
    createLinearGradient(){gradients++;return {addColorStop(){}}},
    fill(){if(this.fillStyle==='#07192552')casts=path}
  },{get:(o,k)=>o[k]??(()=>{})});
  const p=Object.freeze({x:0,y:0,num:9,team,speed:1,step,dx,dy,vx:dx*40,vy:dy*40});
  drawFootballer(c,p,1,1,null,{eleven:true,pixelHeight,depth,skew});
  for(const a of [...boots,...hands,...casts])assert(Number.isFinite(a.x+a.y));
  return {boots,socks,hands,hip,casts,gradients};
}

for(const dy of [-1,1]){
  let raised=0,farthest=0;
  for(let i=0;i<240;i++){
    const step=Math.PI*i/120;
    const {boots,hip,socks,casts,gradients}=frame(0,dy,step);
    assert.equal(gradients,0);
    assert.equal(boots.length,2);
    assert.equal(socks[0],socks[1],'no light switch through a head-on turn');
    for(const toe of boots){
      if(toe.y-hip.y<3)raised++;
      farthest=Math.max(farthest,Math.abs(toe.x-hip.x));
    }
    if(i%30===0){
      const close=frame(0,dy,step,{pixelHeight:54});
      assert(close.gradients>0);
      assert.deepEqual(casts,close.casts,'identical shadow when the detail level changes');
    }
  }
  assert(raised<(dy<0?8:106),'swing past the shorts instead of vanishing behind the shirt');
  assert(farthest>5.8&&farthest<8,'a small outward heel arc');
}

// The raised heel follows the shin. Changing the turf projection must
// only move the grounded boot. Neither change may alter the next replay.
for(const dy of [-1,1])for(const i of [0,1]){
  const step=Math.PI*(.54+i);
  const a=frame(0,dy,step),b=frame(0,dy,step,{depth:.79,skew:.18});
  assert.deepEqual(a.boots[i],b.boots[i]);
  assert.notDeepEqual(a.boots[1-i],b.boots[1-i]);
  assert.deepEqual(a,frame(0,dy,step));
}

for(const team of [0,1])for(const dx of [-1,1]){
  const {socks}=frame(dx,0,0,{team});
  const lightness=color=>color.slice(1).match(/../g).reduce((v,s)=>v+parseInt(s,16),0);
  assert(lightness(socks[1])>lightness(socks[0]),'contrast between overlapping shins');
}
console.log('✓ XI heel recovery, shadow continuity, planted and airborne perspective, far-side kit shading');
