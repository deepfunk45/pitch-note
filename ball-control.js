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

  // A pitch tap gives the direction from the receiver, never the passer.
  // Do not turn around for a point we have already reached.
  function direction(s,p){
    if(!s.target||s.drill)return s.input;
    const x=s.target.x-p.x,y=s.target.y-p.y,d=Math.hypot(x,y);
    return d<.45*m?s.input:{x:x/d,y:y/d};
  }

  // The stick or a tap can open the receiver's stance without pulling the
  // receiver out of the passing lane. Ignore interceptions and high balls.
  function opening(s,p,f){
    if(!s.eleven||s.drill||p!==s.user||f?.kind!=='pass'||f.receiver!==p||
        f.from?.team!==p.team||p.gk||f.loft||f.restart&&f.restart!=='kickoff')return;
    const {x,y}=direction(s,p),strength=Math.hypot(x,y);
    if(strength<.22)return;
    const bx=s.ball.x-p.x,by=s.ball.y-p.y,d=Math.hypot(bx,by);
    const eta=(d-p.reach-s.radius)/Math.max(m,Math.hypot(f.vx,f.vy));
    if(eta>.52||d<.05*m)return;
    let turn=Math.atan2(bx*y-by*x,bx*x+by*y);
    // At 180 degrees prevent a tiny change in bearing from switching
    // the plant foot mid-turn. Open towards the centre on a square pass.
    if(Math.abs(turn)>Math.PI-.15){
      const side=bx*p.dy-by*p.dx;
      const inside=Math.abs(bx)>Math.abs(by)?
        (p.y>window.PitchScale.mid?-1:1)*Math.sign(bx):-Math.sign(by);
      turn=Math.abs(turn)*(Math.abs(side)>.15*d?Math.sign(side):inside);
    }
    const amount=clamp((strength-.22)/.6,0,1)*clamp((.52-eta)/.24,0,1);
    // A runner already going where the player wants to carry it only
    // needs to look over his shoulder, not turn and backpedal.
    const moving=(p.vx*x+p.vy*y)/(4*m*strength);
    // On a soft through ball a runner may brake while waiting for it
    // to catch up. Stay side-on to the pass even during that last step.
    const behind=f.through?.76*(f.vx*x+f.vy*y)/Math.max(1,Math.hypot(f.vx,f.vy)):0;
    const stride=clamp(Math.max(moving,behind),0,1);
    const halfTurn=clamp(turn*.67,-1.39,1.39);
    const angle=halfTurn*amount+(turn-halfTurn*amount)*stride;
    const co=Math.cos(angle),si=Math.sin(angle);
    return {x:bx*co-by*si,y:by*co+bx*si,amount,turn};
  }

  function acquire(s,p,flight,restart,part){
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
    const open=opening(s,p,flight);
    if(s.eleven&&!s.drill&&s.user===p&&!p.team&&flight?.kind==='pass'&&
        flight.receiver===p&&!flight.from?.team&&!flight.loft&&!b.z&&
        (!flight.restart||flight.restart==='kickoff')){
      const input=direction(s,p);
      c.canTurn=true;
      c.stance=open?Math.atan2(input.y,input.x):null;
    }
    if(open){
      // Meet a rolling ball on the half-turn. Keep the approach side
      // when the stick is pushed at the very last moment and the feet
      // have not had time to adjust.
      const set=clamp((p.dx*open.x+p.dy*open.y)/Math.hypot(open.x,open.y),0,1);
      const weight=open.amount*set;
      const toe=Math.atan2(p.touchX*dy-p.touchY*dx,p.touchX*dx+p.touchY*dy);
      c.arc=toe+clamp(open.turn-toe,-.86,.86)*weight;
      c.start=Math.atan2(p.touchY,p.touchX);
      c.length=(.6+weight*(s.dash?.29:.12))*m;
      c.endX=c.length*Math.cos(c.start+c.arc);
      c.endY=c.length*Math.sin(c.start+c.arc);
    }
    c.tx=vx*k;c.ty=vy*k;
    if(flight?.meet?.height)c.aerial=part;
    if(c.aerial==='head'){
      // Leave time for the player to land and cushion the ball down.
      // Retain the incoming velocity for a first-time headed finish.
      const edge=(p.touchX*vy-p.touchY*vx)/(Math.hypot(vx,vy)||1)/m;
      c.header={x:flight.vx/m,y:flight.vy/m,z:flight.vz/m-(p.leap?.vz||0),height:b.z/m-(p.leap?.z||0),edge};
      c.settle=trapTime+.25*Math.max(0,b.z/m-1.15);
    }
    c.tz=b.z>0?clamp((flight?.vz??b.vz??0)*(c.header?.55:.28),-3*b.z/(c.settle||trapTime),1.5*m):0;
    b.vx=p.vx+c.tx;b.vy=p.vy+c.ty;b.vz=c.tz;
  }

  // A late change of foot is possible only during the first half of a
  // ground trap. Bend the remaining path, without rewinding contact or
  // dragging the ball through the support leg. A later cut takes a stride.
  function redirect(s,p,c){
    if(c.age>=trapTime/2||s.aim||s.user!==p)return;
    const {x,y}=direction(s,p),strength=Math.hypot(x,y);
    if(strength<.22)return;
    const angle=Math.atan2(y,x);
    if(c.stance!==null&&Math.cos(angle-c.stance)>.82)return;
    const turn=Math.atan2(p.touchX*y-p.touchY*x,p.touchX*x+p.touchY*y);
    const prior=c.arc??Math.atan2(p.touchX*c.endY-p.touchY*c.endX,p.touchX*c.endX+p.touchY*c.endY);
    // Keep a nearly straight run on the same side as the planted foot.
    const to=Math.abs(turn)>Math.PI-.18&&Math.abs(prior)>.3?Math.sign(prior)*Math.abs(turn):turn;
    const change=clamp(to,-1.88,1.88)-prior;
    const limit=change*prior>0?1.86-Math.abs(prior):Math.min(2.38,1.86+.5*Math.abs(prior));
    const budget=Math.max(0,limit)*(1-c.age/trapTime)*clamp((strength-.22)/.6,0,1);
    c.bend=clamp(change,-budget,budget);
    c.bendAt=c.age;
    c.canTurn=false;
  }

  function cushion(b,p,c,dt){
    const x=b.x,y=b.y,z=b.z;
    if(p.gk){
      // Keep the catch point in the gloves before bringing it down to kick.
      const t=p.contact?clamp((.43-p.saveAge)/.35,0,1):p.trap;
      const mix=t*t*(3-2*t),reach=(p.team?-1:1)*.6*m*18/22;
      b.x=p.x+reach+(p.touchX-reach)*mix;
      b.y=p.y+p.touchY*mix;
      if(p.contact?.claim||p.leap?.save){
        // Cushion the high ball against the chest, then lower it
        // to the foot in time for the ordinary keeper's pass.
        const age=p.saveAge,fold=clamp((age-.02)/.23,0,1);
        const drop=clamp((age-.285)/.19,0,1),chest=(1.17+(p.leap?.z||0))*m;
        const keep=1-drop*drop*(3-2*drop);
        b.z=(p.touchZ+(chest-p.touchZ)*fold*fold*(3-2*fold))*keep;
      }else b.z=p.touchZ*mix;
      if(p.contact){p.contact.x=b.x;p.contact.y=b.y;p.contact.z=b.z}
    }else{
      // Hermite contact: incoming tangent at impact, zero relative speed
      // when settled. A volley can interrupt this path at any actual height.
      const time=c.settle||trapTime,t=Math.min(1,c.age/time),mix=t*t*(3-2*t);
      const tangent=time*t*(1-t)*(1-t);
      b.x=p.x+p.touchX*(1-mix)+c.tx*tangent+c.endX*mix;
      b.y=p.y+p.touchY*(1-mix)+c.ty*tangent+c.endY*mix;
      if(c.arc){
        // Sweep around the planted foot. A straight interpolation to
        // the far boot would drag the ball through the player's legs.
        const d=Math.hypot(p.touchX,p.touchY)*(1-mix)+c.length*mix;
        const angle=c.start+c.arc*mix;
        b.x=p.x+d*Math.cos(angle)+c.tx*tangent;
        b.y=p.y+d*Math.sin(angle)+c.ty*tangent;
      }
      if(c.bend){
        // Retain the original contact curve and tangent up to the input.
        const u=clamp((c.age-c.bendAt)/(trapTime-c.bendAt),0,1);
        const a=c.bend*u*u*(3-2*u),cs=Math.cos(a),sn=Math.sin(a);
        const x=b.x-p.x-c.tx*tangent,y=b.y-p.y-c.ty*tangent;
        b.x+=x*(cs-1)-y*sn;b.y+=y*(cs-1)+x*sn;
      }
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
    if(c.canTurn&&c.trapping)redirect(s,p,c);
    c.age+=dt;
    if(p.gk||c.trapping)cushion(s.ball,p,c,dt);
    else dribble(s,p,c,dt);
    c.vx=p.vx;c.vy=p.vy;
    if(s.trail?.length)s.trail.shift();
  }
  return {acquire,carry,opening,direction};
})();
