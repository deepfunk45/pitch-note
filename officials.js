// A separate crew for each broadcast camera. Every actor and its movement
// history live here. No registration with teams, collisions or match AI.
window.MatchOfficials=(()=>{
  'use strict';
  const g=window.PitchScale,m=g.unit;
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const length=Math.hypot;
  const heading=(a,b)=>Math.atan2(b.y-a.y,b.x-a.x);
  const toward=(x,y)=>Math.atan2(Math.sin(y-x),Math.cos(y-x));
  const idle=[];
  const kit={
    official:true,shirt:['#080e19','#202631','#566172'],shorts:['#070c15','#151b26','#374050'],
    sock:['#0b121d','#202631','#45516b'],trim:'#d3ef72',cuff:'#c5eb63',digits:'#ecf5d7'
  };
  // Only active signals control a wrist. Otherwise both arms use the same
  // running gait as the players, including its arm swing and braking step.
  const signal=()=>({x:0,y:0,h:0,weight:0,flag:false,card:null});
  function actor(i){
    return {official:true,assistant:i!==0,attack:i===1?0:1,seed:[16,6,12][i],
      x:500,y:g.mid,dx:1,dy:0,vx:0,vy:0,speed:0,step:i,watch:0,
      arms:[signal(),signal()],pole:{x:0,h:-1},call:''};
  }
  function aim(arm,x,y,h,weight=1){
    const n=length(x,y,h)||1;
    arm.x=x/n;arm.y=y/n;arm.h=h/n;arm.weight=weight;
  }
  function place(p,x,y){
    p.x=x;p.y=y;p.vx=p.vy=p.speed=0;
  }
  function move(p,x,y,dt,maxSpeed,accel){
    if(!dt)return;
    const limit=Math.min(1,maxSpeed*m/(length(x,y)||1));
    const ax=x*limit-p.vx,ay=y*limit-p.vy;
    const share=Math.min(1,accel*m*dt/(length(ax,ay)||1));
    p.vx+=ax*share;p.vy+=ay*share;
    p.x+=dt*p.vx;p.y+=dt*p.vy;
    const speed=length(p.vx,p.vy)/m;
    p.speed=clamp(speed/7.9,0,1);
    p.step+=speed*dt*Math.PI/(.79+.98*p.speed);
  }
  // Run on the diagonal opposite the two flags. Cut in from the touchline
  // and leave the penalty area clear when the ball reaches either end.
  function target(p,s,card){
    const b=s.ball,f=s.flight,piece=s.setPiece;
    const next=f?.kind==='pass'?(f.receiver||f):null;
    const x=b.x+(next?clamp((next.x-b.x)*.52,-7*m,7*m):0);
    const y=b.y+(next?clamp((next.y-b.y)*.52,-6*m,6*m):0);
    const along=(piece?.team??s.owner?.team??s.possession)?-1:1;
    const dx=x-500,dy=y-g.mid;
    if(s.kickoffTaker){p.tx=500-5*m;p.ty=g.mid+10*m;return}
    if(piece?.kind==='penalty'){
      p.tx=b.x-along*5.5*m;p.ty=g.mid-along*10.6*m;return;
    }
    if(piece?.kind==='corner'){
      p.tx=b.x-along*19*m;p.ty=g.mid+dy*.26;return;
    }
    let u=-dx*.23-along*(card?2.4:6)*m,v=-dx*.33-dy*.63;
    const radius=length(u,v);
    if(radius<7*m)v+=(dx>0?-1:1)*(7*m-radius);
    const d=length(u,v)||1,k=clamp(d,(card?5:10)*m,(card?7:14)*m)/d;
    p.tx=clamp(x+k*u,500-37.6*m,500+37.6*m);
    p.ty=clamp(y+k*v,g.mid-24*m,g.mid+24*m);
  }
  function atWhistle(p,s){
    // Reposition only the official when the restart also moved players
    // into a wall or onto the edge of the penalty area. Try nearby angles
    // at the same distance from the spot, preferring the original side.
    const room=(x,y)=>{
      let gap=3.3*m;
      for(const q of s.players)gap=Math.min(gap,length(x-q.x,y-q.y));
      return gap;
    };
    let x=p.tx,y=p.ty,best=room(x,y);
    if(best<2.5*m){
      const b=s.ball,dx=x-b.x,dy=y-b.y;
      for(let i=1;i<=24;i++){
        const turn=(i%2?1:-1)*Math.ceil(i/2)*Math.PI/12;
        const c=Math.cos(turn),d=Math.sin(turn);
        const u=b.x+c*dx-d*dy,v=b.y+c*dy+d*dx;
        if(u<g.left+3*m||u>g.right-3*m||v<g.top+3*m||v>g.bottom-3*m)continue;
        if(s.setPiece.kind==='penalty'&&(s.setPiece.team?-1:1)*(u-b.x)>-1.5*m)continue;
        const score=room(u,v)-.06*length(u-p.tx,v-p.ty);
        if(score>best){x=u;y=v;best=score}
        if(best>2.8*m)break;
      }
    }
    place(p,x,y);
  }
  function steer(p,s,dt){
    let vx=(p.tx-p.x)*1.23,vy=(p.ty-p.y)*1.23;
    const speed=length(vx,vy);
    if(speed>7.65*m){vx*=7.65*m/speed;vy*=7.65*m/speed}
    // Closest approach under the current velocity, so a crossing runner
    // prompts a sidestep before the silhouettes overlap.
    let avoidX=0,avoidY=0;
    for(const q of s.players){
      const x=p.x-q.x,y=p.y-q.y;
      if(Math.abs(x)>10*m||Math.abs(y)>10*m)continue;
      const u=p.vx-(q.vx||0),v=p.vy-(q.vy||0);
      const t=clamp(-(x*u+y*v)/(u*u+v*v+1),0,.57);
      let a=x+t*u,b=y+t*v,d=length(a,b);
      if(d>=2.9*m)continue;
      if(d<.12*m){a=-v;b=u;d=length(a,b)||1}
      const r=(2.9*m-Math.min(d,2.8*m))*3.5/d;
      avoidX+=a*r;avoidY+=b*r;
    }
    const ball=s.ball,f=s.flight;
    const next=f?.kind==='pass'||f?.kind==='shot'?f.receiver||f:s.aim?.receiver||s.hint?.receiver;
    // Keep clear of both the ball and the visible lane to a receiver.
    for(let i=0;i<(next?2:1);i++){
      let x=p.x-ball.x,y=p.y-ball.y;
      if(i){
        const u=next.x-ball.x,v=next.y-ball.y;
        const k=clamp((x*u+y*v)/(u*u+v*v+1),0,1);
        x-=k*u;y-=k*v;
      }
      const r=(i?3.2:5.8)*m,d=length(x,y);
      if(d<r){
        const force=(r-d)*(i?3.3:2.6)/(d||1);
        avoidX+=x*force;avoidY+=y*force;
      }
    }
    const urgent=length(avoidX,avoidY)>2*m;
    move(p,vx+avoidX,vy+avoidY,dt,7.65,urgent?11:6.1);
    p.x=clamp(p.x,g.left+3*m,g.right-3*m);p.y=clamp(p.y,g.top+3*m,g.bottom-3*m);
  }
  const offside=(piece,p)=>piece?.kind==='indirect'&&piece.reason==='offside'&&piece.team!==p.attack;
  function line(p,s,dt,reset){
    const dir=p.attack?-1:1;
    // Use the actual signed line, including the ball and halfway limit.
    // At a whistle line up with the offence while the defence resets.
    const line=offside(s.setPiece,p)?s.setPiece.x:dir*window.Referee.offsideLine(s,p.attack);
    const lo=p.attack?g.left:500,hi=p.attack?500:g.right;
    const x=clamp(line,lo,hi);
    const y=p.attack?g.top-1.36*m:g.bottom+1.36*m;
    if(reset||s.setPiece||s.kickoffTaker){
      place(p,x,y);p.lineSpeed=0;
    }else if(dt){
      // Anticipate the speed of a moving back line. Brake early on a
      // cut-back instead of racing through the target and doubling back.
      const v=clamp((x-p.lineX)/dt,-9.2*m,9.2*m),gap=x-p.x;
      p.lineSpeed+=(v-p.lineSpeed)*(1-Math.exp(-16*dt));
      const brake=Math.sqrt(2*10*m*Math.abs(gap));
      move(p,clamp(gap*6,-brake,brake)+p.lineSpeed,0,dt,9.2,10.4);
      if(p.x<lo||p.x>hi)place(p,clamp(p.x,lo,hi),y);
    }
    p.lineX=x;
  }
  function turn(p,ball,dt,reset){
    const speed=p.speed,watch=heading(p,ball),run=Math.atan2(p.vy,p.vx);
    const facing=Math.atan2(p.dy,p.dx);
    const yaw=toward(watch,run);
    const rotate=p.assistant?.66:.88;
    const goal=watch+clamp(yaw,-rotate,rotate)*clamp(speed*2.7,0,1);
    const a=reset?goal:facing+toward(facing,goal)*(1-Math.exp(-10*dt));
    p.dx=Math.cos(a);p.dy=Math.sin(a);p.watch=watch;
  }
  function mainSignal(p,s,card,age,alpha){
    const left=p.arms[0],right=p.arms[1],piece=s.setPiece;
    p.call='';left.weight=right.weight=0;
    left.card=right.card=null;
    if(card){
      const red=card.kind==='red'||card.kind==='secondYellow'&&age>.68;
      p.call=red?'red':'yellow';right.card=p.call;
      aim(right,-p.dy*.33+.08,p.dx*.33,1,alpha);
    }else if(s.advantage){
      p.call='advantage';
      const u=s.advantage.team?-1:1;
      aim(left,u,-.29,.26,alpha);aim(right,u,.29,.26,alpha);
    }else if(s.restartTouch?.kind==='indirect'&&!piece){
      p.call='indirect';aim(right,-p.dy*.29,p.dx*.29,1);
    }else if(piece){
      const dir=piece.team?-1:1;
      p.call=piece.kind;
      if(piece.kind==='indirect')aim(right,-p.dy*.29,p.dx*.29,1,alpha);
      else if(piece.kind==='penalty'){
        const a=heading(p,piece);aim(right,Math.cos(a),Math.sin(a),-.27,alpha);
      }else{
        const arm=dir*p.dy<0?right:left;
        aim(arm,dir,.05,.31,alpha);
      }
    }else if(s.phase==='goal'){
      p.call='goal';aim(right,p.x>500?-1:1,.04,.17,alpha);
    }
  }
  function flagSignal(p,s,age,alpha){
    const piece=s.setPiece,dir=p.attack?-1:1;
    const local=piece?.boundary&&(piece.kind==='throwIn'?
      (piece.y>g.mid)===(p.attack===0):(piece.x>500)===(p.attack===0));
    const arm=p.arms[1];
    p.call='';arm.flag=true;
    // Raise the flag only after the decision. A snapshot of a possible
    // offence at the pass is never itself a whistle.
    let x=dir*.37,h=-1;
    if(offside(piece,p)){
      p.call='offside';
      const far=(piece.y-g.mid)*(p.attack?1:-1)/m;
      const angle=clamp((age-.64)/.23,0,1);
      x=dir*(.10+.90*angle);
      h=1+angle*((far>11?.62:far< -11?-.62:0)-1);
    }else if(local){
      p.call=piece.kind;
      if(piece.kind==='throwIn'){x=piece.team?-1:1;h=.85}
      if(piece.kind==='corner'){x=dir;h=-.64}
      if(piece.kind==='goalKick'){x=-dir;h=0}
    }
    if(p.call){
      x=dir*.37+(x-dir*.37)*alpha;
      h=-1+(h+1)*alpha;
    }
    const r=length(x,h)||1;
    p.pole.x=x/r;p.pole.h=h/r;
    // Carry the lowered flag just ahead of the outside hip so the cloth
    // clears the turf and the runner's legs at the bottom of each stride.
    aim(arm,p.call?x:dir*.55,p.call?-dir*.08:-dir*.45,p.call?h:-.83);
  }
  function create(){
    const actors=[actor(0),actor(1),actor(2)],ref=actors[0];
    let previous,half,phase,clock=0,motion=0,piece,booked=0,latest,age=0,cardAge=0,decision;
    function sample(s,reduced=false){
      if(!s.eleven||s.drill||s.replay||!s.teams||!s.players||!s.ball||!window.Referee?.offsideLine)return idle;
      const fresh=previous!==s.ball||half!==s.half;
      const now=s.motionTime||0,time=s.phaseTime||0;
      const gap=now-motion;
      const dt=clamp(gap>0?gap:phase===s.phase?time-clock:time,0,.18);
      const change=s.setPiece!==piece;
      const reset=fresh||gap<0||gap>.44||(s.setPiece&&change)||s.kickoffTaker;
      if(fresh){booked=s.cards?.length||0;latest=null;age=0}
      if((s.cards?.length||0)>booked){
        latest=s.cards.at(-1);booked=s.cards.length;cardAge=0;
      }else cardAge+=dt;
      if(latest&&cardAge>(latest.kind==='secondYellow'?1.45:1.09))latest=null;
      const event=s.setPiece||s.advantage||(s.phase==='goal'?'goal':null);
      age=event!==decision?0:age+dt;decision=event;
      const rise=reduced?1:clamp((latest?cardAge:age)/.16,0,1);
      target(ref,s,latest);
      if(reset&&s.setPiece)atWhistle(ref,s);
      else if(reset)place(ref,ref.tx,ref.ty);
      else if(!s.setPiece)steer(ref,s,dt);
      else ref.speed=ref.vx=ref.vy=0;
      turn(ref,s.ball,dt,reset);
      mainSignal(ref,s,latest,cardAge,rise);
      for(let i=1;i<3;i++){
        const p=actors[i];
        line(p,s,dt,reset);turn(p,s.ball,dt,reset);flagSignal(p,s,age,rise);
      }
      previous=s.ball;motion=now;clock=time;piece=s.setPiece;half=s.half;phase=s.phase;
      return actors;
    }
    return {sample};
  }
  // Suppress a foreground silhouette before it can mask the ball or
  // the controlled player. Projection uses the same lens as the game.
  function visible(p,s,pt,height){
    const q=pt(p),h=q.k*g.height;
    if(q.d<.2||h>height*.4||q.x< -h||q.x>1000+h||q.y<0||q.y>height+h*1.8)return;
    const z=(s.ball.z||0)+(s.radius??g.ball),raised=pt.atHeight?.(s.ball,z);
    const b=raised||pt(s.ball),dy=q.y-b.y+(raised?0:z*b.k);
    if(Math.abs(q.x-b.x)<h*.32+6&&dy>-.18*h&&dy<1.22*h)return;
    if(s.user){
      const a=pt(s.user),gap=g.height*(a.k+q.k);
      if(Math.abs(q.x-a.x)<.22*gap&&Math.abs(q.y-a.y)<.48*gap)return;
    }
    return q;
  }
  // The same hand and pole directions are used by the flat and depth views.
  function prop(c,p,fist){
    const arm=p.arms[1];
    if(arm.card){
      c.fillStyle='#141a26';c.fillRect(fist.x-3.7,fist.y-8,7.4,9.5);
      c.fillStyle=arm.card==='red'?'#ff253b':'#fff029';
      c.fillRect(fist.x-3,fist.y-7.6,6,8.3);return;
    }
    if(!arm.flag)return;
    const {x,h}=p.pole,dir=x<0?-1:1;
    c.save();c.translate(fist.x,fist.y);c.transform(x,-h,h*dir,x*dir,0,0);
    c.fillStyle='#182230';c.fillRect(-1,-.84,23,1.68);
    c.fillStyle='#e7e8e2';c.fillRect(2,-.42,19,.84);
    c.fillStyle='#ff641b';c.fillRect(7,0,14,13);
    c.fillStyle='#ffef2c';c.fillRect(7,0,7,6.5);c.fillRect(14,6.5,7,6.5);
    c.restore();
  }
  return {create,visible,prop,kit};
})();
