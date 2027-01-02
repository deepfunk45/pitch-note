// The XI uses a single metre scale for drawing, collisions and targeting.
// FIFA's recommended pitch size and IFAB Laws 1 & 2. The default adult
// height, net depth and aiming points are choices for this simulation.
window.PitchScale=(()=>{
  const length=105,width=68,left=85,right=915,mid=344;
  const unit=(right-left)/length,halfGoal=3.66*unit;
  return Object.freeze({
    length,width,unit,left,right,mid,top:mid-width/2*unit,bottom:mid+width/2*unit,
    // Horizontal distance from a kick to the centre of the goal being attacked.
    goalDistance(p,team=0){return Math.hypot((team?left:right)-p.x,mid-p.y)/unit},
    halfGoal,goalTop:mid-halfGoal,goalBottom:mid+halfGoal,goalHeight:2.44*unit,
    postR:.06*unit,halfLine:.06*unit,netDepth:2.2*unit,corner:2.95*unit,
    ball:.69*unit/(2*Math.PI),height:1.78*unit,bodyScale:1.78*unit/67
  });
})();

// Coordinates are the players' feet, in a 1000 x 640 field.
// Live play starts at the first movement or kick. Practice pauses between actions.
window.Soccer = (() => {
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  // Match the ground markings and post bases in stadium.js, including line thickness.
  const goal={right:915,left:85,top:250,bottom:438,post:3.7,halfLine:1.8};
  const inMouth=y=>y>goal.top&&y<goal.bottom;
  const beyondLine=s=>s.radius+goal.halfLine+1e-6;
  function rng(seed) {
    let n=seed>>>0;
    return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296};
  }
  function make(type,seed,kid=false,rank=0,live=false,teamCode){
    const random=rng(seed);
    const jitter=n=>Math.round(n*(random()*2-1));
    const flip=random()<.5;
    const y=n=>flip?688-n:n;
    const blues=[],reds=[];
    function player(team,x,yy,num,gk=false){
      const p={team,x,y:y(yy),num,gk,reach:gk?29.5:26,dx:team?-1:1,dy:0,speed:0,step:random()*6,kick:0};
      p.home={x,y:p.y};
      (team?reds:blues).push(p);
      return p;
    }
    const blue=(...a)=>player(0,...a), red=(...a)=>player(1,...a);
    const keep=type===8;
    const gk=player(keep?0:1,keep?119:882,344+(random()<.5?-1:1)*(39+jitter(11)),1,true);
    const mark=random()<.47;
    const shift=jitter(34);
    let a,b,c,e;
    switch(type){
      case 0: // Goalkeeper and finisher
        a=blue(588+shift,309+jitter(100));
        break;
      case 1: // 2v1, the defender either presses or tracks the runner
        a=blue(364+shift,248+jitter(30));b=blue(557+shift,475+jitter(35));
        e=red(563+shift,mark?410+jitter(11):263+jitter(19),4);
        if(mark)e.mark=b;
        break;
      case 2: // Choose the open passing lane
        a=blue(295+shift,344+jitter(26));b=blue(585,163+jitter(17));c=blue(585,521+jitter(19));
        e=red(470+shift*.45,mark?437:251,5);e.hold=true;
        red(695+shift,344+jitter(12),4).hold=true;
        break;
      case 3: // Give and go, run after releasing
        a=blue(322+shift,279+jitter(22));b=blue(508+shift,482+jitter(23));
        red(480+shift,345+jitter(16),5).wall=true;
        break;
      case 4: // Switch through the free side
        a=blue(388+shift,159+jitter(13));b=blue(506+shift,521+jitter(22));
        c=blue(238,349+jitter(23));
        red(535+shift,200+jitter(21),5);red(650,295+jitter(23),3);
        break;
      case 5: // Recovering opponent
        a=blue(323+shift,358+jitter(25));b=blue(494+shift,185+jitter(25));
        c=blue(493+shift,512+jitter(20));
        red(573+shift,mark?247:445,5);red(167+shift,368+jitter(35),6).chase=true;
        break;
      case 6: // A -> B -> C
        a=blue(274+shift,431+jitter(21));b=blue(507+shift,498+jitter(16));
        c=blue(551+shift,205+jitter(16));
        red(420+shift,317+jitter(8),4).hold=true;
        red(702+shift,453+jitter(22),3).hold=true;
        break;
      case 7: // The controlled player is the receiver, not the passer.
        a=blue(391+shift,457+jitter(26));
        // On later attempts the runner may have to check back before calling.
        b=blue((rank&&mark?696:503)+shift,207+jitter(25));
        red(626+shift,375+jitter(18),4).hold=true;
        break;
      case 8: // Play the defender. The opponent attacks the goal on the left.
        a=blue(366+shift,395+jitter(42));
        e=red(661+shift,242+jitter(53),9);
        break;
    }
    const s={type,seed,kid,rank,live,dash:false,vx:0,vy:0,flip,mark,blues,reds,gk,clock:0,
      radius:kid?9:8,contact:null,recent:[],review:null,passes:[],flight:null,
      user:type===7?b:a,owner:keep?e:a,ball:{x:0,y:0,angle:0},target:null,
      input:{x:0,y:0},end:null,trail:[],events:[],first:a,started:false,flash:0,
      timeLimit:kid?8:5,runSpeed:kid?190:226,
      cpuSpeed:(kid?72:97)+Math.min(rank,3)*(kid?4:8)};
    if(keep){
      // An approach, one or two changes of direction, then a long touch.
      // Keep the timing reproducible so replaying the same move is meaningful.
      const side=(flip?1:-1)*(mark?1:-1);
      const double=rank>=1 && random()<(kid ? .25 : .34+rank*.12);
      const cut=(kid ? .64 : .48)-rank*.025;
      const turn=(kid?1.25:1.04)+random()*(kid ? .65 : .63);
      s.duel={phase:'approach',side,double,cut,turn,offset:0,turnY:0,
        commit:turn+cut*(double?2:1),window:(kid ? .98 : .77)-rank*.057,
        rate:(kid?92:125)+rank*(kid?5:7),sprint:(kid?155:204)+random()*27+rank*9};
    }
    s.players=blues.concat(reds);
    window.Squad.assign(s,teamCode);
    attach(s);return s;
  }
  function attach(s){
    const {owner:p,ball}=s;
    ball.x=clamp(p.x+p.dx*26,74,908);
    ball.y=clamp(p.y+p.dy*21+2,97,598);
  }
  function steer(s,dx,dy){
    if(s.end)return;
    s.target=null;s.input={x:dx,y:dy};
  }
  function run(s,x,y){
    if(s.end||s.flight)return;
    s.input={x:0,y:0};
    s.target={x:clamp(x,98,878),y:clamp(y,127,578)};
  }
  // Both buttons work by steering the defender. No button awards a tackle.
  // A chase commits to a line for a few strides; containment can shuffle freely.
  function guard(s,mode,vector={x:0,y:0}){
    if(s.type!==8||s.end||s.flight)return;
    const d=s.duel;
    if(!mode){
      d.mode=null;d.chase=null;
      return;
    }
    if(mode!==d.mode)d.chase=null;
    d.mode=mode;
    d.bias=vector;
    track(s);
  }
  function track(s){
    const d=s.duel,a=s.owner,{x,y}=d.bias;
    if(d.mode==='match'){
      run(s,Math.max(114,a.x-146+x*60),a.y+(344-a.y)*.22+y*68);
    }else{
      if(!d.chase||s.clock>=d.chase.until){
        d.chase={x:a.x-39,y:a.y+(344-a.y)*.1,until:s.clock+(s.dash ? .39 : .31)};
      }
      run(s,d.chase.x+x*60,d.chase.y+y*68);
    }
  }
  function stepPlayer(p,dx,dy,rate,dt){
    const d=Math.hypot(dx,dy);
    if(d<.001)return;
    const m=rate*dt;
    p.dx=dx/d;p.dy=dy/d;
    p.x=clamp(p.x+p.dx*m,86,907);p.y=clamp(p.y+p.dy*m,121,585);
    p.step+=m*.086;p.speed=Math.min(1,rate/183);
  }
  function follow(p,target,rate,dt){
    stepPlayer(p,target.x-p.x,target.y-p.y,Math.min(rate,dist(p,target)/dt),dt);
  }
  function dribble(s,dt){
    const p=s.user,b=s.ball;
    // Alternate a touch and a short roll in sync with the stride. A long
    // sprint touch is harder to protect, especially when changing direction.
    const run=Math.min(1,Math.hypot(s.vx,s.vy)/s.runSpeed);
    const roll=(1+Math.sin(p.step-1))*.5;
    const reach=26+run*(s.dash?10+16*roll:8*roll);
    const y=clamp(p.y+p.dy*reach*.82+2,97,598);
    const dx=clamp(p.x+p.dx*reach,74,inMouth(y)?goal.right+reach:908)-b.x;
    const dy=y-b.y;
    const d=Math.hypot(dx,dy);
    if(d>0){
      const moved=Math.min(d,dt*(s.dash?720:610));
      b.x+=dx*moved/d;b.y+=dy*moved/d;b.angle+=moved/s.radius;
    }
  }
  function moveUser(s,x,y,moving,dt){
    const p=s.user,d=Math.hypot(x,y);
    const max=s.runSpeed*(s.dash?1.42:1);
    const speed=!moving?0:s.target?Math.min(d/dt,max):Math.min(1,d)*max;
    const vx=speed?x*speed/d:0,vy=speed?y*speed/d:0;
    // Guided pressure carries the same momentum in both clocks. In study
    // mode releasing the button still pauses all movement immediately.
    if(s.live||s.duel?.mode){
      // Steering responds immediately but takes a few frames to reach top
      // speed. Braking and reversing are faster than accelerating.
      const ax=vx-s.vx,ay=vy-s.vy;
      const braking=ax*s.vx+ay*s.vy<0;
      const gain=Math.min(1,dt*s.runSpeed*(braking?15:10)/(Math.hypot(ax,ay)||1));
      s.vx+=ax*gain;s.vy+=ay*gain;
    }else{
      s.vx=vx;s.vy=vy;
    }
    const rate=Math.hypot(s.vx,s.vy);
    if(s.target&&d<=rate*dt){
      stepPlayer(p,x,y,d/dt,dt);
      s.vx=s.vy=0;
      s.target=null;
    }else {
      stepPlayer(p,s.vx,s.vy,rate,dt);
    }
    if(p.x===86||p.x===907)s.vx=0;
    if(p.y===121||p.y===585)s.vy=0;
    if(s.owner===p)dribble(s,dt);
  }
  const opponents=s=>s.reds.filter(p=>!p.gk);
  function record(s){
    const {ball:b,gk:g,clock:t,recent}=s;
    recent.push({x:b.x,y:b.y,gx:g.x,gy:g.y,t});
    // Retain the approach to the line only. Cap the sample count on fast displays.
    while(recent.length>120||t-recent[0].t>.65)recent.shift();
  }
  function finish(s,kind,win=false){
    if(s.end)return;
    s.end={kind,win,goal:kind==='goal'||kind==='practice'};
    if(s.end.goal||kind==='lost'||kind==='post'||s.contact?.player===s.gk){
      // Keep the exact contact or crossing frame, before clearing the flight.
      record(s);
      s.review={path:s.recent,shot:!!s.flight};
    }
    s.vx=s.vy=0;
    s.flight=null;s.target=null;s.input={x:0,y:0};
    s.events.push(kind);
    for(const p of s.players){p.speed=0;p.celebrate=win && !p.team}
  }
  function objective(s){
    if(s.type===1)return s.passes.length>0||s.owner.x>s.reds[1].home.x;
    if(s.type===2)return s.passes.length>=1;
    if(s.type===3)return !!s.wall;
    if(s.type===4)return !!s.switched;
    if(s.type===5)return s.clock<=s.timeLimit && (s.passes.length>0||s.owner.x>=s.first.home.x+120);
    if(s.type===6)return !!s.third;
    if(s.type===7)return s.passes.length>0;
    return true;
  }
  const passSpeed=power=>650+clamp(power,0,1)*185;
  function launch(s,target,kind,receiver=null,power=0){
    const p=s.owner;
    const len=dist(p,target)||1;
    p.dx=(target.x-p.x)/len;p.dy=(target.y-p.y)/len;
    p.kick=1;
    s.vx=s.vy=0;
    s.trail=[];s.target=null;s.started=true;
    const speed=kind==='pass'?passSpeed(power):kind==='against'?480:812+clamp(power,0,1)*365;
    s.flight={from:p,origin:{...s.ball},x:target.x,y:target.y,kind,receiver,speed,elapsed:0};
    s.events.push(kind);
  }
  function candidates(s){
    return s.blues.filter(p=>!p.gk&&p!==s.owner);
  }
  function choose(s){
    const others=candidates(s);
    if(!others.length)return null;
    if(others.length===1)return others[0];
    const {x,y}=s.input;
    // Aim with the stick, or pick the teammate with the clearest route.
    function value(p){
      const a=s.owner, d=dist(a,p)||1, ux=(p.x-a.x)/d,uy=(p.y-a.y)/d;
      if(Math.hypot(x,y)>.18)return ux*x+uy*y;
      let score=(p.x-a.x)*.18;
      for(const o of opponents(s)){
        const t=clamp((o.x-a.x)*ux+(o.y-a.y)*uy,0,d);
        score-=Math.max(0,90-Math.hypot(a.x+ux*t-o.x,a.y+uy*t-o.y))*1.9;
      }
      return score;
    }
    return others.sort((a,b)=>value(b)-value(a))[0];
  }
  function passTarget(s,to,through=false,power=0){
    if(s.type===8)return null;
    const p=to||choose(s);
    if(!p||!candidates(s).includes(p))return null;
    const call=s.type===7&&s.owner!==s.user;
    const wall=s.type===3&&p===s.first;
    const lead=through?110+clamp(power,0,1)*95:call?145:wall?115:0;
    const limit=through?835:call?818:815;
    const target={x:p.x+clamp(lead,0,Math.max(0,limit-p.x)),y:p.y};
    // A lead ball into space has to be reachable before it gets away.
    if(lead&&(through||s.live)){
      const ratio=(s.kid?304:343)/passSpeed(power);
      const dx=p.x-s.ball.x,dy=p.y-s.ball.y,k=1-ratio*ratio;
      // Solve lead / runnerSpeed = distanceToTarget / ballSpeed.
      const reachable=ratio*(ratio*dx+Math.sqrt(dx*dx+k*dy*dy))/k;
      target.x=Math.min(target.x,p.x+reachable);
    }
    return target;
  }
  function pass(s,to,through=false,power=0){
    if(s.end||s.flight||s.type===8)return false;
    const p=to||choose(s);
    const target=passTarget(s,p,through,power);
    if(!target)return false;
    const call=s.type===7&&s.owner!==s.user;
    const off=call&&p.x>Math.max(s.reds[1].x,s.ball.x,125);
    launch(s,target,'pass',p,power);
    const f=s.flight;
    f.through=through;
    if(call)f.off=off;
    f.sprint=dist(target,p)*f.speed/Math.max(1,dist(s.ball,target));
    return true;
  }
  function corner(s,side,against=false){
    // On oblique approaches a fixed point 20 units inside a post can clip it.
    // Move the assisted target inward just enough to clear that post.
    const post=side<0?goal.top:goal.bottom;
    const dx=against?s.ball.x-goal.left:goal.right-s.ball.x;
    if(dx<=goal.halfLine)return s.ball.y;
    for(let inset=against?23:20;inset<94;inset++){
      const y=post-side*inset;
      const clearance=inset*dx/Math.hypot(dx,y-s.ball.y);
      if(clearance>s.radius+goal.post+.5)return y;
    }
    return 344;
  }
  // Fade training wheels after the first successes in the 1v1 drill.
  // Long-range neutral kicks then head down the middle. Taps remain precise.
  function pickSide(s){return s.type===0&&s.rank>=(s.kid?2:1)&&s.user.x<660}
  function shotTarget(s,goalY){
    if(s.ball.x>=goal.right-goal.halfLine)return s.ball.y;
    if(goalY!=null)return clamp(goalY,goal.top-32,goal.bottom+32);
    if(pickSide(s))return 344;
    const near=s.live&&Math.abs(s.gk.y-344)<10;
    return corner(s,(near?s.ball.y<344:s.gk.y>=344)?-1:1);
  }
  // Shared by practice and matches. Leave the stick relaxed for an assisted
  // shot. Ease into the corner so a slight release still aims near the post.
  function shotAxis(y){
    const t=clamp((Math.abs(y||0)-.2)/.8,0,1);
    return Math.sign(y||0)*(1-(1-t)**2.5);
  }
  function stickAim(s,y){
    const axis=shotAxis(y);
    if(!axis||s.ball.x>=goal.right-goal.halfLine)return shotTarget(s);
    return 344+(corner(s,Math.sign(axis))-344)*Math.abs(axis);
  }
  function kickAtGoal(s,aim,power,against=false){
    const line=against?goal.left:goal.right;
    const dir=against?-1:1,dx=dir*beyondLine(s),gap=dir*(line-s.ball.x);
    // Extend the same ray through the line. If the ball is already on the
    // paint, push it across instead of reversing or dividing by zero.
    const y=gap<=goal.halfLine?s.ball.y:aim+(aim-s.ball.y)*dx/(line-s.ball.x);
    launch(s,{x:line+dx,y},against?'against':'shot',null,power);
    s.flight.aim=aim;
  }
  function shoot(s,goalY,power=0){
    if(s.end||s.flight||s.type===8||s.owner!==s.user)return false;
    kickAtGoal(s,shotTarget(s,goalY),power);
    return true;
  }
  function finishPass(s,f){
    if(f.off){ finish(s,'offside'); return }
    const from=f.from,to=f.receiver;
    s.passes.push([from.num,to.num]);
    if(s.passes.length>=2){
      const prev=s.passes[s.passes.length-2];
      if(prev[0]===to.num && to===s.first)s.wall=true;
      if(new Set([prev[0],prev[1],to.num]).size===3)s.third=true;
    }
    if(s.type===4 && to===s.blues[1])s.switched=true;
    s.owner=s.user=to;to.dx=1;to.dy=0;
    s.flight=null;s.flash=.4;s.events.push('receive');
    s.players.forEach(p=>p.speed=0);
  }
  // Sweep two moving discs in relative coordinates. Return the first time
  // of contact in this step, including a grazing hit between rendered frames.
  function touchTime(b,x0,y0,x1,y1,r){
    const x=b.ox-x0,y=b.oy-y0;
    const vx=b.x-x1-x,vy=b.y-y1-y;
    const c=x*x+y*y-r*r;
    if(c<=0)return 0;
    const dot=x*vx+y*vy;
    if(dot>=0)return Infinity;
    const discriminant=dot*dot-(vx*vx+vy*vy)*c;
    if(discriminant < -1e-7)return Infinity;
    return c/(-dot+Math.sqrt(Math.max(0,discriminant)));
  }
  function contact(s,dt){
    const b=s.ball,defense=s.type===8;
    let time=Infinity,player=null,kind;
    const x=defense?goal.left:goal.right;
    if(Math.abs(x-b.x)<=s.radius+goal.post+Math.abs(b.x-b.ox)){
      for(const y of [goal.top,goal.bottom]){
        const t=touchTime(b,x,y,x,y,s.radius+goal.post);
        if(t<=1&&t<time){time=t;kind='post'}
      }
    }
    for(const p of defense?s.blues:s.reds){
      const t=touchTime(b,p.ox,p.oy,p.x,p.y,s.radius+p.reach);
      if(t>1||t>=time)continue;
      time=t;player=p;
      kind=defense?'won':p.gk?'save':!s.flight?'tackle':s.flight.kind==='pass'?'cut':'block';
    }
    // A carry and a kick cross the same plane. Only an earlier contact
    // can prevent a goal, even if both events fall within a single step.
    const dir=defense?-1:1,line=x+dir*beyondLine(s);
    if(dir*(b.x-b.ox)>0&&dir*(b.x-line)>=0&&dir*(b.ox-line)<0){
      const crossing=(line-b.ox)/(b.x-b.ox);
      if(crossing<time){time=crossing;kind='line'}
    }
    if(!kind)return false;
    // Stop everyone at this instant so the rendered result agrees with the hit.
    function freeze(p){
      p.x=p.ox+(p.x-p.ox)*time;p.y=p.oy+(p.y-p.oy)*time;
    }
    freeze(b);
    for(const p of s.players)freeze(p);
    s.clock-=dt*(1-time);
    if(kind==='line'){
      if(!inMouth(b.y))finish(s,'wide');
      else if(defense)finish(s,'lost');
      else {
        const win=objective(s);
        finish(s,win?'goal':'practice',win);
      }
    }else{
      s.contact={x:b.x,y:b.y,player,kind};
      finish(s,kind,kind==='won');
    }
    return true;
  }
  function fly(s,dt){
    const f=s.flight,ball=s.ball;
    f.elapsed+=dt;
    if(f.kind==='pass'){
      if(f.sprint)follow(f.receiver,f,f.sprint,dt);
      if(s.type===3&&f.from===s.first)follow(f.from,{x:f.from.x+140,y:s.flip?486:202},s.live?294:238,dt);
      if(s.type===6&&f.from===s.first&&f.receiver!==s.blues[2])follow(s.blues[2],{x:719,y:s.blues[2].y},148,dt);
    }else if(!s.keeperMode){
      const g=s.gk,delay=s.kid ? .24 : .15;
      const reachTime=clamp(f.elapsed-delay,0,dt),limit=reachTime*(s.kid?120:166);
      const mv=clamp(f.aim-g.y,-limit,limit);
      g.y+=mv;g.step+=Math.abs(mv)*.08;if(mv)g.speed=.72;
    }
    const d=dist(ball,f),k=d>dt*f.speed+1e-8?dt*f.speed/d:1;
    ball.x+=(f.x-ball.x)*k;ball.y+=(f.y-ball.y)*k;ball.angle+=k*d/s.radius;
    if(contact(s,dt)||k<1)return;
    if(f.kind==='pass')finishPass(s,f);
    else finish(s,'wide');
  }
  // Change the direction of the next touch, never teleport the ball across
  // the defender when the attacker cuts. Contact uses the usual swept discs.
  function carry(s,reach,dt){
    const a=s.owner,b=s.ball;
    const x=a.x+a.dx*reach-b.x,y=a.y+a.dy*reach+2-b.y;
    const length=Math.hypot(x,y);
    if(length>0){
      const travel=Math.min(length,dt*575);
      b.x+=x*travel/length;b.y+=y*travel/length;b.angle+=travel/s.radius;
    }
  }
  function defend(s,dt){
    if(s.flight){fly(s,dt);return}
    const a=s.owner,p=s.user,d=s.duel,t=s.clock;
    let reach=24;
    // A close defender can be beaten on the open shoulder while the ball is
    // protected. Once the striker pushes it ahead the move cannot be cancelled.
    if(d.phase!=='escape'&&t<d.commit&&a.x-p.x<119&&a.x>p.x-10&&Math.abs(a.y-p.y)<114){
      d.phase='escape';d.offset=t;
      const gap=a.y-p.y;
      d.away=Math.abs(gap)<4?d.side:Math.sign(gap);
    }
    if(d.phase==='escape'){
      const age=t-d.offset;
      if(age<.41)stepPlayer(a,-.59,d.away,(s.kid?263:311)+s.rank*9,dt);
      else follow(a,{x:192,y:344},d.sprint,dt);
    }else if(t<d.turn){
      follow(a,{x:170,y:344},d.rate,dt);
    }else if(t<d.commit){
      const second=t>=d.turn+d.cut;
      if(d.phase==='approach'||(second&&d.phase==='cut')){
        d.phase=second?'return':'cut';
        const side=second?-d.side:d.side;
        d.turnY=clamp(a.y+side*(s.kid?64:76+s.rank*5),151,530);
      }
      const remaining=d.commit-t-(d.double&&!second?d.cut:0);
      const vx=-d.rate*.52,vy=(d.turnY-a.y)/Math.max(dt,remaining);
      stepPlayer(a,vx,vy,Math.hypot(vx,vy),dt);
    }else{
      const age=t-d.commit;
      d.phase=age>=d.window?'finish':dist(a,s.ball)>36?'touch':'push';
      if(age<d.window)reach=56-11*age/d.window;
      follow(a,{x:108,y:344},d.rate*(age<d.window ? .87 : 1.28),dt);
    }
    carry(s,reach,dt);
    if(contact(s,dt))return;
    // The keeper shades the near post. A forward with space to shoot looks
    // for the opposite corner while a defender can still close that lane.
    const g=s.gk;
    const near=clamp(344+(a.y-344)*.7,297,391);
    g.y+=clamp(near-g.y,-dt*118,dt*118);
    if((a.x<255&&d.phase!=='touch')||(d.phase==='finish'&&a.x<355)){
      kickAtGoal(s,corner(s,s.gk.y>344?-1:1,true),0,true);
      s.flight.speed=(s.kid?586:708)+s.rank*28;
    }
  }
  // Read only movement already visible on the pitch. The nearest defender
  // cuts across a predictable run, with a shorter look-ahead for beginners.
  function closeDown(s,p,rate,level,dt){
    const lead=clamp((dist(p,s.ball)-42)/235,0,.45)*level;
    const aim={
      x:clamp(s.ball.x+s.vx*lead,85,898),
      y:clamp(s.ball.y+s.vy*lead,121,585)
    };
    // Shielding buys time. Work around one shoulder when behind the carrier.
    const a=s.owner;
    if(dist(p,a)<64 && (p.x-a.x)*a.dx+(p.y-a.y)*a.dy<-4){
      const sign=(p.y-a.y)*a.dx>=(p.x-a.x)*a.dy?1:-1;
      aim.x-=a.dy*48*sign;
      aim.y+=a.dx*48*sign;
    }
    follow(p,aim,rate*(1+level*.40),dt);
  }
  function ai(s,dt){
    const target=s.flight?.receiver||s.owner;
    const g=s.gk;
    if(!s.flight){
      const aim=clamp(344+(s.user.y-344)*.36,288,400);
      g.y+=clamp(aim-g.y,-dt*56,dt*56);
      if(s.type!==7 || s.user===s.owner){
        for(const p of candidates(s)){
          // The player who just released the ball looks for a return pass.
          const far=s.type===3&&p===s.first;
          const lane=far?(s.flip?468:220):p.home.y;
          const x=clamp(Math.max(p.home.x,s.owner.x+(far?112:92)),p.home.x,789);
          follow(p,{x,y:lane},far?183:98,dt);
        }
      }
    }
    if(s.flight?.kind==='pass')s.lastPass=s.clock;
    if((s.type===7&&!s.passes.length)||s.flight?.kind==='shot')return;
    const defenders=opponents(s);
    const level=s.kid ? .1+.075*s.rank : .42+.19*s.rank;
    // A pass forces defenders to turn. Keep tracking their zones until
    // they can recover and step out again. The second defender covers.
    let press=null;
    if(!s.flight&&(!s.passes.length||s.clock-s.lastPass>1.38-.42*level)){
      for(const p of defenders){
        if(p.mark&&s.clock<1.82-.58*level)continue;
        if(!press||dist(p,s.ball)<dist(press,s.ball))press=p;
      }
    }
    for(const p of defenders){
      const rate=s.cpuSpeed*(p.chase?1.62:1)*(s.live?(s.kid ? .72 : .9):1);
      if(press===p)closeDown(s,p,rate,level,dt);
      else {
        let t=p.wall?s.owner:target;
        if(p.mark && s.owner!==p.mark && !s.flight && s.owner.x<p.x+50){
          t=s.live?{x:p.mark.x-50,y:p.mark.y+(s.flip?40:-40)}:p.mark;
        }
        if(p.hold && dist(p,t)>175)t=p.home;
        if(!s.flight&&t===s.owner&&dist(p,t)<86)t=s.ball;
        follow(p,t,rate*(p.hold ? .53 : 1),dt);
      }
      // A defender at the runner's back must go around the body to reach the ball.
      if(!s.flight){
        const gap=dist(p,s.owner);
        if(gap>0&&gap<37){
          p.x=s.owner.x+(p.x-s.owner.x)*37/gap;
          p.y=s.owner.y+(p.y-s.owner.y)*37/gap;
        }
      }
    }
  }
  function tick(s,dt){
    if(s.end)return;
    // The last part of a kick can end between two simulation steps.
    if(s.flight){
      const remaining=dist(s.ball,s.flight)/s.flight.speed;
      if(remaining>0)dt=Math.min(dt,remaining);
    }
    const p=s.user;
    const guarding=!!s.duel?.mode&&!s.flight;
    if(guarding)track(s);
    let {x,y}=s.input;
    if(s.target){
      x=s.target.x-p.x;y=s.target.y-p.y;
      if(Math.hypot(x,y)<3){s.target=null;x=y=0;s.vx=s.vy=0}
    }
    const moving=Math.hypot(x,y)>.08;
    s.flash=Math.max(0,s.flash-dt);
    for(const q of s.players){q.kick=Math.max(0,q.kick-dt*3.9);q.speed=0}
    const running=s.keeperMode?s.started:moving||s.flight||guarding||(s.live&&s.started);
    if(!running){
      s.vx=s.vy=0;
      return;
    }
    if((s.flight&&s.flight.kind!=='pass')||(s.type===8?s.ball.x<295:s.ball.x>705))record(s);
    s.ball.ox=s.ball.x;s.ball.oy=s.ball.y;
    for(const q of s.players){q.ox=q.x;q.oy=q.y}
    s.started=true;s.clock+=dt;
    if(!s.keeperMode&&(!s.flight||s.type===8))moveUser(s,x,y,moving,dt);
    if(s.keeperMode)window.Goalkeeping.advance(s,dt,attach,follow,kickAtGoal,fly);
    else if(s.type===8)defend(s,dt);
    else {
      ai(s,dt);
      if(s.flight)fly(s,dt);else contact(s,dt);
      if(!s.end && s.type===5 && s.clock>s.timeLimit)finish(s,'late');
    }
    if(s.trail.length===0||dist(s.trail[s.trail.length-1],s.ball)>12){
      s.trail.push({...s.ball}); if(s.trail.length>12)s.trail.shift();
    }
  }
  function advance(s,dt){
    const n=Math.ceil(dt*100);
    for(let i=0;i<n && !s.end;i++)tick(s,dt/n);
  }
  return {touchTime,goal,corner,pickSide,shotAxis,stickAim,make,run,guard,steer,passTarget,shotTarget,pass,shoot,choose,advance,candidates,objective,dist};
})();
