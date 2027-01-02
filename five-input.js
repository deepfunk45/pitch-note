'use strict';
// A single action map for the match. A button means what it meant on press:
// holding a tackle when possession changes must never release a pass or shot.
window.FiveInput=function({root,canvas,pad,s,enabled,pause,change,signal}){
  const F=window.Five,icon=window.Match.icon,gamepad=window.PlayPad();
  const txt=(adult,kid)=>s.kid?kid:adult;
  const on=(node,type,fn)=>node.addEventListener(type,fn,{signal});
  const buttons=['through','shoot','pass','dash'];
  if(s.eleven)buttons.push('loft');
  const words={loft:txt('浮き球','うかす'),tackle:'タックル',through:'スルー',shoot:'シュート',pass:'パス',dash:'ダッシュ',
    switch:txt('切替','かえる'),press:txt('プレス','よせる'),contain:txt('対応','ふさぐ')};
  const symbols={switch:'mix',press:'shield',contain:'shield'};
  const keys={x:'pass',z:'shoot',c:'through',shift:'dash',v:'loft',b:'chip'};
  const moves=['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'];
  const map={loft:'tackle',through:'switch',shoot:'contain',pass:'press',dash:'dash'};
  pad.innerHTML='<div class="stick" aria-hidden="true"><div class="knob">'+icon('move',25)+'</div></div>'+
    '<div class="touch-hint"></div><div class="actions">'+buttons.map(key=>
      '<button type="button" class="'+key+'-btn" data-five-key="'+key+'"></button>').join('')+'</div>';
  const stick=pad.querySelector('.stick'),knob=pad.querySelector('.knob');
  const hint=pad.querySelector('.touch-hint'),actions=pad.querySelector('.actions');
  const controls=[...actions.children],held=new Map(),pointers=new Map(),arrows=new Set();
  let vector={x:0,y:0},lastAim,drag,charging,queued,connected=false,padMoving=false;
  let attack,penalty,locked,boundary;
  const shootButton=controls.find(b=>b.dataset.fiveKey==='shoot');
  const isPenalty=()=>s.setPiece?.kind==='penalty'&&s.setPiece.team===0;
  const longTap=380;
  const attacking=()=>s.possession===0&&s.flight?.kind!=='loose';
  const passInFlight=()=>s.flight?.kind==='pass'&&s.flight.receiver?.team===0;
  const waitingFor=()=>passInFlight()?s.flight.receiver:s.owner;
  const canQueueRun=()=>s.eleven&&!s.drill&&passInFlight()&&s.flight.receiver===s.user&&!s.user.gk;
  // In a crowded XI lock a tap to the player (or role label) at touch-down.
  const lockTap=()=>s.level===0||s.eleven;
  const down=kind=>{for(const k of held.values())if(k===kind)return true;return false};
  function flags(){
    s.press=!attack&&down('press');
    s.contain=!attack&&down('contain');
    s.dash=down('dash');
  }
  let lifted=false;
  function light(){
    const chip=!!(attack&&charging?.chip);
    if(lifted!==chip){
      lifted=chip;
      shootButton.classList.toggle('chipping',chip);
      if(attack)shootButton.innerHTML=icon(chip?'loft':'shoot',19)+'<span>'+(chip?'ループ':words.shoot)+'</span>';
    }
    for(const b of controls){
      const key=b.dataset.fiveKey;
      b.classList.toggle('pressed',down(attack?key:map[key]));
      b.classList.toggle('buffered',queued?.kind===key);
    }
  }
  function hintText(){
    hint.innerHTML=(connected?icon('controller',18):'')+
      (attack&&boundary==='throwIn'?txt('味方をタップして両手で投げよう。','なかまを タップ！'):
      attack&&boundary==='corner'&&s.eleven?txt('「クロス」でゴール前へ。「パス」でショートコーナー。','「うかす」で ゴールまえへ！'):
      attack?txt('味方をタップでパス。右のゴールを狙おう。','なかまに パス！ みぎに シュート！'):
      txt('対応で進路をふさぎ、プレスで奪おう。','ふさいで から よせよう！'));
  }
  function sync(){
    // Allow a queued one-touch finish as the first manual pass arrives.
    const next=s.setPiece?.boundary?s.setPiece.kind:null;
    const lock=attacking()&&(next==='throwIn'||next==='kickIn'||
      (s.passFirst&&F.needsPass(s)&&!(passInFlight()&&s.flight.manual)));
    if(locked!==lock){locked=lock;shootButton.disabled=lock}
    if(attack===attacking()&&penalty===isPenalty()&&boundary===next)return;
    boundary=next;
    penalty=isPenalty();
    attack=attacking();
    // A tap on a teammate must not become a change of defender (or vice versa).
    if(lockTap()||drag?.shot)drag=null;
    charging=queued=null;
    if(s.aim)F.aim(s,null,0,vector);
    for(const [id,kind] of held)if(kind!=='dash')held.delete(id);
    actions.dataset.mode=attack?'attack':'defend';
    for(const b of controls){
      const key=b.dataset.fiveKey,kind=attack?key:map[key];
      const throwing=attack&&boundary==='throwIn';
      b.disabled=key==='shoot'?locked:!!penalty||throwing&&key!=='pass';
      const label=throwing&&key==='pass'?txt('投げる','なげる'):
        attack&&boundary==='corner'&&key==='loft'?txt('クロス','うかす'):words[kind];
      b.innerHTML=icon(symbols[kind]||kind,19)+'<span>'+label+'</span>';
    }
    flags();hintText();light();
  }
  sync();
  const aim=ms=>Math.hypot(vector.x,vector.y)>.18?vector:
    lastAim&&ms-lastAim.time<125?lastAim.vector:{x:0,y:0};
  const power=ms=>Math.max(0,Math.min(1,(ms-charging.start-60)/(s.kid?800:625)));
  // Share the input that would actually be released with the live hint.
  // A queued first-time kick belongs to this receiver, even if the stick
  // has since been moved to line up the next run.
  function intent(ms=performance.now()){
    const next=passInFlight()&&(queued||charging);
    return {vector:aim(ms),next:next&&next.player===waitingFor()?next.kind:null};
  }
  // Use a separate copy for the strike. Carrying the modifier over to a
  // movement vector would also change the next queued shot.
  const strike=(pending,ms)=>pending.chip?{...aim(ms),chip:true}:aim(ms);
  const canChip=()=>s.eleven&&attack&&!s.setPiece&&!s.kickoffTaker&&!s.ballControl?.corner&&
    (!s.drill||s.drill==='chip')&&(passInFlight()||s.ball.z<.45*window.PitchScale.unit);
  function cancelKick(){
    if(charging)held.delete(charging.id);
    charging=queued=null;
    if(s.aim)F.aim(s,null);
    light();
  }
  function fire(k){
    if(!s.flight&&s.owner?.team===0&&s.owner===k.player){
      F.kick(s,k.kind,k.power,k.vector,k.receiver,k.goalY);
    }
  }
  function finishPass(){
    if(!queued)return;
    const k=queued;queued=null;
    if(enabled())fire(k);
    light();
  }
  function order(kind,power,vector,receiver=null,goalY=null){
    const player=waitingFor();
    if(!player||player.team!==0||player.gk||player===receiver)return;
    const kick={kind,power,vector,receiver,goalY,player};
    if(passInFlight()){
      if(s.target&&canQueueRun())F.direction(s,0,0);
      queued=kick;
    }
    else fire(kick);
  }
  function press(id,key,ms){
    if(!enabled()||held.has(id))return;
    sync();
    const chip=key==='chip';
    if(chip){
      if(!canChip())return;
      key='shoot';
    }
    if(penalty&&key!=='shoot'||locked&&key==='shoot'||attack&&boundary==='throwIn'&&key!=='pass')return;
    if(!attack&&key==='loft'&&!s.eleven)return; // No tackles on the small pitch.
    const kind=attack?key:map[key];
    if(kind==='tackle')F.tackle(s);
    else if(kind==='switch')change();
    else if(attack&&kind!=='dash'){
      const player=waitingFor();
      if(!player||player.team!==0||player.gk)return;
      if(charging)held.delete(charging.id);
      queued=null;
      charging={id,kind,start:ms,player,chip};
    }
    held.set(id,kind);
    flags();light();
  }
  function release(id,cancel=false,ms=performance.now()){
    if(!held.delete(id))return;
    if(charging?.id===id){
      const pending=charging,p=power(ms);
      charging=null;
      F.aim(s,null,0,vector);
      if(!cancel&&enabled()&&attacking()&&waitingFor()===pending.player)
        order(pending.kind,p,strike(pending,ms));
    }
    flags();light();
  }
  // Each finger is independently captured. Sliding between buttons cancels the
  // first command, so a sprint can turn into a shot without lifting the thumb.
  on(actions,'pointerdown',e=>{
    const b=e.target.closest('[data-five-key]');
    if(!b||e.button!==0||!enabled())return;
    e.preventDefault();
    actions.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,b.dataset.fiveKey);
    press(e.pointerId,b.dataset.fiveKey,performance.now());
    if(charging?.id===e.pointerId&&charging.kind==='shoot'&&canChip())
      charging.origin={x:e.clientX,y:e.clientY};
  });
  function flick(e){
    if(!charging?.origin||charging.id!==e.pointerId)return;
    const up=charging.origin.y-e.clientY,side=Math.abs(charging.origin.x-e.clientX);
    // Require an intentional upward motion. A small return toward the
    // thumb doesn't cancel the gesture, but sliding back to the start does.
    const active=canChip()&&(charging.chip?up>=14:up>=32&&up>side*1.1);
    if(charging.chip!==active){charging.chip=active;light()}
  }
  on(actions,'pointermove',e=>{
    const id=e.pointerId;
    if(!pointers.has(id)||!enabled())return;
    flick(e);
    const b=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-five-key]');
    if(!b||!actions.contains(b)||b.dataset.fiveKey===pointers.get(id))return;
    release(id,true);
    pointers.set(id,b.dataset.fiveKey);
    press(id,b.dataset.fiveKey,performance.now());
  });
  on(actions,'click',e=>{
    const b=e.target.closest('[data-five-key]');
    if(!b||e.detail||!enabled())return;
    press('click',b.dataset.fiveKey,performance.now());release('click');
  });
  function direct(x,y,fresh=false){
    if(fresh)lastAim=null;
    const length=Math.max(1,Math.hypot(x,y));
    vector={x:x/length,y:y/length};
    if(x||y)lastAim={time:performance.now(),vector};
    knob.style.transform='translate('+(vector.x*49)+'%,'+(vector.y*49)+'%)';
    stick.classList.toggle('active',!!(x||y));
    F.direction(s,vector.x,vector.y);
  }
  const thumb=window.bindFloatingStick({
    stick,signal,enabled,move:direct,release:cancel=>axis(cancel),
    dead:s.eleven?.035:.05,travel:s.eleven?.22:.28
  });
  const axis=(fresh=false)=>direct(
    Number(arrows.has('arrowright')||arrows.has('d'))-Number(arrows.has('arrowleft')||arrows.has('a')),
    Number(arrows.has('arrowdown')||arrows.has('s'))-Number(arrows.has('arrowup')||arrows.has('w')),fresh);
  const point=e=>window.Broadcast.touch(canvas,e);
  function teammate(p){
    const eligible=q=>!q.gk||(s.eleven&&attacking());
    if(s.eleven&&p.badge&&eligible(p.badge))return p.badge;
    const dist=q=>window.Broadcast.playerDistance(canvas,q,p);
    const radius=s.eleven?Math.max(s.kid?13:11,Math.min(36,(s.level===0?15:11)/p.scale)):
      Math.max(s.kid?61:52,s.level===0?22/p.scale:0);
    let nearest=null,best=radius;
    for(const q of s.teams[0]){
      if(!eligible(q))continue;
      const d=dist(q);
      if(d<best){nearest=q;best=d}
    }
    return nearest;
  }
  function inGoal(p,player){
    if(!attack||locked)return false;
    if(!s.eleven)return p.x>878&&p.y>245&&p.y<443;
    const g=window.PitchScale;
    if(player&&(p.badge===player||p.x<g.right&&window.Broadcast.playerDistance(canvas,player,p)<10))return false;
    const pad=Math.min(18,Math.max(4,8/p.scale));
    return p.x>=g.right-pad&&p.y>=g.goalTop-g.goalHeight-pad&&p.y<=g.goalBottom+pad;
  }
  function placement(p,precise){
    const g=window.PitchScale;
    const reach=F.shotReach(s);
    // Tapping near the centre on easy asks for help.
    // Sliding explicitly selects a spot, including straight down the middle.
    if(!precise&&!s.level&&Math.abs(p.y-344)<=(s.eleven?g.halfGoal*.24:20))return null;
    return Math.max(344-reach,Math.min(344+reach,p.y));
  }
  function moveTo(p){
    // Like a one-touch pass, use the last confirmed command. A drag
    // started for a different receiver cannot redirect the new one.
    if(canQueueRun()&&queued){queued=null;light()}
    F.run(s,p.x,p.y);
  }
  function tap(p,player,loft=false){
    sync();
    if(penalty)return;
    if(player){
      if(!attack)F.select(s,player);
      else if(player===waitingFor()){cancelKick();direct(0,0,true)}
      else order(loft?'loft':'pass',loft?.55:.28,{x:0,y:0},player);
    }else moveTo(p);
  }
  on(canvas,'pointerdown',e=>{
    if(!enabled()||drag||e.button!==0)return;
    e.preventDefault();
    canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
    sync();
    const p=point(e),player=lockTap()?teammate(p):null;
    drag={id:e.pointerId,p,origin:thumb.candidate(e),start:performance.now(),moved:false,player,source:waitingFor()};
    if(!charging&&inGoal(p,player)){
      drag.shot=true;drag.goalY=placement(p,false);
    }
  });
  on(canvas,'pointermove',e=>{
    if(!enabled()||e.pointerId!==drag?.id)return;
    if(lockTap()&&attack!==attacking()){sync();return}
    const p=point(e);
    if(drag.shot){
      // Keep the selected line fixed as the camera pans beneath a still
      // finger. A deliberate vertical slide refines a small phone target.
      const dy=p.sy-drag.p.sy;
      if(drag.moved||Math.abs(dy)*drag.p.pixelScale>3){
        drag.moved=true;
        drag.goalY=placement({y:drag.p.y+dy*drag.p.pixelScale/drag.p.scale},true);
      }
      drag.cancel=(drag.p.sx-p.sx)*drag.p.pixelScale>46;
      if(drag.cancel&&drag.preview){drag.preview=false;F.aim(s,null)}
      return;
    }
    if(!drag.preview&&thumb.take(e,drag.origin)){drag=null;return}
    const threshold=lockTap()?Math.max(18,(s.level===0?11:8)/drag.p.pixelScale):18;
    if(Math.hypot(drag.p.sx-p.sx,drag.p.sy-p.sy)>threshold)drag.moved=true;
    if(drag.moved){
      if(drag.preview){drag.preview=false;F.aim(s,null,0,vector)}
      if(!s.setPiece&&(!s.eleven||!attack||drag.source===waitingFor()))moveTo(p);
    }
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture']){
    on(actions,name,e=>{
      if(name==='pointerup')flick(e);
      if(pointers.delete(e.pointerId))release(e.pointerId,name!=='pointerup');
    });
    on(canvas,name,e=>{
      if(drag?.id!==e.pointerId)return;
      const {moved,p,player,source,start,preview,shot,goalY,cancel}=drag;drag=null;
      if(preview)F.aim(s,null,0,vector);
      if(name!=='pointerup'||!enabled())return;
      if(lockTap()&&attack!==attacking()){sync();return}
      if(shot){
        if(!cancel&&!charging&&attack&&source===waitingFor())order('shoot',.55,{},null,goalY);
        return;
      }
      const end=point(e);
      if(moved){if(!s.setPiece&&(!s.eleven||!attack||source===waitingFor()))moveTo(end)}
      else if(!lockTap())tap(end,teammate(end));
      else if(!attack||source===waitingFor())tap(p,player,s.eleven&&performance.now()-start>=longTap);
    });
  }
  on(window,'keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.target.closest?.('input,textarea,select,[contenteditable],dialog')||document.querySelector('dialog[open]'))return;
    const key=e.key.toLowerCase();
    if((key==='p'||key==='escape')&&s.phase==='play'){
      e.preventDefault();if(!e.repeat)pause();return;
    }
    if(key==='backspace'&&enabled()&&(queued||charging||s.target&&canQueueRun())){
      e.preventDefault();cancelKick();
      if(s.target&&canQueueRun())direct(0,0,true);
      return;
    }
    if(!enabled()||!(moves.includes(key)||Object.hasOwn(keys,key)))return;
    if(key!=='shift')e.preventDefault();
    if(e.repeat)return;
    if(keys[key])press(key,keys[key],performance.now());
    else {arrows.add(key);if(!thumb.active)axis()}
  });
  on(window,'keyup',e=>{
    const key=e.key.toLowerCase();
    release(key);
    if(arrows.delete(key)&&!thumb.active&&enabled())axis();
  });
  function clear(){
    held.clear();pointers.clear();arrows.clear();
    thumb.clear();drag=lastAim=charging=queued=null;padMoving=false;
    gamepad.reset();flags();light();
    direct(0,0);
    F.aim(s,null,0,vector);
  }
  function poll(ms=performance.now()){
    // A button used to assign a command must not resume the match on close.
    if(document.querySelector('#pad-dialog[open]')){gamepad.reset();return}
    const g=gamepad.poll();
    if(connected!==g.connected){
      connected=g.connected;hintText();
      if(!connected&&enabled()){clear();pause();return}
      // The touch controls may vanish before their captured pointers lift.
      if(connected){
        for(const id of pointers.keys())release(id,true);
        pointers.clear();
        thumb.cancel();
      }
    }
    if(s.phase==='play'&&g.down.includes('pause')){pause();return}
    if(!enabled())return;
    sync();
    flags();
    if(g.connected){
      if(g.down.includes('cancel')){clear();return}
      if(!thumb.active&&!arrows.size){
        if(g.x||g.y){direct(g.x,g.y);padMoving=true}
        else if(padMoving){direct(0,0);padMoving=false}
      }
      // Through also changes defenders. Two simultaneous edges still select once.
      if(!attack&&g.down.includes('switch')&&!g.down.includes('through'))change();
      for(const k of g.down)if(buttons.includes(k)||k==='loft')press('pad-'+k,k,ms);
      if(charging?.id==='pad-shoot'&&!charging.chip&&canChip()&&g.held?.includes('switch')){
        charging.chip=true;light();
      }
      for(const k of g.up)release('pad-'+k,false,ms);
      if(g.dash)press('pad-dash','dash',ms);else release('pad-dash');
      if(!attack&&g.matchup)press('pad-contain','shoot',ms);else release('pad-contain');
    }
    if(queued&&!passInFlight())finishPass();
    if(drag?.shot&&!drag.cancel&&!charging&&!s.flight&&attack&&drag.source===s.owner){
      drag.preview=true;F.aim(s,'shoot',.55,{},null,drag.goalY);
    }else if(s.eleven&&attack&&!penalty&&drag&&!drag.shot&&!drag.moved&&drag.player&&drag.source===s.owner&&
        drag.player!==s.owner&&!charging&&ms-drag.start>=longTap){
      drag.preview=true;F.aim(s,'loft',.55,{},drag.player);
    }
    if(charging){
      if(charging.player!==waitingFor())release(charging.id,true);
      else if(!s.flight)F.aim(s,charging.kind,power(ms),strike(charging,ms));
    }
  }
  return {poll,clear,finishPass,intent,get connected(){return connected}};
};
