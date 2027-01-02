// The same crossing drives a live paint and an out-of-order replay seek.
// Observe pitch-space display copies independently of the two camera paths.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
globalThis.Path2D=class{};
for(const n of ['soccer','squad','match-roles','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','broadcast','players','five-field','match-replay'])await import('./'+n+'.js');
const F=Five,g=PitchScale,dt=1/120,noop=()=>{};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const canvas=new Proxy({},{get:()=>noop});
let scene,time;
window.Broadcast.create=()=>({
  pt:({x,y})=>({x,y,k:1}),lens:{height:640},begin(s){scene=s;return canvas},
  players(s,t,p,live,gesture){
    assert.equal(p,s.user);assert(!live);
    if(!s.goalHero)return;
    time=t;
    for(const q of s.players)assert.equal(gesture(q),q.goalPose);
  }
});
function joints(p){
  const boots=[],hands=[];
  let path,head;
  const c=new Proxy({
    beginPath(){path=[]},moveTo(x,y){path.push({x,y})},lineTo(x,y){path.push({x,y})},
    stroke(){
      for(const pt of path)assert(Number.isFinite(pt.x+pt.y));
      if(this.strokeStyle==='#0c1830')boots.push(path[1]);
      if(path.length===3)hands.push(path[2]);
    },
    ellipse(x,y,w,h){if(w===4.16&&h===4.92)head={x,y}},
    createLinearGradient:()=>({addColorStop:noop})
  },{get:(o,k)=>o[k]??noop});
  drawFootballer(c,{...p,x:0,y:0},p.goalPose.goalAge,1,null,
    {eleven:true,depth:.94,pixelHeight:25,...p.goalPose});
  assert.equal(boots.length,2);assert.equal(hands.length,2);assert(head);
  return {boots,hands,head};
}
const paint=makeFiveField({},false);
for(const team of [0,1])for(const kid of [false,true]){
  const s=F.make(kid,0,30,Object.values(Squad.lineup(kid)),333);
  F.start(s);
  const shooter=s.teams[team][9],runner=s.teams[team][10],keeper=s.teams[1-team][0];
  const dir=team?-1:1;
  s.owner=null;s.lastTouch=shooter;s.possession=team;
  Object.assign(s.ball,{x:team?87:913,y:g.mid-g.corner});
  s.flight={from:shooter,receiver:null,vx:dir*300,vy:0,kind:'shot',elapsed:0};
  F.advance(s,dt);F.advance(s,dt);
  assert.equal(s.phase,'goal');
  Object.assign(shooter,{x:500+dir*300,y:320,vx:dir*24,vy:0,dx:dir,dy:0,speed:.4});
  Object.assign(runner,{x:500+dir*258,y:360,vx:0,vy:0,speed:0});
  keeper.dive=1;
  const rec=MatchReplay.recorder(s);
  const snapshot=()=>JSON.stringify([s.players,s.ball,s.net,s.goals,s.score,s.clock,s.stats,s.input,s.phaseTime]);
  let peak,land;
  for(let i=0;i<196;i++){
    if(i)F.advance(s,dt);
    rec.tick();
    if(i%12&&i!==195)continue;
    const before=snapshot();
    paint(s,81+i*dt,false);
    assert.equal(snapshot(),before);
    assert.equal(scene.goalSource,s);assert.equal(scene.ball,s.ball);assert.equal(scene.net,s.net);
    const hero=scene.goalHero;
    assert.equal(hero,scene.players[s.players.indexOf(shooter)]);
    assert.equal(scene.user,scene.players[s.players.indexOf(s.user)]);
    assert.equal(time,s.phaseTime);
    assert.notEqual(hero,shooter);
    assert.equal(hero.goalPose.hero,true);
    const neighbour=scene.players[s.players.indexOf(runner)];
    assert(neighbour.goalPose.join);
    for(const q of scene.players){
      assert(Number.isFinite(q.x+q.y+q.speed+q.step+q.dx+q.dy));
      assert(q.x>=g.left&&q.x<=g.right&&q.y>=g.top&&q.y<=g.bottom);
      if(i===0)assert.equal(distance(q,s.players[scene.players.indexOf(q)]),0);
    }
    if(i===48){
      const save=scene.players[s.players.indexOf(keeper)].goalPose;
      assert.equal(save.landing,1);assert(save.dive>keeper.dive&&save.dive<=1);
    }
    if(i===96){
      peak={...scene,ball:{...scene.ball}};
      assert(neighbour.speed>.1&&neighbour.step>runner.step);
      assert(distance(neighbour,hero)<distance(runner,hero));
    }
    if(i===195){
      land=scene;
      assert.equal(hero.speed,0);
      assert(distance(neighbour,hero)<distance(runner,hero)-3*g.unit);
    }
  }
  const top=joints(peak.goalHero),end=joints(land.goalHero);
  assert(top.head.y<end.head.y-6);
  assert(Math.min(...top.hands.map(p=>p.y))<top.head.y-5);
  assert(Math.max(...top.boots.map(p=>p.y))<Math.max(...end.boots.map(p=>p.y))-3);
  const clip=rec.clips.get(0),play=MatchReplay.player({},clip);
  assert.deepEqual(clip.goal,s.goals[0]);assert.notEqual(clip.goal,s.goals[0]);
  const replay=()=>{play.draw(1.6);return scene};
  const seen=replay();
  play.draw(.12);assert.deepEqual(replay(),seen);
  assert.equal(seen.goalHero.num,shooter.num);
  assert(distance(seen.ball,peak.ball)<.0001);
  assert.equal(seen.ball.z,peak.ball.z);
  for(const [i,q] of seen.players.entries()){
    const live=peak.players[i];
    assert(distance(q,live)<.0001);
    assert(Math.abs(q.step-live.step)<.0001);
    assert(Math.abs(q.goalPose.reaction-live.goalPose.reaction)<.0001);
  }
  const log=structuredClone(clip.goal);
  s.goals[0].own=true;s.goals[0].num=keeper.num;
  runner.x=team?g.left+3:g.right-3;runner.y=g.mid;
  paint(s,100,false);assert.equal(scene.goalHero.num,runner.num);
  assert.deepEqual(clip.goal,log);assert.deepEqual(replay(),seen);
  paint(s,100,true);assert.equal(scene,s);
  const five={...s,eleven:false};paint(five,100,false);assert.equal(scene,five);
}
console.log('✓ Goal run-out, scorer jump, support runs, keeper landing, own goals, replay seeks and reduced motion');
