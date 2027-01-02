// Shared match and training figures. Coordinates are relative to the
// centre of support. The renderer never changes actor or collision state.
(()=>{
  'use strict';
  const tau=Math.PI*2;
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(x,b));
  const mid=(a,b,t=.5)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
  const offset=(p,x,y)=>({x:p.x+x,y:p.y+y});
  const white=['#919fb6','#f7fcff','#fff'],navy=['#090f23','#1c2943','#47566c'];
  const blue=['#04105c','#0760df','#51aaff'],red=['#86112a','#ef1e37','#ff656b'];
  const orange=['#9f2905','#ff6211','#ffb83b'],yellow=['#b77a00','#ffcd16','#fff871'];
  const mint=['#004b5a','#06ebc0','#94fff2'];
  const kits=[
    {shirt:blue,shorts:white,sock:red,trim:'#ff1c3b',cuff:'#f8feff',digits:'#ffffff',striped:true},
    {shirt:orange,shorts:navy,sock:orange,trim:'#ff8c29',cuff:'#101935',digits:'#11182e'},
    {shirt:yellow,shorts:navy,sock:yellow,trim:'#ffcc1a',cuff:'#152453',digits:'#11182e'},
    {shirt:mint,shorts:navy,sock:mint,trim:'#08e9bf',cuff:'#04243e',digits:'#101b31'}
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
    return {tone:i,kits:kits.slice(0,2).map(k=>({...k,shirt:dim(k.shirt),shorts:dim(k.shorts),sock:dim(k.sock)})),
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
  // All art is drawn here. Cache small, shaded pieces, never poses. A new
  // draw still solves every joint, including every contact during a replay.
  // Two 1024² sheets cap the cache at 8 MiB. One pixel of transparent gutter
  // around a part prevents a bilinear sample from picking up a second kit.
  const pages=[];
  const sheetSize=1024,density=3;
  function part(c,key,left,top,w,h,paint,...args){
    const doc=c.canvas?.ownerDocument;
    if(!doc||!c.drawImage){paint(c,...args);return}
    for(const page of pages){
      const cell=page.cells.get(key);
      if(cell){
        c.drawImage(page.pen.canvas,cell.x,cell.y,w*density,h*density,left,top,w,h);
        return;
      }
    }
    let page=pages[0];
    const width=w*density+2,height=h*density+2;
    if(page&&page.x+width>sheetSize){
      page.x=0;page.y+=page.row;page.row=0;
    }
    if(!page||page.y+height>sheetSize){
      if(pages.length===2){
        page=pages.pop();page.cells.clear();page.pen.clearRect(0,0,sheetSize,sheetSize);
      }else{
        const canvas=doc.createElement('canvas');
        if(!canvas){paint(c,...args);return}
        canvas.width=canvas.height=sheetSize;
        const pen=canvas.getContext('2d');
        if(!pen){paint(c,...args);return}
        pen.lineJoin=pen.lineCap='round';
        page={pen,cells:new Map()};
      }
      page.x=page.y=page.row=0;pages.unshift(page);
    }
    const x=page.x+1,y=page.y+1,a=page.pen;
    page.cells.set(key,{x,y});page.x+=width;page.row=Math.max(page.row,height);
    a.save();a.translate(x-left*density,y-top*density);a.scale(density,density);
    paint(a,...args);
    a.restore();
    c.drawImage(a.canvas,x,y,width-2,height-2,left,top,w,h);
  }

  // A limb is attached to the two endpoints of the projected bone. Its
  // width survives foreshortening even when the runner faces the lens.
  function bone(c,a,b,length,key,left,top,w,h,paint,...args){
    const x=b.x-a.x,y=b.y-a.y,d=Math.hypot(x,y);
    const angle=d>.04?Math.atan2(-x,y):0;
    c.save();c.translate(a.x,a.y);c.rotate(angle);
    c.scale(1,Math.max(.29,d/length));
    part(c,key,left,top,w,h,paint,...args);
    c.restore();
  }
  function volume(c,p,x0,x1){
    const g=c.createLinearGradient(x0,0,x1,0);
    g.addColorStop(0,p[1]);g.addColorStop(.13,p[2]);g.addColorStop(.43,p[1]);
    g.addColorStop(.73,p[1]);g.addColorStop(.99,p[0]);
    return g;
  }

  function thigh(c,k,skin){
    // Flat outside of the vastus, lower bulge towards the inside knee.
    path(c,'M-3.2 7Q-3.9 10-2.44 14L-2.32 16.7Q-2.3 19 .2 19Q2.6 19 2.35 16L2.62 13 3.31 10 3 6Z',volume(c,skin,-3.28,3.28));
    path(c,'M-3.2 8L3.2 8 2.96 11.84Q2 10.25-3.13 11.2ZM-2.21 17.5Q-.34 18.24 1.92 16.68L2 18Q0 20-2.21 17.5','#261c353d');
    path(c,'M-2 11Q-1.83 13 .18 15Q-2.51 14.23-2 11M-1.7 16Q0 15 1.4 16L-.52 17Z','#ffe5cd54');
    path(c,'M-3.88 0Q-3.36-4.2 .36-3.6Q4.4-3.52 4.09 1L3.84 4 4 8.78Q1.7 10.32-4.06 9.23L-3.62 6.84-4 5Z',volume(c,k.shorts,-4,4));
    path(c,'M-3.9 1L3.79 0 3.65 2.67-.6 6.3 3.6 5 3.8 8.41.12 7.9-3.78 9.12-1.8 7.7-3.52 5 1.37 2.1Z','#10173729');
    path(c,'M-2.93 2.09L2 4.36-2.39 3.91ZM-2.89 5.4L1.98 7-3.04 6.53Z','#ffffff56');
    path(c,'M-3.83 1L-2.82 1.51-2.99 6-2.31 9.43-3.63 9.24-3.25 6.59Z',k.trim);
  }
  function sock(c,k,skin){
    path(c,'M-2.21 0Q-1.86-2 0-2Q1.94-2 2.27 0L2.24 4-2.3 4Z',volume(c,skin,-2.3,2.3));
    path(c,'M-2.41 2L2.56 2Q2.21 4 2.63 5Q3 7.14 1.77 10.1L1.33 14.54 1.58 15.38 1.36 17Q-.12 18.6-1.64 16.73L-1.52 14.43-1.99 9.34Q-2.76 7.14-2.4 4Z',volume(c,k.sock,-2.55,2.55));
    path(c,'M-2.48 1.84Q-.28 2.51 2.52 1.73L2.48 2.97Q0 3.71-2.51 3.02Z','#f2f6ff');
    path(c,'M-2.41 3.5Q0 4 2.43 3.38L2.48 3.91Q-.38 4.76-2.43 4.02Z',k.trim);
    path(c,'M-2.42 4.3Q-1.92 7-1.12 8.8L-.96 12.41Q-2.37 7.6-2.42 4.3M-1.37 13.12L1.44 13.71-1.42 13.76Z','#fffff457');
    path(c,'M2.43 2L2.39 4Q3.16 6.9 1.71 10.1L1.18 14.84-.07 14.1 1 14.24 1.25 12.03-.84 12.1.9 11.61Q1.7 7.15.81 6.69L1.46 6.73 1.91 2.33Z','#10173944');
  }

  // Instep and laces sit above a short stud plate. The visible studs rotate
  // with the boot through push-off, a volley and a keeper's trailing foot.
  function boot(c,colors,top){
    if(top){
      path(c,'M-1.85 1.98Q-2.93-.37-.96-1.66Q.99-2.38 5-.95Q7.42-.52 6.95 1Q5.99 2 2.4 1.49L.51 2.14Z','#12223d');
      path(c,'M-1.75 1.27Q-2.82-1.06-.76-2.1Q2.58-2.08 6.22-1Q7.54-.24 6.28.76Q4.76 1.54 2 1.43L.47 1.68Z',volume(c,colors,0,7));
      path(c,'M1.31-1.28L1.85 1.07 2.25 1.12 1.93-1.19ZM2.4-1.35L2.92.96 3.32.99 3.1-1.21ZM3.48-1.27L3.98.95 4.42.85 4.05-1.15Z','#f5fbffcf');
      return;
    }
    path(c,'M-2.18.4L-.55-1.24 4.43.3Q7.94.62 6.83 1.77Q6.51 2.16 6.12 2.16L5.9 2.72 5.24 2.74 5.03 2.14 3.72 2.14 3.47 2.77 2.82 2.78 2.57 2.21Q1.46 1.98.04 2.26L-.15 3-1.01 3.04-1.22 2.4-1.88 2.42Z','#0d1a31');
    path(c,'M-2.28.81L-2-1.87Q-.7-1.39.85-2.05L1-2.95Q1.62-2.78 2.18-1.92L3.88-.65Q6.84-.4 6.94.89Q6.92 1.87 4.09 1.45Q2.64 1.19 1.6 1.32L-1.13 1.9Q-2.23 2.22-2.28.81Z',light(c,1,-2.4,1,1.91,colors));
    path(c,'M-2-.04L.47.24 3.5-.79 1.2.99-1.19 1.47ZM1-2.33L3.68-.91 2.44-.34Z','#020e336b');
    path(c,'M-2-.58L-.48-.26 3.49-1.03.94.11ZM1.56-2.38L1.96-.82 2.49-1.08 2.24-1.98ZM4.61-.13Q6.41 0 6.56 1Q6.07.21 4.61-.13Z','#f8fbffcc');
  }
  function leg(c,l,k,skin){
    const {hip,knee,ankle,toe}=l;
    const key=l.fabric;
    const x=toe.x-ankle.x,y=toe.y-ankle.y,d=Math.hypot(x,y);
    const sign=x<0?-1:1,top=Math.abs(x)<.42*d&&Math.abs(l.rock)<.36;
    // The outsole stays legible on dark turf even when a boot is
    // foreshortened to a few pixels, edge-on to the camera.
    line(c,offset(ankle,0,1.18),offset(toe,0,.86),2.16,'#111c2b');
    c.save();c.translate(ankle.x,ankle.y);c.rotate(Math.atan2(y,x));
    c.scale(Math.max(.49,d/5.6),sign);
    part(c,'b'+l.bootId+top,-3,-4,11,8,boot,l.boot,top);
    c.restore();
    bone(c,knee,ankle,16.7,'s'+key,-4,-3,8,22,sock,k,skin);
    bone(c,hip,knee,16.7,'t'+key,-5,-5,10,25,thigh,k,skin);
  }
  function sleeve(c,k,skin,gk,band){
    path(c,'M-2.51 3.3Q-2.63 5.41-2.09 8.2L-1.8 11.3Q.35 14.21 1.87 11Q2.56 6.54 2.67 4.1Z',volume(c,gk?k.shirt:skin,-2.6,2.6));
    path(c,'M-2.26 6L2.48 5.42 1.84 10.3 1.11 7.5-2.32 6.79Z','#160b2b4d');
    path(c,'M-3.25-.3Q-3-3.23-.16-3Q2.53-3.21 3.03-.35L2.92 3.1 3.09 5.31Q.02 6.25-3.18 5.44L-2.93 3.17Z',volume(c,k.shirt,-3.13,3.2));
    path(c,'M-3.15-1.18Q-2.51-3.46.6-2.81L2.26-2-1.77-1.41-2.85.8Z','#ebfcff70');
    path(c,'M-3 2.51L-.19 4.19 2.93 3 1.72 4.73-3.1 4.13Z','#0d173534');
    path(c,'M-3.11 3.44Q.1 4.27 3 3.44L3.16 5.32Q-.06 6.44-3.2 5.42Z',k.cuff);
    if(k.striped)path(c,'M-3.1 4.01Q-.2 5 3.09 4.07L3.16 4.94Q-.19 5.81-3.2 4.92Z',k.trim);
    if(band){
      path(c,'M-3.22.1Q-.08 1.5 3.25.26L3.14 3.36Q.41 4.52-3.13 3.48Z','#ef3045');
      path(c,'M1.28 1.64Q-.35.84-1.05 1.84Q-1.26 3.57 1.29 3.07L1.27 2.49Q-.33 3.08-.3 2.04Q-.2 1.42 1.27 2.11Z','#fff');
    }
  }
  function forearm(c,k,skin,gk){
    path(c,'M-1.87-1Q.53-2.47 1.86-.48Q2.4 1.5 1.72 5L1.22 8.76 1.37 10Q.3 11.9-1.49 10L-1.57 7.1Q-2.81 1.83-1.87-1Z',volume(c,gk?k.shirt:skin,-2.19,2.19));
    path(c,'M-1.5.01Q-1.88 3.52-.71 6.61L-.91.68Z','#fff9df46');
    if(gk)path(c,'M-1.67 6L1.7 6.19 1.64 10.31-1.81 10.1Z','#132745');
  }
  function hand(c,skin,gk){
    if(gk){
      path(c,'M-1.87-1L1.73-.99 2.78 1.96 2.29 5.27Q.2 6.43-2.12 5.32L-2.69 2.42-3.24 3.66Q-4.61 3.41-3.43 1.59Z',volume(c,white,-2.82,2.4));
      path(c,'M-2.01-1.11L1.89-.92 2.18.31-2.31.51Z M-2.2 2.26L2.22 1.61.91 3.68-2 3.11Z','#152848');
      path(c,'M-.41 4L-.18 5.52.21 4ZM1.13 3.78L1.37 5.37 1.65 4.1Z','#33416586');
    }else{
      path(c,'M-1.18-.38L1.16-.42 1.71 1.36 1.51 3.28Q.39 4.26-1.38 3.32L-1.61 1.72-1.14 1.04Z',volume(c,skin,-1.53,1.63));
      path(c,'M-1.7.97Q-2.36 2.55-.5 2.49L-.71 2.84Q-2.77 2.92-1.7.97M.38 3.15L1.59 2.81.91 3.37Z',skin[0]);
      path(c,'M-.74.12L-1.88.86Q-2.12 1.92-1.02 2.21L-.72 1.81-1.25 1.22Z',skin[2]);
    }
  }
  function arm(c,a,k,skin,gk){
    const {shoulder,elbow,wrist,fist,band,fabric}=a;
    // On a head-on run an upper arm can point directly away. Retain
    // the deltoid and wrist silhouettes as the projected bones shorten.
    if(Math.hypot(shoulder.x-elbow.x,shoulder.y-elbow.y)<5)
      oval(c,shoulder.x,shoulder.y,2.95,2.94,k.shirt[1]);
    if(Math.hypot(wrist.x-fist.x,wrist.y-fist.y)<1.45)
      oval(c,fist.x,fist.y,gk?2.54:1.49,gk?2.5:1.56,gk?white[1]:skin[1]);
    bone(c,shoulder,elbow,11,'a'+fabric+band,-4,-4,8,18,sleeve,k,skin,gk,band);
    bone(c,elbow,wrist,10,'w'+fabric,-3,-3,6,15,forearm,k,skin,gk);
    bone(c,wrist,fist,gk?3.7:2.7,'h'+fabric,-5,-2,9,9,hand,skin,gk);
  }
  // Wrapping side panels stay on the torso as the shoulders turn. The
  // shirts carry the game's own shield, weave and contrast sleeve bands.
  function jersey(c,k,back){
    path(c,'M-6.48-3L6.45-3Q7.06-.17 6.14 2.73Q3.4 4.99-.21 4.01Q-5.26 4.38-6.7 1.65Z',volume(c,k.shorts,-6.4,6.6));
    path(c,'M-7-1Q-6-4-6.6-7L-8.1-18.5Q-7-21-2-22L3-22Q7-21 8.1-18.5L6.2-8L6.9-4L6.5-1Q0 .37-7-1Z',
      light(c,-9,-17,8,-8,k.shirt));
    path(c,'M-7.99-18.62L-5.1-18-4.95-13.48-3.68-10.21-5.43-5.24-4.81-1.2-6.71-.94-6.17-5.81Z M7.94-18.24L5.3-18.3 5.32-13.28 3.61-8.24 5.1-4.26 4.84-1.36 6.36-.93 6.56-4.47 6.08-8.52Z','#09173552');
    path(c,'M-7.73-18.22L-6.24-18.91-5.53-14.29-6.19-13.49ZM-6.41-13L-5.12-12.49-4.46-10.81-5.7-11.33ZM4.73-11.59L6.98-12.67 6.49-11.31 4.18-10.23Z','#fff6e644');
    if(!back)path(c,'M-5.53-16.7L1.93-13.69 5.87-15.5 2.26-12.88ZM-5.36-14.46L.7-11.98 5.61-13.68 1.02-11.19ZM-4.99-12.87L-.71-10.58 4.95-11.83-.3-9.69Z M-4.09-11.1L-1.79-9.1 3.08-9.94-1.5-8.34Z','#dceffe2f');
    path(c,'M-6.51-8.53L-2.17-6.52 4.46-8.61-3.55-5.13 3.95-4.85-6.54-3.74-5.31-5.99Z M6.43-8.59L-.99-6.81 6.01-7.23Z M6.17-3.97L-.51-2.27 4.07-2.21-4.82-.89 6.19-1.61Z','#03163351');
    path(c,'M-5.89-18.21Q-3.34-16.59-1.51-17.49L-4.24-15.84ZM-4.79-8.68L-.71-7.09-3.17-7.59ZM-5.96-3.2L4.62-4.17 1.87-3.37-5.1-2.63ZM1.01-6L5.64-7.18 3.71-6.33Z','#fffdf43b');
    path(c,'M-7-2.18Q-1-.61 6.8-2.21L6.41-.82Q0 .56-6.96-.87Z',k.striped?k.trim:k.cuff);
    path(c,'M-7-2.54Q-1-.93 6.8-2.58L6.72-2.07Q0-.52-7-2.05Z','#effaff');
    if(!k.striped&&!back)path(c,'M-8 -19L0 -16.8 8 -19 7.5 -16.7 0 -14.7 -7.5 -16.7Z',k.cuff);
    else path(c,'M-8.22-19.31L-3.19-21.86-2.36-20.18-7.36-18.12ZM3.21-21.82L7.91-19.61 7.42-18.11 2.94-20.31Z',k.cuff);
    path(c,'M-3.84-21.58L-.73-22.42 3.86-21.82Q2.48-18.05.3-17.86Q-2.5-18.21-3.84-21.58Z','#0b1b35');
    path(c,'M-3.56-21.91Q-.01-18.14 3.59-21.91L3.96-21.48Q.62-16.6-3.82-21.21Z',k.trim);
    path(c,'M-4.01-21.6Q-.12-17.03 3.81-21.6L4.21-21.27Q.29-15.49-4.36-21.28Z','#f5fcff');
    if(back)path(c,'M-4.82-17.58Q0-16.48 4.83-17.58L4.55-16.39Q0-15.38-4.6-16.39Z','#ffffff9a');
  }
  // Condensed 5 × 9 numerals. Use the same cut corners and counters in
  // gameplay and on replays, even if the host has no condensed typeface.
  const digits=[
    'M1 0H4L5 1V8L4 9H1L0 8V1Z M1.7 1.6V7.4H3.3V1.6Z',
    'M.5 1.2L2.3 0H3.7V9H1.9V2.3L.5 3Z',
    'M0 1L1 0H4L5 1V4.2L1.7 6.8V7.4H5V9H0V6L3.3 3.4V1.6H1.7V3H0Z',
    'M0 0H4L5 1V3.7L4.2 4.4L5 5.2V8L4 9H0V7.4H3.3V5.2H1.1V3.6H3.3V1.6H0Z',
    'M1.7 0H3.4L1.6 5.1H2.9V3.2H4.5V5.1H5.3V6.7H4.5V9H2.9V6.7H0V5Z',
    'M0 0H5V1.6H1.7V3.5H4L5 4.5V8L4 9H0V7.4H3.3V5.1H0Z',
    'M1 0H4.8V1.6H1.7V3.4H4L5 4.4V8L4 9H1L0 8V1Z M1.7 5V7.4H3.3V5Z',
    'M0 0H5V1.8L2.4 9H.55L3.25 1.6H0Z',
    'M1 0H4L5 1V3.7L4.2 4.4L5 5.2V8L4 9H1L0 8V5.2L.8 4.4L0 3.7V1Z M1.7 1.6V3.6H3.3V1.6Z M1.7 5.2V7.4H3.3V5.2Z',
    'M1 0H4L5 1V8L4 9H.2V7.4H3.3V5.6H1L0 4.6V1Z M1.7 1.6V4H3.3V1.6Z'
  ];
  // A side-on back print rolls towards the edge of the shirt with the
  // shoulder turn. Do not paint a full-width number across the ribs.
  function printNumber(c,k,num,front,across){
    const back=front<0,w=back?1:.52,h=back?1.17:.58;
    if(!Number.isInteger(num)||num<1||num>99||Math.abs(front)<.23)return;
    c.translate((back?-1:1)*across*(1-Math.abs(front))*5,back?-15.55:-13.4);
    c.scale(w*(.25+.75*Math.abs(front)),h);
    c.translate(num<10?-2.5:-5.55,0);
    if(num>=10){
      path(c,digits[Math.trunc(num/10)],k.digits);
      c.translate(6.1,0);
    }
    path(c,digits[num%10],k.digits);
  }
  function shirt(c,hip,neck,k,front,across,num){
    const x=neck.x-hip.x,y=hip.y-neck.y;
    c.save();c.translate(hip.x,hip.y);c.rotate(Math.atan2(x,y));
    c.scale(.74+.26*Math.abs(front),Math.hypot(x,y)/22);
    const back=front<0;
    part(c,'j'+kits.indexOf(k)+back,-10,-24,20,30,jersey,k,back);
    if(front>.32){
      path(c,'M1.8-17.58Q3.38-18.4 5.1-17.58L4.97-15.46 3.4-14.28 1.98-15.46Z','#f6fbff');
      path(c,'M2.38-17.03L4.61-17.41 4.54-15.78 3.38-14.99 2.39-15.87Z',k.trim);
    }
    printNumber(c,k,num,front,across);
    c.restore();
  }

  // Generic, original faces. Three-quarter views reveal a cheek, ear and
  // brow; only the back of the head remains when watching the far stand.
  function face(c,skin,cut,angle){
    const prof=Math.sin(angle),look=Math.cos(angle);
    const shade=light(c,-4.5,-3,3.21,3,skin);
    const hair=light(c,-4,-4,3,1.5,hairColors[cut]);
    path(c,'M-3.7.34Q-4.37-5.27-.21-5.42Q4.13-5.31 3.76-.4L3.51.64 3.54 2.25 2.54 4.11 1.3 4.69-.59 4.56-2.93 2.95Z',shade);
    if(look>-.42){
      const profile=prof>.7,eye=profile?2.77:prof*2.32;
      if(profile)path(c,'M3.47-.87L4.68 1.35 3.32 1.89Z',skin[1]);
      // Eyebrow above an orbital shadow. Simplify at side angles so the
      // far eye disappears behind the bridge rather than crossing the jaw.
      for(const x of profile?[eye]:[eye-1.39,eye+1.39]){
        line(c,{x:x-.79,y:-.54},{x:x+.74,y:-.51},.45,'#382225cd');
        line(c,{x:x-.67,y:-.03},{x:x+.59,y:.07},.83,'#471a2138');
        oval(c,x+.07,.08,.36,.23,'#2a1a1f');
      }
      line(c,{x:eye+.06,y:1.41},{x:eye+.75,y:1.71},.44,'#451d2386');
      line(c,{x:eye-.82,y:2.69},{x:eye+.53,y:2.58},.43,'#471624ba');
      path(c,'M-2.08 1.18L-.42 1.49-1.34 2.03ZM2 .91L3.21.84 2.23 1.28Z','#ffe2c53b');
      path(c,'M-3.53-.56L-1.78 1.38-1.07 2.9 1.29 3.62 3.41 2.25 2.52 4.06.83 4.63-2.81 2.87Z',cut===2||cut===5?'#33162072':'#35172136');
    }
    const fall=clamp(.27-.82*look-(cut===1?.14:0),.04,1);
    c.beginPath();c.moveTo(-3.99,.26);
    if(cut===3){
      c.bezierCurveTo(-5.69,-1.61,-5.37,-4.17,-4.03,-4.25);
      c.quadraticCurveTo(-4.1,-6.3,-1.3,-6.1);
      c.quadraticCurveTo(.4,-7.91,2.47,-6);
      c.quadraticCurveTo(5.53,-6.17,4.21,-2.5);
    }else if(cut===4){
      c.quadraticCurveTo(-4.04,-5.31,.45,-5.41);
      c.lineTo(3.8,-6);c.quadraticCurveTo(5.2,-4.6,4.02,-2.7);
    }else if(cut===0){
      c.quadraticCurveTo(-4.8,-3.5,-2.2,-4.45);
      c.lineTo(-2.93,-5.51);c.quadraticCurveTo(.17,-5.1,2,-6.23);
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
    c.lineTo(-1.1-prof*.53,-1.74+fall*4.81);
    c.lineTo(-2.1-prof*.24,.29+fall*2.61);c.lineTo(-3.49,1.74+fall*.89);
    c.closePath();c.fillStyle=hair;c.fill();
    if(cut===5)oval(c,-3.9*prof,-3.75,2.22,2.06,hair);
    if(cut!==1)path(c,'M-3.03-3.82Q-.83-5.51 2.99-4.73L-.11-4.38 1.68-4.05Z M-2.33-2.56L-.29-3.61 1.21-3.27Z','#fdfcff25');
    const ex=Math.max(-3.66,-3.56+prof*2.65+Math.min(0,look)*2.62);
    oval(c,ex,.34,.73,1.05,skin[1]);oval(c,ex+.1,.4,.33,.52,skin[0]);
    if(look<-.94)oval(c,3.47,.35,.49,1.03,skin[1]);
  }
  function head(c,neck,skull,dx,dy,skin,cut,tilt){
    const x=skull.x-neck.x,y=skull.y-neck.y;
    line(c,offset(neck,0,.56),offset(skull,-x*.36,-y*.36),4.31,skin[0]);
    line(c,offset(neck,-.57,.43),offset(skull,-x*.23-.32,-y*.23),3.08,skin[1]);
    c.save();c.translate(skull.x,skull.y);c.rotate(tilt);
    const angle=Math.round(Math.acos(clamp(dy,-1,1))*12/Math.PI);
    c.scale(dx<0&&angle!==0&&angle!==12?-1:1,1);
    part(c,'f'+skins.indexOf(skin)+cut+'-'+angle,-7,-8,14,14,face,skin,cut,angle*Math.PI/12);
    c.restore();
  }

  function shadow(c,hip,neck,skull,legs,arms,dive,save,shade,light){
    // Project the solved vertical height, including a keeper's dive.
    // Screen Y also includes travel towards the far touchline.
    const sx=light?.x??.38,sy=light?1+light.y:1.19;
    const cast=(pt,h)=>offset(pt,h*sx,h*sy);
    const level=(pt,h)=>{
      const z=Math.max(0,pt.z??-pt.y);
      const height=save?z+(h-z)*dive:z;
      return pt.plant==null?height:height+(pt.plant-height)*save.support;
    };
    const waist=level(hip,save?.waist??8),chest=level(neck,save?.chest??10);
    const base=cast(hip,waist),collar=cast(neck,chest);
    const crown=cast(skull,level(skull,chest+Math.max(0,neck.y-skull.y)));
    if(!save&&legs.every(l=>l.lift<2))oval(c,0,.9,7.74,2.8,'#071e282a');
    else if(waist<12)oval(c,base.x,base.y,8.6,4.4,'#071e283a');
    for(const l of legs){
      // Peel the occlusion patch off at the heel first. Once airborne
      // the foot only contributes to the cast silhouette below.
      if(l.lift<4.5){
        const from=mid(l.ankle,l.toe,.08+.61*l.rock);
        const y=l.ankle.y+l.ankle.z,toe=l.toe.y+l.toe.z;
        line(c,{x:from.x,y:y+(toe-y)*(.08+.61*l.rock)},
          {x:l.toe.x,y:toe},4.34-l.lift*.49,l.lift>1?'#02172845':'#00111e87');
      }
    }
    // One silhouette avoids overprinting overlapping joints.
    c.beginPath();
    function castBone(a,b,r){
      const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1;
      const size=save ? .78 : .74;
      const x=dy*r/d*size,y=-dx*r/d*size;
      c.moveTo(a.x+x,a.y+y);c.lineTo(b.x+x,b.y+y);
      c.quadraticCurveTo(b.x-y*1.4,b.y+x*1.4,b.x-x,b.y-y);
      c.lineTo(a.x-x,a.y-y);
      c.quadraticCurveTo(a.x+y*1.4,a.y-x*1.4,a.x+x,a.y+y);c.closePath();
    }
    castBone(base,collar,7);castBone(collar,crown,3);
    c.moveTo(crown.x+3.47,crown.y);c.arc(crown.x,crown.y,3.47,0,tau);
    for(const l of legs){
      const knee=cast(l.knee,level(l.knee,6)),heel=cast(l.ankle,l.ankle.z);
      castBone(cast(l.hip,waist),knee,3.6);castBone(knee,heel,2.5);
      castBone(heel,cast(l.toe,l.toe.z),2.1);
    }
    for(const a of arms){
      const elbow=cast(a.elbow,level(a.elbow,chest*.72)),root=cast(a.shoulder,level(a.shoulder,chest));
      castBone(collar,root,3.4);castBone(root,elbow,2.8);
      castBone(elbow,cast(a.fist,level(a.fist,save?.hand??5)),2.1);
    }
    if(shade){c.save();c.globalAlpha*=1-shade*.82}
    c.fillStyle=save?'#0719256a':'#07192552';c.fill();
    if(shade)c.restore();
  }

  // The full pitch can put a 1.78 m player in six CSS pixels. Keep the same
  // animated joints and silhouette there, but skip subpixel gradients, fabric
  // folds, lettering and seams. Shirt numbers are still on the pitch overlay.
  function distant(c,kit,skin,hip,neck,skull,legs,arms,gk,dive,pixels,dx,dy,cut,num,front,across,save,shade,light){
    const tiny=pixels<13;
    // Keep a lit edge on the shoulder, knee and cheek. At match zoom a
    // sleeve is only two pixels wide, so use a single highlight per part.
    // Both keepers keep their own yellow and mint, including deep shade.
    const rim=kit.striped?'#98e4ff':gk||kit.official?kit.shirt[2]:'#ffda75';
    const shirtColor=gk||kit.official?kit.shirt[1]:kit.striped?'#005aff':'#ff7407';
    const boots='#0c1830';
    if(pixels>=18||save)shadow(c,hip,neck,skull,legs,arms,dive,save,shade,light);
    else{
      oval(c,0,1,11,3.6,'#03142190');
      if(shade){c.save();c.globalAlpha*=1-shade*.82}
      line(c,{x:0,y:1},{x:skull.x*dive-skull.y*(light?.x??.39)*(1-dive),
        y:skull.y*(light?dive-light.y*(1-dive):1.2*dive-.2)+4*dive},tiny?8:9,'#00172868');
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
      if(!tiny){
        line(c,offset(shoulder,-.68,-.5),offset(mid(shoulder,elbow,.45),-.68,-.5),2.55,rim);
        if(a.band)line(c,mid(shoulder,elbow,.17),mid(shoulder,elbow,.33),5.11,'#fa2e43');
        if(pixels>=19){
          const axis=mid(shoulder,elbow,.54);
          const x=elbow.y-shoulder.y,y=shoulder.x-elbow.x,k=2/(Math.hypot(x,y)||1);
          line(c,offset(axis,-x*k,-y*k),offset(axis,x*k,y*k),1.68,kit.cuff);
        }
      }
      if(gk)oval(c,fist.x,fist.y,2.7,3,'#fafaff');
    }
    if(!dive)sleeve(arms[0]);
    for(const l of legs){
      const cloth=l.kit||kit,flesh=l.skin||skin;
      line(c,l.ankle,l.toe,tiny?4.5:3.96,boots);
      line(c,l.ankle,l.knee,tiny?6:4.38,tiny?kit.sock[1]:cloth.sock[0]);
      if(!tiny){
        line(c,mid(l.knee,l.ankle,.12),offset(l.ankle,-.38,-.4),3.47,cloth.sock[1]);
        line(c,mid(l.knee,l.ankle,.14),mid(l.knee,l.ankle,.4),3.6,kit.striped&&!l.kit?'#ffc3ae':cloth.sock[2]);
        line(c,mid(l.ankle,l.toe,.23),l.toe,2.68,l.boot[2]);
      }
      line(c,l.hip,l.knee,5.8,tiny?skin[1]:flesh[0]);
      if(!tiny)line(c,mid(l.hip,l.knee,.4),offset(l.knee,-.57,-.5),4.3,flesh[1]);
      line(c,l.hip,mid(l.hip,l.knee,.54),8,tiny?kit.shorts[1]:cloth.shorts[0]);
      if(!tiny)line(c,offset(l.hip,-.6,-.52),offset(mid(l.hip,l.knee,.53),-.6,-.52),6.6,cloth.shorts[1]);
    }
    // Keep contrast against both cuts of the grass, including the mint GK.
    if(tiny){
      const shoulder=mid(neck,hip,.28),waist=mid(neck,hip,.76);
      line(c,waist,shoulder,16,kit.shirt[0]);
      line(c,offset(waist,-.6,-.8),offset(shoulder,-.6,-.8),13,shirtColor);
      // A contrast bar stays in the shorts, clear of both moving thighs.
      line(c,offset(hip,-3,0),offset(hip,3,0),7,kit.striped?'#ffffff':'#071535');
    }else{
      const x=neck.x-hip.x,y=hip.y-neck.y;
      c.save();c.translate(hip.x,hip.y);c.rotate(Math.atan2(x,y));
      c.scale(.88+.12*Math.abs(front),Math.hypot(x,y)/22);
      oval(c,0,.4,6.55,4.35,kit.shorts[1]);
      path(c,'M-6.4-.7H6L5.4 2.8 2.1 3.8-4.6 3.6-6.1 2Z',kit.striped?'#faffff':'#0a1026');
      path(c,'M-7 -1 L-8 -19 Q0 -24 8 -19 L6.3 -8 7 -1 Q0 1 -7 -1Z',kit.shirt[0]);
      path(c,'M-6.3-2L-7.6-19Q0-23 7-19L5.6-6 5-2Z',shirtColor);
      path(c,'M-8-19L-1-21-5-17-5.4-9-6.4-6Z',kit.shirt[2]);
      path(c,'M-8-19L-6.2-20-6.45-13-7.1-8Z',rim);
      path(c,'M-7 -2.7 Q1 -1.2 6 -2.7 L6.4 -1 Q-1 .5 -7 -1Z',kit.striped?kit.trim:kit.cuff);
      path(c,kit.striped||front<0?'M-7.5-19L-2.9-21.6 0-19.92 3-21.6 7.6-19 7.18-17.5 3.32-19.4 0-17.43-3.5-19.41-7.06-17.62Z':
        'M-7 -19L0 -17 7 -19 7 -16 0 -14 -7 -16Z',kit.cuff);
      if(pixels>=22){
        if(front<=-.23&&Number.isInteger(num)&&num>0&&num<100){
          // Keep the print clear of the side shading. Saturated blue
          // under white ink, amber under dark digits. No extra glyph.
          if(!gk)path(c,'M-6.1-16.6H6.1L5.9-4.1H-5.9Z',kit.striped?'#052a9d':'#ff9e28');
          // Allow a single digit more of the panel while preserving
          // the shoulder roll and the gap between two numerals.
          c.translate(0,1.35);c.scale(num<10?1.29:1.08,1.13);
          printNumber(c,kit,num,front,across);
        }else if(front>.32){
          path(c,'M1.57-16.6Q3.21-17.62 5-16.6L4.7-14.2 3.28-13.07 1.9-14.2Z','#fbffff');
          path(c,'M2.33-16L4.4-16 4.12-14.64 3.28-14.09 2.55-14.64Z',kit.trim);
        }
      }
      c.restore();
      line(c,neck,skull,4.38,skin[1]);
    }
    if(dive)sleeve(arms[0]);
    sleeve(arms[1]);
    oval(c,skull.x,skull.y,4.16,4.92,tiny?skin[1]:skin[0]);
    if(!tiny){
      oval(c,skull.x+dx*.84,skull.y+.17,3.5,4.23,skin[1]);
      if(pixels>=18&&dy>-.7)
        oval(c,skull.x+dx*2.45-.43,skull.y+1.07,1.64,2.19,skin[2]);
    }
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
    const age=a.age||0;
    if(a.upright){
      // A keeper attacking a cross stays upright. Keep the actual
      // take-off and landing, even as the arms follow a punched ball.
      const jump=a.lift*g.unit*k,waist=34.7+jump-5.5*a.bend;
      const lean=clamp(.4*d,2.4,6.4);
      const chest=waist+Math.sqrt(22**2-lean**2);
      const slide=clamp((d-12)*.35,0,5);
      const h=a.hold?height:(a.z+g.ball)*k;
      return {hip:point(slide,waist),neck:point(slide+lean,chest),ux,uy,
        target:a.hold?{x:bx,y:by}:point(d,h),hand:h,jump,waist,chest,
        upright:true,high:1,land:0,brace:0,grip:a.hold?a.weight:0};
    }
    // Separate the extended reach from the push off the turf below.
    const land=smooth((age-.05)/(a.hold?.22:.32))*(1-(a.follow||0));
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

  // Recovery after a parry. The wrist leads the landing, then one hand
  // supports the chest as the opposite knee comes forward. Use the pitch
  // axes, not screen Y, so jumping to either post has the same height.
  // Reconstruct from the contact sample even on a backwards replay seek.
  function pushUp(a,pose,home,hip,neck,skull,legs,arms,world=false){
    if(pose.gloves.upright)return 0;
    const t=pose.gloves.age;
    const weight=smooth((t-.025)/.205)*(1-smooth((t-.39)/.16))*(1-(pose.gloves.follow||0));
    if(!weight)return 0;
    const tuck=smooth((t-.175)/.165),push=smooth((t-.24)/.15),rise=smooth((t-.33)/.19);
    const across=clamp(a.y/(Math.hypot(a.x,a.y)||1),-.82,.82)*(1-rise);
    const forward=Math.sqrt(1-across*across);
    const set=(pt,f,s,h,foot=false)=>{
      const y=f*across+s*forward;
      const x=home*(f*forward-s*across)+y*(pose.skew||0);
      if(world){pt.x=x;pt.y=y;pt.z=h;return}
      pt.x+=(x-pt.x)*weight;
      pt.y+=(y*(pose.depth||.93)-h-pt.y)*weight;
      if(foot)pt.z+=(h-pt.z)*weight;
      else pt.plant=h;
    };
    const waist=6+8*push+15*rise,load=7-5*tuck-2*rise;
    const tilt=.18+.35*push+.76*rise;
    const pitch=Math.cos(tilt),lift=Math.sin(tilt);
    const front=load+pitch*22,chest=waist+lift*22;
    set(hip,load,0,waist);set(neck,front,0,chest);
    set(skull,front+pitch*6,0,chest+4+2*lift);
    for(let j=0;j<2;j++){
      const side=(2*j-1)*home,l=legs[j],r=arms[j];
      set(l.hip,load,side*3,waist);
      const step=side*(a.y<0?-1:1)>0;
      // Pull a boot underneath the body. Keep the other knee down
      // until the trunk is clear of the ground, then drive off the toe.
      const drive=step?tuck:rise;
      const f=step?-14+22*drive:-22+15*drive;
      const curl=step?4*(1-drive)+4*Math.sin(Math.PI*drive):5*(1-drive);
      const knee=step?1+16*drive-7*rise:-7+6*push+5*rise;
      set(l.knee,knee,side*(step?9+8*Math.sin(Math.PI*drive):5),step?6+12*drive:4+11*rise);
      set(l.ankle,f,side*7,3+curl,true);
      set(l.toe,f-4+9*drive,side*(8+2*Math.sin(Math.PI*drive)),1.7,true);
      l.lift+=(curl-l.lift)*weight;
      const release=step?tuck:smooth((t-.337)/.123);
      const x=front-3*pitch,z=chest-3*lift;
      set(r.shoulder,x,side*5,z);
      const reach=step?47:29;
      const end=reach+(x+11-reach)*release,height=3+(z-10)*release;
      // Solve the elbow between the palm and shoulder. Bend out to
      // the side on the turf and turn it back on the push.
      const dx=end-x,dz=height-z,d=Math.hypot(dx,dz)||1;
      const length=Math.hypot(d,5),arm=Math.min(length,24.5);
      const wrist=(arm-3.5)/length,hand=arm/length;
      set(r.fist,x+dx*hand,side*(5+5*hand),z+dz*hand);
      set(r.wrist,x+dx*wrist,side*(5+5*wrist),z+dz*wrist);
      const bend=Math.sqrt(Math.max(0,10.5**2-.25*(arm-3.5)**2));
      const angle=smooth((z-8)/13)*1.28;
      const back=bend*Math.sin(angle)/d,out=bend*Math.cos(angle)/length;
      const mid=wrist*.5-5*out/d;
      set(r.elbow,x+mid*dx+dz*back,side*(5+2.5*wrist+d*out),z+mid*dz-dx*back);
    }
    return weight;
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
    // Recover high behind the runner, lower the ankle *before* it
    // crosses back under the hip. With a high, symmetric pendulum the
    // knee would flick through almost a right angle in two frames.
    const lift=arc*(6+13*speed)*(1.21-.69*swing)*(1-.23*speed*smooth((swing-.28)/.39));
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
    const header=a.head??(a.height>1.22);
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
    return {side,weight,arc,header:header?{x,y}:null,pass,
      shiftF:clamp((reach+5)*.5,-12,12)*shift,shiftS:clamp((across-side*5)*.5,-12,12)*shift,
      dip:shift*(3.8-7*smooth((z-12)/20)),
      drive:through?.68:pass?.5:lob?.85:.8+.2*force,
      lean:header?6+6*arc:lob?-5:pass?2:3-5*arc,
      rise:header?clamp((a.height+.11)*unit-56,-6,18):0,
      forward:reach+(extension-reach)*arc,
      across:across*(1-arc)-side*(pass?2:5)*arc,
      lift:z*(1-arc)+Math.max(lift,z*.82)*arc,
      plant:5+(ox*dx+oy*dy)*hold,brace:(oy*dx-ox*dy)*hold};
  }

  // Set the receiving foot just before impact. Reconstruct the ball's
  // ground position from the camera derivatives, keeping its height
  // separate. This lets the boot ride back with the actual cushioned
  // ball, including when a replay stops or runs backwards.
  function firstTouch(p,pose,dx,dy,bx,by,height,r,trap,speed){
    const reach=1.01*67/1.78;
    const y=pose.ball?(by+height)/(pose.depth||.56):Math.sin(pose.watch)*reach;
    const x=pose.ball?bx-y*(pose.skew||0):Math.cos(pose.watch)*reach;
    const distance=Math.hypot(x,y);
    if(distance<1||distance>reach+5)return;
    // Leave the near boot by a settled ball instead of snapping back
    // to a square standing pose at the end of the touch.
    const wait=smooth((.22-speed)/.16)*smooth((32-distance)/8);
    const weight=pose.ball?Math.max(smooth(trap/.66),wait):.87*smooth((pose.receive-.52)/.48);
    const f=(x*dx+y*dy)/distance,s=(y*dx-x*dy)/distance;
    // Choose the foot in pitch coordinates, from the recorded approach.
    // Facing can change very quickly on the half-turn. Using the current
    // shoulder angle here would swap legs midway through cushioning.
    // Prefer the staggered front foot on a straight pass.
    const fixed=pose.ball&&(p.touchX||p.touchY);
    const incomingX=fixed?p.touchX||0:x,incomingY=fixed?p.touchY||0:y;
    const side=(p.team?-incomingY:incomingY)<.2*incomingX?-1:1;
    const extend=weight*(1-smooth((height-15)/8));
    if(!extend)return;
    const toBall=clamp(distance-r-1.5,0,33);
    // Open the instep on a square pass. For a ball coming from behind
    // use the heel, instead of turning the ankle through a half circle.
    const back=smooth((-f+.08)/.62);
    const angle=clamp(1.3*s,-1.04,1.04)*(1-.8*back);
    const toeF=5.6*Math.cos(angle),toeS=5.6*Math.sin(angle);
    const forward=f*toBall-toeF*(1-back),across=s*toBall-toeS*(1-back);
    const shift=extend*smooth((toBall-8)/23);
    return {side,extend,forward,across,toeF,toeS,lift:clamp(height-2.4,1.6,16)*(1-wait*(1-trap)),
      shiftF:shift*forward*.29,shiftS:shift*across*.29,dip:shift*5.2};
  }

  function bracePose(a,gloves,home){
    const hip={},neck={};
    const legs=[0,1].map(()=>({hip:{},knee:{},ankle:{},toe:{},lift:0}));
    const arms=[0,1].map(()=>({shoulder:{},fist:{},wrist:{},elbow:{}}));
    const weight=pushUp(a,{gloves},home,hip,neck,{},legs,arms,true);
    return weight?{weight,hip,neck,legs,arms}:null;
  }
  // The optional world-space renderer shares action timing and material
  // identities. The default Canvas path remains available without it.
  window.FootballerMotion=Object.freeze({footfall,markHeading,strikePose,firstTouch,glovePose,divePose,bracePose,
    kits,skins,cuts,hairColors,boots,digits});

  // Project a local skeleton: forward, across the shoulders, height.
  // The stride phase comes from distance travelled, not a wall-clock loop.
  window.drawFootballer=function drawFootballer(c,p,t=0,scale=1,contact=null,pose={}){
    const team=p.team===1?1:0,gk=!!p.gk,num=p.num||0;
    const eleven=pose.eleven,pixels=pose.pixelHeight??67*scale;
    // Stable personal details follow each shirt number through lineup
    // swaps, camera zooms and replay, independent of the simulation RNG.
    const official=pose.official;
    const kit=official?window.MatchOfficials.kit:kits[team+(gk?2:0)],id=official?.seed??(num+team*19);
    const skinIndex=(id*5+Math.floor(id/6))%skins.length;
    const skin=skins[skinIndex];
    const cut=cuts[id%cuts.length],boot=official?boots[0]:boots[(id+Math.floor(id/7))%boots.length];
    const fabric=official?'ref'+skinIndex:(team+(gk?2:0))*skins.length+skinIndex;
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
    const intake=eleven&&!gk&&!contact&&!kick&&!tossing&&!tackle&&!cheer&&!prep&&
      (ball&&(trap||speed<.22)||pose.receive>.52&&pose.watch!=null)?
      firstTouch(p,pose,dx,dy,bx,by,height,r,trap,speed):null;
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
    const settleStep=gait*Math.cos(phase+.16);
    const stumble=cheer||contact||tossing||!p.recover?0:(1-reaction)*Math.sin(Math.PI*clamp(p.recover/(p.recoverSpan||.38)))**2;
    const stride=Math.sin(phase+.24)*run*(.36+.64*speed)*along*(1-.77*quick);
    const windup=load*(1-kick);
    const nod=action?.header?strike:0;
    const swing=action?(strike-nod)*(.68+.32*action.arc)*action.drive:Math.sin(Math.PI*kick*.67);
    const follow=Math.sin(Math.PI*kick)**2;
    const strikeLift=action?(strike-nod)*action.lift:follow*9+3*swing;
    // The impact height distinguishes a stooping header from a jumping
    // one. Fold the knees for a low ball and land both feet after a rise.
    const rise=action?nod*action.rise:0;
    const aerial=nod*smooth((rise-5)/9);
    const jump=cheer&&t?Math.max(0,Math.sin(t*8+num))*7:Math.max(0,rise)+9.8*leap;
    const breath=t ? .35*Math.sin(t*3+num) : 0;
    const bounce=run*(.8+.65*speed)*((1-quick)*Math.cos(2*phase-1.47)+quick*.56*Math.cos(4*phase-1.47));
    // A small shift of weight keeps stationary teammates from all holding
    // precisely the same pose. Suppress it while controlling or striking.
    const still=cheer||contact?0:1-clamp(run+strike+swing+windup+trap+dive+overhead+lunge+stumble);
    const rest=still*Math.sin(.84*t+num*1.76+team);
    const hipHeight=34+bounce*(1-.29*jog-.33*stop)+.4*rest-5.2*stance-1.52*run+jump+Math.min(0,rise)-1.9*windup-11*lunge-
      1.7*drive-4.3*stop-1.8*bank*bank-4.4*dip-sink-
      2.1*turn*turn-3.4*bow-2.6*brake-3*stumble-(action?strike*(3+action.dip):0)-2*nod-3.5*mark-(intake?.dip||0);
    const style=(id%5-2)*.5;
    const lean=1.8+rest*1.1+run*(1.8+(3.3+.73*style)*speed)+stance*3+windup*4.5+(action?action.lean*strike:-5*swing)+
      6.3*pitch+1.5*drive-1.95*jog+.35*sprint-.6*support*support+3.4*dip-1.9*leap+
      overhead*(15*smooth(release/.5)-5)+lunge*6.4+12*bow-3*salute-6*brake+7*stumble+mark*(3.1-1.6*run);
    const shift=1.4*rest-.8*stride-turn*1.6-footSide*2.6*swing+mark*turn*3.2+.95*quick*run*Math.sin(2*phase)
      +1.65*support+1.45*bank;
    const chestHeight=hipHeight+22+breath-.026*lean*lean-.7*bank*bank;
    let hip=project(0,shift,hipHeight);
    let neck=project(lean,shift-footSide*1.8*swing+footSide*windup-turn*(4.8-6.6*mark)+5.4*bank-.76*support-.42*settleStep,
      chestHeight);
    const shiftF=intake?.shiftF||action?.shiftF||0,shiftS=intake?.shiftS||action?.shiftS||0;
    if(shiftF||shiftS){
      const move=ground(shiftF,shiftS,0);
      hip=offset(hip,move.x,move.y);
      neck=offset(neck,move.x*.7,move.y*.7);
    }
    if(eleven&&!gk){
      // As the leading foot lands towards the camera, carry the pelvis with
      // it. Without this shift the ankle can reach the ball only by stretching.
      const shift=ball?Math.max(clamp((by-5)*.58,0,9)*trap,8*run*clamp(dy))*(1-(intake?.extend||0)):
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
    if(action?.header){
      const {x,y}=action.header;
      const approach=Math.atan2(dx*y-dy*x,dx*x+dy*y);
      gaze=heading+clamp(approach,-1,1)*nod*(1-action.arc);
    }
    if(pose.goalLook!=null){
      const angle=pose.goalLook-heading;
      gaze+=reaction*(heading+clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-1.2,1.2)-gaze);
    }
    const gx=Math.cos(gaze),gy=Math.sin(gaze);
    let skull=offset(neck,(neck.x-hip.x)*.17+gx*1.27+dx*bow*3,-6.1+gy*.5+trap*1.3+overhead*.5+bow*3);
    if(action?.header){
      // The incoming cross can be well to one side of the outgoing
      // strike. Offset the neutral contact pose, leaving the forward
      // nod intact and the feet beneath the point of take-off.
      const {x,y}=action.header;
      const atImpact=project(1.8+6,0,0);
      const u=x+y*(pose.skew||0)-atImpact.x*1.17-gx*1.27;
      const v=y*(pose.depth||.56)-atImpact.y-gy*.5+breath-.48;
      const distance=Math.hypot(u,v),weight=nod/(distance||1);
      // Carry the pelvis along on a long jumping reach so the torso
      // cannot bend further as the cross travels over the far shoulder.
      const reach=clamp(distance-7.6,0,18+8*aerial)*weight;
      const bend=Math.min(reach,16*weight);
      hip=offset(hip,u*(reach-.58*bend),v*(reach-.58*bend));
      neck=offset(neck,u*(reach-.08*bend),v*(reach-.08*bend));
      skull=offset(skull,u*reach,v*reach);
    }
    const span=Math.hypot(neck.x-hip.x,neck.y-hip.y)||1;
    const ax=(neck.x-hip.x)/span,ay=(neck.y-hip.y)/span;
    if(save)skull=mid(skull,offset(neck,ax*6.4+gx,ay*6.4-1.2),dive);
    hip.z=hipHeight;neck.z=chestHeight;skull.z=chestHeight+6.1-trap*1.3-overhead*.5-bow*3;
    const legs=[],arms=[];
    let signalHand;
    // Counter-rotation of the shoulders. The shoulders open towards the
    // camera when waiting for a pass, then square up into a sprint.
    const opening=clamp(Math.sin(view)*meet,-1,1);
    const yaw=heading+dx*(.45+.23*rest-.29*run)*(1-overhead)*(1-.76*mark)+.34*stride-.36*windup-.26*lunge+
      .53*footSide*swing+.18*turn+.54*opening+stride*(.08*sprint+.14*drive-.12*jog);
    const pelvis=heading+dx*.34*(1-run)-stride*(.24+.08*sprint+.07*drive)+.3*windup-.35*footSide*swing+.56*turn+.18*opening+.24*lunge;
    const trapSide=intake?.side||((p.touchY||0)*dx-(p.touchX||0)*dy<0?-1:1);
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
      const hold=side===intake?.side?intake.extend:0;
      const roll=run*(foot.rock+foot.curl)*(shuffle?.23:1-.78*brake)*(1-hold);
      const hitting=side===footSide;
      // Recover the heel higher under the hips at speed. Lower and widen
      // the recovery step to regain balance when slowing or changing lane.
      let lift=jump+leap*(side>0?11:3)+aerial*(hitting?4.7:.9)+run*foot.lift*(shuffle?.24:1-.62*brake)*
        (1-.25*jog+.19*sprint-.28*stop)+(side===trapSide?trap*2:0)+
        (hitting?strikeLift+windup*12+lunge*1.3:0);
      const stagger=(num%5-2)*.5;
      const spread=5.5+stance*4.8-(shuffle?.4:2.6)*run+stagger*.51*(1-run)+overhead*1.1+
        3.25*mark+4.65*sideStep;
      let travel=run*foot.travel*along+leap*(side>0?9:-7)+aerial*(hitting?1.1:-4.8)+side*Math.abs(turn)*5+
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
      if(hold){
        travel+=hold*(intake.forward-travel);
        lateral+=hold*(intake.across-lateral);
        lift+=hold*(intake.lift-lift);
      }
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
      let toeF=5.6-2.1*open,toeS=side*(1-.75*run+3.4*open);
      if(hold){
        toeF+=hold*(intake.toeF-toeF);
        toeS+=hold*(intake.toeS-toeS);
      }
      let toe=ground(travel+toeF,lateral+toeS,1.7+lift,fold);
      let knee,kneeHeight,heelHeight=lift;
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
        // Rotate the hip sockets with the pelvis before solving both
        // bones. An opened hip draws the knee out on a cut or tackle.
        const h=hipHeight+.95*support*side-ankleHeight;
        const w=lateral-side*3.1*Math.cos(pelvis-heading)-shift-shiftS;
        const relative=forwardFoot+side*3.1*Math.sin(pelvis-heading)-shiftF;
        const distance=Math.hypot(relative,h,w)||1;
        // Preserve a slight flex at full extension. It removes the snap
        // at the straight-leg singularity without moving the support toe.
        const flex=16.7*16.7-.25*distance*distance-2.56;
        const bend=Math.sqrt(2.56+(flex+Math.sqrt(flex*flex+64))*.5);
        const slope=Math.hypot(h,w)||1;
        const forward=bend*slope/distance,up=bend*relative*h/(distance*slope);
        const outward=-bend*relative*w/(distance*slope);
        const splay=side*(.58+1.83*stance+1.38*mark+1.06*lunge+recover*1.61);
        const lateralBend=outward+splay;
        const depth=dy*forward+dx*lateralBend;
        knee=offset(mid(ha,ankle),dx*forward-dy*lateralBend+depth*(pose.skew||0)*.5,
          .59*depth-up);
        kneeHeight=ankleHeight+.5*h+up;
        const touch=Math.max(clamp((step-.68)*3)*run*(1-trap),!intake&&side===trapSide?trap:0)*(1-hold);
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
      knee.z=kneeHeight??hipHeight*.5;
      ankle.z=3+heelHeight+(ankleHeight-3-lift)*(1-dive);
      toe.z=1.7+heelHeight;
      legs.push({hip:ha,knee,ankle,toe,lift:heelHeight,depth:side*dx,boot,bootId:boots.indexOf(boot),rock,fabric});

      // The shoulder girdle turns with the torso. Anchor each arm on
      // the tilted seam, including on the drive into a change of pace.
      const seam=-side*front*(6.7+.35*style);
      const drop=3.24+side*(.85*support+1.3*bank+.42*settleStep)+seam*ax;
      let shoulder=offset(neck,-ay*seam-ax*3.24,drop+side*across*2.97);
      if(save?.target)shoulder=mid(shoulder,offset(neck,-ax*3-ay*side*5.2,-ay*3+ax*side*5.2),dive);
      const armStep=side*(-stride*(1-.23*jog+.17*sprint+.37*drive-.37*stop)+.29*quick*run*Math.sin(2*phase+.64));
      const guard=gk ? (.46+.54*ready)*(1-reaction) : 0;
      const balance=(hitting?lunge:windup+swing)+.48*meet+.64*stumble+.55*nod+.32*brake+aerial*(hitting?.22:.44)+
        mark*(.51+side*turn*.16+.08*side*Math.sin(2*phase)*run)+.45*stop+.32*Math.abs(bank)-.19*side*bank;
      const backswing=hitting?swing+windup:lunge;
      const shoulderAngle=clamp(-.18+armStep*(.69+.05*style)-run*.11+side*.17*rest+.48*balance-.7*backswing,-1.11,1.13);
      // The fist continues travelling for part of the recovery. Phase
      // comes from the stride so a paused frame never acquires inertia.
      const lag=side*settleStep*along*(.12+.17*sprint);
      const elbowAngle=shoulderAngle+.65+run*(.61+.19*speed-.46*quick)+armStep*.24+.08*rest+.12*balance+
        .16*sprint-.13*jog+.15*drive-.32*stop+lag;
      // Normalise in space before projection. An outstretched arm that
      // helps the player brake or fend must not have extra reach.
      const armBone=(length,angle,forward,lateral,raise)=>{
        const f=length*Math.sin(angle)+forward,h=-length*Math.cos(angle)+raise;
        const k=length/Math.max(1,Math.hypot(f,lateral,h));
        const v=project(k*f,k*side*lateral,k*h);
        v.z=k*h;
        return v;
      };
      const upper=armBone(11,shoulderAngle,guard*3,1.6+guard*5.1+balance*6+Math.abs(turn)*3,guard*3+balance*5);
      const lower=armBone(10,elbowAngle,guard*3.9,1+guard*1.8+balance*4-armStep*4,guard*6);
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
        if(side===1&&pose.greeting){
          const {weight,reach,height}=pose.greeting;
          const end=ground(reach*67/1.78,0,height*67/1.78);
          fist=mid(fist,end,weight);
          elbow=mid(elbow,offset(mid(shoulder,end),-dx*3,5),weight);
          wrist=mid(elbow,fist,.78);
        }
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
      if(!cheer&&!tossing&&!reaction){
        shoulder.z=chestHeight-drop;
        elbow.z=shoulder.z+upper.z;
        fist.z=elbow.z+1.26*lower.z+.74*run;
      }
      const signal=official?.arms[side>0?1:0];
      if(signal?.weight){
        const {x,y,h,weight}=signal,b=.56*y-h;
        elbow=mid(elbow,offset(shoulder,11*x,11*b+1),weight);
        wrist=mid(wrist,offset(shoulder,21*x,21*b),weight);
        fist=mid(fist,offset(shoulder,23.7*x,23.7*b),weight);
        elbow.z=shoulder.z+11*h;fist.z=shoulder.z+23.7*h;
        if(signal.card||signal.flag)signalHand=fist;
      }
      arms.push({shoulder,elbow,wrist,fist,depth:side*across,fabric,band:side===-1&&!gk&&num===8});
    }
    // Even if the ball comes back across him, plant on the original
    // side and yield to the second reach without swapping hands.
    if(save&&gloves&&gloves.age>0&&!gloves.hold)
      save.support=pushUp(p.parry||gloves,pose,home,hip,neck,skull,legs,arms);
    if(legs[0].depth>legs[1].depth)legs.reverse();
    if(arms[0].depth>arms[1].depth)arms.reverse();
    c.save();c.translate(p.x,p.y);c.scale(scale,scale);
    c.lineJoin='round';c.lineCap='round';
    const roof=eleven&&p.source&&window.drawStadium?.roof;
    const lighting=roof&&c.canvas?.dataset?.lighting;
    const shade=roof&&roof.shade(p.source,lighting);
    const light=lighting&&roof.cast?.(p.source,lighting);
    if(light&&window.Broadcast?.project){
      // Project a one-body-height shadow vector through the same oblique
      // lens used by the turf. Keep the source position untouched.
      const project=window.Broadcast.project,h=window.PitchScale.height;
      const a=project(p.source),b=project({x:p.source.x+light.x*h,y:p.source.y+light.y*h});
      light.x=(b.x-a.x)/(h*a.k);light.y=(b.y-a.y)/(h*a.k);
    }
    // The shoulders turn independently of the hips.
    if(!gk&&!official&&pixels>=13){
      const upper=shadeTable[Math.round(6*Math.abs(across))];
      const lower=shadeTable[Math.round(6*Math.abs(dx))];
      arms[0].kit=upper.kits[team];arms[0].skin=upper.skins[skinIndex];
      arms[0].fabric+=upper.tone*kits.length*skins.length;
      legs[0].kit=lower.kits[team];legs[0].skin=lower.skins[skinIndex];
      legs[0].fabric+=lower.tone*kits.length*skins.length;
    }
    if(eleven&&pixels<34){
      distant(c,kit,skin,hip,neck,skull,legs,arms,gk,dive,pixels,gx,gy,cut,num,front,across,save,shade,light);
      if(signalHand)window.MatchOfficials.prop(c,official,signalHand);
      c.restore();return;
    }
    shadow(c,hip,neck,skull,legs,arms,dive,save,shade,light);
    if(!dive)arm(c,arms[0],arms[0].kit||kit,arms[0].skin||skin,gk);
    for(const l of legs)leg(c,l,l.kit||kit,l.skin||skin);
    shirt(c,hip,neck,kit,front,across,num);
    if(dive)arm(c,arms[0],arms[0].kit||kit,arms[0].skin||skin,gk);
    arm(c,arms[1],kit,skin,gk);
    const tilt=clamp(.024*(neck.x-hip.x)+.21*bow*dx+.31*dive*home,-.74,.74);
    head(c,neck,skull,gx,gy,skin,cut,tilt);
    if(signalHand)window.MatchOfficials.prop(c,official,signalHand);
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
