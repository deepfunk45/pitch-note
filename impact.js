// Continuous XI ball queries. Z in the match is the height of the *bottom*
// of the ball. All sweeps below use its centre and expand the target by r.
window.Impact=(()=>{
  'use strict';
  const inf=Infinity;
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

  // Solve |p + t v|² = r². Use the conjugate of the smaller root to avoid
  // cancellation for distant starts and nearly tangent contacts.
  function entry(x,y,z,dx,dy,dz,r){
    const c=x*x+y*y+z*z-r*r;
    if(c<=0)return 0;
    const dot=x*dx+y*dy+z*dz;
    if(dot>=0)return inf;
    const product=(dx*dx+dy*dy+dz*dz)*c;
    const disc=dot*dot-product;
    if(disc < -Number.EPSILON*16*(dot*dot+product))return inf;
    return c/(-dot+Math.sqrt(Math.max(0,disc)));
  }

  // Sweep along a finite Z segment. If the radial entry lies beyond the
  // shaft, the adjacent spherical endcap is the only possible first hit.
  function capsule(x,y,z,dx,dy,dz,lo,hi,r){
    const t=entry(x,y,0,dx,dy,0,r);
    if(t>1)return inf;
    const h=z+t*dz;
    if(h>=lo&&h<=hi)return t;
    return entry(x,y,z-(h<lo?lo:hi),dx,dy,dz,r);
  }

  function impact(t,kind,who,part,x,y,z,dx,dy,dz){
    let length=Math.hypot(x,y,z);
    if(length<1e-9){
      x=-dx;y=-dy;z=-dz;length=Math.hypot(x,y,z);
      if(length<1e-9){x=1;length=1}
    }
    return {t,kind,who,part,nx:x/length,ny:y/length,nz:z/length};
  }

  function first(s,a,b,start=0,span=1,skip=null){
    const g=window.PitchScale,m=g.unit,r=s.radius;
    const x=a.x,y=a.y,z=(a.z||0)+r;
    const dx=b.x-x,dy=b.y-y,dz=(b.z||0)+r-z;
    let best=null,time=inf;
    const edge=g.halfLine+r;
    // A touch of the outer edge of the marking is still in play.
    function line(kind,out,step,nx,ny){
      if(out+step<=0)return;
      const t=out>=0?0:-out/step;
      if(t<time){
        time=t;best={kind,t,who:null,part:kind,nx,ny,nz:0};
      }
    }
    line('end',x-(g.right+edge),dx,-1,0);
    line('end',g.left-edge-x,-dx,1,0);
    line('side',y-(g.bottom+edge),dy,0,-1);
    line('side',g.top-edge-y,-dy,0,1);

    const radius=r+g.postR,h=g.goalHeight+g.postR;
    const low=g.goalTop-g.postR,high=g.goalBottom+g.postR;
    function frame(goalX){
      const u=x-goalX;
      if(Math.min(u,u+dx)>radius||Math.max(u,u+dx)<-radius)return;
      for(const pole of [low,high]){
        const v=y-pole;
        const t=capsule(u,v,z,dx,dy,dz,0,h,radius);
        if(t>1||t>=time)continue;
        const px=u+dx*t,py=v+dy*t,pz=z+dz*t-clamp(z+dz*t,0,h);
        if(t===0&&px*dx+py*dy+pz*dz>=0)continue;
        best=impact(t,'post',null,'post',px,py,pz,dx,dy,dz);time=t;
      }
      // Swap axes to sweep the horizontal bar, including its rounded joints.
      const t=capsule(u,z-h,y,dx,dz,dy,low,high,radius);
      if(t>1||t>=time)return;
      const px=u+dx*t,py=y+dy*t-clamp(y+dy*t,low,high),pz=z+dz*t-h;
      if(t===0&&px*dx+py*dy+pz*dz>=0)return;
      best=impact(t,'bar',null,'bar',px,py,pz,dx,dy,dz);time=t;
    }
    if(Math.max(y,b.y)>=low-radius&&Math.min(y,b.y)<=high+radius&&Math.min(z,z+dz)<=h+radius){
      frame(g.left);frame(g.right);
    }
    const f=s.flight,p=s.owner;
    if(p?.gk&&!p.feetOnly||Math.min(z,z+dz)>2.72*m+r)return best;

    // Reach envelopes are rounded at top and bottom. Stretching Z allows a
    // low, wide boot reach without extending that radius up to chest height.
    // The normal transforms back by the transpose of this scale.
    let u,v,w,du,dv,dw;
    function zone(q,part,reach,lo,hi,cap,from=0){
      if(from>=time||Math.min(w,w+dw)>(hi+cap)*m+r)return;
      const radius=reach+r,k=radius/(cap*m+r);
      const base=lo*m*k,top=hi*m*k;
      let t=capsule(u+du*from,v+dv*from,(w+dw*from)*k,du,dv,dw*k,base,top,radius);
      t+=from;
      if(t>1||t>=time)return;
      // A committed lunge can intercept a ball in the path of the boot.
      // Keep close control at the standing foot, but no long reach backwards.
      if(part==='foot'&&q.tackle>0&&q.tx!=null){
        const bx=u+du*t,by=v+dv*t;
        if(bx*bx+by*by>(.43*m)**2&&
            (bx*q.tx+by*q.ty<=0||Math.abs(bx*q.ty-by*q.tx)>.43*m))return;
      }
      // A boot cannot reach the far side of a dribbler by passing
      // through their planted leg. Check the segment at the first hit.
      if(part==='foot'&&p){
        const time=start+span*t;
        const ax=p.x+((p.ox??p.x)-p.x)*(1-time)-(x+dx*t);
        const ay=p.y+((p.oy??p.y)-p.y)*(1-time)-(y+dy*t);
        const bx=u+du*t,by=v+dv*t;
        const length=bx*bx+by*by,dot=ax*bx+ay*by;
        if(dot<0&&dot>-length&&(ax*by-ay*bx)**2<(.22*m)**2*length)return;
      }
      const pz=(w+dw*t)*k;
      best=impact(t,'take',q,part,u+du*t,v+dv*t,(pz-clamp(pz,base,top))*k,du,dv,dw);
      time=t;
    }
    for(const q of s.players){
      if(q===skip||q.team===p?.team||q.recover>0)continue;
      if(p&&s.shield>0&&(!q.gk||s.level===2)&&!(q.tackle>0))continue;
      if(f&&(q===f.from&&q!==f.ignore&&f.elapsed<.17||q===f.ignore&&f.elapsed<.11))continue;
      // Teammates do not extend a foot into a shot, but a direct strike
      // against a standing leg or torso must still deflect.
      const teammate=f?.kind==='shot'&&q.team===f.from?.team;
      const ox=q.ox??q.x,oy=q.oy??q.y;
      const vx=q.x-ox,vy=q.y-oy;
      u=x-(ox+start*vx);du=dx-span*vx;
      v=y-(oy+start*vy);dv=dy-span*vy;
      // Keep the second reach low during a landing. A ball coming back
      // off the post can meet the outstretched glove on the diving side,
      // but the same extension cannot cover the opposite corner as well.
      const a=q.parry,down=a?.rise!=null?1-a.rise:0;
      const same=down&&u*a.x+v*a.y>0&&u*du+v*dv<0;
      const low=same?down*a.dive:0;
      const stretch=q.gk?.58*m*Math.max(q.dive||0,low):0;
      const height=down?1-down*clamp(.68*a.dive-(a.z||0)/m*.17,.2,.64):1;
      const reach=q.reach+stretch+r;
      if(Math.min(u,u+du)>reach||Math.max(u,u+du)<-reach||
         Math.min(v,v+dv)>reach||Math.max(v,v+dv)<-reach)continue;
      // Sweep the whole player in a rising/falling coordinate system.
      // A rebound may start halfway through the same physics tick.
      w=z;dw=dz;
      if(q.leap){
        const lift=q.leap,step=lift.z-lift.oz;
        w-=m*(lift.oz+start*step);
        dw-=m*span*step;
      }
      if(q.gk&&!teammate&&q!==f?.noHandsFor){
        // A keeper may use the gloves only where the ball itself overlaps
        // the penalty area. Clip the sweep even when it enters mid-step.
        const d=q.team?g.right-x:x-g.left,dd=q.team?-dx:dx;
        const depth=16.5*m+edge,width=g.halfGoal+depth;
        const t=Math.max(0,d>depth?(dd<0?(depth-d)/dd:inf):0,
          y>g.mid+width?(dy<0?(g.mid+width-y)/dy:inf):0,
          y<g.mid-width?(dy>0?(g.mid-width-y)/dy:inf):0);
        if(t<=1){
          const previous=best;
          zone(q,'glove',q.reach+stretch,.12,1.08*height,.27,t);
          zone(q,'glove',.84*m+.58*m*(q.dive||0),1.01*height,1.76*height,.32,t);
          // An upright reach leaves less extension sideways above the
          // head. The relative sweep already includes the actual jump.
          if(q.leap?.gloves)zone(q,'glove',.5*m,1.78,2.045,.21,t);
          else zone(q,'glove',.55*m,1.8*height,2.09*height,.26,t);
          if(previous!==best&&(d+dd*time>depth+1e-8||Math.abs(y+dy*time-g.mid)>width+1e-8)){
            best=previous;time=previous?.t??inf;
          }
        }
      }
      zone(q,'foot',Math.min((teammate?.24:.9)*m,q.reach),.10,.22,.26);
      zone(q,'body',(teammate?.28:.47)*m,.38*height,1.06*height,.29);
      zone(q,'head',.30*m,1.39*height,1.55*height,.23);
    }
    return best;
  }
  return {first};
})();
