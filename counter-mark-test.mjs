// Use a real intercepted pass on either wing. No target or opponent
// input is exposed to the covering defender.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','formations','five-ai','referee','ball-physics','impact',
  'ball-control','body-physics','net-physics','five'])await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)/m;
const place=(p,x,y)=>Object.assign(p,{x:P.left+m*x,y:P.mid+m*y,vx:0,vy:0});
function lose(level,system,side){
  const s=F.make(false,level,30,Object.values(Squad.lineup(false)),2831);
  Formations.set(s,system);F.start(s);
  const [blue,red]=s.teams;
  s.kickoffTaker=null;s.owner=s.user=blue[6];s.clock=6;
  for(const p of s.players)place(p,p.team?86:15,side*(p.slot*5-27));
  place(blue[6],49,side*12);place(s.ball,49.6,side*12);
  place(blue[7],67,side*12);place(red[5],59,side*12);
  place(blue[5],48,side*9);place(blue[2],32,-side*8);
  place(blue[3],32,side*8);place(red[9],37,side);
  BallControl.acquire(s,s.owner,null,true);
  F.kick(s,'pass',0,{},blue[7]);
  for(let i=0;i<120&&s.flight;i++)F.advance(s,1/120);
  assert.equal(s.owner,red[5]);assert.equal(s.stats[1].steals,1);
  FiveAI.mark(s);
  return s;
}
const closest=s=>Math.min(...s.teams[0].slice(1).map(p=>dist(p,s.teams[1][9])));
const measured=[];
for(const level of [0,1,2])for(const system of Formations.ids)for(const side of [-1,1]){
  const s=lose(level,system,side),[blue,red]=s.teams,runner=red[9],d=s.marking;
  if(!level){assert(!d&&!s.ballControl.counterUntil);continue}
  const marker=blue[d.lanes.indexOf(runner)];
  assert(marker&&marker!==s.user&&marker!==d.cover&&marker!==d.press);
  assert.equal(d.lanes.filter(Boolean).length,1);
  const t=FiveAI.target(s,marker);
  assert(dist(t,runner)<dist(FiveAI.target({...s,marking:null},marker),runner));

  // Run the same interception and opponent AI with the recovery rule disabled.
  const base=lose(level,system,side),game=lose(level,system,side);
  delete base.ballControl.counterUntil;
  base.marking=null;
  F.advance(base,1);F.advance(game,1);
  measured.push({level,system,side,base:+closest(base).toFixed(2),tracked:+closest(game).toFixed(2)});
  assert(closest(game)<closest(base)-.5,'close the middle without a speed boost');

  F.select(s,marker);FiveAI.mark(s);
  assert.equal(s.user,marker);assert(!s.marking?.lanes[marker.slot]);
  F.setDefense(s,1);FiveAI.mark(s);assert(s.marking.highLine);
  F.setDefense(s,2);FiveAI.mark(s);assert(!s.marking);
  F.setDefense(s,0);s.motionTime+=2;FiveAI.mark(s);assert(!s.marking);
}
for(const mode of ['covered','wide','offside']){
  const s=lose(1,0,1);
  if(mode==='covered')place(s.teams[0][2],36,1);
  if(mode==='wide')place(s.teams[1][9],37,20);
  if(mode==='offside')place(s.teams[1][9],5,1);
  s.marking=null;FiveAI.mark(s);
  assert(!s.marking,'leave '+mode+' runner alone');
}
if(process.argv.includes('--report'))console.table(measured);
console.log('✓ Central outlet on a midfield interception, manual switch and defensive plans');
