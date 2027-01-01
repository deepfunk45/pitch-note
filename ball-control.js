// XI possession. A receiver cushions the first touch. Subsequent touches
// are velocity impulses, with an unpowered rolling interval between them.
window.BallControl=(()=>{
  'use strict';
  const m=window.PitchScale.unit,drag=1.8*m,trapTime=.22;
  const clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
  const stride=p=>Math.floor(p.step/Math.PI+.5);

  // A receive or drag-back should go around the standing leg. Limit the
  // turn of the contact point, then use another touch to complete the turn.
  function foot(p,x,y){
    const d=Math.hypot(x,y);
    if(d<.05*m)return {dx:p.dx,dy:p.dy,turn:0};
    const turn=Math.atan2(x*p.dy-y*p.dx,x*p.dx+y*p.dy);
    const angle=clamp(turn,-1.02,1.02);
    const cos=Math.cos(angle),sin=Math.sin(angle);
    return {dx:(x*cos-y*sin)/d,dy:(y*cos+x*sin)/d,turn};
  }

  function acquire(s,p,flight,restart){
    const b=s.ball;
    const c=s.ballControl={player:p,step:stride(p)+1,age:0,wait:0,
      vx:p.vx,vy:p.vy,trapping:!restart};
    if(restart||p.gk){
      b.vx=b.vy=b.vz=0;
      return;
    }
    // Absorb most of the incoming speed in the receiver's moving frame.
    // A pass arriving from the side still moves across the first touch.
    const vx=(flight?.vx??b.vx??0)-p.vx,vy=(flight?.vy??b.vy??0)-p.vy;
    const k=Math.min(.16,2.6*m/(Math.hypot(vx,vy)||1));
    const {dx,dy}=foot(p,p.touchX,p.touchY);
    c.endX=.6*m*dx;c.endY=.6*m*dy;
    c.tx=vx*k;c.ty=vy*k;
    c.tz=b.z>0?clamp((flight?.vz??b.vz??0)*.28,-3*b.z/trapTime,1.5*m):0;
    b.vx=p.vx+c.tx;b.vy=p.vy+c.ty;b.vz=c.tz;
  }

  function cushion(b,p,c,dt){
    const x=b.x,y=b.y,z=b.z;
    if(p.gk){
      // Keep the catch point in the gloves before bringing it down to kick.
      const t=p.contact?clamp((.43-p.saveAge)/.35,0,1):p.trap;
      const mix=t*t*(3-2*t),reach=(p.team?-1:1)*.6*m*18/22;
      b.x=p.x+reach+(p.touchX-reach)*mix;
      b.y=p.y+p.touchY*mix;
      b.z=p.touchZ*mix;
      if(p.contact){p.contact.x=b.x;p.contact.y=b.y;p.contact.z=b.z}
    }else{
      // Hermite contact: incoming tangent at impact, zero relative speed
      // when settled. A volley can interrupt this path at any actual height.
      const t=Math.min(1,c.age/trapTime),mix=t*t*(3-2*t);
      const tangent=trapTime*t*(1-t)*(1-t);
      b.x=p.x+p.touchX*(1-mix)+c.tx*tangent+c.endX*mix;
      b.y=p.y+p.touchY*(1-mix)+c.ty*tangent+c.endY*mix;
      b.z=Math.max(0,p.touchZ*(1-mix)+c.tz*tangent);
      c.trapping=t<1;
      if(!c.trapping){
        b.vx=p.vx;b.vy=p.vy;b.vz=0;
        return;
      }
    }
    b.vx=(b.x-x)/dt;b.vy=(b.y-y)/dt;b.vz=(b.z-z)/dt;
  }

  function dribble(s,p,c,dt){
    const b=s.ball;
    const x=b.x-p.ox,y=b.y-p.oy,d=Math.hypot(x,y);
    const speed=Math.hypot(p.vx,p.vy),v=Math.hypot(b.vx,b.vy);
    const ax=(p.vx-c.vx)/dt,ay=(p.vy-c.vy)/dt,a=Math.hypot(ax,ay);
    const step=stride(p),sprint=p===s.user&&s.dash;
    const {dx,dy,turn}=foot(p,x,y);
    const start=speed>.1*m&&v<.08*m;
    const catchUp=d<.53*m||d>1.01*m||speed<.1*m&&d>.75*m;
    const change=Math.abs(turn)>.48||Math.hypot(b.vx-p.vx,b.vy-p.vy)>1.65*m;
    c.wait-=dt;
    if(start||(catchUp&&c.wait<.05)||(c.wait<=0&&(step>=c.step||change))){
      // Alternate the inside of the boot. On a sprint, push into space
      // for two strides. A check or a turn shortens that interval.
      const strides=sprint&&speed>6*m&&a<m&&!change?2:1;
      const horizon=clamp(strides*(.72+1.28*p.speed)*m/(speed||1),.12,
        change?.15:a>m?.2:.5);
      const reach=m*(.6+(sprint?.2:.045)*p.speed);
      const side=(step%2?1:-1)*.075*m*p.speed;
      // Aim at the next footfall, allowing for acceleration and grass drag.
      // Limit the impulse relative to the runner, including after a collision.
      const t=.5*horizon*Math.min(1,9.5*m/(a||1));
      let ux=(reach*dx-side*dy-x)/horizon+ax*t;
      let uy=(reach*dy+side*dx-y)/horizon+ay*t;
      const limit=Math.min(1,4*m/(Math.hypot(ux,uy)||1));
      ux=p.vx+ux*limit;uy=p.vy+uy*limit;
      const u=Math.hypot(ux,uy);
      // For a short tap the ball stops before the next stride.
      const launch=u<.5*drag*horizon?Math.sqrt(2*drag*u*horizon):u+.5*drag*horizon;
      const k=u>.01*m?launch/u:0;
      b.vx=ux*k;b.vy=uy*k;
      c.step=step+strides;c.wait=.095;
    }
    // Integrate constant rolling resistance only until the ball stops.
    const initial=Math.hypot(b.vx,b.vy);
    if(initial){
      const t=Math.min(dt,initial/drag),k=Math.max(0,1-drag*t/initial);
      b.x+=.5*(1+k)*b.vx*t;b.y+=.5*(1+k)*b.vy*t;
      b.vx*=k;b.vy*=k;
    }
    b.z=b.vz=0;
  }

  function carry(s,p,dt){
    if(!(dt>0))return;
    if(s.ballControl?.player!==p)acquire(s,p,null,!p.trap);
    const c=s.ballControl;
    c.age+=dt;
    if(p.gk||c.trapping)cushion(s.ball,p,c,dt);
    else dribble(s,p,c,dt);
    c.vx=p.vx;c.vy=p.vy;
    if(s.trail?.length)s.trail.shift();
  }
  return {acquire,carry};
})();
