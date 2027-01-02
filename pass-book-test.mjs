// Normal commands and regulation steps. Compare with recording switched off.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five','pass-book'])
  await import('./'+n+'.js');
const F=Five,B=PassBook;
let checked=0,samples=0,lofts=0;
function match(xi,kid,seed,active,level){
  const s=F.make(kid,level,30,xi?Object.values(Squad.lineup(kid)):[],seed);
  const trace=active?B.attach(s):undefined;
  F.setTempo(s,1.25);F.start(s);
  assert.equal(B.markup(s,kid),'');
  const events=[];
  for(let i=0;i<5000&&s.phase!=='end';i++){
    if(s.phase==='half')F.start(s);
    if(s.phase==='play'&&s.owner===s.user&&s.held>.72){
      const cross=xi&&!s.kickoffTaker&&s.ball.x>710&&Math.abs(s.ball.y-344)>89;
      F.kick(s,cross?'loft':F.suggestion({...s,level:0})?.kind||'pass',cross?.77:0);
    }
    F.advance(s,[.02,.026,.033,.061,.015,.027][i%6],null,trace);
    if(active)for(const team of [0,1]){
      const list=B.entries(s,team);
      assert.equal(list.length,Math.min(32,s.stats[team].completed));
      if(list.length)assert(!list.at(-1).flight);
    }
    for(const event of s.events.splice(0))events.push([s.clock,s.half,event]);
  }
  assert.equal(s.phase,'end');
  if(active){
    for(const team of [0,1])for(const a of B.entries(s,team)){
      const info=B.describe(s,a,kid);
      assert.equal(a.team,team);assert.notEqual(a.from,a.to);
      assert(Number.isFinite(info.from)&&Number.isFinite(info.to));
      assert.equal(a.players[a.from].team,team);assert.equal(a.players[a.to].team,team);
      assert(a.duration>=0&&a.samples.length>=2&&a.samples.length<=61);
      assert.equal(a.samples.length,a.times.length);
      assert(a.times.every((x,i)=>!i||x>=a.times[i-1]));
      const start=a.samples[0],end=a.samples.at(-1);
      assert(Math.abs(start[0]/4-a.origin.x)<.13);
      assert(Math.abs(start[1]/4-a.origin.y)<.13);
      for(const snap of a.samples)assert.equal(snap.length,3+(xi?44:20));
      const index=a.to*2+3;
      assert(Math.hypot(end[index]-end[0],end[index+1]-end[1])<4*(xi?47:86));
      assert.equal(info.dist===null,!xi);
      const edge=xi?PitchScale.top:82;
      const [src,dst]=B.labels(a,edge);
      for(const [k,[x,y]] of src.pts.entries()){
        const [tx,ty]=dst.pts[k];
        for(const [xx,yy] of [[x,y],[tx,ty]]){
          assert(xx>81&&xx<919,'edge '+xx);
          assert(yy>=edge-1&&yy<=689-edge,'top '+yy);
        }
        assert(Math.abs(tx-x)>=72||Math.abs(ty-y)>=51,'overlapping labels');
      }
      checked++;samples+=a.samples.length;lofts+=Number(a.loft);
    }
    if(s.stats.some(t=>t.completed)){
      const page=B.markup(s,kid);
      assert.match(page,/data-pb-play/);
      assert(!page.includes('undefined')&&!page.includes('NaN'));
    }
    assert(!('passBook' in s));
  }else assert.equal(B.total(s),0);
  return {events,score:s.score,stats:s.stats,shots:s.shotLog,goals:s.goals};
}
for(const xi of [false,true])for(const kid of [true,false]){
  for(const level of kid?[0]:[0,1]){
    const seed=kid?82047:2831;
    assert.deepEqual(match(xi,kid,seed,true,level),match(xi,kid,seed,false,level));
  }
}
// New pass replaces the active sample. No path gets credited for an interception.
{
  const p={team:0,num:10,x:100,y:140},q={team:0,num:11,x:150,y:200},d={team:1,num:11,x:130,y:160};
  const s={players:[p,q,d],ball:{x:99,y:141},clock:5,seconds:30,half:1,addedTime:0,motionTime:1,phase:'play'};
  const tick=B.attach(s);
  s.flight={kind:'pass',from:p};B.release(s);tick();B.complete(s,d);assert.equal(B.total(s),0);
  for(let i=0;i<50;i++){
    s.motionTime+=.09;s.flight={kind:'pass',from:p};s.ball.x=97+i/10;B.release(s);
    s.motionTime+=.09;s.ball.x=143;tick();B.complete(s,q);
  }
  const rows=B.entries(s);
  assert.equal(rows.length,32);assert.equal(rows.at(-1).origin.x,101.9);
  q.num=3;p.x=600;
  assert.equal(rows[0].players[1].num,11);assert.equal(rows[0].samples[0][3],400);
}
assert(checked>50);console.log('✓',checked,'actual completions,',samples,'samples,',lofts,'lofted, playback data isolated from six matches');
