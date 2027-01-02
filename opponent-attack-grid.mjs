// Run this file unchanged in both builds. Default: 108 games per level.
// node opponent-attack-grid.mjs 1 1   (standard, one seed per combination)
// Decisions differ from match totals: not every shot goes through attack().
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','formations','five-ai','referee','ball-physics','impact',
  'ball-control','body-physics','net-physics','five'])await import('./'+n+'.js');
const F=Five,P=PitchScale,levels=[0,1,2],n=Number(process.argv[3]??6);
const selected=process.argv[2]===undefined?levels:[Number(process.argv[2])];
assert(Number.isInteger(n)&&n>0&&n<=6&&selected.every(v=>levels.includes(v)));
const attack=FiveAI.attack;
for(const level of selected){
  const totals={level,matches:0,goals:[0,0],shots:[0,0],attempts:0,byShirt:{},unpressuredLong:0};
  FiveAI.attack=s=>{
    const move=attack(s);
    if(move.kind==='shot'){
      const num=s.owner.num,b=s.ball;
      totals.attempts++;
      totals.byShirt[num]=(totals.byShirt[num]||0)+1;
      // Round to the precision of the match sample before classifying it.
      const nearest=Math.min(...s.teams[0].filter(p=>!p.gk).map(p=>Math.hypot(p.x-b.x,p.y-b.y)/P.unit));
      if(!s.setPiece&&!s.ballControl?.corner&&Number(P.goalDistance(b,1).toFixed(2))>=19&&
          Number(nearest.toFixed(1))>=3)totals.unpressuredLong++;
    }
    return move;
  };
  for(const id of Formations.ids)for(const kid of [true,false])for(const plan of F.plans)
    for(let i=0;i<n;i++){
      const s=F.make(kid,level,30,Object.values(Squad.lineup(kid)),Math.imul(2654435761,i)+2831);
      F.setTempo(s,1.25);F.setPlan(s,plan);Formations.set(s,id);F.start(s);
      const wait=.75+i*.115;
      for(let t=0;t<6700&&s.phase!=='end';t++){
        if(s.phase==='half')F.start(s);
        if(s.phase==='play'&&s.owner===s.user&&s.held>wait){
          const hint=s.kickoffTaker?{kind:'pass'}:F.suggestion(level?{...s,level:0}:s);
          if(hint||s.held>wait+.32)F.kick(s,hint?.kind||'pass',0);
        }
        F.advance(s,1/30);
      }
      assert.equal(s.phase,'end');
      totals.matches++;
      for(const team of [0,1]){
        totals.goals[team]+=s.score[team];
        totals.shots[team]+=s.stats[team].shots;
      }
    }
  FiveAI.attack=attack;
  console.log(JSON.stringify(totals));
}
