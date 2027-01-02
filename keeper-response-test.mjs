// Ordinary XI shots. Compare the rendered glove surface with both the
// recorded point of impact and the moving ball after the same time step.
import assert from 'node:assert/strict';
import samples from './rig-samples.cjs';
import measure from './rig-measure.cjs';
const {point,d}=measure,batch=PlayerRig.create(),radius=PitchScale.ball/PitchScale.unit;
function read({p,t,contact,pose,ball},pixelHeight=216){
  batch.begin();
  const a=batch.add(p,t,contact,{...pose,pixelHeight});
  const {vertices:v,vertexCount:n}=batch.end();
  const visible=point(ball),hit=p.parry;
  const origin=hit&&point({x:p.x+hit.x,y:p.y+hit.y,z:hit.z});
  let floor=Infinity,gap=Infinity,original=Infinity;
  for(let j=0;j<9*n;j+=9){
    const x=v[j],y=v[j+1],z=v[j+2];
    floor=Math.min(floor,y);
    gap=Math.min(gap,(x-visible.x)**2+(y-visible.y)**2+(z-visible.z)**2);
    if(origin)original=Math.min(original,(x-origin.x)**2+(y-origin.y)**2+(z-origin.z)**2);
  }
  const arms=a.arms.map(q=>[q.shoulder,q.elbow,q.wrist,q.hand]);
  const points=[a.head.o,a.hip,...arms.flat(),...a.legs.map(q=>q.knee)];
  return {floor,gap:Math.sqrt(gap)-radius,original:Math.sqrt(original)-radius,
    arms,points:points.map(p=>({...p}))};
}
let contacts=0,seeks=0,worst=0,anchor=0,step=0,drift=0;
for(const team of [0,1])for(const [offset,h] of [[1.6,.65],[-1.65,1.8],[.5,.65],[0,0]]){
  const {kind,frames,hit,replay}=samples.keeper(offset,h,team);
  assert.equal(kind,Math.abs(offset)>1?'parry':'catch');
  const live=[];
  for(let i=hit-22;i<=hit+54;i++){
    const sample=read(frames[i],48),prev=live[i-1];
    assert(sample.floor>=-.0001,'ground clearance');
    if(prev)for(const [j,p] of sample.points.entries())step=Math.max(step,d(p,prev.points[j]));
    live[i]=sample;
  }
  if(kind==='parry'){
    assert(live[hit].floor>.04,'push off into a diving save');
    assert(live[hit+38].floor<.022,'brace against the turf');
  }
  for(const px of [48,216]){
    const q=read(frames[hit],px);
    worst=Math.max(worst,Math.abs(q.gap));
    if(kind==='parry')anchor=Math.max(anchor,Math.abs(q.original));
    for(const [shoulder,elbow,wrist,hand] of q.arms){
      assert(Math.abs(d(shoulder,elbow)-.303)<.016,'upper arm length');
      assert(Math.abs(d(elbow,wrist)-.267)<.016,'forearm length');
      assert(d(shoulder,hand)<.70,'glove reach');
      const alignment=(d(elbow,hand)**2-d(elbow,wrist)**2-d(wrist,hand)**2)/
        (2*d(elbow,wrist)*d(wrist,hand));
      assert(alignment>.38,'wrists stay aligned with forearms');
    }
    contacts++;
  }
  const play=replay(),seen=new Map();
  for(const at of [hit,hit+12,hit-2,hit+12,hit]){
    const {points}=read(play(at),48);
    if(at===hit)for(const [j,p] of points.entries())drift=Math.max(drift,d(p,live[at].points[j]));
    if(seen.has(at))assert.deepEqual(points,seen.get(at));
    seen.set(at,points);seeks++;
  }
}
console.log('XI save contact, arm reach, landing and reverse seeks',{contacts,seeks,worst,anchor,step,drift});
assert(worst<.013&&anchor<.013&&step<.20&&drift<.001);
