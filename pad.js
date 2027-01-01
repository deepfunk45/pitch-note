'use strict';
// Physical positions on a browser-standard pad, independent of button labels.
window.PlayPad=function(eleven=false){
  const actions=[[0,'pass'],[2,'shoot'],[3,'through'],[1,'cancel'],[9,'pause'],[8,'restart']];
  if(eleven)actions.push([5,'loft']);
  const deadZone=.16;
  let source=null,previous=[],blocked=[];
  function reset(){
    source=null;
    previous=[];
    blocked=[];
  }
  function poll(){
    const result={connected:false,x:0,y:0,dash:false,matchup:false,held:[],down:[],up:[]};
    let pad;
    try{
      // The browser may block this API in an embedded page.
      const pads=navigator.getGamepads?.();
      if(pads)for(const p of pads){
        if(p?.mapping==='standard'&&p.connected!==false){pad=p;break}
      }
    }catch{}
    const id=pad&&pad.index+':'+pad.id;
    // Emit one neutral frame on a controller swap to cancel a pending kick.
    if(!pad||(source!==null&&source!==id)){reset();return result}
    result.connected=true;
    const pressed=(i,threshold=.5)=>{
      const button=pad.buttons?.[i];
      return !!button?.pressed || button?.value>=threshold;
    };
    const x=pad.axes?.[0]||0,y=pad.axes?.[1]||0;
    const radius=Math.hypot(x,y);
    if(radius>deadZone&&Number.isFinite(radius)){
      const scale=(Math.min(radius,1)-deadZone)/((1-deadZone)*radius);
      result.x=x*scale;
      result.y=y*scale;
    }else{
      const dx=Number(pressed(15))-Number(pressed(14));
      const dy=Number(pressed(13))-Number(pressed(12));
      const length=Math.hypot(dx,dy)||1;
      result.x=dx/length;
      result.y=dy/length;
    }
    result.dash=pressed(7,.3);
    result.matchup=pressed(6,.3);
    if(source!==id){
      // A first press may only have been intended to connect or resume.
      source=id;
      previous=[];
      blocked=actions.filter(([i])=>pressed(i)).map(([,name])=>name);
    }
    for(const [i,name] of actions){
      if(pressed(i)){
        if(blocked.includes(name))continue;
        result.held.push(name);
        if(!previous.includes(name))result.down.push(name);
      }else{
        if(blocked.includes(name))blocked=blocked.filter(key=>key!==name);
        if(previous.includes(name))result.up.push(name);
      }
    }
    previous=result.held.slice();
    return result;
  }
  return {poll,reset};
};
