// Canvas match view. The controller owns input, simulation and the frame loop.
(() => {
  'use strict';
  const W=1000, H=640, tau=Math.PI*2;
  const gold='#ffe637', dark='#052650', white='#fff';
  let stadium;
  function scenery(canvas,resolution){
    if(stadium?.width===W*resolution)return stadium;
    const layer=(canvas.ownerDocument||document).createElement('canvas');
    layer.width=W*resolution;layer.height=H*resolution;
    const ctx=layer.getContext('2d',{alpha:false});
    ctx.scale(resolution,resolution);
    window.drawStadium(ctx);
    stadium=layer;
    return layer;
  }
  function ellipse(c,x,y,w,h,color,width=0){
    c.beginPath();c.ellipse(x,y,w,h,0,0,tau);
    if(width){c.lineWidth=width;c.strokeStyle=color;c.stroke()}
    else {c.fillStyle=color;c.fill()}
  }
  function stroke(c,color,width){
    c.lineWidth=width;c.strokeStyle=color;c.stroke();
  }
  function ring(c,p,pulse,scale){
    const r=31*scale+pulse*2;
    ellipse(c,p.x,p.y+1,r+2,(r+2)*.45,'#1e333381');
    ellipse(c,p.x,p.y,r,r*.45,dark,8);
    ellipse(c,p.x,p.y,r,r*.45,gold,5.3);
    ellipse(c,p.x,p.y,r-4,r*.45-3,'#ffdc4139');
  }
  function pointer(c,p,pulse,scale){
    c.save();
    // Sweep around to the left shoulder near the far touchline, so the
    // marker stays legible even when the player's hair overlaps the stands.
    const turn=Math.max(0,Math.min(1,(82+98*scale-p.y)/66));
    const angle=turn*Math.PI/2,offset=(24+3*pulse+6*Math.sin(turn*Math.PI))*scale;
    c.translate(p.x-offset*Math.sin(angle),p.y-(53-17*turn)*scale-offset*Math.cos(angle));
    c.rotate(-angle);
    c.scale(scale,scale);
    c.beginPath();c.moveTo(-12,-20);c.lineTo(12,-20);c.lineTo(0,-1);c.closePath();
    stroke(c,dark,6);
    c.fillStyle=gold;c.fill();stroke(c,white,1.8);
    c.restore();
  }
  function destination(c,p,spot,pulse){
    if(!spot)return;
    c.save();
    c.beginPath();c.moveTo(p.x,p.y);c.lineTo(spot.x,spot.y);
    c.setLineDash([1,14]);stroke(c,'#f2fffddd',5);c.setLineDash([]);
    const r=17+pulse*3;
    ellipse(c,spot.x,spot.y,r,r*.73,'#011f5066');
    ellipse(c,spot.x,spot.y,r,r*.73,white,3);
    ellipse(c,spot.x,spot.y,6,5,'#7bffbd');
    c.restore();
  }
  function goals(c,pulse){
    for(const y of [270,418]){
      const x=950;
      ellipse(c,x,y,19+pulse*3,19+pulse*3,'#acf5754a');
      ellipse(c,x,y,15,15,'#0c4261e6');
      ellipse(c,x,y,15,15,white,2.8);
      ellipse(c,x,y,6.8,6.8,'#99ff90');
      c.beginPath();
      c.moveTo(x-21,y);c.lineTo(x-12,y);c.moveTo(x+12,y);c.lineTo(x+21,y);
      c.moveTo(x,y-21);c.lineTo(x,y-12);c.moveTo(x,y+12);c.lineTo(x,y+21);
      stroke(c,white,3.2);
    }
  }
  function boundary(c,x){
    c.save();
    const shade=c.createLinearGradient(x,0,915,0);
    shade.addColorStop(0,'#ffa11646');shade.addColorStop(1,'#f9750b1f');
    c.fillStyle=shade;c.fillRect(x,82,915-x,524);
    c.beginPath();c.moveTo(x,82);c.lineTo(x,606);
    c.setLineDash([13,12]);stroke(c,'#45360988',8);stroke(c,'#fff44a',4.8);
    c.restore();
  }
  function trace(c,trail,alpha,shot){
    const n=trail.length;
    if(n<2||alpha<=0)return;
    c.save();
    for(let i=1;i<n;i++){
      const a=trail[i-1],b=trail[i],k=i/n;
      c.globalAlpha=.68*k*k*alpha;
      c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);
      stroke(c,shot?'#ffd548':'#c8faff',k*(shot?18:12));
      stroke(c,white,k*5);
    }
    c.restore();
  }
  // A deterministic burst on both sidelines, with no stored simulation state.
  const confetti=Array.from({length:108},(_,i)=>({
    sign:i%2===0?1:-1,delay:i%11*.032,speed:170+(i*233)%520,
    up:460+(i*37)%540,spin:4+(i*3)%11,
    tint:[gold,'#93ffd3',white,'#ff495d','#67d7ff'][i%5]
  }));
  function cheer(c,age){
    if(age>3)return;
    for(const f of confetti){
      const time=age-f.delay;
      if(time<0)continue;
      const x=f.sign>0?f.speed*time:W-f.speed*time;
      const y=510-f.up*time+445*time*time;
      if(y>H+20||x<0||x>W)continue;
      c.save();c.translate(x,y);c.rotate(f.spin*time);
      c.fillStyle=f.tint;c.fillRect(-4,-7,8,14*Math.cos(time*f.spin*1.5));c.restore();
    }
  }
  window.makeArena=function makeArena(canvas,kid){
    const resolution=canvas.clientWidth>0&&canvas.clientWidth<560?1:1.5;
    canvas.width=W*resolution;canvas.height=H*resolution;
    const c=canvas.getContext('2d',{alpha:false});
    const layer=scenery(canvas,resolution);
    let lastX,lastY,moved=-1;
    c.lineJoin='round';c.lineCap='round';
    return (s,t,celebrationAge=0)=>{
      c.save();
      c.setTransform(1,0,0,1,0,0);
      const defense=s.type===8;
      if(defense){
        c.save();c.translate(canvas.width,0);c.scale(-1,1);
        c.drawImage(layer,0,0);c.restore();
        const h=72*resolution;
        c.drawImage(layer,0,0,canvas.width,h,0,0,canvas.width,h);
      }else c.drawImage(layer,0,0);
      c.scale(resolution,resolution);
      const pulse=.5+.5*Math.cos(t*5);
      const scale=(kid?1.24:1.13);
      const b=s.ball;
      if(b.x!==lastX||b.y!==lastY){lastX=b.x;lastY=b.y;moved=t}
      if(s.type===7&&!s.passes.length)boundary(c,s.reds[1].x);
      if(!defense&&!s.end&&!s.flight&&s.owner===s.user)goals(c,pulse);
      trace(c,s.trail,Math.max(0,1-(t-moved)*3.5),s.flight?.kind==='shot');
      destination(c,s.user,s.target,pulse);
      if(!s.end){
        // A thin white ring is a viable receiver; the yellow one is you.
        if(!s.flight && s.owner===s.user){
          for(const p of s.blues)if(p!==s.user&&!p.gk){
            ellipse(c,p.x,p.y,27*scale,12*scale,'#1254d748');
            ellipse(c,p.x,p.y,27*scale,12*scale,'#eafaffda',3.4);
          }
        }
        ring(c,s.user,pulse,scale);
        if(s.flash>0){
          c.save();c.globalAlpha=Math.min(1,s.flash*2.5);
          const r=scale*(33+72*(.4-s.flash));
          ellipse(c,s.user.x,s.user.y,r,r*.5,'#bdffff',4);
          c.restore();
        }
      }
      const players=s.players.slice().sort((a,b)=>a.y-b.y);
      for(const p of players)window.drawFootballer(c,p,t,scale);
      if(!s.end)pointer(c,s.user,pulse,scale);
      ellipse(c,b.x+1,b.y+8,15,9,'#002a3a75');
      window.drawMatchBall(c,b.x,b.y,b.angle,kid?15.5:14.5);
      if(s.end?.win)cheer(c,celebrationAge);
      c.restore();
    };
  };
})();
