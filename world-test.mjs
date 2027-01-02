// Projection / touch / GPU agreement, all sizes and both ends. The
// world uses one metre scale. The camera cannot modify a match or its RNG.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','broadcast','world-camera','pitch-geometry'])await import('./'+name+'.js');
const g=PitchScale,m=g.unit;
function close(x,y,epsilon=1e-3){
  assert.ok(Math.abs(x-y)<epsilon,x+' expected '+y);
}
for(const [name,build] of Object.entries(PitchGeometry)){
  const {vertices,indices}=build();
  assert(vertices instanceof Float32Array&&vertices.length%12===0&&vertices.every(Number.isFinite));
  assert(indices instanceof Uint32Array&&indices.length%3===0&&indices.every(i=>i*12<vertices.length));
  for(let i=0;i<vertices.length;i+=12){
    const [x,y,z,nx,ny,nz,r,v,b,u,w,kind]=vertices.subarray(i,i+12);
    close(Math.hypot(nx,ny,nz),1,.02);
    assert([r,v,b,u,w].every(n=>n>=0&&n<=1));
    if(name==='ball')close(Math.hypot(x,y,z),1);
    if(name==='field')assert.equal(y,0);
    if(name==='frames'&&kind===5){close(Math.abs(z),34);assert(y>1&&y<=1.561)}
    if(name==='nets'){
      assert(Math.abs(z)<=3.721&&Math.abs(x)<=54.701&&Math.abs(x)>=52.499&&y>=0&&y<=2.501);
      assert([1,2,3,4].includes(kind));
    }
  }
}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function check(q,p,z=0){
  const screen=q.point(p,z),v=[(p.x-500)/m-q.eye[0],z/m-q.eye[1],(p.y-g.mid)/m-q.eye[2]];
  const d=dot(v,q.forward),x=dot(v,q.right),y=dot(v,q.up);
  assert(d>.15);
  const depth=q.depth[0]+q.depth[1]/d;
  assert(depth>-1&&depth<1,'inside GPU clip volume');
  close(500*(1+q.lens[2]+x/d*q.lens[0]),screen.x);
  close(q.height*.5*(1-q.lens[3]-y/d*q.lens[1]),screen.y);
  if(!z){
    const world=q.inverse(screen.x,screen.y);
    close(world.x,p.x,.003);close(world.y,p.y,.003);
  }
  return Math.min(screen.x,1000-screen.x,screen.y,q.height-screen.y);
}
const settings=[[1000,640],[320,1080],[844,462,184,232],[667,562,176,184],[2560,281],[3000,220]];
const s=Five.make(false,0,30,Object.values(Squad.lineup(false)),2831);
Five.start(s);s.kickoffTaker=null;
const corners=[g.left,g.right].flatMap(x=>[g.top,g.mid,g.bottom].map(y=>({x,y})));
for(const [w,h,padRight,padTop] of settings){
  const base=Broadcast.makeLens(true,false,false,{dataset:{immersive:padRight?'true':'false',padRight,padTop}});
  base.viewport(w,h);
  const q=MatchLens3D.create();
  let fixed;
  for(const p of corners){
    Object.assign(s.ball,p);Object.assign(s.user,p);
    base.move(s,1,true);q.adjust(base,s,true,null,1);
    const snapshot=JSON.stringify([q.lens,q.eye,q.right,q.up,q.forward]);
    if(fixed)assert.equal(snapshot,fixed,'fixed camera cannot move towards a corner');
    fixed=snapshot;
    for(const p of corners){
      assert(check(q,p)>0);
      assert(check(q,p,g.height)>0);
    }
  }
  let t=0;
  for(const p of corners){
    Object.assign(s.ball,p);Object.assign(s.user,p);
    base.move(s,t,false);q.adjust(base,s,false,null,t);
    assert(check(q,s.ball,s.radius)>5);check(q,s.ball);
    t+=.017;
  }
  for(const attack of [-1,1])for(const flank of [-1,1]){
    const target={x:attack>0?g.right:g.left,y:g.mid+flank*g.halfGoal};
    for(const angle of ['side','goal','net','track']){
      const replay={x:500,y:320,zoom:4,cx:target.x,cy:target.y,cz:g.ball,angle,flank,attack};
      const shot={...s,ball:target,replay};
      base.move(shot,13,false);q.adjust(base,shot,false);
      assert(check(q,target,g.ball)>0);
      const prior=JSON.stringify([q.lens,q.eye]);
      q.adjust(base,s,true);q.adjust(base,shot,false);
      assert.equal(JSON.stringify([q.lens,q.eye]),prior);
    }
  }
}
console.log('✓ Goal geometry, 3D projection and pick, six viewports, both goal lines, fixed camera and four XI replay angles');
