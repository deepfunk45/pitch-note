// Occlusion checks use the same logical 1000-unit viewport as the camera.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
await import('./soccer.js');
await import('./live-hud.js');
function panel(name,x,y,w,h){
  const classes=new Set([name]);
  return {x,y,w,h,panel:{
    active:false,
    matches(selector){return this.active&&selector.includes(':active')},
    classList:{
      contains:c=>classes.has(c),remove:c=>classes.delete(c),
      toggle(c,on){if(on)classes.add(c);else classes.delete(c)}
    }
  }};
}
const has=(box,key='air-fade')=>box.panel.classList.contains(key);
const strip=panel('five-strip',150,130,280,58);
const score=panel('five-score',160,43,285,44);
const stick=panel('stick',103,430,140,140);
const actions=panel('actions',912,393,141,225);
const radar=panel('five-radar',500,457,160,100);
const panels=[strip,score,stick,actions,radar];
const hud=LiveHUD.create(),pt=src=>({k:1,...src});
const user={x:400,y:291},receiver={x:162,y:134};
const s={user,owner:user,phase:'play',eleven:true,radius:PitchScale.ball,
  ball:{x:410,y:280,z:0},hint:{receiver}};
assert(hud.protect(s,0,pt,panels));
assert(has(strip,'air-away')&&!has(strip));
strip.x=850;
receiver.x=910;
assert(!hud.protect(s,.4,pt,panels));
assert(has(strip)&&has(strip,'air-away'),'avoid jumping back and forth within one second');
user.x=165;user.y=143;
assert(!hud.protect(s,1.2,pt,panels),'occupied on both sides');
assert(has(strip)&&has(strip,'air-away'));
user.x=450;
assert(hud.protect(s,1.3,pt,panels));
assert(!has(strip)&&!has(strip,'air-away'));
strip.x=150;
s.hint=null;s.aim={receiver};receiver.x=109;receiver.y=418;
s.ball={x:500,y:446};
hud.protect(s,2,pt,panels);
assert(has(radar)&&has(stick)&&!has(actions));
stick.panel.active=true;
s.ball={x:650,y:446};
hud.protect(s,2.5,pt,panels);
assert(!has(radar)&&!has(stick),'active controls stay legible');
s.ball={x:160,y:230,z:127};
pt.atHeight=(src,h)=>({x:src.x,y:src.y-h*1.46});
hud.protect(s,3,pt,panels);
assert(has(score),'use the actual projected ball in 3D');
s.ball={x:525,y:270};s.flight={receiver:{x:92,y:132}};
hud.protect(s,4,pt,panels);
assert(has(strip,'air-away')&&!has(score));
s.phase='goal';
assert(hud.protect(s,4.2,pt,panels));
assert(!has(strip,'air-away')&&panels.every(box=>!has(box)));
for(const mode of [{drill:'loft'},{eleven:false},{replay:true},{phase:'restart'}]){
  hud.protect({...s,phase:'play',...mode},5,pt,panels);
  assert(!has(strip,'air-away')&&panels.every(box=>!has(box)));
}
console.log('✓ Occlusion, active thumb, both sides busy, projected ball, phases and cleanup');
