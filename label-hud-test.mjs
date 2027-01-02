// Project real XI tags into an immersive canvas with overlaid HTML panels.
// CSS pixels, logical coordinates and the backing store need not be equal.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['soccer','squad','match-roles','broadcast'])await import('./'+name+'.js');
const tags=[],noop=()=>{};
const ctx=new Proxy({
  getImageData:(x,y,w,h)=>({data:new Uint8Array(w*h*4)}),
  createImageData:(w,h)=>({data:new Uint8Array(w*h*4)}),
  beginPath(){this.tag=null},
  roundRect(x,y,w,h){
    this.tag={x:x+w/2,y:y+h/2,w,h,text:[]};tags.push(this.tag);
  },
  stroke(){if(this.tag)this.tag.border=this.strokeStyle},
  fillText(text){tags.at(-1).text.push(text)}
},{get:(o,k)=>o[k]??noop});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
window.drawStadium=window.drawFootballer=window.drawMatchBall=noop;
let checked=0;
for(const [width,height] of [[1280,720],[844,390],[568,320],[390,270],[2560,480]]){
  const left=28,top=14,small=width<700;
  const score=[9,8,small?115:224,36],clock=[score[2]+9,8,74,36];
  const strip=[9,54,small?152:265,43],tools=[width-(small?130:172),8,small?122:164,36];
  const radar=[width/2-42,height-65,84,58];
  const boxes=[score,clock,strip,tools,radar];
  let reads=0;
  const panels=boxes.map(b=>({getBoundingClientRect(){
    reads++;return {left:left+b[0],top:top+b[1],width:b[2],height:b[3]};
  }}));
  const canvas={
    clientWidth:width,clientHeight:height,dataset:{immersive:'true',xiView:'follow'},
    closest:()=>({querySelectorAll:selector=>{
      assert(selector.includes('.pad-tip'));return panels;
    }}),getContext:()=>ctx,
    getBoundingClientRect:()=>({left,top,width,height})
  };
  const cam=Broadcast.create(canvas,small,true);
  const user={team:0,slot:8,num:23},next={team:0,slot:1,num:14},receiver={team:0,slot:9,num:9};
  // Freeze the lens to place a boot precisely at each problematic edge.
  const s={eleven:true,radius:PitchScale.ball,players:[user,next,receiver],user,owner:user,
    hint:{kind:'pass',receiver},replay:{x:500,y:320,zoom:3},ball:Broadcast.ground(500,320)};
  const paint=(points,time=1)=>{
    tags.length=0;
    cam.begin(s,time,false);
    const h=cam.lens.height,k=Math.min(width/1000,height/h);
    const x0=width/2-k*500,y0=height/2-k*h/2;
    for(const [i,[x,y]] of points.entries())
      Object.assign(s.players[i],cam.lens.inverse((x-x0)/k,(y-y0)/k));
    cam.players(s,time,user,true,()=>({}),next);
    const picked=new Map();
    for(const [i,b] of tags.entries()){
      assert(b.x>=b.w/2&&b.y>=b.h/2&&b.x+b.w/2<=1000&&b.y+b.h/2<=h);
      const x=x0+k*b.x,y=y0+k*b.y;
      const p=Broadcast.touch(canvas,{clientX:left+x,clientY:top+y}).badge;
      assert(p&&!picked.has(p),'tap must select one unique player');
      picked.set(p,{x,y});
      if(p===next)assert.equal(b.border,'#98edff');
      if(p===user)assert.equal(b.border,'#ffed5b');
      assert.deepEqual(b.text,s.showRoles===false?[String(p.num)]:[MatchRoles.code(p.slot),String(p.num)]);
      for(const [u,v,w,h] of boxes)if(w&&h)
        assert(Math.abs(x-u-w/2)>(w+k*b.w)/2||Math.abs(y-v-h/2)>(h+k*b.h)/2,
          'label behind HUD at '+width+'px');
      for(const a of tags.slice(0,i))
        assert(Math.abs(a.x-b.x)>(a.w+b.w)/2||Math.abs(a.y-b.y)>(a.h+b.h)/2);
      checked++;
    }
    assert.equal(picked.size,3,"tappable at "+width+"x"+height);
    return picked;
  };
  const inset=width>2000?215:2;
  const cluster=[[inset+40,42],[inset+102,89],[width-inset-35,43]];
  const first=paint(cluster);
  if(small)for(const [i,p] of s.players.entries()){
    const q=first.get(p),[x,y]=cluster[i];
    assert(Math.hypot(q.x-x,q.y-y)<97,'keep compact phone labels close');
  }
  assert.deepEqual(first,paint(cluster,1.1));
  if(small){
    const crowded=paint([[41,64],[49,42],[39,13]],1.2);
    for(const {x,y} of crowded.values())
      assert(x<115&&y<150,'stack a crowded group near the strip rather than crossing the screen');
  }
  assert.equal(reads,panels.length,'no extra DOM measurements during a pan');
  // The fullscreen notice can arrive asynchronously and then disappear
  // on the first action. No tag or touch target may remain underneath.
  const tip=[width-8-Math.min(width*.35,250),54,Math.min(width*.35,250),54];
  boxes.push(tip);
  panels.push({getBoundingClientRect(){
    return {left:left+tip[0],top:top+tip[1],width:tip[2],height:tip[3]};
  }});
  cam.resize();
  paint([[inset+40,42],[inset+102,89],[width-inset-35,82]],1.4);
  // A denied request also shows the notice over the top of a portrait
  // or non-immersive pitch. It should not hide a tappable shirt number.
  delete canvas.dataset.immersive;
  tip[0]=(width-tip[2])/2;tip[1]=7;
  cam.resize();
  const centre=width/2,spread=Math.min(width*.16,height*.42);
  paint([[centre-spread,84],[centre,82],[centre+spread,80]],1.5);
  canvas.dataset.immersive='true';
  boxes.pop();panels.pop();
  // The information panel moves to the bottom after a controller connects.
  strip[1]=height-52;strip[2]+=24;
  cam.resize();s.showRoles=false;
  paint([[inset+26,height-23],[width/2,height-35],[width-inset-8,height-3]],2);
  assert.equal(reads,panels.length*4);
  if(width>2000)continue;
  // Whole player not required to keep the switching cue. A long pass
  // beyond the top edge must still have a tappable directional badge.
  strip[1]=54;cam.resize();s.showRoles=true;
  const passes=[[width*.44,height*.62],[-1,height*.58],[0,-32]];
  paint(passes,3);
  s.owner=null;s.flight={kind:'pass',receiver:user};
  paint([passes[2],passes[1],passes[0]],3.2);
}
console.log('✓ '+checked+' XI HUD-safe labels, touch picks, switch and off-screen pass cues');
