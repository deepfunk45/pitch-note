// node discipline-grid.mjs [firstSeed] [matches]. Compare identical controls
// in two builds, retaining the complete per-match results on stdout.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five'])await import('./'+name+'.js');
const F=Five,m=PitchScale.unit,rows=[];
const first=Number(process.argv[2]||6400),count=Number(process.argv[3]||96);
assert(Number.isSafeInteger(first)&&Number.isSafeInteger(count)&&count>1);
for(let i=0;i<count;i++){
  const level=i%3,kid=level===0,style=Math.floor(i/3)%4,seed=Math.imul(i+first,2654435761)+2831;
  const s=F.make(kid,level,30,Object.values(Squad.lineup(kid)),seed);
  F.start(s);F.setTempo(s,1.25);
  const wait=.8+((i*17)%count)*.48/(count-1);
  let tackles=0;
  for(let t=0;t<6500&&s.phase!=='end';t++){
    if(s.phase==='half')F.start(s);
    if(s.phase==='play'){
      if(s.owner===s.user&&s.held>wait){
        const hint=s.kickoffTaker?{kind:'pass'}:F.suggestion({...s,level:0});
        if(hint||s.held>wait+.32)F.kick(s,hint?.kind||'pass',0);
      }
      s.press=(style===1||style===3)&&s.possession===1;
      s.contain=style===2&&s.possession===1;
      // The last variant deliberately retries at every legal opportunity.
      if(style===3&&s.owner?.team===1&&!s.owner.gk&&Math.hypot(s.ball.x-s.user.x,s.ball.y-s.user.y)<1.7*m)
        tackles+=+F.tackle(s);
    }
    F.advance(s,1/30);
    assert(s.teams[0].includes(s.user)&&!s.user.gk);
    assert(!s.owner||s.players.includes(s.owner));
  }
  assert.equal(s.phase,'end');
  assert(!s.pendingCards?.length);
  rows.push({i,level,kid,style,seed,score:s.score,tackles,fouls:s.stats.map(q=>q.fouls),
    shots:s.stats.map(q=>q.shots),cards:s.cards||[],yellows:s.stats.map(q=>q.yellows||0),
    reds:s.stats.map(q=>q.reds||0),active:s.teams.map(t=>t.length)});
}
const summary=[0,1,2].map(level=>{
  const group=rows.filter(r=>r.level===level);
  const sum=key=>[0,1].map(team=>group.reduce((n,r)=>n+r[key][team],0));
  return {level,n:group.length,goals:sum('score'),shots:sum('shots'),fouls:sum('fouls'),
    yellows:sum('yellows'),reds:sum('reds'),tackles:group.reduce((n,r)=>n+r.tackles,0),
    ordinary:group.filter(r=>r.style!==3&&r.cards.length).length};
});
console.log(JSON.stringify({first,count,summary,rows}));
