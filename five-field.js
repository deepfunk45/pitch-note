// Match graphics. All marks are placed on the projected pitch.
(()=>{
  'use strict';
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const yellow='#fff26e',mint='#9bffe4',sky='#98edff',coral='#ff775e',ink='#041b2e9c';
  function ellipse(c,p,r,h,color,width){
    c.beginPath();c.ellipse(p.x,p.y,r,h,0,0,Math.PI*2);
    c.lineWidth=width;c.strokeStyle=color;c.stroke();
  }
  function guide(c,a,b,color,t,spot){
    c.save();
    c.setLineDash([8,12]);c.lineDashOffset=-t*28;
    c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);
    c.strokeStyle=ink;c.lineWidth=5;c.stroke();
    c.strokeStyle=color;c.lineWidth=3;c.stroke();
    c.restore();
    if(spot)ellipse(c,b,14,8,color,3);
  }
  // Mark an off-ball command differently from a pass or a landing point.
  // Stay in projected coordinates so the chevrons follow the camera.
  function exitRun(c,a,b,t){
    const x=b.x-a.x,y=b.y-a.y,d=Math.hypot(x,y);
    if(d<25)return;
    const end={x:b.x-12*x/d,y:b.y-12*y/d};
    guide(c,a,end,'#fff',t,false);
    ellipse(c,b,12,7,'#061932',5);
    ellipse(c,b,12,7,mint,2.5);
    if(d<60)return;
    c.save();
    c.translate(a.x+x*.56,a.y+y*.56);c.rotate(Math.atan2(y,x));
    c.beginPath();
    for(const i of [-5,4]){c.moveTo(i-4,-6);c.lineTo(i+2,0);c.lineTo(i-4,6)}
    c.lineWidth=6;c.strokeStyle='#061932';c.stroke();
    c.lineWidth=3;c.strokeStyle=mint;c.stroke();
    c.restore();
  }
  // A lead pass is aimed ahead of the receiver. Keep the marker in
  // the grass and fade it before the player's ring or ball reaches it.
  function meetRun(c,pt,cue,ball){
    const a=pt(cue.receiver),b=pt(cue),p=pt(ball);
    const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
    const space=Math.min(d,Math.hypot(b.x-p.x,b.y-p.y));
    if(space<=23)return;
    c.save();
    c.globalAlpha*=clamp((space-23)/18,0,1);
    c.translate(b.x,b.y);c.scale(1,.64);c.rotate(Math.atan2(dy/.64,dx));
    c.lineCap='round';c.lineJoin='round';
    c.beginPath();
    c.moveTo(-6,-9);c.lineTo(5,0);c.lineTo(-6,9);
    c.lineWidth=8;c.strokeStyle='#061932';c.stroke();
    c.lineWidth=4;c.strokeStyle=mint;c.stroke();
    c.restore();
  }
  // Show the first bounce, not the position of a moving receiver.
  function landing(c,p){
    const r=clamp(9*p.k,18,26);
    c.save();
    c.beginPath();
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2;
      c.moveTo(p.x+r*Math.cos(a+.24),p.y+r*.48*Math.sin(a+.24));
      c.ellipse(p.x,p.y,r,r*.48,0,a+.24,a+Math.PI/2-.24);
    }
    c.strokeStyle=ink;c.lineWidth=6;c.stroke();
    c.strokeStyle=sky;c.lineWidth=3;c.stroke();
    c.restore();
  }
  function aerialGuide(c,pt,b,cue,t,eleven){
    // Sample in world space before projecting. Vertical speed changes with
    // gravity while the horizontal component slows a little in the air.
    const g=window.PitchScale,shot=cue.kind==='shoot';
    const high=eleven&&shot&&cue.goalZ+2*g.ball>=g.goalHeight;
    const color=shot?(high?coral:yellow):sky;
    let end;
    c.save();
    c.beginPath();
    for(let i=0;i<=32;i++){
      const point=window.BallPhysics.sample(b,cue,cue.duration*i/32);
      const h=point.z+(eleven?g.ball:0),raised=pt.atHeight?.(point,h);
      const q=raised||pt(point),y=raised?q.y:q.y-h*q.k;
      if(i===0)c.moveTo(q.x,y);else c.lineTo(q.x,y);
      if(i===32)end={x:q.x,y};
    }
    c.setLineDash([9,11]);c.lineDashOffset=-t*28;
    c.strokeStyle=ink;c.lineWidth=6;c.stroke();
    c.strokeStyle=color;c.lineWidth=3;c.stroke();
    c.restore();
    if(shot)return {...end,color};
    landing(c,pt(cue));
  }
  // The net is one continuous touch target. When aiming, show only the
  // actual impact point, above the players even if the keeper covers it.
  function goalSpan(c,pt,s){
    const g=window.PitchScale,x=s.eleven?g.right+g.netDepth/2:950;
    const reach=window.Five.shotReach(s);
    const a=pt({x,y:344-reach}),b=pt({x,y:344+reach});
    c.save();c.lineCap='round';
    c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);
    c.strokeStyle=ink;c.lineWidth=7;c.stroke();
    c.strokeStyle='#fffce1dc';c.lineWidth=3;c.stroke();c.restore();
  }
  function crosshair(c,p){
    ellipse(c,p,8,8,'#05172bcc',6);
    ellipse(c,p,8,8,p.color,3);
    ellipse(c,p,1,1,p.color,2);
  }
  function deadBall(c,pt,piece){
    const g=window.PitchScale,spot=pt(piece);
    const color=piece.team?'#ffb778':sky;
    c.save();c.setLineDash([7,8]);
    if(piece.kind==='freeKick'||piece.kind==='indirect'){
      // A short turf arc shows where the wall may stand, 9.15 m away.
      const angle=Math.atan2(g.mid-piece.y,(piece.team?g.left:g.right)-piece.x);
      let draw=false;
      c.beginPath();
      for(let i=-20;i<=20;i++){
        const a=angle+i*.034;
        const x=piece.x+9.15*g.unit*Math.cos(a),y=piece.y+9.15*g.unit*Math.sin(a);
        if(x<g.left||x>g.right||y<g.top||y>g.bottom){draw=false;continue}
        const q=pt({x,y});
        if(draw)c.lineTo(q.x,q.y);else c.moveTo(q.x,q.y);
        draw=true;
      }
      c.strokeStyle=ink;c.lineWidth=4;c.stroke();
      c.strokeStyle=color;c.lineWidth=2;c.stroke();
    }
    const r=Math.max(17,10*spot.k);
    ellipse(c,spot,r,r*.58,ink,5);ellipse(c,spot,r,r*.58,color,2.5);
    c.restore();
  }
  function power(c,p,val,height,meter){
    const x=meter?meter.x-meter.w/2+3:clamp(p.x-47,8,898);
    const y=meter?meter.y-meter.h/2+3:clamp(p.y-119*p.k-12,8,height-40);
    const w=meter?meter.w-6:94,h=meter?meter.h-6:9;
    c.fillStyle='#05182ad9';c.fillRect(x-3,y-3,w+6,h+6);
    if(meter){c.fillStyle='#35506e';c.fillRect(x,y,w,h)}
    const gradient=c.createLinearGradient(x,y,x+w,y);
    for(const [at,col] of [[0,'#70ffd6'],[.6,'#fff599'],[1,'#ff8052']])gradient.addColorStop(at,col);
    c.fillStyle=gradient;c.fillRect(x,y,w*clamp(val,0,1),h);
    if(meter){
      // Quarter marks remain legible without relying on the colour ramp.
      c.fillStyle='#07172eab';
      for(let i=1;i<4;i++)c.fillRect(x+w*i/4-1,y,2,h);
      c.fillStyle='#fff';c.fillRect(x+(w-3)*clamp(val,0,1),y-1,3,h+2);
    }
  }
  // The regulation frame stands above the goal line. Net, posts and shadow
  // are projected from their ground anchors at the current camera scale.
  function goal(c,pt,s,side,reduced,heightPx){
    const g=window.PitchScale,x=side?g.right:g.left,dir=side?1:-1;
    const a=pt({x,y:g.mid});
    if(a.x<-180||a.x>1180||a.y<-190||a.y>heightPx+230)return;
    const top=g.goalTop-g.postR,bottom=g.goalBottom+g.postR;
    const height=g.goalHeight+g.postR;
    const scored=s.phase==='goal'&&s.scorer===1-side;
    const waves=scored&&!reduced&&s.net?.waves;
    const sources=[];
    if(waves)for(let i=0;i<16;i+=4){
      const u=waves[i],v=waves[i+1],age=waves[i+2],strength=waves[i+3];
      if(strength<.03||age>=1.1)continue;
      const z=i===4?1:v,d=i===0?1:i===4?v:u;
      sources.push({age,amp:g.unit*.93*(1-Math.exp(-strength/17)),
        depth:d*(1-.22*z)*g.netDepth,y:i<8?top+u*(bottom-top):i===8?top:bottom,
        height:z*height,back:i===0,roof:i===4,side:i===8?-1:1});
    }
    function point(y,d,z){
      const depth=d*g.netDepth,h=z*height;
      let dx=0,dy=0,dz=0;
      if(sources.length&&d&&z){
        // Both strands at a knot share a displacement, including seams
        // around the roof. The frame and ground anchors cannot move.
        const pin=Math.min(1,d/.31,z/.24);
        for(const w of sources){
          const distance=Math.hypot(depth-w.depth,y-w.y,h-w.height)/g.unit;
          const t=w.age-distance/21;
          if(t<=0)continue;
          const pull=pin*w.amp*Math.sin(t*23)*Math.exp(-6.2*t-1.18*distance);
          if(w.back)dx+=pull;
          else if(w.roof)dz+=pull;
          else dy+=w.side*pull;
        }
      }
      const p=pt({x:x+dir*(depth+dx),y:y+dy});
      return {x:p.x,y:p.y-(h+dz)*p.k};
    }
    const edge=(p,q)=>{c.moveTo(p.x,p.y);c.lineTo(q.x,q.y)};
    const stroke=(color,w)=>{c.strokeStyle=color;c.lineWidth=w;c.stroke()};
    const shade=(...v)=>{
      c.beginPath();c.moveTo(v[0].x,v[0].y);
      for(const p of v.slice(1))c.lineTo(p.x,p.y);
      c.closePath();c.fillStyle='#14302554';c.fill();
    };
    const l=point(top,0,0),r=point(bottom,0,0),u=point(top,0,1),v=point(bottom,0,1);
    const l2=point(top,1,0),r2=point(bottom,1,0),u2=point(top,.78,1),v2=point(bottom,.78,1);
    c.save();
    shade(l,r,r2,l2);shade(u2,v2,r2,l2);
    c.beginPath();edge(l,l2);edge(r,r2);edge(l2,r2);
    stroke('#152530aa',Math.max(1,1.1*a.k));
    c.beginPath();
    const count=a.k>1.6?28:14;
    const rows=Math.ceil(count/4);
    if(sources.length){
      // Evaluate only the scored net during an impact, once per knot,
      // with a single row of scratch space for the vertical strands.
      const last=[];
      const panel=(cols,knot)=>{
        for(let j=0;j<=rows;j++){
          for(let i=0;i<=cols;i++){
            const p=knot(i/cols,j/rows);
            if(i)edge(last[i-1],p);
            if(j)edge(last[i],p);
            last[i]=p;
          }
        }
      };
      panel(count,(u,z)=>point(top+u*(bottom-top),1-.22*z,z));
      panel(count,(u,d)=>point(top+u*(bottom-top),.78*d,1));
      for(const y of [top,bottom])panel(rows,(d,z)=>point(y,d*(1-.22*z),z));
    }else{
      for(let i=0;i<=count;i++){
        const y=top+(bottom-top)*i/count;
        const ridge=point(y,.78,1);
        edge(point(y,0,1),ridge);
        edge(ridge,point(y,1,0));
      }
      for(let j=0;j<=rows;j++){
        const z=j/rows;
        edge(point(top,.78*z,1),point(bottom,.78*z,1));
        edge(point(top,1-.22*z,z),point(bottom,1-.22*z,z));
        for(const y of [top,bottom]){
          edge(point(y,z,0),point(y,.78*z,1));
          edge(point(y,0,z),point(y,1-.22*z,z));
        }
      }
    }
    stroke('#f5faff92',Math.max(.56,a.k*.23));
    c.beginPath();edge(l,u);edge(u,v);edge(v,r);
    stroke('#18314bc9',Math.max(2.4,2*g.postR*a.k+1.5));
    stroke('#fff',Math.max(1.35,2*g.postR*a.k));
    c.restore();
  }
  // The recorded poses already include the run-out after crossing the
  // line. Add only the steps taken in celebration, in pitch coordinates.
  // No state carries over between paints, including a seek in a replay.
  function afterGoal(s){
    const g=window.PitchScale,m=g.unit,t=s.phaseTime||0;
    const goal=s.goals?.at(-1),dir=s.scorer?-1:1,x=s.scorer?g.left:g.right;
    const ease=u=>u*u*(3-2*u);
    const players=s.players.map(p=>({...p}));
    const attackers=players.filter(p=>p.team===s.scorer);
    // Estimate where the existing deceleration will finish, so the other
    // runners aim for a stable point even while the scorer is slowing down.
    const stop=p=>{
      const vx=p.vx||0,vy=p.vy||0,dt=Math.hypot(vx,vy)/(21*m);
      return {x:clamp(p.x+vx*dt,g.left+1,g.right-1),y:clamp(p.y+vy*dt,g.top+1,g.bottom-1)};
    };
    const distance=p=>{const q=stop(p);return Math.hypot(q.x-x,q.y-g.mid)};
    const hero=(!goal?.own&&attackers.find(p=>p.num===goal?.num))||
      attackers.filter(p=>!p.gk).sort((a,b)=>distance(a)-distance(b))[0];
    if(!hero)return s;
    const start=stop(hero),end={x:clamp(start.x+dir*1.25*m,g.left+1,g.right-1),
      y:start.y+(start.y>g.bottom-3*m?-1.55:1.55)*m};
    function stride(q,dx,dy,delay,span){
      const u=clamp((t-delay)/span,0,1),k=ease(u),v=6*u*(1-u)/span;
      const length=Math.hypot(dx,dy);
      if(!u||!length)return;
      q.x=clamp(q.x+k*dx,g.left+1,g.right-1);
      q.y=clamp(q.y+k*dy,g.top+1,g.bottom-1);
      q.vx=(q.vx||0)+v*dx;q.vy=(q.vy||0)+v*dy;
      q.speed=Math.min(1,Math.hypot(q.vx,q.vy)/(7.6*m));
      q.step=(q.step||0)+Math.PI*k*length/(.72*m+.185*length/span);
      const heading=Math.atan2(q.dy,q.dx),turn=Math.atan2(dy,dx)-heading;
      const a=heading+ease(clamp(u*2.2,0,1))*Math.atan2(Math.sin(turn),Math.cos(turn));
      q.dx=Math.cos(a);q.dy=Math.sin(a);
    }
    stride(hero,end.x-start.x,end.y-start.y,.12,1.06);
    for(const q of players){
      const win=q.team===s.scorer,lead=q===hero,offset=((q.slot||0)*7+q.team)%5;
      const delay=lead?.12:q.gk?.61:.2+.067*offset;
      const reaction=clamp((t-delay)/(lead?.36:.54),0,1);
      const pose=q.goalPose={reaction,outcome:win?1:-1,goalAge:t,hero:lead,
        dive:q.dive,trap:q.trap,age:q.saveAge};
      if(q.parry)pose.gloves=gloveAction(q,s.ball,null);
      if(q.gk&&!win&&q.dive){
        pose.landing=ease(clamp((t-.05)/.31,0,1));
        pose.dive=q.dive+.25*Math.sin(Math.PI*q.dive)*pose.landing;
      }
      if(!win||q.gk)continue;
      if(lead){pose.goalLook=Math.atan2(q.dy,q.dx);continue}
      const from=stop(q),dx=end.x-from.x,dy=end.y-from.y,r=Math.hypot(dx,dy);
      const distance=Math.min(4.7*m,Math.max(0,r-1.28*m))*ease(clamp((21-r/m)/7,0,1));
      pose.goalLook=Math.atan2(dy,dx);
      if(!distance)continue;
      pose.join=true;
      stride(q,dx*distance/r,dy*distance/r,delay,1.15+.04*offset);
    }
    return {...s,players,owner:null,user:players[s.players.indexOf(s.user)],goalHero:hero,goalSource:s};
  }
  // Read only the ball's current velocity in the keeper's moving frame.
  // Start reaching before a central catch too, where the lateral dive
  // amount can be zero for the entire shot. Never use the requested aim.
  function gloveAction(q,b,f){
    const g=window.PitchScale,m=g.unit;
    const ease=x=>{const u=clamp(x,0,1);return u*u*(3-2*u)};
    if(q.contact?.claim||q.punch||q.leap?.gloves&&!q.parry&&!q.contact){
      const jump=q.leap,lift=jump?.z||0,hold=!!q.contact,a=q.punch;
      const age=hold?q.saveAge:a?.age||0;
      const landing=jump?jump.time-jump.duration:age-.26;
      const bend=ease((landing+.07)/.13)*(1-ease((landing-.06)/.14));
      const reach={upright:true,lift,bend,age,hold};
      if(hold)return {...reach,x:b.x-q.x,y:b.y-q.y,z:b.z,
        weight:1-ease((age-.29)/.18)};
      if(a){
        const k=ease(age/.1),lower=ease((age-.064)/.27);
        return {...reach,x:a.x+(q.team?-1:1)*m*.17*k,y:a.y,
          z:a.z+(.97*m-a.z)*lower,weight:1-ease((age-.17)/.24)};
      }
      // Match the palms to the descending ball rather than the centre
      // of a predicted drop. Keep the last reach on a complete miss.
      const {time,duration,gloves:at}=jump;
      let x=at.x-q.x,y=at.y-q.y;
      const height=(2.205+lift)*m;
      if(f?.kind==='pass'&&f.vz<0){
        const until=Math.max(0,duration*.5-time);
        const arrive=clamp((height-b.z)/f.vz,0,until);
        const read=ease(1-until/.22);
        x+=read*(b.x+f.vx*arrive-at.x);
        y+=read*(b.y+f.vy*arrive-at.y);
      }
      const slide=Math.min(1,.64*m/(Math.hypot(x,y)||1));
      const weight=ease((time+.04)/.18)*(1-ease((landing+.17)/.24));
      return {...reach,x:x*slide,y:y*slide,z:height,weight};
    }
    if(q.contact){
      const age=q.saveAge||0;
      return {x:q.touchX,y:q.touchY,z:q.touchZ||0,age,hold:true,
        weight:1-ease((age-.22)/.26)};
    }
    if(q.parry){
      const {x,y,z,age,dive}=q.parry;
      // A loose rebound can drop back within reach before the keeper
      // stands up. Gather only when it comes back into glove range.
      const dx=b.x-q.x,dy=b.y-q.y;
      const follow=f?.kind==='loose'?ease((age-.11)/.12)*ease((2.35-(b.z||0)/m)/.6)*
        ease((q.reach+g.ball+.55*m-Math.hypot(dx,dy))/(.55*m)):0;
      return {x:x+(dx-x)*follow,y:y+(dy-y)*follow,z:z+((b.z||0)-z)*follow,
        age,dive,follow,weight:Math.max(follow,1-ease((age-.23)/.32))};
    }
    if(!f||q.feetOnly||f.noHandsFor===q||f.from?.team===q.team)return;
    const x=b.x-q.x,y=b.y-q.y,z=b.z||0;
    const vx=(f.vx||0)-(q.vx||0),vy=(f.vy||0)-(q.vy||0);
    const home=q.team?-1:1,depth=x*home/m;
    const committed=q.dive&&f.kind==='shot'&&vx*home<0;
    const r=Math.hypot(x,y),closing=-(x*vx+y*vy)/(r||1);
    if(committed?depth<=-1.72:closing<=0)return;
    const high=ease(((z+g.ball)/m-1.07)/.37);
    const reach=(q.reach+g.ball+.58*m*(q.dive||0))*(1-high)+
      (.95+.58*(q.dive||0))*m*high;
    const eta=committed?Math.max(0,r-reach)/Math.hypot(vx,vy):Math.max(0,(r-reach)/closing);
    if(eta>.21)return;
    const k=clamp(reach/(r||1),0,1);
    const lift=Math.max(0,z+eta*((f.vz||0)-4.905*m*eta));
    // Let a wide or high miss continue into the existing dive and
    // landing. Do not pull the body around after the ball has gone by.
    const spread=Math.abs(x*vy-y*vx)/(Math.hypot(vx,vy)||1);
    const weight=ease(1-eta/.21)*ease((reach+.46*m-spread)/(.46*m))*ease((2.8-lift/m)/.45)*
      (committed?ease((depth+1.72)/2):1);
    if(weight)return {x:committed?home*Math.max(0,x*home)*k:x*k,y:y*k,z:lift,weight};
  }
  // Stage the whistle once in pitch coordinates. Choose actual neighbours
  // from the last play, not fixed places to which players must teleport.
  function curtain(start,winner,subject,pt){
    const g=window.PitchScale,m=start.eleven?g.unit:35;
    const draw=winner===null;
    const plans=start.players.map(p=>{
      const stop=.24+.55*p.speed,lag=((p.slot*7+p.team)%5)*.065;
      return {p,stop,x:p.x+p.vx*stop/2,y:p.y+p.vy*stop/2,
        at:Math.max(stop+.1,.56+lag),span:2.12,dx:0,dy:0};
    });
    const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
    const focus=plans[start.players.indexOf(subject)];
    const nearest=(a,pool)=>pool.sort((b,c)=>dist(a,b)-dist(a,c));
    const lead=draw||subject.team===winner?focus:nearest(focus,plans.filter(o=>o.p.team===winner))[0];
    const friends=nearest(lead,plans.filter(o=>o!==lead&&!o.p.gk&&
      (draw?o.p.team!==lead.p.team:o.p.team===lead.p.team)));
    // Keep both shirts visible on meeting. Shorten the walk when another
    // player stands in the way, even if the first rendered frame is a skip.
    function walk(o,x,y,metres,partner){
      o.look=Math.atan2(y-o.y,x-o.x);
      if(o.p.gk||metres<=0)return;
      const a=Math.cos(o.look),b=Math.sin(o.look);
      let length=metres*m;
      for(const other of plans)if(o!==other&&other!==partner){
        const u=other.x+other.dx-o.x,v=other.y+other.dy-o.y;
        const along=u*a+v*b;
        if(along>0&&Math.abs(u*b-v*a)<.95*m)length=Math.min(length,Math.max(0,along-.95*m));
      }
      o.dx=clamp(o.x+a*length,Math.min(o.x,g.left),Math.max(o.x,g.right))-o.x;
      o.dy=clamp(o.y+b*length,Math.min(o.y,g.top),Math.max(o.y,g.bottom))-o.y;
    }
    const mate=friends[0];
    if(start.eleven&&draw&&mate&&!lead.p.gk){
      // Walk to opposite sides of a common mark, preserving left/right
      // order. A head-on approach along the touchline hides one player
      // behind the other in the low closing shot.
      // Keep a wider mark in screen order for players too far apart
      // to reach one another in the remaining two strides.
      const far=clamp(dist(lead,mate)/m-4.68,0,3);
      const gap=(.53+.53*far)*m;
      const side=(far?pt(mate).x<pt(lead).x:mate.x<lead.x)?-1:1;
      const x=clamp((lead.x+mate.x)/2,g.left+gap,g.right-gap),y=(lead.y+mate.y)/2;
      const approach=(o,other,sign)=>{
        const tx=x+sign*gap;
        walk(o,tx,y,Math.min(2.4,Math.hypot(tx-o.x,y-o.y)/m),other);
      };
      approach(lead,mate,-side);approach(mate,lead,side);
      let dx=mate.x+mate.dx-lead.x-lead.dx,dy=mate.y+mate.dy-lead.y-lead.dy;
      if(Math.hypot(dx,dy)<.95*m){
        // A crowded touchline can leave just one walker blocked.
        lead.dx=lead.dy=mate.dx=mate.dy=0;
        dx=mate.x-lead.x;dy=mate.y-lead.y;
      }
      const distance=Math.hypot(dx,dy)/m;
      lead.face=Math.atan2(dy,dx);mate.face=Math.atan2(-dy,-dx);
      // Side-step short adjustments instead of spinning on the spot.
      for(const o of [lead,mate])if(Math.hypot(o.dx,o.dy)<.8*m)o.look=o.face;
      // A blocked path or a distant opponent only earns a look.
      if(distance>=1&&distance<=1.1&&Math.abs(dy)<.1*m){
        lead.reach=mate.reach=distance/2;
      }
      return {plans,m,opponent:mate.p,framing:.5*clamp((5.5-distance)/2,0,1)};
    }
    if(mate){
      const apart=dist(lead,mate)/m-(draw?1.3:1.6);
      lead.span=draw?2.03:1.3;
      walk(lead,mate.x,mate.y,Math.min(draw?2.4:1.45,apart*(draw?.5:.28)));
    }
    const x=lead.x+lead.dx,y=lead.y+lead.dy;
    for(const o of friends.slice(0,draw?1:3)){
      const range=Math.hypot(o.x-x,o.y-y)/m;
      if(!draw&&range>19)continue;
      o.at+=.16;o.join=!draw;
      walk(o,x,y,Math.min(draw?2.4:start.eleven?6.2:3.5,range-(draw?1.3:1.6)));
    }
    if(!draw){
      lead.pump=!lead.p.gk&&!lead.p.goalPose;
      for(const o of plans)if(!o.p.gk&&o.p.team!==winner&&o.p.slot%2){
        o.at+=.26;
        walk(o,o.x+(o.p.team?m:-m),o.y+(o.p.slot%3-1)*m*.6,1.45+.22*(o.p.slot%4));
      }
    }
    return {plans,m};
  }
  window.makeFiveField=(canvas,kid)=>{
    const cam=window.Broadcast.create(canvas,kid,true),pt=cam.pt;
    let finish,lastTime=0,lastGoal;
    function draw(s,t,reduceMotion,closing){
      if(!closing){
        lastTime=t;finish=null;
        // A late goal can run straight into the final whistle without a
        // kick-off. Keep that last composition until the closing shot
        // takes over instead of restoring the on-field coordinates.
        if(!reduceMotion&&s.phase==='end'&&lastGoal?.goalSource===s)s=lastGoal;
        else{
          lastGoal=null;
          if(!reduceMotion&&s.eleven&&s.phase==='goal'&&s.players?.length&&!s.drill){
            s=afterGoal(s);
            if(!s.replay&&s.goalHero)lastGoal=s;
          }
        }
      }
      const b=s.ball,p=s.user,aim=s.aim,hint=s.hint,f=s.flight;
      const receiver=aim?.receiver||f?.receiver||hint?.receiver;
      const penalty=s.setPiece?.kind==='penalty';
      const live=!closing&&['play','ready','restart'].includes(s.phase);
      const c=cam.begin(s,t,reduceMotion,s.phase==='goal'?s.phaseTime:-1,closing);
      if(reduceMotion)t=0;
      else if(s.goalHero)t=s.phaseTime;
      if(s.eleven&&!cam.spatial){
        goal(c,pt,s,0,reduceMotion,cam.lens.height);goal(c,pt,s,1,reduceMotion,cam.lens.height);
      }
      const next=live&&s.eleven&&s.phase==='play'&&!s.setPiece?window.Five.nextDefender(s):null;
      let target;
      if(live){
        const cue=aim||hint;
        const lead=s.eleven&&s.level===0&&!s.possession&&!s.target&&
          (cue?.onRun&&!cue.quiet?cue:!cue&&f?.kind==='pass'&&f.onRun&&f.receiver?f:null);
        if(s.eleven&&s.setPiece)deadBall(c,pt,s.setPiece);
        if(f?.loft&&!f.bounces&&f.kind==='pass')landing(c,pt(f));
        if(cue?.duration&&(s.eleven&&cue.kind==='loft'||cue.kind==='shoot')){
          target=aerialGuide(c,pt,b,cue,t,s.eleven);
        }else if(cue&&!cue.quiet){
          const end=pt(!aim&&!lead&&hint.receiver||cue),shot=cue.kind==='shoot';
          guide(c,pt(b),end,shot?yellow:mint,t,!!aim&&!shot&&cue.kind!=='pass');
          if(shot)target={...end,color:yellow};
        }else if(s.target&&p){
          if(s.eleven&&!s.drill&&!s.possession&&(p===s.owner||p===f?.receiver))
            exitRun(c,pt(p),pt(s.target),t);
          else guide(c,pt(p),pt(s.target),'#fff',t,true);
        }
        if(lead)meetRun(c,pt,lead,b);
        if(!target&&s.owner?.team===0&&s.setPiece?.kind!=='throwIn'&&s.setPiece?.kind!=='kickIn'&&
           (s.level===0||s.setPiece?.team===0)&&!window.Five.needsPass(s))goalSpan(c,pt,s);
        for(const q of s.players){
          const a=pt(q),k=a.k*cam.lens.bodyScale,r=Math.max(s.eleven?8:0,(q===p?23:21)*k);
          if(q===p||(!q.team&&q===receiver)){
            ellipse(c,a,r,r*.44,ink,s.eleven?4:6);
            const tackle=s.eleven&&q===p&&q.tackle>0;
            ellipse(c,a,r,r*.44,tackle?coral:q===p?yellow:mint,tackle?4:s.eleven?2:3);
          }else if(q===next){
            // Four arcs distinguish the next switch from a solid control ring.
            c.save();
            const d=Math.max(10,r);
            c.setLineDash([d*.86,d*.34]);
            ellipse(c,a,d,d*.47,ink,4);
            ellipse(c,a,d,d*.47,sky,2.4);
            c.restore();
          }else if(!s.eleven&&s.level===0&&!q.team&&!q.gk&&s.owner?.team===0){
            ellipse(c,a,r,r*.45,'#ffffffb8',2);
          }
        }
      }
      const meter=cam.players(s,t,p,live,q=>{
        if(closing){
          if(q.goalPose&&closing.elapsed<.4){
            const fade=1-closing.elapsed/.4;
            return {...q.goalPose,reaction:fade*q.goalPose.reaction,goalAge:q.goalPose.goalAge+closing.elapsed};
          }
          return {reaction:q.reaction,outcome:q.outcome,trap:q.trap,dive:q.dive,
            goalLook:q.look,hero:q.pump,join:q.join,goalAge:q.age,greeting:q.greeting};
        }
        if(q.goalPose)return q.goalPose;
        if(s.eleven&&s.phase==='goal'){
          const delay=(q.gk?.58:.12)+.04*((q.slot*3+q.team)%6);
          return {reaction:clamp((s.phaseTime-delay)/.48,0,1),outcome:q.team===s.scorer?1:-1,
            dive:q.dive,trap:q.trap,age:q.saveAge};
        }
        const shot=q.gk&&f?.kind==='shot'&&f.from.team!==q.team;
        const ready=shot||q.gk&&penalty&&s.setPiece.team!==q.team;
        const lift=q.gk&&q.leap?.gloves?q.leap:null;
        const rise=lift?clamp(Math.min(lift.time+.04,lift.duration+.08-lift.time)/.115,0,1):0;
        // Time the weight shift to the ball, including the descent of a lob.
        let receive,watch;
        if(!q.gk&&f?.kind==='pass'&&q===f.receiver){
          const gap=Math.hypot(b.x-q.x,b.y-q.y)-q.reach-s.radius;
          const eta=gap/Math.max(1,Math.hypot(f.vx,f.vy));
          const left=f.loft?Math.max(eta,f.duration-f.elapsed-.12):eta;
          receive=clamp(1-left/.42,0,1);
          watch=Math.atan2(b.y-q.y,b.x-q.x);
        }
        const marking=s.eleven&&!q.gk&&(s.phase==='play'||s.phase==='replay')&&!s.setPiece&&
          (s.owner?.team??f?.from?.team)===1-q.team?Math.hypot(q.x-b.x,q.y-b.y)/window.PitchScale.unit:undefined;
        const gloves=q.gk&&s.eleven&&!reduceMotion&&!s.drill?gloveAction(q,b,f):null;
        // The 3D keeper reads the flight relative to his own stride.
        // These values are also available in the recorded approach.
        const delivery=shot&&!gloves?.upright&&s.eleven&&!reduceMotion&&!s.drill&&!q.parry&&!q.contact&&
          !q.feetOnly&&f.noHandsFor!==q&&f.vx*(q.team?1:-1)>0&&
          Math.abs(b.x-q.x)<12*window.PitchScale.unit?
          {x:b.x-q.x,y:b.y-q.y,z:b.z||0,vx:f.vx-(q.vx||0),vy:(f.vy||0)-(q.vy||0),vz:f.vz||0}:null;
        // Choose the same instep as the release. The ball can be on
        // either side of the line of the shot while the player winds up.
        let windup;
        if(s.eleven&&q===p&&!q.gk&&aim?.kind==='shoot'&&aim.power){
          const dir=q.team?-1:1,x=dir*Math.max(6,dir*(aim.x-b.x)),y=aim.y-b.y;
          windup={heading:Math.atan2(y,x),side:Math.sign(x*(b.y-q.y)-y*(b.x-q.x))||1};
        }
        return {receive,watch,marking,gloves,delivery,windup,motionTime:s.motionTime,
          load:q===p&&aim?.power||0,trap:q.trap||0,age:q.saveAge||0,
          ready:ready?1:q.gk?.28+.72*rise*rise*(3-2*rise):0,shuffle:q.gk&&q.speed>.1,dive:q.dive||0,
          shade:shot&&q.dive?clamp((b.y-q.y)/(s.eleven?window.PitchScale.halfGoal:65),-1,1):0};
      },next);
      if(target)crosshair(c,target);
      if(live&&aim&&p){
        const pos=pt(p);
        if(s.eleven&&!meter)pos.k=(76*pos.k*cam.lens.bodyScale+47)/119;
        power(c,pos,aim.power||0,cam.lens.height,meter);
      }
      c.setTransform(1,0,0,1,0,0);
    }
    // Run the closing shot on display copies. The match clock, last touch,
    // possession and recorded scores have all stopped at the whistle.
    draw.finish=(s,elapsed,reduced)=>{
      if(!finish||finish.match!==s){
        const {zoom,x,y,height}=cam.lens;
        const winner=s.score[0]===s.score[1]?null:Number(s.score[1]>s.score[0]);
        const start=!reduced&&lastGoal?.goalSource===s?lastGoal:s;
        // Favour a nearby winner without cutting across the whole pitch.
        const cost=p=>{
          const q=pt(p),favoured=winner===null?p===start.user:p.team===winner;
          return Math.hypot(q.x-500,(q.y-height*.46)*640/height)-(favoured?190:0);
        };
        const subject=start.players.reduce((a,b)=>cost(a)<=cost(b)?a:b);
        const players=start.players.map(p=>({...p}));
        // Push in further from the wide midfield shot, but not when we
        // are already close to the scorer after an added-time goal.
        const push=s.eleven?clamp(height*.23/(window.PitchScale.height*pt(subject).k*1.55),1,1.55)-1:0;
        // On a loss, keep the controlled player in the composition if
        // the winner is close enough for a two-shot.
        const stage=curtain(start,winner,subject,pt);
        const rival=stage.opponent||(winner===1&&subject.team===1&&start.user);
        const spread=rival?Math.hypot((pt(rival).x-pt(subject).x)/1000,(pt(rival).y-pt(subject).y)/height):1;
        finish={match:s,start,eleven:s.eleven,base:zoom,push,cx:(500-x)/zoom,cy:(height/2-y)/zoom,
          partner:players[start.players.indexOf(rival)],share:stage.framing??.4*clamp((.48-spread)/.18,0,1),
          centre:players[start.players.indexOf(subject)],winner,players,ball:{...s.ball},
          ...stage};
      }
      const t=reduced?0:elapsed,age=reduced?4:t,u=clamp(t/3.35,0,1);
      finish.progress=u*u*(3-2*u);
      finish.zoom=finish.base*(1+finish.push*finish.progress);
      finish.elapsed=age;
      for(const [i,p] of finish.start.players.entries()){
        const q=finish.players[i],plan=finish.plans[i],{stop,at,span,dx,dy,look}=plan;
        const fraction=Math.min(1,t/stop),glide=stop*fraction*(1-.5*fraction);
        q.x=p.x+p.vx*glide;q.y=p.y+p.vy*glide;
        q.speed=reduced?0:p.speed*(1-fraction);
        const distance=Math.hypot(p.vx,p.vy)*glide;
        q.step=p.step+distance*(s.eleven?Math.PI/(window.PitchScale.unit*(.72+.64*(q.speed+p.speed))):.09);
        q.kick=Math.max(0,p.kick-age*4);q.tackle=Math.max(0,p.tackle-age);
        q.trap=Math.max(0,p.trap-age/.22);q.dive=Math.max(0,p.dive-age*2.3);
        q.saveAge=p.saveAge+age;
        q.contact=age>.48?null:p.contact;
        q.celebrate=age<.12&&p.celebrate;q.throwIn=age<.12&&p.throwIn;
        q.throwTime=Math.max(0,p.throwTime-age);
        q.outcome=finish.winner===null?0:p.team===finish.winner?1:-1;
        const delay=(p.goalPose?.42:.18)+stop*.55+((p.slot*7+p.team)%5)*.075;
        q.reaction=p.celebrate&&q.outcome>0?1:clamp((age-delay)/.64,0,1);
        q.dx=p.dx;q.dy=p.dy;
        q.vx=p.vx*(1-fraction);q.vy=p.vy*(1-fraction);
        q.pump=!reduced&&plan.pump;q.join=!reduced&&plan.join;
        q.look=reduced?undefined:plan.face??look;
        q.greeting=undefined;
        q.age=q.pump?Math.max(0,t-at-.85):q.join?t:undefined;
        if(!reduced&&look!=null){
          const u=clamp((t-at)/span,0,1),k=u*u*(3-2*u),v=6*u*(1-u)/span;
          const a=Math.atan2(p.dy,p.dx),turn=look-a;
          const r=clamp((t-at+.19)/.48,0,1);
          let heading=a+r*r*(3-2*r)*Math.atan2(Math.sin(turn),Math.cos(turn));
          if(plan.face!=null){
            const bend=plan.face-look,w=clamp((u-.52)/.43,0,1);
            heading+=w*w*(3-2*w)*Math.atan2(Math.sin(bend),Math.cos(bend));
            if(plan.reach&&t>2.68&&t<3.76){
              const h=clamp(Math.min((t-2.68)/.4,(3.76-t)/.34),0,1);
              q.greeting={weight:h*h*(3-2*h),reach:plan.reach,height:1.18+.035*Math.sin(13*(t-3.08))};
            }
          }
          q.dx=Math.cos(heading);q.dy=Math.sin(heading);
          q.x+=dx*k;q.y+=dy*k;
          const length=Math.hypot(dx,dy),stride=.72+.18*length/(span*finish.m);
          q.step+=Math.PI*k*length/(stride*finish.m);
          q.vx+=v*dx;q.vy+=v*dy;
          q.speed+=v*length/((s.eleven?7.6:5.2)*finish.m);
          if(q.outcome<=0&&length)q.reaction*=clamp((u-.47)/.49,0,1);
        }
      }
      // Leave a clear strip below the boots for the broadcast score.
      const {centre,partner=centre,share}=finish;
      finish.subject={x:centre.x+share*(partner.x-centre.x),
        y:centre.y+share*(partner.y-centre.y)+.055*cam.lens.height/finish.zoom};
      // Let a loose pass coast and an airborne ball fall to the turf.
      const b=s.ball,f=finish.start===s?s.flight||s.owner:null,ball=finish.ball;
      const travel=Math.min(t,.92),glide=travel*(1-travel/1.84);
      ball.x=b.x+(f?.vx||0)*glide;ball.y=b.y+(f?.vy||0)*glide;
      const g=9.81*(s.eleven?window.PitchScale.unit:35);
      ball.z=Math.max(0,b.z+(s.flight?.vz||0)*age-.5*g*age*age);
      ball.angle=b.angle+Math.hypot(ball.x-b.x,ball.y-b.y)/s.radius;
      draw({...s,players:finish.players,ball,owner:null,flight:null},lastTime+t,reduced,finish);
    };
    draw.lens=cam.lens;draw.resize=cam.resize;draw.dispose=cam.dispose;return draw;
  };
})();
