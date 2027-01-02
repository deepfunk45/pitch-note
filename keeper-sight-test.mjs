// At contact a keeper can see the ball, but cannot know the chosen aim.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+n+'.js');
const F=Five,A=FiveAI,P=PitchScale,m=P.unit;
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' differs from '+b);
function fixture(team=0,eleven=true,kid=false,level=0){
  const s=F.make(kid,level,30,eleven?Object.values(Squad.lineup(kid)):[],2074);
  F.start(s);
  s.kickoffTaker=null;
  const goal=team?P.left:P.right,dir=team?-1:1;
  const g=s.teams[1-team][0],q=s.teams[1-team][1];
  for(const side of s.teams)for(const p of side)Object.assign(p,{x:500,y:P.mid+12*m,vx:0,vy:0});
  const b=s.ball;
  Object.assign(b,{x:goal-dir*16*m,y:P.mid});
  s.owner=s.user=s.teams[team][3];s.possession=team;
  Object.assign(s.owner,{x:b.x-dir*.55*m,y:b.y,dx:dir,dy:0});
  Object.assign(g,{x:goal-dir*3*m,y:P.mid});
  return {s,b,q,g,dir,goal};
}
for(const team of [0,1]){
  const {s,b,q,g,dir,goal}=fixture(team);
  near(A.sight(s,g),1);
  g.vy=2*m;near(A.sight(s,g),.5);
  g.vy=0;g.vx=-dir*4*m;near(A.sight(s,g),0);
  g.vx=0;g.y+=2*m;near(A.sight(s,g),0);
  b.y+=16*m*2/3;assert(A.sight(s,g)>.45,'in line on a wide angle');
  g.y=b.y=P.mid;
  Object.assign(q,{x:b.x+dir*5*m,y:P.mid});
  near(A.sight(s,g),0);
  q.y+=.725*m;near(A.sight(s,g),.5);
  q.y=P.mid;q.x=b.x-dir*m;near(A.sight(s,g),1);
  q.x=g.x+dir*m;near(A.sight(s,g),1);
  b.x=goal-dir*9*m;near(A.sight(s,g),0);
  b.x=goal-dir*24*m;near(A.sight(s,g),0);
}
function fire({screen=false,back=false,axis=0,power=0,mode='',kid=false,level=0}={}){
  const {s,b,g,q}=fixture(0,mode!=='small',kid,level);
  if(screen)Object.assign(q,{x:b.x+6*m,y:b.y});
  if(back)s.owner.dx=-1;
  if(mode==='drill')s.drill='shoot';
  if(mode==='corner')s.ballControl={corner:{marker:q}};
  if(mode==='fk')s.setPiece={kind:'freeKick'};
  if(mode==='pk')s.setPiece={kind:'penalty',diveSide:1};
  F.aim(s,'shoot',power,{y:axis});
  const aim=s.aim;
  assert(F.kick(s,'shoot',power,{y:axis}));
  for(const k of ['x','y','vx','vy','goalZ'])near(s.flight[k],aim[k]);
  return {s,g,f:s.flight,q};
}
for(const kid of [true,false])for(const level of [0,1,2]){
  const clear=fire({kid,level}),blocked=fire({kid,level,screen:true});
  near(clear.f.sight,1);near(blocked.f.sight,0);
  const delay=[kid?.3:.27,.215,.16][level];
  blocked.q.y+=5*m; // A defender moving later cannot change the original view.
  for(const {s,g,f} of [clear,blocked]){
    f.elapsed=.125;assert.equal(A.target(s,g).speed,0);
    f.elapsed=delay-.01;assert.equal(A.target(s,g).speed>0,f===clear.f);
    f.elapsed=delay+.01;assert(A.target(s,g).speed>0);
    const expected=A.target(s,g);
    f.y=2*P.mid-f.y;f.goalZ+=m;
    assert.deepEqual(A.target(s,g),expected);
  }
}
const offset=opts=>Math.abs(fire(opts).f.y-P.mid);
near(offset({})-offset({back:true}),.38*m*5/6);
for(const axis of [-1,-.5,.5,1])for(const power of [0,1]){
  const a=fire({axis,power}),b=fire({axis,power,back:true});
  near(a.f.y,b.f.y);near(a.f.sight,1);near(b.f.sight,1);
}
for(const mode of ['small','drill','corner','fk','pk']){
  assert.equal(fire({mode}).f.sight,undefined);
  near(offset({mode}),offset({mode,back:true}));
}
console.log('✓ Keeper visibility, balance, screened reactions, neutral turns and manual placement');
