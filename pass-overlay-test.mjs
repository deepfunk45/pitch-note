// Test real 11v11 control picking and camera motion with approximate CSS
// rectangles. Pass --report for a larger deterministic, multi-seed sample.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['soccer','squad','five-ai','referee','ball-physics','impact',
  'ball-control','body-physics','net-physics','five','match-roles','broadcast'])await import('./'+name+'.js');
const tags=[],noop=()=>{},report=process.argv.includes('--report');
const ctx=new Proxy({
  getImageData:(x,y,w,h)=>({data:new Uint8Array(w*h*4)}),
  createImageData:(w,h)=>({data:new Uint8Array(w*h*4)}),
  beginPath(){this.tag=null},
  roundRect(x,y,w,h){this.tag={x,y,w,h};tags.push(this.tag)},
  stroke(){if(this.tag)this.tag.border=this.strokeStyle}
},{get:(o,k)=>o[k]??noop});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
window.drawStadium=window.drawFootballer=window.drawMatchBall=noop;
const cap=(n,min,max)=>Math.max(min,Math.min(max,n));
for(const [w,h] of [[844,390],[568,320],[1363,936]]){
  const small=w<700,edge=Math.max(7,.018*h),base=cap(Math.min(h*.25,w*.15),78,132);
  const face=cap(Math.min(h*.15,w*.08),42,73),gap=cap(.016*h,5,11);
  const pw=2*face+gap,ph=2*(face+gap)+(h<340?36:cap(.057*w,39,46));
  const controls=[[edge,h-edge-4-base,base,base],[w-edge-pw,h-edge-4-ph,pw,ph]];
  const boxes=[[9,8,small?115:224,36],[small?124:233,8,74,36],[9,54,small?152:265,43],
    [w-(small?130:172),8,small?122:164,36],[w/2-42,h-65,84,58]];
  const panels=[...boxes,...controls].map(box=>({
    style:{},reads:0,getBoundingClientRect(){
      this.reads++;
      const [left,top,width,height]=box;
      return {left,top,width,height};
    }
  }));
  const stick=panels[boxes.length];
  const shell={querySelector:()=>stick,querySelectorAll:selector=>
    panels.filter(p=>p===stick?selector.includes('.stick'):p!==panels.at(-1)||selector.includes('.actions'))};
  const canvas={clientWidth:w,clientHeight:h,closest:()=>shell,getContext:()=>ctx,
    dataset:{immersive:'true',xiView:'follow',padRight:String(edge+pw+14),padTop:String(controls[1][1]-10)},
    getBoundingClientRect:()=>({left:0,top:0,width:w,height:h})};
  const cam=Broadcast.create(canvas,false,true),F=Five;
  const stats={width:w,height:h,labels:0,overlaps:0,priority:0};
  let anchor;
  function paint(s,t){
    tags.length=0;
    cam.begin(s,t,false);cam.players(s,t,s.user,true,()=>({}),F.nextDefender(s));
    const k=Math.min(w/1000,h/cam.lens.height);
    const offsetX=(w-1000*k)/2,offsetY=(h-cam.lens.height*k)/2;
    const receiver=s.flight?.receiver||s.hint?.receiver;
    for(const tag of tags){
      const x=tag.x*k+offsetX,y=tag.y*k+offsetY,tw=tag.w*k,th=tag.h*k;
      const clientX=x+tw/2,clientY=y+th/2;
      const p=Broadcast.touch(canvas,{clientX,clientY}).badge;
      assert.ok(p&&!p.team);
      stats.labels++;
      if(p===s.user||p===receiver)stats.priority++;
      if(p===s.user)assert.equal(tag.border,'#ffed5b');
      else if(p===receiver)assert.equal(tag.border,'#9bffe4');
      if(p===s.user)anchor=[clientX,clientY];
      for(const [u,v,b,d] of controls){
        if(x+tw>u&&x<u+b&&y+th>v&&y<v+d)stats.overlaps++;
      }
    }
  }
  const make=i=>{
    const s=F.make(false,0,30,Object.values(Squad.lineup(false)),Math.imul(2654435761,i)+2831);
    F.setTempo(s,1.25);F.start(s);return s;
  };
  for(let i=0;i<(report?5:1);i++){
    const s=make(i);
    for(let n=0;n<800&&s.phase!=='end';n++){
      if(s.phase==='half')F.start(s);
      if(s.phase==='play'&&s.owner===s.user&&s.held>.75+i*.115){
        const a=s.kickoffTaker?{kind:'pass'}:F.suggestion(s);
        if(a||s.held>1.07+i*.115)F.kick(s,a?.kind||'pass',0);
      }
      F.advance(s,1/30);s.hint=F.suggestion(s);
      if(s.phase==='play')paint(s,n/30+1);
    }
  }
  if(report)console.log(stats);
  assert.ok(stats.labels>2900&&stats.priority>=900,'avoid hiding labels to resolve overlaps');
  assert.equal(stats.overlaps,0);
  // Move the base over the current label, leave it there while dragging,
  // and release. Only a change of anchor may cause new layout reads.
  const s=make(0);
  s.hint=F.suggestion(s);s.showRoles=false;
  paint(s,28);
  assert.equal(stick.reads,1);
  const old=controls[0].slice(),[x,y]=anchor;
  controls[0].splice(0,2,x-base/2,y-base/2);
  stick.style.transform='translate(99px,-120px)';
  paint(s,28.01);paint(s,28.02);
  assert.equal(stick.reads,2);
  assert.ok(Math.hypot(anchor[0]-x,anchor[1]-y)>base/2);
  controls[0].splice(0,2,...old.slice(0,2));stick.style.transform='';
  paint(s,28.03);
  assert.equal(stick.reads,3);
  assert.equal(stats.overlaps,0);
}
console.log('✓ Fullscreen number tags, active and receiving colours, fixed controls and floating stick');
