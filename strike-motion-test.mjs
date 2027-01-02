// Measure the actual instep and plant at a projected XI shooting contact.
// Zoom and pan vary, so all distances below are local to the 67-unit body.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
globalThis.Path2D=class{};
for(const n of ['soccer','squad','match-roles','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','broadcast','players','five-field','match-replay'])await import('./'+n+'.js');
const F=Five,g=PitchScale,noop=()=>{},distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const bitmap=(w,h)=>({data:new Uint8Array(w*h*4)});
const ctx=new Proxy({getImageData:(x,y,w,h)=>bitmap(w,h),createImageData:bitmap,createLinearGradient:()=>({addColorStop:noop})},{get:(o,k)=>o[k]??noop});
const canvas={clientWidth:850,clientHeight:540,dataset:{},getContext:()=>ctx};
globalThis.document={createElement:()=>({getContext:()=>ctx})};
window.drawStadium=noop;
let shot,ball,slot;
const figure=window.drawFootballer;
window.drawFootballer=(c,p,t,k,b,pose)=>{
  if(p.team||p.slot!==slot)return;
  const boots=[];
  let path;
  const pen=new Proxy({
    beginPath(){path=[]},moveTo(x,y){path.push({x,y})},lineTo(x,y){path.push({x,y})},
    stroke(){
      for(const v of path)assert(Number.isFinite(v.x+v.y));
      if(this.strokeStyle==='#0c1830')boots.push(path);
    },
    createLinearGradient:()=>({addColorStop:noop})
  },{get:(o,key)=>o[key]??noop});
  figure(pen,p,t,k,b,{...pose,pixelHeight:24});
  assert.equal(boots.length,2);
  shot={boots,p,k,pose};
};
window.drawMatchBall=(c,x,y,a,r)=>{
  ball={x:(x-shot.p.x)/shot.k,y:(y-shot.p.y)/shot.k,r:r/shot.k};
};
function bootGap(boot){
  const [a,b]=boot,dx=b.x-a.x,dy=b.y-a.y;
  const t=Math.max(0,Math.min(1,((ball.x-a.x)*dx+(ball.y-a.y)*dy)/(dx*dx+dy*dy||1)));
  return distance(ball,{x:a.x+t*dx,y:a.y+t*dy});
}
for(const kid of [false,true])for(const side of [-1,1]){
  for(const [ahead,offset,height,angle=0] of [[.6,.12,0],[0,.94,0],[-.36,.44,1],
      [-.36,.44,1.06,-side*.74],[.42,.6,.5]]){
    const s=F.make(kid,0,30,Object.values(Squad.lineup(kid)),478);
    F.start(s);s.kickoffTaker=null;
    const p=s.user,draw=makeFiveField(canvas,kid),rec=MatchReplay.recorder(s);
    slot=p.slot;
    const dx=Math.cos(angle),dy=Math.sin(angle);
    Object.assign(s.ball,{x:g.right-10*g.unit,y:g.mid-Math.tan(angle)*10*g.unit,z:height*g.unit});
    Object.assign(p,{x:s.ball.x-(ahead*dx-side*offset*dy)*g.unit,
      y:s.ball.y-(side*offset*dx+ahead*dy)*g.unit,dx,dy});
    const input=['shoot',.88,{},null,g.mid];
    const kicking=side>0?1:0,standing=1-kicking;
    F.aim(s,...input);rec.tick();draw(s,1,false);
    const windup=shot;
    assert.equal(windup.pose.windup.side,side);
    if(!angle)assert(windup.boots[kicking][1].x<windup.boots[standing][1].x-8);
    assert(F.kick(s,...input));rec.tick();draw(s,1,false);
    const impact=shot;
    assert.equal(p.strike.side,windup.pose.windup.side);
    assert(bootGap(impact.boots[kicking])<ball.r+2.25,'boot meets the visible ball');
    assert(distance(windup.boots[standing][1],impact.boots[standing][1])<2);
    const released=structuredClone(impact.boots);
    // Advance the real ball and measure a smooth, separate follow-through.
    F.advance(s,1/120);rec.tick();draw(s,1+1/120,false);
    assert(distance(shot.boots[kicking][1],released[kicking][1])>.65);
    assert(bootGap(shot.boots[kicking])>ball.r);
    assert(distance(shot.boots[standing][1],released[standing][1])<.3);
    for(let i=0;i<30;i++)F.advance(s,1/120,null,rec.tick);
    assert.equal(p.kick,0);
    // Close the clip and seek between the wind-up and contact. Use a
    // different camera path so screen-space assumptions cannot pass.
    s.phase='goal';s.scorer=0;s.goals.push({team:0,num:p.num});rec.tick();
    const replay=MatchReplay.player(canvas,rec.clips.get(0));
    for(const at of [1,0,1]){
      replay.draw(2*at/120);
      const original=at?released:windup.boots;
      for(const i of [0,1])assert(distance(shot.boots[i][1],original[i][1])<.01);
    }
  }
}
console.log('✓ XI mirrored wind-ups, side-on contacts, volleys, planted boot, separation and replay seeks');
