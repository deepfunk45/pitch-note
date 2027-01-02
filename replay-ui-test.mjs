// Deterministic input and clock around the real post-match replay controls.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
const browser=new EventTarget();
window.addEventListener=browser.addEventListener.bind(browser);
for(const file of ['squad','match','full-time'])await import('./'+file+'.js');
let now=0,next=0,focus,keys=[],axis=0;
const frames=new Map();
globalThis.requestAnimationFrame=run=>{frames.set(++next,run);return next};
globalThis.cancelAnimationFrame=id=>frames.delete(id);
globalThis.performance={now:()=>now};
globalThis.PlayPad=()=>({poll:()=>({down:keys.splice(0),x:axis,connected:!!(axis||keys.length)})});
function tick(ms){
  now+=ms;
  const tasks=[...frames.values()];frames.clear();
  for(const run of tasks)run(now);
}
class Element extends EventTarget{
  items=new Map();
  attrs={};dataset={};
  classList=new Set();
  constructor(){super();this.classList.remove=this.classList.delete}
  querySelector(q){
    if(!this.items.has(q))this.items.set(q,new Element());
    return this.items.get(q);
  }
  closest(q){return this.items.get(q)}
  setAttribute(k,v){this.attrs[k]=v}
  getAttribute(k){return this.attrs[k]}
  removeAttribute(k){delete this.attrs[k]}
  focus(){focus=this}
  showModal(){this.open=true}
  fire(name,key){
    const e=new Event(name,{cancelable:true});
    e.key=key;this.dispatchEvent(e);
    return e.defaultPrevented;
  }
}
for(const kid of [false,true]){
  const modal=new Element(),root=new Element(),ctrl=new AbortController(),reduced={matches:kid};
  const s={score:[1,1],goals:[{team:0,num:40,clock:6},{team:1,num:9,clock:55}],
    stats:[0,1].map(()=>({shots:1,completed:0,saves:0,passes:0,lofts:0,time:30}))};
  const report=modal.querySelector('.ft-report'),view=modal.querySelector('.ft-review');
  const trigger=report.querySelector('[data-ft-watch]'),range=view.querySelector('input');
  const toggle=view.querySelector('[data-ft-toggle]'),clip={},framesDrawn=[];
  trigger.dataset.ftWatch='1';trigger.setAttribute('aria-label','0:55　1 – 1　ベイシティ');
  view.hidden=report.hidden=true;
  let opens=0,resizes=0;
  window.MatchReplay={player(canvas,selected){
    assert.equal(selected,clip);assert.equal(canvas,view.querySelector('canvas'));
    assert(!view.hidden&&report.inert);opens++;
    return {duration:5,draw:(t,reduce)=>framesDrawn.push([t,reduce]),resize(){resizes++}};
  }};
  const closing=FullTime.start({root,modal,s,kid,result:1,reduced,signal:ctrl.signal,
    draw:{finish(){}},format:'11',badge:n=>String(n),tip:'advice',training:'practice',gamesLink:'games',
    replay:{clips:new Map([[1,clip]])}});
  assert(!modal.innerHTML.includes('data-ft-watch="0"'),'a goal without footage stays a plain row');
  assert(modal.innerHTML.includes('data-ft-watch="1"'));
  tick(4000);assert(!report.hidden&&view.hidden);
  assert(!frames.size&&!opens,'no automatic replay');
  modal.scrollTop=240;
  report.fire('click');
  assert.equal(modal.attrs['aria-labelledby'],'ft-review-title');
  assert.equal(focus,toggle);
  assert.deepEqual(framesDrawn.at(-1),[0,kid]);
  tick(1000);assert.deepEqual(framesDrawn.at(-1),[1,kid]);
  toggle.fire('click');tick(500);
  assert.equal(framesDrawn.at(-1)[0],1);assert.equal(frames.size,0);
  range.value='700';range.fire('input');
  assert.equal(framesDrawn.at(-1)[0],3.5);
  assert(view.fire('keydown','ArrowLeft'));assert.equal(framesDrawn.at(-1)[0],3.25);
  closing.redraw();assert.equal(resizes,2);
  toggle.fire('click');tick(4000);
  assert.equal(framesDrawn.at(-1)[0],5);assert.equal(frames.size,0);
  toggle.fire('click');tick(250);assert.equal(framesDrawn.at(-1)[0],.25);
  browser.dispatchEvent(new Event('blur'));tick(2000);assert.equal(framesDrawn.at(-1)[0],.25);
  assert(modal.fire('cancel'));assert(view.hidden&&!report.inert);
  assert.equal(focus,trigger);assert.equal(modal.scrollTop,240);
  assert.equal(modal.attrs['aria-labelledby'],'five-status');
  report.fire('click');axis=1;tick(10);tick(10);
  assert.equal(framesDrawn.at(-1)[0],.3,'one seek per stick movement');
  axis=0;keys.push('pass');tick(20);tick(200);
  assert.equal(framesDrawn.at(-1)[0],.5);
  keys.push('cancel');tick(20);assert(view.hidden&&!report.inert);
  report.fire('click');view.querySelector('[data-ft-return]').fire('click');
  assert.equal(frames.size,0);assert.equal(focus,trigger);
  const make=window.MatchReplay.player;
  window.MatchReplay.player=()=>{throw Error('canvas unavailable')};
  report.fire('click');assert(view.hidden&&!report.inert&&focus===trigger);
  window.MatchReplay.player=make;
  report.fire('click');ctrl.abort();
  const count=framesDrawn.length;
  tick(5000);browser.dispatchEvent(new Event('resize'));
  assert.equal(framesDrawn.length,count);assert.equal(frames.size,0);
}
console.log('✓ Optional goal replays, focus, scrubbing, pause, replay, gamepad, resize and cancellation');
