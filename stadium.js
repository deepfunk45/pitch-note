// Surface art is cached by the two match renderers. Every marking and post is
// in simulation coordinates. Camera perspective is applied to the whole layer.
// The same painter runs in a dedicated worker or in the document. No DOM,
// URLs or injected code are needed to build the worker's copy of the pitch.
(function installStadium(window){
window.drawStadium = function drawStadium(c,staticOnly=false,full=false,eleven=false,lighting='day',quick=false){
  const pitch=eleven?window.PitchScale:null;
  const evening=eleven&&lighting==='evening',night=eleven&&lighting==='night';
  const left=-150,width=1300,top=pitch?.top??82,bottom=pitch?.bottom??606;
  const mid=pitch?.mid??344,goal=pitch?.right??915,tau=Math.PI*2;
  let seed=74011;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pick=items=>items[Math.floor(rand()*items.length)];
  function gradient(x,y,x2,y2,...colors){
    const g=c.createLinearGradient(x,y,x2,y2);
    colors.forEach((t,i)=>g.addColorStop(i/(colors.length-1),t));
    return g;
  }
  function box(x,y,w,h,color){
    c.fillStyle=color;c.fillRect(x,y,w,h);
  }
  function spot(x,y,r,color){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
  }
  function path(points){
    c.beginPath();c.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  }
  function stroke(points,color,w=1){
    path(points);c.strokeStyle=color;c.lineWidth=w;c.stroke();
  }
  function plane(points,color){
    path(points);c.closePath();c.fillStyle=color;c.fill();
  }
  function softLight(ctx,x,y,w,h,...colors){
    ctx.save();ctx.translate(x,y);ctx.scale(w,h);
    const tint=ctx.createRadialGradient(0,0,0,0,0,1);
    colors.forEach((t,i)=>tint.addColorStop(i/(colors.length-1),t));
    ctx.fillStyle=tint;ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }
  const wash=(...args)=>softLight(c,...args);
  function both(fn){
    fn(false);
    if(full||eleven){
      c.save();c.translate(1000,0);c.scale(-1,1);fn(true);c.restore();
    }
  }
  function surface(w,h){
    const tile=c.canvas?.ownerDocument?.createElement?.('canvas')||
      (typeof OffscreenCanvas==='function'?new OffscreenCanvas(w,h):null);
    if(tile){tile.width=w;tile.height=h}
    return tile;
  }
  // Make the grass on the pitch plane. Noise fixed to the camera would crawl
  // over the stripes on a pan. The four layers have different blade lengths
  // across and along the grain, including a close-up layer of light tips.
  let grainPattern;
  function grain(){
    const size=quick?96:eleven?384:256;
    const tile=surface(size,size);
    if(!tile||!c.createPattern)return;
    const brush=tile.getContext('2d');
    if(!brush?.createImageData||!brush.putImageData)return;
    const image=brush.createImageData(size,size),pixels=image.data;
    const values=new Float32Array(size*size);
    for(const [w,h,gain] of [[size/8,size/16,19],[16,24,18],[8,4,23],[2,4,38]]){
      const n=size/w,m=Math.round(size/h),noise=new Float32Array(n*m);
      for(let i=0;i<noise.length;i++)noise[i]=(rand()-.5)*gain;
      // Interpolate each column once per line, then walk to the next
      // column in w small steps. Wrap at the last sample on both axes.
      for(let y=0;y<size;y++){
        const fy=y*m/size,iy=Math.floor(fy),dy=fy-iy;
        const row=iy*n,next=(iy+1)%m*n;
        let start=noise[row]*(1-dy)+noise[next]*dy,index=y*size;
        for(let x=1;x<=n;x++){
          const j=x===n?0:x,end=noise[row+j]*(1-dy)+noise[next+j]*dy,step=(end-start)/w;
          for(let t=0;t<w;t++)values[index++]+=start+step*t;
          start=end;
        }
      }
    }
    for(let i=0;i<values.length;i++){
      const n=values[i]+(rand()+rand()-1)*(eleven?68:62),light=n>0;
      pixels[i*4]=light?158:11;pixels[i*4+1]=light?201:44;
      pixels[i*4+2]=light?104:25;pixels[i*4+3]=Math.abs(n);
    }
    // Pair a bright cut with its shaded root. Each pair is a few centimetres
    // on the XI pitch and dissolves into the sward at tactical-view scale.
    for(let j=0;j<size*size/24;j++){
      const i=Math.floor(rand()*(values.length-size-1))*4;
      pixels[i]=207;pixels[i+1]=227;pixels[i+2]=113;pixels[i+3]=29+rand()*45;
      const root=i+size*4+(j%2)*4;
      pixels[root]=10;pixels[root+1]=40;pixels[root+2]=30;pixels[root+3]=37+rand()*43;
    }
    brush.putImageData(image,0,0);
    grainPattern=c.createPattern(tile,'repeat');
    if(eleven){
      c.save();c.scale(.58,.55);
      box(left/.58,0,width/.58,725/.55,grainPattern);c.restore();
    }else box(left,55,width,670,grainPattern);
  }
  // Chalk follows the cut of the grass without changing the physical
  // width or position used for decisions about the whole ball crossing.
  function paintLine(){
    c.stroke();
    if(!grainPattern)return;
    c.save();c.globalAlpha=.42;c.strokeStyle=grainPattern;c.stroke();c.restore();
  }
  function footmarks(cx,cy,r,spread,n){
    for(const ink of ['#17331f5c','#6883407a','#bcaf655a']){
      c.beginPath();
      for(let i=0;i<n;i++){
        const a=rand()*tau,d=rand()**.73*r,x=cx+Math.cos(a)*d,y=cy+Math.sin(a)*spread*d;
        const dx=(rand()-.5)*r*.24,dy=(rand()-.5)*r*.19;
        c.moveTo(x,y);c.lineTo(x+dx*.45,y+dy*.72);c.lineTo(x+dx,y+dy);
      }
      c.lineWidth=eleven?.37:.8;c.strokeStyle=ink;c.stroke();
    }
  }
  function turfLights(){
    // Broad pools of light can be painted far below the texture resolution.
    // This keeps the detailed pass for sharp blades, scuffs and field lines.
    const layer=surface(650,364)?.getContext('2d')||c;
    if(layer!==c){layer.scale(.5,.5);layer.translate(-left,0)}
    const pool=(...args)=>softLight(layer,...args);
    if(night){
      // Four broad, overlapping pools from the two floodlight banks.
      for(const end of [-1,1])for(const side of [-1,1])
        pool(500+end*25*pitch.unit,mid+side*16*pitch.unit,322,242,'#a3f8a929','#92efca16','#6faacf00');
      pool(500,mid,332,246,'#10364120','#12445500');
    }else if(evening){
      pool(311,214,491,318,'#ffcd7c21','#fac16b0c','#ffd78e00');
      pool(795,419,429,335,'#ffe0a21e','#ffdb790f','#fcca9200');
    }else{
      pool(233,303,348,272,'#d9ee8723','#dddd8612','#d6f4ab00');
      pool(770,349,327,302,'#f1ee8f20','#e7ee8511','#fff4b100');
      pool(501,433,410,298,'#aada6d16','#cadf5c00');
      pool(484,137,622,192,'#87dcca24','#89dcd500');
    }
    pool(goal,mid,199,453,'#0c373127','#00262800');
    if(full||eleven)pool(1000-goal,mid,199,453,'#0c373127','#00262800');
    for(let i=0;i<80;i++)pool(40+rand()*920,35+rand()*620,16+rand()*55,8+rand()*34,
      pick(['#1543270d','#d7ce650f']),'#12412600');
    if(layer!==c)c.drawImage(layer.canvas,left,0,width,728);
  }
  function matchLawn(){
    const u=pitch.unit;
    const ground=night?['#0b3936','#125634','#166038','#155937','#0a3933']:
      evening?['#3d692f','#497730','#45782e','#4f792e','#376737']:
        ['#155448','#17673e','#207840','#287840','#124e3f'];
    box(left,-100,width,825,gradient(0,20,0,674,...ground));
    // Six 6 m bands from halfway, then three 5.5 m bands meeting the
    // penalty area and the goal area. Carry the pattern onto the apron.
    const edge=i=>500+Math.sign(i)*(Math.min(6,Math.abs(i))*6+Math.max(0,Math.abs(i)-6)*5.5)*u;
    for(let i=-14;i<14;i++){
      const x=edge(i),w=edge(i+1)-x;
      box(x,0,w,700,night?(i%2?'#001d3623':'#94d28821'):i%2?'#07382f27':'#cfe87a1e');
      for(let j=0;j<4;j++){
        const track=x+j*w/4;
        box(track,0,.8,700,'#11371d0a');
        box(track+.85,0,1.1,700,'#c1d9830e');
        box(track,0,w/4,700,pick(['#0b372505','#d2e56805']));
      }
    }
    for(let i=0;i<10;i++)box(left,mid+(i-5)*u*9,width,u*4.5,'#afe87e0f');
    turfLights();
    if(quick){grain();return}
    both(()=>{
      // Wear stays near the six-yard area, with individual scuffs around the spot.
      wash(goal-u*1.25,mid,3.35*u,5.3*u,'#bb984c56','#ac90442c','#cda36500');
      for(let i=0;i<14;i++)wash(goal-u*(.3+rand()*2.5),mid+(rand()-.5)*6*u,
        3+rand()*5,2.5+rand()*6,pick(['#b19e652c','#7b704022']),'#b6ad7000');
      for(let i=0;i<230;i++){
        const a=rand()*tau,d=u*rand(),x=goal-u*1.4+Math.cos(a)*d*3;
        if(x>goal)continue;
        box(x,mid+Math.sin(a)*d*5.2,rand()*2+.3,.32+rand()*.72,pick(['#624c2e42','#c2b88946','#42362a25']));
      }
      wash(goal-11*u,mid,4,3.8,'#bfab6b86','#926f3c00');
    });
    grain();
    footmarks(500,mid,2*u,1.2,58);
    both(()=>{
      footmarks(goal-u*11,mid,u*1.45,.9,47);
      footmarks(goal-u*5.5,mid,u*2.8,1.85,81);
    });
    for(let i=0;i<1800;i++){
      box(36+rand()*928,30+rand()*630,.2+rand()*1.25,.2+rand()*.57,
        pick(['#7d8b2939','#143b1c57','#dfdf8534']));
    }
    // Broken divots, including the short streaks left by a sliding boot.
    // Concentrate them in front of goal rather than graining all the grass.
    both(()=>{
      for(let i=0;i<250;i++){
        const x=goal-u*(.3+rand()**2*9),y=mid+(rand()-.5)*u*12;
        const dx=rand()*2+.3,dy=(rand()-.5)*1.7;
        stroke([x,y,x+dx,y+dy],pick(['#61442b59','#3444285c','#bdad604f']),.23+rand()*.42);
        stroke([x,y-.36,x+dx*.7,y+dy*.73-.36],'#dbdb872d',.35);
      }
    });
  }
  // IFAB Law 1. The physical goal frame is projected separately with the
  // players; the ground painter only owns the white markings.
  function matchMarkings(){
    const {unit:u,halfGoal,halfLine}=pitch,centre=(pitch.left+goal)/2;
    const chalk=night?'#eaf9ffff':evening?'#fff6dcf7':'#f9fff3f5',radius=9.15*u,penalty=goal-11*u;
    const corner=u,arc=Math.acos((16.5-11)/9.15);
    c.lineWidth=halfLine*2;c.lineCap='butt';c.strokeStyle=chalk;c.lineJoin='miter';
    c.beginPath();c.moveTo(pitch.left,top);c.lineTo(goal,top);c.lineTo(goal,bottom);
    c.lineTo(pitch.left,bottom);c.closePath();
    c.moveTo(centre,top);c.lineTo(centre,bottom);
    c.moveTo(centre+radius,mid);c.arc(centre,mid,radius,0,tau);
    paintLine();spot(centre,mid,.15*u,chalk);
    both(()=>{
      c.beginPath();
      for(const metres of [5.5,16.5]){
        const depth=metres*u,x=goal-depth,r=halfGoal+depth;
        c.moveTo(goal,mid-r);c.lineTo(x,mid-r);c.lineTo(x,mid+r);c.lineTo(goal,mid+r);
      }
      c.moveTo(goal-16.5*u,mid+radius*Math.sin(arc));
      c.arc(penalty,mid,radius,Math.PI-arc,Math.PI+arc);
      c.moveTo(goal,top+corner);c.arc(goal,top,corner,Math.PI/2,Math.PI);
      c.moveTo(goal-corner,bottom);c.arc(goal,bottom,corner,Math.PI,1.5*Math.PI);
      // Optional 9.15 m marks are measured from the edge of the corner arc.
      for(const dir of [-1,1]){
        const y=dir<0?top:bottom,x=goal-corner-radius;
        c.moveTo(x,y+dir*u*.4);c.lineTo(x,y+dir*u*1.2);
        const iy=y-dir*(corner+radius);
        c.moveTo(goal+.4*u,iy);c.lineTo(goal+1.2*u,iy);
      }
      paintLine();spot(penalty,mid,.15*u,chalk);
    });
    for(const dir of [-1,1]){
      const x=centre+dir*11*u;
      stroke([x-6*u,bottom+3.5*u,x-6*u,bottom+u,x+6*u,bottom+u,x+6*u,bottom+3.5*u],
        '#f3ffefe6',2*halfLine);
    }
  }
  function wear(){
    const r=full?70:101;
    wash(898,mid,r,r*1.12,'#bf955893','#ac994047','#989d4b00');
    wash(904,mid+6,r*.6,r*.63,'#a88b6396','#b6a65f00');
    for(let i=0;i<650;i++){
      const a=rand()*tau,d=r*rand(),x=901+d*Math.cos(a),y=mid+1.13*d*Math.sin(a);
      if(x>goal)continue;
      box(x,y,1+rand()*5,.65+rand()*1.4,pick(['#70552d42','#c6b38547','#453d2930','#c0bc6c3d']));
    }
  }
  // Mowing passes start at the halfway line. Wheel tracks run along their edges.
  function lawn(){
    box(left,48,width,677,gradient(0,55,0,700,'#1a6249','#1f7a41','#2a7e44','#277940','#104c38'));
    const strip=full?830/14:79,center=full?500:125;
    for(let i=-11;i<14;i++){
      const x=center+i*strip;
      if(x+strip<left||x>left+width)continue;
      const light=!(i%2);
      box(x,58,strip,620,light?'#d1e37a1e':'#003f2926');
      box(x+1,65,1.6,570,light?'#143e2a16':'#b5bf5b13');
      for(let j=1;j<5;j++){
        box(x+strip*j/5,58,.9+rand()*3,585,pick(['#00321b08','#c3e0710d']));
      }
    }
    for(let y=top-65;y<660;y+=131)box(left,y,width,65.5,'#95be5711');
    turfLights();
    if(quick){grain();return}
    both(wear);
    grain();
    footmarks(center,mid,37,1,92);
    for(let i=0;i<1250;i++){
      const x=left+rand()*width,y=63+rand()*665;
      box(x,y,rand()*5,.45+rand(),pick(['#7d8b2939','#123b1457','#dfdf8533']));
    }
  }
  function markings(){
    const chalk='#fbffe9d9',line=full?2.25:2.85,centre=full?500:125;
    const rx=full?78:123,ry=full?78:96;
    c.lineWidth=line;c.strokeStyle=chalk;c.lineJoin='miter';
    c.beginPath();c.moveTo(full?85:left,top);c.lineTo(goal,top);
    c.lineTo(goal,bottom);c.lineTo(full?85:left,bottom);
    if(full)c.closePath();
    c.moveTo(centre,top);c.lineTo(centre,bottom);
    c.moveTo(centre+rx,mid);c.ellipse(centre,mid,rx,ry,0,0,tau);
    paintLine();spot(centre,mid,full?3.4:4,chalk);
    both(()=>{
      const boxX=full?770:686,depth=full?167:188,smallX=full?861:825,half=full?115:127;
      const penalty=full?814:760,aX=full?74:123,aY=full?74:96;
      const arc=Math.acos((penalty-boxX)/aX),corner=full?14:18;
      c.beginPath();
      for(const [x,r] of [[boxX,depth],[smallX,half]]){
        c.moveTo(goal,mid-r);c.lineTo(x,mid-r);c.lineTo(x,mid+r);c.lineTo(goal,mid+r);
      }
      c.moveTo(boxX,mid+aY*Math.sin(arc));
      c.ellipse(penalty,mid,aX,aY,0,Math.PI-arc,Math.PI+arc);
      c.moveTo(goal,top+corner);c.arc(goal,top,corner,Math.PI/2,Math.PI);
      c.moveTo(goal-corner,bottom);c.arc(goal,bottom,corner,Math.PI,1.5*Math.PI);
      paintLine();spot(penalty,mid,full?3.3:3.9,chalk);
      // The goal line includes the paint edges used for whole-ball decisions.
      const mouth=full?74:94;
      stroke([goal,mid-mouth,goal,mid+mouth],'#f9feeb88',3.6);
      for(const y of [top-7,bottom+7])stroke([goal-aX,y,goal-aX,y+3],chalk,line*.85);
    });
    for(const side of [-1,1]){
      const x=centre+side*78;
      stroke([x-53,617,x-53,643,x+53,643,x+53,617],'#ecf2d8a3',1.5);
    }
  }
  // Raking sunlight reaches the centre of the ground through the open roof.
  function standsShadow(){
    box(left,58,width,122,gradient(0,58,0,180,'#0e263c79','#062a401c','#0b345000'));
    box(left,450,width,275,gradient(0,450,0,720,'#0c355000','#0e274827','#081d4072'));
    plane([left,55,1150,55,1150,166,707,80,338,80,left,183],'#09203531');
    plane([left,427,228,627,822,627,1150,510,1150,725,left,725],'#0a213b38');
    for(let i=0;i<16;i++){
      const x=left-6+i*20,y=421+i*11;
      stroke([874+i*18,597-i*7,914+i*18,710-i*7],'#071d2a24',3);
      stroke([x,y,x+27,y+64,x+22,y+13],'#051e2f20',2.5);
    }
    stroke([left,416,230,618,820,618,1150,499],'#0e20372b',5);
    box(left,67,width,10,gradient(0,67,0,77,'#03131c66','#00000000'));
  }
  // On the small pitch the boards sit just behind the back netting. Keep
  // enough space for the animated net to stretch on impact.
  function smallEnd(){
    const x=1004;
    box(x-25,62,25,620,gradient(x-25,0,x,0,'#06183500','#05223885'));
    box(x,62,160,620,gradient(x,0,x+45,0,'#0b2244','#123361','#07152b'));
    for(let y=62;y<640;y+=90){
      box(x,y,9,88,gradient(x,0,x+10,0,'#0675db','#0290e2','#123f89'));
      for(let j=0;j<3;j++){
        const v=y+14+j*12;
        plane([x,v,x+9,v+12,x+9,v+20,x,v+8],j===2?'#66ffd4':'#083a78');
      }
      box(x+25,y,4,68,'#465b76');
      box(x+27,y,1,66,'#aac3da');
    }
    box(x,62,1.5,620,'#819db7');
  }
  // Roof, posts and side netting catch the same light as the players.
  // Keep the sunlight pointing the same way at both ends of the pitch.
  function goalShadow(reverse){
    const a=mid-pitch.halfGoal,b=mid+pitch.halfGoal,d=pitch.netDepth;
    const spotOnPitch={x:reverse?pitch.left:goal,y:mid};
    const roof=window.drawStadium.roof,light=roof.cast(spotOnPitch,lighting);
    const sx=pitch.goalHeight*(light?.x??.41)*(reverse?-1:1),sy=pitch.goalHeight*(light?.y??.21);
    if(light){c.save();c.globalAlpha*=1-.82*roof.shade(spotOnPitch,lighting)}
    const x=goal+sx,rear=x+.78*d;
    plane([goal,a,x,a+sy,rear,a+sy,rear,b+sy,x,b+sy,goal,b],'#12232129');
    box(goal,a,d,b-a,gradient(goal,0,goal+d,0,'#23352006','#192e2845'));
    for(let i=0;i<=20;i++){
      const y=a+(b-a)*i/20;
      stroke([x,y+sy,rear,y+sy,goal+d,y],'#07222b3d',.22);
    }
    for(const y of [a,b]){
      stroke([goal,y,x,y+sy,rear,y+sy,goal+d,y],'#05182765',.87);
      spot(goal,y,1.25,'#0d1b2760');
    }
    stroke([x,a+sy,x,b+sy],'#07152867',1.1);
    stroke([goal+d,a,goal+d,b],'#0617235e',.72);
    if(light)c.restore();
  }
  function sidelineCrew(x,y,reverse,angle){
    const tint=pick(['#4e6790','#874f62','#795678']),sun=reverse?-1:1;
    // A kneeling photographer with a padded equipment case, bib and a
    // long lens braced on a monopod. Seat and shadow stay below the boards.
    plane([x-3,y+1,x+3,y+1,x+sun*5,y+2.7,x+sun*4,y+3,x,y+2.6],'#0c192873');
    box(x+1.4,y+1.6,4.4,2.6,'#131e2c');box(x+1.6,y+1.5,4,.65,'#677682');
    box(x+3.2,y+2,.64,1.7,'#3d5269');
    stroke([x-3.4,y+.6,x-1.7,y-1.7,x+.9,y+.3,x+1.8,y+.2],'#131928',1.65);
    plane([x-1.4,y-1,x-2.3,y-5.7,x-1.6,y-6.6,x+1.1,y-6.2,x+2.1,y-.5],tint);
    stroke([x-.4,y-6.3,x+.8,y-4,x+.2,y-1.8],'#c1d0e1',.64);
    spot(x-.9,y-7.3,1.23,'#b67d59');
    spot(x-.6,y-7.9,1.12,'#1b1b23');
    if(angle>0)stroke([x-2.75,y-8.05,x+.45,y-8.25],'#192d4b',1.02);
    stroke([x+1.2,y-5.6,x+.35,y-3.8,x-2.1,y-6.1],'#a76648',1);
    stroke([x-1.3,y-5.6,x-2,y-4.1,x-4.9,y-6.5],'#ac775c',1.05);
    stroke([x-4.7,y-6.3,x-4.4,y+.4],'#222732',.45);
    box(x-3.5,y-7.9,2.2,2,'#0b1726');
    stroke([x-3.2,y-7,x-7.4,y-7+angle],'#c5cbd2',1.58);
    stroke([x-5.5,y-7+angle*.55,x-6.1,y-7+angle*.7],'#293141',1.71);
    stroke([x-7.3,y-7+angle,x-8.5,y-7+angle*1.14],'#19212e',2.12);
  }
  // Broadcast camera on a fluid head, with a long box lens, tally lamp,
  // cable and operator. The rig stays clear of the goal and its shadow.
  function cameraRig(x,y,reverse){
    c.save();c.translate(x,y);
    const d=reverse?-1:1;
    plane([-3,0,4,-1,6+d*4,1,4+d*5,3,0,2,-4,1],'#0b252c65');
    stroke([1,-7,-1,-4,0,2,2,3,4,2,11,4],'#1a2c3093',.36);
    for(const [foot,h] of [[.4,-2],[-3,.8],[2.7,1.4]]){
      stroke([0,-6.8,foot,h],'#15202b',1);
      stroke([-.22,-6.8,foot*.66-.22,(h-6.8)*.5],'#96a5a8',.42);
      box(foot-.67,h-.23,1.38,.46,'#10222b');
    }
    stroke([2,1.2,3,-4.4,4.5,-5.2,5.8,.55],'#131d2c',1.56);
    plane([1.6,-5.4,1.7,-9.3,4,-10.2,5.9,-5.5,4,-4.1],'#374056');
    stroke([4.4,-5,3.4,-8.5,3.8,-9.6],'#8998a8',.68);
    spot(2.7,-10.6,1.18,'#ab7456');spot(3.2,-11.2,1.12,'#182733');
    stroke([2.2,-12,3.2,-12.3,3.75,-11.35,3.42,-10.5],'#8494a4',.48);
    spot(3.38,-10.4,.71,'#172333');
    stroke([2.2,-8.5,3.4,-7,1,-7.5],'#bb906e',1.1);
    box(-1.6,-10,3.6,3.6,'#0e1725');box(-1.1,-9.8,2.8,.7,'#5c6c7a');
    box(-5.6,-10.3,4.2,3.6,'#9ea9aa');box(-5.6,-10.3,4.2,.9,'#dce2df');
    box(-5.6,-8,4.2,1.4,'#455367');box(-6.3,-10.6,1.4,4.1,'#142231');
    box(-1.8,-11,.8,.85,'#f06a54');
    c.restore();
  }
  function technicalArea(x,away){
    const y=bottom+4.4*pitch.unit;
    // Seats beneath a translucent dugout roof on the near side.
    box(x-34,y-2,68,10,'#142d48');
    box(x-33.6,y-2.3,67.2,1.3,away?'#ce682d':'#226cdb');
    for(let i=-4;i<=4;i++){
      const q=x+7.3*i;
      box(q-3,y-1,6,6,'#285580');
      if(i===2||i===-1)continue;
      box(q-2.25,y+1,4.5,3,away?'#79524e':'#446297');
      spot(q+.25,y+1,1.31,pick(['#201f2e','#815a41','#0f1a2c']));
    }
    box(x-34,y,68,8,gradient(0,y,0,y+8,'#b1d0e652','#3c6883a3','#132b46'));
    box(x-34,y,68,.68,'#97b4c6');
    for(let j=-34;j<=34;j+=17)box(x+j,y,.65,8,'#95a8bd92');
    // Folded bibs and chilled drinks beside each team bench.
    const rack=x+(away?-40:40);
    box(rack-4,y-4,10,6,'#0e1a2d8f');
    box(rack-4,y-6,8,7,'#124474');box(rack-4,y-6,8,1.2,'#7496a8');
    for(let j=-1;j<2;j++){
      const a=rack+2.2*j;
      box(a-.75,y-6.1,1.5,2.7,'#9bb8b9');
      box(a-.48,y-6.6,.96,.75,'#fe7537');
    }
    // A coach in the technical area facing the play, seen from behind.
    c.save();c.translate(x+(away?21:-15),bottom+3*pitch.unit);c.scale(away?-1:1,1);
    const trim=away?'#ca7245':'#548ee5',coat=away?'#263247':'#1c3968';
    stroke([-2,0,1.8,0,away?-6:6,1.9],'#0b1e3180',1.46);
    stroke([-1.72,0,-1,-4.5,0,-6,1.1,-4.6,1.58,.18],'#101d32',1.6);
    for(const d of [-1,1]){
      stroke([d*1.68,-.45,d*1.9,.1],'#bec8cd',1.35);
      stroke([d*1.28,-4.7,d*1.98,-1.12],'#425776',.42);
    }
    plane([-1.65,-5,-2.4,-9.4,-1.6,-10.4,1.5,-10.4,2.4,-9.4,1.7,-5],
      gradient(-2,-8,2,-7,'#425486',coat,'#0b1c33'));
    stroke([-1.98,-9.65,-3.05,-7.9,-2,-6.6],coat,1.34);
    stroke([-2.72,-8,-2.2,-9.68,1.68,-9.84,2.45,-8.45],trim,.72);
    stroke([-1.72,-5.45,1.5,-5.6],'#10192d',.62);
    spot(0,-11.12,1.24,'#a97a5e');spot(-.14,-11.69,1.15,away?'#948577':'#101a27');
    const hand=away?[1.39,-5.83]:[5.9,-10.62];
    stroke([2,-9.3,3.35,-7.87,...hand],coat,1.27);
    spot(...hand,.67,'#b88163');
    c.restore();
  }
  function touchline(rail){
    const u=pitch.unit,near=bottom+5*u;
    box(left,near,width,85,'#1b3453');
    box(left,near,width,1,'#778798');
    technicalArea(500-u*11,false);technicalArea(500+u*11,true);
    for(const y of [rail,near])for(let x=120;x<=880;x+=95){
      // Low, grey windshields stand clear of the white markings.
      const side=y===rail?1:-1,base=y+side*4;
      stroke([x-1.4,base,x+2.6,base+.6],'#10263977',1.4);
      stroke([x-1.1,base,x,base-2,x+1.1,base],'#0f1e2d',.54);
      stroke([x-.5,base-2,x+.45,base-2+side*.85],'#adb0aa',1.45);
    }
    for(const x of [163,318,427,611,711,846]){
      const y=rail+9;
      stroke([x-1,y,x+4.5,y+1.4],'#0c1b2761',1.9);
      stroke([x-1.4,y,x,y-5,x+1.3,y],'#162437',1.36);
      plane([x-1.2,y-4.3,x-2.1,y-9,x+2.1,y-9,x+1.3,y-4.3],'#b1be48');
      box(x-1.6,y-6.8,3.2,.8,'#ebf4b6');
      spot(x,y-10,1.2,'#bd8059');spot(x,y-10.55,1.12,'#1b2430');
    }
    for(const [x,gap] of [[198,17],[489,21],[742,14]]){
      sidelineCrew(x,rail+12,false,1.8);
      c.save();c.translate(2*x+gap,0);c.scale(-1,1);
      sidelineCrew(x,rail+14,true,3.5);
      c.restore();
    }
  }
  // Front and side views of supporters, drawn once per stadium in small
  // transparent cells. Give a section its own colours and seating pattern
  // without tracing a face, collar, arms and scarf for every single seat.
  function supporterBank(){
    const kits=[
      ['#20468f','#004add','#2668de','#075db6','#1880e5','#06275f'],
      ['#bd4422','#ef511c','#ed8926','#c74d17','#fa6a22','#9b3016'],
      ['#b6c5cf','#eee7dc','#e7f2ff','#9fabb3','#dee1d3'],
      ['#49607c','#13243a','#15171e','#152849','#39333c','#223e61']
    ];
    const cols=16,cell=40;
    const sheet=surface(cols*cell,8*cell),a=sheet?.getContext('2d');
    if(!a||!c.drawImage)return (x,y,k,side,bank)=>{
      box(x-2*k,y-2*k,4*k,4*k,kits[bank][0]);spot(x,y-3*k,k,'#1b1f2d');
    };
    function limb(colour,width,...xy){
      a.strokeStyle=colour;a.lineWidth=width;a.beginPath();a.moveTo(xy[0],xy[1]);
      for(let i=2;i<xy.length;i+=2)a.lineTo(xy[i],xy[i+1]);
      a.stroke();
    }
    function dot(colour,x,y,r){
      a.fillStyle=colour;a.beginPath();a.arc(x,y,r,0,tau);a.fill();
    }
    a.lineCap='round';a.lineJoin='round';
    for(let row=0;row<8;row++)for(let n=0;n<cols;n++){
      const bank=row%4,shirt=pick(kits[bank]),side=row>3;
      const face=pick(['#c5875e','#a5694e','#825339','#ebb792','#e6a578']);
      const hair=pick(['#0d1424','#191b28','#342022','#452724','#131c27','#75503e']);
      const head=side?-.47:rand()-.5,light='#ecf8ff78',dark='#07142f96';
      const scarf=n===1||n===14,up=n%3===0||scarf;
      a.setTransform(4,0,0,4,(n+.5)*cell,row*cell+28);
      limb('#101827',1.5,-1.6,2,-.94,.65,.71,.65,1.15,1.93);
      limb(shirt,3.5,0,.06,head*.34,-1.45);
      limb(dark,.84,1.13,-2.34,1.04,-.61,.23,1);
      limb(light,.48,-1.25,-2.3,head-.37,-2.67,1.23,-2.39);
      for(const d of [-1,1]){
        const cheer=up&&(d<0||scarf||n===9);
        const elbow=d*(cheer?2.46:2),ey=cheer?-3.55:-.48;
        const hand=d*(cheer?2.12:.8),hy=cheer?-5.77:.13;
        limb(shirt,1.24,d*1.5,-1.93,elbow,ey);
        limb(face,.8,elbow,ey,hand,hy);
        dot(face,hand,hy,.56);
      }
      if(scarf){
        limb(shirt,1.45,-3.18,-5.96,0,-5.54,3.12,-6);
        for(const d of [-1,1])limb('#fff1d7',.73,d*2.05,-6.3,d*2.05,-5.34);
      }
      dot(face,head,-3.34,1.02);dot(hair,head+(side?.35:.1),-3.93,1.11);
      if(n%5===2)limb(shirt,.81,head-1.42,-3.93,head+.72,-4.21);
      if(n%4===2)limb('#ebedf2',.58,-1.05,-2.1,0,-1.49,.96,-2.14);
      if(side)limb('#081a37ad',.59,1.67,-1.05,1.69,-.05);
    }
    return (x,y,k,side,bank)=>{
      const n=Math.floor(rand()*cols),s=10*k;
      c.drawImage(sheet,n*cell,(bank+(side?4:0))*cell,cell,cell,x-s*.5,y-s*.7,s,s);
    };
  }
  const fan=supporterBank();
  function endStand(back,rail,reverse){
    const front=back+15;
    const kits=reverse?['#124494','#d72850','#2358a3']:['#c14e1c','#ffc466','#cf632c'];
    box(back,rail,175,690,'#0e1b32');
    // Wide phones look over the aisle into the second tier.
    for(let row=27;row>=0;row--){
      const x=front+row*5.55;
      box(x,rail,4.8,690,'#192e47');
      box(x+.8,rail,.45,690,'#435b79');
      for(let i=0;i<133;i++){
        const y=rail+i*4.6+2.3;
        if(i%27<3)continue; // stairwell
        if(rand()<.035)continue;
        const px=x+2.1+rand()*1.9,py=y+rand()*2.1+.2;
        const section=rand()<(i>54&&i<82?.84:.56);
        fan(px,py,.91+rand()*.18,true,section?(reverse?0:1):rand()<.31?2:3);
      }
    }
    // Recessed stairs, anti-slip treads and a lit handrail between sections.
    for(let i=0;i<138;i+=27){
      const y=rail+i*4.6,h=13.8;
      box(front,y,155,h,gradient(0,y,0,y+h,'#13253a','#354859','#23374b'));
      for(let j=0;j<28;j++){
        const x=front+j*5.55;
        box(x+.6,y,1,h,'#75818b');
        if(!(j%3))stroke([x,y+7,x-.8,y+4.3],'#939da4',.72);
      }
      stroke([front,y+4.3,front+155,y+4.3],'#b1b7b8',.6);
      // Portals tucked into the face of the upper banks. A warm strip over
      // each entrance and cool aisle lights give the stairs a sense of scale.
      for(const x of [front+43,front+110]){
        box(x,y-4,11,22,'#0a172d');
        box(x+1,y-2,8,18,gradient(x,0,x+9,0,'#485365','#17263b','#020c1a'));
        box(x+9,y+1,.78,12,'#efdaad');
        for(const d of [-1,1])box(x+1,y+6.7+d*10,10,.82,'#7290ae');
      }
    }
    for(const x of [front+54,front+121]){
      box(x-4,rail,25,690,gradient(x-4,0,x+21,0,'#05122600','#03142bff','#061434','#02112b00'));
      box(x,rail,12,690,gradient(x,0,x+12,0,'#07152c','#223b57','#112649','#142442'));
      box(x,rail,.9,690,'#b6e7ff');
      for(let y=rail+39;y<670;y+=124){
        for(let j=0;j<6;j++){
          const t=y+j*7;
          plane([x+2,t,x+10,t+4,x+10,t+9,x+2,t+5],j===2?'#e2eaf0':j===3?kits[1]:kits[2]);
        }
      }
    }
    box(front,rail,155,690,gradient(front,0,front+127,0,'#0815315f','#07173380','#021029c0'));
    if(night)box(front,rail,155,690,'#010e365d');
    if(evening)box(front,rail,155,690,reverse?'#0d244844':'#f7ab582b');
    for(let y=rail+21;y<632;y+=62.1){
      for(let k=0;k<6;k++)box(front+53.5,y+k*5,1.38,3.9,'#cbe7ff');
      wash(front+52,y+13,6,28,'#60b4ff57','#639cef00');
      if(night){
        wash(front+54,y+13,29,34,'#84baff57','#54bcff00');
        wash(front+113,y-9,15,23,'#ffc46564','#ffb96800');
      }
    }
    // The low steel rail fronts a concrete service aisle. Keep stewards
    // and camera equipment on the apron, clear of the live goal area.
    box(back+5,rail,9.5,690,gradient(back+5,0,front,0,'#202c3d','#516072','#273847'));
    box(front-.5,rail,.7,690,'#b0bcca');
    for(let y=rail;y<650;y+=14){
      stroke([front-1.8,y+5,front,y],'#8894a4',.76);
      if(Math.round((y-rail)/14)%6===2){
        const x=front-6;
        stroke([x-1.5,y+4,x+.3,y,x+1.6,y+4],'#0a1827',1.42);
        plane([x-1,y+.6,x-1.6,y-3.8,x+2.6,y-4,x+2,y+.6],'#abc446');
        stroke([x-1,y-3,x-2.4,y-.6,x-.9,y],'#233346',.95);
        box(x-1.4,y-1.6,3.7,.8,'#fbffe4');
        spot(x,y-4.8,1.32,'#ad7952');spot(x+.1,y-5.3,1.2,'#182333');
      }
    }
    // Striped fabric hanging over the front rail.
    for(let y=rail+19;y<625;y+=124){
      for(let j=0;j<3;j++){
        const x=front-2.85+j*1.83;
        plane([x,y,x+1.96,y,x+1.3,y+17,x+1.96,y+36,x,y+36,x-.64,y+17],
          [kits[2],'#cdd9d9',kits[1]][j]);
      }
      for(let k=3;k<30;k+=5)box(front-3.2,y+k,5,.8,'#1525364d');
    }
    box(back-6,rail,6,690,gradient(back-6,0,back,0,'#03112600','#03112680'));
    box(back,rail,.9,690,'#67889d');
    for(let y=rail;y<700;y+=47){
      box(back+1,y,3.8,46.6,gradient(0,y,0,y+47,'#113883','#0a1e43','#1267cb'));
      for(let k=0;k<3;k++)plane([back+1,y+5+k*4,back+4.8,y+10+k*4,
        back+4.8,y+12+k*4,back+1,y+7+k*4],['#3794e1','#2274e5','#66ffd4'][k]);
      box(back+3,y,.4,46,'#94b9ef58');
    }
    box(back-12,rail,12,664,gradient(back-12,0,back,0,'#10273605','#10273642'));
    for(const off of [-205,-190,-95,-69,56,129,145,207]){
      sidelineCrew(back-5-rand()*4,mid+off+rand()*5,reverse,-Math.sign(off)*(1+rand()*2.2));
    }
    cameraRig(back-11,mid+(reverse?-4:7),reverse);
    cameraRig(back-11,top+24,reverse);
  }
  function daylight(rail){
    // The roof leaves the central play in the sun.
    box(left,rail,width,117,gradient(0,rail,0,rail+117,'#0c254962','#0b284114','#10344e00'));
    box(left,480,width,245,gradient(0,480,0,680,'#0b355000','#0c244925','#0a214b70'));
    // The roof and the open truss leave separate shadows. Keep the
    // diagonals soft and broad enough to survive the downsampled view.
    const {north,south}=window.drawStadium.roof;
    function roof(edge,dir){
      const outside=dir>0?rail:725;
      for(const [blur,opacity] of [[-3,'#102a4741'],[0,'#102a471b'],[3,'#1434580a']]){
        c.beginPath();c.moveTo(left,outside);
        for(let x=left;x<=left+width;x+=10)c.lineTo(x,edge(x)+dir*blur);
        c.lineTo(left+width,outside);c.closePath();c.fillStyle=opacity;c.fill();
      }
      const point=(x,d)=>[x,edge(x)+dir*d];
      for(let x=left;x<left+width;x+=40){
        stroke([...point(x,1),...point(x+20,9),...point(x+40,1)],'#10293d2e',1.6);
        stroke([...point(x,9),...point(x+20,9),...point(x+40,9)],'#10293d35',2.15);
        if((x-left)%160===0)stroke([...point(x,1),...point(x+3,9)],'#132b3c32',3.2);
      }
    }
    roof(north,1);roof(south,-1);
  }
  // Keep the scale and colours of the stands during the opening frames.
  // The full worker pass replaces these repeating low-detail sections.
  function openingSeats(base,ends){
    function colour(away){
      const tile=surface(96,44),a=tile?.getContext('2d');
      if(!a)return '#132a4b';
      a.fillStyle='#0a1c39';a.fillRect(0,0,96,44);
      const hues=away?['#b65524','#884231','#563f41','#814a30','#e99d78']:
        ['#14458d','#0f3570','#33589e','#24467b','#19335d','#243c50','#87a9c9'];
      for(let i=0;i<11;i++)for(let j=0;j<24;j++){
        const x=j*4+rand(),y=i*4;
        a.fillStyle=pick(hues);a.fillRect(x,y+1,3.3,2.6);
        a.fillStyle=rand()>.35?'#a3978a':'#464050';a.fillRect(x+1,y,1.5,1);
      }
      return c.createPattern(tile,'repeat');
    }
    const home=colour(false),away=colour(true);
    box(left,-100,width,base+100,home);
    box(822,-100,340,base+100,away);
    box(left,-13,width,18,'#0c2555');
    box(left,base-11,width,10,'#113471');box(left,base-2,width,2,'#ceddf4');
    for(let x=left;x<1150;x+=88){
      box(x+7,-80,4,base+70,'#07132a95');
      box(x+29,base-8,36,2,'#cbdfff');
      box(x+30,base-5,20,2,x>800?'#f07148':'#3486fc');
    }
    if(ends)both(reverse=>{
      box(ends,base,170,720,reverse?home:away);
      box(ends,base,8,720,'#132858');
      box(ends,base,2,720,'#eef4fd');
      for(let y=base+18;y<720;y+=62)box(ends+6,y,170,4,'#091732b0');
    });
  }
  function matchPerimeter(){
    const u=pitch.unit,rail=top-u*5,back=goal+u*7;
    if(evening){
      // Project the raised centre and curved corner of the canopy onto
      // the lawn in metres. Adjacent contours soften the cut at low zoom.
      const e=window.drawStadium.roof.evening;
      c.save();c.translate(500,mid);c.scale(u,u);
      for(const [blur,color] of [[1,'#062a481d'],[.52,'#0429472b'],[0,'#032b4c55'],[-.52,'#002c5429'],[-1,'#0a385318']]){
        c.beginPath();c.moveTo(-84,-49);c.lineTo(84,-49);
        for(let x=84;x>e.x;x-=1.25)c.lineTo(x,e.top(x)+blur);
        c.arc(e.x,e.y,e.r-blur,-Math.PI*.5,-Math.PI,true);
        for(let y=e.y;y<=50;y+=1.25)c.lineTo(e.left(y)+blur,y);
        c.lineTo(-84,50);c.closePath();c.fillStyle=color;c.fill();
      }
      c.restore();
    }else if(night){
      box(left,rail,width,76,gradient(0,rail,0,rail+76,'#103d718d','#10244121','#001a3a00'));
      box(left,bottom-21,width,84,gradient(0,bottom-21,0,bottom+63,'#05214400','#03163265','#052652ee'));
      both(()=>box(goal-21,rail,98,690,gradient(goal-21,0,goal+8*u,0,'#00245700','#0417344d','#1551859c')));
    }else daylight(rail);
    box(left,rail,width,8,gradient(0,rail,0,rail+8,'#03131c72','#00122400'));
    // Keep chalk legible in shade, with the same painted width everywhere.
    matchMarkings();
    box(left,rail,width,95,gradient(0,rail,0,rail+95,'#10365228','#10365200'));
    box(left,bottom-60,width,96,gradient(0,bottom-60,0,bottom+36,'#10365200','#10365236'));
    // End-line run-off, low LED boards and stepped banks of seats.
    both(goalShadow);
    if(quick){
      openingSeats(rail,back);
      return;
    }
    both(reverse=>endStand(back,rail,reverse));
    // Keep the stands at human scale. A metre-wide board and a clear apron
    // separate the crowd from the touchline, including at full camera zoom.
    c.save();c.translate(left,rail-33.5);c.scale(.5,.5);grandstand(width*2);c.restore();
    touchline(rail);
  }
  function matchFlags(){
    const u=pitch.unit,h=1.5*u;
    for(const x of [pitch.left,goal])for(const y of [top,bottom]){
      // Convert a vertical 1.5 m pole back to the flat texture, so the
      // projection does not tilt it towards the middle of the frame.
      const projected=window.Broadcast?.project({x,y});
      const head=projected?window.Broadcast.ground(projected.x,projected.y-h*projected.k):{x,y:y-h};
      const d=x===goal?1:-1,w=.52*u*d;
      const light=window.drawStadium.roof.cast({x,y},lighting);
      stroke([x,y,x+h*(light?.x??.41),y+h*(light?.y??.205)],night?'#0a192e57':'#0a192e83',.5);
      stroke([x,y,head.x,head.y],'#10213499',.75);
      stroke([x,y,head.x,head.y],'#fffdf3',.42);
      plane([head.x,head.y,head.x+w,head.y+u*.14,head.x,head.y+u*.37],'#ffd654');
      plane([head.x,head.y+.19*u,head.x+w,head.y+u*.14,head.x,head.y+.37*u],'#fc492b');
    }
  }
  // A little slack in each cord catches the light differently on the roof,
  // rear and sides. The bases touch the same planes used for goal detection.
  function mesh(a,b,d,e,cols,rows,alpha,sag){
    const mix=(p,q,f)=>[p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f];
    plane([...a,...b,...d,...e],'#e8f3ef14');
    c.beginPath();
    for(const [first,last,near,far,n] of [[a,b,e,d,cols],[a,e,b,d,rows]]){
      for(let i=0;i<=n;i++){
        const ratio=i/n,from=mix(first,last,ratio),to=mix(near,far,ratio);
        const center=mix(from,to,.5);
        c.moveTo(...from);
        c.quadraticCurveTo(center[0],center[1]+Math.sin(ratio*Math.PI)*sag,...to);
      }
    }
    c.strokeStyle=alpha;c.lineWidth=1.08;c.stroke();
  }
  function frame(pts,weight){
    stroke(pts,'#13233380',weight+1.7);
    stroke(pts,'#9fb4bf',weight);
    stroke(pts.map((value,k)=>value-(k%2?.8:.45)),'#fafdff',weight*.68);
  }
  function goalNet(reverse){
    const y1=full?270:250,y2=full?418:438,bar=full?925:930,h=full?21:28;
    const far=[goal,y1],near=[goal,y2],b1=[bar,y1-h],b2=[bar,y2-h];
    const r1=[980,y1],r2=[980,y2],u1=[964,y1-h],u2=[964,y2-h];
    const sx=reverse?-24:30,sy=full?12:16,k=full?29:34;
    c.lineCap='round';c.lineJoin='round';
    plane([goal,y1,980,y1,980+sx,y1+sy,980+sx,y2+sy,goal+sx,y2+sy,goal,y2],'#0c29392b');
    stroke([goal,y1,goal+sx,y1+sy,goal+sx,y2+sy,goal,y2],'#142c3861',full?3.8:5);
    for(let y=y1;y<y2;y+=6)stroke([goal,y,goal+sx,y+sy,966+sx,y+sy,980,y],'#122a3623',.8);
    box(917,y1,63,y2-y1,gradient(917,0,980,0,'#0f33321c','#0924356e'));
    stroke([960,y1-5,980,y1,980,y2,960,y2+4],'#c2cbd1ad',1.75);
    for(const y of [y1,y2]){
      stroke([973,y,972,y-h-6],'#283947',2.8);
      stroke([974,y,973,y-h-6],'#cbd2d7',1);
      stroke([972,y-h-5,964,y-h],'#eff6fc',1);
    }
    mesh(far,b1,u1,r1,4,9,'#e1f4fa69',1.4);
    mesh(u1,r1,r2,u2,5,k,'#e8f8ffb5',4);
    mesh(b1,u1,u2,b2,7,k,'#f4ffffa3',3);
    mesh(b2,u2,r2,near,10,5,'#f8fffdcf',1.3);
    stroke([...r1,...r2,...near],'#bed4d8',1.7);
    frame([...u1,...b1],2);frame([...u2,...b2],2);
    frame([...far,...b1,...b2,...near],full?4.6:5.2);
    for(const y of [y1,y2]){
      spot(goal,y,3.7,'#c6d5da');
      spot(goal-.35,y-.5,2.8,'#fff');
    }
  }
  // Hand-letter the LED strip. Keep the same geometry offline and at boot,
  // without waiting for installed fonts. The inclined cut repeats on the flags.
  function wordmark(x,y){
    c.save();c.translate(x-51,y);
    c.lineJoin='bevel';c.lineCap='butt';
    const glyphs=[
      [0,11,2,0,8,0,9.5,1.5,9,5,7.5,6,1,6],
      [12,11,14,0],
      [16,0,26,0],[21,0,19,11],
      [37,0,30,0,28,1.8,26.7,8.6,28,10,35,10],
      [38,11,40,0],[45,11,47,0],[39,5,46,5],
      [53,11,55,0,60.2,10.5,62.2,0],
      [66,1.5,68,0,73,0,74,1.5,72.6,8.5,71,10,65.5,10,64.6,8.6,66,1.5],
      [77,0,87,0],[82,0,80,11],
      [98,0,90,0,88,10,96,10],[89,5,96,5]
    ];
    c.beginPath();
    for(const letter of glyphs){
      c.moveTo(letter[0],letter[1]);
      for(let j=2;j<letter.length;j+=2)c.lineTo(letter[j],letter[j+1]);
    }
    c.strokeStyle='#f0f6fb';c.lineWidth=2.65;c.stroke();
    plane([98,11.5,104,-1.5,108,-1.5,102,11.5],'#ff3b4d');
    c.restore();
  }
  function advertising(w){
    const panels=eleven?9:4,step=w/panels;
    box(0,41,w,26,'#060e1e');box(0,41,w,1.2,'#607993');
    for(let i=0;i<=panels;i++){
      const x=step*i,a=x-step*.5;
      box(a+.6,44,step-1.2,19,gradient(a,44,a+step,50,'#004cca','#111f44','#061a3e','#061b39','#006bd5'));
      for(const d of [-1,1])for(let j=0;j<3;j++){
        const dx=x+d*(78+j*11);
        plane([dx-3,63,dx+9,44,dx+13,44,dx+1,63],j===2?'#66ffd4':j?'#117ce7':'#1f5298');
      }
      // The outer 100 units are repeated in very wide views. Keep type off
      // this seam so that it never gets cut in half by the side extension.
      if(i>0&&i<panels)wordmark(x,48.5);
      for(let j=0;j<3;j++)box(a+step*(j+.5)/3,44,1.15,19,'#0a20345e');
      box(x-4,65,8,2.5,'#243750');
    }
    for(let y=45;y<64;y+=2.2)box(0,y,w,.55,'#0316374d');
    box(0,63,w,.64,'#68b1db87');
  }
  function grandstand(w){
    const high=eleven?-171:-91,deck=eleven?-86:-45,span=260;
    const rows=eleven?10:8,step=(30-deck)/rows;
    box(0,high,w,67-high,gradient(0,high,0,54,'#051026','#0f2036','#192d48','#0c1a32'));
    // Recessed stairs in the lower bowl lead back into the entrance tunnels.
    function stair(x){
      const end=deck+36;
      box(x-14,end,28,42-end,gradient(x-14,0,x+14,0,'#26374a','#586b7c','#203042'));
      for(let y=42;y>end;y-=step*.52)box(x-13,y,26,1.67,'#8392a1');
      for(const d of [-1,1]){
        const q=x+14*d;
        box(q,end-15,1.7,57-end,'#bccada');
        for(let y=37;y>end;y-=step*2)box(q-1,y,4,2.7,'#122a3f');
      }
      box(x-21,deck+10,42,27,'#11172b');
      box(x-18,deck+15,36,20,gradient(0,deck+15,0,deck+35,'#010717','#0e1121','#304658'));
      box(x-21,deck+9,42,2,'#8195aa');
      box(x-7,deck+10,14,5,'#128472');box(x-4,deck+11,6,2,'#a4fae5');
      for(const d of [-1,1])box(x+16*d,deck+18,1.8,16,'#707b7a');
    }
    function seats(y,row,upper){
      box(0,y+1,w,1.3,'#547289');
      const seat=upper?8:9;
      for(let x=2+(row%2)*seat*.53;x<w;x+=seat){
        const aisle=Math.abs(x-Math.round(x/span)*span);
        if(aisle<(upper?12:16)||rand()<.032)continue;
        const shirt=rand(),side=x>w*.76?1:0;
        const colour=shirt<.63?side:shirt<.77?2:3;
        fan(x+rand()*1.7,y-rand()*4,seat*.205+rand()*.28,false,colour);
      }
    }
    for(let y=high,i=0;y<deck-17;y+=9,i++)seats(y,i,true);
    for(let j=0;j<rows;j++)seats(30-step*(rows-j-1),j,false);
    for(let x=0;x<=w;x+=span){
      stair(x);
      box(x-10,high,20,deck-17-high,'#3e5163');
      for(let y=high;y<deck-20;y+=5)box(x-10,y,20,1.35,'#768997');
    }
    box(0,high,w,44-high,gradient(0,high,0,44,'#03122dbb','#0a123d8c','#13243a54'));
    if(night)box(0,high,w,44-high,gradient(0,high,0,44,'#000d28a1','#00133e7e','#08153243'));
    else if(evening)box(0,high,w,44-high,gradient(0,0,w,0,'#12213a76','#0a1f3c5b','#ffae622d'));
    // Cantilevered gallery, glass barrier and the strip of downlights.
    box(0,deck-22,w,27,gradient(0,deck-22,0,deck+5,'#5784ad','#05203e','#030d1e','#050b18'));
    box(0,deck-23,w,1.5,'#bbcbd4');
    box(0,deck-20,w,2.5,'#193da9');
    box(0,deck-13,w,6,'#102e5c');
    box(0,deck-6,w,.82,'#5d7695');
    if(evening||night){
      for(let x=0;x<w;x+=13){
        const warm=(x/13)%7!==0;
        box(x+1,deck-19,11,10,gradient(0,deck-19,0,deck-9,
          warm?'#fae0ac':'#c4ebff',warm?'#aa7859':'#5483a8','#152745'));
      }
    }
    for(let x=0;x<=w;x+=span){
      // High glass panels between the upper deck and overhang.
      for(let j=-4;j<4;j++)box(x+32*j,deck-35,1.7,14,'#738b9f');
      box(x-130,deck-31,260,1.35,'#809cb1');
      const team=x>w*.77?'#ff772d':'#1965e5';
      for(let j=-3;j<=3;j++){
        const dx=x+j*10;
        plane([dx-6,deck-6,dx+3,deck-19,dx+10,deck-19,dx+1,deck-6],
          j===0?'#fff4dc':j===1?'#fb3c52':team);
      }
      for(const d of [-1,1]){
        const dx=x+d*79;
        box(dx-31,deck-5,62,4.65,'#253f55');
        box(dx-29,deck-4,58,2.6,'#7db8ec');
        for(let j=-3;j<=3;j++)box(dx+j*8-3,deck-4,6,2.65,'#f6fdff');
        wash(dx,deck-3,53,9,'#ccefff87','#76def53f','#67a8f900');
        wash(dx,deck+8,74,23,'#adcfff32','#a7deff00');
        if(night){
          wash(dx,deck-3,68,16,'#d0eaff94','#89ddff36','#60a3ff00');
          wash(dx,deck+41,97,99,'#8cc2ff3c','#91c4ff00');
        }
      }
    }
    // Overlapping panels vary in depth at each rail. Scarves have the club
    // stripe at home, orange and navy over the travelling support.
    box(0,28,w,15,'#122238ba');
    box(0,27,w,1.2,'#e3edf7af');
    for(let x=0;x<=w;x+=26)box(x,26,1.6,17,'#718297');
    for(let x=span/2;x<w;x+=span){
      const y=24-rand()*3;
      const fabric=x>w*.76?['#f3671e','#1a2f52','#ffc969']:['#1259c7','#e5edf4','#ce273d'];
      for(let j=0;j<3;j++){
        const row=y+j*5;
        plane([x-52,row,x-22,row+2,x+22,row+.8,x+51,row,x+51,row+5,
          x+22,row+6,x-22,row+7,x-52,row+5],fabric[j]);
      }
      for(let j=-5;j<=5;j++)box(x+j*9+rand()*3,y+1,rand()*3,15,'#00153535');
    }
    advertising(w);
  }
  c.save();
  if(eleven){
    matchLawn();matchPerimeter();
    if(!staticOnly)matchFlags();
  }else{
    lawn();markings();standsShadow();both(smallEnd);both(goalNet);
    if(quick){
      openingSeats(48);
    }else{
      c.save();c.translate(left,0);grandstand(width);c.restore();
    }
    if(!staticOnly)both(()=>window.drawStadium.corners(c,0));
  }
  c.restore();
};

window.drawStadium.corners=function corners(c,t){
  c.save();c.lineJoin='round';c.lineCap='round';
  for(const y of [82,606]){
    const flap=t?Math.sin(t*3.8+y)*1.5:0;
    c.beginPath();c.moveTo(915,y);c.lineTo(934,y+10);
    c.strokeStyle='#112d3c70';c.lineWidth=1.9;c.stroke();
    c.beginPath();c.moveTo(915,y);c.lineTo(915,y-31);
    c.strokeStyle='#eef4ed';c.lineWidth=1.9;c.stroke();
    for(let band=0;band<2;band++){
      c.beginPath();c.moveTo(915,y-31+band*5);
      c.quadraticCurveTo(923,y-31+band*6+flap,932,y-27+flap);
      c.quadraticCurveTo(924,y-26+band*6+flap,915,y-26+band*5);
      c.closePath();c.fillStyle=band?'#ed4435':'#ffdc4d';c.fill();
    }
  }
  c.restore();
};

// The animated cast shadows fade where the same roof covers the pitch.
window.drawStadium.roof={
  north:x=>116+.00031*(x-605)**2-.066*(x-605),
  south:x=>610-.00032*(x-465)**2+.027*(x-465),
  // Ground slope per metre of elevation. The floodlight bank is the
  // same weighted row used by the mobile night renderer in 3D.
  cast({x,y},lighting){
    if(lighting==='evening')return {x:1.856,y:.777};
    if(lighting!=='night')return null;
    const g=window.PitchScale;
    return {x:(.34*(x-500)/g.unit+9)/23,y:((y-g.mid)/g.unit+44)/23};
  },
  evening:{
    x:1.856*21.9-46,y:.777*21.9-27,r:18.05,
    left(y){return this.x-this.r+1.856*1.66*Math.max(0,1-((y-this.y-27)/27)**2)**2},
    top(x){return this.y-this.r+.777*3.62*Math.max(0,1-((x-this.x-46)/46)**2)**2}
  },
  shade({x,y},lighting){
    if(lighting==='night')return .53;
    if(lighting==='evening'){
      const e=this.evening,g=window.PitchScale,u=(x-500)/g.unit,v=(y-g.mid)/g.unit;
      const d=u>=e.x?e.top(u)-v:v>=e.y?e.left(v)-u:Math.hypot(u-e.x,v-e.y)-e.r;
      return Math.max(0,Math.min(1,.5+d/2.1));
    }
    const d=Math.max(this.north(x)-y,y-this.south(x));
    return Math.max(0,Math.min(1,.5+d/9));
  }
};

// Flags and scarves sit over the cached seats, under the goal and players.
// All movement follows presentation time so a replay can seek either way.
window.drawStadium.supporters=function supporters(c,pt,height,time,winner,age){
  const g=window.PitchScale,rail=g.top-g.unit*5,front=g.right+7*g.unit+15;
  const home=['#145cbd','#e1edf4','#ed354c'],away=['#f47625','#182f58','#ffe19d'];
  const sin=Math.sin;
  function cloth(x,y,team,dir,scale,phase){
    const q=pt({x,y}),k=q.k*scale;
    if(q.y<0||q.y>height+45*k||q.x<-42*k||q.x>1000+42*k)return;
    const cheer=team===winner?Math.min(1,Math.max(0,(age-.1)*3)):0;
    const t=time*(2.1+.33*sin(phase))+phase;
    const swing=4*sin(t)+(cheer*5)*sin(t*2);
    const tip=6+swing,top=-26+Math.abs(swing)*.36-cheer*4;
    const palette=team?away:home;
    c.save();c.translate(q.x,q.y);c.scale(k*dir,k);
    const close=Math.min(.79,Math.max(0,k-1.1));
    if(close){
      // Anchor the pole in a raised hand at close range, without enlarging
      // the supporter under a larger flag.
      c.save();c.scale(1/scale,1/scale);c.globalAlpha=close;
      c.beginPath();c.moveTo(-3.95,3.65);c.lineTo(-4.6,1.55);c.lineTo(-3.18,.55);
      c.lineTo(-1,.91);c.lineTo(-.65,3.3);c.closePath();
      c.fillStyle=team?'#ae481a':'#153779';c.fill();
      c.beginPath();c.moveTo(-1.8,1.44);c.lineTo(-.55,2.1);c.lineTo(.12,-.27);
      c.strokeStyle=team?'#d77b49':'#2d64aa';c.lineWidth=1.14;c.stroke();
      c.beginPath();c.arc(-2.4,-.38,1.06,0,2*Math.PI);c.fillStyle='#a2785a';c.fill();
      c.beginPath();c.arc(-2.54,-.89,1.08,0,2*Math.PI);c.fillStyle='#161b29';c.fill();
      c.restore();
    }
    c.beginPath();c.moveTo(0,1);c.lineTo(tip,top);
    c.strokeStyle='#10233a';c.lineWidth=1.42;c.stroke();
    c.strokeStyle='#9eaebd';c.lineWidth=.65;c.stroke();
    if(close){
      c.globalAlpha=close;
      c.beginPath();c.arc(0,0,.62/scale,0,2*Math.PI);c.fillStyle='#bd846a';c.fill();
      c.globalAlpha=1;
    }
    // The hoist follows the pole. A wave travels out to the free edge.
    const folds=[];
    for(let j=0;j<=5;j++)folds.push(sin(t*1.78-j*1.1));
    function edge(j,v,start=false){
      const u=j/5,w=folds[j],x=tip*(1-v*14/-top)+u*(21+1.6*w);
      const y=top+v*14+u*(1.3+3.1*w)+1.4*sin(u*Math.PI);
      if(start)c.moveTo(x,y);else c.lineTo(x,y);
    }
    function band(v,bottom,color,slope=0){
      c.beginPath();
      for(let j=0;j<=5;j++)edge(j,v-j*slope,j===0);
      for(let j=5;j>=0;j--)edge(j,bottom-j*slope);
      c.closePath();c.fillStyle=color;c.fill();
    }
    band(0,1,palette[0]);
    if(phase%4<2){
      band(.54,.8,palette[1],.07);
      band(.8,.94,palette[2],.07);
    }else{
      band(.33,.58,palette[1]);band(.58,.72,palette[2]);
    }
    // A rolling shadow moves along the fabric with the folds.
    for(let j=0;j<5;j++){
      c.beginPath();edge(j,0,true);edge(j+1,0);edge(j+1,1);edge(j,1);
      c.closePath();c.fillStyle='#071839';c.globalAlpha=.17+.13*folds[j];c.fill();
    }
    c.restore();
  }
  // On a goal or the final whistle an uneven wave of raised scarves
  // travels along the supporting end. Keep the crowd out of the run-off.
  if(winner!=null&&age>.14){
    const side=winner?1:-1;
    c.save();
    for(let row=0;row<3;row++){
      const x=500+side*(front-500+6+row*16.65);
      for(let j=0;j<55;j++){
        const y=rail+20+j*10.4+(row%2)*4.6;
        if((y-rail)%124.2<17)continue;
        const q=pt({x,y}),k=q.k;
        if(q.x<-7*k||q.x>1000+7*k||q.y<0||q.y>height+12*k)continue;
        const lift=Math.min(1,(age-.14-.22*row-Math.abs(j-28)*.018)*3.2);
        if(lift<=0)continue;
        const dx=sin(time*4+j*.43+row)*1.2,dy=lift*(6+sin(time*6+j*.17));
        c.save();c.translate(q.x,q.y);c.scale(k,k);c.globalAlpha=lift;
        c.beginPath();
        for(const d of [-1,1]){
          c.moveTo(d*1.8,0);c.lineTo(dx+d*3.6,-dy);
        }
        c.strokeStyle=winner?'#bd612c':'#2766ae';c.lineWidth=1.12;c.stroke();
        c.fillStyle=winner?'#ff8f44':'#3c92ec';c.fillRect(dx-5,-dy-2,10,2.2);
        c.fillStyle='#e0e7dc';c.fillRect(dx-3.8,-dy-2,1.6,2.2);c.fillRect(dx+2.2,-dy-2,1.6,2.2);
        c.restore();
      }
    }
    c.restore();
  }
  // Home and visiting supporters have separate ends and colours.
  for(const team of [0,1]){
    const side=team?1:-1;
    // Place the poles in occupied seating blocks, clear of stairs and tunnels.
    for(const [i,off] of [32,88,153,214,293,353,409,478,535,594].entries()){
      const depth=i%3===1?32:6;
      cloth(500+side*(front+depth-500),rail+off+team*8,team,side,
        i%3===2?1.06:.79,5*i+team);
    }
  }
  if(pt({x:500,y:rail}).y<=0)return;
  for(const [i,x] of [46,160,215,288,411,465,592,678,731,855,938].entries())
    cloth(x,rail-24-(i*19)%29,x>838?1:0,i%3===0?-1:1,i%3===1?1.02:.76,i*2.23);
};
window.drawStadium.install=installStadium;
})(window);
