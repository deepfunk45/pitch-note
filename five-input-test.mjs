// Run with node five-input-test.mjs. Exercise real input handlers and pad.js without a browser.
import assert from 'node:assert/strict';

class Surface extends EventTarget {
  dataset={}; style={}; classList={toggle(){}};
  focus(){} setPointerCapture(){}
  getBoundingClientRect(){return {width:500,height:360,left:16,top:8}}
  send(type,fields){this.dispatchEvent(Object.assign(new Event(type),fields))}
}
globalThis.window=new Surface();
globalThis.document={querySelector:()=>null};
const gamepad={index:0,mapping:'standard',axes:[0,0],buttons:[]};
let connected=false;
Object.defineProperty(globalThis,'navigator',{configurable:true,value:{
  getGamepads:()=>connected?[gamepad]:[]
}});
await import('./pad.js');
await import('./five-input.js');
const canvas=new Surface(),pad=new Surface(),actions=new Surface();
actions.children=['through','shoot','pass','dash'].map(fiveKey=>({dataset:{fiveKey},classList:{toggle(){}}}));
pad.querySelector=selector=>selector==='.actions'?actions:new Surface();
const a={team:0,x:400,y:300},b={team:0,x:300,y:100},red={team:1};
const s={phase:'play',teams:[[a,b]],owner:a,user:a,possession:0};
const kicks=[];
window.Match={icon:()=>''};
window.Five={
  kick(s,kind,power,vector,receiver,goalY){kicks.push({kind,power,vector,receiver,goalY})},
  direction(s,x,y){s.input={x,y}},aim(s,kind){s.aim=kind},
  run(s,x,y){s.target={x,y}},select(s,p){s.user=p}
};
let paused=false,switches=0;
const input=window.FiveInput({canvas,pad,s,enabled:()=>!paused,
  pause:()=>paused=!paused,change:()=>switches++});
const down=key=>window.send('keydown',{key}),up=key=>window.send('keyup',{key});
function tap(x,y){
  // Half-scale pitch, with a 20px letterbox above it.
  for(const type of ['pointerdown','pointerup'])
    canvas.send(type,{button:0,pointerId:1,clientX:16+x/2,clientY:28+y/2});
}

down('d');down('Shift');assert.deepEqual(s.input,{x:1,y:0});assert(s.dash);
up('d');assert(s.dash);up('Shift');assert(!s.dash);
down('x');input.poll();assert.equal(s.aim,'pass');up('x');
assert.equal(kicks.pop().kind,'pass');

// A first-touch shot belongs to the intended receiver only.
s.flight={kind:'pass',receiver:b};s.owner=null;
down('z');up('z');input.poll();assert.equal(kicks.length,0);
s.owner=b;s.flight=null;input.poll();assert.equal(kicks.pop().kind,'shoot');
s.flight={kind:'pass',receiver:a};s.owner=null;
down('z');up('z');s.owner=b;s.flight=null;input.poll();assert.equal(kicks.length,0);

// Holding through a turnover cannot transfer an action to the new phase.
down('x');s.owner=red;s.possession=1;input.poll();up('x');assert(!s.press);
down('c');up('c');assert.equal(switches,1);
down('x');assert(s.press);down('z');assert(s.contain);
tap(b.x,b.y-29);assert.equal(s.user,b);
s.owner=s.user=a;s.possession=0;input.poll();up('x');up('z');
assert(!s.press&&!s.contain);assert.equal(kicks.length,0);
tap(b.x,b.y-29);assert.equal(kicks.pop().receiver,b);
tap(950,305);assert.equal(kicks.pop().goalY,293);
tap(950,380);assert.equal(kicks.pop().goalY,395);
tap(600,260);assert.deepEqual(s.target,{x:600,y:260});

// Physical gamepad edges, charge time and disconnection while aiming.
connected=true;input.poll(0);
gamepad.buttons[3]={pressed:true};input.poll(100);
gamepad.buttons[3]=null;input.poll(900);
const through=kicks.pop();assert.equal(through.kind,'through');assert.equal(through.power,1);
gamepad.axes=[.8,0];gamepad.buttons[2]={pressed:true};input.poll(950);
assert(s.input.x>.7&&s.input.x<.8);assert.equal(s.aim,'shoot');
connected=false;input.poll(1000);assert(paused);assert.equal(s.aim,null);
assert.deepEqual(s.input,{x:0,y:0});assert.equal(kicks.length,0);
down('p');assert(!paused);
console.log('Five-a-side controls passed: keyboard, taps, buffered kicks, turnovers and gamepad.');
