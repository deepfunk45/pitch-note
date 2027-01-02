// Visual officials consume existing decisions. They never join the match.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['soccer','squad','match-roles','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','broadcast','players','officials','player-rig','world-camera'])
  await import('./'+name+'.js');
const g=PitchScale,m=g.unit,crew=MatchOfficials.create();
const make=()=>{
  const s=Five.make(false,0,30,Object.values(Squad.lineup(false)),2831);
  Five.start(s);return s;
};
function wait(s,n){
  for(let i=0;i<n;i++){s.phaseTime+=1/60;crew.sample(s)}
  return crew.sample(s);
}
for(const patch of [{eleven:false},{drill:true},{replay:{angle:'goal'}}])
  assert.deepEqual(crew.sample({...make(),...patch}),[]);
const rig=PlayerRig.create();
function inspect(p,raised=false){
  for(const pixelHeight of [10,48,143]){
    rig.begin();
    const body=rig.add(p,1,null,{official:p,watch:p.watch,eleven:true,pixelHeight});
    const d=rig.end();
    assert.equal(body.num,0);
    assert(d.indexCount>0&&d.vertexCount>0);
    if(raised)assert(body.arms[1].hand.y>body.head.o.y,'signal above the head');
    for(let i=0;i<d.vertexCount*9;i++){
      assert(Number.isFinite(d.vertices[i]));
      if(i%9===1)assert(d.vertices[i]>=-.0001,'kit and flag clear the ground');
    }
    for(let i=0;i<d.indexCount;i++)assert(d.indices[i]<d.vertexCount);
  }
}
for(const attack of [0,1]){
  const s=make(),dir=attack?-1:1,x=d=>500+dir*m*d;
  const defence=s.teams[1-attack],from=s.teams[attack][7],runner=s.teams[attack][9];
  s.kickoffTaker=null;
  for(const p of defence)p.x=x(19);
  defence[0].x=x(51);defence[1].x=x(31);
  from.x=x(15);runner.x=x(33);s.ball.x=x(16);
  Referee.snapshot(s,from);
  assert(s.offside[attack].includes(runner));
  const actors=crew.sample(s),ref=actors[0],a=actors[attack+1],far=actors[2-attack];
  assert.equal(a.x,x(31));assert.equal(a.call,'');
  assert(attack?a.y<g.top:a.y>g.bottom);
  assert(a.pole.h<0&&far.pole.h<0,'potential offside is not a decision');
  for(let i=0;i<25;i++){
    a.speed=i%5*.25;a.step=i*1.63;inspect(a);
  }
  Object.assign(s.ball,{x:x(33),y:g.mid+dir*14*m});
  Referee.setup(s,Referee.offence(s,runner));
  s.phase='restart';s.phaseTime=0;
  crew.sample(s);wait(s,18);
  assert.equal(a.call,'offside');assert(a.pole.h>.9);
  assert.equal(a.x,s.setPiece.x);assert.equal(far.call,'');
  assert.equal(ref.call,'indirect');
  inspect(ref,true);inspect(a,true);
  wait(s,43);assert(a.pole.h<-.1,'near side of the field');
  s.setPiece=null;s.restartTouch={kind:'indirect'};s.phase='play';
  crew.sample(s);assert.equal(ref.call,'indirect');assert.equal(a.call,'');
  s.restartTouch=null;crew.sample(s);assert.equal(ref.call,'');
  for(const kind of ['throwIn','goalKick','corner']){
    s.ball.y=g.mid+dir*32*m;
    Referee.boundary(s,kind,kind==='goalKick'?1-attack:attack);
    crew.sample(s,true);
    assert.equal(a.call,kind);assert.equal(far.call,'');assert.equal(ref.call,kind);
    inspect(a);
  }
}
for(const kind of ['yellow','secondYellow','red']){
  const s=make(),offender=s.teams[1][6];
  s.kickoffTaker=null;
  const [ref]=crew.sample(s);
  if(kind==='secondYellow')offender.yellows=1;
  s.pendingCards.push({player:offender,direct:kind==='red',reason:'reckless'});
  s.advantage={team:0};crew.sample(s);wait(s,10);
  assert.equal(ref.call,'advantage');assert(ref.arms.every(a=>a.weight===1&&!a.card));
  s.advantage=null;crew.sample(s);assert.equal(ref.call,'');
  Referee.issue(s);
  Referee.setup(s,{kind:'freeKick',team:0,x:500,y:g.mid,victim:s.user});
  s.phase='restart';s.phaseTime=0;
  crew.sample(s);wait(s,18);
  assert.equal(ref.call,kind==='red'?'red':'yellow');inspect(ref,true);
  wait(s,35);assert.equal(ref.call,kind==='yellow'?'yellow':'red');
  wait(s,40);assert.equal(ref.call,'freeKick');
}
{
  const s=make(),[ref]=crew.sample(s);
  const pt=p=>({x:p.x,y:p.y,k:1});
  assert(MatchOfficials.visible(ref,s,pt,640));
  assert(!MatchOfficials.visible({...ref,x:s.user.x,y:s.user.y},s,pt,640));
  s.user=null;s.ball.z=2*m;
  assert(!MatchOfficials.visible({...ref,x:s.ball.x,y:s.ball.y-s.ball.z},s,pt,640));
  s.random=()=>assert.fail('drawing consumed match RNG');
  const freeze=v=>{
    if(v&&typeof v==='object'&&!Object.isFrozen(v)){
      Object.freeze(v);for(const q of Object.values(v))freeze(q);
    }
  };
  freeze(s);
  crew.sample(s);crew.sample(s,true);
}
// Compare the authoritative simulation with an identical game without painting.
const live=make(),control=make(),errors=[];
let frames=0,closest=Infinity,ball=Infinity;
const distance=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)/m;
for(let i=0;i<1050;i++){
  for(const s of [live,control]){
    if(s.owner===s.user&&s.held>.81)Five.kick(s,Five.suggestion(s)?.kind||'pass',0);
    Five.advance(s,1/60);s.hint=Five.suggestion(s);
  }
  const [p,a,b]=crew.sample(live);
  assert(p!==a&&a!==b&&b!==p);
  assert(live.players.every(q=>!q.official)&&live.players.length===22);
  assert.equal(p.watch,Math.atan2(live.ball.y-p.y,live.ball.x-p.x));
  assert(Math.hypot(p.vx,p.vy)<=m*7.651);
  if(live.phase==='play'&&!live.setPiece&&!live.kickoffTaker){
    frames++;ball=Math.min(ball,distance(p,live.ball));
    for(const q of live.players)closest=Math.min(closest,distance(p,q));
    for(const q of [a,b]){
      const line=(q.attack?-1:1)*Referee.offsideLine(live,q.attack);
      errors.push(Math.abs(line-q.x)/m);
      assert(Math.hypot(q.vx,q.vy)<=9.201*m);
    }
  }
}
const state=s=>[s.score,s.clock,s.stats,s.cards,s.events,s.ball,s.user?.num,s.players.map(p=>[p.x,p.y,p.vx,p.vy,p.team,p.num])];
assert.deepEqual(state(live),state(control));assert.equal(live.random(),control.random());
assert(frames>600&&closest>.65&&ball>.75);
assert(errors.sort((a,b)=>a-b)[Math.floor(errors.length*.95)]<1.5);
console.log('✓ XI visual crew, both touchlines, raised/lowered flags, restarts, advantage and cards');
console.log('✓ Identical simulation, active players and RNG over 1050 frames');
