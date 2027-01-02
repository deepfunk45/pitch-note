// The production keyboard handlers and 120 Hz match share a virtual clock.
// Reproduce carrying the stick forward through a series of passes.
import assert from 'node:assert/strict';
class Surface extends EventTarget {
  dataset={}; style={}; classList={toggle(){}};
  focus(){} setPointerCapture(){}
  getBoundingClientRect(){return {width:500,height:360,left:16,top:8}}
  closest(){return null}
  matches(){return false}
  send(type,key){this.dispatchEvent(Object.assign(new Event(type),{key}))}
}
globalThis.window=new Surface();
globalThis.document={querySelector:()=>null};
let now=0;
globalThis.performance={now:()=>now};
Object.defineProperty(globalThis,'navigator',{configurable:true,value:{getGamepads:()=>[]}});
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','pad','broadcast','play-touch','five-input'])await import('./'+n+'.js');
const canvas=new Surface(),pad=new Surface(),actions=new Surface(),stick=new Surface(),card=new Surface();
stick.closest=sel=>sel==='.game-card'?card:null;
actions.children=['through','shoot','pass','dash','loft'].map(fiveKey=>({dataset:{fiveKey},classList:{toggle(){}}}));
pad.querySelector=selector=>selector==='.actions'?actions:selector==='.stick'?stick:new Surface();
window.Match={icon:()=>''};
const P=window.PitchScale,F=window.Five;
const down=key=>window.send('keydown',key),up=key=>window.send('keyup',key);
const tap=k=>{down(k);up(k)};
function start(i,level=0){
  now=0;
  const s=F.make(false,level,30,Object.values(window.Squad.lineup(false)),Math.imul(i,2654435761)+2831);
  F.setTempo(s,1.25);F.start(s);
  const ctrl=new AbortController();
  const input=window.FiveInput({canvas,pad,s,enabled:()=>s.phase==='play',pause(){},
    change(){F.change(s)},signal:ctrl.signal});
  return {s,input,close:()=>ctrl.abort()};
}
{
  const {s,input,close}=start(0);
  tap('x');
  assert(s.flight?.receiver);
  tap('z');assert.equal(input.intent().next,'shoot');
  tap('c');assert.equal(input.intent().next,'through');
  tap('Backspace');assert.equal(input.intent().next,null);
  F.advance(s,1,input.finishPass);
  assert.equal(s.stats[0].passes,1);assert.equal(s.user,s.owner);
  down('ArrowUp');up('ArrowUp');
  assert.equal(input.intent(100).vector.y,-1);
  assert.equal(input.intent(160).vector.y,0);
  now=175;down('z');input.poll(220);assert.equal(s.aim.kind,'shoot');
  tap('Backspace');up('z');assert(!s.aim);assert.equal(s.stats[0].shots,0);
  close();
}
function drive(i,level){
  const {s,input,close}=start(i,level);
  let seed=i*82371;
  const timing=[.9,1.2,1.1].map(v=>{
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return Math.round((v+(i?(seed/4294967296-.5)*.52:0))*60);
  });
  const range=()=>Math.hypot(P.right-s.ball.x,P.mid-s.ball.y)/P.unit;
  tap('x');down('ArrowRight');
  let due=timing[0],n=0,hints=0;
  for(let frame=0;frame<1020&&s.phase==='play'&&!s.possession&&!s.setPiece;frame++){
    now=frame*1000/60;
    if(frame>=due){
      if(n>=2&&range()<=22){
        tap('z');up('ArrowRight');due=Infinity;
      }else{
        const hint=F.suggestion(s,input.intent().vector);
        tap('x');
        if(hint?.receiver){
          assert.equal(s.flight.receiver,hint.receiver,'hint and actual receiver disagree');
          hints++;
        }
        due=frame+timing[Math.min(++n,2)];
      }
    }
    input.poll(now);
    F.advance(s,1/60,input.finishPass);
    if(s.stats[0].shots&&s.owner)break;
  }
  close();
  return [hints,+(s.stats[0].completed>=3),s.stats[0].shots,s.score[0]];
}
const attempts=process.env.PASS_GRID==='1'?48:12;
const total=Array.from({length:attempts},(_,i)=>drive(i)).reduce((a,b)=>a.map((v,i)=>v+b[i]));
const [hints,linked,shots,goals]=total;
console.log('XI directional keyboard passes', {attempts,hints,linked,shots,goals});
assert(hints>=attempts&&linked>attempts*.75);
assert(shots>attempts/3,'carry into shooting range');
assert(goals<attempts,'automatic wins');
const standard=Array.from({length:attempts},(_,i)=>drive(i,1)).reduce((a,b)=>a.map((v,i)=>v+b[i]));
const [hidden,chains,tries,scored]=standard;
console.log('XI standard directional passes',{attempts,hints:hidden,linked:chains,shots:tries,goals:scored});
assert.equal(hidden,0);
assert(chains>attempts*.6,'holding forward should still find support on standard');
assert(tries>attempts*.2&&scored<attempts,'standard should allow chances without automatic goals');

