// Continuous 11v11 and five-a-side play. The clock and match state are DOM-free.
window.Five=(()=>{
  'use strict';
  const clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const tick=1/120, left=85,right=915,top=82,bottom=606,mid=344;
  const small={top,bottom,goalTop:270,goalBottom:418,postR:3.7,halfLine:1.8};
  // The simulation always integrates 1/120 s at a time. Match speed
  // changes how often that happens, never the contact or gravity step.
  const tempos=Object.freeze([1,1.25,1.45]);
  function setTempo(s,rate){
    s.tempo=!s.drill&&tempos.includes(rate)?rate:1;
  }
  const pitch=window.PitchScale;
  const pace=mps=>mps*pitch.unit;
  // These are adjustments to the ordinary 4-3-3, applied to off-ball
  // destinations. No teleportation, movement or ball physics bonuses.
  const plans=Object.freeze([0,1,2]);
  function setPlan(s,plan){
    s.gamePlan=s.eleven&&!s.drill&&plans.includes(plan)?plan:0;
  }
  function setDefense(s,plan){
    const next=s.eleven&&!s.drill&&plans.includes(plan)?plan:0;
    if(next!==s.defensePlan)s.marking=null;
    s.defensePlan=next;
  }
  function position(s,p,t,own){
    if(!s.eleven||s.drill||!s.gamePlan||p.team||p.gk||p===s.owner||
        s.setPiece||s.kickoffTaker||s.flight?.restart||s.ballControl?.corner)return t;
    const {x,y}=s.ball,m=pitch.unit,side=Math.sign(p.home.y-mid);
    const wide=p.slot===8||p.slot===10,back=p.slot===1||p.slot===4;
    const interior=p.slot===6||p.slot===7;
    const flank=side*(y-mid)/m;
    const near=clamp((flank+5)/10,0,1);
    const keep=s.gamePlan===1;
    if(!own){
      // Protect the middle after losing it. In a counter block both
      // wings recover alongside the interiors. Leave the 9 as an outlet.
      // Pressure and cover take priority in FiveAI.target.
      const room=clamp((x-left-16*m)/(22*m),0,1);
      if(keep){
        t.x+=room*m*(p.slot<5?3:1);
        if(interior||wide)t.y-=side*room*2*m;
      }else{
        t.x-=room*m*(wide?13:p.slot===9?1:p.slot>4?6:4);
        if(back||interior)t.y-=side*room*2.4*m;
      }
      return t;
    }
    // Fade the build-up shape into the normal box runs and cutbacks.
    // Use the same offside line as the referee, before the pass leaves.
    const blend=clamp((right-x-18*m)/(14*m),0,1);
    let u=t.x,v=t.y,rate=t.speed;
    if(keep){
      // A near triangle and a free player on the opposite side.
      if(back){
        u+=m*near*4;v=mid+side*m*(21+near*4);
      }else if(p.slot===5){
        u=clamp(x-10*m,245,510);v=mid+.46*(y-mid);
      }else if(interior){
        u=clamp(x+m*(9-6*near),302,688);
        v=mid+side*m*(10+3*near)+.28*(y-mid);
        if(flank>11)v=y-side*10*m;
      }else if(wide){
        u-=near*6*m;v=mid+side*26*m;
      }else if(p.slot===9){
        u-=5*m;v=mid+.12*(y-mid);
      }
    }else{
      // One midfielder joins the break, the other protects the pivot.
      // Run into the channels between fullbacks and centre backs.
      if(wide){
        u+=m*(8+4*near);v=mid+side*m*(15+5*near);
        rate=205;
      }else if(p.slot===9){
        u+=10*m;v=mid-clamp((y-mid)*.36,-6*m,6*m);
        rate=215;
      }else if(interior){
        u+=m*(near*14-4);rate+=near*45;
      }else if(back)u-=5*m;
    }
    if(Math.abs(u-x)<6*m&&Math.abs(v-y)<6*m){
      // Never call a supporting player into the dribbler's path.
      v+=Math.sign(v-y||side||1)*7*m;
    }
    t.x+=blend*(clamp(u,left+2,right-2)-t.x);
    if(!s.flight&&p.slot>=6)t.x=Math.min(t.x,window.Referee.offsideLine(s,0)-1.4*m);
    t.y+=blend*(clamp(v,pitch.top+2,pitch.bottom-2)-t.y);
    t.speed+=blend*(rate-t.speed);
    return t;
  }
  const gravity=9.81,airDrag=.072,shotDrag=.065;
  // Players on the short pitch are drawn about 63 units tall (1.8 m).
  const smallGravity=35*gravity;
  const sign=p=>p.team?-1:1;
  const homes=[[116,344],[272,344],[412,196],[412,492],[555,344]];
  // Starting points in the team's own half, in Squad.slots order. Both ends
  // rotate 180 degrees, so the left wing stays on the player's left.
  const formation=[
    [116,344,'gk',1],
    [236,141,'lb',3],[210,267,'lcb',4],[210,421,'rcb',5],[236,547,'rb',2],
    [299,344,'dm',6],[359,226,'lm',8],[359,462,'rm',10],
    [446,131,'lw',11],[398,344,'cf',9],[446,557,'rw',7]
  ];
  function resetPose(p){
    if(p.eleven&&p.gk)p.parry=p.punch=null;
    if(p.leap)p.leap=null;
    p.tackle=p.cooldown=p.recover=p.vx=p.vy=p.speed=p.kick=p.dy=p.trap=p.dive=p.saveAge=0;
    if(p.eleven&&!p.gk)p.ax=p.ay=p.leftPlant=p.rightPlant=p.stepSpeed=0;
    p.throwIn=p.feetOnly=false;p.throwTime=0;
    p.dx=sign(p);p.step=0;p.contact=null;p.celebrate=false;
    if(p.eleven&&!p.gk){
      window.Footwork?.reset(p);
      window.GroundMotion?.reset(p);
    }
  }
  function make(kid,level,seconds,members,seed){
    const eleven=members.length===formation.length;
    const radius=eleven?pitch.ball:(kid?9:8);
    let n=seed>>>0;
    const random=()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
    const teams=[0,1].map(team=>(eleven?formation:homes).map(([x,y,roleId,number],slot)=>{
      const member=team?null:members[slot];
      const home={x:team?1000-x:x,y:team&&eleven?2*mid-y:y};
      // Keep a player's full challenging distance independent of the
      // ball's size. Posts, lines and rolling still use the exact radius.
      return {...home,team,slot,roleId,home,gk:!slot,member,num:member?.num??number??[1,4,7,8,10][slot],
        eleven,reach:eleven?(slot ? .90 : 1.05)*pitch.unit:(slot?28.5:36.5)-radius};
    }));
    const s={kid,level,seconds,random,teams,eleven,players:teams.flat(),radius,ball:{x:500,y:mid,angle:0,z:0,oz:0},
      flight:null,target:null,aim:null,trail:[],acc:0,clock:0,addedTime:0,lastPlay:null,motionTime:0,tempo:1,half:1,phase:'ready',phaseTime:0,
      goals:[],shotLog:[],score:[0,0],stats:[0,1].map(()=>({shots:0,passes:0,lofts:0,fouls:0,completed:0,steals:0,saves:0,parries:0,blocks:0,time:0,added:0})),
      gamePlan:0,defensePlan:0,input:{x:0,y:0},dash:false,press:false,contain:false,events:[],notice:'',noticeUntil:0};
    if(eleven){
      s.bySlot=teams.map(team=>team.slice());
      s.cards=[];s.pendingCards=[];
      for(const p of s.players){p.sentOff=false;p.yellows=p.minorFouls=0}
      for(const stats of s.stats)stats.yellows=stats.reds=0;
    }
    if(eleven&&level){
      // Use the match seed once for the opponent's starting shape. Replays,
      // previews and repeated pauses must not advance the random stream.
      s.rivalBlock=['balance','screen','press'][Math.floor(n*3/4294967296)];
      s.rivalSide=(n&0x08000000)?-1:1;
      s.centralShots=0;
    }
    kickoff(s,0);return s;
  }
  // Preserve the tactical slot of every remaining player. Physics, selection
  // and rendering use only the active players, always with the keeper first.
  function rebuild(s){
    for(const team of [0,1])s.teams[team]=s.bySlot[team].filter(Boolean);
    s.players=s.teams.flat();
    if(s.user.gk||!s.teams[0].includes(s.user))s.user=nearest(s,s.ball);
    if(s.owner&&!s.players.includes(s.owner))s.owner=null;
    s.defence=s.marking=s.overlap=s.insideRun=s.wideRuns=s.challengers=s.rebound=null;
    if(s.rivalBlock)s.flankCover=s.passingLane=null;
    s.returnGuard=null;
    s.switchHint=s.switchChoice=s.shortPass=s.previousPass=s.choice=s.aim=s.hint=s.target=null;
  }
  function showCards(s){
    if(!s.pendingCards?.length)return false;
    const sent=window.Referee.issue(s);
    if(!sent.length)return false;
    for(const p of sent)s.bySlot[p.team][p.slot]=null;
    for(const p of sent){
      if(!p.gk)continue;
      // A team must still field a keeper. A remaining player takes the
      // gloves, keeping his shirt number, identity and disciplinary record.
      const group=s.bySlot[p.team];
      const slot=[5,2,3,1,4,6,7,8,10,9].find(i=>group[i]);
      const q=group[slot];
      group[slot]=null;group[0]=q;
      Object.assign(q,{slot:0,gk:true,home:p.home,roleId:p.roleId,reach:p.reach,x:p.home.x,y:p.home.y});
      resetPose(q);
    }
    rebuild(s);
    const team=s.teams.findIndex(t=>t.length<7);
    if(team<0)return false;
    s.abandoned={team,reason:'players'};
    s.setPiece=s.lastPlay=null;
    phase(s,'end');message(s,'abandoned');
    return true;
  }
  function message(s,kind){
    s.notice=kind;s.noticeUntil=s.clock+s.addedTime+1.02;s.events.push(kind);
  }
  function phase(s,name){
    s.phase=name;s.phaseTime=0;s.aim=s.target=null;
    s.advantage=s.followThrough=s.switchChoice=s.switchHint=null;
    s.input={x:0,y:0};s.dash=s.press=s.contain=false;
  }
  function select(s,p){
    if(!p||p.team!==0||p.gk||!s.teams[0].includes(p))return;
    if(s.owner?.team===0&&!s.owner.gk&&p!==s.owner)return;
    if(p!==s.user){s.target=s.aim=s.switchHint=null;s.user=p}
  }
  function nearest(s,point,omit){
    return s.teams[0].slice(1).filter(p=>p!==omit).sort((a,b)=>dist(a,point)-dist(b,point))[0];
  }
  // A committed tackle is a short lunge, not a permanent increase in reach.
  function lunge(s,p,x,y){
    const d=Math.hypot(x,y)||1;
    p.tackle=.34;p.cooldown=.95;p.tx=x/d;p.ty=y/d;
    p.dx=p.tx;p.dy=p.ty;
    s.events.push('tackle');
  }
  function tackle(s){
    const p=s.user;
    if(!s.eleven||s.phase!=='play'||s.setPiece||p.cooldown>0||p.recover>0||
      s.possession===0&&s.flight?.kind!=='loose')return false;
    lunge(s,p,s.ball.x-p.x,s.ball.y-p.y);
    s.target=null;return true;
  }
  // Pick the defender who can reach the play. Look along the current
  // flight, never at the opponent's planned next kick or intended receiver.
  function rankDefenders(s,prior){
    const f=s.flight,b=s.ball,p=s.user;
    if(s.possession!==1&&f?.kind!=='loose')return null;
    if(!s.eleven)return nearest(s,b,p);
    const m=pitch.unit,old=s.switchChoice;
    const pass=f?.kind==='pass',v=pass||f?.kind==='loose'?f:s.owner;
    const vx=v?.vx||0,vy=v?.vy||0;
    const time=pass?clamp(((f.range||0)-(f.travel||0))/(Math.hypot(vx,vy)||1),0,.75):.25;
    const x=clamp(b.x+vx*time,left,right),y=clamp(b.y+vy*time,pitch.top,pitch.bottom);
    const dir=s.input,len=Math.hypot(dir.x,dir.y);
    let best=Infinity,pick,previous=Infinity;
    for(const q of s.teams[0]){
      if(q.gk||q===p)continue;
      const dx=q.x-p.x,dy=q.y-p.y;
      const heading=len>.4?(dx*dir.x+dy*dir.y)/(len*Math.hypot(dx,dy)||1):0;
      const late=clamp((q.x-x)/m,0,4);
      // A second quick press cycles past the player we just left.
      const back=old?.from===q&&s.motionTime-old.at<.72;
      const cost=Math.hypot(q.x+q.vx*.15-x,q.y+q.vy*.15-y)/m+
        late*.66+Math.max(0,q.recover||0)*11-heading*4.8+(back?10:0);
      if(q===prior?.player)previous=cost;
      if(cost<best){best=cost;pick=q}
    }
    // When two defenders can reach the same lane, keep the cue readable.
    // A clear break beyond the first marker must still change it immediately.
    const margin=prior&&s.motionTime-prior.since<.22*s.tempo?5:1.9;
    return prior&&previous-best<=margin?prior.player:pick;
  }
  function preview(s){
    const hint=s.switchHint;
    if(!hint||hint.user!==s.user||Math.hypot(hint.x-s.input.x,hint.y-s.input.y)>.32||
        (Math.hypot(hint.x,hint.y)>.4)!==(Math.hypot(s.input.x,s.input.y)>.4))return null;
    return hint;
  }
  function updateSwitch(s){
    if(s.phase!=='play'||s.setPiece||s.possession!==1&&s.flight?.kind!=='loose'){
      s.switchHint=null;return;
    }
    const prior=preview(s);
    if(prior&&s.motionTime-prior.at<.04)return;
    const player=rankDefenders(s,prior);
    if(prior&&player===prior.player){prior.at=s.motionTime;return}
    s.switchHint={player,user:s.user,x:s.input.x,y:s.input.y,at:s.motionTime,since:s.motionTime};
  }
  // The UI and switch button use one decision, sampled on the simulation
  // clock. A deliberate stick change overrides that preview without delay.
  function nextDefender(s){
    if(s.possession!==1&&s.flight?.kind!=='loose')return null;
    return s.eleven&&preview(s)?.player||rankDefenders(s);
  }
  function choose(s,p){
    const from=s.user;
    select(s,p);
    // A manual switch after a save takes priority even with a neutral stick.
    if(s.eleven&&p===s.user&&p!==from&&s.flight?.parriedBy)s.flight.switched=true;
    if(!p||p!==s.user||!s.eleven||s.possession!==1)return;
    s.switchChoice={from,at:s.motionTime,before:!!s.owner};
    if(s.flight?.kind==='pass')s.flight.markedBy=p;
  }
  function change(s){
    const q=nextDefender(s);
    if(q)choose(s,q);
  }
  function direction(s,x,y){
    s.input={x,y};s.target=null;
  }
  function run(s,x,y){
    if(s.setPiece||s.kickoffTaker===s.user)return;
    s.input={x:0,y:0};
    s.target=s.eleven?
      {x:clamp(x,left+2,right-2),y:clamp(y,pitch.top+2,pitch.bottom-2)}:
      {x:clamp(x,94,906),y:clamp(y,105,586)};
  }
  // After a turnover, plant away from the player who won the duel.
  // A face-on collision adds half the braking time at the usual 9.5 m/s².
  // Keep the same movement limits and leave glancing interceptions alone.
  function recover(s,p,winner){
    p.recover=.38;
    p.recoverX=p.x-sign(p)*45;p.recoverY=p.y+(p.y>mid?-76:76);
    if(!s.rivalBlock)return;
    p.recoverSpan=.38;
    if(p!==s.owner||s.drill||s.ballControl?.corner)return;
    const d=dist(p,winner);
    if(!d)return;
    const v=Math.hypot(p.vx,p.vy)||1,ux=p.vx/v,uy=p.vy/v;
    const nx=(p.x-winner.x)/d,ny=(p.y-winner.y)/d;
    const across=clamp(-nx*ux-ny*uy,0,1);
    const turn=nx*uy-ny*ux||((p.y-mid)*ux-(p.x-(left+right)/2)*uy);
    const side=turn<0?-1:1;
    const angle=across*.88;
    p.recoverX=p.x+((1-angle)*nx+angle*uy*side)*48;
    p.recoverY=p.y+((1-angle)*ny-angle*ux*side)*48;
    p.recover=p.recoverSpan=clamp(.38+across*v/(19*pitch.unit),.38,.72);
  }
  function acquire(s,p,restart=false,part=null){
    // A glancing deflection can still go in. Wait for actual control before
    // cancelling a promising move, without crediting a turnover on a recall.
    if(!restart&&s.advantage&&p.team!==s.advantage.team)return recall(s);
    const old=s.possession,f=s.flight;
    // Winning the ball ends the tackle animation, but the player's forward
    // momentum may still carry them dangerously through the dribbler.
    if(s.eleven&&p.tackle>0&&s.owner&&old!==p.team&&!restart)
      s.followThrough={offender:p,victim:s.owner,until:s.motionTime+.18};
    s.restartTouch=s.offside=null;s.penaltyFlight=false;
    p.feetOnly=!!(s.eleven&&p.gk&&!restart&&part!=='glove');
    if(s.eleven&&p.gk)p.parry=p.punch=null;
    if(restart)s.ball.z=s.ball.oz=0;
    if(restart||old!==p.team)s.passComplete=false;
    // A dispossessed player needs a step to regain balance before tackling.
    if(!restart&&p.team!==old){
      const prev=s.owner||(f?.elapsed<.1?f.from:null);
      if(prev&&!prev.gk)recover(s,prev,p);
    }
    s.kickoffWing=s.kickoffTaker=null;s.defence=null;
    if(s.eleven){
      s.previousPass=!restart&&f?.kind==='pass'&&f.from.team===p.team?f.from:null;
      // Count two completed ground passes, never an aim preview or a
      // deflection. Kick-off resets the history and can start a new pair.
      if(s.level===1){
        const last=s.shortPass,from=s.previousPass;
        s.shortPass=from&&!p.team&&old===0&&!s.drill&&!p.gk&&!from.gk&&
          from!==p&&f.receiver===p&&!f.restart&&!f.loft&&!f.through?
          {from,to:p,returned:last?.from===p&&last.to===from}:null;
      }
    }
    p.tackle=p.recover=p.kick=0;
    p.trap=restart?0:1;
    p.touchX=s.ball.x-p.x;p.touchY=s.ball.y-p.y;
    p.touchZ=s.ball.z;
    if(p.gk&&!p.feetOnly&&!restart&&p.team!==old){
      p.saveAge=0;
      p.contact={x:s.ball.x,y:s.ball.y};
      if(s.eleven||s.ball.z)p.contact.z=s.ball.z;
      if(p.leap?.gloves&&f?.loft){p.contact.claim=true;p.dive=0}
      else p.dive=Math.max(p.dive,Math.min(1,Math.abs(p.touchY)/(s.eleven?11:32)));
    }
    if(!restart){
      if(f?.kind==='pass'&&p.team===old&&p!==f.from){
        window.PassBook?.complete(s,p);
        if(f.manual)s.passComplete=true;
        s.stats[old].completed++;s.events.push('receive');
      }else if(old!==p.team){
        if(p.gk&&!p.feetOnly&&f?.kind==='shot'){s.stats[p.team].saves++;message(s,'save')}
        // A frame rebound off the same save is neither a second save
        // nor a steal. The ball stays live until the gloves hold it.
        else if(p.gk&&!p.feetOnly&&f?.parriedBy===p&&f.from===p)message(s,'gather');
        else {
          s.stats[p.team].steals++;
          message(s,s.eleven&&p.gk&&!p.feetOnly&&p.leap?.gloves&&f?.loft?'claim':p.team?'lost':'won');
        }
      }
    }
    // A switch during this pass is intentional. Preserve it and any run
    // to a tapped point until the next pass, even on a long diagonal.
    const keep=s.eleven&&p.team&&old===1&&!restart&&f?.kind==='pass'&&f.markedBy===s.user;
    if(old!==p.team||restart){s.marking=null;s.overlap=null}
    if(s.rivalBlock&&!p.team&&(old!==p.team||restart))s.blockSince=s.motionTime;
    s.possession=p.team;s.owner=p;s.held=0;s.flight=null;s.aim=null;
    // Release cleared the passer's destination. Only a run entered while
    // the ball travelled to this particular receiver survives first contact.
    const carryOn=s.eleven&&!s.drill&&!restart&&!old&&!p.team&&!p.gk&&
      p===s.user&&f?.kind==='pass'&&f.receiver===p;
    if(!keep&&!carryOn)s.target=null;
    if(!keep)s.switchChoice=null;
    s.think=0;s.choice=null;s.shield=p.feetOnly?.12:restart?(s.kid&&!p.team?1.05:.64):(p.gk?.8:.21);
    // Give a receiver time to look up. Running at the defence uses the space sooner.
    s.space=!p.team&&!p.gk?[s.kid?3:2.45,s.kid?1.75:1.51,0][s.level]:0;
    if(s.space)s.shield=Math.max(s.shield,s.level===0?.56:.4);
    s.press=s.contain=false;
    if(!p.team&&!p.gk)select(s,p);
    else if(p.team&&!keep&&(!s.user||restart||old===0||f?.kind==='pass'))select(s,nearest(s,p));
    if(!s.user)s.user=s.eleven?window.Referee.forward(s,0):s.teams[0][4];
    s.lastTouch=p;
    if(s.eleven){
      window.BallControl.acquire(s,p,f,restart,part);
      // Record the actual source of an open-play return, not an aim preview.
      if(!s.level&&!p.team&&!s.drill&&s.previousPass&&!f.loft&&!f.through&&!f.restart&&
          f.from!==p&&Math.abs(f.from.strike?.oy-mid)>=12*pitch.unit)
        s.ballControl.fromWing=true;
      // Only the first possession after an intercepted pass can spring a counter.
      if(s.level&&p.team&&!old&&!p.gk&&!restart&&!s.drill&&f?.kind==='pass'&&!f.restart)
        s.ballControl.counterUntil=s.motionTime+1.65;
      if(s.level===2&&!p.team&&!p.gk&&!s.drill&&s.previousPass&&!f.loft&&
          (!f.restart||f.restart==='kickoff')&&!f.through)
        s.ballControl.shortReception=true;
      // After a square pass in the final third a stationary receiver
      // can open up to goal on the next touch. A directed first touch,
      // cross, restart, or control input always belongs to the player.
      if(s.level&&!p.team&&!p.gk&&!s.drill&&!restart&&s.previousPass&&
          !f.loft&&!f.restart&&!f.through&&!s.input.x&&!s.input.y&&!s.target&&
          right-p.x<26*pitch.unit&&Math.abs(p.y-mid)<15*pitch.unit)
        s.ballControl.turnToGoal=true;
      if(!restart&&f?.kind==='pass'&&f.restart==='corner'&&f.loft&&!f.bounces&&f.cover&&p.team===old){
        s.ballControl.corner={marker:f.marker,cover:f.cover,across:f.across};
        // Still give beginners a chance to control or lay off the cross.
        // A defender already at the shoulder can close down sooner.
        const room=clamp(dist(p,f.marker)/pitch.unit-.6,0,1.5);
        s.space=Math.min(s.space,(s.kid?1.2:s.level?.65:.99)+.3*room);
      }
    }
  }
  function kickoff(s,team){
    s.setPiece=null;
    const taker=s.eleven?window.Referee.forward(s,team):s.teams[team][4];
    for(const p of s.players){
      p.y=p.home.y;
      if(s.eleven){
        p.x=p.home.x;
        // Start the two interiors about 10 m from the kicker, one on each
        // side. They spread into their regular lanes as play develops.
        if(p===taker){p.x=500-sign(p)*.6*pitch.unit;p.y=mid}
        else if(p.team===team&&(p.roleId==='lm'||p.roleId==='rm')){
          p.y=mid+Math.sign(p.home.y-mid)*54;
          p.x=500-sign(p)*69;
        }
        if(s.system)window.Formations.kickoff(s,p,taker);
      }else{
        const kickoffX=[116,252,380,380,p.team===team?478:393][p.slot];
        p.x=p.team?1000-kickoffX:kickoffX;
      }
      resetPose(p);
    }
    s.ball.x=500;s.ball.y=mid;s.trail.length=0;s.net=null;
    acquire(s,taker,true);
    s.kickoffTaker=s.owner;
    // Vary the first play after conceding, even if the human player uses
    // auto-cover and the kick-off positions are exactly the same.
    // With two extra midfielders on a full side the CPU can lay the ball
    // back or play wide without dribbling alone into the centre circle.
    if(team){
      let outlets=s.eleven?[6,7,8,10].map(i=>s.bySlot[team][i]).filter(p=>p&&p!==taker):s.teams[team].slice(1,4);
      if(!outlets.length)outlets=s.teams[team].filter(p=>!p.gk&&p!==taker);
      s.kickoffWing=outlets[Math.floor(s.random()*outlets.length)];
    }
  }
  function start(s){
    if(s.phase==='half'){s.half=2;kickoff(s,1)}
    else if(s.phase!=='ready')return;
    s.addedTime=0;s.lastPlay=null;
    phase(s,'play');message(s,'whistle');
  }
  // Estimate a moving defender's nearest approach to a neutral ground
  // pass. Use the same point in front of the receiver as the actual kick.
  // Limit the look-ahead to a stride or two. Do not read opponent targets.
  function crossing(s,q,power){
    const b=s.ball,m=pitch.unit;
    const t=Math.max(Math.min(.39,dist(q,b)/440),Math.hypot(q.vx,q.vy)/(2*pace(8)));
    const dx=clamp(q.x+t*q.vx,91,909)-b.x,dy=clamp(q.y+t*q.vy,pitch.top+6,pitch.bottom-6)-b.y;
    const d=Math.hypot(dx,dy);
    if(d<5*m)return 0;
    const speed=pace(passPace(s,d/m,power,false)),vx=dx*speed/d,vy=dy*speed/d;
    let risk=0;
    for(const e of s.teams[1]){
      if(e.gk||e.recover>0)continue;
      const x=e.x-b.x,y=e.y-b.y,u=vx-e.vx,v=vy-e.vy;
      // Start with closest approach at release speed, then account for
      // rolling resistance as the ball travels over the grass.
      const time=(x*u+y*v)/(u*u+v*v||1);
      if(time<.12||time>Math.min(.94,d/speed)||Math.hypot(x-time*u,y-time*v)>5*m)continue;
      const at=window.BallPhysics.ground(b,{vx,vy},time);
      const gap=Math.hypot(at.x-e.x-time*e.vx,at.y-e.y-time*e.vy)/m;
      // Static markers already count in the original lane cost. Only
      // add risk for the space an opponent is actively closing.
      const gain=(Math.hypot(at.x-e.x,at.y-e.y)/m-gap);
      risk=Math.max(risk,clamp((3.6-gap)/2.3,0,1)*clamp(gain/1.4,0,1));
    }
    return risk;
  }
  function outlet(s,carrier,v,standard,watch){
    const easy=!carrier.team&&s.level===0;
    const ux=v?.x||0,uy=v?.y||0,mag=Math.hypot(ux,uy);
    const assist=s.eleven&&easy&&!s.setPiece&&!s.kickoffTaker&&!s.drill;
    // Holding forward to carry the ball sometimes leaves the entire
    // team behind the carrier. In that case look for open support
    // instead of picking the least backwards (often marked) winger.
    // On standard, only a forward ground pass gets this correction.
    // Explicit targets, through balls and sideways input retain full control.
    const forward=(assist||standard)&&mag>.2&&ux/mag>.9;
    const directed=mag>.2&&(!forward||s.teams[0].some(q=>
      !q.gk&&q.x>carrier.x+.65*pitch.unit&&!window.Referee.isOffside(s,carrier,q)));
    // A → B → A has already worked. If holding forward now leaves no
    // forward outlet, look for a third player while there is time to turn.
    const rotate=standard&&forward&&!directed&&s.shortPass?.returned&&
      s.shortPass.to===carrier&&!s.teams[1].some(e=>!e.gk&&dist(e,carrier)<2.5*pitch.unit);
    let third,other=-Infinity;
    let best=-Infinity,pick;
    for(const q of s.teams[carrier.team]){
      if(q===carrier||s.eleven&&(assist||forward||!directed)&&window.Referee.isOffside(s,carrier,q))continue;
      const dx=q.x-carrier.x,dy=q.y-carrier.y,d=Math.hypot(dx,dy)||1;
      let risk=0;
      for(const e of s.teams[1-carrier.team]){
        const t=clamp(((e.x-carrier.x)*dx+(e.y-carrier.y)*dy)/(d*d),0,1);
        risk+=Math.max(0,(s.eleven?36:72)-Math.hypot(e.x-carrier.x-t*dx,e.y-carrier.y-t*dy));
      }
      if(watch!=null)risk+=18*crossing(s,q,watch);
      const blocked=easy&&(!directed||forward)&&lane(s,q.x,q.y)<(s.eleven?15:34);
      // Do not keep recommending the same two players exchanging backward
      // passes on a crowded flank when there is another open lane.
      const repeat=easy&&!directed&&s.previousPass===q&&dx<0?54:0;
      const switchSide=s.eleven&&!directed&&easy?
        (Math.abs(carrier.y-mid)-Math.abs(q.y-mid))*.16:0;
      // A tap from the wing can find the channel or the centre. If
      // both routes are safe, favour the runner closer to goal.
      let progress=0;
      if(standard&&mag<=.2&&s.wideRuns?.carrier===carrier&&s.wideRuns.runs[q.slot]){
        const m=pitch.unit,lead=Math.min(.39,dist(q,s.ball)/440);
        const x=q.x+q.vx*lead,y=q.y+q.vy*lead;
        const range=Math.hypot(right-x,mid-y)/m;
        progress=clamp(23-range,0,8)*1.5;
      }
      const value=progress+(directed?180*(ux*dx+uy*dy)/(mag*d):dx*sign(carrier)*(easy?.53:.27))
        -(blocked?95:0)-repeat+switchSide-d*.145-risk*(directed?(easy?1.3:.65):1.75)-(q.gk?(directed?55:220):0);
      // Keep the original choice if either the lane to feet or the
      // runner's next stride is covered, or if it costs too much ground.
      if(rotate&&q!==s.previousPass&&value>other&&!q.gk&&q.recover<=0&&
         dx>-9*pitch.unit&&d<24*pitch.unit){
        const x=q.x+q.vx*.33,y=q.y+q.vy*.33;
        if(lane(s,q.x,q.y)>2.4*pitch.unit&&lane(s,x,y)>2.4*pitch.unit&&
           !s.teams[1].some(e=>Math.hypot(x-e.x,y-e.y)<3*pitch.unit)){
          other=value;third=q;
        }
      }
      // Near-symmetric routes can trade places by a fraction of a point
      // on alternate footfalls. Keep a neutral recommendation stable.
      if(value>best+(s.eleven&&easy&&!directed?.5:0)){pick=q;best=value}
    }
    return third&&pick===s.previousPass&&best-other<3?third:pick;
  }
  // A neutral cross from the flank looks for a central runner. Elsewhere
  // prioritise a free, distant teammate. A directed pass follows the stick.
  function highOutlet(s,p,v,power){
    const dir=sign(p),ux=v?.x||0,uy=v?.y||0,mag=Math.hypot(ux,uy);
    const flank=dir*(p.x-500)>154&&Math.abs(p.y-mid)>108;
    let pick,best=-Infinity;
    for(const q of s.teams[p.team]){
      if(q===p||q.gk||s.eleven&&mag<=.2&&window.Referee.isOffside(s,p,q))continue;
      const dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy)||1;
      let space=66;
      for(const e of s.teams[1-p.team])space=Math.min(space,dist(q,e));
      const align=(ux*dx+uy*dy)/((mag||1)*d);
      const value=(mag>.2?390*align:flank?dx*dir*.43-Math.abs(q.y-mid)*.7:dx*dir*.46)
        +space*.6-Math.abs(d-(195+power*180))*.25-Math.max(0,96-d);
      if(value>best){best=value;pick=q}
    }
    return pick;
  }
  // Height is measured from the turf to the bottom of the ball. The target
  // time comes from gravity, then horizontal drag is inverted for that time.
  function loftPlan(s,a){
    const b=s.ball,unit=pitch.unit,d=dist(b,a)/unit,z=b.z/unit;
    const peak=clamp(.65+d*(.092+.055*a.power),Math.max(.55,z+.24),10);
    const vz=Math.sqrt(2*gravity*(peak-z));
    const duration=(vz+Math.sqrt(2*gravity*peak))/gravity;
    const weight=-Math.expm1(-airDrag*duration)/airDrag;
    const speed=Math.min(d/weight,30);
    // A distant runner must come short for a ball that cannot travel the
    // full distance. Keep the projected landing marker at the actual bounce.
    const fraction=Math.min(1,speed*weight/(d||1));
    return {...a,drag:airDrag,x:b.x+(a.x-b.x)*fraction,y:b.y+(a.y-b.y)*fraction,
      duration,speed:speed*unit,vz:vz*unit,peak:peak*unit};
  }
  // Overhead releases have much less range and spin than lofted kicks.
  function throwPlan(s,a){
    const m=pitch.unit,b=s.ball,z=b.z/m,d=dist(a,b)/m;
    const reach=Math.min(d,17+11*a.power),ratio=reach/(d||1);
    const vz=clamp(1.4+.21*reach,2,7);
    const duration=(vz+Math.sqrt(vz*vz+2*gravity*z))/gravity;
    return window.BallPhysics.launch(b,{...a,kind:'loft',throwIn:true,
      x:b.x+(a.x-b.x)*ratio,y:b.y+(a.y-b.y)*ratio,drag:airDrag,
      peak:(z+vz*vz/(2*gravity))*m,vz:vz*m,duration});
  }
  // Meet a driven cross at the runner's height on its way down. Short
  // lifts and deep switches keep their full flight to the turf. The
  // landing marker still shows the real bounce with drag and sidespin.
  function crossPlan(s,a,curve){
    const b=s.ball,m=pitch.unit,q=a.receiver;
    const launch=window.BallPhysics.launch(b,a,curve);
    if(!curve||q.gk||Math.abs((q.team?left:right)-a.x)>20*m||
       Math.abs(a.y-mid)>17*m||Math.abs(a.y-b.y)<10*m)return launch;
    const peak=launch.peak/m;
    const lead=checkStep(s,q,launch);
    const early=Math.min(.11,lead/(launch.speed||1));
    const at=window.BallPhysics.sample(b,launch,launch.duration-early);
    // Check off the defender's shoulder. Look across the path of the
    // cross for space, leaving the runner's forward momentum intact.
    const speed=Math.hypot(at.vx,at.vy)||1,nx=-at.vy/speed,ny=at.vx/speed;
    let step=0,nearest=Infinity;
    for(const other of s.teams[1-q.team]){
      if(other.gk||other.recover>0)continue;
      const gap=dist(other,at),dot=(at.x-other.x)*nx+(at.y-other.y)*ny;
      if(gap>=nearest)continue;
      nearest=gap;
      step=clamp(dot/(.5*m),-1,1)*.68*m*clamp(3.4-gap/m,0,1)*clamp(1-Math.hypot(q.vx,q.vy)/(4*m),0,1);
    }
    // A free runner can take a lower, driven delivery. When closely
    // marked or fully charged, clear the shoulder of the closest defender.
    const space=clamp((nearest/m-2.6)/1.4,0,1);
    const height=Math.min(1.95,peak*(.18+.2*a.power)-.55*space*(1-a.power*a.power));
    if(peak<height+.5)return launch;
    const time=(launch.vz/m+Math.sqrt(2*gravity*(peak-height)))/gravity;
    if(time>=launch.duration-early)return launch;
    const cross=window.BallPhysics.launch(b,{...a,x:at.x+nx*step,y:at.y+ny*step,duration:time},curve);
    const end=window.BallPhysics.sample(b,cross,a.duration);
    const meet=window.BallPhysics.sample(b,cross,time);
    return {...cross,x:end.x,y:end.y,duration:a.duration,
      meet:{x:meet.x,y:meet.y,time,height:meet.z/m}};
  }
  function kickPower(s,p,shot,power){
    const floor=p.team?0:(shot?[.73,.61,0]:[.51,.39,0])[s.level];
    // A light shot has enough pace on easy. Build extra speed near full charge.
    return Math.max(power,shot?floor+(1-floor)*power**3:floor);
  }
  // A shorter pitch uses its own player scale. Keep the familiar travel
  // time and reachable saves, with a low drive or a rising instep finish.
  function smallShot(s,a){
    const b=s.ball,dx=a.x-b.x,dy=a.y-b.y,d=Math.hypot(dx,dy)||1;
    const pace=540+290*kickPower(s,s.owner,true,a.power);
    const duration=d/pace,speed=shotDrag*d/-Math.expm1(-shotDrag*duration);
    const goalZ=(1+18*a.power**1.6)*Math.min(1,d/105);
    const vz=(goalZ-b.z)/duration+smallGravity*duration/2;
    return {...a,speed,duration,drag:shotDrag,goalZ,gravity:smallGravity,
      vx:speed*dx/d,vy:speed*dy/d,vz};
  }
  // Redirect an incoming cross with a moving forehead. In its frame the
  // tangential velocity is retained. Along the collision normal a fraction
  // e of the closing speed is returned. Solve the resulting quadratic for
  // the outgoing pace along the aimed line. No extra kick from the boot.
  function headingPace(p,h,dx,dy,power,strain){
    const m=pitch.unit,e=.49;
    const along=(p.vx*dx+p.vy*dy)/m;
    const drive=(3.2+3.8*power)*(1-strain)+along;
    const x=h.x-drive*dx,y=h.y-drive*dy;
    const k=.5*(1-e)*(x*dx+y*dy);
    return clamp(drive+k+Math.sqrt(k*k+e*(x*x+y*y+h.z*h.z)),9,23);
  }
  function shotPlan(s,a){
    const b=s.ball,p=s.owner,unit=pitch.unit,z=b.z/unit;
    let d=Math.hypot(Math.max(6,(a.x-b.x)*sign(p)),a.y-b.y)/unit;
    const power=kickPower(s,p,true,a.power);
    const corner=s.setPiece?.kind==='corner';
    const free=s.setPiece?.kind==='freeKick'&&d>14;
    // On the move a clean strike needs a planted foot and time to open up.
    // A defender within a stride makes the plant harder. No hidden dice:
    // use the same leg and pressure state for the preview and the release.
    // A first-time finish carries a little of the incoming pass across
    // the body. This fades as the foot cushions the ball.
    const c=s.ballControl;
    const touch=c?.player===p&&c.trapping?p.trap:0;
    // The forehead redirects the incoming ball directly. Only a strike
    // from the foot inherits slip from a cushioning step.
    const head=touch&&z>1.22&&c.header;
    const plant=head?0:touch;
    const vx=(p.vx+(plant?c.tx*plant:0))/unit,vy=(p.vy+(plant?c.ty*plant:0))/unit;
    const sprint=clamp((Math.hypot(vx,vy)-5.6)/2.6,0,1);
    const twist=clamp(Math.abs((a.x-b.x)*vy-(a.y-b.y)*vx)/(d*unit*5),0,1);
    let pressure=0;
    if(!s.setPiece)for(const q of s.teams[1-p.team]){
      if(!q.gk&&q.recover<=0)pressure=Math.max(pressure,clamp((2.4-dist(q,b)/unit)/1.4,0,1));
    }
    const strain=s.setPiece?0:Math.min(.18,.065*sprint+.06*twist+.1*pressure);
    if(strain>0){
      // When the supporting foot is still moving, the ball retains some
      // of the runner's transverse velocity. A settled shot has no bias.
      const across=((a.x-b.x)*vy-(a.y-b.y)*vx)/(unit*d);
      const slip=clamp(across*strain*d/6,-1.25,1.25);
      a.y+=sign(p)*slip*unit;
      d=dist(b,a)/unit;
    }
    if(a.chip){
      // Scoop the ball with the instep. At longer ranges the boot cannot
      // keep trading horizontal speed for hang time. Charge adds lift
      // and excessive power can carry the entire ball above the bar.
      const lift=a.power;
      const hang=(.86+.038*Math.min(d,23)+.28*lift)*Math.min(1,Math.sqrt(d/9));
      const pace=clamp(d*shotDrag/-Math.expm1(-shotDrag*hang),4,18.5);
      const speed=pace*(1-.44*strain);
      const duration=-Math.log1p(-d*shotDrag/speed)/shotDrag;
      const aim=(.14+.38*lift+3.15*lift**3)*Math.min(1,d/8);
      const vz=clamp(.5*gravity*hang+(aim-z)/hang,0,10.6);
      const top=Math.min(duration,vz/gravity);
      const height=t=>Math.max(0,z+(vz-.5*gravity*t)*t)*unit;
      return {...a,drag:shotDrag,duration,speed:speed*unit,vz:vz*unit,peak:height(top),goalZ:height(duration)};
    }
    // Redirect some of the pace of a square ball on a first-time strike.
    // The trap already damps the incoming velocity. Use only the part
    // still moving across the foot, with space to plant and open hips.
    // A settled ball and a full-power swing retain their original speeds.
    let redirect=0;
    if(s.level===1&&!p.team&&!s.drill&&!s.setPiece&&s.previousPass&&touch&&!c.corner&&!z){
      const tx=(a.x-b.x)/unit/d,ty=(a.y-b.y)/unit/d;
      const across=Math.abs(c.tx*ty-c.ty*tx)/unit;
      const front=((b.x-p.x)*tx+(b.y-p.y)*ty)/unit;
      const hip=p.dx*tx+p.dy*ty;
      const open=clamp((front+.35)/.6,0,1)*clamp((hip+.05)/.65,0,1);
      redirect=Math.min(3.15,across*1.6)*touch*open*(1-pressure)*(1-a.power**3);
    }
    // A settled pass lets the kicker swing through the ball without
    // lifting it. Fade the extra pace with pressure, misalignment, a
    // moving plant foot or a full swing. Keep the user's elevation.
    let drive=power;
    if(s.level===2&&!p.team&&!s.drill&&!s.setPiece&&!s.kickoffTaker&&
        s.previousPass&&!c?.corner&&!touch&&!z){
      const tx=(a.x-b.x)/(unit*d),ty=(a.y-b.y)/(unit*d);
      const front=((b.x-p.x)*tx+(b.y-p.y)*ty)/unit;
      const square=clamp((p.dx*tx+p.dy*ty-.58)/.35,0,1);
      const plant=clamp(1-Math.abs(front-.6)/.36,0,1)*clamp(1-Math.hypot(vx,vy)/3,0,1);
      drive+=(1-power)*.56*plant*square*(1-pressure);
    }
    // Give a direct free kick a little extra hang time. At ~22 metres a
    // half charge clears a standing wall 9.15 m away and dips under the bar.
    const speed=head?headingPace(p,head,(a.x-b.x)/(d*unit),(a.y-b.y)/(d*unit),power,strain):
      corner?15+10*a.power:free?clamp(d*shotDrag/-Math.expm1(-shotDrag*(1.39-.4*a.power)),14,29):
      (18+13*drive+redirect)*(1-strain);
    const duration=-Math.log1p(-d*shotDrag/speed)/shotDrag;
    // Extra power raises the shot. From outside the box a fully charged
    // drive can skim the bar or go over, even if aimed between the posts.
    // Assist pace independently of lift so even a beginner can keep a
    // quick finish low, or hold for a rising drive.
    const lift=a.power;
    // With room to lean over a dropping cross the volley stays lower.
    // Under pressure a full swing can lift it over the bar. Both effects
    // fade as the first touch brings the ball down to the turf.
    const volley=c?.corner&&touch?z*(1.25*pressure-.96)*lift**3:0;
    // Getting above the ball helps keep a header down. A stretched
    // contact off the crown sends the same attempt higher.
    const nod=head?clamp(head.height-1.53,-.12,.24):0;
    const target=head?(.24+.9*lift**2)*Math.min(1,d/9)+(.35+.7*pressure)*d*nod*lift**3:
      corner?.55+3.2*a.power**2.5:free?1.05+.85*a.power+.7*a.power**9:
      (.12+1.85*lift**2+.19*strain*d*lift**4+.046*Math.max(0,d-16)*lift**5)*Math.min(1,d/10)+volley;
    const vz=clamp((target-z)/duration+.5*gravity*duration,-12,Math.sqrt(2*gravity*Math.max(0,10-z)));
    const t=clamp(vz/gravity,0,duration);
    const height=time=>Math.max(0,z+time*(vz-.5*gravity*time))*unit;
    return {...a,drag:shotDrag,duration,speed:speed*unit,vz:vz*unit,peak:height(t),goalZ:height(duration)};
  }
  // Clearance from the ball to a proposed destination. Only defenders between
  // the two points matter. The keeper's angle is evaluated separately.
  function lane(s,x,y){
    const b=s.ball,dx=x-b.x,dy=y-b.y,dd=dx*dx+dy*dy||1;
    let clear=120;
    for(const q of s.teams[1]){
      if(q.gk)continue;
      const t=((q.x-b.x)*dx+(q.y-b.y)*dy)/dd;
      if(t>=0&&t<=1)clear=Math.min(clear,Math.hypot(q.x-b.x-dx*t,q.y-b.y-dy*t));
    }
    return clear;
  }
  // Optional passing challenge for the human side. Only a completed
  // player-issued pass counts. A penalty is a mandatory shot.
  function needsPass(s){
    return !!s.passFirst&&!s.drill&&s.possession===0&&!s.passComplete&&
      s.setPiece?.kind!=='penalty'&&!s.penaltyFlight;
  }
  function suggestion(s,vector={}){
    if(s.phase!=='play'||s.owner!==s.user||s.aim)return null;
    // The highlight must describe the same pass as a tap at this instant,
    // including the short grace period after releasing a direction.
    const input=s.eleven&&!s.drill?vector:{};
    if(s.drill==='loft'&&!s.clock)return plan(s,'loft',0,{});
    if(s.drill==='chip'&&!s.clock)return plan(s,'shoot',.35,{chip:true});
    if(s.setPiece?.kind==='corner'&&s.eleven)return plan(s,'loft',.55,{});
    if(needsPass(s)||s.setPiece?.kind==='throwIn'||s.setPiece?.kind==='kickIn'||s.setPiece?.kind==='indirect')
      return plan(s,'pass',0,input);
    if(s.level!==0&&!s.drill)return null;
    if(s.setPiece&&(s.setPiece.kind==='penalty'||s.setPiece.wall?.length))
      return plan(s,'shoot',.6,{});
    const shot=plan(s,'shoot',0,input);
    const range=Math.hypot(right-s.ball.x,s.ball.y-mid);
    const shootable=!s.eleven||Math.abs(s.ball.y-mid)<Math.max(38,(right-s.ball.x)*.85);
    if(shot&&shootable&&range<=(s.eleven?(s.kid?221:201):(s.kid?332:300))&&lane(s,right,shot.y)>(s.eleven?15:32))return shot;
    let quiet=false;
    if(s.target||s.user.speed>.36){
      if(!s.eleven||s.drill)return null;
      // Reveal the outlet while there is still time to play it. A defender
      // running away from the carrier is not a pressing threat.
      const p=s.user,m=pitch.unit;
      const closing=s.teams[1].some(q=>{
        if(q.gk||q.recover>0)return false;
        const x=q.x-p.x,y=q.y-p.y;
        const vx=q.vx-p.vx,vy=q.vy-p.vy;
        const t=clamp(-(x*vx+y*vy)/(vx*vx+vy*vy||1),0,.95);
        return Math.hypot(x+t*vx,y+t*vy)<3.25*m;
      });
      if(!closing){
        if(Math.hypot(input.x||0,input.y||0)<.22)return null;
        quiet=true;
      }
    }
    const pass=plan(s,'pass',0,input);
    if(pass&&!pass.receiver.gk&&lane(s,pass.x,pass.y)>(s.eleven?14:31)){
      pass.underPressure=!quiet&&s.eleven&&(!!s.target||s.user.speed>.36);
      if(quiet)pass.quiet=true;
      return pass;
    }
    return null;
  }
  function shotReach(s){
    if(!s.eleven)return 57;
    return s.setPiece?pitch.corner:3.17*pitch.unit;
  }
  // The stick controls a continuous span of the goal. Explicit targets
  // (including the CPU's chosen placement) do not get re-aimed at a corner.
  function shotY(s,v,goalY){
    if(goalY!=null)return s.eleven?clamp(goalY,pitch.goalTop-10,pitch.goalBottom+10):clamp(goalY,246,442);
    const b=s.ball,g=s.teams[1-s.owner.team][0];
    const axis=window.Soccer.shotAxis(v?.y);
    const half=s.eleven?pitch.halfGoal:74;
    const dx=Math.max(6,Math.abs((s.owner.team?left:right)-b.x));
    const across=(b.y-mid)/dx,angle=Math.min(1,Math.abs(across));
    // Leave enough room to pass the near post on an oblique approach.
    const reach=side=>{
      const edge=shotReach(s);
      const inset=s.radius+(s.eleven?pitch.postR:small.postR);
      const slope=Math.max(0,side*(b.y-mid)-half)/dx;
      return Math.max(0,Math.min(edge,half-inset*Math.hypot(1,slope)-.6));
    };
    if(axis)return mid+axis*reach(Math.sign(axis));
    // Read the angle being covered at the keeper's depth, especially
    // when he comes off his line. A wall still calls for a direct FK.
    const depth=Math.min(dx,Math.abs((s.owner.team?left:right)-g.x));
    const cover=g.y-mid-depth*across;
    // When the angle is nearly square, prefer the keeper's far side
    // instead of flipping between posts with every step of the dribble.
    let side=(Math.abs(cover)<.06*half?g.y-mid:cover)>=0?-1:1;
    if(s.setPiece?.wall?.length)side=b.y<mid?-1:1;
    else if(!s.owner.team&&!s.level){
      const gap=s.eleven?14:32;
      if(lane(s,right,mid+side*reach(side))<gap&&
        lane(s,right,mid-side*reach(-side))>gap)side=-side;
    }
    // An exposed goal needs less risk. On a tight angle use the full
    // opening, and keep the target safely inside the posts.
    const open=clamp(Math.abs(cover)/half-.42,0,1);
    const offset=(s.eleven?pitch.corner:s.level?51:53)+half*(.055*angle-.2*open);
    // A crowded volley aims a little further inside the post. This extra
    // margin fades with the height of the trap and never overrides manual aim.
    const marker=s.ballControl?.corner?.marker;
    // An off-centre forehead touch has less margin for error. Project
    // that angular uncertainty through to the goal line.
    const h=s.ballControl?.header;
    const high=h&&b.z>1.22*pitch.unit;
    const error=high?Math.hypot(h.edge,h.height-clamp(h.height,1.36,1.50)):0;
    const height=high?Math.min(b.z,error*dx/1.3):b.z;
    const margin=marker?clamp(2.35-dist(b,marker)/pitch.unit,0,1)*(.88-.14*s.level)*height:0;
    if(high&&!s.owner.team){
      const near=mid+side*Math.min(reach(side),offset-margin);
      const far=mid-side*Math.min(reach(-side),offset-margin);
      if(lane(s,right,near)<.41*pitch.unit&&lane(s,right,far)>.5*pitch.unit)side=-side;
    }
    // A player turning away from the pass cannot pick the bottom corner
    // quite as precisely as one with his hips already open to goal.
    if(s.eleven&&!s.owner.team&&!s.drill&&!s.setPiece&&!s.kickoffTaker&&!s.ballControl?.corner){
      const distance=Math.hypot(dx,b.y-mid);
      const facing=(s.owner.dx*dx+s.owner.dy*(mid-b.y))/distance;
      const cushion=.38*pitch.unit*clamp((.7-facing)/1.7,0,1)*clamp((21-distance/pitch.unit)/6,0,1);
      // If both posts are equally exposed, keep the side away from the
      // incoming pass. A tiny shuffle across centre should not flip the aim.
      if(s.level&&s.previousPass&&Math.abs(cover)<.06*half&&Math.abs(g.y-mid)<.28*pitch.unit)
        side=s.owner.touchY<0?1:-1;
      // With time to plant and the keeper out, use a little more of the
      // far corner. No extra placement on a first-time or pressured shot.
      const m=pitch.unit;
      const p=s.owner,plant=((b.x-p.x)*dx+(b.y-p.y)*(mid-b.y))/(distance*m);
      const set=s.level&&s.previousPass&&s.held>.54?
        clamp((facing-.85)/.15,0,1)*clamp((s.held-.54)/.28,0,1)*
        clamp((depth/m-2)/2.5,0,1)*clamp(1-Math.abs(plant-.6)/.32,0,1)*
        clamp(1-Math.hypot(p.vx,p.vy)/(2*m),0,1)*
        clamp((Math.min(...s.teams[1].map(q=>dist(q,b)))/m-1.5)/1.2,0,1):0;
      return mid+side*Math.min(reach(side),offset-cushion+.16*m*set);
    }
    return mid+side*Math.min(reach(side),offset-margin);
  }
  // Keep a short ground pass firm at faster match tempos. The estimate
  // and the kick share the same release speed, in metres per second.
  function passPace(s,distance,power,through){
    const firm=!through&&s.tempo>1?1.1:1;
    return Math.min(26,(8+6*power+distance*.26)*firm);
  }
  // Keep both a clear passing lane and room for the first touch.
  function openStride(s,x,y){
    const m=pitch.unit,b=s.ball;
    if(x>pitch.right-8*m||Math.hypot(x-b.x,y-b.y)<6*m||
        y<pitch.top+2*m||y>pitch.bottom-2*m||lane(s,x,y)<2*m)return false;
    return !s.teams[1].some(a=>Math.hypot(x-a.x-.45*a.vx,y-a.y-.45*a.vy)<3.2*m||
      Math.hypot(x-a.x,y-a.y)<2.5*m);
  }
  // For a quick return, try to meet the runner on their next stride.
  function rollingLead(s,p,q,power,anticipation){
    const m=pitch.unit,b=s.ball;
    if(s.held>=.5||b.z||q.gk||q.recover>0||q.slot<6||q.vx<3*m||q.x<b.x-9*m||
        q.x>pitch.right-12*m||Math.abs(q.vy)>q.vx)return null;
    const d=dist(b,q)/m;
    if(d<6||d>32)return null;
    const speed=passPace(s,d,kickPower(s,p,false,power),false);
    // Allow for grass drag. Taper the lead as the passer settles on the
    // ball and cap the displacement at 5 m in every direction.
    const time=Math.min(1.12,(d-.9)/speed+.15),fade=clamp((.5-s.held)/.22,0,1);
    const lead=fade*Math.min(time,5*m/Math.hypot(q.vx,q.vy));
    const x=q.x+lead*q.vx,y=q.y+lead*q.vy;
    if(lead>anticipation&&openStride(s,x,y))return {x,y};
    // On a wide cutback the straight run may lead into the far centre
    // back. Test a step towards the passer, accounting for lateral drift
    // and the receiver's 9.5 m/s² braking limit before contact.
    if(q.x<right-27*m||Math.abs(q.y-mid)>7*m||Math.abs(b.y-mid)<16*m||Math.abs(q.y-b.y)<16*m)return null;
    const dy=Math.sign(b.y-q.y)*1.9*m*fade;
    const ahead=Math.min(Math.sqrt((5*m)**2-dy**2),q.vx*fade*time);
    for(const factor of [1,.85,.7]){
      const dx=ahead*factor;
      if(dx<=q.vx*anticipation+.3*m)break;
      const tx=q.x+dx,ty=q.y+dy;
      const t=(Math.hypot(tx-b.x,ty-b.y)/m-1.2)/speed;
      if(Math.abs(dy-q.vy*t)<=.5*pace(9.5)*t*t&&openStride(s,tx,ty))return {x:tx,y:ty};
    }
    return null;
  }
  function insideLead(s,p,q,power){
    const run=s.wideRuns.runs[q.slot];
    if(!run||(q.slot!==6&&q.slot!==7)||q.vx<=pace(4))return 0;
    // Estimate when the ball will reach the near boot, allowing a
    // tenth of a second for grass drag. Stay within the planned run.
    const m=pitch.unit,distance=dist(q,s.ball)/m;
    const speed=passPace(s,distance,kickPower(s,p,false,power),false);
    const t=Math.min(1.18,(run.x-q.x)/q.vx,(distance-1)/speed+.1);
    const x=q.x+q.vx*t,y=q.y+q.vy*t;
    // Outside the box leave a short return available. Inside, look for
    // an open lane and check that the next stride will still be free.
    if(x<=right-17*m||lane(s,x,y)<=2*m)return 0;
    if(s.teams[1].some(e=>Math.hypot(x-e.x-.35*e.vx,y-e.y-.35*e.vy)<3*m))return 0;
    return t;
  }
  function plan(s,kind,power,v,receiver,goalY){
    const p=s.owner;
    if(!p||s.setPiece?.kind==='penalty'&&kind!=='shoot')return null;
    const dir=sign(p);
    if(kind==='shoot'){
      if(needsPass(s)||s.setPiece?.kind==='throwIn'||s.setPiece?.kind==='kickIn')return null;
      const y=shotY(s,v,goalY);
      const a={kind,x:p.team?left:right,y,receiver:null,power};
      if(!s.eleven){
        a.x=s.ball.x+dir*Math.max(6,dir*(a.x-s.ball.x));
        return smallShot(s,a);
      }
      // Start an inswinging direct corner *into* the field. A straight
      // shot along the goal line would leave the pitch before the near post.
      if(s.setPiece?.kind==='corner'){
        a.x+=dir*.19*pitch.unit;
        const curve=dir*Math.sign(s.ball.y-mid)*(.41+.22*power);
        return window.BallPhysics.launch(s.ball,shotPlan(s,a),curve);
      }
      if(v?.chip&&!p.team&&!s.kickoffTaker&&!s.setPiece&&!s.ballControl?.corner&&
          (!s.drill||s.drill==='chip')&&s.ball.z<.45*pitch.unit){
        a.x=s.ball.x+Math.max(6,a.x-s.ball.x);
        a.chip=true;
        return window.BallPhysics.launch(s.ball,shotPlan(s,a));
      }
      // Let a placed shot from a wide position curl across the keeper.
      // A hard drive flies straighter. The launch still lands on the
      // selected line and uses the same spin for the preview and release.
      const bend=clamp((s.ball.y-mid)/(12*pitch.unit),-1,1);
      const curve=s.setPiece?.kind==='freeKick'?clamp(v?.x||0,-1,1)*.68:
        s.setPiece||p.team||s.kickoffTaker?0:bend*.32*(1-power);
      // Even almost on the line the shot must go forwards.
      a.x=s.ball.x+dir*Math.max(6,dir*(a.x-s.ball.x));
      return window.BallPhysics.launch(s.ball,shotPlan(s,a),curve);
    }
    const throwing=s.setPiece?.kind==='throwIn';
    const loft=kind==='loft'&&!throwing;
    const standard=s.eleven&&!p.team&&s.level===1&&kind==='pass'&&!receiver&&
      !s.setPiece&&!s.kickoffTaker&&!s.drill&&!s.ballControl?.corner;
    let q=receiver;
    if(!q&&s.eleven&&loft&&s.setPiece?.kind==='corner'&&Math.hypot(v?.x||0,v?.y||0)<.2)q=window.Referee.forward(s,p.team,p);
    // A neutral tap plays a short corner. Holding loft sends a cross.
    // On a throw prefer a player within the thrower's actual range.
    if(!q&&s.eleven&&!loft&&(throwing||s.setPiece?.kind==='corner')&&Math.hypot(v?.x||0,v?.y||0)<.2)
      q=s.teams[p.team].filter(t=>t!==p&&!t.gk).sort((a,b)=>dist(a,p)-dist(b,p))[0];
    const watch=s.eleven&&s.level===2&&!p.team&&kind==='pass'&&!receiver&&
      Math.hypot(v?.x||0,v?.y||0)<=.2&&!s.drill&&!s.setPiece&&!s.kickoffTaker&&!s.ballControl?.corner;
    if(!q)q=loft?highOutlet(s,p,v,power):outlet(s,p,v,standard,watch?power:null);
    if(!q||q===p||!s.teams[p.team].includes(q))return null;
    const lead=kind==='through'&&!q.gk?Math.min(s.eleven?40+power*42:68+power*66,dist(p,q)*.57):0;
    let anticipation=s.eleven?Math.min(.39,dist(q,s.ball)/440):Math.min(.24,dist(q,s.ball)/1100);
    let minLead=0,clearance=50;
    if(s.eleven&&kind==='pass'){
      // Leave room for a controlled stop at 8 m/s². When a runner
      // crosses the lane above 4 m/s, braking takes over a metre and
      // even the safer short option needs to lead their run.
      const speed=Math.hypot(q.vx,q.vy),stopLead=speed/(2*pace(8));
      const across=Math.abs((q.x-s.ball.x)*q.vy-(q.y-s.ball.y)*q.vx)/(dist(q,s.ball)||1);
      anticipation=Math.max(anticipation,stopLead);
      if(across>pace(4))minLead=stopLead;
      else if(across>0&&!q.gk&&!s.drill&&!s.setPiece&&!s.kickoffTaker&&!s.ballControl?.corner){
        // The receiver brakes at 9.5 m/s² in move(). Project the stopping
        // distance onto the normal to the pass. Even the shorter option
        // should finish within a boot's reach of that lateral displacement.
        minLead=Math.max(0,speed/(2*pace(9.5))-q.reach/across);
        // Preserve momentum if the original lane is already clear. Allow
        // space for a defender to close at ~1.5 m/s on a ~17 m/s pass.
        if(minLead)clearance=Math.min(clearance,1.5*pitch.unit+.09*dist(q,s.ball));
      }
    }
    // A neutral automatic pass can meet the runner sooner if a defender
    // blocks the lead. Keep the braking distance and all directed leads.
    const neutral=standard&&Math.hypot(v?.x||0,v?.y||0)<=.2;
    if((!p.team&&s.level===0&&kind==='pass')||neutral){
      const ahead=lane(s,q.x+q.vx*anticipation,q.y+q.vy*anticipation);
      if(ahead<clearance&&lane(s,q.x+q.vx*minLead,q.y+q.vy*minLead)>ahead)anticipation=minLead;
    }
    const quick=s.eleven&&s.level===0&&!p.team&&kind==='pass'&&!receiver&&!s.setPiece&&
      !s.kickoffTaker&&!s.drill&&!s.ballControl?.corner&&s.previousPass&&Math.hypot(v?.x||0,v?.y||0)<=.2;
    const run=quick?rollingLead(s,p,q,power,anticipation):null;
    const stride=neutral&&s.wideRuns?.carrier===p?insideLead(s,p,q,power):0;
    const onRun=!!run||stride>anticipation;
    anticipation=Math.max(anticipation,stride);
    const a={kind,x:clamp(run?.x??(q.x+lead*dir+q.vx*anticipation),s.eleven?91:105,s.eleven?909:895),
      y:clamp(run?.y??(q.y+q.vy*anticipation),s.eleven?pitch.top+6:108,s.eleven?pitch.bottom-6:579),receiver:q,power};
    if(onRun)a.onRun=true;
    if(throwing)return throwPlan(s,a);
    if(!loft)return a;
    if(!s.eleven){
      // Match the short-pitch horizontal drag to the time of a simple lob.
      const d=dist(s.ball,a),peak=Math.min(105,34+d*(.16+.09*power));
      const duration=Math.sqrt(8*peak/smallGravity);
      return {...a,peak,duration,speed:airDrag*d/-Math.expm1(-airDrag*duration)};
    }
    const cross=(p.x-500)*dir>170&&Math.abs(p.y-mid)>108;
    const curve=cross?.25*Math.sign(p.y-mid)*dir:0;
    return crossPlan(s,loftPlan(s,a),curve);
  }
  function aim(s,kind,power=0,v={},receiver=null,goalY=null){
    s.aim=kind&&s.owner===s.user?plan(s,kind,power,v,receiver,goalY):null;
  }
  function release(s,a){
    const p=s.owner,shot=a.kind==='shoot',b=s.ball;
    const restart=s.setPiece?.kind||(s.kickoffTaker===p?'kickoff':null);
    // A shot or an intentional one-touch continuation upfield has already
    // used the opportunity. A subsequent miss cannot revive the old foul.
    const prior=s.advantage;
    if(prior?.team===p.team&&(shot||p!==prior.victim&&sign(p)*(p.x-prior.x)>3*pitch.unit))
      window.Referee.earned(s);
    if(s.eleven){
      s.restartTouch=restart?{taker:p,kind:restart}:null;
      s.penaltyFlight=restart==='penalty';
      window.Referee.snapshot(s,p,restart);
    }
    s.kickoffWing=s.kickoffTaker=null;
    const dx=shot?sign(p)*Math.max(6,sign(p)*(a.x-b.x)):a.x-b.x,dy=a.y-b.y,d=Math.hypot(dx,dy)||1;
    const power=kickPower(s,p,shot,a.power),loft=a.kind==='loft';
    // Hold the point of contact (in metres from the planted player's
    // origin) for the follow-through, even if possession changes.
    const unit=s.eleven?pitch.unit:35;
    p.strike={kind:a.kind,power:a.power||0,height:(b.z||0)/unit,ox:p.x,oy:p.y,
      x:(b.x-p.x)/unit,y:(b.y-p.y)/unit,side:Math.sign(dx*(b.y-p.y)-dy*(b.x-p.x))||1};
    if(s.ballControl?.aerial&&s.ballControl.trapping)
      p.strike.head=!!s.ballControl.header&&b.z>1.22*unit;
    // Grass slows a ground pass perceptibly. Compensate at release so the
    // intended arrival time and the existing keeper reaction window hold.
    const drag=loft?airDrag:shot?shotDrag:.29;
    // Short combinations start softer than a diagonal over the midfield.
    // Lead a through ball only as fast as the intended runner can arrive.
    let speed;
    if(loft||shot)speed=a.speed;
    else if(s.eleven){
      const distance=d/pitch.unit;
      // Put more weight on a pass to feet. A through pass still follows
      // the runner's actual arrival time and a lob its original arc.
      speed=pace(passPace(s,distance,power,a.kind==='through'));
      if(a.kind==='through'){
        // Account for the time to accelerate. A standing runner should be
        // able to meet a well weighted pass into an unmarked channel.
        const q=a.receiver,run=dist(a,q),accel=pace(6.8);
        const v=clamp(((a.x-q.x)*q.vx+(a.y-q.y)*q.vy)/(run||1),-pace(4),pace(7.4));
        const max=pace(7.4),ramp=(max*max-v*v)/(2*accel);
        const time=run>ramp?(max-v)/accel+(run-ramp)/max:
          (Math.sqrt(v*v+2*accel*run)-v)/accel;
        speed=Math.min(speed,window.BallPhysics.groundSpeed(d,Math.max(time,.01)));
      }
      speed=Math.min(pace(26),Math.max(speed,Math.sqrt(2*pace(1.8)*d)+.095*d+pace(1)));
    }else{
      const rate=400+190*power;
      speed=drag*d/-Math.expm1(-drag*d/rate);
    }
    s.flight={kind:shot?'shot':'pass',from:p,x:a.x,y:a.y,vx:dx/d*speed,vy:dy/d*speed,
      elapsed:0,receiver:a.receiver,through:a.kind==='through',range:d,travel:0,drag};
    if(s.eleven){
      const f=s.flight;
      if(a.chip)f.chip=p.strike.chip=true;
      if(a.onRun)f.onRun=true;
      if(shot&&!restart&&!s.drill&&!s.ballControl?.corner)
        f.sight=window.FiveAI.sight(s,s.teams[1-p.team][0]);
      if(restart==='throwIn'||a.receiver?.gk)f.noHandsFor=s.teams[p.team][0];
      Object.assign(f,{loft,vx:a.vx??f.vx,vy:a.vy??f.vy,vz:a.vz??(b.z?-pace(4):0),
        wx:a.wx??-f.vy/s.radius,wy:a.wy??f.vx/s.radius,wz:a.wz||0,
        peak:a.peak||0,duration:a.duration||0,goalZ:a.goalZ,bounces:0});
      b.vx=f.vx;b.vy=f.vy;b.vz=f.vz;
      if(shot){
        f.startZ=b.z;
        s.lastShotKmh=Math.round(3.6*Math.hypot(f.vx,f.vy,f.vz)/pitch.unit);
      }
    }else if(shot){
      Object.assign(s.flight,{duration:a.duration,vz:a.vz,goalZ:a.goalZ,gravity:smallGravity});
    }else{
      b.z=0;
      if(loft)Object.assign(s.flight,{loft,duration:a.duration,peak:a.peak,vz:a.duration*smallGravity/2});
    }
    if(!shot)s.flight.meet=a.meet||meetingPoint(s,s.flight);
    if(loft&&!a.throwIn)s.stats[p.team].lofts++;
    if(s.setPiece){
      s.flight.restart=s.setPiece.kind;
      if(shot&&s.setPiece.wall?.length)s.flight.wall=s.setPiece.wall;
      if(shot&&s.setPiece.kind==='penalty'){
        // The keeper commits based on a pre-kick choice, never the aim input.
        const keeper=s.teams[1-p.team][0];
        const side=s.setPiece.diveSide;
        s.flight.guess=side;
        keeper.vy=side*pace(1.45);
      }
      s.setPiece=null;s.shield=0;
    }
    s.stats[p.team][shot?'shots':'passes']++;
    if(!s.drill)window.PassBook?.release(s);
    // Store the ball's origin at release, never the moving shooter's
    // position at the whistle. This log lives only for the current match.
    if(shot&&s.drill==='chip')s.lastChip=!!a.chip;
    if(shot&&!s.drill){
      const row={x:b.x,y:b.y,team:p.team,num:p.num};
      if(a.chip)row.chip=true;
      s.shotLog.push(row);
    }
    if(s.eleven&&!s.level&&shot&&!p.team&&!restart&&!s.drill&&!s.ballControl?.corner){
      // Remember one quick finish for the next attack. Changing the
      // route or the shooter can draw the defence out of position.
      s.wingThreat=s.ballControl?.fromWing&&s.held<1.5&&right-b.x<25*unit&&Math.abs(b.y-mid)<10*unit?
        {runner:p,until:s.motionTime+60}:null;
    }
    if(s.rivalBlock&&shot&&!p.team&&!restart&&!s.ballControl?.corner&&
        right-b.x<22*pitch.unit&&Math.abs(b.y-mid)<9*pitch.unit)s.centralShots++;
    s.lastTouch=p;s.owner=null;s.aim=s.target=null;p.kick=1;s.trail.length=0;
    p.trap=p.dive=0;p.contact=null;
    if(a.throwIn){
      p.kick=0;p.throwIn=false;p.throwTime=.4;
    }else if(dx||dy){p.dx=dx/d;p.dy=dy/d}
    // Release can happen between two physics ticks or in the buffered
    // one-touch callback. Record the instep at the exact contact either way.
    if(s.eleven&&p.kick&&!restart)window.GroundMotion?.release(s,p);
    s.events.push(shot?'shot':'pass');
    if(!shot&&!p.team&&!a.receiver.gk)select(s,a.receiver);
    if(p.team&&a.receiver&&s.user){
      const d=dist(s.user,a.receiver);
      if(s.eleven&&s.switchChoice?.before&&s.motionTime-s.switchChoice.at<.5&&d<18*pitch.unit)
        s.flight.markedBy=s.user;
      else if(d>225)select(s,nearest(s,a.receiver));
      if(s.switchChoice)s.switchChoice.before=false;
    }
  }
  function kick(s,kind,power=0,v={},receiver=null,goalY=null){
    if(s.phase!=='play'||!s.owner||s.owner!==s.user)return false;
    const a=plan(s,kind,clamp(power,0,1),v,receiver,goalY);
    if(!a)return false;
    release(s,a);s.flight.manual=true;return true;
  }
  function face(p,x,y,dt){
    if((!x&&!y)||p.kick>.28)return;
    const angle=Math.atan2(p.dx*y-p.dy*x,p.dx*x+p.dy*y);
    const turn=(p.eleven?13-6*p.speed:p.gk?9:19-6*p.speed)*dt;
    const step=clamp(angle,-turn,turn),cos=Math.cos(step),sin=Math.sin(step);
    const dx=p.dx*cos-p.dy*sin;
    p.dy=p.dx*sin+p.dy*cos;p.dx=dx;
  }
  function move(p,x,y,speed,dt,control=null){
    // Steering resumes on landing. Body contacts still transfer momentum.
    if(p.leap?.z>0){p.x+=p.vx*dt;p.y+=p.vy*dt;return}
    const d=Math.hypot(x-p.x,y-p.y)||1;
    // Leave room to brake at a target, especially for short supporting steps.
    if(p.eleven)speed=Math.min(pace(p.gk?5.2:8.4),speed*pace(5.9)/188);
    const manual=p.eleven&&!p.gk&&control;
    // A quicker plant when changing direction, with momentum preserved
    // until the player brakes. Do not grant a higher sprint speed.
    const quick=manual&&control.tempo>1;
    const brake=p.eleven?pace(p.gk?16:quick?19:manual?15:9.5):p.gk?2600:1760;
    const v=Math.min(speed,d/dt,Math.sqrt(2*brake*d));
    const ax=(x-p.x)*v/d-p.vx,ay=(y-p.y)*v/d-p.vy;
    // Push harder in the first few strides. Steering still changes velocity
    // through a bounded impulse, including when turning back at full speed.
    const push=manual?((control.dash?5.2:3)+(quick?2.8:0))*(1-p.speed):0;
    const accel=p.gk||p.vx*ax+p.vy*ay<0?brake:p.eleven?pace(6.8+push):1320;
    const k=Math.min(1,dt*accel/(Math.hypot(ax,ay)||1));
    if(p.eleven&&!p.gk){
      // Body lean follows the applied change in velocity, in m/s².
      // Filter over a tenth of a second, independently of the paint rate.
      p.ax=(.1*p.ax+ax*k/pitch.unit)/(.1+dt);
      p.ay=(.1*p.ay+ay*k/pitch.unit)/(.1+dt);
    }
    p.vx+=ax*k;p.vy+=ay*k;
    const m=Math.hypot(p.vx,p.vy);
    // Lengthen the stride at full speed instead of spinning the legs faster.
    if(p.eleven){
      p.speed=Math.min(m/pace(7.5),1);
      if(!p.gk){
        // The part of this step already travelled must not grow or
        // shrink with the new stride length. Save the difference in
        // metres per boot, clearing it while that foot is airborne.
        // Contacts can change p.speed after the stride has advanced.
        const cycle=(p.step/Math.PI+.5)%2,change=1.28*(p.speed-p.stepSpeed);
        p.stepSpeed=p.speed;
        p.leftPlant=cycle<1?p.leftPlant+cycle*change:0;
        p.rightPlant=cycle>=1?p.rightPlant+(cycle-1)*change:0;
      }
      const stepLength=pitch.unit*(.72+1.28*p.speed);
      p.step+=Math.PI*m*dt/stepLength;
    }else{
      p.speed=Math.min(m/182,1);p.step+=m*dt*clamp(.107-m*.00013,.071,.1);
    }
    p.x+=p.vx*dt;p.y+=p.vy*dt;
  }
  function checkStep(s,p,f,marked){
    const b=s.ball,range=f.range||dist(f,b),m=s.eleven?pitch.unit:35;
    const ux=(f.x-b.x)/range,uy=(f.y-b.y)/range;
    const along=(p.vx*ux+p.vy*uy)/m;
    // A runner already breaking away should carry on into space, not
    // double back through the pass. A marked player checks a little deeper.
    marked??=s.teams[1-p.team].some(q=>dist(p,q)<3*m);
    const check=1-clamp(Math.max(along/2.6,Math.hypot(p.vx,p.vy)/(4*m)),0,1);
    // A wide player only needs a short step infield to keep the width.
    const wide=s.eleven?clamp((Math.abs(p.y-mid)/m-18)/10,0,1):0;
    const step=Math.min(range*(marked?.15:.11),m*(p.gk?1.25:s.eleven?1.6-.8*wide:1));
    return check*step;
  }
  // Keep the kick and the run separate. The ball still travels down the
  // original lane and can be intercepted before the receiver gets there.
  function meetingPoint(s,f){
    const p=f.receiver;
    if(!p||f.through||!f.range)return null;
    const m=s.eleven?pitch.unit:35;
    const ux=(f.x-s.ball.x)/f.range,uy=(f.y-s.ball.y)/f.range;
    const marked=s.teams[1-p.team].some(q=>dist(p,q)<3*m);
    const back=checkStep(s,p,f,marked);
    if(f.loft&&s.eleven){
      // Aim for the falling arc, including spin, a stride before the bounce.
      // Keep the height playable and never change the visible landing mark.
      const t=Math.min(.11,back/(Math.hypot(f.vx,f.vy)||1),f.duration*.16);
      const at=window.BallPhysics.sample(s.ball,f,f.duration-t);
      return {x:at.x,y:at.y,time:f.duration-t};
    }
    // Approach a free square delivery from behind its path. Offset the
    // receiver, never the ball. Check towards a cutback or a marker.
    if(s.eleven&&s.level===1&&!p.team&&!p.gk&&!s.drill&&!s.restartTouch&&!s.ballControl?.corner&&
        !marked&&f.x>right-25*m&&Math.abs(f.y-mid)<15*m&&ux>=0&&Math.abs(uy)>.7){
      const shift=.65*m*clamp((Math.abs(f.y-s.ball.y)/m-6)/5,0,1);
      return {x:f.x-ux*back-shift*Math.abs(uy),y:f.y-uy*back+shift*ux*Math.sign(uy),
        time:f.duration,openToGoal:shift>0};
    }
    return {x:f.x-ux*back,y:f.y-uy*back,time:f.duration};
  }
  function receive(s,p,dt){
    const f=s.flight,target=f.meet;
    if(!target||f.bounces){
      move(p,f.x,f.y,p.gk?140:236,dt);return;
    }
    // Regulate the run against time left, so a long pass does not leave
    // the receiver standing still halfway through its flight. The ordinary
    // stride, acceleration, braking and contact rules still apply.
    const gap=dist(s.ball,target)-(p.reach+s.radius);
    const eta=f.loft?target.time-f.elapsed:gap/(Math.hypot(f.vx,f.vy)||1);
    if(f.onRun){
      // Aim half a stride beyond the ball so the player can carry his
      // momentum through the first touch. Control returns on contact.
      const speed=dist(p,target)/Math.max(.08,eta+.02);
      move(p,target.x+.6*pitch.unit,target.y,clamp(speed*188/pace(5.9),115,236),dt);
      return;
    }
    const speed=dist(p,target)/Math.max(.05,eta+.1);
    const rate=s.eleven?speed*188/pace(5.9):speed;
    move(p,target.x,target.y,Math.min(p.gk?140:236,rate),dt);
  }
  function steer(s,p,dt){
    const v=s.input,d=Math.min(1,Math.hypot(v.x,v.y)),base=s.kid?164:188;
    let x=p.x+v.x*180,y=p.y+v.y*180,speed=base*d*(s.dash?1.4:1);
    // Assist the selected defender until the user takes over. Hard stays manual.
    if(s.level<2&&!d&&!s.target&&!s.press&&!s.contain&&
        (s.possession===1||s.flight?.kind==='loose')){
      const t=window.FiveAI.target(s,p);
      // Selecting the runner after a save must not halve his stride.
      const chasing=s.rebound&&s.rebound.flight===s.flight&&s.rebound.runners[0]===p;
      move(p,t.x,t.y,t.speed*(chasing?1:s.level===0?.62:.48),dt);return;
    }
    if(s.target){
      x=s.target.x;y=s.target.y;speed=base*(s.dash?1.4:1);
      if(dist(p,s.target)<(s.eleven?1.8:5))s.target=null;
    }
    if((s.press||s.contain)&&s.owner?.team===1){
      const t=s.press?.1:.27;
      if(s.eleven){
        const offset=s.press?2:27,angle=Math.atan2(mid-s.ball.y,left-s.ball.x);
        x=s.ball.x+Math.cos(angle)*offset+v.x*(s.press?7:26);
        y=s.ball.y+Math.sin(angle)*offset+v.y*(s.press?7:26);
      }else{
        x=s.ball.x-(s.press?7:77)+v.x*47;
        y=s.ball.y*(1-t)+mid*t+v.y*60;
      }
      speed=base*(s.dash?1.27:1)*(s.press?1:.89);
    }
    if(s.eleven&&!s.target&&(s.press||s.contain)&&
        (s.flight?.kind==='loose'||s.flight?.kind==='pass'&&s.possession===1)){
      // Stay involved as a pass travels. Close down the reachable
      // portion of the path, or drop between it and our own goal.
      const b=s.ball,f=s.flight,m=pitch.unit;
      const squared=f.vx*f.vx+f.vy*f.vy||1;
      const along=((p.x-b.x)*f.vx+(p.y-b.y)*f.vy)/squared;
      const high=b.z>1.35*m||f.vz>3*m;
      const fall=high?((f.vz||0)+Math.sqrt(Math.max(0,(f.vz||0)**2+19.62*m*(b.z-1.35*m))))/(9.81*m):0;
      const time=clamp(Math.max(along,fall),.09,f.kind==='loose'?.28:high?.88:.65);
      const lead=time*(1-time*(f.drag||0)*.5);
      const bx=b.x+f.vx*lead,by=b.y+f.vy*lead;
      const angle=Math.atan2(mid-by,left-bx);
      const offset=s.press?.22:3.25;
      x=clamp(bx+m*(Math.cos(angle)*offset+v.x*(s.press?1.6:3.6)),left+2,right-2);
      y=clamp(by+m*(Math.sin(angle)*offset+v.y*(s.press?1.6:3.6)),pitch.top+2,pitch.bottom-2);
      speed=base*(s.dash?1.27:1)*(s.press?.9:.84);
    }
    // Running with the ball costs part of the top speed available off it.
    if(s.eleven&&s.owner===p)speed=Math.min(speed,7.25*188/5.9);
    move(p,x,y,speed,dt,s);
  }
  // The CPU has picked an onside runner. Judge the path of the low
  // ball to his actual lead, not the line to where he was standing.
  function liftPass(s,flat){
    const p=s.owner,b=s.ball,q=flat.receiver,m=pitch.unit;
    const dx=flat.x-b.x,dy=flat.y-b.y,d=Math.hypot(dx,dy)/m;
    const wide=p.x<left+34*m&&Math.abs(p.y-mid)>15*m&&Math.abs(q.y-mid)<11.5*m;
    if(d<9||(!wide&&d<24))return false;
    const ux=dx/(m*d),uy=dy/(m*d);
    const speed=passPace(s,d,flat.power,false);
    // Estimate the time to the nearest point on the rolling pass. The
    // first iteration uses launch speed, the second includes grass drag.
    const arrival=distance=>{
      const t=distance/speed;
      return distance/Math.max(1,speed-(.9+.07*speed)*t);
    };
    const cutback=wide&&dx>0;
    const farPost=wide&&dx<-4*m&&flat.x<left+14*m&&(p.y-mid)*(flat.y-mid)<0;
    if(d>38||farPost&&d>25)return true;
    for(const e of s.teams[0]){
      const x=(e.x-b.x)/m,y=(e.y-b.y)/m;
      const along=x*ux+y*uy;
      if(along<0||along>d+3)continue;
      const lead=Math.min(.55,arrival(Math.min(d,along)));
      const u=x+e.vx*lead/m,v=y+e.vy*lead/m;
      const at=clamp(u*ux+v*uy,0,d);
      const gap=Math.hypot(u-ux*at,v-uy*at);
      // A defender can step into the lane after reacting. A shorter,
      // backward cutback to an arriving midfielder needs less space.
      const time=arrival(at);
      const reach=1.1+Math.min(3.5,Math.max(0,time-.18)*(cutback?1.5:2.2));
      if(gap<reach)return true;
    }
    return false;
  }
  function think(s,dt){
    const p=s.owner;
    if(!p)return;
    s.held+=dt;
    if(s.space>0)s.space-=dt*(1+p.speed*(s.level===0?1.6:1.2));
    if(p.gk){
      // After a save every teammate can still be beyond the offside
      // line. Let them drop into support before distributing.
      if(s.held>.68){
        const pass=plan(s,'pass',.55,{});
        if(pass)release(s,pass);
      }
      return;
    }
    if(!p.team)return;
    if((s.think-=dt)>0)return;
    s.think=.1;
    const a=s.choice=window.FiveAI.attack(s);
    const heading=a.kind==='shot'&&s.ballControl?.header&&s.ball.z>1.22*pitch.unit;
    if(a.kind==='carry'||s.held<.18&&!heading)return;
    let target=a.kind==='shot'?plan(s,'shoot',a.power,{},null,a.y):
      plan(s,a.through?'through':'pass',a.power,{},a.receiver);
    if(s.eleven&&target?.kind==='pass'&&liftPass(s,target))
      target=plan(s,'loft',a.power,{},a.receiver);
    if(target)release(s,target);
  }
  // A keeper can slide on the landing side but cannot plant the other
  // foot straight away. A full extension takes longer than a short reach.
  // Use simulation time for both the push off and the glove height.
  function plantKeeper(p,dt){
    const a=p.parry;
    const start=.1+.13*a.dive;
    const u=clamp((a.age-start)/(.21+.09*a.dive),0,1);
    a.rise=u*u*(3-2*u);
    if(a.rise)return;
    // Decelerate along the existing velocity, without steering towards
    // a new ball path or cancelling the momentum of a diving keeper.
    const v=Math.hypot(p.vx,p.vy);
    const k=Math.max(0,1-pace(10.5)*dt/(v||1));
    p.vx*=k;p.vy*=k;
    p.speed=v*k/pace(7.5);
    p.x+=p.vx*dt;p.y+=p.vy*dt;
  }
  // Both teams read the actual descent and their own run. Around forehead
  // height, project the closest approach in the player's moving frame.
  // Commit before take-off, so losing a shoulder duel can still mean a miss.
  function readDrop(s,f){
    const m=pitch.unit,t=f.duration-f.elapsed;
    if(f.bounces||t>.8||t<.2)return;
    const u=f.vz/m;
    const time=(u+Math.sqrt(Math.max(0,u*u+2*gravity*(s.ball.z/m-1.65))))/gravity;
    if(time<.09||time>.53)return;
    const at=window.BallPhysics.sample(s.ball,f,time),runs=[];
    for(const p of s.players){
      if(p.gk||p.tackle>0||p.recover>0||dist(p,at)>5*m)continue;
      const x=at.x-p.x-p.vx*time,y=at.y-p.y-p.vy*time;
      const vx=at.vx-p.vx,vy=at.vy-p.vy,v=Math.hypot(vx,vy);
      const d=-(x*vx+y*vy)/(v*v||1);
      const miss=Math.hypot(x+d*vx,y+d*vy)/m;
      if(Math.abs(d)>.13||miss>1.1||!v)continue;
      // Meet the front of the ball before it reaches the player's centre.
      const first=d-m*Math.sqrt(Math.max(0,.35**2-miss**2))/v;
      runs.push({p,x,y,first,miss});
    }
    for(const a of runs){
      // A shoulder-to-shoulder challenge starts as the runner rises.
      // Contact still requires the ball to overlap the forehead.
      if(a.p.leap)continue;
      let first=a.miss<.57?a.first:Infinity;
      for(const b of runs){
        const gap=dist(a,b)/m;
        if(a.p.team!==b.p.team&&b.miss<.44&&gap<1.05)
          first=Math.min(first,b.first+.48*gap*(a.first-b.first));
      }
      if(!Number.isFinite(first))continue;
      const height=(at.z+first*(at.vz-.5*gravity*m*first))/m;
      const eta=time+first;
      if(height<1.67||height>2.28||eta<.11)continue;
      const run=Math.min(1,Math.hypot(a.p.vx,a.p.vy)/(2*m));
      const peak=Math.min(.38+.055*run,height-1.5,.5*gravity*eta*eta);
      const half=Math.sqrt(2*peak/gravity);
      if(eta>half+.12)continue;
      a.p.leap={time:half-eta,duration:2*half,peak,z:0,oz:0,vz:0};
    }
  }
  // Plant before the ball arrives. No correction in the air. The impact
  // sweep still decides whether the hands, an attacker or nobody reaches it.
  function contestCross(s,p,at){
    const time=at.at-s.flight.elapsed,m=pitch.unit;
    const peak=clamp(at.z-2.18,.14,.36),half=Math.sqrt(2*peak/gravity);
    if(time>half+.04||time<.12)return;
    const x=p.x+p.vx*time,y=p.y+p.vy*time;
    if(Math.hypot(at.x-x,at.y-y)>.72*m)return;
    p.leap={time:half-time,duration:2*half,peak,z:0,oz:0,vz:0,
      gloves:{x:at.x,y:at.y,z:at.z*m}};
  }
  function jumpStep(p,dt){
    const jump=p.leap;
    jump.time+=dt;jump.oz=jump.z;
    jump.z=Math.max(0,.5*gravity*jump.time*(jump.duration-jump.time));
    jump.vz=jump.z?gravity*(jump.duration*.5-jump.time):0;
    if(jump.time>jump.duration+.08)p.leap=null;
  }
  function moveAll(s,dt){
    if(s.ballControl?.turnToGoal&&(!s.owner||s.held>1.12||s.input.x||s.input.y||s.target||
        s.teams[1].some(q=>dist(q,s.owner)<2.4*pitch.unit)))
      s.ballControl.turnToGoal=false;
    if(s.eleven){
      window.FiveAI.mark(s);
      if(s.flight?.meet?.height)readDrop(s,s.flight);
      const d=s.defence;
      if(d?.challenge&&d.press.cooldown<=0)
        lunge(s,d.press,d.challenge.x,d.challenge.y);
    }
    for(const p of s.players){
      if(p.leap)jumpStep(p,dt);
      if(p.punch&&(p.punch.age+=dt)>.42)p.punch=null;
      if(p.parry&&(p.parry.age+=dt)>.55)p.parry=null;
      p.ox=p.x;p.oy=p.y;p.kick=Math.max(0,p.kick-4*dt);
      p.trap=Math.max(0,p.trap-dt/((p===s.owner&&s.ballControl?.settle)||.22));
      p.throwTime=Math.max(0,p.throwTime-dt);
      if(p.cooldown>0)p.cooldown-=dt;
      if(p===s.owner&&p.gk){
        if(p.contact?.claim||p.leap?.save){
          // The catch does not stop the airborne keeper's momentum.
          // Brake on the grass after landing, before distribution.
          const speed=Math.hypot(p.vx,p.vy);
          const loss=p.leap?.z?0:Math.min(1,pace(21)*dt/(speed||1));
          p.x+=p.vx*(1-loss/2)*dt;p.y+=p.vy*(1-loss/2)*dt;
          p.vx*=1-loss;p.vy*=1-loss;p.speed*=1-loss;
        }else p.vx=p.vy=p.speed=0;
        if(p.contact){
          p.saveAge+=dt;p.dive=Math.max(0,p.dive-2.3*dt);
          if(p.saveAge>.48)p.contact=null;
        }
        face(p,sign(p),0,dt);
        continue;
      }
      if(p.throwTime>.22)continue;
      if(s.flight?.wall&&s.flight.elapsed<.55&&s.flight.wall.includes(p)){
        // Hold the wall together until the kick reaches it.
        continue;
      }
      // Momentum carries the keeper through a high parry. Friction and
      // the recovery plant can start only after the feet reach the turf.
      if(p.parry&&!s.drill&&!p.leap?.z)plantKeeper(p,dt);
      if(p.parry?.rise===0){
        p.dive=Math.max(0,p.dive-dt*6);
      }else if(p.tackle>0){
        p.tackle=Math.max(0,p.tackle-dt);
        move(p,p.x+22*p.tx,p.y+22*p.ty,260,dt);
      }else if(p.recover>0&&p!==s.owner){
        p.recover-=dt;
        move(p,p.recoverX,p.recoverY,118,dt);
      }else if(s.flight?.receiver===p){
        receive(s,p,dt);
      }else if(p===s.user)steer(s,p,dt);
      else {
        let t;
        if(p===s.owner)t=s.choice?.kind==='carry'?s.choice:{x:p.x,y:p.y,speed:0};
        else t=window.FiveAI.target(s,p);
        const plant=p.parry?.rise??1;
        if(p.gk&&t.jump&&!p.leap)p.leap=t.jump;
        if(p.gk&&t.claim&&!p.leap)contestCross(s,p,t.claim);
        move(p,t.x,t.y,t.speed*plant,dt);
        if(p.gk)p.dive+=clamp((t.dive||0)*plant-p.dive,-dt*6,dt*9);
      }
      const open=s.eleven&&p===s.user&&s.flight?.receiver===p&&window.BallControl.opening(s,p,s.flight);
      if(open)face(p,open.x,open.y,dt);
      else if(s.flight?.receiver===p&&s.flight.meet?.openToGoal&&dist(p,s.ball)<8*pitch.unit){
        // Without a stick command, split the angle between ball and goal.
        const d=dist(p,s.ball),g=Math.hypot(right-p.x,mid-p.y)||1;
        face(p,s.ball.x-p.x+d*(right-p.x)/g,s.ball.y-p.y+d*(mid-p.y)/g,dt);
      }
      else if(s.eleven&&p===s.user&&s.owner===p&&s.ballControl?.trapping&&
          (s.ballControl.arc!=null||s.ballControl.bend)&&(s.target||Math.hypot(s.input.x,s.input.y)>.22)){
        const heading=window.BallControl.direction(s,p);
        face(p,heading.x,heading.y,dt);
      }
      else if(p.gk)face(p,sign(p)*Math.max(60,Math.abs(s.ball.x-p.x)),s.ball.y-p.y,dt);
      else if(p.speed>.08)face(p,p.vx,p.vy,dt);
      else if(p===s.owner&&p===s.user&&s.ballControl?.turnToGoal&&s.held>.28&&!s.aim)
        face(p,right-p.x,mid-p.y,dt*.49);
      else if(p!==s.owner)face(p,s.ball.x-p.x,s.ball.y-p.y,dt);
    }
    if(s.eleven)return window.Referee.contacts(s,dt);
    // Separate overlapping bases so an opponent cannot go through a shielded player.
    for(let i=0;i<s.players.length;i++){
      const a=s.players[i];
      for(let j=i+1;j<s.players.length;j++){
        const b=s.players[j];
        const keepClear=s.owner?.gk&&(s.owner===a||s.owner===b);
        const r=a.team===b.team?35:keepClear?88:32;
        if(Math.abs(a.x-b.x)>r||Math.abs(a.y-b.y)>r)continue;
        const d=dist(a,b);
        if(d>=r)continue;
        const dx=d?(a.x-b.x)/d:1,dy=d?(a.y-b.y)/d:0;
        const z=(r-d)*(a.gk?0:b.gk?1:.5);
        a.x+=dx*z;a.y+=dy*z;b.x-=dx*(r-d-z);b.y-=dy*(r-d-z);
      }
      a.x=clamp(a.x,91,909);a.y=clamp(a.y,104,584);
    }
  }
  function recall(s){
    if(!s.advantage)return false;
    deadBall(s,{...s.advantage,recalled:true});
    return true;
  }
  function whistle(s,contacts,hit,through){
    const call=window.Referee.check(s,contacts,hit,through);
    if(!call)return false;
    const prior=s.advantage;
    if(prior&&prior.team!==call.team)return recall(s);
    const stats=s.stats[call.offender.team];
    stats.fouls++;stats.lastFoul=call.reason;
    if(call.followThrough)stats.steals--;
    const booking=window.Referee.report(s,call);
    if(!prior&&window.Referee.benefit(s,call,booking)){
      s.advantage={...call,booking,since:s.motionTime};
      return false;
    }
    // A second offence stops play at the more useful restart.
    if(prior&&call.kind!=='penalty'&&(prior.kind==='penalty'||
        sign(call.victim)*(call.x-prior.x)<0))return recall(s);
    deadBall(s,call);
    return true;
  }
  function deadBall(s,call,practice=false){
    if(showCards(s))return;
    for(const p of s.players)resetPose(p);
    const taker=window.Referee.setup(s,call);
    if(s.setPiece.kind==='penalty'){
      const side=s.random();
      s.setPiece.diveSide=side<.35?-1:side>.65?1:0;
    }
    phase(s,practice?'play':'restart');
    acquire(s,taker,true);
    s.setPiece.wait=call.team?1.15:s.drill?Infinity:9;
    if(!practice)message(s,'foul');
  }
  // Short practice starts use the same geometry and kick logic as a live match.
  // No goals or results from these sessions are written to the match record.
  function practice(s,kind){
    if(!s.eleven||!['loft','fk','pk','corner','chip'].includes(kind))return;
    s.drill=kind;
    if(s.system)window.Formations.set(s,0);
    s.rivalBlock=s.returnGuard=s.wingThreat=null;setTempo(s,1);
    const [blue,red]=s.teams,flank=s.random()<.5?-1:1;
    if(kind==='corner'){
      s.ball.x=right;s.ball.y=mid+flank*22*pitch.unit;s.lastTouch=red[0];
      restart(s,false);
      phase(s,'play');s.setPiece.wait=Infinity;
      return;
    }
    const place=(p,x,y)=>{
      resetPose(p);
      p.x=right-x*pitch.unit;p.y=mid+flank*y*pitch.unit;
    };
    for(const p of s.players){
      if(p.gk)continue;
      const ahead=(p.team?1000-p.home.x:p.home.x)-85;
      const metres=(p.team?47:68)-ahead/pitch.unit*.72;
      place(p,metres,(p.home.y-mid)/pitch.unit);
    }
    place(red[0],1.8,0);
    if(kind==='chip'){
      // One attacker through the middle with the keeper off his line.
      // Play resumes on the kick or on movement, just like the cross drill.
      for(const p of red.slice(1)){
        const metres=p.slot<=4?25:p.slot<=7?35:49;
        place(p,metres,(p.home.y-mid)/pitch.unit);
      }
      place(red[2],21,3);place(red[3],24,-6);
      const taker=blue[9],keeper=red[0];
      place(taker,16,2.5);place(keeper,8,1.1);
      keeper.vx=-2.4*pitch.unit;
      Object.assign(s.ball,{x:taker.x+.6*pitch.unit,y:taker.y,z:0,oz:0});
      acquire(s,taker,true);
      return;
    }
    if(kind==='loft'){
      const winger=blue[flank<0?8:10];
      place(winger,17,24);place(blue[9],10,-1);
      place(blue[flank<0?10:8],13,-17);
      place(red[2],13,10);place(red[3],15,-6);
      place(red[1],18,17);place(red[4],18,-16);
      Object.assign(s.ball,{x:winger.x+.6*pitch.unit,y:winger.y,z:0,oz:0});
      acquire(s,winger,true);return;
    }
    const spot={x:right-22*pitch.unit,y:mid+flank*4*pitch.unit};
    for(const [i,p] of red.slice(1,5).entries())place(p,15,3+i*3);
    place(blue[9],12,-8);
    deadBall(s,{...spot,team:0,kind:kind==='pk'?'penalty':'freeKick',victim:blue[6]},true);
  }
  function restart(s,side,forceGoalKick=false){
    if(recall(s)||showCards(s))return;
    // A boundary ends the attack. Do not teleport everyone into a restart
    // formation for a throw, corner or goal kick that will never be taken.
    if(s.lastPlay)return interval(s);
    const b=s.ball,team=side?1-s.lastTouch.team:(b.x<500?0:1);
    const corner=!forceGoalKick&&!side&&team===s.lastTouch.team;
    const next=corner?1-team:team;
    const kind=side?(s.eleven?'throwIn':'kickIn'):corner?'corner':'goalKick';
    for(const q of s.players)resetPose(q);
    let p;
    if(s.eleven){
      p=window.Referee.boundary(s,kind,next);
    }else{
      const group=s.teams[next],end=b.x<500?125:875;
      const x=side?clamp(b.x,150,850):end,y=side||corner?(b.y<mid?115:573):mid;
      p=side||corner?group.slice(1).sort((a,c)=>dist(a,{x,y})-dist(c,{x,y}))[0]:group[0];
      Object.assign(p,{x,y,dx:corner?0:sign(p),dy:corner?(y<mid?1:-1):0});
      for(const q of s.players)if(q!==p&&!q.gk&&dist(q,p)<100)
        q.x=clamp(x+(x>500?-102:102),102,898);
      b.x=x+22*p.dx;b.y=y+22*p.dy;s.trail.length=0;
      s.setPiece={kind,team:next,x:b.x,y:b.y,taker:p,boundary:true,wall:[]};
    }
    phase(s,'restart');acquire(s,p,true);
    if(kind==='throwIn'){
      p.throwIn=true;b.z=b.oz=1.86*pitch.unit;
    }
    s.setPiece.wait=p.gk?.7:next?1.05:9;
    message(s,side?'line':kind);
  }

  // A rebound from the goal frame is not a second player's touch.
  // Keep the restriction until an actual player contact or the next restart.
  function involvement(s,q){
    const first=s.restartTouch;
    if(s.penaltyFlight&&s.clock>=s.seconds*s.half&&!(q.gk&&q.team!==s.possession)){
      interval(s);return true;
    }
    let call=window.Referee.offence(s,q);
    const pending=s.pendingCards.length&&window.Referee.mustLeave(s,q);
    if(first?.taker===q||pending){
      const victim=s.teams[1-q.team].slice(1).sort((a,b)=>dist(a,q)-dist(b,q))[0];
      call={kind:'indirect',team:victim.team,victim,offender:q,reason:pending?'dismissal':'doubleTouch',
        x:clamp(s.ball.x,left,right),y:clamp(s.ball.y,pitch.top,pitch.bottom)};
    }
    s.restartTouch=null;
    if(!call)return false;
    if(recall(s))return true;
    deadBall(s,call);
    return true;
  }
  function score(s,team){
    if(s.advantage&&team!==s.advantage.team)return recall(s);
    const first=s.restartTouch;
    if(first){
      if(team!==first.taker.team){
        // No restart can score directly into the taker's own net.
        restart(s,false);return;
      }
      if(first.kind==='throwIn'||first.kind==='indirect'){
        restart(s,false,true);return;
      }
    }
    // A carry or an untouched delivery can still cross the line.
    if(!team&&needsPass(s)){
      restart(s,false,true);message(s,'passFirst');return;
    }
    s.scorer=team;s.score[team]++;
    const shooter=s.flight?.shotBy,save=s.flight?.parriedBy;
    const scorer=shooter?.team===team?shooter:s.lastTouch;
    if(save&&save.team!==team)s.stats[save.team].saves--;
    const goal={team,num:scorer.num,own:scorer.team!==team,clock:s.clock};
    const attempt=s.shotLog.at(-1);
    if(attempt&&attempt.team===team&&attempt.num===scorer.num&&
        (s.flight?.kind==='shot'?s.flight.from:shooter)===scorer)
      attempt.goal=true;
    if(s.addedTime>=1)goal.added=Math.floor(s.addedTime);
    s.goals.push(goal);
    const b=s.ball,v=s.flight||(s.eleven?b:s.lastTouch);
    s.net={x:b.x,y:b.y,z:b.z,vx:v.vx,vy:v.vy,vz:v.vz||0};
    if(!s.eleven)for(const p of s.players){
      p.celebrate=p.team===team&&!p.gk;p.kick=p.trap=p.speed=p.dive=0;
    }
    if(s.advantage)window.Referee.earned(s);
    if(showCards(s))return;
    phase(s,'goal');message(s,'goal');
  }
  // Five-a-side retains the short-pitch arcade contacts.
  function contact(s){
    const b=s.ball,r=s.radius,f=s.flight,p=s.owner,hit=window.Soccer.touchTime;
    let time=Infinity,kind='',who;
    const check=(t,k,q)=>{if(t>=0&&t<=1&&t<time){time=t;kind=k;who=q}};
    const {top,bottom,goalTop,goalBottom,postR,halfLine}=small;
    const line=r+halfLine;
    if(b.x<left-line||b.x>right+line){
      check(((b.x<500?left-line:right+line)-b.ox)/(b.x-b.ox),'end');
    }
    if(b.y<top-line||b.y>bottom+line){
      check(((b.y<mid?top-line:bottom+line)-b.oy)/(b.y-b.oy),'side');
    }
    for(const x of [left,right])for(const y of [goalTop,goalBottom]){
      const t=hit(b,x,y,x,y,r+postR);
      if(t<=1)check(t,'post',{x,y});
    }
    if(!p||!p.gk){
      for(const q of s.players){
        if(p?.team===q.team||q.recover>0)continue;
        if(p&&s.shield>0&&(!q.gk||s.level===2)&&!(q.tackle>0))continue;
        if(f?.from===q&&f.elapsed<(f.loft?f.duration*.5:.17))continue;
        if(f?.kind==='shot'&&f.from.team===q.team)continue;
        if(f?.loft&&b.z>(q.gk?76:60))continue;
        check(hit(b,q.ox,q.oy,q.x,q.y,r+q.reach),'take',q);
      }
    }
    if(!kind)return;
    b.x=b.ox+time*(b.x-b.ox);b.y=b.oy+time*(b.y-b.oy);
    if(kind==='take')acquire(s,who);
    else if(kind==='post'){
      const d=dist(b,who)||1,nx=(b.x-who.x)/d,ny=(b.y-who.y)/d;
      const u=f?.vx??p.vx,v=f?.vy??p.vy,k=2*Math.min(0,u*nx+v*ny);
      b.x=who.x+nx*(r+postR+.2);b.y=who.y+ny*(r+postR+.2);b.z=0;
      s.flight={kind:'loose',from:s.lastTouch,receiver:null,vx:(u-k*nx)*.68,vy:(v-k*ny)*.68,elapsed:0};
      s.owner=null;s.aim=s.target=null;message(s,'post');
    }else if(kind==='end'&&b.y>goalTop&&b.y<goalBottom)score(s,b.x>500?0:1);
    else restart(s,kind==='side');
  }
  function carry(s,p,dt){
    if(s.eleven)return window.BallControl.carry(s,p,dt);
    const b=s.ball;
    // A touch at each forward footfall. Between taps the ball runs ahead,
    // loses pace on the turf and is caught by the next stride. A sprint
    // takes a heavier touch, increasing the risk of a challenge.
    const phase=(p.step+Math.PI/2)%Math.PI/Math.PI;
    const sprint=p===s.user&&s.dash;
    // The shallower second half keeps even sprint touches rolling forward.
    const roll=2.598*phase*(1-phase)*(2-phase);
    const reach=p.gk?18:22+p.speed*((sprint?13:8)*roll-4);
    const side=p.gk?0:p.speed*Math.sin(p.step)*3.1;
    const dx=p.gk?sign(p):p.dx,dy=p.gk?0:p.dy;
    const forward=reach*dx-side*dy,across=reach*dy+side*dx;
    // Keep the incoming contact point and cushion the first touch. Keeper
    // gloves follow the ball from the actual save through to distribution.
    const catchTime=p.gk&&p.contact?clamp((.43-p.saveAge)/.35,0,1):p.trap;
    const mix=catchTime*catchTime*(3-2*catchTime);
    b.z=(p.touchZ||0)*mix;
    const x=p.x+forward+(p.touchX-forward)*mix;
    const y=p.y+across+(p.touchY-across)*mix;
    const gain=Math.min(1,dt*570/(Math.hypot(x-b.x,y-b.y)||1));
    b.x+=(x-b.x)*gain;b.y+=(y-b.y)*gain;
    if(p.contact){p.contact.x=b.x;p.contact.y=b.y;if(p.touchZ)p.contact.z=b.z}
    if(s.trail.length)s.trail.shift();
  }
  function net(s,dt){
    if(s.eleven){
      // The goal freezes the score and clock, but players still need a
      // few strides to stop. The keeper lands before looking back up.
      for(const p of s.players){
        const speed=Math.hypot(p.vx,p.vy);
        if(speed){
          const k=Math.max(0,1-pace(p.gk?8:10.5)*dt/speed);
          p.vx*=k;p.vy*=k;p.speed*=k;
          p.step+=Math.PI*speed*k*dt/(pitch.unit*(.72+1.28*p.speed));
          p.x=clamp(p.x+p.vx*dt,left+1,right-1);
          p.y=clamp(p.y+p.vy*dt,pitch.top+1,pitch.bottom-1);
        }
        p.kick=Math.max(0,p.kick-4*dt);p.trap=Math.max(0,p.trap-dt/.22);
        p.tackle=Math.max(0,p.tackle-dt);p.recover=Math.max(0,p.recover-dt);
        if(s.phaseTime>.23)p.dive=Math.max(0,p.dive-2.1*dt);
        if(p.leap)jumpStep(p,dt);
        if(p.parry&&(p.parry.age+=dt)>.55)p.parry=null;
      }
      return window.NetPhysics.step(s,dt);
    }
    const b=s.ball,n=s.net;
    if(!n||s.phaseTime>.7)return;
    // A damped rebound inside the net starts only after the whole ball
    // crossed the line. Nothing here participates in scoring.
    const t=s.phaseTime,dir=s.scorer?-1:1;
    const pocket=clamp(Math.abs(n.vx)*.031,11,21);
    const x=n.x+dir*pocket*(1-Math.exp(-8*t)*Math.cos(23*t));
    const y=clamp(n.y+n.vy*(1-Math.exp(-16*t))/16,284,404);
    b.angle+=Math.hypot(x-b.x,y-b.y)/s.radius;
    b.x=x;b.y=y;
    b.z=Math.max(0,n.z+t*(n.vz*.2-smallGravity*t/2));
  }
  const physicsHooks={whistle,acquire,involvement,score,restart,select,nearest,message,run};
  function roll(s,dt,contacts){
    if(s.eleven)return window.BallPhysics.step(s,dt,physicsHooks,contacts);
    const b=s.ball,p=s.owner,f=s.flight;
    b.ox=b.x;b.oy=b.y;b.oz=b.z;
    if(p){
      carry(s,p,dt);
    }else{
      f.elapsed+=dt;
      const drag=f.kind==='loose'?0:f.drag||0;
      const k=Math.exp(-drag*dt),step=drag?(1-k)/drag:dt;
      b.x+=f.vx*step;b.y+=f.vy*step;
      f.vx*=k;f.vy*=k;
      if(f.kind==='shot'&&f.gravity){
        b.z=Math.max(0,b.z+dt*(f.vz-f.gravity*dt/2));
        f.vz=b.z?f.vz-f.gravity*dt:0;
      }else if(f.loft){
        b.z=Math.max(0,smallGravity*.5*f.elapsed*(f.duration-f.elapsed));
        f.vz=b.z>0?smallGravity*(f.duration*.5-f.elapsed):0;
      }
      if(f.kind==='pass')f.travel=(f.travel||0)+Math.hypot(b.x-b.ox,b.y-b.oy);
      if(f.kind==='pass'&&f.travel>f.range+36){
        f.kind='loose';f.receiver=null;
      }
      if(f.kind==='loose'){
        f.vx*=1-dt*3;f.vy*=1-dt*3;
        if(f.elapsed>.85&&s.user!==nearest(s,b))select(s,nearest(s,b));
        if(f.elapsed>1.6&&!s.target&&!s.input.x&&!s.input.y)run(s,b.x,b.y);
      }
      s.trail.push({x:b.ox,y:b.oy,z:b.oz});
      if(s.trail.length>13)s.trail.shift();
    }
    contact(s);
    b.angle+=Math.hypot(b.x-b.ox,b.y-b.oy)/s.radius;
  }
  function interval(s){
    if(showCards(s))return;
    s.setPiece=s.lastPlay=null;
    phase(s,s.half===1&&!s.drill?'half':'end');
    if(s.phase==='half'&&s.rivalBlock){
      s.firstBlock=s.rivalBlock;
      if(s.score[0]>s.score[1])s.rivalBlock='press';
      else if(s.score[1]>s.score[0]||s.centralShots>=2)s.rivalBlock='screen';
      else if(!s.stats[1].shots&&s.rivalBlock==='screen')s.rivalBlock='balance';
    }
    // The final kick (including a late penalty) may outlast the clock.
    message(s,s.drill?'drillEnd':s.phase==='half'?'halfTime':'fullTime');
  }
  // Judge the move that was alive at zero. A change of control ends it;
  // a block, a parry or a contested touch does not change possession.
  // Pitch coordinates are shared across both formats, times are real seconds.
  function playOn(s){
    const end=s.lastPlay,team=end.team,t=s.addedTime,p=s.owner,f=s.flight;
    if(s.possession!==team||p?.gk)return false;
    if(s.advantage)return true;
    const dir=team?-1:1,goal=team?left:right,third=(right-left)/3;
    const depth=dir*(goal-s.ball.x),wide=Math.abs(s.ball.y-mid);
    const range=Math.hypot(depth,wide*.72);
    const limit=s.eleven?6:4;
    // Count progress towards the goal, including a winger cutting inside.
    // The best distance, rather than the last touch, prevents endless resets.
    if(range<end.best-8){
      end.best=range;end.progress=t;
    }
    if(f?.kind==='pass'){
      const target=dir*(goal-f.x),inside=Math.abs(f.y-mid);
      const cutback=target<165&&inside<150&&inside+20<wide;
      const delivery=target<third&&(cutback||target<depth+24);
      // Finish a delivery already in the air even if the runner reaches
      // the far post just after the normal window for building an attack.
      if(end.delivery===f)return t<end.arrival;
      if(delivery&&t<limit){
        end.delivery=f;end.arrival=t+Math.max(2.8,(f.duration||0)+.35);
        return true;
      }
      // A square or backwards ball to safety is a natural stopping point.
      return dir*f.vx>0&&target<415&&t<1.2;
    }
    if(f?.kind==='loose'){
      // Allow a scramble in the box, but not a clearance out of danger.
      return range<205&&f.elapsed<1.2&&t<limit+1;
    }
    if(end.delivery){
      // Allow the trap and a buffered first-time finish on the arrival tick.
      end.delivery=null;end.progress=t;
      end.finishBy=t+.75;
    }
    const idle=t-end.progress;
    if(s.aim?.kind==='shoot'&&range<third&&idle<2&&t<limit+.75)return true;
    if(t>=limit&&t>=end.finishBy)return false;
    if(range<190)return idle<1.45;
    if(depth<third)return idle<1.1&&range<end.best+65;
    // Give a fast break a chance to enter the final third. Elsewhere wait
    // briefly for control, instead of cutting off a challenge mid-stride.
    if(depth<third+80&&dir*p.vx>(s.eleven?pace(2.5):72))return t<1.6;
    return depth<415&&t<.3&&s.held<.35;
  }
  function step(s,dt,elapsed){
    s.phaseTime+=elapsed;
    const until=s.seconds*s.half;
    if(s.phase==='goal'||s.phase==='restart'){
      if(s.phase==='goal')net(s,dt);
      if(s.phaseTime<(s.phase==='goal'?1.65:s.setPiece&&!s.setPiece.boundary?1.55:.72))return;
      if((s.drill&&(!s.setPiece||s.setPiece.boundary))||(s.clock>=until&&s.setPiece?.kind!=='penalty'))return interval(s);
      if(s.phase==='goal')kickoff(s,1-s.scorer);
      phase(s,'play');message(s,'whistle');return;
    }
    // A kick-off is one kick. Keep the ball on the centre spot while
    // choosing a receiver or aiming a direct shot. The clock starts on
    // release, and the same rule applies after either side concedes.
    if(s.kickoffTaker&&s.owner===s.kickoffTaker){
      s.held+=dt;
      if(s.owner.team&&s.held>=.31)release(s,plan(s,'pass',.49,{},s.kickoffWing));
      return;
    }
    // No clock, AI runs or player drift before the restart. A penalty
    // awarded at the whistle is allowed to finish. In practice take your time.
    if(s.setPiece){
      s.held+=dt;
      if(s.phaseTime>=s.setPiece.wait&&!s.aim){
        const piece=s.setPiece;
        if(piece.boundary){
          const cross=s.eleven&&piece.kind==='corner';
          const short=cross&&piece.team&&s.random()<.2;
          // Goal kicks and CPU restarts always release the ball. The kicker
          // never dribbles it off the spot or runs the match clock down.
          release(s,plan(s,cross&&!short?'loft':'pass',.55,{}));
        }else{
          const a=needsPass(s)?{kind:'pass',power:.55}:window.Referee.choose(s);
          release(s,plan(s,a.kind,a.power,{},a.receiver,a.goalY));
        }
      }
      return;
    }
    if(s.drill&&s.possession===1){
      for(const p of s.players)if(p.leap)jumpStep(p,dt);
      s.stopped=(s.stopped||0)+dt;
      if(s.stopped>.65)return interval(s);
      if(s.owner?.gk)carry(s,s.owner,dt);
      return;
    }
    // Count real seconds towards the whistle, possession and the HUD.
    // Decisions and supporting runs follow the simulated ball instead.
    s.motionTime+=dt;
    const live=Math.min(elapsed,until-s.clock);
    s.clock=Math.min(until,s.clock+live);
    const stats=s.stats[s.possession];
    stats.time+=live;
    if(!s.drill&&s.clock>=until){
      // Capture the team before resolving this tick's challenges. Do not
      // give the side that just won the ball a new attacking phase.
      s.lastPlay??={team:s.possession,best:Infinity,progress:0,finishBy:0};
      s.addedTime+=elapsed-live;
      stats.added+=elapsed-live;
    }
    s.shield-=dt;
    think(s,dt);
    const contacts=moveAll(s,dt);
    // Sweep the ball and challenges against the same uncorrected paths.
    // Separation impulses must not change which collision happened first.
    roll(s,dt,contacts);
    if(s.phase==='half'||s.phase==='end')return;
    if(s.eleven&&s.phase==='play'&&!s.setPiece)window.BodyPhysics.resolve(s,dt);
    // A deflected shot can still go in, including after a late foul.
    const liveShot=s.flight?.kind==='shot'||s.flight?.shotBy&&s.flight.elapsed<1.5||
      s.penaltyFlight&&s.flight&&(s.ball.z>0||Math.hypot(s.flight.vx,s.flight.vy)>.15*pitch.unit);
    if(s.advantage&&!liveShot){
      const result=window.Referee.outcome(s);
      if(result==='play')window.Referee.earned(s);
      else if(result==='recall')recall(s);
    }
    if(s.setPiece&&!s.setPiece.boundary)return;
    if(s.clock>=until&&s.phase!=='goal'&&!liveShot&&(s.drill||!playOn(s)))interval(s);
  }
  function advance(s,dt,onPassEnd,record){
    if(!Number.isFinite(dt)||dt<=0)return;
    s.acc+=dt;
    while(true){
      if(s.phase!=='play'&&s.phase!=='restart'&&s.phase!=='goal'){s.acc=0;return}
      // Check again inside the loop: a foul or goal can land mid-frame.
      const live=s.phase==='play'&&!s.setPiece&&!s.kickoffTaker;
      const elapsed=live?tick/s.tempo:tick;
      if(s.acc+1e-10<elapsed)return;
      const pass=onPassEnd&&s.flight?.kind==='pass'?s.flight:null;
      if(s.eleven)window.Footwork?.prepare(s);
      if(record)record();
      s.acc-=elapsed;step(s,tick,elapsed);
      if(s.eleven){
        updateSwitch(s);
        // Sample animation after all contacts have resolved, including
        // every fixed tick between paints on a slower display.
        window.Footwork?.update(s,tick);
      }
      // Resolve buffered one-touch input at contact, even when several
      // physics steps fit between successive frames on a slower screen.
      if(pass&&s.flight!==pass)onPassEnd();
      if(s.eleven){
        window.AerialMotion?.update(s,tick);
        window.GroundMotion?.update(s,tick);
      }
    }
  }
  // Check the same lead and runner momentum the kick will actually use.
  const throughPoint=(s,receiver,power)=>plan(s,'through',power,{},receiver);
  return {make,rebuild,start,advance,tempos,setTempo,plans,setPlan,setDefense,position,select:choose,change,nextDefender,direction,run,kick,aim,shotReach,needsPass,suggestion,tackle,practice,throughPoint};
})();
