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
            +(noise[next+ix]*(1-dx)+noise[next+j]*dx)*dy)*(period>=32?26:37);
        }
      }
    }
    for(let i=0;i<values.length;i++){
      const n=values[i]+(rand()+rand()-1)*63,light=n>0;
      pixels[i*4]=light?190:10;pixels[i*4+1]=light?209:38;
      pixels[i*4+2]=light?105:18;pixels[i*4+3]=Math.abs(n);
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
    box(left,-100,width,825,gradient(0,20,0,674,'#377242','#428541','#468844','#488544','#33723b'));
    // Six 6 m bands from halfway, then three 5.5 m bands meeting the
    // penalty area and the goal area. Carry the pattern onto the apron.
    const edge=i=>500+Math.sign(i)*(Math.min(6,Math.abs(i))*6+Math.max(0,Math.abs(i)-6)*5.5)*u;
    for(let i=-14;i<14;i++){
      const x=edge(i),w=edge(i+1)-x;
      box(x,0,w,700,i%2?'#02382c1c':'#e0e8751c');
      for(let j=0;j<4;j++){
        const track=x+j*w/4;
        box(track,0,.8,700,'#11371d13');
        box(track+.85,0,1.1,700,'#c1d98312');
        box(track,0,w/4,700,pick(['#0b372506','#d2e56806']));
      }
    }
    for(let i=0;i<13;i++)box(left,mid+(i-6)*u*8,width,u*4,'#c2e97509');
    wash(425,270,640,485,'#f4ed761f','#c1e76609','#10321900');
    for(let i=0;i<100;i++)wash(40+rand()*920,35+rand()*620,16+rand()*57,8+rand()*34,
      pick(['#1543270e','#d7ce6510']),'#12412600');
    both(()=>{
      // Wear stays near the six-yard area, with individual scuffs around the spot.
      wash(goal-u*1.25,mid,3.35*u,5.3*u,'#bb984c6a','#ac904439','#cda36500');
      for(let i=0;i<230;i++){
        const a=rand()*tau,d=u*rand(),x=goal-u*1.4+Math.cos(a)*d*3;
        if(x>goal)continue;
        box(x,mid+Math.sin(a)*d*5.2,rand()*2+.3,.32+rand()*.72,pick(['#624c2e42','#c2b88946','#42362a25']));
      }
      wash(goal-11*u,mid,4,3.8,'#bfab6b86','#926f3c00');
    });
    grain();
    for(let i=0;i<3800;i++){
      box(36+rand()*928,30+rand()*630,.2+rand()*1.25,.2+rand()*.57,
        pick(['#7d8b2939','#143b1c57','#dfdf8534']));
    }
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
  function matchPerimeter(){
    const u=pitch.unit,rail=top-u*5,back=goal+u*7;
    // The roof leaves the central play in the sun. Goal frame and player
    // shadows are painted with the live objects, not baked into the grass.
    box(left,rail,width,117,gradient(0,rail,0,rail+117,'#0c254975','#0b284115','#10344e00'));
    box(left,480,width,245,gradient(0,480,0,680,'#0b355000','#0c244928','#0a214b7f'));
    plane([left,rail,1150,rail,1150,140,821,77,645,61,311,65,left,176],'#102e4340');
    plane([left,452,219,623,808,623,1150,510,1150,725,left,725],'#0b233b49');
    stroke([left,444,219,616,808,616,1150,504],'#0b233b30',2.3);
    box(left,rail,width,8,gradient(0,rail,0,rail+8,'#03131c72','#00122400'));
    // End-line run-off, low LED boards and stepped banks of seats.
    both(()=>{
      const beyond=back+u*2;
      box(back,rail,170,690,'#102239');
      box(back-4,rail,5,690,'#07213364');
      box(back,rail,.9,690,'#8c9dac');
      box(back+5,rail,9.5,690,'#3a4c5d');
      for(let y=rail;y<700;y+=47){
        box(back+1,y,3.8,46.6,gradient(0,y,0,y+47,'#102858','#0d57ae','#063678'));
        for(let k=0;k<3;k++)plane([back+1,y+5+k*4,back+4.8,y+10+k*4,
          back+4.8,y+12+k*4,back+1,y+7+k*4],['#4086e1','#e4f4ff','#e5454b'][k]);
      }
      for(let x=beyond;x<1100;x+=6.6){
        box(x,rail,5.5,690,'#19304c');
        for(let y=rail;y<680;y+=4.2){
          if((y-rail)%121<9){box(x, y,5,4.2,'#475566');continue}
          if(rand()<.08)continue;
          const shirt=pick(['#14427a','#1260ad','#103161','#c0cbd5','#0a1c32','#89364a']);
          const cx=x+rand()*1.5,cy=y+rand()*1.7;
          box(cx,cy,4,3.3,shirt);
          spot(cx+2,cy+.2,1.15,pick(['#0a142a','#492d25','#0c192d','#936847']));
        }
      }
      box(beyond,rail,150,690,gradient(beyond,0,beyond+120,0,'#0613314c','#0717279e'));
    });
    // Keep the stands at human scale. A metre-wide board and a clear apron
    // separate the crowd from the touchline, including at full camera zoom.
    const scale=.5;
    box(left,-100,width,rail+100,'#0b1930');
    c.save();c.translate(left*(1-scale),rail-67*scale);c.scale(scale,scale);
    grandstand();c.translate(width,0);grandstand();c.restore();
    box(left,bottom+5*u,width,85,'#1b3453');
    box(left,bottom+5*u,width,1,'#778798');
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
    const count=eleven?26:full?15:12,seat=full?7.5:9.6,rowHeight=full?10:13;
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
    matchLawn();matchMarkings();matchPerimeter();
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
