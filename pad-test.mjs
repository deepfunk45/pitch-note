// Exercise the browser's standard physical layout and alternate HID reports.
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
const code=readFileSync(new URL('./pad.js',import.meta.url),'utf8');
const store=new Map([['pitch-note:v1','keep']]);
const storage={getItem:key=>store.get(key),setItem:(k,v)=>store.set(k,v)};
let gamepad;
const load=(localStorage=storage)=>{
  const context={window:{},localStorage,navigator:{getGamepads:()=>[null,gamepad]}};
  runInNewContext(code,context);return context.window.PlayPad;
};
const device=(id,mapping='standard')=>({id,index:1,mapping,connected:true,
  axes:[0,0],buttons:Array.from({length:18},()=>({pressed:false,value:0}))});
let P=load();
assert.equal(P.label('loft'),'○ / A');
for(const [id,labels] of [
  ['DualSense Wireless Controller',['×','○','□','△','L1','R2']],
  ['Nintendo Switch 2 Pro Controller',['B','A','Y','X','L','ZR']],
  ['Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2069)',['B','A','Y','X','L','ZR']]
]){
  gamepad=device(id);
  const pad=P();
  assert.deepEqual(['pass','loft','shoot','through','switch','dash'].map(P.label),labels);
  gamepad.buttons[7].value=.8;
  assert(!pad.poll().dash,'connection press is ignored');
  gamepad.buttons[7].value=0;pad.poll();
  gamepad.buttons[7].value=.31;gamepad.buttons[4].pressed=true;
  const input=pad.poll();assert(input.dash&&input.down.includes('switch'));
  assert(!pad.poll().down.length);
}
const pad=P();
gamepad=device('DualSense Wireless Controller');pad.poll();
gamepad.buttons[2].pressed=true;assert(pad.poll().down.includes('shoot'));
gamepad=device('Nintendo Switch 2 Pro Controller');
gamepad.buttons[2].pressed=true;
const neutral=pad.poll();
assert(!neutral.connected&&!neutral.up.length);
assert(!pad.poll().down.length);
gamepad.buttons[2].pressed=false;assert(!pad.poll().up.length);

assert(P.assign('standard','shoot',0));
assert(P.assign('standard','dash',4));
assert(P.assign('standard','cancel',11));
P.prefs.autoHide=false;P.save();
P=load();
assert.equal(P.label('shoot'),'B');assert.equal(P.label('pass'),'Y');
assert.equal(P.label('dash'),'L');assert.equal(P.label('switch'),'ZR');
assert(!P.prefs.autoHide);
assert.equal(store.get('pitch-note:v1'),'keep');
const remapped=P();
remapped.poll();
gamepad.buttons[0].pressed=gamepad.buttons[4].pressed=true;
const input=remapped.poll();assert(input.dash&&input.down.includes('shoot'));
assert(!input.down.includes('pass')&&!input.down.includes('switch'));
assert(!P.assign('standard','shoot',15));
assert(!P.assign('standard','shoot',-1));
assert(!P.assign('standard','invalid',4));
assert(P.resetLayout('standard'));
assert.equal(P.label('shoot'),'Y');
assert(!remapped.poll().connected);
assert(!remapped.poll().down.length);
gamepad=device('057e-2069 Switch 2 Pro Controller','');
assert.equal(P.inspect().type,'switch');
assert(P.assign('switch','shoot',16));
const raw=P();raw.poll();gamepad.buttons[16].pressed=true;
assert(raw.poll().down.includes('shoot'));
gamepad=device('DualSense','');
assert.equal(P.label('shoot'),'#0');
gamepad=device('Pro Controller');
assert.equal(P.label('shoot'),'Y');
const broken=load({getItem:()=>'{',setItem:()=>{throw Error('quota')}});
assert(!broken.assign('standard','shoot',0));
assert.equal(broken.label('shoot'),'B');
const duplicate={...P.inspect().map,pass:2};
assert.equal(load({getItem:()=>JSON.stringify({maps:{standard:duplicate}})}).label('pass'),'B');
console.log('✓ PS5, Switch 2, raw button remapping, held inputs, safe swaps and persistent settings');
