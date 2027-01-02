// PITCH NOTE. Ground passes, shots and challenges in the XI player rig.
// Only the visual track is advanced here. Touch times, possession, the
// ball trajectory and the two player centres belong to the match engine.
window.GroundMotion=(()=>{
  'use strict';
  const {PI,abs,min,max,sin,cos,atan2,hypot,sqrt}=Math;
  const g=window.PitchScale,m=g.unit,r=g.ball/m,tip=.183;
  const clamp=(a,l=0,h=1)=>max(l,min(a,h));
  const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
  const mix=(a,b,w)=>a+(b-a)*w;
  const turn=(a,b)=>atan2(sin(b-a),cos(b-a));
  const yaw=(a,b,w)=>a+turn(a,b)*w;
  const run=new WeakMap();
  const usable=p=>!p.gk&&p.plantWeight===1&&!p.air&&!p.throwIn&&!p.throwTime;
  const floor=pitch=>.081*cos(pitch)+(pitch<0?-tip:.073)*sin(pitch);
  const length=pitch=>.081*sin(pitch)+tip*cos(pitch);
  function reset(p){
    if(run.delete(p)||guides.has(p))p.ground=null;
    guides.delete(p);
  }
  // Keep a separate motion for each touch, not a history of rendered
  // frames. The support foot and the ball are in pitch coordinates.
  function start(p){
    const face=p.plantHeading;
    const x=(p.x-500)/m,z=(p.y-g.mid)/m;
    // A rebound or a late challenge may become reachable in one tick.
    // Start at the tracked studs even if there was no prior forecast.
    const left={x:x+p.leftToeX,z:z+p.leftToeZ,y:p.leftLift,tilt:-p.leftRoll,yaw:p.leftYaw};
    const right={x:x+p.rightToeX,z:z+p.rightToeZ,y:p.rightLift,tilt:-p.rightRoll,yaw:p.rightYaw};
    const a={pose:{w:0,face,chest:face,pelvis:face,look:face,pitch:.13,crowd:0,rx:0,rz:0},
      mode:'',age:0,side:0,face,ready:0,left,right,target:{},brace:{},finish:{}};
    run.set(p,a);
    return a;
  }
  function track(p,a,mode){
    if(!a)a=start(p);
    if(a.mode!==mode){
      a.mode=mode;a.age=0;a.ready=a.pose.w;
      a.relax=0;
    }
    return a;
  }
  function choose(a,p,bearing){
    const delta=turn(p.plantHeading,bearing);
    if(abs(delta)>2.76)return delta<0?-1:1;
    const flank=sin(delta);
    if(abs(flank)>.16)return flank<0?-1:1;
    if(a.side)return a.side;
    const ahead=(p.rightToeX-p.leftToeX)*cos(bearing)+(p.rightToeZ-p.leftToeZ)*sin(bearing);
    return ahead>.025?1:ahead<-.025?-1:p.num%2?1:-1;
  }
  // Predict a low arrival in the relative frame, including a runner
  // chasing a through ball. This forecast is never used by Impact.
  function intercept(s,p,a,x,z,vx,vz,receiver){
    const v=vx*vx+vz*vz,closing=-x*vx-z*vz,d=x*x+z*z;
    if(closing<=0||v<.09||d>(1.05+.4*sqrt(v))**2)return;
    const reach=.9+r,q=closing*closing-v*(d-reach*reach);
    if(q<0&&(!receiver||q<-.31*v))return;
    const t=max(0,(closing-sqrt(max(0,q)))/v);
    if(t>.367||s.owner&&s.shield>t)return;
    const h=max(0,(s.ball.z+(s.flight?.vz||0)*t)/m-4.905*t*t);
    if(h>.38)return;
    a=track(p,a,'meet');
    a.eta=t;a.x=x+vx*t;a.z=z+vz*t;a.height=h;
    const near=atan2(a.z,a.x);
    if(!a.side||t>.208)a.side=choose(a,p,near);
    a.lunge=0;
    return a;
  }
  function prepare(a,p,aim,bx,bz,height){
    const side=p.team?-1:1,dx=(aim.x-p.x)/m-bx,dz=(aim.y-p.y)/m-bz;
    const shot=aim.kind==='shoot';
    const forward=shot?side*max(6/m,side*dx):dx;
    const angle=atan2(dz,forward);
    const flank=bz*cos(angle)-bx*sin(angle);
    // Keep the standing leg when an aiming adjustment changes the
    // direction of the swing partway through the same shot.
    const sameShot=shot&&a?.mode==='set'&&a.kind==='shoot'&&a.relax<.067;
    a=track(p,a,'set');
    a.x=bx;a.z=bz;a.height=height;a.aim=angle;
    if(!sameShot&&(shot||!a.side||a.age<.083||abs(flank)>.13)){
      const left=hypot(bx-p.leftToeX,bz-p.leftToeZ,height-p.leftLift);
      const right=hypot(bx-p.rightToeX,bz-p.rightToeZ,height-p.rightLift);
      // Favour the instep already near a central ball at running pace.
      // Allow more room if the runner is crossing the line of the shot.
      const crossing=shot&&flank*sin(p.plantHeading-angle)<0;
      const centre=min(.18,p.plantSpeed*(crossing?.44:.14));
      const tap=abs(left-right)>.236&&(shot?abs(flank)<centre:
        aim.kind==='pass'&&p.plantSpeed>.33&&a.age<.047&&abs(flank)<.35);
      const side=tap?left<right?-1:1:flank<0?-1:1;
      if(side!==a.side)a.locked=false;
      a.side=side;
    }
    a.power=aim.power||0;a.kind=aim.kind;
    a.lunge=0;
    return a;
  }
  function receive(a,p,x,z,height){
    a=track(p,a,'trap');
    if(!a.side)a.side=choose(a,p,atan2(z,x));
    a.x=x;a.z=z;a.height=height;
    a.lunge=a.lunge||0;
    return a;
  }
  function press(a,p,x,z){
    if(a?.mode==='meet')a.take=ease((.255-a.eta)/.235);
    a=track(p,a,'press');
    if(!a.side)a.side=choose(a,p,atan2(z,x));
    a.x=x;a.z=z;a.height=0;
    a.lunge=1;
    return a;
  }
  function nearby(s,p,a,dt){
    let d=1.38,other;
    for(const q of s.teams[1-p.team]){
      const x=(q.x-p.x)/m,z=(q.y-p.y)/m;
      if(abs(x)>d||abs(z)>d)continue;
      const space=hypot(x,z);
      if(space<d){d=space;other=q}
    }
    const out=a.pose;
    if(other){
      out.rx=(other.x-p.x)/m;
      out.rz=(other.y-p.y)/m;
    }
    out.crowd+=clamp(1-ease((d-.61)/.71)-out.crowd,-10*dt,19*dt);
  }
  // Position the front stud from an ankle target, preserving the roll
  // of the heel without burying either end of the sole.
  function boot(to,x,y,z,angle,tilt){
    const depth=length(tilt);
    to.x=x+depth*cos(angle);to.z=z+depth*sin(angle);
    to.y=max(floor(tilt),y)-.081*cos(tilt)+tip*sin(tilt);
    to.yaw=angle;to.tilt=tilt;
  }
  // A boot is a tapered ellipse. The point that meets the sphere changes
  // from the tip to the inside edge as the ankle opens on a square pass.
  // A high-speed through ball can be received on the outside of the heel.
  function contact(to,x,y,z,bearing,angle,tilt){
    const dx=cos(angle),dz=sin(angle),side=sin(bearing-angle),f=cos(bearing-angle);
    const depth=.133,width=.058;
    const h=hypot(f*depth,side*width);
    const across=width*width*side/h,along=.059+depth*depth*f/h;
    const advance=along*cos(tilt)+.029*sin(tilt);
    const above=along*sin(tilt)-.029*cos(tilt);
    boot(to,x-r*cos(bearing)-advance*dx+across*dz,y+r-above,
      z-r*sin(bearing)-advance*dz-across*dx,angle,tilt);
  }
  function move(to,from,w){
    to.x=mix(to.x,from.x,w);to.y=mix(to.y,from.y,w);to.z=mix(to.z,from.z,w);
    to.yaw=yaw(to.yaw,from.yaw,w);to.tilt=mix(to.tilt,from.tilt,w);
  }
  function touch(a,x,z,near,kind,p){
    const {side,face}=a;
    const shot=kind==='shoot',chip=kind==='loft',pass=kind&&!shot&&!chip;
    const open=turn(face,near);
    const heel=ease((abs(open)-1.9)/.84);
    const reverse=kind?ease((abs(turn(near,a.aim))-2.04)/.72):0;
    const outside=a.mode==='press'?0:.61*(1-heel)*(1-a.lunge);
    let direction=kind?yaw(near,a.aim,.7*(1-ease((abs(turn(near,a.aim))-.44)/1.3)))-side*1.66*reverse:near-side*outside;
    let angle=kind?yaw(yaw(direction,face,.26)+side*(pass?1.07:chip?.41:.16),near,reverse):
      face+clamp(open,-.96,.96)*(1-heel)+side*(.32-.13*a.lunge);
    if(p&&a.ready<.79){
      const dx=a.x-(side<0?p.leftToeX:p.rightToeX),dz=a.z-(side<0?p.leftToeZ:p.rightToeZ);
      const quick=ease((.79-a.ready)/.32);
      direction+=clamp(turn(direction,atan2(dz,dx)),-1.48,1.48)*quick;
      const heading=side<0?p.leftYaw:p.rightYaw;
      if(reverse){
        // Open the side of the ball on its outgoing path. An ankle
        // already outside that lane can keep its side on a quick return.
        const gap=side*(dx*sin(near)-dz*cos(near)-tip*sin(heading-near));
        a.edge=gap>.085||abs(turn(near,a.aim))>2.8?side:p.strike.side;
        const reach=1-ease((hypot(dx,dz)-.211)/.137);
        direction=yaw(direction,near-a.edge*1.11,reverse*quick*reach);
      }
      angle=yaw(angle,heading,quick*.71);
    }
    const tilt=kind?shot?-.132:chip?-.048:.038:.094+.094*heel;
    contact(a.target,x+a.x,a.height,z+a.z,direction,angle,tilt);
  }
  // Pin the support foot through impact. Project its next plant just
  // ahead of the runner, then let the pelvis travel past it.
  function plant(a,p,x,z,eta){
    const {face,side,brace}=a;
    const c=cos(face),s=sin(face);
    // The runner is still moving over the approach step. Set down a
    // little ahead of the hips, then roll over the same front stud.
    const loading=a.mode==='set'&&a.kind==='shoot';
    const lead=loading?min(.072,.238*m/max(1,hypot(p.vx,p.vy))):clamp(eta-.061,0,.132);
    const v=p.plantSpeed;
    const reach=hypot(a.x,a.z);
    const ahead=.084+.092*v+.066*ease((reach-.64)/.33);
    const wide=side*(.183+.045*a.lunge);
    const tx=x+p.vx/m*lead+ahead*c+wide*s;
    const tz=z+p.vy/m*lead+ahead*s-wide*c;
    if(!a.locked||eta>.105||loading&&a.age<.093){
      boot(brace,tx,.081,tz,face-.13*side,0);
      a.locked=eta<=.105;
    }
  }
  // The previous front stud does not translate through the turf.
  // Travel in the air and roll over that point when pushing off.
  function step(foot,target,w,x,z,tx,tz,lift,roll,angle,limit,commit){
    const ex=x+tx,ez=z+tz;
    let nx=mix(ex,target.x,w),nz=mix(ez,target.z,w);
    let h=mix(lift,target.y,w),tilt=mix(-roll,target.tilt,w);
    const distance=hypot(ex-target.x,ez-target.z);
    h+=sin(PI*w)*min(.194,distance*.35);
    let heading=yaw(angle,target.yaw,w);
    if(foot.x!=null&&!commit){
      const d=hypot(nx-foot.x,nz-foot.z);
      if(d>limit){
        nx=mix(foot.x,nx,limit/d);nz=mix(foot.z,nz,limit/d);
        h=max(h,.083*ease((d-limit)/.12));
      }
      if(h<.0085&&foot.y<.0085&&d>.00002){
        if(d>.061||w<.052&&d>.0001)foot.lift=5;
        nx=foot.x;nz=foot.z;
      }
      if(foot.lift){h=max(h,.032*sin(PI*foot.lift/6));foot.lift--}
      h=clamp(h,foot.y-.104,foot.y+.086);
      heading=foot.yaw+clamp(turn(foot.yaw,heading),-.232,.232);
      tilt=clamp(tilt,foot.tilt-.138,foot.tilt+.138);
    }
    foot.x=nx;foot.z=nz;foot.y=h;foot.yaw=heading;foot.tilt=tilt;
  }
  function feet(a,p,x,z,w,support,commit){
    const right=a.side>0;
    // Release may happen between ticks. Only the striking boot has
    // a new target at that instant. The other leg has already stepped.
    const strike=commit&&a.mode==='kick';
    if(!strike||!right)step(a.left,right?a.brace:a.target,right?support:w,x,z,
      p.leftToeX,p.leftToeZ,p.leftLift,p.leftRoll,p.leftYaw,right?.117:.151,commit&&!right);
    if(!strike||right)step(a.right,right?a.target:a.brace,right?w:support,x,z,
      p.rightToeX,p.rightToeZ,p.rightLift,p.rightRoll,p.rightYaw,right?.151:.117,commit&&right);
    // Footwork already records both front studs at submillimetre
    // precision, including the transition from flight to turf.
    const {left:l,right:b}=a;
    p.leftToeX=l.x-x;p.leftToeZ=l.z-z;p.leftLift=l.y;p.leftYaw=l.yaw;p.leftRoll=-l.tilt;
    p.rightToeX=b.x-x;p.rightToeZ=b.z-z;p.rightLift=b.y;p.rightYaw=b.yaw;p.rightRoll=-b.tilt;
  }
  function animate(s,p,a,dt,commit=false){
    const q=a.pose,x=(p.x-500)/m,z=(p.y-g.mid)/m;
    const mode=a.mode,meet=mode==='meet',trap=mode==='trap',set=mode==='set';
    const press=mode==='press',recoil=mode==='recoil',kick=mode==='kick';
    const t=a.age,eta=meet?a.eta:0,side=a.side,speed=p.plantSpeed;
    const near=atan2(a.z,a.x),reach=hypot(a.x,a.z);
    let incoming=turn(p.plantHeading,near);
    if(abs(incoming)>2.85)incoming=side*abs(incoming);
    const shot=a.kind==='shoot',chip=a.kind==='loft';
    const power=a.power||0,drive=shot?.82+.18*power:chip?.81:a.kind==='through'?.66:.48;
    const pressAge=press?.34-p.tackle:0;
    const lunge=press?ease(pressAge/.17):trap?a.lunge*(1-ease(t/.18)):0;
    const load=set?ease((t+.016)/.18):0;
    const force=kick?ease(t/.144):0;
    const late=kick?ease((t-.135)/.227):trap?ease((t-.137)/.192):0;
    let weight=meet?ease((.355-eta)/.225):press?ease(pressAge/.132):set?load:
      recoil?.81*ease(t/.128):1-late;
    if(meet)weight*=max(a.ready,ease((t+.011)/.093));
    const ramp=track=>mix(a.ready,track,ease(t/.09));
    if(kick||trap)weight*=mix(ramp(1),1,ease((reach-.76)/.21));
    if(set||press||recoil)weight=max(weight,a.ready*(1-ease(t/.115)));
    weight*=1-ease(a.relax/.184);
    const bearing=kick||set?yaw(near,a.aim,.74*(1-ease((abs(turn(near,a.aim))-1.15)/1.62))):
      p.plantHeading+incoming*(.59-.32*ease((abs(incoming)-1.89)/.88));
    const look=kick?yaw(near,a.aim,ease((t-.017)/.19)):near;
    const face=kick?yaw(a.origin,a.aim,(.09+.77*force)*ease(t/.139)):
      recoil?p.plantHeading:bearing;
    const advance=dt*11;
    a.face+=clamp(turn(a.face,face)*.43,-advance,advance);
    if(!weight&&meet)a.face=p.plantHeading;
    const heading=a.face;
    const draw=drive*load*(1-.77*ease((power-.37)/.46));
    const arm=kick?mix(a.sweep,drive,ease(t/.121)):set?-draw:0;
    const sway=kick?mix(a.sweep,drive,ease(t/.131)):set?-draw:0;
    const absorb=trap?sin(PI*ease(t/.222))*(1-lunge):0;
    q.w=weight;
    q.face=heading;
    q.chest=heading+side*(.33*sway+.31*lunge-.113*recoil+.185*absorb);
    q.pelvis=heading-side*(.301*sway+.21*lunge+.08*weight+.12*absorb);
    q.look=heading+clamp(turn(heading,look),-1.04,1.04)*(recoil?.52:1);
    q.pitch=.56-.43*force-.23*recoil-.071*set;
    q.reach=clamp((reach-.475)*.54,.025,.288)*(1-.87*force)*(recoil?0:1)*(1-.82*lunge);
    q.bearing=near;
    q.side=side;
    q.lean=.245+.11*speed+.25*lunge-.16*recoil+(shot?.12:-.052)*arm;
    q.bank=side*(-.126-.145*sway-.106*lunge);
    q.dip=.062+.077*ease((reach-.6)/.43)+.081*lunge+.049*recoil-.068*force;
    q.arm=arm+.36*absorb;q.stretch=lunge;q.recoil=recoil?1:0;q.kick=kick?drive*ease(t/.077):0;
    q.cut=0;
    nearby(s,p,a,dt);
    if(!recoil){
      let swing=1,standing=1;
      if(kick){
        const phase=clamp(t/(shot?.142:chip?.15:.132));
        const burst=1-(1-phase)**2;
        const u=shot?mix(burst,ease(phase),a.cushion*.92*ease((.74-phase)/.68)):
          chip?burst:mix(burst,ease(phase),.6);
        const sweep=sin(PI*phase);
        const open=turn(a.origin,a.aim);
        const axis=yaw(a.origin,a.aim,.82-.68*a.hook);
        const across=.16*a.edge*a.hook+side*(.111*sweep-.035-.131*drive);
        const reverse=ease((abs(open)-1.58)/1.25);
        const forward=.49+.24*drive-.23*reverse+.19*drive*sweep*(1-reverse);
        const lift=chip?.637:shot?.414+.23*power:a.kind==='through'?.37:.229;
        // Let the impulse travel along the ball's path before the shin
        // folds up. A chip opens and lifts the instep earlier.
        const high=chip?lift:lift*(.41+.59*ease(phase/.92));
        boot(a.finish,x+forward*cos(axis)-across*sin(axis),.081+high,z+forward*sin(axis)+across*cos(axis),
          axis+side*(shot?.07:chip?.225:.55),shot?.22:chip?.18:.052);
        Object.assign(a.target,a.strike);
        move(a.target,a.finish,u);
        a.target.y+=.072*sweep;
        swing=1-ease((t-.111)/.213);
      }else{
        touch(a,x,z,near,set?a.kind:null);
        if(set){
          // The controller can release the charge at any point.
          const wind=sin(PI*ease(t/.282))*(1-.67*speed)*(1-.92*ease((power-.36)/.44));
          // Curl the heel and flex the knee for the backswing while
          // keeping the instep close enough for a sudden release.
          const pull=(shot?.088+.127*wind:.096+.387*wind)*drive;
          a.target.x-=pull*cos(a.aim);a.target.z-=pull*sin(a.aim);
          a.target.y+=shot?.017+.078*wind:pull*(.18+.43*wind);
          a.target.tilt-=(shot?.52:.34)*wind;
          swing=max(load,ease((t+.018)/.105)*(shot?.94:1-.31*drive));
        }else if(press){
          const stretch=min(1,1.01/max(1,reach));
          a.target.x=x+(a.target.x-x)*stretch;
          a.target.z=z+(a.target.z-z)*stretch;
          swing=mix(a.take||0,1,ease(pressAge/.163));
        }else if(meet)swing=ease((.255-eta)/.235);
        else swing=1-ease((t-.093)/.228);
      }
      plant(a,p,x,z,eta);
      const stride=hypot(a.brace.x-x-tip*cos(a.brace.yaw),a.brace.z-z-tip*sin(a.brace.yaw));
      let release=ease((stride-.355)/.267);
      if(set&&shot){
        const behind=(x-a.brace.x)*cos(a.brace.yaw)+(z-a.brace.z)*sin(a.brace.yaw)+tip;
        a.brace.tilt=-.68*ease((behind-.18)/.3);
        release=ease((stride-.492)/.148);
      }
      if(kick&&a.pin){
        // Push off the stud as the body runs past. Lifting the heel lets
        // the ankle advance without immediately dragging the support.
        release*=max(ease((stride-.52)/.14),ease((t-.075)/.083));
        a.brace.tilt=-.68*ease((stride-.284)/.283);
      }
      if(set&&release>.18)a.locked=false;
      if(meet)standing=ease((.331-eta)/.214);
      else if(set)standing=ease(t/(shot?.098:.143));
      else if(press)standing=max(a.ready,ease(pressAge/.11));
      else standing=1-ease((t-.105)/.19);
      standing*=1-release;
      const finish=1-ease(a.relax/.159);
      feet(a,p,x,z,swing*finish,standing*finish,commit||trap&&t<.003);
    }else{
      boot(a.target,x,.081,z,heading,0);boot(a.brace,x,.081,z,heading,0);
      feet(a,p,x,z,0,0,false);
    }
    p.ground=q;
  }
  function release(s,p){
    const play=p.strike;
    if(!window.PlayerRig?.initialized||!usable(p)||play.height>.38)return;
    const before=run.get(p);
    const loaded=before?.mode==='set'&&play.kind==='shoot'&&before.kind==='shoot';
    const redirect=before&&(before.mode==='meet'||before.mode==='trap'||before.mode==='set')&&before.pose.w>(loaded?.22:.73);
    const a=track(p,before,'kick');
    a.kind=play.kind;a.power=play.power;
    // Once the weight transfers, carry the same instep through impact
    // even if the runner aims for the other post at the last instant.
    if(!redirect)a.side=play.side;
    a.x=play.x;a.z=play.y;a.height=play.height;
    a.sweep=a.pose.arm||0;
    a.aim=atan2(p.dy,p.dx);a.origin=a.face;a.age=0;a.relax=0;
    a.lunge=0;
    const x=(p.x-500)/m,z=(p.y-g.mid)/m;
    const impact=atan2(a.z,a.x);
    a.edge=play.side;
    touch(a,x,z,impact,a.kind,p);
    // On a tap without a wind-up, choose the boot already beside the
    // rolling ball if the nominal side would have to pass through it.
    // This does not change the recorded kick or any shooting attributes.
    if(!redirect&&a.ready<.57){
      const travel=()=>a.side<0?
        hypot(a.target.x-x-p.leftToeX,a.target.z-z-p.leftToeZ,a.target.y-p.leftLift):
        hypot(a.target.x-x-p.rightToeX,a.target.z-z-p.rightToeZ,a.target.y-p.rightLift);
      const normal=travel();
      if(normal>.21){
        a.side=-a.side;touch(a,x,z,impact,a.kind,p);
        if(travel()+.072<normal)a.locked=false;
        else{a.side=-a.side;touch(a,x,z,impact,a.kind,p)}
      }
    }
    const support=a.side>0?a.left:a.right;
    if(a.kind==='shoot'){
      // A hurried swing has already covered more distance at contact.
      // Let the ankle absorb the hit before the leg follows through.
      const foot=a.side>0?a.right:a.left;
      a.cushion=ease((hypot(a.target.x-foot.x,a.target.z-foot.z,a.target.y-foot.y)-.086)/.105);
    }
    a.pin=support.y<.0085&&hypot(support.x-x,support.z-z)<.63;
    if(a.pin){Object.assign(a.brace,support);a.locked=true}
    a.hook=a.kind==='pass'||a.kind==='through'?ease((abs(turn(impact,a.aim))-2.1)/.69):0;
    if(a.hook&&!a.pin){
      // A back-pass must roll through the gap between the boots.
      // Keep the landing on the support foot's side of that lane.
      plant(a,p,x,z,0);
      const c=cos(a.aim),v=sin(a.aim),foot=a.brace;
      const width=f=>(f.z-z-a.z)*c-(f.x-x-a.x)*v;
      const sign=width(support)<0?-1:1;
      const out=clamp(.218-sign*width(foot),0,.34)*sign*a.hook;
      foot.x-=v*out;foot.z+=c*out;
    }
    a.strike={...a.target};
    animate(s,p,a,0,true);
  }
  // A turning dribbler can step across the previously predicted ball path.
  // Shorten that swing on the approach side of the actual sphere. Never
  // slide a planted toe or pull a ball back to the animation.
  const guides=new WeakMap();
  function room(foot,p,sideSign,x,z,bx,bz,nx,nz,amount,losing,steer){
    const left=sideSign<0,speed=p.plantSpeed,pose=p.ground;
    const tilt=left?-p.leftRoll:-p.rightRoll,angle=left?p.leftYaw:p.rightYaw;
    let tx=left?p.leftToeX:p.rightToeX,tz=left?p.leftToeZ:p.rightToeZ;
    let h=left?p.leftLift:p.rightLift;
    // When the ball rolls away from the planted foot, bring the swinging
    // instep through lower and sooner. At running pace wait until the
    // backswing ends. Use only the measured stride and current ball.
    const walk=foot.rawX==null?0:(x+tx-foot.rawX)*nx+(z+tz-foot.rawZ)*nz;
    foot.rawX=x+tx;foot.rawZ=z+tz;
    const slow=1-ease((speed-.18)/.17);
    const raised=ease((h-.008)/(.061-.046*slow));
    const forward=ease((walk+.002-.025*ease((speed-.46)/.49))/.024);
    const chase=steer*max(slow,forward)*raised;
    const was=foot.chase||0;
    foot.chase=was+clamp(chase-was,-.125,.17);
    if(foot.chase&&!losing){
      const w=foot.chase*amount*raised;
      const gap=hypot(tx-bx,tz-bz);
      tx=mix(tx,bx-.192*nx-.07*nz*sideSign,w);
      tz=mix(tz,bz-.192*nz+.07*nx*sideSign,w);
      h=mix(h,min(h,.099+.094*ease((gap-.19)/.85)),w);
    }
    const along=nx*(tx-bx)+nz*(tz-bz),across=abs(nx*(tz-bz)-nz*(tx-bx));
    const width=losing?.27:.185;
    const distance=clamp(along+(losing?.225:.114),0,.34);
    const side=ease((width-across)/.116);
    const above=ease((.253-h)/.084);
    const back=ease((.51-along)/.23);
    const shift=distance*amount*side*above*back;
    tx-=nx*shift;tz-=nz*shift;
    // On a turnover the old support leg may still be pointing into the
    // winner's path. Bring that foot back under its own hip.
    if(losing&&pose?.crowd){
      const gap=max(.01,hypot(pose.rx,pose.rz));
      const vx=pose.rx/gap,vz=pose.rz/gap;
      const pull=clamp(tx*vx+tz*vz-.028,0,.286)*pose.crowd*amount;
      tx-=vx*pull;tz-=vz*pull;
    }
    // When movement reverses before the body has turned, the next boot
    // can no longer land a full stride along the old heading.
    const ax=tx-length(tilt)*cos(angle),az=tz-length(tilt)*sin(angle);
    const reach=hypot(ax,az),limit=.433+.38*speed+.29*h;
    if(amount>.98&&reach>limit&&h>.012){
      tx-=ax*(1-limit/reach);tz-=az*(1-limit/reach);
    }
    let px=x+tx,pz=z+tz;
    if(foot.x!=null){
      const d=hypot(px-foot.x,pz-foot.z);
      const span=.068+.065*speed;
      if(d>span){
        px=mix(foot.x,px,span/d);pz=mix(foot.z,pz,span/d);
      }
      if(foot.y<.0085&&h<.0085&&d>.000001){
        if(d>.023)foot.lift=6;
        else{px=foot.x;pz=foot.z}
      }
      if(foot.lift){h=max(h,.032*sin(PI*foot.lift/7));foot.lift--}
      h=clamp(h,foot.y-.088,foot.y+.088);
    }
    foot.x=px;foot.z=pz;foot.y=h;
  }
  function guide(s,p,a,dt){
    const b=s.ball,losing=a?.mode==='recoil';
    if(!usable(p)||!losing&&s.owner!==p||b.z>.25*m){
      if(guides.delete(p)&&!a)p.ground=null;
      return;
    }
    let state=guides.get(p);
    if(!state){
      state={left:{},right:{},arc:0,bank:0,brake:0,pose:{crowd:0,rx:0,rz:0}};
      guides.set(p,state);
    }
    const l=state.left,d=state.right,x=(p.x-500)/m,z=(p.y-g.mid)/m;
    const bx=(b.x-p.x)/m,bz=(b.y-p.y)/m,range=max(.001,hypot(bx,bz));
    const nx=bx/range,nz=bz/range,speed=p.plantSpeed;
    const amount=!a?1:a.mode==='set'?1-ease(a.age/.11):losing?ease(a.age/.133)*(1-ease(a.relax/.14)):
      a.mode==='trap'?ease((a.age-.081)/.11):0;
    if(amount){
      const near=min(hypot(bx-p.leftToeX,bz-p.leftToeZ,p.leftLift),hypot(bx-p.rightToeX,bz-p.rightToeZ,p.rightLift));
      const ahead=nx*cos(p.plantHeading)+nz*sin(p.plantHeading);
      const lead=.272*ease((speed-.07)/.62);
      const steer=losing?0:ease((near+lead-.158)/.264)*ease((ahead-.18)/.5);
      room(l,p,-1,x,z,bx,bz,nx,nz,amount,losing,steer);
      room(d,p,1,x,z,bx,bz,nx,nz,amount,losing,steer);
      p.leftToeX=l.x-x;p.leftToeZ=l.z-z;p.leftLift=l.y;
      p.rightToeX=d.x-x;p.rightToeZ=d.z-z;p.rightLift=d.y;
      if(a){
        a.left.x=l.x;a.left.z=l.z;a.left.y=l.y;
        a.right.x=d.x;a.right.z=d.z;a.right.y=d.y;
      }
    }else{
      l.x=l.rawX=x+p.leftToeX;l.z=l.rawZ=z+p.leftToeZ;l.y=p.leftLift;l.chase=0;
      d.x=d.rawX=x+p.rightToeX;d.z=d.rawZ=z+p.rightToeZ;d.y=p.rightLift;d.chase=0;
    }
    if(a)return;
    // Bank the trunk and lead a cut with the shoulders while the pelvis
    // remains aligned with the planted leg. Use the resolved momentum.
    const face=p.plantHeading,u=cos(face),v=sin(face);
    state.bank+=clamp(clamp((u*p.ay-v*p.ax)/9,-1,1)-state.bank,-dt*9,dt*9);
    state.brake+=clamp(clamp(-(u*p.ax+v*p.ay)/11)-state.brake,-dt*9,dt*9);
    const cross=state.bank,stop=state.brake;
    const turn=clamp((u*p.vy-v*p.vx)/(m*3),-1,1);
    const force=max(abs(cross),stop,abs(turn))*ease((speed-.09)/.33);
    state.arc+=clamp(force-state.arc,-dt*6,dt*7);
    const w=state.arc*.65;
    if(!w){p.ground=null;return}
    const q=state.pose;
    q.w=w;q.face=face;q.bearing=face;q.side=1;q.cut=cross;
    q.chest=face+.41*cross+.14*turn;
    q.pelvis=face-.19*cross+.4*turn;
    q.look=face+.57*cross;q.pitch=.285;
    q.reach=.036;q.lean=.224-.16*stop;q.bank=.43*cross;
    q.dip=.092+.049*stop;q.arm=.22;q.stretch=.34;q.recoil=0;q.kick=0;
    nearby(s,p,state,dt);
    p.ground=q;
  }
  function update(s,dt){
    if(!s.eleven||!window.PlayerRig?.initialized)return;
    const live=s.phase==='play'&&!s.setPiece&&!s.kickoffTaker;
    const f=s.flight,b=s.ball;
    for(const p of s.players){
      const prior=run.get(p);
      if(!usable(p)||!live&&s.phase!=='goal'){
        if(prior||guides.has(p))reset(p);
        continue;
      }
      const x=(b.x-p.x)/m,z=(b.y-p.y)/m,height=(b.z||0)/m;
      let a;
      if(prior)prior.age+=dt;
      if(live&&p.kick&&prior?.mode==='kick'){
        a=prior;a.age=.25*(1-p.kick);
      }else if(live&&p.tackle>0&&height<.3){
        a=press(prior,p,x,z);
      }else if(live&&p.recover>0){
        a=track(p,prior,'recoil');
        a.x=x;a.z=z;a.side=a.side||choose(a,p,atan2(z,x));
        a.lunge=0;
      }else if(live&&p===s.owner&&height<=.38){
        if(p.trap>.38||p.trap&&!s.aim)a=receive(prior,p,x,z,height);
        else if(s.aim&&p===s.user)a=prepare(prior,p,s.aim,x,z,height);
      }else if(live&&height<1.12&&abs(x)<9&&abs(z)<9&&!p.kick&&!(p.recover>0)){
        const receiver=f?.kind==='pass'&&f.receiver===p;
        if(receiver||f?.kind==='loose'||f&&p.team!==f.from?.team||
            s.owner&&p.team!==s.owner.team&&s.shield<.37){
          const vx=((f?.vx??b.vx??0)-p.vx)/m,vz=((f?.vy??b.vy??0)-p.vy)/m;
          a=intercept(s,p,prior,x,z,vx,vz,receiver);
        }
      }
      if(a)a.relax=0;
      else if(prior){
        a=prior;
        if(a.mode==='kick'&&a.age<.369||a.mode==='trap'&&a.age<.339){
          if(a.mode==='trap'&&s.owner===p){a.x=x;a.z=z;a.height=height}
        }else a.relax+=dt;
        if(a.relax>.185||a.mode==='kick'&&a.age>=.369||a.mode==='trap'&&a.age>=.339){
          run.delete(p);p.ground=null;a=null;
        }
      }
      if(a)animate(s,p,a,dt);
      if(live&&(s.owner===p||p.recover>0||guides.has(p)))guide(s,p,a,dt);
    }
  }
  // A replay samples only the short action tracks. Preserve angular
  // continuity when the incoming pass crosses the ±pi seam.
  const angles=new Set(['face','chest','pelvis','look','bearing']);
  function between(a,b,t){
    if(!a||!b||!t)return a;
    const q={};
    for(const k in a)q[k]=k==='side'?a[k]:angles.has(k)?yaw(a[k],b[k],t):mix(a[k],b[k],t);
    return q;
  }
  function avoid(ops,start,direction,length,away,root,room,weight,rise){
    if(!weight)return direction;
    const {dot,plus,scale,unit,sub,UP}=ops;
    const inward=-dot(direction,away);
    const space=clamp((room+dot(sub(start,root),away))/length,-.25,1);
    if(inward<=space)return direction;
    const angle=mix(inward,space,weight);
    const side=plus(direction,away,inward);
    const tangent=unit(plus(side,UP,rise*.52*ease((inward-.69)/.31)));
    return plus(scale(tangent,sqrt(max(0,1-angle*angle))),away,-angle);
  }
  function pose(p,gesture,b,ops){
    const {v,frame,unit,plus,scale,sub,dot,dir,at,blend,solve,UP}=ops;
    const q=p.ground,w=q.w*(1-ease((gesture.goalAge||0)/.22));
    if(!w)return;
    const root=b.root,sz=b.stature,front=dir(q.face),side=frame(root,UP,front).r;
    const space=hypot(q.rx,q.rz)||1,away=v(-q.rx/space,0,-q.rz/space);
    const crowd=q.crowd*w;
    const aim=dir(q.bearing),brace=side;
    const pelvis=frame(root,UP,unit(blend(b.pelvis.f,dir(q.pelvis),w),front));
    const target=plus(plus(root,aim,q.reach),brace,-q.side*(.052+.047*q.kick)+q.cut*.085);
    target.y=.906*sz-q.dip;
    let hip=plus(blend(b.hip,target,w),away,.116*crowd);
    // The anchor can remain at the same stud throughout the entire
    // transfer. Move the pelvis before asking the calf to grow.
    for(let i=0;i<2;i++){
      const leg=b.legs[i],sign=leg.side;
      leg.socket=blend(leg.socket,scale(pelvis.r,.088*sign*b.bulk),w);
    }
    for(let i=0;i<4;i++){
      const l=b.legs[i%2],d=sub(plus(hip,l.socket),l.ankle);
      const h=hypot(d.x,d.z),offset=max(0,h-.645*sz)/max(.001,h);
      hip.x-=d.x*offset;hip.z-=d.z*offset;
    }
    for(const l of b.legs){
      const d=sub(plus(hip,l.socket),l.ankle);
      const limit=.886*sz;
      hip.y-=max(0,d.y-sqrt(max(.17,limit*limit-d.x*d.x-d.z*d.z)));
    }
    const lean=plus(plus(plus(UP,front,q.lean),side,q.bank),away,.21*q.crowd);
    const spine=unit(blend(b.chest.u,unit(lean),w));
    const chest=frame(hip,spine,unit(blend(b.chest.f,dir(q.chest),w),front));
    const lengthBack=mix(b.length,.566*sz,w);
    const neck=plus(hip,spine,lengthBack);
    const gaze=dir(q.look);
    const look=unit(blend(b.head.f,plus(scale(gaze,cos(q.pitch)),UP,-sin(q.pitch)),w),front);
    const headUp=unit(blend(b.head.u,plus(scale(UP,cos(q.pitch)),gaze,sin(q.pitch)),w));
    const skull=plus(plus(neck,headUp,.163*sz),look,.033);
    b.hip=hip;b.neck=neck;b.chest=chest;b.pelvis=pelvis;b.length=lengthBack;
    b.head=frame(skull,headUp,look);
    for(let i=0;i<2;i++){
      const l=b.legs[i],sign=l.side,hit=sign===q.side;
      const pivot=plus(hip,l.socket);
      const yaw=atan2(pelvis.f.z,pelvis.f.x);
      const open=clamp(turn(yaw,l.heading),-1.09,1.09);
      const spread=dir(yaw+sign*(.16+.17*q.stretch)+.43*open);
      const along=unit(sub(l.ankle,pivot));
      const pole=plus(spread,sub(along,UP),-dot(along,spread)/max(.04,1-along.y));
      const previous=unit(sub(l.knee,blend(l.hip,l.ankle,.512)),front);
      const bend=blend(previous,pole,w);
      l.hip=pivot;l.knee=solve(pivot,l.ankle,bend,.447*sz,.428*sz);
      // Keep each patella on its own side of the pelvis during a pivot.
      const spreadKnee=clamp(.104-sign*dot(sub(l.knee,hip),pelvis.r),0,.18);
      if(spreadKnee)l.knee=solve(pivot,l.ankle,plus(bend,pelvis.r,sign*w*spreadKnee*6),.447*sz,.428*sz);
      const arm=b.arms[i];
      const shoulder=at(chest,.191*sign*b.bulk,lengthBack-.066,.002);
      const swing=hit?-.34+.78*q.arm-.55*q.stretch:.39-.82*q.arm+.275*q.stretch;
      const lift=hit?.46+.24*q.arm:.68-.29*q.arm;
      const guard=lift+(hit?.62:.36)*q.stretch+.38*q.recoil-.27*sign*q.cut;
      const elbowAngle=swing+.89+.19*q.recoil-.22*q.stretch;
      const upper=unit(plus(plus(scale(side,sign*guard),front,sin(swing)),UP,-cos(swing)+guard*.46));
      const fore=unit(plus(plus(scale(side,sign*(.24+.37*guard)),front,sin(elbowAngle)),UP,-cos(elbowAngle)+guard*.24));
      const oldUpper=unit(sub(arm.elbow,arm.shoulder)),oldFore=unit(sub(arm.wrist,arm.elbow));
      const first=avoid(ops,shoulder,unit(blend(oldUpper,upper,w)),.303*sz,away,root,space-.395,crowd,-1);
      const elbow=plus(shoulder,first,.303*sz);
      const second=avoid(ops,elbow,unit(blend(oldFore,fore,w)),.267*sz+.077,away,root,space-.408,crowd,1);
      arm.shoulder=shoulder;arm.elbow=elbow;
      arm.wrist=plus(elbow,second,.267*sz);arm.hand=plus(arm.wrist,second,.077);
    }
  }
  return {update,release,reset,between,pose};
})();
