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
    ['#47221e','#8c472d','#c78450'],['#85462d','#d58b60','#ffc98e'],
    ['#392225','#734333','#b77e54'],['#a16143','#edaf83','#ffdab6']
  ];
  const boots=[navy,white,yellow,['#772024','#e52f2f','#ff8b5b'],
    ['#0b5651','#30c8aa','#96faf3'],['#452460','#8946d2','#edb8ff']];
  // Original, generic silhouettes. Faces are intentionally small at match scale.
  const hairColors=[
    ['#10101a','#262129','#4a3e40'],['#120e10','#221918','#54362d'],
    ['#231710','#4f3421','#865333'],['#201b1b','#393034','#655956'],
    ['#513520','#b3854c','#f5d891'],['#110e16','#28202a','#614331']
  ];
  // Precompute tones for limbs in the body's own shadow. Fade towards
  // the normal colours as the player turns, so the dark leg never swaps
  // suddenly from left to right when crossing the touchline axis.
  const shadeTable=Array.from({length:7},(_,i)=>{
    const dim=colors=>colors.map(color=>{
      const rgb=color==='#fff'?0xffffff:parseInt(color.slice(1),16);
      const channel=(shift,loss)=>Math.round(((rgb>>shift)&255)*(1-i*loss));
      const tint=(channel(16,.049)<<16)+(channel(8,.049)<<8)+channel(0,.037);
      return '#'+tint.toString(16).padStart(6,'0');
    });
    return {kits:kits.slice(0,2).map(k=>({...k,shirt:dim(k.shirt),shorts:dim(k.shorts),sock:dim(k.sock)})),
      skins:skins.map(dim)};
  });
  const cuts=[0,1,2,0,3,5,1,4,2,1,3,0,2,4,5,1,0];
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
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
    line(c,offset(ankle,0,1.3),offset(toe,0,.85),3.1,'#111c2b');
    limb(c,offset(ankle,0,.5),toe,2.2,1.38,l.boot);
    line(c,offset(mid(ankle,toe,.38),0,.25),offset(mid(ankle,toe,.7),0,-.6),.85,'#eef3f9');
    const calf=mid(knee,ankle,.35),cuff=mid(knee,ankle,.14);
    limb(c,calf,ankle,2.35,1.52,k.sock);
    limb(c,cuff,calf,2.22,2.56,k.sock);
    limb(c,cuff,mid(knee,ankle,.20),2.36,2.41,white);
    // Wrap the fabric around the two bones. A single diagonal from the
    // thigh to the sock cuts the knee away when the heel is lifted.
    limb(c,knee,cuff,2.32,2.12,skin);
    limb(c,mid(hip,knee,.43),knee,3.18,2.45,skin);
    oval(c,knee.x-.45,knee.y,1.7,1.47,'#ffdfb737');
    limb(c,hip,mid(hip,knee,.56),3.82,3.48,k.shorts);
    const inv=2.6/(Math.hypot(knee.x-hip.x,knee.y-hip.y)||1);
    const sx=(knee.y-hip.y)*inv,sy=(hip.x-knee.x)*inv;
    line(c,offset(mid(hip,knee,.12),sx,sy),offset(mid(hip,knee,.52),sx,sy),.83,k.trim);
  }
  function arm(c,a,k,skin,gk){
    const {shoulder,elbow,wrist,fist}=a;
    const fabric=gk?k.shirt:skin;
    limb(c,shoulder,elbow,2.54,1.85,fabric);
    oval(c,elbow.x,elbow.y,1.85,1.85,fabric[1]);
    limb(c,elbow,wrist,1.98,1.23,fabric);
    limb(c,shoulder,mid(shoulder,elbow,.55),3.03,2.63,k.shirt);
    // A straight cuff runs across the upper arm even when foreshortened.
    const cuff=mid(shoulder,elbow,.53),x=elbow.x-shoulder.x,y=elbow.y-shoulder.y;
    const edge=2.39/Math.max(4,Math.hypot(x,y));
    line(c,offset(cuff,-y*edge,x*edge),offset(cuff,y*edge,-x*edge),.91,'#e7f3ff');
    if(gk){
      limb(c,mid(elbow,wrist,.73),wrist,1.84,1.99,navy);
      limb(c,wrist,fist,2.13,2.48,white);
      line(c,wrist,mid(wrist,fist,.13),2.51,k.trim);
      oval(c,fist.x-.4,fist.y-.38,1.52,1.46,white[2]);
    }else{
      const hand=mid(wrist,fist,.71);
      oval(c,hand.x,hand.y,1.42,1.46,skin[1]);
      limb(c,wrist,fist,1.18,1.46,skin);
      line(c,offset(wrist,-.58,-.28),offset(hand,-.97,-.7),.86,skin[2]);
    }
  }
  function shirt(c,hip,neck,k,front,num){
    const x=neck.x-hip.x,y=hip.y-neck.y;
    c.save();c.translate(hip.x,hip.y);c.rotate(Math.atan2(x,y));
    c.scale(.8+.2*Math.abs(front),Math.hypot(x,y)/22);
    oval(c,0,.4,6.55,4.35,k.shorts[1]);
    path(c,'M-7 -1 Q-6 -4 -6.6 -7 L-8.1 -18.5 Q-7 -21 -2 -22 L3 -22 Q7 -21 8.1 -18.5 L6.2 -8 L6.9 -4 L6.5 -1 Q0 .35 -7 -1',
      light(c,-8,-16,8,-10,k.shirt));
    path(c,'M-8 -18 L-4 -10 -5 -6 5 -8 -5 -5 4 -3 -7 -1Z M6 -11 L0 -8 6 -9Z','#04164240');
    path(c,'M-4 -19 Q-1 -17 3 -18 L-3 -16 Z M-4 -5 L4 -6 -4 -4Z M2 -3 L6 -4 4 -3Z','#fff9e223');
    path(c,'M5 -19 L8 -18 6 -8 7 -1 5 -1 4 -9Z','#03193346');
    path(c,'M-7 -2.1 Q-1 -.6 6.8 -2.1 L6.6 -1 Q0 1 -7 -1Z',k.trim);
    path(c,'M-3.6 -22 Q0 -17 3.6 -22 L3.1 -22.7 Q0 -19.4 -3.1 -22.7Z','#f9fbff');
    path(c,'M-7.8 -19.4 L-4 -21.3 -3.6 -20.6 -7.3 -18.6Z M3.6 -20.6 L4 -21.3 7.6 -19.4 7 -18.6Z','#eaf6ff');
    c.fillStyle=k.digits;
    c.textAlign='center';c.textBaseline='middle';
    c.scale(.3+.7*Math.abs(front),1);
    if(front<-.12){
      c.font='bold 10px Arial,sans-serif';
      c.fillText(String(num),0,-12,11);
    }else{
      c.font='bold 5px Arial,sans-serif';
      c.fillText(String(num),0,-11,7.5);
      oval(c,3.6,-17,1.15,1.3,'#fbfcff');
      oval(c,3.6,-17,.66,.8,k.trim);
    }
    c.restore();
  }
  // Anonymous heads turned toward play. The back of the skull occludes
  // more of the jaw as the player faces the far touchline.
  function head(c,neck,skull,dx,dy,skin,cut){
    limb(c,offset(neck,0,.4),offset(skull,0,2),2.03,2.31,skin);
    c.save();c.translate(skull.x,skull.y);
    const side=dx<0?-1:1,prof=Math.abs(dx);
    c.scale(side,1);
    const shade=light(c,-4*side,-3,3*side,3,skin);
    path(c,'M-3.85 0 Q-4.6 -5.2 0 -5.2 Q4 -5 3.8 -.3 L3.28 3.18 Q2.4 4.93 .5 4.76 Q-2.8 3.6 -3.85 0Z',shade);
    if(dy>-.63){
      const profile=prof>.69;
      if(profile)path(c,'M3.4 -.5 L4.66 1.51 3.4 1.98Z',skin[1]);
      // Narrow brow, bridge and jaw planes keep the face readable on a turn.
      const x=profile?3.02:prof*2.3;
      for(const eye of profile?[x]:[x-1.48,x+1.48]){
        line(c,{x:eye-.71,y:-.38},{x:eye+.6,y:-.47},.45,'#382225bc');
        oval(c,eye,.2,.41,.26,'#291b24');
      }
      line(c,{x:x+.3,y:1.5},{x:x+.79,y:1.68},.46,'#4118277d');
      line(c,{x:x-.66,y:2.81},{x:x+.56,y:2.7},.44,'#532129a8');
      path(c,'M-3.7 .5 Q-2 4 3.3 3 L2 4.4 Q-.6 5.4 -2.7 2.7Z','#351b233b');
    }
    const hair=light(c,-4*side,-4,3*side,1,hairColors[cut]);
    const fall=clamp(.16-.86*dy+(cut===1?-.1:0),.05,1);
    c.beginPath();c.moveTo(-4.1,.1);
    if(cut===3){
      c.bezierCurveTo(-6,-1.2,-5.3,-4,-3.9,-4.2);
      c.quadraticCurveTo(-4.1,-6.3,-1.3,-6.1);
      c.quadraticCurveTo(.4,-7.9,2.47,-6);
      c.quadraticCurveTo(5.7,-6.1,4.21,-2.5);
    }else if(cut===4){
      c.quadraticCurveTo(-3.9,-5.3,.4,-5.4);
      c.lineTo(3.8,-6);c.quadraticCurveTo(5.2,-4.6,4.02,-2.7);
    }else if(cut===0){
      c.quadraticCurveTo(-4.8,-3.5,-2.2,-4.45);
      c.lineTo(-2.8,-5.31);c.quadraticCurveTo(.17,-5.1,2,-6.23);
      c.lineTo(1.64,-5.3);c.quadraticCurveTo(5,-6,4.1,-2.4);
    }else if(cut===2){
      c.bezierCurveTo(-5,-3.5,-2.9,-6.7,.8,-5.98);
      c.bezierCurveTo(1.6,-5.38,5.7,-6.5,4.25,-3);
    }else{
      c.bezierCurveTo(-4.48,-4.64,-1.55,-5.62,1.2,-5.1);
      c.quadraticCurveTo(4.1,-4.51,3.91,-2.36);
    }
    c.lineTo(3.56,-2.94+fall*4.8);
    c.quadraticCurveTo(.78,-2.6+fall*7,-.44,-2.2+fall*6);
    c.lineTo(-1.7+dy,1.22);c.lineTo(-3.3,1.74+fall*.89);
    c.closePath();c.fillStyle=hair;c.fill();
    if(cut===5)oval(c,-3.9*prof,-3.75,2.22,2.06,hair);
    if(cut===4||cut===2)path(c,'M-2.2 -4.1 Q1 -5.35 3.4 -4.3 L.6 -4.6Z',hairColors[cut][2]);
    if(prof>.18)oval(c,-3.6+prof*2.64+Math.min(0,dy)*2.84,.39,.79,1.13,skin[1]);
    c.restore();
  }
  function shadow(c,hip,neck,skull,legs,arms,dive,save,shade,sun){
    // A lateral dive can carry the keeper well beyond the planted foot.
    // Project each joint down from its own height instead of flattening the
    // whole silhouette at the old standing position.
    const cast=(pt,h)=>offset(pt,h*.41,h*1.205);
    const level=(pt,h)=>save?(1-dive)*Math.max(0,-pt.y)+dive*h:Math.max(0,-pt.y);
    // The same sunlight reaches the heel, knee, shoulder and hand.
    // Blend out of the running skeleton as the pose changes into a save,
    // tackle or celebration with its own contact targets.
    const high=(pt,h)=>Math.max(0,-pt.y+sun.weight*(h+pt.y));
    const waist=sun?high(hip,sun.waist):level(hip,save?.waist??8);
    const chest=sun?high(neck,sun.chest):level(neck,save?.chest??10);
    const base=cast(hip,waist),collar=cast(neck,chest);
    const crown=cast(skull,chest+Math.max(0,neck.y-skull.y));
    if(!save&&legs.some(l=>l.lift<2))oval(c,0,.9,8,2.6,'#071e2834');
    else if(waist<12)oval(c,base.x,base.y,8.6,4.4,'#071e283a');
    for(const l of legs){
      if(l.heel<7.35)oval(c,l.ankle.x,l.ankle.y+l.heel,4.8,1.68,'#06182667');
      else if(sun&&l.lift<1.5)oval(c,l.toe.x,l.toe.y+1.7,3,1.2,'#06182667');
    }
    // Sun high to the left. A single filled silhouette avoids overprinting
    // at the overlapping shoulder, elbow and knee joints.
    c.beginPath();
    function part(a,b,r){
      const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1;
      const size=save ? .78 : .56;
      const x=dy*r/d*size,y=-dx*r/d*size;
      c.moveTo(a.x+x,a.y+y);c.lineTo(b.x+x,b.y+y);
      c.quadraticCurveTo(b.x-y*1.4,b.y+x*1.4,b.x-x,b.y-y);
      c.lineTo(a.x-x,a.y-y);
      c.quadraticCurveTo(a.x+y*1.4,a.y-x*1.4,a.x+x,a.y+y);c.closePath();
    }
    part(base,collar,7);part(collar,crown,3);
    c.moveTo(crown.x+3.1,crown.y);c.arc(crown.x,crown.y,3.1,0,tau);
    for(const l of legs){
      const knee=cast(l.knee,sun?high(l.knee,l.kneeHeight):level(l.knee,6));
      const heel=cast(l.ankle,l.heel);
      part(cast(l.hip,waist),knee,3.6);part(knee,heel,2.5);
      part(heel,cast(l.toe,1.6+l.lift),2.1);
    }
    for(const a of arms){
      const elbow=cast(a.elbow,sun?high(a.elbow,a.elbowHeight):level(a.elbow,chest*.72));
      const root=cast(a.shoulder,chest-(sun?3.2*sun.weight:0));
      const hand=sun?high(a.fist,a.handHeight):level(a.fist,save?.hand??5);
      part(collar,root,3.4);part(root,elbow,2.8);
      part(elbow,cast(a.fist,hand),2.1);
    }
    if(shade){c.save();c.globalAlpha*=1-shade*.82}
    c.fillStyle=save?'#0719256a':'#07192552';c.fill();
    if(shade)c.restore();
  }

  // The full pitch can put a 1.78 m player in six CSS pixels. Keep the same
  // animated joints and silhouette there, but skip subpixel gradients, fabric
  // folds, lettering and seams. Shirt numbers are still on the pitch overlay.
  function distant(c,kit,skin,hip,neck,skull,legs,arms,gk,dive,pixels,dx,dy,cut,num,front,save,shade,sun){
    const tiny=pixels<13;
    const shirtColor=gk?kit.shirt[2]:kit.shirt===blue?'#0053fa':'#ff6c0f';
    const boots='#0c1830';
    if(pixels>=18||save)shadow(c,hip,neck,skull,legs,arms,dive,save,shade,sun);
    else{
      oval(c,0,1,11,3.6,'#03142190');
      if(shade){c.save();c.globalAlpha*=1-shade*.82}
      line(c,{x:0,y:1},{x:skull.x*dive-skull.y*.39*(1-dive),
        y:skull.y*(1.2*dive-.2)+4*dive},tiny?8:9,'#00172868');
      if(shade)c.restore();
    }
    function sleeve(a){
      const {shoulder,elbow,wrist,fist}=a;
      const fabric=gk?kit.shirt:a.skin||skin;
      c.beginPath();c.moveTo(shoulder.x,shoulder.y);
      c.lineTo(elbow.x,elbow.y);c.lineTo(fist.x,fist.y);
      c.lineWidth=tiny?5.1:3.8;c.strokeStyle=tiny?(gk?shirtColor:skin[1]):fabric[0];c.stroke();
      if(!tiny){
        line(c,shoulder,elbow,3.3,fabric[1]);
        line(c,offset(elbow,-.5,-.2),wrist,2.77,fabric[1]);
        line(c,wrist,fist,2.6,fabric[2]);
      }
      line(c,shoulder,mid(shoulder,elbow,.52),tiny?6.8:5.84,a.kit?a.kit.shirt[1]:shirtColor);
      if(!tiny)line(c,offset(shoulder,-.68,-.5),offset(mid(shoulder,elbow,.45),-.68,-.5),2.1,kit.shirt[2]);
      if(gk)oval(c,fist.x,fist.y,2.7,3,'#fafaff');
    }
    if(!dive)sleeve(arms[0]);
    for(const l of legs){
      const cloth=l.kit||kit,flesh=l.skin||skin;
      line(c,l.ankle,l.toe,tiny?4.5:3.96,boots);
      line(c,l.ankle,l.knee,tiny?6:4.38,tiny?kit.sock[1]:cloth.sock[0]);
      if(!tiny){
        line(c,mid(l.knee,l.ankle,.12),offset(l.ankle,-.38,-.4),3.47,cloth.sock[1]);
        line(c,mid(l.knee,l.ankle,.14),mid(l.knee,l.ankle,.4),3.6,cloth.sock[2]);
        line(c,mid(l.ankle,l.toe,.23),l.toe,2.41,l.boot[2]);
      }
      line(c,l.hip,l.knee,5.8,tiny?skin[1]:flesh[0]);
      if(!tiny)line(c,mid(l.hip,l.knee,.4),offset(l.knee,-.57,-.5),4.3,flesh[1]);
      line(c,l.hip,mid(l.hip,l.knee,.54),8,tiny?kit.shorts[1]:cloth.shorts[0]);
      if(!tiny)line(c,offset(l.hip,-.6,-.52),offset(mid(l.hip,l.knee,.53),-.6,-.52),6.6,cloth.shorts[1]);
    }
    // Keep contrast against both cuts of the grass, including a green GK.
    if(tiny){
      const shoulder=mid(neck,hip,.28),waist=mid(neck,hip,.76);
      line(c,waist,shoulder,16,kit.shirt[0]);
      line(c,offset(waist,-.6,-.8),offset(shoulder,-.6,-.8),13,shirtColor);
    }else{
      const x=neck.x-hip.x,y=hip.y-neck.y;
      c.save();c.translate(hip.x,hip.y);c.rotate(Math.atan2(x,y));
      c.scale(.88+.12*Math.abs(front),Math.hypot(x,y)/22);
      oval(c,0,.4,6.55,4.35,kit.shorts[1]);
      path(c,'M-7 -1 L-8 -19 Q0 -24 8 -19 L6.3 -8 7 -1 Q0 1 -7 -1Z',kit.shirt[0]);
      path(c,'M-7.2 -1 L-8 -19 Q-.1 -24 6 -19 L3 -5 -3 -2Z',shirtColor);
      path(c,'M-8 -19 L-1 -21 -4 -17 -4 -6 -6 -5Z',kit.shirt[2]);
      path(c,'M-7 -2.7 Q1 -1.2 6 -2.7 L6.4 -1 Q-1 .5 -7 -1Z',kit.trim);
      if(pixels>=22){
        path(c,'M-6 -19 L0 -21 6 -19 5 -18 0 -19 -5 -18Z','#f8ffffbd');
        if(front<-.38){
          c.scale(Math.max(.62,-front),1);
          c.fillStyle=kit.digits;c.font='bold 10px Arial,sans-serif';
          c.textAlign='center';c.textBaseline='middle';c.fillText(String(num),0,-11,10.8);
        }
      }
      c.restore();
      line(c,neck,skull,4.38,skin[1]);
    }
    if(dive)sleeve(arms[0]);
    sleeve(arms[1]);
    oval(c,skull.x,skull.y,4.16,4.92,tiny?skin[1]:skin[0]);
    if(!tiny)oval(c,skull.x+dx*.84,skull.y+.17,3.5,4.23,skin[1]);
    const back=clamp(-dy);
    if(cut===5)oval(c,skull.x-3.9*dx,skull.y-3.75,2.34,2.26,hairColors[cut][1]);
    oval(c,skull.x-.47*dx,skull.y-2.1+back,cut===3?4.94:4.33,
      3.3+back+(cut===2?.53:cut===3?1.05:cut===1?-.31:0),hairColors[cut][1]);
  }

  // A low dive reaches from the planted feet, through the hips and shoulders
  // to the gloves. Translate the torso on a stretch instead of elongating an
  // arm. The ball may be travelling directly towards or away from the camera.
  function savePose(x,y,height){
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
    // A high catch starts at the shoulder and straightens the knees.
    // Lift the feet only for the part a standing reach cannot cover.
    const high=smooth((height-46)/25),jump=clamp(height-73,0,18);
    if(high){
      const across=clamp(x*.59,-16,16);
      hip=mid(hip,{x:across*.51,y:-34-jump},high);
      neck=mid(neck,{x:across,y:-56-jump},high);
    }
    return {hip,neck,ux,uy,jump,high,waist:(1-high)*(17-fall*13)+high*(34+jump),
      chest:(1-high)*(27-fall*19)+high*(56+jump),hand:height};
  }

  // A keeper commits to the line of the shot. After a miss the ball can
  // travel several metres behind him, while his dive continues across the
  // goalmouth. Decompose the projected ball into ground position and height
  // so a shot at the far post is not mistaken for a jump straight upwards.
  function divePose(x,y,height,p,home,pose){
    const depth=pose.depth||.9,skew=pose.skew||0;
    const lateral=(y+height)/depth,forward=(x-lateral*skew)*home;
    const land=Math.max(smooth((25-forward)/110),pose.landing||0);
    const read=clamp((p.vy||0)*.73,-20,20)*smooth((forward-10)/74);
    const aim=clamp((lateral+read)/48,-1,1);
    const reach=home*(.88-.39*Math.abs(aim));
    const size=Math.hypot(reach,aim),fx=reach/size,fy=aim/size;
    const ux=fx+fy*skew,uy=fy*depth;
    const ground=(along,across,h)=>({
      x:along*ux+across*(fx*skew-fy),y:along*uy+across*fx*depth-h
    });
    const air=1-land,loft=clamp(height,0,55)*air;
    const waist=6+air*4+.31*loft,chest=7+air*3+.62*loft,hand=3.5+loft;
    const shift=10+7*land,span=Math.sqrt(Math.max(140,22*22-(chest-waist)**2));
    const hip=ground(shift,0,waist),neck=ground(shift+span,0,chest);
    const target=ground(shift+span+29,0,hand);
    const high=smooth((height-46)/24)*(1-smooth((10-forward)/95))*(1-smooth((forward-25)/64))*(1-(pose.landing||0));
    if(high){
      const point=ground(24,0,height);
      const catchPose=savePose(point.x,point.y,height);
      return {hip:mid(hip,catchPose.hip,high),neck:mid(neck,catchPose.neck,high),high,
        waist:waist+(catchPose.waist-waist)*high,chest:chest+(catchPose.chest-chest)*high,
        hand:hand+(height-hand)*high,jump:catchPose.jump,ux,uy,land,target:mid(target,point,high)};
    }
    return {hip,neck,ux,uy,waist,chest,hand,target,land};
  }

  // Use one reach from the last approach through the actual impact. Work
  // in a vertical plane through the gloves, then project it. On the way
  // down follow a held ball, or keep the parry direction as it rebounds.
  function glovePose(a,pose,home,bx,by,height,p){
    const g=window.PitchScale,k=1/g.bodyScale;
    const x=a.x*k,y=a.y*k,d=Math.hypot(x,y);
    const fx=d?x/d:home,fy=d?y/d:0;
    const ux=fx+fy*(pose.skew||0),uy=fy*(pose.depth||.93);
    const point=(r,h)=>({x:ux*r,y:uy*r-h});
    const age=a.age||0,land=smooth((age-.05)/.22)*(1-(a.follow||0));
    const h=a.hold?height:4+((a.z+g.ball)*k-4)*(1-land);
    const rise=smooth((h-5)/61),wide=smooth((d-38)/24);
    const jump=clamp(h-72,0,18)+wide*rise*14;
    const waist=7.5+26.5*rise+jump,chest=waist+1.8+19.8*rise;
    const span=Math.sqrt(22**2-(chest-waist)**2);
    const slide=clamp(d-18-span,0,24+10*rise)*(1-land*.62);
    const hip=point(slide,waist),neck=point(slide+span,chest);
    const target=a.hold?{x:bx,y:by}:point(d+4*land,h);
    const result={hip,neck,ux,uy,target,waist,chest,hand:h,jump,land,
      high:rise,grip:a.hold?1-smooth((age-.27)/.17):0,
      brace:a.hold?0:land*(.5+.5*(a.dive||1))};
    // A shot just outside the gloves can turn into a miss. Carry the
    // original dive through the boundary instead of changing poses there.
    if(a.age==null&&a.weight<1&&pose.dive){
      const other=divePose(bx,by,height,p,home,pose);
      const mix=a.weight/Math.max(a.weight,pose.dive);
      for(const key of ['hip','neck','target'])result[key]=mid(other[key],result[key],mix);
      for(const key of ['ux','uy','waist','chest','hand','jump','land','high'])
        result[key]=result[key]*mix+(other[key]||0)*(1-mix);
      result.brace=(.25+.75*other.land)*(1-(other.high||0))*(1-mix);
    }
    return result;
  }

  // The ball controller touches on alternate half-turns of p.step. During
  // support, travel backwards exactly as fast as the body moves forwards.
  // The return arc joins both ends of that line with matching velocities.
  function footfall(phase,side,speed,eleven,quick=false){
    const cycle=(phase/Math.PI+(side>0?3.5:2.5))%2;
    const length=eleven?(.72+1.28*speed)*67/1.78/(quick?2:1):Math.PI/(.107-.0237*speed);
    const stance=1.05-.57*speed,lead=length*stance*(quick?.49:.46-.08*speed);
    const swing=clamp((cycle-stance)/(2-stance));
    const arc=Math.sin(Math.PI*swing);
    // Reverse each boot under the hip. Bound the overshoot so that the
    // knee remains flexed instead of snapping straight during recovery.
    const span=length*(2-stance),back=lead-length*stance;
    const heel=back-span*.042,reach=lead+span*.064;
    let travel=lead-length*cycle;
    if(swing>0){
      if(swing<.084)travel=heel+span*.042*(1-swing/.084)**2;
      else if(swing>.872)travel=reach-span*.064*((swing-.872)/.128)**2;
      else travel=heel+(reach-heel)*smooth((swing-.084)/.788);
    }
    // Roll over the toe before the heel recovers under the pelvis.
    const rock=smooth((cycle/stance-.57)/.43)*(1-smooth(swing/.52));
    const lift=arc*(6+13*speed)*(1.21-.69*swing);
    return {cycle,lead,travel,rock,lift,curl:arc*(1-swing)};
  }

  // Jockey a nearby opponent. Open the hips to the ball at walking pace,
  // then turn into the recovery run. Interpolate on the unit circle so
  // that the pose does not flip as play crosses the far shoulder.
  function markHeading(angle,watch,mark,side){
    const yaw=watch-angle,x=Math.cos(yaw),y=Math.sin(yaw);
    // When retreating straight back, pivot over a preferred shoulder.
    const pivot=side*mark*(1-mark)*(1-x);
    return angle+Math.atan2(mark*y+pivot,1-mark+mark*x);
  }

  // Keep the release in pitch coordinates. A deflection can end a pass
  // before the kicker finishes the swing, and a replay can be scrubbed
  // in either direction. Neither the live ball nor the last frame is used.
  function strikePose(p,kick,eleven,dx,dy){
    const a=p.strike,actor=p.source||p,unit=eleven?67/1.78:35;
    const side=a.side===-1?-1:1;
    const shot=a.kind==='shoot',lob=a.kind==='loft';
    const pass=!shot&&!lob,force=clamp(a.power||0);
    const header=a.height>1.22;
    const driveShot=eleven&&shot&&!header;
    // The boot is already moving when the ball leaves. Keep its speed
    // through impact and brake at the top of the follow-through.
    const weight=smooth(kick/.66),u=clamp((1-kick)/.34);
    const arc=driveShot?u+u*u*(1-u):smooth(u);
    const z=clamp(a.height||0,0,1.22)*unit;
    // The striking boot arrives behind the ball. The instep sweeps across
    // on a pass, under a chipped ball, or up through a driven shot.
    const x=(a.x||0)*unit,y=(a.y||0)*unit;
    const forward=dx*x+dy*y,wide=dx*y-dy*x;
    let reach=clamp(forward-(pass?8:10),-17,21),across=clamp(wide,-13,13);
    let shift=0;
    if(driveShot){
      // Open the boot to meet a square pass. Keep the instep behind the
      // departing ball, even on a volley arriving across the body. Carry
      // the pelvis over long reaches without moving the support boot.
      const flank=smooth((Math.abs(wide)-7)/17);
      reach=forward-10+3.6*flank;
      across=wide-side*(1+2.3*flank);
      const distance=Math.hypot(reach,across);
      const limit=Math.min(1,33/(distance||1));
      reach*=limit;across*=limit;
      shift=smooth((distance-15)/15)*(1-arc);
    }
    const through=a.kind==='through';
    const lift=through?10+4*force:pass?6+4*force:lob?23+4*force:15+9*force;
    const extension=through?25:pass?22:29;
    // At speed the hips travel past the support boot until it rolls off
    // its toe. Release the plant before the leg can hyperextend.
    const scale=eleven?1/window.PitchScale.bodyScale:1;
    const ox=((a.ox??actor.x)-actor.x)*scale,oy=((a.oy??actor.y)-actor.y)*scale;
    const hold=Math.min(1,15/(Math.hypot(ox,oy)||1));
    return {side,weight,arc,header,pass,
      shiftF:clamp((reach+5)*.5,-12,12)*shift,shiftS:clamp((across-side*5)*.5,-12,12)*shift,
      dip:shift*(3.8-7*smooth((z-12)/20)),
      drive:through?.68:pass?.5:lob?.85:.8+.2*force,
      lean:header?6+6*arc:lob?-5:pass?2:3-5*arc,
      rise:header?clamp((a.height+.11)*unit-56,-6,13):0,
      forward:reach+(extension-reach)*arc,
      across:across*(1-arc)-side*(pass?2:5)*arc,
      lift:z*(1-arc)+Math.max(lift,z*.82)*arc,
      plant:5+(ox*dx+oy*dy)*hold,brace:(oy*dx-ox*dy)*hold};
  }

  // Project a local skeleton: forward, across the shoulders, height.
  // The stride phase comes from distance travelled, not a wall-clock loop.
  window.drawFootballer=function drawFootballer(c,p,t=0,scale=1,contact=null,pose={}){
    const team=p.team===1?1:0,gk=!!p.gk,num=p.num||0;
    const eleven=pose.eleven,pixels=pose.pixelHeight??67*scale;
    // Stable personal details follow each shirt number through lineup
    // swaps, camera zooms and replay, independent of the simulation RNG.
    const kit=kits[team+(gk?2:0)],id=num+team*19;
    const skinIndex=(id*5+Math.floor(id/6))%skins.length;
    const skin=skins[skinIndex];
    const cut=cuts[id%cuts.length],boot=boots[(id+Math.floor(id/7))%boots.length];
    const cheer=!!p.celebrate&&!contact;
    const ball=contact||pose.ball;
    const r=(pose.ballRadius||12.5)/scale;
    const bx=ball?(ball.x-p.x)/scale:0,by=ball?(ball.y-p.y)/scale:0;
    const height=ball?.base==null?0:(ball.base-ball.y)/scale;
    const home=team?-1:1;
    const headX=gk?home:contact?bx:p.dx||0,headY=gk?(pose.shade??p.dy??0)*.46:contact?by:p.dy||0;
    const facing=Math.atan2(headY,headX||(!headY?home:0));
    const speed=clamp(p.speed||0);
    const scan=eleven&&!gk&&pose.watch!=null&&!ball&&!cheer&&!p.throwIn&&!(p.throwTime>0)&&
      !(p.kick>0||p.tackle>0||p.recover>0||pose.reaction>0||pose.receive!=null);
    const mark=scan&&pose.marking!=null?smooth((25-pose.marking)/14)*(1-smooth((speed-.37)/.41)):0;
    const prep=eleven&&!gk&&!contact&&!p.kick&&pose.windup;
    const set=prep?smooth(pose.load/.8):0;
    const heading=prep?markHeading(facing,prep.heading,set,prep.side):
      mark?markHeading(facing,pose.watch,mark,id%2?1:-1):facing;
    const dx=Math.cos(heading),dy=Math.sin(heading);
    const project=(f,s,h)=>({x:f*dx-s*dy,y:.56*(s*dx+f*dy)-h});
    const ground=(f,s,h,fold=0)=>{
      const y=f*dy+s*dx,depth=pose.depth||.56;
      return {x:f*dx-s*dy+y*(pose.skew||0)*(1-fold),y:y*(depth+(.56-depth)*fold)-h};
    };
    const ready=clamp(pose.ready||0),trap=clamp(pose.trap||0);
    const tossing=!!p.throwIn||p.throwTime>0;
    const release=tossing&&!p.throwIn?clamp(1-p.throwTime/.4):0;
    const overhead=tossing?1-smooth(release):0;
    const kick=contact||cheer||tossing?0:clamp(p.kick||0);
    const load=contact||cheer||tossing?0:clamp(pose.load||0);
    const tackle=clamp((p.tackle||0)/.34);
    const lunge=Math.sin(tackle*Math.PI)**2;
    const gloves=eleven&&gk&&!p.feetOnly&&pose.gloves;
    const dive=gloves?(gloves.age!=null?gloves.weight:Math.max(pose.dive||0,gloves.weight)):
      gk&&ball&&!p.feetOnly?(contact?clamp((.48-(p.saveAge||0))/.26):clamp(pose.dive||0)):0;
    // Show the short adjustment steps too. Keep phase tied to ground
    // travel and settle into the same low stance used for the first touch.
    const meet=gk?0:Math.max(trap,smooth(pose.receive||0)*(1-.65*speed));
    // Ease out of the ready stance after the whistle. Defeated players
    // fold at the hips, others catch their breath or salute the stand.
    const reaction=smooth(pose.reaction||0);
    const goal=pose.goalAge!=null,hero=pose.hero,age=pose.goalAge;
    // One short jump from the scorer. Load the legs on the last step,
    // tuck the knee in flight and compress again on landing.
    const flight=hero?clamp((age-.57)/.46):0,leap=4*flight*(1-flight);
    const dip=hero?Math.sin(Math.PI*clamp(age<.8?(age-.34)/.23:(age-1.03)/.27))**2:0;
    const sink=goal&&gk&&pose.outcome<0?6*smooth((age-.32)/.4):0;
    const dismay=goal&&!gk&&pose.outcome<0&&id%3===1;
    const bow=pose.outcome<0?reaction*(dismay?.14:.77+.11*(num%3)):0;
    const salute=pose.outcome>0?reaction:0;
    const stance=gk ? (.32+ready*.68)*(1-reaction) : load*.36+meet*.3;
    const strideSpeed=pose.receive!=null ? .18 : .29-.11*meet-.17*mark;
    const action=kick&&p.strike?strikePose(p,kick,eleven,dx,dy):null;
    const footSide=action?.side||prep?.side||1;
    const strike=action?.weight??kick;
    const run=cheer||contact?0:smooth(speed/strideSpeed)*(1-stance*.49)*(1-strike)*(1-overhead)*(1-lunge)*(1-leap);
    const phase=p.step||0,wave=Math.sin(phase);
    // Project actual momentum onto the facing axes. A change of direction
    // starts with a braking step, often sideways or backwards, while the
    // shoulders and gaze already face the new lane.
    const vx=p.vx||0,vy=p.vy||0,v=Math.hypot(vx,vy);
    const along=v?(dx*vx+dy*vy)/v:1,cross=v?(dx*vy-dy*vx)/v:0;
    const turn=cross*run,brake=run*(1-along)*.5*(1-.74*mark);
    // Two short steps per ordinary stride. The twice-as-fast phase and
    // half-length support travel leave the planted toe on the same turf.
    const quick=Math.min(1,mark*1.65)*smooth((.95-along)/.7);
    const sideStep=quick*Math.abs(turn);
    // The same speed can mean a first step, an easy jog or a hard stop.
    // Resolve acceleration along the actual run for effort, and across
    // the torso for the lean into a cut. These are recorded pitch values.
    const gait=eleven&&!gk&&!tossing&&!(p.recover>0)&&!tackle&&pose.receive==null?
      run*(1-mark)*(1-meet)*(1-load)*(1-reaction)*smooth(1-kick/.34):0;
    const sprint=gait*smooth((speed-.45)/.49),jog=gait-sprint;
    const accelX=p.ax||0,accelY=p.ay||0;
    const thrust=v?(vx*accelX+vy*accelY)/v:0;
    const drive=gait*clamp(thrust/8.5),stop=gait*clamp(-thrust/11);
    const pitch=gait*clamp((dx*accelX+dy*accelY)/9,-1,1);
    const bank=gait*clamp((dx*accelY-dy*accelX)/9,-1,1);
    // Carry the pelvis over the support leg and drop the opposite hip.
    // The shoulder on that side lifts as the arm comes forward.
    const support=gait*Math.sin(phase-.66);
    const stumble=cheer||contact||tossing||!p.recover?0:(1-reaction)*Math.sin(Math.PI*clamp(p.recover/.38))**2;
    const stride=Math.sin(phase+.24)*run*(.36+.64*speed)*along*(1-.77*quick);
    const windup=load*(1-kick);
    const nod=action?.header?strike:0;
    const swing=action?(strike-nod)*(.68+.32*action.arc)*action.drive:Math.sin(Math.PI*kick*.67);
    const follow=Math.sin(Math.PI*kick)**2;
    const strikeLift=action?(strike-nod)*action.lift:follow*9+3*swing;
    // The impact height distinguishes a stooping header from a jumping
    // one. Fold the knees for a low ball and land both feet after a rise.
    const rise=action?nod*action.rise:0;
    const jump=cheer&&t?Math.max(0,Math.sin(t*8+num))*7:Math.max(0,rise)+9.8*leap;
    const breath=t ? .35*Math.sin(t*3+num) : 0;
    const bounce=run*(.8+.65*speed)*((1-quick)*Math.cos(2*phase-1.47)+quick*.56*Math.cos(4*phase-1.47));
    // A small shift of weight keeps stationary teammates from all holding
    // precisely the same pose. Suppress it while controlling or striking.
    const still=cheer||contact?0:1-clamp(run+strike+swing+windup+trap+dive+overhead+lunge+stumble);
    const rest=still*Math.sin(.84*t+num*1.76+team);
    const hipHeight=34+bounce*(1-.29*jog-.33*stop)+.4*rest-5.2*stance-1.52*run+jump+Math.min(0,rise)-1.9*windup-11*lunge-
      1.7*drive-4.3*stop-1.8*bank*bank-4.4*dip-sink-
      2.1*turn*turn-3.4*bow-2.6*brake-3*stumble-(action?strike*(3+action.dip):0)-2*nod-3.5*mark;
    const style=(id%5-2)*.5;
    const lean=1.8+rest*1.1+run*(1.8+(3.3+.73*style)*speed)+stance*3+windup*4.5+(action?action.lean*strike:-5*swing)+
      6.3*pitch+1.5*drive-1.95*jog+.35*sprint-.6*support*support+3.4*dip-1.9*leap+
      overhead*(15*smooth(release/.5)-5)+lunge*4+12*bow-3*salute-6*brake+7*stumble+mark*(3.1-1.6*run);
    const shift=1.4*rest-.8*stride-turn*1.6-footSide*2.6*swing+mark*turn*3.2+.95*quick*run*Math.sin(2*phase)
      +1.65*support+1.45*bank;
    const chestHeight=hipHeight+22+breath-.026*lean*lean-.7*bank*bank;
    let hip=project(0,shift,hipHeight);
    let neck=project(lean,shift-footSide*1.8*swing+footSide*windup-turn*(4.8-6.6*mark)+5.4*bank-.76*support,
      chestHeight);
    if(action?.shiftF||action?.shiftS){
      const move=ground(action.shiftF,action.shiftS,0);
      hip=offset(hip,move.x,move.y);
      neck=offset(neck,move.x*.7,move.y*.7);
    }
    if(eleven&&!gk){
      // As the leading foot lands towards the camera, carry the pelvis with
      // it. Without this shift the ankle can reach the ball only by stretching.
      const shift=ball?Math.max(clamp((by-5)*.58,0,9)*trap,8*run*clamp(dy)):
        gait*clamp(dy*along+dx*cross)*(4-1.8*Math.cos(2*phase));
      hip.y+=shift;neck.y+=shift;
    }
    // For a stop, drop to the flight path and extend *towards* the ball.
    // Preserve its real offset including balls that pass at knee height.
    const diveSide=bx<0?-1:bx>0?1:home;
    const settle=contact&&t?Math.sin(Math.PI*clamp((pose.age||0)/.26)):0;
    const save=gloves&&dive?glovePose(gloves,pose,home,bx,by,height,p):eleven&&dive&&ball?
      contact?savePose(bx,by,height):divePose(bx,by,height,p,home,pose):null;
    if(save){
      const reach=save.target;
      if(reach){
        // Rotate through a side-on pose during take-off and recovery.
        // Interpolating the two endpoints alone collapses the torso when
        // it turns from upright to facing down the screen.
        const tilt=Math.atan2(neck.x-hip.x,hip.y-neck.y);
        const y=save.hip.y-save.neck.y;
        // When diving down-screen from a high catch the shoulders pass
        // directly over the hips in projection. Keep the chest on the
        // pitch side instead of flipping the torso through a half-turn.
        const x=home*Math.max(home*(save.neck.x-save.hip.x),11*smooth((20-y)/15));
        const angle=Math.atan2(x,y)-tilt;
        const twist=tilt+dive*Math.atan2(Math.sin(angle),Math.cos(angle));
        const span=22+(clamp(Math.hypot(x,y),16,24)-22)*dive;
        hip=mid(hip,save.hip,dive);
        neck=offset(hip,span*Math.sin(twist),-span*Math.cos(twist));
      }else{
        hip=mid(hip,save.hip,dive);
        neck=mid(neck,save.neck,dive);
      }
    }else if(dive&&ball){
      const across=clamp(Math.abs(bx)/25);
      const low=clamp((by+28)/32);
      const drop=low*(17+8*across);
      hip=mid(hip,{x:-diveSide*5,y:-26+drop*.79+clamp(by,0,34)*.54},dive);
      const angle=diveSide*(.14+across*(.27+low*.81)+.04*settle);
      neck=mid(neck,offset(hip,Math.sin(angle)*20,-20*Math.cos(angle)+low*3),dive);
    }
    // Scan the ball with the head first, keeping the torso and boots free
    // to face a different direction when checking a run or changing lanes.
    const view=(pose.watch??heading)-heading;
    const look=Math.atan2(Math.sin(view),Math.cos(view));
    // Check the passing lane between strides. Tie a glance to distance,
    // so a stopped player or a paused replay never keeps turning his head.
    const check=scan?run*(1-mark)*smooth((Math.cos(phase*.39+id*1.6)-.05)/.86):0;
    let gaze=heading+(scan?clamp(look,-1.22,1.22)*(1-.16*speed-.63*check)*smooth((Math.PI-Math.abs(look))/.47):
      clamp(look,-.86,.86)*(ball||tossing||cheer?0:gk?.46:.82-.38*speed));
    if(pose.goalLook!=null){
      const angle=pose.goalLook-heading;
      gaze+=reaction*(heading+clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-1.2,1.2)-gaze);
    }
    const gx=Math.cos(gaze),gy=Math.sin(gaze);
    let skull=offset(neck,(neck.x-hip.x)*.17+gx*1.27+dx*bow*3,-6.1+gy*.5+trap*1.3+overhead*.5+bow*3);
    const span=save?Math.hypot(neck.x-hip.x,neck.y-hip.y)||1:1;
    const ax=(neck.x-hip.x)/span,ay=(neck.y-hip.y)/span;
    if(save)skull=mid(skull,offset(neck,ax*6.4+gx,ay*6.4-1.2),dive);
    const legs=[],arms=[];
    // Counter-rotation of the shoulders. The shoulders open towards the
    // camera when waiting for a pass, then square up into a sprint.
    const opening=clamp(Math.sin(view)*meet,-1,1);
    const yaw=heading+dx*(.45+.23*rest-.29*run)*(1-overhead)*(1-.76*mark)+.38*stride-.36*windup+
      .53*footSide*swing+.18*turn+.54*opening+stride*(.08*sprint+.14*drive-.12*jog);
    const pelvis=heading+dx*.34*(1-run)-stride*(.24+.08*sprint+.07*drive)+.3*windup-.35*footSide*swing+.56*turn+.18*opening;
    const trapSide=(p.touchY||0)*dx-(p.touchX||0)*dy<0?-1:1;
    const front=Math.sin(yaw),across=Math.cos(yaw);
    for(const side of [-1,1]){
      const step=side*wave,foot=footfall(phase,side,speed,eleven);
      if(gait){
        // Start support under a consistent point ahead of the pelvis.
        // Correct the distance already covered before a change of speed,
        // then ease back to the recovery arc as the heel comes up.
        const bias=clamp((side<0?p.leftPlant:p.rightPlant)||0,-.28,.28);
        const planted=1-smooth((foot.cycle-.56)/.42)+smooth((foot.cycle-1.58)/.42);
        foot.travel+=gait*planted*((.36+bias)*67/1.78-foot.lead);
      }
      if(quick){
        const short=footfall(phase*2,side,speed,true,true);
        foot.travel+=(short.travel-foot.travel)*quick;
        foot.lift+=(short.lift*.51-foot.lift)*quick;
        foot.rock+=(short.rock*.36-foot.rock)*quick;
        foot.curl+=(short.curl*.36-foot.curl)*quick;
      }
      const shuffle=gk&&pose.shuffle;
      const roll=run*(foot.rock+foot.curl)*(shuffle?.23:1-.78*brake);
      const hitting=side===footSide;
      // Recover the heel higher under the hips at speed. Lower and widen
      // the recovery step to regain balance when slowing or changing lane.
      const lift=jump+leap*(side>0?11:3)+run*foot.lift*(shuffle?.24:1-.62*brake)*
        (1-.25*jog+.19*sprint-.28*stop)+(side===trapSide?trap*2:0)+
        (hitting?strikeLift+windup*12+lunge*1.3:0);
      const stagger=(num%5-2)*.5;
      const spread=5.5+stance*4.8-(shuffle?.4:2.6)*run+stagger*.51*(1-run)+overhead*1.1+
        3.25*mark+4.65*sideStep;
      let travel=run*foot.travel*along+leap*(side>0?9:-7)+side*Math.abs(turn)*5+
        (hitting?-16*windup+24*lunge:1.7*windup-15*lunge);
      let lateral=side*spread+turn*foot.travel+side*foot.curl*(4*stop+5*Math.abs(bank));
      // On recovery the heel sweeps just outside the line of the
      // support foot. The curve has zero velocity at both ends and does
      // not move either planted toe, even on a diagonal or during a cut.
      const recover=foot.curl**2*3*(.48*jog+sprint)*along**2;
      lateral+=side*recover*2.7;
      if(action&&!action.header){
        travel+=strike*(hitting?action.forward:action.plant);
        lateral+=strike*(hitting?action.across-side*spread:action.brace);
      }else travel+=hitting?20*swing:-2*swing;
      if(set){
        // Bring the supporting boot alongside the ball before contact.
        // Keep the short running adjustment while dribbling onto a shot.
        travel+=(hitting?-9-travel:5-travel)*set*(1-.66*run);
      }
      if(shuffle&&!action){
        travel=run*step*4;
        lateral=side*spread+clamp(foot.travel*.27,-5,5)*Math.sign(p.vy||1)*dx;
      }
      // Feet stagger in the ready pose, square to the run at speed.
      travel-=dx*side*(1-run)*(gk?6:4.5+1.4*stagger)*(action?1-strike:1-swing)*(1-windup)*(1-lunge)*(1-overhead);
      // Kickoffs and restarts begin halfway through left support. Pivot
      // on the staggered standing boot until that first push-off, even
      // while the running pose is still blending in from rest.
      if(gait&&side<0&&phase>=0&&phase<Math.PI*.5&&p.leftPlant!=null){
        const planted=(1-smooth((foot.cycle-.8)/.2))*gait/run;
        const distance=(foot.cycle*(.72+1.28*speed)-.36-p.leftPlant)*67/1.78;
        travel+=planted*(dx*(4.5+1.4*stagger)-along*distance-travel);
        lateral+=planted*(-5.5-stagger*.51-.75*run-cross*distance-lateral);
      }
      // Both heels stay on or behind the touchline through release.
      travel-=overhead*(5.5+side*2.6);
      // Peel the heel off the turf around the toe, keeping the latter on
      // the original support line. Use the same ankle for the knee solve.
      const rock=clamp(roll);
      const forwardFoot=travel+roll*1.7+gait*(4.6*rock*rock-roll*1.7);
      const ankleHeight=3+lift+roll*3.8+gait*(4.37*rock-roll*3.8);
      let ha=offset(hip,-Math.sin(pelvis)*side*3.1,side*(Math.cos(pelvis)*1.4-.95*support));
      // The turf and torso have different foreshortening in the
      // broadcast lens. Move an airborne foot towards the torso's
      // projection as the shin folds, then meet the ground exactly.
      // Otherwise a high boot can vanish under the shirt on a deep run.
      const fold=gait*smooth(lift/14);
      let ankle=ground(forwardFoot,lateral,ankleHeight,fold);
      const open=action?.pass&&hitting&&!action.header?strike:0;
      let toe=ground(travel+5.6-2.1*open,lateral+side*(1-.75*run+3.4*open),1.7+lift,fold);
      let knee,heelHeight=lift,kneeHeight;
      if(save?.target){
        const back=side*home<0,stretch=back?29:21;
        ha=mid(ha,offset(hip,-ay*side*2.8,ax*side*2.8),dive);
        const curl=back?2:5+3*(1-save.land);
        heelHeight=lift*(1-dive)+dive*curl;
        let heel=offset(save.hip,-stretch*save.ux-side*save.uy*5,
          -stretch*save.uy+side*save.ux*5+save.waist-3-curl);
        if(save.high){
          const liftOff=save.jump*(back?1.32:1);
          heel=mid(heel,ground(-save.jump*(back?.54:.2),side*5,3+liftOff),save.high);
          heelHeight+=(liftOff-curl)*dive*save.high;
        }
        ankle=mid(ankle,heel,dive);
        toe=mid(toe,offset(heel,-4.6*save.ux,-4.6*save.uy+2),dive);
        const bend=back?4:9;
        knee=offset(mid(ha,ankle),-(1-dive)*dx*3-save.uy*side*bend*dive,
          -2+save.ux*side*bend*dive);
      }else if(dive&&(ball||save)){
        heelHeight=lift*(1-dive)+dive*(save?.jump||3);
        const back=side*dx<0;
        const legDir=back?-diveSide:diveSide;
        const ankleTarget=save?offset(save.hip,
          -save.ux*(back?23:15)-side*save.uy*5,
          -save.uy*(back?23:15)+side*save.ux*5+8):
          offset(hip,legDir*(back?23:12),back?12:15);
        if(!save&&by<0)ankleTarget.y=Math.min(ankleTarget.y,-3);
        if(save?.high){
          const upright=ground(-save.jump*(back?.54:.2),side*5,3+save.jump*(back?1.32:1));
          ankle=mid(ankle,mid(ankleTarget,upright,save.high),dive);
        }else ankle=mid(ankle,ankleTarget,dive);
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
        const h=hipHeight-ankleHeight,w=lateral-side*3.1-shift-(action?.shiftS||0);
        const relative=forwardFoot-(action?.shiftF||0);
        const distance=Math.hypot(relative,h,w)||1;
        const bend=Math.sqrt(Math.max(0,16.7*16.7-.25*distance*distance));
        const slope=Math.hypot(h,w)||1;
        const forward=bend*slope/distance,up=bend*relative*h/(distance*slope);
        const out=side*recover*1.86;
        knee=offset(mid(ha,ankle),dx*forward-dy*out,.56*(dy*forward+dx*out)-up);
        // Retain the unprojected height. A knee travelling towards the
        // camera can sit below the other knee on screen at the same height.
        if(gait)kneeHeight=(hipHeight+ankleHeight)*.5+up;
        const touch=Math.max(clamp((step-.68)*3)*run*(1-trap),side===trapSide?trap:0);
        if(ball&&(!gk||p.feetOnly)&&!tossing&&touch&&height<21&&Math.hypot(bx,by)<36){
          const norm=Math.hypot(bx,by)||1;
          const near={x:bx-(r+1.8)*bx/norm,y:by-(r+1.8)*by/norm};
          let delta=mid(toe,near,eleven?touch*clamp((36-norm)/10)*(1-set):touch);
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
      legs.push({hip:ha,knee,ankle,toe,lift:heelHeight,depth:side*dx,boot,
        kneeHeight,heel:gait?ankleHeight:3+heelHeight});

      let shoulder=offset(neck,-side*front*(6.7+.35*style),3.2+side*(across*3.3+.85*support+1.3*bank));
      if(save?.target)shoulder=mid(shoulder,offset(neck,-ax*3-ay*side*5.2,-ay*3+ax*side*5.2),dive);
      const armStep=side*(-stride*(1-.23*jog+.17*sprint+.37*drive-.37*stop)+.29*quick*run*Math.sin(2*phase+.64));
      const guard=gk ? (.46+.54*ready)*(1-reaction) : 0;
      const balance=(hitting?lunge:windup+swing)+.48*meet+.64*stumble+.55*nod+.32*brake+
        mark*(.51+side*turn*.16+.08*side*Math.sin(2*phase)*run)+.45*stop+.32*Math.abs(bank)-.19*side*bank;
      const backswing=hitting?swing+windup:lunge;
      // Keep the elbow softly bent as the shoulder reverses on a sprint.
      const shoulderAngle=-.18+armStep*(.94+.08*style-.065*sprint)-run*.29+.075*sprint+
        side*.17*rest+.48*balance-.7*backswing;
      // Drive the forearm from the angle of the upper arm, keeping a
      // relaxed elbow on the backswing and flexing into the lead step.
      const elbowAngle=shoulderAngle+.65+run*(.68+.22*speed-.49*quick)+armStep*.13+.08*rest+.12*balance+
        .19*sprint-.23*jog+.15*drive-.32*stop;
      const upperDrop=10.8*Math.cos(shoulderAngle)-guard*3-balance*5;
      const lowerDrop=9.5*Math.cos(elbowAngle)-guard*6;
      const upper=project(Math.sin(shoulderAngle)*11+guard*3,
        side*(1.6+guard*5.1+balance*6+Math.abs(turn)*3),-upperDrop);
      const lower=project(Math.sin(elbowAngle)*10+guard*3.9,
        side*(1+guard*1.8+balance*4-armStep*3.9),-lowerDrop);
      let elbow=offset(shoulder,upper.x,upper.y);
      let wrist=offset(elbow,lower.x,lower.y);
      let fist=offset(wrist,.26*lower.x,.26*lower.y-.74*run);
      if(goal&&salute){
        // Open both arms on the run. The scorer drives a fist up opposite
        // the raised knee, then pulls it down into the landing.
        const pump=hero?smooth((age-.36)/.35)*(1-smooth((age-.85)/.32)):0;
        const wave=Math.sin(age*5.3+id);
        const signal=side===(id%2?1:-1);
        const angle=hero?(side<0?1.52+1.2*pump:1.38-.39*pump):
          pose.join?1.43+.16*wave+(signal?.27:0):signal?2.24+.24*wave:.64;
        const fore=hero?(side<0?2.14+1.13*pump:1.69-.24*pump):
          pose.join?1.7+(signal?.54:.08):signal?2.9+.32*wave:1.18;
        // Foreshorten the span as the runner turns through a side view.
        const outward=-side*clamp(Math.sin(heading+dx*.42)*1.85,-1,1);
        const raise=(joint,a,len)=>offset(joint,outward*Math.sin(a)*len,Math.cos(a)*len);
        elbow=mid(elbow,raise(shoulder,angle*salute,11),salute);
        wrist=mid(wrist,raise(elbow,fore*salute,10),salute);
        fist=mid(fist,raise(wrist,fore*salute,3.1),salute);
      }else if(dismay&&reaction){
        const outward=front>0?-side:side;
        elbow=mid(elbow,offset(shoulder,outward*10,-3),reaction);
        fist=mid(fist,offset(skull,outward*4.8,-1),reaction);
        wrist=mid(elbow,fist,.78);
      }else if(salute){
        // A staggered lift with a short fist pump. Swing the joints through
        // arcs so the upper arm and forearm retain their lengths.
        const pulse=Math.sin(5*t+num+side*.4);
        const angle=salute*(2.28+.1*pulse+.1*side);
        const fore=salute*(2.86+.27*pulse);
        const outward=front>0?-side:side;
        const raise=(joint,a,length)=>offset(joint,outward*Math.sin(a)*length,Math.cos(a)*length);
        elbow=mid(elbow,raise(shoulder,angle,11),salute);
        wrist=mid(wrist,raise(elbow,fore,10),salute);
        fist=mid(fist,raise(wrist,fore,3.1),salute);
      }else if(reaction&&!save){
        // Hands at the hips on a draw, lower towards the thighs on a loss.
        const hand=project(2+6*bow,side*(6.5-bow),hipHeight+1.5-8*bow);
        elbow=mid(elbow,project(lean*.36-5,side*(12-3*bow),hipHeight+9-6*bow),reaction);
        fist=mid(fist,hand,reaction);
        wrist=mid(elbow,fist,.78);
      }else if(cheer){
        elbow=offset(shoulder,side*8,-6);
        wrist=offset(elbow,side*3,-9);fist=offset(wrist,side,-2.5);
      }else if(tossing){
        // Clasp opposite sides of the real ball. On release, elbows lead
        // the hands forward and the torso follows through over planted feet.
        const angle=2.44*smooth(release/.84),drop=smooth((release-.58)/.42);
        const target=project(21*Math.sin(angle),side*(r+.43),55+19*Math.cos(angle));
        if(p.throwIn&&ball){
          target.x=bx-side*dy*(r+.52);
          target.y=by+side*dx*(r+.52)*.64+1;
        }
        const forearm=project(16*Math.sin(angle),side*6,55+16*Math.cos(angle));
        const joint=project(8*Math.sin(angle)+4,side*11,53+9*Math.cos(angle));
        elbow=mid(joint,elbow,drop);wrist=mid(forearm,wrist,drop);fist=mid(target,fist,drop);
      }else if(dive&&(ball||save)){
        const from={x:shoulder.x,y:shoulder.y};
        const x=save?.target?.x??bx,y=save?.target?.y??by;
        const dist=Math.hypot(x-from.x,y-from.y)||1;
        const angle=Math.atan2(from.y-y,from.x-x)+side*.52;
        const touch={x:x+(r+1.5)*Math.cos(angle),y:y+(r+1.5)*Math.sin(angle)};
        // A central shot is gathered with both hands. On a stretch the
        // trailing arm braces under the diving keeper.
        const brace=save?.target?side*home<0:dist>30&&side*dx<0;
        const reach=Math.hypot(touch.x-from.x,touch.y-from.y);
        // Before a catch, reach toward the incoming ball without stretching
        // the arms to where a fast shot was several frames ago.
        const planted=save?.target?offset(from,ax*7-ay*side*8,ay*7+ax*side*8+3):offset(from,-2,17);
        const stretch=mid(from,touch,Math.min(1,24/(reach||1)));
        const end=brace?mid(stretch,planted,save?.brace??(save?.target ? (.25+.75*save.land)*(1-(save.high||0)) : 1)):
          contact&&!eleven?touch:stretch;
        fist=mid(fist,end,Math.max(dive,save?.grip||0));
        wrist=mid(fist,from,clamp(3.7/(Math.hypot(fist.x-from.x,fist.y-from.y)||1)));
        if(save){
          const x=wrist.x-from.x,y=wrist.y-from.y,len=Math.hypot(x,y)||1;
          const bend=Math.sqrt(Math.max(0,10.5**2-.25*len*len))*(brace?.86:.6);
          elbow=offset(mid(from,wrist),-side*y*bend/len,side*x*bend/len);
        }else elbow=offset(mid(from,wrist),-side*2,3+settle*2);
      }
      const elbowHeight=chestHeight-3.2-upperDrop;
      arms.push({shoulder,elbow,wrist,fist,depth:side*across,
        elbowHeight,handHeight:elbowHeight-1.26*lowerDrop+.74*run});
    }
    if(legs[0].depth>legs[1].depth)legs.reverse();
    if(arms[0].depth>arms[1].depth)arms.reverse();
    c.save();c.translate(p.x,p.y);c.scale(scale,scale);
    c.lineJoin='round';c.lineCap='round';
    const shade=eleven&&p.source&&window.drawStadium?.roof?.shade(p.source);
    const sun=gait?{weight:gait,waist:hipHeight,chest:chestHeight}:null;
    // The shoulders turn independently of the hips.
    if(eleven&&!gk&&pixels>=13){
      const upper=shadeTable[Math.round(6*Math.abs(across))];
      const lower=shadeTable[Math.round(6*Math.abs(dx))];
      arms[0].kit=upper.kits[team];arms[0].skin=upper.skins[skinIndex];
      legs[0].kit=lower.kits[team];legs[0].skin=lower.skins[skinIndex];
    }
    if(eleven&&pixels<34){
      distant(c,kit,skin,hip,neck,skull,legs,arms,gk,dive,pixels,gx,gy,cut,num,front,save,shade,sun);
      c.restore();return;
    }
    shadow(c,hip,neck,skull,legs,arms,dive,save,shade,sun);
    if(!dive)arm(c,arms[0],arms[0].kit||kit,arms[0].skin||skin,gk);
    for(const l of legs)leg(c,l,l.kit||kit,l.skin||skin);
    shirt(c,hip,neck,kit,front,num);
    if(dive)arm(c,arms[0],kit,skin,gk);
    arm(c,arms[1],kit,skin,gk);
    head(c,neck,skull,gx,gy,skin,cut);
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
  window.drawMatchBall=function drawMatchBall(c,x,y,angle=0,radius=12.5,pixels){
    // At match distance the seams blend to grey. Keep the white leather
    // and roll a few dark panels around the same axis as the close-up mesh.
    if(radius<1.6||pixels!=null&&pixels<4){
      oval(c,x,y,radius,radius,'#fff');
      const contrast=clamp(((pixels||0)-.7)/1.9);
      if(!contrast)return;
      c.save();c.translate(x,y);c.rotate(.52);
      c.globalAlpha=contrast*.93;
      for(let i=0;i<4;i++){
        const a=angle+i*tau/4,z=Math.cos(a);
        if(z<=0)continue;
        oval(c,radius*.77*Math.sin(a),radius*(i%2?-.22:.26),
          radius*.35*z,radius*.35,'#0b2446');
      }
      c.restore();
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
