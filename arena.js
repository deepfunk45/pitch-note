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
    window.drawStadium(ctx,true);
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
  const mint='#6bffdc',sky='#82e4ff';
  function direction(c,p,input,scale,dash){
    const angle=Math.atan2(input.y,input.x);
    // Offset toward the shoulders when heading upfield, clear of the player.
    const lift=Math.max(0,-Math.sin(angle));
    c.save();
    c.translate(p.x,p.y-5*scale);
    c.rotate(angle);
    const reach=(dash?79:61)*scale+lift*lift*55*scale;
    // Along the touchlines keep the chevron in view.
    const xLimit=(Math.cos(angle)>0?W-p.x-15:p.x-15)/Math.abs(Math.cos(angle));
    const yLimit=(Math.sin(angle)>0?H-p.y-10:p.y-20)/Math.abs(Math.sin(angle));
    c.translate(Math.min(reach,xLimit,yLimit),0);
    c.scale(scale,scale);
    c.beginPath();c.moveTo(-10,-13);c.lineTo(8,0);c.lineTo(-10,13);
    if(dash){c.moveTo(-23,-13);c.lineTo(-5,0);c.lineTo(-23,13)}
    stroke(c,'#03213eb0',10);
    stroke(c,dash?gold:white,5.7);
    c.restore();
  }
  function turf(c,p,t){
    if(p.speed<.35||!t)return;
    c.save();
    c.translate(p.x,p.y-11);c.rotate(Math.atan2(p.dy,p.dx));
    for(const sign of [-1,1]){
      const tail=72+sign*12*Math.sin(t*22);
      c.beginPath();c.moveTo(-13,sign*11);c.lineTo(-tail,sign*15);
      c.lineTo(-25,sign*17);c.closePath();
      c.fillStyle='#fff7b291';c.fill();
    }
    for(let i=0;i<8;i++){
      const phase=(t*3.6+i*.37)%1;
      const y=(i%2?1:-1)*(8+phase*(9+i));
      c.globalAlpha=1-phase;
      c.fillStyle=i%3?'#bdec70':'#247838';
      c.fillRect(-21-58*phase,y,8,4);
    }
    c.restore();
  }
  function receiver(c,p,scale,color){
    const r=32*scale;
    ellipse(c,p.x,p.y,r,r*.48,'#0c688488');
    ellipse(c,p.x,p.y,r,r*.48,dark,9);
    ellipse(c,p.x,p.y,r,r*.48,color,5.5);
    for(const sign of [-1,1]){
      c.beginPath();
      c.moveTo(p.x+sign*(r+17),p.y-8);
      c.lineTo(p.x+sign*(r+9),p.y);
      c.lineTo(p.x+sign*(r+17),p.y+8);
      stroke(c,dark,8);stroke(c,color,4.4);
    }
  }
  function guide(c,origin,target,color,t,through){
    if(!target)return;
    c.save();
    c.beginPath();c.moveTo(origin.x,origin.y);c.lineTo(target.x,target.y);
    c.setLineDash([13,13]);c.lineDashOffset=-t*42;
    stroke(c,'#00213a95',9);stroke(c,color,4.6);
    c.setLineDash([]);
    if(through){
      ellipse(c,target.x,target.y,17,12,dark,8);
      ellipse(c,target.x,target.y,17,12,color,4.6);
      ellipse(c,target.x,target.y,6,4.5,white);
    }
    c.restore();
  }
  function gauge(c,p,charge,scale){
    const width=106*scale;
    const y=Math.max(8,p.y-119*scale);
    const x=Math.max(10,Math.min(W-width-10,p.x-width/2));
    const power=Math.max(0,Math.min(1,charge.power));
    c.save();c.translate(x,y);
    c.beginPath();
    if(c.roundRect)c.roundRect(-5,-5,width+10,24,7);
    else c.rect(-5,-5,width+10,24);
    c.fillStyle='#031732f7';c.fill();stroke(c,'#ffffffc9',2);
    const colors=['#7deeff',mint,'#aff95e',gold,'#ffa83c'];
    const unit=width/colors.length;
    for(let i=0;i<colors.length;i++){
      c.fillStyle='#415778';c.fillRect(i*unit,0,unit-2,14);
      c.fillStyle=colors[i];
      c.fillRect(i*unit,0,(unit-2)*Math.max(0,Math.min(1,power*colors.length-i)),14);
    }
    c.fillStyle=white;c.fillRect(width*power-2,-1,4,16);
    c.restore();
  }
  function goals(c,pulse,aim,s){
    const targets=aim?[aim]:[-1,1].map(side=>window.Soccer.corner(s,side));
    for(const y of new Set(targets)){
      const x=950;
      ellipse(c,x,y,19+pulse*3,19+pulse*3,'#acf5754a');
      ellipse(c,x,y,15,15,'#0c4261e6');
      ellipse(c,x,y,15,15,aim?gold:white,aim?5:2.8);
      ellipse(c,x,y,6.8,6.8,aim?gold:'#99ff90');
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
  function trace(c,trail,ball,alpha,shot){
    const n=trail.length;
    if(!n||alpha<=0)return;
    c.save();
    for(let i=1;i<=n;i++){
      const a=trail[i-1],b=trail[i]||ball,k=i/n;
      c.globalAlpha=.62*k*k*alpha;
      c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);
      stroke(c,shot?'#ffd548':'#c8faff',k*(shot?18:12));
      stroke(c,white,k*5);
    }
    c.restore();
  }
  // Only the receiver will gain possession. Converging arcs follow that
  // player during a pass, including a through ball into space.
  function receiving(c,flight,ball,scale){
    const p=flight.receiver;
    if(!p)return;
    const toGo=Math.hypot(ball.x-flight.x,ball.y-flight.y);
    const r=(31+Math.min(1,toGo/240)*9)*scale;
    c.save();
    ellipse(c,p.x,p.y,r,r*.47,'#0b456759');
    c.beginPath();
    for(const a of [0,Math.PI]){
      c.moveTo(p.x+r*Math.cos(a-1.25),p.y+r*.47*Math.sin(a-1.25));
      c.ellipse(p.x,p.y,r,r*.47,0,a-1.25,a+1.25);
    }
    stroke(c,'#092b58',8);stroke(c,flight.through?mint:sky,4.8);
    c.restore();
  }
  function strike(c,f,time){
    // A short spray from the contact point marks the actual release frame.
    if(!f?.origin||!time||f.elapsed>.16)return;
    const shot=f.kind!=='pass',r=f.elapsed/.16;
    c.save();
    c.translate(f.origin.x,f.origin.y);
    c.rotate(Math.atan2(f.y-f.origin.y,f.x-f.origin.x));
    c.globalAlpha=.85*(1-r);
    for(const side of [-1,1]){
      for(const i of [0,1,2]){
        const x=(i-1)*(9+18*r),y=side*(15+12*r+i*4);
        c.beginPath();c.moveTo(x,y);c.lineTo(x+(i-1)*8,y+side*(shot?14:7));
        stroke(c,i===1?white:shot?gold:sky,shot?4:3);
      }
    }
    c.restore();
  }
  function pose(s,p,t,age){
    if(p.gk){
      const active=s.flight&&s.flight.kind!=='pass';
      const ahead=Math.hypot(s.ball.x-p.x,s.ball.y-p.y);
      const near=Math.max(0,Math.min(1,(190-ahead)/145));
      const windup=s.charge?.kind==='shoot' ? .25 : 0;
      const ready=s.end?0:Math.min(1,near+windup+(active ? .35 : 0));
      const shade=active?Math.max(-1,Math.min(1,((s.flight.aim??p.y)-p.y)/50)):0;
      const shuffle=!s.end&&Math.abs(p.y-p.oy)>.015;
      return {ready,shade,age,shuffle};
    }
    const free=p===s.owner&&!s.end&&!s.flight;
    const load=free&&s.charge ? .19+.81*s.charge.power : 0;
    const trap=free&&t&&s.flash>0?Math.min(1,s.flash*3.7):0;
    return {load,trap};
  }
  // Show where the entire ball crossed; the ball itself stays exactly on its
  // final simulation coordinates. The mesh takes up the impact behind it.
  function ripple(c,ball,defense,age,layer,resolution){
    if(age>.72)return;
    c.save();
    if(defense){c.translate(W,0);c.scale(-1,1)}
    const y=ball.y,r=resolution;
    const a=Math.min(1,age/.72),wave=Math.abs(Math.sin(Math.PI*3*a))*Math.exp(-3.5*a);
    // Deform the cached mesh in short strips instead of painting a second
    // grid over the first. The posts and goal line stay pinned to the turf.
    for(let v=250;v<438;v+=4){
      const pull=Math.max(0,1-((v-y)/54)**2)*wave;
      if(!pull)continue;
      c.drawImage(layer,932*r,v*r,51*r,4*r,932,v,51+pull*19,4);
    }
    c.globalAlpha=1-a;
    const flash=c.createRadialGradient(941,y,2,941,y,54);
    flash.addColorStop(0,'#f9f85090');flash.addColorStop(1,'#fbffe000');
    c.fillStyle=flash;c.fillRect(915,250,78,188);
    c.restore();
  }
  // The sprites extend up the pitch beyond their actual ground positions.
  // A short mark under the boots makes the depth of a close pass legible.
  function footprint(c,p,ball){
    const proximity=Math.min(1,(115-Math.hypot(ball.x-p.x,ball.y-p.y))/57);
    if(proximity<=0)return;
    c.save();c.globalAlpha=proximity;
    const r=p.reach;
    if(p.gk){
      // Same ground-level reach shown in the post-shot review.
      ellipse(c,p.x,p.y,r,r,'#ffdd5c28');
      ellipse(c,p.x,p.y,r-1,r-1,'#ffdd5ccb',2);
      c.restore();return;
    }
    ellipse(c,p.x,p.y,r,r*.41,'#21160666');
    c.beginPath();
    c.ellipse(p.x,p.y,r,r*.41,0,-.32,Math.PI+.32);
    stroke(c,'#341b16ab',6);
    stroke(c,'#ffab65',3.3);
    c.restore();
  }
  function impact(c,hit,age){
    const {x,y,kind}=hit;
    const color=kind==='won'?mint:kind==='post'?white:'#ffc060';
    c.save();c.translate(x,y);
    // Leave the exact point visible, including for reduced motion, after
    // a few blades of grass have settled. No looping flash on a stopped play.
    const t=Math.min(1,Math.max(0,age/.28)),r=20+3*(1-t);
    ellipse(c,0,0,r,r,'#08203ac9',6);
    ellipse(c,0,0,r,r,color,3.4);
    if(t<1){
      for(let i=0;i<8;i++){
        const a=i*tau/8+.24,travel=26+t*(22+5*(i%3));
        c.globalAlpha=1-t*t;
        const xx=Math.cos(a)*travel,yy=Math.sin(a)*travel*.85-36*t*(1-t);
        c.beginPath();c.moveTo(xx,yy);
        c.lineTo(xx+Math.cos(a)*(12-7*t),yy+Math.sin(a)*(12-7*t));
        stroke(c,i%2?color:white,4.6);
      }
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
      c.save();
      if(defense){c.translate(W,0);c.scale(-1,1)}
      window.drawStadium.corners?.(c,t);
      c.restore();
      const pulse=.5+.5*Math.cos(t*5);
      const scale=(kid?1.24:1.13);
      const b=s.ball;
      if(b.x!==lastX||b.y!==lastY){lastX=b.x;lastY=b.y;moved=t}
      if(s.type===7&&!s.passes.length)boundary(c,s.reds[1].x);
      const control=!s.flight&&!s.end;
      const stick=control&&Math.hypot(s.input.x,s.input.y)>.18;
      const charge=control?s.charge:null;
      const shot=charge?.kind==='shoot';
      const through=charge?.kind==='through';
      const color=through?mint:sky;
      const selected=control&&!defense&&!shot&&(charge||stick&&s.user===s.owner)?window.Soccer.choose(s):null;
      if(t){
        trace(c,s.trail,b,Math.max(0,1-(t-moved)*3.5),s.flight&&s.flight.kind!=='pass');
        strike(c,s.flight,t);
        if(s.end?.goal||s.end?.kind==='lost')ripple(c,b,defense,celebrationAge,layer,resolution);
      }
      if(!charge)destination(c,s.user,s.target,pulse);
      if(control&&s.dash)turf(c,s.user,t);
      if(defense&&(kid||s.rank<2)&&!s.keeperMode&&s.duel.phase==='touch'&&!s.flight&&!s.end){
        ellipse(c,b.x,b.y,23+pulse*4,23+pulse*4,'#ffeb45',4);
      }
      if(control&&!defense){
        const aim=shot?window.Soccer.stickAim(s,charge.aimY??s.input.y):0;
        const origin=s.ball;
        if(shot)guide(c,origin,{x:915,y:aim},gold,t,false);
        if(s.owner===s.user&&(!charge||shot))goals(c,pulse,aim,s);
        if(selected&&charge){
          const target=window.Soccer.passTarget(s,selected,through,charge.power);
          guide(c,origin,target,color,t,through||s.user!==s.owner);
        }
      }
      if(stick&&!charge)direction(c,s.user,s.input,scale,s.dash);
      const passing=s.flight?.kind==='pass'&&s.flight.receiver;
      if(!s.end){
        // A thin white ring is a viable receiver; the yellow one is you.
        if(!s.flight && s.owner===s.user){
          for(const p of s.blues)if(p!==s.user&&!p.gk){
            if(p===selected){receiver(c,p,scale,color);continue}
            ellipse(c,p.x,p.y,27*scale,12*scale,'#1254d748');
            ellipse(c,p.x,p.y,27*scale,12*scale,'#eafaffda',3.4);
          }
        }
        if(passing)receiving(c,s.flight,b,scale);
        else ring(c,s.user,pulse,scale);
        if(s.flash>0){
          c.save();c.globalAlpha=Math.min(1,s.flash*2.5);
          const r=scale*(33+72*(.4-s.flash));
          ellipse(c,s.user.x,s.user.y,r,r*.5,'#bdffff',4);
          c.restore();
        }
      }
      const players=s.players.slice().sort((a,b)=>a.y-b.y);
      const hit=s.end&&s.contact;
      if(!s.end){
        if(defense)footprint(c,s.gk,b);
        else for(const p of s.reds)footprint(c,p,b);
      }
      for(const p of players){
        if(p===hit?.player)continue;
        // Fade an out-of-reach foreground sprite if the ball rolls behind
        // its head. The ball and its ground shadow stay fully visible.
        if(p!==s.owner&&p.y>b.y+29){
          const edge=Math.max(Math.abs(b.x-p.x)-17*scale,p.y-b.y-71*scale,44-(p.y-b.y),0);
          if(edge<15)c.globalAlpha=.58+.42*edge/15;
        }
        window.drawFootballer(c,p,t,scale,null,pose(s,p,t,celebrationAge));
        c.globalAlpha=1;
      }
      // Keep the boot or glove visible in a crowded challenge.
      if(hit){
        impact(c,hit,t?celebrationAge:1);
        if(hit.player)window.drawFootballer(c,hit.player,t,scale,hit,{age:celebrationAge});
      }
      if(!s.end)pointer(c,passing||s.user,pulse,scale);
      ellipse(c,b.x+1,b.y+8,15,9,'#002a3a75');
      window.drawMatchBall(c,b.x,b.y,b.angle,s.radius);
      if(charge)gauge(c,s.user,charge,scale);
      if(t&&s.end?.win)cheer(c,celebrationAge);
      c.restore();
    };
  };
})();
