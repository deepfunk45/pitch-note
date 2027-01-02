// XI only, after the whole ball has crossed the line. The mesh has slack:
// the ball can stretch each panel before reaching its maximum travel.
window.NetPhysics=(()=>{
  'use strict';
  const g=window.PitchScale,m=g.unit;
  // As in five-field.js, the ridge is at 78% of the ground depth.
  const slope=.22*g.netDepth/(g.goalHeight+g.postR),scale=Math.hypot(1,slope);

  // Four independent visual impacts: rear, roof, far side, near side.
  // Each holds two surface coordinates, age in seconds and accumulated
  // normal impulse in m/s. The visual state never feeds back into the ball.
  function impact(n,index,impulse){
    const waves=n.waves??=new Float32Array(16);
    if(waves[index+2]>.065){
      // A new bounce may replace a fading wave on the same panel, but
      // a resting ball pressing on the twine mustn't restart the pulse.
      if(impulse/m<waves[index+3]*Math.exp(-7*waves[index+2]))return;
      waves[index+3]=0;
    }
    if(!waves[index+3]){
      const z=(Math.max(0,n.z)+g.ball)/(g.goalHeight+g.postR);
      const across=.5+(n.y-g.mid)/(2*(g.halfGoal+g.postR));
      const d=Math.min(1,Math.max(n.x-g.right,g.left-n.x)/(g.netDepth*(1-.22*z)));
      waves[index]=index<8?across:d;
      waves[index+1]=index===4?d:z;
      waves[index+2]=0;
    }
    waves[index+3]+=impulse/m;
  }

  // Outward unit normal. A spring opposes extension and a damper absorbs
  // energy. A slack panel cannot pull a departing ball back into the mesh.
  function panel(n,extension,nx,ny,nz,h,index){
    if(extension<=0)return;
    const vn=n.vx*nx+n.vy*ny+n.vz*nz;
    const impulse=(2400*extension+192*vn)*h;
    if(impulse<=0)return;
    const tx=n.vx-vn*nx,ty=n.vy-vn*ny,tz=n.vz-vn*nz;
    const friction=Math.min(1,.4*impulse/(Math.hypot(tx,ty,tz)||1));
    n.vx-=impulse*nx+friction*tx;
    n.vy-=impulse*ny+friction*ty;
    n.vz-=impulse*nz+friction*tz;
    if(vn>0){
      n.rippleRate+=.33*impulse;
      if(vn>.03*m)impact(n,index,impulse);
    }
  }

  function step(s,dt){
    const n=s.net,b=s.ball;
    if(!s.eleven||!n||!(dt>0))return;
    const dir=s.scorer?-1:1,line=s.scorer?g.left:g.right,r=s.radius;
    const ceiling=g.goalHeight-2*r,half=g.halfGoal-r;
    if(n.ripple===undefined){
      n.ripple=n.rippleRate=0;
      // No stored energy on entry, even at a very tight angle.
      n.roof=Math.min(.1*m,Math.max(0,ceiling-n.z));
      n.side=Math.min(.1*m,Math.max(0,half-Math.abs(n.y-g.mid)));
    }
    b.ox=b.x;b.oy=b.y;b.oz=b.z;
    // Substeps keep short, stiff contacts stable even for a powerful shot.
    const count=Math.ceil(dt*960),h=dt/count;
    for(let k=0;k<count;k++){
      const air=n.z>0||n.vz>0;
      n.x+=n.vx*h;n.y+=n.vy*h;
      if(air){
        n.z+=h*(n.vz-4.905*m*h);
        n.vz-=9.81*m*h;
      }
      // Side and roof limits use the ball's outside edge. Z measures
      // clearance below it. The rear plane uses the sphere centre.
      const side=n.y<g.mid?-1:1;
      const over=Math.abs(n.y-g.mid)-half;
      panel(n,over+n.side,0,side,0,h,side<0?8:12);
      if(over>0){n.y=g.mid+side*half;if(n.vy*side>0)n.vy=0}
      panel(n,n.z-ceiling+n.roof,0,0,1,h,4);
      if(n.z>ceiling){n.z=ceiling;n.vz=Math.min(0,n.vz)}
      const depth=dir*(n.x-line);
      const back=g.netDepth-slope*(Math.max(0,n.z)+r)-scale*r;
      // For a roller the turf cancels downward mesh pressure.
      panel(n,(depth-back)/scale+.27*m,air?dir/scale:dir,0,air?slope/scale:0,h,0);
      if(depth>back){n.x=line+dir*back;if(n.vx*dir>0)n.vx=0}
      if(depth<r+g.halfLine){n.x=line+dir*(r+g.halfLine);if(n.vx*dir<0)n.vx=0}
      if(n.z<=0){
        n.z=0;
        if(air&&n.vz<0){
          n.vz*=-.36;n.vx*=.72;n.vy*=.72;
        }
        if(n.vz<.72*m)n.vz=0;
      }
      const speed=Math.hypot(n.vx,n.vy);
      const loss=air ? .072*speed : 1.8*m+.14*speed;
      const drag=Math.max(0,1-h*loss/(speed||1));
      n.vx*=drag;n.vy*=drag;
      // The renderer can follow the actual impulse instead of animating
      // a ripple the instant a goal is awarded.
      n.rippleRate-=(320*n.ripple+10*n.rippleRate)*h;
      n.ripple+=n.rippleRate*h;
      if(n.waves)for(let i=2;i<16;i+=4)if(n.waves[i+1])n.waves[i]+=h;
    }
    b.x=n.x;b.y=n.y;b.z=n.z;
    b.vx=n.vx;b.vy=n.vy;b.vz=n.vz;
    b.angle+=Math.hypot(b.x-b.ox,b.y-b.oy)/r;
    if(s.trail?.length)s.trail.shift();
  }
  return {step};
})();
