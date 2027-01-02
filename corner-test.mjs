// Replay the same controls against different, visible corner formations.
// No injected saves, pass completions, receiver locations or goal outcomes.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+name+'.js');
const F=Five,P=PitchScale,m=P.unit,dt=1/120;
function corner(seed,side,kid=false,level=0){
  const s=F.make(kid,level,45,Object.values(Squad.lineup(kid)),Math.imul(seed+1,2654435769));
  F.start(s);
  if(!side)F.practice(s,'corner');
  else{
    // Last touched by a defender just before going over the goal line.
    const from=s.teams[1][3];
    Object.assign(s,{owner:null,kickoffTaker:null,lastTouch:from,possession:1,
      flight:{from,kind:'shot',vx:190,vy:0,vz:0,elapsed:1,drag:0}});
    Object.assign(s.ball,{x:P.right+s.radius+P.halfLine-.1,y:P.mid+side*18*m,z:0});
    F.advance(s,.81);
  }
  assert.equal(s.setPiece?.kind,'corner');
  return s;
}
function finish(s,cross,charge,delay){
  assert(F.kick(s,'loft',cross));
  const pass=s.flight;
  const live=()=>s.phase==='play'&&!s.setPiece&&s.possession===0;
  const shoot=()=>{
    if(!live()||s.owner!==pass.receiver)return;
    F.aim(s,'shoot',charge);
    const prediction=s.aim;
    assert(F.kick(s,'shoot',charge));
    for(const key of ['y','vx','vy','vz'])assert.equal(s.flight[key],prediction[key]);
  };
  // Use the same callback as a buffered shot in the match. If the cross
  // was cut out, never follow it with an input for a different player.
  for(let i=0;i<420&&s.flight===pass&&live();i++)F.advance(s,dt,delay?null:shoot);
  if(delay&&live()&&s.owner===pass.receiver){
    F.advance(s,delay);
    shoot();
  }
  for(let i=0;i<220&&live()&&!s.owner;i++)F.advance(s,dt);
  return s;
}
for(const [cross,charge,delay] of [[0,0,1.5],[0,0,0],[.55,.88,0],[1,1,0]]){
  let goals=0,shots=0,saves=0,blocks=0;
  for(const side of [-1,1]){
    let sideGoals=0,sideShots=0;
    for(let seed=0;seed<40;seed++){
      const s=finish(corner(seed,side),cross,charge,delay);
      sideGoals+=s.score[0];sideShots+=s.stats[0].shots;
      saves+=s.stats[1].saves;blocks+=s.stats[1].blocks;
    }
    // Check both the opportunity to finish and the chance of a goal
    // *given a shot*. Intercepting every cross cannot pass this test.
    assert(sideShots>=12&&sideGoals>0&&sideGoals<sideShots*.85,
      'CK '+[side,cross,charge,delay]+' scored '+sideGoals+' from '+sideShots+' shots');
    goals+=sideGoals;shots+=sideShots;
  }
  assert(blocks>0);
  if(!delay&&charge<1)assert(saves>0&&shots<80);
  console.log('✓ 80 corners',{cross,charge,delay,shots,goals,saves,blocks});
}
// The drill uses the same cross. A short corner still gets the usual time
// to settle without inheriting the marking scheme for a lofted cross.
for(const kid of [false,true])for(const level of [0,1,2]){
  const short=corner(5,0,kid,level);
  assert(F.kick(short,'pass',.2));
  const target=short.flight.receiver;
  for(let i=0;i<180&&short.flight;i++)F.advance(short,dt);
  assert.equal(short.owner,target);
  assert(!short.ballControl.corner);
  if(level<2)assert(short.space>=1.5);
  const s=corner(5,0,kid,level);
  assert(F.kick(s,'loft',.55));
  const f=s.flight,gk=s.teams[1][0],depth=P.right-gk.x;
  F.advance(s,.2);
  assert(!f.contest);
  F.advance(s,1.2);
  assert(f.marker&&f.cover&&f.marker!==f.cover);
  assert(P.right-gk.x>depth+m,'keeper should set for the incoming cross');
}
