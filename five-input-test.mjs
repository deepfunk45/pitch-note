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
await import('./broadcast.js');
await import('./play-touch.js');
await import('./five-input.js');
const canvas=new Surface(),pad=new Surface(),actions=new Surface(),stick=new Surface();
const card=new Surface();
let hidden=false,zone='.game-card';
card.closest=sel=>hidden&&sel==='.pad-only'?card:null;
card.matches=selectors=>selectors.split(',').includes(zone);
stick.closest=sel=>sel==='.game-card'?card:null;
stick.getBoundingClientRect=()=>({left:10,top:400,width:100,height:100});
actions.children=['through','shoot','pass','dash'].map(fiveKey=>({dataset:{fiveKey},classList:{toggle(){}}}));
pad.querySelector=selector=>selector==='.actions'?actions:selector==='.stick'?stick:new Surface();
const a={team:0,x:400,y:300},b={team:0,x:300,y:100},red={team:1};
const s={level:1,phase:'play',teams:[[a,b]],owner:a,user:a,possession:0};
const kicks=[];
window.Match={icon:()=>''};
window.Five={
  shotReach:()=>57,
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
// Every interior tap now picks its actual location, even on the same side.
for(const y of [294,305,328,341,344,347,360,380,396]){
  tap(950,y);assert.equal(kicks.pop().goalY,y);
}
tap(600,260);assert.deepEqual(s.target,{x:600,y:260});

// At phone size a 21px near miss is 70 pitch units. The shirt keeps moving
// while the finger drifts 9px. Both pass and defender selection lock to it.
canvas.getBoundingClientRect=()=>({width:300,height:224,left:16,top:12});
const finger=(type,x,y)=>canvas.send(type,{button:0,pointerId:1,clientX:16+x*.3,clientY:28+y*.3});
function smallTap(x,y){finger('pointerdown',x,y);finger('pointerup',x,y)}
for(const kid of [false,true]){
  s.kid=kid;s.level=0;s.target=null;
  finger('pointerdown',230,71);finger('pointermove',200,71);
  b.x=450;finger('pointerup',200,71);
  assert.equal(kicks.pop().receiver,b);assert.equal(s.target,null);b.x=300;
  s.owner=red;s.possession=1;
  smallTap(230,71);assert.equal(s.user,b);
  s.user=a;finger('pointerdown',300,71);
  s.owner=a;s.possession=0;finger('pointerup',300,71);
  assert.equal(kicks.length,0,'a defensive switch must not become a pass');
  finger('pointerdown',300,71);s.owner=red;s.possession=1;input.poll();
  finger('pointerup',300,71);assert.equal(s.user,a);
  s.owner=a;s.possession=0;
  finger('pointerdown',300,71);finger('pointermove',350,71);finger('pointerup',380,71);
  assert.equal(s.target.x,380);assert.equal(kicks.length,0,'a deliberate drag still runs');
  for(const [y,goalY] of [[252,287],[312,312],[340,null],[344,null],[356,null],[383,383],[433,401]]){
    smallTap(915,y);
    const shot=kicks.pop();assert.equal(shot.kind,'shoot');
    if(goalY==null)assert.equal(shot.goalY,null);
    else assert(Math.abs(shot.goalY-goalY)<1e-6);
  }
  s.flight={kind:'pass',receiver:b};s.owner=null;
  finger('pointerdown',915,344);s.flight=null;s.owner=a;finger('pointerup',915,344);
  assert.equal(kicks.length,0,'a different receiver cannot inherit a tap');
  s.flight={kind:'pass',receiver:b};s.owner=null;
  finger('pointerdown',915,344);s.flight=null;s.owner=b;finger('pointerup',915,344);
  assert.equal(kicks.pop().kind,'shoot');s.owner=a;
}
for(const level of [1,2]){
  s.level=level;
  smallTap(915,340);assert.equal(kicks.pop().goalY,340);
  smallTap(230,71);assert.equal(s.target.x,230);assert.equal(kicks.length,0);
  finger('pointerdown',300,71);finger('pointermove',330,71);finger('pointerup',330,71);
  assert.equal(s.target.x,330);assert.equal(kicks.length,0);
}
s.level=0;s.kid=false;

// The thumb lands off-centre. This becomes the origin until the finger
// lifts, even when the finger moves outside the original stick.
const thumb=(type,x,y,id=11)=>stick.send(type,{button:0,pointerId:id,pointerType:'touch',clientX:x,clientY:y});
const neutral=()=>assert.deepEqual(s.input,{x:0,y:0});
thumb('pointerdown',86,438);
neutral();
const origin=stick.style.transform;
assert.match(origin,/translate\(26px,\s*-12px\)/);
thumb('pointermove',87,439);
neutral();
thumb('pointermove',100,438);
assert(s.input.x>0&&s.input.x<1&&s.input.y===0);
thumb('pointermove',86,438);
neutral();
thumb('pointermove',140,438);
assert.equal(s.input.x,1);
assert.equal(stick.style.transform,origin);
// A second contact cannot steal or release the active stick.
thumb('pointerdown',30,475,9);
thumb('pointermove',30,427,9);
thumb('pointerup',30,427,9);
assert.deepEqual(s.input,{x:1,y:0});

// Hold the left stick while repeatedly charging and releasing with another finger.
actions.closest=()=>actions.children[1];
for(const id of [12,13,14]){
  actions.send('pointerdown',{button:0,pointerId:id});
  input.poll();assert.equal(s.aim,'shoot');
  actions.send('pointerup',{pointerId:id});
  actions.send('lostpointercapture',{pointerId:id});
  assert.equal(kicks.length,1);
  assert.equal(kicks.pop().vector.x,1);
}
actions.send('pointerdown',{button:0,pointerId:15});
actions.send('pointercancel',{pointerId:15});
assert.equal(kicks.length,0);assert.equal(s.input.x,1);
thumb('pointercancel',140,438);
neutral();assert.equal(stick.style.transform,'');
for(const end of ['pointerup','lostpointercapture']){
  thumb('pointerdown',34,465,20);
  neutral();assert.match(stick.style.transform,/translate\(-26px,\s*15px\)/);
  thumb('pointermove',34,420,20);
  assert.deepEqual(s.input,{x:0,y:-1});
  thumb(end,34,420,20);
  thumb('pointermove',80,470,20);
  neutral();assert.equal(stick.style.transform,'');
}
thumb('pointerdown',75,427);
thumb('pointermove',10,427);
assert.equal(s.input.x,-1);
input.clear();
neutral();assert.equal(stick.style.transform,'');

// The pad can be display:contents in landscape. Empty space in the left
// column is usable, while the right column and buttons remain independent.
const downAt=(x,y)=>card.send('pointerdown',{button:0,pointerId:11,clientX:x,clientY:y});
for(zone of ['.game-card','.match-pad','.ground','.touch-hint']){
  downAt(210,408);neutral();
  assert.equal(stick.style.transform,'translate(150px,-42px)');
  thumb('pointermove',210,370);assert.equal(s.input.y,-1);
  window.send('resize',{});neutral();
  assert.equal(stick.style.transform,'');
}
downAt(310,408);assert.equal(stick.style.transform,'');
zone='.actions';downAt(90,408);assert.equal(stick.style.transform,'');
zone='.match-pad';hidden=true;downAt(90,408);assert.equal(stick.style.transform,'');
hidden=false;
// Keep left-side taps on teammates. With a deliberate slide, the thumb
// takes over from the pitch and stays anchored to the initial contact.
const screen=(type,x,y)=>canvas.send(type,{pointerId:11,button:0,pointerType:'touch',clientX:x,clientY:y});
s.target=null;
screen('pointerdown',106,49);screen('pointerup',106,49);
assert.equal(kicks.pop().receiver,b);
screen('pointerdown',71,151);screen('pointermove',72,152);
assert.equal(stick.style.transform,'');
screen('pointermove',83,151);
assert.equal(stick.style.transform,'translate(11px,-299px)');
assert(s.input.x>0&&s.input.x<1);
canvas.send('lostpointercapture',{pointerId:11});
thumb('pointermove',71,203);
assert.equal(s.input.y,1);
thumb('pointerup',71,203);
assert(!s.target&&!kicks.length);
neutral();
screen('pointerdown',290,180);screen('pointermove',310,180);screen('pointerup',310,180);
assert(s.target&&stick.style.transform==='');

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
console.log('Five-a-side controls passed: keyboard, phone taps, drags, aim assist, buffered kicks, turnovers and gamepad.');
