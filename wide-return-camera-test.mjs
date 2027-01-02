// The production keyboard handlers and 120 Hz match share a virtual clock.
// Track a centre forward giving and receiving the ball on each wing.
import assert from 'node:assert/strict';
class Surface extends EventTarget {
  dataset={}; style={}; classList={toggle(){}};
  focus(){} setPointerCapture(){}
  getBoundingClientRect(){return {width:500,height:360,left:16,top:8}}
  closest(){return null}
  matches(){return false}
  send(type,key){this.dispatchEvent(Object.assign(new Event(type),{key}))}
}
globalThis.window=new Surface();
globalThis.document={querySelector:()=>null};
let now=0;
globalThis.performance={now:()=>now};
Object.defineProperty(globalThis,'navigator',{configurable:true,value:{getGamepads:()=>[]}});
for(const n of ['soccer','squad','formations','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','pad','broadcast','play-touch','five-input'])await import('./'+n+'.js');
const canvas=new Surface(),pad=new Surface(),actions=new Surface(),stick=new Surface(),card=new Surface();
stick.closest=sel=>sel==='.game-card'?card:null;
actions.children=['through','shoot','pass','dash','loft'].map(fiveKey=>({dataset:{fiveKey},classList:{toggle(){}}}));
pad.querySelector=selector=>selector==='.actions'?actions:selector==='.stick'?stick:new Surface();
window.Match={icon:()=>''};
const P=window.PitchScale,F=window.Five;
const down=key=>window.send('keydown',key),up=key=>window.send('keyup',key);
function start(i,level=0,kid=false,system=0){
  now=0;
  const s=F.make(kid,level,30,Object.values(window.Squad.lineup(kid)),Math.imul(i,2654435761)+2831);
  F.setTempo(s,1.25);window.Formations.set(s,system);F.start(s);
  const ctrl=new AbortController();
  const input=window.FiveInput({canvas,pad,s,enabled:()=>s.phase==='play',pause(){},
    change(){F.change(s)},signal:ctrl.signal});
  return {s,input,close:()=>ctrl.abort()};
}

const report=[];
function run(id,wing,gap,kid=false,plan=1){
  const {s,input,close}=start(id+870,0,kid,1);
  F.setPlan(s,plan);
  const nine=s.teams[0][9];
  const views=(kid?[[568,563,154,162],[568,563,154,162,2]]:[
    [1200,500],[844,462,184,232],[568,563,154,162],[390,1080],
    [1200,500,0,0,2],[844,462,184,232,2]
  ]).map(([width,height,padRight,padTop,step=1])=>{
    const camera=window.Broadcast.makeLens(true,kid,false,{dataset:{
      immersive:height<=640?'true':'false',xiView:'follow',padRight,padTop}});
    camera.viewport(width,height);
    const row={id,kid,width,fps:60/step,frames:0,margin:Infinity,ball:Infinity,pan:0,accel:0,scale:0};
    report.push(row);
    let vx=0,vy=0;
    return (frame,active)=>{
      if(frame%step)return;
      const {x,y,zoom}=camera;
      camera.move(s,1+frame/60,false);
      const k=camera.zoom/zoom;
      const dx=(500-(500-x)*k-camera.x)/step,dy=(height/2-(height/2-y)*k-camera.y)/step;
      if(active){
        const edge=(q,r,h)=>Math.min(q.x-r*q.k,1000-q.x-r*q.k,q.y-h*q.k,height-q.y,
          Math.max(camera.padX-q.x-r*q.k,camera.padY-q.y));
        row.frames++;
        row.margin=Math.min(row.margin,edge(camera.point(nine),4,P.height));
        row.ball=Math.min(row.ball,edge(camera.point(s.ball),s.radius,s.radius));
        row.pan=Math.max(row.pan,Math.hypot(dx,dy));
        row.accel=Math.max(row.accel,Math.hypot(dx-vx,dy-vy)/step);
        row.scale=Math.max(row.scale,Math.abs(Math.log(k))/step);
      }
      vx=dx;vy=dy;
    };
  });
  // The variable tap intervals reproduce the same real keyboard sequence
  // at both draw rates, with the physics clock untouched.
  let rng=0x56a987+id*73419;
  const rand=()=>((rng=(Math.imul(1664525,rng)+1013904223)>>>0)/4294967296);
  let key,due=0,release=0,approach=false,out=false,back=false;
  for(let frame=0;frame<900&&s.phase==='play'&&!s.possession&&!s.setPiece;frame++){
    s.hint=F.suggestion(s);
    const f=s.flight;
    // On small screens the incoming pass can bring the goal into
    // camera range a few ticks before the ball goes out to the wing.
    if(kid&&f?.receiver===nine&&P.goalDistance(s.ball)<34)approach=true;
    if(f?.from===nine&&f.receiver?.num===wing)out=true;
    if(out&&f?.from?.num===wing&&f.receiver===nine)back=true;
    for(const view of views)view(frame,out||approach);
    now=frame*1000/60;
    if(key&&frame>=release){up(key);key=null}
    if(frame>=due&&!key){
      key=P.goalDistance(f?.meet||f||s.ball)<=22?'z':'x';
      due=frame+Math.max(14,Math.round(gap*(.7+.6*rand())));
      release=frame+Math.min(due-frame-2,Math.round(3+12*rand()));
      down(key);
    }
    input.poll(now);
    F.advance(s,1/60,input.finishPass);
    if(s.stats[0].shots)break;
  }
  close();
  assert(out&&back&&s.flight?.kind==='shot'&&s.flight.from===nine,'Expected return and shot in fixture '+id);
}
run(24,23,18);
run(25,11,28);
run(73,23,28,true,0);
run(78,11,18,true);
if(process.argv.includes('--report'))console.table(report);
for(const row of report){
  const label=JSON.stringify(row);
  assert(row.frames>=60&&row.margin>24&&row.ball>24,label);
  assert(row.pan<(row.width===390?24:row.kid?18:15)&&row.accel<7&&row.scale<.025,label);
}
console.log('OK: centre forward and ball stay visible through both legs of a wide exchange at 30 and 60 Hz');