await import('./five-screen.js');
const {shotRange,distanceTip}=window.FiveScreen;
{
  const {s,input,close}=start(0);
  const guide=()=>shotRange(s,input.intent().next);
  assert.equal(guide(),null);
  tap('x');
  assert.match(guide().label,/受けたら 約\d+m/);
  tap('z');
  assert.equal(guide().queued,'ロングシュート予約');
  tap('Backspace');assert.equal(guide().queued,'');
  const p=d=>({x:P.right-d*P.unit,y:P.mid,team:0});
  const incoming={...s,flight:{...s.flight,meet:p(19)}};
  assert.equal(shotRange(incoming).label,'受けたら 約19m');
  assert.equal(shotRange(incoming).hint,'ゴール前！');
  assert.equal(shotRange({...incoming,kid:true}).hint,'ゴールまえ！');
  assert.equal(shotRange({...incoming,level:1}).hint,'');
  assert.equal(shotRange({...incoming,flight:{...incoming.flight,loft:true}}).hint,'');
  for(const change of [{possession:1},{drill:'loft'},{advantage:{}},{setPiece:{}},{eleven:false},
    {phase:'end'},{flight:{kind:'loose'}},{flight:{kind:'shot'}},{flight:{kind:'pass',receiver:s.teams[0][0]}}])
    assert.equal(shotRange({...s,...change}),null);
  const a={...s,shotLog:[p(34),p(44),p(13),{...p(55),team:1}]};
  assert.match(distanceTip(a),/3本中2本/);
  assert.doesNotMatch(distanceTip({...a,kid:true}),/\p{Script=Han}/u);
  assert.equal(distanceTip({...a,score:[1,0]}),'');
  assert.equal(distanceTip({...a,level:1}),'');
  assert.equal(distanceTip({...a,shotLog:[p(16),p(35)]}),'');
  assert(Math.abs(P.goalDistance({x:P.left+19*P.unit,y:P.mid},1)-19)<1e-9);
  close();
}

// First Easy XI possession. Same clock, plan and seed in each pair. These
// synthetic routes compare two different input sequences, capped at 20 seconds.
function openingRange(useRange){
  const metres=P.goalDistance;
  let trials=0,shots=0,goals=0,distance=0,error=0,passes=0;
  for(let gap=6;gap<=24;gap+=3)for(const plan of F.plans){
    const {s,input,close}=start(trials++);
    F.setPlan(s,plan);
    let key,expected;
    for(let frame=0;frame<1200&&s.phase==='play'&&!s.possession&&!s.setPiece;frame++){
      now=frame*1000/60;
      if(frame%gap===3&&key){up(key);key=null} // 50 ms tap
      if(!s.stats[0].shots&&frame%gap===0){
        const range=metres(s.flight?.meet||s.flight||s.ball);
        key=useRange?(range<22?'z':'x'):'xxxcxz'[frame/gap];
        if(key==='z')expected=range;
        if(key)down(key);
      }
      input.poll(now);
      F.advance(s,1/60,input.finishPass);
      if(s.stats[0].shots&&s.owner)break;
    }
    close();
    passes+=s.stats[0].completed;
    const shot=s.shotLog[0];
    if(!shot)continue;
    shots++;goals+=s.score[0];
    distance+=metres(shot);
    error+=Math.abs(metres(shot)-expected);
  }
  assert(shots>0,'Opening sequence never produced a shot');
  const mean=n=>+(n/shots).toFixed(2);
  return {trials,passes,shots,goals,meanRange:mean(distance),meanError:mean(error)};
}
const fixedOpening=openingRange(false),timedOpening=openingRange(true);
console.log('XI opening 100–400 ms taps',{fixedOpening,timedOpening});
assert(timedOpening.meanError<2,'Projected reception should approximate release distance');
assert(timedOpening.meanRange<24&&timedOpening.shots>=timedOpening.trials/3);
assert(timedOpening.goals>0&&timedOpening.goals<timedOpening.shots);
