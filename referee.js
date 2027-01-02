// XI referee. Contact and offside decisions follow events on the pitch.
window.Referee=(()=>{
  'use strict';
  const g=window.PitchScale,m=g.unit,mid=g.mid;
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const goal=team=>team?g.right:g.left;
  const sign=team=>team?-1:1;
  const gap=9.15*m;
  // The painted boundary belongs to its penalty area. Use the point of
  // contact on the carrier's feet, not the ball rolling ahead of him.
  function inside(p,team){
    return Math.abs(p.x-goal(team))<=16.5*m+g.halfLine&&
      Math.abs(p.y-mid)<=g.halfGoal+16.5*m+g.halfLine;
  }
  // BodyPhysics separates the players and changes their velocities. Collect
  // contacts first, then compare against the ball sweep on the same timeline.
  const at=(p,t)=>({x:p.x+(1-t)*((p.ox??p.x)-p.x),y:p.y+(1-t)*((p.oy??p.y)-p.y)});
  function challenge(a,q,context,dt){
    if(q.recover>0||Math.abs(q.x-a.x)>1.3*m||Math.abs(q.y-a.y)>1.3*m)return null;
    const radius=window.BodyPhysics.size;
    const tackle=q.tackle>0,after=context==='follow';
    const prev=dt?a:{...a,ox:a.x,oy:a.y};
    const ox=dt?q.ox:q.x,oy=dt?q.oy:q.y;
    const hit=window.Soccer.touchTime;
    const body=hit(prev,ox,oy,q.x,q.y,radius(a)+radius(q));
    let t=body,boot=false;
    // A lunge extends along its original aim, not in a circle around the
    // defender. Sweep the boot as it extends and retracts with the animation.
    if(tackle){
      const speed=Math.hypot(q.vx,q.vy)||1;
      const tx=q.tx??q.vx/speed,ty=q.ty??q.vy/speed;
      const extension=time=>m*.58*Math.sin(Math.PI*clamp(time/.34,0,1));
      const r0=extension(q.tackle+dt),r1=extension(q.tackle);
      const foot=hit(prev,ox+r0*tx,oy+r0*ty,q.x+r1*tx,q.y+r1*ty,radius(a)+.17*m);
      if(foot<t){t=foot;boot=true}
    }
    if(!(t<=1))return null;
    const p=dt?at(a,t):a,k=dt?at(q,t):q;
    const dx=p.x-k.x,dy=p.y-k.y,d=Math.hypot(dx,dy);
    if(!d)return null;
    const nx=dx/d,ny=dy/d;
    // Speeds normal to contact in metres/second. A glancing run or a
    // stationary marker shouldn't be blamed for the opponent's momentum.
    const toward=(q.vx*nx+q.vy*ny)/m,away=(a.vx*nx+a.vy*ny)/m;
    const closing=toward-away;
    const running=Math.hypot(a.vx,a.vy)/m;
    const alignment=running>1?away/running:a.dx*nx+a.dy*ny;
    const behind=alignment>.56;
    const hard=toward>5.8&&closing>4.2&&(tackle||after||behind||toward>7.25);
    let reason,offender=q,victim=a,spot=p;
    if(after){
      if(!hard)return null;
      reason='danger';
    }else if(a.gk&&!a.feetOnly&&context==='carry'){
      if(!boot&&(toward<1.8||closing<.2))return null;
      reason='keeper';
    }else if(!tackle&&context==='carry'&&!a.gk&&!q.gk&&-away>5.4&&
        Math.hypot(q.vx,q.vy)<1.5*m&&closing>5.1&&alignment<-.86){
      // The dribbler can be the one charging a planted opponent.
      offender=a;victim=q;spot=k;reason='push';
    }else{
      const trip=boot&&closing>-.15&&toward>=0&&q.tackle>.07;
      const charge=toward>=(behind?2.35:3.45)&&closing>=(behind?1.35:2.85);
      if(!trip&&!charge)return null;
      // Matching strides shoulder to shoulder is a fair contest. A hard
      // lateral shove, unlike two converging runners, has a large normal speed.
      const parallel=running>1.5&&Math.abs(alignment)<.5&&
        (a.vx*q.vx+a.vy*q.vy)>.78*running*m*Math.hypot(q.vx,q.vy);
      if(!trip&&parallel&&toward<4.4)return null;
      if(context==='early'&&!trip&&toward<4.4)return null;
      if(context==='loose'&&!trip&&!hard&&(toward<4.4||toward+away<2))return null;
      reason=hard?'danger':context==='late'||context==='early'?context:
        behind?'behind':trip&&!charge?'trip':'charge';
    }
    const kind=inside(spot,offender.team)?'penalty':'freeKick';
    return {kind,team:victim.team,x:clamp(spot.x,g.left,g.right),y:clamp(spot.y,g.top,g.bottom),
      offender,victim,reason,t,context,tackle,behind,toward,closing,followThrough:after,forward:sign(victim.team)*victim.vx/m};
  }
  function contacts(s,dt=0){
    if(!s.eleven||s.phase!=='play'||s.setPiece||s.kickoffTaker)return null;
    let list=null;
    const add=c=>{if(c)(list??=[]).push(c)};
    const scan=(a,context)=>{
      for(const q of s.teams[1-a.team])add(challenge(a,q,context,dt));
    };
    const f=s.flight,follow=s.followThrough;
    if(follow&&s.motionTime<=follow.until)add(challenge(follow.victim,follow.offender,'follow',dt));
    if(s.owner)scan(s.owner,'carry');
    else if(f?.kind==='pass'||f?.kind==='shot'){
      if(f.elapsed<.25&&f.from&&!f.from.gk)scan(f.from,'late');
      if(f.receiver&&!f.receiver.gk&&distance(s.ball,f.receiver)<(f.loft?10:6)*m)
        scan(f.receiver,'early');
    }else if(f?.kind==='loose'){
      // Neither side owns a rebound. Judge both runners by their motion,
      // never by the last team's nominal possession.
      for(const p of s.players)if(!p.gk&&p.recover<=0&&distance(p,s.ball)<2.2*m)scan(p,'loose');
    }
    // Earliest offence wins. Prefer the more dangerous of simultaneous
    // collisions, independent of squad iteration order.
    if(list?.length>1)list.sort((a,b)=>a.t-b.t||
      Number(b.reason==='danger')-Number(a.reason==='danger')||
      b.closing-a.closing||a.offender.slot-b.offender.slot);
    return list;
  }
  function check(s,list=contacts(s),hit,through){
    if(!list)return null;
    if(hit===undefined){
      hit=window.Impact.first(s,s.ball,s.ball);
      through=hit?.t??1;
    }
    for(const c of list){
      if(c.t>through){
        if(hit?.kind!=='take')break;
        // An earlier offside or second touch already stops play.
        const p=hit.who;
        if(s.restartTouch?.taker===p||s.offside?.[p.team]?.includes(p))break;
      }
      const contested=c.reason==='push'?c.victim:c.offender;
      // A winning foot or glove at or before this contact is fair unless
      // the follow-through itself endangers the opponent.
      if(hit?.who===contested&&through<=c.t+1e-8&&
          (hit.part==='foot'||hit.part==='glove')&&c.reason!=='danger')continue;
      const prior=s.advantage;
      if(prior?.offender===c.offender&&prior.victim===c.victim&&
          s.motionTime-prior.since<.35&&c.kind===prior.kind&&(c.reason!=='danger'||prior.reason==='danger'))continue;
      return c;
    }
    return null;
  }

  // Discipline is separate from detecting the foul. Assess the play before
  // anyone moves to take a restart. A clear run must be under control, aimed
  // at goal, with no other outfield player able to cover the shooting lane.
  function clearChance(s,c){
    const a=c.victim,q=c.offender,dir=sign(c.team);
    if(a!==s.owner||a.gk||c.forward<2||distance(a,s.ball)>1.4*m||s.ball.z>.55*m)return false;
    const x=goal(q.team)-c.x,y=mid-c.y,d=Math.hypot(x,y);
    // Both posts must subtend at least the angle of a central chance
    // from 30 m. Running down the touchline alone is not enough.
    const range=30*m,post=g.halfGoal;
    if(!d||x*dir<.66*d||d*d-post*post>(range-post*post/range)*x*dir)return false;
    const ux=x/d,uy=y/d;
    if(a.vx*ux+a.vy*uy<.78*Math.hypot(a.vx,a.vy))return false;
    for(const p of s.teams[q.team]){
      if(p===q)continue;
      if(p.gk){
        if(distance(p,s.ball)<p.reach+.5*m)return false;
        continue;
      }
      const dx=p.x-c.x,dy=p.y-c.y,along=dx*ux+dy*uy;
      if(along<-.75*m||along>d+m)continue;
      // Allow a wider recovery angle to a defender further downfield.
      if(Math.abs(dx*uy-dy*ux)<2.5*m+Math.min(.24*along,3*m))return false;
    }
    return true;
  }
  // A genuine challenge for the ball inside the area reduces a denial
  // to a caution. A shove in the back or a lunge away from it does not.
  function contestsBall(s,c){
    const q=c.offender,b=s.ball,x=b.x-q.x,y=b.y-q.y,d=Math.hypot(x,y);
    if(c.behind||d>q.reach+.45*m)return false;
    const speed=Math.hypot(q.vx,q.vy)||1;
    const dx=c.tackle?q.tx:q.vx/speed,dy=c.tackle?q.ty:q.vy/speed;
    return dx*x+dy*y>=.65*d;
  }
  function report(s,c){
    if(!s.eleven||s.drill)return;
    const player=c.offender;
    const exposed=c.behind||c.context==='late'||c.reason==='keeper';
    // Closing speed alone includes the victim's own momentum. Require a
    // committed lunge or follow-through and the offender's own speed too.
    const committed=c.tackle||c.followThrough;
    const serious=committed&&c.toward>=6.5&&c.closing>=6&&
      (exposed||c.followThrough||c.closing>10);
    let reason,direct=false;
    if(serious){reason='serious';direct=true}
    else if(clearChance(s,c)){
      reason='dogso';direct=c.kind!=='penalty'||!contestsBall(s,c);
    }else if(c.reason==='danger'||committed&&exposed&&c.toward>4.5&&c.closing>3.1)
      reason='reckless';
    // On one continuous advantage, do not start another count for
    // persistent fouling before showing the player the first caution.
    else if(!s.pendingCards.some(b=>b.player===player)&&++player.minorFouls>=3)reason='persistent';
    if(!reason)return;
    player.minorFouls=0;
    const booking={player,reason,direct};
    s.pendingCards.push(booking);
    return booking;
  }
  function mustLeave(s,p){
    let count=p.yellows;
    for(const b of s.pendingCards)if(b.player===p&&(b.direct||++count===2))return true;
    return false;
  }
  // Book at the next stoppage. A realised advantage means the opportunity
  // was not denied. A recalled foul keeps its original sanction.
  function earned(s){
    const b=s.advantage?.booking;
    if(b?.reason==='dogso')b.direct=false;
    s.advantage=null;
  }
  function issue(s){
    const sent=[];
    for(const {player:p,reason,direct} of s.pendingCards){
      if(p.sentOff)continue;
      const stats=s.stats[p.team];
      if(!direct){p.yellows++;stats.yellows++}
      const kind=direct?'red':p.yellows===2?'secondYellow':'yellow';
      if(kind!=='yellow'){p.sentOff=true;stats.reds++;sent.push(p)}
      s.cards.push({team:p.team,num:p.num,kind,reason,clock:s.clock,half:s.half,added:Math.floor(s.addedTime)});
      s.events.push(kind==='yellow'?'yellowCard':'redCard');
    }
    s.pendingCards.length=0;
    return sent;
  }

  // Wait only for a plausible benefit. A shot already in flight when the
  // foul happens can still score, including on a late hit inside the box.
  function benefit(s,c,booking){
    const f=s.flight,dir=sign(c.team);
    if(s.drill||s.possession!==c.team||f?.kind==='loose')return false;
    if(f?.kind==='shot')return true;
    if(booking&&booking.reason!=='dogso'&&mustLeave(s,c.offender))return false;
    if(c.kind==='penalty'||c.reason==='danger'||c.reason==='keeper')return false;
    if(f?.kind==='pass'){
      const r=f.receiver;
      return r&&!r.gk&&!s.offside?.[c.team]?.includes(r)&&
        (f.x-c.x)*dir>3*m&&distance(r,f)<12*m;
    }
    const p=s.owner;
    if(!p||c.forward<3)return false;
    return !s.teams[1-p.team].some(q=>!q.gk&&(q.x-p.x)*dir>0&&
      (q.x-p.x)*dir<4*m&&Math.abs(q.y-p.y)<1.8*m);
  }
  // An unproductive wait expires in simulation time. Retaining the ball
  // in place is not by itself an advantage.
  function outcome(s){
    const c=s.advantage;
    if(!c)return;
    const age=s.motionTime-c.since;
    const gain=sign(c.team)*((s.owner??s.flight)?.x-c.x)/m;
    if(s.owner?.team===c.team&&gain>3&&s.held>.22&&age>.32)return 'play';
    // A long lofted pass can spend more than two seconds in the air.
    // Include time to cushion it, but don't prolong an aimless scramble.
    const forward=gain>3&&(s.flight?.kind==='pass'||s.owner?.team===c.team);
    // Zero on the scoreboard is not a stoppage. Judge the benefit of the
    // final attack with the same live movement clock as any other pass.
    if(s.possession!==c.team||age>=(forward?3.25:2))return 'recall';
  }

  // Preserve the live shape wherever possible. Find the nearest legal point
  // for players who are inside the exclusion zone or stacked on a team-mate.
  function place(q,at,placed,legal){
    const clear=p=>p.x>=g.left&&p.x<=g.right&&p.y>=g.top&&p.y<=g.bottom&&
      legal(p)&&placed.every(a=>distance(a,p)>=1.35*m);
    if(clear(at)){q.x=at.x;q.y=at.y;return}
    for(let r=1.5*m;r<g.right-g.left;r+=1.5*m){
      for(let i=0;i<32;i++){
        const t=i*Math.PI/16,p={x:at.x+r*Math.cos(t),y:at.y+r*Math.sin(t)};
        if(clear(p)){q.x=p.x;q.y=p.y;return}
      }
    }
  }
  function forward(s,team,omit){
    const group=s.bySlot[team];
    for(const slot of [9,8,10,6,7,5,1,4,2,3]){
      const p=group[slot];
      if(p&&p!==omit)return p;
    }
  }
  // Laws 15–17. Keep the restart geometry separate from open-play AI.
  // Distances in these layouts are metres from the goal and centre axis.
  function boundary(s,kind,team){
    const b=s.ball,dir=sign(team),near=b.y<mid?-1:1;
    const corner=kind==='corner',throwing=kind==='throwIn';
    const line=near<0?g.top:g.bottom,end=goal(corner?1-team:team);
    const x=throwing?clamp(b.x,g.left,g.right):end+dir*(corner?-.55:4.6)*m;
    const y=throwing?line:corner?line-near*.57*m:mid+near*3.5*m;
    const teams=corner?s.bySlot:s.teams;
    const at={x,y},own=teams[team],opponents=teams[1-team];
    const closest=()=>s.teams[team].slice(1).sort((p,q)=>distance(p,at)-distance(q,at))[0];
    const taker=corner?own[near===-dir?8:10]||own[near===-dir?1:4]||closest():throwing?closest():own[0];
    const placeAt=(p,depth,lateral)=>{
      if(!p)return;
      p.x=end+(corner?-dir:dir)*depth*m;p.y=mid+near*lateral*m;
    };
    if(corner){
      // A short option, three runs across the box and cover for a clearance.
      const same=near===-dir;
      const [full,farFull,half,farHalf,wing]=same?[1,4,6,7,10]:[4,1,7,6,8];
      placeAt(own[0],92,0);placeAt(own[full],8,29);
      placeAt(own[farFull],43,-10);placeAt(own[2],40,8);
      placeAt(own[5],25,3);
      // Runners choose their lanes before the kick. The same target, run
      // and marking are visible to the player and used in the simulation.
      placeAt(own[9],8+2.5*s.random(),2+3.6*s.random());
      placeAt(own[wing],6.5+3*s.random(),-4.5-3.5*s.random());
      placeAt(own[3],11.6+2.2*s.random(),.5-3.5*s.random());
      placeAt(own[half],17+3*s.random(),10+4*s.random());
      placeAt(own[farHalf],17+3*s.random(),-6-4*s.random());
      const defence=[[1.4,1.3],[5,6.3],[6.1,.08+1.45*s.random()],[6.2+s.random()*.85,2.6+s.random()*2.5],[4,-7],
        [10,-1.6],[13,10],[14,-8],[8,22],[35,4],[21,-1]];
      // Vary the marking before the user picks a target. These positions
      // are visible during setup and never change in response to aiming.
      const mirror=[0,4,3,2,1,5,7,6,10,9,8];
      defence.forEach(([d,w],i)=>placeAt(opponents[same?mirror[i]:i],d,w));
    }else if(!throwing){
      // Two short passing options inside the area. Opponents start outside.
      const shape=[[0,0],[19,-26],[12,-10],[12,10],[19,26],[21,1],
        [30,-13],[30,13],[42,-27],[49,0],[42,27]];
      const press=[[98,0],[62,24],[64,8],[64,-8],[62,-24],[51,0],
        [39,11],[39,-11],[25,20],[19,2],[25,-20]];
      for(const group of [own,opponents]){
        const points=group===own?shape:press;
        for(const p of group){
          const [d,w]=points[p.slot];placeAt(p,d,w*near*dir);
        }
      }
    }else{
      // Keep the live shape on a throw. Offer a reachable outlet even
      // when the ball went out behind every nearby teammate.
      const closest=own.slice(1).filter(p=>p!==taker).sort((a,b)=>distance(a,at)-distance(b,at))[0];
      const placed=[at];
      for(const p of [closest,...s.players]){
        if(p===taker||placed.includes(p))continue;
        const short=p===closest&&distance(p,at)>16*m;
        const target=short?{x:clamp(x+dir*6*m,g.left+2*m,g.right-2*m),y:y-near*7*m}:p;
        place(p,target,placed,v=>distance(v,at)>=(p.team===team?3:2.1)*m);
        placed.push(p);
      }
    }
    taker.x=throwing?x:x-dir*(corner?.22:.6)*m;
    taker.y=corner?y+near*.55*m:y;
    for(const p of s.players){
      const dx=x-p.x,dy=y-p.y,d=Math.hypot(dx,dy);
      p.dx=d?dx/d:0;p.dy=d?dy/d:-near;
    }
    s.setPiece={kind,team,x,y,taker,wall:[],boundary:true};
    Object.assign(b,{x,y,ox:x,oy:y,z:0,oz:0});
    s.trail.length=0;
    return taker;
  }
  function setup(s,call){
    const {team,kind}=call,dir=sign(team),end=goal(1-team);
    const pk=kind==='penalty',keeper=s.teams[1-team][0];
    const taker=pk?forward(s,team):call.victim.gk||call.victim.sentOff?
      s.teams[team].slice(1).sort((a,b)=>distance(a,call)-distance(b,call))[0]:call.victim;
    const y=pk?mid:call.y;
    // An attacking indirect kick in the goal area moves to its front line.
    const inGoalArea=kind==='indirect'&&Math.abs(call.x-end)<=5.5*m+g.halfLine&&
      Math.abs(y-mid)<=g.halfGoal+5.5*m+g.halfLine;
    const x=pk?end-dir*11*m:inGoalArea?end-dir*5.5*m:call.x;
    const spot={x,y},wall=[];
    s.setPiece={...call,x,y,taker,wall};
    Object.assign(s.ball,{x,y,ox:x,oy:y,z:0,oz:0});
    s.trail.length=0;
    const range=Math.hypot(end-x,mid-y);
    const ux=(end-x)/range,uy=(mid-y)/range;
    const stance={x:x-.6*m*ux,y:y-.6*m*uy};
    if(stance.x<g.left||stance.x>g.right||stance.y<g.top||stance.y>g.bottom){
      stance.x=x;stance.y=y+(y<mid?1:-1)*.6*m;
    }
    Object.assign(taker,stance,{dx:ux,dy:uy});
    const placed=[taker];
    // For a close indirect FK the keeper may stand on the goal line.
    if(pk||kind==='indirect'&&range<gap){
      Object.assign(keeper,{x:end,y:mid,dx:-dir,dy:0});
      placed.push(keeper);
    }else if(range<32*m&&Math.abs(end-x)>13*m){
      // Screen the near side, leaving the far corner to the keeper.
      Object.assign(keeper,{x:end-dir*m,y:mid+(y<mid?1:-1)*.82*m,dx:-dir,dy:0});
      placed.push(keeper);
      const defenders=s.teams[1-team].slice(1).sort((a,b)=>distance(a,spot)-distance(b,spot));
      for(let i=0;i<3;i++){
        const q=defenders[i],offset=(y<mid?-dir:dir)*(.4+i*1.32)*m;
        q.x=x+ux*(gap+.12*m)-uy*offset;
        q.y=y+uy*(gap+.12*m)+ux*offset;
        placed.push(q);wall.push(q);
      }
    }
    const ownArea=inside(spot,team);
    for(const q of s.players){
      if(q===taker||q===keeper&&placed.includes(keeper))continue;
      if(!wall.includes(q)){
        const at={x:q.x,y:q.y};
        if(pk)at.x=dir>0?Math.min(at.x,end-17*m):Math.max(at.x,end+17*m);
        const legal=p=>{
          if(pk)return dir*(x-p.x)>0&&!inside(p,1-team)&&distance(spot,p)>=gap;
          if(q.team===team)return distance(spot,p)>1.5*m;
          return distance(spot,p)>=gap&&(!ownArea||!inside(p,team));
        };
        place(q,at,placed,legal);placed.push(q);
      }
      const d=distance(q,spot);
      q.dx=(x-q.x)/d;q.dy=(y-q.y)/d;
    }
    return taker;
  }

  // Auto-takers choose the open side of the wall or a reachable teammate.
  function choose(s){
    const {kind,team,x,y,taker}=s.setPiece,end=goal(1-team);
    const penalty=kind==='penalty',range=Math.hypot(end-x,mid-y);
    if(penalty||kind==='freeKick'&&range<29*m&&Math.abs(y-mid)<.72*range){
      const side=penalty?(s.random()<.5?-1:1):(y<mid?1:-1);
      const aim=team?2.25+.30*s.level+(s.random()-.5)*1.5:2.95;
      return {kind:'shoot',power:penalty?.73:.88,goalY:mid+side*aim*m};
    }
    let receiver,value=-Infinity,loft=false;
    for(const p of s.teams[team]){
      if(p===taker||p.gk||isOffside(s,taker,p))continue;
      const dx=p.x-x,dy=p.y-y,d=Math.hypot(dx,dy);
      let lane=6*m,space=8*m;
      for(const q of s.teams[1-team]){
        const u=clamp(((q.x-x)*dx+(q.y-y)*dy)/(d*d),0,1);
        lane=Math.min(lane,Math.hypot(q.x-x-u*dx,q.y-y-u*dy));
        space=Math.min(space,distance(q,p));
      }
      const score=dx*sign(team)*.58-Math.abs(d-17*m)*.76+space+.66*lane;
      if(score>value){value=score;receiver=p;loft=d>28*m||d>12*m&&lane<2*m}
    }
    return {kind:loft?'loft':'pass',receiver,power:.55};
  }
  // IFAB Law 11. Use each player's ground position as the proxy for their
  // playable body, never their arms, dive or tackle reach. Both teams use
  // the same signed axis, increasing towards the goal under attack.
  function offsideLine(s,team){
    const dir=sign(team);
    let first=-Infinity,second=-Infinity;
    for(const q of s.teams[1-team]){
      const x=dir*clamp(q.x,g.left,g.right);
      if(x>=first){second=first;first=x}
      else if(x>second)second=x;
    }
    const halfway=dir*(g.left+g.right)/2+g.halfLine;
    return Math.max(halfway,dir*s.ball.x+g.ball,second);
  }
  function exempt(s,kind){
    return !s.eleven||s.drill||kind==='throwIn'||kind==='goalKick'||kind==='corner';
  }
  function isOffside(s,p,q,kind=s.setPiece?.kind){
    return !exempt(s,kind)&&q!==p&&q.team===p.team&&
      sign(p.team)*q.x>offsideLine(s,p.team);
  }
  // Freeze membership on contact. A defender's deflection or save preserves
  // the other side's snapshot but counts as a new touch for their own side.
  // A post or bar never triggers this function.
  function snapshot(s,from,kind=s.setPiece?.kind){
    if(exempt(s,kind)){s.offside=null;return}
    const team=from.team,dir=sign(team),line=offsideLine(s,team);
    if(kind!=='deflection'||!s.offside)s.offside=[[],[]];
    s.offside[team]=s.teams[team].filter(q=>q!==from&&dir*q.x>line);
  }
  // Called on actual involvement, not on selection of a pass destination.
  // A runner coming back into their own half is still judged at the kick.
  function offence(s,who){
    if(!s.eleven||!s.offside?.[who.team].includes(who))return null;
    const team=1-who.team;
    const x=clamp(s.ball.x,g.left,g.right),y=clamp(s.ball.y,g.top,g.bottom);
    let victim,best=Infinity;
    for(const p of s.teams[team]){
      if(p.gk)continue;
      const d=distance(p,s.ball);
      if(d<best){best=d;victim=p}
    }
    return {kind:'indirect',team,x,y,victim,reason:'offside',offender:who};
  }
  return {contacts,check,report,mustLeave,earned,issue,benefit,outcome,forward,setup,choose,boundary,offsideLine,isOffside,snapshot,offence};
})();
