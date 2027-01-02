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

  // During the closing camera and replay, FullTime owns the controller.
  // The same dialog stays open throughout, and even the same held button
  // is seen by the two independent gamepad readers.
  pad.connected=true;body.classList.add('match-focus');
  const screen={
    matches:q=>q==='.ft-screen'||q==='.ft-complete:not(.ft-reviewing)'&&screen.ready&&!screen.replay,
    querySelector:q=>q.startsWith('.ft-report')&&!report.inert&&!report.hidden?report:null,
    getBoundingClientRect:()=>({top:0,bottom:500})
  };
  doc.querySelector=q=>q==='dialog[open]'&&screen;
  const list={getBoundingClientRect:()=>({top:160,bottom:250})};
  const details={open:false,querySelector:()=>summary};
  function item(key,y,section){
    const el=make(80,y);
    el.top=y;
    el.classList.remove=el.classList.delete;
    el.getBoundingClientRect=()=>({top:el.top,bottom:el.top+42});
    el.matches=q=>q.includes('button')||q==='[data-five='+key+']';
    el.closest=q=>{
      if(q==='[hidden],[inert]')return el.inert;
      if(q==='details[open]'&&key==='summary'&&details.open)return details;
      if(q===section)return section==='.ft-notes ol'?list:true;
    };
    el.scrollIntoView=()=>{
      el.scrolled=true;
      if(section==='.ft-notes ol')el.top=184;
      else if(el.top>=500)el.top=310;
    };
    return el;
  }
  const summary=item('summary',60),goal=item('goal',150,'.ft-notes ol'),save=item('save',295,'.ft-notes ol');
  const masked=item('masked',220),training=item('training',320);
  masked.inert=true;
  const games=item('games',400,'.ft-actions'),lobby=item('lobby',400,'.ft-actions'),go=item('go',550,'.ft-actions');
  const controls=[summary,goal,masked,save,training,games,lobby,go];
  const report={
    matches:q=>q==='.ft-report',closest:q=>q==='.ft-screen'?screen:null,
    querySelector:q=>controls.find(el=>el.matches(q)),querySelectorAll:()=>controls,
    contains:el=>controls.includes(el)||el===details
  };
  const wake=handlers['pitch-menu-ready'];
  const direction=(x,y)=>{pad.axes=[x,y];tick();pad.axes=[0,0];tick()};
  const press=button=>{pad.buttons[button].pressed=true;tick();pad.buttons[button].pressed=false;tick()};
  wake();assert.equal(frames.length,0);
  screen.ready=true;report.hidden=true;wake();assert.equal(frames.length,0);
  report.hidden=false;go.focus();pad.axes=[0,-1];wake();wake();tick();tick();
  assert.equal(doc.activeElement,go);assert.equal(go.clicks,0);
  pad.axes=[0,0];pad.buttons[pass].pressed=false;tick();
  press(pass);assert(go.scrolled);assert.equal(go.clicks,0,'first reveal an off-screen rematch');
  direction(0,-1);assert.equal(doc.activeElement,training);
  direction(0,-1);assert.equal(doc.activeElement,save);assert(save.scrolled);
  direction(0,-1);assert.equal(doc.activeElement,goal,'skip inert row');
  direction(0,-1);assert.equal(doc.activeElement,summary);
  details.open=true;press(cancel);assert(!details.open);assert.equal(lobby.clicks,0);
  screen.scrollTop=180;direction(0,-1);assert.equal(screen.scrollTop,0);
  direction(0,1);assert.equal(doc.activeElement,goal);
  direction(0,1);assert.equal(doc.activeElement,save);
  save.click=()=>{save.clicks++;report.inert=true;screen.replay=true};
  pad.buttons[pass].pressed=true;tick();tick();wake();
  assert.equal(save.clicks,1);assert.equal(frames.length,0);
  screen.replay=false;wake();assert.equal(frames.length,0);
  report.inert=false;save.focus();pad.buttons[pass].pressed=false;pad.buttons[cancel].pressed=true;
  wake();tick();tick();assert.equal(lobby.clicks,0,'close replay only once');
  pad.buttons[cancel].pressed=false;tick();
  direction(0,1);direction(0,1);assert.equal(doc.activeElement,go);
  // Narrow screens show rematch over a second row of exit buttons.
  direction(0,1);assert.equal(doc.activeElement,lobby);
  direction(0,-1);assert.equal(doc.activeElement,go);
  go.top=lobby.top;
  direction(-1,0);assert.equal(doc.activeElement,lobby);
  direction(-1,0);assert.equal(doc.activeElement,games);
  const stats=item('tab',64),map=item('tab',64);
  let selected=stats;
  for(const tab of [stats,map]){
    tab.matches=q=>q.includes('button')||q==='[data-ft-tab]';
    tab.getAttribute=k=>k==='aria-pressed'?String(selected===tab):null;
    tab.click=()=>{selected=tab};
  }
  controls.splice(0,1,stats,map);
  direction(0,-1);assert.equal(doc.activeElement,stats);
  direction(1,0);assert.equal(doc.activeElement,map);press(pass);assert.equal(selected,map);
  direction(0,1);assert.equal(doc.activeElement,goal);
  direction(0,1);assert.equal(doc.activeElement,save);
  direction(-1,0);assert.equal(doc.activeElement,map);
  const pair=[item('previous',85),item('next',85)];
  for(const el of pair)el.matches=q=>q.includes('button')||q==='[data-ft-shot]';
  controls.splice(2,0,...pair);
  direction(0,1);assert.equal(doc.activeElement,pair[0]);
  direction(1,0);assert.equal(doc.activeElement,pair[1]);
  press(pass);assert.equal(pair[1].clicks,1);
  direction(-1,0);assert.equal(doc.activeElement,pair[0]);
  direction(0,1);assert.equal(doc.activeElement,goal);
  direction(0,-1);assert.equal(doc.activeElement,pair[1]);
  direction(0,-1);assert.equal(doc.activeElement,map);
  controls.splice(2,2);
  screen.scrollTop=180;direction(0,-1);assert.equal(screen.scrollTop,0);
  for(const el of [goal,save,training,go]){
    direction(0,1);assert.equal(doc.activeElement,el);
  }
  press(cancel);assert.equal(lobby.clicks,1);
  press(pass);assert.equal(go.clicks,1);
  doc.querySelector=()=>null;tick();assert.equal(frames.length,0);
}
console.log('✓ Menu focus, pairing, repeat, full-time scrolling, rematch, replay isolation and disconnect');
