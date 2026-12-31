// Replay real button inputs for both clocks. A hold is not an automatic win,
// and waiting for a visible touch must work even with human reaction time.
import assert from 'node:assert/strict';
globalThis.window={};
await import('./squad.js');
await import('./goalkeeping.js');
await import('./soccer.js');
await import('./control.js');
const {Soccer:S,FootControls}=window;
const seedFor=i=>(Math.imul(2654435761,i)+2831)>>>0;

function replay(seed,kid,rank,live,hz,mode){
  const s=S.make(8,seed,kid,rank,live),input=FootControls(s);
  if(mode==='away')input.direction(-.8,1,0);
  else input.press(1,mode==='match'||mode==='timed'?'match':'press',0);
  if(mode==='dash')input.press(2,'dash',0);
  let cue=null;
  for(let frame=0;frame<hz*8&&!s.end;frame++){
    const now=frame*1000/hz;
    if(mode==='timed'&&input.holding('match')){
      if(cue===null && S.dist(s.owner,s.ball)>39)cue=now;
      if(cue!==null&&now>=cue+160){
        input.lift(1,now);
        input.press(1,'press',now);
      }
    }
    input.update(now);
    S.advance(s,1/hz);
    assert(Number.isFinite(s.ball.x+s.ball.y+s.clock));
  }
  assert(s.end,'Duel must resolve even if an assisted run catches its target.');
  assert(['won','lost'].includes(s.end.kind));
  if(mode==='timed'){
    assert(cue!==null&&s.end.win);
    assert.equal(s.contact?.player,s.user,'The defender must win the ball, not the keeper.');
  }
  return s;
}

for(const kid of [false,true]){
  const totals=[];
  for(let rank=0;rank<=3;rank++){
    const tally={press:0,dash:0,match:0,away:0,timed:0};
    const changes=new Set(),directions=new Set();
    for(let i=0;i<100;i++){
      const hz=[30,60,120][i%3],live=i%2===0;
      for(const mode of Object.keys(tally)){
        const s=replay(seedFor(i),kid,rank,live,hz,mode);
        tally[mode]+=Number(s.end.win);
        if(mode==='timed'){
          changes.add(s.duel.double);
          directions.add(s.duel.side);
        }
      }
    }
    assert.equal(changes.size,rank?2:1);
    assert.equal(directions.size,2);
    assert.equal(tally.timed,100);
    assert(tally.match<35&&tally.away<20);
    if(!kid||rank===3)assert(tally.press<15&&tally.dash<15);
    totals.push(tally);
  }
  if(kid)assert(totals[0].press>totals[3].press);
  console.log(kid?'Kids':'Adults',totals);
}

// With assistance released, study pauses. The live attacker keeps moving.
for(const live of [true,false]){
  const s=S.make(8,41,false,2,live),input=FootControls(s);
  input.press('thumb','match',0);
  S.advance(s,.45);
  input.clear();
  const clock=s.clock;
  S.advance(s,.25);
  assert.equal(s.clock>clock,live);
}
console.log('✓ 4,000 defensive duels, long touches, cutbacks, rushes and releases.');
