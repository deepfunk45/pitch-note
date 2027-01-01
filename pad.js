'use strict';
// Standard Gamepad indices are physical positions, including on Nintendo pads.
// Keep input edges local to each game. The settings screen only reads snapshots.
window.PlayPad=(()=>{
  const defaults={shoot:2,loft:1,pass:0,through:3,dash:7,switch:4,matchup:6,cancel:5,pause:9,restart:8};
  const actions=Object.keys(defaults);
  const names={
    ps:['×','○','□','△','L1','R1','L2','R2','Create','Options','L3','R3'],
    switch:['B','A','Y','X','L','R','ZL','ZR','−','＋','L3','R3']
  };
  // HID reports without a browser mapping vary across operating systems.
  // Keep their button numbers editable and separate from standard bindings.
  const layouts={
    standard:defaults,
    ps:{...defaults,shoot:0,loft:2,pass:1},
    switch:{...defaults,shoot:3,loft:0,pass:1,through:2}
  };
  const key='pitch-note:controller:v1';
  const prefs={autoHide:true,labels:'auto',maps:{}};
  const valid=i=>Number.isInteger(i)&&i>=0&&i<64;
  try{
    const saved=JSON.parse(localStorage.getItem(key));
    if(saved?.autoHide===false)prefs.autoHide=false;
    if(Object.hasOwn(names,saved?.labels))prefs.labels=saved.labels;
    for(const type of Object.keys(layouts)){
      const map=saved?.maps?.[type];
      if(map&&actions.every(a=>valid(map[a])&&(type!=='standard'||map[a]<12))&&
          new Set(actions.map(a=>map[a])).size===actions.length){
        prefs.maps[type]=Object.fromEntries(actions.map(a=>[a,map[a]]));
      }
    }
  }catch{}
  function save(){
    try{localStorage.setItem(key,JSON.stringify(prefs));return true}catch{return false}
  }
  function assign(type,action,index){
    if(!Object.hasOwn(layouts,type)||!actions.includes(action)||!valid(index)||type==='standard'&&index>=12)return false;
    const map={...(prefs.maps[type]||layouts[type])};
    const other=actions.find(a=>map[a]===index);
    if(other)map[other]=map[action];
    map[action]=index;
    prefs.maps[type]=map;
    return save();
  }
  function resetLayout(type){
    delete prefs.maps[type];
    return save();
  }
  function identify(id){
    if(/nintendo|switch|\bpro controller\b|057e/i.test(id))return 'switch';
    if(/dual\s?sense|playstation|\bps5\b|054c|^wireless controller/i.test(id))return 'ps';
    return 'standard';
  }
  function inspect(){
    let device=null,state='waiting',family='standard';
    try{
      if(typeof navigator.getGamepads!=='function')state='unavailable';
      else for(const pad of navigator.getGamepads()||[]){
        if(!pad||pad.connected===false)continue;
        const kind=identify(pad.id||'');
        if(pad.mapping!=='standard'&&(kind==='standard'||!(pad.buttons?.length>=8))){
          state='unsupported';continue;
        }
        device=pad;family=kind;state='connected';break;
      }
    }catch{state='unavailable'}
    const type=device&&device.mapping!=='standard'?family:'standard';
    const labels=prefs.labels==='auto'?family:prefs.labels;
    return {device,state,family,type,labels,map:prefs.maps[type]||layouts[type]};
  }
  function button(index,info){
    if(info.type!=='standard'||index>=12)return '#'+index;
    return names[info.labels]?.[index]||names.ps[index]+' / '+names.switch[index];
  }
  const label=action=>{const info=inspect();return button(info.map[action],info)};
  function pressed(device,index,threshold=.5){
    const b=device.buttons?.[index];
    return !!b?.pressed||b?.value>=threshold;
  }
  function PlayPad(){
    let source=null,previous=[],blocked=new Set(),bindings;
    function reset(){
      source=null;previous=[];blocked.clear();
    }
    function poll(){
      const result={connected:false,x:0,y:0,dash:false,matchup:false,held:[],down:[],up:[]};
      const {device:pad,map,type}=inspect();
      const id=pad&&pad.index+':'+pad.id;
      // Let the game cancel any pending kick before a controller swap.
      if(!pad||source!==null&&(source!==id||bindings!==map)){reset();return result}
      result.connected=true;
      const x=pad.axes?.[0]||0,y=pad.axes?.[1]||0;
      const radius=Math.hypot(x,y),deadZone=.16;
      if(radius>deadZone&&Number.isFinite(radius)){
        const scale=(Math.min(radius,1)-deadZone)/((1-deadZone)*radius);
        result.x=x*scale;result.y=y*scale;
      }else if(type==='standard'){
        const dx=Number(pressed(pad,15))-Number(pressed(pad,14));
        const dy=Number(pressed(pad,13))-Number(pressed(pad,12));
        const length=Math.hypot(dx,dy)||1;
        result.x=dx/length;result.y=dy/length;
      }
      for(const name of actions){
        const trigger=name==='dash'||name==='matchup';
        const active=pressed(pad,map[name],trigger ? .3 : .5);
        // The first button press often only wakes or pairs the device.
        if(!source&&active)blocked.add(name);
        if(!active)blocked.delete(name);
        if(blocked.has(name))continue;
        if(trigger){result[name]=active;continue}
        if(active){
          result.held.push(name);
          if(!previous.includes(name))result.down.push(name);
        }else if(previous.includes(name))result.up.push(name);
      }
      previous=result.held.slice();source=id;bindings=map;
      return result;
    }
    return {poll,reset};
  }
  return Object.assign(PlayPad,{actions,inspect,button,label,pressed,prefs,save,assign,resetLayout});
})();
