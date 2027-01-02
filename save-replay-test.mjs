// Fire real shots at both keepers. Verify the replay's pose data independently
// of rasterisation and cover a save that itself ends the match.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['soccer','squad','five-ai','referee','ball-physics','impact',
  'ball-control','body-physics','net-physics','five','broadcast','match-replay'])
  await import('./'+name+'.js');
const F=Five,g=PitchScale,m=g.unit,step=1/120;
function fire(eleven,team,parry,late){
  const s=F.make(team===0,0,30,eleven?Object.values(Squad.lineup(team===0)):[],333);
  F.start(s);
  const from=s.teams[1-team].at(-1),keeper=s.teams[team][0],dir=team?-1:1;
  for(const p of s.players)Object.assign(p,{x:500+3*p.slot,y:200});
  const start=(team?g.right:g.left)+dir*(eleven?m*2:27);
  Object.assign(keeper,{x:start,y:g.mid,vx:0,vy:0});
  Object.assign(s.ball,{x:start+dir*(eleven?m*9:200),y:g.mid+(parry?1.6*m:0),z:parry?.65*m:0});
  if(late){s.half=2;s.clock=60;s.addedTime=2}
  s.owner=null;s.lastTouch=from;s.possession=1-team;s.kickoffTaker=null;
  s.flight={from,receiver:null,kind:'shot',vx:-dir*(eleven?m*19:460),vy:0,
    vz:parry?4.905*(9/19)*m:0,drag:0,elapsed:0,y:s.ball.y};
  const rec=MatchReplay.recorder(s);
  for(let n=0;n<240&&s.phase==='play';n++)F.advance(s,step,null,rec.tick);
  if(late)assert.equal(s.phase,'end');
  s.phase='end';
  return {s,rec,keeper};
}
let scene;
window.makeFiveField=()=>s=>{scene=s};
for(const team of [0,1])for(const eleven of [true,false])
for(const parry of eleven?[false,true]:[false])for(const late of [false,true]){
  const {s,rec,keeper}=fire(eleven,team,parry,late);
  const snapshot=()=>JSON.stringify([s.score,s.stats,s.goals,s.players,s.ball]);
  const before=snapshot();
  assert.deepEqual(s.score,[0,0]);
  assert.equal(s.stats[team].saves,1);assert.equal(rec.clips.size,0);
  assert.equal(rec.saves.length,1);
  const clip=rec.saves[0];
  assert.equal(clip.save.kind,parry?'parry':'save');
  assert.equal(clip.save.team,team);assert.equal(clip.save.num,keeper.num);
  assert.equal(clip.save.added,late?2:0);
  assert(late?clip.save.clock===60:clip.save.clock>0&&clip.save.clock<1);
  const hit=clip.frames.find(f=>f.at===clip.line);
  assert(hit&&clip.frames.at(-1).at<=clip.line+108);
  const replay=MatchReplay.player({},clip);
  const moment=replay.duration-2*(clip.frames.at(-1).at-clip.line)*step;
  const draw=t=>{
    replay.draw(t);
    assert.equal(scene.phase,'replay');
    assert(!scene.goals&&!scene.players.some(p=>p.celebrate));
    return JSON.stringify(scene);
  };
  const contact=draw(moment);
  const k=scene.players.find(p=>p.gk&&p.team===team);
  assert(k&&Math.hypot(scene.ball.x-hit.ball.x,scene.ball.y-hit.ball.y)<1e-5);
  if(parry)assert(k.parry&&scene.flight.kind==='loose');
  else assert(k.contact&&scene.owner===k);
  draw(replay.duration);draw(0);
  assert.equal(draw(moment),contact);
  replay.draw(moment,true);
  assert.deepEqual(scene.replay,{x:500,y:320,zoom:1});
  assert.equal(snapshot(),before);
}
// Several saves by one side do not displace the other side's best save.
// A late goal from a parried shot must reinstate the earlier highlight.
{
  const s=F.make(false,0,30,Object.values(Squad.lineup(false)),42);
  F.start(s);s.kickoffTaker=null;
  const rec=MatchReplay.recorder(s);
  function stop(team,dive,clock,deflection=false){
    const keeper=s.teams[team][0],from=s.teams[1-team][9];
    s.owner=null;s.flight={from,kind:'shot'};s.clock=clock;
    for(let i=0;i<500;i++)rec.tick();
    s.stats[team].saves++;keeper.dive=dive;
    s.owner=deflection?null:keeper;
    s.flight=deflection?{from,kind:'loose',parriedBy:keeper}:null;
    for(let i=0;i<137;i++)rec.tick();
  }
  stop(1,.75,4);stop(0,.2,10);stop(1,.2,14);
  assert.deepEqual(rec.saves.map(c=>c.save.clock),[4,10]);
  stop(1,.91,20);
  assert.deepEqual(rec.saves.map(c=>c.save.clock),[10,20]);
  stop(0,1,24,true);
  s.stats[0].saves--;s.phase='goal';s.scorer=1;s.goals.push({team:1});
  rec.tick();
  assert.deepEqual(rec.saves.map(c=>c.save.clock),[10,20]);
  assert.equal(rec.clips.size,1);
  for(const c of rec.saves){
    assert(c.frames.length<=236&&c.line-c.frames[0].at<=484);
    assert(c.frames.every(f=>f.at<=c.line+108));
  }
}
console.log('✓ Keeper highlights, catches and parries, no-score games, late whistle and revoked saves');
