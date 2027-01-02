// Optional XI animation track, updated after a resolved simulation step.
// Speeds and contact points are measured in metres in the pitch plane.
// No changes to control input, p.step, collisions or ball trajectories.
window.Footwork=(()=>{
  'use strict';
  const states=new WeakMap(),{PI,sin,cos,atan2,min,max,abs,hypot,floor}=Math;
  const clamp=(n,a=0,b=1)=>min(b,max(a,n));
  const ease=n=>{n=clamp(n);return n*n*(3-2*n)};
  const mix=(a,b,q)=>a+(b-a)*q;
  const delta=(a,b)=>atan2(sin(b-a),cos(b-a));
  // Canvas-only clients never create an XI mesh batch.
  const enabled=s=>s.eleven&&window.PlayerRig?.initialized&&window.FootballerMotion;
  // The players continue running after the ball crosses the line.
  // Keep tracking the actual run-out until the celebration takes over.
  const live=s=>s.phase==='play'&&!s.setPiece&&!s.kickoffTaker||s.phase==='goal'&&s.phaseTime<.34;
  // Dimensions shared with player-rig.js. The pivot is the front of the
  // sole, 183 mm in front of and 81 mm below the ankle in boot space.
  const M=1.78/67,tip=.183,turf=.0085,delay=.046;
  function reset(p){
    if(states.delete(p))p.plantWeight=0;
  }
  function marking(s,p,speed){
    if(s.phase==='goal'||(s.owner?.team??s.flight?.from?.team)!==1-p.team)return 0;
    const range=hypot(p.x-s.ball.x,p.y-s.ball.y)/window.PitchScale.unit;
    return ease((25-range)/14)*(1-ease((speed-.37)/.41));
  }
  function heading(p,watch,mark){
    const yaw=atan2(p.dy||0,p.dx||(!p.dy?p.team?-1:1:0));
    return mark?window.FootballerMotion.markHeading(yaw,watch,mark,(p.num+p.team*19)%2?1:-1):yaw;
  }
  function place(x,z,yaw,side,num,mark,foot){
    const stagger=(num%5-2)*.5;
    const wide=side*(5.5+stagger*.51+3.25*mark)*M;
    const depth=-side*cos(yaw)*(4.5+1.4*stagger)*M;
    const angle=yaw+side*(.145+.14*mark);
    foot.x=x+depth*cos(yaw)-wide*sin(yaw)+tip*cos(angle);
    foot.z=z+depth*sin(yaw)+wide*cos(yaw)+tip*sin(angle);
    foot.yaw=angle;foot.lift=0;foot.roll=0;foot.swing=false;
  }
  // A resting player keeps the ball-side instep where firstTouch left it.
  function stance(p,x,z,face,mark,ball,left,right){
    place(x,z,face,-1,p.num,mark,left);
    place(x,z,face,1,p.num,mark,right);
    if(ball){
      const g=window.PitchScale,unit=g.bodyScale,height=((ball.z||0)+g.ball)/unit;
      const dx=cos(face),dz=sin(face);
      const intake=window.FootballerMotion.firstTouch(p,{ball,depth:1,skew:0},dx,dz,
        (ball.x-p.x)/unit,(ball.y-p.y)/unit-height,height,g.ball/unit,p.trap||0,p.speed||0);
      if(intake){
        const f=intake.side<0?left:right;
        const a=face+atan2(intake.toeS,intake.toeF);
        f.x=mix(f.x,x+(dx*intake.forward-dz*intake.across)*M+tip*cos(a),intake.extend);
        f.z=mix(f.z,z+(dz*intake.forward+dx*intake.across)*M+tip*sin(a),intake.extend);
        f.yaw+=delta(f.yaw,a)*intake.extend;
      }
    }
  }
  function start(p,x,z,face,mark,ball){
    const left={},right={};
    stance(p,x,z,face,mark,ball,left,right);
    const state={left,right,x,z,face,phase:p.step||0,travel:face,quiet:0,mark,carrying:!!ball,
      restLeft:{},restRight:{}};
    states.set(p,state);
    return state;
  }
  function publish(p,state,speed){
    const {x,z,left:l,right:r}=state;
    p.leftToeX=l.x-x;p.leftToeZ=l.z-z;p.leftLift=l.lift;p.leftRoll=l.roll;p.leftYaw=l.yaw;
    p.rightToeX=r.x-x;p.rightToeZ=r.z-z;p.rightLift=r.lift;p.rightRoll=r.roll;p.rightYaw=r.yaw;
    p.plantWeight=1;p.plantPhase=state.phase;p.plantSpeed=speed;
    p.plantHeading=state.face;p.plantMark=state.mark;
  }
  // Initialise before recording the first step. A new possession uses
  // the existing dribble phase so touches remain timed to the ball.
  function prepare(s){
    if(!enabled(s)||!live(s))return;
    const g=window.PitchScale,m=g.unit;
    for(const p of s.players){
      if(p.gk||states.has(p))continue;
      const x=(p.x-500)/m,z=(p.y-g.mid)/m,mark=marking(s,p,0);
      const watch=atan2(s.ball.y-p.y,s.ball.x-p.x);
      publish(p,start(p,x,z,heading(p,watch,mark),mark,s.owner===p?s.ball:null),0);
    }
  }
  function load(foot,wave,cycle){
    foot.swing=true;foot.fromX=foot.x;foot.fromZ=foot.z;foot.fromYaw=foot.yaw;
    foot.begin=wave;foot.length=max(.16,2-cycle);
    foot.fromRoll=foot.roll;foot.ended=floor(wave/2);foot.q=0;
  }
  function error(foot,target){
    return max(hypot(foot.x-target.x,foot.z-target.z),abs(delta(foot.yaw,target.yaw))*.29);
  }
  // At a stop, turn towards play with one adjustment at a time. Do not
  // lift the same foot repeatedly when it is already beside the ball.
  function settle(p,state,watch,ball){
    const {left,right,restLeft,restRight,phase}=state;
    const face=ball?state.face:watch;
    state.restHeading=face;
    stance(p,state.x,state.z,face,state.mark,ball,restLeft,restRight);
    if(left.swing||right.swing)return;
    const a=error(left,restLeft),b=error(right,restRight);
    if(max(a,b)<.224)return;
    const foot=a>b?left:right;
    const wave=phase/PI+.5+(a>b?0:1);
    load(foot,wave,wave%2);
    foot.stopping=true;foot.stopAt=0;
  }
  // Steer only the swinging foot around the other shoe on a reversal.
  // Keep the support point fixed, including the toe pivot at takeoff.
  function separate(foot,other,face,side,t){
    if(other.swing||t<.18||foot.lift>.18)return;
    const dx=foot.x-other.x-tip*(cos(foot.yaw)-cos(other.yaw));
    const dz=foot.z-other.z-tip*(sin(foot.yaw)-sin(other.yaw));
    const fx=cos(face),fz=sin(face),ahead=abs(dx*fx+dz*fz);
    if(ahead>.42)return;
    const sideways=side*(dz*fx-dx*fz);
    const width=(foot.stopping?.198:.174)*(1-ease((ahead-.212)/.208));
    const push=min(.32,max(0,width-sideways))*ease((t-.18)/.53)*(1-ease((foot.lift-.073)/.107));
    foot.x-=side*fz*push;foot.z+=side*fx*push;
  }
  // Aim at a future landing point along the actual direction of travel.
  // When carrying, the final approach closes on the edge of the ball.
  function swing(state,foot,side,t,wave,ball){
    const {x,z,dx,dz,face:heading,mark,walk,quick,speed,stride,stance}=state;
    const wide=.148+.085*mark-.069*walk+.086*quick;
    const lateral=side*wide;
    let yaw=heading+side*(.145-.094*walk+.14*mark);
    const split=side*quick*.095*abs(dz*cos(heading)-dx*sin(heading));
    const bodyX=-sin(heading)*lateral+cos(heading)*split;
    const bodyZ=cos(heading)*lateral+sin(heading)*split;
    const lead=clamp(.42*stride*stance,.12,.4);
    let targetX=x+bodyX+tip*cos(yaw)+dx*lead,targetZ=z+bodyZ+tip*sin(yaw)+dz*lead;
    if(ball&&speed>.02){
      const g=window.PitchScale,m=g.unit;
      const bx=(ball.x-500)/m,bz=(ball.y-g.mid)/m;
      const close=(1-ease((hypot(bx-x,bz-z)-.82)/.17))*ease(speed/.3);
      const sideGap=(bz-z)*cos(heading)-(bx-x)*sin(heading)-side*.089;
      yaw=mix(yaw,heading+clamp(sideGap/.294,-.54,.54),close);
      targetX=mix(targetX,bx-.111*cos(yaw),close);
      targetZ=mix(targetZ,bz-.111*sin(yaw),close);
    }
    const angle=foot.yaw+delta(foot.yaw,yaw);
    const u=ease(t);
    const distanceLeft=min((1-t)*foot.length,foot.begin+foot.length-wave);
    const forecast=(ball?max(0,distanceLeft):distanceLeft)*stride;
    foot.x=mix(foot.fromX,targetX+dx*forecast,u);
    foot.z=mix(foot.fromZ,targetZ+dz*forecast,u);
    foot.yaw=mix(foot.fromYaw,angle,u);
  }
  function rest(state,foot,side,t){
    const goal=side<0?state.restLeft:state.restRight;
    const restX=goal.x,restZ=goal.z;
    const angle=foot.yaw+delta(foot.yaw,goal.yaw);
    if(!foot.stopping){
      foot.stopping=true;
      foot.fromX=foot.x;foot.fromZ=foot.z;foot.fromYaw=foot.yaw;foot.stopAt=foot.q;
    }
    const f=ease((t-foot.stopAt)/max(.0001,1-foot.stopAt));
    foot.x=mix(foot.fromX,restX,f);foot.z=mix(foot.fromZ,restZ,f);foot.yaw=mix(foot.fromYaw,angle,f);
  }
  function advance(state,foot,other,side,ball,dt){
    const {x,z,dx,dz,face:heading,walk,quick,speed,stance,moving}=state;
    const wave=state.phase/PI+.5+(side>0?1:0),cycle=wave%2;
    const ax=foot.x-tip*cos(foot.yaw)-x,az=foot.z-tip*sin(foot.yaw)-z;
    const behind=dx*ax+dz*az<0;
    const reach=behind&&hypot(ax,az)>.552;
    const turn=floor(wave/2);
    if(!foot.swing&&moving&&(cycle>=stance&&foot.ended!==turn||reach)&&
      (state.carrying||speed>.4||!other.swing)){
      load(foot,wave,cycle);
    }
    if(!foot.swing){
      // The heel rolls up around this fixed point before toe-off.
      const roll=.75*ease((cycle/stance-.61)/.39)*walk*(1-.64*quick);
      foot.roll=moving?roll:max(0,foot.roll-dt*5.5);
      foot.lift=0;
      return;
    }
    // Shorten the swing if braking or the support leg is near full reach.
    let t=clamp((wave-foot.begin)/foot.length);
    const landing=foot.lift<turf&&foot.q>.65;
    const oldX=foot.x,oldZ=foot.z,oldYaw=foot.yaw;
    if(!state.carrying&&speed<.16&&hypot(ax,az)>.491)t=min(1,max(t,foot.q+dt*3.8));
    if(foot.stopping||state.quiet>delay)t=min(1,max(t,foot.q+dt/.167));
    t=max(foot.q,t);
    if(!state.carrying&&speed<.44&&foot.q>.30){
      const support=hypot(other.x-tip*cos(other.yaw)-x,other.z-tip*sin(other.yaw)-z);
      const hurry=other.swing?5.5:8.2*ease((support-.404)/.17);
      t=min(1,max(t,foot.q+dt*hurry));
    }
    if(foot.stopping||state.quiet>delay)rest(state,foot,side,t);
    else swing(state,foot,side,t,wave,ball);
    const arc=sin(PI*t);
    foot.roll=foot.fromRoll*(1-ease(t/.49))+.42*arc*(1-t)*walk;
    foot.lift=arc*((foot.stopping?.117:.073)+.37*speed)*(1.26-.64*t)*(1-quick*.53);
    if(!landing&&(!state.carrying||foot.stopping))separate(foot,other,foot.stopping?state.restHeading:heading,side,t);
    const distance=hypot(foot.x-oldX,foot.z-oldZ);
    const maxMove=dt*((foot.stopping?6.6:5.4)+11.6*speed);
    if(!landing&&t>.45)foot.lift=max(foot.lift,.043*ease(distance/.047)*ease((1-t)/.115));
    if(landing||t<.5&&foot.lift<turf){foot.x=oldX;foot.z=oldZ;foot.yaw=oldYaw}
    else if(distance>maxMove){
      foot.x=mix(oldX,foot.x,maxMove/distance);
      foot.z=mix(oldZ,foot.z,maxMove/distance);
    }
    const ankleX=foot.x-tip*cos(foot.yaw)-x,ankleZ=foot.z-tip*sin(foot.yaw)-z;
    const far=hypot(ankleX,ankleZ);
    if(far>.51)foot.lift=max(foot.lift,min(.20,(far-.51)*.69)*ease(t/.25)*ease((1-t)/.27));
    foot.q=t;
    if(t>=1){
      foot.swing=false;foot.lift=0;foot.roll=0;foot.stopping=false;
    }
  }
  function update(s,dt){
    if(!enabled(s))return;
    const g=window.PitchScale,m=g.unit;
    for(const p of s.players){
      if(p.gk)continue;
      if(!live(s)){
        if(p.plantWeight)reset(p);
        continue;
      }
      const x=(p.x-500)/m,z=(p.y-g.mid)/m;
      let state=states.get(p);
      const lastX=state?state.x:((p.ox??p.x)-500)/m,lastZ=state?state.z:((p.oy??p.y)-g.mid)/m;
      // Measure after collision resolution. A restart may teleport a player.
      const dist=hypot(x-lastX,z-lastZ);
      if(dist>.25){reset(p);continue}
      const pace=min(8.5,dist/dt),speed=clamp(pace/7.5);
      const watch=atan2(s.ball.y-p.y,s.ball.x-p.x),ball=s.owner===p?s.ball:null;
      const mark=marking(s,p,speed),face=heading(p,watch,mark);
      if(!state||ball&&!state.carrying)state=start(p,lastX,lastZ,face,mark,ball);
      state.carrying=!!ball;
      state.mark+=clamp(mark-state.mark,-dt*8,dt*8);
      state.face+=clamp(delta(state.face,face),-dt*11,dt*11);
      if(pace>.08)state.travel=atan2(z-lastZ,x-lastX);
      // For a sideways shuffle the chest stays open and each stride
      // travels less. Only the visual phase changes. Gameplay still uses
      // the original p.step, including the exact dribble contact frames.
      const quick=min(1,state.mark*1.65)*ease((.95-cos(state.face-state.travel))/.7);
      const scale=ball?1:.761+.239*ease(speed/.455);
      state.stride=(.72+1.28*speed)*scale/(1+quick);
      state.phase=ball?p.step:state.phase+PI*dist/state.stride;
      state.x=x;state.z=z;state.dx=cos(state.travel);state.dz=sin(state.travel);
      state.quick=quick;state.speed=speed;state.walk=ease(speed/.29);
      state.stance=1.08-.60*speed+.103*(1-ease(speed/.41));
      state.moving=dist>.00035;state.quiet=pace<.14?state.quiet+dt:0;
      if(state.quiet>delay)settle(p,state,watch,ball);
      advance(state,state.left,state.right,-1,ball,dt);
      advance(state,state.right,state.left,1,ball,dt);
      publish(p,state,speed);
    }
  }
  // Store one short animation track beside the replay. The offsets are
  // relative to the body, so even a boot near a corner retains 0.12 mm
  // precision. Angles wrap at pi and interpolate along the shorter arc.
  const span=14,unit=8192,angle=32767/PI;
  const pack=n=>Math.round(atan2(sin(n),cos(n))*angle);
  const arc=(a,b,t)=>a/angle+delta(a/angle,b/angle)*t;
  function record(s){
    if(!enabled(s))return;
    prepare(s);
    if(!live(s)&&!s.players.some(p=>p.plantWeight))return;
    const data=new Int16Array(s.players.length*span);
    for(let i=0;i<s.players.length;i++){
      const p=s.players[i],j=i*span;
      if(!p.plantWeight||p.gk){data[j]=-1;continue}
      data[j]=Math.round(32767*p.plantSpeed);
      data[j+1]=Math.round(32767*p.plantMark);
      data[j+2]=pack(p.plantPhase);data[j+3]=pack(p.plantHeading);
      data[j+4]=Math.round(unit*p.leftToeX);data[j+5]=Math.round(unit*p.leftToeZ);
      data[j+6]=Math.round(unit*p.leftLift);data[j+7]=Math.round(unit*p.leftRoll);data[j+8]=pack(p.leftYaw);
      data[j+9]=Math.round(unit*p.rightToeX);data[j+10]=Math.round(unit*p.rightToeZ);
      data[j+11]=Math.round(unit*p.rightLift);data[j+12]=Math.round(unit*p.rightRoll);data[j+13]=pack(p.rightYaw);
    }
    return data;
  }
  function replay(p,i,a,b,t,base){
    const A=a.feet,j=i*span;
    if(!A||A[j]<0||p.gk)return;
    const B=b.feet&&b.feet[j]>=0?b.feet:A;
    const m=window.PitchScale.unit;
    p.plantWeight=1;
    p.plantSpeed=mix(A[j],B[j],t)/32767;p.plantMark=mix(A[j+1],B[j+1],t)/32767;
    p.plantPhase=arc(A[j+2],B[j+2],t);p.plantHeading=arc(A[j+3],B[j+3],t);
    for(let side=0;side<2;side++){
      const k=j+4+side*5;
      const from=A[k+2]/unit,to=B[k+2]/unit,lift=mix(from,to,t);
      let u=t;
      // A 30 Hz sample can straddle touchdown. The toe stops translating
      // as it enters the turf while the player's centre keeps moving.
      if(from<turf&&to>turf)u=clamp((lift-turf)/(to-turf));
      if(to<turf&&from>turf)u=1-clamp((lift-turf)/(from-turf));
      const x=mix(A[k],B[k],u)/unit+(u-t)*(b.data[base]-a.data[base])/m;
      const z=mix(A[k+1],B[k+1],u)/unit+(u-t)*(b.data[base+1]-a.data[base+1])/m;
      const yaw=arc(A[k+4],B[k+4],u),roll=mix(A[k+3],B[k+3],t)/unit;
      if(side){
        p.rightToeX=x;p.rightToeZ=z;p.rightLift=lift;p.rightRoll=roll;p.rightYaw=yaw;
      }else{
        p.leftToeX=x;p.leftToeZ=z;p.leftLift=lift;p.leftRoll=roll;p.leftYaw=yaw;
      }
    }
  }
  return {reset,prepare,update,record,replay};
})();
