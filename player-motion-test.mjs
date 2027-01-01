// Measure joints in the same projected coordinates used for gameplay.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
globalThis.Path2D=class {};
for(const name of ['soccer','squad','match-roles','players','five-ai','referee','ball-control','five','broadcast'])
  await import('./'+name+'.js');
const g=PitchScale,noop=()=>{};
function surface(){
  let points;
  return {
    paths:[],tags:[],ovals:[],depth:0,
    save(){this.depth++},restore(){this.depth--},
    beginPath(){points=[]},moveTo(x,y){points.push({x,y})},lineTo(x,y){points.push({x,y})},
    stroke(){this.paths.push({color:this.strokeStyle,points})},
    roundRect(x,y,w,h){this.tags.push({x,y,w,h})},
    ellipse(x,y,w,h){this.ovals.push({x,y,w,h})},
    createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop}),
    translate:noop,scale:noop,rotate:noop,transform:noop,arc:noop,fill:noop,clip:noop,
    fillText:noop,closePath:noop,quadraticCurveTo:noop,bezierCurveTo:noop
  };
}
const point=(x,y)=>({x,y}),dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
const render=(p,t=0,pose={})=>{
  const c=surface();
  drawFootballer(c,Object.freeze({team:0,num:11,x:0,y:0,dx:1,dy:0,...p}),t,1,null,
    {eleven:true,pixelHeight:26,ballRadius:4,...pose});
  assert.equal(c.depth,0);
  const boots=c.paths.filter(l=>l.color==='#0c1830').map(l=>l.points[1]);
  const arms=c.paths.filter(l=>l.points.length===3).map(l=>l.points);
  assert.equal(boots.length,2);assert.equal(arms.length,2);
  for(const l of c.paths)for(const q of l.points)assert(Number.isFinite(q.x+q.y));
  return {boots,arms,head:c.ovals.at(-1)};
};

// A planted toe stays in place as the runner passes over it, including
// diagonal runs on the near and far sides of the oblique pitch.
for(const speed of [.5,.78,1])for(const side of [-1,1])for(const angle of [0,.7,-1.5,2.3,Math.PI]){
  const dx=Math.cos(angle),dy=Math.sin(angle),skew=.18*side,depth=.93+.1*side;
  const foot=side*dx>=0?1:0;
  const stride=(.72+1.28*speed)*67/1.78;
  let ground;
  for(let i=0;i<=9;i++){
    const elapsed=.05*i,step=Math.PI*(1+side*.5+elapsed);
    const pose=render({step,speed,dx,dy},0,{skew,depth});
    const toe=pose.boots[1-foot];
    const planted=point(toe.x+(dx+skew*dy)*elapsed*stride,toe.y+dy*depth*elapsed*stride);
    ground??=planted;
    assert(dist(ground,planted)<.01,'sliding foot');
  }
}
const idle=render({},.1),breath=render({},1.1);
assert.deepEqual(idle.boots,breath.boots);assert(dist(idle.head,breath.head)>.28);
const braced=render({},.1,{receive:1});
assert(braced.head.y>idle.head.y+1,'bend the knees before the first touch');
assert(braced.arms.every((arm,i)=>dist(arm[2],idle.arms[i][2])>2),'open arms for balance');
const walk=step=>render({speed:.1,step},0,{receive:0});
assert(dist(walk(0).boots[0],walk(Math.PI).boots[0])>3,'short adjustment steps are visible');
const kick=render({kick:.6}),tackle=render({tackle:.17});
assert(kick.boots[1].y<idle.boots[1].y-10&&Math.abs(kick.boots[0].y-idle.boots[0].y)<.01);
assert(tackle.head.y>idle.head.y+6);
assert(render({speed:1,step:Math.PI/2}).arms[1][2].x<render({speed:1,step:Math.PI*1.5}).arms[1][2].x);

// Both hands clasp the overhead ball. They follow through as a pair.
for(const dy of [-1,1]){
  const ball=point(0,-74),p={dx:0,dy};
  const raise=render({...p,throwIn:true},0,{ball});
  const follow=render({...p,throwTime:.12});
  for(const [i,arm] of raise.arms.entries()){
    assert(dist(arm[2],ball)<5);
    assert(follow.arms[i][2].y>arm[2].y+12);
  }
  assert(raise.arms[0][2].x*raise.arms[1][2].x<0);
}
const high=render({gk:true},0,{dive:1,ball:{x:6,y:-85,base:0}});
assert(high.boots.every(q=>q.y<-6)&&high.arms.some(a=>a[2].y<-77));

// Check that number badges leave the real ball visible during the throw.
for(const mode of ['wide','follow'])for(const width of [360,950])for(const end of [g.top,g.bottom]){
  const s=Five.make(false,0,30,Object.values(Squad.lineup(false)),90);
  Object.assign(s.ball,{x:490,y:end});
  const p=Referee.boundary(s,'throwIn',0);
  s.user=s.owner=p;p.throwIn=true;s.ball.z=1.86*g.unit;
  const c=surface(),canvas={clientWidth:width,clientHeight:width*.64,getContext:()=>c};
  Broadcast.select(false,mode);
  const cam=Broadcast.create(canvas,false,true);
  cam.lens.move(s,1,false);
  cam.players(s,1,p,true,()=>({}));
  const b=cam.pt(s.ball);
  b.y-=(s.ball.z+s.radius)*b.k;
  const r=Math.max(s.radius*b.k,3.5*1000/width);
  assert(c.tags.length);
  for(const box of c.tags)assert(b.x+r<box.x||b.x-r>box.x+box.w||b.y+r<box.y||b.y-r>box.y+box.h);
}
console.log('✓ Planted strides, counter-swing, breathing, kicking, reaching, high catches and overhead throws with clear labels');
