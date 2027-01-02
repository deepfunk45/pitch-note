// Real PlayPad mapping with deterministic D-pad and analog edges. The tiny
// screen implements only the rectangles used for directional menu navigation.
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
const source=file=>readFileSync(new URL(file+'.js',import.meta.url),'utf8');
for(const [id,mapping,pass,cancel] of [
  ['DualSense','standard',0,1],['Nintendo Switch 2 Pro Controller','standard',0,1],
  ['DualSense','',1,2],['Nintendo Switch 2 Pro Controller','',1,0]
]){
  const handlers={},frames=[];
  const pad={index:0,connected:true,id,mapping,axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false}))};
  const ctx={navigator:{getGamepads:()=>[pad]},getComputedStyle:()=>({visibility:'visible'}),
    requestAnimationFrame:f=>frames.push(f),addEventListener:(key,f)=>handlers[key]=f};
  const body={dataset:{page:'home'},classList:new Set(),contains:()=>true};
  body.classList.contains=x=>body.classList.has(x);
  const doc={body,hasFocus:()=>true,addEventListener(){},querySelector:s=>s==='#pad-dialog[open]'&&doc.remap};
  const make=(x,y,w=60)=>({
    clicks:0,classList:new Set(),matches:()=>true,
    getClientRects:()=>[1],getBoundingClientRect:()=>({left:x,top:y,right:x+w,bottom:y+42}),
    scrollIntoView(){},focus(){doc.activeElement=this},click(){this.clicks++},closest:()=>null
  });
  const start=make(50,30),setup=make(125,30),study=make(48,122),hidden=make(85,30);
  hidden.getClientRects=()=>[];
  body.querySelector=()=>start;body.querySelectorAll=()=>[start,hidden,setup,study];
  ctx.window=ctx;ctx.document=doc;
  for(const el of body.querySelectorAll())el.classList.remove=el.classList.delete;
  pad.buttons[pass].pressed=true;
  runInNewContext(source('pad'),ctx);runInNewContext(source('menu-pad'),ctx);
  const tick=(t=10)=>{assert.equal(frames.length,1);frames.shift()(t)};
  tick();tick();assert(!doc.activeElement,'held pairing button');
  pad.buttons[pass].pressed=false;tick();
  pad.axes[0]=.89;tick();assert.equal(doc.activeElement,start);
  tick(320);assert.equal(doc.activeElement,start);
  tick(470);assert.equal(doc.activeElement,setup);
  pad.axes[0]=0;tick();
  pad.buttons[pass].pressed=true;tick();tick();assert.equal(setup.clicks,1);
  pad.buttons[pass].pressed=false;tick();
  pad.buttons[cancel].pressed=true;tick();assert.equal(doc.activeElement,start);
  pad.buttons[cancel].pressed=false;tick();
  if(mapping)pad.buttons[13].pressed=true;else pad.axes[1]=.85;
  tick();assert.equal(doc.activeElement,study);
  pad.buttons[13].pressed=false;pad.axes[1]=0;
  doc.remap=true;tick();assert.equal(frames.length,0);
  doc.remap=false;handlers.focus();tick();
  body.classList.add('match-focus');pad.buttons[pass].pressed=true;tick();
  assert.equal(frames.length,0);assert.equal(study.clicks,0);
  body.classList.clear();handlers['pitch-menu-ready']();tick();assert.equal(study.clicks,0);
  pad.connected=false;tick();assert.equal(frames.length,0);
}
console.log('✓ Menu focus, pairing, repeat, button edges, modal isolation, live kickoff and disconnect');
