// Continuous 11v11 and five-a-side play. The clock and match state are DOM-free.
window.Five=(()=>{
  'use strict';
  const clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const tick=1/120, left=85,right=915,top=82,bottom=606,mid=344;
  const small={top,bottom,goalTop:270,goalBottom:418,postR:3.7,halfLine:1.8};
  // One second of XI play uses a second of running and ball travel.
  // Match length only sets the whistle time.
  const pitch=window.PitchScale;
  const pace=mps=>mps*pitch.unit;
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
    p.recover=p.vx=p.vy=p.speed=p.kick=p.dy=p.trap=p.dive=p.saveAge=0;
    p.dx=sign(p);p.step=0;p.contact=null;p.celebrate=false;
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
    const s={kid,level,seconds,random,teams,eleven,players:teams.flat(),radius,ball:{x:500,y:mid,angle:0},
      flight:null,target:null,aim:null,trail:[],acc:0,clock:0,half:1,phase:'ready',phaseTime:0,
      goals:[],score:[0,0],stats:[0,1].map(()=>({shots:0,passes:0,completed:0,steals:0,saves:0,time:0})),
      input:{x:0,y:0},dash:false,press:false,contain:false,events:[],notice:'',noticeUntil:0};
    kickoff(s,0);return s;
  }
  function message(s,kind){
    s.notice=kind;s.noticeUntil=s.clock+1.02;s.events.push(kind);
  }
  function phase(s,name){
    s.phase=name;s.phaseTime=0;s.aim=s.target=null;
    s.input={x:0,y:0};s.dash=s.press=s.contain=false;
  }
  function select(s,p){
    if(!p||p.team!==0||p.gk||!s.teams[0].includes(p))return;
    if(s.owner?.team===0&&!s.owner.gk&&p!==s.owner)return;
    if(p!==s.user){s.target=null;s.aim=null;s.user=p}
  }
  function nearest(s,point,omit){
    return s.teams[0].slice(1).filter(p=>p!==omit).sort((a,b)=>dist(a,point)-dist(b,point))[0];
  }
  function change(s){
    if(s.possession===1||s.flight?.kind==='loose')select(s,nearest(s,s.ball,s.user));
  }
  function direction(s,x,y){
    s.input={x,y};s.target=null;
  }
  function run(s,x,y){
    s.input={x:0,y:0};
    s.target=s.eleven?
      {x:clamp(x,left+2,right-2),y:clamp(y,pitch.top+2,pitch.bottom-2)}:
      {x:clamp(x,94,906),y:clamp(y,105,586)};
  }
  function acquire(s,p,restart=false){
    const old=s.possession,f=s.flight;
    // A dispossessed player needs a step to regain balance before tackling.
    if(!restart&&p.team!==old){
      const prev=s.owner||(f?.elapsed<.1?f.from:null);
      if(prev&&!prev.gk){
        prev.recover=.38;
        prev.recoverX=prev.x-sign(prev)*45;prev.recoverY=prev.y+(prev.y>mid?-76:76);
      }
    }
    s.kickoffWing=null;
    if(s.eleven)s.previousPass=!restart&&f?.kind==='pass'&&f.from.team===p.team?f.from:null;
    p.recover=p.kick=0;
    p.trap=restart?0:1;
    p.touchX=s.ball.x-p.x;p.touchY=s.ball.y-p.y;
    if(p.gk&&!restart&&p.team!==old){
      p.saveAge=0;
      p.contact={x:s.ball.x,y:s.ball.y};
      p.dive=Math.max(p.dive,Math.min(1,Math.abs(p.touchY)/(s.eleven?11:32)));
    }
    if(!restart){
      if(f?.kind==='pass'&&p.team===old&&p!==f.from){
        s.stats[old].completed++;s.events.push('receive');
      }else if(old!==p.team){
        if(p.gk&&f?.kind==='shot'){s.stats[p.team].saves++;message(s,'save')}
        else {s.stats[p.team].steals++;message(s,p.team?'lost':'won')}
      }
    }
    s.possession=p.team;s.owner=p;s.held=0;s.flight=null;s.aim=s.target=null;
    s.think=0;s.choice=null;s.shield=restart?(s.kid&&!p.team?1.05:.64):(p.gk?.8:.21);
    // Give a receiver time to look up. Running at the defence uses the space sooner.
    s.space=!p.team&&!p.gk?[s.kid?3:2.45,s.kid?1.75:1.51,0][s.level]:0;
    if(s.space)s.shield=Math.max(s.shield,s.level===0?.56:.4);
    s.press=s.contain=false;
    if(!p.team&&!p.gk)select(s,p);
    else if(p.team&&(!s.user||restart||old===0||f?.kind==='pass'))select(s,nearest(s,p));
    if(!s.user)s.user=s.teams[0][s.eleven?9:4];
    s.lastTouch=p;
  }
  function kickoff(s,team){
    for(const p of s.players){
      if(s.eleven){
        p.x=p.roleId==='cf'&&p.team===team?500-sign(p)*.6*pitch.unit:p.home.x;
      }else{
        const kickoffX=[116,252,380,380,p.team===team?478:393][p.slot];
        p.x=p.team?1000-kickoffX:kickoffX;
      }
      p.y=p.home.y;
      resetPose(p);
    }
    s.ball.x=500;s.ball.y=mid;s.trail.length=0;s.net=null;
    acquire(s,s.teams[team][s.eleven?9:4],true);
    // Vary the first play after conceding, even if the human player uses
    // auto-cover and the kick-off positions are exactly the same.
    // With two extra midfielders on a full side the CPU can lay the ball
    // back or play wide without dribbling alone into the centre circle.
    const outlets=s.eleven?[6,7,8,10]:[0,1];
    s.kickoffWing=team&&(s.eleven||s.random()<[.42,.55,.65][s.level])?
      s.teams[team][outlets[Math.floor(s.random()*outlets.length)]]:null;
  }
  function start(s){
    if(s.phase==='half'){s.half=2;kickoff(s,1)}
    else if(s.phase!=='ready')return;
    phase(s,'play');message(s,'whistle');
  }
  function outlet(s,carrier,v){
    const easy=!carrier.team&&s.level===0;
    const ux=v?.x||0,uy=v?.y||0,mag=Math.hypot(ux,uy);
    let best=-Infinity,pick;
    for(const q of s.teams[carrier.team]){
      if(q===carrier)continue;
      const dx=q.x-carrier.x,dy=q.y-carrier.y,d=Math.hypot(dx,dy)||1;
      let risk=0;
      for(const e of s.teams[1-carrier.team]){
        const t=clamp(((e.x-carrier.x)*dx+(e.y-carrier.y)*dy)/(d*d),0,1);
        risk+=Math.max(0,(s.eleven?36:72)-Math.hypot(e.x-carrier.x-t*dx,e.y-carrier.y-t*dy));
      }
      const directed=mag>.2;
      const blocked=easy&&!directed&&lane(s,q.x,q.y)<(s.eleven?15:34);
      // Do not keep recommending the same two players exchanging backward
      // passes on a crowded flank when there is another open lane.
      const repeat=easy&&!directed&&s.previousPass===q&&dx<0?54:0;
      const switchSide=s.eleven&&!directed&&easy?
        (Math.abs(carrier.y-mid)-Math.abs(q.y-mid))*.16:0;
      const value=(directed?180*(ux*dx+uy*dy)/(mag*d):dx*sign(carrier)*(easy?.53:.27))
        -(blocked?95:0)-repeat+switchSide-d*.145-risk*(directed?(easy?1.3:.65):1.75)-(q.gk?(directed?55:220):0);
      if(value>best){pick=q;best=value}
    }
    return pick;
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
  function suggestion(s){
    if(s.level!==0||s.phase!=='play'||s.owner!==s.user||s.aim)return null;
    const shot=plan(s,'shoot',0,{});
    const range=Math.hypot(right-s.ball.x,s.ball.y-mid);
    const shootable=!s.eleven||Math.abs(s.ball.y-mid)<Math.max(38,(right-s.ball.x)*.85);
    if(shootable&&range<=(s.eleven?(s.kid?221:201):(s.kid?332:300))&&lane(s,right,shot.y)>(s.eleven?15:32))return shot;
    if(s.target||s.user.speed>.36)return null;
    const pass=plan(s,'pass',0,{});
    if(pass&&!pass.receiver.gk&&lane(s,pass.x,pass.y)>(s.eleven?14:31))return pass;
    return null;
  }
  function plan(s,kind,power,v,receiver,goalY){
    const p=s.owner;
    if(!p)return null;
    const dir=sign(p);
    if(kind==='shoot'){
      const g=s.teams[1-p.team][0];
      const directed=Math.abs(v?.y||0)>.2;
      let side=directed?Math.sign(v.y):(g.y>=mid?-1:1);
      if(!p.team&&s.level===0&&!directed&&goalY==null){
        // A neutral kick uses the unmarked corner when the far one is blocked.
        const offset=s.eleven?pitch.corner:53;
        if(lane(s,right,mid+side*offset)<(s.eleven?14:32)&&
          lane(s,right,mid-side*offset)>(s.eleven?16:38))side*=-1;
      }
      const shift=s.eleven?pitch.corner:s.kid||!s.level||Math.abs(v?.y||0)>.2?53:51;
      const y=goalY==null?mid+side*shift:s.eleven?clamp(goalY,pitch.goalTop-10,pitch.goalBottom+10):clamp(goalY,246,442);
      return {kind,x:p.team?left:right,y,receiver:null,power};
    }
    const q=receiver||outlet(s,p,v);
    if(!q||q===p||!s.teams[p.team].includes(q))return null;
    const lead=kind==='through'&&!q.gk?Math.min(s.eleven?40+power*42:68+power*66,dist(p,q)*.57):0;
    let anticipation=s.eleven?Math.min(.39,dist(q,s.ball)/440):Math.min(.24,dist(q,s.ball)/1100);
    if(!p.team&&s.level===0&&kind==='pass'){
      // Don't lead a teammate into an opponent if the ball can reach their feet.
      const ahead=lane(s,q.x+q.vx*anticipation,q.y+q.vy*anticipation);
      if(ahead<50&&lane(s,q.x,q.y)>ahead)anticipation=0;
    }
    return {kind,x:clamp(q.x+lead*dir+q.vx*anticipation,s.eleven?91:105,s.eleven?909:895),
      y:clamp(q.y+q.vy*anticipation,s.eleven?pitch.top+6:108,s.eleven?pitch.bottom-6:579),receiver:q,power};
  }
  function aim(s,kind,power=0,v={}){
    s.aim=kind&&s.owner===s.user?plan(s,kind,power,v):null;
  }
  function release(s,a){
    const p=s.owner,shot=a.kind==='shoot',b=s.ball;
    const dx=shot?sign(p)*Math.max(6,sign(p)*(a.x-b.x)):a.x-b.x,dy=a.y-b.y,d=Math.hypot(dx,dy)||1;
    const floor=p.team?0:(shot?[.73,.61,0]:[.51,.39,0])[s.level];
    const power=Math.max(a.power,floor);
    // Grass slows a ground pass perceptibly. Compensate at release so the
    // intended arrival time and the existing keeper reaction window hold.
    const drag=shot?.065:.29;
    // Short combinations start softer than a diagonal over the midfield.
    // Lead a through ball only as fast as the intended runner can arrive.
    let speed;
    if(s.eleven){
      const distance=d/pitch.unit;
      speed=pace(shot?18+13*power:Math.min(26,8+6*power+distance*.26));
      if(a.kind==='through'){
        // Account for the time to accelerate. A standing runner should be
        // able to meet a well weighted pass into an unmarked channel.
        const q=a.receiver,run=dist(a,q),accel=pace(6.8);
        const v=clamp(((a.x-q.x)*q.vx+(a.y-q.y)*q.vy)/(run||1),-pace(4),pace(7.4));
        const max=pace(7.4),ramp=(max*max-v*v)/(2*accel);
        const time=run>ramp?(max-v)/accel+(run-ramp)/max:
          (Math.sqrt(v*v+2*accel*run)-v)/accel;
        speed=Math.min(speed,drag*d/-Math.expm1(-drag*Math.max(time,.01)));
      }
      speed=Math.max(speed,d*drag+pace(3));
    }else{
      const rate=shot?540+290*power:400+190*power;
      speed=drag*d/-Math.expm1(-drag*d/rate);
    }
    s.flight={kind:shot?'shot':'pass',from:p,x:a.x,y:a.y,vx:dx/d*speed,vy:dy/d*speed,
      elapsed:0,receiver:a.receiver,through:a.kind==='through',range:d,travel:0,drag};
    s.stats[p.team][shot?'shots':'passes']++;
    s.lastTouch=p;s.owner=null;s.aim=s.target=null;p.kick=1;s.trail.length=0;
    p.trap=p.dive=0;p.contact=null;
    if(dx||dy){p.dx=dx/d;p.dy=dy/d}
    s.events.push(shot?'shot':'pass');
    if(!shot&&!p.team&&!a.receiver.gk)select(s,a.receiver);
    if(p.team&&a.receiver&&s.user&&dist(s.user,a.receiver)>225)select(s,nearest(s,a.receiver));
  }
  function kick(s,kind,power=0,v={},receiver=null,goalY=null){
    if(s.phase!=='play'||!s.owner||s.owner!==s.user)return false;
    const a=plan(s,kind,clamp(power,0,1),v,receiver,goalY);
    if(!a)return false;
    release(s,a);return true;
  }
  function face(p,x,y,dt){
    if((!x&&!y)||p.kick>.28)return;
    const angle=Math.atan2(p.dx*y-p.dy*x,p.dx*x+p.dy*y);
    const turn=(p.eleven?13-6*p.speed:p.gk?9:19-6*p.speed)*dt;
    const step=clamp(angle,-turn,turn),cos=Math.cos(step),sin=Math.sin(step);
    const dx=p.dx*cos-p.dy*sin;
    p.dy=p.dx*sin+p.dy*cos;p.dx=dx;
  }
  function move(p,x,y,speed,dt){
    const d=Math.hypot(x-p.x,y-p.y)||1;
    // Leave room to brake at a target, especially for short supporting steps.
    if(p.eleven)speed=Math.min(pace(p.gk?5.2:8.4),speed*pace(5.9)/188);
    const brake=p.eleven?pace(p.gk?16:9.5):p.gk?2600:1760;
    const v=Math.min(speed,d/dt,Math.sqrt(2*brake*d));
    const ax=(x-p.x)*v/d-p.vx,ay=(y-p.y)*v/d-p.vy;
    const accel=p.gk||p.vx*ax+p.vy*ay<0?brake:p.eleven?pace(6.8):1320;
    const k=Math.min(1,dt*accel/(Math.hypot(ax,ay)||1));
    p.vx+=ax*k;p.vy+=ay*k;
    const m=Math.hypot(p.vx,p.vy);
    // Lengthen the stride at full speed instead of spinning the legs faster.
    if(p.eleven){
      p.speed=Math.min(m/pace(7.5),1);
      const stepLength=pitch.unit*(.72+1.28*p.speed);
      p.step+=Math.PI*m*dt/stepLength;
    }else{
      p.speed=Math.min(m/182,1);p.step+=m*dt*clamp(.107-m*.00013,.071,.1);
    }
    p.x+=p.vx*dt;p.y+=p.vy*dt;
  }
  function steer(s,p,dt){
    const v=s.input,d=Math.min(1,Math.hypot(v.x,v.y)),base=s.kid?164:188;
    let x=p.x+v.x*180,y=p.y+v.y*180,speed=base*d*(s.dash?1.4:1);
    // Assist the selected defender until the user takes over. Hard stays manual.
    if(s.level<2&&!d&&!s.target&&!s.press&&!s.contain&&
        (s.possession===1||s.flight?.kind==='loose')){
      const t=window.FiveAI.target(s,p);
      move(p,t.x,t.y,t.speed*(s.level===0?.62:.48),dt);return;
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
    move(p,x,y,speed,dt);
  }
  function think(s,dt){
    const p=s.owner;
    if(!p)return;
    s.held+=dt;
    if(s.space>0)s.space-=dt*(1+p.speed*(s.level===0?1.6:1.2));
    if(p.gk){
      if(s.held>.68)release(s,plan(s,'pass',.55,{}));
      return;
    }
    if(!p.team)return;
    if((s.think-=dt)>0)return;
    s.think=.1;
    const a=s.choice=window.FiveAI.attack(s);
    if(a.kind==='carry'||s.held<.18)return;
    if(s.kickoffWing&&a.receiver===s.kickoffWing&&s.held<.31)return;
    const target=a.kind==='shot'?plan(s,'shoot',a.power,{},null,a.y):plan(s,a.through?'through':'pass',a.power,{},a.receiver);
    if(target)release(s,target);
  }
  function moveAll(s,dt){
    if(s.eleven)window.FiveAI.mark(s);
    for(const p of s.players){
      p.ox=p.x;p.oy=p.y;p.kick=Math.max(0,p.kick-4*dt);
      p.trap=Math.max(0,p.trap-dt/.22);
      if(p===s.owner&&p.gk){
        p.vx=p.vy=p.speed=0;
        if(p.contact){
          p.saveAge+=dt;p.dive=Math.max(0,p.dive-2.3*dt);
          if(p.saveAge>.48)p.contact=null;
        }
        face(p,sign(p),0,dt);
        continue;
      }
      if(p.recover>0&&p!==s.owner){
        p.recover-=dt;
        move(p,p.recoverX,p.recoverY,118,dt);
      }else if(s.flight?.receiver===p){
        const f=s.flight;
        move(p,f.x,f.y,p.gk?140:236,dt);
      }else if(p===s.user)steer(s,p,dt);
      else {
        let t;
        if(p===s.owner)t=s.choice?.kind==='carry'?s.choice:{x:p.x,y:p.y,speed:0};
        else t=window.FiveAI.target(s,p);
        move(p,t.x,t.y,t.speed,dt);
        if(p.gk)p.dive+=clamp((t.dive||0)-p.dive,-dt*6,dt*9);
      }
      if(p.gk)face(p,sign(p)*Math.max(60,Math.abs(s.ball.x-p.x)),s.ball.y-p.y,dt);
      else if(p.speed>.08)face(p,p.vx,p.vy,dt);
      else if(p!==s.owner)face(p,s.ball.x-p.x,s.ball.y-p.y,dt);
    }
    // Separate overlapping bases so an opponent cannot go through a shielded player.
    for(let i=0;i<s.players.length;i++){
      const a=s.players[i];
      for(let j=i+1;j<s.players.length;j++){
        const b=s.players[j];
        const keepClear=s.owner?.gk&&(s.owner===a||s.owner===b);
        const r=s.eleven?(a.team===b.team?10:keepClear?28:5.5):a.team===b.team?35:keepClear?88:32;
        if(Math.abs(a.x-b.x)>r||Math.abs(a.y-b.y)>r)continue;
        const d=dist(a,b);
        if(d>=r)continue;
        const dx=d?(a.x-b.x)/d:1,dy=d?(a.y-b.y)/d:0;
        const z=(r-d)*(a.gk?0:b.gk?1:.5);
        a.x+=dx*z;a.y+=dy*z;b.x-=dx*(r-d-z);b.y-=dy*(r-d-z);
      }
      if(s.eleven){
        a.x=clamp(a.x,left+2,right-2);a.y=clamp(a.y,pitch.top+2,pitch.bottom-2);
      }else{
        a.x=clamp(a.x,91,909);a.y=clamp(a.y,104,584);
      }
    }
  }
  // Spread nearby players around a restart. Pushing everyone to the same
  // X piles several shirts on top of each other along a crowded touchline.
  function stepAway(players,taker,q){
    const gap=q.team===taker.team?63:9.15*pitch.unit+5;
    if(dist(q,taker)>=gap)return;
    let best,score=Infinity;
    for(const r of [gap+2,gap+40]){
      for(let i=0;i<24;i++){
        const angle=i*Math.PI/12;
        const spot={x:taker.x+r*Math.cos(angle),y:taker.y+r*Math.sin(angle)};
        if(spot.x<101||spot.x>899||spot.y<110||spot.y>578)continue;
        const cost=dist(q,spot);
        if(cost>=score||players.some(a=>a!==q&&dist(a,spot)<36))continue;
        best=spot;score=cost;
      }
    }
    if(best)Object.assign(q,best);
  }
  function restart(s,side){
    const b=s.ball,team=side?1-s.lastTouch.team:(b.x<500?0:1);
    const corner=!side&&team===s.lastTouch.team;
    const next=corner?1-team:team;
    const group=s.teams[next];
    const rail=b.y<mid?115:573;
    let x=clamp(b.x,150,850),y=rail;
    if(!side){x=b.x<500?125:875;if(!corner)y=mid}
    if(s.eleven){
      if(side||corner)y=b.y<mid?pitch.top+2:pitch.bottom-2;
      if(side)x=clamp(b.x,left+6,right-6);
      if(corner)x=b.x<500?left+2:right-2;
    }
    const spot={x,y};
    const p=side||corner?group.slice(1).sort((a,c)=>dist(a,spot)-dist(c,spot))[0]:group[0];
    for(const q of s.players){
      q.vx=q.vy=q.speed=q.kick=q.trap=q.dive=0;q.contact=null;
    }
    Object.assign(p,{x,y,dx:sign(p),dy:0});
    if(corner||(s.eleven&&side)){
      p.dx=0;p.dy=y<mid?1:-1;
    }
    for(const q of s.players){
      if(q===p||dist(q,p)>100||q.gk)continue;
      if(s.eleven){stepAway(s.players,p,q);continue}
      q.x=clamp(x+(x>500?-102:102),102,898);
      q.vx=q.vy=0;
    }
    const reach=s.eleven ? .6*pitch.unit : 22;
    b.x=x+reach*p.dx;b.y=y+reach*p.dy;s.trail.length=0;
    phase(s,'restart');acquire(s,p,true);
    message(s,side?'line':corner?'corner':'goalKick');
  }
  function score(s,team){
    s.scorer=team;s.score[team]++;
    s.goals.push({team,num:s.lastTouch.num,own:s.lastTouch.team!==team,clock:s.clock});
    const b=s.ball,v=s.flight||s.lastTouch;
    s.net={x:b.x,y:b.y,vx:v.vx,vy:v.vy};
    for(const p of s.players){
      p.celebrate=p.team===team&&!p.gk;p.kick=p.trap=p.speed=p.dive=0;
    }
    phase(s,'goal');message(s,'goal');
  }
  function contact(s){
    const b=s.ball,r=s.radius,f=s.flight,p=s.owner,hit=window.Soccer.touchTime;
    let time=Infinity,kind='',who;
    const check=(t,k,q)=>{if(t>=0&&t<=1&&t<time){time=t;kind=k;who=q}};
    const {top,bottom,goalTop,goalBottom,postR,halfLine}=s.eleven?pitch:small;
    const line=r+halfLine;
    if(b.x<left-line||b.x>right+line){
      check(((b.x<500?left-line:right+line)-b.ox)/(b.x-b.ox),'end');
    }
    if(b.y<top-line||b.y>bottom+line){
      check(((b.y<mid?top-line:bottom+line)-b.oy)/(b.y-b.oy),'side');
    }
    // The regulation width is between inside edges, not post centres.
    const offset=s.eleven?postR:0;
    for(const x of [left,right])for(const y of [goalTop-offset,goalBottom+offset]){
      check(hit(b,x,y,x,y,r+postR),'post',{x,y});
    }
    if(!p||!p.gk){
      for(const q of s.players){
        if(p?.team===q.team||q.recover>0)continue;
        if(p&&s.shield>0&&(!q.gk||s.level===2))continue;
        if(f?.from===q&&f.elapsed<.17)continue;
        if(f?.kind==='shot'&&f.from.team===q.team)continue;
        const stretch=s.eleven&&q.gk?pitch.unit*.58*q.dive:0;
        check(hit(b,q.ox,q.oy,q.x,q.y,r+q.reach+stretch),'take',q);
      }
    }
    if(!kind)return;
    b.x=b.ox+time*(b.x-b.ox);b.y=b.oy+time*(b.y-b.oy);
    if(kind==='take')acquire(s,who);
    else if(kind==='post'){
      const d=dist(b,who)||1,nx=(b.x-who.x)/d,ny=(b.y-who.y)/d;
      const u=f?.vx??p.vx,v=f?.vy??p.vy,k=2*Math.min(0,u*nx+v*ny);
      b.x=who.x+nx*(r+postR+.2);b.y=who.y+ny*(r+postR+.2);
      s.flight={kind:'loose',from:s.lastTouch,receiver:null,vx:(u-k*nx)*.68,vy:(v-k*ny)*.68,elapsed:0};
      s.owner=null;s.aim=s.target=null;message(s,'post');
    }else if(kind==='end'&&b.y>goalTop&&b.y<goalBottom)score(s,b.x>500?0:1);
    else restart(s,kind==='side');
  }
  function carry(s,p,dt){
    const b=s.ball;
    // A touch at each forward footfall. Between taps the ball runs ahead,
    // loses pace on the turf and is caught by the next stride. A sprint
    // takes a heavier touch, increasing the risk of a challenge.
    const phase=(p.step+Math.PI/2)%Math.PI/Math.PI;
    const sprint=p===s.user&&s.dash;
    // The shallower second half keeps even sprint touches rolling forward.
    const roll=2.598*phase*(1-phase)*(2-phase);
    const scale=s.eleven ? .6*pitch.unit/22 : 1;
    const reach=scale*(p.gk?18:22+p.speed*((s.eleven&&sprint?24:sprint?13:8)*roll-4));
    const side=p.gk?0:p.speed*Math.sin(p.step)*3.1*scale;
    const dx=p.gk?sign(p):p.dx,dy=p.gk?0:p.dy;
    const forward=reach*dx-side*dy,across=reach*dy+side*dx;
    // Keep the incoming contact point and cushion the first touch. Keeper
    // gloves follow the ball from the actual save through to distribution.
    const catchTime=p.gk&&p.contact?clamp((.43-p.saveAge)/.35,0,1):p.trap;
    const mix=catchTime*catchTime*(3-2*catchTime);
    const x=p.x+forward+(p.touchX-forward)*mix;
    const y=p.y+across+(p.touchY-across)*mix;
    const gain=Math.min(1,dt*(s.eleven?pace(14):570)/(Math.hypot(x-b.x,y-b.y)||1));
    b.x+=(x-b.x)*gain;b.y+=(y-b.y)*gain;
    if(p.contact){p.contact.x=b.x;p.contact.y=b.y}
    if(s.trail.length)s.trail.shift();
  }
  function net(s){
    const b=s.ball,n=s.net;
    if(!n||s.phaseTime>.7)return;
    // A damped rebound inside the net starts only after the whole ball
    // crossed the line. Nothing here participates in scoring.
    const t=s.phaseTime,dir=s.scorer?-1:1;
    const pocket=s.eleven?clamp(Math.abs(n.vx)*.038,3,(pitch.netDepth-2*s.radius)/1.4):clamp(Math.abs(n.vx)*.031,11,21);
    const x=n.x+dir*pocket*(1-Math.exp(-8*t)*Math.cos(23*t));
    const y=clamp(n.y+n.vy*(1-Math.exp(-16*t))/16,s.eleven?pitch.goalTop+s.radius:284,s.eleven?pitch.goalBottom-s.radius:404);
    b.angle+=Math.hypot(x-b.x,y-b.y)/s.radius;
    b.x=x;b.y=y;
  }
  function roll(s,dt){
    const b=s.ball,p=s.owner,f=s.flight;
    b.ox=b.x;b.oy=b.y;
    if(p){
      carry(s,p,dt);
    }else{
      f.elapsed+=dt;
      const drag=f.kind==='loose'?0:f.drag||0;
      const k=Math.exp(-drag*dt),step=drag?(1-k)/drag:dt;
      b.x+=f.vx*step;b.y+=f.vy*step;
      f.vx*=k;f.vy*=k;
      if(f.kind==='pass')f.travel=(f.travel||0)+Math.hypot(b.x-b.ox,b.y-b.oy);
      if(f.kind==='pass'&&f.travel>f.range+36){
        f.kind='loose';f.receiver=null;
      }
      if(f.kind==='loose'){
        f.vx*=1-dt*3;f.vy*=1-dt*3;
        if(f.elapsed>.85&&s.user!==nearest(s,b))select(s,nearest(s,b));
        if(f.elapsed>1.6&&!s.target&&!s.input.x&&!s.input.y)run(s,b.x,b.y);
      }
      s.trail.push({x:b.ox,y:b.oy});
      if(s.trail.length>13)s.trail.shift();
    }
    contact(s);
    b.angle+=Math.hypot(b.x-b.ox,b.y-b.oy)/s.radius;
  }
  function interval(s){
    phase(s,s.half===1?'half':'end');message(s,'whistle');
  }
  function step(s,dt){
    s.phaseTime+=dt;
    const until=s.seconds*s.half;
    if(s.phase==='goal'||s.phase==='restart'){
      if(s.phase==='goal')net(s);
      if(s.phaseTime<(s.phase==='goal'?1.65:.72))return;
      if(s.clock>=until)return interval(s);
      if(s.phase==='goal')kickoff(s,1-s.scorer);
      phase(s,'play');message(s,'whistle');return;
    }
    const live=Math.min(dt,until-s.clock);
    s.clock=Math.min(until,s.clock+live);
    s.stats[s.possession].time+=live;
    s.shield-=dt;
    think(s,dt);moveAll(s,dt);roll(s,dt);
    if(s.clock>=until&&s.phase!=='goal'&&s.flight?.kind!=='shot')interval(s);
  }
  function advance(s,dt){
    if(!Number.isFinite(dt)||dt<=0)return;
    s.acc+=dt;
    while(s.acc+1e-10>=tick){
      if(!['play','restart','goal'].includes(s.phase)){s.acc=0;return}
      s.acc-=tick;step(s,tick);
    }
  }
  return {make,start,advance,select,change,direction,run,kick,aim,suggestion};
})();
