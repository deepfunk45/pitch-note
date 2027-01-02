// Verify both sides, all tempos and the real tap/keyboard handlers. These
// passes isolate an unmarked first touch away from the other outfielders.
import assert from 'node:assert/strict';
class Surface extends EventTarget{
  dataset={};style={};classList={toggle(){}};
  focus(){}setPointerCapture(){}closest(){return null}matches(){return false}
  getBoundingClientRect(){return {width:1000,height:640,left:0,top:0}}
  send(type,props){this.dispatchEvent(Object.assign(new Event(type),props))}
}
globalThis.window=new Surface();
globalThis.document={querySelector:()=>null};
Object.defineProperty(globalThis,'navigator',{value:{getGamepads:()=>[]}});
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics',
  'net-physics','five','pad','broadcast','play-touch','five-input'])await import('./'+n+'.js');
const F=window.Five,P=window.PitchScale,m=P.unit;
window.Match={icon:()=>''};
const canvas=new Surface(),pad=new Surface(),actions=new Surface(),stick=new Surface(),card=new Surface();
stick.closest=()=>card;
actions.children=['through','shoot','pass','dash','loft'].map(fiveKey=>({dataset:{fiveKey},classList:{toggle(){}}}));
pad.querySelector=q=>q==='.actions'?actions:q==='.stick'?stick:new Surface();
const touch=(type,x,y)=>canvas.send(type,{button:0,pointerId:5,pointerType:'touch',clientX:x,clientY:y});
const tap=(x,y)=>{touch('pointerdown',x,y);touch('pointerup',x,y)};
const key=key=>{window.send('keydown',{key});window.send('keyup',{key})};
function setup(kind='pass',kid=false,level=0,tempo=1.25){
  const s=F.make(kid,level,30,Object.values(window.Squad.lineup(kid)),282);
  F.setTempo(s,tempo);F.start(s);s.kickoffTaker=null;
  for(const q of s.teams[1])Object.assign(q,{x:840,y:150+q.slot*28});
  const p=s.teams[0][6],ac=new AbortController();
  Object.assign(p,{x:500+13*m,y:P.mid});
  assert(F.kick(s,kind,0,{},p));
  const input=window.FiveInput({s,canvas,pad,enabled:()=>true,pause(){},change(){},signal:ac.signal});
  const step=()=>F.advance(s,1/(120*tempo),input.finishPass);
  const arrive=()=>{
    const f=s.flight;
    let ticks=0;
    while(s.flight===f&&s.phase==='play'&&ticks++<400)step();
    return [ticks,p.x,p.y,s.ball.x,s.ball.y,s.ball.z];
  };
  return {s,p,step,arrive,input,close:()=>ac.abort()};
}
const runs=[],reversals=[];
for(const kid of [false,true])for(const level of [0,1,2])for(const tempo of F.tempos)
  for(const kind of ['pass','through','loft']){
    const control=setup(kind,kid,level,tempo),baseline=control.arrive();
    control.close();
    for(const side of [-1,1]){
      const {s,p,step,arrive,close}=setup(kind,kid,level,tempo);
      tap(p.x,p.y+side*13*m);
      assert(s.target);
      assert.deepEqual(arrive(),baseline,'tap changed pass trajectory or contact');
      assert(s.owner===p&&s.target);
      if(kind==='loft')assert.equal(s.ballControl.arc,undefined);
      const y=p.y;
      for(let i=0;i<60;i++)step();
      assert.equal(s.owner,p);
      runs.push(side*(p.y-y)/m);
      close();
      if(kind==='loft')continue;
      const flip=setup(kind,kid,level,tempo);
      F.direction(flip.s,0,-side);
      assert.deepEqual(flip.arrive(),baseline);
      F.direction(flip.s,0,side);
      for(let i=0;i<27;i++){
        flip.step();
        const b=flip.s.ball,q=flip.p,d=Math.hypot(b.x-q.x,b.y-q.y)/m;
        assert(d>.4&&d<1.1);
        assert(Math.hypot(b.vx-q.vx,b.vy-q.vy)/m<13);
      }
      reversals.push(side*(flip.s.ball.y-flip.p.y)/m);
      flip.close();
    }
  }
assert.equal(runs.length,108);assert(Math.min(...runs)>1);
assert.equal(reversals.length,72);assert(Math.min(...reversals)>.4);
{
  const {s,p,input,arrive,close}=setup();
  const run=()=>tap(p.x,p.y+13*m);
  run();key('Backspace');assert.equal(s.target,null);
  run();tap(p.x,p.y-31);assert.equal(s.target,null);
  run();key('z');assert.equal(s.target,null);assert.equal(input.intent().next,'shoot');
  run();assert(s.target);assert.equal(input.intent().next,null);
  key('x');arrive();assert.equal(s.target,null);
  assert.equal(s.flight?.from,p,'one-touch pass must take priority');
  close();
}
{
  const {s,p,arrive,close}=setup();
  tap(p.x,p.y+13*m);assert(s.target);
  Object.assign(s.teams[1][4],{x:555,y:P.mid});
  arrive();
  assert.equal(s.possession,1);assert.equal(s.target,null,'do not inherit the run after an interception');
  close();
}
console.log('✓ Tap destinations after 0.5s',runs.length,Math.min(...runs),Math.max(...runs),
  'side change after 0.225s',reversals.length,Math.min(...reversals),Math.max(...reversals));

// Change direction on each of the first 14 ticks of a grounded trap.
// Freeze the player's origin to isolate the motion around the plant foot.
let peak=0,min=Infinity,count=0;
for(const reach of [.69,.99])for(const dash of [false,true])for(let foot=0;foot<12;foot++)
  for(let stick=-1;stick<12;stick++)for(let delay=0;delay<14;delay++)for(let exit=0;exit<12;exit++){
    const direction=n=>({x:Math.cos(n*Math.PI/6),y:Math.sin(n*Math.PI/6)});
    const {x:dx,y:dy}=direction(foot);
    const p={step:0,x:0,y:0,vx:0,vy:0,team:0,reach:m,dx,dy,touchX:reach*m,touchY:0,touchZ:0};
    const ball={x:p.touchX,y:0,z:0,vx:-18*m,vy:3*m,vz:0};
    const s={user:p,owner:p,radius:.11*m,eleven:true,dash,input:stick<0?{x:0,y:0}:direction(stick),ball};
    window.BallControl.acquire(s,p,{kind:'pass',receiver:p,from:{team:0},vx:ball.vx,vy:ball.vy},false);
    for(let i=0;i<27;i++){
      if(i===delay)s.input=direction(exit);
      const {x,y}=ball;
      window.BallControl.carry(s,p,1/120);
      peak=Math.max(peak,Math.hypot(x-ball.x,y-ball.y)*120/m);
      min=Math.min(min,Math.hypot(ball.x,ball.y)/m);
    }
    count++;
  }
assert(min>.4&&peak<13);
console.log('✓ Ground trap changes',count,'peak speed',peak,'minimum radius',min);
