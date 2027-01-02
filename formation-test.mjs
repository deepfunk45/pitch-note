// Real starting positions, cover and width across the three team systems.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
const saved=new Map();
globalThis.localStorage={getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)};
for(const n of ['soccer','squad','formations','match-roles','match-board','five-ai','referee','ball-physics',
  'impact','ball-control','body-physics','net-physics','five','playbook','match','five-screen','broadcast','match-replay'])await import('./'+n+'.js');
const F=Five,G=Formations,R=MatchRoles,B=MatchBoard,M=PitchScale.unit;
const make=(kid=false,level=1)=>F.make(kid,level,30,B.lineup(kid),389);
const state=s=>JSON.stringify([s.clock,s.score,s.motionTime,s.ball,s.players,s.flight]);
const key=FiveScreen.key(false);
for(const id of [null,undefined,'1',false,{},3,-1,1.2,NaN,0,1,2]){
  saved.set(key,JSON.stringify({system:id,recordXI:[3,4,5],level:2,gamePlan:1}));
  const cfg=FiveScreen.settings(false);
  assert.equal(cfg.system,[1,2].includes(id)?id:0);
  assert.equal(FiveScreen.settings(true).system,0);
  assert.deepEqual(cfg.recordXI,[3,4,5]);assert.equal(cfg.level,2);assert.equal(cfg.gamePlan,1);
}
const categories=['GK','DF','MF','FW'];
for(const id of G.ids){
  const {rows,name}=G.read(id),slots=G.slots(id);
  assert.deepEqual(rows.map(a=>a.length),name.split('-').map(Number));
  assert.deepEqual(rows.flat().sort((a,b)=>a-b),Array.from({length:10},(_,i)=>i+1));
  assert.deepEqual(categories.map(pos=>slots.filter((p,i)=>G.group(id,i)===pos).length),
    [[1,4,3,3],[1,4,5,1],[1,3,4,3]][id]);
  for(const kid of [false,true]){
    const s=make(kid);
    G.set(s,id);
    const team=B.lineup(kid);
    assert(B.board(kid,team,9,null,id).includes(name));
    assert.equal(s.kickoffTaker.slot,9);
    for(const p of s.players){
      assert(p.team?p.x>=500:p.x<=500);
      for(const q of s.players)if(p!==q)assert(Math.hypot(p.x-q.x,p.y-q.y)>3*M,'kickoff spacing');
    }
    for(const p of s.bySlot[0]){
      const i=p.slot;
      assert.equal(p.member,team[i]);assert.equal(p.num,team[i].num);
      assert.equal(R.code(i,id).length,2);
      const text=[R.name(i,kid,id),R.job(i,kid,id),R.attack(i,kid,id),R.defend(i,kid,id),
        R.cue(i,kid,true,id),R.cue(i,kid,false,id)];
      assert(text.every(t=>typeof t==='string'&&t.length));
      if(kid)assert(!/[一-龯]/.test(text.join('')));
      assert(B.detail(kid,i,p.member,true,id).includes(text[0]));
    }
    F.start(s);assert(F.kick(s,'pass',0));
    F.advance(s,.04);const pass=s.flight;
    assert(pass&&pass.receiver);
    for(const setting of [2,0,1,id]){
      const old=state(s),target=s.user;
      G.set(s,setting);assert.equal(state(s),old,'no teleporting during a transition');
      assert.equal(s.user,target);assert.equal(s.flight,pass);
    }
    for(let step=0;step<60;step++)F.advance(s,1/30);
    assert(s.players.every(p=>Number.isFinite(p.vx+p.vy+p.x+p.y)));
    // A halftime switch must not put a defender in the centre circle.
    s.phase='half';F.start(s);assert(s.kickoffTaker.team);
    for(const p of s.teams[0])assert(Math.hypot(500-p.x,344-p.y)>9.15*M);
    s.bySlot[0][6]=null;F.rebuild(s);s.kickoffTaker=null;
    const short=s.bySlot[0].map(p=>p?.member);
    assert.equal(B.board(kid,short,5,null,id).match(/data-role-slot=/g).length,10);
    assert.equal(B.inspect(kid,s,5,false).match(/data-role-slot=/g).length,10);
    FiveAI.mark(s);
    for(const p of s.players){
      const t=FiveAI.target(s,p);assert(isFinite(t.x+t.y+t.speed));
    }
  }
}
assert.deepEqual(G.ids.map(id=>R.code(5,id)),['DM','DM','CB']);
assert.deepEqual(G.ids.map(id=>R.code(7,id)),['IH','AM','CM']);
for(const level of [0,1,2])for(const plan of F.plans)for(const defence of F.plans){
  const s=make(false,level);F.setPlan(s,plan);F.setDefense(s,defence);
  F.start(s);s.kickoffTaker=null;s.kickoffWing=null;
  s.owner=s.user=s.bySlot[0][9];s.ball.x=525;s.ball.y=344;
  s.user.x=520;s.user.y=344;s.motionTime=.44;
  // A high enough line to make room for both wings in this comparison.
  for(const [i,p] of s.teams[1].entries()){
    p.x=803+(i%3)*18;p.y=90+i*48;
  }
  const outputs=G.ids.map(id=>{
    G.set(s,id);
    const loc=s.teams[0].map(p=>FiveAI.target(s,p));
    for(const t of loc)assert(Number.isFinite(t.x+t.y+t.speed));
    return loc;
  });
  const [single,pair,three]=outputs;
  assert(pair[6].y<344-4*M&&pair[5].y>344+4*M);
  assert(pair[7].x>Math.max(pair[6].x,pair[5].x)+6*M);
  assert(three[5].x<single[5].x-5*M&&Math.abs(three[5].y-344)<M);
  for(const i of [1,4])assert(three[i].x>single[i].x+4*M);
  for(const i of [8,10])assert(Math.abs(three[i].y-344)<Math.abs(single[i].y-344));
  const positions=s.teams[0].map(p=>[p.x,p.y]);
  s.possession=1;s.owner=s.bySlot[1][9];s.ball.x=385;s.ball.y=380;
  for(const id of G.ids){
    G.set(s,id);FiveAI.mark(s);
    for(const p of s.players){
      const t=FiveAI.target(s,p);assert(Number.isFinite(t.x+t.y+t.speed));
    }
  }
  assert.deepEqual(s.teams[0].map(p=>[p.x,p.y]),positions);
}
// With the centre-forward dropping, the 10 reads the space before
// receiving. A marker on the shoulder calls for a diagonal return.
{
  const s=make();G.set(s,1);F.setPlan(s,1);F.start(s);
  s.kickoffTaker=s.kickoffWing=null;
  const nine=s.bySlot[0][9],ten=s.bySlot[0][7];
  s.owner=s.user=nine;
  nine.x=520;nine.y=s.ball.y=344;s.ball.x=525;
  nine.dx=1;
  for(const p of s.teams[1])p.x=800;
  FiveAI.mark(s);assert(s.rotation.ahead);
  assert(FiveAI.target(s,ten).x>nine.x+5*M);
  const marker=s.teams[1][3];
  marker.x=532;marker.y=nine.y;nine.dx=-1;s.motionTime+=.28;
  FiveAI.mark(s);assert(!s.rotation.ahead);
  const retreat=FiveAI.target(s,ten);
  assert(retreat.x<nine.x-2*M&&Math.abs(retreat.y-nine.y)>3*M);
  s.owner=s.teams[1][4];s.possession=1;
  FiveAI.mark(s);assert.equal(s.rotation,null);
}
// Switching to a different system after a goal must not relabel that replay.
{
  const s=F.make(false,0,30,B.lineup(false),2831);
  F.setTempo(s,1.25);G.set(s,2);
  const record=MatchReplay.recorder(s);
  F.start(s);
  for(let frame=0;frame<6500&&s.phase!=='end';frame++){
    if(s.phase==='half')F.start(s);
    if(s.phase==='play'&&s.owner===s.user&&s.held>.75)
      F.kick(s,F.suggestion(s)?.kind||'pass',0);
    F.advance(s,1/30,null,record.tick);
  }
  const clip=record.clips.values().next().value;
  assert(clip&&clip.frames.every(f=>f.system===2));
  G.set(s,1);
  let viewed;
  window.makeFiveField=()=>scene=>{viewed=scene};
  const video=MatchReplay.player({dataset:{}},clip);
  for(const fraction of [0,.82,.35,1,0]){
    video.draw(video.duration*fraction);
    assert.equal(R.code(5,viewed.system),'CB');
    assert.equal(R.code(5,s.system),'DM');
  }
}
const small=F.make(false,0,30,[],1);
G.set(small,1);assert(!small.system);
for(const drill of ['loft','fk','corner','pk']){
  const s=make();G.set(s,2);F.start(s);F.practice(s,drill);assert(!s.system);
  G.set(s,1);assert(!s.system);
}
console.log('✓ Systems, roles, passing in transition, restarts, 27 plan combinations, short-handed sides, drills');
