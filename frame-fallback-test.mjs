// Drive the real match loop with separate browser, timer and physics clocks.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
Math.random=()=>.371;
const store=new Map();
globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
for(const n of ['soccer','squad','match-roles','match-board','five-ai','referee','ball-physics','impact',
  'ball-control','body-physics','net-physics','five','match','interval','five-screen'])await import('./'+n+'.js');
class Element{
  children=new Map();style={};dataset={};
  classList={toggle(){},add(){},remove(){}};
  addEventListener(key,fn){this[key]=fn}
  querySelector(q){
    if(!this.children.has(q))this.children.set(q,new Element());
    return this.children.get(q);
  }
  querySelectorAll(){return []}
  setAttribute(){}
  showModal(){this.open=true}
  close(){this.open=false}
  focus(){}
}
let now=1000,focused=true,id=0,raf,timer,cost=0,root,state,meter,polls,steps,frames,phase,ends=0;
const events={};
Object.assign(globalThis,{
  performance:{now:()=>now},location:{search:'?perf=1',hash:'#match/intro'},
  document:{body:new Element(),hidden:false,hasFocus:()=>focused,getElementById:()=>new Element(),
    addEventListener(k,f){events[k]=f},createElement:()=>meter=new Element()},
  addEventListener(k,f){events[k]=f},
  requestAnimationFrame(f){assert(!raf,'only one RAF');raf={f,id:++id};return id},
  cancelAnimationFrame(i){if(i===raf?.id)raf=null},
  setTimeout(f,ms){assert(!timer,'only one timer');timer={f,due:now+ms,id:++id};return id},
  clearTimeout(i){if(i===timer?.id)timer=null},
  matchMedia:()=>({matches:false,addEventListener(){}}),practice:{isKid:()=>false,today:()=>20820},
  Playbook:{read:()=>({sound:false}),drills:Array(10).fill({title:['test']})},PlayPad:{label:()=>''},
  Broadcast:{bind(){},options:()=>'',view:()=>'follow'},
  MatchReplay:{recorder:()=>({tick(){steps++}})},FullTime:{stats:()=>[],start(){ends++;return {}}},
  bindPlayTouches:()=>()=>{},FiveInput:()=>({poll(ms){polls.push(ms)},intent:()=>({vector:{}}),clear(){}}),
  makeFiveField:()=>Object.assign(s=>{state=s;now+=cost},{resize(){},lens:{zoom:1,height:640}})
});
Object.assign(Match,{ping(){},liveCrowd(){},stopWhistle(){},finalCrowd(){}});
Object.assign(MatchBoard,{inspect:()=>'',fit(){}});
const advance=Five.advance;
Five.advance=(s,dt,...args)=>{
  assert(dt>=0&&dt<=.25);
  frames.push(dt);advance(s,dt,...args);
  if(phase){s.phase=phase;phase=null}
};
const sum=()=>frames.reduce((a,b)=>a+b,0);
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' vs '+b);
function wait(ms){
  const end=now+ms;
  while(timer&&timer.due<=end){
    now=Math.max(now,timer.due);
    const {f}=timer;timer=null;f();
  }
  now=Math.max(now,end);
}
function render(ms=0,stamp){
  wait(ms);assert(raf);
  const {f}=raf;raf=null;f(stamp??now);
}
function start(mode='intro',first=true){
  const main=new Element();root=main.firstElementChild=new Element();
  Object.assign(root.querySelector('canvas'),{width:960,height:540,parentNode:{append(){}}});
  polls=[];steps=0;frames=[];cost=0;
  FiveScreen.start(main,'intro',()=>{},()=>{},mode);
  if(mode!=='fk')main.click({target:{closest(){return this},dataset:{five:'go'},hasAttribute:()=>false}});
  state.kickoffTaker=null;state.shield=100;
  if(first)render();
}
const pause=()=>root.querySelector('[data-pause]').onclick();
const dispose=()=>{FiveScreen.dispose();assert(!timer&&!raf)};
for(const mode of ['small','intro']){
  start(mode);
  for(let i=0;i<30;i++)render(16);
  assert.equal(frames.length,31);
  render(140);render(16);
  assert.equal(frames.length,33,'a single uneven delivery needs no extra frame');
  const before=sum(),startAt=now;
  // RAF has a stale timestamp and is delivered just after a timer at
  // the same instant. Both sources must consume time only once.
  for(let i=1;i<=4;i++)render(1000,startAt+1000*i-310);
  near(sum()-before,4);
  assert.equal(steps,Math.floor(sum()*state.tempo*120+1e-8));
  assert.equal(polls.length,new Set(polls).size);
  assert.match(meter.textContent,/25\.0 fps .*補完中 rAF 1\.0.*進行 100%/);
  const count=frames.length;
  for(let i=0;i<140;i++)render(16,now-300);
  assert(frames.length-count>=137&&frames.length-count<=140);
  near(sum()-before,6.24);
  assert.doesNotMatch(meter.textContent,/補完中/);
  wait(400);assert(timer);
  const elapsed=sum();
  pause();assert(!timer);render(5000);near(sum(),elapsed);
  pause();render(16);near(sum(),elapsed);render(16);near(sum(),elapsed+.016);
  if(mode==='intro'){
    wait(500);root.querySelector('[data-board]').onclick();assert(!timer);
    pause();render(16);
  }
  wait(500);events.blur();assert(!timer);render(5000);
  const at=sum();pause();render(16);near(sum(),at);
  wait(500);document.hidden=true;events.visibilitychange();assert(!timer);
  const hidden=sum();render(3000);document.hidden=false;events.visibilitychange();
  render(5000);near(sum(),hidden);pause();render(16);near(sum(),hidden);
  wait(500);dispose();
}
// Even if the very first RAF is missing, real render time is included
// once. A stale RAF landing just after the timer must not repeat input.
start('intro',false);cost=12;wait(1000);
near(sum(),1);assert.equal(frames.length,21);
render(0,now-410);assert.equal(polls.length,21);
wait(1000);near(sum(),2);dispose();
// Unfocused embedded previews keep native delivery. Drills have their
// original animation loop and never start a fallback.
focused=false;start();render(1000);near(sum(),.25);assert(!timer);
focused=true;render(16);wait(400);assert(timer);
focused=false;const before=sum();wait(900);assert(!timer);near(sum(),before);
dispose();focused=true;
start('fk');assert(!timer);render(1000);near(sum(),.25);dispose();
// CPU-bound work must not queue additional paints between native frames.
start();cost=45;render(16);assert(!timer);
const heavy=frames.length;wait(2000);assert.equal(frames.length,heavy);
cost=0;render();assert(timer);cost=45;wait(500);assert(!timer);
assert.equal(frames.length,heavy+2);dispose();
// A delayed task still respects the simulation cap. Half-time, a new
// match and the final whistle cancel all work from the previous clock.
start();now+=1200;wait(0);near(sum(),.25);
phase='half';wait(200);assert(!timer);assert.equal(state.phase,'half');
const half=sum();render(1000);near(sum(),half);
root.querySelector('dialog').click({target:{closest(){return this},dataset:{five:'continue'},hasAttribute:()=>false}});
render(16);near(sum(),half);wait(500);assert(timer);
start('small');wait(300);phase='end';wait(200);
assert.equal(ends,1);assert(!timer&&!raf);dispose();
const result=FiveScreen.settings(false);
assert.equal(result.history.length,1);assert.equal(result.history[0].day,20820);
assert.equal(result.history[0].size,5);assert.equal(result.record.reduce((n,x)=>n+x,0),1);
console.log('✓ Foreground match fallback, 1 Hz delivery, recovery, stale stamps, heavy work, pause, blur and cleanup');
