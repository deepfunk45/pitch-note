// Static half-pitch artwork. Draw once per resolution and cache the layer.
window.drawStadium = function drawStadium(ctx) {
  ctx.save();
  const W=1000, H=640, top=82, bottom=606, goalX=915, mid=344;
  const tau=2*Math.PI;
  let seed=4017;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pick=a=>a[Math.floor(random()*a.length)];
  function gradient(x,y,u,v,...colors) {
    const g=ctx.createLinearGradient(x,y,u,v);
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
    return g;
  }
  function box(x,y,w,h,fill){
    ctx.fillStyle=fill;
    ctx.fillRect(x,y,w,h);
  }
  function disc(x,y,r,fill){
    ctx.fillStyle=fill;
    ctx.beginPath();
    ctx.arc(x,y,r,0,tau);
    ctx.fill();
  }
  function path(pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0],pts[1]);
    for(let i=2;i<pts.length;i+=2)ctx.lineTo(pts[i],pts[i+1]);
  }
  function shape(points,fill){
    path(points);ctx.closePath();ctx.fillStyle=fill;ctx.fill();
  }
  function stroke(points,color,width=1){
    path(points);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }

  // Mown stripes, sunlight and individual blades. Keep the same grain on resize.
  box(0,0,W,H,gradient(0,top,0,bottom,'#117958','#189b61','#16a05b','#12945c','#0d7751'));
  for(let x=-55;x<W;x+=180)box(x,0,90,H,'#002e3f17');
  const sun=ctx.createRadialGradient(355,237,70,355,237,660);
  sun.addColorStop(0,'#b3ec401f');
  sun.addColorStop(.64,'#fff61106');
  sun.addColorStop(1,'#092f5036');
  box(0,0,W,H,sun);
  for(const [c,n] of [['#013f321a',11500],['#ceff9421',11000],['#023a3210',3800]]){
    ctx.fillStyle=c;
    for(let i=0;i<n;i++){
      const size=n<4000?4:1;
      ctx.fillRect(random()*W,60+random()*580,(random()*2+.6)*size,(random()+.7)*size);
    }
  }

  // White markings, in play coordinates. Only the attacking goal is visible.
  ctx.strokeStyle='rgba(245,255,232,.83)';
  ctx.lineWidth=3.6;ctx.lineJoin='round';
  ctx.beginPath();
  ctx.moveTo(0,top);ctx.lineTo(goalX,top);ctx.lineTo(goalX,bottom);ctx.lineTo(0,bottom);
  ctx.moveTo(125,top);ctx.lineTo(125,bottom);
  ctx.moveTo(248,mid);ctx.ellipse(125,mid,123,96,0,0,tau);
  ctx.moveTo(goalX,156);ctx.lineTo(686,156);ctx.lineTo(686,532);ctx.lineTo(goalX,532);
  ctx.moveTo(goalX,217);ctx.lineTo(825,217);ctx.lineTo(825,471);ctx.lineTo(goalX,471);
  const a=Math.acos(74/123);
  ctx.moveTo(686,mid+96*Math.sin(a));ctx.ellipse(760,mid,123,96,0,Math.PI-a,Math.PI+a);
  ctx.moveTo(goalX,top+17);ctx.ellipse(goalX,top,21,17,0,Math.PI/2,Math.PI);
  ctx.moveTo(goalX-21,bottom);ctx.ellipse(goalX,bottom,21,17,0,Math.PI,Math.PI*1.5);
  ctx.stroke();
  for(const x of [125,760])disc(x,mid,4.3,'#f3ffe7df');

  // Cast shadows from the upper stand and the canopy over the near touchline.
  box(0,65,W,77,gradient(0,65,0,142,'#04243f77','#0635481d','#00364900'));
  box(0,523,W,117,gradient(0,523,0,640,'#01274100','#05334414','#062b416b'));
  shape([0,505,251,640,0,640],'#052e4718');
  shape([612,640,1000,534,1000,640],'#062c4612');
  for(let i=0;i<100;i++){
    const x=random()*W,y=random()<.45?69+random()*9:614+random()*26;
    box(x,y,random()*4+1,1.8,pick(['#fff8','#508cffaa','#f928555d','#ffd4589a']));
  }

  // Wire grid between four perspective corners, used for the back, roof and side.
  function net(p,q,r,s,columns,rows,fill,wire){
    shape([...p,...q,...r,...s],fill);
    const mix=(v,w,f)=>[v[0]+(w[0]-v[0])*f,v[1]+(w[1]-v[1])*f];
    ctx.beginPath();
    for(let i=0;i<=columns;i++){
      ctx.moveTo(...mix(p,q,i/columns));ctx.lineTo(...mix(s,r,i/columns));
    }
    for(let i=0;i<=rows;i++){
      ctx.moveTo(...mix(p,s,i/rows));ctx.lineTo(...mix(q,r,i/rows));
    }
    ctx.strokeStyle=wire;ctx.lineWidth=1.5;ctx.stroke();
  }
  function frame(coords,width){
    stroke(coords,'#04293b77',width+3);
    stroke(coords,'#c8dce6',width);
    stroke(coords.map((n,i)=>i%2?n-1.2:n-.6),'#fff',width*.6);
  }
  const far=[915,250],near=[915,438],bar1=[930,222],bar2=[930,410];
  const rear1=[980,250],rear2=[980,438],roof1=[964,222],roof2=[964,410];
  shape([915,250,980,250,1000,268,1000,452,947,456,915,438],'#05253942');
  box(916,250,64,188,gradient(917,244,978,248,'#041a3c0d','#0726407d'));
  net(far,bar1,roof1,rear1,3,5,'#cffaff23','#e9fbff80');
  net(roof1,rear1,rear2,roof2,3,20,'#16415d60','#e1f9ffbb');
  stroke([...rear1,...rear2,...near],'#b1d7d9',2.5);
  net(bar1,roof1,roof2,bar2,4,20,'#e0faff29','#f6fffdcd');
  net(bar2,roof2,rear2,near,5,3,'#c7e9f45e','#f5fffdde');
  ctx.lineCap='round';
  frame([...bar1,...roof1],3.5);frame([...bar2,...roof2],3.5);
  frame([...far,...bar1,...bar2,...near],7);
  for(const y of [250,438])disc(915,y,3.7,'#fff');

  // Small supporters on three terraces, leaving an uncluttered playing area.
  box(0,0,W,58,gradient(0,0,0,54,'#102242','#073674','#0e2650'));
  const shirts=['#1a5bdd','#1557c1','#75abec','#103782','#f6f9fe','#357df7','#ee3e56'];
  const faces=['#f5c394','#ce8f69','#ebaa79','#995f48'];
  for(let row=0;row<3;row++){
    const y=3+row*14;
    box(0,y+6,W,3,'#04163099');
    for(let i=0;i<94;i++){
      const x=i*11+row%2*5;
      const h=y+random()*4;
      const shirt=pick(shirts),skin=pick(faces);
      box(x-4.5,h,9,11,shirt);
      if(random()>.52){
        const side=random()<.5?-1:1;
        stroke([x+side*3,h+4,x+side*6,h-4],shirt,3);
        disc(x+side*6,h-5,1.55,skin);
      }
      disc(x,h-1,3.4,skin);
      stroke([x-2.6,h-2,x-1.3,h-4,x+2.5,h-3.5],pick(['#18283a','#163376',shirt]),2.8);
    }
  }
  for(const x of [159,502,841]){
    shape([x-11,0,x+11,0,x+16,46,x-16,46],'#32466a');
    for(let i=1;i<7;i++)box(x-10-i*.5,i*7,20+i,2,'#6e839e');
    for(const d of [-1,1])stroke([x+d*12,0,x+d*16,42],'#a3bde1',2);
  }
  // Folds alternate between a sunlit strip and the shaded underside.
  function flag(x,y,scale,d){
    ctx.save();ctx.translate(x,y);ctx.scale(d*scale,scale);ctx.rotate(-.14);
    stroke([0,0,0,45],'#cbddec',2.5);
    const colors=['#1966ff','#ffffff','#fc3951'];
    for(let i=0;i<3;i++){
      const t=i*8;
      ctx.beginPath();ctx.moveTo(0,t);
      ctx.bezierCurveTo(16,t-10,33,t+12,55,t+2);
      ctx.lineTo(55,t+10);ctx.bezierCurveTo(33,t+20,16,t-2,0,t+8);
      ctx.closePath();ctx.fillStyle=colors[i];ctx.fill();
    }
    ctx.globalAlpha=.28;shape([15,-1,21,0,23,25,17,24],'#113270');
    ctx.restore();
  }
  flag(35,9,1,1);flag(298,6,.89,-1);flag(607,10,1.1,1);flag(930,7,.9,-1);

  // Advertising fascia repeats the original three-colour identity.
  box(0,41,W,30,'#15263d');
  box(0,42,W,2,'#b6c6ed');
  box(0,69,W,5,'#03193348');
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='italic 900 16px Arial, sans-serif';
  for(let i=0;i<5;i++){
    const x=i*200,light=i%2===1;
    box(x+1,45,198,22,light?'#e3f1ff':'#10398a');
    box(x+1,45,198,4,'#ffffff1a');
    for(const side of [0,157]){
      ['#176bff','#ffffff','#f13555'].forEach((c,j)=>{
        const l=x+side+9+j*7;
        shape([l,65,l+8,47,l+14,47,l+6,65],c);
      });
    }
    ctx.fillStyle=light?'#102a60':'#f7fbff';
    ctx.fillText('PITCH NOTE',x+100,57,123);
  }
  for(const y of [top,bottom]){
    stroke([goalX,y,goalX+22,y+10],'#0928415e',3);
    stroke([goalX,y,goalX,y-42],'#f4f8ed',2.6);
    shape([goalX,y-43,goalX+25,y-36,goalX,y-27],'#ffce47');
    shape([goalX,y-43,goalX+25,y-36,goalX,y-36],'#ff4355');
  }
  ctx.restore();
};
