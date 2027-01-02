// Surface art is cached by the two match renderers. Every marking and post is
// in simulation coordinates. Camera perspective is applied to the whole layer.
window.drawStadium = function drawStadium(c,staticOnly=false,full=false,eleven=false){
  const pitch=eleven?window.PitchScale:null;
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
  function wash(x,y,w,h,...colors){
    c.save();c.translate(x,y);c.scale(w,h);
    const tint=c.createRadialGradient(0,0,0,0,0,1);
    colors.forEach((t,i)=>tint.addColorStop(i/(colors.length-1),t));
    box(-1,-1,2,2,tint);
    c.restore();
  }
  function both(fn){
    fn(false);
    if(full||eleven){
      c.save();c.translate(1000,0);c.scale(-1,1);fn(true);c.restore();
    }
  }
  // A small seamless tile combines broad patches, clumps and individual blades.
  // Using one fill keeps the number of canvas commands independent of resolution.
  function grain(){
    const size=eleven?512:256;
    const tile=c.canvas?.ownerDocument?.createElement?.('canvas')||
      (typeof OffscreenCanvas==='function'?new OffscreenCanvas(size,size):null);
    if(!tile||!c.createPattern)return;
    tile.width=tile.height=size;
    const brush=tile.getContext('2d');
    if(!brush?.createImageData||!brush.putImageData)return;
    const image=brush.createImageData(size,size),pixels=image.data;
    const values=new Float32Array(size*size);
    for(const period of (eleven?[64,16,4]:[32,8,3.2])){
      const n=Math.round(size/period),noise=Float32Array.from({length:n*n},()=>rand()-.5);
      for(let y=0;y<size;y++){
        const iy=Math.floor(y/period),dy=y/period-iy;
        const row=iy*n,next=(iy+1)%n*n;
        for(let x=0;x<size;x++){
          const ix=Math.floor(x/period),dx=x/period-ix,j=(ix+1)%n;
          values[y*size+x]+=((noise[row+ix]*(1-dx)+noise[row+j]*dx)*(1-dy)
            +(noise[next+ix]*(1-dx)+noise[next+j]*dx)*dy)*(period>=32?26:eleven?30:37);
        }
      }
    }
    for(let i=0;i<values.length;i++){
      const n=values[i]+(rand()+rand()-1)*(eleven?55:63),light=n>0;
      pixels[i*4]=light?190:10;pixels[i*4+1]=light?209:38;
      pixels[i*4+2]=light?105:18;pixels[i*4+3]=Math.abs(n);
    }
    if(eleven){
      // Tiny tufts catch the light on one side. Draw them in the tile
      // instead of adding thousands of individual strokes at camera zoom.
      for(let j=0;j<2900;j++){
        const i=Math.floor(rand()*(values.length-size-1))*4;
        pixels[i]=202;pixels[i+1]=223;pixels[i+2]=125;pixels[i+3]=22+rand()*35;
        const root=i+size*4+(j%2)*4;
        pixels[root]=14;pixels[root+1]=55;pixels[root+2]=32;pixels[root+3]=25+rand()*28;
      }
    }
    brush.putImageData(image,0,0);
    if(eleven){
      // Fine turf grain at close broadcast zoom, about 6 cm per sample.
      c.save();c.scale(.5,.5);
      box(left*2,0,width*2,1450,c.createPattern(tile,'repeat'));c.restore();
    }else box(left,55,width,670,c.createPattern(tile,'repeat'));
  }
  function matchLawn(){
    const u=pitch.unit;
    box(left,-100,width,825,gradient(0,20,0,674,'#286d52','#307e4d','#378647','#508e45','#267149'));
    // Six 6 m bands from halfway, then three 5.5 m bands meeting the
    // penalty area and the goal area. Carry the pattern onto the apron.
    const edge=i=>500+Math.sign(i)*(Math.min(6,Math.abs(i))*6+Math.max(0,Math.abs(i)-6)*5.5)*u;
    for(let i=-14;i<14;i++){
      const x=edge(i),w=edge(i+1)-x;
      box(x,0,w,700,i%2?'#0a422e20':'#e0ee8017');
      for(let j=0;j<4;j++){
        const track=x+j*w/4;
        box(track,0,.8,700,'#11371d0a');
        box(track+.85,0,1.1,700,'#c1d9830e');
        box(track,0,w/4,700,pick(['#0b372505','#d2e56805']));
      }
    }
    for(let i=0;i<13;i++)box(left,mid+(i-6)*u*8,width,u*4,'#c2e9750b');
    wash(382,260,558,333,'#ffe79325','#d1e66810','#14332300');
    for(let i=0;i<80;i++)wash(40+rand()*920,35+rand()*620,16+rand()*55,8+rand()*34,
      pick(['#1543270d','#d7ce650f']),'#12412600');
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
    const chalk='#f9fff3f5',radius=9.15*u,penalty=goal-11*u;
    const corner=u,arc=Math.acos((16.5-11)/9.15);
    c.lineWidth=halfLine*2;c.lineCap='butt';c.strokeStyle=chalk;c.lineJoin='miter';
    c.beginPath();c.moveTo(pitch.left,top);c.lineTo(goal,top);c.lineTo(goal,bottom);
    c.lineTo(pitch.left,bottom);c.closePath();
    c.moveTo(centre,top);c.lineTo(centre,bottom);
    c.moveTo(centre+radius,mid);c.arc(centre,mid,radius,0,tau);
    c.stroke();spot(centre,mid,.15*u,chalk);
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
      c.stroke();spot(penalty,mid,.15*u,chalk);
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
    box(left,48,width,677,gradient(0,55,0,700,'#46763c','#4b8e41','#528e3b','#538d3e','#397537'));
    const strip=full?830/14:79,center=full?500:125;
    for(let i=-11;i<14;i++){
      const x=center+i*strip;
      if(x+strip<left||x>left+width)continue;
      const light=!(i%2);
      box(x,58,strip,620,light?'#cedb6f22':'#003f291e');
      box(x+1,65,1.6,570,light?'#143e2a16':'#b5bf5b13');
      for(let j=1;j<5;j++){
        box(x+strip*j/5,58,.9+rand()*3,585,pick(['#00321b08','#c3e0710d']));
      }
    }
    for(let y=top-65;y<660;y+=131)box(left,y,width,65.5,'#95be5711');
    wash(429,275,760,565,'#fffa9422','#bed7690d','#02423100');
    for(let i=0;i<60;i++)wash(rand()*width+left,75+rand()*575,35+rand()*80,14+rand()*40,pick(['#1845290b','#c0bc5210']),'#37622c00');
    both(wear);
    grain();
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
    c.stroke();spot(centre,mid,full?3.4:4,chalk);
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
      c.stroke();spot(penalty,mid,full?3.3:3.9,chalk);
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
  // Roof, posts and side netting catch the same light as the players.
  // Keep the sunlight pointing the same way at both ends of the pitch.
  function goalShadow(reverse){
    const a=mid-pitch.halfGoal,b=mid+pitch.halfGoal,d=pitch.netDepth;
    const sx=pitch.goalHeight*.41*(reverse?-1:1),sy=pitch.goalHeight*.21;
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
    // A coach in the technical area facing the play, seen from behind.
    c.save();c.translate(x+(away?21:-15),bottom+3*pitch.unit);c.scale(away?-1:1,1);
    stroke([-2,0,1.8,0,away?-6:6,1.9],'#0b1e3180',1.46);
    stroke([-1.8,0,-1,-4.5,0,-6,1.1,-4.6,2,.2],'#101d32',1.45);
    plane([-1.7,-5,-2.4,-9.4,-1.6,-10.4,1.5,-10.4,2.4,-9.4,1.7,-5],away?'#273148':'#1b3054');
    stroke([-2.6,-7,-2,-9.7,2,-9.7,2.6,-7],away?'#ca7245':'#567fb3',.85);
    spot(0,-11.2,1.2,'#8e674f');spot(0,-11.6,1.12,away?'#908073':'#141c25');
    if(!away)stroke([2,-9,3.5,-8.3,6.1,-10.2],'#b47f63',.91);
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
  function endStand(back,rail,reverse){
    const front=back+15;
    const kits=reverse?['#124494','#1667b4','#2358a3','#0e2a64','#3887da']:
      ['#c14e1c','#a84529','#cf632c','#982d21','#e28427'];
    const skin=['#cf986f','#9e6849','#e0ac7e','#93553a'];
    const neutral=['#aabac3','#445b79','#bec8d4','#556779','#111e2f','#1f2d43'];
    box(back,rail,175,690,'#11253d');
    // Wide phones look over the aisle into the second tier.
    for(let row=0;row<28;row++){
      const x=front+row*5.55;
      box(x,rail,4.8,690,'#213956');
      box(x+.8,rail,.45,690,'#60768d');
      for(let i=0;i<138;i++){
        const y=rail+i*4.6+2.3;
        if(i%27<3)continue; // stairwell
        if(rand()<.044)continue;
        const px=x+1.6+rand()*2.6,py=y+rand()*2.3-1;
        const color=pick(rand()<(i>54&&i<82?.77:.51)?kits:neutral),face=pick(skin);
        // Sloping shoulders, lit sleeve and staggered heads break up the
        // seat grid. Occasional raised hands and scarves fill the rows.
        plane([px-2.8,py+2.5,px-2.4,py-1,px+.5,py-2,px+2.2,py-.6,px+1.9,py+2.2],color);
        stroke([px+.9,py-.2,px+1.6,py+1.6],'#0816287f',.87);
        if(rand()<.24){
          stroke([px-1,py,px-2.8,py-2,px-2,py-4],color,1.2);
          spot(px-2,py-4,.66,face);
          if(rand()<.27){
            stroke([px+1,py,px+2.7,py-2,px+2,py-4],color,1.1);
            stroke([px-3,py-4.5,px+.2,py-4,px+3,py-4.5],kits[1],1.8);
            stroke([px-2.2,py-4.5,px-1.6,py-4.5],'#e8e4cf',1.8);
            stroke([px+1.6,py-4.5,px+2.2,py-4.5],'#e8e4cf',1.8);
          }
        }
        spot(px-.9,py-1.7,1.25,face);
        spot(px-.45,py-2.2,1.16,pick(['#0d1727','#2a2022','#422f2d','#916440',color]));
        if(rand()<.16)stroke([px-2,py-1,px-.27,py+.08,px+1,py-.82],'#eff6ffe0',.63);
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
    }
    for(const x of [front+54,front+121]){
      box(x,rail,12,690,gradient(x,0,x+12,0,'#07152c','#394759','#293a51','#142442'));
      box(x+2,rail,.8,690,'#96adbe');
      for(let y=rail+39;y<670;y+=124){
        box(x+2,y,7,61,kits[2]);box(x+2,y,1,61,kits[0]);
        for(let j=0;j<4;j++)box(x+2,y+j*14,7,3,'#d8dedb');
      }
    }
    box(front,rail,155,690,gradient(front,0,front+120,0,'#0a172741','#061226a6'));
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
        const x=front-2.6+j*1.46;
        plane([x,y,x+1.6,y,x+.9,y+17,x+1.6,y+30,x,y+30,x-.7,y+17],
          [kits[0],'#ccd5dc',kits[2]][j]);
      }
      for(let k=3;k<30;k+=5)box(front-3.2,y+k,5,.8,'#1525364d');
    }
    box(back-6,rail,6,690,gradient(back-6,0,back,0,'#03112600','#03112680'));
    box(back,rail,.9,690,'#8c9dac');
    for(let y=rail;y<700;y+=47){
      box(back+1,y,3.8,46.6,gradient(0,y,0,y+47,'#102858','#0d57ae','#063678'));
      for(let k=0;k<3;k++)plane([back+1,y+5+k*4,back+4.8,y+10+k*4,
        back+4.8,y+12+k*4,back+1,y+7+k*4],['#4086e1','#e4f4ff','#e5454b'][k]);
      box(back+3,y,.4,46,'#94b9ef58');
    }
    box(back-12,rail,12,664,gradient(back-12,0,back,0,'#10273605','#10273642'));
    for(const off of [-205,-190,-95,-69,56,129,145,207]){
      sidelineCrew(back-5-rand()*4,mid+off+rand()*5,reverse,-Math.sign(off)*(1+rand()*2.2));
    }
    cameraRig(back-11,mid+(reverse?-4:7),reverse);
    cameraRig(back-11,top+24,reverse);
  }
  function matchPerimeter(){
    const u=pitch.unit,rail=top-u*5,back=goal+u*7;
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
    box(left,rail,width,8,gradient(0,rail,0,rail+8,'#03131c72','#00122400'));
    // Keep chalk legible in shade, with the same painted width everywhere.
    matchMarkings();
    box(left,rail,width,95,gradient(0,rail,0,rail+95,'#10365228','#10365200'));
    box(left,bottom-60,width,96,gradient(0,bottom-60,0,bottom+36,'#10365200','#10365236'));
    // End-line run-off, low LED boards and stepped banks of seats.
    both(goalShadow);
    both(reverse=>endStand(back,rail,reverse));
    // Keep the stands at human scale. A metre-wide board and a clear apron
    // separate the crowd from the touchline, including at full camera zoom.
    const scale=.5;
    box(left,-100,width,rail+100,'#0b1930');
    c.save();c.translate(left*(1-scale),rail-67*scale);c.scale(scale,scale);
    grandstand();c.translate(width,0);grandstand();c.restore();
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
      stroke([x,y,x+h*.41,y+h*.205],'#0a192e83',.5);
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
  function grandstand(){
    const high=eleven?-230:-100;
    box(left,high,width,50-high,gradient(0,high,0,54,'#04101c','#102338','#193244','#0f1f30'));
    const blue=['#1b4384','#193b78','#214d9c','#1763bd','#1754b4','#204682','#438ac0','#12316a'];
    const white=['#88a1b8','#e8e4e0','#a5b5bd','#75828f'];
    const skin=['#cf936d','#b48c74','#eeb88b','#82563d'];
    const hair=['#122032','#171a23','#11171f','#432a21','#212127'];
    const red=['#ab3045','#e34c43','#701925'];
    // The highest rows are above the projected edge even in wide view.
    const count=eleven?20:full?15:12,seat=eleven?8.8:full?7.5:9.6,rowHeight=eleven?11:full?10:13;
    for(let row=0;row<count;row++){
      const y=38-(count-1-row)*rowHeight;
      box(left,y+2,width,1.5,'#4a5968');
      for(let slot=0;slot<width/seat+1;slot++){
        const x=left+seat*(slot+(row%2)*.42)+rand()*1.8,cy=y-rand()*4;
        if(rand()<.07)continue;
        const crowd=rand(),shirt=pick(crowd<.62?blue:crowd<.81?white:crowd<.93?hair:red);
        const face=pick(skin),w=seat*.43,r=w*.6;
        plane([x-w,cy+8,x-w*.9,cy+1,x-1,cy-1,x+w*.8,cy,x+w,cy+9],shirt);
        stroke([x+w*.8,cy+2,x+w,cy+8],'#0e162564',1.7);
        if(rand()<.19){
          const d=rand()<.5?1:-1;
          stroke([x+d*2,cy+3,x+d*4,cy-1,x+d*5,cy-5],shirt,1.8);
          spot(x+d*5,cy-5,.93,face);
        }
        spot(x,cy-1.6,r,face);
        const color=rand()<.1?shirt:pick(hair);
        spot(x+.15,cy-2.8,r,color);
        if(rand()<.1)stroke([x-w*.65,cy+.4,x+w*.6,cy+1],pick(['#e3ddcb','#b22a42']),1.2);
      }
    }
    for(const x of [-39,214,498,788,1046]){
      plane([x-7,high,x+7,high,x+14,44,x-14,44],'#384154');
      for(let n=0;n<(eleven?27:14);n++){
        const y=43-n*10;
        const inset=eleven?n*.24:n*.45;
        box(x-13+inset,y,26-inset*2,2,'#778188');
      }
      for(const s of [-1,1])stroke([x+s*8,high,x+s*14,43],'#c9cac4a3',1.25);
    }
    box(left,high,width,47-high,gradient(0,eleven?-190:-78,0,50,'#061327c9','#0a152c66','#10152740'));
    box(left,35,width,9,'#172433a6');
    for(let x=left;x<1150;x+=25)box(x,31,1.2,13,'#7a8088');
    box(left,31,width,1.8,'#707582');
    box(left,32,width,.8,'#e4e0d68c');
    // Cloth draped on the forward rail, and a few striped scarves.
    for(const x of [27,281,415,642,903]){
      const y=30-rand()*3;
      for(let j=0;j<3;j++){
        const row=y+j*3.6;
        plane([x,row,x+38,row+1,x+53,row-.6,x+53,row+4,x+38,row+5,x,row+4],
          ['#205cb8','#d5d6df','#bb293c'][j]);
      }
      for(let j=0;j<6;j++)box(x+j*8+rand()*3,y+1,rand()*4,11,'#0c132635');
    }
    box(left,41,width,26,'#172027');
    box(left,42,width,1.7,'#77808a');
    for(let x=left;x<1150;x+=155){
      box(x+1,45,153,19,gradient(x,45,x+154,56,'#082247','#08489c','#1463bd','#174490','#102c58'));
      plane([x+3,62,x+28,47,x+64,47,x+39,62],'#78d1e731');
      plane([x+66,62,x+91,47,x+107,47,x+82,62],'#a3d7ec74');
      plane([x+83,62,x+108,47,x+117,47,x+92,62],'#df584d93');
    }
    for(let y=46;y<65;y+=2)box(left,y,width,.55,'#03163760');
    box(left,64,width,2,'#0c1523');
    for(let x=left+15;x<1150;x+=77.5)box(x,66,9,2.4,'#18222c');
  }
  c.save();
  if(eleven){
    matchLawn();matchPerimeter();
    if(!staticOnly)matchFlags();
  }else{
    lawn();markings();standsShadow();both(goalNet);grandstand();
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
  shade({x,y}){
    const d=Math.max(this.north(x)-y,y-this.south(x));
    return Math.max(0,Math.min(1,.5+d/9));
  }
};

// Flags and scarves sit over the cached seats, under the goal and players.
// All movement follows presentation time so a replay can seek either way.
window.drawStadium.supporters=function supporters(c,pt,height,time,winner,age){
  const g=window.PitchScale,rail=g.top-g.unit*5,front=g.right+7*g.unit+15;
  const home=['#0963ce','#f4f2ea','#e33346'],away=['#ff7828','#182f58','#ffe19d'];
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
    c.beginPath();c.moveTo(0,1);c.lineTo(tip,top);
    c.strokeStyle='#10233a';c.lineWidth=1.8;c.stroke();
    c.strokeStyle='#b8c4cf';c.lineWidth=.85;c.stroke();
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
    band(.54,.8,palette[1],.07);
    band(.8,.94,palette[2],.07);
    // A rolling shadow moves along the fabric with the folds.
    for(let j=0;j<5;j++){
      c.beginPath();edge(j,0,true);edge(j+1,0);edge(j+1,1);edge(j,1);
      c.closePath();c.fillStyle='#071839';c.globalAlpha=.13+.13*folds[j];c.fill();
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
    for(const [i,off] of [-268,-204,-121,-57,9,87,119,211,268].entries()){
      const depth=i%3===1?33:6;
      cloth(500+side*(front+depth-500),g.mid+off+team*9,team,side,
        i%3===2?1.19:.83,5*i+team);
    }
  }
  if(pt({x:500,y:rail}).y<=0)return;
  for(const [i,x] of [42,85,226,313,411,466,592,681,739,806,938].entries())
    cloth(x,rail-22-(i*19)%29,x>775?1:0,i%3===0?-1:1,i%3===1?1.09:.82,i*2.23);
};
