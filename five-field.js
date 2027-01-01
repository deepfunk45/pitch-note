// Match graphics. All marks are placed on the projected pitch.
(()=>{
  'use strict';
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const yellow='#fff26e',mint='#9bffe4',ink='#041b2e9c';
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
  function power(c,p,val){
    const x=clamp(p.x-47,8,898),y=clamp(p.y-119*p.k-12,8,600);
    c.fillStyle='#05182ad9';c.fillRect(x-3,y-3,100,15);
    const gradient=c.createLinearGradient(x,y,x+94,y);
    for(const [at,col] of [[0,'#70ffd6'],[.6,'#fff599'],[1,'#ff8052']])gradient.addColorStop(at,col);
    c.fillStyle=gradient;c.fillRect(x,y,94*clamp(val,0,1),9);
  }
  window.makeFiveField=(canvas,kid)=>{
    const cam=window.Broadcast.create(canvas,kid,true),pt=cam.pt;
    return function draw(s,t,reduceMotion){
      const b=s.ball,p=s.user,aim=s.aim,hint=s.hint,f=s.flight;
      const receiver=aim?.receiver||f?.receiver||hint?.receiver;
      const live=['play','ready','restart'].includes(s.phase);
      if(reduceMotion)t=0;
      const c=cam.begin(s,t,reduceMotion,s.phase==='goal'?s.phaseTime:-1);
      if(live){
        const cue=aim||hint;
        if(cue)guide(c,pt(b),pt(!aim&&hint.receiver||cue),cue.kind==='shoot'?yellow:mint,t,!!aim&&cue.kind!=='pass');
        else if(s.target&&p)guide(c,pt(p),pt(s.target),'#fff',t,true);
        if(s.owner?.team===0&&(s.level===0||aim?.kind==='shoot')){
          for(const y of [293,395]){
            const spot=pt({x:950,y});
            ellipse(c,spot,12,12,ink,6);
            ellipse(c,spot,12,12,yellow,3);
          }
        }
        for(const q of s.players){
          const a=pt(q),k=a.k*cam.lens.bodyScale,r=(q===p?23:21)*k;
          if(q===p||(!q.team&&q===receiver)){
            ellipse(c,a,r,r*.44,ink,6);
            ellipse(c,a,r,r*.44,q===p?yellow:mint,3);
          }else if(s.level===0&&!q.team&&!q.gk&&s.owner?.team===0){
            ellipse(c,a,r,r*.45,'#ffffffb8',2);
          }
        }
      }
      cam.players(s,t,p,live,q=>{
        const ready=q.gk&&f?.kind==='shot'&&f.from.team!==q.team;
        return {load:q===p&&aim?.power||0,trap:q.trap||0,age:q.saveAge||0,
          ready:ready?1:q.gk?.28:0,shuffle:q.gk&&q.speed>.1,dive:q.dive||0,
          shade:ready?clamp((f.y-q.y)/65,-1,1):0};
      });
      if(live&&aim&&p)power(c,pt(p),aim.power||0);
      c.setTransform(1,0,0,1,0,0);
    };
  };
})();
