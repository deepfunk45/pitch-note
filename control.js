// One input path for thumb buttons, keyboard, gamepad and touch assists.
// A passed-in clock keeps first-touch buffering independent of rendering FPS.
window.FootControls=function(s){
  const S=window.Soccer;
  let charging=null,queued=null,vector={x:0,y:0},lastAim=null,autoRun=false;
  const holds=new Map();
  const holding=kind=>Array.from(holds.values()).includes(kind);
  const facing=now=>Math.hypot(vector.x,vector.y)>.2?vector:
    lastAim && now-lastAim.at<125 ? lastAim : {x:0,y:0};
  function direction(x,y,now,fresh=false){
    if(fresh)lastAim=null;
    const len=Math.max(1,Math.hypot(x,y));
    if(Math.hypot(x,y)<.075)x=y=0;
    vector={x:x/len,y:y/len};
    if(x||y)lastAim={...vector,at:now};
    S.steer(s,vector.x,vector.y);
  }
  function support(){
    s.dash=holding('dash');
    if(s.type!==8||s.keeperMode||s.end)return;
    const press=holding('press'),match=holding('match');
    if(press||match){
      S.guard(s,press?'press':'match',vector);
      autoRun=true;
    }else if(autoRun){
      autoRun=false;
      S.guard(s,null);
      S.steer(s,vector.x,vector.y);
    }
  }
  function fire({kind,x,y,power}){
    if(s.end||s.flight)return false;
    if(kind==='shoot'){
      return S.shoot(s,S.stickAim(s,y),power);
    }
    const input=s.input;
    s.input={x,y};
    const receiver=S.choose(s);
    s.input=input;
    return S.pass(s,receiver,kind==='through',power);
  }
  function press(id,kind,now){
    if(s.keeperMode){
      if(!s.started&&['press','match','dash'].includes(kind))window.Goalkeeping.start(s);
      else if(kind==='match'||kind==='press')window.Goalkeeping.dive(s,kind==='match'?-1:1);
      return;
    }
    if(s.end||holds.has(id)||s.flight&&s.flight.kind!=='pass')return;
    if(kind==='dash'||kind==='match'||kind==='press'){
      holds.set(id,kind);
      support();return;
    }
    if(s.type===8 || !['pass','through','shoot'].includes(kind))return;
    if(!s.flight&&s.user!==s.owner){
      if(kind==='pass'||kind==='through')S.pass(s);
      return;
    }
    if(kind!=='shoot'&&!S.candidates(s).length)return;
    if(charging)holds.delete(charging.id);
    holds.set(id,kind);
    charging={id,kind,at:now};
    s.charge={kind,power:0};
  }
  function power(now){
    return Math.min(1,Math.max(0,now-charging.at-65)/(s.kid?820:635));
  }
  function lift(id,now,cancel=false){
    if(!holds.has(id))return;
    holds.delete(id);
    if(charging?.id===id){
      const {x,y}=facing(now);
      const kick={kind:charging.kind,x,y,power:power(now)};
      charging=s.charge=null;
      if(!cancel){
        // Keep the return pass when a shot is entered before the first
        // pass arrives. Other changes still replace the intended first touch.
        if(s.flight?.kind==='pass'){
          if(kick.kind==='shoot'&&queued&&queued.kind!=='shoot')queued.finish=kick;
          else queued=kick;
        }
        else fire(kick);
      }
    }
    support();
  }
  function update(now){
    if(s.end)return;
    support();
    if(charging){
      s.charge.power=power(now);
      s.charge.aimY=facing(now).y;
    }
    if(queued&&!s.flight){
      const kick=queued;
      queued=fire(kick) ? kick.finish||null : null;
    }
  }
  function clear(){
    holds.clear();s.dash=autoRun=false;
    if(s.type===8)S.guard(s,null);
    s.charge=lastAim=charging=queued=null;
    direction(0,0,0);
  }
  return {direction,press,lift,update,clear,holding,buffered:()=>queued?.kind};
};
