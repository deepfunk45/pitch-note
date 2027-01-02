// Save poses from the actual match. Seeking never advances the simulation,
// repeats a random decision, dispatches an input or writes to the record.
window.MatchReplay=(()=>{
  'use strict';
  const hz=120,interval=4,lead=4*hz,tail=hz*.9,limit=8;
  const keys=['x','y','vx','vy','dx','dy','step','speed','trap','touchX','touchY',
    'kick','recover','dive','saveAge','tackle','throwTime'];
  const xiKeys=[...keys,'ax','ay','leftPlant','rightPlant'];
  const lerp=(a,b,t)=>a+(b-a)*t;
  const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
  function sample(s,at,squad){
    const fields=s.eleven?xiKeys:keys;
    const data=new Float32Array(fields.length*s.players.length);
    const special=[];
    let n=0;
    for(const [i,p] of s.players.entries()){
      for(const key of fields)data[n++]=p[key]||0;
      const stumble=p.recover>0&&p.recoverSpan>.38;
      if(p.kick||p.contact||p.feetOnly||p.throwIn||p.celebrate||p.parry||stumble){
        special[i]={strike:p.kick?p.strike:null,contact:p.contact?{...p.contact}:null,
          feetOnly:p.feetOnly,throwIn:p.throwIn,celebrate:p.celebrate};
        if(stumble)special[i].recoverSpan=p.recoverSpan;
        if(s.eleven&&p.gk){
          if(p.contact)special[i].touchZ=p.touchZ;
          if(p.parry)special[i].parry={...p.parry};
        }
      }
      if(p.gk&&(p.leap?.gloves||p.leap?.save)){
        const {time,duration,z,gloves}=p.leap;
        (special[i]??={}).leap=gloves?{time,duration,z,gloves:{...gloves}}:{time,duration,z,save:true};
      }
      if(p.gk&&p.punch)(special[i]??={}).punch={...p.punch};
      if(s.eleven&&p.air)(special[i]??={}).air={...p.air};
      if(s.eleven&&p.ground)(special[i]??={}).ground={...p.ground};
    }
    const {x,y,z,angle}=s.ball,f=s.flight;
    const feet=s.eleven?window.Footwork?.record(s):undefined;
    return {at,squad,data,special,feet,motionTime:s.motionTime,system:s.system,matchTime:s.clock+s.addedTime,
      ball:{x,y,z:z||0,angle:angle||0},ripple:s.net?.ripple||0,
      waves:s.net?.waves?.slice(),owner:s.players.indexOf(s.owner),
      load:s.aim&&s.user===s.owner?s.aim.power:0,
      shot:s.eleven&&s.aim?.kind==='shoot'?{kind:'shoot',x:s.aim.x,y:s.aim.y}:null,
      flight:f?.kind,team:f?.from?.team,approach:s.eleven&&f?{
        vx:f.vx,vy:f.vy,vz:f.vz||0,feet:s.players.indexOf(f.noHandsFor)}:null,
      pass:f?.kind==='pass'?{
        receiver:s.players.indexOf(f.receiver),elapsed:f.elapsed,duration:f.duration,
        vx:f.vx,vy:f.vy,loft:f.loft}:null};
  }
  // The report can show a short path for every attempt, even if another
  // stop was picked for the video. Keep no references to the pose buffer
  // and never write into the match simulation or the shot log.
  const routes=new WeakMap();
  const point=b=>[Math.round(b.x),Math.round(b.y)];
  // Centre height in centimetres, only for the pitch with a metre scale.
  const height=b=>Math.round((b.z+window.PitchScale.ball)*100/window.PitchScale.unit);
  function buildUp(s,frames,squad,shot){
    const before=[],now=s.clock+s.addedTime;
    let next=now,prior=null;
    for(let i=frames.length-1;i>=0&&before.length<80;i--){
      const pose=frames[i];
      if(pose.squad!==squad||now-pose.matchTime>3)break;
      const team=pose.flight==='pass'?pose.team:pose.squad[pose.owner]?.team;
      if(team!==shot.team)break;
      // Include changes of possession within the same team so the corner
      // of a one-touch combination does not get rounded off.
      if(pose.matchTime<=next||pose.owner!==prior){
        before.push(...point(pose.ball));
        next=pose.matchTime-.1;prior=pose.owner;
      }
    }
    // Samples above are in reverse order; keep each x/y pair intact.
    const lead=[];
    for(let n=before.length;n;n-=2)lead.push(before[n-2],before[n-1]);
    const path={lead,ball:[],clock:Math.floor(s.clock),added:Math.floor(s.addedTime||0)};
    if(s.eleven&&Number.isFinite(s.lastShotKmh))path.speed=s.lastShotKmh;
    routes.set(shot,path);
    return path;
  }
  function recorder(s){
    // Indexes into the pose buffer are valid for exactly one lineup.
    // Take a fresh snapshot only on a roster change and keep old clips intact.
    let activePlayers,squad;
    function lineup(){
      if(activePlayers===s.players)return;
      activePlayers=s.players;
      squad=s.players.map(({num,slot,gk,team,eleven,reach})=>({num,slot,gk,team,eleven,reach}));
    }
    const clips=new Map();
    let at=0,frames=[],lastFlight,lastOwner,active,route;
    function followShot(){
      if(!route)return;
      const {flight,path,shot}=route;
      // Never extend the line to an intended target, the next player or
      // the ball's reset position after a whistle. Stop at actual contact.
      const live=s.phase==='play'&&s.flight===flight&&flight.kind==='shot';
      const goal=s.phase==='goal'&&shot.goal;
      const hit=flight.stop;
      if((live&&at>=route.next||goal||hit)&&path.ball.length<96){
        path.ball.push(...point(hit||s.ball));
        if(route.heights){
          route.heights.push(height(hit||s.ball));
          if(hit&&(hit.kind!=='line'||goal)){
            path.arc={cm:route.heights,ms:Math.round(hit.elapsed*1000),kind:hit.kind};
          }
        }
        route.next=at+8;
      }
      if(!live||path.ball.length>=96)route=null;
    }
    // Keep one standout stop per keeper, in match order. Share the same
    // immutable pose samples as goal clips, never the rolling frame array.
    const saves=[],ranks=[-1,-1];
    let pending,rank,count=s.stats[0].saves+s.stats[1].saves;
    function keep(){
      const team=pending.save.team;
      if(pending.frames.length>1&&rank>=ranks[team]){
        const old=saves.findIndex(clip=>clip.save.team===team);
        if(old>=0)saves.splice(old,1);
        saves.push(pending);ranks[team]=rank;
      }
      pending=null;
    }
    function trackSave(stopped){
      lineup();
      const total=s.stats[0].saves+s.stats[1].saves;
      // A fingertip deflection can still roll into the goal. The match
      // retracts that save at the line, even after our slow-motion tail.
      if(total<count)pending=null;
      if(pending&&(stopped||total>count||at-pending.line>tail&&!s.flight?.parriedBy))keep();
      const hit=total>count;
      count=total;
      if(!hit||!frames.length||stopped&&s.phase!=='end'&&s.phase!=='half')return;
      const keeper=s.flight?.parriedBy||s.owner;
      if(!keeper?.gk)return;
      const {team,num}=keeper,kind=s.flight?.parriedBy?'parry':'save';
      const save={team,num,kind,clock:s.clock,added:Math.floor(s.addedTime||0)};
      // Prefer a diving stop, a high reach or a late save in a close game.
      rank=keeper.dive+Math.min(1,s.ball.z/(s.eleven?14:60))*.35+
        (kind==='parry'?.25:0)+(s.half===2&&Math.abs(s.score[0]-s.score[1])<=1?.3:0);
      if(rank<ranks[team])return;
      pending={frames:frames.slice(),squad,kid:s.kid,eleven:s.eleven,radius:s.radius,
        team:1-team,line:at,save,score:s.score.slice()};
      if(stopped){pending.frames.push(sample(s,at,squad));keep()}
    }
    function tick(){
      followShot();
      const goal=s.phase==='goal';
      const stopped=s.phase!=='play'||s.kickoffTaker||s.setPiece;
      trackSave(stopped);
      if(!goal&&(active||stopped)){
        // A buffered kick can start the next play before the first tick
        // after the goal. Always detach the completed clip's array.
        if(frames.length||active){
          frames=[];active=null;lastOwner=lastFlight=null;at=0;
        }
        if(stopped)return;
      }
      if(goal&&!active){
        active={frames,squad,kid:s.kid,eleven:s.eleven,radius:s.radius,team:s.scorer,line:at};
        active.goal={...s.goals.at(-1)};active.score=s.score.slice();
        clips.set(s.goals.length-1,active);
        if(clips.size>limit)clips.delete(clips.keys().next().value);
      }
      const age=active?at-active.line:0;
      // Capture touches between the regular 30 Hz samples. Sample the
      // rebound at 60 Hz while the ball is stretching the net.
      if(age<=tail&&(!frames.length||(active?age%2:at%interval)===0||
          (active&&s.net?.waves&&!frames.at(-1).waves)||
          lastOwner!==s.owner||lastFlight!==s.flight)){
        const pose=sample(s,at,squad);
        // Keep the measured origin and speed on the release frame alone.
        // Even a subsequent block, change of scorer or a long seek cannot
        // substitute the next shot's data for this kick.
        if(s.flight!==lastFlight&&s.flight?.kind==='shot'){
          const p=s.flight.from,shot=s.shotLog?.at(-1);
          if(shot&&p&&p.team===shot.team&&p.num===shot.num){
            pose.release={x:shot.x,y:shot.y,team:p.team,num:p.num};
            route={shot,flight:s.flight,path:buildUp(s,frames,squad,shot),next:at+8};
            if(s.eleven&&Number.isFinite(s.flight.startZ))route.heights=[height({z:s.flight.startZ})];
            if(s.eleven&&Number.isFinite(s.lastShotKmh))pose.release.speed=s.lastShotKmh;
          }
        }
        frames.push(pose);
        if(pending&&at-pending.line<=tail)pending.frames.push(pose);
        // Hard cap even if many touches happen between normal samples.
        while(!active&&(frames[0].at<at-lead||frames.length>180))frames.shift();
      }
      lastOwner=s.owner;lastFlight=s.flight;at++;
    }
    // Read only while the formation board is open. The clock, unlike the
    // physics tick, measures the same half-second at every match tempo.
    function recent(){
      const views=[];
      if(!s.eleven||s.phase!=='play'||s.setPiece||s.kickoffTaker||active||activePlayers!==s.players)return views;
      const now=s.clock+s.addedTime;
      let newer;
      for(let i=frames.length-1;i>=0&&views.length<4;i--){
        const a=frames[i],ago=(views.length+1)/2;
        if(a.squad!==squad||a.system!==s.system||!Number.isFinite(a.matchTime))break;
        if(now-a.matchTime<ago){newer=a;continue}
        // Interpolate adjacent samples, never across a restart or a change
        // of personnel. Copy coordinates only. No pose buffer escapes.
        if(!newer||newer.matchTime-a.matchTime>.04)break;
        const t=clamp((now-ago-a.matchTime)/(newer.matchTime-a.matchTime),0,1);
        const ball={x:lerp(a.ball.x,newer.ball.x,t),y:lerp(a.ball.y,newer.ball.y,t)};
        const players=s.players.map((p,j)=>{
          const k=j*xiKeys.length;
          return {slot:p.slot,team:p.team,num:p.num,member:p.member,
            x:lerp(a.data[k],newer.data[k],t),y:lerp(a.data[k+1],newer.data[k+1],t)};
        });
        const teams=[[],[]],bySlot=[Array(11).fill(null),Array(11).fill(null)];
        for(const p of players){teams[p.team].push(p);bySlot[p.team][p.slot]=p}
        views.push({ago,players,teams,bySlot,ball,system:a.system});
        newer=a;
      }
      return views;
    }
    return {tick,clips,recent,get saves(){
      // Physics is recorded before each tick. A catch can blow the final
      // whistle on that very tick, with no subsequent tick to record it.
      if(s.phase==='end'||s.phase==='half')trackSave(true);
      return saves;
    }};
  }

  // Plan the shot from the recorded path, including a short look ahead
  // during a cross. Decelerate the pan before the ball enters the net.
  function framing(clip){
    const {frames,eleven,line,team}=clip;
    const path=frames.map(f=>{
      const p=window.Broadcast.project(f.ball);
      return {x:p.x,y:p.y-(f.ball.z+clip.radius)*p.k,at:f.at};
    });
    // For a keeper off their line, push in on the actual glove contact
    // rather than continuing towards an empty goal.
    const contact=clip.save&&path.find(p=>p.at>=line);
    const post=contact||window.Broadcast.project({x:team?85:915,y:344});
    return path.map(p=>{
      let x=0,y=0,total=0,cx=0,cy=0,cz=0,minX=p.x,maxX=p.x,minY=p.y,maxY=p.y;
      for(let i=0;i<path.length;i++){
        const q=path[i],b=frames[i].ball;
        const d=(q.at-p.at)/hz;
        const w=Math.max(0,1-Math.abs(d-.06)/.42);
        if(!w)continue;
        total+=w;x+=w*q.x;y+=w*q.y;
        cx+=w*b.x;cy+=w*b.y;cz+=w*b.z;
        minX=Math.min(minX,q.x);maxX=Math.max(maxX,q.x);
        minY=Math.min(minY,q.y);maxY=Math.max(maxY,q.y);
      }
      const finish=clamp(1-(line-p.at)/hz,0,1);
      const push=finish*finish*(3-2*finish);
      x=lerp(x/total,post.x+(contact?0:team?26:-26),push*.54);
      y=lerp(y/total,post.y,push*.44)-(eleven?5:17);
      const zoom=clamp(Math.min(eleven?4.2+push*2.4:1.48+push*.62,
        800/(maxX-minX+72),520/(maxY-minY+66)),1,7);
      // Record a second focus in world coordinates for the replays
      // filmed from beside the net and from behind the attack.
      return {cx:cx/total,cy:cy/total,cz:cz/total,
        x:clamp(x,p.x-390/zoom,p.x+390/zoom),
        y:clamp(y,p.y-235/zoom,p.y+235/zoom),zoom};
    });
  }

  // The slow-motion segment must stay identical for drawing, the slider
  // and the event buttons. Tick numbers remain in simulation time.
  function timeline({frames,line}){
    const first=frames[0].at,last=frames.at(-1).at;
    const slow=Math.max(first,line-hz),normal=(slow-first)/hz;
    const duration=when(last);
    function when(tick){
      const t=clamp(tick,first,last);
      return (t-first+Math.max(0,t-slow))/hz;
    }
    function tick(seconds){
      const t=clamp(seconds,0,duration);
      const n=clamp(first+(Math.min(t,normal)+Math.max(0,t-normal)*.5)*hz,first,last);
      // A timestamp a few ulps below the release would show the frame
      // before the kick, or a parry without the goalkeeper's contact.
      return Math.abs(Math.round(n)-n)<1e-9?Math.round(n):n;
    }
    return {first,last,duration,when,tick};
  }
  // Fix one camera for the entire goal-line view. A post can sit between
  // the default lens and the outstretched glove. Compare a few positions
  // outside the pitch, using only the recorded ball and defending keeper.
  function goalCamera(clip,side){
    const g=window.PitchScale;
    if(!g||!clip.eleven)return;
    const unit=g.unit,attack=clip.team?-1:1,half=g.halfGoal/unit+.06,bar=g.goalHeight/unit+.06;
    const points=[],pairs=[];
    for(const f of clip.frames){
      const dt=Math.abs(f.at-clip.line);
      if(dt>22)continue;
      const weight=(1-dt/24)*(dt===0?4:1);
      // Metres with the near goal line as X=0. The run-off is positive.
      const add=(x,y,h,r,w)=>points.push({
        x:attack*(x-500)/unit-52.5,z:(y-g.mid)/unit,h,r,w:w*weight
      });
      add(f.ball.x,f.ball.y,(f.ball.z+clip.radius)/unit,.2,3);
      const i=(f.squad||clip.squad).findIndex(p=>p.team!==clip.team&&p.gk);
      if(i<0)continue;
      const j=i*xiKeys.length;
      const x=f.data[j],y=f.data[j+1];
      add(x,y,.94,.35,1);
      pairs.push([points.at(-2),points.at(-1)]);
      add(x,y,1.5,.24,.45);
    }
    let best,loss=Infinity;
    for(const flank of [side,-side]){
      for(const [back,height,cost] of [[3.3,1.67,0],[1.8,1.8,.3],[.7,1.67,.8],[2.7,2.3,1.1]]){
        const z=flank*10.3;
        let penalty=cost+(flank===side?0:2);
        // A very wide separation would leave the keeper off camera or
        // require pulling too far back to tell which hand made the save.
        let spread=0;
        for(const [b,k] of pairs){
          const a1=Math.atan2(b.x-back,flank*(z-b.z));
          const a2=Math.atan2(k.x-back,flank*(z-k.z));
          spread=Math.max(spread,Math.abs(Math.sin((a1-a2)/2)));
        }
        penalty+=Math.max(0,spread-.19)**2*220;
        for(const p of points){
          const dx=p.x-back,dy=p.h-height,dz=p.z-z;
          // Closest point between the line of sight and a vertical post.
          // Convert the obstacle's clearance to the depth of the subject.
          for(const post of [-half,half]){
            const t=(dz*(post-z)-dx*back)/(dx*dx+dz*dz);
            if(t<=0||t>=1)continue;
            const y=height+dy*t;
            const gap=Math.hypot(back+dx*t,z+dz*t-post,Math.max(0,-y,y-bar))-.06;
            if(gap<p.r*t)penalty+=p.w*Math.min(2,1-gap/(p.r*t));
          }
          const t=(dy*(bar-height)-dx*back)/(dx*dx+dy*dy);
          if(t>0&&t<1){
            const gap=Math.hypot(back+dx*t,height+dy*t-bar,Math.max(0,Math.abs(z+dz*t)-half))-.06;
            if(gap<p.r*t)penalty+=p.w*Math.min(2,1-gap/(p.r*t));
          }
          if(penalty>=loss)break;
        }
        if(penalty<loss){loss=penalty;best={flank,back,height,spread}}
        if(!loss)return best;
      }
    }
    return best;
  }

  function player(canvas,clip){
    const {frames,squad,team,eleven,kid,radius,line}=clip;
    const fields=eleven?xiKeys:keys;
    const time=timeline(clip),{first,last,duration}=time;
    const path=framing(clip),paint=window.makeFiveField(canvas,kid);
    const lead=frames.find(p=>p.at>=line-.65*hz)||frames[0];
    // Stay on the same side throughout, even on a reverse seek.
    const flank=lead.ball.y>=344?-1:1;
    let photo;
    function draw(seconds,reduced=false){
      const t=clamp(seconds,0,duration);
      const at=time.tick(t);
      let i=0;
      while(i+1<frames.length&&frames[i+1].at<=at)i++;
      const a=frames[i],b=frames[i+1]||a;
      const k=a===b?0:(at-a.at)/(b.at-a.at);
      const blend=(x,y)=>lerp(x,y,k);
      // A goal can also be the stoppage at which the referee shows a
      // card. Do not interpolate one player's pose into another player.
      const nextPose=a.squad===b.squad?b:a;
      const players=(a.squad||squad).map((p,j)=>{
        const q={...p,...a.special[j]};
        if(q.parry)q.parry={...q.parry,age:q.parry.age+(at-a.at)/hz};
        if(q.leap?.gloves||q.leap?.save){
          const time=q.leap.time+(at-a.at)/hz;
          q.leap={...q.leap,time,z:Math.max(0,4.905*time*(q.leap.duration-time))};
        }
        if(q.punch)q.punch={...q.punch,age:q.punch.age+(at-a.at)/hz};
        const contact=nextPose.special[j]?.contact;
        if(q.contact&&contact){
          q.contact={...q.contact,x:blend(q.contact.x,contact.x),y:blend(q.contact.y,contact.y),
            z:blend(q.contact.z||0,contact.z||0)};
        }
        let n=j*fields.length;
        for(const key of fields){
          // Contact actions start on the recorded tick.
          const value=a.data[n],next=nextPose.data[n++];
          const begins=key==='kick'||key==='trap'||key==='tackle'||
            key==='recover'&&nextPose.special[j]?.recoverSpan;
          q[key]=begins&&next>value?value:blend(value,next);
        }
        if(a.feet)window.Footwork?.replay(q,j,a,nextPose,k,j*fields.length);
        if(q.air&&window.AerialMotion)q.air=window.AerialMotion.between(q.air,nextPose.special[j]?.air,k);
        if(q.ground&&window.GroundMotion)q.ground=window.GroundMotion.between(q.ground,nextPose.special[j]?.ground,k);
        return q;
      });
      const ball={};
      for(const key of ['x','y','z','angle'])ball[key]=blend(a.ball[key],b.ball[key]);
      const u=path[i],v=path[i+1]||u;
      const replay=reduced?{x:500,y:320,zoom:1}:
        {x:blend(u.x,v.x),y:blend(u.y,v.y),zoom:blend(u.zoom,v.zoom)};
      if(eleven&&!reduced&&canvas.dataset?.angle){
        const angle=canvas.dataset.angle;
        if(angle==='goal'){
          photo??=goalCamera(clip,flank);
          const keeper=players.find(p=>p.gk&&p.team!==team);
          if(keeper){
            const lead=clamp(1+(at-line)/hz,0,1);
            replay.keeper={x:keeper.x,y:keeper.y,weight:lead*lead*(3-2*lead)};
          }
        }
        Object.assign(replay,{angle,flank:angle==='goal'&&photo?photo.flank:flank,attack:team?-1:1,
          photo:angle==='goal'?photo:undefined,
          cx:blend(u.cx,v.cx),cy:blend(u.cy,v.cy),cz:blend(u.cz,v.cz)});
      }
      const goal=!clip.save&&at>=line,waves=a.waves?.slice();
      // A panel at rest must stay still right up to its first impact.
      if(waves&&b.waves)for(let j=0;j<waves.length;j+=4){
        if(waves[j+3]>0&&b.waves[j+3]>0&&b.waves[j+2]>=waves[j+2])
          for(let i=j;i<j+4;i++)waves[i]=blend(waves[i],b.waves[i]);
      }
      // Restore the incoming ball cues so the receiver opens up before
      // contact. Never expose the recorded players to live input or AI.
      const flight=a.flight?{kind:a.flight,from:{team:a.team}}:null;
      if(a.pass)Object.assign(flight,a.pass,{receiver:players[a.pass.receiver],
        elapsed:a.pass.elapsed+(at-a.at)/hz});
      if(flight&&a.approach){
        flight.noHandsFor=players[a.approach.feet];
        for(const key of ['vx','vy','vz'])flight[key]=b.approach&&a.flight===b.flight?
          blend(a.approach[key],b.approach[key]):a.approach[key];
      }
      const scene={eleven,kid,radius,players,replay,ball,system:a.system,phase:goal?'goal':'replay',
        motionTime:a.motionTime==null?undefined:blend(a.motionTime,b.motionTime),
        phaseTime:Math.max(0,at-line)/hz,scorer:team,net:{ripple:blend(a.ripple,b.ripple),waves},
        owner:players[a.owner],flight,user:a.load?players[a.owner]:null,
        aim:a.load?{...a.shot,power:b.load?blend(a.load,b.load):a.load}:null};
      if(goal&&clip.goal)scene.goals=[clip.goal];
      paint(scene,1+(at-first)/hz,reduced);
    }
    return {duration,draw,resize:paint.resize,dispose:paint.dispose};
  }
  return {recorder,player,timeline,route:shot=>routes.get(shot)};
})();
