// PITCH NOTE. Visual preparation for a high cross, contact and recovery.
// All distances here are metres. The live ball, player velocities and
// referee stay under control of the XI simulation.
window.AerialMotion=(()=>{
  'use strict';
  const {PI,abs,cos,sin,sqrt,max,min,hypot,atan2}=Math;
  const g=window.PitchScale,m=g.unit,r=g.ball/m;
  const clamp=(x,a=0,b=1)=>min(b,max(a,x));
  const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
  const mix=(a,b,t)=>a+(b-a)*t;
  const turn=(a,b)=>atan2(sin(b-a),cos(b-a));
  const yaw=(a,b,t)=>a+turn(a,b)*t;
  const games=new WeakMap();
  // Intersect a short tangent to the predicted arc with rounded upper
  // and lower limits of the reach. This estimate only guides poses.
  function reach(x,z,y,vx,vz,vy,radius,lo,hi,cap){
    const speed=vx*vx+vz*vz,dot=x*vx+z*vz,d2=x*x+z*z-radius*radius;
    const disc=dot*dot-speed*d2;
    if(disc<0||speed<.5)return Infinity;
    const entry=(-dot-sqrt(disc))/speed,h=y+entry*vy;
    if(h>=lo&&h<=hi)return entry;
    const k=radius/cap,dy=(y-(h<lo?lo:hi))*k,v=vy*k;
    const a=speed+v*v,b=dot+dy*v,c=d2+dy*dy;
    const q=b*b-a*c;
    return q<0?Infinity:(-b-sqrt(q))/a;
  }
  function estimate(s,p,f,fall,land,plan){
    const b=s.ball,receiver=p===f.receiver;
    if(p.gk||p===f.from||p.tackle||p.recover>0||p.kick||p.throwIn)return false;
    const vx=f.vx-p.vx,vz=f.vy-p.vy,d2=vx*vx+vz*vz;
    const horizon=2.1+.29*sqrt(d2)/m;
    if(abs(p.x-land.x)>horizon*m||abs(p.y-land.y)>horizon*m)return false;
    let t=clamp(((p.x-b.x)*vx+(p.y-b.y)*vz)/max(1,d2),0,fall);
    const q=window.BallPhysics.sample(b,f,t);
    const x=(q.x-p.x-p.vx*t)/m,z=(q.y-p.y-p.vy*t)/m;
    const u=(q.vx-p.vx)/m,v=(q.vy-p.vy)/m,w=q.vz/m;
    const y=q.z/m+r;
    // Match the moving collision volume if the XI simulation has
    // committed to a jump. Never write to that trajectory.
    const jump=p.leap;
    let lift=0,rise=0;
    if(jump){
      const age=clamp(jump.time+t,0,jump.duration);
      lift=4*jump.peak*age*(jump.duration-age)/(jump.duration*jump.duration);
      if(lift)rise=4*jump.peak*(jump.duration-2*age)/(jump.duration*jump.duration);
    }
    const head=reach(x,z,y-lift,u,v,w-rise,.30+r,1.39,1.55,.23+r);
    const trunk=reach(x,z,y-lift,u,v,w-rise,.47+r,.38,1.06,.29+r);
    let dt=min(head,trunk),touch=Number.isFinite(dt);
    const speed=max(1,hypot(u,v));
    const cross=abs(x*v-z*u)/speed;
    if(!touch){
      if(!jump&&(cross>1.02||p.team===f.from.team&&!receiver))return false;
      dt=-(x*u+z*v)/(speed*speed)-.13/speed;
    }
    const height=y-r+dt*(w-4.905*dt);
    t+=dt;
    if(t<-.02||t>.46||height<.43||height>2.44)return false;
    plan.time=-t;plan.height=height;
    plan.x=x+u*dt;plan.z=z+v*dt;
    plan.attack=touch?1:0;
    plan.turn=v<0?-1:1;
    plan.head=height>1.22?1:0;
    // An almost vertical contact can be just behind the player's origin.
    // Face the incoming flight instead of turning away under the ball.
    const lead=plan.head?max(0,.28+(plan.x*u+plan.z*v)/speed)/speed:0;
    plan.near=atan2(plan.z-v*lead,plan.x-u*lead);
    return true;
  }
  function open(p,plan){
    const x=(p.x-500)/m,z=(p.y-g.mid)/m;
    const home=p.team?-1:1;
    const near=plan.near;
    const aim=yaw(near,atan2(-z,home*max(4,52.5-home*x)),1);
    const side=sin(near-aim)<0?-1:1;
    const a={...plan,aim,finish:aim,side,age:0,look:near,pitch:0,shot:0,trap:0,miss:0,delay:0,
      lift:0,half:0,phase:0,sx:x,sz:z,stance:aim,align:near,anchor:0,rx:0,rz:0,crowd:0};
    p.air=a;
    return a;
  }
  function target(p,plan,active,dt){
    let a=p.air;
    if(!a){
      a=open(p,plan);
      active.add(p);
    }else{
      a.time=mix(a.time+dt,plan.time,.61);
      const k=ease((a.time+.4)/.41);
      a.x=mix(a.x,plan.x,.26+.54*k);a.z=mix(a.z,plan.z,.26+.54*k);
      a.height=mix(a.height,plan.height,.33+.57*k);
      a.near=yaw(a.near,plan.near,.35);
      if(a.time<-.17){
        a.head=plan.head;
        if(a.age<.064)a.side=sin(a.near-a.aim)<0?-1:1;
      }
    }
    return a;
  }
  function touch(a,p,s){
    const shot=p.kick>.95&&p.strike;
    const trap=s.owner===p&&p.trap>.95;
    if(!shot&&!trap)return;
    const h=shot?shot.height:p.touchZ/m;
    if(h<.24)return;
    a.time=shot?(1-p.kick)*.25:0;
    a.x=shot?shot.x:p.touchX/m;
    a.z=shot?shot.y:p.touchY/m;
    a.height=h;a.head=(shot&&typeof shot.head==='boolean'?shot.head:h>1.22)?1:0;a.attack=1;
    a.shot=shot?1:0;a.trap=trap?1:0;
    if(shot)a.finish=yaw(a.aim,atan2(p.dy,p.dx),1);
    if(!a.head)a.near=yaw(a.near,atan2(a.z,a.x),1);
  }
  function track(s,p,a,dt){
    const b=s.ball,x=(p.x-500)/m,z=(p.y-g.mid)/m;
    const dx=(b.x-p.x)/m,dz=(b.y-p.y)/m;
    a.look+=clamp(.42*turn(a.look,atan2(dz,dx)),-12*dt,12*dt);
    a.pitch=mix(a.pitch,clamp(atan2(b.z/m+r-1.61,hypot(dx,dz)),-.69,.57),.44);
    a.age+=dt;
    // Keep a common turning direction as the player resumes the run.
    // Chest and pelvis must stay on the same side of the ±π seam.
    const heading=p.plantWeight?p.plantHeading:atan2(p.dy,p.dx);
    const reference=a.time>=0&&a.time<.21?mix(a.near,a.finish,.76*a.attack):a.align;
    a.align=yaw(reference,heading,1);
    if(p.leap){
      a.half=p.leap.duration*.5;
      a.lift=p.leap.z;
      a.phase=p.leap.time-a.half;
    }else if(a.half){
      a.lift=0;a.phase+=dt;
    }
    if(a.time<-.31||!a.anchor){
      const angle=mix(a.near,a.aim,.44);
      const lead=clamp(-a.time-.056,0,.16);
      a.sx=x+.171*a.side*sin(angle)+p.vx/m*lead;
      a.sz=z-.171*a.side*cos(angle)+p.vy/m*lead;
      a.stance=angle-.14*a.side;
      a.anchor=1;
    }
    let rival,d=1.32;
    for(const q of s.players){
      if(q.team===p.team)continue;
      const gap=hypot(q.x-p.x,q.y-p.y)/m;
      if(gap<d){d=gap;rival=q}
    }
    if(rival){a.rx=(rival.x-p.x)/m;a.rz=(rival.y-p.y)/m}
    a.crowd+=clamp(1-ease((d-.6)/.67)-a.crowd,-dt*11,dt*14);
  }
  function update(s,dt){
    if(!s.eleven||!window.PlayerRig?.initialized)return;
    let game=games.get(s);
    const live=s.phase==='play'&&!s.setPiece&&!s.kickoffTaker;
    const f=live&&s.flight;
    const cross=f?.loft&&f.kind==='pass'&&!f.bounces&&f.vz<0&&s.ball.z>.15*m;
    if(!cross&&!game?.active.size)return;
    if(!game){game={active:new Set(),plan:{}};games.set(s,game)}
    const {active,plan}=game;
    let forecast=false,winner;
    if(cross){
      const vz=f.vz/m;
      const fall=(vz+sqrt(vz*vz+19.62*s.ball.z/m))/9.81;
      if(fall<.74){
        const land=window.BallPhysics.sample(s.ball,f,fall);
        forecast=true;
        for(const p of s.players){
          if(estimate(s,p,f,fall,land,plan)){
            const a=target(p,plan,active,dt);
            if(plan.attack&&(!winner||winner.time<a.time))winner=a;
            a.seen=1+plan.attack;
          }
        }
      }
    }
    for(const p of active){
      const a=p.air;
      if(!a||!live&&s.phase!=='goal'||p.gk||p.tackle||p.recover>0||p.throwIn||a.time-a.delay>.496||a.miss>.19){
        p.air=null;active.delete(p);continue;
      }
      if(a.seen){
        const duel=a.seen===2&&a.head&&winner?.head;
        const challenge=duel?.57*(1-ease(abs(a.time-winner.time)/.037)):0;
        a.attack+=clamp((a===winner?1:challenge)-a.attack,-dt*12,dt*12);
      }else{
        a.time+=dt;
        if(!a.shot&&!a.trap)touch(a,p,s);
        if(a.trap&&!a.delay&&a.time<.21&&p.kick>.92&&p.strike){
          a.delay=max(.001,a.time-(1-p.kick)*.25);
          a.finish=yaw(a.aim,atan2(p.dy,p.dx),1);
          a.tx=p.strike.x;a.tz=p.strike.y;a.th=p.strike.height;
        }
        if(!a.shot&&!a.trap&&a.time<-.05&&!forecast&&!a.half)a.miss+=dt;
        else if(a.miss)a.miss+=dt;
      }
      a.seen=0;
      track(s,p,a,dt);
    }
  }
  function between(a,b,t){
    if(!a||!b||!t)return a;
    const c={...a};
    for(const k of ['time','height','x','z','age','attack','pitch','rx','rz','crowd','sx','sz','miss','phase','lift'])c[k]=mix(a[k],b[k],t);
    for(const k of ['aim','finish','near','stance','look','align'])c[k]=yaw(a[k],b[k],t);
    return c;
  }
  // Keep the elbow and palm on this side of the other player's chest.
  // Rotate the limb about the shoulder, preserving the upper-arm length.
  function reserve(ops,point,root,direction,away,space,length,amount,up){
    if(!amount)return direction;
    const {plus,sub,scale,unit,dot,UP}=ops;
    const approach=-dot(direction,away);
    const free=clamp((space-.342+dot(sub(point,root),away))/length,-.17,1);
    if(approach<=free)return direction;
    const turn=mix(approach,free,amount);
    const side=plus(direction,away,approach);
    const tangent=unit(plus(side,UP,up*.43*ease((approach-.8)/.2)));
    return plus(scale(tangent,sqrt(max(0,1-turn*turn))),away,-turn);
  }
  function pose(p,gesture,b,ops){
    const {v,frame,unit,plus,scale,sub,dot,dir,at,blend,solve,UP}=ops;
    const a=p.air,t=a.time;
    const active=1-ease(max(a.miss/.19,(gesture.reaction||0)/.4));
    const w=active*ease(a.age/.166)*ease((t+.436)/.19)*(1-ease((t-a.delay-.26)/.236));
    if(w<.0001)return;
    // The idle breath is based on display time. Use anatomical lengths
    // during contact so a paused replay and the live pose agree.
    const root=b.root,sz=b.stature,armLength=.303*sz,foreLength=.267*sz;
    b.length=mix(b.length,.566*sz,w);
    const side=a.side,header=a.head,hit=a.attack,volley=hit*(1-header);
    // A second command can arrive while the first touch is settling.
    // Keep the same standing leg and start the follow-through at release.
    const late=!a.delay&&a.trap&&t<.21&&p.kick&&p.strike;
    const shot=a.shot||a.delay||late;
    const u=late?(1-p.kick)*.25:t-a.delay;
    const release=late?atan2(p.dy,p.dx):a.finish;
    const attack=shot?ease(u/.096):0;
    const load=ease((t+.31)/.20),strike=ease((t+.165)/.21),follow=ease((t+.006)/.12);
    const land=ease((t-.091)/.192);
    const impact=load*(1-land),shoulder=sin(PI*ease((t+.27)/.45));
    const arc=a.aim-a.near+turn(a.aim,release)*attack;
    const angle=a.near+arc*(header?.14+.54*follow*hit:(.24+.23*strike+.34*follow)*hit);
    const waist=angle-side*volley*(.13-.38*strike+.25*land);
    const torso=angle+side*(.13-.39*strike+.26*land)*volley;
    const face=a.near+arc*header*hit*.36;
    const inwards=dir(face),axes=frame(root,UP,dir(angle));
    const around=axes.r,space=hypot(a.rx,a.rz)||1;
    const away=v(-a.rx/space,0,-a.rz/space);
    const guard=a.crowd*(.065+.044*(1-hit));
    // Project the forehead onto the incoming sphere. A low header folds
    // the trunk. For a higher ball the legs load and lift the whole body.
    const forehead=r+.111,depth=a.x*inwards.x+a.z*inwards.z;
    const elevation=.38+.118*ease((.26-depth)/.29);
    const rise=header?clamp(a.height+r-forehead*sin(elevation)-1.63*sz,-.255,.475):0;
    const height=a.half?4.905*a.half*a.half:header?max(0,rise)+(1-hit)*.055:0;
    const half=a.half||(height?sqrt(2*height/9.81):0);
    const phase=a.half?a.phase:t;
    const jump=a.half?a.lift:max(0,height-4.905*t*t);
    const flying=height?ease(jump/.085):0;
    const before=header?half:.086;
    const dip=.102*(1-ease(abs(phase+before+.064)/.106))+.104*(1-ease(abs(phase-(half||.161)-.06)/.111));
    const bow=min(0,rise)*impact;
    const weight=.906*sz+jump+bow-dip-.047*volley*impact-.07*(1-hit)*impact;
    let hip=plus(plus(root,inwards,(.038-volley*.081)*impact),away,guard);
    hip.y=weight;
    const lock=header*hit*(1-ease(abs(t)/.16));
    const wind=header*hit*sin(PI*ease((t+.254)/.248));
    const snap=header*hit*sin(PI*ease(t/.216));
    const drive=(header?-.18+.52*strike-.18*wind+.19*snap:-.24*volley+.105*follow+.11*(1-hit))*impact;
    const lean=mix(drive,clamp((depth-.254)/b.length,-.32,.32),lock);
    const brace=plus(UP,away,-.112*header*(1-.68*hit)*a.crowd*impact);
    let spine=unit(plus(plus(brace,inwards,lean),around,-side*.14*volley*impact));
    if(header){
      const h=a.height+r-forehead*sin(elevation)-.164*sz;
      const target=plus(v(root.x+a.x,h,root.z+a.z),inwards,-forehead*cos(elevation)-.026);
      const base=plus(target,spine,-b.length);
      hip=blend(hip,base,lock);
    }
    hip=blend(b.hip,hip,w);
    spine=unit(blend(b.chest.u,spine,w));
    const neck=plus(hip,spine,b.length);
    const oldYaw=yaw(a.align,atan2(b.chest.f.z,b.chest.f.x),1);
    const oldWaist=yaw(a.align,atan2(b.pelvis.f.z,b.pelvis.f.x),1);
    const bodyYaw=mix(oldYaw,torso,w);
    const pelvisYaw=mix(oldWaist,waist,w);
    const previous=b.chest,chest=frame(hip,spine,dir(bodyYaw));
    const sockets=frame(root,UP,dir(pelvisYaw));
    const eyes=angle+clamp(a.look-angle,-1.29,1.29);
    const nod=header*hit*(1-ease(abs(t)/.10));
    const gaze=yaw(eyes,face,nod);
    const nodPitch=mix(mix(a.pitch,elevation-.268,nod),-.29,.84*snap);
    const pitch=mix(Math.asin(clamp(b.head.f.y,-1,1)),nodPitch,w);
    const view=bodyYaw+mix(turn(oldYaw,atan2(b.head.f.z,b.head.f.x)),turn(torso,gaze),w);
    const nose=v(cos(view)*cos(pitch),sin(pitch),sin(view)*cos(pitch));
    const up=unit(plus(UP,nose,-nose.y));
    const offset=plus(scale(UP,.164*sz),dir(gaze),.026);
    const skull=plus(neck,blend(sub(b.head.o,b.neck),offset,w));
    b.head=frame(skull,up,nose);b.hip=hip;b.neck=neck;b.chest=chest;b.pelvis=sockets;
    for(let i=0;i<2;i++){
      const sign=i?1:-1,hitting=sign===side;
      const leg=b.legs[i],socket=at(sockets,.088*sign*b.bulk,0,0);
      const pivot=plus(hip,sub(socket,root));
      const gather=ease(a.age/(hitting?.17:.082))*ease((t+(hitting?.322:.399))/(hitting?.14:.091));
      const releaseAt=max(.255,half+.008)+(hitting?0:.105);
      let step=(header?1:hit)*active*gather*(1-ease((u-releaseAt)/.108));
      let tilt=-flying*(hitting?.48:.29),footYaw=angle+.14*sign;
      const flight=jump+flying*(hitting?.193:.052);
      let ankle=at(axes,sign*(.16+.068*(1-hit)),.081+flight,hitting?-.102-.235*flying:.066);
      if(!hitting){
        const fixed=v(a.sx,ankle.y,a.sz);
        const forced=ease((hypot(a.sx-root.x,a.sz-root.z)-.28)/.23);
        const hold=(1-forced)*(1-flying);
        const shift=shot?ease((u-.252)/.124):1;
        step*=1-forced*(1-flying)*shift;
        footYaw=yaw(footYaw,a.stance,hold);
        ankle=blend(ankle,fixed,hold);
      }else if(volley){
        // Draw the boot back, drive the instep through the true strike
        // point and brake before reaching a nearby marker.
        const sweep=ease((t+.198)/.198);
        const pull=sin(PI*ease((t+.314)/.298));
        const back=at(axes,side*(.18+.14*pull),.081+.227*pull,-.078-.19*pull);
        // The inside of the forefoot, angled across the line of flight,
        // makes contact just behind the centre of the ball.
        const aim=yaw(a.aim,release,late||a.delay?attack:1);
        const out=dir(aim),open=aim+side*.79,instep=dir(open);
        const h=late?late.height:a.th??a.height;
        const point=v(root.x+(late?late.x:a.tx??a.x),.136+h,root.z+(late?late.y:a.tz??a.z));
        const target=plus(plus(point,out,-.168),instep,-.105);
        const finish=at(axes,side*(.10+.17*a.crowd),.081+.67*h,.612-.24*a.crowd);
        const track=shot?1-(1-clamp(u/.14))**2:a.trap?0:ease(t/.13);
        let drive=blend(target,finish,track);
        if(!shot&&a.trap&&gesture.ball){
          const ball=gesture.ball;
          const held=v((ball.x-500)/m,.136+ball.z/m,(ball.y-g.mid)/m);
          drive=blend(target,plus(plus(held,out,-.168),instep,-.105),ease(t/.054));
        }
        const down=at(axes,side*.15,.081,.117);
        const drop=!shot&&a.trap&&gesture.ball?ease((u-.175)/.108):ease((u-.091)/.192);
        drive=blend(drive,down,drop);
        let next=blend(back,drive,sweep);
        next=plus(next,around,side*.133*sin(PI*sweep));
        if(t<0)next=plus(next,inwards,-.062*sweep*ease(-t/.028));
        if(!shot&&a.trap&&gesture.ball){
          // Withdraw behind the ball as it settles onto the grass.
          next=plus(next,instep,-.158*sin(PI*sqrt(drop)));
        }
        const guardPoint=hypot(next.x-root.x-a.rx,next.z-root.z-a.rz);
        next=plus(next,away,.35*ease((.46-guardPoint)/.32)*a.crowd*follow);
        ankle=blend(ankle,next,volley);
        tilt=volley*(-.46*pull+(.086+.153*track)*sweep*(1-drop));
        footYaw=yaw(footYaw,open,volley*load*(1-drop));
      }
      if(flying)ankle=plus(ankle,away,.063*a.crowd*flying);
      const original=unit(sub(leg.knee,blend(leg.hip,leg.ankle,.512)));
      leg.ankle=blend(leg.ankle,ankle,step);
      leg.tilt=mix(leg.tilt,tilt,step);
      leg.heading=mix(yaw(a.align,leg.heading,1),footYaw,step);
      const pitch=leg.tilt,aim=dir(leg.heading);
      const lift=.081*cos(pitch)+(pitch<0?-.183:.073)*sin(pitch);
      leg.ankle.y=max(leg.ankle.y,lift+.227*step*(1-step));
      if(hitting&&!jump){
        const settle=ease((t+.436)/.037)*(1-ease((t+.316)/.06))*ease(a.age/.044);
        leg.ankle.y=mix(leg.ankle.y,lift,settle);
      }
      // Transport the normal standing pole to each new hip–ankle axis.
      // A raised instep leads with the knee instead of folding backwards.
      const along=unit(sub(leg.ankle,pivot));
      // Both challengers open their stance on opposite sides of the
      // same incoming line. This keeps the inside knees from crossing.
      const spreadKnee=atan2(sign*(.18+.19*impact),1);
      const start=dir(pelvisYaw+spreadKnee);
      const pressure=header*a.crowd*w*ease((.12-dot(start,away))/.91);
      const pole=dir(pelvisYaw+spreadKnee+a.turn*.62*pressure);
      const forward=plus(pole,sub(along,UP),-dot(along,pole)/max(.04,1-along.y));
      const raised=hitting?.89*volley*ease((leg.ankle.y-.28)/.5):0;
      const bend=blend(original,plus(forward,UP,raised),ease(w/.41));
      leg.hip=pivot;
      leg.knee=solve(pivot,leg.ankle,bend,.447*sz,.428*sz);
      leg.boot=frame(leg.ankle,plus(scale(UP,cos(pitch)),aim,-sin(pitch)),aim);
      leg.toe=at(leg.boot,0,-.045,.181);
      const arm=b.arms[i];
      const joint=at(chest,.191*sign*b.bulk,b.length-.066,.002);
      const shield=a.crowd*ease((.39-dot(away,chest.r)*sign)/.84)*(.22+.78*impact);
      const airborne=header*ease(height/.17)*(1-ease((abs(phase)-.08)/.17));
      const spread=.42+.41*shoulder+.21*airborne;
      const counter=sign*side*(.37-.85*strike)*(1-land);
      const defend=header*(1-hit)*impact;
      const upper=unit(sub(at(chest,sign*spread*(1-.63*shield),
        -.71+.56*shoulder+.19*airborne-.44*shield-.22*defend-.22*snap,-.19+counter-.35*shield-.35*snap),hip));
      const lower=unit(sub(at(chest,sign*(.23+.28*shoulder-.4*shield),
        -.38+.37*impact+.27*airborne+.69*shield-.64*defend*shield,.58+counter*.53-.14*shield+.19*defend),hip));
      const oldUpper=sub(arm.elbow,arm.shoulder),oldLower=sub(arm.wrist,arm.elbow);
      const delta=unit(sub(at(chest,dot(oldUpper,previous.r),dot(oldUpper,previous.u),dot(oldUpper,previous.f)),hip));
      const wristDirection=unit(sub(at(chest,dot(oldLower,previous.r),dot(oldLower,previous.u),dot(oldLower,previous.f)),hip));
      arm.shoulder=joint;
      const edge=w*ease((1.12-space)/.4);
      const outside=reserve(ops,joint,root,unit(blend(delta,upper,w)),away,space,armLength+.106,edge,-1);
      arm.elbow=plus(joint,outside,armLength);
      const direction=reserve(ops,arm.elbow,root,unit(blend(wristDirection,lower,w)),away,space,foreLength+.077,edge,1);
      arm.wrist=plus(arm.elbow,direction,foreLength);
      arm.hand=plus(arm.wrist,direction,.077);
    }
  }
  return {update,between,pose};
})();
