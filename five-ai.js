// Off-ball decisions use a mirrored x-axis: each team's own goal is at 85.
// Nothing in these functions moves the players or awards a tackle / catch.
window.FiveAI=(()=>{
  'use strict';
  const mid=344,pitch=window.PitchScale;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const local=(p,x)=>p.team?1000-x:x;
  const move=(p,x,y,speed)=>({x:local(p,clamp(x,100,900)),y:clamp(y,102,586),speed});
  const level=s=>clamp(s.level,0,2);
  // A keeper can adjust his angle before the kick. React to the actual
  // flight only after the reaction delay, with no knowledge of the aim input.
  function keeper(s,p){
    const b=s.ball,f=s.flight,x=local(p,b.x);
    const skill=p.team?level(s):1;
    if(s.eleven){
      // Start on the angle, then react to the kick. The glove reach grows
      // during the dive, without enlarging a standing keeper's reach.
      if(f?.kind==='shot'&&f.vx*(p.team?1:-1)>1){
        const delay=p.team?[s.kid?.30:.27,.215,.16][skill]:[.15,.21,.25][s.level];
        if(f.restart==='penalty'){
          return {x:p.x,y:mid+(f.guess||0)*pitch.halfGoal,speed:177,
            dive:f.guess?clamp((f.elapsed-.04)/.24,0,1):0};
        }
        // The wall briefly obscures a direct shot on its side.
        const screened=f.wall&&Math.sign(f.y-mid)===-Math.sign(p.y-mid);
        const extra=screened?(p.team?[.23,.18,.11][skill]:.15):0;
        if(f.elapsed<delay+extra)return {x:p.x,y:p.y,speed:0};
        const t=clamp((p.x-b.x)/f.vx,0,.95);
        const y=clamp(b.y+t*f.vy,pitch.goalTop+1,pitch.goalBottom-1);
        const pace=p.team?[s.kid?87:92,108,126][skill]:[121,107,95][s.level];
        return {x:p.x,y,speed:pace,dive:clamp((.33-t)/.23,0,1)*clamp(Math.abs(y-p.y)/9,0,1)};
      }
      const gap=Math.max(30,x-85);
      const step=s.possession===p.team?clamp(.145*gap,27,90):clamp(9+.035*gap,12,29);
      return {x:local(p,85+step),y:mid+clamp((b.y-mid)*step/gap,-21,21),speed:116};
    }
    const delay=(p.team&&s.kid ? .31 : .26)-skill*.021+
      (p.team?[.15,.121,0][s.level]:0);
    if(f?.kind==='shot'&&f.vx*(p.team?1:-1)>1){
      if(f.elapsed<delay)return {x:p.x,y:p.y,speed:0};
      const t=clamp((p.x-b.x)/f.vx,0,.48);
      const target=move(p,local(p,p.x),clamp(b.y+t*f.vy,276,412),
        (p.team&&s.kid?92:119)+skill*23);
      // Start the extension only once a real shot has crossed the reaction
      // window. This visual cue must not increase the keeper's catch radius.
      target.dive=clamp((.21-t)/.17,0,1)*clamp(Math.abs(target.y-p.y)/26,0,1);
      return target;
    }
    const own=s.possession===p.team;
    const step=skill*3-(p.team&&s.kid?6:3);
    const height=own?48:clamp(43-.078*(x-85),24,30)+step;
    const angle=clamp((b.y-mid)*height/Math.max(80,x-85),-48,48);
    return move(p,85+height,mid+angle,own?80:100);
  }

  function support(s,p,rate){
    const b=s.ball,x=local(p,b.x),y=b.y-mid;
    const side=p.slot===2?-1:1;
    const wave=Math.sin(s.clock*1.6+p.slot*2);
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
  // A 4-3-3 moves with the ball, with two centre backs behind a single pivot.
  // Use the team-facing X coordinate throughout. When attacking, the near
  // fullback pushes up while the far one covers a possible turnover.
  function shape(s,p,rate,own){
    const b=s.ball,x=local(p,b.x),y=b.y-mid;
    const side=Math.sign(p.home.y-mid),near=clamp(side*y/160,0,1);
    const wave=Math.sin(s.clock*1.36+p.slot*2.1);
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
    return move(p,u,mid+clamp(v,-222,222),rate*(own?.93:1));
  }
  // Choose one presser per side before moving anyone. This avoids 20 repeated
  // rankings per step and stops two players converging in the same frame.
  function mark(s){
    s.challengers=s.teams.map(team=>closest(s,team[0],s.ball));
  }
  // Step out of a teammate's passing lane. For example, the holding
  // midfielder should let a deliberate return to the keeper through.
  function offer(s,p,rate){
    const t=shape(s,p,rate,true),f=s.flight;
    if(f?.kind!=='pass'||p===f.receiver||p===f.from)return t;
    const speed=Math.hypot(f.vx,f.vy)||1,dx=f.vx/speed,dy=f.vy/speed;
    const x=p.x-s.ball.x,y=p.y-s.ball.y;
    const along=x*dx+y*dy,across=y*dx-x*dy;
    if(along<0||along>f.range-f.travel+14||Math.abs(across)>38)return t;
    const side=Math.sign(Math.abs(across)>1?across:(t.y-p.y)*dx-(t.x-p.x)*dy)||1;
    const shift=side*42-across;
    return move(p,local(p,p.x-dy*shift),p.y+dx*shift,rate);
  }
  function target(s,p){
    if(p.gk)return keeper(s,p);
    const b=s.ball,f=s.flight;
    const skill=p.team?level(s):1;
    const rate=p.team?(s.kid?[72,102,140]:[88,114,170])[skill]:s.eleven?(s.kid?130:141):s.kid?145:158;
    const press=s.eleven?s.challengers?.[p.team]:null;
    if(!s.owner&&(!f||f.kind==='loose')&&(press??closest(s,p,b))===p){
      return move(p,local(p,b.x+(f?.vx||0)*.11),b.y+(f?.vy||0)*.11,rate*1.18);
    }
    if(s.possession===p.team)return s.eleven?offer(s,p,rate):support(s,p,rate);
    const a=s.owner;
    const x=local(p,b.x),y=b.y-mid;
    // Give the receiver room to make a decision. Defenders still block a pass
    // that is played straight at them, and do not retreat through the goal.
    const holding=p.team&&((a&&s.space>0)||(f?.kind==='pass'&&(skill===0||skill===1&&f.elapsed<.22)));
    if(holding){
      const dx=p.x-b.x,dy=p.y-b.y,d=Math.hypot(dx,dy)||1;
      const gap=s.eleven?(skill?36:55):(skill?81:110);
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
    if(s.eleven)return shape(s,p,rate,false);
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

  // Clearance along a proposed pass. Defenders behind the kick do not
  // obstruct it. Account for their visible movement during the ball's travel.
  function gap(s,x,y,shot){
    const b=s.ball,dx=x-b.x,dy=y-b.y,dd=dx*dx+dy*dy||1;
    let result=170;
    for(const p of s.teams[0]){
      if(shot&&p.gk)continue;
      const t=((p.x-b.x)*dx+(p.y-b.y)*dy)/dd;
      if(t<0||t>1+64/Math.sqrt(dd))continue;
      const lead=clamp(t*Math.sqrt(dd)/(s.eleven?(shot?284:192):shot?725:505),0,s.eleven?.51:.23);
      const px=p.x+(p.vx||0)*lead,py=p.y+(p.vy||0)*lead;
      const k=clamp(((px-b.x)*dx+(py-b.y)*dy)/dd,0,1);
      result=Math.min(result,Math.hypot(px-b.x-k*dx,py-b.y-k*dy));
    }
    return result;
  }
  function attack(s){
    const a=s.owner,b=s.ball,g=s.teams[0][0],skill=level(s);
    const wing=s.kickoffWing;
    if(wing&&s.held<.5&&gap(s,wing.x,wing.y,false)>42){
      return {kind:'pass',receiver:wing,through:false,power:.49};
    }
    const speed=s.eleven?(s.kid?[116,132,148]:[123,144,164])[skill]:(s.kid?[86,94,131]:[106,112,156])[skill];
    const goalDist=Math.hypot(b.x-85,b.y-mid);
    let pressure=400;
    for(const q of s.teams[0])pressure=Math.min(pressure,dist(q,b));
    const pressured=pressure<111;
    const settled=s.held>(s.kid ? .58 : .46)-skill*.105;
    const urgent=pressure<66&&s.held>[.31,.285,.13][skill];
    const ready=settled||urgent;
    const range=s.eleven?[160,168,186][skill]+(pressured?27:0):[175,184,215][skill]+(pressured?[36,42,58][skill]:0);
    if(ready&&goalDist<range&&Math.abs(b.y-mid)<Math.max(54,(b.x-85)*.83)){
      // Compare both corners. In a tight angle the near side may be blocked.
      const corner=[-1,1].map(side=>{
        const y=mid+side*(s.eleven?pitch.corner-2+skill:s.kid?48:52+skill),free=gap(s,85,y,true);
        return {y,free,value:Math.abs(y-g.y)-Math.max(0,48-free)*2+s.random()*20};
      }).sort((a,b)=>b.value-a.value)[0];
      if(corner.free>(s.eleven?14:32)||goalDist<114||s.held>1.55){
        const scatter=s.eleven?(s.kid?17:15)-skill*4:(s.kid?39:30)-skill*9;
        return {kind:'shot',y:corner.y+(s.random()-.5)*scatter,power:.43+skill*.14+s.random()*.23};
      }
    }
    if(ready){
      let pick=null,value=-Infinity;
      for(const q of s.teams[1]){
        if(q===a||q.gk)continue;
        const d=dist(q,b);
        if(d<73||d>(s.eleven?314:413))continue;
        const ahead=b.x-q.x,free=gap(s,q.x,q.y,false);
        if(free<(s.eleven?17:27)+skill*4)continue;
        const score=ahead*.55+Math.min(85,free)*.7-Math.abs(q.y-mid)*.14-d*.10+s.random()*31;
        if(score>value){value=score;pick=q}
      }
      const threshold=(pressured?6:102)-Math.min(50,s.held*22);
      if(pick&&value>threshold){
        const through=pick.x>293&&b.x-pick.x>38&&gap(s,pick.x-95,pick.y,false)>46&&s.random()<.22+.14*skill;
        return {kind:'pass',receiver:pick,through,power:.38+skill*.11+s.random()*.28};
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
  return {target,attack,mark};
})();
