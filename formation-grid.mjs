// Same pass/shot policy and fixed seeds for each formation and attacking plan.
// The easy hint chooses the command only. Passes, defenders, shots and keeper
// still use the real match level. Distances are in metres along the pitch.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','formations','five-ai','referee','ball-physics','impact',
  'ball-control','body-physics','net-physics','five'])await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit;
const level=+(process.argv[2]||0),seeds=+(process.argv[3]||6);
const systems=process.argv[4]?process.argv[4].split(',').map(Number):Formations.ids;
assert(systems.every(id=>Formations.ids.includes(id))&&seeds>0&&seeds<=200);
function game(kid,plan,id,seed){
  const s=F.make(kid,level,30,Object.values(Squad.lineup(kid)),Math.imul(2654435761,seed)+2831);
  F.setTempo(s,1.25);F.setPlan(s,plan);Formations.set(s,id);F.start(s);
  const wait=.75+(seed%6)*.115;
  const row={goals:0,against:0,shots:0,samples:0,width:0,backs:0,pivot:0,inside:0,collisions:0};
  for(let frame=0;frame<6700&&s.phase!=='end';frame++){
    if(s.phase==='half')F.start(s);
    if(s.phase==='play'&&s.owner===s.user&&s.held>wait){
      const hint=s.kickoffTaker?{kind:'pass'}:F.suggestion(level?{...s,level:0}:s);
      if(hint||s.held>wait+.32)F.kick(s,hint?.kind||'pass',0);
    }
    F.advance(s,1/30);
    if(frame%6!==0||s.phase!=='play'||s.possession||s.kickoffTaker||s.setPiece||
       s.flight?.restart||s.ballControl?.corner||s.teams[0].length!==11||s.ball.x<450)continue;
    const a=s.bySlot[0];
    const base=(a[2].x+a[3].x)/2;
    row.width+=Math.abs(a[1].y-a[4].y)/m;
    row.backs+=((a[1].x+a[4].x)/2-base)/m;
    row.pivot+=(a[5].x-base)/m;
    row.inside+=Math.abs(a[8].y-a[10].y)/m;
    for(const p of a)for(const q of a)if(p.slot<q.slot&&Math.hypot(p.x-q.x,p.y-q.y)<2*m)row.collisions++;
    row.samples++;
  }
  assert.equal(s.phase,'end');assert(!s.players.some(p=>!isFinite(p.x+p.y)));
  row.goals=s.score[0];row.against=s.score[1];row.shots=s.stats[0].shots;
  return row;
}
for(const id of systems){
  const all=[];
  for(const kid of [true,false])for(const plan of F.plans){
    const games=Array.from({length:seeds},(_,i)=>game(kid,plan,id,i));all.push(...games);
    const sum=k=>games.reduce((n,r)=>n+r[k],0);
    console.log([Formations.read(id).name,kid?'kid':'adult',plan,seeds,
      games.filter(g=>g.shots).length,games.filter(g=>g.goals).length,sum('shots'),sum('goals'),sum('against')].join(' '));
  }
  const sum=k=>all.reduce((n,r)=>n+r[k],0);
  const mean=k=>+(sum(k)/sum('samples')).toFixed(2);
  console.log(JSON.stringify({formation:Formations.read(id).name,level,games:all.length,
    withShot:all.filter(g=>g.shots).length,withGoal:all.filter(g=>g.goals).length,
    shots:sum('shots'),goals:sum('goals'),against:sum('against'),
    samples:sum('samples'),wideBacks:mean('width'),backHeight:mean('backs'),
    anchorHeight:mean('pivot'),wingWidth:mean('inside'),closePairs:mean('collisions')}));
}
