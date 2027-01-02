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
for(const n of ['soccer','squad','formations','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','pad','broadcast','play-touch','five-input'])await import('./'+n+'.js');
const canvas=new Surface(),pad=new Surface(),actions=new Surface(),stick=new Surface(),card=new Surface();
stick.closest=sel=>sel==='.game-card'?card:null;
actions.children=['through','shoot','pass','dash','loft'].map(fiveKey=>({dataset:{fiveKey},classList:{toggle(){}}}));
pad.querySelector=selector=>selector==='.actions'?actions:selector==='.stick'?stick:new Surface();
window.Match={icon:()=>''};
const P=window.PitchScale,F=window.Five;
const down=key=>window.send('keydown',key),up=key=>window.send('keyup',key);
const tap=k=>{down(k);up(k)};
function start(i,level=0,kid=false,system=0,seconds=30){
  now=0;
  const s=F.make(kid,level,seconds,Object.values(window.Squad.lineup(kid)),Math.imul(i,2654435761)+2831);
  F.setTempo(s,1.25);window.Formations.set(s,system);F.start(s);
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

// First possession with the actual keyboard handlers. Use the HUD range to
// choose X or Z while the next receiver is still moving. Vary the time
// between taps and the length of each press without reading the simulation's RNG.
function variedCombinations(){
  const trials=[];
  let seq=0;
  for(const kid of [false,true])for(const system of [0,1,2])for(const plan of F.plans)
    for(const gap of [18,28,38,48,58,68]){
      const id=seq++,{s,input,close}=start(id+870,0,kid,system);
      F.setPlan(s,plan);
      let rng=0x56a987+id*73419;
      const rand=()=>((rng=(Math.imul(1664525,rng)+1013904223)>>>0)/4294967296);
      let key,due=0,release=0,led=0,received=0,last;
      for(let frame=0;frame<1200&&s.phase==='play'&&!s.possession&&!s.setPiece;frame++){
        now=frame*1000/60;
        if(key&&frame>=release){up(key);key=null}
        if(!s.stats[0].shots&&frame>=due&&!key){
          const point=s.flight?.meet||s.flight||s.ball;
          key=P.goalDistance(point)<=22?'z':'x';
          due=frame+Math.max(14,Math.round(gap*(.7+.6*rand())));
          release=frame+Math.min(due-frame-2,Math.round(3+12*rand()));
          down(key);
        }
        input.poll(now);
        F.advance(s,1/60,()=>{
          if(s.owner&&!s.owner.team){
            if(last?.onRun&&s.owner===last.receiver)received++;
          }
          input.finishPass();
        });
        if(s.flight&&s.flight!==last){
          last=s.flight;
          if(last.onRun)led++;
        }
        if(s.stats[0].shots&&(s.owner||s.score[0]))break;
      }
      if(key)up(key);
      close();
      trials.push({kid,system,plan,gap,led,received,shots:s.stats[0].shots,goals:s.score[0],
        passes:s.stats[0].passes,completed:s.stats[0].completed});
    }
  const sum=(set,key)=>set.reduce((total,r)=>total+r[key],0);
  const report=set=>[set.length,...['shots','goals','passes','completed','led','received'].map(k=>sum(set,k))];
  console.log('First 20s, keyboard [trials, shots, goals, passes, completed, led, received]',report(trials));
  for(const field of ['kid','system','plan','gap'])for(const value of new Set(trials.map(t=>t[field])))
    console.log(field,value,report(trials.filter(t=>t[field]===value)).join(' '));
}
if(process.env.COMBINATION_GRID==='1')variedCombinations();

// Follow full matches across two starting grids. Compare repeated wide
// deliveries to the same centre forward with the first one in each game.
// PassBook observes the point of release and the actual first contact.
// Keep the last two starting grids separate from the tuning set.
const checks=process.env.REPEAT_GRID==='extended'?[870,23457,34567,67891,87461]:
  process.env.REPEAT_GRID==='1'?[870,23457,34567]:[];
for(const offset of checks){
  const shooters={};
  const away={shots:0,goals:0,within16:0,metres:0,wins:0,draws:0,losses:0};
  const range={games:0,scored:0,goals:0,shots:0,passes:0,completed:0};
  const first=[],repeat=[];
  for(const kid of [false,true])for(const system of [0,1,2])for(const plan of F.plans){
    const g=(system*2+plan+3*Number(kid))%6,gap=18+g*10,id=54*Number(kid)+18*system+6*plan+g;
    const {s,input,close}=start(id+offset,0,kid,system,45);
    F.setPlan(s,plan);
    let rng=0x56a987+id*73419,key,due=0,release=0,delivery,wide,seen=false;
    const rand=()=>((rng=(Math.imul(1664525,rng)+1013904223)>>>0)/4294967296);
    window.PassBook={
      release({flight:f,ball:b,previousPass,shotLog}){
        if(f.kind==='shot'&&f.from.team===1){
          const distance=P.goalDistance(b,1);
          away.shots++;away.metres+=distance;away.within16+=Number(distance<=16);
        }
        if(wide&&f.kind==='shot'&&f.from===wide.receiver&&wide.from===previousPass){
          const near=Math.min(...s.teams[1].filter(p=>!p.gk).map(p=>Math.hypot(p.x-b.x,p.y-b.y)/P.unit));
          (seen?repeat:first).push({log:shotLog,index:shotLog.length,near});
          seen=true;
        }
        wide=null;
        delivery=f.kind==='pass'&&!f.from.team&&!f.loft&&!f.restart&&
          Math.abs(b.y-P.mid)>=12*P.unit?f:null;
      },
      complete({flight:f,ball:b},p){
        if(delivery&&delivery===f&&!p.team&&p.num===9&&
            Math.abs(b.y-P.mid)<9*P.unit&&P.right-b.x<=22*P.unit)wide={from:f.from,receiver:p};
      }
    };
    for(let frame=0;frame<60*220&&s.phase!=='end';frame++){
      now=frame*1000/60;
      if(s.phase==='half'){input.clear();key=wide=null;F.start(s)}
      if(key&&frame>=release){up(key);key=null}
      if(s.phase==='play'&&frame>=due&&!key){
        const point=s.flight?.meet||s.flight||s.ball;
        key=!s.possession&&P.goalDistance(point)<=22?'z':'x';
        due=frame+Math.max(14,Math.round(gap*(.7+.6*rand())));
        release=frame+Math.min(due-frame-2,Math.round(3+12*rand()));
        down(key);
      }
      input.poll(now);F.advance(s,1/60,input.finishPass);
    }
    assert.equal(s.phase,'end');
    if(key)up(key);
    close();delete window.PassBook;
    for(const shot of s.shotLog)if(shot.team){
      const line=shooters[shot.num]??={attempts:0,within16:0,goals:0};
      line.attempts++;
      line.within16+=Number(P.goalDistance(shot,1)<=16);
      line.goals+=Number(!!shot.goal);
    }
    away.goals+=s.score[1];
    away[s.score[1]>s.score[0]?'wins':s.score[1]===s.score[0]?'draws':'losses']++;
    range.games++;range.scored+=Number(s.score[0]>0);range.goals+=s.score[0];
    for(const stat of ['shots','passes','completed'])range[stat]+=s.stats[0][stat];
  }
  const totals=rows=>({shots:rows.length,goals:rows.filter(r=>r.log[r.index].goal).length,
    nearest:rows.length?+(rows.reduce((sum,r)=>sum+r.near,0)/rows.length).toFixed(2):null});
  const {metres,...stats}=away;
  for(const [key,stat] of [['shots','attempts'],['within16','within16']])
    assert.equal(Object.values(shooters).reduce((n,line)=>n+line[stat],0),away[key]);
  console.log('Away attempts by shirt number',offset,shooters);
  console.log('Away XI',offset,stats,'mean shot distance',away.shots?(metres/away.shots).toFixed(2):null);
  console.log('Full XI keyboard matches',offset,range,'first',totals(first),'repeat',totals(repeat));
}
