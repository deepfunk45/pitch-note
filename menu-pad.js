// Separate edge tracking from match input. A held confirm must neither start
// a second game nor become an opening pass. Never capture remapping buttons.
(()=>{
  'use strict';
  if(!navigator.getGamepads)return;
  const P=window.PlayPad,pad=P();
  let lastScope,focus,dir='',repeat=0,job;
  const select='a[href],button:not(:disabled),summary';
  function scope(){
    if(document.hidden||!document.hasFocus()||document.querySelector('#pad-dialog[open]'))return;
    const modal=document.querySelector('dialog[open]');
    if(modal)return modal.matches('#info,.five-panel')?modal:null;
    if(document.body.classList.contains('match-focus'))return;
    if(['home','games','study','match'].includes(document.body.dataset.page))return document.body;
  }
  function clear(){
    focus?.classList.remove('menu-target');focus=null;
    lastScope=null;dir='';pad.reset();
  }
  function highlight(el){
    if(!el)return;
    focus?.classList.remove('menu-target');focus=el;
    el.classList.add('menu-target');
    el.focus({preventScroll:true});
    el.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  function origin(root){
    return root.querySelector('.quick-play,.match-entry,.five-lobby [data-five=go],.next-study,[autofocus],.five-panel [data-five=go]')||
      root.querySelector(select);
  }
  function step(root,from,way){
    // Left and right also follow document order at the edge of a row.
    // Only measure on a navigation event, never on idle animation frames.
    const options=Array.from(root.querySelectorAll(select)).filter(el=>el.getClientRects().length&&
      !el.closest('[hidden],[inert]')&&getComputedStyle(el).visibility!=='hidden');
    const index=options.indexOf(from);
    if(index<0)return origin(root);
    const vertical=way==='up'||way==='down',sign=way==='up'||way==='left'?-1:1;
    const box=from.getBoundingClientRect();
    let best,score=Infinity;
    for(const el of options){
      if(el===from)continue;
      const b=el.getBoundingClientRect();
      const dx=(b.left+b.right-box.left-box.right)/2,dy=(b.top+b.bottom-box.top-box.bottom)/2;
      const along=sign*(vertical?dy:dx),side=Math.abs(vertical?dx:dy);
      if(along<5||side>along*1.65)continue;
      const rank=along+side*1.8;
      if(rank<score){best=el;score=rank}
    }
    return best||options[index+sign]||from;
  }
  function back(root){
    if(root!==document.body){
      const close=root.querySelector('[data-close],[data-five=continue]');
      if(close)close.click();
      else if(root.id==='info')root.close();
      return;
    }
    const opened=document.activeElement?.closest('details[open]');
    if(opened){opened.open=false;highlight(opened.querySelector('summary'));return}
    const page=document.body.dataset.page;
    if(page==='home')highlight(origin(root));
    else document.querySelector(page==='match'?'#nav .nav-games':'#nav .nav-home')?.click();
  }
  function poll(ms){
    job=null;
    const root=scope();
    if(!root){clear();return}
    if(lastScope!==root){clear();lastScope=root}
    const g=pad.poll();
    if(!g.connected){clear();return}
    job=requestAnimationFrame(poll);
    const active=document.activeElement;
    const from=active?.matches(select)&&root.contains(active)?active:null;
    const way=Math.max(Math.abs(g.x),Math.abs(g.y))<.48?'':Math.abs(g.x)>Math.abs(g.y)?
      g.x>0?'right':'left':g.y>0?'down':'up';
    if(g.down.includes('loft')){back(root);return}
    if(g.down.includes('pass')){
      if(from)from.click();
      else highlight(origin(root));
      return;
    }
    if(way&&(way!==dir||ms>=repeat)){
      highlight(from?step(root,from,way):origin(root));
      repeat=ms+(way===dir?165:425);
    }
    dir=way;
  }
  function wake(){
    if(job==null&&!document.hidden&&P.inspect().device&&scope())job=requestAnimationFrame(poll);
  }
  // An already-paired controller may become available without a connect
  // event. Reuse the status heartbeat, including on return from live play.
  for(const name of ['focus','gamepadconnected','pageshow','hashchange'])window.addEventListener(name,wake);
  for(const name of ['pointerdown','keydown'])document.addEventListener(name,()=>{
    focus?.classList.remove('menu-target');focus=null;
  },true);
  window.addEventListener('blur',clear);
  window.addEventListener('pagehide',clear);
  window.addEventListener('pitch-menu-ready',wake);
  wake();
})();
