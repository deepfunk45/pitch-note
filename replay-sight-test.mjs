// Put the save exactly behind the default near post, then reverse the field.
// This tests the real recorder and both lenses without depending on AI choices.
import assert from 'node:assert/strict';
import {cameraFor} from './replay-sight-grid.mjs';
const g=PitchScale,m=g.unit;
for(const team of [0,1])for(const flank of [-1,1]){
  const s=Five.make(false,1,30,Object.values(Squad.lineup(false)),2831);
  Five.start(s);
  const keeper=s.teams[1-team][0],from=s.teams[team].at(-1);
  const x=500+(team?-1:1)*m*(52.5-3.3*(3.72+1)/(10.3-3.72)),y=g.mid-flank*m;
  Object.assign(keeper,{x,y});
  s.kickoffTaker=null;s.owner=null;s.flight={kind:'shot',from};
  const rec=MatchReplay.recorder(s);
  for(let frame=-170;frame<=65;frame++){
    Object.assign(s.ball,{x:x+(team?-1:1)*m*Math.min(frame/6,0),y,z:.81*m});
    if(!frame){s.owner=keeper;s.flight=null;s.stats[1-team].saves++}
    rec.tick();
  }
  s.phase='end';rec.tick();
  const clip=rec.saves[0],original=JSON.stringify(clip);
  let scale;
  for(const height of [640,1080]){
    const view=cameraFor(clip,height);
    const start=view(-82),hit=view(0);
    assert(hit.replay.photo&&hit.replay.keeper.weight===1);
    assert(!hit.ballPost&&!hit.bodyPost&&!hit.lost&&!hit.out);
    if(scale)assert(hit.hit.k>scale);
    scale=hit.hit.k;
    for(const frame of [28,-16,-84,19,-1,0]){
      const shot=view(frame);
      assert.deepEqual(shot.replay.photo,start.replay.photo);
      assert(shot.eye.every((e,i)=>Math.abs(e-start.eye[i])<.001));
    }
    assert.equal(view(0,'track').replay.photo,undefined);
    assert.deepEqual(view(0,'goal',true).replay,{x:500,y:320,zoom:1});
    assert.deepEqual(view(0),hit);
  }
  assert.equal(JSON.stringify(clip),original);
}
console.log('✓ goal camera, both posts, seek, portrait and reduced motion');
