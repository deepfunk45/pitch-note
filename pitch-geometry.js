// Regulation XI ground, goal frames, nets, flags and match ball.
// All dimensions share the collision model's scale. Positions in metres,
// normals, colour, and optional texture coordinates / material identifier.
window.PitchGeometry=(()=>{
  'use strict';
  const {sin,cos,PI}=Math;
  const sub=(a,b)=>a.map((x,i)=>x-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const f=1/(Math.hypot(...a)||1);return a.map(x=>f*x)};
  const white=[.984,.987,1],dark=[.34,.4,.47],chalk=[.73,.76,.77];
  function mesh(){
    const vertices=[],indices=[],coarse=[];
    function vertex(p,n,c=white,u=0,v=0,kind=0){
      vertices.push(...p,...n,...c,u,v,kind);return vertices.length/12-1;
    }
    function patch(cols,rows,put,skip=0){
      const first=vertices.length/12,step=cols+1;
      for(let row=0;row<=rows;row++)for(let col=0;col<=cols;col++){
        put(col/cols,row/rows);
        if(row&&col){
          const d=first+row*step+col;
          indices.push(d-step-1,d-step,d,d,d-1,d-step-1);
          // Keep the boundary and UV coordinates of every panel exact
          // when the camera is too far away to see the smaller cells.
          if(skip&&row%skip===0&&col%skip===0){
            const up=step*skip;
            coarse.push(d-up-skip,d-up,d,d,d-skip,d-up-skip);
          }
        }
      }
    }
    function rod(start,end,r,color=white,count=8){
      const axis=unit(sub(end,start)),a=unit(cross(axis,Math.abs(axis[1])<.7?[0,1,0]:[0,0,1])),b=cross(axis,a);
      patch(count,1,(u,v)=>{
        const n=a.map((x,i)=>x*cos(2*PI*u)+b[i]*sin(2*PI*u));
        vertex((v?end:start).map((x,i)=>x+n[i]*r),n,color);
      });
    }
    function finish(){
      const data={vertices:new Float32Array(vertices),indices:new Uint32Array(indices)};
      if(coarse.length)data.coarse=new Uint16Array(coarse);
      return data;
    }
    return {vertex,patch,rod,finish};
  }
  function field(){
    const m=mesh();
    m.patch(1,1,(u,v)=>m.vertex([(u-.5)*132,0,(.5-v)*90],[0,1,0]));
    return m.finish();
  }
  function frames(){
    const m=mesh(),g=window.PitchScale;
    const line=g.length*.5,r=g.postR/g.unit,w=g.halfGoal/g.unit+r;
    const d=g.netDepth/g.unit,h=g.goalHeight/g.unit+r;
    for(const s of [-1,1]){
      const x=s*line;
      m.rod([x,h,-w-r],[x,h,w+r],r,white,12);
      m.rod([x+s*d,.025,-w],[x+s*d,.025,w],.029,chalk);
      for(const end of [-1,1]){
        const z=w*end;
        m.rod([x,0,z],[x,h,z],r,white,12);
        m.rod([x,.025,z],[x+s*d,.025,z],.029,chalk);
        // Tension pole and stay behind each corner of the night net.
        const pole=[x+s*3.28,2.76,z*1.12];
        m.rod([pole[0],0,pole[2]],pole,.036,dark);
        // Ground socket and the steel collar which takes the tension.
        m.rod([pole[0],0,pole[2]],[pole[0],.065,pole[2]],.116,[.121,.175,.225],8);
        m.rod([pole[0],.06,pole[2]],[pole[0],.208,pole[2]],.058,chalk,6);
        m.rod(pole,[x+s*d*.78,h,z],.016,dark,5);
        m.rod([x+s*d*.78,h,z],[x,h,z],.017,chalk,5);
        m.rod([x+s*d*.78,h,z],[x+s*d,.03,z],.021,chalk,5);
        const post=end*g.width*.5;
        m.rod([x,0,post],[x,1.56,post],.024);
        m.patch(8,2,(u,v)=>m.vertex([x+s*.54*u,1.56-.36*v,post],[0,0,1],
          [.99,.83,.19],u,v,5));
      }
    }
    return m.finish();
  }
  function nets(){
    const m=mesh(),g=window.PitchScale;
    const line=g.length*.5,w=(g.halfGoal+g.postR)/g.unit;
    const d=g.netDepth/g.unit,h=(g.goalHeight+g.postR)/g.unit;
    for(const s of [-1,1]){
      // The upper cord sags between the two stays. Both panels share
      // that edge; the foot, uprights and crossbar remain fixed.
      const sag=u=>.125*sin(PI*u);
      m.patch(36,12,(u,v)=>m.vertex([s*(line+d*(1-.22*v)+sag(u)*sin(v*PI)),
        (h-sag(u))*v,w*(u*2-1)],[s,.19,0],white,u,v,1),3);
      m.patch(36,9,(u,v)=>m.vertex([s*(line+d*.78*v),h-sag(u)*(v+.59*sin(v*PI)),w*(u*2-1)],
        [0,1,0],white,u,v,2),3);
      for(const end of [-1,1]){
        m.patch(9,12,(u,v)=>m.vertex([s*(line+d*(1-.22*v)*u),h*v-.045*sin(PI*u)*sin(PI*v),w*end],
          [0,0,end],white,u,v,end<0?3:4),3);
      }
    }
    return m.finish();
  }
  function ball(){
    const m=mesh();
    m.patch(24,16,(u,v)=>{
      const a=u*2*PI,b=PI*v;
      const p=[cos(a)*sin(b),-cos(b),sin(a)*sin(b)];
      m.vertex(p,p,white,u,v,6);
    },2);
    return m.finish();
  }
  return {field,frames,nets,ball};
})();
