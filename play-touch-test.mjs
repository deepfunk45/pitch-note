// Event dispatch and teardown without a DOM. Native Safari gesture recognition
// must also be checked on a device; this test checks the app's event policy.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
globalThis.window=globalThis;
await import('./play-touch.js');
const signalOwner=new AbortController(),shell=new EventTarget();
let playing=false;
shell.classList={toggle(name,value){assert.equal(name,'touch-play');playing=value}};
const setLive=bindPlayTouches(shell,signalOwner.signal);
const card=['.game-card'],kit=[...card,'.active-kit'];
function prevented(type,inside=card,count=1,cancelable=true){
  shell.closest=selector=>inside.includes(selector)?shell:null;
  const e=Object.assign(new Event(type,{cancelable}),{touches:Array(count)});
  shell.dispatchEvent(e);return e.defaultPrevented;
}
const calls=['gesturestart','gesturechange','gestureend','contextmenu','dragstart','selectstart','dblclick'];
assert(playing);
for(const type of calls){
  assert(prevented(type));
  assert(prevented(type,[]),'score and controls are protected too');
  assert(!prevented(type,card,2,false));
}
for(const type of ['touchstart','touchmove','touchend']){
  assert(prevented(type,card,type==='touchend'?0:1));
  assert(prevented(type,card,2));
  assert(prevented(type,[],2),'two fingers across different parts of the game');
  assert(!prevented(type,kit),'roster must still open');
  assert(!prevented(type,[]),'ordinary buttons must still receive clicks');
}
for(const type of ['pointerdown','pointermove','pointerup','pointercancel','keydown','click']){
  assert(!prevented(type));
}
setLive(false);
assert(!playing);
for(const type of [...calls,'touchstart','touchmove','touchend'])assert(!prevented(type,card,2));
setLive(true);assert(prevented('contextmenu'));
signalOwner.abort();assert(!playing);
setLive(true);assert(!playing);assert(!prevented('touchstart'));
const file=name=>readFileSync(new URL(name,import.meta.url),'utf8');
assert(!/user-scalable\s*=\s*(?:0|no)|maximum-scale\s*=/.test(file('index.html')));
assert.match(file('game.css'),/\.game-shell\.touch-play \*\s*\{[^}]*user-select:none;[^}]*-webkit-touch-callout:none/);
assert.match(file('game.css'),/\.touch-play \.game-card \*\s*\{touch-action:none/);
console.log('✓ Pinch, rapid taps, long press, independent pointer events, native buttons, pause and teardown');
