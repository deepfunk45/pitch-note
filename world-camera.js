// Perspective lens shared by the pitch shader, the overlay and touch input.
// Right-handed metres. X -> right goal, Y -> up, Z -> near touchline.
// Reuse the broadcast director's timing, look-ahead and hand-offs. Only
// the last projection differs. Its inverse is a ray / ground intersection.
window.MatchLens3D=(()=>{
  'use strict';
  const clamp=(v,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v));
  const blend=(a,b,t)=>a+(b-a)*t;
  function create(){
    const P=window.PitchScale,m=P.unit;
    const eye=new Float32Array(3),right=new Float32Array(3);
    const up=new Float32Array(3),forward=new Float32Array(3);
    const lens=new Float32Array(4),depth=new Float32Array(2);
    let ox=500,oy=320,focal=1190,height=640,cx=0,cy=0,cz=0;
    let tilt=.55,yaw=0,distance=55;
    let correction=1,panX=0,panY=0,previous,last=0,scale=1,touchZoom=1;
    let aimX=0,aimY=0,aimScale=1;
    function aim(){
      const a=Math.sin(yaw),b=Math.cos(yaw),c=Math.cos(tilt),d=Math.sin(tilt);
      right[0]=b;right[1]=0;right[2]=a;
      up[0]=a*d;up[1]=c;up[2]=-b*d;
      forward[0]=a*c;forward[1]=-d;forward[2]=-b*c;
      eye[0]=cx-distance*forward[0];eye[1]=cy-distance*forward[1];eye[2]=cz-distance*forward[2];
    }
    function world(x,y,z){
      const a=x-eye[0],b=y-eye[1],c=z-eye[2];
      const d=a*forward[0]+b*forward[1]+c*forward[2],k=focal/Math.max(.15,d);
      return {x:ox+k*(a*right[0]+c*right[2]),y:oy-k*(a*up[0]+b*up[1]+c*up[2]),k:k/m,d};
    }
    const point=(p,elevation=0)=>world((p.x-500)/m,elevation/m,(p.y-P.mid)/m);
    function inverse(x,y){
      const a=(x-ox)/focal,b=(oy-y)/focal;
      const d=eye[1]/Math.max(.005,-forward[1]-b*up[1]);
      return {x:500+m*(eye[0]+d*(forward[0]+a*right[0]+b*up[0])),
        y:P.mid+m*(eye[2]+d*(forward[2]+a*right[2]+b*up[2])),k:focal/(d*m)};
    }
    function adjust(base,s,fixed,closing,t=0){
      height=base.height;
      // Retain a stable angle on a full-pitch shot. In follow mode the
      // touchline camera rotates towards the end of the player's attack.
      const replay=!!s.replay,goal=!replay&&s.goalHero&&s.phase==='goal'&&!fixed;
      // The ground director also anticipates passes arriving behind
      // the touch controls. Ease that lead in when a switch changes it
      // abruptly. The ball itself always clears the pad immediately.
      const fit=base.padFit||1;
      touchZoom=previous===s&&!fixed?Math.max(fit,touchZoom-.55*clamp(t-last,0,.075)):fit;
      const fit2D=fit/touchZoom;
      const centre=base.inverse(500*fit2D,height*.5*fit2D);
      const zoom=base.zoom/fit2D,close=clamp((zoom-1)/2.15);
      cx=clamp((centre.x-500)/m,-54,54);cz=clamp((centre.y-P.mid)/m,-35,35);cy=0;
      ox=500;oy=height*.5;
      yaw=clamp(cx*.0095,-.43,.43)*close;
      tilt=blend(.90,.52,close);
      focal=blend(1570,1120,close);
      let ppm=Math.max(3,centre.k*m/fit2D)*1.045;
      const r=s.replay,reverse=!fixed&&r&&Number.isFinite(r.cx)&&['goal','track','net'].includes(r.angle);
      if(reverse){
        cx=(r.cx-500)/m;cz=(r.cy-P.mid)/m;
        cy=.68+Math.max(0,r.cz)/m*.73;
        const portraitScale=clamp((height/640)**.57,1,1.35);
        if(r.angle==='net'){
          // Look through the back panel, just inside the near post.
          // From outside it the upright cuts straight through the
          // keeper's starting position about two metres off the line.
          const line=r.attack*P.length*.5,offset=r.flank*3.1;
          // Settle on the goal mouth near contact. Bisect the horizontal
          // angle between uprights so both corners fit with this offset.
          const depth=4.3,half=(P.halfGoal+P.postR)/m;
          const centre=offset-depth*Math.tan((Math.atan((offset-half)/depth)+Math.atan((offset+half)/depth))/2);
          const near=clamp((20-Math.hypot(cx-line,cz))/14);
          const lock=.96*near*near*(3-2*near);
          cx=blend(cx,line,lock);cz=blend(cz,centre,lock);cy=blend(cy,1.22,lock);
          const dx=cx-line-r.attack*depth,dz=cz-offset,h=1.67-cy;
          distance=Math.hypot(dx,h,dz);
          yaw=Math.atan2(dx,-dz);tilt=Math.atan2(h,Math.hypot(dx,dz));
          focal=clamp(225+distance*61,530,2200);
        }else if(r.angle==='goal'){
          // Fixed photographer's position outside the run-off. Track
          // the approach, with a wider view as the shot gets closer.
          if(r.keeper){
            const share=r.keeper.weight*.36;
            cx=blend(cx,(r.keeper.x-500)/m,share);
            cz=blend(cz,(r.keeper.y-P.mid)/m,share);
          }
          const dx=cx-r.attack*(52.5+(r.photo?.back??3.3)),dz=cz-r.flank*10.3,h=(r.photo?.height??1.67)-cy;
          distance=Math.hypot(dx,h,dz);
          yaw=Math.atan2(dx,-dz);tilt=Math.atan2(h,Math.hypot(dx,dz));
          focal=clamp(320+distance*61,710,2200)*portraitScale;
          if(r.keeper&&r.photo){
            // Reserve room for both ends of the play, easing in during
            // the last second. The lens limit is set once for the clip.
            const fit=290/Math.max(.06,r.photo.spread);
            focal=blend(focal,Math.min(focal,fit),r.keeper.weight);
          }
        }else{
          // A trailing rail looks towards the far post. The rail moves
          // on the smoothed recorded path, with no integration state.
          const side=clamp(-cz/22,-.54,.54);
          yaw=r.attack*(Math.PI*.5+side);
          distance=10.2+Math.max(0,r.cz)/m*.56;
          tilt=.18;focal=755*portraitScale;
        }
      }else if(fixed){
        cx=cz=0;yaw=0;tilt=.96;focal=2150;
        // Include both goal frames and every corner, even at a short
        // landscape aspect ratio. Extra room over the far touchline.
        const a=Math.sin(tilt),b=Math.cos(tilt);
        distance=Math.max(focal*58/478+35*b,focal*36*a/(height*.47)+36*b);
        oy=height*.5-7;
      }else{
        if(replay){
          tilt=blend(.61,.295,clamp((zoom-1)/3.4));
          yaw=clamp(cx*.012,-.58,.58);
          focal=1080;cy=.64;
          ppm*=1.07;
        }
        if(goal||closing){
          const hero=closing?.subject||s.goalHero;
          const u=closing?closing.progress:clamp((s.phaseTime-.14)/1.25);
          const push=u*u*(3-2*u);
          tilt=blend(tilt,.225,push);
          yaw=blend(yaw,clamp(cx*.015,-.62,.62),push);
          cx=blend(cx,(hero.x-500)/m,push);
          cz=blend(cz,(hero.y-P.mid)/m,push);
          cy=blend(cy,.92,push);ppm=blend(ppm,Math.max(ppm,Math.min(164,height*.265)),push);
          oy-=closing?height*.06*push:0;
        }
        distance=focal/ppm;
      }
      aim();
      if(!fixed&&!closing&&!goal){
        // Re-centre only the part of the perspective displacement which
        // would otherwise take the ball out of view. A continuous bound
        // keeps the focus still in the middle of the picture.
        const ball=point(s.ball,(s.ball.z||0)+P.ball);
        const screen=reverse?{x:500,y:height*.55,k:0}:base.point(s.ball);
        const x=clamp(screen.x/fit2D,85,915),
          y=clamp((screen.y-(s.ball.z||0)*screen.k)/fit2D,70,height-60);
        const mix=reverse?.16:replay?.58:.28;
        const padding=reverse?105:48;
        ox+=clamp(blend(ball.x,x,mix),padding,1000-padding)-ball.x;
        oy+=clamp(blend(ball.y,y,mix),padding,height-padding)-ball.y;
      }
      if(!replay&&!closing&&!goal){
        const dt=clamp(t-last,0,.075),reset=s!==previous||fixed;
        previous=s;last=t;
        const active=!fixed&&s.user&&s.user!==s.flight?.receiver;
        // Foreshortening can put the controlled player just outside a
        // short viewport even when the director's two anchors fit. Widen
        // a little and pan using a limited acceleration on a hand-off.
        const ball=point(s.ball,(s.ball.z||0)+P.ball);
        let shiftX=0,shiftY=0,room=1;
        let left=ball.x,right=ball.x,top=ball.y,bottom=ball.y,user;
        if(active){
          const q=point(s.user),b=base.point(s.user);
          if(q.d>1&&b.x/fit2D>-175&&b.x/fit2D<1175&&b.y/fit2D>-175&&b.y/fit2D<height+175){
            const head=Math.min(59,P.height*q.k),dx=q.x-ball.x,dy=q.y-ball.y;
            user=q;
            left=Math.min(left,q.x);right=Math.max(right,q.x);
            top=Math.min(top,q.y-head);bottom=Math.max(bottom,q.y);
            room=clamp(Math.min((1000-86)/Math.max(1,Math.abs(dx)),
              (height-67-head)/Math.max(1,Math.abs(dy))),.78,1);
            const frame=(z,lo,hi)=>clamp(z,lo,hi)-z;
            shiftX=frame(ball.x+room*dx,38,962);
            shiftY=frame(ball.y+room*dy,22+head,height-30);
          }
        }
        // Reserve both posts before a shot. With yaw the nearer upright
        // can be a full player width outside the picture even when the
        // centre of the goal is visible in the ground projection.
        const shot=s.flight?.kind==='shot';
        const team=shot?s.flight.from.team:s.possession;
        const x=team?P.left:P.right,range=Math.abs(s.ball.x-x);
        let lead=clamp((254-range)/68);
        if(!fixed&&(shot||s.aim?.kind==='shoot')){
          const goal=base.point({x,y:P.mid}).x/fit2D;
          lead=Math.max(lead,clamp((825-Math.abs(goal-500))/320));
        }
        const interest=fixed||team==null||s.flight?.parriedBy?0:
          s.setPiece?.kind==='corner'?1:lead*lead*(3-2*lead);
        if(interest){
          const bar=point({x,y:P.goalTop},P.goalHeight);
          const post=point({x,y:P.goalBottom});
          const corner=point({x,y:P.goalBottom},P.goalHeight);
          left=Math.min(left,bar.x,post.x,corner.x);right=Math.max(right,bar.x,post.x,corner.x);
          top=Math.min(top,bar.y);bottom=Math.max(bottom,post.y);
          const fit=clamp(Math.min(896/(right-left),(height-68)/(bottom-top)),.74,1);
          room=Math.min(room,blend(1,fit,interest));
          const frame=(old,v,lo,hi,size,pad)=>{
            const a=pad-v+(v-lo)*room,b=size-pad-v+(v-hi)*room;
            return blend(old,a>b?(a+b)/2:clamp(old,a,b),interest);
          };
          shiftX=frame(shiftX,ball.x,left,right,1000,52);
          shiftY=frame(shiftY,ball.y,top,bottom,height,34);
          if(user&&(!shot||range>235)&&!s.setPiece){
            const px=blend(ball.x,user.x,Math.max(scale,room));
            shiftX=clamp(shiftX,54-px,946-px);
          }
        }
        // Limit the target's velocity first. The second stage rounds off
        // its arrival and departure at the boundary of the frustum.
        const rate=reset?1:1-Math.exp(-30*dt);
        const follow=(old,target,speed)=>reset?target:old+
          clamp((target-old)*rate,-speed*dt,speed*dt);
        aimX=follow(aimX,shiftX,shot&&range>235?340:675);
        aimY=follow(aimY,shiftY,590);
        aimScale=follow(aimScale,room,.75);
        panX=blend(panX,aimX,rate);panY=blend(panY,aimY,rate);
        scale=blend(scale,aimScale,rate);
        if(!fixed){
          ox=ball.x+(ox-ball.x)*scale+clamp(panX,38-ball.x,962-ball.x);
          oy=ball.y+(oy-ball.y)*scale+clamp(panY,32-ball.y,height-30-ball.y);
          focal*=scale;
        }
        // In landscape the virtual pad owns the lower right corner.
        // Pull back around the upper left, jointly scaling the WebGL
        // frustum, the labels and the inverse used for picking.
        let fit=1,ballFit=1;
        if(base.padX<1000){
          const edge=base.padX-19,bottom=base.padY-17;
          const clear=(q,strict,weight=1)=>{
            if(q.d<.2||q.x<=edge||q.y<=bottom)return;
            let required=Math.max(edge/q.x,bottom/q.y);
            if(!strict){
              const u=clamp(Math.max(q.x-1000,q.y-height)/86);
              required=blend(required,1,u*u*(3-2*u));
            }
            fit=Math.min(fit,blend(1,required,weight));
            if(strict)ballFit=Math.min(ballFit,required);
          };
          if(fixed)clear(point({x:P.right+P.netDepth/2,y:P.goalBottom}),true);
          else{
            clear(point(s.ball,(s.ball.z||0)+P.ball),true);
            if(active)clear(point(s.user),false);
            if(interest&&!team)clear(point({x,y:P.goalBottom}),false,interest);
          }
        }
        // Never snap the entire shot to a newly selected defender.
        // Ball clearance stays immediate, the rest eases into the cut.
        correction=reset?fit:Math.min(ballFit,Math.max(correction-.84*dt,
          Math.min(fit,1-(1-correction)*Math.exp(-3*dt))));
        ox*=correction;oy*=correction;focal*=correction;
      }else previous=null;
      // Store the four pinhole coefficients independently. Using the
      // same offsets in the GPU and CPU paths avoids rounding on resize.
      lens[0]=focal/500;lens[1]=2*focal/height;
      lens[2]=ox/500-1;lens[3]=1-2*oy/height;
      // A 32:9 wide shot can be >500 m away. Scale the depth
      // interval to keep the posts and their shadows on separate samples.
      const near=clamp(distance*.025,.2,5),far=Math.max(230,distance+165);
      depth[0]=(far+near)/(far-near);depth[1]=-2*far*near/(far-near);
    }
    return {point,world,inverse,adjust,eye,right,up,forward,lens,depth,
      get distance(){return distance},get height(){return height}};
  }
  return {create};
})();
