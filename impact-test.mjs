// The collision query is independent of camera scale, kick planning and AI.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
await import('./soccer.js');
await import('./impact.js');
const g=PitchScale,m=g.unit,r=g.ball,R=r+g.postR,edge=r+g.halfLine;
const first=Impact.first;
const close=(a,b,eps=1e-7)=>assert(Math.abs(a-b)<eps,a+' vs '+b);
const state=(...players)=>({radius:r,players,owner:null,flight:null});
const root=state();
const point=(x,y,z=0)=>({x,y,z});
const normal=hit=>close(Math.hypot(hit.nx,hit.ny,hit.nz),1);

for(const dir of [-1,1]){
  const end=dir>0?g.right:g.left;
  const path=(y,z=0)=>[point(end-dir*20*m,y,z),point(end+dir*7*m,y,z)];
  const center=path(g.mid);
  assert.equal(first(root,center[0],point(end+dir*edge,g.mid)),null);
  const goal=first(root,...center);assert.equal(goal.kind,'end');
  close(goal.t,(20*m+edge)/(27*m));normal(goal);
  const high=first(root,...path(g.mid,g.goalHeight+2*g.postR+.001));
  assert.equal(high.kind,'end');
  const bar=first(root,...path(g.mid,g.goalHeight+g.postR-r));
  assert.equal(bar.kind,'bar');close(bar.t,(20*m-R)/(27*m));
  close(bar.nx,-dir);close(bar.nz,0);normal(bar);
  const under=first(root,...path(g.mid,g.goalHeight-2*r-.001));
  assert.equal(under.kind,'end');
  const graze=first(root,...path(g.mid,g.goalHeight-2*r+.001));
  assert.equal(graze.kind,'bar');assert(graze.nz<-.99);normal(graze);
  for(const side of [-1,1]){
    const y=side<0?g.goalTop-g.postR:g.goalBottom+g.postR;
    const hit=first(root,...path(y));assert.equal(hit.kind,'post');normal(hit);
    close(hit.t,(20*m-R)/(27*m));close(hit.nx,-dir);
    const open=first(root,...path(y-side*(R+.001)));assert.equal(open.kind,'end');
    const inside=first(root,...path(y-side*(R-.001)));
    assert.equal(inside.kind,'post');assert(inside.ny*side<-.99);normal(inside);
    // A shot outside the spans of both cylinders can still hit the joint.
    const z=g.goalHeight+g.postR-r;
    const joint=first(root,...path(y+side*.5*R,z+.5*R));
    assert(['post','bar'].includes(joint.kind));normal(joint);
    close(joint.nx,-dir*Math.SQRT1_2);close(joint.ny,.5*side);close(joint.nz,.5);
    assert.equal(first(root,...path(y+side*.8*R,z+.8*R)).kind,'end');
    // Moving out of numerical overlap must not produce a second post hit.
    assert.equal(first(root,point(end-dir*(R-1e-6),y),point(end-dir*5,y)),null);
    const touch=side<0?g.top:g.bottom;
    const line=first(root,point(500,touch-side*2),point(500,touch+side*12));
    assert.equal(line.kind,'side');close(line.t,(2+edge)/14);normal(line);
  }
  // The keeper cannot use the gloves on a ball outside the area. When the
  // ball reaches the boundary mid-step, the first legal contact is there.
  const x=end-dir*(16.5*m+edge);
  const keeper={x,y:g.mid,team:dir===1?1:0,gk:true,reach:1.05*m,dive:0};
  const s=state(keeper);
  const before=point(x-dir*2,g.mid,2.1*m);
  assert.equal(first(s,before,point(x-dir*.001,g.mid,2.1*m)),null);
  const hands=first(s,before,point(x+dir*2,g.mid,2.1*m));
  assert.equal(hands.who,keeper);assert.equal(hands.part,'glove');close(hands.t,.5);
  keeper.x+=dir*3*m;
  const pass=()=>first(s,point(x+dir*1.3*m,g.mid+1.55*m),point(x+dir*4.7*m,g.mid+1.55*m));
  assert.equal(pass(),null);keeper.dive=1;assert.equal(pass().part,'glove');
}

const p={team:1,x:500,y:g.mid,reach:.9*m};
const s=state(p);
for(const [z,part] of [[0,'foot'],[.6,'body'],[1.58,'head']]){
  const a=point(380,g.mid,z*m),b=point(620,g.mid,z*m),hit=first(s,a,b);
  assert.equal(hit.part,part);assert.equal(hit.who,p);normal(hit);
  assert.equal(first(s,a,b,0,1,p),null);
}
const above=point(500,g.mid,2.5*m),below=point(500,g.mid,.5*m);
const head=first(s,above,below);
assert.equal(head.part,'head');close(head.t,(2.5-1.78)/2);close(head.nz,1);
assert.equal(first(s,point(480,g.mid,1.781*m),point(520,g.mid,1.781*m)),null);

// Relative motion across the shot line and across an arbitrary split of a
// fixed step must produce the same contact point and time.
const a=point(450,g.mid),b=point(550,g.mid);
Object.assign(p,{ox:500,oy:g.mid-50,y:g.mid+50});
const whole=first(s,a,b);
close(whole.t,.5-(p.reach+r)/Math.hypot(100,100));normal(whole);
close(whole.nx,-Math.SQRT1_2);close(whole.ny,Math.SQRT1_2);
const frac=.37,q=point(a.x+100*frac,g.mid);
assert.equal(first(s,a,q,0,frac),null);
const split=first(s,q,b,frac,1-frac);
close(frac+(1-frac)*split.t,whole.t);close(split.nx,whole.nx);close(split.ny,whole.ny);
const saved=JSON.stringify(s);first(s,a,b);assert.equal(JSON.stringify(s),saved);
s.flight={from:p,ignore:p,elapsed:.10,kind:'loose'};
assert.equal(first(s,a,b),null);s.flight.elapsed=.12;assert.equal(first(s,a,b).who,p);
s.flight=null;s.owner={team:0};s.shield=.1;
assert.equal(first(s,a,b),null);p.tackle=.1;assert.equal(first(s,a,b).who,p);
p.recover=.2;assert.equal(first(s,a,b),null);
console.log('✓ XI finite posts, crossbar joints, line crossings, goalkeeper area, body heights and moving-player substeps');
