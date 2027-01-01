import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])await import('./'+name+'.js');
const F=Five,P=PitchScale;
// Observe the precise reception time. A 40-metre return to the keeper
// takes longer than a short exchange in midfield.
function receive(s){
  for(let i=0;i<420&&!s.owner;i++)F.advance(s,1/120);
  return s.owner;
}
function match(kid=false,level=0,seed=556){
  const lineup=Squad.lineup(kid);
  const s=F.make(kid,level,30,Squad.slots.map(slot=>lineup[slot.id]),seed);
  F.start(s);return s;
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
for(const kid of [false,true]){
  const s=match(kid);
  assert.equal(s.eleven,true);
  assert.equal(s.players.length,22);
  assert.equal(s.radius,P.ball);
  for(const team of s.teams){
    assert.equal(team.length,11);
    assert.equal(team.filter(p=>p.gk).length,1);
    assert.equal(new Set(team.map(p=>p.num)).size,11);
    assert.deepEqual(team.map(p=>p.roleId),Squad.slots.map(p=>p.id));
    for(const p of team){
      assert.equal(p.team?p.x>500:p.x<500,true);
      if(p.team)assert(distance(p,s.ball)>90);
      else assert.equal(p.member.pos,Squad.slots[p.slot].pos);
      assert.equal(p.reach,(p.gk?1.05:.90)*P.unit);
    }
  }
  const opening=s.teams.map(team=>team.map(p=>({x:p.x,y:p.y})));
  for(const a of s.teams[0]){
    const b=s.teams[1][a.slot];
    assert.equal(a.home.x+b.home.x,1000);
    assert.equal(a.home.y+b.home.y,688);
    if(a.roleId==='lm'||a.roleId==='rm'){
      const gap=distance(s.user,a)/P.unit;
      assert(gap>9&&gap<11);
    }else assert.equal(a.y+b.y,688);
    if(a.slot===0||a.roleId==='cf')continue;
    // All nine outfield teammates can receive a direct opening pass, even
    // when their numeric slot is greater than the previous squad size.
    const pass=match(kid);
    const q=pass.teams[0][a.slot];
    assert(F.kick(pass,'pass',0,{},q));
    assert.equal(pass.user,q);
    receive(pass);
    assert.equal(pass.owner,q);
    assert.equal(pass.stats[0].completed,1);
  }
  assert.equal(s.user.roleId,'cf');
  const back=match(kid);
  assert(F.kick(back,'pass',0,{},back.teams[0][0]));
  receive(back);
  assert.equal(back.owner,back.teams[0][0],'pivot steps aside for the keeper');
  F.advance(back,.72);receive(back);
  assert.equal(back.stats[0].completed,2);
  assert.equal(back.owner,back.user);
  assert.equal(F.suggestion(s).kind,'pass');
  s.kickoffTaker=null; // Check the shape after play has started.
  F.advance(s,1.5);
  assert.equal(s.owner,s.user);
  const [,lb,lcb,rcb,rb,dm,lm,rm,lw,,rw]=s.teams[0];
  assert(lb.x>lcb.x&&rb.x>rcb.x);
  assert(lcb.x<dm.x&&dm.x<lm.x&&dm.x<rm.x);
  assert(lw.x>lm.x&&rw.x>rm.x);
  assert(lw.y<lm.y&&rw.y>rm.y);
  assert(rw.y-lw.y>340);
  s.phase='half';s.clock=s.seconds;
  F.start(s);
  assert.equal(s.owner.team,1);
  assert.equal(s.owner.roleId,'cf');
  // At the change of ends it is the kicking team's turn to come short.
  for(const p of s.players){
    const q=opening[1-p.team][p.slot];
    assert.equal(q.x+p.x,1000);
    assert.equal(q.y+p.y,688);
  }
  assert.ok(['lw','rw','lm','rm'].includes(s.kickoffWing.roleId));
  for(const p of s.teams[0].slice(1)){
    F.select(s,p);assert.equal(s.user,p);
  }
  F.change(s);assert.notEqual(s.user,rw);
  F.advance(s,.32);assert.equal(s.flight.kind,"pass");
  F.direction(s,-1,0);F.advance(s,.14);assert(s.user.vx<0);
  F.advance(s,.5);assert(s.stats[1].passes>0);
}
// Saves, whole-ball crossing, restarts and the next kick-off in both directions.
for(const side of [0,1]){
  function shot(team,x,y,vx,vy=0){
    const s=match();
    const from=s.teams[team][9];
    s.owner=null;s.lastTouch=from;s.possession=team;
    s.ball.x=side?1000-x:x;s.ball.y=y;
    s.flight={from,receiver:null,vx:side?-vx:vx,vy,kind:'shot',elapsed:0};
    return s;
  }
  const goal=shot(side,913,P.mid-P.corner,300);
  F.advance(goal,1/120);assert.equal(goal.phase,'play');
  F.advance(goal,1/120);assert.equal(goal.phase,'goal');
  assert.equal(goal.score[side],1);
  F.advance(goal,1.7);
  assert.equal(goal.owner,goal.teams[1-side][9]);
  const stop=shot(side,858,344,300);
  F.advance(stop,.1);
  assert.equal(stop.owner,stop.teams[1-side][0]);
  assert.equal(stop.stats[1-side].saves,1);
  const corner=shot(1-side,915,126,300);
  F.advance(corner,1/120);
  assert.equal(corner.notice,'corner');
  assert.equal(corner.owner.team,side);
  const out=shot(side,915,201,300);
  F.advance(out,1/120);assert.equal(out.notice,'goalKick');assert(out.owner.gk);
  const line=shot(side,442,P.top,0,-300);
  F.advance(line,1/120);
  assert.equal(line.notice,'line');assert.equal(line.owner.team,1-side);
  for(const s of [line,corner,out]){
    for(const q of s.players){
      if(q===s.owner)continue;
      assert(distance(q,s.owner)>1.3*P.unit);
      if(q.team===s.possession)continue;
      if(s===line)assert(distance(q,s.ball)>=2*P.unit);
      if(s===corner)assert(distance(q,{x:side?P.left:P.right,y:P.top})>=10.15*P.unit);
      if(s===out)assert(Math.abs(q.x-(side?P.left:P.right))>16.5*P.unit||
        Math.abs(q.y-P.mid)>P.halfGoal+16.5*P.unit);
    }
    F.advance(s,.78);
    assert.equal(s.phase,'play');
  }
}
function play(kid,level,delay,seed){
  const s=match(kid,level,seed);
  let frames=0,hints=0;
  while(s.phase!=='end'){
    if(s.phase==='half')F.start(s);
    if(s.phase==='play'){
      if(delay){
        if(s.owner===s.user&&s.held>delay){
          const a=F.suggestion(s);
          if(a||s.held>delay+.35){
            assert(F.kick(s,a?.kind||'pass',0));
            if(a){hints++;assert.equal(s.flight.receiver,a.receiver)}
          }
        }
      }else{
        s.press=s.possession===1;s.dash=true;
        if(s.owner===s.user){
          if(s.user.x>671&&s.held>.18)F.kick(s,'shoot',.96);
          else if(s.held>.45&&s.user.x<508)F.kick(s,'pass',.8,{x:1,y:0});
          else F.direction(s,1,(344-s.user.y)/230);
        }else F.direction(s,0,0);
      }
    }
    F.advance(s,1/30);
    assert.equal(s.players.length,22);
    assert(s.user.team===0&&!s.user.gk);
    assert.notEqual(!!s.owner,!!s.flight);
    for(const p of s.players)assert(p.x>=P.left&&p.x<=P.right&&p.y>=P.top&&p.y<=P.bottom);
    assert(++frames<4400);
  }
  assert.equal(s.clock,60);
  if(delay){
    // A long ball can now spend two seconds in flight. Measure the rate of
    // useful suggestions during possession rather than counting idle seconds.
    assert(hints>=Math.max(6,Math.floor(s.stats[0].time/(delay+2))),'beginners need time to spot a pass');
  }
  for(const stats of s.stats)assert(stats.completed<=stats.passes);
  assert.equal(s.goals.length,s.score[0]+s.score[1]);
  return s;
}
for(const kid of [true,false]){
  const games=[.75,1.2,1.35,1.7,2.15].map((d,i)=>play(kid,0,d,11+i*7439));
  assert(games.filter(s=>s.stats[0].shots).length>=4,'guided play should create shooting chances');
  for(const level of [1,2]){
    const s=play(kid,level,0,123);
    assert(s.stats[1].completed>0&&s.stats[1].steals>0);
  }
}
console.log('✓ 11v11, 4-3-3 support, 20 opening passes, player selection, both goals, restarts and 14 full matches');
