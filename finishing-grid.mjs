// node finishing-grid.mjs [path/to/v89/source]
// Play v89 from seed in three workers. A separate match engine (the current
// checkout) tries each power on each identical ball, keeper and defender state.
// No saved fixtures. With no argument we read v89 from local git history.
// With a shallow clone or unpacked sources pass a trusted v89 checkout instead.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {runInThisContext} from 'node:vm';
import {isMainThread,Worker,workerData,parentPort} from 'node:worker_threads';

const dir=dirname(fileURLToPath(import.meta.url));
const base='62f406ae8e4683840f0e50d80fe74c49e73437c1';
const files=['soccer','squad','formations','five-ai','referee','ball-physics','impact',
  'ball-control','body-physics','net-physics','five'];
globalThis.window=globalThis;
async function loadEngine(source){
  for(const name of files){
    const file=name+'.js';
    if(source)await import(pathToFileURL(resolve(source,file)).href);
    else{
      const code=execFileSync('git',['show',base+':'+file],{cwd:dir,encoding:'utf8'});
      runInThisContext(code,{filename:file});
    }
  }
}

// The easy hint chooses only the command. Every actual kick uses hard.
// In the first cohort both buttons are tapped. In the other the pass
// charge is 24% and the shot charge is 59%. No movement or defensive input.
function collect(formation){
  const attempts=[];
  for(const charged of [false,true])for(const kid of [true,false])for(const plan of Five.plans){
    for(let i=0;i<(charged?2:6);i++){
      const index=i+(charged?301:0);
      const seed=Math.imul(2654435761,index)+2831;
      const s=Five.make(kid,2,30,Object.values(Squad.lineup(kid)),seed);
      Five.setTempo(s,1.25);Five.setPlan(s,plan);Formations.set(s,formation);Five.start(s);
      const wait=charged?.79+i*.14:.75+i*.115;
      for(let frame=0;frame<6700&&s.phase!=='end';frame++){
        if(s.phase==='half')Five.start(s);
        if(s.phase==='play'&&s.owner===s.user&&s.held>wait){
          const hint=s.kickoffTaker?{kind:'pass'}:Five.suggestion({...s,level:0});
          if(hint||s.held>wait+.32){
            const kind=hint?.kind||'pass';
            if(kind==='shoot'){
              const state=structuredClone({...s,random:null});
              attempts.push({formation,charged,kid,plan,index,state});
            }
            Five.kick(s,kind,charged?(kind==='shoot'?.59:.24):0);
          }
        }
        Five.advance(s,1/30);
      }
      assert.equal(s.phase,'end');
    }
  }
  return attempts;
}
function cohort(formation){
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:{formation,source:process.argv[2]}});
    worker.once('error',reject);
    worker.once('message',resolve);
    worker.once('exit',code=>{if(code)reject(new Error('Baseline worker exited '+code))});
  });
}
if(!isMainThread){
  await loadEngine(workerData.source);
  parentPort.postMessage(collect(workerData.formation));
}else{
  await loadEngine(dir);
  const attempts=(await Promise.all([0,1,2].map(cohort))).flat();
  report(attempts);
}

// One physics tick per step. Count only the first impact, never a rebound.
// v89 has no flight.stop. Map its ordered events to the same outcome names.
function attempt(state,power){
  const s=structuredClone(state);
  s.random=()=>.5; // Never draw from the generator used by the baseline game.
  assert(Five.kick(s,'shoot',power,{x:0,y:0}));
  const flight=s.flight,from=s.events.length;
  for(let i=0;i<500&&s.phase==='play'&&s.flight===flight&&!flight.stop;i++){
    Five.advance(s,1/(120*s.tempo));
  }
  assert(s.phase!=='play'||s.flight!==flight||flight.stop,'unresolved shot');
  const event=s.events.slice(from).find(name=>
    ['parry','goal','save','block','post','bar','deflect'].includes(name));
  const legacy=({save:'catch',deflect:'touch'})[event]||event||s.setPiece?.kind||'other';
  const stop=flight.stop;
  if(!stop)return legacy;
  if(stop.kind==='line')return event==='goal'?'goal':'other';
  if(stop.kind==='high'||stop.kind==='wide')return 'out';
  return stop.kind;
}

function report(attempts){
  // The seed set has 55 tap shots and 33 charged shots. Omit only direct
  // set pieces (seven free kicks and two penalties). Both profiles, all
  // formations and all plans count. Each power gets the same 79 attempts.
  const shots=attempts.filter(row=>!row.state.setPiece);
  assert.equal(attempts.filter(row=>!row.charged).length,55);
  assert.equal(attempts.filter(row=>row.charged).length,33);
  assert.equal(attempts.filter(row=>row.state.setPiece?.kind==='freeKick').length,7);
  assert.equal(attempts.filter(row=>row.state.setPiece?.kind==='penalty').length,2);
  assert.equal(shots.length,79);
  console.log('v89 hard XI, 108 tap + 36 charged matches, 88 shots, excluding 7 FK and 2 PK');
  console.log('Neutral direction at the same release instant. Strength is varied, not time held.');
  const results=[];
  for(const power of [59,78,88,95]){
    const bins=['<16','16–<22','≥22','all'].map(metres=>({
      power,metres,shots:0,goal:0,parry:0,catch:0,block:0,touch:0,post:0,bar:0,out:0,other:0
    }));
    for(const {state} of shots){
      const d=PitchScale.goalDistance(state.ball);
      const kind=attempt(state,power/100);
      for(const row of [bins[d<16?0:d<22?1:2],bins[3]]){
        row.shots++;
        row[Object.hasOwn(row,kind)?kind:'other']++;
      }
    }
    results.push(...bins);
  }
  console.table(results);
}
