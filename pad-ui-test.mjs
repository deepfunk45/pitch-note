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
  fire(name,props){this.dispatchEvent(Object.assign(new Event(name),props))}
  contains(el){return el===this}
  focus(){document.activeElement=this}
  remove(){this.removed=true}
}
const window=new Element(),document=new Element(),root=new Element();
document.createElement=()=>new Element();
document.body=new Element();document.documentElement=root;document['#pad-dialog']=new Element();
window.Match={icon:name=>name};
const orientation=new Element(),timers=new Map();
let device=null,check,id=0;
function idle(){
  const entries=[...timers].filter(([,t])=>t.delay===3000);
  assert.equal(entries.length,1);
  for(const [key,t] of entries){timers.delete(key);t.fn()}
}
const context={window,document,navigator:{getGamepads:()=>[device],userAgent:'iPhone'},
  matchMedia:q=>q.includes('orientation')?orientation:{matches:false},setInterval:fn=>{check=fn},
  setTimeout(fn,delay){timers.set(++id,{fn,delay});return id},
  clearTimeout(key){timers.delete(key)}};
for(const file of ['pad','pad-ui'])runInNewContext(readFileSync(new URL('./'+file+'.js',import.meta.url),'utf8'),context);
const UI=window.PadUI;
for(const mode of ['native','deferred','rejected','missing','standalone','race','disabled','throw','unsupported','webkit']){
  const desktop=['deferred','race','disabled','throw','unsupported','webkit'].includes(mode);
  context.navigator.userAgent=desktop?'Chrome':'iPhone';
  document.fullscreenEnabled=mode!=='disabled';
  orientation.matches=true;
  context.navigator.standalone=mode==='standalone';
  const shell=new Element(),tools=new Element(),pause=new Element(),controller=new AbortController();
  shell['.five-tools,.game-tools']=tools;
  const canvas=shell['.ground canvas']=new Element();
  canvas.getBoundingClientRect=()=>({right:844,top:0});
  shell['.actions']={getBoundingClientRect:()=>shell.classes.has('pad-only')?
    {width:0}:{width:123,left:674,top:242}};
  tools['[data-pause]']=pause;
  document.exitFullscreen=()=>{document.fullscreenElement=null;document.fire('fullscreenchange')};
  let navigation,rejectFirst,grant;
  root.webkitRequestFullscreen=undefined;
  root.requestFullscreen=['missing','standalone'].includes(mode)?undefined:async options=>{
    navigation=options.navigationUI;
    if(mode==='rejected')throw Error('NotAllowedError');
    document.fullscreenElement=root;document.fire('fullscreenchange');
  };
  if(mode==='deferred')root.requestFullscreen=options=>{
    navigation=options.navigationUI;
    return new Promise(resolve=>{grant=()=>{
      document.fullscreenElement=root;document.fire('fullscreenchange');resolve();
    }});
  };
  if(mode==='race')root.requestFullscreen=options=>{
    assert(!UI.expanded(),'request made directly on click');
    navigation=options.navigationUI;
    if(!rejectFirst)return new Promise((resolve,reject)=>{rejectFirst=reject});
    document.fullscreenElement=root;document.fire('fullscreenchange');
  };
  if(mode==='disabled'||mode==='throw')root.requestFullscreen=options=>{
    navigation=options.navigationUI;throw Error('unavailable');
  };
  if(mode==='unsupported'||mode==='webkit')root.requestFullscreen=undefined;
  if(mode==='webkit')root.webkitRequestFullscreen=function(){
    assert.equal(this,root);document.fullscreenElement=this;document.fire('webkitfullscreenchange');
  };
  let focus=false,resizes=0;
  UI.mount(shell,controller.signal,{focusView:value=>{focus=value},resize:()=>resizes++});
  assert(!shell.classes.has('pad-only'));
  device={id:'DualSense',index:0,mapping:'standard',buttons:[]};window.fire('gamepadconnected');
  assert(shell.classes.has('pad-only'));assert(!tools.children[0].hidden);
  window.PlayPad.prefs.autoHide=false;check();assert(!shell.classes.has('pad-only'));
  window.PlayPad.prefs.autoHide=true;check();assert(shell.classes.has('pad-only'));
  device=null;window.fire('gamepaddisconnected');
  assert(!shell.classes.has('pad-only'));assert(tools.children[0].hidden);
  const btn=pause.previous;
  const checkView=(icon,action)=>{
    assert.equal(btn.innerHTML,icon,mode);
    assert.equal(btn.title,action,mode);
    assert.equal(btn.attrs['aria-label'],action,mode);
  };
  checkView('expand','全画面表示');
  btn.fire('click');await new Promise(setImmediate);
  if(mode==='deferred'){
    checkView('windowed','ブラウザ内の拡大を終了');
    grant();await new Promise(setImmediate);
  }
  if(document.fullscreenElement)checkView('shrink','全画面を終了');
  else checkView('windowed','ブラウザ内の拡大を終了');
  assert(focus&&UI.expanded()&&shell.classes.has('pitch-expanded'));
  assert.equal(canvas.dataset.immersive,'true');assert.equal(resizes,1);
  assert.equal(canvas.dataset.padRight,'184');assert.equal(canvas.dataset.padTop,'232');
  assert.equal(document.activeElement,canvas);
  if(root.requestFullscreen)assert.equal(navigation,'hide');
  if(mode==='disabled'||mode==='throw'||mode==='unsupported'){
    const hint=shell.children.at(-1);
    assert(!hint.removed);
    if(mode==='disabled')shell.fire('pointerdown');
    else if(mode==='throw')window.fire('keydown',{key:'x'});
    else {
      const entry=[...timers.values()].find(t=>t.delay===3800);
      assert(entry);entry.fn();
    }
    assert(hint.removed&&UI.expanded());
  }
  const quiet=()=>shell.classes.has('tools-quiet');
  idle();assert(quiet());
  shell.fire('pointermove',{pointerType:'touch'});assert(quiet());
  shell.fire('pointermove',{pointerType:'mouse'});assert(!quiet());
  idle();tools.children.at(-1).fire('click');assert(!quiet());
  idle();window.fire('keydown',{key:'Tab'});assert(!quiet());
  idle();orientation.matches=false;orientation.fire('change');
  assert(!quiet()&&!canvas.dataset.immersive&&UI.expanded());
  orientation.matches=true;orientation.fire('change');
  assert.equal(canvas.dataset.immersive,'true');assert.equal(resizes,3);
  device={id:'Switch 2 Pro Controller',index:0,mapping:'standard',buttons:[]};
  window.fire('gamepadconnected');
  assert(!canvas.dataset.padRight&&!canvas.dataset.padTop&&canvas.dataset.immersive);
  device=null;window.fire('gamepaddisconnected');
  assert.equal(canvas.dataset.padRight,'184');
  assert.equal(btn.attrs['aria-pressed'],'true');
  if(mode==='race'){
    btn.fire('click');btn.fire('click');
    rejectFirst(Error('late refusal'));await new Promise(setImmediate);
    assert.equal(document.fullscreenElement,root);
    assert.equal(shell.children.length,0);
    assert(UI.expanded());
    document.exitFullscreen();
    checkView('expand','全画面表示');
  }else if(['native','deferred','webkit'].includes(mode))document.exitFullscreen();
  else if(desktop){
    const text=shell.children.at(-1).textContent;
    assert(text.includes('ブラウザ内で最大表示'));
    assert(text.includes(mode==='disabled'?'無効':mode==='unsupported'?'未対応':'切り替えられません'));
    btn.fire('click');
  }
  else if(mode==='standalone'){
    assert.equal(shell.children.length,0);
    document['dialog[open]']=true;
    window.fire('keydown',{key:'Escape'});assert(UI.expanded());
    document['dialog[open]']=false;
    window.fire('keydown',{key:'Escape'});
  }
  else{assert(shell.children.at(-1).textContent.includes('ホーム画面'));btn.fire('click')}
  checkView('expand','全画面表示');
  assert(!focus&&!UI.expanded());assert.equal(btn.attrs['aria-pressed'],'false');
  assert(!canvas.dataset.immersive&&!quiet());
  document.body.classList.toggle('kid',true);
  btn.fire('click');await new Promise(setImmediate);
  if(document.fullscreenElement)checkView('shrink','ぜんがめんを やめる');
  else checkView('windowed','もとの おおきさに もどす');
  controller.abort();
  if(mode==='deferred'){grant();await new Promise(setImmediate)}
  document.body.classList.toggle('kid',false);
  assert(!UI.expanded()&&!document.fullscreenElement&&!canvas.dataset.immersive);
  assert(![...timers.values()].some(t=>t.delay===3000));
  const total=resizes;
  orientation.fire('change');window.fire('resize');assert.equal(resizes,total);
}
console.log('✓ Controller visibility, native and in-tab fullscreen, rotation, HUD, PWA and cleanup');
