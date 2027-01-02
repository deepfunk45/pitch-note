import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit,forward={x:1,y:0};
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} differs from ${b}`);
function fixture(level=1,kid=false,side=1){
  const s=F.make(kid,level,30,Object.values(Squad.lineup(kid)),556);
  F.start(s);F.setTempo(s,1.25);s.kickoffTaker=null;
  const [blue,red]=s.teams,p=s.user;
  function place(r,x,y,vx=0,vy=0){
    Object.assign(r,{x:500+x*m,y:P.mid+side*y*m,vx:vx*m,vy:side*vy*m});
  }
  for(const r of blue.slice(1))place(r,-32+r.slot,-26+r.slot*4.8);
  for(const r of red.slice(1))place(r,9+r.slot*.3,-27+r.slot*.75);
  place(p,-.6,0);place(s.ball,0,0);
  return {s,p,blue,red,place};
}
function launch(s,v={},receiver=null,kind='pass'){
  F.aim(s,kind,0,v,receiver);
  const a=s.aim;
  assert(a&&F.kick(s,kind,0,v,receiver));
  const f=s.flight;
  assert.equal(f.receiver,a.receiver);
  near(f.x,a.x);near(f.y,a.y);
  return f;
}
function result(s){
  for(let i=0;i<480&&s.phase==='play'&&!s.owner&&!s.setPiece;i++)F.advance(s,1/(120*s.tempo));
  return s.owner;
}

// A forward input left over from carrying should find a free passing
// option. A deliberate instruction to the offside player remains legal
// to issue, and the referee still waits for involvement to whistle.
function pick({kid=false,level=1,v=forward,kind='pass',explicit=false,y=0,back=false,fk=false}={}){
  const {s,p,blue,red,place}=fixture(level,kid);
  const q=blue[6],off=blue[8];
  place(off,17,y);place(q,10,-7);
  if(back){
    place(q,-4,-8);place(blue[7],-1,15);place(red[2],-.2,8);
  }
  if(fk)s.setPiece={kind:'freeKick',team:0};
  assert(Referee.isOffside(s,p,off)&&!Referee.isOffside(s,p,q));
  const f=launch(s,v,explicit?off:null,kind);
  return {s,q,off,target:f.receiver};
}
for(const options of [{},{kid:true},{level:0},{back:true}]){
  const {s,q,target}=pick(options);
  assert.equal(target,q);
  assert.equal(result(s),q);
  assert.equal(s.stats[0].completed,1);
}
for(const options of [{explicit:true},{kind:'through'},{kind:'loft'},{level:2},{fk:true},
  {v:{x:1,y:.5},y:8.5},{v:{x:0,y:1},y:21}]){
  const {s,off,target}=pick(options);
  assert.equal(target,off);
  assert(!s.setPiece);
  result(s);
  assert.equal(s.setPiece?.reason,'offside');
  assert.equal(s.setPiece.offender,off);
}

// A 12 m diagonal to a runner moving at 6.8 m/s. Move the defender
// perpendicular to the original lane, without changing the receiver.
function run({kid=false,side=1,level=1,offset=2.2,v={},explicit=false,mode}={}){
  const {s,p,blue,red,place}=fixture(level,kid,side);
  for(const r of red)Object.assign(r,{x:850,y:120+r.slot*40});
  const q=blue[side<0?6:7],marker=red[side<0?10:8];
  const dx=Math.cos(Math.PI/6),dy=.5,d=12;
  place(q,d*dx,d*dy,6.8);
  place(marker,d*.6*dx+offset*dy,d*.6*dy-offset*dx);
  if(mode==='freeKick')s.setPiece={kind:mode,team:0};
  if(mode==='kickoff')s.kickoffTaker=p;
  if(mode==='drill')s.drill='through';
  if(mode==='corner')s.ballControl={corner:{}};
  const f=launch(s,v,explicit?q:null,mode==='through'?'through':'pass');
  assert.equal(f.receiver,q);
  const lead=(f.x-q.x)/m;
  const owner=result(s);
  return {lead,received:owner===q,cut:owner===marker};
}
for(const kid of [false,true])for(const side of [-1,1]){
  const options={kid,side};
  const tight=run(options),tap=run({...options,explicit:true});
  assert(tight.received&&tight.lead>0&&tight.lead<1);
  assert(tap.cut&&tap.lead>2);
  const free=run({...options,offset:4.9});
  assert(free.received);near(free.lead,tap.lead);
  assert(run({...options,offset:1.6}).cut,'an earlier challenge can still win the ball');
}
const short=run().lead,full=run({explicit:true}).lead;
near(run({v:{x:.2}}).lead,short);
near(run({v:{x:.2001}}).lead,full);
near(run({v:forward}).lead,full);
near(run({level:0}).lead,short);
near(run({level:2}).lead,full);
for(const mode of ['freeKick','kickoff','drill','corner'])near(run({mode}).lead,full);
assert(run({mode:'through'}).lead>full);
console.log('✓ Standard XI forward support, manual offside calls, neutral lead, sprints and live interceptions');
