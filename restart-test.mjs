// Exercise actual boundary crossings, not just the restart position helper.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+name+'.js');
const F=Five,P=PitchScale,m=P.unit,dt=1/120;
function match(kid=false,level=0,small=false){
  const s=F.make(kid,level,30,small?[]:Object.values(Squad.lineup(kid)),556);
  F.start(s);return s;
}
function out(s,type,team,side,x=500){
  const touch=type==='throwIn'||type==='kickIn';
  const defence=type==='corner'?1-team:team;
  const line=s.eleven?(side>0?P.bottom:P.top):(side>0?606:82);
  const end=defence?P.right:P.left,dir=defence?1:-1;
  const from=s.teams[1-team][3],edge=s.radius+(s.eleven?P.halfLine:1.8)-.1;
  Object.assign(s,{owner:null,lastTouch:from,kickoffTaker:null,possession:from.team,
    flight:{from,kind:'shot',vx:touch?0:dir*190,vy:touch?side*160:0,vz:0,elapsed:1,drag:0}});
  Object.assign(s.ball,{x:touch?x:end+dir*edge,y:touch?line+side*edge:P.mid+side*18*m,z:0});
  F.advance(s,.82);
  assert.equal(s.setPiece?.kind,type);
  assert.equal(s.owner.team,team);
  return s;
}
const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)/m;
// Both centre-backs must have distinct marking positions at either flag.
for(let n=0;n<48;n++){
  const s=match();
  let i=0;s.random=()=>[n%2===0?.1:.9,(n%6)/6,(n%8)/8,(n%7)/7][i++]??.5;
  F.practice(s,'corner');
  for(const [index,p] of s.players.entries())for(const q of s.players.slice(index+1))
    assert(dist(p,q)>.9,'players overlap at corner');
}
// After reading the flight one defender challenges, a different player
// protects the route to goal. Neither is selected at button press.
for(const side of [.1,.9]){
  const s=match();s.random=()=>side;F.practice(s,'corner');
  assert(F.kick(s,'loft',.55));const f=s.flight;
  assert(!f.marker&&!f.cover);
  F.advance(s,.37);
  assert(f.marker?.team===1&&f.cover?.team===1&&f.marker!==f.cover);
  assert.equal(f.runner.team,0);
}
let trials=0;
for(const small of [true,false])for(const kid of [false,true])for(const level of [0,2])
for(const passFirst of [false,true])for(const team of [0,1])for(const side of [-1,1]){
  const touch=small?'kickIn':'throwIn';
  for(const [type,x] of [['corner'],['goalKick'],[touch,89],[touch,500],[touch,911]]){
    const s=match(kid,level,small);s.passFirst=passFirst;F.setTempo(s,1.45);
    out(s,type,team,side,x);
    const p=s.owner,b=s.ball,now=()=>[p.x,p.y,b.x,b.y,b.z,s.clock];
    const at=now(),line=side>0?P.bottom:P.top;
    if(type==='throwIn'){
      assert(p.throwIn&&b.y===line&&p.y===line&&b.x===x&&b.z>1.78*m);
      assert(s.teams[1-team].every(q=>dist(q,b)>=2));
    }
    if(type==='corner'&&!small){
      const flag={x:team?P.left:P.right,y:line};
      assert(dist(b,flag)<=1&&b.z===0);
      assert(s.teams[1-team].every(q=>dist(q,flag)>=10.15));
    }
    if(type==='goalKick'&&!small){
      const goal=team?P.right:P.left;
      assert(Math.abs(b.x-goal)<=5.5*m&&Math.abs(b.y-P.mid)<=P.halfGoal+5.5*m);
      assert(s.teams[1-team].every(q=>Math.abs(q.x-goal)>16.5*m||Math.abs(q.y-P.mid)>P.halfGoal+16.5*m));
    }
    for(const [dx,dy] of [[1,0],[-1,0],[0,side],[0,-side]]){
      F.run(s,750,340);s.dash=true;F.direction(s,dx,dy);F.advance(s,.1);
      assert.deepEqual(now(),at);assert.equal(s.target,null);
    }
    F.direction(s,0,0);
    if(!team&&!p.gk){
      if(type===touch)assert(!F.kick(s,'shoot',.8));
      const hint=F.suggestion(s);
      if(type==='throwIn')assert(hint?.receiver&&dist(hint.receiver,b)<=17);
      const kick=type==='corner'&&!small&&side>0?'loft':'pass';
      assert(F.kick(s,kick,.5));
      if(type==='throwIn')assert(!p.throwIn&&p.throwTime>0&&s.flight.loft&&s.flight.vz>0);
    }else{
      for(let i=0;i<180&&s.setPiece;i++)F.advance(s,dt);
    }
    assert.equal(s.flight?.restart,type);assert.equal(s.flight.from,p);
    assert.notEqual(s.flight.receiver,p);
    assert(!s.owner&&!s.setPiece);
    trials++;
  }
}

