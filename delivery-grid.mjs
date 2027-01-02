// Compare opposing deliveries under identical human-side commands. The observer
// samples just before player motion and leaves the match RNG alone.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
    'body-physics','net-physics','five'])await import('./'+n+'.js');
const mark=FiveAI.mark;
const F=Five,P=PitchScale,m=P.unit,players=Object.values(Squad.lineup(false));
// A "clear lane" is a descriptive proxy, not a prediction of ball possession.
// Measure to the actual target including its lead. Check both the current
// defender positions and current velocity projected ahead by at most 0.5 s.
function gap(s,f){
  const x=s.ball.x,y=s.ball.y,dx=f.x-x,dy=f.y-y,d=Math.hypot(dx,dy)||1;
  let min=100;
  for(const p of s.teams[0]){
    const u=p.x-x,v=p.y-y;
    for(const lead of [0,Math.max(0,Math.min(.5,(u*dx+v*dy)/(d*18*m)))]){
      const a=u+p.vx*lead,b=v+p.vy*lead,t=Math.max(0,Math.min(1,(a*dx+b*dy)/(d*d)));
      min=Math.min(min,Math.hypot(a-dx*t,b-dy*t)/m);
    }
  }
  return min;
}
function sample(level,n=24){
  const r={level,matches:n,passes:0,completed:0,lofts:0,through:0,long:0,
    longLoft:0,longClear:0,longClearLoft:0,wide:0,wideLoft:0,cutback:0,cutLoft:0,
    clear:0,clearLoft:0,clear5:0,clear5Loft:0,loftPairs:0,maxRun:0,maxLofts:0,
    loftWon:0,groundWon:0,longWon:0,longClearWon:0,
    ownShots:0,ownGoals:0,cpuShots:0,cpuGoals:0,allLofts:0,allPasses:0};
  for(let i=0;i<n;i++){
    let seed=Math.imul(i+7351,82371)>>>0;
    const next=()=>.75+((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)*.575;
    const s=F.make(false,level,30,players,Math.imul(7351+i,2654435761)+2831);
    F.start(s);F.setTempo(s,1.25);
    let first=true,wait=next(),run=0,prev=null,action=null,lofts=0;
    function trace(){
      const f=s.flight;
      if(action&&(prev!==f||f.kind!=='pass'||s.phase!=='play')){
        if(s.stats[1].completed>action.before){
          r.completed++;
          if(action.long&&!action.through){r.longWon++;if(action.open)r.longClearWon++}
          if(prev.loft)r.loftWon++;else r.groundWon++;
        }else run=0;
        action=null;
      }
      if(s.phase!=='play'||!s.possession||s.kickoffTaker||s.setPiece||f?.restart||f?.from?.gk||f?.kind==='shot'||f?.kind==='loose')run=0;
      if(f&&f!==prev&&f.kind==='pass'&&f.from.team&&!f.from.gk&&f.receiver&&!f.restart&&s.restartTouch?.kind!=='kickoff'){
        const long=Math.hypot(f.receiver.x-f.from.x,f.receiver.y-f.from.y)>236;
        const wide=f.from.x<355&&Math.abs(f.from.y-P.mid)>120&&Math.abs(f.receiver.y-P.mid)<89;
        const cuts=wide&&f.x>f.from.x;
        const room=gap(s,f),open=room>=3;
        const loft=Number(f.loft);
        r.passes++;r.lofts+=loft;lofts+=loft;
        if(f.through)r.through++;
        if(!f.through&&long){r.long++;r.longLoft+=loft;if(open){r.longClear++;r.longClearLoft+=loft}}
        if(wide){r.wide++;r.wideLoft+=loft}
        if(cuts){r.cutback++;r.cutLoft+=loft}
        if(!f.through&&open){r.clear++;r.clearLoft+=loft}
        if(!f.through&&room>=5){r.clear5++;r.clear5Loft+=loft}
        if(loft){if(run++)r.loftPairs++;r.maxRun=Math.max(r.maxRun,run)}
        else run=0;
        action={long,open,through:f.through,before:s.stats[1].completed};
      }
      prev=f;
    }
    FiveAI.mark=state=>{trace();return mark(state)};
    for(let k=0;k<6500&&s.phase!=='end';k++){
      if(s.phase==='half')F.start(s);
      if(s.phase==='play'&&s.owner===s.user&&s.held>wait){
        const hint=s.kickoffTaker?{kind:'pass'}:F.suggestion({...s,level:0});
        if(hint||s.held>wait+.32){
          if(F.kick(s,hint?.kind||'pass',0,{},first&&i%2?s.bySlot[0][7]:null)){
            first=false;wait=next();
          }
        }
      }
      F.advance(s,1/30);
    }
    trace();
    assert.equal(s.phase,'end');
    r.maxLofts=Math.max(lofts,r.maxLofts);
    r.ownGoals+=s.score[0];r.cpuGoals+=s.score[1];
    r.ownShots+=s.stats[0].shots;r.cpuShots+=s.stats[1].shots;
    r.allLofts+=s.stats[1].lofts;r.allPasses+=s.stats[1].passes;
  }
  FiveAI.mark=mark;
  console.log(JSON.stringify(r));
}
for(const level of process.argv[2]?[Number(process.argv[2])]:[0,1])sample(level,+process.argv[3]||24);
