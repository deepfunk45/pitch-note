// Match time and replay time diverge for the last second before the stop.
// Check seeking against actual captures, including five-a-side and a rebound.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const f of ['soccer','squad','match-roles','five-ai','referee','ball-physics','impact',
  'ball-control','body-physics','net-physics','five','match-replay','replay-desk'])await import('./'+f+'.js');
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' differs from '+b);
let saves=0,goals=0,shots=0,steps=0,origins=0;
for(const eleven of [true,false])for(const kid of [false,true]){
  const s=Five.make(kid,0,30,eleven?Object.values(Squad.lineup(kid)):[],2831);
  const r=MatchReplay.recorder(s);
  Five.start(s);Five.setTempo(s,1.25);
  const original=[];
  for(let i=0;s.phase!=='end'&&i<5000;i++){
    if(s.phase==='half')Five.start(s);
    if(s.owner===s.user&&s.held>.81)Five.kick(s,Five.suggestion(s)?.kind||'pass',0);
    Five.advance(s,[.02,.045,.03,.08][i%4],null,()=>{
      if(s.shotLog.length>original.length)original.push({...s.shotLog.at(-1),speed:s.lastShotKmh});
      r.tick();
    });
  }
  assert.equal(s.phase,'end');
  const captures=[...r.clips.values(),...r.saves];
  assert(captures.length);
  const snapshot=JSON.stringify([s.stats,s.score,s.shotLog,s.goals]);
  for(const [i,clip] of r.clips){
    const score=[0,0];
    for(const g of s.goals.slice(0,i+1))score[g.team]++;
    assert.deepEqual(clip.score,score);
    assert.deepEqual(clip.goal,s.goals[i]);
    assert.notEqual(clip.goal,s.goals[i]);
  }
  for(const clip of captures){
    assert.notEqual(clip.score,s.score);
    const info=ReplayDesk.analyse(clip),{marks,time,shot}=info;
    const kind=clip.save?'save':'goal';
    if(clip.save)saves++;else goals++;
    assert.equal(marks[0].t,0);
    assert.equal(marks.at(-1).type,kind);
    near(time.tick(marks.at(-1).t),clip.line);
    assert(time.duration>0&&time.when(time.last)===time.duration);
    near(time.tick(-10),time.first);near(time.tick(9999),time.last);
    for(const f of clip.frames){
      assert.equal(time.tick(time.when(f.at)),f.at);steps++;
      if(!f.release)continue;
      const a=f.release;
      const source=original.find(b=>b.x===a.x&&b.y===a.y&&b.team===a.team&&b.num===a.num);
      assert(source,'shot must belong to this match');
      assert.equal(a.speed,eleven?source.speed:undefined);
      origins++;
    }
    for(let n=1;n<marks.length;n++)assert(marks[n].t>marks[n-1].t);
    if(!shot)continue;
    shots++;
    if(eleven){
      assert(shot.speed>0&&Number.isFinite(shot.speed));
      assert.equal(info.distance,Math.round(PitchScale.goalDistance(shot,shot.team)));
    }else{
      assert.equal(info.distance,null);
      assert.equal(shot.speed,undefined);
    }
    if(marks.length===3){
      const strike=clip.frames.find(f=>f.release===shot);
      assert.equal(marks[1].type,'shot');
      near(time.tick(marks[1].t),strike.at);
      near(info.trace[0].t,marks[1].t);
    }
  }
  assert.equal(JSON.stringify([s.stats,s.score,s.shotLog,s.goals]),snapshot);
}
assert(saves&&goals&&shots&&origins);
for(const team of [0,1]){
  const dir=team?-1:1,line=840;
  const at=(t,depth,lateral=0)=>({at:t,owner:-1,ball:{
    x:(team?85:915)-dir*depth*PitchScale.unit,y:344+dir*lateral*PitchScale.unit}});
  const frames=[at(360,27),at(696,20,2),at(720,17,1),at(765,12),at(840,0),at(900,-1)];
  const clip={line,frames,eleven:true,team};
  frames[1].release={...frames[1].ball,team,num:8,speed:74};
  const v=ReplayDesk.analyse(clip);
  near(v.trace[0].x,2);near(v.trace[0].y,20);
  near(v.impact.y,0);near(v.impact.t,5);
  near(v.time.when(720),3);near(v.time.when(780),4);near(v.time.duration,6);
  frames[3].flight='loose';
  assert.equal(ReplayDesk.analyse(clip).shot.num,8);
  frames[3].owner=0;
  assert.equal(ReplayDesk.analyse(clip).shot,null,'possession cancels previous shot');
  frames[3].owner=-1;frames[3].flight='pass';
  assert.equal(ReplayDesk.analyse(clip).distance,null);
  assert.deepEqual(ReplayDesk.analyse(clip).marks.map(m=>m.type),['start','goal']);
  frames[3].release={...frames[3].ball,team,num:11,speed:56};
  const next=ReplayDesk.analyse(clip);
  assert.equal(next.shot.num,11);
  near(next.time.tick(next.marks[1].t),765);
}
console.log('✓ XI and five replay timelines, measured shots, possession, deflection and both directions',
  {goals,saves,shots,steps,origins});
