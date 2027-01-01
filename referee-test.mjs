// Contact judgement and Law 13 / 14 restart geometry for either direction.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const file of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])await import('./'+file+'.js');
const g=PitchScale,m=g.unit,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)/m;
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' differs from '+b);
function fixture(team,kid=false){
  const s=Five.make(kid,1,30,Object.values(Squad.lineup(kid)),432);
  Five.start(s);s.kickoffTaker=null;s.shield=0; // Stage live contact after the restart.
  const a=s.teams[team][9],q=s.teams[1-team][2],dir=team?-1:1;
  const goal=team?g.left:g.right;
  function move(x=500,y=g.mid){
    Object.assign(a,{x,y,dx:dir,dy:0,vx:dir*1.7*m,vy:0});
    Object.assign(q,{x:x-dir*.63*m,y,vx:dir*5*m,vy:0});
    Object.assign(s.ball,{x:x+dir*.63*m,y});
  }
  move();s.owner=a;s.possession=team;
  return {s,a,q,move,dir,goal};
}
for(const team of [0,1]){
  const {s,a,q,move,dir,goal}=fixture(team);
  // Old proximity triggers fired at .72 m despite two .32 m bodies.
  q.x=a.x-dir*.72*m;assert.equal(Referee.check(s),null);
  move();
  const call=Referee.check(s);
  assert.equal(call.reason,'behind');assert.equal(call.kind,'freeKick');
  assert.equal(call.offender,q);assert.equal(call.victim,a);assert.equal(call.team,team);
  assert.deepEqual(Referee.check(s),call);
  s.eleven=false;assert.equal(Referee.check(s),null);s.eleven=true;
  s.phase='restart';assert.equal(Referee.check(s),null);s.phase='play';
  // Matching a runner's pace and legal shoulder contact are allowed.
  q.vx=a.vx;assert.equal(Referee.check(s),null);
  q.x=a.x;q.y+=.63*m;assert.equal(Referee.check(s),null);
  // The challenger reaches a ball facing him before touching the player.
  q.vy=-4*m;s.ball.y+=.45*m;assert.equal(Referee.check(s),null);
  q.tackle=.25;assert.equal(Referee.check(s),null);
  // Extending the leg through the runner when the ball is out of reach.
  s.ball.y=a.y;s.ball.x=a.x+dir*1.12*m;
  assert.equal(Referee.check(s).reason,'charge');
  q.tackle=0;assert.equal(Referee.check(s).reason,'charge');
  q.vy=1.5*m;assert.equal(Referee.check(s),null);
  move();q.x=a.x-dir*.91*m;
  assert.equal(Referee.check(s),null);
  q.tackle=.25;assert.equal(Referee.check(s).reason,'behind');
  s.owner=null;s.flight={kind:'pass',from:a,elapsed:.14};
  s.ball.x+=dir*2*m;
  assert.equal(Referee.check(s).reason,'late');
  s.flight.elapsed=.28;assert.equal(Referee.check(s),null);
  s.owner=a;s.flight=null;q.tackle=0;
  for(const side of [-1,1]){
    const line=g.mid+side*(g.halfGoal+16.5*m);
    move(goal-dir*16.5*m,line);
    assert.equal(Referee.check(s).kind,'penalty');
    move(goal-dir*16.61*m,line);
    assert.equal(Referee.check(s).kind,'freeKick','ball in area, offence outside');
    move(goal-dir*12*m,line+side*.12*m);
    assert.equal(Referee.check(s).kind,'freeKick');
  }
}
let layouts=0;
for(const team of [0,1])for(const kid of [false,true]){
  for(const metres of [4,11,16.5,17,23,27,42,65,96,104.7]){
    for(const lateral of [-33,-23,-9,0,8,26,33]){
      const {s,a,q,move,dir,goal}=fixture(team,kid);
      move(goal-dir*metres*m,g.mid+lateral*m);
      const call=Referee.check(s);
      assert(call);
      const penalty=metres<=16.5&&Math.abs(lateral)<=20.16;
      assert.equal(call.kind,penalty?'penalty':'freeKick');
      const taker=Referee.setup(s,call),b=s.ball,k=s.setPiece;
      assert.equal(taker.team,team);assert(!taker.gk);assert.equal(k.taker,taker);
      assert.equal(k.team,team);assert.equal(k.kind,call.kind);
      near(k.x,b.x);near(k.y,b.y);near(dist(taker,b),.6);near(b.z,0);
      assert.equal(Referee.check(s),null);
      if(penalty){near(Math.abs(goal-b.x)/m,11);near(b.y,g.mid)}
      else{near(b.x,call.x);near(b.y,call.y)}
      for(const p of s.players){
        assert(p.x>=g.left&&p.x<=g.right&&p.y>=g.top&&p.y<=g.bottom);
        near(Math.hypot(p.dx,p.dy),1);
        if(p===taker)continue;
        if(penalty&&p.gk&&p.team!==team){
          near(p.x,goal);assert(p.y>g.goalTop&&p.y<g.goalBottom);continue;
        }
        if(penalty||p.team!==team)assert(dist(p,b)>=9.15-1e-6);
        if(penalty){
          assert(dir*(b.x-p.x)>0);
          assert(Math.abs(goal-p.x)>16.5*m||Math.abs(p.y-g.mid)>20.16*m);
        }else if(p.team!==team&&metres>=88.5&&Math.abs(lateral)<=20.16){
          assert(Math.abs(p.x-(1000-goal))>16.5*m||Math.abs(p.y-g.mid)>20.16*m);
        }
        if(p.team===team)for(const block of k.wall)assert(dist(p,block)>=1);
      }
      if(metres===23&&!lateral)assert.equal(k.wall.length,3);
      for(const p of s.players)for(const other of s.players)
        if(p!==other)assert(dist(p,other)>1.25);
      const choice=Referee.choose(s);
      if(penalty)assert.equal(choice.kind,'shoot');
      if(choice.kind==='shoot'){
        assert(choice.goalY>g.goalTop&&choice.goalY<g.goalBottom);
      }else{
        assert.notEqual(choice.receiver,taker);
        assert.equal(choice.receiver.team,team);
      }
      layouts++;
    }
  }
}

// Let the integrated match award the foul, stop time, choose a kick for an
// idle player and finish a penalty awarded on the final tick of the half.
for(const kid of [true,false])for(const team of [0,1]){
  for(const metres of [14,21])for(const atEnd of [true,false]){
    const {s,a,q,dir,goal,move}=fixture(team,kid);
    move(goal-dir*metres*m,g.mid);
    s.user=team?q:a;s.clock=atEnd?s.seconds-1/120:1;
    if(team)assert(Five.tackle(s));
    Five.advance(s,1/120);
    assert.equal(s.phase,'restart');
    assert.equal(s.setPiece.kind,metres===14?'penalty':'freeKick');
    assert.equal(s.stats[q.team].fouls,1);
    const clock=s.clock;
    Five.advance(s,1.50);
    assert.equal(s.clock,clock);
    Five.advance(s,.1);
    if(metres===21&&atEnd){assert.equal(s.phase,'half');continue}
    assert.equal(s.phase,'play');
    for(let i=0;s.setPiece&&i<300;i++)Five.advance(s,1/30);
    assert(!s.setPiece);
    assert.equal(s.stats[a.team].shots,1);
    if(atEnd){Five.advance(s,3);assert.equal(s.phase,'half')}
  }
}
console.log('✓ XI timed restarts, clean and late tackles, charges, penalty-area lines and '+layouts+' free kick / penalty layouts');
