// Run with node collision-test.mjs. All distances use pitch coordinates.
import assert from 'node:assert/strict';
globalThis.window={};
await import('./squad.js');
await import('./goalkeeping.js');
await import('./soccer.js');
const S=window.Soccer;

function near(actual,expected,label){
  assert(Math.abs(actual-expected)<.01,`${label}: expected ${expected}, got ${actual}`);
}
function playUntil(s,hz,done){
  for(let i=0;i<4*hz && !done();i++)S.advance(s,1/hz);
  assert(done(),`Timed out at ${hz} Hz, seed ${s.seed}`);
}
function checkReview(s){
  const frames=s.review.path;
  assert(frames.length>1&&frames.length<=120);
  for(let i=1;i<frames.length;i++)assert(frames[i].t>=frames[i-1].t);
  const p=frames.at(-1);
  assert.deepEqual([p.x,p.y,p.gx,p.gy,p.t],[s.ball.x,s.ball.y,s.gk.x,s.gk.y,s.clock]);
}
function checkKeeper(s,defending=false){
  checkReview(s);
  assert.equal(s.end?.kind,defending?'won':'save');
  assert.equal(s.end.win,defending);
  assert.equal(s.end.goal,false);
  assert.equal(s.contact?.player,s.gk);
  near(S.dist(s.ball,s.gk),s.radius+s.gk.reach,'keeper contact');
}
function checkPost(s,y){
  checkReview(s);
  assert.equal(s.end?.kind,'post');
  assert.equal(s.contact?.kind,'post');
  assert.equal(s.end.goal,false);
  assert.equal(s.end.win,false);
  near(S.dist(s.ball,{x:915,y}),s.radius+3.7,'post contact');
}

// Launch a short horizontal shot before the keeper has time to move.
function shoot(s,y,keeperY){
  Object.assign(s.user,{x:801,y:y-2});
  Object.assign(s.ball,{x:827,y});
  s.gk.y=keeperY;
  assert(S.shoot(s,y,1));
}

// The trailing edge must cross the line, for either attacking direction.
function checkCrossing(s,hz,defending=false){
  const line=defending?85:915,dir=defending?-1:1;
  const {ball,flight:f}=s;
  const clear=s.radius+1.8; // half the width of the painted goal line
  const vx=f.speed*(f.x-ball.x)/S.dist(f,ball);
  const remaining=()=>(line+dir*(clear-.1)-ball.x)/vx;
  while(remaining()>1/hz && !s.end)S.advance(s,1/hz);
  if(!s.end)S.advance(s,remaining());
  assert.equal(s.end,null,'scored with part of the ball still over the line');
  near(dir*(ball.x-line),clear-.1,'position before crossing');
  S.advance(s,1/hz);
  assert.equal(s.end?.kind,defending?'lost':'goal');
  assert.equal(s.end.win,!defending);
  assert(dir*(ball.x-line)>clear,'ball did not clear the line');
  checkReview(s);
}

function checkDefense(kid,hz,save){
  const s=S.make(8,209,kid,0,true);
  // Trigger the opponent's normal kick, away from the controlled defender.
  Object.assign(s.owner,{x:254,y:342});
  Object.assign(s.ball,{x:228,y:344});
  Object.assign(s.user,{x:470,y:520});
  S.steer(s,1,0);
  S.advance(s,1/hz);
  const f=s.flight;
  assert.equal(f?.kind,'against');
  if(save){
    s.gk.y=s.ball.y+(f.y-s.ball.y)*(s.gk.x-s.ball.x)/(f.x-s.ball.x);
    playUntil(s,hz,()=>s.end);
    checkKeeper(s,true);
  }else{
    s.gk.y=f.y>344?280:408;
    checkCrossing(s,hz,true);
  }
}

for(const hz of [30,60,120]){
  // This pass used to slip through the moving defender between samples.
  const pass=S.make(1,771,false,0,true);
  assert(S.pass(pass,pass.blues[1],false,1));
  playUntil(pass,hz,()=>!pass.flight);
  assert.equal(pass.end?.kind,'cut');
  assert.equal(pass.contact?.player,pass.reds[1]);
  near(S.dist(pass.ball,pass.reds[1]),34,'interception');

  // One sprint used to overlap the keeper, the other lost the ball from afar.
  for(const seed of [669793038,78086938]){
    const s=S.make(0,seed,false,1,true);
    s.dash=true;
    S.steer(s,1,0);
    playUntil(s,hz,()=>s.end || s.clock>=2);
    if(seed===669793038)checkKeeper(s);
    else {
      assert.equal(s.end?.kind,'goal','a dribble beyond the keeper should score');
      assert.equal(s.contact,null);
      assert(s.ball.x-s.radius>915+1.8);
      assert.equal(s.review.shot,false);
      checkReview(s);
    }
  }
  for(const kid of [false,true]){
    // Two real shots that were awarded as goals with part of the ball in a post.
    for(const [seed,x,y,aim,post] of [[209,730,463,268,250],[209,730,463,270,250],[477,700,237,422,438]]){
      const s=S.make(0,seed,kid,0,true);
      S.run(s,x,y);
      playUntil(s,hz,()=>!s.target);
      assert(S.shoot(s,aim,1));
      playUntil(s,hz,()=>s.end);
      // At 270 the smaller adult ball now clears the upper post.
      if(aim===270&&!kid){
        assert.equal(s.end?.kind,'goal');
        assert(s.ball.x-s.radius>916.8);
      }else checkPost(s,post);
    }
    // A 0.02-unit overlap occurs between frame samples. The same clearance
    // on the outside must let the ball through.
    for(const offset of [-.02,.02]){
      const s=S.make(0,209,kid,0,true);
      assert.equal(s.radius,kid?9:8);
      assert.equal(s.gk.reach,29.5);
      assert.equal(s.radius+s.gk.reach,kid?38.5:37.5);
      shoot(s,344,344+s.gk.reach+s.radius+offset);
      if(offset<0){
        playUntil(s,hz,()=>s.end);
        checkKeeper(s);
      }else checkCrossing(s,hz);
      for(const post of [250,438]){
        const a=S.make(0,209,kid,0,true);
        const y=post+(post===250?1:-1)*(a.radius+3.7+offset);
        shoot(a,y,688-post);
        playUntil(a,hz,()=>a.end);
        if(offset<0)checkPost(a,post);
        else assert.equal(a.end.kind,'goal');
      }
    }
    // Aiming outside the post should not bend the shot back into the goal.
    for(const y of [225,463]){
      const miss=S.make(0,209,kid);
      shoot(miss,y,344);
      playUntil(miss,hz,()=>miss.end);
      assert.equal(miss.end.kind,'wide');
      assert.equal(miss.contact,null);
    }
    // Shooting when the centre is already on the paint must never reverse the ball.
    const tap=S.make(0,209,kid,0,true);
    Object.assign(tap.ball,{x:915,y:344});
    tap.gk.y=276;
    assert(S.shoot(tap,300,1));
    playUntil(tap,hz,()=>tap.end);
    checkReview(tap);
    assert.equal(tap.end.kind,'goal');
    assert(tap.ball.x-tap.radius>915+1.8);
    checkDefense(kid,hz,true);
    checkDefense(kid,hz,false);
  }
}
console.log('✓ Interceptions, keeper saves, near misses, posts and whole-ball crossings in both directions at 30/60/120 Hz.');
