// Arm the goal camera on a ball near either corner, then reverse seek.
// The uprights must frame a keeper two metres off the goal line instead
// of hiding their torso. No access to a live match or the next frame.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const file of ['soccer','broadcast','world-camera'])await import('./'+file+'.js');
const P=PitchScale,m=P.unit;
const base=Broadcast.makeLens(true,false,false,{dataset:{}});
const q=MatchLens3D.create();
let cases=0;
for(const attack of [-1,1])for(const flank of [-1,1]){
  const x=attack*P.length/2,w=(P.halfGoal+P.postR)/m;
  const draw=(infield,side,height)=>{
    const ball={x:500+(x-attack*infield)*m,y:P.mid+side*m,z:height*m};
    const replay={x:500,y:320,zoom:4,cx:ball.x,cy:ball.y,cz:ball.z,angle:'net',attack,flank};
    const state={eleven:true,ball,replay};
    base.move(state,4,false);q.adjust(base,state,false);
    return [...q.lens,...q.eye];
  };
  for(const lateral of [-3.3,0,3.3])for(const high of [0,2]){
    const shot=draw(0,lateral,high);
    draw(21,-10,3);
    assert.deepEqual(draw(0,lateral,high),shot);
    for(const side of [-1,1]){
      for(const height of [0,2.5]){
        const p=q.world(x,height,w*side);
        assert(p.x>8&&p.x<992&&p.y>8&&p.y<632,'upright clipped');
      }
    }
    for(const metres of [1.5,2,3,4.5])for(const drift of [-1,0,1]){
      const g=q.world(x-attack*metres,1,drift);
      const left=q.world(x,1,-w),right=q.world(x,1,w);
      const margin=g.k*m*.32+Math.max(left.k,right.k)*P.postR;
      assert(g.x>Math.min(left.x,right.x)+margin&&g.x<Math.max(left.x,right.x)-margin,'keeper behind post');
    }
    cases++;
  }
}
console.log('✓ Both uprights, keeper clearance and deterministic goal replay',cases);
