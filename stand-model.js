// PITCH NOTE • curved stands, concourses and a cantilevered canopy.
// One opaque, top-left origin atlas. Positions are in metres, Y points up.
window.StandModel=(()=>{
  'use strict';
  const W=2048,H=1024,PI=Math.PI;
  const white=[20,952,20,952],seat=[1673,794,1823,910],light=[1847,797,2037,909];
  const suite=[8,795,629,911],concrete=[1032,794,1263,911],grille=[1288,795,1519,910];
  const stair=[1544,794,1655,911],gate=[74,930,250,1015],rail=[656,794,1007,912];
  const shell=[274,931,775,1015],ceiling=[801,931,1296,1015];
  const ad=i=>[i*512+6,552,i*512+505,635];
  const flag=i=>[i*256+6,651,i*256+249,778];
  const scarf=i=>[1320+i*180,941,1489+i*180,1004];
  const box=(x,y,w,h)=>[x,y,x+w,y+h];
  function random(seed){
    return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  }
  function atlas(kits){
    const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;
    const c=canvas.getContext('2d',{alpha:false}),rand=random(8675309);
    const pick=list=>list[Math.floor(rand()*list.length)];
    function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
    function oval(x,y,w,h,color){
      c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,2*PI);c.fill();
    }
    function line(x,y,u,v,width,color){
      c.beginPath();c.moveTo(x,y);c.lineTo(u,v);
      c.lineWidth=width;c.strokeStyle=color;c.stroke();
    }
    function ramp(x,y,w,h,a,b){
      const l=c.createLinearGradient(x,y,x,y+h);l.addColorStop(0,a);l.addColorStop(1,b);
      rect(x,y,w,h,l);
    }
    function diagonal(x,y,w,h,color){
      c.beginPath();c.moveTo(x,y);c.lineTo(x+w,y);
      c.lineTo(x+w-h*.37,y+h);c.lineTo(x-h*.37,y+h);
      c.closePath();c.fillStyle=color;c.fill();
    }
    rect(0,0,W,H,'#0c192a');
    // Six sections of 48 supporters. Continuous rows can be sampled from
    // any seat. The front row uses a separate head outline for each fan.
    const blue=['#0547b1','#155ee1','#2a75f4','#152d75','#0066ce','#d3e4fc','#054792','#1048bc','#3671df','#142d64'];
    const pale=['#edf5ff','#effaff','#84a6d1','#5b9fe1','#e5f0ff','#197bdf','#1247ad'];
    const amber=['#eb501e','#ff7d27','#ffd04d','#fa7228','#1e3450','#e35818','#f9ede3','#bd5322'];
    const skin=['#f5b789','#dc875d','#8e5036','#f2b782','#ec9d6c','#c67d56','#f8c596','#8c513d','#753d2e'];
    const dark=['#211a23','#130f1e','#1d1823','#47312d','#120f18','#5b392d','#966338'];
    for(let row=0;row<6;row++){
      const y=row*90;
      ramp(0,y,2048,90,'#1b3d72','#1e3664');
      c.lineCap='round';
      for(let i=0;i<48;i++){
        const x=16+i*42;
        c.save();c.translate(x,y);
        const face=pick(skin),hair=pick(dark),cap=rand()<.29;
        const shirt=rand()<.06?pick(['#e74537','#ffd367','#266e78','#253342']):
          pick(row===3?pale:row>=4?amber:blue);
        // The first half of these two strips have separate articulated
        // arms. The mesh needs the same sleeve and hand colours.
        const animated=(row===0||row===5)&&i<24;
        if(animated)kits[row*48+i]=[parseInt(shirt.slice(1),16),parseInt(face.slice(1),16)];
        const trim=rand()<.6?'#f9faff':'#051e53',shirtNo=rand()<.34;
        if(row){
          rect(0,0,42,32,shirt);rect(0,0,42,32,'#071b3abb');
        }
        rect(1,22,40,58,'#0753a1');rect(2,25,38,54,'#173f77');
        const tilt=rand()*3-1.5,h=rand()*3;
        c.translate(tilt,h);
        // Knees, socks and the shadow under the hem.
        const pants=pick(['#192944','#334561','#223358','#0b1733','#4c6686','#203855']);
        for(const s of [-1,1]){
          const x=21+s*9;
          line(x,59,x+s*2,82,10,pants);
          line(x-2,64,x+s*2-2,78,2,'#d1e5ff47');
          line(x,83,x-s*4,83,5,trim);
        }
        oval(21,52,16,15,pants);
        // Shirt and side shading, collar, two available scarf poses.
        c.fillStyle=shirt;c.beginPath();
        c.moveTo(6,25);c.lineTo(15,20);c.lineTo(27,20);c.lineTo(36,26);
        c.lineTo(33,59);c.lineTo(8,59);c.closePath();c.fill();
        rect(28,27,6,29,'#06102a49');rect(8,28,3,27,'#fbfbff20');
        oval(21,22,7,5,trim);oval(21,21,5,5,face);
        if(shirtNo){
          rect(17,33,3,11,trim);rect(23,33,3,11,trim);
        }else if(rand()<.5){
          rect(8,33,25,5,trim);rect(8,39,25,2,'#ef4245');
        }else oval(26,30,2,2,trim);
        const raised=row!==0&&row!==5&&rand()<.32,clap=rand()<.42;
        if(!animated)for(const s of [-1,1]){
          const elbow=21+s*(raised?16:15),cy=raised?22:42;
          const hand=raised?21+s*17:clap?21+s*2:21+s*8;
          const dy=raised?3+rand()*6:clap?31+rand()*5:55+rand()*4;
          line(21+s*11,28,elbow,cy,8,shirt);
          line(elbow,cy,hand,dy,5,face);
          line(21+s*14,raised?25:38,21+s*17,raised?25:39,3,trim);
          oval(hand,dy,3,3.5,face);
        }
        // Head, ears, hair silhouettes, peak, highlights and chin shadow.
        const a=21+rand()*2-1;
        oval(a,13,8.8,4.5,face);oval(a,11,7.8,9.6,face);
        oval(a+4,14,3.5,5,'#522a3248');oval(a-3,10,2.4,4,'#fff8c135');
        if(i%7===0)oval(a,17,5.7,3.4,'#29171e91');
        oval(a,6,8.1,5,hair);
        if(rand()<.7)oval(a-5,9,2.6,5,hair);
        if(rand()<.16)oval(a+6,12,2.8,6,hair);
        for(const s of [-1,1])rect(a+s*3-1,12,2,1.6,'#261928');
        if(i%4===1)oval(a,16.5,2.1,1.9,'#522539');
        else rect(a-2,16.5,4,1.4,'#874044');
        if(cap){
          oval(a,6,8.3,4.7,trim);rect(a-7,6,16,2,shirt);
          oval(a-1,9,9,1.5,trim);
        }
        if(rand()<.25){
          rect(12,21,18,4,trim);rect(14,24,5,15,shirt);
          for(let j=0;j<3;j++)rect(14,25+5*j,5,2,trim);
        }else if(raised&&rand()<.4){
          rect(4,2,34,5,trim);rect(5,4,32,2,shirt);
        }
        c.restore();
      }
      ramp(0,y+44,2048,46,'#06132300','#051120b8');
    }
    c.lineCap='butt';
    // Perimeter LED ribbons. Brand lettering has no external font dependency.
    for(let j=0;j<4;j++){
      const x=j*512;
      c.save();c.translate(x,548);c.beginPath();c.rect(0,0,512,92);c.clip();
      ramp(0,0,512,92,j===2?'#1566d5':'#081e44',j===2?'#0649bc':'#092756');
      const cyan='#64fdd8',red='#fb394d';
      if(j===1||j===3){
        for(let k=-1;k<14;k++){
          const w=41*k;diagonal(w,0,22,92,k%3===1?'#1c62cb':'#1050a8');
        }
        if(j===1){
          for(let i=0;i<3;i++)diagonal(197+68*i,12,33,68,[red,'#fcfbeb',cyan][i]);
        }else{
          for(let i=-1;i<5;i++)diagonal(65+143*i,0,12,92,i%2?cyan:'#fd5154');
        }
      }else{
        for(let k=0;k<5;k++)diagonal(18+20*k,0,12,92,k===4?cyan:'#144983');
        c.fillStyle='#fffcf0';c.font='italic 900 53px Arial,sans-serif';c.textAlign='center';
        c.fillText('PITCH NOTE',251,65,238);
        diagonal(397,20,12,51,red);diagonal(416,20,12,51,cyan);
      }
      for(let y=1;y<92;y+=3)rect(0,y,512,1,'#06182c35');
      c.restore();
    }
    // Cloth motifs use woven stripes, simple colour blocks and the home sash.
    for(let j=0;j<8;j++){
      c.save();c.translate(j*256,646);c.beginPath();c.rect(0,0,256,138);c.clip();
      const white='#f4f6ee',blue=j===4||j===5?'#ff762b':'#1260d7',navy='#102b6a',red='#e53745';
      rect(0,0,256,138,j===6?white:j===7?navy:blue);
      if(j===0||j===2||j===6){
        rect(0,33,256,10,navy);rect(0,43,256,42,j===6?blue:white);rect(0,85,256,11,red);
        if(j===2){oval(128,66,33,37,navy);diagonal(123,44,12,44,white);diagonal(143,44,12,44,red)}
      }else if(j===1||j===5){
        for(let i=0;i<10;i++)for(let k=0;k<6;k++)if((i+k)%2)rect(i*26,k*24,27,25,j===1?white:navy);
        if(j===5){
          diagonal(121,-12,54,168,white);
          diagonal(144,-12,12,168,blue);
        }
      }else if(j===4){
        rect(0,35,256,6,white);rect(0,46,256,42,navy);rect(0,93,256,6,white);
        oval(129,69,43,46,white);oval(129,69,37,41,blue);
        for(let k=0;k<2;k++){
          line(110+k*17,47,125+k*17,69,9,white);
          line(125+k*17,69,110+k*17,90,9,white);
        }
      }else{
        diagonal(39,-10,61,159,navy);diagonal(124,-10,38,158,white);
        diagonal(167,-10,19,159,red);diagonal(195,-10,38,158,j===3?navy:'#42d5ca');
      }
      for(let i=0;i<256;i++)rect(i,0,1,138,'rgba(3,14,37,'+(.09+.07*Math.sin(i*.092)+rand()*.025)+')');
      c.restore();
    }
    ramp(0,788,636,129,'#081829','#6783a4');
    for(let i=0;i<6;i++){
      const x=i*106;
      rect(x,790,6,126,'#152e4b');rect(x,907,105,6,'#7390a4');
      rect(x+10,815,78,4,i%3?'#ffe8b1':'#d5faff');
      diagonal(x+41,788,27,120,'#dceff922');
      for(let j=0;j<4;j++){
        const w=x+16+21*j,y=864+rand()*14;
        oval(w,y,5.3,7,'#263e58');oval(w,y+22,10,18,'#243c55');
        if((j+i)%5===0)line(w+6,y+19,w+16,y+2,4,'#283e59');
        if((j+i)%4===0)line(w-3,y+15,w-10,y-6,4,'#283e59');
      }
      rect(x+5,898,100,3,'#7196b39d');rect(x+4,793,3,109,'#9fcce37d');
    }
    ramp(648,790,366,126,'#3d6182','#1e3858');
    for(let i=0;i<32;i++)rect(659+i*11,787,1,125,'#9fb9ca9e');
    for(let i=0;i<4;i++)rect(650,805+i*31,368,2,'#c9e2ed9e');
    rect(1020,790,258,124,'#c3c8cc');
    for(let i=0;i<1500;i++)rect(1024+rand()*249,793+rand()*120,rand()*3,rand()*2,'#53627526');
    rect(1284,790,243,125,'#293b53');
    for(let i=0;i<12;i++)rect(1284,796+10*i,243,4,'#101e31');
    rect(1537,790,126,125,'#848e9b');
    for(let i=0;i<10;i++){
      rect(1539,793+12*i,121,4,'#354361');rect(1539,797+12*i,121,2,'#ebc563');
    }
    rect(1667,788,161,127,'#132842');
    for(let i=0;i<5;i++)for(let j=0;j<3;j++){
      rect(1672+30*i,794+39*j,27,31,'#1656ac');rect(1672+30*i,794+39*j,26,5,'#3476d3');
    }
    rect(1837,790,207,124,'#253e5b');
    for(let i=0;i<8;i++)for(let j=0;j<5;j++){
      const x=1857+i*24,y=805+j*24;
      rect(x-11,y-11,22,22,'#adcee1');oval(x,y,10,10,'#fcfbdf');oval(x-2,y-2,8,8,'#fff');
    }
    rect(0,921,61,103,'#fff');
    rect(66,925,191,96,'#142139');rect(86,935,149,84,'#071526');
    rect(96,946,130,4,'#a8cece');rect(140,954,36,10,'#33ad83');
    for(const sign of [-1,1]){
      const x=159+sign*72;
      line(x,936,159+sign*32,961,2,'#6c8a9c');
      line(x,965,159+sign*32,976,2,'#6c8a9c');
      for(let k=0;k<4;k++)rect(x-(sign<0?0:6)-sign*k*9,942+k*5,6,3,'#ebd3a0');
    }
    rect(149,957,17,3,'#cbffdf');rect(164,955,4,6,'#cbffdf');
    for(let j=0;j<6;j++){
      rect(105-j*7,980+j*7,102+j*14,3,'#505966');rect(100-j*7,980+j*7,4,4,'#ffca4c');
    }
    ramp(268,922,514,102,'#aabccb','#f6f4ed');
    ramp(795,922,508,102,'#526e89','#b0c0cc');
    for(let j=0;j<8;j++){
      rect(275+62*j,925,2,97,'#728ca592');
      rect(277+62*j,925,2,97,'#f6feffba');
      rect(804+61*j,925,6,96,'#34506a');
      rect(810+61*j,925,3,96,'#96a8bc');
    }
    rect(270,934,507,4,'#deeaf3');
    rect(795,934,508,5,'#314b66');
    rect(795,939,508,2,'#a9cde4');
    // Double-sided scarves. Strong trim remains visible in the mipmaps.
    for(let j=0;j<4;j++){
      const x=1316+180*j,team=j<2?'#0560df':'#fa641a';
      const ground=j%2?'#112355':team;
      rect(x,930,178,88,ground);
      for(const y of [941,992])rect(x+2,y,174,12,'#f5faff');
      for(let i=0;i<6;i++)rect(x+6+i*29,953,11,39,j%2?team:'#f9f6e7');
      rect(x+65,950,48,45,ground);
      diagonal(x+84,951,11,42,'#f5fff8');diagonal(x+98,951,9,42,j<2?'#65fbd1':'#f9af40');
    }
    return canvas;
  }
  const rgb=hex=>[(hex>>16)/255,(hex>>8&255)/255,(hex&255)/255];
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const move=(a,b,k)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
  function unit(a){
    const k=1/Math.max(1e-8,Math.hypot(...a));
    return [a[0]*k,a[1]*k,a[2]*k];
  }
  // XYZ, normal, sRGB tint, top-left UV, motion identifier.
  function mesh(side){
    let data=new Float32Array(12*(side==='all'?1400:side==='far'||side==='near'?28000:20700));
    const indices=[],ends=[],simple=[];
    let size=0;
    function vertex(p,n,c,u,v,k){
      if(size+12>data.length){
        const tmp=new Float32Array(data.length+12*2048);tmp.set(data);data=tmp;
      }
      // The roof masks the low afternoon sun. Project points onto the
      // canopy opening once at load time, retaining the full LED intensity.
      let shade=0;
      if(p[1]<20.75&&k<3){
        const y=22.5-p[1];
        const x=Math.max(0,Math.abs(p[0]-.72*y)-46);
        const z=Math.max(0,Math.abs(p[2]+.356*y)-27);
        shade=Math.max(0,Math.min(1,(x*x+z*z-273)/61));
      }
      data[size++]=p[0];data[size++]=p[1];data[size++]=p[2];
      data[size++]=n[0];data[size++]=n[1];data[size++]=n[2];
      data[size++]=c[0]*(1-.26*shade);
      data[size++]=c[1]*(.986-.194*shade);
      data[size++]=c[2]*(.957-.082*shade);
      data[size++]=u/W;data[size++]=v/H;data[size++]=k;
    }
    function quad(a,b,c,d,color,uv=white,kind=0,normal,detail=false){
      const n=normal||unit(cross(sub(b,a),sub(d,a))),i=size/12;
      const col=typeof color==='number'?rgb(color):color;
      const varying=typeof kind!=='number';
      vertex(a,n,col,uv[0],uv[3],varying?kind[0]:kind);
      vertex(b,n,col,uv[2],uv[3],varying?kind[1]:kind);
      vertex(c,n,col,uv[2],uv[1],varying?kind[2]:kind);
      vertex(d,n,col,uv[0],uv[1],varying?kind[3]:kind);
      if(detail)simple[indices.length/3]={end:indices.length+6,triangles:[]};
      indices.push(i,i+1,i+2,i,i+2,i+3);
    }
    function fan(points,color,uv,amplitude,pose){
      const n=unit(cross(sub(points[1],points[0]),sub(points[8],points[0]))),i=size/12;
      for(let j=0;j<profile.length;j++){
        const [u,v]=profile[j];
        const motion=pose==null?1+(1-v)*amplitude*.5:pose+(v===1?0:v>.28?1:2)/4096;
        vertex(points[j],n,color,uv[0]+u*uv[2],uv[1]+v*uv[3],motion);
      }
      simple[indices.length/3]={end:indices.length+21,triangles:[i,i+1,i+2,i,i+2,i+8,i+8,i+2,i+4,i+8,i+4,i+6]};
      for(const j of [0,1,2,0,2,8,8,2,3,8,3,7,7,3,4,7,4,6,6,4,5])indices.push(i+j);
    }
    // A shared row of shoulders, with two independent vertices per head.
    // The geometry lets the seats behind show between the silhouettes
    // without alpha sorting, discarding pixels or animated texture uploads.
    function rowFans(at,color,x,y,count,h,rand){
      const n=unit(cross(sub(at(count,0),at(0,0)),[0,1,0])),i=size/12;
      const r=i+2+count*3;
      simple[indices.length/3]={end:indices.length+count*9+3,triangles:[i,i+1,r,i,r,i+2,i+2,r,r-1,i+2,r-1,i+3]};
      function point(u,v,rise,amplitude){
        vertex(at(u,(1-v)*rise),n,color,x+u*42,y+v*88,1+(1-v)*amplitude*.5);
      }
      point(0,1,h,0);point(count,1,h,0);point(0,.31,h,.56);
      for(let j=0;j<count;j++){
        const top=h+(rand()-.5)*.206,amp=.46+rand()*.49,s=i+2+j*3;
        point(j+.306,.01,top,amp);
        point(j+.694,.01,top,amp);
        point(j+1,.31,h,.56);
        indices.push(i,s+3,s,s,s+3,s+2,s,s+2,s+1);
      }
      indices.push(i,i+1,i+2+count*3);
    }
    function beam(a,b,r,color){
      const v=unit(sub(b,a)),axis=Math.abs(v[1])<.91?[0,1,0]:[1,0,0];
      const u=unit(cross(v,axis)),w=cross(v,u);
      if(r<.09){
        // Slender rails and poles are usually sub-pixel at gameplay scale.
        quad(move(a,u,r),move(a,u,-r),move(b,u,-r),move(b,u,r),color);
        quad(move(a,w,r),move(a,w,-r),move(b,w,-r),move(b,w,r),color);
        return;
      }
      const o=[u,w,move([0,0,0],u,-1),move([0,0,0],w,-1)];
      for(let i=0;i<4;i++){
        const p=o[i],q=o[(i+1)%4];
        quad(move(a,p,r),move(a,q,r),move(b,q,r),move(b,p,r),color);
      }
    }
    function endBay(){ends.push(indices.length)}
    function seal(){
      const vertices=data.slice(0,size);
      if(!ends.length)return {side,vertices,indices:new Uint32Array(indices)};
      // Keep both tiers of each bay contiguous, in the original low/high
      // painter order. This table is cached with the stadium across matches.
      const sorted=new Uint32Array(indices.length),bays=[],coarse=[];
      let first=0,low=0;
      for(let tier=0;tier<2;tier++){
        let i=0,skip=0;
        for(const end of ends){
          const start=first,coarseStart=sorted.length+coarse.length;
          let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
          for(;i<end;i+=3){
            const y=Math.max(data[indices[i]*12+1],data[indices[i+1]*12+1],data[indices[i+2]*12+1]);
            if((y>7.2)!==!!tier)continue;
            // Both versions share the same vertex buffer. The distant
            // row keeps its UVs and moves at its ends, without spending
            // three triangles on the contour of every subpixel head.
            if(i>=skip){
              const batch=simple[i/3];
              if(batch){coarse.push(...batch.triangles);skip=batch.end}
              else coarse.push(indices[i],indices[i+1],indices[i+2]);
            }
            for(let j=0;j<3;j++){
              const index=indices[i+j],p=index*12;
              sorted[first++]=index;
              const k=data[p+11],fan=k>=1&&k<1.5,arm=k>=1.5&&k<2,flag=k>=2&&k<3;
              const sway=fan?.085:arm?.29:flag?.81:.002;
              x0=Math.min(x0,data[p]-sway);x1=Math.max(x1,data[p]+sway);
              y0=Math.min(y0,data[p+1]-(flag?.41:.03));y1=Math.max(y1,data[p+1]+(arm?.92:.42));
              z0=Math.min(z0,data[p+2]-sway);z1=Math.max(z1,data[p+2]+sway);
            }
          }
          if(first>start)bays.push({start,end:first,coarseStart,coarseEnd:sorted.length+coarse.length,x0,y0,z0,x1,y1,z1});
        }
        if(!tier)low=first;
      }
      return {side,vertices,indices:sorted,bays,low,coarse:new Uint16Array(coarse)};
    }
    return {quad,fan,rowFans,beam,seal,endBay};
  }
  const profile=[[0,1],[1,1],[.976,.345],[.693,.235],[.683,.085],[.50,.005],[.319,.075],[.309,.235],[.024,.345]];
  // A rounded rectangle with common arc centres at all levels. Splitting
  // the turns at their diagonals keeps the four camera sectors watertight.
  function sections(side,fn){
    const [tx,tz]=({far:[1,0],right:[0,1],near:[-1,0],left:[0,-1]})[side];
    const length=tx?46:27,offset=tx?27:46,radius=15.4;
    const n=tx?10:6,step=2*length/n;
    for(let i=-2;i<n+2;i++){
      const turn=i<0||i>=n;
      const angle=turn?(i<0?i:i-n)*PI/8:0;
      const width=d=>turn?(radius+d)*PI/8:step;
      function p(t,d,y){
        const a=turn?angle+t*PI/8:0,r=radius+d;
        const along=turn?Math.sign(angle||1)*length+r*Math.sin(a):(i+t)*step-length;
        const away=offset+r*Math.cos(a);
        return [tx*along+tz*away,y,tz*along-tx*away];
      }
      const swell=t=>turn?0:Math.sin(PI*(i+t)/n)**2*(tx?1:.46);
      const end=!turn&&(side==='right'||side==='left');
      fn({side,i,n,turn,width,p,swell,end,away:end&&side==='left'&&i>0&&i<n-1});
    }
  }
  function perimeter(m,b){
    const {p,i,turn,side}=b;
    const n=turn?2:1,d=-4.4;
    for(let j=0;j<n;j++){
      const a=j/n,e=(j+1)/n;
      // The runway extends under the host pitch to avoid a light seam.
      m.quad(p(a,-5,-.055),p(e,-5,-.055),p(e,26,-.055),p(a,26,-.055),0x838c98,concrete);
      m.quad(p(a,d-.17,.007),p(e,d-.17,.007),p(e,d,.007),p(a,d,.007),0x1b2837);
      m.quad(p(a,d,.01),p(e,d,.01),p(e,d+.16,.94),p(a,d+.16,.94),0x14243e);
      const inset=turn?.01:.006,x=a+inset,z=e-inset;
      const art=turn?3:((i+(side==='right'?2:0))%4);
      m.quad(p(x,d-.012,.088),p(z,d-.012,.088),p(z,d+.136,.886),p(x,d+.136,.886),0xffffff,ad(art),3);
      m.quad(p(a,d+.16,.94),p(e,d+.16,.94),p(e,d+.27,.94),p(a,d+.27,.94),0x8d9ea9);
    }
  }
  // Close supporters are part of the same static draw as their neighbours.
  // The four low bits of the pose identify the body, elbow and hand anchors.
  function arms(m,b,centre,d,base,height,pose,style,kit,art){
    const [shirt,skin]=kit,width=b.width(d),s=height/1.34;
    function at(x,y,z){return b.p(centre+x/width,d-z,base+y*s)}
    const shoulder=pose+3/4096;
    for(const sign of [-1,1]){
      const elbow=pose+(sign<0?4:5)/4096,hand=elbow+2/4096;
      const x=sign*.142,e=sign*.213;
      const h=sign*(style===3?.298:style===0?.078:.138);
      // Ribbons run from the sleeve to the elbow, then to the gripping
      // hand. All touching vertices use identical rotation anchors.
      m.quad(at(e-.039,.83-.048*sign,.123),at(e+.039,.83+.048*sign,.123),
        at(x+.054,1+.051*sign,.066),at(x-.054,1-.051*sign,.066),
        shirt,white,[elbow,elbow,shoulder,shoulder],null,style!==3);
      m.quad(at(e-.039,.82,.13),at(e+.039,.82,.13),at(h+.033,1.05,.19),at(h-.033,1.05,.19),
        skin,white,[elbow,elbow,hand,hand],null,style!==3);
      m.quad(at(h-.043,1.013,.198),at(h+.043,1.013,.198),at(h+.041,1.101,.198),at(h-.041,1.101,.198),
        skin,white,hand,null,true);
    }
    if(style===3){
      const uv=scarf(art),mid=(uv[0]+uv[2])*.5;
      for(const side of [-1,1]){
        const a=side<0?-.432:0,z=side<0?0:.432;
        const left=pose+(a?6:8)/4096,right=pose+(z?7:8)/4096;
        m.quad(at(a,a?.982:.934,.216),at(z,z?.982:.934,.216),
          at(z,z?1.145:1.093,.216),at(a,a?1.145:1.093,.216),
          0xffffff,[a?uv[0]:mid,uv[1],z?uv[2]:mid,uv[3]],[left,right,right,left]);
      }
    }
  }
  function crowd(m,b,rand,upper,kits){
    const {p,width,i,swell,side,turn}=b;
    const rows=upper?15:10,depth=upper?.83:.78,base=upper?8.54:.4;
    const floor=(u,r)=>(upper?9.73:1.38)+r*(upper?.526:.434)+(upper?swell(u)*r*.122:0);
    const hue=(side==='right'||side==='left')?.93:1;
    const tunnel=(i+(upper?2:1))%4===0&&!turn;
    const back=base+rows*depth;
    const row=(t,r)=>p(t,base+depth*r,floor(t,r));
    // Seats and the concrete walkways continue under the standing fans.
    const parts=turn?3:1;
    for(let j=0;j<parts;j++){
      const a=j/parts,z=(j+1)/parts;
      m.quad(row(a,0),row(z,0),row(z,rows),row(a,rows),0x7494ac,seat);
      const h=t=>floor(t,rows)+(upper?2.5:.965);
      m.quad(row(a,rows),row(z,rows),p(z,back,h(z)),p(a,back,h(a)),0x18345d,grille);
    }
    const walk=d=>(turn?.97:1.04)/width(d);
    const low=walk(base),high=walk(back);
    m.quad(p(.003,base, floor(0,0)+.018),p(low,base,floor(low,0)+.018),
      p(high,back,floor(high,rows)+.018),p(.003,back,floor(0,rows)+.018),upper?0x9bacc0:0xe5e8ee,stair);
    const bar=(t,r)=>p(t,base+depth*r,floor(t,r)+.68);
    m.beam(bar(.01,0),bar(.01,rows),.035,0x9eacbf);
    for(let r=0;r<=rows;r+=5)m.beam(row(.01,r),bar(.01,r),.035,0x9eacbf);
    if(tunnel){
      const d=base+depth*2.2,h=floor(.5,0);
      m.quad(p(.325,d,h),p(.675,d,h),p(.675,d,h+2.57),p(.325,d,h+2.57),0xffffff,gate);
      for(const t of [.322,.678]){
        m.quad(p(t,base,h),p(t,d,h+.9),p(t,d,h+2.65),p(t,base,h+.95),0x667d93);
        m.beam(p(t,base,h+.98),p(t,d,h+2.67),.056,0xe4ad39);
      }
      m.quad(p(.32,d,h+2.58),p(.68,d,h+2.58),p(.68,d+1,h+2.7),p(.32,d+1,h+2.7),0x8e9cad);
    }
    for(let r=0;r<rows;r++){
      const d=base+depth*(r+.48),a=walk(d)+.006,z=.989;
      const count=Math.max(3,Math.floor(width(d)*(z-a)/.536)),stride=(z-a)/count;
      const strip=()=>b.away?4:1+Math.floor(rand()*3);
      const rowId=r<2&&!upper?(b.away?5:0):strip();
      const offset=rowId===0||rowId===5?24+Math.floor(rand()*(24-count)):Math.floor(rand()*(48-count));
      const shade=hue*(upper?.92-.014*r:1.015-.011*r);
      const tint=[shade*.98,Math.min(1,shade),Math.min(1,shade*1.04)];
      const ht=1.30+(rand()-.5)*.095;
      function at(t,h){return p(t,d,floor(t,r)+h)}
      const detailed=!upper&&r===0;
      const moving=!upper&&(b.end?[0,1,3,5,8]:[0,4]).includes(r);
      const spacing=b.end?3:5,first=Math.floor(rand()*spacing);
      const outline=upper?r===0||r===7||r===14:b.end||r<=3||r%2===0;
      for(let j=0;j<count;){
        const active=moving&&j%spacing===first;
        let slice=detailed||active?1:Math.min(count-j,turn?3:outline?5:7);
        if(moving&&!active)slice=Math.min(slice,(spacing+first-j%spacing)%spacing);
        if(tunnel&&r<4){
          const x=a+j*stride;
          if(x<.319)slice=Math.min(slice,Math.max(1,Math.floor((.319-x)/stride)));
          else if(x<.678){j++;continue}
        }
        const start=a+stride*j,end=start+slice*stride;
        const cell=active?Math.floor(rand()*24):offset+j;
        const band=active?(b.away?5:0):detailed||rand()<.36?rowId:strip();
        const uvx=16.5+42*cell,uvy=90*band;
        j+=slice;
        if(detailed||active){
          const top=ht+rand()*.09,lean=(rand()-.5)*.11;
          const points=profile.map(([u,v])=>{
            const t=start+u*stride;
            return p(t,d+(1-v)*lean,floor(t,r)+(1-v)*top);
          });
          let pose;
          if(active){
            const style=Math.floor(rand()*4),phase=Math.floor(rand()*32);
            pose=1.5+(16*(phase+32*style)+.5)/4096;
            const centre=(start+end)*.5;
            arms(m,b,centre,d,floor(centre,r),top,pose,style,kits[48*band+cell],
              (b.away?2:0)+Math.floor(rand()*2));
          }
          m.fan(points,tint,[uvx,uvy,41,88],.50+rand()*.46,pose);
        }else if(outline){
          m.rowFans((x,y)=>at(start+stride*x,y),tint,uvx,uvy,slice,ht,rand);
        }else{
          const rise=ht+(rand()-.5)*.09;
          const u=1.265+rand()*.185;
          m.quad(at(start,0),at(end,0),at(end,rise),at(start,rise),tint,
            box(uvx,uvy+1,42*slice-1,87),[1,1,u,u]);
        }
      }
    }
  }

  function cloth(m,b,u,d,y,width,height,art,pole){
    const {p}=b;
    const uv=art<8?flag(art):scarf(art-8),parts=pole?7:5,rows=pole?2:1,span=width/b.width(d);
    // All the folds use the same radial vector. Shared edges then move
    // together even on a curved bay when the vertex shader adds the wind.
    const n=unit(sub(p(u,d-1,0),p(u,d,0)));
    if(pole){
      const r=.025/b.width(d);
      m.quad(p(u-r,d,y-2.49),p(u+r,d,y-2.49),p(u+r,d,y+.06),p(u-r,d,y+.06),
        0xbecbdd,white,[2.9,2.9,2.96,2.96],n);
    }
    function at(t,v){
      const wave=Math.sin(t*9.7+art)*t;
      const h=pole?y+.12*wave-.14*t:y-.074*Math.sin(PI*t);
      const depth=d+(pole?.156*wave:-.035-.085*Math.sin(PI*t))-.038*v;
      return p(u+t*span,depth,h-v*height);
    }
    for(let j=0;j<parts;j++)for(let k=0;k<rows;k++){
      const a=j/parts,z=(j+1)/parts,x=uv[0],w=uv[2]-x;
      const lo=k/rows,hi=(k+1)/rows;
      const weights=pole?[2.25+.58*a,2.25+.58*z,2.25+.58*z,2.25+.58*a]:[2.15,2.15,2,2];
      const light=.95+.05*Math.sin(9.7*a+art);
      m.quad(at(a,hi),at(z,hi),at(z,lo),at(a,lo),[light,light,light],
        [x+a*w,uv[1]+lo*(uv[3]-uv[1]),x+z*w,uv[1]+hi*(uv[3]-uv[1])],weights,n);
    }
  }
  function architecture(m,b,rand){
    const {p,turn,i}=b;
    const tiles=turn?3:1;
    for(let j=0;j<tiles;j++){
      const a=j/tiles,z=(j+1)/tiles;
      function band(d,y,D,Y,col,uv,kind){
        m.quad(p(a,d,y),p(z,d,y),p(z,D,Y),p(a,D,Y),col,uv,kind);
      }
      // Front retaining wall. The first row stands on a platform behind
      // the metal kick plate, a mesh fence and a continuous tubular rail.
      band(.025,-.12,.025,1.32,0x213862);
      band(.02,.065,.02,.17,0x496080);
      band(.024,1.29,.23,1.43,0xc4cfda,concrete);
      band(.23,1.43,.4,1.43,0x91a9bd);
      band(.20,1.42,.20,1.76,0xa7d1ec,rail);
      m.beam(p(a,.2,1.92),p(z,.2,1.92),.044,0xc7d4df);
      m.beam(p(a,.2,1.38),p(a,.2,1.94),.052,0x7b99b5);
      // Set-back hospitality boxes between the two tiers.
      band(7.88,6.64,8.95,6.64,0xafbecd,concrete);
      band(8.95,6.62,8.95,8.91,0xcce0f4,suite);
      band(8.86,6.63,8.86,7.00,0x0b2645);
      band(7.76,6.48,7.76,6.71,0xbacada);
      band(8.97,8.91,7.52,8.76,0x425a75);
      band(7.52,8.76,7.52,9.59,0x112856);
      band(7.50,8.77,7.50,8.84,0x5ca98f);
      band(7.5,9.59,8.56,9.75,0xb3bbcc,concrete);
      band(7.5,9.48,7.5,9.60,0x5e86ba);
      m.beam(p(a,8.9,6.64),p(a,8.9,8.88),.116,0x7183a1);
      m.beam(p(a,8.17,9.66),p(a,8.17,10.41),.047,0xa6bac8);
      m.beam(p(a,8.17,10.38),p(z,8.17,10.38),.044,0xc1d3e1);
      if(turn||i%3!==1){
        const x=a+.018,w=z-.018;
        m.quad(p(x,7.47,8.88),p(w,7.47,8.88),p(w,7.47,9.43),p(x,7.47,9.43),
          0xaccaff,ad(turn?3:i%2?3:1),3);
      }
    }
    if(!turn){
      for(let t=.25;t<1;t+=.25)m.beam(p(t,.2,1.38),p(t,.2,1.94),.035,0xaac0d5);
    }
    const art=()=>b.away?4+Math.floor(rand()*2):[0,1,2,3,6,7][Math.floor(rand()*6)];
    if(b.end||rand()<.57)cloth(m,b,.11+.14*rand(),-.03,1.53,
      b.end?3.02+.97*rand():2.1+1.1*rand(),1.16,b.end&&i%2?8+(b.away?2:0)+(i>2?1:0):art(),false);
    if(rand()<.25)cloth(m,b,.64,-.04,1.57,1.93,1.09,art(),false);
    if(rand()<.31)cloth(m,b,.24+.34*rand(),7.31,9.61,2.8+1.43*rand(),1.3,art(),false);
    if(b.end&&i%2===0){
      cloth(m,b,.183+.182*rand(),3.19,5.66+.44*rand(),2.83+.51*rand(),1.71,b.away?4:i===2?2:7,true);
    }else if(rand()<.56||b.end){
      const t=.164+rand()*.49;
      cloth(m,b,t,3.79,5.73+rand()*.59,1.58+rand()*.58,1.04+rand()*.26,art(),true);
    }
    if(b.end&&i%2)cloth(m,b,.66,1.36,4.07+rand()*.22,1.21,.92,art(),true);
    if(rand()<.72)cloth(m,b,.18+rand()*.50,13.9,15.84+rand()*.62,2.0+rand()*.8,1.29,art(),true);
    if(rand()<.33)cloth(m,b,.21+rand()*.47,16.85,18.54+rand()*.54,1.86+rand()*.72,1.20,art(),true);
  }

  function steward(m,b,t,d,seed,media){
    const {p,width}=b,rand=random(seed);
    const coat=media?0x36798c:rand()<.58?0xd4ee41:0xff6b2c;
    const trousers=0x1f2a3b,skin=[0xde9863,0x9e5e40,0xe6b28a][Math.floor(rand()*3)];
    const h=.965+rand()*.07,span=width(d),body=(x,y,z)=>p(t+x/span,d+z,y*h);
    function band(y,r,z,Y,R,Z,color){
      const at=(a,v,w,D)=>body(w*Math.sin(a),v,-Math.cos(a)*D);
      for(let j=0;j<6;j++){
        const a=PI*(j-.5)/3,e=PI*(j+.5)/3;
        m.quad(at(a,y,r,z),at(e,y,r,z),at(e,Y,R,Z),at(a,Y,R,Z),color);
      }
    }
    for(const s of [-1,1]){
      const x=s*.15;
      m.beam(body(x,.052,-.05),body(x,.05,.096),.069,0x121622);
      m.beam(body(x,.06,0),body(s*.099,.91,0),.102,trousers);
      const elbow=body(s*.261,1.14,-.018);
      m.beam(body(s*.184,1.395,0),elbow,.066,trousers);
      m.beam(elbow,body(s*.168,media?1.37:.9,media?-.25:-.13),.058,trousers);
    }
    band(.796,.22,.156,.971,.219,.146,coat);
    band(.971,.219,.146,1.037,.218,.142,0xe3eaf0);
    band(1.037,.218,.142,1.25,.23,.134,coat);
    band(1.25,.23,.134,1.30,.237,.13,0xe6efec);
    band(1.30,.237,.13,1.456,.202,.12,coat);
    band(1.456,.202,.12,1.507,.088,.079,coat);
    band(1.508,.095,.09,1.711,.109,.121,skin);
    band(1.701,.131,.143,1.789,.088,.106,trousers);
    m.quad(body(-.096,1.783,-.095),body(.096,1.783,-.095),body(.096,1.783,.095),body(-.096,1.783,.095),trousers);
    m.quad(body(-.11,1.696,-.201),body(.101,1.696,-.201),body(.11,1.724,.047),body(-.11,1.724,.047),trousers);
    if(!media)return;
    const mount=body(.01,1.32,-.46);
    for(const [x,z] of [[-.36,-.31],[.36,-.31],[0,-.89]])m.beam(body(x,.013,z),mount,.035,0x394c65);
    m.beam(body(.05,1.493,-.31),body(.05,1.493,-.94),.192,0x253643);
    const lens=(x,y)=>body(.05+x,1.483+y,-.94);
    m.quad(lens(-.147,-.14),lens(.147,-.14),lens(.147,.14),lens(-.147,.14),0x0e192c);
    m.quad(lens(-.086,.148),lens(.086,.148),lens(.086,.18),lens(-.086,.18),0xf34a31);
  }
  function roof(m,b,lamps){
    const {p,swell,i,turn}=b;
    const lip=t=>3.04-1.32*swell(t);
    const top=(t,d)=>21.63+3.62*swell(t)+.106*d+.55*Math.sin((d-3)*.153);
    const edge=(t,v)=>p(t,lip(t),top(t,lip(t))+v);
    const node=(t,d,o)=>p(t,d,top(t,d)+o);
    const count=turn?3:2;
    for(let j=0;j<count;j++){
      const a=j/count,z=(j+1)/count;
      // The white leading edge hides the deep support chords of the roof.
      m.quad(edge(a,-.72),edge(z,-.72),edge(z,.19),edge(a,.19),0xe9ebdf);
      m.quad(edge(a,-1.03),edge(z,-1.03),edge(z,-.72),edge(a,-.72),0x0e3977);
      m.quad(edge(a,-1.12),edge(z,-1.12),edge(z,-1.03),edge(a,-1.03),0xb6dce0);
      for(let k=0;k<3;k++){
        const d=[0,9,16,23.7],u=d[k],v=d[k+1];
        const near=(t,y)=>k?node(t,u,y):edge(t,y);
        m.quad(node(a,v,0),node(z,v,0),near(z,0),near(a,0),k===0?0xebf1fa:0xbacddd,ceiling);
        m.quad(near(a,.19),near(z,.19),node(z,v,.19),node(a,v,.19),k===0?0xe1e5e6:k===1?0xcad2da:0x375998,shell);
      }
      m.quad(node(a,23.7,-.9),node(z,23.7,-.9),node(z,23.7,.2),node(a,23.7,.2),0x7586a1);
      const low=t=>p(t,21,17.29+1.84*swell(t));
      m.quad(low(a),low(z),node(z,21.1,-.56),node(a,21.1,-.56),0x6484a5,grille);
      // Double-bank floodlights face down towards the playing surface.
      if(!turn&&i%3!==2){
        const x=a+.051,w=z-.051;
        const lamp=(t,d,y)=>p(t,lip(t)+d,top(t,lip(t))+y);
        // Optical centres for the replay camera's floodlight glare.
        lamps.push(...lamp((x+w)*.5,.19,-1.71));
        m.quad(lamp(x,.58,-2.33),lamp(w,.58,-2.33),lamp(w,-.08,-1.06),lamp(x,-.08,-1.06),0x273b54);
        for(let k=0;k<2;k++){
          const l=x+.009+k*(w-x)*.5,r=x+(k+1)*(w-x)*.5-.009;
          m.quad(lamp(l,.49,-2.27),lamp(r,.49,-2.27),lamp(r,-.088,-1.14),lamp(l,-.088,-1.14),0xfffeed,light,3);
        }
      }
    }
    // One backbone and open lattice truss per bay.
    const t=0;
    m.beam(node(t,21,-6),node(t,21,.01),.27,0xadb9c7);
    m.beam(node(t,21,-5.3),node(t,16,-1.07),.18,0x94a6ba);
    m.beam(edge(t,-.95),node(t,21,-1.61),.126,0xd3d9da);
    m.beam(edge(t,-.12),node(t,21,-.15),.135,0xa9bdc7);
    for(let k=0;k<6;k++){
      const x=lip(t)+(21-lip(t))*k/6,y=lip(t)+(21-lip(t))*(k+1)/6;
      m.beam(node(t,x,k%2?-1.56:-.12),node(t,y,k%2?-.12:-1.56),.083,0x92a8bd);
    }
  }
  function create(){
    const kits=[],texture=atlas(kits),groups=[],lamps=[],sides=['far','right','left','near'];
    const apron=mesh('all');
    for(const side of sides)sections(side,b=>perimeter(apron,b));
    groups.push(apron.seal());
    for(let i=0;i<sides.length;i++){
      const m=mesh(sides[i]),rand=random(14521+i*1051);
      sections(sides[i],b=>{
        architecture(m,b,rand);
        crowd(m,b,rand,false,kits);
        crowd(m,b,rand,true,kits);
        roof(m,b,lamps);
        const j=b.i;
        if(!b.turn&&j%2===i%2){
          const media=(j===0||j===b.n-1)&&i!==3;
          steward(m,b,.19+.044*(j%5),media?-2.48:-1.61,46093+i*435+j*8129,media);
        }
        m.endBay();
      });
      groups.push(m.seal());
    }
    return {texture,groups,lamps:new Float32Array(lamps)};
  }
  return {create};
})();
