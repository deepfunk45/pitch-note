'use strict';
// The stick, action buttons and canvas use Pointer Events, including simultaneous
// fingers. Suppress competing browser defaults without consuming pointer events.
window.bindPlayTouches=function(shell,signal){
  let live=false;
  const options={capture:true,passive:false,signal};
  const stop=e=>{
    if(live&&e.cancelable)e.preventDefault();
  };
  const touch=e=>{
    if(!live||!e.cancelable)return;
    const target=e.target;
    // The roster is a click button over the pitch. Never suppress its single
    // tap, or those of pause, sound and other standard controls.
    if(e.touches.length>1||
       (target.closest('.game-card')&&!target.closest('.active-kit')))e.preventDefault();
  };
  for(const type of ['touchstart','touchmove','touchend']){
    shell.addEventListener(type,touch,options);
  }
  // WebKit can send its own gesture events in addition to Touch Events.
  for(const type of ['gesturestart','gesturechange','gestureend','dblclick',
                     'contextmenu','selectstart','dragstart']){
    shell.addEventListener(type,stop,options);
  }
  function setLive(value){
    live=!!value&&!signal.aborted;
    shell.classList.toggle('touch-play',live);
  }
  signal.addEventListener('abort',()=>setLive(false),{once:true});
  setLive(true);
  return setLive;
};

// One thumb owns the base until release. Remember the original contact in
// viewport pixels, independent of camera movement and the translated knob.
window.bindFloatingStick=function({stick,signal,enabled,move,release,dead,travel}){
  const card=stick.closest?.('.game-card');
  const on=(el,type,fn)=>el.addEventListener(type,fn,{signal});
  let origin=null;
  function left(e){
    if(!card||origin||card.closest('.pad-only'))return false;
    const rect=card.getBoundingClientRect();
    return e.clientX<rect.left+rect.width/2;
  }
  function start(e,x,y){
    if(origin||!enabled())return false;
    const box=stick.getBoundingClientRect();
    if(!box.width)return false;
    e.preventDefault();
    stick.setPointerCapture(e.pointerId);
    origin={id:e.pointerId,x,y,size:box.width};
    const dx=x-box.left-box.width/2,dy=y-box.top-box.height/2;
    stick.style.transform='translate('+dx+'px,'+dy+'px)';
    stick.classList.toggle('floating',true);
    move(0,0,true);
    return true;
  }
  function motion(e){
    if(!origin||origin.id!==e.pointerId||!enabled())return;
    const x=e.clientX-origin.x,y=e.clientY-origin.y,d=Math.hypot(x,y);
    const extent=Math.min(1,(d/origin.size-dead)/travel);
    if(extent<=0)move(0,0);
    else move(x/d*extent,y/d*extent);
  }
  function clear(){
    if(!origin)return;
    const {id}=origin;
    origin=null;
    stick.style.transform='';
    stick.classList.toggle('floating',false);
    if(stick.hasPointerCapture?.(id))stick.releasePointerCapture(id);
  }
  function finish(cancel){
    if(!origin)return;
    clear();release(cancel);
  }
  on(stick,'pointerdown',e=>{
    if(e.button===0)start(e,e.clientX,e.clientY);
  });
  // Landscape puts the controls in separate grid cells. Listen on the
  // card as well, so the empty space surrounding the base can start a run.
  if(card)on(card,'pointerdown',e=>{
    if(e.button===0&&e.target.matches('.game-card,.match-pad,.touch-hint,.ground')&&left(e))
      start(e,e.clientX,e.clientY);
  });
  on(stick,'pointermove',motion);
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    on(stick,type,e=>{if(origin?.id===e.pointerId)finish(type!=='pointerup')});
  }
  on(window,'resize',()=>finish(true));
  signal?.addEventListener('abort',clear,{once:true});
  // A short pitch tap still selects a player or sends a pass. Once a
  // touch moves out of tap slop, transfer capture using its original point.
  function candidate(e){
    if(e.pointerType==='touch'&&left(e))return {x:e.clientX,y:e.clientY};
  }
  function take(e,p){
    if(!p||Math.hypot(e.clientX-p.x,e.clientY-p.y)<6||!start(e,p.x,p.y))return false;
    motion(e);return true;
  }
  return {candidate,take,clear,cancel:()=>finish(true),get active(){return !!origin}};
};
