// Separate edge tracking from match input. A held confirm must neither start
// a second game nor become an opening pass. Never capture remapping buttons.
(()=>{
  'use strict';
  if(!navigator.getGamepads)return;
  const P=window.PlayPad,pad=P();
  let lastScope,focus,dir='',repeat=0,job,waitForCentre=false;
  const select='a[href],button:not(:disabled),summary';
  const isReport=root=>root!==document.body&&root.matches('.ft-report');
  function scope(){
    if(document.hidden||!document.hasFocus()||document.querySelector('#pad-dialog[open]'))return;
    const modal=document.querySelector('dialog[open]');
    // The closing scene and the replay player poll their own controls.
    // Use the report itself as the input scope, never the entire dialog.
    if(modal&&modal.matches('.ft-screen')){
      if(!modal.matches('.ft-complete:not(.ft-reviewing)'))return;
      return modal.querySelector('.ft-report:not([hidden]):not([inert])');
    }
    if(modal)return modal.matches('#info,.five-panel,#drawer,#zoom')?modal:null;
    const drill=document.querySelector('.pause-layer:not([hidden]) .pause-panel');
    if(drill)return drill;
    if(document.body.classList.contains('match-focus'))return;
    if(['home','games','study','match','records','learn','quiz','saved','terms'].includes(document.body.dataset.page))return document.body;
  }
  function clear(){
    focus?.classList.remove('menu-target');focus=null;
    lastScope=null;dir='';pad.reset();
  }
  function mark(el){
    focus?.classList.remove('menu-target');focus=el;
    el.classList.add('menu-target');
  }
  function highlight(el){
    if(!el)return;
    mark(el);
    el.focus({preventScroll:true});
    el.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  function origin(root){
    if(isReport(root))return root.querySelector('[data-five=go]');
    const action=root.querySelector('.scene-panel .primary:not([hidden]), #result .primary, .library-resume, .filters [aria-pressed=true]');
    if(action&&available(action))return action;
    const initial=root.querySelector('.quick-play,.mode-xi,.five-lobby [data-five=go],.next-study,.resume-btn,'+
      '.ft-report [data-five=go],.intermission [data-five=continue],.five-roster [aria-pressed=true],'+
      '.shirt-field [aria-pressed=true],.pn-fixtures a,.play,.recall button,.answers:not([hidden]) button:not(:disabled)');
    if(initial?.getClientRects().length)return initial;
    return Array.from(root.querySelectorAll(select)).find(available);
  }
  const available=el=>!el.closest('[hidden],[inert]')&&el.getClientRects().length&&
    getComputedStyle(el).visibility!=='hidden';
  function inView(el,viewport){
    const box=el.getBoundingClientRect(),y=(box.top+box.bottom)/2;
    return [viewport,el.closest('.ft-notes ol')].every(panel=>{
      if(!panel)return true;
      const bounds=panel.getBoundingClientRect();
      return y>=bounds.top&&y<=bounds.bottom;
    });
  }
  function reportStep(root,from,way,options){
    // A long goal list has its own scroll position. Its clipped rows can
    // share screen coordinates with the training and rematch controls.
    const actions=[],tabs=[],content=[];
    const back=root.querySelector('[data-note-return]');
    for(const el of options){
      if(el===back)continue;
      if(el.closest('.ft-actions'))actions.push(el);
      else if(el.matches('[data-ft-tab]'))tabs.push(el);
      else content.push(el);
    }
    const go=origin(root),screen=root.closest('.ft-screen');
    const selected=tabs.find(el=>el.getAttribute('aria-pressed')==='true')||tabs[0];
    const up=way==='up',down=way==='down',sign=up||way==='left'?-1:1;
    if(from===back)return sign>0?selected||go:back;
    if(down&&!inView(from,screen))return selected||content[0]||go;
    if(tabs.includes(from)){
      if(up){screen.scrollTop=0;return back||undefined}
      if(down)return content[0]||go;
      return tabs[tabs.indexOf(from)+sign]||(sign>0?content[0]:null)||from;
    }
    if(!actions.includes(from)){
      // Shot arrows are one row. Move horizontally between the buttons,
      // and vertically between the shot tab and the highlight list.
      if(from.matches('[data-ft-shot]')){
        if(up)return selected||from;
        if(down)return content.find(el=>!el.matches('[data-ft-shot]'))||go;
        const adjacent=content[content.indexOf(from)+sign];
        if(adjacent?.matches('[data-ft-shot]'))return adjacent;
      }
      if(way==='left'&&selected)return selected;
      const next=content[content.indexOf(from)+sign];
      if(next)return next;
      if(sign>0)return go;
      if(selected)return selected;
      if(up){screen.scrollTop=0;return}
      return from;
    }
    // On narrow screens rematch spans a row above the two exit buttons.
    const below=el=>el.getBoundingClientRect().top>=go.getBoundingClientRect().bottom;
    if(up){
      if(below(from))return go;
      if(from===actions[0]&&selected)return selected;
      if(content.length)return content[content.length-1];
      if(selected)return selected;
      screen.scrollTop=0;return;
    }
    if(down)return from===go?actions.find(el=>el.matches('[data-five=lobby]')&&below(el))||go:from;
    return actions[actions.indexOf(from)+sign]||from;
  }
  function step(root,from,way){
    // Left and right also follow document order at the edge of a row.
    // Only measure on a navigation event, never on idle animation frames.
    const options=Array.from(root.querySelectorAll(select)).filter(available);
    const index=options.indexOf(from);
    if(index<0)return origin(root);
    if(isReport(root))return reportStep(root,from,way,options);
    if(way==='previous'||way==='next')return options[(index+(way==='next'?1:-1)+options.length)%options.length];
    const vertical=way==='up'||way==='down',sign=way==='up'||way==='left'?-1:1;
    // The pinned confirmation bar can occupy the same screen coordinates
    // as a clipped player. Follow the list until its actual end.
    if(vertical&&from.dataset?.pick&&from.closest('.squad-stage')){
      const row=sign<0?from.previousElementSibling:from.nextElementSibling;
      if(row?.dataset.pick)return row;
    }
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
    const opened=document.activeElement?.closest('details[open]');
    if(opened&&root.contains(opened)){opened.open=false;highlight(opened.querySelector('summary'));return}
    if(root!==document.body){
      const close=root.querySelector(isReport(root)?'[data-five=lobby]' : '[data-close],[data-dismiss],[data-act=close],[data-five=continue],.resume-btn')||
        root.querySelector('[data-five=lobby]');
      if(close)close.click();
      else if(root.id==='info')root.close();
      return;
    }
    const page=document.body.dataset.page;
    if(page==='home')highlight(origin(root));
    else if(['learn','quiz','terms','saved'].includes(page)){
      (document.querySelector('#main .back-study')||document.querySelector('#nav .nav-study'))?.click();
    }
    else if(page==='match'&&document.querySelector('.config-nav [data-config]:not([data-config=base])[aria-pressed=true]')){
      const base=document.querySelector('[data-config=base]');
      base.click();highlight(base);
    }else document.querySelector(page==='match'?'#nav .nav-games':'#nav .nav-home')?.click();
  }
  function poll(ms){
    job=null;
    const root=scope();
    if(!root){clear();return}
    const report=isReport(root);
    const entered=lastScope!==root;
    if(entered){clear();lastScope=root;waitForCentre=report}
    const g=pad.poll();
    if(!g.connected){clear();return}
    job=requestAnimationFrame(poll);
    const active=document.activeElement;
    const from=active?.matches(select)&&root.contains(active)?active:null;
    if(entered&&report&&from)mark(from);
    const way=Math.max(Math.abs(g.x),Math.abs(g.y))<.48?'':Math.abs(g.x)>Math.abs(g.y)?
      g.x>0?'right':'left':g.y>0?'down':'up';
    if(waitForCentre){if(way)return;waitForCentre=false}
    if(g.down.includes('loft')||report&&g.down.includes('cancel')){back(root);return}
    if(!report&&(g.down.includes('switch')||g.down.includes('cancel'))){
      highlight(from?step(root,from,g.down.includes('switch')?'previous':'next'):origin(root));
      return;
    }
    if(g.down.includes('pass')){
      if(!from&&root===document.body&&root.dataset.page==='home')origin(root)?.click();
      else if(!from||!available(from))highlight(origin(root));
      else if(report&&!inView(from,root.closest('.ft-screen')))highlight(from);
      else from.click();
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
