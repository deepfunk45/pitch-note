// The winger can play a real outside pass and get back inside for a return.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit;
function setup(kid,side,plan=0){
  const s=F.make(kid,0,30,Object.values(Squad.lineup(kid)),556);
  F.start(s);F.setPlan(s,plan);F.setTempo(s,1.25);
  const team=s.teams[0],wing=team[side<0?8:10],back=team[side<0?1:4],far=team[side<0?4:1];
  return {s,team,wing,back,far};
}
for(const side of [-1,1])for(const kid of [false,true])for(const plan of F.plans){
  const {s,wing,back,far}=setup(kid,side,plan);
  const wait=done=>{
    for(let i=0;i<300&&!done()&&!s.possession&&s.phase==='play';i++)F.advance(s,1/60);
    assert(done());
  };
  assert(F.kick(s,'pass',.28,{},wing));
  F.advance(s,.35);
  assert(s.flight?.receiver===wing&&s.overlap?.runner===back,'start while the pass travels');
  wait(()=>s.owner===wing&&back.x>wing.x+2.5*m);
  const outside=()=>side*(back.y-wing.y)/m;
  assert(outside()>3.5&&far.x<wing.x&&!Referee.isOffside(s,wing,back));
  // Pick the fullback and the winger with stick direction alone.
  assert(F.kick(s,kid?'through':'pass',.36,{x:.5,y:side}));
  assert(s.flight.receiver===back);
  wait(()=>s.owner===back);
  F.advance(s,.72);
  assert(s.overlap?.runner===wing&&outside()>7&&!Referee.isOffside(s,back,wing));
  assert(F.kick(s,'pass',.36,{x:0,y:-side}));
  wait(()=>s.owner===wing);
  assert.equal(s.stats[0].completed,3);
}

for(const side of [-1,1]){
  const {s,team,wing,back,far}=setup(false,side);
  const point=(depth,width)=>({x:P.right-depth*m,y:P.mid+side*width*m});
  const read=()=>{FiveAI.mark(s);return s.overlap};
  Object.assign(s,{owner:wing,user:wing,kickoffTaker:null});
  Object.assign(wing,point(29.6,22));Object.assign(back,point(32,27));
  Object.assign(s.ball,point(29,22));BallControl.acquire(s,wing,null,true);
  for(const q of s.teams[1].slice(1))Object.assign(q,point(6+q.slot,2*q.slot-12));
  const [short,normal,long]=[1,0,2].map(plan=>{
    F.setPlan(s,plan);assert(read()?.runner===back);
    const t=FiveAI.target(s,back);
    assert(t.x>s.ball.x&&side*(t.y-s.ball.y)>4*m);
    for(const i of [9,side<0?10:8,6,7])assert.deepEqual(FiveAI.target(s,team[i]),s.wideRuns.runs[i]);
    return t;
  });
  assert(short.x<normal.x&&normal.x<long.x&&short.speed<normal.speed&&normal.speed<long.speed);
  // No overlap with no cover, no open channel, or no touchline space.
  const marker=s.teams[1][4];
  for(const [p,d,w] of [[far,23,-12],[team[3],20,4],[marker,22,29],[s.ball,28,31]]){
    const {x,y}=p;
    Object.assign(p,point(d,w));assert(!read());
    Object.assign(p,{x,y});assert(read()?.runner===back);
  }
  s.setPiece={kind:'corner'};assert(!read());s.setPiece=null;
  s.possession=1;s.owner=marker;assert(!read());s.possession=0;s.owner=wing;
  // A defender following the inside return makes the winger come short.
  assert(read()?.runner===back);
  Object.assign(s,{owner:back,user:back,previousPass:wing});
  Object.assign(s.ball,point(26,30));
  const free=read().target;
  Object.assign(marker,{x:free.x,y:free.y});
  assert(read().target.x<free.x-3*m);
  Object.assign(s,{owner:wing,user:wing,previousPass:null});
  Object.assign(s.ball,point(29,22));
  // Even in a counter, a high line overrides the fullback's long run.
  for(const q of s.teams[1].slice(1))Object.assign(q,point(25+q.slot*1.5,2*q.slot-12));
  assert(read()?.runner===back);
  assert(FiveAI.target(s,back).x<Referee.offsideLine(s,0)-m);
  for(let i=0;i<180;i++){
    F.advance(s,1/60);
    assert(s.owner===wing&&!Referee.isOffside(s,wing,back));
  }
  assert(back.x>wing.x);
}
console.log('✓ XI fullback overlaps, directed returns, formation cover, lane checks and offside restraint');
