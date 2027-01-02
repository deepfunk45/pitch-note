// Serialise two real formats without touching an on-disk browser profile.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const file of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','match-replay','match-notes'])await import('./'+file+'.js');
const M=MatchNotes;
assert.equal(M.valid({home:1,away:0,shots:2}),false);
let seen=0;
for(const kid of [true,false]){
  const members=Object.values(Squad.lineup(kid)),size=kid?5:11;
  const s=Five.make(kid,0,30,members.slice(0,size),2831);
  const replay=MatchReplay.recorder(s);
  Five.start(s);Five.setTempo(s,1.25);
  for(let i=0;i<6000&&s.phase!=='end';i++){
    if(s.phase==='half'){replay.tick();Five.start(s)}
    if(s.phase==='play'&&s.owner===s.user&&s.held>.81)Five.kick(s,Five.suggestion(s)?.kind||'pass',0);
    Five.advance(s,.04,null,replay.tick);
  }
  assert.equal(s.phase,'end');
  const row={size,home:s.score[0],away:s.score[1],shots:s.stats[0].shots,level:0,day:20000,
    note:M.capture(s,1,{lighting:2,renderer:1})};
  const raw=JSON.stringify(row);
  const loaded=JSON.parse(raw);
  assert(M.valid(loaded));assert(raw.length<7500);
  assert.equal(loaded.note.shots.length,s.shotLog.length);
  assert.equal(loaded.note.goals.length,s.goals.length);
  assert.equal(loaded.note.stats[1].completed,s.stats[1].completed);
  assert.equal(loaded.note.light,2);
  const recorded=loaded.note.shots.find(p=>p.route);
  assert(recorded?.route.ball.length);
  assert.equal(Number.isFinite(recorded.route.speed),size===11);
  for(const change of [{ball:[1]},{lead:[0,641]},{lead:['<',0]},{speed:'bad'},{added:-1},{clock:NaN}]){
    const broken=structuredClone(loaded);
    Object.assign(broken.note.shots.find(p=>p.route).route,change);
    assert(!M.valid(broken));
  }
  if(size===11){
    const shot=loaded.note.shots.find(p=>p.route?.arc);
    const arc=shot.route.arc;
    assert(arc.ms>0&&arc.cm.length===shot.route.ball.length/2+1);
    for(const bad of [{kind:'<svg>'},{cm:[1]},{ms:Infinity},{ms:-1},{cm:arc.cm.map(()=>-5)}]){
      shot.route.arc={...arc,...bad};
      assert(!M.valid(loaded));
    }
    delete shot.route.arc;assert(M.valid(loaded),'v89 routes need no heights');
    shot.route.arc=arc;
  }
  const legacy=structuredClone(loaded);
  for(const shot of legacy.note.shots)delete shot.route;
  assert(M.valid(legacy));
  const data=structuredClone(M.select(replay));
  const {clips,saves}=M.unpack(loaded,kid,data);
  assert(clips.size<=1&&saves.length<=1);
  assert.equal(clips.size,Math.min(1,replay.clips.size));
  assert.equal(saves.length,Math.min(1,replay.saves.length));
  for(const [i,clip] of clips){
    const original=replay.clips.get(i);
    assert.equal(clip.frames.length,original.frames.length);
    assert.deepEqual(clip.frames[0].data,original.frames[0].data);
    assert.equal(MatchReplay.timeline(clip).duration,MatchReplay.timeline(original).duration);
    assert.equal(clip.goal.clock,s.goals[i].clock);
  }
  const other=M.unpack(loaded,!kid,data);
  assert.equal(other.clips.size+other.saves.length,0);
  assert.equal(await M.save(kid,[loaded],replay),false);
  assert.equal(await M.read(kid,loaded),undefined);
  assert.equal(JSON.stringify(row),raw);
  const link=M.link(loaded,0,kid,()=>'<svg/>');
  assert(link.includes('data-recall="0"'));
  if(kid)assert.doesNotMatch(link,/\p{Script=Han}/u);
  for(const invalid of [{id:'bad"'},{goals:[{num:'<',team:1}]},{drill:0},{shots:[{x:800,y:0,team:4}]}]){
    const broken={...loaded,note:{...loaded.note,...invalid}};
    assert.equal(M.valid(broken),false);
    assert.equal(M.link(broken,0,kid,()=>''),'');
  }
  seen+=clips.size+saves.length;
}
assert(seen);
console.log('✓ Saved match notes, score isolation, 5v5 and XI, cloned highlights, missing storage and old records',seen);
