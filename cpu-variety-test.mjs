// Preserve useful one-twos while avoiding the same quick return on a loop.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit;
function game(level,seed){
  const s=F.make(false,level,30,Object.values(Squad.lineup(false)),seed);
  F.start(s);F.setTempo(s,1.25);
  return s;
}
function place(p,x,y){p.x=P.left+x*m;p.y=P.mid+y*m}
for(const level of [0,1,2])for(const side of [-1,1]){
  const s=game(level,857),[blue,red]=s.teams;
  const a=red[9],b=red[6],c=red[7],marker=blue[2];
  s.kickoffTaker=null;
  s.random=()=>.5;
  for(const p of blue.slice(1))place(p,4+p.slot,p.slot%2?24:-24);
  for(const p of red.slice(1))place(p,79+p.slot,3*(p.slot-5));
  place(blue[0],2,0);place(marker,40,0);
  place(a,35,0);place(b,29,side*12);place(c,33,-side*12);
  function receive(p,from){
    Object.assign(s,{owner:p,previousPass:from,possession:p.team,held:.72});
    s.ball.x=p.x-.6*m;s.ball.y=p.y;
    FiveAI.mark(s);
  }
  const outlet=()=>FiveAI.attack(s).receiver;
  // The first return to a runner should be as attractive as before.
  receive(a,b);
  assert.equal(outlet(),b);
  receive(a,null);
  receive(b,a);
  receive(a,b);
  FiveAI.mark(s); // Multiple frames of possession do not erase the exchange.
  assert.equal(outlet(),c);
  // B is still a safe escape from pressure and available later in the move.
  place(marker,35.6,0);
  assert.equal(outlet(),b);
  place(marker,40,0);s.held=1.9;
  assert.equal(outlet(),b);
  // A turnover breaks the chain, even if the same two attackers reconnect.
  receive(blue[6],null);
  receive(a,b);
  assert.equal(outlet(),b);
}

// Play the first CPU possession after half-time with the normal physics,
// pass selection and first touches. Count completed passes, not intentions.
let oneTwos=0,quickRepeats=0,shots=0;
for(const level of [0,1,2])for(let i=0;i<6;i++){
  const s=game(level,Math.imul(2654435761,i)+2831);
  s.phase='half';s.clock=s.seconds;F.start(s);
  const chain=[s.owner];
  let held;
  for(let step=0;step<600&&s.phase==='play'&&s.possession===1&&!s.setPiece;step++){
    F.advance(s,1/30);
    if(s.flight?.kind==='shot'){shots++;break}
    if(s.flight?.kind==='pass')held=s.held;
    if(!s.owner||s.owner===chain.at(-1))continue;
    if(s.previousPass!==chain.at(-1))break;
    if(s.owner===chain.at(-2)){
      oneTwos++;
      if(chain.at(-3)===chain.at(-1)&&held<.9)quickRepeats++;
    }
    chain.push(s.owner);
  }
}
assert(oneTwos>=8&&shots>=3,'CPU should still link up and create chances');
assert(quickRepeats<=oneTwos*.2,'repeated quick returns should be uncommon');
console.log('✓ CPU one-twos, third-player runs, pressure and turnovers',{oneTwos,quickRepeats,shots});

// Compare the same input policy across versions. The high levels do not
// display a guide, so the virtual player consults a separate easy preview.
// Defensive input is neutral and no user is represented by these scores.
if(process.env.CPU_GRID==='1')for(const level of [0,1,2]){
  const result={level,matches:16,goals:0,conceded:0,quick:0,loops:0};
  for(let i=0;i<result.matches;i++){
    const s=game(level,Math.imul(2654435761,i)+2831),wait=.75+(i%6)*.115;
    let last=null,held=0,series=[],loop=false;
    for(let n=0;n<6500&&s.phase!=='end';n++){
      if(s.phase==='half')F.start(s);
      if(s.phase==='play'&&s.owner===s.user&&s.held>wait){
        if(s.kickoffTaker)F.kick(s,'pass',0);
        else{
          const hint=F.suggestion(level?{...s,level:0}:s);
          if(hint||s.held>wait+.32)F.kick(s,hint?.kind||'pass',0);
        }
      }
      F.advance(s,1/30);
      if(s.phase!=='play'||s.possession!==1||s.setPiece){
        series=[];last=null;loop=false;continue;
      }
      if(s.owner&&s.owner!==last){
        series.push(s.owner);
        const back=series.length>=4&&series.at(-1)===series.at(-3)&&series.at(-2)===series.at(-4);
        if(back&&held<.9)result.quick++;
        if(back&&!loop&&series.at(-5)===series.at(-3)){loop=true;result.loops++}
      }
      if(s.owner)held=s.held;
      last=s.owner;
    }
    assert.equal(s.phase,'end');
    result.goals+=s.score[0];result.conceded+=s.score[1];
  }
  console.log('XI CPU combinations',result);
}
