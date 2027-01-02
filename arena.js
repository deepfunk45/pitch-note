// Canvas match view. The controller owns input, simulation and the frame loop.
(() => {
  'use strict';
  const W=1000,tau=Math.PI*2;
  const gold='#ffe637', dark='#052650', white='#fff';
  function ellipse(c,x,y,w,h,color,width=0){
    c.beginPath();c.ellipse(x,y,w,h,0,0,tau);
    if(width){c.lineWidth=width;c.strokeStyle=color;c.stroke()}
    else {c.fillStyle=color;c.fill()}
  }
  function stroke(c,color,width){
    c.lineWidth=width;c.strokeStyle=color;c.stroke();
  }
  function ring(c,p,pulse,scale){
    const r=22*scale+pulse;
    ellipse(c,p.x,p.y+1,r+2,(r+2)*.45,'#1e333381');
    ellipse(c,p.x,p.y,r,r*.45,'#001d3080',6);
    ellipse(c,p.x,p.y,r,r*.45,gold,3.3);
    ellipse(c,p.x,p.y,Math.max(1,r-4),Math.max(1,r*.45-3),'#ffdc4139');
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
  function direction(c,p,input,scale,dash,height){
    const angle=Math.atan2(input.y,input.x);
    // Offset toward the shoulders when heading upfield, clear of the player.
    const lift=Math.max(0,-Math.sin(angle));
    c.save();
    c.translate(p.x,p.y-5*scale);
    c.rotate(angle);
    const reach=(dash?79:61)*scale+lift*lift*55*scale;
    // Along the touchlines keep the chevron in view.
    const xLimit=(Math.cos(angle)>0?W-p.x-15:p.x-15)/Math.abs(Math.cos(angle));
    const yLimit=(Math.sin(angle)>0?height-p.y-10:p.y-20)/Math.abs(Math.sin(angle));
    c.translate(Math.min(reach,xLimit,yLimit),0);
    c.scale(scale,scale);
    c.beginPath();c.moveTo(-10,-13);c.lineTo(8,0);c.lineTo(-10,13);
    if(dash){c.moveTo(-23,-13);c.lineTo(-5,0);c.lineTo(-23,13)}
    stroke(c,'#03213eb0',10);
    stroke(c,dash?gold:white,5.7);
    c.restore();
  }
  function receiver(c,p,scale,color){
    const r=23*scale;
    ellipse(c,p.x,p.y,r,r*.48,'#0c688488');
    ellipse(c,p.x,p.y,r,r*.48,dark,6);
    ellipse(c,p.x,p.y,r,r*.48,color,3.5);
    for(const sign of [-1,1]){
      c.beginPath();
      c.moveTo(p.x+sign*(r+17),p.y-8);
      c.lineTo(p.x+sign*(r+9),p.y);
      c.lineTo(p.x+sign*(r+17),p.y+8);
      stroke(c,'#001d3080',6);stroke(c,color,4.4);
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
      ellipse(c,target.x,target.y,17,12,'#001d3080',6);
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
  function goals(c,pulse,aim,s,pt){
    const S=window.Soccer;
    if(!aim){
      // Show the available span on the net until the player starts aiming.
      const a=pt({x:950,y:S.corner(s,-1)}),b=pt({x:950,y:S.corner(s,1)});
      c.save();c.lineCap='round';
      c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);
      stroke(c,'#06214399',7);stroke(c,'#ffffffdb',3);c.restore();
      return;
    }
    const r=11+pulse;
    ellipse(c,aim.x,aim.y,r,r,'#06214387',6);
    ellipse(c,aim.x,aim.y,r,r,gold,3);
    ellipse(c,aim.x,aim.y,3,3,gold);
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
      return {ready,shade,age,shuffle,dive:active&&ahead<125?near*.75:0};
    }
    const free=p===s.owner&&!s.end&&!s.flight;
    const load=free&&s.charge ? .19+.81*s.charge.power : 0;
    const trap=free&&t&&s.flash>0?Math.min(1,s.flash*3.7):0;
    return {load,trap};
  }
  function footprint(c,p,ball){
    const proximity=Math.min(1,(115-Math.hypot(ball.x-p.x,ball.y-p.y))/57);
    if(proximity<=0)return;
    c.save();c.globalAlpha=proximity;
    const r=p.reach*p.k;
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
  function boundary(c,x,pt){
    const a=pt({x,y:82}),b=pt({x,y:606}),top=pt({x:915,y:82}),bottom=pt({x:915,y:606});
    c.save();
    c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.lineTo(bottom.x,bottom.y);c.lineTo(top.x,top.y);
    c.fillStyle='#f9882536';c.fill();
    c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);
    c.setLineDash([13,12]);stroke(c,'#45360988',6);stroke(c,'#fff44a',3.5);
    c.restore();
  }
  window.makeArena=function makeArena(canvas,kid,fixed=false){
    const cam=window.Broadcast.create(canvas,kid,false,fixed),pt=cam.pt;
    const render=(s,t,celebrationAge=0)=>{
      const defense=s.type===8,goal=s.end?.goal||s.end?.kind==='lost';
      const c=cam.begin(s,t,!t,goal?celebrationAge:-1);
      const pulse=.5+.5*Math.cos(t*5);
      const b=pt(s.ball),p=pt(s.user);
      if(s.type===7&&!s.passes.length)boundary(c,s.reds[1].x,pt);
      const control=!s.flight&&!s.end;
      const stick=control&&Math.hypot(s.input.x,s.input.y)>.18;
      const charge=control?s.charge:null,shot=charge?.kind==='shoot';
      const through=charge?.kind==='through',color=through?mint:sky;
      const selected=control&&!defense&&!shot&&(charge||stick&&s.user===s.owner)?window.Soccer.choose(s):null;
      if(!charge&&s.target)destination(c,p,pt(s.target),pulse);
      if(defense&&(kid||s.rank<2)&&!s.keeperMode&&s.duel.phase==='touch'&&control){
        ellipse(c,b.x,b.y,20+pulse*3,18+pulse*3,'#ffeb45',3.5);
      }
      if(control&&!defense){
        const S=window.Soccer;
        const aim=shot?pt({x:S.goal.right,y:S.stickAim(s,charge.aimY??s.input.y)}):null;
        if(shot)guide(c,b,aim,gold,t,false);
        if(s.owner===s.user&&(!charge||shot))goals(c,pulse,aim,s,pt);
        if(selected&&charge){
          const target=window.Soccer.passTarget(s,selected,through,charge.power);
          guide(c,b,pt(target),color,t,through||s.user!==s.owner);
        }
      }
      if(stick&&!charge)direction(c,p,s.input,Math.min(1.3,p.k),s.dash,cam.lens.height);
      const passing=s.flight?.kind==='pass'&&s.flight.receiver;
      if(!s.end){
        if(!s.flight&&s.owner===s.user){
          for(const q of s.blues)if(q!==s.user&&!q.gk){
            const a=pt(q);
            if(q===selected){receiver(c,a,a.k,color);continue}
            ellipse(c,a.x,a.y,22*a.k,10*a.k,'#f4fffcc9',2.5);
          }
        }
        if(passing){const a=pt(passing);receiver(c,a,a.k,s.flight.through?mint:sky)}
        else ring(c,p,pulse,p.k);
        for(const q of defense?[s.gk]:s.reds)footprint(c,{...pt(q),gk:q.gk,reach:q.reach},b);
      }
      cam.players(s,t,passing||s.user,!s.end,q=>pose(s,q,t,celebrationAge));
      if(charge)gauge(c,p,charge,Math.min(1.28,p.k));
      c.setTransform(1,0,0,1,0,0);
    };
    render.point=pt;render.resize=cam.resize;
    return render;
  };
})();
