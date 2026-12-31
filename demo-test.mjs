// Verify the teaching sequence with the match engine, without reading or
// touching a profile. Run node demo-test.mjs or DEMO_LAYOUTS=300 node demo-test.mjs.
import assert from 'node:assert/strict';
globalThis.window={};
await import('./squad.js');
await import('./goalkeeping.js');
await import('./soccer.js');
await import('./demo.js');
const {Soccer:S,DrillDemo:D}=window;
const layouts=Number(process.env.DEMO_LAYOUTS||18);
assert(Number.isInteger(layouts)&&layouts>0);
let total=0;
for(let type=0;type<9;type++){
  const marks=new Set(),flips=new Set();
  for(const kid of [false,true])for(const live of [false,true])for(let rank=0;rank<4;rank++){
    for(let i=0;i<layouts;i++){
      const seed=(Math.imul(2654435761,i)+2831)>>>0;
      const original=S.make(type,seed,kid,rank,live);
      marks.add(original.mark);flips.add(original.flip);
      // Opening the demo mid-action must preserve the current game exactly.
      S.steer(original,1,0);
      S.advance(original,.125);
      const before=JSON.stringify(original);
      const demo=D.plan(original);
      assert.equal(JSON.stringify(original),before);
      assert(demo,JSON.stringify({type,seed,kid,rank,live}));
      assert.equal(demo.result,type===8?'won':'goal');
      assert(demo.steps.length>=1&&demo.steps.length<=4);
      for(const step of demo.steps){
        assert(step.frames>0&&step.frames<300);
        assert(step.label.length&&step.tip.length);
        if(kid)assert(!/[一-龯]/.test(step.label+step.tip));
        for(const p of [step.origin,step.target]){
          assert(p.x>0&&p.x<1000&&p.y>0&&p.y<640);
        }
      }
      total++;
    }
  }
  if(layouts>=18){assert.equal(marks.size,2);assert.equal(flips.size,2)}
}
console.log('✓ '+total+' guided examples across 9 drills, 2 age groups, both clocks and 4 ranks.');
