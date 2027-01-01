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
  function aerialGuide(c,pt,b,cue,t){
    // Sample in world space before projecting. Vertical speed changes with
    // gravity while the horizontal component slows a little in the air.
    const g=window.PitchScale,shot=cue.kind==='shoot';
    const high=shot&&cue.goalZ+2*g.ball>=g.goalHeight;
    const color=shot?(high?coral:yellow):sky;
    let end;
    c.save();
    c.beginPath();
    for(let i=0;i<=32;i++){
      const point=window.BallPhysics.sample(b,cue,cue.duration*i/32);
      const q=pt(point),y=q.y-(point.z+g.ball)*q.k;
      if(i===0)c.moveTo(q.x,y);else c.lineTo(q.x,y);
      if(i===32)end={x:q.x,y};
    }
    c.setLineDash([9,11]);c.lineDashOffset=-t*28;
    c.strokeStyle=ink;c.lineWidth=6;c.stroke();
    c.strokeStyle=color;c.lineWidth=3;c.stroke();
    c.restore();
    if(shot){
      ellipse(c,end,7,7,ink,5);ellipse(c,end,7,7,color,3);
    }else landing(c,pt(cue));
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
  function power(c,p,val,height){
    const x=clamp(p.x-47,8,898),y=clamp(p.y-119*p.k-12,8,height-40);
    c.fillStyle='#05182ad9';c.fillRect(x-3,y-3,100,15);
    const gradient=c.createLinearGradient(x,y,x+94,y);
    for(const [at,col] of [[0,'#70ffd6'],[.6,'#fff599'],[1,'#ff8052']])gradient.addColorStop(at,col);
    c.fillStyle=gradient;c.fillRect(x,y,94*clamp(val,0,1),9);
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
    const ripple=scored&&!reduced?(s.net?.ripple||0):0;
    function point(y,d,z){
      const pushed=d*ripple*Math.max(0,1-Math.abs(y-s.ball.y)/24);
      const p=pt({x:x+dir*(d*g.netDepth+pushed),y});
      return {x:p.x,y:p.y-z*height*p.k};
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
    for(let i=0;i<=count;i++){
      const y=top+(bottom-top)*i/count;
      const ridge=point(y,.78,1);
      edge(point(y,0,1),ridge);
      edge(ridge,point(y,1,0));
    }
    for(let j=0;j<=count/4;j++){
      const z=j*4/count;
      edge(point(top,.78*z,1),point(bottom,.78*z,1));
      edge(point(top,1-.22*z,z),point(bottom,1-.22*z,z));
      for(const y of [top,bottom]){
        edge(point(y,z,0),point(y,.78*z,1));
        edge(point(y,0,z),point(y,1-.22*z,z));
      }
    }
    stroke('#f5faff92',Math.max(.56,a.k*.23));
    c.beginPath();edge(l,u);edge(u,v);edge(v,r);
    stroke('#18314bc9',Math.max(2.4,2*g.postR*a.k+1.5));
    stroke('#fff',Math.max(1.35,2*g.postR*a.k));
    c.restore();
  }
  window.makeFiveField=(canvas,kid)=>{
    const cam=window.Broadcast.create(canvas,kid,true),pt=cam.pt;
    function draw(s,t,reduceMotion){
      const b=s.ball,p=s.user,aim=s.aim,hint=s.hint,f=s.flight;
      const receiver=aim?.receiver||f?.receiver||hint?.receiver;
      const penalty=s.setPiece?.kind==='penalty';
      const live=['play','ready','restart'].includes(s.phase);
      const c=cam.begin(s,t,reduceMotion,s.phase==='goal'?s.phaseTime:-1);
      if(reduceMotion)t=0;
      if(s.eleven){
        goal(c,pt,s,0,reduceMotion,cam.lens.height);goal(c,pt,s,1,reduceMotion,cam.lens.height);
      }
      if(live){
        const cue=aim||hint;
        if(s.eleven&&s.setPiece)deadBall(c,pt,s.setPiece);
        if(f?.loft&&!f.bounces&&f.kind==='pass')landing(c,pt(f));
        if(s.eleven&&cue?.duration&&(cue.kind==='loft'||cue.kind==='shoot'))aerialGuide(c,pt,b,cue,t);
        else if(cue)guide(c,pt(b),pt(!aim&&hint.receiver||cue),cue.kind==='shoot'?yellow:mint,t,!!aim&&cue.kind!=='pass');
        else if(s.target&&p)guide(c,pt(p),pt(s.target),'#fff',t,true);
        if(s.owner?.team===0&&s.setPiece?.kind!=='throwIn'&&s.setPiece?.kind!=='kickIn'&&(s.level===0||aim?.kind==='shoot'||s.setPiece?.team===0)){
          const g=window.PitchScale;
          for(const y of s.eleven?[g.mid-g.corner,g.mid+g.corner]:[293,395]){
            const spot=pt({x:s.eleven?g.right+g.netDepth/2:950,y});
            const r=s.eleven?clamp(3.4*spot.k,6,10):12;
            ellipse(c,spot,r,r,ink,s.eleven?4:6);
            ellipse(c,spot,r,r,yellow,s.eleven?2:3);
          }
        }
        for(const q of s.players){
          const a=pt(q),k=a.k*cam.lens.bodyScale,r=Math.max(s.eleven?8:0,(q===p?23:21)*k);
          if(q===p||(!q.team&&q===receiver)){
            ellipse(c,a,r,r*.44,ink,s.eleven?4:6);
            const tackle=s.eleven&&q===p&&q.tackle>0;
            ellipse(c,a,r,r*.44,tackle?coral:q===p?yellow:mint,tackle?4:s.eleven?2:3);
          }else if(!s.eleven&&s.level===0&&!q.team&&!q.gk&&s.owner?.team===0){
            ellipse(c,a,r,r*.45,'#ffffffb8',2);
          }
        }
      }
      cam.players(s,t,p,live,q=>{
        const shot=q.gk&&f?.kind==='shot'&&f.from.team!==q.team;
        const ready=shot||q.gk&&penalty&&s.setPiece.team!==q.team;
        // Time the weight shift to the ball, including the descent of a lob.
        let receive,watch;
        if(!q.gk&&f?.kind==='pass'&&q===f.receiver){
          const gap=Math.hypot(b.x-q.x,b.y-q.y)-q.reach-s.radius;
          const eta=gap/Math.max(1,Math.hypot(f.vx,f.vy));
          const left=f.loft?Math.max(eta,f.duration-f.elapsed-.12):eta;
          receive=clamp(1-left/.42,0,1);
          watch=Math.atan2(b.y-q.y,b.x-q.x);
        }
        return {receive,watch,load:q===p&&aim?.power||0,trap:q.trap||0,age:q.saveAge||0,
          ready:ready?1:q.gk?.28:0,shuffle:q.gk&&q.speed>.1,dive:q.dive||0,
          shade:shot?clamp((f.y-q.y)/(s.eleven?window.PitchScale.halfGoal:65),-1,1):0};
      });
      if(live&&aim&&p){
        const pos=pt(p);
        if(s.eleven)pos.k=(76*pos.k*cam.lens.bodyScale+47)/119;
        power(c,pos,aim.power||0,cam.lens.height);
      }
      c.setTransform(1,0,0,1,0,0);
    }
    draw.lens=cam.lens;draw.resize=cam.resize;return draw;
  };
})();
