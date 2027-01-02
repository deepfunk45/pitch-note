'use strict';
window.PadUI=(()=>{
  const P=window.PlayPad,icon=window.Match.icon;
  const dialog=document.querySelector('#pad-dialog');
  const names={
    shoot:['シュート','シュート','shoot'],loft:['浮き球・クロス','うかす・クロス','loft'],
    pass:['パス','パス','pass'],through:['スルーパス','スルーパス','through'],
    dash:['ダッシュ','ダッシュ','dash'],switch:['選手切替','せんしゅを かえる','mix'],
    matchup:['対応','ふさぐ','shield'],cancel:['キックを取り消す','キックを やめる','close'],
    pause:['一時停止・再開','とめる・つづける','pause'],restart:['練習をやり直す','れんしゅうを やりなおす','redo']
  };
  const title={ps:'DualSense',switch:'Switch Pro',standard:'ゲームパッド'};
  const kid=()=>document.body.classList.contains('kid');
  const txt=(adult,child)=>kid()?child:adult;
  const put=(node,text)=>{if(node.textContent!==text)node.textContent=text};
  function stateText(info){
    if(info.device){
      const pro2=info.family==='switch'&&/switch\s*2|2069|pro controller 2/i.test(info.device.id);
      return (pro2?'Switch 2 Pro':title[info.family])+txt(' 接続中',' OK！');
    }
    if(info.state==='unavailable')return txt('このブラウザでは利用できません','この ブラウザでは つかえないよ');
    if(info.state==='unsupported')return txt('未対応の入力形式です','この パッドは つかえないよ');
    return txt('未接続','つないでみよう');
  }
  let indicator,session;
  function status(info=P.inspect()){
    const connected=!!info.device;
    document.querySelector('#pad-shortcut')?.classList.toggle('online',connected);
    if(indicator?.isConnected){
      indicator.classList.toggle('online',connected);
      put(indicator.querySelector('small'),stateText(info));
    }
    if(session){
      const {shell,badge}=session;
      const hide=connected&&P.prefs.autoHide;
      if(shell.classList.contains('pad-only')!==hide){
        shell.classList.toggle('pad-only',hide);
        if(shell.classList.contains('pitch-expanded'))session.measure();
      }
      badge.hidden=!connected;
      badge.setAttribute('aria-label',badge.title=stateText(info));
    }
  }
  // A previously paired browser may expose the device without firing an event.
  for(const type of ['gamepadconnected','gamepaddisconnected','pageshow'])
    window.addEventListener(type,()=>status());
  setInterval(()=>{
    if(document.hidden)return;
    const info=P.inspect();
    status(info);
    if(info.device&&(!session||document.querySelector('dialog[open],.pause-layer:not([hidden])'))){
      window.dispatchEvent?.(new Event('pitch-menu-ready'));
    }
  },350);

  function lobby(main){
    const heading=main.querySelector('.hub-heading');
    indicator=document.createElement('button');
    indicator.type='button';indicator.className='pad-open';
    indicator.dataset.padSettings='';
    indicator.innerHTML=icon('controller',21)+'コントローラー<small role="status"></small>';
    if(heading)heading.append(indicator);
    else main.querySelector('[data-config-pad]').append(indicator);
    status();
  }

  // The light test uses physical positions. Only mapped browsers guarantee them.
  function diagram(){
    const keys=[[198,86],[219,65],[177,65],[198,44],[62,23],[198,23],[68,9],[192,9],[107,58],[153,58],[91,100],[169,100]];
    return `<div class="pad-visual" aria-hidden="true">
      <svg viewBox="0 0 260 148" fill="none" stroke="#92b6eb" stroke-width="1.7">
        <path d="M46 34Q60 25 92 33H168Q201 25 214 34Q237 49 243 114C245 144 226 147 209 127L187 106Q173 124 153 110H107Q87 124 73 106L51 127C34 147 15 144 17 114Q23 49 46 34Z" fill="#123159"/>
        <path d="M25 100Q42 58 73 100M187 100Q218 58 235 100M114 46H146V70H114Z" opacity=".45"/>
        <path d="M54 44H70V57H83V73H70V86H54V73H41V57H54Z" stroke-linejoin="round" fill="#071731"/>
        <circle cx="91" cy="100" r="18" fill="#163b67"/><circle cx="169" cy="100" r="18" fill="#163b67"/>
        ${keys.map(([x,y],i)=>`<g data-physical="${i}" transform="translate(${x} ${y})">
          ${i>=4&&i<8?`<rect x="-19" y="-6" width="38" height="12" rx="5"/>`:`<circle r="${i<4?10:i<10?4:13}"/>`}
          <text y=".34em" stroke="none" text-anchor="middle"></text></g>`).join('')}
      </svg>
    </div>`;
  }
  // Moving the stick deliberately enters menu navigation. While at rest all
  // buttons can be tested without changing a binding or closing the dialog.
  function controls(){
    let active=false,direction='',repeat=0;
    const pad=P();
    const ordinary='select:enabled,summary,[data-hide],.pad-foot button';
    function targets(){return [...dialog.querySelectorAll(ordinary)].filter(node=>node.getClientRects().length)}
    function focus(node){
      node.focus({preventScroll:true});
      node.scrollIntoView({block:'nearest'});
    }
    dialog.onpointerdown=()=>{active=false};
    return ms=>{
      const g=pad.poll();
      if(!g.connected){if(!P.inspect().device)active=false;direction='';return}
      if(g.down.includes('pause')){dialog.close();return}
      const dir=Math.abs(g.y)>.6?(g.y<0?'up':'down'):Math.abs(g.x)>.6?(g.x<0?'left':'right'):'';
      const el=document.activeElement;
      if(active){
        if(g.down.includes('loft')){dialog.close();return}
        if(g.down.includes('pass')&&el?.matches(ordinary)){
          if(el.tagName==='SELECT'){
            const list=targets();
            focus(list[Math.min(list.indexOf(el)+1,list.length-1)]);
          }else el.click();
          return;
        }
      }
      if(dir&&(dir!==direction||ms>=repeat)){
        const list=targets(),index=list.indexOf(el);
        if(!active||index<0||dir==='up'||dir==='down'){
          const first=dir==='up'?list.length-1:0;
          const target=!active||index<0?first:(index+(dir==='up'?-1:1)+list.length)%list.length;
          active=true;focus(list[target]);
        }else if(el.tagName==='SELECT'&&dir!==direction){
          el.selectedIndex=(el.selectedIndex+(dir==='left'?-1:1)+el.length)%el.length;
          el.dispatchEvent(new Event('change',{bubbles:true}));
        }
        repeat=ms+(dir===direction?155:410);
      }
      direction=dir;
    };
  }
  function settings(){
    if(dialog.open)return;
    const $=q=>dialog.querySelector(q);
    const row=a=>'<label class="pad-row">'+icon(names[a][2],19)+
      '<span>'+names[a][+kid()]+'</span><select data-bind="'+a+'"></select></label>';
    dialog.innerHTML='<div class="pad-head"><h2 id="pad-title">'+icon('controller',24)+'コントローラー</h2>'+
      '<button type="button" class="ctl" data-pad-close aria-label="'+txt('閉じる','とじる')+'">'+icon('close')+'</button></div>'+
      '<div class="pad-body"><div class="pad-device">'+diagram()+'<div class="pad-status"><b role="status"></b><output></output></div>'+
      '<p class="pad-note"></p></div>'+
      '<label class="pad-pref">'+txt('ボタンの表記','ボタンの なまえ')+'<select data-labels>'+
        '<option value="auto">'+txt('自動','おまかせ')+'</option><option value="ps">PS5</option><option value="switch">Switch 2</option></select></label>'+
      '<div class="pad-maps">'+P.actions.slice(0,6).map(row).join('')+'</div>'+
      '<details class="pad-extra"><summary>'+txt('その他のボタン','ほかの ボタン')+icon('down',16)+'</summary>'+
        P.actions.slice(6).map(row).join('')+'</details>'+
      '<p>'+txt('同じボタンを選ぶと、2つの操作が入れ替わります。','おなじ ボタンを えらぶと、いれかわるよ。')+'</p>'+
      '<label class="pad-toggle"><input type="checkbox" data-hide>'+txt('接続中は画面のスティックとボタンを隠す','つないだら がめんの ボタンを かくす')+'</label>'+
      '<details class="pad-extra"><summary>'+txt('iPhoneで全画面にする','iPhoneで おおきく あそぶ')+icon('down',16)+'</summary>'+
        '<p>'+txt('Safariの共有メニューで「ホーム画面に追加」を選び、「ウェブアプリとして開く」をオンにします。追加したアイコンから起動し、横向きでプレイできます。',
        'Safariで ホームがめんに ついかして、アイコンから ひらこう。よこむきに すると おおきく なるよ。')+'</p></details></div>'+
      '<div class="pad-foot"><button type="button" data-pad-reset>'+txt('初期配置に戻す','もとに もどす')+'</button>'+
      '<span role="status"></span><button type="button" class="primary" data-pad-close>'+txt('完了','おわる')+'</button></div>';
    const navigate=controls(),face=$('.pad-visual'),keys=[...face.querySelectorAll('[data-physical]')];
    const selectors=[...dialog.querySelectorAll('[data-bind]')];
    const labels=$('[data-labels]'),hide=$('[data-hide]'),output=$('output'),note=$('.pad-note');
    labels.value=P.prefs.labels;hide.checked=P.prefs.autoHide;
    const saved=ok=>put($('.pad-foot span'),ok?txt('保存済み','ほぞんしたよ'):txt('今回のみ有効','いまだけ つかえるよ'));
    let signature,raf;
    function refresh(){
      const info=P.inspect(),{device,type,map}=info;
      const count=type==='standard'?12:Math.min(64,Math.max(10,device.buttons.length));
      const next=[info.state,info.labels,info.family,type,count,map.pause].join('/');
      if(next!==signature){
        signature=next;
        $('.pad-status').classList.toggle('online',!!device);
        put($('.pad-status b'),stateText(info));
        put(note,!device?txt('端末と接続したら、ボタンを一度押して離してください。','つないだら ボタンを おして はなそう。'):
          type!=='standard'?txt('標準外の配置です。実際に押して表示された番号を選んでください。','ボタンを おして でた ばんごうを えらぼう。'):
          txt('ボタンを押すと、割り当てた操作が光ります。','ボタンを おすと ひかるよ。'));
        face.hidden=type!=='standard';
        for(const [i,key] of keys.entries()){
          const label=P.button(i,info);
          put(key.querySelector('text'),i===8||i===9?'':label.replace(' / ','/'));
        }
        if(device)put(note,txt('上下で選び、左右で変更。','うえと したで えらぼう。よこで かえるよ。')+
          P.label('pause')+txt(' で閉じる。',' で とじるよ。'));
        labels.disabled=type!=='standard';
        const options=Array.from({length:count},(_,i)=>
          '<option value="'+i+'">'+P.button(i,info)+'</option>').join('');
        for(const el of selectors){
          el.innerHTML=options;
          el.value=map[el.dataset.bind];
        }
      }
      const active=[];
      if(device)for(let i=0;i<count;i++){
        if(P.pressed(device,i,.3))active.push(i);
      }
      if(!face.hidden)for(const [i,key] of keys.entries())key.classList.toggle('key-on',active.includes(i));
      put(output,active.map(i=>P.button(i,info)).join(' + '));
      for(const el of selectors)el.parentNode.classList.toggle('pad-lit',active.includes(+el.value));
    }
    function update(ok){
      const {map}=P.inspect();
      for(const el of selectors)el.value=map[el.dataset.bind];
      refresh();status();saved(ok);
    }
    dialog.onchange=e=>{
      const el=e.target;
      if(el===labels){P.prefs.labels=el.value;update(P.save())}
      else if(el===hide){P.prefs.autoHide=el.checked;update(P.save())}
      else if(el.dataset.bind)update(P.assign(P.inspect().type,el.dataset.bind,+el.value));
    };
    dialog.onclick=e=>{
      if(e.target.closest('[data-pad-close]'))dialog.close();
      else if(e.target.closest('[data-pad-reset]'))update(P.resetLayout(P.inspect().type));
    };
    function frame(ms){
      if(!dialog.open)return;
      navigate(ms);refresh();raf=requestAnimationFrame(frame);
    }
    dialog.onclose=()=>cancelAnimationFrame(raf);
    refresh();dialog.showModal();dialog.scrollTop=0;frame();
  }
  document.addEventListener('click',e=>{if(e.target.closest('[data-pad-settings]'))settings()});
  window.addEventListener('hashchange',()=>{if(dialog.open)dialog.close()});

  // Request fullscreen on the document so dialogs outside the canvas still work.
  // With no browser API, keep the playing area inside the visual viewport.
  const native=()=>document.fullscreenElement||document.webkitFullscreenElement;
  const expanded=()=>!!session?.expanded;
  function leave(){
    const exit=document.exitFullscreen||document.webkitExitFullscreen;
    if(native()===document.documentElement&&exit)Promise.resolve(exit.call(document)).catch(()=>{});
  }
  function mount(shell,signal,{focusView,resize,holdTools}){
    const tools=shell.querySelector('.five-tools,.game-tools');
    const canvas=shell.querySelector('.ground canvas');
    const actions=shell.querySelector('.actions');
    const landscape=matchMedia('(orientation:landscape)');
    const badge=document.createElement('span');
    badge.className='pad-badge';badge.setAttribute('role','img');badge.innerHTML=icon('controller',18);
    tools.prepend(badge);
    let btn=tools.querySelector('[data-game=expand]');
    if(!btn){
      btn=document.createElement('button');btn.type='button';btn.className='game-tool';
      tools.querySelector('[data-pause]').before(btn);
    }
    btn.dataset.fullscreen='';
    const reveal=document.createElement('button');
    reveal.type='button';reveal.className='game-tool show-tools';
    reveal.setAttribute('aria-label',txt('操作メニューを表示','メニューを ひらく'));
    reveal.textContent='•••';
    tools.append(reveal);
    const current=session={shell,badge,expanded:false,measure};
    // Browser fullscreen and an in-tab broadcast are separate states.
    // Both use the same measured pitch and safe-area aware controls.
    const onPitch=()=>landscape.matches&&(current.expanded||canvas.dataset.tv==='1');
    let timer;
    function wake(){
      clearTimeout(timer);
      shell.classList.toggle('tools-quiet',false);
      if(onPitch()&&!holdTools?.()){
        timer=setTimeout(()=>{
          if(!holdTools?.())shell.classList.toggle('tools-quiet',true);
        },3000);
      }
    }
    // Measure the controls on layout changes only. Their footprint includes
    // safe-area insets and depends on whether a drill has one or two columns.
    function measure(){
      const immersive=onPitch();
      if(immersive)canvas.dataset.immersive='true';
      else delete canvas.dataset.immersive;
      const box=immersive?actions.getBoundingClientRect():null;
      if(box?.width){
        const field=canvas.getBoundingClientRect();
        canvas.dataset.padRight=String(field.right-box.left+14);
        canvas.dataset.padTop=String(box.top-field.top-10);
      }else{
        delete canvas.dataset.padRight;
        delete canvas.dataset.padTop;
      }
      resize();
    }
    function layout(){
      shell.classList.toggle('pitch-expanded',current.expanded||onPitch());
      wake();measure();
    }
    landscape.addEventListener('change',layout,{signal});
    if(window.ResizeObserver){
      const observer=new ResizeObserver(measure);
      observer.observe(canvas);
      observer.observe(actions);
      // XI labels also need the panels' new footprint when the clock,
      // instructions or touch toolbar change width without a window resize.
      if(shell.classList.contains('xi-match')){
        for(const panel of shell.querySelectorAll('.five-bar > *, .five-strip, .five-radar'))
          observer.observe(panel);
      }
      signal.addEventListener('abort',()=>observer.disconnect(),{once:true});
    }else window.addEventListener('resize',measure,{signal});
    // A dedicated button lets touch users reveal the menu without kicking.
    reveal.addEventListener('click',()=>{
      wake();
      canvas.focus({preventScroll:true});
    },{signal});
    shell.addEventListener('pointermove',e=>{
      if(onPitch()&&e.pointerType==='mouse'&&!reveal.contains(e.target))wake();
    },{signal});
    tools.addEventListener('click',wake,{signal});
    let requestId=0,requesting=false,tip,tipTimer;
    function dismiss(){
      if(!tip)return;
      clearTimeout(tipTimer);
      tip.remove();tip=null;
      if(!signal.aborted&&shell.classList.contains('xi-match'))resize();
    }
    shell.addEventListener('pointerdown',dismiss,{capture:true,signal});
    // The XI pitch can already fill a landscape tab before the user
    // requests fullscreen. Only the browser can confirm native entry.
    function screenButton(){
      const full=native()===document.documentElement;
      const mode=!current.expanded?'expand':full?'shrink':'windowed';
      btn.title=mode==='expand'?txt('全画面表示','おおきくする'):
        full?txt('全画面を終了','ぜんがめんを やめる'):
        txt('ブラウザ内の拡大を終了','もとの おおきさに もどす');
      btn.setAttribute('aria-label',btn.title);
      btn.setAttribute('aria-pressed',String(current.expanded));
      btn.innerHTML=icon(mode,18);
    }
    function sync(enable){
      if(signal.aborted)return;
      if(!enable){requestId++;dismiss()}
      const changed=current.expanded!==enable;
      current.expanded=enable;
      if(changed){
        focusView?.(enable);
        layout();
        if(enable)canvas.focus({preventScroll:true});
      }
      screenButton();
    }
    function change(){
      // Navigation or a second tap can beat the browser's asynchronous request.
      if(native()===document.documentElement){
        dismiss();
        if(!current.expanded&&!requesting)leave();
        else if(current.expanded)screenButton();
      }
      else if(!native())sync(false);
    }
    function explain(id,reason){
      if(signal.aborted||id!==requestId||native()||!current.expanded||navigator.standalone||
          matchMedia('(display-mode: standalone)').matches)return;
      const hint=document.createElement('span');
      hint.className='pad-tip';hint.setAttribute('role','status');
      hint.textContent=/iPhone|iPad|iPod/.test(navigator.userAgent)?
        txt('「共有」→「ホーム画面に追加」で、バーを隠して遊べます。','ホームがめんから ひらくと もっと おおきく なるよ。'):
        txt('ブラウザ内で最大表示中\n'+reason,'この がめんで いちばん おおきく したよ');
      // Pin the message to the pitch instead of covering portrait controls.
      (canvas.parentElement||shell).append(hint);tip=hint;
      if(shell.classList.contains('xi-match'))resize();
      tipTimer=setTimeout(dismiss,3800);
    }
    for(const type of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(type,change,{signal});
    btn.addEventListener('click',async()=>{
      if(current.expanded){leave();sync(false);return}
      const root=document.documentElement,request=root.requestFullscreen||root.webkitRequestFullscreen;
      const id=++requestId;
      const disabled=(root.requestFullscreen?document.fullscreenEnabled:document.webkitFullscreenEnabled)===false;
      // Request while the click is active, before resizing or focusing
      // the canvas. Older engines may fire fullscreenchange synchronously.
      let result,failed=false;
      requesting=true;
      try{
        if(request)result=root.requestFullscreen?root.requestFullscreen({navigationUI:'hide'}):request.call(root);
      }catch{failed=true}
      finally{requesting=false}
      sync(true);
      if(!request)explain(id,'全画面に未対応です');
      else{
        try{await result}catch{failed=true}
        if(failed)explain(id,disabled?'全画面は無効です':'全画面に切り替えられません');
      }
      if(signal.aborted&&!session?.expanded)leave();
    },{signal});
    window.addEventListener('keydown',e=>{
      if(!e.repeat)dismiss();
      if(e.key==='Tab'&&onPitch())wake();
      if(e.key==='Escape'&&current.expanded&&!document.querySelector('dialog[open]')){
        e.stopPropagation();leave();sync(false);
      }
    },{capture:true,signal});
    signal.addEventListener('abort',()=>{
      clearTimeout(timer);dismiss();
      delete canvas.dataset.immersive;
      delete canvas.dataset.padRight;
      delete canvas.dataset.padTop;
      if(current.expanded)leave();
      if(session===current)session=null;
      if(dialog.open)dialog.close();
    },{once:true});
    sync(false);
    if(onPitch())layout();
    status();
    layout.wake=wake;
    return layout;
  }
  return {mount,lobby,expanded};
})();
