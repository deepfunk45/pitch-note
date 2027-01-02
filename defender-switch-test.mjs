// Both a tap and the switch button should survive the next reception.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+n+'.js');
const F=Five,m=PitchScale.unit;
function game(kid,level,tempo){
  const s=F.make(kid,level,30,Object.values(Squad.lineup(kid)),193);
  F.setTempo(s,tempo);F.start(s);
  assert.equal(F.nextDefender(s),null);
  s.phase='half';s.clock=30;F.start(s);
  return s;
}
function arrival(s){
  for(let i=0;i<450&&s.flight;i++)F.advance(s,1/(120*s.tempo));
  assert.equal(s.owner.team,1);
  assert.equal(s.stats[1].completed,1);
}
let count=0;
for(const kid of [false,true])for(const level of [0,1,2])for(const tempo of F.tempos){
  for(const method of ['auto','tap','switch']){
    const s=game(kid,level,tempo);
    F.advance(s,.36);
    const f=s.flight,p=s.user;
    assert.equal(f.kind,'pass');
    const next=F.nextDefender(s);
    assert(!next.team&&!next.gk&&next!==p);
    if(method==='switch'){
      F.change(s);assert.equal(s.user,next);
    }
    if(method==='tap'){
      F.select(s,s.teams[0][1]);
      F.run(s,420,320);
    }
    const chosen=s.user;
    arrival(s);
    if(method==='auto'){
      const dist=q=>Math.hypot(q.x-s.owner.x,q.y-s.owner.y);
      assert.equal(s.user,s.teams[0].slice(1).sort((a,b)=>dist(a)-dist(b))[0]);
    }else{
      assert.equal(s.user,chosen);
      if(method==='tap')assert.deepEqual(s.target,{x:420,y:320});
      // The choice does not disable automatic selection on later passes.
      for(let i=0;i<600&&s.owner&&s.possession===1;i++)F.advance(s,1/(120*s.tempo));
      assert.equal(s.flight?.markedBy,undefined);
    }
    count++;
  }
}
{
  const s=game(false,0,1),team=s.teams[0];
  s.kickoffTaker=null;
  Object.assign(s.ball,{x:400,y:340});
  for(const q of team)Object.assign(q,{x:95,y:130,vx:0,vy:0});
  const [p,a,b,c]=team.slice(1);
  s.user=p;
  Object.assign(p,{x:400,y:340});
  Object.assign(a,{x:400,y:340+4*m});
  Object.assign(b,{x:400,y:340-4*m});
  Object.assign(c,{x:400-12*m,y:340});
  F.direction(s,0,1);assert.equal(F.nextDefender(s),a);
  F.direction(s,0,-1);assert.equal(F.nextDefender(s),b);
  F.direction(s,0,0);F.change(s);F.change(s);
  assert.notEqual(s.user,p,'rapid switch should move on to a third player');
  // Lead a pass into the path of the player moving back to cover.
  s.user=p;s.switchChoice=null;
  s.flight={kind:'pass',range:20*m,travel:2*m,vx:-16*m,vy:0};s.owner=null;
  assert.equal(F.nextDefender(s),c);
}
console.log('✓ Defender selection, lead, manual override and return to automatic switching',count);

// Sample at the same instants with a different number of UI frames.
// A second change in under 200ms while the user stays on the same player
// is usually unreadable. Allow a sudden change on a clean break.
let changes=0,rapid=0;
function track(level,i,hz){
  const s=F.make(false,level,30,Object.values(Squad.lineup(false)),Math.imul(2654435761,i)+2831);
  F.setTempo(s,1.25);F.start(s);s.phase='half';s.clock=30;F.start(s);
  const samples=[];
  let prev,prior,since=-hz;
  for(let step=0;step<20*hz&&s.phase==='play'&&s.possession===1&&!s.setPiece;step++){
    const q=F.nextDefender(s);
    assert(q!==s.user&&q.team===0&&!q.gk);
    if(step%(hz/30)===0)samples.push([s.user.slot,q.slot]);
    if(prev===s.user&&q!==prior){
      if(hz===60){changes++;if(step-since<12)rapid++}
      since=step;
    }
    if(prev!==s.user)since=-hz;
    prev=s.user;prior=q;F.advance(s,1/hz);
  }
  return samples;
}
for(const level of [0,1,2])for(let i=0;i<8;i++){
  const frames=track(level,i,60);
  if(i===0){
    assert.deepEqual(track(level,i,30),frames);
    assert.deepEqual(track(level,i,120),frames);
  }
}
console.log('✓ Next defender at 30/60/120Hz, 24 opening sequences',{changes,rapid});
assert(changes>40&&rapid<changes*.09);
