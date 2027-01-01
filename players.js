// Shared match and training figures. Coordinates are relative to the
// centre of support. The renderer never changes actor or collision state.
(()=>{
  'use strict';
  const tau=Math.PI*2;
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
  const mid=(a,b,t=.5)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
  const offset=(p,x,y)=>({x:p.x+x,y:p.y+y});
  const white=['#919fb6','#e5eefb','#fff'],navy=['#090f23','#1c2943','#47566c'];
  const blue=['#061970','#0856d6','#409aff'],red=['#911625','#e72a39','#ff655c'];
  const orange=['#a3360b','#ff6815','#ffb235'],yellow=['#b77a00','#ffcd16','#fff871'];
  const green=['#06634f','#41d684','#acff94'];
  const kits=[
    {shirt:blue,shorts:white,sock:red,trim:'#fd4051',digits:'#fff'},
    {shirt:orange,shorts:navy,sock:orange,trim:'#202a4b',digits:'#13213d'},
    {shirt:yellow,shorts:navy,sock:yellow,trim:'#1c2c52',digits:'#13213d'},
    {shirt:green,shorts:navy,sock:green,trim:'#04363c',digits:'#101b31'}
  ];
  const skins=[
    ['#783b22','#c87547','#f4ac75'],['#97523b','#e89a69','#ffcd91'],
    ['#47221e','#8c472d','#c78450'],['#85462d','#d58b60','#ffc98e']
  ];
  function oval(c,x,y,rx,ry,color){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);c.fill();
  }
  function line(c,a,b,w,color){
    c.strokeStyle=color;c.lineWidth=w;
    c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();
  }
  function path(c,d,fill){
    if(!paths.has(d))paths.set(d,new Path2D(d));
    c.fillStyle=fill;c.fill(paths.get(d));
  }
  const paths=new Map();
  function light(c,x,y,u,v,colors){
    const g=c.createLinearGradient(x,y,u,v);
    g.addColorStop(0,colors[1]);g.addColorStop(.18,colors[2]);
    g.addColorStop(.54,colors[1]);g.addColorStop(1,colors[0]);
    return g;
  }
  // A tapered round section. The brightest side tracks the stadium light,
  // including when the arm or leg swings past the vertical.
  function limb(c,a,b,r,s,colors){
    const x=b.x-a.x,y=b.y-a.y,d=Math.hypot(x,y);
    if(d<.25){oval(c,a.x,a.y,r,r,colors[1]);return}
    const nx=y/d,ny=-x/d,z=(nx+ny<0?1:-1)*(r+s)/2;
    const mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
    c.fillStyle=light(c,mx+nx*z,my+ny*z,mx-nx*z,my-ny*z,colors);
    c.beginPath();
    c.moveTo(a.x+nx*r,a.y+ny*r);
    c.lineTo(b.x+nx*s,b.y+ny*s);
    c.quadraticCurveTo(b.x-ny*s,b.y+nx*s,b.x-nx*s,b.y-ny*s);
    c.lineTo(a.x-nx*r,a.y-ny*r);
    c.quadraticCurveTo(a.x+ny*r,a.y-nx*r,a.x+nx*r,a.y+ny*r);
    c.fill();
  }
  function leg(c,l,k,skin){
    const {hip,knee,ankle,toe}=l;
    // Molded sole, instep, sock, shin and thigh overlap in that order.
    line(c,offset(ankle,0,1.6),offset(toe,0,.9),3.4,'#111c2b');
    limb(c,offset(ankle,0,.5),toe,2.1,1.35,l.boot);
    line(c,mid(ankle,toe,.4),mid(ankle,toe,.6),1.2,'#eef3f9');
    const calf=mid(knee,ankle,.35),cuff=mid(knee,ankle,.14);
    limb(c,calf,ankle,2.45,1.65,k.sock);
    limb(c,cuff,calf,2.3,2.55,k.sock);
    limb(c,cuff,mid(knee,ankle,.22),2.5,2.5,white);
    limb(c,mid(hip,knee,.52),cuff,3.05,2.2,skin);
    limb(c,hip,mid(hip,knee,.55),3.95,3.55,k.shorts);
    line(c,offset(mid(hip,knee,.15),2.5,0),offset(mid(hip,knee,.47),2.5,0),.87,k.trim);
  }
  function arm(c,a,k,skin,gk){
    const {shoulder,elbow,wrist,fist}=a;
    const fabric=gk?k.shirt:skin;
    limb(c,shoulder,elbow,2.62,1.84,fabric);
    limb(c,elbow,wrist,1.95,1.22,fabric);
    limb(c,shoulder,mid(shoulder,elbow,.55),3.16,2.84,k.shirt);
    limb(c,mid(shoulder,elbow,.48),mid(shoulder,elbow,.56),2.87,2.84,white);
    if(gk){
      limb(c,mid(elbow,wrist,.73),wrist,1.84,1.99,navy);
      limb(c,wrist,fist,2.26,2.6,white);
      line(c,mid(wrist,fist,.12),mid(wrist,fist,.43),1.7,k.trim);
    }else limb(c,wrist,fist,1.5,1.32,skin);
  }
  function shirt(c,hip,neck,k,front,num){
    const x=neck.x-hip.x,y=hip.y-neck.y;
    c.save();c.translate(hip.x,hip.y);c.rotate(Math.atan2(x,y));
    c.scale(.8+.2*Math.abs(front),Math.hypot(x,y)/22);
    oval(c,0,.4,6.55,4.35,k.shorts[1]);
    path(c,'M-7 -1 L-8 -19 Q-5 -22 -2 -22 L3 -22 Q6 -22 8 -19 L6 -8 L7 -1 Q0 1 -7 -1',
      light(c,-8,-16,8,-10,k.shirt));
    path(c,'M-8 -18 L-4 -10 -5 -6 5 -8 -5 -5 4 -3 -7 -1Z','#04164229');
    path(c,'M5 -19 L8 -18 6 -8 7 -1 5 -1 4 -9Z','#03193346');
    path(c,'M-7 -2.5 Q0 -1 7 -2.5 L7 -1 Q0 1 -7 -1Z',k.trim);
    path(c,'M-3.6 -22 Q0 -17 3.6 -22 L3 -22.7 Q0 -20 -3 -22.7Z','#f9fbff');
    path(c,'M-7 -19 L-6 -20 -3.6 -20 -7 -18Z M4 -20 L6 -20 7 -19Z','#eaf6ff');
    c.fillStyle=k.digits;
    c.textAlign='center';c.textBaseline='middle';
    if(front<-.12){
      c.font='bold 10px Arial,sans-serif';
      c.fillText(String(num),0,-12,11);
    }else{
      c.font='bold 6px Arial,sans-serif';
      c.fillText(String(num),0,-11,7.5);
      oval(c,3.6,-17,1.15,1.3,'#fbfcff');
      oval(c,3.6,-17,.66,.8,k.trim);
    }
    c.restore();
  }
  // Anonymous heads turned toward play. The back of the skull occludes
  // more of the jaw as the player faces the far touchline.
  function head(c,neck,head,dx,dy,skin){
    limb(c,offset(neck,0,1),head,2.2,2.8,skin);
    c.save();c.translate(head.x,head.y);
    const side=dx<0?-1:1;
    c.scale(side,1);
    const prof=Math.abs(dx);
    const shade=light(c,-4*side,-3,3*side,3,skin);
    path(c,'M-3.9 0 Q-5 -5 0 -5 Q4 -5 4 -.2 L3 4 Q1 5.3 -.6 4.6 Q-3.5 3.5 -3.9 0',shade);
    if(prof>.57&&dy>-.62){
      path(c,'M3.5 -1 L4.98 1.45 3.48 2.05Z',skin[1]);
      path(c,'M2 -.58 L4 -.63 4 .16Z','#68332088');
    }
    const hair=light(c,-4*side,-4,3*side,1,['#0d0f16','#252328','#504644']);
    const fall=clamp(.32-.89*dy,.1,1);
    c.beginPath();c.moveTo(-4.1,.1);
    c.bezierCurveTo(-5,-4.3,-2.1,-5.8,1.6,-5.25);
    c.quadraticCurveTo(4.5,-5.1,4.35,-2);
    c.lineTo(3.45,-2.7+fall*4.8);
    c.quadraticCurveTo(.9,-2.35+fall*7,-.1,-1.75+fall*6);
    c.lineTo(-3.3,2+fall*.65);c.closePath();c.fillStyle=hair;c.fill();
    if(prof>.34)oval(c,-1.4+Math.min(0,dy)*3,.2,.85,1.24,skin[1]);
    c.restore();
  }
  function shadow(c,hip,neck,skull,legs,arms,dive){
    oval(c,0,.9,11,3.7,'#071e2855');
    for(const l of legs){
      const h=Math.max(0,l.lift);
      if(h<5)oval(c,l.ankle.x,l.ankle.y+3+h,5.2,1.9,'#06182677');
    }
    // Sun high to the left. A single filled silhouette avoids overprinting
    // at the overlapping shoulder, elbow and knee joints.
    c.save();
    // A keeper diving across the mouth has much less clearance over the turf.
    const grounded=dive*clamp((neck.y+28)/25);
    c.transform(1,0,-.41*(1-grounded),-.205+.19*grounded,0,grounded*4);
    c.beginPath();
    function part(a,b,r){
      const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1;
      const x=dy*r/d,y=-dx*r/d;
      c.moveTo(a.x+x,a.y+y);c.lineTo(b.x+x,b.y+y);
      c.lineTo(b.x-x,b.y-y);c.lineTo(a.x-x,a.y-y);c.closePath();
    }
    part(hip,neck,7);part(neck,skull,3);
    c.moveTo(skull.x+4.3,skull.y);c.arc(skull.x,skull.y,4.3,0,tau);
    for(const l of legs){part(l.hip,l.knee,3.6);part(l.knee,l.ankle,2.5)}
    for(const a of arms){part(a.shoulder,a.elbow,2.8);part(a.elbow,a.fist,2.1)}
    c.fillStyle='#08182b5b';c.fill();c.restore();
  }

  // The full pitch can put a 1.78 m player in six CSS pixels. Keep the same
  // animated joints and silhouette there, but skip subpixel gradients, fabric
  // folds, lettering and seams. Shirt numbers are still on the pitch overlay.
  function distant(c,kit,skin,hip,neck,skull,legs,arms,gk,dive,pixels){
    const tiny=pixels<13;
    const shirtColor=gk?kit.shirt[2]:kit.shirt===blue?'#0053fa':'#ff6c0f';
    const boots='#0c1830';
    oval(c,0,1,11,3.6,'#03142190');
    line(c,{x:0,y:1},{x:skull.x*dive-skull.y*.39*(1-dive),
      y:skull.y*(1.2*dive-.2)+4*dive},10,'#00172868');
    function sleeve(a){
      const {shoulder,elbow,fist}=a;
      c.beginPath();c.moveTo(shoulder.x,shoulder.y);
      c.lineTo(elbow.x,elbow.y);c.lineTo(fist.x,fist.y);
      c.lineWidth=tiny?5.1:4.2;c.strokeStyle=gk?shirtColor:skin[1];c.stroke();
      line(c,shoulder,mid(shoulder,elbow,.52),6.8,shirtColor);
      if(gk)oval(c,fist.x,fist.y,2.7,3,'#fafaff');
    }
    if(!dive)sleeve(arms[0]);
    for(const l of legs){
      line(c,l.ankle,l.toe,4.5,boots);
      line(c,l.ankle,l.knee,tiny?6:4.9,kit.sock[1]);
      line(c,l.hip,l.knee,5.8,skin[1]);
      line(c,l.hip,mid(l.hip,l.knee,.54),8,kit.shorts[1]);
    }
    // Keep contrast against both cuts of the grass, including a green GK.
    const shoulder=mid(neck,hip,.28),waist=mid(neck,hip,.76);
    line(c,waist,shoulder,16,kit.shirt[0]);
    line(c,offset(waist,-.6,-.8),offset(shoulder,-.6,-.8),13,shirtColor);
    if(!tiny)line(c,offset(waist,-4,-.8),offset(shoulder,-4,-.8),2.6,kit.shirt[2]);
    if(dive)sleeve(arms[0]);
    sleeve(arms[1]);
    oval(c,skull.x,skull.y,4.35,5,skin[1]);
    oval(c,skull.x,skull.y-2.1,4.25,3.3,'#191622');
  }

  // A low dive reaches from the planted feet, through the hips and shoulders
  // to the gloves. Translate the torso on a stretch instead of elongating an
  // arm. The ball may be travelling directly towards or away from the camera.
  function savePose(x,y){
    const d=Math.hypot(x,y)||1,ux=x/d,uy=y/d;
    const reach=Math.min(64,d);
    const fall=clamp((reach-16)/32);
    const slide=Math.max(0,reach-36);
    let hip={x:ux*slide,y:uy*slide-17+fall*13};
    let neck=offset(hip,ux*(8+fall*12),uy*(8+fall*12)-10*(1-fall));
    const dx=ux*reach-neck.x,dy=uy*reach-neck.y;
    const travel=1-20/Math.max(20,Math.hypot(dx,dy));
    hip=offset(hip,dx*travel,dy*travel);
    neck=offset(neck,dx*travel,dy*travel);
    return {hip,neck,ux,uy};
  }

  // Project a local skeleton: forward, across the shoulders, height.
  // The stride phase comes from distance travelled, not a wall-clock loop.
  window.drawFootballer=function drawFootballer(c,p,t=0,scale=1,contact=null,pose={}){
    const team=p.team===1?1:0,gk=!!p.gk,num=p.num||0;
    const eleven=pose.eleven,pixels=pose.pixelHeight??67*scale;
    const kit=kits[team+(gk?2:0)],skin=skins[(num+2*team)%skins.length];
    const cheer=!!p.celebrate&&!contact;
    const ball=contact||pose.ball;
    const r=(pose.ballRadius||12.5)/scale;
    const bx=ball?(ball.x-p.x)/scale:0,by=ball?(ball.y-p.y)/scale:0;
    const home=team?-1:1;
    const headX=gk?home:contact?bx:p.dx||0,headY=gk?(pose.shade||0)*.46:contact?by:p.dy||0;
    const heading=Math.atan2(headY,headX||(!headY?home:0));
    const dx=Math.cos(heading),dy=Math.sin(heading);
    const project=(f,s,h)=>({x:f*dx-s*dy,y:.56*(s*dx+f*dy)-h});
    const ready=clamp(pose.ready||0),trap=clamp(pose.trap||0);
    const kick=contact||cheer?0:clamp(p.kick||0),load=contact||cheer?0:clamp(pose.load||0);
    const dive=gk&&ball?(contact?clamp((.48-(p.saveAge||0))/.26):clamp(pose.dive||0)):0;
    const stance=(gk ? .42+ready*.58 : load*.36+trap*.3);
    const run=cheer||contact?0:clamp(p.speed||0)*(1-stance*.49)*(1-kick*.85);
    const phase=p.step||0,wave=Math.sin(phase),cos=Math.cos(phase);
    const stride=wave*run;
    const windup=load*(1-kick);
    const swing=Math.sin(Math.PI*kick*.69);
    const follow=Math.sin(Math.PI*kick)**2;
    const hop=cheer&&t?Math.max(0,Math.sin(t*8+num)):0;
    const breath=t ? .36*Math.sin(t*3+num) : 0;
    const bounce=run*(1.4-3*wave*wave);
    // A small shift of weight keeps stationary teammates from all holding
    // precisely the same pose. Suppress it while controlling or striking.
    const still=cheer||contact?0:1-clamp(run*2+swing+windup+trap+dive);
    const rest=still*Math.sin(.84*t+num*1.76+team);
    const hipHeight=34+breath+bounce+.46*rest-5*stance-1.4*run+hop*7-1.9*windup;
    const lean=1.6+rest*1.35+run*4.8+stance*3+windup*4.5-6*swing;
    let hip=project(0,0,hipHeight);
    let neck=project(lean,-1.8*swing+windup,hipHeight+22-.038*lean*lean);
    if(eleven&&ball&&!gk){
      // As the leading foot lands towards the camera, carry the pelvis with
      // it. Without this shift the ankle can reach the ball only by stretching.
      const shift=Math.max(clamp((by-5)*.58,0,9)*trap,8*run*clamp(dy));
      hip.y+=shift;neck.y+=shift;
    }
    // For a stop, drop to the flight path and extend *towards* the ball.
    // Preserve its real offset including balls that pass at knee height.
    const diveSide=bx<0?-1:bx>0?1:home;
    const settle=contact&&t?Math.sin(Math.PI*clamp((pose.age||0)/.26)):0;
    const save=eleven&&dive&&ball?savePose(bx,by):null;
    if(save){
      hip=mid(hip,save.hip,dive);
      neck=mid(neck,save.neck,dive);
    }else if(dive&&ball){
      const across=clamp(Math.abs(bx)/25);
      const low=clamp((by+28)/32);
      const drop=low*(17+8*across);
      hip=mid(hip,{x:-diveSide*5,y:-26+drop*.79+clamp(by,0,34)*.54},dive);
      const angle=diveSide*(.14+across*(.27+low*.81)+.04*settle);
      neck=mid(neck,offset(hip,Math.sin(angle)*20,-20*Math.cos(angle)+low*3),dive);
    }
    const skull=offset(neck,(neck.x-hip.x)*.17+dx*1.3,-6.1+dy*.5);
    const legs=[],arms=[];
    // Counter-rotation of the shoulders. The shoulders open towards the
    // camera when waiting for a pass, then square up into a sprint.
    const yaw=heading+dx*(.59+.24*rest-.28*run)+.33*stride-.26*windup+.34*swing;
    const front=Math.sin(yaw),across=Math.cos(yaw);
    for(const side of [-1,1]){
      const step=side*wave,flight=Math.max(0,side*cos);
      const lift=run*flight*(10-7.2*step)+(side>0?follow*13+windup*12+4*swing+trap*2:0);
      const spread=5.7+stance*5.1-2.9*run+rest*.55;
      let travel=(step*14-3*flight)*run+(side>0?21*swing-14*windup:1.7*windup-2*swing);
      if(gk&&pose.shuffle)travel=run*step*4;
      const lateral=side*spread+(pose.shuffle?stride*9:0);
      // Feet stagger in the ready pose, square to the run at speed.
      travel-=dx*side*(1-run)*(gk?8:4.5+1.4*rest)*(1-swing)*(1-windup);
      const ha=offset(hip,-front*side*3.1,across*side*1.4);
      let ankle=project(travel,lateral,3+lift+hop*7);
      let toe=offset(ankle,dx*5.5-side*dy,dy*3.2+1.35+run*flight*2.4);
      let knee;
      if(dive&&ball){
        const back=side*dx<0;
        const legDir=back?-diveSide:diveSide;
        const ankleTarget=save?offset(save.hip,
          -save.ux*(back?23:15)-side*save.uy*5,
          -save.uy*(back?23:15)+side*save.ux*5+8):
          offset(hip,legDir*(back?23:12),back?12:15);
        if(!save&&by<0)ankleTarget.y=Math.min(ankleTarget.y,-3);
        ankle=mid(ankle,ankleTarget,dive);
        toe=mid(toe,offset(ankle,legDir*5,2),dive);
        knee=offset(mid(ha,ankle),diveSide*5,back?2:-4);
      }else if(contact&&side>0){
        // A tackle touches the visible sphere at its edge, not its centre.
        const target={x:bx,y:by},from={x:ha.x,y:ha.y+18};
        toe=mid(target,from,clamp((r+1)/Math.max(1,Math.hypot(bx-from.x,by-from.y))));
        ankle=offset(toe,-4.7*dx,-1.6-2*dy);
        knee=offset(mid(ha,ankle),dx*5,dy*3);
      }else{
        // The knee is the forward solution for two equal-length bones.
        // Solve before projecting so a lifted heel folds naturally.
        const h=hipHeight-(3+lift+hop*7),w=lateral-side*3.1;
        const distance=Math.hypot(travel,h,w)||1;
        const bend=Math.sqrt(Math.max(0,16.7*16.7-.25*distance*distance));
        const slope=Math.hypot(h,w)||1;
        const forward=bend*slope/distance,up=bend*travel*h/(distance*slope);
        knee=offset(mid(ha,ankle),dx*forward,.56*dy*forward-up);
        const touch=Math.max(clamp((step-.68)*3)*run,side>0?trap:0);
        if(ball&&!gk&&touch&&Math.hypot(bx,by)<36){
          const norm=Math.hypot(bx,by)||1;
          const near={x:bx-(r+1.8)*bx/norm,y:by-(r+1.8)*by/norm};
          let delta=mid(toe,near,eleven?touch*clamp((36-norm)/10):touch);
          if(eleven){
            const target=offset(ankle,delta.x-toe.x,delta.y-toe.y);
            const length=Math.hypot(target.x-ha.x,target.y-ha.y);
            if(length>36){
              // Let a long touch run on until the next planted foot catches it.
              const bound=mid(ha,target,36/length);
              delta=offset(delta,bound.x-target.x,bound.y-target.y);
            }
          }
          knee=offset(knee,.34*(delta.x-toe.x),.4*(delta.y-toe.y));
          ankle=offset(ankle,delta.x-toe.x,delta.y-toe.y);
          toe=delta;
        }
      }
      legs.push({hip:ha,knee,ankle,toe,lift,depth:side*dx,boot:num%3===1?yellow:num%3===2?white:navy});

      const shoulder=offset(neck,-side*front*6.7,3.2+side*across*3.3);
      const armStep=-stride*side;
      const guard=gk ? .52+.48*ready : 0;
      const shoulderAngle=-.15+armStep*.95+side*.24*rest,elbowAngle=.57+.93*run+armStep*.73+.31*rest;
      const upper=project(Math.sin(shoulderAngle)*11+guard*3,side*(2+guard*7+4*windup),-10*Math.cos(shoulderAngle)+guard*4);
      const lower=project(Math.sin(elbowAngle)*10+guard*7,side*(2+guard*2+3*swing),-10*Math.cos(elbowAngle)+guard*7);
      let elbow=offset(shoulder,upper.x,upper.y);
      let wrist=offset(elbow,lower.x,lower.y);
      let fist=offset(wrist,dx*2.1,2*Math.cos(elbowAngle)+dy);
      if(cheer){
        elbow=offset(shoulder,side*8,-6);
        wrist=offset(elbow,side*3,-9);fist=offset(wrist,side,-2.5);
      }else if(dive&&ball){
        const from={x:shoulder.x,y:shoulder.y};
        const dist=Math.hypot(bx-from.x,by-from.y)||1;
        const angle=Math.atan2(from.y-by,from.x-bx)+side*.52;
        const touch={x:bx+(r+1.5)*Math.cos(angle),y:by+(r+1.5)*Math.sin(angle)};
        // A central shot is gathered with both hands. On a stretch the
        // trailing arm braces under the diving keeper.
        const brace=dist>30&&side*dx<0;
        const reach=Math.hypot(touch.x-from.x,touch.y-from.y);
        // Before a catch, reach toward the incoming ball without stretching
        // the arms to where a fast shot was several frames ago.
        const end=brace?offset(from,-2,17):contact&&!eleven?touch:mid(from,touch,Math.min(1,24/(reach||1)));
        fist=mid(fist,end,dive);
        wrist=mid(fist,from,clamp(3.7/(Math.hypot(fist.x-from.x,fist.y-from.y)||1)));
        elbow=offset(mid(from,wrist),-side*2,3+settle*2);
      }
      arms.push({shoulder,elbow,wrist,fist,depth:side*across});
    }
    if(legs[0].depth>legs[1].depth)legs.reverse();
    if(arms[0].depth>arms[1].depth)arms.reverse();
    c.save();c.translate(p.x,p.y);c.scale(scale,scale);
    c.lineJoin='round';c.lineCap='round';
    if(eleven&&pixels<34){
      distant(c,kit,skin,hip,neck,skull,legs,arms,gk,dive,pixels);
      c.restore();return;
    }
    shadow(c,hip,neck,skull,legs,arms,dive);
    if(!dive)arm(c,arms[0],kit,skin,gk);
    for(const l of legs)leg(c,l,kit,skin);
    shirt(c,hip,neck,kit,front,num);
    if(dive)arm(c,arms[0],kit,skin,gk);
    arm(c,arms[1],kit,skin,gk);
    head(c,neck,skull,dx,dy,skin);
    c.restore();
  };

  // Build the stitched panels once by truncating the 12 vertices of an
  // icosahedron. Roll in 3D so that panels disappear over the horizon.
  function panels(){
    const phi=(Math.sqrt(5)+1)/2,v=[];
    for(const x of [-1,1])for(const y of [-phi,phi])v.push([0,x,y],[x,y,0],[y,0,x]);
    const norm=Math.hypot(3*phi,1);
    const joins=v.map(p=>v.map((q,i)=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])<2.01&&q!==p?i:-1).filter(i=>i>=0));
    const points=[],faces=[];
    const vertex=(a,b)=>a*5+joins[a].indexOf(b);
    v.forEach((p,a)=>{
      const ring=joins[a];
      for(const b of ring)points.push(p.map((n,i)=>(n*2+v[b][i])/norm));
      const cycle=[ring[0]];
      while(cycle.length<5){
        const last=cycle[cycle.length-1];
        cycle.push(ring.find(i=>joins[last].includes(i)&&!cycle.includes(i)));
      }
      faces.push(cycle.map(i=>vertex(a,i)));
      for(let i=0;i<5;i++){
        const b=cycle[i],c=cycle[(i+1)%5];
        if(a<b&&a<c)faces.push([vertex(a,b),vertex(b,a),vertex(b,c),vertex(c,b),vertex(c,a),vertex(a,c)]);
      }
    });
    return {points,faces};
  }
  const mesh=panels();
  window.drawMatchBall=function drawMatchBall(c,x,y,angle=0,radius=12.5){
    if(radius<1.6){
      oval(c,x,y,radius,radius,'#fff');
      return;
    }
    c.save();c.translate(x,y);c.scale(radius,radius);
    oval(c,0,0,1,1,'#fefefe');c.clip();
    c.save();c.rotate(.52);
    const sin=Math.sin(angle),cos=Math.cos(angle);
    const verts=mesh.points.map(([u,v,w])=>[u*cos+w*sin,v,w*cos-u*sin]);
    for(const face of mesh.faces){
      let z=0;
      c.beginPath();
      for(const i of face){
        const [u,v,w]=verts[i];
        c.lineTo(u,v);z+=w;
      }
      if(z<0)continue;
      c.closePath();c.lineWidth=.028;
      if(face.length===5){
        c.fillStyle='#101d34';c.fill();
        c.strokeStyle='#101d34';
      }else c.strokeStyle='#2438525f';
      c.stroke();
    }
    c.restore();
    const sheen=c.createRadialGradient(-.35,-.47,0,-.18,-.25,1.28);
    sheen.addColorStop(0,'#ffffffa0');
    sheen.addColorStop(.35,'#ffffff05');
    sheen.addColorStop(.74,'#17375248');
    sheen.addColorStop(.94,'#0c28349a');
    sheen.addColorStop(1,'#57976f91');
    oval(c,0,0,1,1,sheen);
    c.strokeStyle='#091a3266';c.lineWidth=.125;c.stroke();
    c.restore();
  };
})();
