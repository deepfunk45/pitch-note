// Use the live input map, including simultaneous pointer and position changes.
import assert from 'node:assert/strict';
class Node extends EventTarget{
  dataset={};style={};classList={toggle(){}};
  send(type,props){this.dispatchEvent(Object.assign(new Event(type),props))}
  setPointerCapture(){}focus(){}
  getBoundingClientRect(){return {left:0,top:0,width:1000,height:640}}
}
let clock=100;
const device={index:0,id:'pad',mapping:'standard',axes:[0,0],buttons:[]};
Object.defineProperty(globalThis,'navigator',{value:{getGamepads:()=>[device]}});
Object.defineProperty(globalThis,'performance',{value:{now:()=>clock}});
globalThis.document={querySelector:()=>null};
globalThis.window=new Node();
for(const name of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five','broadcast','pad','play-touch','five-input'])
  await import('./'+name+'.js');
window.Match={icon:()=>''};
const {Five:F,Squad}=window;
const pad=new Node(),canvas=new Node(),actions=new Node(),stick=new Node();
stick.getBoundingClientRect=()=>({left:40,top:420,width:100,height:100});
const buttons=actions.children=['through','shoot','pass','dash','loft'].map(fiveKey=>Object.assign(new Node(),{dataset:{fiveKey}}));
pad.querySelector=q=>q==='.actions'?actions:q==='.stick'?stick:new Node();
actions.closest=()=>buttons[4];
const create=()=>{
  const m=F.make(true,0,30,Object.values(Squad.lineup(true)),8983);F.start(m);return m;
};
const s=create();
const ctrl=window.FiveInput({pad,canvas,s,enabled:()=>s.phase==='play',pause(){},change:()=>F.change(s)});
const reset=()=>{ctrl.clear();Object.assign(s,create(),{setPiece:null,drill:null});ctrl.poll(clock)};
const key=(key,hold)=>{
  window.send('keydown',{key});clock+=hold;ctrl.poll(clock);window.send('keyup',{key});
};
ctrl.poll(clock);
assert.match(buttons[4].innerHTML,/うかす/);
key('v',440);
assert(s.flight.loft&&s.flight.vz>0);
assert.equal(s.stats[0].lofts,1);
reset();
device.buttons[1]={pressed:true};ctrl.poll(clock);
assert.equal(s.aim.kind,'loft');
clock+=470;device.buttons[1].pressed=false;ctrl.poll(clock);
assert(s.flight.loft);
for(const [ms,loft] of [[125,false],[440,true]]){
  reset();
  const player=s.teams[0][6],finger={button:0,pointerId:8,clientX:player.x,clientY:player.y-30};
  canvas.send('pointerdown',finger);clock+=ms;ctrl.poll(clock);
  if(loft)assert.equal(s.aim.receiver,player);
  canvas.send('pointerup',finger);
  assert.equal(s.flight.receiver,player);
  assert.equal(s.flight.loft,loft);
}
reset();
actions.send('pointerdown',{button:0,pointerId:3});
clock+=460;ctrl.poll(clock);
actions.send('pointercancel',{pointerId:3});
assert(!s.aim&&!s.flight);
F.practice(s,'loft');ctrl.poll(clock);
actions.send('pointerdown',{button:0,pointerId:2});clock+=80;
actions.send('pointerup',{pointerId:2});
assert.equal(s.flight.receiver.roleId,'cf');
key('z',70);
for(let i=0;i<240&&!s.stats[0].shots;i++){
  clock+=10;F.advance(s,.01);ctrl.poll(clock);
}
assert.equal(s.stats[0].shots,1);
assert.equal(s.flight.kind,'shot');
reset();
s.owner=s.teams[1][9];s.possession=1;ctrl.poll(clock);
assert.match(buttons[4].innerHTML,/タックル/);
key('v',30);assert(s.user.tackle>0);
assert.equal(F.tackle(s),false);
reset();
F.practice(s,'pk');ctrl.poll(clock);
assert(buttons[4].disabled&&!buttons[1].disabled);
for(const k of ['x','v','c'])key(k,450);
assert.equal(s.flight,null);
key('z',300);
assert.equal(s.flight.restart,'penalty');
reset();
F.practice(s,'fk');ctrl.poll(clock);
assert(!buttons[4].disabled);
key('x',100);
assert.equal(s.flight.kind,'pass');
assert.equal(s.setPiece,null);
// Aim, indicator and release must use the same direction even with two thumbs.
for(const side of [-1,1]){
  reset();F.practice(s,'fk');ctrl.poll(clock);
  actions.closest=()=>buttons[1];
  actions.send('pointerdown',{button:0,pointerId:2});
  // Land on the opposite side of the old centre. Spin must depend on
  // displacement from the new origin, not on the absolute coordinate.
  const origin={button:0,pointerId:3,pointerType:'touch',clientX:90-side*31,clientY:480};
  stick.send('pointerdown',origin);
  ctrl.poll(++clock);
  assert.equal(s.aim.wz,0);
  stick.send('pointermove',{...origin,clientX:origin.clientX+side*12});
  ctrl.poll(++clock);
  const partial=s.aim.wz;
  assert.equal(Math.sign(partial),side);
  // A quick thumb lift preserves the direction for release, but a new
  // contact must start neutral even inside that 125 ms grace period.
  stick.send('pointerup',{pointerId:3});
  ctrl.poll(++clock);assert.equal(s.aim.wz,partial);
  stick.send('pointerdown',origin);
  ctrl.poll(++clock);assert.equal(s.aim.wz,0);
  stick.send('pointermove',{...origin,clientX:origin.clientX+side*40});
  clock+=540;ctrl.poll(clock);
  const spin=s.aim.wz;
  assert.equal(Math.sign(spin),side);
  assert(Math.abs(spin)>Math.abs(partial));
  actions.send('pointerup',{pointerId:2});
  stick.send('pointerup',{pointerId:3});
  assert.equal(stick.style.transform,'');
  assert.equal(s.flight.wz,spin);
  assert.equal(s.flight.restart,'freeKick');
}
// The analog pad, on-screen preview and actual goal-line crossing share
// one target. Both partial and full inputs work on a stationary penalty.
for(const side of [-1,1]){
  let previous=0;
  for(const strength of [.38,.5,.65,.8,1]){
    reset();F.practice(s,'pk');ctrl.poll(clock);
    device.axes=[0,strength*side];device.buttons[2]={pressed:true};ctrl.poll(++clock);
    clock+=200;ctrl.poll(clock);
    const {y,goalZ}=s.aim;
    assert(side*(y-344)>previous);previous=side*(y-344);
    device.buttons[2].pressed=false;ctrl.poll(clock);
    assert.equal(s.flight.y,y);assert.equal(s.flight.goalZ,goalZ);
    device.axes=[0,0];ctrl.poll(++clock);
  }
}
// Quick centre taps on easy are assisted. Sliding from the side can
// deliberately pick the middle, or cancel by dragging out of the net.
const goalTouch=(type,x,y)=>canvas.send(type,{button:0,pointerId:7,clientX:x,clientY:y});
for(const y of [323,332,339,344,351,357,364]){
  reset();F.practice(s,'pk');ctrl.poll(clock);
  goalTouch('pointerdown',922,y===323?360:323);
  goalTouch('pointermove',922,y);
  ctrl.poll(++clock);assert.equal(s.aim.y,y);
  goalTouch('pointerup',922,y);assert.equal(s.flight.y,y);
}
for(const type of ['pointercancel','pointerup']){
  reset();F.practice(s,'pk');ctrl.poll(clock);
  goalTouch('pointerdown',922,341);ctrl.poll(++clock);
  assert(s.aim&&s.aim.y!==341);
  if(type==='pointerup')goalTouch('pointermove',836,341);
  goalTouch(type,836,341);
  assert(!s.aim&&!s.flight);
}
// The optional rule covers keyboard, pointer and gamepad. A shot queued
// during the opening pass still requires the receiver to control the ball.
reset();s.passFirst=true;ctrl.poll(clock);
assert(buttons[1].disabled);
key('z',70);
actions.send('pointerdown',{button:0,pointerId:1});
actions.send('pointerup',{pointerId:1});
device.buttons[2]={pressed:true};ctrl.poll(clock);
device.buttons[2].pressed=false;ctrl.poll(clock);
assert(!s.flight&&!s.aim);
key('x',70);ctrl.poll(clock);
assert(s.flight?.manual&&!buttons[1].disabled);
key('z',65);
assert.equal(s.stats[0].shots,0);
for(let i=0;i<150&&!s.stats[0].shots;i++){
  clock+=10;F.advance(s,.01);ctrl.poll(clock);
}
assert(s.stats[0].completed===1&&s.stats[0].shots===1);
// Process the queued finish in the contact step, not at the next render.
for(const rate of F.tempos){
  let x;
  for(const fps of [20,60,120]){
    reset();F.setTempo(s,rate);
    key('x',70);key('z',65);
    assert(s.flight?.kind==='pass'&&s.stats[0].shots===0);
    for(let i=0;i<fps;i++)F.advance(s,1/fps,ctrl.finishPass);
    assert(s.stats[0].completed===1&&s.stats[0].shots===1);
    if(x!=null)assert.equal(s.ball.x,x);
    x=s.ball.x;
  }
}
// Boundary actions switch on the next poll, even without a change of team.
reset();s.passFirst=false;F.practice(s,'corner');ctrl.poll(clock);
assert.match(buttons[4].innerHTML,/うかす/);
key('v',420);
assert(s.flight?.loft&&s.flight.restart==='corner');
ctrl.poll(clock);
reset();s.passFirst=false;
const last=s.teams[1][3],P=window.PitchScale;
Object.assign(s,{owner:null,kickoffTaker:null,lastTouch:last,possession:1,
  flight:{kind:'shot',from:last,vx:0,vy:-160,vz:0,elapsed:1,drag:0}});
Object.assign(s.ball,{x:500,y:P.top-P.halfLine-s.radius+.1,z:0});
F.advance(s,.82);ctrl.poll(clock);
assert.equal(s.setPiece?.kind,'throwIn');
assert.match(buttons[2].innerHTML,/なげる/);
assert(buttons[1].disabled);
key('z',70);assert(!s.flight);
key('x',70);assert.equal(s.flight?.restart,'throwIn');
ctrl.poll(clock);assert(!buttons[1].disabled);
console.log('✓ XI curved FK with two fingers, taps, holds, cancel, queued finish, loft button, tackle cooldown and dead ball controls');
