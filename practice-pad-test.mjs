// Run the practice frame loop with the real controller and simulation, without a display.
import assert from 'node:assert/strict';

const noop=()=>{},nodes=new Map();
function querySelector(selector){
  if(!nodes.has(selector))nodes.set(selector,new Surface());
  return nodes.get(selector);
}
class Surface extends EventTarget {
  dataset={};style={};classList={toggle:noop,remove:noop};children=[];
  querySelector=querySelector;setAttribute=noop;setPointerCapture=noop;scrollIntoView=noop;
  showModal(){this.open=true}
  send(type,props){this.dispatchEvent(Object.assign(new Event(type),props))}
}
const device={index:0,id:'DualSense Wireless Controller',mapping:'standard',connected:false,axes:[0,0],buttons:[]};
Object.defineProperty(globalThis,'navigator',{value:{getGamepads:()=>[device]}});
const storage=new Map();
Object.defineProperty(globalThis,'localStorage',{value:{getItem:key=>storage.get(key),setItem:(k,v)=>storage.set(k,v)}});
globalThis.window=new Surface();
window.matchMedia=()=>new Surface();
globalThis.document=Object.assign(new Surface(),{body:new Surface()});
globalThis.Journey={checkpoint:()=>true};
window.Broadcast={bind:noop,options:()=>''};
let frame,scene,now=0;
window.makeArena=()=>s=>{scene=s};
globalThis.requestAnimationFrame=fn=>{frame=fn};
globalThis.cancelAnimationFrame=noop;
for(const name of ['practice','playbook','squad','goalkeeping','soccer','play-touch','control','pad','match'])
  await import('./'+name+'.js');
const {Match,PlayPad}=window;
const tick=()=>frame(now+=1000/60);
function hold(i,pressed){device.buttons[i]={pressed};tick()}
function tap(i){hold(i,true);hold(i,false)}
function start(slot,course='intro',mode){
  Match.dispose();
  Match.start(new Surface(),course,slot,noop,noop,noop,mode,noop);
  tick();
}
const actions=querySelector('.actions'),dialog=querySelector('#pad-dialog'),pause=querySelector('.pause-layer');
actions.contains=()=>false;
actions.closest=()=>({dataset:{game:'shoot'}});
// A thumb placed away from the resting knob must not start a timed drill.
const stick=querySelector('.stick');
stick.clientWidth=100;
stick.getBoundingClientRect=()=>({left:15,top:370,width:100,height:100});
const thumb=(type,x,y)=>stick.send(type,{pointerId:7,pointerType:'touch',button:0,clientX:x,clientY:y});
start(1);
thumb('pointerdown',94,436);tick();
assert(!scene.started&&scene.input.x===0&&scene.input.y===0);
assert.match(stick.style.transform,/translate\(29px,\s*16px\)/);
thumb('pointermove',94,421);
assert(scene.input.x===0&&scene.input.y<0&&scene.input.y>-1);
thumb('pointermove',94,392);
assert.equal(scene.input.y,-1);
thumb('pointerup',94,392);
assert.equal(stick.style.transform,'');
assert.deepEqual(scene.input,{x:0,y:0});
actions.send('pointerdown',{button:0,pointerId:2});
thumb('pointerdown',35,408);
tick();
assert.equal(scene.charge.aimY,0,'a fresh origin must discard the previous shot direction');
actions.send('pointercancel',{pointerId:2});
assert.deepEqual(scene.input,{x:0,y:0});
thumb('pointermove',85,408);
assert.equal(scene.input.x,1);
thumb('pointercancel',85,408);
assert.deepEqual(scene.input,{x:0,y:0});
assert.equal(stick.style.transform,'');
// Taps in the net used to jump to the nearest of two fixed dots. Keep
// every interior position and assist only beyond the safe edge.
const canvas=querySelector('canvas');
canvas.focus=noop;
window.Broadcast.touch=(_,e)=>({x:e.clientX,y:e.clientY});
for(const y of [250,278,289,344,401,410,438]){
  start(1);
  const touch={pointerId:1,button:0,clientX:950,clientY:y};
  canvas.send('pointerdown',touch);
  canvas.send('pointerup',touch);
  assert.equal(scene.flight.aim,Math.max(270,Math.min(418,y)));
}
start(3);
window.send('keydown',{key:'x'});
window.send('keyup',{key:'x'});
assert.equal(scene.flight.kind,'pass');
window.send('keydown',{key:'r'});tick();
actions.send('pointerdown',{button:0,pointerId:1});
assert.equal(scene.charge.kind,'shoot');
thumb('pointerdown',82,411);
thumb('pointermove',122,411);
assert.equal(scene.input.x,1);
// Connecting hides the buttons. Neither the old finger nor the pairing press should kick.
device.connected=true;hold(0,true);
assert.equal(stick.style.transform,'');
thumb('pointermove',122,370);
thumb('pointerup',122,370);
assert.deepEqual(scene.input,{x:0,y:0});
actions.send('pointerup',{pointerId:1});hold(0,false);
assert(!scene.flight&&!scene.charge&&!scene.started);
device.axes=[.65,0];hold(7,true);
assert(scene.dash&&scene.input.x>.4&&scene.input.x<.7);
device.axes=[0,0];hold(7,false);
hold(2,true);assert.equal(scene.charge.kind,'shoot');
device.connected=false;tick();
assert(!scene.flight&&!scene.charge&&!scene.dash&&!pause.hidden);
device.connected=true;hold(2,false);
tap(9);assert(pause.hidden);
tap(8);tap(3);assert(scene.flight.through);
tap(8);hold(2,true);tap(5);hold(2,false);
assert(!scene.charge&&!scene.flight);
tap(1);tap(4);assert(!scene.started); // No loft or player switching in a single-player drill.

// Remapping while paused must not let a held button restart the session.
tap(9);dialog.open=true;tick();
PlayPad.assign('standard','shoot',0);
window.send('keydown',{key:'p'});
hold(8,true);dialog.open=false;tick();hold(8,false);
assert(!pause.hidden);
tap(9);tap(0);assert.equal(scene.flight.kind,'shot');
PlayPad.resetLayout('standard');
device.id='Nintendo Switch 2 Pro Controller';
start(3,'tactics');
document.closest=()=>({dataset:{game:'help'}});
document.send('click',{});
const info=querySelector('#info');
assert(info.open&&info.innerHTML.includes('Y でシュート')&&info.innerHTML.includes('B でパス'));
info.open=false;tick();
tap(0);assert.equal(scene.flight.kind,'pass');
start(9,'tactics');
hold(6,true);assert.equal(scene.duel.mode,'match');
hold(6,false);hold(0,true);assert.equal(scene.duel.mode,'press');
hold(0,false);
start(9,'tactics','keeper');
tap(0);assert(scene.started&&scene.keeperMode);
for(let i=0;i<120&&!scene.flight;i++)tick();
device.axes=[0,scene.shotSide];tick();
assert.equal(scene.saveSide,scene.shotSide);
Match.dispose();
console.log('✓ Practice controller handoff, pairing, disconnect, pause, remap, Switch labels, defence and keeper.');
