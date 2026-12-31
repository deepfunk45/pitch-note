// Original match figures. All body measurements are relative to the feet.
(() => {
  'use strict';
  const ink='#0b1a39', white='#fff', tau=Math.PI*2;
  const kits=[
    {shirt:'#1262ff',edge:'#0931b1',light:'#4aacff',trim:'#ff3548',shorts:'#fff',sock:'#eb344c',digits:white},
    {shirt:'#ff771d',edge:'#d73b0a',light:'#ffba45',trim:'#112755',shorts:'#213663',sock:'#ff791e',digits:ink},
    {shirt:'#ffdb36',edge:'#f29c10',light:'#fff59a',trim:'#223254',shorts:'#19294e',sock:'#ffdc33',digits:ink}
  ];
  const looks=[
    ['#ffcb96','#d6845c','#192447','#364978'],
    ['#bd7146','#8b402e','#211932','#543a48'],
    ['#f7ae79','#bf6443','#3b2135','#754041'],
    ['#ffe0b3','#d89267','#9b5020','#fab247'],
    ['#955133','#643129','#13192e','#393453'],
    ['#f5bc8c','#c8784f','#19243b','#475980']
  ];
  const paths=new Map();
  function shape(c,d,fill,weight=0,outline=ink) {
    let path=paths.get(d);
    if(!path){path=new Path2D(d);paths.set(d,path)}
    if(fill){c.fillStyle=fill;c.fill(path)}
    if(weight){c.strokeStyle=outline;c.lineWidth=weight;c.stroke(path)}
  }
  function oval(c,x,y,w,h,color){
    c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fillStyle=color;c.fill();
  }
  function line(c,x,y,u,v,size,color){
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=size;c.strokeStyle=color;c.stroke();
  }

  // The planted foot stays low during support. The other foot lifts as the
  // knee swings through, and the arm opposite that knee swings forward.
  function leg(c,s,cycle,running,profile,tilt,kick,kit,skin,bob,jump,touch){
    const stride=Math.sin(cycle)*running*(1-kick),lift=Math.max(0,Math.cos(cycle))*running*(1-kick);
    const hip=s*(5.9-running*profile*2.3), top=-19-bob;
    const reach=kick*(s>0?16:-2);
    const foot=touch?touch.x:s*(6.4-running*profile*2.5)+stride*11.8*profile+reach*profile;
    const base=touch?touch.y:-4+s*-1*profile-lift*8.5+stride*tilt*3+(s>0?kick*(tilt*6-6):0)-jump*2;
    const knee=(foot+hip)/2+(2.3+3*lift+stride*1.5)*profile;
    const bend=(base+top)/2-1-2*lift-2*Math.max(0,stride);
    line(c,hip,top,knee,bend,12,ink);
    line(c,knee,bend,foot,base,10.6,ink);
    line(c,knee,bend,foot,base,7.3,kit.sock);
    line(c,knee,bend,(knee*2+foot)/3,(bend*2+base)/3,7.2,white);
    line(c,knee,bend,knee,bend+.15,7.25,skin);
    line(c,hip,top,knee,bend-2,8.6,kit.shorts);
    c.save();
    c.translate(foot,base);
    c.rotate((lift*.7-stride*.18)*profile-(s>0?kick*.35:0));
    if(profile<.48 && s<0)c.scale(-1,1);
    shape(c,'M-4 -1 Q-2 -4 2 -2 L7 0 Q10 3 6 4 H-3 Q-6 4 -4 -1Z',ink,1.5);
    shape(c,'M1 0 L5 1 7 2 3 2Z','#8eddff');
    c.restore();
  }
  function arm(c,s,cycle,run,profile,kick,cheer,kit,skin,gloves,touch){
    const swing=-Math.sin(cycle)*run*(1-kick)+s*kick*.6;
    const shoulder=10.5*s, elbow=touch?(shoulder+touch.x)*.5:15*s+swing*profile*(s<0&&swing>0?1.4:5.7);
    const up=cheer?1:0;
    const wrist=touch?touch.x:elbow+(2.4+3.7*run)*profile+((gloves?4:1)+6*up)*s;
    const bend=touch?(-34+touch.y)*.5+2:-25-up*14-Math.abs(swing)*3;
    const hand=touch?touch.y:bend+6-up*18-swing*9*profile-run*4-(gloves?4:0);
    line(c,elbow,bend,wrist,hand,10,ink);
    line(c,elbow,bend,wrist,hand,6.4,gloves?kit.shirt:skin);
    line(c,shoulder,-34,elbow,bend,13,ink);
    line(c,shoulder,-34,elbow,bend,9.4,kit.trim);
    line(c,shoulder,-34,(shoulder+elbow)/2,(-34+bend)/2,9.8,kit.shirt);
    line(c,shoulder,-36,(shoulder*2+elbow)/3,(-68+bend)/3-2,2.6,kit.light);
    oval(c,wrist,hand,gloves?6.3:4.9,gloves?6.9:5.1,ink);
    oval(c,wrist,hand,gloves?4.7:3.25,gloves?5.1:3.55,gloves?white:skin);
  }
  function head(c,skin,shade,hair,shine,back,profile,style,smile,blink){
    // The head rests at the collar, shifted toward the direction of travel.
    const x=profile*3;
    c.save();c.translate(x,-53);
    shape(c,'M-15 -2 Q-15 -15 0 -15 Q15 -15 15 -2 L15 3 Q15 13 3 14 Q-12 15 -14 6Z',back?hair:skin,2.6);
    if(!back){
      shape(c,'M-14 -2 Q-10 12 9 11 Q3 15 -6 12 Q-14 10 -14 -2Z',shade);
      oval(c,-13,4,4.8,5.2,ink);oval(c,-13,4,3,3.5,skin);
      if(profile<.5){oval(c,14,4,4.2,4.95,ink);oval(c,14,4,2.6,3.3,skin)}
      c.save();c.translate(5*profile,0);
      for(const side of [-1,1]){
        const eye=side*(6.5-profile);
        if(blink||smile)shapeEye(c,eye,smile);
        else{
          oval(c,eye,3.5,2.1,3.05,ink);
          oval(c,eye+.55,2.3,.7,.9,white);
          line(c,eye-side*2,-.7,eye+side*1.5,-1.7,1.7,ink);
        }
      }
      shape(c,smile?'M-3 7 Q0 9 3 7 Q0 14 -3 7Z':'M-1.5 9 Q.6 10 2.25 8.5',smile?ink:null,1.3);
      c.restore();
    }
    if(back){
      for(const side of [-1,1]){
        oval(c,14*side,4,4.3,5.1,ink);oval(c,14*side,4,2.6,3.3,skin);
      }
      shape(c,'M-15 0 L-17 -6 -13 -7 -14 -12 -9 -12 Q-4 -19 3 -17 Q7 -17 15 -15 L12 -12 Q17 -10 15 -2 L13 8 8 10 6 13 1 11 -3 13 -10 10 -12 11Z',hair,2);
      shape(c,'M-12 -5 Q-6 -15 9 -11 L3 -9 10 -8 Q-2 -9 -12 -5Z',shine);
      shape(c,'M-9 5 Q-1 10 10 4 L6 10 1 9 -3 11Z',ink);
    }else if(style===0){
      shape(c,'M-14 1 Q-20 -4 -16 -12 L-11 -11 -12 -16 -4 -15 Q3 -21 12 -17 L9 -14 Q17 -14 17 -8 Q17 -4 13 -2 L10 -6 Q4 -2 -2 -2 L0 -6 -7 -2 -10 3Z',hair,2.25);
      shape(c,'M-13 -9 L-5 -11 Q0 -16 7 -14 L0 -11 5 -11 Q-4 -7 -13 -9Z',shine);
    }else if(style===1){
      shape(c,'M-14 1 Q-19 -1 -16 -7 Q-19 -12 -11 -13 Q-9 -19 -3 -16 Q1 -21 6 -17 Q12 -18 13 -13 Q20 -10 16 -4 Q14 -1 9 -4 Q6 -2 2 -4 Q-3 -2 -7 -5 L-10 3Z',hair,2.25);
      shape(c,'M-12 -9 Q-12 -13 -7 -12 Q-5 -16 0 -13 Q3 -16 6 -12 Q2 -12 -2 -9 Q-6 -11 -12 -9Z',shine);
    }else{
      shape(c,'M-15 1 Q-18 -10 -9 -15 Q-5 -18 4 -16 Q11 -13 16 -17 Q18 -5 8 -5 L2 -5 6 -8 Q0 -4 -8 -5 L-10 3Z',hair,2.3);
      shape(c,'M-12 -8 Q-7 -15 1 -13 L11 -13 Q7 -10 0 -11 Q-6 -11 -12 -8Z',shine);
    }
    c.restore();
  }
  function shapeEye(c,x,smile){
    c.save();c.translate(x,4);
    shape(c,smile?'M-2 0 Q0 -4 2 0':'M-2 0 L2 0',null,1.9);c.restore();
  }
  window.drawFootballer=function drawFootballer(c,p,t=0,scale=1,contact=null) {
    const num=Math.max(0,Math.floor(p.num||0)),team=p.team===1?1:0;
    const kit=kits[p.gk?2:team],look=(num+team*3+(p.gk?2:0))%looks.length;
    const [skin,shade,hair,shine]=looks[look];
    const dx=contact?contact.x-p.x:p.dx||0,dy=contact?contact.y-p.y:p.dy||0,dir=Math.hypot(dx,dy)||1;
    const mirror=dx<0?-1:1,profile=.3+.7*Math.abs(dx)/dir;
    const tilt=dy/dir,back=tilt<-.57,cheer=!!p.celebrate;
    const run=cheer||contact?0:Math.min(1,Math.max(0,p.speed||0));
    const kick=contact?0:Math.max(0,Math.min(1,p.kick||0)),phase=p.step||0;
    const jump=cheer&&!contact?Math.max(0,Math.sin(t*10+num)):0;
    const bob=Math.cos(t*3+num)*.65*(1-run)+Math.sin(phase)**2*run*2.4;
    // Reach to the near edge of the ball without shifting the planted foot.
    // Keep the boot or glove in contact while the result remains onscreen.
    let glove,otherGlove,boot;
    if(contact){
      const x=Math.abs(dx)/scale,y=dy/scale;
      if(p.gk&&y<5){
        // Close the gloves around a central stop. From the side, stretch
        // one arm toward the ball, keeping the glove visible by its rim.
        if(x<17&&y<-20){
          glove={x:x+18,y:y+4+bob};
          otherGlove={x:x-18,y:y+4+bob};
        }else{
          const a=Math.atan2(y+34,x-10);
          glove={x:x-18*Math.cos(a),y:y-18*Math.sin(a)+bob};
        }
      }else{
        const fraction=Math.max(0,1-14/(Math.hypot(x-6,y+3)||1));
        boot={x:6+(x-6)*fraction,y:Math.min(20,Math.max(-12,-3+(y+3)*fraction))};
      }
    }
    c.save();
    c.translate(p.x,p.y);c.scale(scale*mirror,scale);
    c.lineJoin='round';c.lineCap='round';
    oval(c,0,-1,20-3*jump,6.5,'rgba(0,22,40,.29)');
    oval(c,0,-.5,12-3*jump,4,'rgba(0,22,40,.22)');
    c.translate(0,-jump*9);
    leg(c,1,phase,run,profile,tilt,kick,kit,skin,bob,jump,boot);
    leg(c,-1,phase+Math.PI,run,profile,tilt,kick,kit,skin,bob,jump);
    c.translate(0,-bob);
    c.translate(0,-20);
    c.rotate((run*.145-kick*.16)*profile);
    c.translate(0,20);
    if(!glove)arm(c,1,phase,run,profile,kick,cheer,kit,skin,p.gk);
    const nearArm=profile>.48 && !back;
    if(!nearArm&&!otherGlove)arm(c,-1,phase+Math.PI,run,profile,kick,cheer,kit,skin,p.gk);
    shape(c,'M-13 -31 Q-16 -37 -6 -40 L7 -40 Q14 -38 13 -31 L12 -20 Q3 -17 -12 -20Z',kit.shirt,2.45);
    shape(c,'M-12 -34 L-8 -35 -8 -24 11 -21 Q0 -18 -11 -21Z',kit.edge);
    shape(c,'M-12 -36 L-9 -38 8 -38 11 -36 Q0 -32 -12 -36Z',kit.light);
    shape(c,'M-5 -39 Q0 -33 5 -39',null,2.3,white);
    if(nearArm&&!otherGlove)arm(c,-1,phase+Math.PI,run,profile,kick,cheer,kit,skin,p.gk);
    c.save();
    c.translate(back?0:profile*1.8,-28.4);c.scale(mirror*.9,1);
    c.font='900 14px Arial, "DejaVu Sans", sans-serif';c.textAlign='center';c.textBaseline='middle';
    c.fillStyle=kit.digits;c.fillText(String(num),0,0,18.5);
    c.restore();
    const blink=(t+num*.7)%4.25<.085;
    head(c,skin,shade,hair,shine,back,profile,look%3,cheer,blink);
    if(glove)arm(c,1,phase,run,profile,kick,cheer,kit,skin,true,glove);
    if(otherGlove)arm(c,-1,phase,run,profile,kick,cheer,kit,skin,true,otherGlove);
    c.restore();
  };
  window.drawMatchBall=function drawMatchBall(c,x,y,angle=0,radius=13){
    c.save();c.translate(x,y);c.scale(radius/13.8,radius/13.8);
    oval(c,0,0,13.8,13.8,ink);
    oval(c,0,0,12.4,12.4,white);
    shape(c,'M-11 5 Q4 13 11 -5 Q14 5 5 11 Q-6 15 -11 5Z','#b8d1eb');
    c.rotate(angle);
    shape(c,'M0 -5 5 -1.55 3 4.1 -3 4.1 -5 -1.55Z',ink);
    for(let n=0;n<5;n++){
      shape(c,'M0 -4 L0 -10',null,1.05,ink);
      shape(c,'M-4 -12 L0 -8.5 4 -12 Q0 -13 -4 -12Z',ink);
      c.rotate(tau/5);
    }
    c.restore();
  };
})();
