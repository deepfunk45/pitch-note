// Off-ball decisions use a mirrored x-axis: each team's own goal is at 85.
// Nothing in these functions moves the players or awards a tackle / catch.
window.FiveAI=(()=>{
  'use strict';
  const mid=344,pitch=window.PitchScale;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const local=(p,x)=>p.team?1000-x:x;
  // Use the same touchlines as BodyPhysics. The small pitch's margins
  // would otherwise leave a strip that a fullback cannot reach.
  const move=(p,x,y,speed)=>p.eleven?
    {x:local(p,clamp(x,pitch.left+2,pitch.right-2)),y:clamp(y,pitch.top+2,pitch.bottom-2),speed}:
    {x:local(p,clamp(x,100,900)),y:clamp(y,102,586),speed};
  const level=s=>clamp(s.level,0,2);
  // How well set was the keeper when the boot struck the ball? Sample
  // once, before the ball moves. No shot target, charge or velocity input.
  function sight(s,p){
    const b=s.ball,m=pitch.unit,gx=p.team?pitch.right:pitch.left;
    const depth=Math.abs(gx-b.x),range=Math.hypot(depth,b.y-mid)/m;
    // A point-blank finish leaves little time. From further out the
    // keeper already has time to set his feet during flight.
    const time=clamp((range-10)/4,0,1)*clamp((21-range)/3.6,0,1);
    const offset=Math.abs(p.y-mid-(b.y-mid)*Math.abs(p.x-gx)/Math.max(m,depth))/m;
    const balance=clamp(1-Math.hypot(p.vx,p.vy)/(4*m),0,1);
    const set=time*balance*clamp((1.8-offset)/1.35,0,1);
    if(!set)return 0;
    const dx=p.x-b.x,dy=p.y-b.y,d2=dx*dx+dy*dy;
    if(d2<m*m)return 0;
    let view=1;
    for(const team of s.teams)for(const q of team){
      if(q===p||q===s.owner)continue;
      const x=q.x-b.x,y=q.y-b.y,t=(x*dx+y*dy)/d2;
      if(t<=0||t>=1)continue;
      const gap=Math.hypot(x-t*dx,y-t*dy)/m;
      view=Math.min(view,clamp((gap-.45)/.55,0,1));
    }
    return view*set;
  }
  // After the strike, track how much of the moving ball a keeper can
  // see. A teammate crossing a low shot can hide it, a rising ball can
  // clear the same player. Stop once the keeper has a useful glimpse.
  function viewOfShot(s,f){
    if(!s.rivalBlock||s.kid||f.sight==null||f.restart||s.drill||f.elapsed>.35)return;
    const view=f.view??={seen:0,delay:0,at:0};
    const dt=f.elapsed-view.at;
    if(!(dt>0)||view.seen>=.05||view.delay>=.18)return;
    view.at=f.elapsed;
    const p=s.teams[1-f.from.team][0],b=s.ball,m=pitch.unit;
    const dx=(p.x-b.x)/m,dy=(p.y-b.y)/m,dd=dx*dx+dy*dy;
    if(dd<1)return;
    const z=(b.z+pitch.ball)/m;
    let hidden=0;
    for(const q of s.players){
      if(q===p||q===f.from)continue;
      const x=(q.x-b.x)/m,y=(q.y-b.y)/m,t=(x*dx+y*dy)/dd;
      if(t<=0||t>=1)continue;
      // Intersect the ray to eye height with the legs, torso or head.
      // Project the ball's radius to that same plane for partial cover.
      const h=z+(1.62-z)*t-(q.leap?.z||0);
      if(h<0||h>(q.tackle>0?.85:1.78))continue;
      const radius=h>1.55?.15:h>.72?.28:.19;
      const ball=(1-t)*pitch.ball/m,gap=Math.hypot(x-dx*t,y-dy*t);
      hidden=Math.max(hidden,clamp((radius+ball-gap)/(2*ball),0,1));
    }
    view.seen+=dt*(1-hidden);
    view.delay=Math.min(.18,view.delay+dt*hidden);
  }
  // Estimated reach along the run, in metres. A keeper moving towards a
  // post must brake before coming out. The actual touch stays with Impact.
  function canArrive(p,at,time,pace,accel){
    const m=pitch.unit,x=at.x-p.x,y=at.y-p.y;
    if(x*x+y*y>(p.reach+m*pace*time)**2)return false;
    const d=Math.hypot(x,y);
    const along=clamp((x*p.vx+y*p.vy)/(m*(d||1)),-pace,pace);
    const ramp=Math.min(time,(pace-along)/accel);
    const run=(along+.5*accel*ramp)*ramp+pace*(time-ramp);
    return d<=p.reach+m*Math.max(0,run);
  }
  // Read the visible motion, without looking at the intended receiver
  // or the through ball's destination. After a parry the keeper can
  // step towards a dropping ball before it has finished bouncing.
  function sweep(s,p,skill){
    const b=s.ball,f=s.flight,m=pitch.unit;
    const easy=p.team&&skill===0;
    if(f.elapsed<(easy?.29:.2)||local(p,b.x)>pitch.left+35*m)return;
    const pace=easy?4.35:skill===2?5.1:4.85;
    const air=b.z>0||f.vz,up=f.vz||0;
    const fall=air?(up+Math.sqrt(up*up+19.62*m*b.z))/(9.81*m):0;
    const horizon=air?Math.min(1.3,fall):f.kind==='loose'?2.4:1.6;
    // Revisit the same future instants on each tick so the target
    // doesn't jump up and down a fast pass as the keeper approaches.
    for(let t=.08-f.elapsed%.08;t<=horizon;t+=.08){
      const at=air?window.BallPhysics.sample(b,f,t):window.BallPhysics.ground(b,f,t);
      const d=local(p,at.x)-pitch.left;
      if(d<.35*m)return;
      if(d>19*m||Math.abs(at.y-mid)>16*m)continue;
      if(air&&at.z>1.7*m)continue;
      // Leave a ball a teammate has covered. If an opponent can beat
      // us to an earlier point along the path, stay on the angle.
      for(const q of s.players){
        if(q.gk||q.recover>0)continue;
        if(canArrive(q,at,t+(easy?.14:.06),7.4,6.8))return;
      }
      // A descending ball close to goal can be smothered. Do not go
      // past the six-yard box for a second reach or chase a rising tip.
      if(air&&(at.vz>0||at.z>1.2*m||d>5.5*m||Math.abs(at.y-mid)>6*m))continue;
      if(d<=13*m&&Math.abs(at.y-mid)<=11*m&&canArrive(p,at,t,pace,16))
        return move(p,pitch.left+d,at.y,rateFor(pace));
    }
  }
  // A keeper facing a cross has to decide before the ball is in reach.
  // Read only the visible velocity and spin. Never follow the pass target,
  // receiver or a landing marker supplied to the attacking team.
  const decisions=new WeakMap();
  function highBall(s,p,skill){
    const f=s.flight,b=s.ball,m=pitch.unit;
    if(!f?.loft||f.kind!=='pass'||f.bounces||s.owner||s.drill||!f.from||
       f.from.team===p.team||f.noHandsFor===p||f.restart&&f.restart!=='corner'||
       p.parry||s.setPiece||p.recover>0)return;
    const old=decisions.get(f);
    if(old)return old.plan&&f.elapsed<=old.end?old.plan:null;
    const easy=p.team&&skill===0;
    const delay=easy?(s.kid?.53:.44):skill===2?.22:.30;
    if(f.elapsed<delay)return;
    const wait={plan:null};
    decisions.set(f,wait);
    const rise=f.vz/m;
    // Meet a high service above a heading player's reach. For a flatter
    // centre there is not enough time to clear the attacking line.
    const high=b.z/m+Math.max(0,rise)**2/19.62;
    if(high<2.35||Math.abs(f.vy)<6*m)return;
    const height=Math.min(high-.09,easy?2.37:2.51);
    const fall=(rise+Math.sqrt(Math.max(0,rise*rise+19.62*(b.z/m-height))))/9.81;
    if(fall<.21||fall>2.25)return;
    const at=window.BallPhysics.sample(b,f,fall);
    const depth=(local(p,at.x)-pitch.left)/m,y=(at.y-mid)/m;
    if(depth<.25||depth>(easy?(s.kid?3.1:4.35):skill===2?8.15:7.2)||Math.abs(y)>(easy?3.5:5.35))return;
    const vx=(at.x-p.x)/m,vy=(at.y-p.y)/m,d=Math.hypot(vx,vy);
    const pace=easy?3.9:skill===2?5.12:4.78;
    if(d>fall*pace+.25||!canArrive(p,at,fall-.075,pace,16))return;
    // A body between us and the dropping ball closes the route. Resist
    // starting a run through a packed line of defenders at the near post.
    for(const q of s.players){
      if(q===p)continue;
      const x=(q.x-p.x)/m,z=(q.y-p.y)/m,t=(x*vx+z*vy)/(d*d||1);
      if(t>0&&t<1&&t*d<d-.6&&Math.hypot(x-t*vx,z-t*vy)<.72)return;
    }
    const plan=move(p,pitch.left+Math.max(.25,depth-.23)*m,at.y,rateFor(pace));
    plan.claim={x:at.x,y:at.y,z:height,at:f.elapsed+fall};
    wait.plan=plan;wait.end=f.elapsed+fall+.14;
    return plan;
  }
  // A curling shot changes forward velocity too. Refine the tangent
  // estimate at the keeper's depth, using only visible motion. Stop at
  // the first bounce and retain the look-ahead cap on distant shots.
  function bentRead(b,f,x,time,refine){
    const sample=window.BallPhysics.sample,m=pitch.unit;
    if(!refine)return sample(b,f,time).y;
    const dir=Math.sign(f.vx),up=f.vz||0;
    const fall=(up+Math.sqrt(up*up+19.62*m*b.z))/(9.81*m);
    let lo=0,hi=Math.min(fall,1.3),dt=Math.min(time,hi);
    let at=sample(b,f,dt);
    for(let i=0;i<3;i++){
      const error=x-at.x;
      if(Math.abs(error)<.001*m)break;
      if(dir*error>0)lo=dt;else hi=dt;
      const step=dt+error/at.vx;
      dt=dir*at.vx>1&&step>=lo&&step<=hi?step:(lo+hi)*.5;
      at=sample(b,f,dt);
    }
    return at.y;
  }
  // A keeper can adjust his angle before the kick. React to the actual
  // flight only after the reaction delay, with no knowledge of the aim input.
  function keeper(s,p){
    const b=s.ball,f=s.flight,x=local(p,b.x);
    const skill=p.team?level(s):1;
    if(s.eleven){
      // Read an inswinger from the visible flight while it is still
      // travelling across the face of goal, before it bends goalward.
      if(f?.restart==='corner'&&f.kind==='shot'&&p.team!==f.from.team&&f.elapsed>.23){
        const m=pitch.unit;
        // Intercept where the falling ball will first be within a raised
        // glove. The keeper has to move across the line under acceleration.
        const dz=b.z/m-1.65,vz=f.vz/m;
        const fall=(vz+Math.sqrt(Math.max(0,vz*vz+19.62*dz)))/9.81;
        const ahead=window.BallPhysics.sample(b,f,clamp(fall,0,1.1+.15*skill));
        const y=clamp(ahead.y,pitch.goalTop+.35*m,pitch.goalBottom-.35*m);
        const x=local(p,clamp(local(p,ahead.x),pitch.left+.25*m,pitch.left+2.2*m));
        return {x,y,speed:137+skill*10,dive:clamp(1-dist(p,b)/(4*m),0,.85)};
      }
      // Start on the angle, then react to the kick. The glove reach grows
      // during the dive, without enlarging a standing keeper's reach.
      if(f?.kind==='shot'&&f.vx*(p.team?1:-1)>1){
        const delay=p.team?[s.kid?.30:.27,.215,.16][skill]:[.15,.21,.25][s.level];
        if(f.restart==='penalty'){
          return {x:p.x,y:mid+(f.guess||0)*pitch.halfGoal,speed:177,
            dive:f.guess?clamp((f.elapsed-.04)/.24,0,1):0};
        }
        // A wall can obscure the visible ball, never the requested aim.
        const screened=f.wall?.some(q=>{
          const t=(q.x-b.x)/(p.x-b.x);
          return t>0&&t<1&&Math.abs(q.y-b.y-t*(p.y-b.y))<.55*pitch.unit&&
            (b.z+pitch.ball)*(1-t)+1.65*pitch.unit*t<1.85*pitch.unit;
        });
        const extra=screened?(p.team?[.23,.18,.11][skill]:.15):0;
        const early=.05*(f.sight||0)*(p.team?[1,.7,.4][skill]:.35);
        // The keeper can prepare during the swing even when the ball
        // is hidden. Only the time to read its direction needs a clear view.
        const track=.135+(f.view?.delay||0);
        if(f.elapsed<Math.max(track,delay+extra-early))return {x:p.x,y:p.y,speed:0};
        // Read a dipping shot after the usual reaction delay. A keeper
        // several metres off the line has to drop under a high ball, not
        // simply shuffle across while it flies overhead. Use only the
        // observed trajectory, never the requested destination.
        const m=pitch.unit,drag=f.drag||0;
        const t0=clamp((p.x-b.x)/f.vx,0,3);
        const air=drag?-Math.log1p(-Math.min(.95,t0*drag))/drag:t0;
        // On hard both keepers can push across a rising shot. Retreat
        // only for a ball above the overhead reach, leaving the lob,
        // set pieces, crosses and training on their own reads.
        const height=b.z+air*((f.vz||0)-4.905*m*air);
        const open=s.level===2&&f.sight!=null&&!s.drill&&!f.restart&&!f.chip&&!f.bounces&&t0>0;
        const high=!f.bounces&&t0>0&&height>(open?2.32:1.82)*m;
        const target=high?local(p,pitch.left+.08*m):p.x;
        const t=clamp((target-b.x)/f.vx,0,high?2.6:.95);
        // Judge bend from the ball in flight after reacting. The closer
        // the ball gets, the less there is to correct from the tangent.
        const time=drag?-Math.log1p(-Math.min(.95,t*drag))/drag:t;
        const read=f.wz&&!f.bounces?bentRead(b,f,target,time,t>0&&t<(high?2.6:.95)):b.y+t*f.vy;
        const y=clamp(read,pitch.goalTop+1,pitch.goalBottom-1);
        const pace=p.team?[s.kid?87:92,108,126][skill]:[121,107,95][s.level];
        // A keeper retreating under the ball is still facing the shooter.
        // Bound the backwards component of the stride independently from
        // the lateral shuffle. Deceleration and planting are handled by move.
        let speed=pace;
        if(open&&!high){
          const rise=clamp((height/m-1.6)/.4,0,1);
          speed+=(rateFor(4.55)-speed)*rise;
        }
        if(high){
          const dx=target-p.x,dy=y-p.y,d=Math.hypot(dx,dy)||1;
          const back=clamp(-(p.dx*dx+p.dy*dy)/d,0,1);
          const factor=152/rateFor(2.65);
          speed=152/Math.sqrt(1+(factor*factor-1)*back*back);
        }
        const decision={x:target,y,speed,dive:clamp((.33-t)/.23,0,1)*clamp(Math.abs(y-p.y)/9,0,1)};
        if(open&&!p.leap&&!p.parry&&air>.11&&air<.33&&height>1.84*m){
          // Intercept in the keeper's moving frame. A side step may
          // already have taken him past the best point for a jump.
          const vx=f.vx-p.vx,vy=f.vy-p.vy;
          const eta=((p.x-b.x)*vx+(p.y-b.y)*vy)/(vx*vx+vy*vy||1);
          if(eta>.1&&eta<.33){
            const at=window.BallPhysics.sample(b,f,eta);
            const miss=Math.hypot(at.x-p.x-p.vx*eta,at.y-p.y-p.vy*eta)/m;
            const peak=clamp(at.z/m-1.78,.1,.32),half=Math.sqrt(2*peak/9.81);
            if(eta<=half+.035&&miss<1.5&&at.z/m<2.3+peak&&at.z/m>1.83)
              decision.jump={time:Math.min(0,half-eta),duration:2*half,peak,z:0,oz:0,vz:0,
                save:true};
          }
        }
        return decision;
      }
      if(f?.loft){
        const claim=highBall(s,p,skill);
        if(claim)return claim;
      }
      const gap=Math.max(pitch.unit,x-pitch.left),dy=b.y-mid;
      const live=!s.owner&&f&&!s.drill&&!s.setPiece&&!s.restartTouch&&!s.penaltyFlight&&
        !f.restart&&!f.loft&&!f.noHandsFor&&!s.ballControl?.corner;
      const rolling=live&&!b.z&&!f.vz&&
        (f.kind==='loose'||f.kind==='pass'&&f.through&&p.team!==s.possession);
      const follow=live&&f.kind==='loose'&&f.parriedBy===p&&!rolling&&
        (p.parry?.rise??1)>.65&&dist(p,b)<7*pitch.unit;
      if(rolling||follow){
        const intercept=sweep(s,p,skill);
        if(intercept)return intercept;
      }
      if(s.possession===p.team&&!(rolling&&gap<18*pitch.unit)){
        const depth=clamp(.145*gap,27,90);
        return {x:local(p,85+depth),y:mid+clamp(dy*depth/gap,-21,21),speed:116};
      }
      // Step out on the angle of the falling ball rather than continuing
      // to protect the post nearest the corner flag. No shot input is read.
      const corner=f?.kind==='pass'&&!f.bounces&&f.cover?f.contest:
        s.owner&&s.ballControl?.corner&&s.held<1.65?b:null;
      if(corner){
        const m=pitch.unit,d=Math.max(m,local(p,corner.x)-pitch.left);
        const depth=Math.min(d,clamp(d*.43,1.7*m,4.15*m));
        const y=mid+clamp((corner.y-mid)*(depth/d),-3*m,3*m);
        return move(p,pitch.left+depth,y,rateFor(3.5));
      }
      // Bisect the angle between the two posts. If no defender is between
      // a runner and the goal, close the angle. Keep the exposed far side
      // open to a square ball and differentiate a wide cross from a break.
      const m=pitch.unit,angle=.5*(Math.atan2(dy-pitch.halfGoal,gap)+Math.atan2(dy+pitch.halfGoal,gap));
      // A square pass in front of a set keeper calls for a shuffle, not
      // an instant retreat. Judge only the visible ball, never its target.
      const square=live&&f.kind==='pass'&&!f.through&&!f.bounces&&!b.z&&!f.vz&&
        f.elapsed<.45&&gap>7*m&&Math.abs(f.vx)<.5*Math.abs(f.vy);
      const open=(s.owner||square)&&gap<24*m&&Math.abs(dy)<14*m&&!s.teams[p.team].some(q=>{
        if(q.gk)return false;
        const d=local(q,q.x)-pitch.left;
        return d<gap&&Math.abs(q.y-mid-d*dy/gap)<3.3*m;
      });
      const drive=open?clamp((24-gap/m)/10,0,1)*clamp((14-Math.abs(dy)/m)/7,0,1):0;
      const base=clamp(1.1+.065*gap/m,1.5,4);
      let depth=Math.min(gap,m*(base+drive*(3.35+skill*.15))*Math.cos(angle));
      if(square&&drive){
        // Hold only ground already gained. Ease back if the ball keeps
        // travelling, a defender covers, or the angle widens.
        const line=m*base*Math.cos(angle),held=local(p,p.x)-pitch.left;
        const t=clamp((.45-f.elapsed)/.30,0,1);
        depth=line+Math.max(0,Math.min(held,depth)-line)*t*t*(3-2*t);
      }
      const retreat=rolling&&local(p,p.x)>pitch.left+depth+pitch.unit;
      return {x:local(p,pitch.left+depth),y:mid+clamp((gap-depth)*-Math.tan(angle)+dy,-4*m,4*m),
        speed:retreat?rateFor(4.8):118+(s.owner?drive*47:0)};
    }
    const delay=(p.team&&s.kid ? .31 : .26)-skill*.021+
      (p.team?[.15,.121,0][s.level]:0);
    if(f?.kind==='shot'&&f.vx*(p.team?1:-1)>1){
      // A long, unobstructed strike is easier to read than a close finish.
      const distant=clamp(((f.range||0)-185)/115,0,1);
      if(f.elapsed<delay*(1-.65*distant))return {x:p.x,y:p.y,speed:0};
      const t=clamp((p.x-b.x)/f.vx,0,.48);
      const target=move(p,local(p,p.x),clamp(b.y+t*f.vy,276,412),
        (p.team&&s.kid?92:119)+skill*23+60*distant);
      // Start the extension only once a real shot has crossed the reaction
      // window. This visual cue must not increase the keeper's catch radius.
      target.dive=clamp((.21-t)/.17,0,1)*clamp(Math.abs(target.y-p.y)/26,0,1);
      return target;
    }
    const own=s.possession===p.team;
    const step=skill*3-(p.team&&s.kid?6:3);
    // Step off the line to narrow a breakaway. Read only the visible
    // carrier and covering defenders, never the user's chosen shot.
    if(!own&&s.owner&&!s.owner.gk&&x<405&&(p.team?1:-1)*s.owner.vx>60){
      const covered=s.teams[p.team].some(q=>!q.gk&&local(p,q.x)<x-20&&Math.abs(q.y-b.y)<58);
      if(!covered){
        const advance=.33+skill*.035;
        const height=clamp((x-85)*advance,24,76);
        return move(p,85+height,mid+clamp((b.y-mid)*advance,-61,61),125+skill*10);
      }
    }
    const height=own?48:clamp(43-.078*(x-85),24,30)+step;
    const angle=clamp((b.y-mid)*height/Math.max(80,x-85),-48,48);
    return move(p,85+height,mid+angle,own?80:100);
  }

  function support(s,p,rate){
    const b=s.ball,x=local(p,b.x),y=b.y-mid;
    const side=p.slot===2?-1:1;
    const wave=Math.sin((s.motionTime??s.clock)*1.6+p.slot*2);
    let u,v;
    if(p.slot===1){
      // Cover the centre against a counter, but give the wing a return pass.
      u=clamp(x-190,202,540);
      v=mid+y*.37+wave*30;
    }else if(p.slot===4){
      // Occupy the space beside the central defender, on the far shoulder.
      u=clamp(x+202,464,803);
      v=mid-clamp(y*.52,-72,72)+wave*47;
    }else{
      // Opposite wing pushes forward. Near wing gives a shorter option.
      const near=side*y>30;
      u=clamp(x+(near?49:119)+wave*20,307,near?693:769);
      v=mid+side*(x>670&&!near?112:167)+y*.13+wave*21;
      if(near&&s.owner?.slot===4)u-=60;
    }
    if(s.flight?.kind==='pass'&&s.flight.from===p&&p.slot!==1){
      u=Math.max(u,Math.min(812,local(p,p.x)+90));
    }
    // Step away from a marking opponent, without collapsing into the carrier.
    for(const q of s.teams[1-p.team]){
      if(q.gk)continue;
      const dx=u-local(p,q.x),dy=v-q.y,d=Math.hypot(dx,dy);
      if(d<89){
        u+=dx*.22;
        v+=(dy>=0?1:-1)*(89-d)*.61;
      }
    }
    if(Math.abs(x-u)<92&&Math.abs(b.y-v)<97){
      v+=v>mid?-105:105;
      if(p.slot!==4)u-=65;
    }
    return move(p,u,clamp(v,128,561),rate*.92);
  }

  function closest(s,p,b){
    let best=null,cost=Infinity;
    for(const q of s.teams[p.team]){
      if(q.gk)continue;
      const behind=local(q,q.x)>local(q,b.x)+36;
      const score=dist(q,b)+(behind?37:0)+(q===s.user?8:0);
      if(score<cost){cost=score;best=q}
    }
    return best;
  }
  // Learn from actual attacks, one entry per possession. A deflection
  // and an immediate recovery do not count as another trip down the wing.
  function observeEntry(s){
    if(!s.rivalBlock||s.drill||s.setPiece||s.kickoffTaker)return;
    if(s.possession){
      if(s.flight?.kind==='pass'||s.owner&&s.held>.55)s.scouted=false;
      return;
    }
    const b=s.ball,m=pitch.unit;
    if(s.scouted||!s.owner||s.owner.gk||s.held<.24||pitch.right-b.x>34*m)return;
    const side=Math.abs(b.y-mid)>14*m?Math.sign(b.y-mid):0;
    s.rivalBias=s.lastEntry===side?side:0;
    s.lastEntry=side;s.scouted=true;
  }
  // On easy leave the first attack alone. If play goes wide
  // again, one spare centre back or pivot can shade the previous finisher.
  // Watch the ball and the run, never the selected pass or its endpoint.
  function watchReturn(s,old){
    const threat=s.wingThreat,b=s.ball,f=s.flight,m=pitch.unit;
    if(!threat||s.motionTime>=threat.until||s.level||s.possession||s.drill||
       s.setPiece||s.kickoffTaker||s.ballControl?.corner||s.owner?.gk||
       f&&(f.kind!=='pass'||f.restart||f.loft||f.through))return;
    const {runner}=threat,d=s.defence,side=Math.sign(b.y-mid);
    const same=old?.threat===threat&&old.side===side;
    if(runner===s.owner||runner.recover>0||runner.sentOff||!s.teams[0].includes(runner)||
        pitch.right-b.x>40*m||Math.abs(b.y-mid)<(same?1:10)*m||
        Math.abs(runner.y-mid)>13*m||runner.x<pitch.right-34*m||
        s.owner&&runner.x>window.Referee.offsideLine(s,0))return;
    const free=p=>p!==d?.press&&p!==d?.cover&&p.tackle<=0&&p.recover<=0;
    if(same&&old.next>s.motionTime&&free(old.marker)&&!old.marker.sentOff)return old;
    let best=14,marker;
    for(const p of s.teams[1]){
      if((p.slot!==2&&p.slot!==3&&p.slot!==5)||!free(p))continue;
      const cost=(dist(p,runner)+.5*Math.max(0,runner.x-p.x))/m-(same&&p===old.marker?2.4:0);
      if(cost<best){marker=p;best=cost}
    }
    if(marker)return {marker,threat,side,next:s.motionTime+.24};
  }
  // While the first pair protects the ball and the way inside, pick up
  // one unmarked runner. A fullback overlapping outside and a runner at
  // the penalty spot compete for the same spare player.
  function flankCover(s,old){
    const d=s.defence,b=s.ball,m=pitch.unit;
    if(!d||!d.press.team||!s.rivalBlock||s.drill||s.setPiece||s.kickoffTaker||s.ballControl?.corner||
       Math.abs(b.y-mid)<14*m||pitch.right-b.x>39*m)return;
    if(old?.press===d.press&&old.cover===d.cover&&old.next>s.motionTime&&
       old.runner!==s.owner&&old.marker.recover<=0&&old.marker.tackle<=0)return old;
    const line=window.Referee.offsideLine(s,0),side=Math.sign(b.y-mid);
    let best=Infinity,runner,marker;
    for(const a of s.teams[0]){
      if(a===s.owner||a.gk||a.recover>0||a.x>line||a.x<b.x-8*m)continue;
      const outside=side*(a.y-b.y)>m&&a.vx>2*m;
      const central=Math.abs(a.y-mid)<15*m&&a.x>pitch.right-28*m;
      if(!central&&!outside)continue;
      const risk=outside?7:Math.hypot(pitch.right-a.x,a.y-mid)/m*.4;
      for(const p of s.teams[1]){
        if(p.gk||p.slot>7||p===d.press||p===d.cover||p.tackle>0||p.recover>0)continue;
        const distance=dist(p,a)/m;
        if(distance>14)continue;
        const switchCost=old?.marker===p&&old.runner===a?2:0;
        const cost=distance+Math.max(0,a.x-p.x)/m*.5+risk-switchCost;
        if(cost<best){best=cost;runner=a;marker=p}
      }
    }
    if(marker)return {runner,marker,press:d.press,cover:d.cover,next:s.motionTime+.21};
  }
  function coverRun(s,p,t){
    const mark=s.flankCover;
    if(mark?.marker!==p)return t;
    const q=mark.runner,m=pitch.unit;
    // Cover the inside shoulder but leave a switch to the far side open.
    const x=clamp(q.x+q.vx*.23+1.8*m,pitch.left+2,pitch.right-2);
    const y=clamp(q.y+q.vy*.23+clamp(mid-q.y,-1.1*m,1.1*m),pitch.top+2,pitch.bottom-2);
    t.x+=clamp((x-t.x)*.52,-3.6*m,3.6*m);
    t.y+=clamp((y-t.y)*.62,-4*m,4*m);
    return t;
  }
  // Bay City's alternatives off the ball. The first two defenders still
  // have their normal press and cover priorities. No bonuses to pace or reach.
  function block(s,p,t){
    const plan=s.rivalBlock;
    if(!plan||s.drill||s.kickoffTaker||s.setPiece||
        s.flight?.restart||s.ballControl?.corner)return t;
    const risk=urgency(s),bias=s.rivalBias||0;
    if(plan==='balance'&&!risk&&!bias)return t;
    const m=pitch.unit,d=(pitch.right-s.ball.x)/m;
    // A quick break can beat a block that has not had time to form.
    const room=clamp((d-13)/18,0,1)*clamp((s.motionTime-s.blockSince)/4,0,1);
    const back=p.slot<=4,wing=p.slot===8||p.slot===10,side=Math.sign(p.home.y-mid);
    let depth=0,width=0;
    if(plan==='screen'){
      // 4-1-4-1. The wingers drop to the interiors. The six screens
      // the striker while the centre backs hold the edge of the box.
      depth=back?1.7:wing?11:p.slot===9?2:1.5;
      width=back?1.2:wing?-2:2;
      if(p.slot===5){
        const nine=s.bySlot[0][9];
        if(nine)t.y+=clamp(nine.y-t.y,-6*m,6*m)*.36*room;
      }
    }else if(plan==='press'){
      // 4-4-2. One interior steps up alongside the centre forward.
      // The pivot and the other interior split the central channel.
      const high=p.slot===(s.rivalSide===1?6:7);
      // In the first few seconds the wings stay high to threaten the
      // counter. Keep both lines compact if the opposition keep the ball.
      const tuck=clamp((s.motionTime-s.blockSince-5)/4,0,1);
      depth=back?-1.9:wing?3+4.5*tuck:high?-8-2*tuck:
        p.slot===9?-1+5*tuck:p.slot===5?-1-4*tuck:-1;
      width=wing?-2:back?-1:5;
      if(p.slot===5||p.slot===9)t.y+=room*m*s.rivalSide*(p.slot===5?5:-6);
    }
    // A late chase pushes the unit up. Shading a repeated flank costs
    // space on the other side and fades out when defending the goal.
    depth-=risk*(back?1.3:2.6);
    t.y=clamp(t.y+room*bias*m*(back?1.2:2.3),pitch.top+2,pitch.bottom-2);
    t.x=clamp(t.x+room*depth*m,pitch.left+2,pitch.right-2);
    t.y=clamp(t.y-room*side*width*m,pitch.top+2,pitch.bottom-2);
    return t;
  }
  // A 4-3-3 moves with the ball, with two centre backs behind a single pivot.
  // Use the team-facing X coordinate throughout. When attacking, the near
  // fullback pushes up while the far one covers a possible turnover.
  function shape(s,p,rate,own){
    const b=s.ball,x=local(p,b.x),y=b.y-mid;
    const side=Math.sign(p.home.y-mid),near=clamp(side*y/160,0,1);
    const wave=Math.sin((s.motionTime??s.clock)*1.36+p.slot*2.1);
    const back=own?clamp(111+.485*x,197,508):clamp(84+.42*x,166,440);
    let u,v;
    if(own){
      switch(p.roleId){
        case 'lcb':case 'rcb':
          u=back+near*13;v=side*69+y*.21;break;
        case 'lb':case 'rb':
          u=back+50+near*86;v=side*(182+near*19)+y*.09;break;
        case 'dm':
          u=back+101;v=y*.33+wave*14;break;
        case 'lm':case 'rm':
          u=back+185+wave*18-near*30;v=side*104+y*.18+wave*16;
          // A winger carrying near the byline needs a runner between the
          // opposing centre back and fullback, not only a backwards outlet.
          if(near>.8&&x>520&&['lw','rw'].includes(s.owner?.roleId)){
            u=clamp(x+91,634,760);
            v=side*97+wave*18;
          }
          break;
        case 'lw':case 'rw':{
          const finalThird=clamp((x-590)/200,0,1);
          u=clamp(back+312-near*43+wave*19,381,807);
          v=side*(204-finalThird*(1-near)*74)+y*.065+wave*9;
          break;
        }
        default:
          u=clamp(back+346+wave*26,491,822);v=-y*.21+wave*38;
      }
      // Offer another angle when the ball carrier has moved into this slot.
      // Shift the support player, never the player under manual control.
      if(Math.abs(x-u)<77&&Math.abs(y-v)<72){
        u+=u>x?59:-66;
        v+=v>y?30:-30;
      }
      for(const q of s.teams[1-p.team]){
        if(q.gk)continue;
        const dx=u-local(p,q.x),dy=v+mid-q.y;
        if(Math.abs(dx)>57||Math.abs(dy)>57)continue;
        const push=Math.max(0,57-Math.hypot(dx,dy));
        u+=.38*push*(dx>=0?1:-1);
        v+=.74*push*(dy>=0?1:-1);
      }
      u=clamp(u,152,840);
    }else{
      // The back line narrows to protect the box. The other two lines
      // screen the middle while one designated challenger closes the ball.
      const deep=clamp((450-x)/240,0,1);
      switch(p.roleId){
        case 'lcb':case 'rcb':
          u=back;v=side*(57-deep*12)+y*.26;break;
        case 'lb':case 'rb':
          u=back+11+near*23;v=side*(162-deep*26)+y*.26;break;
        case 'dm':
          u=back+76;v=y*.38;break;
        case 'lm':case 'rm':
          u=back+119;v=side*105+y*.34;break;
        case 'lw':case 'rw':
          u=back+209-near*36;v=side*154+y*.22;break;
        default:
          u=back+241;v=y*.21;
      }
    }
    const t=move(p,u,mid+clamp(v,-222,222),rate*(own?.93:1));
    if(p.team&&!own){
      if(s.returnGuard?.marker===p){
        // Stay goal-side, one step towards the flank. Keep the normal
        // movement limits so the attacker can still beat the marker.
        const {side,threat}=s.returnGuard,q=threat.runner,m=pitch.unit;
        const gx=clamp(q.x+q.vx*.42+1.6*m,pitch.left+2,pitch.right-2);
        const gy=q.y+q.vy*.32+side*1.4*m;
        t.x+=clamp((gx-t.x)*.92,-7*m,7*m);
        t.y+=clamp((gy-t.y)*.92,-7*m,7*m);
      }
      return block(s,p,t);
    }
    if(s.gamePlan&&!p.team)window.Five.position(s,p,t,own);
    return s.system&&!p.team?window.Formations.next(s,p,t,own):t;
  }
  // The nominal holding midfielder is the middle centre back in a 3-4-3.
  // A wing-back can step out while those three protect the space behind.
  const four=[1,2,3,4];
  const backLine=s=>s.system?window.Formations.read(s.system).rows[0]:four;
  // Blue's defensive unit. Match runners to distinct markers once for the
  // line, so two centre backs do not both follow the first man into the box.
  // The presser and his cover retain priority. Use only visible positions.
  function trackRunners(s,old,committed){
    const b=s.ball,f=s.flight,m=pitch.unit,d=s.defence;
    if(s.possession!==1||s.drill||s.setPiece||s.kickoffTaker||f?.restart||
        s.ballControl?.corner||s.owner?.gk||f&&f.kind!=='pass')return null;
    const depth=(b.x-pitch.left)/m,high=s.defensePlan===1,low=s.defensePlan===2;
    // On a midfield turnover protect one central outlet while the fullbacks
    // recover. Keep both the high line and the low block as requested.
    const transition=!high&&!low&&depth>45&&depth<=70&&s.ballControl?.counterUntil>s.motionTime;
    if(!transition&&depth>(high?87:low?51:45))return null;
    const press=d?.press||s.challengers[0],cover=d?.cover;
    if(old?.press===press&&old.cover===cover&&old.transition===transition&&old.next>s.motionTime&&
        !(committed&&old.lanes[committed.slot])&&!(transition&&old.lanes[s.user.slot]))return old;
    const highLine=high&&depth>35,range=highLine?depth+4:transition?45:low?36:31;
    const lanes=[],targets=[],team=s.teams[0];
    // Do not drag the line back to a player well offside. Once a pass
    // is travelling, a legal runner may already have broken the line.
    const line=s.owner?-window.Referee.offsideLine(s,1)-1.5*m:pitch.left;
    for(const q of s.teams[1]){
      if(q.gk||q===s.owner||q.recover>0||q.x<line)continue;
      const x=(q.x-pitch.left)/m,y=Math.abs(q.y-mid)/m,gap=dist(q,b)/m;
      if(transition){
        if(q.slot<6||x>depth-4||y>14||gap>34)continue;
        if(!old?.lanes.includes(q)&&team.some(p=>!p.gk&&dist(p,q)<5.5*m))continue;
      }
      if(gap<2.8||x>range||x>depth+(highLine?5:8)||y>(highLine?30:22))continue;
      // Protect the centre first in our own third. Higher up, block
      // the shortest pass and leave the long diagonal available.
      const score=highLine?gap+.54*y:x+.72*y+.18*gap+clamp(-x+depth-12,0,12);
      targets.push({q,score});
    }
    targets.sort((a,b)=>a.score-b.score);
    const limit=transition?1:low?3:2;
    let count=0;
    for(const {q} of targets){
      let best=highLine?17:15,chosen;
      for(const p of team){
        if(transition&&p===s.user)continue;
        if(p.gk||p===press||p===cover||p===committed||p.recover>0||lanes[p.slot]||
          (p.slot>7&&!highLine)||(highLine&&backLine(s).includes(p.slot)&&q.x>p.x+9*m))continue;
        const wrongSide=clamp((p.x-q.x)/m,0,5);
        const switchSide=(q.y-mid)*(p.home.y-mid)<0;
        const cost=dist(p,q)/m+.56*wrongSide+(switchSide&&p.slot!==5?2.8:0)
          -(old?.lanes[p.slot]===q?2.3:0);
        if(cost<best){chosen=p;best=cost}
      }
      if(chosen){
        lanes[chosen.slot]=q;
        if(++count===limit)break;
      }
    }
    if(transition&&!count)return null;
    return {lanes,press,cover,highLine,transition,next:s.motionTime+.18};
  }
  function defend(s,p,t){
    if(p.team||s.drill||s.setPiece||s.kickoffTaker||s.flight?.restart)return t;
    const m=pitch.unit,b=s.ball,depth=(b.x-pitch.left)/m;
    const high=s.defensePlan===1,low=s.defensePlan===2;
    const room=clamp((depth-19)/22,0,1);
    if(high||low){
      // Moving the whole line up leaves real space behind it. A low
      // block keeps one outlet, trading a high regain for central cover.
      const back=backLine(s).includes(p.slot);
      const forward=s.system===1?p.slot===9:p.slot>=8;
      const shift=high?(back?5:forward?8:6):p.slot===9?-2:back?-6:forward?-14:-9;
      t.x=clamp(t.x+m*room*shift,pitch.left+2,pitch.right-2);
      if(low&&p.slot!==9)t.y+=(mid-t.y)*room*.14;
      t.speed=Math.max(t.speed,rateFor(high?5.75:5.15));
    }
    const q=s.marking?.lanes[p.slot];
    // On a diagonal pass one outside CB steps out while the other recovers.
    // Keep the spare man close enough to cover either, without stepping up
    // into a ball in flight. A visible run in behind still takes priority.
    const f=s.flight;
    if(!q&&high&&s.system===2&&p.slot===5&&depth>35&&f?.kind==='pass'&&
        f.vx<0&&!f.loft&&!s.ballControl?.corner&&t.x<p.x){
      const a=s.bySlot[0][2],c=s.bySlot[0][3];
      if(a&&c&&!a.sentOff&&!c.sentOff){
        let hold=Math.min(p.x,Math.min(a.x,c.x)-3.5*m,b.x-10*m);
        for(const r of s.teams[1]){
          if(r.gk||Math.abs(r.y-mid)>19*m)continue;
          hold=Math.min(hold,r.x+Math.min(0,r.vx)*.55-3.5*m);
        }
        t.x+=Math.max(0,hold-t.x)*clamp((depth-35)/7,0,1);
      }
    }
    if(!q||q===s.owner)return t;
    const up=s.marking.highLine,distGoal=Math.hypot(q.x-pitch.left,q.y-mid)||1;
    const gap=dist(b,q)||1;
    const side=up?1:clamp(.2+(depth-15)/50,.2,.5);
    // Keep the inside shoulder while seeing the ball. Only anticipate
    // the next stride. The player still has to brake and turn to follow.
    const x=q.x+q.vx*.28+m*((b.x-q.x)/gap*side*2-(q.x-pitch.left)/distGoal*(up?.2:1.55));
    const y=q.y+q.vy*.28+m*((b.y-q.y)/gap*side*2+(mid-q.y)/distGoal*1.55);
    const weight=s.marking.transition?.88:up?.78:clamp(.69-(depth-25)/47,.35,low?.8:.65);
    t.x+=weight*(clamp(x,pitch.left+2*m,pitch.right-2)-t.x);
    t.y+=weight*(clamp(y,pitch.top+2,pitch.bottom-2)-t.y);
    t.speed=Math.max(t.speed,rateFor(clamp(2.6+dist(p,q)/m*.27,3.5,up?6.25:5.35)));
    return t;
  }
  // XI pressure and cover. Rank runners against a short extrapolation of
  // the carrier, once per decision. Never inspect the stick or planned kick.
  const rateFor=mps=>mps*188/5.9;
  function organise(s,team,old,committed){
    const a=s.owner,b=s.ball,m=pitch.unit;
    if(!a||a.gk||a.team===team)return null;
    if(old?.carrier===a&&old.next>(s.motionTime??s.clock)&&old.press.recover<=0&&
        !(committed&&old.cover===committed))return old;
    const skill=team?level(s):1;
    const gx=(team?pitch.right:pitch.left)-b.x,gy=mid-b.y;
    const range=Math.hypot(gx,gy)||1,nx=gx/range,ny=gy/range;
    const speed=Math.hypot(a.vx,a.vy)/m;
    // Give a stationary receiver time to scan. Sprinting into a line
    // brings pressure even if there is time left on the beginner assist.
    if(team&&(s.space>0||s.regroup)&&speed<3.8)return null;
    const closing=(a.vx*nx+a.vy*ny)/m;
    // A winger advancing along the line can be nearly perpendicular to
    // the goal. Use pitch progress too. Let a receiver settle before
    // committing to a sustained run, especially after a quick one-two.
    const forward=(team?1:-1)*a.vx/m;
    const wide=clamp((Math.abs(gy)/m-5)/13,0,1);
    const cut=clamp((a.vy*Math.sign(gy)/m-3)/3,0,1);
    const sustained=clamp((s.held-1.6)/1.35,0,1);
    const advancing=clamp((Math.max(closing,forward,cut*speed)-2)/3,0,1);
    const drive=team?Math.max(wide,cut)*sustained*advancing:0;
    const threat=Math.max(drive,clamp((closing-1)/4,0,1));
    const box=clamp((37-range/m)/14,0,1);
    const read=[.19,.33,.48][skill]+.095*box+.48*drive;
    // The first defender meets the running lane. The second stays
    // slightly inside it to take over when the winger turns in.
    const blend=drive*.74,velocity=Math.max(m,speed*m);
    const laneX=nx*(1-blend)+a.vx/velocity*blend;
    const laneY=ny*(1-blend)+a.vy/velocity*blend;
    const future={x:b.x+a.vx*read,y:b.y+a.vy*read};
    const line=q=>((q.x-b.x)*laneX+(q.y-b.y)*laneY)/m;
    let press,cover,best=Infinity;
    for(const q of s.teams[team]){
      if(q.gk||q.recover>0)continue;
      const d=dist(q,b)/m;
      // A beaten player has to turn. Pass the runner on instead of chasing
      // from the wrong side while a closer teammate stays in formation.
      const behind=clamp(-line(q),0,3);
      // Pass the press on when the selected teammate is already running
      // past the carrier. Judge the closest approach from actual velocity,
      // not the control direction. Do not fight an explicit Press command.
      let leaving=0;
      if(!team&&q===s.user&&!s.press&&s.rivalBlock&&!s.drill&&!s.setPiece&&!s.kickoffTaker&&d>2.5){
        const x=(b.x-q.x)/m,y=(b.y-q.y)/m;
        const u=(a.vx-q.vx)/m,v=(a.vy-q.vy)/m;
        const opening=(x*u+y*v)/d;
        const miss=Math.abs(x*v-y*u)/(Math.hypot(u,v)||1);
        const running=clamp((Math.hypot(q.vx,q.vy)/m-3.4)/1.8,0,1);
        const away=clamp((opening+.5)/3,0,1)*Math.max(running,clamp((s.held-.18)/.42,0,1));
        const across=running*clamp((miss-1.5)/2.8,0,1);
        leaving=Math.max(away,across)*clamp((d-2.5)/2,0,1);
      }
      // Pass a runner on when the first defender's momentum carries
      // him the wrong way and the second defender is actually goal-side.
      const overtaken=team&&skill&&!s.drill&&q===old?.press&&old.cover&&line(old.cover)>1.5&&
        dist(old.cover,b)<10*m&&speed>3?clamp(behind-.2,0,1):0;
      const cost=.55*d+.45*dist(q,future)/m+behind*threat+4.5*overtaken+6*leaving
        -(q===old?.press?1.15:0);
      if(cost<best){best=cost;press=q}
    }
    if(!press)return null;
    const gap=dist(press,b)/m;
    const front=clamp((range/m-26)/12,0,1);
    const time=clamp((gap-.7)/(12-4*drive),0,read);
    const buffer=clamp((gap-1.7)*.28,0,1.7)+drive*.7;
    const x=b.x+a.vx*time+laneX*buffer*m;
    const y=b.y+a.vy*time+laneY*buffer*m;
    const sprint=[5.65,6.75,7.7][skill]-(team&&s.kid?.28:0)+box*(1.4-.53*skill);
    const beaten=line(press)<0;
    const limit=sprint-front*(1.75-skill*.42)+drive*(.85+front*1.85);
    // Ease off when trailing a winger who shields the ball. When the
    // ball comes across the defender on an inside cut, close on the ball.
    const bodyGap=dist(press,a)/m;
    const brakeGap=gap-drive*(1-cut)*Math.max(0,gap-bodyGap);
    const pace=clamp(1.7+gap*.37+(1.35+box)*threat+(beaten?.6:0)+drive,2.3,
      Math.min(limit,Math.max(2.3,1.9*brakeGap+1.5-1.6*drive)));
    const close=move(press,local(press,x),y,rateFor(pace));

    // The second player protects the route inside. Leave the ball-side
    // passing option open when the carrier draws a marker out of the line.
    const distance=Math.min(range*.55,(5.8+clamp(gap*.28,0,3.4))*m);
    const cx=b.x+laneX*distance+a.vx*.24,cy=b.y+laneY*distance+a.vy*.24;
    best=Infinity;
    for(const q of s.teams[team]){
      if(q===press||q===committed||q.gk||q.recover>0||line(q)<1.6)continue;
      // Prefer inside cover when a fullback or the near centre back
      // challenges from the flank. Avoid chasing from the same side.
      const outside=(q.y-b.y)*(b.y-mid)>0&&Math.abs(b.y-mid)>5*m;
      const cost=Math.hypot(q.x-cx,q.y-cy)/m+(outside?4*box:0)-(q===old?.cover?1.6:0);
      if(cost<best){best=cost;cover=q}
    }
    let support=null;
    if(cover){
      const recovery=clamp(2.55+.24*best+1.3*threat+box+drive,3,sprint-.85*front+1.55*drive);
      // On easy, a covering runner already behind the carrier cannot
      // sprint sideways at full pace as well. Leave front-on pressure intact.
      const behind=clamp((a.x-cover.x)/m,0,1);
      const across=clamp((Math.abs(cover.y-a.y)/m-3)/2,0,1);
      const late=team&&skill===0?drive*behind*across:0;
      const coverPace=recovery-late*Math.max(0,recovery-5.4);
      support=move(cover,local(cover,cx),cy,rateFor(coverPace));
    }
    return {carrier:a,press,close,cover,support,threat,box,next:(s.motionTime??s.clock)+[.26,.18,.115][skill]*(1-.38*drive)};
  }
  // The first defender decides whether to stay on his feet or commit.
  // Recovering end-on to a winger without cover is different from stepping
  // out when a teammate can pick up the inside run.
  function approach(s,d,old){
    const a=d.carrier,p=d.press,b=s.ball,m=pitch.unit;
    const gx=pitch.right-b.x,gy=mid-b.y,range=Math.hypot(gx,gy)||1;
    const nx=gx/range,ny=gy/range,side=Math.sign(b.y-mid);
    const wide=clamp((Math.abs(gy)/m-11)/9,0,1);
    const since=old?.carrier===a&&old.since!=null?old.since:s.motionTime;
    const gap=dist(p,b)/m,along=((p.x-b.x)*nx+(p.y-b.y)*ny)/m;
    const alone=!d.cover||dist(d.cover,d.support)>6*m;
    const shield=s.rivalBlock==='screen'?.16:s.rivalBlock==='press'?-.1:0;
    const time=.22+.08*wide+.12*Number(alone)+shield-.12*urgency(s);
    const delay=(alone||wide>.4||s.rivalBlock==='screen')&&range>20*m&&
      gap<10&&along>1.5&&s.motionTime-since<time;
    d.since=since;
    d.action=delay?'delay':along<0?'recover':'close';
    if(d.cover&&wide){
      // Stay inside the pressing fullback. Two players running straight
      // to the touchline would leave the cutback lane free.
      d.support.y-=side*wide*2.1*m;
    }
    if(delay){
      const look=clamp(gap/20,.12,.32),stand=(1.6+.24*wide)*m;
      const x=b.x+a.vx*look+nx*stand,y=b.y+a.vy*look+ny*stand*(1-.48*wide)-side*wide*.3*m;
      d.close=move(p,local(p,x),y,rateFor(clamp(1.5+.55*gap,2.8,5.8)));
      return;
    }
    // A reachable, exposed touch can invite a poke. Use the same lunge
    // as the human player. The boot cannot retarget if the carrier turns.
    if(s.held<.55||s.shield>0||p.tackle>0||p.cooldown>0||gap<1.05||gap>2.1||
       b.z>.42*m||range<16.5*m&&alone)return;
    const dx=(b.x-p.x)/(gap*m),dy=(b.y-p.y)/(gap*m);
    const exposed=((a.x-b.x)*dx+(a.y-b.y)*dy)/m;
    const approach=(p.vx*dx+p.vy*dy)/m;
    const closing=approach-(a.vx*dx+a.vy*dy)/m;
    if(exposed<.34||approach<-.2||approach>4.3||closing<1.1||
        p.dx*dx+p.dy*dy<.38||gap>1.3+.2*closing)return;
    const lead=clamp((gap-.85)/closing,.04,.16);
    d.challenge={x:b.x+a.vx*lead-p.x,y:b.y+a.vy*lead-p.y};
    d.action='tackle';
  }
  // Read the flight once for the entire defence, independent of the
  // selected target and of which team is first in the movement loop.
  function readCorner(s,f){
    const m=pitch.unit,b=s.ball,vz=f.vz/m;
    // Predict a playable point just before the first bounce, including spin.
    const fall=(vz+Math.sqrt(vz*vz+19.62*b.z/m))/9.81-.12;
    const point=f.contest=window.BallPhysics.sample(b,f,Math.max(0,fall));
    const team=1-f.from.team,backs=s.teams[team].slice(1,6);
    const closestTo=at=>(a,q)=>dist(a,at)<dist(q,at)?a:q;
    const marker=f.marker=backs.reduce(closestTo(point));
    // A well placed marker can step in front. A late arrival screens
    // the near side instead of running through the receiving player.
    const skill=team?level(s):1;
    const gap=dist(marker,point)/m;
    f.offset=clamp(.45+(gap-2.1)*.47-.08*skill,.23,1.85);
    // Close from the delivery side when possible. Coming from inside the
    // box means following the runner instead of getting across his path.
    f.across=clamp((marker.y-point.y)/m*.4+Math.sign(b.y-mid)*1.08,-1.12,1.12);
    const runner=s.teams[f.from.team].slice(1).reduce(closestTo(point));
    if(dist(runner,point)<6*m&&local(marker,runner.x)<pitch.left+16*m&&Math.abs(point.y-mid)<18*m){
      f.runner=runner;
      f.cover=backs.filter(q=>q!==marker).reduce(closestTo(runner));
    }
  }
  // Position between the threat and the goal. Keep cover deeper than
  // the marker, who can close down the near side after the first touch.
  function screenCorner(p,at,metres,lateral,speed){
    const x=local(p,at.x),dx=pitch.left-x,dy=mid-at.y;
    const k=Math.min(.6,metres*pitch.unit/(Math.hypot(dx,dy)||1));
    return move(p,x+k*dx,at.y+k*dy+lateral*pitch.unit,rateFor(speed));
  }
  // A wide attack needs staggered runs, not a row of players waiting
  // across the box. Read the same picture for all runners before anyone
  // moves. Keep the chosen runs through the delivery, never a restart.
  function wideRuns(s,old){
    const f=s.flight,m=pitch.unit;
    if(s.drill||s.setPiece||s.kickoffTaker||s.ballControl?.corner)return null;
    const pass=f?.kind==='pass'&&!f.restart;
    if(pass&&f.from===old?.carrier)return old;
    // Read our own pass out to the wing as it travels. A loft can still
    // be contested, so wait for control. Keep the beginner routes intact.
    const a=s.owner||(pass&&!f.loft&&!f.through&&f.receiver);
    if(!a)return null;
    const wing=a.slot===8||a.slot===10;
    const support=s.level===1&&!s.possession&&wing;
    // The opposition attacks to the left. Read a forward diagonal
    // towards the touchline before committing the runners. On easy,
    // wait for control so the human back line has time to recover.
    const diagonal=!s.owner&&s.possession===1&&s.level>0&&wing&&
      f.elapsed>=(s.level===1?.22:.15)&&f.vx<0&&f.vy*(a.y-mid)>0;
    if(!s.owner&&!support&&!diagonal)return null;
    const b=s.owner?s.ball:f.meet||f;
    const flank=Math.sign(b.y-mid),width=Math.abs(b.y-mid)/m;
    const depth=(pitch.right-local(a,b.x))/m;
    if(diagonal&&(depth>30||
        s.teams[0].some(q=>dist(q,b)<4*m)))return null;
    const same=old?.carrier===a&&old.flank===flank;
    // A winger can release an inside runner a little before reaching
    // the outer edge of the penalty area. A metre of hysteresis keeps
    // that run stable and still frees the middle on an inward dribble.
    const edge=support?16.5:16.5+pitch.halfGoal/m;
    if(a.gk||width<edge+(same?-1:1)||depth>(same?43:40))return null;
    if(same&&old.next>s.motionTime)return old;

    // Judge the second-last opponent and leave half a stride onside.
    // The referee still checks actual positions at the moment of release.
    const opponents=s.teams[1-a.team];
    const limit=(a.team?1000:0)+window.Referee.offsideLine(s,a.team)-.85*m;
    const runs=[],left=(a.team?1:-1)*flank>0;
    // Preserve a beginner's recovery window even when all three forwards
    // break at once. Team-mates on the human side always make the run.
    const effort=a.team?[s.kid?.63:.7,.86,1][level(s)]:1;
    // Compare adjacent pockets within one assigned lane. A marker beside
    // the target matters more than a player screening a possible loft.
    function send(slot,d,across,pace){
      const p=s.bySlot[a.team][slot];
      if(!p||p===a)return;
      let best=-Infinity,targetX,targetY;
      const prev=same&&old.runs[slot];
      for(const [back,shift] of pockets){
        const u=Math.min(limit,pitch.right-(d+back)*m);
        const x=local(p,u),y=mid+flank*(across+shift)*m;
        const dx=x-b.x,dy=y-b.y,len2=dx*dx+dy*dy||1;
        let room=4.5*m,lane=2.1*m;
        for(const q of opponents){
          const qx=q.x+q.vx*.24-b.x,qy=q.y+q.vy*.24-b.y;
          room=Math.min(room,Math.hypot(qx-dx,qy-dy));
          const t=(qx*dx+qy*dy)/len2;
          if(t>.1&&t<1)lane=Math.min(lane,Math.hypot(qx-t*dx,qy-t*dy));
        }
        // If the defence steps up, two staggered runs can wind up level.
        // Keep a few metres between runners even on a high line.
        let spacing=4;
        for(const t of runs)if(t)spacing=Math.min(spacing,Math.hypot(x-t.x,y-t.y)/m);
        const score=(room+lane*.85)/m-.44*(Math.abs(shift)+Math.abs(back))-2*(4-spacing)
          -(prev?Math.min(.9,Math.hypot(x-prev.x,y-prev.y)/m*.22):0);
        if(score>best){best=score;targetX=u;targetY=y}
      }
      runs[slot]=move(p,targetX,targetY,rateFor(pace*effort));
    }
    // On the early run the nine pins a centre back close to the middle,
    // leaving a second lane for the near midfielder to attack at pace.
    // The far midfielder still sits deeper for the cutback.
    const build=clamp((depth-16)/23,0,1);
    send(9,Math.max(7,depth-11),support?0.5:3.3,6.75);
    send(left?10:8,Math.max(9,depth-7),-6.6-build*11,6.25);
    const pocket=support?Math.max(11,depth-10):Math.max(14,depth-4);
    // Leave a covering midfielder in the second line of alternate
    // systems. The 10 attacks both sides of a 4-2-3-1.
    const double=!a.team&&s.system===1;
    send(double?7:left?6:7,pocket,(support?5.5:7.6)+build*2,support?7.15:5.7);
    if(!a.team&&s.system){
      const outlet=double?left?6:5:left?7:6;
      send(outlet,Math.max(22,depth+7),double?6:-3-build*6,4.75);
    }else send(left?7:6,Math.max(19,depth+3),-2.5-build*6,4.75);
    return {carrier:a,flank,runs,next:s.motionTime+.22};
  }
  const pockets=[[0,0],[0,2.2],[0,-2.2],[2.4,0],[-2.4,0]];
  // Read the wing pass in flight. Waiting until the winger's first touch
  // leaves a fullback starting in his own half too far behind the play.
  // Only the human side commits a fullback to this extra run.
  function overlap(s,old){
    const f=s.flight;
    if(!s.eleven||s.possession||s.drill||s.kickoffTaker||s.setPiece||
       s.ballControl?.corner||f?.restart||(f&&f.kind!=='pass'))return null;
    const a=s.owner||f?.receiver;
    if(!a||a.team||![1,4,8,10].includes(a.slot))return null;
    const team=s.bySlot[0],side=a.slot===1||a.slot===8?-1:1;
    const back=team[side<0?1:4],wing=team[side<0?8:10];
    if(!back||!wing)return null;
    const b=f?.meet||f||s.ball,m=pitch.unit,wide=side*(b.y-mid)/m;
    const plan=s.gamePlan||0,keep=plan===1,counter=plan===2;
    const limit=Math.min(pitch.right-4*m,window.Referee.offsideLine(s,0)-1.35*m);
    if(a===back){
      // On the outside pass the winger cuts inside for the return. Leave
      // room for the existing near-post, far-post and cutback runners.
      if(old?.wing!==wing||wide<21||(f?.from||s.previousPass)!==wing)return null;
      const x=Math.min(limit,b.x+(keep?3:counter?10:6)*m);
      const y=mid+side*Math.min(wide-6,keep?19:16)*m;
      // Check short if a marker has already taken the inside channel.
      let room=4*m;
      for(const q of s.teams[1]){
        const dx=q.x+q.vx*.22-x;
        room=Math.min(room,Math.hypot(dx<0?dx*2.5:dx,q.y+q.vy*.22-y));
      }
      const check=Math.min(5*m,(4*m-room)*2);
      return {wing,runner:wing,target:move(wing,x-check,y,rateFor(keep?5.65:6.85))};
    }
    const active=old?.runner===back;
    if(wide<(active?12:16)||wide>(active?29.5:28.5)||b.x<500-12*m||
       b.x>pitch.right-12*m||back.recover>0)return null;
    // In a back four the opposite fullback stays. In a back three it
    // is the middle centre back who must cover, even on a switch of play.
    for(const slot of backLine(s)){
      const q=team[slot];
      if(q===back)continue;
      if(!q||q.sentOff||q.x>b.x)return null;
    }
    const gap=(b.x-back.x)/m;
    if(gap>29||gap<-17||(gap>15&&a.vx>5.6*m))return null;
    // Possession offers a short triangle. In transition stretch the flank.
    const x=Math.min(limit,b.x+(keep?5.5:counter?14:9.5)*m);
    const y=mid+side*clamp(wide+6.5,27,31.75)*m;
    // Vacate the lane when a defender steps across it. A small difference
    // between the entry and exit margins keeps the runner from dithering.
    for(const q of s.players){
      if(q===back||q===wing)continue;
      const px=q.x+q.vx*.22;
      if(px>b.x-2*m&&px<x+2.6*m&&Math.abs(q.y+q.vy*.22-y)<(active?2.3:3.2)*m)return null;
    }
    // Arc outside the carrier's shoulder before accelerating past him.
    const outside=gap>0&&side*(back.y-b.y)<3.5*m;
    const lead=outside?Math.min(x,b.x-1.5*m):x;
    return {wing,runner:back,target:move(back,lead,y,rateFor(keep?6.65:counter?7.65:7.2))};
  }
  // After a parry each team sends one outfielder across the ball's path.
  // Reassess after each bounce rather than assuming where it will go next.
  function chaseParry(s,last){
    const f=s.flight,b=s.ball,m=pitch.unit;
    if(!s.eleven||s.drill||s.owner||f?.kind!=='loose'||!f.parriedBy)return null;
    const same=last?.flight===f&&last.bounces===f.bounces;
    if(same&&last.next>s.motionTime)return last;
    const manual=s.level===2||s.target||s.input.x||s.input.y||s.press||s.contain;
    // A keeper's deflection does not put an offside attacker back onside.
    // Leave a manually controlled player free and send a teammate instead.
    const candidates=s.teams.map(team=>team.filter(q=>!q.gk&&q.recover<=0&&
      !(manual&&q===s.user)&&!s.offside?.[q.team]?.includes(q)));
    const runners=[],targets=[],speed=[7.15,[s.kid?3.85:4.4,5.85,6.8][level(s)]];
    const vz=f.vz||0,air=b.z>0||vz;
    const fall=air?(vz+Math.sqrt(vz*vz+19.62*m*b.z))/(9.81*m):0;
    let ahead=b;
    for(let t=.1;t<1.11;t+=.1){
      const at=air?window.BallPhysics.sample(b,f,Math.min(t,fall)):window.BallPhysics.ground(b,f,t);
      if(at.x<pitch.left||at.x>pitch.right||at.y<pitch.top||at.y>pitch.bottom)break;
      ahead=at;
      if(at.z>1.7*m)continue;
      for(let team=0;team<2;team++){
        if(!targets[team]&&candidates[team].some(q=>canArrive(q,at,t,speed[team],6.8)))
          targets[team]=at;
      }
      if((air&&t>=fall)||(targets[0]&&targets[1]))break;
    }
    for(let team=0;team<2;team++){
      const at=targets[team]||ahead;
      let best=Infinity;
      for(const q of candidates[team]){
        // Allow for momentum and keep the same runner in a close race.
        const cost=Math.hypot(q.x+q.vx*.28-at.x,q.y+q.vy*.28-at.y)/m-
          (same&&q===last.runners[team]?1.2:0);
        if(cost<best){best=cost;runners[team]=q}
      }
      const p=runners[team];
      if(p)targets[team]=move(p,local(p,at.x),at.y,rateFor(speed[team]));
    }
    return {flight:f,bounces:f.bounces,runners,targets,next:s.motionTime+.09};
  }
  // When a forward ball pulls play to one side, the opposite inside
  // midfielder can join the attack late. Stay in that channel across a
  // layoff, checking the actual offside line before each stride.
  function lateArrival(s,last){
    const f=s.flight,m=pitch.unit;
    if(s.level||s.drill||s.setPiece||s.kickoffTaker||s.restartTouch||
       s.ballControl?.corner||s.wideRuns||
       f&&(f.kind!=='pass'||f.restart||f.loft||f.through))return null;
    const b=s.ball;
    let run=last?.runner.team===1&&last.until>s.motionTime?last:null;
    if(!run&&f&&f.elapsed>.15&&f.vx<0&&b.x<pitch.left+61*m&&
        b.x>pitch.left+22*m&&Math.abs(b.y-mid)>3*m){
      const flank=-Math.sign(b.y-mid),runner=s.bySlot[1][flank>0?6:7];
      if(runner&&runner!==f.from&&runner!==f.receiver&&flank*(runner.y-mid)>6*m)
        run={runner,flank,until:s.motionTime+6.6};
    }
    if(!run||run.runner===s.owner||run.runner.sentOff||f?.from===run.runner||run.runner.recover>0)return null;
    const x=Math.max(pitch.left+11*m,-window.Referee.offsideLine(s,1)+1.4*m);
    const y=mid+run.flank*6*m;
    run.target=move(run.runner,1000-x,y,rateFor(s.kid?6.1:6.7));
    return run;
  }
  // A moving interior plays into the centre forward. The same-side
  // winger can cut behind the fullback while the opposite wing stays
  // wide. Keep the run through a layoff, even when the ball crosses
  // the centre. Do not change the receiver or the path of any kick.
  function insideRun(s,last){
    const f=s.flight,m=pitch.unit;
    if(s.possession)return lateArrival(s,last);
    if(s.level!==1||s.gamePlan||s.drill||s.setPiece||
       s.wideRuns||s.kickoffTaker||s.ballControl?.corner||
       f&&(f.kind!=='pass'||f.restart||f.loft||f.through))return null;
    const a=s.owner||f?.receiver,b=f?.meet||f||s.ball;
    if(!a||a.team||b.x<pitch.right-46*m||Math.abs(b.y-mid)>=18*m)return null;
    const active=last&&last.until>s.motionTime;
    let flank=last?.flank;
    if(!active){
      if(!f||f.elapsed>0||a.roleId!=='cf'||!['lm','rm'].includes(f.from.roleId)||
          f.from.vx<m||b.x<pitch.right-41*m||Math.abs(b.y-mid)>11*m||
          Math.abs(f.from.y-mid)<2*m)return null;
      flank=Math.sign(f.from.y-mid);
    }
    const runner=s.bySlot[0][flank<0?8:10];
    if(!runner||runner===f?.from||runner.recover>0||runner===a)return null;
    const x=Math.min(pitch.right-12*m,window.Referee.offsideLine(s,0)-1.55*m);
    const y=mid+flank*8*m;
    // Avoid a covered pocket or asking the winger to double back across
    // the striker. Once committed, track the line as the defence drops.
    if(!active&&(runner.x>x+2*m||flank*(runner.y-mid)<9*m||
        s.players.some(q=>q!==runner&&Math.hypot(x-q.x,y-q.y)<1.6*m)))return null;
    return {runner,flank,until:active?last.until:s.motionTime+4,
      target:move(runner,x,y,rateFor(6.8))};
  }
  // Read an exposed passing lane after the kick. Nobody can know the
  // intended receiver. Test the rolling path in order, stopping when an
  // attacker is likely to touch the ball first. Leave one player to step
  // into a reachable lane and the rest to cover the next pass.
  function readLane(s,old){
    const f=s.flight,b=s.ball,team=1-s.possession;
    if(f?.kind!=='pass'||f.restart||s.restartTouch?.kind==='kickoff'||f.loft||f.through||f.elapsed<.1||
        !s.rivalBlock||s.drill||s.ballControl?.corner)return;
    if(old?.flight===f&&old.next>s.motionTime)return old;
    const skill=team?s.level:1;
    if(skill===1&&f.elapsed<(team?.28:.22))return;
    // A square pass inside a wide trap or a backwards pass can draw out
    // the press. Do not try to attack every ball travelling through midfield.
    const wide=Math.abs(b.y-mid)>14*pitch.unit;
    const across=wide&&(b.y-mid)*f.vy<0&&Math.abs(f.vy)>Math.abs(f.vx);
    const highPress=s.rivalBlock==='press'&&b.x<pitch.left+43*pitch.unit;
    if(team&&!highPress&&!across&&f.vx>0)return;
    const press=s.challengers[team],pace=5.5+.45*skill;
    const next=s.motionTime+(skill===2?.105:.16);
    const speed=Math.hypot(f.vx,f.vy),m=pitch.unit;
    if(!press||speed<6*m)return;
    const along=((press.x-b.x)*f.vx+(press.y-b.y)*f.vy)/speed;
    // A player who already stepped out cannot chase a pass from behind.
    // Rejoin the line after it escapes rather than dragging the midfield.
    const drop=old?.flight===f&&(old.runner===press||old.drop===press)&&along<-m;
    const read={flight:f,next,drop:drop?press:null};
    for(let t=.18;t<(team?.56:.85);t+=.11){
      const point=window.BallPhysics.ground(b,f,t);
      if(point.x<pitch.left||point.x>pitch.right||point.y<pitch.top||point.y>pitch.bottom)break;
      const ahead=s.teams[1-team].some(p=>p!==f.from&&p.recover<=0&&canArrive(p,point,t-.06,7,6.8));
      if(ahead)break;
      let best=Infinity;
      for(const p of s.teams[team]){
        if(p.gk||p.recover>0||p.tackle>0||p===s.user||
           f.elapsed<(f.readTimes?.[p.slot]||0)||!canArrive(p,point,t-(team?.075:0),pace,6.8))continue;
        const cost=dist(p,point)-(old?.runner===p?m*.7:0);
        if(cost<best){best=cost;read.runner=p}
      }
      if(read.runner){
        if(read.runner!==press&&along<0)read.drop=press;
        read.target=move(read.runner,local(read.runner,point.x),point.y,rateFor(pace));
        break;
      }
    }
    return read;
  }
  function mark(s){
    const f=s.flight;
    if(f?.kind==='shot')viewOfShot(s,f);
    if(f?.restart==='corner'&&f.loft&&f.kind==='pass'&&!f.bounces&&
      !f.contest&&f.elapsed>.22)readCorner(s,f);
    // Even a high press needs a moment to read the new direction.
    // Fix the delay from each defender's line of sight at release,
    // independent of the pass destination and the subsequent turn.
    if(s.level===2&&f?.kind==='pass'&&f.from?.team===0&&!s.drill&&!f.restart&&
        !f.loft&&!f.through&&!f.readTimes){
      f.readTimes=s.bySlot[1].map(p=>{
        if(!p)return 0;
        const dx=s.ball.x-p.x,dy=s.ball.y-p.y;
        const facing=(p.dx*dx+p.dy*dy)/(Math.hypot(dx,dy)||1);
        return .16-.06*facing;
      });
    }
    // A settled receiver can turn as the defensive pair trades roles.
    // Carrying into the line or running with the pass brings pressure sooner.
    s.regroup=!!(s.ballControl?.shortReception&&s.owner&&s.held<.42&&
      Math.hypot(s.owner.vx,s.owner.vy)<3.8*pitch.unit);
    s.rebound=chaseParry(s,s.rebound);
    s.challengers=s.rebound?.runners||s.teams.map(team=>closest(s,team[0],s.ball));
    s.passingLane=readLane(s,s.passingLane);
    if(s.passingLane?.runner)s.challengers[1-s.possession]=s.passingLane.runner;
    s.wideRuns=wideRuns(s,s.wideRuns);
    s.overlap=overlap(s,s.overlap);
    s.insideRun=insideRun(s,s.insideRun);
    // Track completed passes only. Keep the pair during the flight,
    // and forget it on a turnover, restart or recovery of a loose ball.
    if(s.owner){
      const last=s.combination;
      if(!s.owner.team||!s.previousPass)s.combination=null;
      else if(last?.owner!==s.owner)s.combination={
        owner:s.owner,from:s.previousPass,
        oneTwo:last?.owner===s.previousPass&&last.from===s.owner
      };
    }
    const team=1-s.possession;
    // Press steers the selected player to the ball. If a teammate is
    // already closer, someone else must cover the inside lane. Reassign
    // a conflicting role immediately, even between normal decisions.
    // A teammate already at a sprint will not hold a second, static
    // marking assignment until he has started to slow down.
    const sprinting=!team&&s.rivalBlock&&s.user&&Math.hypot(s.user.vx,s.user.vy)>4.3*pitch.unit;
    const committed=!team&&(s.press||sprinting)&&(s.owner||!s.target)&&
      !s.drill&&!s.setPiece&&!s.kickoffTaker?s.user:null;
    const prior=s.defence;
    s.defence=organise(s,team,prior,committed);
    if(team&&s.rivalBlock&&!s.drill&&!s.kickoffTaker&&!s.setPiece&&!s.ballControl?.corner&&
        s.defence&&s.defence!==prior)approach(s,s.defence,prior);
    if(s.defence)s.challengers[team]=s.defence.press;
    observeEntry(s);
    s.flankCover=flankCover(s,s.flankCover);
    if(s.wingThreat||s.returnGuard)s.returnGuard=watchReturn(s,s.returnGuard);
    s.marking=trackRunners(s,s.marking,committed);
    if(s.system===1)s.rotation=window.Formations.rotation(s);
  }
  // Step out of a teammate's passing lane. For example, the holding
  // midfielder should let a deliberate return to the keeper through.
  function offer(s,p,rate){
    const run=s.wideRuns?.runs[p.slot]||(s.overlap?.runner===p?s.overlap.target:null)||
      (s.insideRun?.runner===p?s.insideRun.target:null);
    const t=run||shape(s,p,rate,true),f=s.flight;
    // After releasing a pass keep running into the adjacent channel.
    // Keep the pivot and back four available as safer return options.
    const giveAndGo=f?.kind==='pass'?f.from===p:s.owner&&s.held<1.8&&s.previousPass===p;
    // An interior or wide player who feeds the centre forward can keep
    // moving inside to receive the return. Avoid the other runner’s lane.
    const next=f?.kind==='pass'?f.receiver:s.owner;
    if(giveAndGo&&p.team&&!p.sentOff&&!s.drill&&!s.setPiece&&!s.kickoffTaker&&
        !s.ballControl?.corner&&!f?.restart&&!f?.loft&&next?.roleId==='cf'&&p.slot>=6){
      const m=pitch.unit,b=f?.meet||f||s.ball;
      const side=Math.sign(p.y-mid);
      if(b.x<pitch.left+38*m&&p.x<pitch.left+47*m&&Math.abs(b.y-mid)<11*m&&side&&
          (!s.insideRun||s.insideRun.runner===p||s.insideRun.flank!==side)){
        const line=-window.Referee.offsideLine(s,1);
        const u=Math.max(pitch.left+11*m,b.x-6*m,line+m);
        const v=mid+side*(side*(b.y-mid)>3*m?9:6.5)*m;
        if(p.x>u-m)return move(p,local(p,u),v,rateFor(6.8));
      }
    }
    if(giveAndGo&&!run&&p.slot>=6&&(p.team||s.system!==1||p.slot!==6&&!(s.rotation&&p.slot===7))){
      const runner=local(p,p.x),ball=local(p,s.ball.x),wide=p.roleId==='lw'||p.roleId==='rw';
      if(runner>ball-140&&runner<804){
        const flank=Math.sign(p.home.y-mid)||Math.sign(mid-s.ball.y)||1;
        const lateral=wide?clamp(Math.abs(p.y-mid)-23,109,203):p.roleId==='cf'?43:93;
        return move(p,Math.min(823,runner+84),mid+flank*lateral,rateFor(6.8));
      }
    }
    if(f?.kind!=='pass'||p===f.receiver||p===f.from)return t;
    const speed=Math.hypot(f.vx,f.vy)||1,dx=f.vx/speed,dy=f.vy/speed;
    const x=p.x-s.ball.x,y=p.y-s.ball.y;
    const along=x*dx+y*dy,across=y*dx-x*dy;
    if(along<0||along>f.range-f.travel+14||Math.abs(across)>38)return t;
    const side=Math.sign(Math.abs(across)>1?across:(t.y-p.y)*dx-(t.x-p.x)*dy)||1;
    const shift=side*42-across;
    return move(p,local(p,p.x-dy*shift),p.y+dx*shift,rate);
  }
  // Short-pitch defence. Give a stationary receiver time to scan; as the
  // carrier accelerates, meet the run and keep a second player goal-side.
  function contain(s,p,rate){
    const b=s.ball,a=s.owner,skill=level(s);
    const group=s.teams[p.team],pace=[116,141,167][skill];
    const speed=Math.hypot(a.vx,a.vy),h=clamp((915-b.x)/Math.max(1,speed),0,.32);
    const x=b.x+h*a.vx,y=b.y+h*a.vy;
    // A player already beaten should not keep the next defender from stepping up.
    let presser,cost=Infinity;
    for(const q of group){
      if(q.gk||q.recover>0)continue;
      const behind=Math.max(0,b.x-q.x);
      const d=Math.hypot(q.x-x,q.y-y)+behind*1.6+(q.slot===1?27:0);
      if(d<cost){cost=d;presser=q}
    }
    if(p===presser){
      const lead=clamp((dist(p,b)-16)/(speed+pace*.72),0,.39);
      const gap=clamp((s.shield||0)*175,0,68);
      return move(p,local(p,b.x+lead*a.vx+gap),b.y+lead*a.vy*(.5+.22*skill),pace);
    }
    if(p.slot===1||presser===group[1]&&p.slot===4){
      const depth=clamp(.55*(915-x),45,128);
      const u=Math.min(845,x+depth);
      const v=mid+(y-mid)*clamp((915-u)/Math.max(1,915-x),.18,.8);
      return move(p,local(p,u),v,pace*.93);
    }
    const side=p.slot===2?-1:1;
    if(p.slot===2||p.slot===3){
      const near=side*(y-mid)>0;
      return move(p,local(p,Math.min(828,x+(near?29:55))),mid+side*(near?80:94)+(y-mid)*(near?.57:.24),pace*.86);
    }
    return move(p,local(p,x-57),mid+.54*(y-mid),rate*1.14);
  }
  // Judge the space to attack from the actual line, not from the user's
  // choice of defensive plan. In a broken field the ball sets the line.
  function raisedLine(s){
    if(!s.eleven||s.drill||s.kickoffTaker||s.setPiece||s.flight?.restart||s.ballControl?.corner)return null;
    const m=pitch.unit,line=-window.Referee.offsideLine(s,1);
    return line>pitch.left+28*m&&s.ball.x>line+4*m?line:null;
  }
  function target(s,p){
    if(p.gk)return keeper(s,p);
    const b=s.ball,f=s.flight;
    const skill=p.team?level(s):1;
    const rate=p.team?(s.kid?[72,102,140]:[88,114,170])[skill]:s.eleven?(s.kid?130:141):s.kid?145:158;
    const press=s.eleven?s.challengers?.[p.team]:null;
    if(s.rebound&&s.rebound.flight===f){
      if(press===p)return s.rebound.targets[p.team];
    }else if(!s.owner&&(!f||f.kind==='loose')&&(press??closest(s,p,b))===p){
      return move(p,local(p,b.x+(f?.vx||0)*.11),b.y+(f?.vy||0)*.11,rate*1.18);
    }
    if(s.eleven&&f?.restart==='corner'&&f.loft&&f.kind==='pass'&&p.team!==f.from.team&&
        p.slot<=5&&!f.bounces){
      // Stay goal-side on a cross. Read the dropping ball, without
      // inspecting which teammate the opposing player selected.
      const m=pitch.unit;
      if(p===f.marker){
        return move(p,local(p,f.contest.x)-m*f.offset,f.contest.y+m*f.across,rateFor(4.4+skill*.8));
      }
      if(p===f.cover&&f.elapsed>[.72,.58,.44][skill]){
        return screenCorner(p,f.runner,4,0,1.1+.12*skill);
      }
      const pos=local(p,p.x);
      const nearPost=pos<pitch.left+6*m&&Math.abs(p.y-mid)<8*m;
      const focus=f.contest||b;
      // Cover the posts and track the runners adjacent to the contest.
      const depth=nearPost?4.5:9;
      const target=clamp(.75*pos+.25*(pitch.left+depth*m),pitch.left+3*m,pitch.left+13*m);
      const lateral=p.y+clamp((focus.y-p.y)*.12,-1.5*m,1.5*m);
      return move(p,target,lateral,rateFor(1.15));
    }
    if(s.possession===p.team){
      if(!s.eleven)return support(s,p,rate);
      const t=offer(s,p,rate);
      if(p.team&&p.slot>=8){
        // Leave braking room before the kick. A released receiver follows
        // the ball instead of this positioning target.
        const line=raisedLine(s);
        if(line!=null)t.x=Math.max(t.x,line+1.6*pitch.unit);
      }
      return t;
    }
    const lane=s.passingLane;
    if(lane&&lane.flight===f){
      if(p===lane.runner)return lane.target;
      if(p===lane.drop)return defend(s,p,shape(s,p,rate,false));
    }
    const a=s.owner;
    if(!s.eleven&&p.team&&a&&!a.gk&&a.vx>45&&s.held>(.29-.06*skill))return contain(s,p,rate);
    // Keep the two defenders in the shooting lane while the receiver
    // settles the cross. Do not retreat under the open-play passing assist.
    const corner=a&&s.space>0&&s.ballControl?.corner;
    if(corner&&!s.defence){
      if(p===corner.marker){
        const lateral=Math.sign(b.y-mid)*(.93+.58*Math.abs(corner.across));
        return screenCorner(p,b,1.36,lateral,1.2);
      }
      if(p===corner.cover)return screenCorner(p,b,4,0,1.55);
    }
    if(s.eleven&&s.defence){
      const d=s.defence;
      if(d.press===p)return d.close;
      if(d.cover===p)return d.support;
      const t=shape(s,p,Math.max(rate,rateFor(3.55+1.55*d.threat)),false);
      // When a centre back steps out, tuck in the near fullback and drop
      // the far side. Leave space for a genuine switch to the far wing.
      if(p.slot<=4&&d.box>0){
        const side=Math.sign(p.home.y-mid),same=side*(b.y-mid)>0;
        const full=p.roleId==='lb'||p.roleId==='rb';
        const drop=d.box*(.45+.55*d.threat);
        const depth=clamp(local(p,b.x)-pitch.left-3*pitch.unit,6*pitch.unit,15*pitch.unit);
        const width=full&&same?clamp(Math.abs(b.y-mid)+2*pitch.unit,9*pitch.unit,18*pitch.unit):
          (full?9:3.4)*pitch.unit;
        t.x+=(local(p,pitch.left+depth)-t.x)*drop;
        const screen=!full&&!same?clamp((b.y-mid)*.45,-4*pitch.unit,4*pitch.unit):side*width;
        t.y+=(mid+screen-t.y)*drop;
        t.speed=Math.max(t.speed,rateFor(6.85*drop));
      }
      return p.team?coverRun(s,p,t):defend(s,p,t);
    }
    const x=local(p,b.x),y=b.y-mid;
    // Give the receiver room to make a decision. Defenders still block a pass
    // that is played straight at them, and do not retreat through the goal.
    if(p.team&&s.regroup)return shape(s,p,rate,false);
    const reading=f?.kind==='pass'&&(skill===0||skill===1&&f.elapsed<.22||
      f.elapsed<(f.readTimes?.[p.slot]||0));
    const holding=p.team&&(a&&s.space>0||reading);
    if(holding){
      const dx=p.x-b.x,dy=p.y-b.y,d=Math.hypot(dx,dy)||1;
      // A defender can hold a side-on stance, but should never back
      // away from an incoming pass to make it safe for the receiver.
      const gap=s.eleven?(a?(skill?21:29):0):(skill?81:110);
      if(d<gap){
        return move(p,local(p,b.x+dx*gap/d),b.y+dy*gap/d,rate);
      }
      if(!s.eleven&&p.slot===4)return move(p,clamp(x+80,335,654),mid-y*.35,rate*.72);
    }
    // The closest player steps out, everyone else stays in a different lane.
    if(!holding&&(a&&!a.gk||f?.kind==='pass')&&(press??closest(s,p,b))===p){
      const d=dist(p,b);
      const dt=s.eleven?clamp((d-9)/150,0,.22+.08*skill):clamp((d-33)/420,0,.14+.066*skill);
      let tx=b.x+dt*(a?.vx??f?.vx??0),ty=b.y+dt*(a?.vy??f?.vy??0);
      if(a&&d<(s.eleven?30:87)&&(p.x-a.x)*a.dx+(p.y-a.y)*a.dy<(s.eleven?-3:-8)){
        const side=(p.y-a.y)*a.dx>(p.x-a.x)*a.dy?1:-1;
        const step=s.eleven?11:38;tx-=a.dy*step*side;ty+=a.dx*step*side;
      }
      return move(p,local(p,tx),ty,rate*(s.kid&&p.team?1:1.07));
    }
    if(s.eleven)return defend(s,p,shape(s,p,rate,false));
    if(p.slot===1){
      return move(p,clamp(x-155,170,433),mid+clamp(y*.35,-72,72),rate);
    }
    if(p.slot===4){
      return move(p,clamp(x+30,365,677),mid-y*.31,rate*.91);
    }
    const side=p.slot===2?-1:1;
    const near=side*y>0;
    const u=clamp(x-(near?61:98),194,570);
    const v=mid+side*(x<350?84:128)+y*.27;
    return move(p,u,v,rate);
  }

  // Survey the next pass before taking a touch. A marker can accelerate
  // into a lane after this glance. Use observed positions and a short
  // projection until the carrier has had time to look up again.
  function scan(s,p){
    const c=s.ballControl;
    if(c?.player!==p)return;
    const old=c.opponents;
    if(old&&s.motionTime-old.at<(s.level===2?.54:.7))return old;
    return c.opponents={at:s.motionTime,
      players:s.teams[0].map(q=>({x:q.x,y:q.y,vx:q.vx,vy:q.vy,gk:q.gk}))};
  }
  // Clearance along a proposed pass. Defenders behind the kick do not
  // obstruct it. Account for their visible movement during the ball's travel.
  function gap(s,x,y,shot,seen){
    const b=s.ball,dx=x-b.x,dy=y-b.y,dd=dx*dx+dy*dy||1;
    let result=170;
    const age=seen?s.motionTime-seen.at:0;
    for(const p of seen?.players||s.teams[0]){
      if(shot&&p.gk)continue;
      const t=((p.x-b.x)*dx+(p.y-b.y)*dy)/dd;
      if(t<0||t>1+64/Math.sqrt(dd))continue;
      const lead=clamp(age+t*Math.sqrt(dd)/(s.eleven?(shot?284:192):shot?725:505),0,s.eleven?.51:.23);
      const px=p.x+(p.vx||0)*lead,py=p.y+(p.vy||0)*lead;
      const k=clamp(((px-b.x)*dx+(py-b.y)*dy)/dd,0,1);
      result=Math.min(result,Math.hypot(px-b.x-k*dx,py-b.y-k*dy));
    }
    return result;
  }
  // Read the same lead, weight and runner velocity as the actual kick.
  // A free lane to the receiver's feet says little about the space beyond.
  function throughGap(s,q,t,skill){
    const m=pitch.unit;
    if(!t||q.x-t.x<3*m||q.vx>2.5*m)return 0;
    // Allow the keeper time to come out, especially on a long diagonal.
    // This is a judgement at release. No change to speed or interception.
    const time=Math.max(dist(t,s.ball)/(17*m),dist(t,q)/(7.4*m));
    if(dist(t,s.teams[0][0])<(1.4+3.25*time)*m)return 0;
    const width=gap(s,t.x,t.y,false);
    return width>(skill===2?3.2:2)*m?width:0;
  }
  // The lane to a marked forward's feet may be closed even when a
  // diagonal into his path is open. Compare those destinations first.
  function breakLine(s,skill){
    const line=raisedLine(s),b=s.ball,m=pitch.unit,power=.6;
    if(line==null||b.x>line+40*m)return null;
    let runner,best=-Infinity;
    for(const q of s.teams[1]){
      if(q===s.owner||q.slot<8||q.recover>0||q.x<line||b.x-q.x<4*m||dist(q,b)>314)continue;
      const t=window.Five.throughPoint(s,q,power);
      if(!t||t.x>line-m)continue;
      const width=throughGap(s,q,t,skill);
      if(!width)continue;
      const value=(b.x-t.x)*.55-Math.abs(t.y-mid)*.16-dist(t,b)*.14+width*.6;
      if(value>best){runner=q;best=value}
    }
    return runner?{kind:'pass',receiver:runner,through:true,power}:null;
  }
  // A forward lane can be tracked while receiving. Switching across the
  // body needs another touch. A low block can break early while a high
  // press offers a closer wall pass. A planned run inside the winger is
  // already in view when the diagonal reaches him.
  function firstLook(s,p,q,d,pressure){
    const m=pitch.unit,c=s.ballControl;
    const length=dist(q,p)||1,x=(q.x-p.x)/length,y=(q.y-p.y)/length;
    const facing=p.dx*x+p.dy*y,visible=facing>.55;
    if(s.held>=.72)return {ready:true,visible};
    const pace=c?.player===p?Math.hypot(c.tx||0,c.ty||0):0;
    const turn=pace>m?clamp(.5-.5*(x*c.tx+y*c.ty)/pace,0,1):.5;
    const press=s.rivalBlock==='press',counter=s.rivalBlock==='screen'&&!s.previousPass;
    const outlet=d<16*m&&facing>(press?.25:.4)&&turn<(press?.6:.48);
    const runner=visible&&turn<.64&&p.x-q.x>4*m&&d<(counter?31:25)*m;
    const wide=s.wideRuns;
    const cross=wide?.carrier===p&&wide.runs[q.slot]&&facing>-.1&&q.x<pitch.left+26*m;
    const back=q===s.previousPass&&d<15*m&&pressure<3.2*m;
    if((outlet||back||runner||cross)&&s.ball.z<.45*m)return {ready:true,visible};
    const across=clamp((.5-facing)/1.5,0,1);
    const distance=clamp((d/m-13)/16,0,1);
    const time=(s.level===2?.31:.39)+.12*turn+.12*across+.12*distance;
    return {ready:s.held>=time,visible};
  }
  // Bay City can take more risk when chasing, keep the ball when ahead.
  // The clock is normalized to the selected length, including short games.
  function urgency(s){
    if(s.half!==2)return 0;
    return Math.sign(s.score[0]-s.score[1])*clamp((s.clock/s.seconds-1)*1.35,0,1);
  }
  // When receiving at an angle, look across the box for a teammate
  // with a better view of goal before taking a pressured long shot.
  function squareOption(s,range){
    const m=pitch.unit,b=s.ball,a=s.owner;
    if(b.z>.28*m||range<14*m||range>25*m||Math.abs(b.y-mid)<4*m)return null;
    let pick,best=0;
    for(const q of s.teams[1]){
      if(q===a||q.gk||q.sentOff||q.recover>0||window.Referee.isOffside(s,a,q))continue;
      const d=dist(q,b);
      if(d<6*m||d>23*m)continue;
      const lead=Math.max(Math.min(.39,d/440),Math.hypot(q.vx,q.vy)/(16*m));
      const x=q.x+q.vx*lead,y=q.y+q.vy*lead;
      if(Math.abs(y-mid)>8.5*m||x<pitch.left||x>pitch.left+19*m)continue;
      const better=(range-Math.hypot(x-pitch.left,y-mid)+.32*(Math.abs(b.y-mid)-Math.abs(y-mid)))/m;
      if(better<4.5)continue;
      const space=gap(s,x,y,false);
      if(space<2.4*m||s.teams[0].some(p=>Math.hypot(x-p.x,y-p.y)<2.6*m))continue;
      const quality=better+.6*Math.min(5,space/m)-.1*d/m;
      if(quality>best){best=quality;pick=q}
    }
    return pick?{kind:'pass',receiver:pick,power:.48,through:false}:null;
  }
  function attack(s){
    const a=s.owner,b=s.ball,g=s.teams[0][0],skill=level(s);
    const speed=s.eleven?(s.kid?[116,132,148]:[123,144,164])[skill]:(s.kid?[86,94,131]:[106,112,156])[skill];
    const goalDist=Math.hypot(b.x-85,b.y-mid);
    let pressure=400;
    for(const q of s.teams[0])pressure=Math.min(pressure,dist(q,b));
    const read=s.rivalBlock&&!s.drill&&!s.setPiece&&!s.kickoffTaker&&!s.ballControl?.corner;
    const seen=read?scan(s,a):null;
    const pressured=pressure<111;
    const settled=s.held>(s.kid ? .58 : .46)-skill*.105;
    const urgent=pressure<66&&s.held>[.31,.285,.13][skill];
    const heading=s.eleven&&s.level>0&&s.previousPass&&s.ballControl?.header&&b.z>1.22*pitch.unit&&
      Math.max(gap(s,85,mid-pitch.corner,true),gap(s,85,mid+pitch.corner,true))>.41*pitch.unit;
    const ready=settled||urgent||heading;
    const range=s.eleven?[160,168,186][skill]+(pressured?27:0):[175,184,215][skill]+(pressured?[36,42,58][skill]:0);
    const canShoot=ready&&goalDist<range&&Math.abs(b.y-mid)<Math.max(54,(b.x-85)*.83);
    if(ready&&s.eleven&&!s.drill&&!s.setPiece&&!s.kickoffTaker&&
        !s.ballControl?.corner&&!s.lastPlay&&!heading){
      const square=squareOption(s,goalDist);
      const spotted=q=>!skill||firstLook(s,a,q,dist(a,q),pressure).ready;
      if(square&&spotted(square.receiver))return square;
      const m=pitch.unit;
      // The centre forward can return a pass into space for
      // the runner who found him. Check the actual lead rather than
      // passing to feet behind the run. Leave the keeper time to come out.
      if(a.roleId==='cf'&&goalDist>16*m&&goalDist<34*m&&s.held<1.2){
        const q=s.previousPass,power=.42;
        if(q?.team===1&&q.slot>=6&&!q.sentOff&&!(q.recover>0)&&q.vx<-2*m&&dist(a,q)>4*m&&
            dist(a,q)<22*m&&!window.Referee.isOffside(s,a,q)){
          const t=window.Five.throughPoint(s,q,power);
          if(t&&spotted(q)&&Math.abs(t.y-mid)<11*m&&Math.hypot(t.x-pitch.left,t.y-mid)<goalDist-m&&
              throughGap(s,q,t,skill)>2.25*m)return {kind:'pass',receiver:q,through:true,power};
        }
      }
      // Use a clear approach to get closer before shooting from distance.
      if(canShoot&&goalDist>(skill?18:14.5)*m&&pressure>(skill?3:1.65)*m&&
          s.held<(skill?1.5:2.1)&&b.z<.4*m){
        const x=b.x-4*m,y=b.y+(mid-b.y)*.16;
        if(gap(s,x,y,false)>1.4*m)return {kind:'carry',x,y,speed};
      }
    }
    if(canShoot){
      // Compare both corners. In a tight angle the near side may be blocked.
      const corner=[-1,1].map(side=>{
        const y=mid+side*(s.eleven?pitch.corner-2+skill:s.kid?48:52+skill),free=gap(s,85,y,true);
        return {y,free,value:Math.abs(y-g.y)-Math.max(0,48-free)*2+s.random()*20};
      }).sort((a,b)=>b.value-a.value)[0];
      if(corner.free>(s.eleven?14:32)||goalDist<114||s.held>1.55){
        let scatter=s.eleven?(s.kid?17:15)-skill*4:(s.kid?39:30)-skill*9;
        if(skill&&s.eleven&&!s.drill&&!s.setPiece&&!s.ballControl?.corner&&!heading){
          const m=pitch.unit;
          // A long shot has more time to drift. A defender closing in
          // or turning across the shooting line costs control. Use the same
          // draw as a clean strike and keep the selected corner and pace.
          const rushed=clamp((3.6-pressure/m)/2.6,0,1);
          const distance=clamp((goalDist/m-14)/10,0,1);
          const x=pitch.left-b.x,y=corner.y-b.y;
          const turn=clamp(1-(x*a.dx+y*a.dy)/(Math.hypot(x,y)||1),0,1);
          scatter+=m*(.72*rushed+.8*distance+.65*turn);
        }
        return {kind:'shot',y:corner.y+(s.random()-.5)*scatter,power:.43+skill*.14+s.random()*.23};
      }
    }
    if(ready){
      const opening=s.eleven&&breakLine(s,skill);
      if(opening)return opening;
      let pick=null,value=-Infinity;
      const rush=read?urgency(s):0;
      const escape=read?clamp((4*pitch.unit-pressure)/(2.5*pitch.unit),0,1):0;
      // After A → B → A, look for a third player or carry into space.
      // B remains an outlet under close pressure or after a longer hold.
      const repeat=s.eleven&&s.combination?.oneTwo?
        115*clamp((pressure/pitch.unit-1.4)/3,0,1)*clamp((1.7-s.held)/.8,0,1):0;
      for(const q of s.teams[1]){
        if(q===a||q.gk||s.eleven&&window.Referee.isOffside(s,a,q))continue;
        const d=dist(q,b);
        if(d<73||d>(s.eleven?314:413))continue;
        const look=read?firstLook(s,a,q,d,pressure):null;
        if(look&&!look.ready)continue;
        const ahead=b.x-q.x,free=gap(s,q.x,q.y,false,look?.visible?null:seen);
        // An urgent outlet can look viable before a marker steps in.
        if(free<(s.eleven?17:27)+skill*4-5*escape-3*rush)continue;
        const score=ahead*(.55+.18*rush)+Math.min(85,free)*(.7-.15*rush)-Math.abs(q.y-mid)*.14-d*.10+
          s.random()*31-(s.previousPass===q?repeat:0);
        if(score>value){value=score;pick=q}
      }
      const threshold=(pressured?6:102)-Math.min(50,s.held*22);
      // Take an open lane before recycling to the same player behind
      // us. A forward one-two or third-player run remains available.
      if(read&&pick&&pick===s.previousPass&&s.held<1.35&&pressure>3.8*pitch.unit&&
          pick.x>=b.x&&Math.abs(pick.y-b.y)<18*pitch.unit&&
          goalDist>24*pitch.unit&&gap(s,b.x-5*pitch.unit,b.y,false)>2.4*pitch.unit)
        pick=null;
      if(pick&&value>threshold){
        const long=pick.x>293&&b.x-pick.x>38&&gap(s,pick.x-95,pick.y,false)>46&&s.random()<.22+.14*skill;
        const power=.38+skill*.11+s.random()*.28;
        let through=long;
        if(s.eleven){
          const m=pitch.unit,depth=(pick.x-pitch.left)/m;
          const central=depth>15&&depth<34&&Math.abs(pick.y-mid)<13*m&&b.x-pick.x>4*m;
          through=(long||central)&&throughGap(s,pick,window.Five.throughPoint(s,pick,power),skill)>0;
        }
        return {kind:'pass',receiver:pick,through,power};
      }
    }
    // Probe a few short dribble lanes. Retain the current heading if two
    // routes are similarly safe, so a change of direction stays readable.
    let best=-Infinity,x=140,y=mid;
    const ideal=Math.atan2(mid-a.y,Math.max(25,a.x-129));
    for(const offset of [0,-.68,.68,-1.2,1.2]){
      const h=clamp(ideal+offset,-1.52,1.52);
      const u=clamp(a.x-110*Math.cos(h),132,867);
      const v=clamp(a.y+110*Math.sin(h),121,568);
      const free=gap(s,u,v,false);
      const cost=Math.hypot(u-125,v-mid)+Math.max(0,76-free)*(1.35+skill*.46);
      const score=-cost+(a.dy*Math.sin(h)-a.dx*Math.cos(h))*16;
      if(score>best){best=score;x=u;y=v}
    }
    return {kind:'carry',x,y,speed};
  }
  return {target,attack,mark,sight};
})();
