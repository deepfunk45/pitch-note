// Drive the real full-time sequence from a deterministic frame clock.
// Only the native dialog, buttons, gamepad edges and canvas are stand-ins.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const file of ['squad','match','full-time'])await import('./'+file+'.js');
let now=0,sequence=0,keys=[],focused;
const frames=new Map();
globalThis.performance={now:()=>now};
globalThis.requestAnimationFrame=f=>{frames.set(++sequence,f);return sequence};
globalThis.cancelAnimationFrame=id=>frames.delete(id);
globalThis.PlayPad=()=>({poll(){return {down:keys.splice(0)}}});
function tick(dt){
  now+=dt;
  const tasks=[...frames.values()];
  frames.clear();
  for(const run of tasks)run(now);
}
class Element extends EventTarget{
  classList=new Set();
  items=new Map();
  attrs={};
  constructor(){
    super();
    this.classList.remove=this.classList.delete;
  }
  querySelector(q){
    if(!this.items.has(q))this.items.set(q,new Element());
    return this.items.get(q);
  }
  showModal(){
    assert(!this.open);
    this.open=true;
    this.querySelector('.ft-report').hidden=true;
  }
  setAttribute(k,v){this.attrs[k]=v}
  removeAttribute(k){delete this.attrs[k]}
  focus(){focused=this}
}
for(const kid of [true,false])for(const eleven of [true,false])for(const result of [0,1,2])
for(const path of ['normal','skip','pad','reduced','cancel','leave']){
  const modal=new Element(),root=new Element(),ctrl=new AbortController();
  const score=[[2,1],[0,0],[0,1]][result],reduced={matches:path==='reduced'};
  const goals=[{team:1,clock:9,num:9},{team:0,clock:65,num:40},{team:0,clock:90,num:6,own:true,added:3}].slice(0,score[0]+score[1]);
  const s={eleven,score,goals,stats:[{shots:3,passes:5,completed:3,time:74},{shots:1,completed:0,passes:0,time:26}].map(a=>({saves:0,fouls:0,lofts:0,...a}))};
  const before=JSON.stringify(s),shots=[];
  const draw={finish:(match,t,reduce)=>{assert.equal(match,s);shots.push([t,reduce])}};
  const closing=FullTime.start({s,kid,root,modal,draw,reduced,result,signal:ctrl.signal,
    format:eleven?'11':'5',badge:n=>String(n),training:'practice',tip:'advice',gamesLink:'games'});
  const scene=modal.querySelector('.ft-scene'),report=modal.querySelector('.ft-report');
  assert(modal.open&&root.classList.has('ft-ended'));
  assert.equal(report.hidden,!reduced.matches);
  assert.equal(modal.innerHTML.includes('ft-streamers'),result===0);
  assert.equal(modal.innerHTML.includes('ファウル'),eleven);
  assert.equal(modal.innerHTML.includes('<b>74%</b>'),!kid);
  assert.equal(modal.innerHTML.includes('3 / 5'),!kid);
  assert(modal.innerHTML.includes('data-five="lobby"')&&modal.innerHTML.includes('data-five="go"'));
  assert(!/NaN|undefined/.test(modal.innerHTML));
  if(!result)for(const token of ['1:05','1:30 +3'+(kid?'びょう':'秒'),'2 – 1','オウンゴール',Squad.tag(Squad.byNum.get(40),kid)])
    assert(modal.innerHTML.includes(token));
  if(path==='leave'){
    ctrl.abort();tick(5000);
    assert(report.hidden&&shots.length===1&&frames.size===0);
    continue;
  }
  if(path==='skip')scene.querySelector('[data-ft-skip]').dispatchEvent(new Event('click'));
  if(path==='pad'){keys.push('pass');tick(16)}
  if(path==='cancel')modal.dispatchEvent(new Event('cancel'));
  if(path==='normal'){
    tick(1200);assert(report.hidden);tick(2599);assert(report.hidden);tick(1);
  }
  assert(scene.inert&&!report.hidden&&modal.classList.has('ft-complete'));
  assert.equal(focused,report.querySelector('[data-five="go"]'));
  assert.equal(frames.size,0);
  const last=shots.at(-1);
  if(path==='normal')assert.equal(last[0],3.8);
  if(path==='reduced')assert.deepEqual(shots,[[0,true]]);
  closing.redraw();assert.deepEqual(shots.at(-1),last);
  assert.equal(JSON.stringify(s),before);
  ctrl.abort();
}
console.log('✓ Full-time score, goals, skip, gamepad, abort, redraw and reduced motion across 72 endings');
