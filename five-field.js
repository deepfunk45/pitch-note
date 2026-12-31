// A full pitch for the small-sided match. All art uses simulation coordinates.
// The centre of each ground marker, not the floating number, is the contact point.
(()=>{
  'use strict';
  const W=1000,H=640,TAU=2*Math.PI;
  const ink='#061d43',yellow='#ffeb41',mint='#81ffe1';
  const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
  let field;
  function stroke(c,color,size){
    c.strokeStyle=color;c.lineWidth=size;c.stroke();
  }
  function line(c,x,y,u,v,color,size){
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);stroke(c,color,size);
  }
  function oval(c,x,y,a,b,color,size=0){
    c.beginPath();c.ellipse(x,y,a,b,0,0,TAU);
    if(size)stroke(c,color,size);
    else {c.fillStyle=color;c.fill()}
  }
  function surface(canvas,width,height){
    const layer=(canvas.ownerDocument||document).createElement('canvas');
    layer.width=width;layer.height=height;
    return layer;
  }
  // Render one end of the ground, mirrored for the opposite goal. Post bases
  // are pinned to the goal line. The visual crossbar sits behind that plane.
  function end(c){
    const paint='#f6ffede0';
    c.strokeStyle=paint;c.lineWidth=3.6;
    c.strokeRect(770,177,145,334);
    c.strokeRect(861,229,54,230);
    oval(c,814,344,4.2,4.2,paint);
    const a=Math.acos(44/74);
    c.beginPath();c.arc(814,344,74,Math.PI-a,Math.PI+a);c.stroke();
    c.beginPath();c.arc(915,82,16,Math.PI/2,Math.PI);c.stroke();
    c.beginPath();c.arc(915,606,16,Math.PI,Math.PI*1.5);c.stroke();
    for(const [x,y] of [[915,270],[925,249],[964,249],[980,270]]){
      line(c,x,y,x,y+148,'#06223169',3.7);
    }
    c.fillStyle='#04244081';c.fillRect(917,270,62,148);
    c.beginPath();
    c.moveTo(915,270);c.lineTo(925,249);c.lineTo(964,249);
    c.lineTo(980,270);c.lineTo(980,418);c.lineTo(915,418);
    c.closePath();c.fillStyle='#c3eeff37';c.fill();
    for(let i=0;i<=15;i++){
      const y=249+148*i/15;
      line(c,925,y,964,y,'#fff9',1.55);
      line(c,964,y,980,y+21,'#fffc',1.45);
    }
    for(let i=0;i<=5;i++){
      const u=925+i*7.8;
      line(c,u,249,u,397,'#ffffffa8',1.4);
      line(c,u,397,915+i*13,418,'#fff9',1.45);
    }
    for(let j=0;j<=4;j++){
      const f=j/4;
      line(c,964+16*f,249+21*f,964+16*f,397+21*f,'#fffd',1.45);
      line(c,925-10*f,397+21*f,964+16*f,397+21*f,'#fffc',1.55);
    }
    c.beginPath();c.moveTo(915,270);c.lineTo(925,249);
    c.lineTo(925,397);c.lineTo(915,418);
    stroke(c,'#06233d9c',10);stroke(c,'#dde8ed',7.4);stroke(c,'#fff',4);
    for(const y of [270,418])oval(c,915,y,3.7,3.7,'#fff');
  }
  function background(canvas,res){
    if(field?.width===W*res)return field;
    field=surface(canvas,W*res,H*res);
    const c=field.getContext('2d',{alpha:false});
    c.scale(res,res);
    // Reuse the club stand and advertising boards, excluding the drill markings.
    c.save();c.beginPath();c.rect(0,0,W,69);c.clip();
    window.drawStadium(c,true);
    c.restore();
    c.lineJoin='round';c.lineCap='round';
    const lawn=c.createLinearGradient(0,69,0,H);
    for(const [stop,tint] of [[0,'#0a604f'],[.15,'#13845d'],[.54,'#1a9e63'],[.83,'#128659'],[1,'#075446']]){
      lawn.addColorStop(stop,tint);
    }
    c.fillStyle=lawn;c.fillRect(0,69,W,571);
    c.fillStyle='#0a43452e';
    for(let i=-2;i<14;i+=2)c.fillRect(85+i*830/12,69,830/12,H);
    for(const x of [85,915]){
      const wear=c.createRadialGradient(x,344,7,x,344,135);
      wear.addColorStop(0,'#d8b74960');wear.addColorStop(1,'#c2b34100');
      c.fillStyle=wear;c.fillRect(x-140,207,280,274);
    }
    let seed=392;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(const color of ['#033d4733','#c5ff931f']){
      c.fillStyle=color;
      for(let i=0;i<9000;i++)c.fillRect(rand()*W,69+rand()*571,1+rand()*3,.4+rand()*1.6);
    }
    // The playing surface spans exactly 830 by 524 pitch units.
    c.strokeStyle='#f6ffede0';c.lineWidth=3.6;c.strokeRect(85,82,830,524);
    line(c,500,82,500,606,'#f6ffede0',3.6);
    oval(c,500,344,78,78,'#f6ffede0',3.6);
    oval(c,500,344,5,5,'#f6ffed');
    end(c);
    c.save();c.translate(W,0);c.scale(-1,1);end(c);c.restore();
    return field;
  }

  // Matching shirt-shaped counters for both teams. The number moves with
  // the selected member, regardless of tactical position or possession.
  function shirt(canvas,p){
    const layer=surface(canvas,160,140),c=layer.getContext('2d');
    c.scale(2,2);c.translate(40,66);c.lineJoin='round';
    const [top,base,trim,digits]=p.gk?
      (p.team?['#a7ff69','#43c581','#10304c',ink]:['#fffa82','#ffb216','#113a85',ink]):
      (p.team?['#ffb247','#ff551b','#243862',ink]:['#278eff','#0540da','#ff354e','#fff']);
    const fill=c.createLinearGradient(-8,-57,7,-5);
    fill.addColorStop(0,top);fill.addColorStop(1,base);
    const body=new Path2D('M-11 -56 L-25 -51 -34 -35 -24 -28 -21 -33 -21 -6 Q0 -4 21 -6 L21 -33 24 -28 34 -35 25 -51 11 -56 Q0 -50 -11 -56Z');
    c.strokeStyle=ink;c.lineWidth=6.8;c.stroke(body);
    c.fillStyle=fill;c.fill(body);
    c.strokeStyle='#fff';c.lineWidth=3.3;c.stroke(body);
    c.fillStyle='#fff';
    c.fill(new Path2D('M-10 -55 Q0 -49 10 -55 Q0 -41 -10 -55Z'));
    line(c,-30,-39,-22,-33,trim,3.6);line(c,30,-39,22,-33,trim,3.6);
    line(c,-19,-10,19,-10,trim,3);
    c.fillStyle=digits;c.font='900 37px Arial,sans-serif';
    c.textAlign='center';c.textBaseline='alphabetic';
    const num=String(p.num),metrics=c.measureText(num);
    c.fillText(num,0,-29+(metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent)/2,37);
    return layer;
  }
  function foot(c,p,r,tint){
    oval(c,p.x,p.y,r,r*.43,ink,8);
    oval(c,p.x,p.y,r,r*.43,tint,4.5);
  }
  function active(c,p,scale,pulse){
    const x=p.x,y=Math.max(21,p.y-60*scale-3*pulse);
    c.beginPath();c.moveTo(x,y);c.lineTo(x-13,y-18);c.lineTo(x+13,y-18);c.closePath();
    stroke(c,ink,6);c.fillStyle=yellow;c.fill();
  }
  function power(c,p,val){
    const x=clamp(p.x-48+(p.y<120?(p.x>500?-94:94):0),8,896),y=Math.max(5,p.y-115);
    c.fillStyle=ink;c.fillRect(x-4,y-4,104,21);
    for(let i=0;i<6;i++){
      c.fillStyle='#465d79';c.fillRect(x+i*16,y,14,13);
      c.fillStyle=i<3?mint:i<5?yellow:'#ff8456';
      c.fillRect(x+i*16,y,14*clamp(6*val-i,0,1),13);
    }
  }
  function guide(c,start,dest,color,t,spot){
    c.save();
    c.setLineDash([10,13]);c.lineDashOffset=-t*41;
    line(c,start.x,start.y,dest.x,dest.y,'#012543b3',8);
    line(c,start.x,start.y,dest.x,dest.y,color,4);
    c.restore();
    if(spot){
      oval(c,dest.x,dest.y,17,16,ink,8);
      oval(c,dest.x,dest.y,17,16,color,4.5);
      oval(c,dest.x,dest.y,6,6,color);
    }
  }
  function celebrate(c,s){
    const dt=s.phaseTime;
    if(dt>=2)return;
    const colors=s.scorer===0?['#d9f0ff','#0095ff','#ff3a52',yellow]:['#ff922d','#fff','#ffba28'];
    for(let i=0;i<60;i++){
      const age=dt-(i%11)*.032;
      if(age<0)continue;
      const x=(i*137)%1000+Math.cos(i)*age*52;
      const y=405*age*age-age*(45+i%24*6);
      if(y<0||y>H)continue;
      c.save();c.translate(x,y);c.rotate(i+age*6);
      c.fillStyle=colors[i%colors.length];c.fillRect(-3,-7,6,14);c.restore();
    }
  }
  window.makeFiveField=(canvas,kid)=>{
    const res=canvas.clientWidth>680?1.5:1;
    canvas.width=W*res;canvas.height=H*res;
    const c=canvas.getContext('2d',{alpha:false});
    const layer=background(canvas,res),shirts=new Map();
    c.lineCap='round';c.lineJoin='round';
    return function draw(s,t,reduceMotion){
      const b=s.ball,p=s.user,aim=s.aim;
      const hint=s.hint;
      const receiver=aim?.receiver||s.flight?.receiver||hint?.receiver;
      const live=s.phase==='play'||s.phase==='ready'||s.phase==='restart';
      if(reduceMotion)t=0;
      const pulse=.5+.5*Math.sin(t*5);
      c.setTransform(1,0,0,1,0,0);
      c.drawImage(layer,0,0);
      c.setTransform(res,0,0,res,0,0);
      window.drawStadium.corners(c,t);
      c.save();c.translate(W,0);c.scale(-1,1);
      window.drawStadium.corners(c,t);c.restore();
      if(live&&s.owner?.team===0){
        for(const y of [293,395]){
          const r=15+pulse*2;
          oval(c,950,y,r,r,'#062143a9');
          oval(c,950,y,r,r,ink,7);
          oval(c,950,y,r,r,yellow,4);
          oval(c,950,y,6,6,yellow);
        }
      }
      if(!reduceMotion&&s.phase==='goal'&&s.phaseTime<.7){
        const dt=s.phaseTime;
        const dist=21*Math.abs(Math.sin(dt*13))*Math.exp(-4*dt);
        c.save();
        if(s.scorer===1){c.translate(W,0);c.scale(-1,1)}
        for(let y=253;y<417;y+=4){
          const move=dist*Math.max(0,1-((y-b.y)/61)**2);
          if(move)c.drawImage(layer,931*res,y*res,52*res,4*res,931,y,52+move,4);
        }
        c.restore();
      }
      const trail=s.trail;
      if(!reduceMotion&&s.flight&&trail?.length){
        const count=trail.length;
        const shot=s.flight.kind==='shot';
        c.save();
        for(let i=Math.max(0,count-10);i<count;i++){
          const a=trail[i],d=trail[i+1]||b;
          const f=(i+1)/count;
          c.globalAlpha=.6*f*f;
          line(c,a.x,a.y,d.x,d.y,shot?yellow:'#c1eaff',f*(shot?15:10));
        }
        c.restore();
      }
      if(live&&aim)guide(c,b,aim,aim.kind==='shoot'?yellow:mint,t,aim.kind!=='pass');
      else if(live&&hint)guide(c,b,hint.receiver||hint,hint.kind==='shoot'?yellow:mint,t,false);
      else if(live&&s.target&&p)guide(c,p,s.target,'#fff',t,true);
      const order=s.players.slice().sort((a,b)=>a.y-b.y);
      for(const q of order){
        oval(c,q.x+3,q.y+1,23,8,'#001b3480');
        if(!live)continue;
        if(q===p)foot(c,q,29+pulse*2,yellow);
        else if(q===receiver&&!q.team)foot(c,q,30+pulse*4,mint);
        else if(q===s.owner)foot(c,q,23,'#ff9a4b');
        else if(q.team===0&&!q.gk&&s.owner?.team===0)oval(c,q.x,q.y,24,10,'#fff',3);
      }
      let selectedScale=1;
      for(const q of order){
        const key=q.team+':'+q.num+':'+q.gk;
        if(!shirts.has(key))shirts.set(key,shirt(canvas,q));
        const scale=(q===p ? 1.07 : q.gk ? .89 : 1)*(kid ? 1.055 : 1);
        if(q===p)selectedScale=scale;
        c.drawImage(shirts.get(key),q.x-40*scale,q.y-66*scale,80*scale,70*scale);
      }
      if(live&&p)active(c,p,selectedScale,pulse);
      const r=s.radius||12.5;
      oval(c,b.x+2,b.y+6,r,r*.69,'#0524368c');
      window.drawMatchBall(c,b.x,b.y,b.angle||0,r);
      if(live&&aim&&p)power(c,p,aim.power||0);
      if(!reduceMotion&&s.phase==='goal')celebrate(c,s);
    };
  };
})();