// A practice corner uses the live kick and allows unlimited setup time.
for(const kind of ['pass','loft','shoot']){
  const s=match();F.practice(s,'corner');
  const p=s.owner;
  F.direction(s,1,0);F.advance(s,12);F.direction(s,0,0);
  assert(s.owner===p&&s.clock===0);
  assert(F.kick(s,kind,.55));
  if(kind==='pass')assert(dist(s.flight.receiver,p)<12);
  if(kind==='loft')assert(s.flight.receiver.roleId==='cf'&&s.flight.vz>0);
  if(kind==='shoot'){
    // Even without a keeper, a curling shot has to clear the near post.
    for(const q of s.teams[1])q.x=500;
    assert(s.flight.vx<0);F.advance(s,2.5);
    assert.equal(s.score[0],1);
  }
}

// Touch by the taker before a second player, including off the goal frame.
for(const kind of ['corner','fk','pk','kickoff','throwIn']){
  const s=match();
  if(kind==='throwIn')out(s,kind,0,1);
  else if(kind!=='kickoff'){F.practice(s,kind);s.drill=null}
  const p=s.owner;
  assert(F.kick(s,kind==='pk'?'shoot':'pass',.5));
  // A loose rebound has lost the metadata of the original kick.
  s.flight={from:p,kind:'loose',elapsed:.4,vx:0,vy:0,vz:0};
  Object.assign(s.ball,{x:p.x+.3*m,y:p.y,z:0});
  F.advance(s,dt);
  assert.equal(s.setPiece?.reason,'doubleTouch');
  assert.equal(s.setPiece.kind,'indirect');assert.equal(s.possession,1);
}

// A kick-off directly into one's own net is a corner, and a throw-in
// or indirect free kick directly into the other net is a goal kick.
for(const kind of ['kickoff','throwIn','indirect']){
  const s=match();
  if(kind==='throwIn')out(s,kind,0,1);
  if(kind==='indirect'){
    F.practice(s,'fk');s.drill=null;s.setPiece.kind='indirect';
  }
  assert(F.kick(s,'pass',.45));
  const own=kind==='kickoff';
  for(const q of s.players)q.y=P.mid+15*m;
  Object.assign(s.ball,{x:own?P.left:P.right,y:P.mid,z:0});
  Object.assign(s.flight,{vx:(own?-20:20)*m,vy:0,vz:0});
  F.advance(s,.04);
  assert.deepEqual(s.score,[0,0]);
  assert.equal(s.setPiece?.kind,own?'corner':'goalKick');assert.equal(s.possession,1);
}
const back=match(),keeper=back.teams[0][0];
assert(F.kick(back,'pass',.45,{},keeper));
for(let i=0;!back.owner&&i<500;i++)F.advance(back,dt);
assert(back.owner===keeper&&keeper.feetOnly&&!keeper.contact);
for(const late of [true,false]){
  const s=match(true);F.practice(s,'pk');s.drill=null;s.passFirst=true;
  if(late)s.clock=s.seconds;
  assert(F.kick(s,'shoot',.95,{y:1}));F.advance(s,1);
  assert(s.events.includes('parry'));
  assert.equal(s.score[0],1);
}
console.log('✓ '+trials+' restarts, direct goals, second touches, backpass and penalty rebounds');
