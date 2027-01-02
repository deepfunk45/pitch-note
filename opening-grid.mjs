// Non-interactive comparison for XI standard and hard. The easy guide on a copy
// supplies only the kind of action. The actual pass, shot and opposition
// all use the selected difficulty. No movement or defensive input.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five'])await import('./'+n+'.js');
const F=Five,members=Object.values(Squad.lineup(false)),count=48;
const spread=process.argv.includes('--spread');
const level=process.argv.includes('--hard')?2:1;
const totals={level,matches:count,shooters:{},lastPasses:{},firstTouches:{},parryResults:{},withShot:0,goals:0,conceded:0};
function add(map,key){map[key]=(map[key]||0)+1}
for(let i=0;i<count;i++){
  const wait=.75+(spread?((i*17)%count)*.575/(count-1):(i%6)*.115);
  const s=F.make(false,level,30,members,Math.imul(2654435761,i)+2831);
  F.start(s);F.setTempo(s,1.25);
  let first=false;
  for(let n=0;n<6500&&s.phase!=='end';n++){
    if(s.phase==='half'){
      if(!first)add(totals.firstTouches,'noAttempt');
      F.start(s);
    }
    if(s.phase==='play'&&s.owner===s.user&&s.held>wait){
      const hint=s.kickoffTaker?{kind:'pass'}:F.suggestion({...s,level:0});
      if(hint||s.held>wait+.32){
        const player=s.user;
        if(F.kick(s,hint?.kind||'pass',0)&&s.half===1&&!first&&s.flight?.kind==='shot'){
          first=true;
          add(totals.shooters,player.num);
          add(totals.lastPasses,(s.previousPass?.num??'none')+' → '+player.num);
          // Follow the same initial shot without consuming a random
          // number or moving the live match. Record its first contact.
          const test=structuredClone({...s,random:null});
          test.random=()=>.5;
          const event=test.events.length;
          for(let j=0;j<120&&test.phase==='play'&&test.flight?.kind==='shot';j++)F.advance(test,1/30);
          const hit=test.events.slice(event).find(v=>['parry','goal','save','block','post','bar'].includes(v));
          add(totals.firstTouches,hit||test.setPiece?.kind||'other');
          if(hit==='parry'){
            // Continue the copy only to the next possession or stoppage.
            for(let j=0;j<150&&test.phase==='play'&&!test.owner;j++)F.advance(test,1/30);
            const result=test.setPiece?.kind||(test.phase==='goal'?'goal':
              test.owner?.gk?'keeper':test.owner?test.owner.team?'defence':'attack':'unresolved');
            add(totals.parryResults,result);
          }
        }
      }
    }
    F.advance(s,1/30);
  }
  assert.equal(s.phase,'end');
  totals.withShot+=+(s.stats[0].shots>0);
  totals.goals+=s.score[0];totals.conceded+=s.score[1];
}
const sum=map=>Object.values(map).reduce((n,v)=>n+v,0);
assert.equal(sum(totals.firstTouches),count);
assert.equal(sum(totals.shooters)+(totals.firstTouches.noAttempt||0),count);
assert.equal(sum(totals.lastPasses),sum(totals.shooters));
assert.equal(sum(totals.parryResults),totals.firstTouches.parry||0);
console.log(spread?'48 hold timings':'6 hold timings',totals);
