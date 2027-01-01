// Check fullscreen, page lifecycle and touch visibility with and without the native API.
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
class Element extends EventTarget {
  dataset={}; attrs={}; children=[]; classes=new Set();
  classList={contains:v=>this.classes.has(v),toggle:(v,on)=>on?this.classes.add(v):this.classes.delete(v)};
  setAttribute(key,value){this.attrs[key]=value}
  before(el){this.previous=el}
  prepend(el){this.children.unshift(el)}
  append(el){this.children.push(el)}
  querySelector(q){return this[q]}
  fire(name){this.dispatchEvent(new Event(name))}
}
const window=new Element(),document=new Element(),root=new Element();
document.createElement=()=>new Element();
document.body=new Element();document.documentElement=root;document['#pad-dialog']=new Element();
window.Match={icon:name=>name};
let device=null,check;
const context={window,document,navigator:{getGamepads:()=>[device],userAgent:'iPhone'},
  matchMedia:()=>({matches:false}),setInterval:fn=>{check=fn},setTimeout:()=>{}};
for(const file of ['pad','pad-ui'])runInNewContext(readFileSync(new URL('./'+file+'.js',import.meta.url),'utf8'),context);
const UI=window.PadUI;
for(const mode of ['native','rejected','missing']){
  const shell=new Element(),tools=new Element(),pause=new Element(),controller=new AbortController();
  shell['.five-tools,.game-tools']=tools;
  tools['[data-pause]']=pause;
  document.exitFullscreen=()=>{document.fullscreenElement=null;document.fire('fullscreenchange')};
  root.requestFullscreen=mode==='missing'?undefined:async()=>{
    if(mode==='rejected')throw Error('NotAllowedError');
    document.fullscreenElement=root;document.fire('fullscreenchange');
  };
  let focus=false;
  UI.mount(shell,false,controller.signal,value=>{focus=value});
  assert(!shell.classes.has('pad-only'));
  device={id:'DualSense',index:0,mapping:'standard',buttons:[]};window.fire('gamepadconnected');
  assert(shell.classes.has('pad-only'));assert(!tools.children[0].hidden);
  window.PlayPad.prefs.autoHide=false;check();assert(!shell.classes.has('pad-only'));
  window.PlayPad.prefs.autoHide=true;check();assert(shell.classes.has('pad-only'));
  device=null;window.fire('gamepaddisconnected');
  assert(!shell.classes.has('pad-only'));assert(tools.children[0].hidden);
  const btn=pause.previous;
  btn.fire('click');await new Promise(setImmediate);
  assert(focus&&UI.expanded()&&shell.classes.has('pitch-expanded'));
  assert.equal(btn.attrs['aria-pressed'],'true');
  if(mode==='native')document.exitFullscreen();
  else{assert(shell.children.at(-1).textContent.includes('ホーム画面'));btn.fire('click')}
  assert(!focus&&!UI.expanded());assert.equal(btn.attrs['aria-pressed'],'false');
  btn.fire('click');await new Promise(setImmediate);controller.abort();
  assert(!UI.expanded()&&!document.fullscreenElement);
}
console.log('✓ Touch visibility, connection events, native fullscreen, iPhone fallback and cleanup');
