// The WebGL canvas sits behind the existing input/annotation canvas. No
// readback or WebGL-to-Canvas copy on the critical path. All match state is
// read-only: losing the context can switch back to Canvas without a restart.
window.MatchWorld=(()=>{
  'use strict';
  const M=window.PitchScale,unit=M.unit;
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  let fieldAssets=null;
  function noise(){
    // Repeatable three-octave grass grain in a small, mipmapped texture.
    const w=512,out=new Uint8Array(w*w*4);
    let state=37219;
    for(let i=0;i<out.length;i+=4){
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      out[i]=state>>>24;
    }
    const cell=new Uint16Array(w),weight=new Float32Array(w),row=new Float32Array(w);
    for(const [channel,size] of [[1,6],[2,24]]){
      const columns=Math.round(w/size);
      // The same weights apply to both axes. Interpolate the two source
      // rows once, including the wrap texel, then expand horizontally.
      for(let i=0;i<w;i++){
        const t=i*columns/w;
        cell[i]=t;weight[i]=t-cell[i];
      }
      for(let y=0;y<w;y++){
        const a=cell[y]*w*4,b=(cell[y]+1)%columns*w*4,v=weight[y];
        for(let x=0;x<columns;x++)row[x]=out[a+x*4]*(1-v)+out[b+x*4]*v;
        row[columns]=row[0];
        for(let x=0,i=y*w*4+channel;x<w;x++,i+=4){
          const k=cell[x],u=weight[x];
          out[i]=row[k]*(1-u)+row[k+1]*u;
        }
      }
    }
    // The spare channel stores short, slanted tufts. Borrow the same
    // seeded grain on either side of the seam so every mip repeats.
    for(let i=0;i<w*w;i++){
      const x=i&511,y=i>>9,s=out[4*i+1]<128?-1:1;
      const a=(((y-1)&511)<<9)+x,b=(((y+1)&511)<<9)+((x+s)&511);
      const c=(((y+2)&511)<<9)+((x+s)&511);
      const cut=(out[4*i]+out[4*a]+out[4*b]+out[4*c])*.5-127;
      out[4*i+3]=clamp(cut,0,255);
    }
    return out;
  }
  function resources(){
    if(!fieldAssets){
      const {field,frames,nets,ball}=window.PitchGeometry;
      fieldAssets={field:field(),frames:frames(),nets:nets(),ball:ball(),noise:noise(),
        bowl:window.StandModel?.create()};
    }
    return fieldAssets;
  }
  const atmosphere=3,timeOfDay=name=>name==='night'?2:name==='evening'?1:0;
  function contactRig(){
    // PlayerRig reuses each pose when the next player is assembled. Copy
    // only the projected sole, while ankle and boot still belong together.
    const actor=window.PlayerRig.create(),feet=new Float32Array(51*6);
    let count=0;
    function begin(){count=0;actor.begin()}
    function add(p,t,contact,pose){
      const body=actor.add(p,t,contact,pose);
      const size=clamp(((pose?.pixelHeight??70)-13)/17,0,1);
      if(!size)return body;
      for(let i=0;i<2&&count<50;i++){
        const leg=body.legs[i],a=leg.ankle,f=leg.boot.f,u=leg.boot.u;
        // The forward stud is 18.3 cm ahead of the ankle. Slide the
        // footprint to the toe on push-off, or to the heel on landing.
        const lift=Math.max(0,a.y-.081*u.y+.055*f.y-.128*Math.abs(f.y));
        if(lift>=.26)continue;
        const tilt=clamp(f.y*3,-1,1),pivot=.055-.116*tilt;
        const length=.298-.099*Math.abs(tilt)+.31*lift;
        const k=count++*6;
        feet[k]=a.x-.081*u.x+pivot*f.x;
        feet[k+1]=a.z-.081*u.z+pivot*f.z;
        feet[k+2]=.57*size*(1-lift/.26)**2;
        feet[k+3]=length*f.x;feet[k+4]=length*f.z;
        feet[k+5]=.565+.21*Math.abs(tilt);
      }
      return body;
    }
    function end(){
      const batch=actor.end();
      batch.feet=feet;batch.contacts=count;
      return batch;
    }
    return {begin,add,end};
  }
  function compile(gl,mode){
    const program=gl.createProgram();
    const source=mode===atmosphere?MatchShaders.atmosphere:mode?MatchShaders.source(mode):MatchShaders;
    for(const [type,src] of [[gl.VERTEX_SHADER,source.vertex],[gl.FRAGMENT_SHADER,source.fragment]]){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,src);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
    return program;
  }
  function pipeline(gl,initial){
    const release=[],programs=[];
    let uniform,current;
    function texture(n,source){
      const tex=gl.createTexture();
      gl.activeTexture(gl.TEXTURE0+n);
      gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
      if(n===0)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,512,512,0,gl.RGBA,gl.UNSIGNED_BYTE,source);
      else if(source)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
      else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
      release.push(()=>gl.deleteTexture(tex));
    }
    // Reproduce the actual asymmetric lens in the vertex shader. The
    // four border planes work for arbitrary camera rolls and offsets.
    const planes=new Float64Array(16);
    function frustum({eye,lens,forward,right,up}){
      for(let i=0;i<4;i++){
        const axis=i<2?right:up,j=i>>1,s=i%2?1:-1,k=i*4;
        const a=1+s*lens[j+2],b=s*lens[j];
        const x=a*forward[0]+b*axis[0],y=a*forward[1]+b*axis[1],z=a*forward[2]+b*axis[2];
        planes[k]=x;planes[k+1]=y;planes[k+2]=z;
        planes[k+3]=x*eye[0]+y*eye[1]+z*eye[2];
      }
    }
    function visible(box){
      for(let k=0;k<16;k+=4){
        const x=planes[k],y=planes[k+1],z=planes[k+2];
        // Discard only when even the most favourable corner lies outside.
        if(x*(x>0?box.x1:box.x0)+y*(y>0?box.y1:box.y0)+z*(z>0?box.z1:box.z0)<planes[k+3])return false;
      }
      return true;
    }
    function standMesh(g){
      // Each sector fits in 16 bits, including the largest corner bays.
      const indices=new Uint16Array(g.indices.length+(g.coarse?.length||0));
      indices.set(g.indices);
      if(g.coarse)indices.set(g.coarse,g.indices.length);
      const draw=mesh({vertices:g.vertices,indices});
      return {side:g.side,show(back,distant){
        if(!g.bays){draw.show(5);return}
        // Adjacent visible bays share a single indexed draw. Nothing in
        // this loop needs allocating, re-sorting or uploading per frame.
        let start=0,end=0;
        for(const bay of g.bays){
          if(back&&bay.start>=g.low)break;
          if(!visible(bay))continue;
          const next=distant?bay.coarseStart:bay.start;
          if(end!==next){
            if(end>start)draw.show(5,end-start,start);
            start=next;
          }
          end=distant?bay.coarseEnd:bay.end;
        }
        if(end>start)draw.show(5,end-start,start);
      }};
    }
    function mesh(data){
      const vao=gl.createVertexArray(),vbo=gl.createBuffer(),ibo=gl.createBuffer();
      gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);
      const stride=data?48:36,compact=data?.indices instanceof Uint16Array;
      let count=data?.indices.length||0,bytes=0,indices=0;
      for(let i=0;i<(data?5:3);i++){
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i,i===4?1:i===3?2:3,gl.FLOAT,false,stride,i===4?44:12*i);
      }
      if(data){
        gl.bufferData(gl.ARRAY_BUFFER,data.vertices,gl.STATIC_DRAW);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,data.indices,gl.STATIC_DRAW);
      }
      gl.bindVertexArray(null);
      release.push(()=>{gl.deleteVertexArray(vao);gl.deleteBuffer(vbo);gl.deleteBuffer(ibo)});
      return {
        load(batch){
          const {vertices,vertexCount,indices:idx,indexCount}=batch;
          count=indexCount;
          if(!count)return;
          gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
          if(vertices.byteLength>bytes){
            bytes=vertices.byteLength;gl.bufferData(gl.ARRAY_BUFFER,bytes,gl.DYNAMIC_DRAW);
          }
          if(idx.byteLength>indices){
            indices=idx.byteLength;gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.DYNAMIC_DRAW);
          }
          gl.bufferSubData(gl.ARRAY_BUFFER,0,vertices,0,vertexCount*9);
          gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER,0,idx,0,count);
        },
        show(layer,n=count,first=0){
          if(!n)return;
          gl.uniform1i(uniform.layer,layer);gl.bindVertexArray(vao);
          gl.drawElements(gl.TRIANGLES,n,compact?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT,first*(compact?2:4));
        }
      };
    }
    function detailMesh(data){
      // Two index ranges, one vertex buffer. Each goal occupies a
      // contiguous half of either range, left first and right second.
      const fine=data.indices,coarse=data.coarse||fine;
      const indices=new Uint16Array(fine.length+coarse.length);
      indices.set(fine);indices.set(coarse,fine.length);
      const draw=mesh({vertices:data.vertices,indices});
      return {show(layer,small,side=0){
        const n=small?coarse.length:fine.length;
        draw.show(layer,side?n/2:n,(small?fine.length:0)+(side>0?n/2:0));
      }};
    }
    function contactMesh(){
      // A pair per player and official plus one for the ball. Share
      // the same dynamic vertex format as the rig, with UV and falloff
      // strength in place of the normal. No per-frame allocations.
      const draw=mesh(),vertices=new Float32Array(51*36),indices=new Uint32Array(51*6);
      for(let i=0;i<51;i++){
        const a=4*i;
        indices.set([a,a+1,a+2,a+2,a+1,a+3],i*6);
      }
      const batch={vertices,indices,vertexCount:0,indexCount:0};
      return {show(feet,n){
        for(let k=0,i=0;k<n*6;k+=6){
          const fx=feet[k+3],fz=feet[k+4],ratio=feet[k+5];
          for(let corner=0;corner<4;corner++,i+=9){
            const u=corner&1?1:-1,v=corner&2?1:-1;
            vertices[i]=feet[k]+u*fx-v*fz*ratio;
            vertices[i+1]=.006;
            vertices[i+2]=feet[k+1]+u*fz+v*fx*ratio;
            vertices[i+3]=u;vertices[i+4]=v;vertices[i+5]=feet[k+2];
          }
        }
        batch.vertexCount=n*4;batch.indexCount=n*6;
        draw.load(batch);draw.show(8);
      }};
    }
    const a=resources();
    texture(0,a.noise);texture(1,a.bowl?.texture);
    const goal=mesh({vertices:a.frames.vertices,indices:new Uint16Array(a.frames.indices)});
    const turf=mesh(a.field),nets=detailMesh(a.nets),ball=detailMesh(a.ball),players=mesh();
    // Leave room for all four wave contributions during a goal.
    const left={x0:-59,x1:-48,y0:-.1,y1:4.1,z0:-6,z1:6},right={...left,x0:48,x1:59};
    // The goal frames share a buffer with both corner flags at each
    // end. Include the longest possible projected shadow of those poles.
    const endL={x0:-63,x1:-45,y0:-.1,y1:3,z0:-42,z1:42},endR={...endL,x0:45,x1:63};
    const half=a.frames.indices.length/2;
    const stands=(a.bowl?.groups||[]).map(standMesh),contacts=contactMesh();
    const lamps=a.bowl?.lamps;
    function lights(mode){
      if(current===mode)return;
      if(programs[mode]){
        gl.useProgram(programs[mode].program);
        uniform=programs[mode].uniform;current=mode;return;
      }
      const program=compile(gl,mode);
      gl.useProgram(program);uniform={};
      for(const k of ['eye','forward','up','right','sun','lens','depth','sphere','spin','seconds','reaction',
        'layer','shadow','netSide','waves[0]','atlas','fibre','bank','lamps[0]','night','support'])
        uniform[k]=gl.getUniformLocation(program,k);
      programs[mode]={program,uniform};current=mode;
      release.push(()=>gl.deleteProgram(program));
      gl.uniform1i(uniform.fibre,0);gl.uniform1i(uniform.atlas,1);
      if(mode===atmosphere&&lamps?.length)gl.uniform3fv(uniform['lamps[0]'],lamps);
      if(mode===1||mode===atmosphere)gl.uniform3f(uniform.sun,-.826,.445,-.346);
      else gl.uniform3f(uniform.sun,-.464,.797,-.387);
    }
    function project(cam){
      for(const k of ['eye','forward','up','right'])gl.uniform3fv(uniform[k],cam[k]);
      gl.uniform4fv(uniform.lens,cam.lens);
      gl.uniform2fv(uniform.depth,cam.depth);
    }
    lights(timeOfDay(initial));
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(.55,.738,.88,1);
    const zero=new Float32Array(16),stencil=gl.getContextAttributes()?.stencil;
    // Home and visiting ends read the same play differently. Everything
    // comes from the displayed frame, including after a backwards seek.
    function standsAt(s,reduced,closing){
      const out=uniform.support;
      if(reduced){gl.uniform4f(out,-1,-1,-1,0);return}
      if(closing){
        const win=closing.winner;
        gl.uniform4f(out,win==null?.33:win?.048:.82,win==null?.33:win?.82:.048,closing.elapsed||0,0);
        return;
      }
      if(s.phase==='goal'){
        const away=!!s.scorer;
        gl.uniform4f(out,away?.035:1,away?1:.035,s.phaseTime||0,away?-52.5:52.5);
        return;
      }
      const ball=s.ball,side=ball.x<500?-1:1;
      const gap=Math.hypot(415-Math.abs(ball.x-500),.72*(ball.y-M.mid))/unit;
      const danger=clamp((36-gap)/29,0,1);
      const run=side*(s.flight?.vx??s.owner?.vx??0)/unit;
      const shot=s.flight?.kind==='shot';
      const team=s.owner?.team??s.flight?.from?.team??s.possession;
      const attack=team===(side>0?0:1);
      const anticipation=danger*(attack?.24:.058)+clamp(run/19,0,1)*.074;
      const hope=.065+anticipation+(shot?.195:0),worry=.061+.39*anticipation+(shot?.095:0);
      gl.uniform4f(out,side>0?hope:worry,side>0?worry:hope,-1,0);
    }
    function render(cam,s,t,reduced,closing,batch,lighting,full){
      const mode=timeOfDay(lighting);
      lights(mode);
      players.load(batch);
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT|gl.STENCIL_BUFFER_BIT);
      project(cam);
      const goalScored=s.phase==='goal';
      const reaction=reduced?0:goalScored?clamp(s.phaseTime*5,0,1):closing?.winner!=null?.64:
        s.flight?.kind==='shot'?.45:clamp((Math.abs(s.ball.x-500)-250)/630,0,.24);
      gl.uniform1f(uniform.seconds,reduced?0:t);
      gl.uniform1f(uniform.reaction,reaction);
      standsAt(s,reduced,closing);
      gl.uniform1f(uniform.netSide,!goalScored||reduced?0:s.scorer?-1:1);
      gl.uniform4fv(uniform['waves[0]'],goalScored&&!reduced&&s.net?.waves||zero);
      const b=s.ball,x=(b.x-500)/unit,y=((b.z||0)+s.radius)/unit,z=(b.y-M.mid)/unit;
      const eye=cam.eye,f=cam.forward,focal=cam.lens[0]*gl.drawingBufferWidth*.5;
      const depth=-eye[0]*f[0]-eye[1]*f[1]-eye[2]*f[2];
      const radius=focal*s.radius/unit/Math.max(.2,depth+x*f[0]+y*f[1]+z*f[2]),small=radius<4.1;
      gl.uniform4f(uniform.sphere,x,y,z,s.radius/unit);
      gl.uniform2f(uniform.spin,Math.cos(b.angle||0),Math.sin(b.angle||0));
      turf.show(0);
      frustum(cam);
      const l=visible(left),r=visible(right),side=l===r?0:l?-1:1;
      const front=visible(endL),first=front?0:half,n=(front?half:0)+(visible(endR)?half:0);
      const distant=cam.eye[1]>92||!full&&cam.eye[1]>13;
      // Omit the camera-side stand and don't let a roof get between the
      // touchline camera and the pitch.
      for(const stand of stands){
        const side=stand.side;
        const back=side==='near'&&cam.eye[2]>36||side==='far'&&cam.eye[2]<-36||
          side==='left'&&cam.eye[0]<-58||side==='right'&&cam.eye[0]>58;
        if(back&&cam.eye[1]<12)continue;
        stand.show(back,distant);
      }
      // Contact occlusion stays with the turf even in the roof's shadow.
      // One draw for every sole and the grounded ball together.
      const feet=batch.feet,lift=(b.z||0)/unit;
      let count=batch.contacts;
      if(lift<.49&&radius>1.05){
        const k=count++*6;
        feet[k]=x;feet[k+1]=z;feet[k+2]=.61*(1-lift/.49)**2*Math.min(1,radius-1.05);
        feet[k+3]=.224+.36*lift;feet[k+4]=0;feet[k+5]=1;
      }
      if(count||stencil){gl.depthMask(false);gl.enable(gl.BLEND)}
      if(count)contacts.show(feet,count);
      // Project real joint geometry onto the pitch. Stencil the union so
      // intersecting limbs cast one shadow, including a kneeling keeper.
      if(stencil){
        gl.enable(gl.STENCIL_TEST);
        const dual=mode===2&&full;
        gl.stencilFunc(gl.EQUAL,0,dual?1:255);
        gl.stencilOp(gl.KEEP,gl.KEEP,dual?gl.INVERT:gl.INCR);
        if(dual)gl.stencilMask(1);
        gl.uniform1i(uniform.shadow,1);
        if(mode===2)gl.uniform1f(uniform.bank,full?-1:-2);
        goal.show(2,n,first);players.show(1);ball.show(4,small);
        // Low replay only. The mesh's own stencil must not erase the
        // shadow of another cord or darken a silhouette a second time.
        if(full&&mode!==2&&eye[1]<21&&(l||r)){
          gl.stencilMask(0);nets.show(3,true,side);gl.stencilMask(255);
        }
        // Independent stencil bits accumulate the two banks at contact
        // without darkening overlapping limbs within the same silhouette.
        if(dual){
          gl.stencilFunc(gl.EQUAL,0,2);gl.stencilMask(2);
          gl.uniform1f(uniform.bank,1);
          goal.show(2,n,first);players.show(1);ball.show(4,small);
          gl.stencilMask(255);
        }
        gl.disable(gl.STENCIL_TEST);gl.uniform1i(uniform.shadow,0);
      }
      if(count||stencil){gl.disable(gl.BLEND);gl.depthMask(true)}
      goal.show(2,n,first);players.show(1);ball.show(4,small);
      // Only low replay cameras see sky and light banks. Fill untouched
      // background samples, then add a small halo at each actual fitting.
      const horizon=mode&&cam.forward[1]+cam.up[1]*(1-cam.lens[3])/cam.lens[1]>.065;
      if(horizon){
        lights(atmosphere);project(cam);
        gl.uniform1i(uniform.night,mode===2?1:0);
        gl.bindVertexArray(null);gl.uniform1i(uniform.layer,6);
        gl.drawArrays(gl.TRIANGLES,0,3);
        if(lamps?.length&&cam.eye[1]<21){
          gl.enable(gl.BLEND);gl.depthMask(false);
          gl.uniform1i(uniform.layer,7);
          gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,lamps.length/3);
          gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
        }
        lights(mode);
      }
      if(l||r){
        gl.enable(gl.BLEND);gl.depthMask(false);
        const nearest=depth+(l&&r?-Math.abs(f[0]):l?-f[0]:f[0])*53.6-5;
        nets.show(3,!goalScored&&focal<nearest*46,side);
      }
      gl.depthMask(true);gl.disable(gl.BLEND);
      gl.bindVertexArray(null);
    }
    return {render,dispose(){for(const fn of release)fn();release.length=0}};
  }
  // Some Chromium builds ignore failIfMajorPerformanceCaveat with a
  // CPU-backed adapter. Do not opt into that path during a match.
  let skipAuto=false;
  function create(canvas,auto=false){
    if(auto&&skipAuto)return;
    const surface=canvas.ownerDocument.createElement('canvas');
    const gl=surface.getContext('webgl2',{alpha:false,antialias:true,stencil:true,depth:true,
      failIfMajorPerformanceCaveat:auto,powerPreference:'default'});
    if(!gl){
      if(auto)return;
      throw new Error('WebGL2 unavailable');
    }
    if(auto){
      const info=gl.getExtension('WEBGL_debug_renderer_info');
      if(info&&/(swiftshader|llvmpipe|softpipe|software rasterizer|basic render driver)/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))){
        skipAuto=true;gl.getExtension('WEBGL_lose_context')?.loseContext();return;
      }
    }
    let handle;
    try{handle=pipeline(gl,canvas.dataset?.lighting)}catch(error){gl.getExtension('WEBGL_lose_context')?.loseContext();throw error}
    const camera=window.MatchLens3D.create(),rig=contactRig();
    const parent=canvas.parentElement;
    surface.className='pitch-world';
    surface.setAttribute('aria-hidden','true');
    Object.assign(surface.style,{position:'absolute',pointerEvents:'none',inset:'0',margin:'auto',
      zIndex:'-1',maxWidth:'100%',maxHeight:'100%',objectFit:'contain'});
    parent.classList.add('with-world');canvas.after(surface);
    let lost=false,closed=false,step=0,last=null,time=0,frames=0,peak=0,late=0,layout;
    function resetPace(now=null){
      last=now;frames=time=peak=late=0;
    }
    function adapt(s,t){
      // Count only live play. A deliberate low-rate draw or a restart
      // cannot complete an earlier run of expensive frames.
      if(!s.clock||s.phase!=='play'||s.kickoffTaker||s.setPiece||s.drill||s.replay){
        resetPace();return true;
      }
      if(last===null||t<last){resetPace(t);return true}
      if(t===last)return true;
      // Trim the largest gap (shader warmup, a pause or a resize).
      // Bound longer gaps instead of ignoring a device stuck below 2 fps.
      const gap=Math.min(.85,t-last);
      last=t;time+=gap;frames++;peak=Math.max(peak,gap);
      const slow=gap>1/22;
      if(slow)late++;
      const span=time-peak;
      if(frames<3||span<.3-1e-8)return true;
      // Floating-point timestamps at exactly 29, 20 and 10 Hz belong
      // to the higher tier. Don't let rounding trigger a permanent drop.
      const rate=(frames-1)/span+1e-6;
      // Bring down pixel cost early only when most frames are slow.
      // Give the cheapest 3D tier a full window unless nearly frozen.
      const persistent=slow&&late*4>=frames*3;
      const stalled=persistent&&gap>=.2&&span>=(step===2?.75:.4)&&rate<6;
      const early=persistent&&frames>=4&&step<2&&rate<22;
      if(!stalled&&!early&&(frames<4||span<1.15))return true;
      resetPace(t);
      if(step<2&&rate<29){
        step++;if(layout)resize(...layout);
      }else if(step===2&&rate<(auto?20:10)){
        skipAuto=true;return false;
      }
      return true;
    }
    function contextLost(){lost=true;surface.hidden=true}
    surface.addEventListener('webglcontextlost',contextLost);
    function resize(w,h,scale,height){
      // Limit pixel cost independently of the transparent labels, which
      // stay crisp even if this surface needs to drop a resolution step.
      layout=[w,h,scale,height];
      const native=Math.min(w*(window.devicePixelRatio||1),scale*1000,1680);
      const width=Math.max(384,Math.round(native*(step===0?1:step===1?.78:.59)));
      const pixels=Math.round(width*height/1000);
      if(surface.width!==width)surface.width=width;
      if(surface.height!==pixels)surface.height=pixels;
      surface.style.width=w+'px';surface.style.height=h+'px';
    }
    return {camera,rig,resize,adapt,get detail(){return step},
      visible(value){surface.hidden=!value;resetPace()},
      get available(){return !closed&&!lost&&!gl.isContextLost()},
      render(s,t,reduce,closing){
        handle.render(camera,s,t,reduce,closing,rig.end(),canvas.dataset?.lighting,
          !step&&layout?.[0]>=900&&layout[1]>=512);
      },
      dispose(){
        if(closed)return;
        closed=true;
        surface.removeEventListener('webglcontextlost',contextLost);
        parent.classList.remove('with-world');
        surface.remove();
        if(!gl.isContextLost()){
          handle.dispose();gl.getExtension('WEBGL_lose_context')?.loseContext();
        }
      }
    };
  }
  return {create};
})();
