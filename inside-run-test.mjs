// A moving midfielder feeding the nine frees an inside run for a winger.
// Check both sides with actual pass releases and the live offside line.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five'])await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit;
function build(side,{level=1,plan=0,v=3,kind='pass',mark=false,restart=false,drill=false}={}){
  const s=F.make(false,level,30,Object.values(Squad.lineup(false)),351);
  F.start(s);s.kickoffTaker=null;F.setPlan(s,plan);
  const [home,away]=s.teams;
  const nine=home[9],sender=home[side<0?6:7],wing=home[side<0?8:10],far=home[side<0?10:8];
  const point=(d,y)=>({x:P.right-d*m,y:P.mid+side*y*m});
  for(const p of home.slice(1))Object.assign(p,point(55+p.slot,-26+4*p.slot));
  for(const p of away.slice(1))Object.assign(p,point(50+p.slot,-24+4*p.slot));
  Object.assign(away[0],point(2,0));Object.assign(away[3],point(15,-4));
  if(mark)Object.assign(away[2],point(16,8));
  Object.assign(sender,point(42,12),{vx:v*m});
  Object.assign(s.ball,point(41.4,12));
  Object.assign(nine,point(30,0));Object.assign(wing,point(32,24));Object.assign(far,point(32,-24));
  s.owner=s.user=sender;
  if(restart)s.setPiece={kind:'freeKick',team:0};
  if(drill)s.drill='through';
  F.aim(s,kind,0,{},nine);
  const target=[s.aim.x,s.aim.y];
  assert(F.kick(s,kind,0,{},nine));
  FiveAI.mark(s);
  assert(s.flight.receiver===nine);
  assert.deepEqual([s.flight.x,s.flight.y],target);
  return {s,home,away,sender,wing,nine,far,point};
}
for(const side of [-1,1]){
  const {s,wing,far,nine,away,point}=build(side);
  assert(s.insideRun?.runner===wing);
  const t=FiveAI.target(s,wing);
  assert(t.x>wing.x&&t.x<Referee.offsideLine(s,0)-m);
  assert(Math.abs(t.y-P.mid)<10*m);
  assert(Math.abs(FiveAI.target(s,far).y-P.mid)>17*m);
  Object.assign(away[3],point(20,-4));
  const end=s.insideRun.until;
  FiveAI.mark(s);assert(s.insideRun.until===end);
  assert(FiveAI.target(s,wing).x<=t.x-4*m,'track the line');
  const start=wing.x;
  for(let n=0;n<240&&s.flight;n++)F.advance(s,1/120);
  assert(s.owner===nine);
  assert(wing.x>start+m&&Math.abs(wing.y-P.mid)<22*m);
  F.advance(s,.5);
  assert(!Referee.isOffside(s,nine,wing));
  assert(F.kick(s,'pass',.35,{},wing));
  F.advance(s,1/120);assert(!s.insideRun);
  for(let n=0;n<340&&s.flight;n++)F.advance(s,1/120);
  assert(s.owner===wing);
  const expiry=build(side).s;
  expiry.motionTime=expiry.insideRun.until+.01;
  expiry.flight.elapsed=.2;
  FiveAI.mark(expiry);assert(!expiry.insideRun,'do not renew a run mid-flight');
  const turnover=build(side).s;
  turnover.owner=turnover.teams[1][2];turnover.possession=1;turnover.flight=null;
  FiveAI.mark(turnover);assert(!turnover.insideRun,'recover on a turnover');
  for(const options of [{level:0},{level:2},{plan:1},{plan:2},{v:0},{kind:'loft'},
      {kind:'through'},{mark:true},{restart:true},{drill:true}]){
    assert(!build(side,options).s.insideRun,JSON.stringify(options));
  }
}
console.log('✓ XI inside runs for a moving midfielder, onside checks, both flanks and live returns');
