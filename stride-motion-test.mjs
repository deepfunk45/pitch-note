// The real projected boots, hands and head, independent of CSS resolution.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
globalThis.Path2D=class{};
for(const n of ['soccer','squad','match-roles','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','broadcast','match-replay','players'])await import('./'+n+'.js');
const F=Five,dt=1/120,noop=()=>{};
function joints(p,pose={}){
  const boots=[],arms=[];
  let path,head;
  const c=new Proxy({
    beginPath(){path=[]},moveTo(x,y){path.push({x,y})},lineTo(x,y){path.push({x,y})},
    stroke(){
      for(const q of path)assert(Number.isFinite(q.x+q.y));
      if(this.strokeStyle==='#0c1830')boots.push(path[1]);
      if(path.length===3)arms.push(path);
    },
    ellipse(x,y,w,h){if(w===4.16&&h===4.92)head={x,y}},
    createLinearGradient:()=>({addColorStop:noop})
  },{get:(o,k)=>o[k]??noop});
  drawFootballer(c,Object.freeze({team:0,num:9,x:0,y:0,dx:1,dy:0,...p}),1,1,null,
    {eleven:true,skew:.14,depth:.93,pixelHeight:25,...pose});
  assert.equal(boots.length,2);assert.equal(arms.length,2);assert(head);
  return {boots,arms,head};
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const runner={vx:31,speed:.52,step:1.6};
const jog=joints(runner),push=joints({...runner,ax:9}),stop=joints({...runner,ax:-12});
assert(push.head.x>jog.head.x+6&&stop.head.x<jog.head.x-5,'lean changes at the same speed');
assert(stop.head.y>jog.head.y+2,'absorb the stop through bent knees');
assert.deepEqual(stop.boots[1],push.boots[1],'lean must not pull the support boot forward');
const bend=ay=>joints({...runner,vy:31,vx:0,dx:0,dy:1,ax:ay});
assert(bend(9).head.x>bend(-9).head.x+9,'lean across the planted leg into a cut');
const range=(speed,metric)=>{
  const values=Array.from({length:64},(_,i)=>metric(joints({vx:30,speed,step:i*Math.PI/32})));
  return Math.max(...values)-Math.min(...values);
};
for(const metric of [q=>q.arms[1][2].x,q=>q.boots[1].y])
  assert(range(1,metric)>range(.4,metric)+7,'sprint pumps the arms and lifts the heels');
for(const [actor,pose] of [[{kick:.8},{}],[{}, {receive:.4}],[{gk:true},{}],[{speed:.3},{watch:1.5,marking:5}]]){
  const p={...runner,...actor};
  assert.deepEqual(joints(p,pose),joints({...p,ax:8,ay:-6,leftPlant:.1},pose));
}

for(const kid of [false,true]){
  const s=F.make(kid,0,30,Object.values(Squad.lineup(kid)),333);
  F.start(s);s.kickoffTaker=null;
  const p=s.user,rec=MatchReplay.recorder(s),samples=[];
  s.dash=true;F.direction(s,1,0);
  let planted,step,checks=0;
  for(let frame=0;frame<164;frame++){
    if(frame===141)F.direction(s,0,0);
    if(frame)F.advance(s,dt);
    rec.tick();samples.push({...p});
    const cycle=p.step/Math.PI+.5,half=Math.floor(cycle);
    if(half!==step){step=half;planted=null}
    if(cycle-half>(half===0?.8:.46))continue;
    const toe=joints(p).boots[half%2];
    const world={x:toe.x+p.x/PitchScale.bodyScale,y:toe.y+p.y*.93/PitchScale.bodyScale};
    planted??=world;
    assert(dist(world,planted)<.001,'planted toe during push-off and braking');
    checks++;
  }
  assert(checks>78&&samples[40].ax>8&&samples[160].ax<-9);
  assert(s.players.some(q=>Math.abs(q.ay)>1));
  // End the clip here and seek across both acceleration and braking.
  s.owner=null;s.phase='goal';s.scorer=0;s.goals.push({team:0});rec.tick();
  let scene;
  window.makeFiveField=()=>q=>{scene=q};
  const playback=MatchReplay.player({},rec.clips.get(0));
  for(const frame of [40,160,84,0,160,40]){
    playback.draw((frame+Math.max(0,frame-44))*dt);
    const actor=scene.players[s.players.indexOf(p)];
    for(const key of ['ax','ay','leftPlant','rightPlant'])
      assert(Math.abs(actor[key]-samples[frame][key])<.00001);
    const current=joints(actor),live=joints(samples[frame]);
    assert(dist(current.head,live.head)<.001&&dist(current.boots[1],live.boots[1])<.001);
  }
  s.phase='half';F.start(s);
  for(const q of s.players)if(!q.gk)
    assert.deepEqual([q.ax,q.ay,q.leftPlant,q.rightPlant,q.stepSpeed],[0,0,0,0,0]);
}
console.log('✓ XI launch, jogging, sprint, brake, lateral lean, planted toe through speed changes and replay seeking');
