// Footprints on the ground plane. Ball reach (feet, head and gloves) is
// deliberately independent of the width of a player's body.
window.BodyPhysics=(()=>{
  'use strict';
  const pitch=window.PitchScale,m=pitch.unit;
  const radius=.32*m,keeperRadius=.36*m,limit=2*keeperRadius;
  const slop=.0005*m,friction=.13;
  const size=p=>p.gk?keeperRadius:radius;

  // Swept discs in relative coordinates. A fast pair can finish a step
  // already separating. Use the normal at FIRST impact, not the final vector.
  function collide(a,b,i,j,sweep,ia,ib){
    const sum=ia+ib;
    if(!sum)return 0;
    const r=size(a)+size(b),x=b.x-a.x,y=b.y-a.y,d2=x*x+y*y;
    let nx,ny,gap;
    if(sweep){
      const x0=b.ox-a.ox,y0=b.oy-a.oy;
      const dx=x-x0,dy=y-y0,c=x0*x0+y0*y0-r*r;
      const approach=-(x0*dx+y0*dy);
      if(c>=-1e-7&&approach>0){
        const disc=approach*approach-(dx*dx+dy*dy)*Math.max(0,c);
        if(disc>=0){
          const t=Math.max(0,c)/(approach+Math.sqrt(disc));
          if(t<=1){
            nx=(x0+t*dx)/r;ny=(y0+t*dy)/r;
            gap=Math.max(0,r-x*nx-y*ny);
          }
        }
      }
    }
    if(gap===undefined){
      if(d2>r*r)return 0;
      const d=Math.sqrt(d2);
      if(d>1e-8){nx=x/d;ny=y/d}
      else{
        // A crowded restart can put two bases at exactly the same point.
        // Spread such a cluster along reproducible, different axes.
        const angle=2.39996323*(i*23+j);
        nx=Math.cos(angle);ny=Math.sin(angle);
      }
      gap=r-d;
    }
    const vx=b.vx-a.vx,vy=b.vy-a.vy;
    const closing=-(vx*nx+vy*ny);
    const bounce=closing>1.2*m&&sweep ? .055 : 0;
    if(closing>0){
      // Opposite impulses conserve pair momentum. A bounded friction
      // impulse leaves most of the sliding velocity in a glancing contact.
      const normal=(1+bounce)*closing/sum;
      const tangent=Math.max(-friction*normal,Math.min(friction*normal,(vx*ny-vy*nx)/sum));
      const jx=normal*nx-tangent*ny,jy=normal*ny+tangent*nx;
      a.vx-=ia*jx;a.vy-=ia*jy;
      b.vx+=ib*jx;b.vy+=ib*jy;
    }
    // Correct penetration separately so a crowded start cannot create speed.
    const correction=(1+bounce)*gap/sum;
    a.x-=ia*correction*nx;a.y-=ia*correction*ny;
    b.x+=ib*correction*nx;b.y+=ib*correction*ny;
    return gap;
  }
  function confine(p){
    // A keeper must be able to set up on the goal line itself.
    const inset=p.gk?0:2;
    const minX=pitch.left+inset,maxX=pitch.right-inset;
    if(p.x<=minX){p.x=minX;p.vx=Math.max(0,p.vx)}
    if(p.x>=maxX){p.x=maxX;p.vx=Math.min(0,p.vx)}
    if(p.y<=pitch.top+2){p.y=pitch.top+2;p.vy=Math.max(0,p.vy)}
    if(p.y>=pitch.bottom-2){p.y=pitch.bottom-2;p.vy=Math.min(0,p.vy)}
    // Posts are fixed round obstacles, including for the keeper.
    const clearance=size(p)+pitch.postR;
    if(p.x>pitch.left+clearance&&p.x<pitch.right-clearance)return;
    const dx=p.x-(p.x<500?pitch.left:pitch.right);
    const dy=p.y-(p.y<pitch.mid?pitch.goalTop-pitch.postR:pitch.goalBottom+pitch.postR);
    if(Math.abs(dy)>clearance)return;
    const d=Math.hypot(dx,dy);
    if(d>=clearance)return;
    const nx=d?dx/d:p.x<500?1:-1,ny=d?dy/d:0;
    const vn=Math.min(0,p.vx*nx+p.vy*ny);
    p.x+=nx*(clearance-d);p.y+=ny*(clearance-d);
    p.vx-=nx*vn;p.vy-=ny*vn;
  }

  // Only the first pass uses the swept paths recorded by moveAll. Revisit
  // overlaps in a scrum after each displacement or boundary correction.
  function resolve(s,dt){
    if(!s.eleven||!(dt>0))return;
    const list=s.players,wall=s.flight?.elapsed<.55?s.flight.wall:null;
    const planted=s.owner?.gk?s.owner:null;
    const weight=p=>p===planted||wall?.includes(p) ? 0 : p.gk ? .91 : 1;
    for(const p of list)confine(p);
    for(let pass=0;pass<12;pass++){
      let worst=0;
      for(let i=0;i<list.length;i++){
        const a=list[i];
        for(let j=i+1;j<list.length;j++){
          const b=list[j];
          const x=b.x-a.x,y=b.y-a.y;
          if(Math.abs(x)>limit||Math.abs(y)>limit){
            if(pass||x>limit&&b.ox-a.ox>limit||x<-limit&&b.ox-a.ox<-limit||
               y>limit&&b.oy-a.oy>limit||y<-limit&&b.oy-a.oy<-limit)continue;
          }
          worst=Math.max(worst,collide(a,b,i,j,!pass,weight(a),weight(b)));
        }
        confine(a);
      }
      if(worst<=slop)break;
    }
    for(const p of list){
      const vmax=(p.gk?5.2:8.4)*m,v2=p.vx*p.vx+p.vy*p.vy;
      if(v2>vmax*vmax){
        const scale=vmax/Math.sqrt(v2);
        p.vx*=scale;p.vy*=scale;
      }
      p.speed=Math.min(1,Math.sqrt(v2)/(7.5*m),vmax/(7.5*m));
    }
  }
  return {resolve,size};
})();
