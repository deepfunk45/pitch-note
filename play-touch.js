// The stick, action buttons and canvas use Pointer Events, including simultaneous
// fingers. Suppress competing browser defaults without consuming pointer events.
window.bindPlayTouches=function(shell,signal){
  'use strict';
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
