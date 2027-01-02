// PITCH NOTE. Articulated figures for the optional XI broadcast.
// Right-handed metres. +X goes to the right goal, +Y up, +Z to the near touchline.
// Interleaved world XYZ, unit normal XYZ and sRGB RGB, all float32. CCW triangles.
(()=>{
  'use strict';
  const motion=window.FootballerMotion,g=window.PitchScale;
  if(!motion?.digits||!motion.divePose||!g)return;
  const M=1.78/67,metre=g.unit,radius=g.ball/metre;
  const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
  const smooth=n=>{n=clamp(n);return n*n*(3-2*n)};
  const mix=(a,b,t)=>a+(b-a)*t;
  const {sin,cos,sqrt,abs,min,max,atan2,PI}=Math;
  function rgb(hex){
    const x=parseInt(hex==='#fff'?'ffffff':hex.slice(1),16);
    return [(x>>16)/255,(x>>8&255)/255,(x&255)/255];
  }
  const material=k=>({shirt:rgb(k.shirt[1]),shorts:rgb(k.shorts[1]),
    weave:rgb(k.shirt[1]).map(c=>mix(c,1,.125)),sock:rgb(k.sock[1]),
    trim:rgb(k.trim),ink:rgb(k.digits),cuff:rgb(k.cuff),striped:k.striped});
  const kits=motion.kits.map(material);
  const lemon=rgb('#fff024'),tangerine=rgb('#ff640d'),dismiss=rgb('#ff1932');
  let uniform;
  const skin=motion.skins.map(a=>rgb(a[1])),boot=motion.boots.map(a=>rgb(a[1]));
  const hair=motion.hairColors.map(a=>rgb(a[1])),highlight=motion.hairColors.map(a=>rgb(a[2]));
  const white=rgb('#fcfcff'),navy=rgb('#10213c'),sole=rgb('#14213a'),red=rgb('#ed2448');
  const eye=rgb('#271d23'),sclera=rgb('#c4b5aa'),lip=rgb('#6b3530'),palm=rgb('#a5cde6'),laces=rgb('#e1f0ff');
  // The same team and shirt keep the same original character in live
  // play and on a seek. Build the palette once, only at close range.
  const profiles=[];
  const tint=(a,b,w)=>[mix(a[0],b[0],w),mix(a[1],b[1],w),mix(a[2],b[2],w)];
  function profile(p,body){
    const key=2*body.num+(p.team===1?1:0);
    if(profiles[key])return profiles[key];
    const cut=body.cut,c=body.skin;
    const jaw=((11*key+2)%37-18)/18,high=((17*key+3)%31-15)/15;
    const part=((7*key+2)%23-11)/11,arch=((5*key+9)%19-9)/9;
    const chin=((23*key+3)%17-8)/8,crop=((13*key+2)%29-14)/14;
    const shade=(7*key+1)%5,beard=shade===3?.34:shade===1?.17:.04;
    const h=tint(hair[cut],crop>0?highlight[cut]:eye,abs(crop)*.35);
    const roots=tint(h,eye,.36),shadow=tint(c,eye,beard);
    return profiles[key]={jaw,high,part,arch,chin,crop,h,roots,shadow,
      hairTip:tint(h,highlight[cut],.31),fade:tint(roots,c,cut===1?.25+.17*arch:.06),
      brow:tint(roots,eye,.49),iris:tint(eye,sclera,.3),lips:tint(lip,c,.28),mouth:tint(eye,lip,.3),
      near:null,mid:null,tempo:3.24+.56*part,offset:1.47*(1+crop)};
  }
  const circles=[];
  for(const n of [4,5,6,7,8,9,10,12,14,16]){
    const ring=new Float64Array(2*n);
    for(let i=0;i<n;i++){ring[2*i]=sin(i*2*PI/n);ring[2*i+1]=cos(i*2*PI/n)}
    circles[n]=ring;
  }
  // The game's 5 × 9 jersey glyphs only use straight lines. Split each
  // path at its distinct Y levels once, keeping the cut corners and holes.
  // The resulting trapezoids render without a texture or extra draw call.
  const numerals=motion.digits.map(path=>{
    const tokens=path.match(/[MLHVZ]|[\d.]+/g),edges=[],levels=new Set(),spans=[];
    let i=0,x=0,y=0,sx=0,sy=0;
    while(i<tokens.length){
      const op=tokens[i++],x0=x,y0=y;
      if(op==='M'){sx=x=+tokens[i++];sy=y=+tokens[i++];continue}
      if(op==='Z'){x=sx;y=sy}
      else{
        if(op!=='V')x=+tokens[i++];
        if(op!=='H')y=+tokens[i++];
      }
      if(y0!==y){
        levels.add(y0);levels.add(y);
        edges.push({x:x0,y:y0,lo:min(y0,y),hi:max(y0,y),slope:(x-x0)/(y-y0)});
      }
    }
    const sorted=Array.from(levels).sort((a,b)=>a-b);
    const at=(edge,y)=>edge.x+edge.slope*(y-edge.y);
    for(let j=1;j<sorted.length;j++){
      const a=sorted[j-1],b=sorted[j],mid=(a+b)*.5;
      const strip=edges.filter(e=>e.lo<mid&&e.hi>mid).sort((u,v)=>at(u,mid)-at(v,mid));
      for(let i=0;i+1<strip.length;i+=2){
        const l=strip[i],r=strip[i+1];
        spans.push(at(l,a),at(r,a),at(r,b),at(l,b),a,b);
      }
    }
    return new Float64Array(spans);
  });
  const UP={x:0,y:1,z:0},X={x:1,y:0,z:0},Z={x:0,y:0,z:1};
  const empty={};
  let initialized=false;
  function create(){
    initialized=true;
    // Keep the buffers between frames and only grow when visible detail
    // requires it. The valid prefixes are vertexCount * 9 and indexCount.
    let vertices=new Float32Array(9*16384),indices=new Uint32Array(65536),nv=0,ni=0;
    const draw={vertices,indices,vertexCount:0,indexCount:0};
    const vectors=[],bases=[];
    let vp=0,bp=0;
    function v(x,y,z){
      let p=vectors[vp];
      if(!p)p=vectors[vp]={x:0,y:0,z:0};
      vp++;p.x=x;p.y=y;p.z=z;return p;
    }
    const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
    const sub=(a,b)=>v(a.x-b.x,a.y-b.y,a.z-b.z);
    const plus=(a,b,t=1)=>v(a.x+t*b.x,a.y+t*b.y,a.z+t*b.z);
    const scale=(a,t)=>v(a.x*t,a.y*t,a.z*t);
    const blend=(a,b,t)=>v(mix(a.x,b.x,t),mix(a.y,b.y,t),mix(a.z,b.z,t));
    const cross=(a,b)=>v(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);
    const len=a=>sqrt(dot(a,a));
    const unit=(a,fallback=UP)=>{const n=len(a);return n>1e-6?scale(a,1/n):fallback};
    const dir=a=>v(cos(a),0,sin(a));
    function frame(o,up,front){
      const u=unit(up),q=cross(front,u);
      const r=unit(dot(q,q)<1e-6?cross(abs(u.x)<.8?X:Z,u):q);
      let b=bases[bp];
      if(!b)b=bases[bp]={};
      bp++;b.o=o;b.u=u;b.r=r;b.f=cross(u,r);return b;
    }
    const at=(b,x,y,z)=>v(b.o.x+b.r.x*x+b.u.x*y+b.f.x*z,
      b.o.y+b.r.y*x+b.u.y*y+b.f.y*z,b.o.z+b.r.z*x+b.u.z*y+b.f.z*z);
    function vertex(x,y,z,nx,ny,nz,c,t){
      let i=nv*9;
      if(i>=vertices.length){
        const data=new Float32Array(vertices.length*2);data.set(vertices);vertices=data;
      }
      vertices[i++]=x;vertices[i++]=y;vertices[i++]=z;
      vertices[i++]=nx;vertices[i++]=ny;vertices[i++]=nz;
      vertices[i++]=min(1,c[0]*t);vertices[i++]=min(1,c[1]*t);vertices[i]=min(1,c[2]*t);
      return nv++;
    }
    function tri(a,b,c){
      if(ni+3>indices.length){
        const data=new Uint32Array(indices.length*2);data.set(indices);indices=data;
      }
      indices[ni++]=a;indices[ni++]=b;indices[ni++]=c;
    }
    // A reusable loft runs along the local U axis. Signed tilt gives
    // rounded joints and changes in muscle volume, even at the low LOD.
    let B,N,ring,previous,flat;
    function start(b,n,frontPanel=false){
      B=b;N=n;ring=circles[n];previous=-1;
      flat=frontPanel&&n>=8?1/ring[3]:1;
    }
    function row(y,width,depth,c,t=1,tilt=0,z=0,join=true,x=0){
      const {o,u,f,r}=B,base=nv;
      const cx=o.x+u.x*y+f.x*z+r.x*x,cy=o.y+u.y*y+f.y*z+r.y*x,cz=o.z+u.z*y+f.z*z+r.z*x;
      for(let i=0;i<N;i++){
        const a=ring[2*i],b=ring[2*i+1];
        const edge=flat>1&&abs(b)>.85&&abs(a)>.01?Math.sign(a)*.621:a;
        const right=edge*width,front=clamp(b*flat,-1,1)*depth;
        const nx=a*depth/width,k=1/sqrt(nx*nx+b*b+tilt*tilt);
        vertex(cx+r.x*right+f.x*front,cy+r.y*right+f.y*front,cz+r.z*right+f.z*front,
          (nx*r.x+b*f.x+tilt*u.x)*k,(nx*r.y+b*f.y+tilt*u.y)*k,(nx*r.z+b*f.z+tilt*u.z)*k,c,t);
      }
      if(previous>=0&&join)for(let i=0;i<N;i++){
        const j=(i+1)%N;
        tri(previous+i,base+i,previous+j);tri(base+i,base+j,previous+j);
      }
      previous=base;
    }
    function cap(y,sign,color,z=0,x=0){
      const p=at(B,x,y,z),n=B.u;
      const k=vertex(p.x,p.y,p.z,n.x*sign,n.y*sign,n.z*sign,color,sign>0?1:.74);
      for(let i=0;i<N;i++){
        const a=previous+i,b=previous+(i+1)%N;
        if(sign>0)tri(k,b,a);else tri(k,a,b);
      }
    }
    // The swept locks turn away from the face near the crown. Compute
    // their normals from neighbouring rings instead of a straight axis.
    function sweptNormals(count){
      const start=(previous-N*(count-1))*9;
      for(let j=0;j<count;j++)for(let i=0;i<N;i++){
        const p=start+9*(j*N+i),a=j?p-N*9:p,b=j+1<count?p+N*9:p;
        const c=i?p-9:p+(N-1)*9,d=i+1<N?p+9:p-(N-1)*9;
        const x=vertices[b]-vertices[a],y=vertices[b+1]-vertices[a+1],z=vertices[b+2]-vertices[a+2];
        const u=vertices[d]-vertices[c],f=vertices[d+1]-vertices[c+1],w=vertices[d+2]-vertices[c+2];
        const nx=y*w-z*f,ny=z*u-x*w,nz=x*f-y*u,t=sqrt(nx*nx+ny*ny+nz*nz);
        if(t>1e-8){
          vertices[p+3]=nx/t;vertices[p+4]=ny/t;vertices[p+5]=nz/t;
        }
      }
    }
    function panel(b,x0,y0,x1,y1,z,c,side=1){
      const n=b.f,i=nv;
      for(let j=0;j<4;j++){
        const p=at(b,j===0||j===3?x0:x1,j<2?y0:y1,z);
        vertex(p.x,p.y,p.z,n.x*side,n.y*side,n.z*side,c,1);
      }
      if((x1-x0)*side>0){tri(i,i+2,i+1);tri(i,i+3,i+2)}
      else{tri(i,i+1,i+2);tri(i,i+2,i+3)}
    }
    function patch(a,b,c,d,color,normal){
      const i=nv,n=unit(cross(sub(b,a),sub(c,a)));
      const sign=dot(n,normal)<0?-1:1;
      for(let j=0;j<4;j++){
        const p=j===0?a:j===1?b:j===2?c:d;
        vertex(p.x,p.y,p.z,n.x*sign,n.y*sign,n.z*sign,color,1);
      }
      if(sign>0){tri(i,i+1,i+2);tri(i,i+2,i+3)}
      else{tri(i,i+2,i+1);tri(i,i+3,i+2)}
    }
    // Follow the exact topology of the jersey for badges and coloured
    // yokes. Avoid flat rectangles floating on a rounded shoulder.
    function insert(lower,upper,first,last,color){
      for(let i=first;i<=last;i++){
        for(let k=0;k<2;k++){
          const j=((k?upper:lower)+(i+N)%N)*9;
          const x=vertices[j+3],y=vertices[j+4],z=vertices[j+5];
          vertex(vertices[j]+.001*x,vertices[j+1]+.001*y,vertices[j+2]+.001*z,x,y,z,color,1);
        }
        if(i>first){tri(nv-4,nv-3,nv-2);tri(nv-3,nv-1,nv-2)}
      }
    }
    function chevron(){
      for(let i=0;i<N;i++){
        const j=(previous+i)*9,s=.054*max(0,1-abs(ring[2*i])*1.17)*max(0,ring[2*i+1]);
        vertices[j]-=B.u.x*s;vertices[j+1]-=B.u.y*s;vertices[j+2]-=B.u.z*s;
      }
    }
    function digits(b,num,level,width,z,side,c){
      if(!Number.isInteger(num)||num<1||num>99)return;
      const two=num>=10,s=width/5,n=b.f;
      for(let digit=0;digit<(two?2:1);digit++){
        const id=two&&!digit?Math.floor(num/10)%10:num%10;
        const offset=two?(digit?.55:-5.55):-2.5;
        const sections=numerals[id];
        for(let i=0;i<sections.length;i+=6){
          const j=nv;
          for(let k=0;k<4;k++){
            const p=at(b,-side*(offset+sections[i+k])*s,level+(9-sections[i+4+(k>>1)])*s,z);
            vertex(p.x,p.y,p.z,n.x*side,n.y*side,n.z*side,c,1);
          }
          if(sections[i+1]-sections[i]>1e-5)tri(j,j+2,j+1);
          if(sections[i+2]-sections[i+3]>1e-5)tri(j,j+3,j+2);
        }
      }
    }
    // Analytic two-link joint. Project the bend direction onto the plane
    // normal to the line from root to target. Preserve some flex at full
    // extension to avoid a pole flip as a standing leg straightens.
    function solve(a,b,pole,L1,L2){
      const ray=sub(b,a),d=max(1e-5,len(ray)),n=scale(ray,1/d);
      const along=clamp(.5*(d+(L1*L1-L2*L2)/d),0,d);
      const q=L1*L1-along*along-.00024;
      const curve=sqrt(.00024+.5*(q+sqrt(q*q+7e-6)));
      const bend=unit(plus(pole,n,-dot(n,pole)),abs(n.y)<.8?UP:X);
      return plus(plus(a,n,along),bend,curve);
    }
    // Turn a planted knee or elbow around the line through its sockets.
    // Clamping only its height would shorten both bones as the body lands.
    function onTurf(a,b,joint,level){
      if(joint.y>=level)return joint;
      const n=unit(sub(b,a)),centre=plus(a,n,dot(sub(joint,a),n));
      const bend=sub(joint,centre),radius=len(bend);
      const up=unit(plus(UP,n,-n.y)),side=cross(n,up);
      const h=clamp((level-centre.y)/max(.0001,up.y*radius),-1,1);
      const k=(dot(bend,side)<0?-1:1)*sqrt(1-h*h);
      return plus(plus(centre,up,radius*h),side,radius*k);
    }
    const body={legs:[{},{}],arms:[{},{}]},local={depth:1,skew:0};
    const forecast={strike:{kind:'shoot'}};
    const releaseAngle=(a,b,w)=>w===1?b:a+atan2(sin(b-a),cos(b-a))*w;
    // Relax the neck when a player can no longer see the ball. Wrapping
    // +π onto −π behind the player must not snap the face to the other side.
    function glance(angle,limit,full){
      const a=atan2(sin(angle),cos(angle));
      return clamp(a,-limit,limit)*(full?1:1-smooth((abs(a)-2.27)/(PI-2.27)));
    }
    // Swing the pad around the ball while respecting the shoulder reach.
    // Clipping only the wrist would put a fully extended glove inside it.
    function aroundBall(shoulder,centre,normal,span,reach,align){
      const ray=sub(shoulder,centre),distance=max(.001,len(ray)),axis=scale(ray,1/distance);
      const needed=clamp((distance*distance+span*span-reach*reach)/(2*distance*span),-1,1);
      const portion=dot(axis,normal);
      if(!align&&needed<=portion)return normal;
      const tangent=unit(plus(normal,axis,-portion));
      return plus(scale(axis,needed),tangent,sqrt(1-needed*needed));
    }
    // Orient the pad from its elbow and the height of the ball. Keep
    // the fingers clear of the grass, including on a low skidding shot.
    function padNormal(shoulder,centre,normal,pole,saveSide,side,span){
      const wanted=plus(centre,normal,span);
      const joint=solve(shoulder,wanted,pole,.303,.37);
      const elbow=unit(sub(joint,centre));
      const bend=dot(elbow,normal);
      const limit=clamp(bend,.02,.74);
      if(limit!==bend){
        const outside=unit(cross(UP,elbow),saveSide);
        const bias=side*.6*smooth((abs(bend)-.63)/.3);
        const tangent=unit(plus(plus(normal,elbow,-bend),outside,bias),scale(saveSide,side));
        normal=plus(scale(elbow,limit),tangent,sqrt(1-limit*limit));
      }
      const minimum=clamp((.112-centre.y)/span,-1,1);
      if(normal.y<minimum){
        const level=unit(v(normal.x,0,normal.z),saveSide);
        normal=plus(scale(level,sqrt(1-minimum*minimum)),UP,minimum);
      }
      return aroundBall(shoulder,centre,normal,span,.671,false);
    }
    // First solve with the glove in line with the forearm, then rotate
    // the fingers onto the tangent without overextending the wrist.
    function saveWrist(arm,shoulder,hand,pole,front,sweep,wrap,reading){
      const ray=unit(sub(hand,shoulder));
      const armLine=solve(shoulder,hand,pole,.303,.37);
      const reachLine=unit(sub(hand,armLine));
      const n=arm.palm?unit(arm.palm):front;
      const finger=unit(plus(reachLine,n,-clamp(dot(reachLine,n),-.66,.66)),sweep);
      let line=unit(blend(reachLine,finger,reading?wrap*wrap:wrap));
      if(wrap)arm.palm=blend(front,n,wrap);
      const length=len(sub(hand,shoulder)),forward=dot(line,ray);
      const reach=clamp((length*length+.103**2-.589**2)/(.206*max(.01,length)),-1,1);
      if(forward<reach){
        const tangent=unit(plus(line,ray,-forward));
        line=plus(scale(ray,reach),tangent,sqrt(1-reach*reach));
      }
      const wrist=plus(hand,line,-.103);
      wrist.y=max(wrist.y,.047);
      return wrist;
    }
    // Reach for the crossing point on the shot line. A fixed radial
    // projection would swing the torso around the ball at a grazing save.
    function readShot(p,a){
      const x=a.x/metre,z=a.y/metre,h=a.z/metre;
      const vx=a.vx/metre,vz=a.vy/metre,rise=a.vz/metre;
      const speed=Math.hypot(vx,vz);
      if(!(speed>2)||!Number.isFinite(p.reach))return;
      const along=-(x*vx+z*vz)/speed,wide=abs(x*vz-z*vx)/speed;
      if(along>speed*.31+1.8)return;
      // Estimate the current extension, then refine the arrival using
      // the ball height on the low and high reaches of the hands.
      const dive=p.dive||0,top=p.reach/metre+radius;
      const lead=smooth((along-.24)/(speed*.148));
      const line=z+vz*clamp(-x/(vx||1),0,.32);
      const stretch=.58*mix(dive,smooth(abs(line)/1.18),lead);
      let t=max(0,(along-.5)/speed),y=h,reach=top;
      for(let i=0;i<3;i++){
        y=max(0,h+t*(rise-4.905*t))+radius;
        const low=clamp((y-1.08)/(.27+radius)),high=clamp((y-1.76)/(.32+radius));
        reach=max((top+stretch)*sqrt(1-low*low),(.84+radius+stretch)*sqrt(1-high*high));
        const span=reach*reach-wide*wide;
        const front=sqrt(.5*(span+sqrt(span*span+.017)));
        t=max(0,mix(t,(along-front)/speed,i===2?1:.75));
      }
      const off=smooth((along+2)/(3.08-1.04*dive));
      const attack=smooth(1-t/.323)*smooth((reach+.84-wide)/.594)*smooth((2.71-y)/.48);
      const weight=max(dive*.8,attack*off);
      if(!weight)return;
      // Carry a fingertip reach through a grazing shot on the goal line.
      const skim=smooth((.71-along)/.81)*smooth((weight-.75)/.235);
      const slide=min((along-.16)/speed,t)+.13*skim/speed;
      const tx=x+vx*slide,tz=z+vz*slide;
      const limit=min(1,1.76/(Math.hypot(tx,tz)||1));
      return {x:tx*limit*metre,y:tz*limit*metre,z:max(0,h+t*(rise-4.905*t))*metre,
        reading:true,weight};
    }
    function posePlayer(p,t,contact,pose,ground){
      const gk=!!p.gk,team=p.team===1?1:0,home=team?-1:1;
      const official=pose.official;
      const num=p.num||0,id=official?.seed??(num+team*19),style=(id%5-2)*.5;
      const heightScale=1+style*.024+(gk?.021:0);
      const bulk=1+.032*((id*7%5)-2)+(gk?.025:0);
      const root=v((p.x-500)/metre,0,(p.y-g.mid)/metre);
      // Preserve releases, receipts, tackles, keeper poses and reactions.
      // Carry the last stride across the goal line before blending into
      // the separate, seekable celebration choreography.
      const carry=pose.goalAge==null?1:1-smooth((pose.goalAge-.024)/.276);
      // Use the same tracked stride underneath the action and the run-out.
      const plant=ground||p.plantWeight===1&&!gk&&!p.kick&&!p.tackle&&!(p.recover>0)&&!p.throwIn&&!p.throwTime&&!contact&&
        (pose.goalAge!=null?carry>0:!pose.reaction)&&!pose.gloves&&!pose.windup&&pose.receive==null&&!p.trap;
      const speed=clamp(plant?mix(p.speed||0,p.plantSpeed,carry):p.speed||0);
      const phase=plant?releaseAngle(p.step||0,p.plantPhase,carry):p.step||0,trap=ground?0:clamp(pose.trap??p.trap??0);
      const ball=contact||pose.ball;
      const ballX=ball?(ball.x-p.x)/g.bodyScale:0;
      const height=ball?((ball.z||0)+g.ball)/g.bodyScale:0;
      const ballY=ball?(ball.y-p.y)/g.bodyScale-height:0;
      const ballWorld=ball?v(root.x+M*ballX,M*height,root.z+M*(ballY+height)):null;
      const baseHeading=gk?atan2((pose.shade||0)*.46*smooth((pose.dive||0)/.55),home):
        atan2(p.dy||0,p.dx||(!p.dy?home:0));
      const watch=pose.watch??(ball?atan2(ballY+height,ballX):baseHeading);
      const toss=p.throwIn||p.throwTime>0,release=toss&&!p.throwIn?clamp(1-p.throwTime/.4):0;
      const overhead=toss?1-smooth(release):0;
      const kick=contact||toss||ground?0:clamp(p.kick||0),load=ground?0:clamp(pose.load||0)*(1-kick);
      const prep=!ground&&!gk&&!kick&&pose.windup;
      const mark=plant?p.plantMark*carry:!gk&&!ball&&!p.tackle&&!(p.recover>0)&&!pose.reaction&&pose.receive==null&&pose.marking!=null?
        smooth(1-kick/.45)*smooth((25-pose.marking)/14)*(1-smooth((speed-.37)/.41)):0;
      const heading=plant?releaseAngle(baseHeading,p.plantHeading,carry):prep?motion.markHeading(baseHeading,prep.heading,smooth(load/.8),prep.side):
        mark?motion.markHeading(baseHeading,watch,mark,id%2?1:-1):baseHeading;
      const f=dir(heading),dx=f.x,dy=f.z,axes=frame(root,UP,f);
      const action=kick&&p.strike?motion.strikePose(p,kick,true,dx,dy):null;
      const weight=action?.weight??kick,sideKick=action?.side||prep?.side||1;
      // A charged shot has a known lane and ball position before release.
      // Recover the striking boot from its backswing over the charge, with
      // a little space left between the instep and the ball until impact.
      const anticipate=prep&&ballWorld?smooth((load-.39)/.49):0;
      let setup;
      if(anticipate){
        forecast.x=p.x;forecast.y=p.y;
        const a=forecast.strike;
        a.power=load;a.x=ballX*M;a.y=(ballY+height)*M;a.height=height*M-radius;a.side=sideKick;
        setup=motion.strikePose(forecast,1,true,dx,dy);
      }
      const headingIn=setup?.header?anticipate:0;
      const wind=load*(1-anticipate*.71);
      const nod=action?.header?weight:0;
      const swing=action?(weight-nod)*(.68+.32*action.arc)*action.drive:sin(PI*kick*.67);
      const tackle=ground?0:sin(PI*clamp((p.tackle||0)/.34))**2;
      const recover=ground?0:sin(PI*clamp((p.recover||0)/(p.recoverSpan||.38)))**2;
      const reaction=smooth(pose.reaction||0),win=pose.outcome>0?reaction:0;
      const bow=pose.outcome<0?reaction*(.77+.11*(num%3)):0;
      const age=pose.goalAge||0,hero=pose.hero,flight=hero?clamp((age-.57)/.46):0;
      const leap=4*flight*(1-flight);
      const dip=hero?sin(PI*clamp(age<.8?(age-.34)/.23:(age-1.03)/.27))**2:0;
      const meet=gk||ground?0:max(trap,smooth(pose.receive||0)*(1-.65*speed));
      const stance=gk?(.32+.68*(pose.ready||0))*(1-reaction):load*.36+.3*meet;
      local.ball=ball;local.watch=watch;local.receive=pose.receive;local.dive=pose.dive;local.landing=pose.landing;
      const intake=!ground&&!gk&&!contact&&!kick&&!toss&&!p.tackle&&(!prep||load<.36)&&
        (ball&&(trap||speed<.22)||pose.receive>.52)?
        motion.firstTouch(p,local,dx,dy,ballX,ballY,height,g.ball/g.bodyScale,trap,speed):null;
      if(prep&&intake){
        const hold=1-smooth(load/.36);
        intake.extend*=hold;intake.shiftF*=hold;intake.shiftS*=hold;intake.dip*=hold;
      }
      const gloves=gk&&!p.feetOnly&&(pose.delivery&&readShot(p,pose.delivery)||pose.gloves);
      const dive=gloves?(gloves.reading||gloves.age!=null?gloves.weight:max(pose.dive||0,gloves.weight)):
        gk&&ball&&!p.feetOnly?(contact?clamp((.48-(p.saveAge||0))/.26):clamp(pose.dive||0)):0;
      const strideSpeed=!ground&&pose.receive!=null?.18:.29-.11*meet-.17*mark;
      const run=(contact?0:smooth(speed/strideSpeed))*(1-stance*.49)*(1-weight)*(1-overhead)*(1-tackle)*(1-leap);
      const vx=p.vx||0,vy=p.vy||0,vn=sqrt(vx*vx+vy*vy);
      const along=vn?(dx*vx+dy*vy)/vn:1,across=vn?(dx*vy-dy*vx)/vn:0;
      const turn=across*run,brake=run*(1-along)*.5*(1-.74*mark);
      const quick=min(1,mark*1.65)*smooth((.95-along)/.7);
      const gait=gk||toss||!ground&&(p.recover>0||p.tackle>0||pose.receive!=null)?0:
        run*(1-mark)*(1-meet)*(1-load)*(1-reaction)*smooth(1-kick/.34);
      const sprint=gait*smooth((speed-.45)/.49),jog=gait-sprint;
      const ax=p.ax||0,ay=p.ay||0,thrust=vn?(vx*ax+vy*ay)/vn:0;
      const drive=gait*clamp(thrust/8.5),stop=gait*clamp(-thrust/11);
      const pitch=gait*clamp((dx*ax+dy*ay)/9,-1,1),bank=gait*clamp((dx*ay-dy*ax)/9,-1,1);
      const shufflePhase=plant?phase:2*phase;
      const support=gait*sin(phase-.66),settleStep=gait*cos(phase+.16);
      const stride=sin(phase+.24)*run*(.36+.64*speed)*along*(1-.77*quick);
      // The replay camera starts its own clock. An idle shoulder sway must
      // stay in phase with the recorded stride as the action fades out.
      const rhythm=t&&(plant||gk)?(pose.motionTime??t):t;
      const breath=t?.0093*sin(rhythm*3+num)*(1-dive)*(1-weight):0;
      const rest=(1-clamp(run+weight+swing+load+trap+dive+overhead+tackle+recover))*sin(.84*rhythm+num*1.76+team);
      const bounce=run*(.8+.65*speed)*((1-quick)*cos(2*phase-1.47)+quick*.56*cos(2*shufflePhase-1.47));
      const rise=nod*(action?.rise||0)*M,air=nod*smooth((rise/M-5)/9);
      const jump=max(0,rise)+.26*leap;
      const hipF=(intake?.shiftF||action?.shiftF||setup&&setup.shiftF*anticipate||0)*M;
      const hipS=(1.4*rest-.8*stride-turn*1.6-sideKick*2.6*(swing+.37*anticipate)+mark*turn*3.2+
        .95*quick*run*sin(shufflePhase)+1.65*support+1.45*bank+(intake?.shiftS||action?.shiftS||setup&&setup.shiftS*anticipate||0))*M;
      const hipY=.906*heightScale+rise+.26*leap+M*(bounce*(1-.29*jog-.33*stop)+.4*rest-
        5.2*stance-1.52*run-1.9*load-10.7*tackle-1.7*drive-4.3*stop-1.8*bank*bank-4.4*dip-
        2.1*turn*turn-3.4*bow-2.6*brake-3*recover-(action?weight*(2.5+action.dip):setup?anticipate*setup.dip:0)-2*nod-
        3.5*mark-(intake?.dip||0)-(pose.goalAge!=null&&gk?bow*5:0));
      const lean=M*(1.8+rest*1.1+run*(1.8+(3.3+.73*style)*speed)+3*stance+4.5*wind+
        (action?action.lean*weight:-5*swing)+6.3*pitch+1.5*drive-1.95*jog+.35*sprint-.6*support*support+
        3.4*dip-1.9*leap+overhead*(15*smooth(release/.5)-5)+6.4*tackle+12*bow-3*win-
        6*brake+7*recover+mark*(3.1-1.6*run));
      const leanSide=M*(-sideKick*1.8*swing+sideKick*wind-turn*(4.8-6.6*mark)+5.4*bank-.76*support-.42*settleStep);
      const view=watch-heading,opening=sin(view)*meet;
      const yaw=heading+dx*(.35+.18*rest-.22*run)*(1-overhead)*(1-.76*mark)+.34*stride-.36*wind+.264*anticipate*sideKick-
        .26*tackle+.53*sideKick*swing+.18*turn+.54*opening+stride*(.08*sprint+.14*drive-.12*jog);
      const pelvis=heading+dx*.28*(1-run)-stride*(.24+.08*sprint+.07*drive)+.3*wind-.209*anticipate*sideKick-.35*sideKick*swing+
        .56*turn+.24*opening+.24*tackle;
      const sockets=frame(root,UP,dir(pelvis));
      let hip=at(axes,hipS,hipY,hipF);
      const spineLength=.566*heightScale+breath;
      let spine=unit(sub(at(axes,leanSide,.571-.33*abs(lean),lean),root));
      let neck=plus(hip,spine,spineLength);
      let gaze=heading+glance(view,1.13,gk||official)*(ball||toss?0:gk?.46:.82-.38*speed);
      if(pose.goalLook!=null){
        const a=pose.goalLook-heading;
        gaze=mix(gaze,heading+glance(a,1.18,gk||official),reaction);
      }
      if(action?.header){
        const strike=action.header;
        const approach=atan2(dx*strike.y-dy*strike.x,dx*strike.x+dy*strike.y);
        gaze=heading+clamp(approach,-1,1)*nod*(1-action.arc);
        const centre=v(root.x+strike.x*M,p.strike.height+radius,root.z+strike.y*M);
        const toward=unit(v(strike.x,0,strike.y),f);
        const target=plus(plus(centre,toward,-.247),UP,-.037);
        const contactNeck=plus(plus(target,UP,-.166),dir(gaze),-.04);
        const tip=plus(contactNeck,f,.12*action.arc);
        hip=blend(hip,plus(tip,spine,-spineLength),nod*.46);
        neck=blend(neck,tip,nod);
        spine=unit(sub(neck,hip));hip=plus(neck,spine,-spineLength);
      }
      let save,saveTarget,sweep,saveSide,launch=0;
      const parry=gloves&&!gloves.upright&&!gloves.hold&&p.parry;
      const read=pose.delivery;
      const visible=ballWorld||read&&v(root.x+read.x/metre,radius+read.z/metre,root.z+read.y/metre);
      const supportPose=dive&&gloves?.age>0&&!gloves.hold&&!gloves.upright?motion.bracePose(p.parry||gloves,gloves,home):null;
      const follow=parry? .218*smooth(abs(parry.y)/metre)*(1-smooth((parry.age-.2)/.29)):0;
      const supportPoint=q=>v(root.x+q.x*M+follow*sweep.x,q.z*M,root.z+q.y*M+follow*sweep.z);
      if(parry&&supportPose){
        const high=smooth((parry.z/metre-.41)/1.35);
        supportPose.weight=smooth((parry.age-.025)/(.212+.079*high))*
          (1-smooth((parry.age-.39)/.16))*(1-(gloves.follow||0));
      }
      if(dive){
        // A missed shot goes past the keeper. Keep the original dive
        // instead of dragging the hips after the departing ball.
        const a=gloves||contact&&{x:ball.x-p.x,y:ball.y-p.y,z:ball.z||0,age:p.saveAge||0,hold:true};
        if(a?.reading)local.dive=0;
        save=a?motion.glovePose(parry?{...a,age:0}:a,local,home,ballX,ballY,height,p):
          motion.divePose(ballX,ballY,height,p,home,local);
        sweep=unit(v(save.ux,0,save.uy),f);
        saveSide=cross(sweep,UP);
        const footpoint=(pt,h)=>v(root.x+pt.x*M,h*M,root.z+(pt.y+h)*M);
        const waist=footpoint(save.hip,save.waist),collar=footpoint(save.neck,save.chest);
        let reach=unit(sub(collar,waist),spine);
        saveTarget=footpoint(save.target,save.hand);
        if(save.grip&&ballWorld)saveTarget=blend(saveTarget,ballWorld,save.grip);
        const gather=a?.hold&&!a.upright?1-smooth((a.age-.012)/.163):0;
        if(parry||a?.reading||gather){
          // Send the whole body across the goal. A high, wide save
          // inclines the spine before asking either arm to straighten.
          const h=saveTarget.y,d=Math.hypot(a.x,a.y)/metre;
          launch=smooth((abs(a.y)/metre-.48)/.84)*(a.hold?gather:1);
          const high=smooth((h-.14)/1.51);
          const up=.104+high*(.84-.297*launch);
          const level=.204+.718*high+.085*launch+.41*max(0,h-1.73);
          const forward=sqrt(1-up*up),above=h-level-spineLength*up;
          const slide=max(.02,d-spineLength*forward-sqrt(max(.08,.603**2-above*above)));
          waist.x=mix(waist.x,root.x+sweep.x*slide,launch);
          waist.z=mix(waist.z,root.z+sweep.z*slide,launch);
          waist.y=mix(waist.y,level,launch);
          reach=unit(blend(reach,plus(scale(sweep,forward),UP,up),launch));
          const tilt=smooth((h-.18)/1.31);
          saveSide=unit(blend(saveSide,v(saveSide.x*.14,sweep.z*home*tilt,home),a.hold?gather:1));
        }
        hip=blend(hip,waist,dive);
        spine=unit(blend(spine,reach,dive),UP);
        neck=plus(hip,spine,spineLength);
        const ballRay=sub(saveTarget,neck),range=len(ballRay);
        if(range>.785){
          const move=scale(ballRay,(range-.785)*dive/range);
          hip=plus(hip,move);neck=plus(neck,move);
        }
      }
      const lowSave=save&&!save.upright;
      // Push away from the pitch on the same beat as the 2D replay.
      // Keep the two-bone solves in world space to preserve limb lengths.
      if(supportPose){
        const a=supportPoint(supportPose.hip),b=supportPoint(supportPose.neck);
        hip=blend(hip,a,supportPose.weight);
        spine=unit(blend(spine,unit(sub(b,a)),supportPose.weight),UP);
        neck=plus(hip,spine,spineLength);
      }
      const chest=frame(hip,spine,plus(dir(pose.greeting?mix(yaw,heading-.14,pose.greeting.weight):yaw),UP,-dive*.91));
      if(dive){
        const clearance=max(0,.181-hip.y,.094+.213*bulk*abs(chest.r.y)+.091*abs(spine.y)-neck.y);
        hip.y+=clearance;neck.y+=clearance;
      }
      const thigh=.447*heightScale,shin=.428*heightScale;
      for(let i=0;i<2;i++){
        const side=i?1:-1,hitting=side===sideKick,leg=body.legs[i];
        if(plant){
          // Invert the boot transform about its front stud. Raising the
          // heel must leave that pitch coordinate untouched.
          const x=i?p.rightToeX:p.leftToeX,z=i?p.rightToeZ:p.leftToeZ;
          const tilt=-(i?p.rightRoll:p.leftRoll),angle=i?p.rightYaw:p.leftYaw;
          const lift=i?p.rightLift:p.leftLift;
          const a=.081*sin(tilt)+.183*cos(tilt);
          leg.ankle=v(root.x+x-a*cos(angle),lift+.081*cos(tilt)-.183*sin(tilt),root.z+z-a*sin(angle));
          leg.side=side;leg.tilt=tilt;leg.heading=angle;
          leg.socket=plus(scale(sockets.r,.088*side*bulk),UP,-.018*support*side);
          leg.arc=lift*(.48*jog+sprint);
          if(carry===1)continue;
        }
        const foot=motion.footfall(phase,side,speed,true);
        if(gait){
          const bias=clamp((side<0?p.leftPlant:p.rightPlant)||0,-.28,.28);
          const planted=1-smooth((foot.cycle-.56)/.42)+smooth((foot.cycle-1.58)/.42);
          foot.travel+=gait*planted*((.36+bias)/M-foot.lead);
        }
        if(quick){
          const short=motion.footfall(phase*2,side,speed,true,true);
          foot.travel=mix(foot.travel,short.travel,quick);
          foot.lift=mix(foot.lift,short.lift*.51,quick);
          foot.rock=mix(foot.rock,short.rock*.36,quick);
          foot.curl=mix(foot.curl,short.curl*.36,quick);
        }
        const hold=side===intake?.side?intake.extend:0;
        const shuffle=gk&&pose.shuffle;
        const roll=clamp(run*(foot.rock+foot.curl)*(shuffle?.23:1-.78*brake)*(1-hold));
        const arc=foot.curl**2*3*(.48*jog+sprint)*along*along;
        const stagger=(num%5-2)*.5;
        const width=5.5+stance*4.8*(1-anticipate)-(shuffle?.4:2.6)*run+.51*stagger*(1-run)+1.1*overhead+3.25*mark+4.65*quick*abs(turn);
        let forward=run*foot.travel*along+leap*(side>0?9:-7)+air*(hitting?1.1:-4.8)+side*abs(turn)*5+
          (hitting?-16*load+24*tackle:1.7*load-15*tackle);
        let lateral=side*width+turn*foot.travel+side*foot.curl*(4*stop+5*abs(bank))+side*arc*2.7;
        let lift=jump/M+leap*(side>0?11:3)+air*(hitting?4.7:.9)+run*foot.lift*(shuffle?.24:1-.62*brake)*
          (1-.25*jog+.19*sprint-.28*stop)+(hitting?load*12+tackle*1.3:0);
        let footAngle=heading+side*(.145-.094*run+.14*mark)+turn*.18;
        if(action&&!action.header){
          forward+=weight*(hitting?action.forward:action.plant);
          lateral+=weight*(hitting?action.across-side*width:action.brace);
          if(hitting){
            lift+=weight*action.lift;
            footAngle+=weight*side*(action.pass?.84:.14);
          }
        }else forward+=hitting?20*swing:-2*swing;
        if(prep)forward=mix(forward,hitting?-9:5,smooth(load/.8)*(1-.66*run));
        if(shuffle&&!action){
          forward=run*side*sin(phase)*4;
          lateral=side*width+clamp(foot.travel*.27,-5,5)*Math.sign(p.vy||1)*dx;
        }
        forward-=dx*side*(1-run)*(gk?6:4.5+1.4*stagger)*(action?1-weight:1-swing)*(1-load)*(1-anticipate)*(1-tackle)*(1-overhead);
        if(gait&&side<0&&phase>=0&&phase<PI*.5&&p.leftPlant!=null){
          const planted=(1-smooth((foot.cycle-.8)/.2))*gait/run;
          const distance=(foot.cycle*(.72+1.28*speed)-.36-p.leftPlant)/M;
          forward=mix(forward,dx*(4.5+1.4*stagger)-along*distance,planted);
          lateral=mix(lateral,-5.5-stagger*.51-.75*run-across*distance,planted);
        }
        forward-=overhead*(5.5+side*2.6);
        if(hold){
          forward=mix(forward,intake.forward,hold);
          lateral=mix(lateral,intake.across,hold);
          footAngle=mix(footAngle,heading+atan2(intake.toeS,intake.toeF),hold);
          lift=mix(lift,intake.lift,hold);
        }
        const rollAngle=roll*.84,rollF=.177*(1-cos(rollAngle))+.068*sin(rollAngle);
        const rollH=.177*sin(rollAngle)-.068*(1-cos(rollAngle));
        let ankle=at(axes,lateral*M,.081+M*lift+rollH,forward*M+rollF);
        let tilt=-rollAngle;
        if(action&&!action.header&&hitting){
          // Pin the instep just behind a frozen release. The live ball
          // may have been deflected while the follow-through is playing.
          const a=p.strike;
          const impact=v(root.x+(a.x||0),(a.height||0)+.081,root.z+(a.y||0));
          const toe=plus(impact,f,-radius);
          const heel=plus(toe,dir(footAngle),-.171);
          if(action.arc<1){
            const end=motion.strikePose(p,.66,true,dx,dy);
            const peak=at(axes,end.across*M,.081+end.lift*M,end.forward*M);
            ankle=blend(heel,peak,action.arc);
            const wrap=sin(action.arc*PI)*smooth((a.height-.15)/.71);
            ankle=plus(ankle,axes.r,side*.316*wrap);
          }
          tilt+=action.arc*weight*(action.pass?.05:.26);
        }else if(anticipate){
          if(headingIn){
            const ready=at(axes,side*M*width,.081+.54*M*max(0,setup.rise),0);
            ankle=blend(ankle,ready,headingIn);
          }else if(hitting){
            footAngle+=anticipate*side*.14;
            const near=plus(plus(ballWorld,f,-radius-.153),dir(footAngle),-.171);
            near.y+=.028;ankle=blend(ankle,near,anticipate);
          }
        }else if(contact&&!gk&&side===1&&ballWorld){
          const edge=plus(ballWorld,unit(sub(ballWorld,hip),f),-radius);
          ankle=plus(edge,dir(footAngle),-.166);
        }else if(ballWorld&&!gk&&!toss&&!prep&&!intake&&!action){
          const touch=clamp((side*sin(phase)-.68)*3)*run*clamp((.98-len(sub(ballWorld,root)))/.24);
          if(touch&&height<20){
            const heel=plus(ballWorld,dir(footAngle),-.278);
            heel.y=max(.081,heel.y-.027);ankle=blend(ankle,heel,touch);
          }
        }
        if(save){
          const back=side*home<0,wide=save.high||0;
          const flat=plus(plus(hip,sweep,back?-.74:-.54),axes.r,side*.135);
          flat.y=.101+(back?.055:.157)*(1-(save.land||0));
          const high=at(axes,.132*side,.081+(save.jump||0)*M*(back?1.2:1),back?-.095:.056);
          if(save.upright){
            // Raise one knee for balance and trail the other boot.
            // The feet return to the grass together before the crouch.
            const push=clamp(gloves.lift/.32);
            high.y+=push*(back?.005:.182);
            high.x+=dx*push*(back?-.163:.122);
            high.z+=dy*push*(back?-.163:.122);
            tilt+=dive*push*(back?-.42:.07);
          }
          ankle=blend(ankle,blend(flat,high,wide),dive);
          tilt-=.57*dive*(1-wide);
          if(launch){
            // Trail the outside leg. Bend the other knee before landing.
            const trail=side*home*sweep.z<0;
            const weight=dive*launch;
            const target=plus(plus(hip,sweep,trail?-.67:-.5),cross(sweep,UP),side*.128);
            target.y=.215+max(0,hip.y-.53)*.65+(trail?-.04:.063);
            ankle=blend(ankle,target,weight);
            tilt=mix(tilt,trail?-.87:-.56,weight);
          }
        }
        if(supportPose){
          const leg=supportPose.legs[i];
          const target=supportPoint(leg.ankle),point=-.085-.15*leg.lift;
          if(side*home*(parry?.y||0)<0)target.y=.081*cos(point)-.183*sin(point);
          ankle=blend(ankle,target,supportPose.weight);
          tilt=mix(tilt,point,supportPose.weight);
        }
        if(plant){
          const d=len(sub(ankle,leg.ankle));
          ankle=blend(ankle,leg.ankle,carry);
          ankle.y+=min(.26,d)*carry*(1-carry);
          tilt=mix(tilt,leg.tilt,carry);
          footAngle=releaseAngle(footAngle,leg.heading,carry);
        }
        ankle.y=max(.076,ankle.y);
        leg.side=side;leg.ankle=ankle;leg.tilt=tilt;leg.heading=footAngle;
        leg.socket=plus(scale(sockets.r,.088*side*bulk),UP,-.018*support*side);
        leg.arc=arc;
      }
      // The standing boot is fixed on the pitch. Let the pelvis settle
      // before asking either thigh to reach beyond its physical length.
      if(!dive&&!nod){
        let lower=0;
        for(let i=0;i<2;i++){
          const l=body.legs[i],d=sub(plus(hip,l.socket),l.ankle);
          const limit=(thigh+shin)*1.022;
          lower=max(lower,d.y-sqrt(max(.15,limit*limit-d.x*d.x-d.z*d.z)));
        }
        lower=min(lower,.117);
        hip.y-=lower;neck.y-=lower;
      }
      if(dive){
        const toward=atan2(dot(axes.r,sweep),dot(f,sweep));
        gaze=mix(gaze,heading+clamp(toward,-1.14,1.14),dive);
      }
      const look=unit(plus(dir(gaze),UP,-dive*.68*(1-(save?.high||0))));
      const track=ball&&!gk&&!nod&&!toss?smooth((1.25-height*M)/.92)*.14:0;
      const headDrop=bow*.35+trap*.17+load*.08+nod*.19+track;
      let headAxis=unit(plus(blend(UP,spine,.38+.61*dive),look,headDrop));
      if(launch){
        const track=saveTarget.y-neck.y-.11;
        const up=unit(plus(UP,dir(gaze),-clamp(1.34*track,-.63,.38)));
        headAxis=unit(blend(headAxis,up,.82*launch*dive*(1-(supportPose?.weight||0))));
      }
      const skull=plus(plus(neck,headAxis,.163*heightScale),look,.033);
      const head=frame(skull,headAxis,look);
      for(let i=0;i<2;i++){
        const l=body.legs[i],side=l.side,hitting=side===sideKick;
        const ha=plus(hip,blend(l.socket,scale(chest.r,.083*side),dive));
        const limb=sub(l.ankle,ha),dist=len(limb);
        const reach=(thigh+shin)*1.067;
        if(dist>reach&&l.ankle.y>.17&&!action&&!intake&&!ground)
          l.ankle=plus(ha,limb,reach/dist);
        let pole=plus(f,axes.r,side*(.14+.22*stance+.26*mark+.23*tackle+.29*l.arc)+turn*.14);
        if(hitting&&(action&&!action.header||setup&&!setup.header)){
          const high=smooth((l.ankle.y-.34)/.54);
          pole=blend(pole,plus(plus(UP,f,.58),axes.r,side*.24),high);
        }
        if(dive){
          // Swing the bend vector from a standing leg onto the current
          // thigh–ankle axis. Direct interpolation through that axis
          // makes a diving knee flip as the keeper gets back up.
          const sweepAngle=clamp(atan2(dot(axes.r,sweep),dot(f,sweep)),-1.56,1.56);
          const idle=atan2(dot(axes.r,pole),dot(f,pole));
          const spread=dir(heading+mix(idle,sweepAngle+side*1.52,dive));
          const n=unit(limb);
          pole=plus(spread,sub(n,UP),-dot(n,spread)/max(.01,1-n.y));
          pole.y+=.34*dive;
          if(supportPose){
            const knee=supportPoint(supportPose.legs[i].knee);
            const under=unit(sub(knee,ha));
            pole=blend(pole,under,supportPose.weight);
          }
        }
        l.hip=ha;l.knee=solve(ha,l.ankle,pole,thigh,shin);
        if(supportPose)l.knee=onTurf(ha,l.ankle,l.knee,.074);
        l.knee.y=max(lowSave? .074:.067,l.knee.y);
        const aim=dir(l.heading);
        l.ankle.y=max(l.ankle.y,.081*cos(l.tilt)+(l.tilt<0?-.183:.073)*sin(l.tilt));
        const up=plus(scale(UP,cos(l.tilt)),aim,-sin(l.tilt));
        l.boot=frame(l.ankle,up,aim);
        l.toe=at(l.boot,0,-.045,.181);
        const arm=body.arms[i];
        arm.palm=null;
        const shoulder=at(chest,.191*side*bulk,spineLength-.066-.017*support*side-.024*side*bank,.002);
        const armStep=side*(-stride*(1-.23*jog+.17*sprint+.37*drive-.37*stop)+.29*quick*run*sin(shufflePhase+.64));
        const guard=gk?(.46+.54*(pose.ready||0))*(1-reaction):0;
        const balance=(hitting?tackle:load*(1-headingIn)+swing)+.48*meet+.64*recover+.55*(nod+headingIn)+.32*brake+
          air*(hitting?.22:.44)+mark*(.51+side*turn*.16+.08*side*sin(shufflePhase)*run)+.45*stop+.32*abs(bank)-.19*side*bank;
        const back=hitting?swing+load*(1-headingIn):tackle;
        const shoulderAngle=clamp(-.18+armStep*(.69+.05*style)-run*.11+side*.17*rest+.48*balance-.7*back,-1.11,1.13);
        const lag=side*settleStep*along*(.12+.17*sprint);
        const elbowAngle=shoulderAngle+.65+run*(.61+.19*speed-.46*quick)+armStep*.24+.08*rest+.12*balance+
          .16*sprint-.13*jog+.15*drive-.32*stop+lag;
        const upper=unit(sub(at(axes,side*(.17+guard*.46+balance*.54+abs(turn)*.27),
          -cos(shoulderAngle)+guard*.27+balance*.45,sin(shoulderAngle)+guard*.27),root));
        const lower=unit(sub(at(axes,side*(.10+guard*.18+balance*.4-armStep*.4),
          -cos(elbowAngle)+guard*.6,sin(elbowAngle)+guard*.39),root));
        let elbow=plus(shoulder,upper,.303*heightScale),wrist=plus(elbow,lower,.267*heightScale);
        let hand=plus(wrist,lower,gk?.104:.077);
        if(win){
          const pump=hero?smooth((age-.36)/.35)*(1-smooth((age-.85)/.32)):0;
          const signal=side===(id%2?1:-1);
          const angle=hero?(side<0?1.52+1.2*pump:1.38-.39*pump):
            pose.join?1.43+.16*sin(age*5.3+id)+(signal?.27:0):signal?2.24+.24*sin(age*5.3+id):.64;
          const fore=hero?(side<0?2.14+1.13*pump:1.69-.24*pump):
            pose.join?1.7+(signal?.54:.08):signal?2.9+.32*sin(age*5.3+id):1.18;
          elbow=blend(elbow,plus(plus(shoulder,chest.r,.305*side*sin(angle)),UP,-.305*cos(angle)),win);
          wrist=blend(wrist,plus(plus(elbow,chest.r,.274*side*sin(fore)),UP,-.274*cos(fore)),win);
          hand=plus(wrist,unit(sub(wrist,elbow)),.086);
        }else if(reaction&&!save){
          const target=pose.goalAge!=null&&id%3===1&&pose.outcome<0?
            plus(skull,head.r,side*.123):at(chest,.171*side,.034-.15*bow,.09);
          hand=blend(hand,target,reaction);
          if(side===1&&pose.greeting){
            const {weight,reach,height}=pose.greeting;
            hand=blend(hand,at(axes,0,height,reach),weight);
          }
          wrist=plus(hand,unit(sub(shoulder,hand)),.078);
          elbow=solve(shoulder,wrist,plus(scale(chest.r,side),chest.f,-.33),.303,.267);
        }else if(toss||save){
          const angle=2.44*smooth(release/.84);
          const target=toss?p.throwIn&&ballWorld?ballWorld:
            at(axes,0,(55+19*cos(angle))*M,.56*sin(angle)):saveTarget;
          const held=toss?1-smooth((release-.58)/.42):max(dive,save.grip||0);
          const brace=save&&side*home<0?(save.brace??(gloves||contact?0:
            (.25+.75*(save.land||0))*(1-(save.high||0)))):0;
          const offset=plus(target,toss?axes.r:saveSide,side*(radius+.021));
          const grip=plus(offset,unit(sub(shoulder,offset),UP),gk?.038:0);
          const reach=sub(grip,shoulder);
          const end=plus(shoulder,reach,min(1,(gk?.709:.662)/max(.001,len(reach))));
          hand=blend(hand,blend(end,plus(shoulder,UP,-.4),brace),held);
          let pole=plus(scale(chest.r,side),UP,toss?-.56:-.78);
          if(supportPose){
            const elbow=supportPoint(supportPose.arms[i].elbow);
            pole=blend(pole,unit(sub(elbow,shoulder)),supportPose.weight);
          }
          if(lowSave&&held<.4)pole=blend(upper,pole,smooth(held/.4));
          const contactTime=gloves?.age||0;
          const wrap=lowSave&&gloves?smooth((held-.52)/.43)*
            (gloves.hold?1:1-smooth((contactTime-.009)/.088)):0;
          if(wrap){
            // Keep the glove pad tangent to the ball. The original hit
            // and the rebounding centre can differ within a single step.
            const span=radius+.0465;
            let normal=unit(sub(grip,target),scale(saveSide,side));
            let centre=target;
            if(gloves.age!=null&&!gloves.hold&&ballWorld){
              const delta=sub(ballWorld,target),distance=len(delta);
              const follow=1-smooth((contactTime-.012)/.066);
              const axis=unit(delta);
              // The near pad gives with the ball while the far hand
              // stays behind its original point of contact.
              const lead=smooth(.5+side*(dot(saveSide,axis)*3+home*sweep.z*.51));
              centre=plus(target,delta,min(lead,.147/(distance||1))*follow);
              normal=unit(plus(normal,axis,-dot(axis,normal)*.44*follow*smooth(distance/.105)));
            }
            normal=padNormal(shoulder,centre,normal,pole,saveSide,side,span);
            const gripPoint=plus(centre,normal,span),ray=sub(gripPoint,shoulder);
            const pad=plus(shoulder,ray,min(1,.698/max(.001,len(ray))));
            hand=plus(hand,sub(pad,end),wrap*held);
            arm.palm=scale(normal,-1);
          }else if(gloves&&ballWorld&&dive>.9){
            // Keep the established overhead catch and punch reach.
            const gap=sub(hand,ballWorld),span=len(gap);
            if(span<radius+.022)hand=plus(ballWorld,unit(gap,scale(saveSide,side)),radius+.022);
          }
          if(supportPose){
            const target=supportPoint(supportPose.arms[i].fist);
            const reach=sub(target,shoulder);
            hand=blend(hand,plus(shoulder,reach,min(1,.685/max(.001,len(reach)))),supportPose.weight);
            const press=sin(PI*supportPose.weight)*smooth((.54-len(sub(hand,shoulder)))/.243);
            hand=plus(hand,sweep,.215*press);
          }
          if((parry||gloves?.reading)&&visible&&wrap){
            const delta=sub(hand,visible),distance=len(delta);
            if(distance<radius+.102){
              const n=unit(delta,scale(saveSide,side));
              const clear=radius+(parry? .046+.03*smooth(contactTime/.016):.081);
              if(distance<clear){
                const around=parry?n:aroundBall(shoulder,visible,n,clear,len(sub(hand,shoulder)),true);
                hand=plus(visible,around,clear);
              }
              if(parry)arm.palm=blend(arm.palm,scale(n,-1),smooth((radius+.102-distance)/.042));
            }
          }
          hand.y=max(hand.y,gk?.112:.068);
          wrist=lowSave&&gloves?saveWrist(arm,shoulder,hand,pole,chest.f,sweep,wrap,gloves.reading):
            plus(hand,unit(sub(shoulder,hand)),gk?.103:.078);
          elbow=solve(shoulder,wrist,pole,.303,.267);
          if(lowSave)elbow=onTurf(shoulder,wrist,elbow,.061);
          elbow.y=max(elbow.y,.061);
        }
        const gesture=official?.arms[i];
        if(gesture?.weight){
          const {x,y,h,weight}=gesture,aim=v(x,h,y),reach=unit(plus(aim,chest.r,.15*side));
          const upper=unit(blend(unit(sub(elbow,shoulder)),reach,weight));
          const lower=unit(blend(unit(sub(wrist,elbow)),aim,weight));
          elbow=plus(shoulder,upper,.303*heightScale);
          wrist=plus(elbow,lower,.267*heightScale);
          hand=plus(wrist,lower,.077);
        }
        arm.side=side;arm.shoulder=shoulder;arm.elbow=elbow;arm.wrist=wrist;arm.hand=hand;
      }
      body.root=root;body.hip=hip;body.neck=neck;body.head=head;body.chest=chest;
      body.stature=heightScale;
      body.pelvis=sockets;body.length=spineLength;body.bulk=bulk;body.gk=gk;body.num=num;
      if(official&&!uniform)uniform=material(window.MatchOfficials.kit);
      body.kit=official?uniform:kits[team+(gk?2:0)];body.skin=skin[(id*5+Math.floor(id/6))%skin.length];
      body.cut=motion.cuts[id%motion.cuts.length];body.boot=official?boot[0]:boot[(id+Math.floor(id/7))%boot.length];
      return body;
    }

    const aerialOps={v,frame,unit,plus,scale,sub,dot,dir,at,blend,solve,UP};
    let detail,sides,chestSides,look;
    // As the chest turns, creases rise on one side and fall on the
    // other. Keep the hem, badge and all number panels in place.
    function folds(b){
      const twist=dot(body.pelvis.f,b.r),lean=clamp(twist*1.56+look.part*.34,-1,1);
      for(let i=0;i<N;i++){
        const x=ring[2*i],z=ring[2*i+1],wave=x*z*2,edge=1.6*x*x-.64;
        const drop=.012*x*lean+.008*wave+.004*edge;
        for(let k=0;k<3;k++){
          const j=(previous+(k-2)*N+i)*9;
          const h=drop+(k-1)*(.004*edge-.003*wave);
          const d=(k===1?-.0036:.003)*(.69+.35*wave+.24*look.arch*x);
          vertices[j]+=b.u.x*h+vertices[j+3]*d;
          vertices[j+1]+=b.u.y*h+vertices[j+4]*d;
          vertices[j+2]+=b.u.z*h+vertices[j+5]*d;
        }
      }
    }
    function seam(strength){
      // Narrow tonal changes along the knit, leaving the decals clear.
      for(let i=0;i<N;i++){
        const x=ring[2*i],z=ring[2*i+1],j=(previous+i)*9;
        const light=1+strength*(.29+.37*x*z-1.21*x*x);
        vertices[j+6]=min(vertices[j+6]*light,1);
        vertices[j+7]=min(vertices[j+7]*light,1);
        vertices[j+8]=min(vertices[j+8]*light,1);
      }
    }
    function torso(){
      const b=body.chest,k=body.kit,L=body.length,q=body.bulk,cloth=k.shirt,shorts=k.shorts;
      const hem=k.striped?k.trim:k.cuff;
      const hips=frame(body.hip,b.u,body.pelvis.f);
      start(hips,chestSides);
      row(-.082,.123*q,.085*q,shorts,.66,-.7,-.008);cap(-.082,-1,shorts,-.008);
      row(-.036,.166*q,.118*q,shorts,.88,-.18,-.014);
      row(.047,.159*q,.106*q,shorts,.92,.14);
      if(detail>1)row(.06,.155*q,.103*q,shorts,.68,.28);
      const face=.124*q;
      start(b,chestSides,true);
      row(.032,.17*q,.116*q,cloth,.65,-.38);
      if(detail){
        row(.04,.168*q,.114*q,hem);
        row(.052,.167*q,.114*q,hem);
        row(.059,.166*q,.113*q,white);
        row(.064,.166*q,.112*q,cloth,.81);
      }
      if(detail>1){
        row(.084,.163*q,.113*q,cloth,.88,.13);
        row(.109,.157*q,.104*q,cloth,.69,-.16);
        row(.128,.166*q,.112*q,cloth,1,.03);
        folds(b);
      }
      row(.297*L,.154*q,.102*q,cloth,.9,.02);
      row(.351*L,.165*q,face,cloth,.99,-.19);
      if(detail>1){
        seam(.18);
        row(.58*L,.19*q,face,cloth,.98,-.08);
        seam(.11);
      }
      if(!k.striped){
        row(.783*L,.205*q,face,cloth,1,.025);chevron();
        const low=previous;
        row(.857*L,.21*q,face,cloth,1,.11);chevron();
        insert(low,previous,-Math.floor(N/4),Math.floor(N/4),k.cuff);
      }else{
        row(.793*L,.206*q,face,cloth,1,.08);
        if(detail>1)seam(.29);
      }
      row(.918*L,.211*q,.107*q,cloth,.96,.23);
      const shoulder=previous;
      row(.975*L,.139*q,.084*q,cloth,1,.87);
      if(detail){
        const h=N/2,gap=k.striped?1:Math.ceil(N/4);
        insert(shoulder,previous,gap,h-1,k.cuff);
        insert(shoulder,previous,h+1,N-gap,k.cuff);
      }
      row(L,.086*q,.075*q,cloth,.88,1.1);
      cap(L,1,cloth);
      if(detail){
        start(b,chestSides);
        row(L-.011,.099*q,.087*q,k.trim,.86,-.34);
        row(L+.002,.094*q,.083*q,k.trim);
        row(L+.014,.088*q,.077*q,white,1,.62);
        cap(L+.014,1,white);
        digits(b,body.num,.382*L,.09*q,-face-.002,-1,k.ink);
      }
      if(detail>1){
        digits(b,body.num,.418*L,.048*q,face+.002,1,k.ink);
        const cx=-.064*q,cy=L*.647;
        panel(b,cx-.02,cy-.023,cx+.02,cy+.021,face+.002,white);
        panel(b,cx-.014,cy-.014,cx+.014,cy+.015,face+.003,k.trim);
        patch(at(b,cx-.019,cy-.023,face+.002),at(b,cx-.001,cy-.034,face+.002),
          at(b,cx+.001,cy-.034,face+.002),at(b,cx+.019,cy-.023,face+.002),white,b.f);
        if(detail>2)for(let j=0;j<4;j++)for(let i=-1;i<=1;i+=2){
          const y=.25+j*.033,z=face+.0007,x=.096*i*q;
          patch(at(b,0,y-.024,z),at(b,x,y,z),at(b,x,y+.004,z),
            at(b,0,y-.012,z),k.weave,b.f);
        }
      }
      const neck=frame(plus(body.neck,b.u,-.03),sub(body.head.o,body.neck),body.head.f);
      start(neck,sides);
      row(.011,.067,.072,body.skin,.54,-.4);
      row(.104,.059,.065,body.skin,.83,.1);
      row(.137,.066,.067,body.skin,.75);
    }
    // Consecutive rings share a transverse axis as a limb bends. Passing
    // through the angle bisector keeps the kneecap and elbow continuous.
    function joint(center,first,last,wide,depth,skin,side){
      const u=plus(first.u,last.u);
      B=frame(center,u,plus(first.f,last.f));
      const bend=clamp((1-dot(first.u,last.u))*.5);
      for(let j=0;j<(detail>1?3:1);j++)row(0,wide,depth,skin,.98,.04,side*depth*(.07+.22*bend));
      B=last;
    }
    // Round the corner around the control ring with a quadratic arc.
    // Each side stays tangent to its own limb as the joint flexes.
    function roundJoint(){
      if(detail<2)return;
      const step=9*N;
      for(let j=previous*9;j<(previous+N)*9;j+=9){
        const mid=j-step*2;
        for(let k=0;k<6;k++){
          const a=vertices[j-step*4+k],b=vertices[mid+k],c=vertices[j+k];
          vertices[mid-step+k]=mix(b,a,.54);
          vertices[mid+step+k]=mix(b,c,.54);
          vertices[mid+k]=b*.73+(a+c)*.135;
        }
        for(let i=mid-step+3;i<=mid+step+3;i+=step){
          const x=vertices[i],y=vertices[i+1],z=vertices[i+2];
          const r=1/sqrt(x*x+y*y+z*z);
          vertices[i]=x*r;vertices[i+1]=y*r;vertices[i+2]=z*r;
        }
      }
    }
    function leg(l){
      const k=body.kit,c=body.skin,q=body.bulk;
      const high=sub(l.hip,l.knee),low=sub(l.knee,l.ankle),H=len(low),L=len(high);
      const across=plus(cross(low,high),body.pelvis.r,.042);
      const calf=frame(l.ankle,low,cross(low,across)),a=frame(l.knee,high,cross(high,across));
      start(calf,sides);
      row(-.021,.039*q,.043*q,k.sock,.7,-.22);
      if(detail>1){
        row(.019,.036*q,.04*q,k.sock,.98,.16);
        row(.04,.033*q,.04*q,k.sock,.81);
      }
      row(.244*H,.035*q,.042*q,k.sock,.95,-.04);
      row(.622*H,.055*q,.063*q,k.sock,1,-.12,-.01);
      row(.794*H,.056*q,.057*q,k.sock,.99,.1,-.004);
      if(detail){
        row(.814*H,.056*q,.057*q,k.sock,.77,.2);
        row(.814*H,.056*q,.057*q,k.cuff,.96,-.12,0,false);
        row(.85*H,.056*q,.057*q,k.cuff);
        if(k.striped)row(.856*H,.053*q,.055*q,k.trim,.89);
      }
      row(.877*H,.053*q,.055*q,c,.81,.09);
      joint(l.knee,calf,a,.058*q,.064*q,c,1);
      row(.071,.064*q,.069*q,c,.99,.02,.008);
      roundJoint();
      if(detail>1)row(.29*L,.077*q,.082*q,c,.97,-.07,.006);
      row(.441*L,.083*q,.089*q,c,.73,-.05);
      const deep=k.shorts;
      row(.457*L,.093*q,.096*q,deep,.79,-.24);
      if(detail>1){
        row(.482*L,.094*q,.097*q,deep,1,.18);
        row(.542*L,.089*q,.092*q,deep,.81,-.08);
      }
      row(.82*L,.096*q,.114*q,deep,.96,-.14,-.005);
      row(L,.085*q,.109*q,deep,.79,.25,-.01);
      const {u,o}=body.chest;
      for(let i=previous*9;i<(previous+N)*9;i+=9){
        const above=u.x*(vertices[i]-o.x)+u.y*(vertices[i+1]-o.y)+u.z*(vertices[i+2]-o.z)-.026;
        if(above>0){
          vertices[i]-=u.x*above;vertices[i+1]-=u.y*above;vertices[i+2]-=u.z*above;
        }
      }
      cap(L,1,deep,-.01);
      if(detail>1){
        const x=l.side*q;
        patch(at(a,x*.095,.464*L,-.017),at(a,x*.095,.464*L,.008),
          at(a,x*.098,.815*L,.012),at(a,x*.098,.815*L,-.017),k.trim,scale(a.r,l.side));
      }
      // Tapered sole, wide forefoot, raised tongue and heel keeper.
      const shoe=body.boot;
      start(l.boot,detail>1?8:6);
      const soleY=detail>2?-.069:-.081;
      row(soleY,.054,.128,sole,.82,-.54,.055);cap(soleY,-1,sole,.055);
      row(-.052,.058,.135,sole,1,-.12,.058);
      row(-.052,.059,.135,shoe,1,-.12,.058,false);
      row(-.029,.058,.133,shoe,.96,.29,.059);
      if(detail)row(-.008,.053,.102,shoe,.92,.42,.029);
      row(.022,.046,.07,shoe,.9,.56,-.009);cap(.022,1,shoe,-.009);
      if(detail>1){
        for(let i=0;i<3;i++){
          const z=.072+i*.017,y=.021-(z-.061)*.44;
          patch(at(l.boot,-.027,y,z),at(l.boot,.028,y,z-.007),
            at(l.boot,.027,y-.003,z+.001),at(l.boot,-.027,y-.003,z+.008),laces,l.boot.u);
        }
        if(detail>2){
          // The leading stud ends at the same toe pivot as the flat sole.
          for(let i=0;i<5;i++){
            const x=i===4?0:i%2?.026:-.026,z=i===4?.173:i<2?-.033:.126;
            start(l.boot,4);
            row(-.081,.009,.01,sole,.88,-.4,z,true,x);
            row(-.066,.014,.015,sole,1,0,z,true,x);
          }
        }
      }
    }
    function arm(a){
      const k=body.kit,q=body.bulk,gk=body.gk,c=gk?k.shirt:body.skin;
      const high=sub(a.shoulder,a.elbow),low=sub(a.elbow,a.wrist),L=len(high),H=len(low);
      const across=plus(cross(high,low),body.chest.r,.027);
      const fore=frame(a.wrist,low,cross(low,across)),up=frame(a.elbow,high,cross(high,across));
      const band=a.side===-1&&body.num===8&&!gk;
      start(fore,sides);
      row(-.013,.029*q,.029*q,c,.92,-.36);
      if(gk){
        row(.047,.038*q,.037*q,navy,.91,-.1);
        row(.056,.037*q,.037*q,c);
      }
      if(detail)row(.419*H,.035*q,.037*q,c,.95,-.08);
      row(.778*H,.045*q,.047*q,c,1,-.01);
      joint(a.elbow,fore,up,.042*q,.046*q,c,-1);
      row(.2*L,.047*q,.048*q,c,.93,-.11);
      roundJoint();
      row(.419*L,.056*q,.054*q,c,.8,-.12,.006);
      row(.435*L,.063*q,.063*q,k.shirt,.85,-.21,.002);
      if(detail){
        row(.439*L,.064*q,.064*q,k.cuff,.99,-.08,.002);
        if(k.striped){
          row(.477*L,.065*q,.065*q,k.cuff,1,.04,.002);
          row(.483*L,.065*q,.065*q,k.trim,1,.04,.002);
          row(.523*L,.065*q,.065*q,k.trim,1,.04,.002);
        }
        row(.537*L,.066*q,.066*q,k.cuff,1,.04,.002);
        row(.558*L,.066*q,.066*q,k.shirt,.9,.11,.002);
        if(band){
          row(.59*L,.068*q,.067*q,red,1,-.13);
          row(.78*L,.072*q,.071*q,red,1,.06);
          row(.789*L,.071*q,.07*q,k.shirt,.84);
        }
      }
      row(.92*L,.077*q,.078*q,k.shirt,.97,-.17);
      row(L+.028,.068*q,.069*q,k.shirt,1,.63);
      if(detail>1)row(L+.057,.044*q,.044*q,k.shirt,.94,1.02);
      cap(L+(detail>1?.062:.045),1,k.shirt);
      const palmAxis=frame(a.wrist,sub(a.hand,a.wrist),a.palm||body.chest.f);
      const hand=gk?white:c;
      start(palmAxis,gk?6:sides);
      if(gk){
        row(-.016,.044,.042,navy,.96,-.25);
        row(.02,.042,.035,navy);
        row(.032,.052,.038,hand);
        row(.075,.073,.042,hand);
        row(.135,.073,.035,palm,.95,.15,.008);
        row(.164,.063,.027,hand,1,.44,.019);
        cap(.168,1,hand,.019);
        if(detail>1){
          panel(palmAxis,-.039,.056,.039,.099,-.043,navy,-1);
          for(let i=-1;i<=1;i++){
            const x=i*.031;
            panel(palmAxis,x-.0025,.105,x+.0025,.154,.047,navy);
            panel(palmAxis,x-.0025,.105,x+.0025,.151,-.03,navy,-1);
          }
        }
      }else{
        row(-.009,.03,.029,c,.93,-.25);
        row(.055,.04,.043,c,.97,-.08);
        row(.101,.038,.035,c,.86,.31,.012);
        cap(.115,1,c,.019);
      }
      if(detail>1){
        const x=-a.side*(gk?.056:.029),r=gk?.022:.016;
        start(palmAxis,5);
        row(.027,r,r,hand,.85,-.48,.011,true,x*.71);
        row(.065,r,r,hand,1,.04,.022,true,x);
        row(.088,r*.68,r*.69,hand,.91,.55,.033,true,x);
        cap(.095,1,hand,.033,x);
      }
    }

    function hairline(b,n,cut,tuck){
      for(let i=0;i<n;i++){
        const z=ring[i*2+1],x=ring[i*2];
        const corner=1-smooth((z+.08)/.52);
        const fringe=cut===0?.008*cos(4*i):cut===1?.008:cut===2?-.017*x:cut===4?.013*x:0;
        let edge=mix(.053+fringe,-.006,corner)-smooth((-.1-z)*2.4)*(cut===1?.029:.046);
        if(look){
          const part=look.part*x;
          edge=min(.068,edge+mix(.009*part+.004*look.arch-.012*z*z,.004*part,corner)+
            .018*(1-abs(look.crop))*smooth(-z));
        }
        const j=(previous+i)*9;
        const s=.047+edge+tuck;
        vertices[j]+=b.u.x*s;vertices[j+1]+=b.u.y*s;vertices[j+2]+=b.u.z*s;
      }
    }
    // Offset the part and taper the back, using the existing hair rings.
    function crown(b,n,cut,tier){
      for(let i=0;i<n;i++){
        const x=ring[2*i],z=ring[2*i+1],j=(previous+i)*9;
        const part=abs(x-.45*look.part)<.17&&z>0&&cut!==3&&cut!==5;
        const tilt=x*look.part*(cut===1?.009:.004)+z*(.002+.005*look.chin);
        const lift=tier*tilt-(part?.003:0);
        const tone=part?.70:.97+.14*look.high*x+.098*z;
        vertices[j]+=b.u.x*lift;vertices[j+1]+=b.u.y*lift;vertices[j+2]+=b.u.z*lift;
        vertices[j+6]*=tone;vertices[j+7]*=tone;vertices[j+8]*=tone;
      }
    }
    const upperLip=[0,0,0],lowerLip=[0,0,0];
    function eyeAt(side,x,y,layer=0){
      return at(body.head,side*x,y,.1116-6.92*x*x+layer);
    }
    function point(v,c,t=1){
      const f=body.head.f;
      vertex(v.x,v.y,v.z,f.x,f.y,f.z,c,t);
    }
    function join(width,side=1){
      const first=nv-2*width;
      for(let i=first;i<first+width-1;i++){
        if(side>0){
          tri(i,i+width,i+1);tri(i+1,i+width,i+width+1);
        }else{
          tri(i,i+1,i+width);tri(i+1,i+width+1,i+width);
        }
      }
    }
    function nose(b,c,wing,tip){
      // Blend smoothly back into the cheeks at both edges. A shorter
      // three-column strip reads clearly at mid distance.
      const count=detail>2?5:3;
      for(let row=0;row<4;row++){
        if(row===2&&detail<3)continue;
        const width=row===3?.006:row===2?.01:row===1?wing:wing*.63;
        const y=row===3?.008:row===2?-.018:row===1?-.036:-.044;
        const ridge=row===3?.111:row===2?.116:row===1?tip:.107;
        const tilt=row===0?-.56:row===1?.1:.16;
        for(let i=0;i<count;i++){
          const x=i*2/(count-1)-1,s=x*x;
          const p=at(b,x*width,y+.002*s,mix(ridge,row===3?.108:row===0?.101:.104,s));
          const side=x*(row===1?.81:.43),t=1/sqrt(1+side*side+tilt*tilt);
          const {f,u,r}=b;
          vertex(p.x,p.y,p.z,(f.x+u.x*tilt+r.x*side)*t,(f.y+u.y*tilt+r.y*side)*t,
            (f.z+u.z*tilt+r.z*side)*t,c,row===0?.85:1);
        }
        if(row)join(count);
      }
    }
    function scalp(b){
      const c=body.skin,cut=body.cut,h=look?look.h:hair[cut],n=detail>2?16:chestSides;
      const wide=cut===3?(detail>2?1.018:1.088):cut===1?1.008:1.038;
      const top=(cut===1?.112:cut===3?.151:cut===4?.14:.134)+(look?.crop||0)*.014;
      start(b,n);
      if(look){
        const tip=-.117-.008*look.high;
        row(tip,.037+.009*look.jaw+.004*look.chin,.05,look.shadow,.69,-1.2,.039+.005*look.chin);
        cap(tip-.001,-1,look.shadow,.039);
        row(-.09-.004*look.high,.067+.012*look.jaw,.08,look.shadow,.9,-.32,.019);
        row(-.049,.084+.005*look.chin,.092,c,.98,-.19,.013);
      }else{
        row(-.117,.038,.05,c,.68,-1.2,.036);cap(-.118,-1,c,.036);
        row(-.09,.067,.08,c,.87,-.32,.019);
      }
      row(-.009,.09,.106,c,1,-.07,.002);
      if(detail>1)row(.021,.089,.108,c,.95,.09,.002);
      row(.067,.079,.094,c,1,.42,-.002);
      // Reuse the vertices hidden under the crown for the nose and
      // lower lip without enlarging either of the close-range meshes.
      if(detail<2)row(.095,.058,.063,c,.98,.84,-.012);
      cap(.096,1,c,-.012);
      // The underside tucks into the scalp at the temples and nape.
      start(b,n);
      if(detail){
        row(-.047,.078,.083,h,.52,-.54,-.001);
        hairline(b,n,cut,-.008);
      }
      row(-.047,.091*wide,.108*wide,look?look.fade:h,.79,-.21,-.002);
      hairline(b,n,cut,0);
      const sweep=(cut===2?.023:cut===4?-.02:0)+(look?.part||0)*.016;
      row(.075,.09*wide,.109*wide,h,.94,.12,-.001,true,sweep*.12);
      if(look)crown(b,n,cut,.21);
      if(detail)row(.077+(top-.077)*.48,.08*wide,.098*wide,look?look.hairTip:h,1,.48,.002,true,sweep*.48);
      if(look)crown(b,n,cut,.56);
      const wave=look?.crop||0;
      row(top,(.044+.014*wave)*wide,(.059+.014*wave)*wide,h,.96,1.31,cut===0?.016:-.003,true,sweep);
      if(look)crown(b,n,cut,.79);
      cap(top+.01,1,h,cut===0?.017:0,sweep);
      if(cut===5){
        start(b,sides);
        row(.022,.044,.034,h,.81,-.64,-.117);
        row(.065,.056,.054,h,1,0,-.122);
        row(.106,.038,.036,h,1,.81,-.128);cap(.114,1,h,-.128);
      }
      if(detail<2)return;
      nose(b,c,.014+.003*look.arch,.123+.004*look.part);
      for(let side=-1;side<=1;side+=2){
        const x=side*.089;
        start(b,5);
        row(-.042,.012,.014,c,.86,-.67,0,true,x);
        row(-.019,.016+.002*look.high,.019,c,.96,-.02,-.005,true,x);
        row(.004,.012,.014,c,.86,.54,-.008,true,x);
        cap(.008,1,c,-.009,x);
      }
      if(detail<3||cut===1||cut===5)return;
      if(cut===3){
        for(let j=0;j<11;j++){
          const center=j>=9,a=j*2*PI/9+.13*look.part;
          const r=.036+.004*sin(5.4*j),x=center?(j===9?-.028:.028):.074*sin(a);
          const z=center?look.part*.026:.086*cos(a);
          const low=center?.098:.058+.006*sin(4.43*j),tip=top+(center?.009:-.013)+.01*sin(3.55*j+look.part);
          start(b,5);
          row(low,r*.69,r*.71,look.roots,.77,-.53,z*.99,true,x);
          row(mix(low,tip,.45),r,r,h,1,.11,z,true,x);
          row(tip-.014,r*.84,r*.86,look.hairTip,.99,.72,z*.84,true,x*.84);
          cap(tip,1,h,z*.67,x*.61);
        }
      }else{
        // Broad swept locks, each rooted in the forehead and crown.
        for(let j=0;j<6;j++){
          const a=(j-2.5)*.354,sw=(cut===4?-.021:cut===2?.022:.008)+look.part*.012;
          const x=.083*sin(a),z=.109*cos(a),r=.023+.004*sin(5.4*j+cut);
          const wave=.005*sin(j*4.27+look.part)+.009*a*look.part;
          start(b,6);
          row(.054+wave,r*.62,r*.57,look.roots,.77,-.74,z*.912,true,x);
          row(.084,r,r*.86,h,1,.15,z*.919,true,x+sw*.38);
          row(top-.011+wave*.5,r*.83,r*.75,look.hairTip,.96,.62,z*.7,true,x*.88+sw);
          row(top+.004+wave*.64,r*.4,r*.49,highlight[cut],.69,1.5,z*.45,true,x*.76+sw);
          sweptNormals(4);
          cap(top+.007+wave*.64,1,h,z*.42,x*.74+sw);
        }
      }
    }
    // Build each close-range silhouette once in head-local coordinates.
    // Do not retain generated geometry for ordinary broadcast distances.
    const restHead={o:{x:0,y:0,z:0},f:X,r:Z,u:UP};
    function imprint(){
      const base=nv,first=ni;
      scalp(restHead);
      const xyz=vertices.slice(base*9,nv*9),order=new Uint16Array(ni-first);
      for(let i=0;i<order.length;i++)order[i]=indices[first+i]-base;
      nv=base;ni=first;
      return {xyz,order};
    }
    function stamp({xyz:v,order},{o,f,u,r}){
      const start=nv*9;
      if(start+v.length>vertices.length){
        const data=new Float32Array(vertices.length*2);data.set(vertices);vertices=data;
      }
      if(ni+order.length>indices.length){
        const data=new Uint32Array(indices.length*2);data.set(indices);indices=data;
      }
      for(let i=0;i<v.length;i+=9){
        const j=i+start,x=v[i],y=v[i+1],z=v[i+2],a=v[i+3],b=v[i+4],c=v[i+5];
        vertices[j]=o.x+f.x*x+u.x*y+r.x*z;
        vertices[j+1]=o.y+f.y*x+u.y*y+r.y*z;
        vertices[j+2]=o.z+f.z*x+u.z*y+r.z*z;
        vertices[j+3]=f.x*a+u.x*b+r.x*c;
        vertices[j+4]=f.y*a+u.y*b+r.y*c;
        vertices[j+5]=f.z*a+u.z*b+r.z*c;
        vertices[j+6]=v[i+6];vertices[j+7]=v[i+7];vertices[j+8]=v[i+8];
      }
      for(let i=0;i<order.length;i++)indices[ni++]=order[i]+nv;
      nv+=v.length/9;
    }
    function face(p,t,pose){
      const b=body.head;
      if(!look)return scalp(b);
      stamp(detail===3?(look.near??=imprint()):(look.mid??=imprint()),b);
      // Follow the point the player is watching. The replay's own camera
      // clock must not change the blink or the player's expression.
      const clock=t?(pose.motionTime??pose.goalAge??t):0;
      const blink=clock?smooth((.084-abs((clock+look.offset)%look.tempo-.25))/.065):0;
      const follow=pose.watch==null?0:.003*sin(pose.watch-atan2(b.f.z,b.f.x));
      const strain=clamp(max(pose.load||0,p.kick||0,p.tackle||0,pose.dive||0,(p.speed||0)*.56));
      const mood=clamp(pose.outcome||0,-1,1)*smooth(pose.reaction||0),joy=max(0,mood);
      const open=(.0054+.0009*look.arch)*(1-.94*blink*(1-strain))*(1-.17*strain-.27*joy);
      const smile=.0031*mood+.0017*look.part-.0012;
      const mouth=-.064-.0028*look.high;
      const spread=.023+.005*look.chin+.005*joy;
      const breath=.0018+.0039*strain+.0023*joy;
      const brow=.014+.0033*look.high+.003*joy-.004*strain;
      const mid=.033+.0028*look.chin;
      for(let j=0;j<3;j++){
        upperLip[j]=mix(look.mouth[j],sclera[j],smooth((joy-.33)*1.9)*.8);
        lowerLip[j]=mix(look.lips[j],look.mouth[j],joy);
      }
      for(let side=-1;side<=1;side+=2){
        const arch=brow+.003+.0041*look.arch+.0022*side*look.part;
        const thick=.0067+.0021*look.jaw;
        point(eyeAt(side,mid-.021,brow),look.brow);
        point(eyeAt(side,mid+.004,arch),look.brow);
        point(eyeAt(side,mid+.025,arch-.005),look.brow,.9);
        point(eyeAt(side,mid-.019,brow+thick),look.brow);
        point(eyeAt(side,mid+.003,arch+thick),look.brow);
        point(eyeAt(side,mid+.019,arch+.001),look.brow,.9);
        join(3,side);
        const y=.001*look.arch,slant=.0013*look.part*(1-blink);
        patch(eyeAt(side,mid-.015,y-open*.78-slant),eyeAt(side,mid+.015,y-open*.68+slant),
          eyeAt(side,mid+.011,y+open+slant),eyeAt(side,mid-.012,y+open*.81-slant),detail>2?sclera:eye,b.f);
        if(detail>2){
          const focus=mid+side*follow,size=.0066;
          point(eyeAt(side,focus-size,y-open*.67,.0015),eye);
          point(eyeAt(side,focus,y-open,.0015),eye);
          point(eyeAt(side,focus+size,y-open*.67,.0015),eye);
          point(eyeAt(side,focus-size,y+open*.59,.0015),side>0?look.iris:eye);
          point(eyeAt(side,focus,y+open,.0015),eye);
          point(eyeAt(side,focus+size,y+open*.59,.0015),side<0?look.iris:eye);
          join(3,side);
          patch(eyeAt(side,mid-.016,y+open*.51-slant,.003),eyeAt(side,mid+.016,y+open*.59+slant,.003),
            eyeAt(side,mid+.009,y+open+.0019+slant,.003),eyeAt(side,mid-.011,y+open+.0012-slant,.003),look.brow,b.f);
        }
      }
      // Share the centre and corners, preserving a round mouth as the
      // player breathes, grimaces or turns up the corners after a goal.
      for(let row=detail>2?-1:0;row<=1;row++){
        for(let i=-2;i<=2;i++){
          const k=i*.5,s=k*k,x=k*spread;
          const curve=mouth+smile*s+.0012*k*look.jaw;
          const y=row>0?curve+.0017+.0024*joy*(1-s):
            curve-.0013-(row<0?.0008:0)-(1-s)*(breath+(row<0?.0036+.0036*joy:0));
          const z=.1073-7.2*x*x-(row<0?.0003:0);
          point(at(b,x,y,z),row<0?lowerLip:upperLip,1-.37*s);
        }
        if(row>0||!row&&detail>2)join(5);
      }
    }
    // Small, high contrast objects at the active wrist. They share the
    // rig's depth buffer and draw call, even with both flags in view.
    function signal(official){
      const arm=official.arms[1],o=body.arms[1].hand;
      if(arm.card){
        const point=(x,y)=>v(o.x+x,o.y+y,o.z-.25*y);
        patch(point(-.08,0),point(.08,0),point(.08,.213),point(-.08,.213),arm.card==='red'?dismiss:lemon,Z);
      }else if(arm.flag){
        const {x,h}=official.pole,axis=v(x,h,0),span=unit(v(h*(x<0?-1:1),-abs(x),.25));
        start(frame(o,axis,Z),4);
        row(-.04,.017,.017,navy);row(.564,.017,.017,navy);
        const point=(u,w)=>plus(plus(o,axis,u),span,w);
        for(let i=0;i<2;i++)for(let j=0;j<2;j++){
          const u=.19+i*.182,w=j*.17;
          patch(point(u,w),point(u+.182,w),point(u+.182,w+.17),point(u,w+.17),i===j?lemon:tangerine,Z);
        }
      }
    }
    function begin(){nv=ni=0}
    function add(p,t=0,contact=null,pose=empty){
      vp=bp=0;
      const size=pose.official?min(pose.pixelHeight??70,85):pose.pixelHeight??70;
      detail=size<38?0:size<86?1:size<157?2:3;
      sides=detail===0?4:detail===1?6:detail===2?8:10;
      chestSides=detail===0?6:detail===1?8:detail===2?10:12;
      // Keep the regular gait while the ball is still too far away for
      // a first touch, including the first frame of a lunge command.
      const ground=p.plantWeight===1&&!p.air&&!p.gk&&!contact&&window.GroundMotion&&
        (p.ground||p.tackle||(pose.windup||pose.receive!=null)&&!p.throwIn&&!p.throwTime&&!p.kick);
      posePlayer(p,t,contact,pose,ground);
      if(ground&&p.ground)window.GroundMotion.pose(p,pose,body,aerialOps);
      if(p.air&&!p.gk&&!contact&&!p.tackle&&!(p.recover>0))window.AerialMotion?.pose(p,pose,body,aerialOps);
      look=detail>1?profile(p,body):null;
      torso();face(p,t,pose);
      for(let i=0;i<2;i++){leg(body.legs[i]);arm(body.arms[i])}
      if(pose.official)signal(pose.official);
      return body;
    }
    function end(){
      draw.vertices=vertices;draw.indices=indices;draw.vertexCount=nv;draw.indexCount=ni;
      return draw;
    }
    return {begin,add,end};
  }
  window.PlayerRig=Object.freeze({create,get initialized(){return initialized}});
})();
