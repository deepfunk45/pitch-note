// World -> oblique pitch -> broadcast camera. Simulation and picking share one ground plane.
window.Broadcast=(()=>{
  'use strict';
  const W=1000,H=640,mid=344,cy=307,depth=.00053,sx=.974,sy=.89;
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const lenses=new WeakMap(),fields=new Map(),preferences=new Map(),badges=new WeakMap();
  const terraces=new WeakMap();

  function project(p){
    const y=p.y-mid,k=1/(1-depth*y);
    return {x:500+(p.x-500)*sx*k,y:cy+y*sy*k,k:sx*k};
  }
  function ground(x,y){
    const v=(y-cy)/(sy+depth*(y-cy)),k=sx/(1-depth*v);
    return {x:500+(x-500)/k,y:mid+v,k};
  }
  // Project height separately. Picking, radar dots and the ball's shadow
  // always stay on the turf, including at the top of a long pass.
  function ballPoint(pt,p,radius){
    const q=pt(p);
    q.base=q.y;
    q.y-=((p.z||0)+radius)*q.k;
    return q;
  }
  function loftTarget(s){
    const cue=s.aim||s.hint;
    if(cue?.kind==='loft')return cue;
    return s.flight?.kind==='pass'&&s.flight.loft&&!s.flight.bounces?s.flight:null;
  }
  const key=kid=>'pitch-note:camera:'+(kid?'kid':'adult');
  function view(kid,eleven=false){
    if(!preferences.has(kid)){
      let mode;
      try{mode=localStorage.getItem(key(kid))}catch{}
      preferences.set(kid,['wide','follow'].includes(mode)?mode:null);
    }
    // The regulation pitch is 59 player heights long. Open on the action
    // unless a fixed view was explicitly selected.
    return preferences.get(kid)||'follow';
  }
  function select(kid,name){
    if(!['wide','follow'].includes(name))return;
    preferences.set(kid,name);
    try{localStorage.setItem(key(kid),name)}catch{}
  }
  function options(kid,eleven=false){
    if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
      return '<div class="camera-options fixed-camera">'+(kid?'カメラは ぜんたいを うつすよ。':'端末の「視差効果を減らす」設定に合わせて全体を表示します。')+'</div>';
    const labels=eleven?(kid?['ボールを おう','ぜんたい']:['中継','全体']):
      kid?['ボールを おう','ぜんたい']:['ボールを追う','全体を映す'];
    return '<div class="camera-options" role="group" aria-label="カメラ"><strong>カメラ</strong>'+
      ['follow','wide'].map((mode,i)=>'<button type="button" data-lens="'+mode+'" aria-pressed="'+(view(kid,eleven)===mode)+'">'+labels[i]+'</button>').join('')+'</div>';
  }
  function bind(root,kid,signal){
    root.addEventListener('click',event=>{
      const lens=event.target.closest('[data-lens]');
      if(!lens)return;
      select(kid,lens.dataset.lens);
      for(const b of root.querySelectorAll('[data-lens]'))b.setAttribute('aria-pressed',String(b.dataset.lens===view(kid)));
    },{signal});
  }

  // Project the painted grass once at load time. A live frame only crops this raster.
  const lightFor=canvas=>{
    const light=canvas.dataset?.lighting;
    return light==='night'||light==='evening'?light:'day';
  };
  function raster(surface,draw,full,eleven,lighting,res,quick){
    function layer(w,h){
      const out=surface();
      out.width=w*res;out.height=h*res;return out;
    }
    // The worker-capable path needs an immediate playable pitch. Freeze
    // the painted plane once so every row can sample the same bitmap
    // without copying the plane or reading it back to JavaScript.
    let flat,f;
    if(quick)try{
      flat=new OffscreenCanvas(1300,825);
      f=flat.getContext('2d',{alpha:false});
    }catch{}
    if(!f){flat=layer(1300,825);f=flat.getContext('2d',{alpha:false})}
    f.scale(res,res);f.translate(150,100);
    draw(f,false,full,eleven,lighting,quick);
    const img=layer(W,H),ctx=img.getContext('2d',{alpha:false});
    if(quick&&flat.transferToImageBitmap){
      let source;
      try{source=flat.transferToImageBitmap()}catch{}
      if(source){
        flat.width=flat.height=1;
        for(let row=0;row<H;row++){
          const a=ground(0,row+.5);
          ctx.drawImage(source,150+a.x,100+a.y-.5,W/a.k,1,0,row,W,1);
        }
        source.close();
        return {image:img};
      }
    }
    // Keep the final bilinear projection identical with or without a worker.
    const w=flat.width,texture=f.getImageData(0,0,w,flat.height).data;
    flat.width=flat.height=1;
    const frame=ctx.createImageData(img.width,img.height),dst=frame.data;
    let offset=0;
    for(let row=0;row<img.height;row++){
      const a=ground(0,(row+.5)/res),stride=1/a.k;
      const y=(100+a.y)*res-.5,j=Math.floor(y),fy=y-j;
      let x=(150+a.x)*res+(stride-1)/2;
      for(let i=0;i<img.width;i++,x+=stride){
        const left=Math.floor(x),fx=x-left,top=(j*w+left)*4,bottom=top+w*4;
        const ul=(1-fx)*(1-fy),ur=fx*(1-fy),ll=(1-fx)*fy,lr=fx*fy;
        for(let d=0;d<3;d++)dst[offset++]=texture[top+d]*ul+texture[top+d+4]*ur+texture[bottom+d]*ll+texture[bottom+d+4]*lr;
        dst[offset++]=255;
      }
    }
    ctx.putImageData(frame,0,0);
    // A phone in landscape can see past both ends in the wide view.
    // Continue the projection outside the playing area without changing
    // the lens or its inverse. The extra seats are only seen zoomed out,
    // so the two cropped strips together need just 1.4 MB at 1x.
    let side;
    if(eleven&&!quick){
      const span=270;side=surface();
      side.width=span*2;side.height=H;
      const sc=side.getContext('2d',{alpha:false}),seats=sc.createImageData(side.width,H);
      const data=seats.data;
      for(let y=0;y<H;y++){
        const a=ground(W,y+.5),j=Math.floor((a.y+100)*res);
        for(let i=0;i<span;i++){
          const x=a.x+(i+.5)/a.k;
          // Beyond the painted lower tier, repeat the upper bank only.
          const u=x<1140?x:1040+(x-1140)%100;
          const col=Math.floor((150+u)*res);
          const shade=Math.max(0,1-(i/span)**2);
          for(let end=0;end<2;end++){
            const src=(j*w+(end?col:w-1-col))*4;
            const dest=(y*side.width+(end?span+i:span-1-i))*4;
            data[dest]=8+(texture[src]-8)*shade;
            data[dest+1]=23+(texture[src+1]-23)*shade;
            data[dest+2]=49+(texture[src+2]-49)*shade;
            data[dest+3]=255;
          }
        }
      }
      sc.putImageData(seats,0,0);
    }
    return {image:img,side};
  }
  // A cold stadium is expensive to paint and sample. Let a short-lived
  // worker own the large pixel buffers. The first playable frame already
  // uses the same pitch dimensions, shadow, lighting, goals and camera.
  function buildField({data}){
    const {full,eleven,lighting,res,pitch}=data;
    self.PitchScale=pitch;
    self.Broadcast={project,ground};
    const frame=raster(()=>new OffscreenCanvas(1,1),self.drawStadium,full,eleven,lighting,res,false);
    const image=frame.image.transferToImageBitmap(),side=frame.side?.transferToImageBitmap();
    self.postMessage({image,side},side?[image,side]:[image]);
  }
  let disabled=false;
  const interim=new WeakSet();
  function paintLater(id,entry,full,eleven,lighting,res){
    if(disabled||!full||!window.Worker||!window.OffscreenCanvas?.prototype?.transferToImageBitmap||
      !window.drawStadium.install)return false;
    let worker,url,deadline;
    const stop=()=>{
      worker?.terminate();clearTimeout(deadline);
      if(url)URL.revokeObjectURL(url);
      entry.cancel=null;
    };
    const fail=e=>{
      e?.preventDefault?.();
      if(fields.get(id)!==entry)return;
      disabled=true;stop();fields.delete(id);
    };
    try{
      // Only ship the game's own painter and projection. Data including
      // lighting is a structured message, never part of the source text.
      const constants={W,H,mid,cy,depth,sx,sy};
      const code=['"use strict";const {W,H,mid,cy,depth,sx,sy}=',JSON.stringify(constants),';\n',
        project.toString(),'\n',ground.toString(),'\n',raster.toString(),'\n(',
        window.drawStadium.install.toString(),')(self);\nself.onmessage=',buildField.toString(),';'];
      url=URL.createObjectURL(new Blob(code,{type:'text/javascript'}));
      worker=new Worker(url);
      entry.cancel=stop;
      worker.onmessage=({data})=>{
        if(fields.get(id)!==entry){data.image?.close();data.side?.close();return}
        if(data.image?.width!==W*res||data.image.height!==H*res||eleven&&!data.side)return fail();
        stop();
        if(data.side)terraces.set(data.image,data.side);
        entry.image=data.image;
      };
      worker.onerror=worker.onmessageerror=fail;
      deadline=setTimeout(fail,10000);
      const pitch=eleven?Object.fromEntries(Object.entries(window.PitchScale).filter(([,n])=>Number.isFinite(n))):null;
      worker.postMessage({full,eleven,lighting,res,pitch});
      return true;
    }catch{disabled=true;stop();return false}
  }
  function background(canvas,full,eleven,lighting){
    const id=eleven?'xi':full;
    const cached=fields.get(id);
    if(cached&&(!eleven||cached.lighting===lighting))return cached.image;
    cached?.cancel?.();
    const res=eleven?2.4:canvas.clientWidth>520?2:1.5;
    const entry={lighting};
    fields.set(id,entry);
    const quick=paintLater(id,entry,full,eleven,lighting,res);
    const surface=()=>(canvas.ownerDocument||document).createElement('canvas');
    const {image,side}=raster(surface,window.drawStadium,full,eleven,lighting,quick?1:res,quick);
    if(side)terraces.set(image,side);
    if(quick)interim.add(image);
    entry.image=image;
    return image;
  }
  // Follow live play without cutting straight to a newly selected receiver.
  // Fixed framing is used for demonstrations, wide view and reduced motion.
  function makeLens(full,kid,fixed=false,canvas){
    let zoom=1,tx=0,ty=0,last=0,previous,mode,lastUser,handover=0;
    let height=H,close=3.7,fromX=0,fromY=0;
    let padX=W,padY=H,fitPad=1,portrait=false;
    let passZoom,hold=0,flight,celebration,fixedBox=false;
    const focus={},start={};
    let outlet,guided,fromZoom,stable=0,outletHold=0,outletZoom=1;
    // Keep the horizontal field of view and vary the vertical one. The
    // camera, touch inverse and radar all use the same logical viewport.
    function viewport(width,h){
      const data=canvas?.dataset;
      const tall=full&&h>H&&data?.fiveView==='follow'&&data.immersive!=='true';
      if(h!==height||portrait!==tall)previous=null;
      portrait=tall;
      height=h;
      // A short landscape viewport needs more space across the touchlines.
      close=clamp(4.25-(width-380)*.0015,3.55,4.35)*Math.max(.52,Math.min(1,h/H)**.8);
      const pad=data?.immersive==='true'&&+data.padRight>0&&+data.padTop>0;
      padX=pad?W-data.padRight*W/width:W;
      padY=pad?data.padTop*W/width:h;
    }
    function point(p){
      const q=project(p);
      return {x:(q.x*zoom+tx)*fitPad,y:(q.y*zoom+ty)*fitPad,k:q.k*zoom*fitPad};
    }
    function inverse(x,y){
      const p=ground((x/fitPad-tx)/zoom,(y/fitPad-ty)/zoom);
      p.k*=zoom*fitPad;return p;
    }
    // Follow in projected pitch coordinates. A zoom around the centre of
    // the frame avoids the sideways jumps caused by scaling around (0,0).
    function trackXI(s,dt,reset,pass){
      const g=window.PitchScale,b=ballPoint(project,s.ball,s.radius),u=project(s.user);
      const oldX=(W/2-tx)/zoom,oldY=(height/2-ty)/zoom;
      const prevX=reset?oldX:focus.cx,prevY=reset?oldY:focus.cy;
      const attacking=s.possession===0;
      // A distant receiver guides the pan along the passing lane. Leave
      // room for at least twelve metres on a short screen, then blend
      // the receiver into the hard crop as the pass arrives.
      const receiving=pass&&s.user===pass.receiver;
      const distance=receiving?Math.hypot(s.user.x-s.ball.x,s.user.y-s.ball.y)/g.unit:0;
      const distant=receiving&&pass.travel<.78*pass.range&&distance>8;
      if(distant){
        const reach=Math.max(12*g.unit,pass.range*.25)*u.k;
        const x=Math.max(.27*W/close,reach),y=Math.max(.27*height/close,reach);
        u.x=clamp(u.x,b.x-x,b.x+x);
        // The lower edge tracks the feet, while the upper bound also
        // allows for the head. Start panning down sooner so an intercepted
        // diagonal does not strand the selected receiver below the frame.
        const down=Math.max(y,15*g.unit*u.k*Math.min(1,height/H));
        u.y=clamp(u.y,b.base-y,b.base+down);
      }
      let left=Math.min(b.x-6,u.x-8),right=Math.max(b.x+6,u.x+8);
      let top=Math.min(b.y-6,u.y-19*u.k),bottom=Math.max(b.base+6,u.y+5);
      // Long switches can select a defender on the opposite wing. Give
      // the longest hand-offs more time, keeping the ball in the frame.
      if(s.user!==lastUser||focus.receiving&&!receiving&&!s.owner){
        const gap=Math.max(Math.abs(u.x-prevX)*zoom/W,Math.abs(u.y-prevY)*zoom/height);
        const extra=clamp((gap-.71)/.49,0,1);
        handover=start.duration=.17+.107*extra*extra*(3-2*extra);
        start.x=prevX;start.y=prevY;start.zoom=zoom;
        // Use the same 25 px inset as the hard bounds below. An additional
        // inset delays the pan until the new defender hits the frame edge.
        const x=(W/2-25)/zoom,y=(height/2-25)/zoom;
        fromX=clamp(u.x,prevX-x+8,prevX+x-8);
        fromY=clamp(u.y,prevY-y+19*u.k,prevY+y-5);
      }
      lastUser=s.user;focus.receiving=receiving;
      handover=reset?0:Math.max(0,handover-dt);
      const t=handover/start.duration,blend=t*t*(3-2*t);
      // Lock the receiver progressively over the final metres. A single
      // eight-metre cutoff can move the crop by a whole player's height.
      const lock=clamp((distance-5)/10,0,1);
      const reach=1-lock*lock*(3-2*lock);
      const ux=b.x+(u.x+(fromX-u.x)*blend-b.x)*reach;
      const uy=b.base+(u.y+(fromY-u.y)*blend-b.base)*reach;
      const locked=[Math.min(b.x-6,ux-8),Math.max(b.x+6,ux+8),
        Math.min(b.y-6,uy-19*u.k),Math.max(b.base+6,uy+5)];
      const add=p=>{
        const a=project(p);
        left=Math.min(left,a.x-10);right=Math.max(right,a.x+10);
        top=Math.min(top,a.y-21*a.k);bottom=Math.max(bottom,a.y+7);
      };
      // On a long opposition pass, the selected defender may stay near
      // the passer. Include the receiver in the soft bounds so we can see
      // the contest develop without breaking the lock on defender and ball.
      if(pass?.from?.team&&pass.receiver&&(pass.loft||pass.range>24*g.unit))add(pass.receiver);
      // A short touch on the wing can be followed by an immediate
      // return. Keep the central runner in the soft frame on both legs.
      const passer=pass?.from||s.previousPass,receiver=pass?.receiver||s.owner;
      let runner=null;
      if(attacking&&passer&&receiver&&!s.drill&&!s.setPiece&&s.phase==='play'&&
          (pass?!pass.loft&&!pass.through&&!pass.restart:!s.flight&&s.held<.45)&&
          Math.max(passer.x,receiver.x)>g.right-35*g.unit&&
          Math.abs(passer.y-receiver.y)>15*g.unit){
        const a=Math.abs(passer.y-g.mid),b=Math.abs(receiver.y-g.mid);
        if(Math.min(a,b)<9*g.unit&&Math.max(a,b)>18*g.unit){
          runner=a<b?passer:receiver;
          add(runner);
        }
      }
      // Treat a committed pass and a tentative suggestion separately.
      const target=s.aim?.receiver;
      const loft=!pass&&(s.aim||stable>.13&&outlet===s.hint?.receiver)&&loftTarget(s);
      if(loft){
        if(!target)add(loft);
        // Leave space above the guide even when aiming along the far wing.
        const apex=project({x:(s.ball.x+loft.x)/2,y:(s.ball.y+loft.y)/2});
        top=Math.min(top,apex.y-(loft.peak||0)*apex.k-12);
      }
      const shot=s.flight?.kind==='shot';
      const end=s.phase==='goal'?s.scorer:shot?s.flight.from.team:s.possession;
      const goal=end?g.left:g.right;
      const penalty=s.setPiece?.kind==='penalty';
      const mix=rate=>reset?1:1-Math.exp(-rate*dt);
      // Cross-fade the directional lead independently of the moving ball.
      const side=attacking?1:-1;
      focus.side=reset||s.phase!=='play'||s.setPiece||s.kickoffTaker?side:
        focus.side+(side-focus.side)*mix(10);
      const line=Math.abs(s.ball.x-goal);
      const ready=penalty||s.phase==='goal'||s.setPiece&&line<320;
      // A player can start charging a shot from midfield. Bring the
      // posts into the soft bounds progressively as the shot develops.
      const shooting=shot||s.aim?.kind==='shoot';
      focus.shot=shooting?reset?1:Math.min(1,(focus.shot||0)+dt*4.5):0;
      const pull=focus.shot*focus.shot*(3-2*focus.shot);
      const release=shot?clamp((s.flight.elapsed||0)*3,0,1):0;
      const reachGoal=clamp((.69+.2*release)*W/(zoom*Math.max(1,line)),0,1);
      // Let the goal enter steadily on a wing run. After a turnover
      // inside shooting range allow for a first-time finish immediately.
      const proximity=clamp(((height<350?235:271)-line)/62,0,1);
      const urgency=clamp((235-Math.hypot(line,Math.max(0,Math.abs(s.ball.y-g.mid)-45)*.7))/40,0,1);
      const extent=ready?1:Math.max(pull*reachGoal,proximity*proximity*(3-2*proximity)*
        Math.max(urgency,((1+side*focus.side)*.5)**2));
      // Keep the inside runner in the crop on both legs of a wide
      // exchange. Delay the post reveal on the way out, but let an
      // actual strike take over as soon as the player chooses to shoot.
      const reveal=runner&&!reset&&!shooting&&s.hint?.kind!=='shoot';
      const show=ready||line<235||shooting||s.hint?.kind==='shoot'?1:0;
      focus.posts=reveal?show+(focus.posts-show)*Math.exp(-6*dt):show;
      const interest=reveal?Number(focus.posts>.001):extent;
      if(interest){
        const l=left,r=right,up=top,down=bottom;
        const x=goal+(end?-1:1)*g.netDepth;
        // Follow the race out to the wing. Trying to keep both posts in
        // frame after a wide save can pull back to the entire pitch.
        const wide=s.flight?.parriedBy&&s.phase==='play'?
          clamp((Math.abs(s.ball.y-g.mid)/g.unit-8)/8,0,1):reveal?1-focus.posts:0;
        const slide=wide*wide*(3-2*wide);
        for(const y of [g.goalTop,g.goalBottom])add({
          x:x+(s.ball.x-x)*slide,y:y+(s.ball.y-y)*slide
        });
        left=l+(left-l)*interest;right=r+(right-r)*interest;
        top=up+(top-up)*interest;bottom=down+(bottom-down)*interest;
        // A dead ball can jump from the edge of the box to the penalty
        // spot in a single tick. Keep both posts tappable from that frame.
        if(penalty||s.setPiece?.kind==='corner'||height<H&&s.setPiece){
          locked[0]=Math.min(locked[0],left);locked[1]=Math.max(locked[1],right);
          locked[2]=Math.min(locked[2],top);locked[3]=Math.max(locked[3],bottom);
        }
      }
      // Leave enough width to see the defensive line before a switch.
      // For a long shot open up first, ahead of the pan to the net.
      let wanted=Math.min(attacking||s.setPiece?close:close*.875,880/(right-left),(height-147)/(bottom-top));
      if(shooting)wanted=Math.min(wanted,880/Math.max(1,line+g.netDepth+14));
      // A hint can change wings twice in one stride. Only widen for a
      // settled option. Keep the existing limits for the ball and goal.
      const option=attacking&&s.owner===s.user&&!shot&&!pass&&!s.kickoffTaker&&
        !s.setPiece&&!s.drill&&s.phase==='play'&&(target||s.hint?.receiver);
      if(reset||!pass)guided=null;
      else if(outlet&&stable>.13&&pass.receiver===outlet)guided=pass;
      stable=!reset&&option&&option===outlet?stable+dt:0;
      if(!stable)fromZoom=!reset&&outletHold?outletZoom:close;
      outlet=option;
      const ramp=clamp((stable-.13)/.14,0,1),weight=ramp*ramp*(3-2*ramp);
      const open=weight?project(option):null;
      let planZoom=close;
      if(open){
        planZoom=Math.max((height<350?.65:.70)*close,Math.min(close,
          W*.60/(Math.abs(open.x-b.x)+10),height*.56/(Math.abs(open.y-b.base)+g.height*open.k)));
        outletZoom=fromZoom+(planZoom-fromZoom)*weight;
        outletHold=.32;
      }else outletHold=reset||s.owner!==s.user||!attacking?0:Math.max(0,outletHold-dt);
      if(outletHold)wanted=Math.min(wanted,outletZoom);
      let limit=Math.min(934/(locked[1]-locked[0]),(height-85)/(locked[3]-locked[2]));
      let fit=Infinity;
      if(handover&&!receiving){
        // Open up for a defensive switch. Interpolate the visible distance
        // on the pitch (1 / zoom) in step with the defender's arrival.
        const span=Math.max(b.base+6,u.y+5)-Math.min(b.y-6,u.y-19*u.k);
        fit=Math.min(934/(Math.abs(b.x-u.x)+14),(height-85)/span);
        const weight=(.7*blend+.3*t)*(1-.24*t*(1-t));
        limit=Math.min(limit,1/(weight/start.zoom+(1-weight)/fit));
      }
      // Frame a pass once. Do not keep zooming back in as its remaining
      // length decreases, or refocus on every one-touch pass.
      if(reset)hold=0;
      if(pass||target){
        const dest=project(pass||target);
        const length=Math.hypot((dest.x-b.x)/W,(dest.y-b.base)/height)*close;
        const room=close*clamp(1.1-length*.23,.78,1);
        passZoom=Math.min(room,hold?passZoom:reset?close:zoom);
        hold=.32;
      }else hold=Math.max(0,hold-dt);
      if(hold)wanted=Math.min(wanted,passZoom);
      // Ease the change of scale as well as the pan, particularly when a
      // cross reaches the box and the camera can eventually move closer.
      const logTarget=Math.log(Math.min(wanted,limit));
      focus.z=reset?logTarget:focus.z+(logTarget-focus.z)*mix(7);
      const delta=clamp(focus.z-Math.log(zoom),-.32,.29);
      const nextZoom=reset?wanted:zoom*Math.exp(delta*mix(delta<0?5:2.2));
      zoom=clamp(Math.min(limit,nextZoom),Math.min(1,height/H),close);
      const frame=(prev,aim,size,extent,lo,hi,hardLo,hardHi,pad,axis)=>{
        const r=size/(2*zoom),safe=(size*.5-pad)/zoom;
        const want=hi-lo>2*safe?(hi+lo)*.5:clamp(aim,hi-safe,lo+safe);
        // Two low-pass stages give both release and reception a gradual
        // change in speed. Keep the existing hard bounds for the live ball.
        const pan=mix(10.2);
        // The pad correction also moves the view left as the right
        // post enters. Ease the lead before the existing ball clamps.
        const next=reset?want:focus[axis]+(want-focus[axis])*pan;
        const approaching=axis==='x'&&padX<W&&attacking&&focus.posts&&!reset&&
          !s.setPiece&&!s.drill&&s.phase==='play'&&!shooting;
        focus[axis]=approaching?Math.min(next,focus[axis]+dt*720/zoom):next;
        let center=prev+(focus[axis]-prev)*pan;
        if(fit<zoom){
          // A wide screen can reveal the whole pitch during a switch.
          // Ease toward the available crop before the pitch edge forces it.
          const room=Math.max(0,(extent-size/fit)/2);
          const q=clamp((extent-size/zoom)/Math.max(1,extent-size/start.zoom),0,1);
          const excess=Math.max(0,Math.abs(start[axis]-extent/2)-room);
          const span=room+excess*Math.min(blend,q*q*(3-2*q));
          center=clamp(center,extent/2-span,extent/2+span);
        }
        const hard=(size*.5-25)/zoom;
        return 2*r>=extent?extent/2:clamp(clamp(center,hardHi-hard,hardLo+hard),r,extent-r);
      };
      const dx=focus.side*Math.min(30,line*.2);
      // Let a short pass travel across the picture. On longer passes look
      // up to 175 ms ahead, fading the lead away before contact.
      const lead=pass?clamp((pass.range-40)/100,0,1):0;
      const ahead=pass?Math.min(.175*lead,pass.elapsed,Math.hypot(pass.x-s.ball.x,pass.y-s.ball.y)/440):.1;
      const to=s.flight&&project({x:s.ball.x+(s.flight.vx||0)*ahead,y:s.ball.y+(s.flight.vy||0)*ahead});
      const vx=to?clamp(to.x-b.x,-32,32):0,vy=to?clamp(to.y-b.base,-34,34):0;
      // Relax the forward bias on a back pass. On a lateral cut, read the
      // carrier's stride so each small touch of the ball cannot steer the pan.
      const retreat=pass?clamp(-focus.side*(pass.vx||0)/100,0,1):0;
      const running=s.owner===s.user&&s.phase==='play';
      const stride=running?clamp((s.user.vy||0)*(s.tempo||1)*.13,-11,11)*u.k:0;
      const carry=running?clamp((s.user.vx||0)*(s.tempo||1)*.09,-8,8)*u.k:0;
      let aimX=b.x*.8+u.x*.2+dx*(1-retreat*.85)+vx+carry;
      let aimY=b.base*.55+b.y*.23+u.y*.22-11+vy+stride;
      if(open){
        // Compose once at the target scale so easing the zoom cannot
        // drag the centre back and forth. Very long passes keep edge tags.
        const px=(open.x-aimX)*planZoom,py=(open.y-aimY)*planZoom;
        const high=-height*.39+g.height*open.k*planZoom;
        // Leave time for a forward run to reach the touch buttons.
        const lower=padX<W?clamp((py+height*.5-padY+70)/95,0,1):0;
        const edge=420-(W-padX)*lower*lower*(3-2*lower);
        aimX+=weight*clamp(px-clamp(px,-420,edge),-165,165)/planZoom;
        aimY+=weight*clamp(py-clamp(py,high,height*.365),-height*.235,height*.235)/planZoom;
      }
      // The ball starts behind the preview's centre. Wait for it to catch
      // up instead of pulling back to the passer the moment they kick.
      if(guided&&guided===pass&&pass.elapsed<.24){
        const to=project(pass),x=to.x-b.x,y=to.y-b.base;
        const gap=((focus.x-aimX)*x+(focus.y-aimY)*y)/Math.max(1,x*x+y*y);
        if(gap>0){aimX+=gap*x;aimY+=gap*y}
      }
      focus.cx=frame(prevX,aimX,W,W,left,right,locked[0],locked[1],54,'x');
      focus.cy=frame(prevY,aimY,height,H,top,bottom,locked[2],locked[3],62,'y');
      // Round off changes in velocity at the crop boundaries. Never let
      // this final correction feed back into the next frame's steering.
      const smooth=reset||s.phase!=='play'||s.setPiece||s.kickoffTaker?0:Math.exp(-dt*43);
      const finish=(old,center,size,extent,lo,hi)=>{
        const r=size/(2*zoom),edge=(size*.5-13)/zoom;
        const room=Math.min(center-r,extent-r-center);
        const eased=center+(old-center)*smooth*clamp(room*zoom/65,0,1);
        return 2*r>=extent?extent/2:clamp(clamp(eased,hi-edge,lo+edge),r,extent-r);
      };
      tx=W/2-finish(oldX,focus.cx,W,W,b.x-6,b.x+6)*zoom;
      ty=height/2-finish(oldY,focus.cy,height,H,b.y-6,b.base+6)*zoom;
    }
    function framePlay(s,dt,reset){
      const fit=Math.min(1,height/H);
      if(mode==='wide'){
        // The chip drill starts in a single penalty area. With reduced
        // motion use one static shot of the box and leave it wide if the
        // user decides to dribble away or pass the ball out of frame.
        if(fixedBox){
          const u=window.PitchScale.unit;
          if(s.ball.x<915-22*u||Math.abs(s.ball.y-mid)>8.5*u||s.flight?.kind==='pass')fixedBox=false;
          else{
            zoom=Math.min(3.75,height/172);
            tx=W/2-837*zoom;
            ty=height/2-296*zoom;
            return;
          }
        }
        zoom=fit;tx=(W-W*zoom)/2;ty=(height-H*zoom)/2;return;
      }
      if(s.eleven)return trackXI(s,dt,reset,flight);
      const b=project(s.ball),user=project(s.user);
      const goal=s.type===8?0:1000;
      // Frame all passing options and the goal in a drill. In a match, open up
      // the space ahead of the play without jumping at each individual touch.
      let left=Math.min(user.x-43,b.x-35),right=Math.max(user.x+43,b.x+35);
      let top=Math.min(user.y-96*user.k,b.y-40-(s.ball.z||0)*b.k),bottom=Math.max(user.y+31,b.y+36);
      const include=(p)=>{
        const a=project(p);
        left=Math.min(left,a.x-42);right=Math.max(right,a.x+42);
        top=Math.min(top,a.y-95*a.k);bottom=Math.max(bottom,a.y+32);
        return a;
      };
      let cx,focusY,desired,outlet,showGoal=!full;
      if(full){
        const passing=s.aim?.receiver||s.hint?.receiver;
        if(passing&&!passing.team)outlet=include(passing);
        const attacking=s.possession===0;
        const look=attacking?80:-65;
        // The taller frame crops more of the wings. Lead a forward run
        // and leave the goal in view during a turnover in the attacking half.
        const motion=portrait&&attacking&&(s.flight||s.owner);
        const lead=motion?clamp((motion.vx||0)*.2,0,48):0;
        cx=b.x*.68+user.x*.32+look+lead;
        focusY=b.y*.52+user.y*.18+320*.3-22;
        const approaching=portrait&&!s.kickoffTaker&&s.ball.x+lead>537;
        if(approaching||attacking&&(s.ball.x>537||s.aim?.kind==='shoot'||s.hint?.kind==='shoot')){
          right=998;showGoal=true;
        }
        if(!attacking&&s.ball.x<465){left=2;showGoal=true}
        if(s.phase==='goal'){cx=s.scorer?100:900;focusY=317}
        desired=Math.min(kid||s.level===0?1.28:1.38,Math.max(1,height/380));
      }else{
        for(const q of s.players)include(q);
        if(goal)right=998;else left=2;
        cx=(right+left)*.5;focusY=(bottom+top)*.32+315*.36;
        desired=s.type===0||s.keeperMode?1.65:1.37;
      }
      // On short landscape screens keep both posts in shot when the
      // play moves to a wing. Include the net and both tap targets.
      if(height<H&&showGoal){
        top=Math.min(top,project({x:915,y:full?270:250}).y-24);
        bottom=Math.max(bottom,project({x:915,y:full?418:438}).y+18);
      }
      // The top ribbon of the practice canvas contains the selected player's name.
      const space=full?12:44;
      // Fill up to a square-ish phone viewport without stretching the turf
      // or changing the relative size of players, the ball or the net.
      const minimum=portrait?height/H:fit;
      const maxZoom=clamp(Math.min(W/(right-left),(height-space)/(bottom-top)),minimum,Math.max(desired,minimum));
      const ease=reset?1:1-Math.exp(-dt*(portrait?7:4.5));
      zoom=reset?maxZoom:zoom+(maxZoom-zoom)*ease*.6;
      // Keep the 5-a-side receiver and ball on screen. Other teammates
      // and suggested passes only influence the eased framing.
      if(height<H){
        const span=Math.abs(user.y-b.y);
        zoom=Math.min(zoom,full?Math.max(fit,(height-54)/Math.max(1,span)):maxZoom);
      }
      const fix=(v,dest,size,extent,low,high,pad=0)=>{
        const near=size-extent*zoom;
        if(near>0)return near/2;
        const target=clamp(size/2-dest*zoom,near,0);
        const a=clamp(size-high*zoom,near,0),b=clamp(pad-low*zoom,near,0);
        let want=clamp(target,Math.min(a,b),Math.max(a,b));
        if(portrait&&extent===W){
          // Ease direction changes before the final pan.
          focus.pan=reset?want:focus.pan+(want-focus.pan)*(1-Math.exp(-13*dt));
          want=focus.pan;
        }
        const pos=v+(want-v)*ease;
        return !full&&height<H&&b<=a+.001?clamp(pos,b,a):clamp(pos,near,0);
      };
      tx=fix(tx,cx,W,W,left,right);
      ty=fix(ty,focusY,height,H,top,bottom,space);
      if(full&&height<H){
        ty=clamp(ty,20-user.y*zoom,height-12-user.y*zoom);
      }
      if(portrait){
        const a=outlet?.x??user.x;
        tx=clamp(tx,Math.min(0,16-Math.min(a,user.x)*zoom),
          Math.max(W-W*zoom,W-16-Math.max(a,user.x)*zoom));
      }
      // Never lose the ball, even during a hard clearance or a long switch.
      if(zoom>=1)tx=clamp(tx,Math.min(0,24-b.x*zoom),Math.max(W-W*zoom,W-24-b.x*zoom));
      if(height<=H*zoom)ty=clamp(ty,Math.min(0,28-b.y*zoom),Math.max(height-H*zoom,height-26-b.y*zoom));
    }
    // A slow push from the last live composition. Interpolate the projected
    // centre, not the translation, to avoid arcing past the subject.
    function closeUp(shot){
      const q=project(shot.subject),u=shot.progress;
      fitPad=1;
      zoom=shot.zoom*(1+u*(shot.eleven?.55:.32));
      const frame=(start,target,size,extent)=>{
        const travel=size*.36/shot.zoom;
        const centre=start+u*clamp(target-start,-travel,travel);
        const min=size-extent*zoom;
        const offset=size/2-centre*zoom;
        // If touch controls previously reduced the pitch, ease away
        // the old safe area rather than snapping to the screen edges.
        return offset+u*((min>0?min/2:clamp(offset,min,0))-offset);
      };
      tx=frame(shot.cx,q.x,W,W);
      ty=frame(shot.cy,q.y+height*.06/zoom,height,H);
    }
    // Hold the net through impact, then follow the scorer. Compose the
    // entire move from the first frame, including any touch-pad inset.
    // A very distant goal stays with the beaten keeper rather than
    // panning the length of the pitch during a short celebration.
    function goalShot(s){
      const start=celebration;
      const hero=project(s.goalHero);
      const p=start.near?hero:project(s.ball);
      const n=clamp((s.phaseTime-.31)/1.25,0,1),u=n*n*(3-2*n);
      const targetZoom=Math.min(start.zoom*1.74,Math.max(start.zoom,close*1.65));
      zoom=start.zoom*(targetZoom/start.zoom)**u;
      fitPad=1;
      function frame(origin,aim,size,span){
        const offset=size*.5-(origin+(aim-origin)*u)*zoom;
        const min=size-span*zoom;
        return offset+u*((min>0?min*.5:clamp(offset,min,0))-offset);
      }
      tx=frame(start.cx,p.x,W,W);
      ty=frame(start.cy,p.y-(start.near?8:4)*p.k,height,H);
    }
    function move(s,t,reduce,shot){
      // Goal replays have their own deterministic framing. Seeking to the
      // same instant must produce the same shot regardless of frame rate.
      if(s.replay){
        previous=s;fitPad=1;
        // Extra vertical space in a phone replay lets the subject fill
        // more pixels. Cap the push and retain a margin around the ball.
        const clipScale=s.eleven&&!reduce?clamp((height/H)**.57,1,1.35):1;
        const focus=project(s.ball);
        zoom=s.replay.zoom*Math.min(clipScale,Math.max(1,417/(Math.abs(focus.x-s.replay.x)*s.replay.zoom||1)));
        tx=clamp(W/2-s.replay.x*zoom,W-W*zoom,0);
        ty=clamp(height/2-s.replay.y*zoom,height-H*zoom,0);
        return;
      }
      if(shot&&!reduce)return closeUp(shot);
      const next=fixed||reduce?'wide':view(kid,s.eleven);
      const source=s.goalSource||s;
      const show=next==='follow'&&s.eleven&&s.phase==='goal'&&s.goalHero&&!s.drill;
      const reset=source!==previous||next!==mode||!!celebration&&!show;
      previous=source;mode=next;
      if(reset){
        celebration=null;
        fixedBox=!!(reduce&&!fixed&&s.drill==='chip'&&view(kid,true)!=='wide');
      }
      if(show&&celebration){last=t;return goalShot(s)}
      const pass=full&&s.flight?.kind==='pass'?s.flight:null;
      // Kickoff idles at a lower draw rate. Time spent waiting for the
      // button is not part of the camera's first frame of motion.
      // During a moving XI shot a kick can land exactly on a simulation
      // tick with elapsed=0. Keep one normal frame of the existing pan.
      const limit=pass&&pass!==flight?Math.max(s.eleven?1/60:0,pass.elapsed/(s.tempo||1)):.08;
      const dt=clamp(t-last,0,Math.min(limit,.08));
      flight=pass;
      last=t;
      const lastScale=zoom*fitPad;
      framePlay(s,dt,reset);
      if(show){
        const q=point(s.goalHero),z=zoom*fitPad;
        celebration={cx:(W/2-tx*fitPad)/z,cy:(height/2-ty*fitPad)/z,zoom:z,
          near:Math.hypot((q.x-W/2)/W,(q.y-height/2)/height)<.78&&
            Math.hypot(s.goalHero.x-s.ball.x,s.goalHero.y-s.ball.y)<42*window.PitchScale.unit};
        return goalShot(s);
      }
      // Keep the ball clear immediately. Reserve room for the post and
      // newly selected players gradually, separate from the camera pan.
      if(padX===W){fitPad=1;return}
      const ease=full&&!reset&&mode==='follow';
      const userLimit=ease&&s.eleven&&handover&&dt>0?fitPad-1.04*dt:0;
      // The pan already zooms out on long passes. Budget the remaining
      // scale change for the post, without compromising ball clearance.
      const goalLimit=ease&&s.eleven&&!s.setPiece&&s.phase==='play'&&dt>0?
        Math.max(fitPad-(s.flight?.kind==='shot'&&s.ball.x>690?1.1:.68)*dt,
          Math.min(fitPad,lastScale/zoom*Math.exp(-dt*1.17))):0;
      fitPad=ease?1-(1-fitPad)*Math.exp(-dt*3):1;
      function clear(p,post=false,minimum=0){
        const q=project(p),x=q.x*zoom+tx,y=q.y*zoom+ty;
        const anticipate=post&&s.eleven&&mode==='follow';
        const margin=anticipate?10:s.eleven&&p===s.ball?s.radius*q.k*zoom+3:0;
        if(x<=padX-margin||y<=padY-margin)return;
        // Ease the correction out as a post leaves the camera.
        const edge=Math.max(x-W,y-height);
        const a=clamp(edge/Math.max(330,2*(W-padX)),0,1);
        const outside=anticipate?a*a*(3-2*a):clamp(edge/120,0,1);
        const scale=Math.max((padX-margin)/(anticipate?Math.min(x,W):x),
          (padY-margin)/(anticipate?Math.min(y,height):y));
        // The right post is behind play while defending. Fade its
        // correction back in with the attacking lead after a turnover.
        // Ball and player clearance always applies in full.
        const weight=anticipate&&s.phase==='play'&&!s.setPiece&&!s.kickoffTaker?
          (s.possession===1?0:clamp((1+focus.side)*.52,0,1)**3):1;
        fitPad=Math.min(fitPad,Math.max(minimum,1-weight*(1-scale)*(1-outside)));
      }
      const g=window.PitchScale;
      if(full||s.type!==8)clear(s.eleven?{x:g.right+g.netDepth/2,y:g.goalBottom}:{x:950,y:full?395:423},true,goalLimit);
      // A fixed view must stay still even when a player takes a corner.
      if(mode!=='wide'){
        clear(s.ball);
        if(s.user!==flight?.receiver)clear(s.user,false,userLimit);
      }
    }
    const lens={point,inverse,move,viewport,get height(){return height},get zoom(){return zoom*fitPad},get x(){return tx*fitPad},get y(){return ty*fitPad},
      get padX(){return padX},get padY(){return padY},get padFit(){return fitPad},
      get bodyScale(){return previous?.eleven?window.PitchScale.bodyScale:1}};
    if(canvas)lenses.set(canvas,lens);
    return lens;
  }
  function touch(canvas,e){
    const box=canvas.getBoundingClientRect();
    const lens=lenses.get(canvas);
    const height=lens?.height||H,scale=Math.min(box.width/W,box.height/height);
    const x=W/2+(e.clientX-box.left-box.width/2)/scale,y=height/2+(e.clientY-box.top-box.height/2)/scale;
    const raw=lens?lens.inverse(x,y):{x,y,k:1};
    const tags=badges.get(canvas);
    const within=(b,pad)=>Math.abs(b.x-x)<=b.w/2+pad&&Math.abs(b.y-y)<=b.h/2+pad;
    const mark=tags?.find(b=>within(b,0))||tags?.find(b=>b.index===-2&&within(b,16));
    return {x:raw.x,y:raw.y,scale:scale*raw.k,pixelScale:scale,sx:x,sy:y,badge:mark?.player};
  }
  function playerDistance(canvas,q,p){
    const lens=lenses.get(canvas);
    if(!lens)return Math.hypot(q.x-p.x,q.y-31-p.y);
    const a=lens.point(q);
    // The whole body can be tapped, even on a small screen. Distances in
    // local pitch units keep sensitivity consistent at either end of the field.
    const dy=(p.sy-a.y)/a.k;
    return Math.hypot((p.sx-a.x)/a.k,(dy+32*lens.bodyScale)*.87);
  }

  // The numbers live in a separate overlay. They stay upright, and yield to
  // players and to the ball in a close challenge.
  function labels(c,actors,selected,ball,kid){
    const taken=[];
    for(const q of [selected,...actors.filter(a=>!a.team&&a!==selected)]){
      if(!q||q.x<0||q.x>W)continue;
      const active=q===selected;
      const size=(active?23:21)+(kid?3:0);
      const y=q.y-70*q.k;
      let x=q.x,base=y-8;
      if(base<size+12){x+=q.x>500?-39:39;base=Math.max(size+12,y+26)}
      if(!active&&(taken.some(a=>Math.abs(x-a.x)<40&&Math.abs(base-a.y)<31)||
        actors.some(a=>a!==q&&Math.abs(a.x-x)<32&&a.y>=base-17&&a.y<base+68*a.k)||
        Math.hypot(ball.x-x,ball.y-base)<38))continue;
      taken.push({x,y:base});
      c.save();
      c.fillStyle=active?'#fff05f':'#fff';
      c.strokeStyle='#051624d9';c.lineWidth=4;
      if(active){
        c.beginPath();c.moveTo(x-10,base-12);c.lineTo(x+10,base-12);c.lineTo(x,base);c.closePath();c.stroke();c.fill();
        base-=16;
      }
      if(base>size-2){
        c.textAlign='center';c.textBaseline='alphabetic';
        c.font='bold '+size+'px Arial, sans-serif';
        c.strokeText(String(q.num),x,base);c.fillText(String(q.num),x,base);
      }
      c.restore();
    }
  }
  // The immersive HUD is painted by HTML above the canvas. On layout
  // changes, map each visible panel through the same letterboxing as touch().
  // Leave the open space between the score and the toolbar available.
  function panelBounds(canvas,height,immersive){
    const shell=canvas.closest?.('.xi-match');
    if(!shell)return [];
    const box=canvas.getBoundingClientRect(),k=Math.min(box.width/W,box.height/height);
    if(!k)return [];
    const panels=[];
    // In portrait, a temporary fullscreen notice can cover the pitch
    // along with a floating stick or radar. Ignore panels outside it.
    // Fullscreen merges the controls and pitch into the same viewport.
    const nodes=shell.querySelectorAll(immersive?
      '.five-bar > *, .five-strip, .five-radar, .pad-tip, .match-pad .actions, .match-pad .stick':
      '.five-radar, .pad-tip, .match-pad .stick');
    for(const panel of nodes){
      const r=panel.getBoundingClientRect();
      if(!r.width||!r.height)continue;
      if(!immersive&&(r.left+r.width<=box.left||r.top+r.height<=box.top||
        r.left>=box.left+box.width||r.top>=box.top+box.height))continue;
      panels.push({panel,x:W/2+(r.left-box.left+(r.width-box.width)/2)/k,
        y:height/2+(r.top-box.top+(r.height-box.height)/2)/k,w:r.width/k,h:r.height/k});
    }
    return panels;
  }
  // Use the very same rectangle for reserving space and painting the gauge.
  // Follow the active tag, then try the boots and either shoulder. Keep the
  // chosen anchor throughout a charge unless something moves into its way.
  const meters=new WeakMap();
  function gauge(canvas,a,tag,size,H,blocks){
    const w=Math.max(100,size*4),h=Math.max(16,size*.7);
    const x=clamp(a.x,w/2+5,W-w/2-5),head=a.y-68*a.k;
    const below=a.y+14+h/2,side=20*a.k+w/2+10;
    const prev=meters.get(canvas);
    const spots=[
      [tag?.x??x,tag?tag.y-tag.h/2-6-h/2:head-14-h/2],
      [x,below],[x,head-12-h/2],[x-side,a.y-32*a.k],[x+side,a.y-32*a.k],
      [x,below+size*1.5+7]
    ];
    function place(u,v,i){
      const p={x:clamp(u,w/2+5,W-w/2-5),y:clamp(v,h/2+5,H-h/2-5),w,h,i,player:a.source};
      if(!blocks.some(b=>Math.abs(b.x-p.x)<(b.w+w)/2+4&&Math.abs(b.y-p.y)<(b.h+h)/2+4))return p;
    }
    if(prev?.player===a.source&&prev.i>=0){
      const stable=place(...spots[prev.i],prev.i);
      if(stable)return stable;
    }
    for(const [i,p] of spots.entries()){
      const hit=place(...p,i);
      if(hit)return hit;
    }
    // Near a crowded corner, search outwards from the ball carrier.
    for(let r=48;r<=320;r+=18)for(let j=0;j<16;j++){
      const angle=j*Math.PI/8;
      const hit=place(x+r*Math.sin(angle),a.y-32*a.k-r*Math.cos(angle),-1);
      if(hit)return hit;
    }
  }
  // Lay out the XI in screen coordinates. Keep the labels upright, large enough
  // to tap, and attached to players even in traffic or under a moving camera.
  function positionLabels(c,canvas,pt,s,actors,selected,ball,size,H,next,panels){
    const focus=s.focusLabels,roles=!focus&&s.showRoles!==false;
    const receiver=s.aim?.receiver||s.flight?.receiver||s.hint?.receiver;
    const priority=a=>a===selected?-2:a.source===receiver||a.source===next?-1:a.slot;
    const home=actors.filter(a=>!a.team&&(
      a.x>=0&&a.x<=W&&a.y>=0&&a.y<=H||
      // Keep a priority tag until the visible part of the player leaves
      // the frame, not just until the centre of the boots crosses its edge.
      panels.length&&priority(a)<0&&a.x>=-8*a.k&&a.x<=W+8*a.k&&a.y>=-4*a.k&&a.y<H+55*a.k))
      .sort((a,b)=>priority(a)-priority(b));
    const blocks=actors.map(a=>({x:a.x,y:a.y-29*a.k,w:32*a.k,h:74*a.k}));
    blocks.push(...panels);
    // A player can be directly behind the score or instructions. Follow the
    // nearest exposed edge before looking farther away or dropping the number.
    function besidePanel(x,y,w,h,pad,fits,edge=false){
      if(!panels.some(b=>Math.abs(b.x-x)<(b.w+w)/2+pad&&Math.abs(b.y-y)<(b.h+h)/2+pad))return;
      let nearest,best=Infinity;
      function tryAt(u,v){
        const d=(u-x)**2+(v-y)**2;
        if(d<best&&fits(u,v,4)){nearest={x:u,y:v};best=d}
      }
      for(const b of panels){
        const dx=(b.w+w)/2+pad,dy=(b.h+h)/2+pad;
        // Include the adjacent row of instructions, but never jump
        // across the field to a distant toolbar or the opposite corner.
        if(Math.abs(b.x-x)>dx+w||Math.abs(b.y-y)>dy+4*h)continue;
        for(const side of [-1,1]){
          if(Math.abs(b.x-x)<dx){
            // When two players are almost level, stack the tags next
            // to the panel instead of sending one to its far end.
            for(let row=0;row<3;row++){
              const v=b.y+side*(dy+row*(h+7));
              tryAt(x,v);
              tryAt(x-w-7,v);tryAt(x+w+7,v);
            }
          }
          const u=b.x+side*dx;
          if(Math.abs(b.y-y)<dy&&Math.abs(u-x)<(edge?Math.max(w*1.5,225):w*1.5)){
            tryAt(u,y);
            // In the corner the two rows of action buttons can consume the
            // entire edge search. Slide along their inner edge as well.
            if(edge){tryAt(u,y-h-8);tryAt(u,y+h+8)}
          }
        }
      }
      return nearest;
    }
    const gap=Math.max(13,7*ball.k,size*.65,ball.clearance||0);
    blocks.push({x:ball.x,y:ball.y,w:gap,h:gap});
    if(ball.foot)blocks.push(ball.foot);
    else if(ball.base!=null&&ball.base-ball.y>gap)blocks.push({x:ball.x,y:ball.base,w:gap,h:gap*.6});
    const loft=loftTarget(s);
    if(loft)blocks.push({...pt(loft),w:46,h:22});
    if(s.owner?.team===0&&(s.level===0||s.aim?.kind==='shoot'||s.setPiece?.team===0)){
      const g=window.PitchScale;
      // Keep the net and the moving shot marker clear of name tags.
      const a=pt({x:g.right,y:g.goalTop}),b=pt({x:g.right+g.netDepth,y:g.goalBottom});
      const top=a.y-g.goalHeight*a.k;
      blocks.push({x:(a.x+b.x)/2,y:(top+b.y)/2,w:Math.abs(b.x-a.x)+24,h:b.y-top+24});
    }
    let meter;
    if(!s.aim||!selected)meters.delete(canvas);
    function reserve(tag){
      if(!s.aim||!selected)return;
      meter=gauge(canvas,selected,tag,size,H,blocks);
      if(meter){blocks.push(meter);meters.set(canvas,meter)}
    }
    if(home[0]!==selected)reserve();
    const previous=badges.get(canvas)||[],tags=[];
    c.save();
    c.font='bold '+size+'px Arial, sans-serif';
    c.textAlign='center';c.textBaseline='middle';
    for(const a of home){
      if(focus&&priority(a)>=0)continue;
      const active=a===selected;
      const outlet=!active&&a.source===receiver&&a.source!==next;
      const tint=active?'#ffed5b':outlet?'#9bffe4':a.source===next?'#98edff':null;
      const number=String(a.num),code=roles?window.MatchRoles.code(a.slot,s.system):'';
      const color=roles?window.MatchRoles.color(a.slot,s.system):'#fff';
      const idWidth=number.length*size*.56;
      const codeWidth=code.split('').reduce((w,ch)=>w+size*(ch==='I'?.31:ch==='W'?.94:.75),0);
      const gap=roles?size*.26:0;
      const h=Math.ceil(size*1.3);
      const prev=previous.find(b=>b.player===a.source);
      function place(w,extend){
        const top=a.y-a.k*(a.throwIn?85:68)-h/2-(active?13:5)-(a.throwIn?6:0),bottom=a.y+12+h/2;
        const side=w/2+18*a.k+5;
        const fits=(x,y,pad)=>x>=w/2+3&&x<=W-w/2-3&&y>=h/2+3&&y<=H-h/2-3&&
          !blocks.some(b=>Math.abs(b.x-x)<(b.w+w)/2+pad&&Math.abs(b.y-y)<(b.h+h)/2+pad);
        // Start above the head. If occupied, slide sideways or move below the
        // boots. A little hysteresis prevents flickering between alternatives.
        const positions=[[0,top],[-w*.38,top],[w*.38,top],[0,bottom],
          [-side,a.y-38*a.k],[side,a.y-38*a.k],[-side,top],[side,top],
          [-w*.38,bottom],[w*.38,bottom],[-side,bottom],[side,bottom],
          [-side,a.y-4],[side,a.y-4],[0,top-h-6],[0,bottom+h+6]];
        let first=null;
        for(let i=0;i<positions.length;i++){
          const x=clamp(a.x+positions[i][0],w/2+4,W-w/2-4),y=positions[i][1];
          const same=prev?.index===i;
          if(!fits(x,y,same?2:5))continue;
          const mark={x,y,w,h,player:a.source,index:!i&&Math.abs(x-a.x)>w*.25?-3:i};
          if(!first)first=mark;
          if(i===0||same||!prev)return mark;
        }
        if(first)return first;
        if(panels.length){
          const x=clamp(a.x,w/2+4,W-w/2-4),y=clamp(a.y-31*a.k,h/2+4,H-h/2-4);
          const edge=besidePanel(x,y,w,h,7,fits);
          if(edge)return {...edge,w,h,player:a.source,index:-3};
        }
        if(!extend)return;
        // In a dense group, look in widening rings for the nearest free
        // space. The leader line connects an offset tag to its player.
        for(let d=48;d<=208;d+=12){
          for(let i=0;i<24;i++){
            const angle=i*Math.PI/12;
            const x=a.x+d*Math.sin(angle),y=a.y-31*a.k-d*Math.cos(angle);
            if(fits(x,y,2))return {x,y,w,h,player:a.source,index:-1};
          }
        }
      }
      // When a goalmouth is crowded, keep the role before spending space
      // on a shirt number. Do not put a label on top of the ball or a player.
      const width=focus?size*1.85:codeWidth+gap+idWidth+size*.48;
      const regular=place(Math.ceil(width),!roles);
      const both=regular||(roles&&place(Math.ceil(width*.78),false));
      const stretch=regular?1:.78;
      const tag=both||(roles&&place(Math.ceil(codeWidth+size*.48),true));
      if(!tag){if(active)reserve();continue}
      tags.push(tag);blocks.push(tag);
      if(active)reserve(tag);
      const {x,y,w}=tag;
      if(tag.index){
        const bx=clamp(a.x,x-w/2+4,x+w/2-4),by=clamp(a.y-30*a.k,y-h/2,y+h/2);
        const ay=clamp(y,a.y-65*a.k,a.y+5);
        c.beginPath();c.moveTo(bx,by);c.lineTo(a.x,ay);
        c.strokeStyle='#061b34c9';c.lineWidth=4;c.stroke();
        c.strokeStyle=tint||color;c.lineWidth=2;c.stroke();
      }
      c.beginPath();
      if(c.roundRect)c.roundRect(x-w/2,y-h/2,w,h,focus?h*.42:4);
      else c.rect(x-w/2,y-h/2,w,h);
      // Split the number from the position on the two ends of a pass.
      // Keep the footprint and tap geometry identical in both display modes.
      const lit=active||outlet;
      c.fillStyle=lit&&!roles?tint:lit?'#061734':'#071932dc';c.fill();
      c.strokeStyle=tint||'#bdd9ff66';c.lineWidth=active?2.5:tint?2:1;c.stroke();
      if(lit&&roles&&both){
        const split=x+(codeWidth-idWidth)*stretch/2,r=x+w/2,t=y-h/2,b=y+h/2;
        c.beginPath();c.moveTo(split+1,t);c.lineTo(r-3,t);c.lineTo(r,t+3);
        c.lineTo(r,b-3);c.lineTo(r-3,b);c.lineTo(split-1,b);
        c.closePath();c.fillStyle=tint;c.fill();
      }
      if(!tag.index&&lit){
        // Solid pointer for the player under control, a hollow chevron
        // for the outlet. The symbols work even without the colour cue.
        const v=y+h/2,d=active?9:5;
        c.beginPath();c.moveTo(x-d,v);c.lineTo(x+d,v);c.lineTo(x,v+d);
        if(outlet)c.lineTo(x,v+1);
        c.closePath();c.fillStyle=tint;c.fill();
      }
      if(roles){
        c.fillStyle=color;
        c.fillText(code,both?x-stretch*(idWidth+gap)/2:x,y+1,codeWidth*(both?stretch:1)+1);
      }
      if(both){
        c.fillStyle=lit?'#041731':'#fff';
        c.fillText(number,x+stretch*(codeWidth+gap)/2,y+1,idWidth*stretch+1);
      }
    }
    // Keep the suggested pass tappable without swinging the view to
    // the opposite touchline. If the carrier is isolated, show two exits.
    // During a long switch the selected player can be beyond the edge.
    // Show their direction until the pan catches up with the pass.
    const receiving=selected&&s.flight?.receiver===s.user&&!home.includes(selected);
    if(receiving||(s.owner===s.user&&selected&&!s.setPiece?.team&&s.setPiece?.kind!=='penalty'&&
        s.aim?.kind!=='shoot'&&s.hint?.kind!=='shoot')){
      const origin=receiving?ball:selected;
      const far=receiving?[selected]:actors.filter(a=>!a.team&&!home.includes(a)&&!a.gk);
      const distance=a=>Math.hypot(a.x-origin.x,a.y-origin.y);
      far.sort((a,b)=>(a.source===receiver?-1:b.source===receiver?1:distance(a)-distance(b)));
      let options=tags.filter(t=>t.player!==s.user).length;
      for(const a of far){
        const suggested=a.source===receiver;
        if(!suggested&&(focus||options>=2||distance(a)>W*1.3))break;
        const code=roles?window.MatchRoles.code(a.slot,s.system):'',number=String(a.num);
        const idWidth=number.length*size*.6,codeWidth=code.length*size*.8,gap=roles?size*.28:0;
        const w=Math.ceil(codeWidth+gap+idWidth+size*.85),h=Math.ceil(size*1.6);
        const dx=a.x-origin.x,dy=a.y-origin.y,margin=18;
        const ex=w/2+margin,ey=h/2+margin;
        const tx=dx?((dx>0?W-ex:ex)-origin.x)/dx:Infinity;
        const ty=dy?((dy>0?H-ey:ey)-origin.y)/dy:Infinity;
        const k=Math.max(0,Math.min(tx,ty)),vertical=ty<tx;
        const cx=origin.x+dx*k,cy=origin.y+dy*k;
        const clear=(x,y)=>x>=ex&&x<=W-ex&&y>=ey&&y<=H-ey&&
          !blocks.some(b=>Math.abs(b.x-x)<(b.w+w)/2+6&&Math.abs(b.y-y)<(b.h+h)/2+6);
        for(const shift of [0,1,-1,2,-2]){
          let x=clamp(cx+(vertical?shift*(w+10):0),ex,W-ex);
          let y=clamp(cy+(vertical?0:shift*(h+12)),ey,H-ey);
          const edge=panels.length&&besidePanel(x,y,w,h,margin,clear,true);
          if(edge){x=edge.x;y=edge.y}
          else if(!clear(x,y))continue;
          const tag={x,y,w,h,player:a.source,index:-2};
          tags.push(tag);blocks.push(tag);options++;
          const tint=receiving?'#ffed5b':suggested?'#9bffe4':'#e3f1ff';
          c.beginPath();
          if(c.roundRect)c.roundRect(x-w/2,y-h/2,w,h,h/2);
          else c.rect(x-w/2,y-h/2,w,h);
          c.fillStyle='#061b34ed';c.fill();c.strokeStyle=tint;c.lineWidth=3;c.stroke();
          const ix=vertical?0:Math.sign(dx),iy=vertical?Math.sign(dy):0;
          const bx=x+ix*(w/2+3),by=y+iy*(h/2+3);
          c.beginPath();c.moveTo(bx+iy*10,by-ix*10);c.lineTo(bx+ix*12,by+iy*12);
          c.lineTo(bx-iy*10,by+ix*10);c.closePath();c.fillStyle=tint;c.fill();
          if(roles)c.fillText(code,x-(idWidth+gap)/2,y+1,codeWidth);
          c.fillText(number,x+(codeWidth+gap)/2,y+1,idWidth);
          break;
        }
      }
    }
    c.restore();
    badges.set(canvas,tags);
    return meter;
  }
  // Reproject the last 33 ms through the current lens, so a moving camera
  // never invents a flight direction. Cap the taper in display pixels.
  function flightTrail(c,pt,s,ball,radius,px,above){
    if(!above||(s.flight?.elapsed||0)<=.04||(s.trail?.length||0)<4)return;
    const past=s.trail[s.trail.length-4];
    const raised=pt.atHeight(past,(past.z||0)+s.radius);
    const last=raised||ballPoint(pt,past,s.radius);
    const dx=last.x-ball.x,dy=last.y-ball.y,d=Math.hypot(dx,dy);
    if(d<=2*radius)return;
    // In 3D the overlay sits in front of the real ball. Start at its
    // edge so the panels stay visible. In 2D we paint the ball last.
    const edge=raised?radius/d:0,k=Math.min(1,16*px/d),w=Math.max(.9*radius,px)/d;
    if(k<=edge)return;
    const x=ball.x+dx*edge,y=ball.y+dy*edge;
    c.beginPath();c.moveTo(x+dy*w,y-dx*w);
    c.lineTo(ball.x+dx*k,ball.y+dy*k);c.lineTo(x-dy*w,y+dx*w);
    c.globalAlpha=above*.36;c.fillStyle='#fffff4';c.fill();
  }
  function drawPlayers(c,canvas,pt,s,t,kid,focus,show,pose,size,pixelRatio,H,distant,next,panels,crew){
    const ball=ballPoint(pt,s.ball,s.eleven?s.radius:0),radius=s.radius*ball.k;
    const px=1/Math.max(.26,pixelRatio);
    const above=s.eleven?clamp((s.ball.z||0)/(2*window.PitchScale.unit),0,1):0;
    // Keep the ground contact dark and flat. The penumbra spreads
    // directly below the ball as it rises, without a second white ring.
    if(s.eleven){
      const r=Math.max(radius*1.12,1.8*px)*(1+above*.56);
      c.save();
      const soft=r*(1.15+.36*above);
      c.beginPath();c.ellipse(ball.x,ball.base,soft,soft*.49,0,0,Math.PI*2);
      c.fillStyle='#03182747';c.fill();
      c.beginPath();c.ellipse(ball.x,ball.base,r,r*.48,0,0,Math.PI*2);
      c.fillStyle='#01182799';c.fill();
      if(t)flightTrail(c,pt,s,ball,radius,px,above);
      c.restore();
    }
    const order=s.players.map(p=>({...p,...pt(p),source:p})).sort((a,b)=>a.y-b.y);
    // Depth sort the officials only for painting. Labels and target picking
    // below still receive the unchanged order of registered players.
    const figures=crew?.length?order.slice():order;
    if(crew?.length){
      for(const p of crew){
        const q=window.MatchOfficials.visible(p,s,pt,H);
        if(q)figures.push({...p,...q,source:p});
      }
      figures.sort((a,b)=>a.y-b.y);
    }
    // The same projected ground position is used for shadows, catches and the
    // ball. A GK save always finishes with the gloves or boot at contact.
    for(const p of figures){
      const src=p.source;
      p.k*=s.eleven?window.PitchScale.bodyScale:kid?1.055:1;
      if(p.x<-90||p.x>W+90||p.y<-12||p.y>H+155)continue;
      if(src.official){
        window.drawFootballer(c,p,t,p.k,null,{official:src,eleven:true,watch:src.watch,pixelHeight:p.k*67*pixelRatio});
        continue;
      }
      const hit=src.contact||((s.contact?.player===src)?s.contact:null);
      const b=hit?ballPoint(pt,hit,s.eleven?s.radius:0):null;
      const hasBall=s.owner===src&&!s.flight&&!s.end;
      const gesture=pose(src);
      gesture.ballRadius=radius;
      if(s.eleven){
        gesture.eleven=true;gesture.pixelHeight=p.k*67*pixelRatio;
        // Under sustained load, use the existing distant kit away from
        // play. Keep the same joints and scale. Separate entry and exit
        // distances stop the kit flickering as a player runs alongside.
        if(distant){
          const involved=src.gk||src===s.user||src===s.owner||src===s.flight?.receiver||
            src===s.aim?.receiver||src.kick>0||src.tackle>0;
          const limit=(distant.has(src)?8:10)*window.PitchScale.unit;
          if(involved||Math.hypot(src.x-s.ball.x,src.y-s.ball.y)<=limit)distant.delete(src);
          else{
            distant.add(src);
            gesture.pixelHeight=Math.min(gesture.pixelHeight,33);
          }
        }
        // Local derivatives of project() at the boots, relative to the
        // player's scale. Follow the pitch slope when planting a stride.
        const perspective=1/(1-depth*(src.y-mid));
        gesture.skew=(src.x-500)*depth*perspective;
        gesture.depth=sy/sx*perspective;
        gesture.watch=Math.atan2(s.ball.y-src.y,s.ball.x-src.x);
      }
      if(hasBall||src.dive||gesture.dive)gesture.ball=ball;
      const behind=p.y-ball.y;
      if(!hit&&!hasBall&&behind>24*p.k&&behind<76*p.k&&Math.abs(p.x-ball.x)<19*p.k)c.globalAlpha=.63;
      window.drawFootballer(c,p,t,p.k,b,gesture);
      c.globalAlpha=1;
    }
    const selected=order.find(q=>q.source===focus);
    let meter;
    if(s.eleven&&show)meter=positionLabels(c,canvas,pt,s,order,selected,ball,size,H,next,panels);
    else{
      badges.delete(canvas);
      if(show)labels(c,order,selected,ball,kid);
    }
    c.save();
    if(!s.eleven){
      c.fillStyle='#02171075';c.beginPath();
      c.ellipse(ball.x+radius*.32,ball.base+radius*.68,radius*1.07,radius*.52,0,0,Math.PI*2);c.fill();
    }
    if(s.eleven){
      // Fade the sighting arcs with screen size, not the canvas backing
      // resolution. Leave the ball's exact edge visible between them.
      const size=radius*pixelRatio,r=radius+(2.5+.65*above)*px;
      const aid=clamp((3.7-size)/1.6+above*.65,0,1);
      if(aid){
        c.globalAlpha=aid;
        for(const a of [.26,Math.PI+.26]){
          c.beginPath();c.ellipse(ball.x,ball.y,r,r,0,a,a+Math.PI-.52);
          c.lineWidth=2.25*px;c.strokeStyle='#06192abb';c.stroke();
          c.lineWidth=1.18*px;c.strokeStyle='#fff';c.stroke();
        }
      }
      c.globalAlpha=clamp((6-size)/2,0,1);
      c.beginPath();c.ellipse(ball.x,ball.y,radius,radius,0,0,Math.PI*2);
      c.strokeStyle='#03162afa';c.lineWidth=1.9*px;c.stroke();
      c.globalAlpha=1;
    }
    window.drawMatchBall(c,ball.x,ball.y,s.ball.angle||0,radius,s.eleven?radius*pixelRatio:undefined);
    c.restore();
    return meter;
  }
  function create(canvas,kid,full=false,fixed=false){
    const director=makeLens(full,kid,fixed,canvas),lens=Object.create(director);
    const officials=full&&window.MatchOfficials?.create();
    let crew;
    const hud=full&&window.LiveHUD?.create();
    let spatial=false,world,failed=false,reduced,finish,dirty=true,mode;
    const pt=p=>spatial?world.camera.point(p):director.point(p);
    pt.atHeight=(p,h)=>spatial?world.camera.point(p,h):null;
    lens.point=pt;
    lens.inverse=(x,y)=>spatial?world.camera.inverse(x,y):director.inverse(x,y);
    lenses.set(canvas,lens);
    function dispose(){
      world?.dispose();world=undefined;spatial=false;
    }
    function fail(error){
      dispose();failed=true;
      canvas.dataset.world='fallback';
      if(error)console.warn('3D',error.message);
      canvas.dispatchEvent(new Event('renderfallback'));
    }
    function choose(s,t){
      if(!s.eleven||!full||!window.MatchWorld)return;
      const wanted=canvas.dataset.render||'2d';
      if(mode!==wanted){
        mode=wanted;failed=false;
        if(world&&!s.replay)dispose();
        canvas.dataset.world=spatial?'3d':'2d';
      }
      const wants=mode!=='2d'&&!failed;
      if(wants&&!world){
        try{
          world=window.MatchWorld.create(canvas,mode==='auto');
          if(!world){failed=true;return}
        }catch(err){fail(err);return}
      }
      if(world&&(!world.available||!world.adapt(s,t))){fail();return}
      if(wants!==spatial){
        spatial=wants;dirty=true;
        world?.visible(spatial);
        canvas.dataset.world=spatial?'3d':'2d';
      }
    }
    const initial=canvas.clientWidth>780?2:canvas.clientWidth>480?1.5:1;
    let res=initial,pixelScale=initial,slow=0,stalls=0,lastPlay=0,needsSize=true;
    const distant=new WeakSet();
    const ctx=canvas.getContext('2d',{alpha:!!(full&&window.MatchWorld)});
    let field,fade,wasEleven,fieldLight,immersive,backdrop,panels=[],stick,anchor;
    function resize(scale,width=canvas.clientWidth){
      dirty=true;res=scale;
      // Avoid drawing more than a million pixels for a 370px-wide phone
      // with a 1x or 2x display. Round up to cover the physical screen,
      // retaining the same player detail, camera and logical coordinates.
      const dpr=window.devicePixelRatio;
      pixelScale=full&&width>0&&width<=480&&dpr?
        Math.min(scale,Math.max(.8,Math.ceil(width*dpr/50)/20)):scale;
      const w=Math.round(W*pixelScale),h=Math.round(lens.height*pixelScale);
      if(canvas.width!==w)canvas.width=w;
      if(canvas.height!==h)canvas.height=h;
      ctx.lineCap='round';ctx.lineJoin='round';
    }
    resize(initial);
    // Downsample once after sustained slow play. Ignore startup, countdowns and
    // pauses. Downsampling never changes the camera or picking coordinates.
    function adapt(s,t){
      if(!full||res<initial)return;
      if(s.phase!=='play'||!s.clock||s.kickoffTaker||s.setPiece||!t){lastPlay=slow=stalls=0;return}
      const dt=t-lastPlay;
      // Keep mixed stalls on one counter. Frames on either side of the
      // physics cap (250 ms) used to reset each other's history. Never
      // lower quality for one missed frame, e.g. on returning from pause.
      stalls=lastPlay&&dt>=.125?stalls+1:0;
      slow=lastPlay&&dt>0?Math.max(0,slow+(dt>.028?1:-1)):0;
      lastPlay=t;
      if(slow>=18||stalls>=3)resize(initial>1?1:.8);
    }
    function mesh(c,ball,age,reverse){
      const v=Math.abs(Math.sin(age*15))*Math.exp(-5*age);
      if(v<.008)return;
      const q=project({x:946,y:ball.y});
      const y0=project({x:915,y:full?270:250}).y,y1=project({x:915,y:full?418:438}).y;
      c.save();if(reverse){c.translate(W,0);c.scale(-1,1)}
      const r=field.width/W;
      for(let y=y0;y<y1;y+=3){
        const amount=Math.max(0,1-((y-q.y)/52)**2)*v;
        if(!amount)continue;
        const fy=ground(500,y).y;
        const x=project({x:934,y:fy}).x;
        const width=project({x:982,y:fy}).x-x;
        c.drawImage(field,x*r,y*r,width*r,3*r,x,y,width+amount*17,3);
      }
      c.restore();
    }
    function begin(s,t,reduce,age,shot){
      crew=officials&&!shot?officials.sample(s,reduce):null;
      if(wasEleven!==!!s.eleven){
        wasEleven=!!s.eleven;field=null;backdrop=null;needsSize=true;
      }
      const expanded=canvas.dataset?.immersive==='true';
      // The stick moves via a transform, so ResizeObserver alone misses
      // thumb-down and release. Its base stays fixed while the knob moves.
      if(needsSize&&s.eleven&&!stick)
        stick=canvas.closest?.('.xi-match')?.querySelector?.('.match-pad .stick');
      const position=stick?.style?.transform||'';
      const resized=needsSize||immersive!==expanded;
      if(resized){
        immersive=expanded;
        const w=canvas.clientWidth||W,h=canvas.clientHeight||H;
        const ratio=Math.round(h*W/w);
        const portraitClip=s.eleven&&s.replay&&!reduce&&canvas.dataset?.fitReplay==='true'&&ratio>H+2;
        const tall=portraitClip||s.eleven&&canvas.dataset?.xiView==='follow'&&(!reduce||s.drill==='chip');
        // client sizes are integers. Ignore rounding around a 1000:640
        // landscape canvas. The small pitch and its CSS share a 1.5x cap.
        const small=full&&!s.eleven&&!reduce&&canvas.dataset?.fiveView==='follow'&&ratio>H+2;
        const minHeight=canvas.dataset?.fitPitch==='true'?500:H;
        const height=immersive&&w>=h?Math.max(220,ratio):tall?clamp(ratio,minHeight,1080):
          small?Math.min(ratio,H*1.5):H;
        lens.viewport(w,height);
        resize(res,w);
        needsSize=false;nextSize=0;
      }
      if(resized||position!==anchor){
        anchor=position;
        panels=s.eleven&&s.phase!=='replay'?panelBounds(canvas,lens.height,immersive):[];
      }
      adapt(s,t);
      lens.move(s,t,reduce,shot);
      const c=ctx;c.setTransform(pixelScale,0,0,pixelScale,0,0);
      choose(s,t);
      if(spatial){
        if(dirty||resized){
          world.resize(canvas.clientWidth||W,canvas.clientHeight||H,res,lens.height);dirty=false;
        }
        world.camera.adjust(director,s,reduce||(!s.replay&&view(kid,true)==='wide'),shot,t);
        world.rig.begin();reduced=reduce;finish=shot;
        c.clearRect(0,0,W,lens.height);
        return c;
      }
      const lighting=wasEleven?lightFor(canvas):'day';
      if(!field||fieldLight!==lighting||interim.has(field)){
        const next=background(canvas,full,wasEleven,lighting);
        if(next!==field){
          fade=!reduce&&!fixed&&!s.replay&&fieldLight===lighting&&interim.has(field)&&!interim.has(next)?
            {image:field,start:t}:null;
          fieldLight=lighting;field=next;backdrop=null;
          if(canvas.dataset)canvas.dataset.surface=interim.has(field)?'preparing':fade?'blending':'ready';
        }
      }
      if(lens.x+W*lens.zoom<W-.001||lens.y+H*lens.zoom<lens.height-.001){
        // A wide camera or a long switch can reveal the space outside the
        // stadium. The small pitches keep a dimmed copy of the turf.
        if(immersive&&!s.eleven){
          if(!backdrop){
            backdrop=(canvas.ownerDocument||document).createElement('canvas');
            backdrop.width=24;backdrop.height=16;
            backdrop.getContext('2d').drawImage(field,0,0,24,16);
          }
          c.drawImage(backdrop,0,0,W,lens.height);
        }
        c.fillStyle=immersive&&!s.eleven?'#081731ad':'#081731';c.fillRect(0,0,W,lens.height);
      }
      c.save();c.translate(lens.x,lens.y);c.scale(lens.zoom,lens.zoom);
      const seats=terraces.get(field);
      if(seats){
        const span=seats.width/2;
        if(lens.x>0)c.drawImage(seats,0,0,span,H,-span,0,span+.5,H);
        if(lens.x+W*lens.zoom<W)c.drawImage(seats,span,0,span,H,W-.5,0,span+.5,H);
      }
      const reverse=!full&&s.type===8;
      c.save();
      if(reverse){c.translate(W,0);c.scale(-1,1)}
      if(fade){
        const delta=t-fade.start;
        if(!reduce&&delta>=0&&delta<.25){
          c.drawImage(fade.image,0,0,W,H);
          const f=delta*4;
          c.globalAlpha=f*f*(3-2*f);
        }else{
          fade=null;
          if(canvas.dataset)canvas.dataset.surface='ready';
        }
      }
      c.drawImage(field,0,0,W,H);
      c.restore();
      if(reverse){
        const cut=project({x:0,y:68}).y;
        c.drawImage(field,0,0,field.width,cut*field.width/W,0,0,W,cut);
      }
      if(!s.eleven&&!reduce&&age>=0&&age<.8)mesh(c,s.ball,age,full?s.scorer===1:reverse);
      c.restore();
      if(s.eleven)window.drawStadium.supporters?.(c,pt,lens.height,reduce?0:t,
        reduce?null:shot?.winner??(age>=0?s.scorer:null),shot?shot.progress*3.35:age);
      return c;
    }
    let nextSize=0,size=20,pixelRatio=1;
    function models(s,t,focus,show,pose,next){
      const g=window.PitchScale,H=lens.height;
      const actors=s.players.map(src=>({...src,...pt(src),source:src}));
      for(const p of actors){
        const src=p.source;
        p.k*=g.bodyScale;
        const span=65+120*p.k;
        if(p.d<.2||p.x<-span||p.x>W+span||p.y<-span||p.y>H+span)continue;
        const hit=src.contact||(s.contact?.player===src?s.contact:null);
        const gesture={...pose(src),eleven:true,pixelHeight:p.k*67*pixelRatio*(1-.16*world.detail),
          watch:Math.atan2(s.ball.y-src.y,s.ball.x-src.x)};
        if(src===s.owner&&!s.flight||src.dive||gesture.dive)gesture.ball=s.ball;
        world.rig.add(src,t,hit,gesture);
      }
      if(crew?.length)for(const src of crew){
        const q=window.MatchOfficials.visible(src,s,pt,H);
        if(q)world.rig.add(src,t,null,{official:src,eleven:true,watch:src.watch,pixelHeight:q.k*g.height*pixelRatio});
      }
      world.render(s,t,reduced,finish);
      if(!show){badges.delete(canvas);return}
      const ball=pt.atHeight(s.ball,(s.ball.z||0)+s.radius);
      const px=1/Math.max(.26,pixelRatio),r=s.radius*ball.k;
      ball.clearance=2*(r+3.7*px);
      if(ball.d>=.2&&s.flight&&s.ball.z>0&&s.phase==='play'&&!s.replay){
        // Floodlights cast several shadows. A small, dark footprint
        // marks the turf directly below the ball during flight.
        // Perspective displaces this point horizontally as well.
        const base=pt(s.ball),above=clamp(s.ball.z/(2*g.unit),0,1);
        const fade=above*clamp((base.y-ball.y-r-4*px)/(5*px),0,1);
        ctx.save();
        if(fade&&base.d>=.2){
          const w=clamp(s.radius*base.k*1.5,3.25*px,5*px);
          const h=w*clamp(world.camera.eye[1]/base.d,.4,.8);
          ctx.globalAlpha=fade;
          ctx.beginPath();ctx.ellipse(base.x,base.y,w,h,0,0,Math.PI*2);
          ctx.fillStyle='#02172aa8';ctx.fill();
          ctx.strokeStyle='#ffffff80';ctx.lineWidth=.8*px;ctx.stroke();
          ball.foot={x:base.x,y:base.y,w:2*w+px,h:2*h+px};
        }
        if(t&&!reduced)flightTrail(ctx,pt,s,ball,r,px,above);
        ctx.restore();
      }
      const meter=positionLabels(ctx,canvas,pt,s,actors,actors.find(a=>a.source===focus),ball,size,H,next,panels);
      if(ball.d<.2)return meter;
      // Keep the ball at regulation size. Two separated half rings make
      // its centre trackable at the smallest screen sizes.
      const aid=clamp((5.5-r/px)/3.5,0,1);
      if(aid){
        ctx.save();ctx.globalAlpha=aid;
        for(const a of [.26,Math.PI+.26]){
          ctx.beginPath();ctx.arc(ball.x,ball.y,r+2.5*px,a,a+Math.PI-.52);
          ctx.strokeStyle='#06192abb';ctx.lineWidth=2.25*px;ctx.stroke();
          ctx.strokeStyle='#fff';ctx.lineWidth=1.18*px;ctx.stroke();
        }
        ctx.restore();
      }
      return meter;
    }
    function players(s,t,focus,show,pose,next){
      if(hud){
        if(immersive&&s.eleven&&!s.replay){
          if(hud.protect(s,t,pt,panels))panels=panelBounds(canvas,lens.height,true);
        }else hud.reset();
      }
      if(s.eleven&&(t>=nextSize||!t)){
        const w=Math.min(canvas.clientWidth||W,(canvas.clientHeight||H)*W/lens.height);
        size=clamp(Math.round(11300/w),kid?19:18,30);
        pixelRatio=w/W;nextSize=t+.5;
      }
      if(spatial)return models(s,t,focus,show,pose,next);
      return drawPlayers(ctx,canvas,pt,s,t,kid,focus,show,pose,size,pixelRatio,lens.height,
        res<initial&&s.phase==='play'&&!s.drill?distant:null,next,panels,crew);
    }
    return {lens,pt,begin,players,dispose,get spatial(){return spatial},resize:()=>{needsSize=true}};
  }
  return {project,ground,makeLens,create,touch,playerDistance,view,select,options,bind};
})();
