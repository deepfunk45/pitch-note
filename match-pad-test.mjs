// Use the real browser button map and both match engines, without a DOM.
import assert from 'node:assert/strict';
class Surface extends EventTarget {
  dataset={};style={};classList={toggle(){}};
  setPointerCapture(){}
  getBoundingClientRect(){return {left:0,top:0,width:100,height:100}}
  send(type,props){this.dispatchEvent(Object.assign(new Event(type),props))}
}
let dialog=false,pad;
globalThis.document={querySelector:q=>q==='#pad-dialog[open]'&&dialog};
Object.defineProperty(globalThis,'navigator',{value:{getGamepads:()=>[pad]}});
globalThis.window=new Surface();
for(const name of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five','pad','play-touch','five-input'])
  await import('./'+name+'.js');
window.Match={icon:()=>''};
const {Five:F,Squad}=window;
function scene(kid,eleven){
  const team=Object.values(Squad.lineup(kid));
  const s=F.make(kid,0,30,eleven?team:team.slice(0,5),984);
  F.start(s);return s;
}
for(const eleven of [false,true])for(const id of ['DualSense Wireless Controller','Nintendo Switch 2 Pro Controller']){
  const kid=id.startsWith('Nintendo'),s=scene(kid,eleven);
  const elem=new Surface(),stick=new Surface(),actions=new Surface(),ctrl=new AbortController();
  actions.children=['shoot','pass','dash','through',...(eleven?['loft']:[])].map(fiveKey=>Object.assign(new Surface(),{dataset:{fiveKey}}));
  elem.querySelector=q=>q==='.stick'?stick:q==='.actions'?actions:new Surface();
  actions.closest=()=>actions.children[0];
  let paused=false,changes=0;
  const input=window.FiveInput({canvas:new Surface(),pad:elem,s,enabled:()=>!paused,signal:ctrl.signal,
    pause(){paused=!paused;input.clear()},change(){changes++;F.change(s)}});
  let ms=0;
  const button=(index,pressed)=>{pad.buttons[index]={pressed};input.poll(ms+=40)};
  pad=null;
  stick.send('pointerdown',{button:0,pointerId:15,clientX:93,clientY:50});
  assert.equal(s.input.x,0);
  stick.send('pointermove',{pointerId:15,clientX:135,clientY:50});
  actions.send('pointerdown',{button:0,pointerId:16});
  input.poll();assert.equal(s.aim.kind,'shoot');assert.equal(s.input.x,1);
  pad={id,index:0,buttons:[],axes:[0,0],mapping:'standard'};
  input.poll();assert(input.connected&&!s.aim&&!s.flight&&!s.input.x);
  assert.equal(stick.style.transform,'');
  stick.send('pointermove',{pointerId:15,clientX:55,clientY:50});assert.equal(s.input.x,0);
  actions.send('pointerup',{pointerId:16});assert(!s.flight);
  // The switch button cannot charge a kick or move control off the carrier.
  const carrier=s.user;
  button(4,true);button(4,false);assert.equal(s.user,carrier);assert(!s.flight&&!s.aim);
  button(7,true);assert(s.dash);button(7,false);assert(!s.dash);
  button(1,true);assert.equal(s.aim.kind,'loft');ms+=400;button(1,false);
  assert(s.flight.loft&&s.flight.vz>0&&s.stats[0].lofts===1);
  input.clear();Object.assign(s,scene(kid,eleven));input.poll();
  s.owner=s.teams[1][2];s.possession=1;
  const before=s.user;
  button(4,true);input.poll();assert.notEqual(s.user,before);assert.equal(changes,1);
  s.owner=s.user;s.possession=0;button(4,false);assert(!s.aim&&!s.flight);
  button(9,true);button(9,false);assert(paused);
  dialog=true;button(9,true);dialog=false;input.poll();assert(paused);
  button(9,false);button(9,true);button(9,false);assert(!paused);
  button(2,true);assert.equal(s.aim.kind,'shoot');
  pad=null;input.poll();assert(paused&&!input.connected&&!s.flight&&!s.aim);
  ctrl.abort();
}
// A five-a-side loft clears the same defender who intercepts a ground pass.
for(const kid of [true,false])for(const kind of ['loft','pass']){
  const s=scene(kid,false),target=s.teams[0][2],defender=s.teams[1][2];
  const block={x:(target.x+s.ball.x)/2,y:(target.y+s.ball.y)/2,vx:0,vy:0};
  assert(F.kick(s,kind,.5,{},target));
  const f=s.flight;
  let peak=0;
  for(let t=0;s.flight&&t<360;t++){
    Object.assign(defender,block);F.advance(s,1/120);
    peak=Math.max(peak,s.ball.z);
  }
  if(kind==='loft'){
    assert(peak>60&&Math.abs(peak-f.peak)<.01);
    assert.equal(s.owner,target);
    assert.equal(s.stats[0].completed,1);
    F.advance(s,.25);assert.equal(s.ball.z,0);
  }else{
    assert.equal(peak,0);assert.equal(s.owner,defender);
  }
}
console.log('✓ DualSense and Switch 2 Pro inputs, transitions, settings, disconnect and five-a-side lob clearance');
