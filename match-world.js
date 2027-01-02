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
      out[i]=state>>>24;out[i+3]=255;
    }
    for(const [channel,size] of [[1,6],[2,24]]){
      const columns=Math.round(w/size);
      function sample(x,y){return out[4*((y%columns)*w+(x%columns))]}
      for(let i=0;i<w*w;i++){
        const x=(i%w)*columns/w,y=(i>>9)*columns/w,a=Math.floor(x),b=Math.floor(y);
        const u=x-a,v=y-b;
        out[4*i+channel]=(sample(a,b)*(1-u)+sample(a+1,b)*u)*(1-v)+(sample(a,b+1)*(1-u)+sample(a+1,b+1)*u)*v;
      }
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
    const a=resources();
    texture(0,a.noise);texture(1,a.bowl?.texture);
    const turf=mesh(a.field),goal=mesh(a.frames),nets=mesh(a.nets),ball=mesh(a.ball),players=mesh();
    const stands=(a.bowl?.groups||[]).map(standMesh);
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
      const b=s.ball,z=(b.z||0)+s.radius;
      gl.uniform4f(uniform.sphere,(b.x-500)/unit,z/unit,(b.y-M.mid)/unit,s.radius/unit);
      gl.uniform2f(uniform.spin,Math.cos(b.angle||0),Math.sin(b.angle||0));
      turf.show(0);
      frustum(cam);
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
      // Project real joint geometry onto the pitch. Stencil the union so
      // intersecting limbs cast one shadow, including a kneeling keeper.
      if(stencil){
        gl.enable(gl.STENCIL_TEST);
        const dual=mode===2&&full;
        gl.stencilFunc(gl.EQUAL,0,dual?1:255);
        gl.stencilOp(gl.KEEP,gl.KEEP,dual?gl.INVERT:gl.INCR);
        if(dual)gl.stencilMask(1);
        gl.uniform1i(uniform.shadow,1);
        gl.depthMask(false);gl.enable(gl.BLEND);
        if(mode===2)gl.uniform1f(uniform.bank,full?-1:-2);
        goal.show(2);players.show(1);ball.show(4);
        // Independent stencil bits accumulate the two banks at contact
        // without darkening overlapping limbs within the same silhouette.
        if(dual){
          gl.stencilFunc(gl.EQUAL,0,2);gl.stencilMask(2);
          gl.uniform1f(uniform.bank,1);
          goal.show(2);players.show(1);ball.show(4);
          gl.stencilMask(255);
        }
        gl.disable(gl.BLEND);gl.depthMask(true);
        gl.disable(gl.STENCIL_TEST);gl.uniform1i(uniform.shadow,0);
      }
      goal.show(2);players.show(1);ball.show(4);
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
      gl.enable(gl.BLEND);gl.depthMask(false);
      nets.show(3);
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
    const camera=window.MatchLens3D.create(),rig=window.PlayerRig.create();
    const parent=canvas.parentElement;
    surface.className='pitch-world';
    surface.setAttribute('aria-hidden','true');
    Object.assign(surface.style,{position:'absolute',pointerEvents:'none',inset:'0',margin:'auto',
      zIndex:'-1',maxWidth:'100%',maxHeight:'100%',objectFit:'contain'});
    parent.classList.add('with-world');canvas.after(surface);
    let lost=false,closed=false,step=0,last=null,time=0,frames=0,layout;
    function adapt(s,t){
      // Measure the displayed cadence across real play. Ignore the start
      // prompt, deliberate lower-frequency draws and single interruptions.
      if(!s.clock||s.phase!=='play'||s.kickoffTaker||s.setPiece||s.drill||s.replay){
        last=null;frames=time=0;return true;
      }
      const gap=t-last;
      if(last!==null&&gap>0&&gap<.85){
        time+=gap;frames++;
      }
      last=t;
      if(time<1.15)return true;
      const rate=frames/time;
      frames=time=0;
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
      visible(value){surface.hidden=!value;last=null;frames=time=0},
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
