// Drive real matches with irregular paint times. A clip can be scrubbed out
// of order, including after a reset to the centre spot or the next half.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const file of ['soccer','squad','match-roles','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','broadcast','five-field','match-replay'])await import('./'+file+'.js');
const F=Five;
const noop=()=>{};
const ctx=new Proxy({
  getImageData:(x,y,w,h)=>({data:new Uint8Array(w*h*4)}),
  createImageData:(w,h)=>({data:new Uint8Array(w*h*4)}),
  createLinearGradient:()=>({addColorStop:noop})
},{get:(obj,k)=>obj[k]??noop});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
let ball,actors=[],received=false,hitNet=false;
window.drawStadium=noop;
window.drawFootballer=(c,p,t,k,hit,gesture)=>{
  assert(Number.isFinite(p.x+p.y+p.step+p.speed+p.dx+p.dy+k));
  if(gesture.receive>0)received=true;
  actors.push([p.x,p.y,p.num,p.kick,p.dive,gesture.reaction,gesture.receive,gesture.load]);
};
window.drawMatchBall=(c,x,y,a,r)=>{
  assert(x>=0&&x<=1000&&y>=0&&y<=640&&r>0,'keep the ball in frame');
  ball=[x,y,a,r];
};
const surface={clientWidth:700,clientHeight:448,dataset:{},getContext:()=>ctx};
const make=(xi,kid=false)=>F.make(kid,0,30,xi?Object.values(Squad.lineup(kid)):[],2831);
let clips=0;
for(const xi of [true,false])for(const kid of [false,true]){
  const game=make(xi,kid),control=make(xi,kid);
  const r=MatchReplay.recorder(game);
  for(const s of [game,control]){
    F.start(s);F.setTempo(s,1.25);
    for(let i=0;s.phase!=='end'&&i<5000;i++){
      if(s.phase==='half')F.start(s);
      if(s.owner===s.user&&s.held>.81)F.kick(s,F.suggestion(s)?.kind||'pass',0);
      F.advance(s,[.02,.045,.03,.08][i%4],null,s===game?r.tick:null);
    }
    assert.equal(s.phase,'end');
  }
  assert.deepEqual(game.score,control.score);
  assert.deepEqual(game.goals,control.goals);
  assert.deepEqual(game.stats,control.stats);
  assert.equal(game.random(),control.random());
  assert.equal(r.clips.size,Math.min(game.goals.length,8));
  const frozen=JSON.stringify([game.goals,game.stats,game.players,game.ball]);
  for(const [i,clip] of r.clips){
    clips++;
    assert.equal(clip.team,game.goals[i].team);
    assert(clip.frames.length>2&&clip.frames.length<=236);
    const line=clip.frames.find(f=>f.at===clip.line);
    assert(line);
    const hit=clip.frames.find(f=>f.waves);
    if(hit){
      hitNet=true;
      assert(xi&&hit.at>clip.line);
      assert.notEqual(hit.waves,clip.frames.at(-1).waves);
    }
    assert(clip.team?line.ball.x<85:line.ball.x>915);
    assert.equal(clip.frames.at(-1).at-clip.line,108);
    assert(clip.line-clip.frames[0].at<=484);
    const replay=MatchReplay.player(surface,clip);
    assert(replay.duration>0&&replay.duration<=6.85);
    function view(t,fixed=false){
      ball=null;actors=[];replay.draw(t,fixed);
      assert(ball);return JSON.stringify({ball,actors});
    }
    const shot=view(replay.duration-2.15);
    const goal=view(replay.duration);
    assert.notEqual(shot,goal);
    replay.resize();view(-1);
    assert.equal(view(replay.duration-2.15),shot);
    assert.equal(view(1000),goal);
    view(replay.duration,true);
    const pt=Broadcast.project(clip.frames.at(-1).ball);
    assert(Math.abs(pt.x-ball[0])<.01,'reduced motion uses a fixed camera');
    for(let n=0;n<=45;n++)view(n/45*replay.duration);
  }
  assert.equal(JSON.stringify([game.goals,game.stats,game.players,game.ball]),frozen);
}
assert(clips>=3);
assert(received&&hitNet,'real clips show the receiving stance and net impact');
// Freeze one windup, a strike, then roof contact on an odd simulation
// tick. Scrubbing from a stretched net must leave earlier frames taut.
{
  const s=make(true),r=MatchReplay.recorder(s);
  F.start(s);s.kickoffTaker=null;
  s.aim={power:.64};r.tick();
  s.aim=null;s.owner=null;s.phase='goal';s.scorer=0;s.goals.push({team:0});
  s.net={ripple:0};r.tick();
  s.net.waves=new Float32Array(16);
  s.net.waves.set([.36,.5,.006,8],4);r.tick();
  s.net.waves[6]=.014;r.tick();
  s.net.waves.fill(0);
  const original=window.makeFiveField;
  let scene;
  window.makeFiveField=()=>s=>{scene=s};
  const replay=MatchReplay.player(surface,r.clips.get(0));
  window.makeFiveField=original;
  replay.draw(5/120);
  assert.equal(scene.net.waves[7],8);
  assert(Math.abs(scene.net.waves[6]-.01)<1e-6);
  replay.draw(3/120);assert.equal(scene.net.waves,undefined);
  replay.draw(0);assert.equal(scene.aim.power,.64);assert.equal(scene.owner,scene.user);
}
// Intentionally extreme number of goals: retain recent highlights only.
{
  const s=make(true),r=MatchReplay.recorder(s);
  for(let n=0;n<13;n++){
    s.kickoffTaker=null;s.phase='play';r.tick();
    s.phase='goal';s.scorer=n%2;s.goals.push({team:s.scorer});r.tick();
    if(n%2){s.phase='restart';r.tick()} // also exercise immediate kick-off
  }
  assert.deepEqual([...r.clips.keys()],[5,6,7,8,9,10,11,12]);
}
console.log('✓ '+clips+' goal replays with identical match results, bounded history, scrubbing, resize and fixed camera');
