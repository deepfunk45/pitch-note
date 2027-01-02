// XI free ball. World lengths use PitchScale.unit per metre, time in seconds,
// spin in rad/s. Z is clearance under the ball. Impulses are per unit mass.
window.BallPhysics=(()=>{
  'use strict';
  const g=window.PitchScale,m=g.unit,r=g.ball,G=9.81*m;
  const resistance=1.8*m,grass=.14,swerve=.012;
  const clamp=(x,l,h)=>Math.min(h,Math.max(l,x));

  // Integrate horizontal drag and the acceleration perpendicular to velocity
  // from sidespin together. The real and imaginary parts map velocity to path.
  function arc(k,w,t){
    const decay=Math.exp(-k*t),c=decay*Math.cos(w*t),s=decay*Math.sin(w*t);
    const n=k*k+w*w;
    return {c,s,re:w?(k*(1-c)+w*s)/n:k?-Math.expm1(-k*t)/k:t,
      im:w?(w*(1-c)-k*s)/n:0};
  }
  function launch(b,a,w=0){
    w=clamp(w,-1.1/a.duration,1.1/a.duration);
    const {re,im}=arc(a.drag,w,a.duration);
    const dx=a.x-b.x,dy=a.y-b.y,n=re*re+im*im;
    const vx=(dx*re+dy*im)/n,vy=(dy*re-dx*im)/n;
    // A cross has modest backspin. Limit the extra horizontal pace needed
    // to bend a long kick. Move the landing marker with the attainable range.
    const speed=Math.hypot(vx,vy),scale=Math.min(1,(a.kind==='loft'?30:31)*m/(speed||1));
    const back=a.chip?-.35:a.kind==='loft'?-.16:-.06;
    return {...a,x:b.x+scale*dx,y:b.y+scale*dy,speed:speed*scale,
      vx:vx*scale,vy:vy*scale,wx:-back*vy*scale/r,wy:back*vx*scale/r,wz:w/swerve};
  }
  function sample(b,f,t){
    const {c,s,re,im}=arc(f.drag??.072,(f.wz||0)*swerve,t);
    const {vx,vy}=f,vz=f.vz||0,gravity=f.gravity??G;
    return {x:b.x+vx*re-vy*im,y:b.y+vy*re+vx*im,z:Math.max(0,b.z+(vz-.5*gravity*t)*t),
      vx:vx*c-vy*s,vy:vy*c+vx*s,vz:vz-gravity*t};
  }

  // Rolling resistance plus speed-dependent drag, integrated only until rest.
  function groundSpeed(d,t){
    const a=resistance/grass;
    return (d+a*t)*grass/-Math.expm1(-grass*t)-a;
  }
  function ground(b,f,t){
    // A spinning rebound can skid before pure rolling resumes. The same
    // Coulomb impulse slows the centre and accelerates the shell's rotation.
    const wx=f.wx??-f.vy/r,wy=f.wy??f.vx/r;
    const sx=f.vx-r*wy,sy=f.vy+r*wx,slip=Math.hypot(sx,sy);
    const friction=.48*G,settle=slip/(2.5*friction);
    const skid=Math.min(t,settle),scale=-friction*skid/(slip||1);
    const jx=sx*scale,jy=sy*scale;
    const vx=f.vx+jx,vy=f.vy+jy;
    const x=b.x+skid*(f.vx+.5*jx),y=b.y+skid*(f.vy+.5*jy);
    const wz=(f.wz||0)*Math.exp(-4*t);
    if(t<settle)return {x,y,z:0,vx,vy,vz:0,wx:wx+1.5*jy/r,wy:wy-1.5*jx/r,wz};
    const v=Math.hypot(vx,vy),a=resistance/grass;
    const stop=Math.log1p(v/a)/grass,time=Math.min(stop,t-skid);
    const loss=(v+a)*-Math.expm1(-grass*time);
    const distance=Math.max(0,loss/grass-a*time);
    const k=time>=stop?0:Math.max(0,1-loss/v),d=distance/(v||1);
    return {x:x+d*vx,y:y+d*vy,z:0,vx:k*vx,vy:k*vy,vz:0,
      wx:-k*vy/r,wy:k*vx/r,wz:k?wz:0};
  }

  // A thin shell has I = 2/3 m r². Tangential friction opposes the slip at
  // the point of contact, including spin, and is capped by the normal impulse.
  function impulse(f,{nx,ny,nz},bounce,mu,surface=null){
    const x=f.vx-(surface?.vx||0),y=f.vy-(surface?.vy||0),z=(f.vz||0)-(surface?.vz||0);
    const normal=x*nx+y*ny+z*nz;
    if(normal>=0)return;
    const wx=f.wx||0,wy=f.wy||0,wz=f.wz||0;
    const sx=x-normal*nx-r*(wy*nz-wz*ny);
    const sy=y-normal*ny-r*(wz*nx-wx*nz);
    const sz=z-normal*nz-r*(wx*ny-wy*nx);
    const j=-(1+bounce)*normal;
    const k=-Math.min(.4,mu*j/(Math.hypot(sx,sy,sz)||1));
    const tx=k*sx,ty=k*sy,tz=k*sz;
    f.vx+=j*nx+tx;f.vy+=j*ny+ty;f.vz=(f.vz||0)+j*nz+tz;
    f.wx=wx-1.5/r*(ny*tz-nz*ty);
    f.wy=wy-1.5/r*(nz*tx-nx*tz);
    f.wz=wz-1.5/r*(nx*ty-ny*tx);
  }
  function turf(b,f){
    b.z=0;
    impulse(f,{nx:0,ny:0,nz:1},.44,.29);
    f.bounces=(f.bounces||0)+1;
    if(f.vz<.72*m)f.vz=0;
  }
  function sync(b,f){
    b.vx=f.vx;b.vy=f.vy;b.vz=f.vz||0;
  }
  function rebound(s,v,who){
    const onTarget=v.kind==='shot'&&Math.abs((v.y??s.ball.y)-g.mid)<g.halfGoal&&
      (v.goalZ??s.ball.z)+2*r<=g.goalHeight;
    const shotBy=onTarget?v.from:v.shotBy;
    const f=s.flight={shotBy,noHandsFor:who?null:v.noHandsFor,parriedBy:v.parriedBy,kind:'loose',from:s.lastTouch,receiver:null,ignore:who,
      vx:v.vx,vy:v.vy,vz:v.vz||0,wx:v.wx||0,wy:v.wy||0,wz:v.wz||0,
      drag:.072,elapsed:0,bounces:0};
    s.owner=s.aim=s.target=null;
    sync(s.ball,f);
  }
  // A settled dive can bring both hands behind the shot. The second
  // glove follows the leading one only with time, at a comfortable
  // height, and when moving across the line of flight on the correct side.
  function gloveSupport(s,v,q,ux,uy,speed,side){
    if(!q.dive||s.drill||v.restart||v.bounces)return 0;
    const across=side*(q.vy*ux-q.vx*uy)/m;
    const height=(s.ball.z+r)/m,pace=Math.hypot(speed,v.vz||0)/m;
    const set=clamp((v.elapsed-.45)/.27,0,1)*clamp((across-.4)/2.4,0,1);
    const grip=clamp((31-pace)/7,0,1)*clamp(Math.min(height,1.8-height)/.6,0,1);
    return q.dive*set*grip;
  }
  // The rounded glove reach is a contact envelope. On a clean parry the
  // keeper presents a flatter palm, absorbing pace and turning it outwards.
  function gloveImpulse(s,v,h,q,ux,uy,speed,sine,brace){
    // A reflex save or a fingertip graze leaves no time or leverage to
    // turn the hand. Keep the existing set-piece and drill trajectories.
    const stretch=Math.abs(sine),side=Math.sign(sine);
    const ready=clamp((v.elapsed-.09)/.19,0,1);
    // The near wrist can set before both gloves meet. Require the hand
    // to be travelling across the shot in the direction of the dive.
    const sweep=clamp(side*(q.vy*ux-q.vx*uy)/(4*m),-1,1);
    const hand=s.level===1&&!v.bounces&&q.dive?
      q.dive*clamp((v.elapsed-.27)/.32,0,1)*clamp((sweep-.1)/.7,0,1)*
      clamp((30-speed/m)/6,0,1)*clamp((1.55-s.ball.z/m)/.5,0,1):0;
    // Either glove position supports a parry. The leading hand can
    // rotate the uncovered part of the palm in proportion to contact.
    // An edge graze has no leverage and retains the original normal.
    const palm=Math.max(brace,hand);
    const contact=clamp((.92-stretch)/(.22-.14*palm),0,1);
    const control=ready*contact*(1+hand*(1-contact));
    if(!control||s.drill||v.restart)return impulse(v,h,.46,.34,q);
    // A dive across the ball gives the leading glove a stronger sweep.
    const across=.23+.24*stretch+.09*sweep;
    const nx=h.nx*(1-control)-control*(ux+side*uy*across);
    const ny=h.ny*(1-control)-control*(uy-side*ux*across);
    const nz=h.nz*(1-.98*control)+.06*control;
    const length=Math.hypot(nx,ny,nz);
    const cushion=.24+.08*clamp((30-speed/m)/10,0,1);
    impulse(v,{nx:nx/length,ny:ny/length,nz:nz/length},.46-cushion*control,.34+.07*control,q);
    // The glove wraps over a patch of the ball. With the wrist
    // braced behind the palm, friction also opposes sidespin.
    if(palm&&v.wz)v.wz*=1-.65*control*palm;
  }
  // Two palms can hold a quiet ball above the keeper. In traffic or
  // stretching, meet the cross with the knuckles instead. The same impulse
  // solver as the post and turf retains sidespin and tangential motion.
  function punch(s,q,v,x,y){
    if(!q.leap?.gloves||v.kind!=='pass'||!v.loft||v.from?.team===q.team||
       v.bounces||v.vz>=0||s.ball.z<1.65*m)return false;
    const gap=Math.hypot(x,y)/m;
    const contested=s.teams[1-q.team].some(p=>Math.hypot(p.x-s.ball.x,p.y-s.ball.y)<1.57*m);
    const fast=Math.hypot(v.vx-q.vx,v.vy-q.vy,v.vz-q.leap.vz*m)>17.8*m;
    if(!contested&&!fast&&gap<.59)return false;
    const dir=q.team?-1:1;
    const fx=dir*(11+.8*Math.min(1,q.leap.z/.3))*m-v.vx;
    const fy=clamp((s.ball.y-g.mid)/m,-2,2)*2.4*m-v.vy;
    const fz=5.4*m-v.vz;
    const norm=Math.hypot(fx,fy,fz)||1;
    const nx=fx/norm,ny=fy/norm,nz=fz/norm;
    const extension=clamp(7.8-2.4*gap,4.6,7.5)*m;
    const glove={vx:q.vx+nx*extension,vy:q.vy+ny*extension,vz:q.leap.vz*m+nz*extension};
    impulse(v,{nx,ny,nz},.42,.17,glove);
    q.punch={age:0,x,y,z:s.ball.z};
    return true;
  }
  function contact(s,h,fraction,hooks){
    const b=s.ball,f=s.flight,v=f||b;
    // Preserve the exact first impact before a restart repositions the
    // ball or a parry consumes the rest of this tick as a loose ball.
    const finish=kind=>{
      if(f?.kind==='shot')f.stop={kind,x:b.x,y:b.y,z:b.z,elapsed:f.elapsed};
    };
    if(h.kind==='side'||h.kind==='end'){
      // The finite frame already tested the entire sphere. A rising
      // shot can clear the underside and continue up behind the bar.
      const between=h.kind==='end'&&b.y>g.goalTop&&b.y<g.goalBottom;
      if(between&&b.z+r<g.goalHeight){
        finish('line');
        hooks.score(s,b.x>500?0:1);
      }else{
        finish(between?'high':'wide');
        hooks.restart(s,h.kind==='side');
      }
      return;
    }
    if(h.kind==='take'){
      const q=h.who,glove=h.part==='glove';
      if(hooks.involvement?.(s,q))return;
      const x=b.x-q.x+(1-fraction)*(q.x-(q.ox??q.x));
      const y=b.y-q.y+(1-fraction)*(q.y-(q.oy??q.y));
      if(glove&&punch(s,q,v,x,y)){
        window.Referee.snapshot(s,q,'deflection');
        s.lastTouch=q;
        rebound(s,v,q);
        s.flight.punchedBy=q;
        hooks.message(s,'punch');
        return;
      }
      const dx=v.vx-q.vx,dy=v.vy-q.vy,speed=Math.hypot(dx,dy);
      const offset=(y*dx-x*dy)/(speed||1),miss=Math.abs(offset);
      const shot=f?.kind==='shot';
      const fast=shot&&glove&&speed>15*m;
      const brace=fast?gloveSupport(s,v,q,dx/speed,dy/speed,speed,Math.sign(offset)):0;
      // Only after impact can a two-handed catch use the extra .58 m
      // of the dive already included in the glove contact envelope.
      const parry=fast&&miss>(.94-.012*clamp(speed/m,15,32)+.58*brace)*m;
      const block=shot&&!glove&&speed>10*m;
      const glance=f?.kind==='pass'&&q.team!==f.from.team&&!glove&&speed>17*m&&
        miss>(h.part==='foot'?.72:.38)*m;
      if(shot)finish(glove?(parry?'parry':'catch'):q.team===f.from.team?'touch':'block');
      if(!parry&&!block&&!glance){hooks.acquire(s,q,false,h.part);return}
      window.Referee.snapshot(s,q,'deflection');
      if(parry)gloveImpulse(s,v,h,q,dx/speed,dy/speed,speed,offset/Math.hypot(x,y),brace);
      else impulse(v,h,.36,.27,q.leap?.vz?{vx:q.vx,vy:q.vy,vz:q.leap.vz*m}:q);
      s.lastTouch=q;
      if(parry){
        v.parriedBy=q;
        q.dive=Math.max(q.dive,Math.min(1,miss/(1.34*m)));
        // Visual anchor at the instant the gloves changed the ball's path.
        q.parry={x,y,z:b.z,dive:q.dive,age:0};
        s.stats[q.team].saves++;s.stats[q.team].parries++;
        hooks.message(s,'parry');
      }else if(glance||q.team===f.from.team){
        hooks.message(s,'deflect');
      }else{
        s.stats[q.team].blocks++;
        hooks.message(s,'block');
      }
      rebound(s,v,q);
      return;
    }
    finish(h.kind);
    impulse(v,h,.68,.21);
    // Keep the frame outside the next sweep despite rounding at a tangent.
    b.x+=h.nx*1e-6;b.y+=h.ny*1e-6;b.z=Math.max(0,b.z+h.nz*1e-6);
    rebound(s,v,f?.ignore);
    hooks.message(s,h.kind);
  }

  function step(s,dt,hooks,contacts){
    const b=s.ball;
    b.ox=b.x;b.oy=b.y;b.oz=b.z;
    let spent=0;
    if(s.owner){
      const a={x:b.x,y:b.y,z:b.z};
      window.BallControl.carry(s,s.owner,dt);
      const h=window.Impact.first(s,a,b);
      if(contacts&&hooks.whistle(s,contacts,h,h?.t??1))return;
      if(h){
        b.x=a.x+h.t*(b.x-a.x);b.y=a.y+h.t*(b.y-a.y);b.z=a.z+h.t*(b.z-a.z);
        spent=h.t*dt;
      }
      b.angle+=Math.hypot(b.x-a.x,b.y-a.y)/r;
      if(!h)return;
      contact(s,h,h.t,hooks);
      if(s.phase!=='play'||s.owner)return;
    }
    s.trail.push({x:b.ox,y:b.oy,z:b.oz});
    if(s.trail.length>13)s.trail.shift();

    // Split the fixed tick at turf contact and sweep each arc chord. Resolve
    // the earliest impact before consuming the remaining fraction of time.
    // A finite budget guards against coincident, initially overlapping bodies.
    for(let count=0;spent<dt-1e-10&&count<10;count++){
      const f=s.flight,up=f.vz||0,air=b.z>0||up!==0;
      const floor=air?(up+Math.sqrt(up*up+2*G*b.z))/G:Infinity;
      const span=Math.min(dt-spent,floor),integrate=air?sample:ground;
      const next=integrate(b,f,span);
      const h=window.Impact.first(s,b,next,spent/dt,span/dt);
      const t=h?span*h.t:span;
      if(contacts&&hooks.whistle(s,contacts,h,(spent+t)/dt))return;
      const end=h?integrate(b,f,t):next;
      const distance=Math.hypot(end.x-b.x,end.y-b.y);
      b.angle+=air?Math.hypot(f.wx||0,f.wy||0,f.wz||0)*t:distance/r;
      b.x=end.x;b.y=end.y;b.z=end.z;
      sync(f,end);
      if(!air){f.wx=end.wx;f.wy=end.wy;f.wz=end.wz}
      f.elapsed=(f.elapsed||0)+t;
      f.travel=(f.travel||0)+distance;
      spent+=t;
      if(h){
        sync(b,f);
        contact(s,h,spent/dt,hooks);
        if(s.phase!=='play'||s.owner)return;
      }else if(span===floor)turf(b,f);
    }
    const f=s.flight;
    sync(b,f);
    if((f.kind==='pass'&&f.travel>f.range+36)||(!b.z&&!f.vz&&Math.hypot(f.vx,f.vy)<.15*m)){
      if(f.kind==='pass'&&f.receiver===s.user&&!s.possession&&!s.drill)s.target=null;
      f.kind='loose';f.receiver=null;
    }
    if(f.kind==='loose'){
      if(f.shotBy&&f.elapsed>1.5)f.shotBy=null;
      if(f.parriedBy&&s.rebound?.flight===f){
        // Follow a moving rebound via the live interception target. Select
        // once at most and never replace the user's stick or tap command.
        if(f.elapsed>.85&&!f.switched){
          f.switched=true;
          const runner=s.rebound.runners[0];
          if(runner&&s.level!==2&&!s.target&&!s.input.x&&!s.input.y&&!s.press&&!s.contain)
            hooks.select(s,runner);
        }
      }else{
        if(f.elapsed>.85)hooks.select(s,hooks.nearest(s,b));
        if(f.elapsed>1.6&&!s.target&&!s.input.x&&!s.input.y)hooks.run(s,b.x,b.y);
      }
    }
  }
  return {launch,sample,groundSpeed,ground,impulse,step};
})();
