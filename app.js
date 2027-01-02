'use strict';
(() => {
  const $=s=>document.querySelector(s);
  const main=$('#main'), drawer=$('#drawer'), zoom=$('#zoom'), info=$('#info');
  const courses={intro:window.intro,advanced:window.advanced,kids:window.kids,tactics:window.tactics};
  const names=Club.names;
  const icons={
    tune:'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10M7 4h4v4H7Zm6 6h4v4h-4Zm-6 6h4v4H7Z',
    records:'M4 20V10h4v10ZM10 20V4h4v16ZM16 20V8h4v12Z',
    home:'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
    learn:'M12 6C9 4 6 3 2 4v15c4-1 7 0 10 2 3-2 6-3 10-2V4c-4-1-7 0-10 2v15',
    quiz:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 12h.01',
    terms:'M5 3h15v18H5a2 2 0 0 1 0-4h15M3 19V5a2 2 0 0 1 2-2m5 10 3-7 3 7m-5-2h4',
    saved:'M5 4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17l-7-5-7 5Z',
    left:'m15 5-7 7 7 7',right:'m9 5 7 7-7 7',close:'M6 6l12 12M6 18 18 6',check:'m4 12 5 5L20 6',
    more:'M4 6h16M4 12h16M4 18h16', play:'M7 4 20 12 7 20Z', pause:'M6 5h4v14H6Zm8 0h4v14h-4Z',
    expand:'M8 4H4v4m12-4h4v4M4 16v4h4m8 0h4v-4',arrow:'M3 12h18m-7-7 7 7-7 7',
    bulb:'M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9zm1 4h4',
    field:'M2 5h20v14H2zM12 5v14M2 9h3v6H2m20-6h-3v6h3M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    sound:'M3 9h4l5-5v16l-5-5H3Zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
    kid:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M9 10h.1M15 10h.1M8.5 14q3.5 4 7 0',
    adult:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a8 6 0 0 1 16 0v2',
    down:'m5 9 7 7 7-7',again:'M3 12a9 9 0 1 1 2 6M3 4v8h8',star:'m12 2 3 6.5 7 .9-5.2 5 1.3 7-6.1-3.5-6.1 3.5 1.3-7L2 9.4l7-.9Z'
  };
  function icon(k,s=20,fill=false) {
    return '<svg aria-hidden="true" width="'+s+'" height="'+s+'" viewBox="0 0 24 24" fill="'+(fill?'currentColor':'none')+'" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"><path d="'+icons[k]+'"/></svg>';
  }
  const pad=n=>String(n).padStart(2,'0');
  let volatile=false, messageTimer;
  const study=window.practice;
  const storeKey='pitch-note:v1';
  function loadState(data) {
    const result={adultCourse:data?.adultCourse==='advanced'?'advanced':'intro',kidsMode:data?.kidsMode===true,kidsCourse:data?.kidsCourse==='kids'?'kids':'tactics'};
    for (const c of Object.keys(courses)) result[c]=study.restore(data?.[c]);
    return result;
  }
  let state;
  try {state=loadState(JSON.parse(localStorage.getItem(storeKey)))}
  catch {state=loadState();volatile=true}
  const persist=()=>{try{localStorage.setItem(storeKey,JSON.stringify(state));}catch{volatile=true}};
  function notice(text){
    const el=$('#toast');clearTimeout(messageTimer);el.textContent=text;el.classList.add('visible');
    messageTimer=setTimeout(()=>el.classList.remove('visible'),2200);
  }
  let course,idx,lesson,kid,page,record,scene=0,playing=0,answer=-1,termFilter='',query='';
  let task,phase,reviewing,variant=0;
  const phrase=(a,b)=>kid?b:a;
  const link=(p,i=idx,c=course)=>'#'+p+'/'+c+'/'+(p==='play'?'mix':i+1);
  const tracks=()=>kid?['tactics','kids']:['intro','advanced'];
  const btn=(action,inner,css='',label='')=>'<button type="button" class="'+css+'" data-act="'+action+'"'+(label?' title="'+label+'" aria-label="'+label+'"':'')+'>'+inner+'</button>';
  const add=(arr,n)=>{if(!arr.includes(n))arr.push(n)};
  const remove=(arr,n)=>{const i=arr.indexOf(n);if(i>=0)arr.splice(i,1)};
  const textFor=(p)=>({home:'ホーム',records:phrase('記録','きろく'),study:phrase('レッスン','まなぶ'),games:phrase('ゲーム','あそぶ'),match:phrase('11対11の試合','11たい11の しあい'),play:phrase('プレイ','あそぶ'),learn:phrase('レッスン','まなぶ'),quiz:'クイズ',terms:phrase('用語集','ことば'),saved:phrase('保存・復習','しおり・おさらい')})[p];
  function nav(){
    const section=['play','match','games'].includes(page)?'games':['home','records'].includes(page)?page:'study';
    const profile=kid?state.kidsCourse:state.adultCourse;
    $('.brand').href='#home/'+profile;
    $('#nav').innerHTML=['home','games','study','records'].map(p=>
      '<a href="#'+p+'/'+profile+'" class="nav-'+p+'" '+(section===p?'aria-current="page"':'')+'>'+
      (p==='games'?Match.icon('controller',20):icon(p==='study'?'learn':p,20))+textFor(p)+'</a>').join('');
    const pad=$('#pad-shortcut');
    pad.innerHTML=Match.icon('controller',22);
    pad.title=phrase('コントローラー設定','コントローラーの せってい');
    pad.setAttribute('aria-label',pad.title);
    $('#sidebar').setAttribute('aria-label',page==='play'?phrase('練習一覧','れんしゅう'):phrase('学習コース','レッスン'));
    $('#profiles').innerHTML=['adult','kid'].map((v,i)=>'<button type="button" data-act="'+v+'" aria-pressed="'+(i===Number(kid))+'">'+icon(v,17)+(i?'こども':phrase('大人','おとな'))+'</button>').join('');
    $('#open-course').innerHTML=icon('more',21)+phrase('一覧','えらぶ');
    $('#open-course').setAttribute('aria-label',page==='play'?phrase('練習一覧','れんしゅうをえらぶ'):phrase('レッスン一覧','レッスンをえらぶ'));
    drawer.setAttribute('aria-label',$('#open-course').getAttribute('aria-label'));
  }
  const countDone=()=>courses[course].filter((_,i)=>study.complete(record,i)).length;
  const reviews=()=>[...record.retry,...courses[course].map((_,i)=>i).filter(i=>study.due(record,i))];
  function reviewLink() {
    const list=reviews();
    if(!list.length)return '';
    return '<a class="due-link" href="'+link('quiz',list[0])+'">'+icon('again',16)+phrase('復習する','もういちど')+' <b>'+list.length+'</b>'+icon('right',15)+'</a>';
  }
  function badge(i){
    if(record.retry.includes(i)||study.due(record,i))return '<i class="retry" aria-label="'+phrase('復習','もういちど')+'">'+icon('again',15)+'</i>';
    if(study.complete(record,i))return '<i class="done" aria-label="クリア">'+icon(kid?'star':'check',14,kid)+'</i>';
    if(record.passed.includes(i))return '<i class="half" aria-label="1 / 2">½</i>';
    return '<i></i>';
  }
  function levels(){
    return '<div class="levels">'+tracks().map(c=>'<button type="button" data-act="'+c+'" aria-pressed="'+(course===c)+'">'+names[c]+'</button>').join('')+'</div>';
  }
  function shapeButton(){
    return btn('shape',icon('field',21)+'11にんの ならび'+icon('right',15),'shape-open');
  }
  function menu(){
    if(!['learn','quiz','play'].includes(page))return '';
    if(page==='play')return Match.menu(course);
    const active='learn';
    const progress=countDone();
    return '<div class="menu-top"><div class="row sides"><h2>'+phrase('学習コース','レッスン')+'</h2>'+btn('close',icon('close'),'close-drawer','とじる')+'</div>'+
      levels()+
      '<div class="row sides progress-text"><span>'+phrase('2問とも正解','2もん できた！')+'</span><span><b>'+progress+'</b> / 12</span></div><progress max="12" value="'+progress+'" aria-label="クリア"></progress>'+reviewLink()+'</div>'+
      '<ol class="course-list">'+courses[course].map((l,i)=>'<li><a class="'+(i===idx?'current':'')+'" '+(i===idx?'aria-current="step"':'')+' href="'+link(active,i)+'"><b>'+pad(i+1)+'</b><span>'+l.title+'</span>'+
      badge(i)+'</a></li>').join('')+'</ol>';
  }
  function updateMenu(){$('#sidebar').innerHTML=menu()}
  function backToStudy(){
    return '<a class="back-study" href="#study/'+course+'">'+icon('left',16)+phrase('レッスン一覧','レッスンいちらん')+'</a>';
  }
  function head(){
    const saved=record.book.includes(idx);
    return '<div class="lesson-head"><div class="topline"><span class="kicker">'+(kid?'レッスン '+(idx+1):'LESSON '+pad(idx+1))+'</span><span class="divline"></span><span>'+names[course]+'</span><span class="tiny-dot"></span><span>'+lesson.category+'</span></div>'+
      '<h1>'+lesson.title+'</h1><div class="quick">'+btn('bookmark',icon('saved',22,saved),'square '+(saved?'active':''),saved?phrase('保存を解除','おきにいりからはずす'):phrase('保存する','おきにいりにする'))+'</div></div>';
  }
  function soundButton(){
    return kid&&'speechSynthesis' in window&&'SpeechSynthesisUtterance' in window?btn('listen',icon('sound',22),'listen','きく'):'';
  }
  function decisionKey(){
    return lesson.guide==='score'?('のこり 0:30　あお '+(phase?'1 − 2':'2 − 1')):'ずの A・B・C を タップ';
  }
  function key() {
    if(lesson.focus&&page==='quiz'){
      return '<div class="key decision-key"><span>' +decisionKey()+'</span>'+
        btn('guide','みかた'+icon('right',14),'guide')+'</div>';
    }
    const arrow=(dashed)=>'<svg width="25" height="12" viewBox="0 0 25 12" aria-hidden="true"><path d="M0 6H20" stroke="currentColor" stroke-width="2.3" '+(dashed?'stroke-dasharray="4 3"':'')+'/><path fill="currentColor" d="M15 1L25 6L15 11L17 6Z"/></svg>';
    return '<div class="key"><span>'+arrow(false)+phrase('選手','ひと')+'</span><span>'+arrow(true)+'ボール</span>'+
      btn('guide',phrase('図の見方','みかた')+icon('right',14),'guide')+'</div>';
  }
  function board(){
    const fixed=page==='quiz';
    return '<div class="tactics"><div class="diagram"><div class="board-bar row sides"><div class="teams"><span><i></i>マリノス</span>'+(lesson.players.some(x=>x[1]===1)?'<span><i class="opp"></i>'+phrase('相手','あいて')+'</span>':'')+'</div>'+
      '<div class="direction">'+(course==='kids'&&idx===1&&fixed?'':phrase('青の攻撃方向','あお')+icon('arrow',20))+btn('zoom',icon('expand',18),'ctl zoom-btn',phrase('拡大表示','おおきく'))+'</div></div>'+
      '<div class="surface">'+window.paintPitch(displayData(),kid,fixed)+'</div>'+key()+'</div>'+
      (fixed?'</div>':
      '<div class="scene-panel"><div class="controls">'+btn('play',icon('play',19,true),'play',phrase('自動再生','うごかす'))+
      '<div class="step-line">'+[0,1,2].map(i=>'<button type="button" class="step" data-act="step" data-step="'+i+'" aria-label="'+phrase('場面','ばめん ')+(i+1)+'"><span>'+(i+1)+'</span></button>').join('')+'</div>'+
      '</div>'+
      '<div class="voice"><div class="scene-caption" aria-live="polite"><div class="row sides"><b class="frame-label"></b>'+soundButton()+'</div><p class="scene"></p><p class="frame-note"></p></div></div>'+
      offsideChoices()+'<div class="lesson-actions">'+btn('prev-step',icon('left',18)+'<span>'+phrase('前へ','まえ')+'</span>','prev-scene',phrase('前の場面','まえの ばめん'))+
      btn('next-step','<span>'+phrase('次の場面','つぎの ばめん')+'</span><b>'+phrase('次へ','つぎ')+'</b>'+icon('arrow',19),'primary next-scene',phrase('次の場面','つぎの ばめん'))+
      '<a class="primary start-quiz" href="'+link('quiz')+'"><span>'+(study.choose(record,idx)===1?phrase('クイズの続き','クイズの つづき'):phrase('確認クイズへ','クイズへ'))+'</span><b>クイズ</b>'+icon('arrow',18)+'</a></div></div></div>');
  }
  function offsideChoices(){
    if(lesson.title!=='オフサイド')return '';
    return '<div class="compare"><strong>蹴る瞬間の位置を比べる</strong><div>'+['元の図','DFと並ぶ','DFより先','ボールが先'].map((v,i)=>'<button type="button" data-act="compare" data-variant="'+i+'" aria-pressed="'+(!i)+'">'+v+'</button>').join('')+'</div></div>';
  }
  function compare(i) {
    stop();
    updateScene(1,i);
  }
  function guide(){
    stop();
    const entries=kid ? ['あおの まるは マリノス。オレンジの しかくは あいて。','きいろは ひと。しろい てんてんは ボールの うごき。','ちかくの ひとだけを かいているよ。']
      : ['青い丸はマリノス、オレンジの四角は相手。図では一部の選手を省略しています。','黄色の矢印は選手、白い点線はボールの動き。','青が右を向くと、画面の上が左サイド、下が右サイドです。'];
    if(lesson.focus){
      entries[1]=page==='quiz'?'ずか ボタンで こたえよう。こたえたら、みどりの やじるしで おすすめの うごきが わかるよ。':'きいろの やじるしは ひと、しろい てんてんは ボール。せんしゅを おすと やくわりが わかるよ。';
      entries[2]='きいろの わくは きょうの しゅやく。ちかくの ひとだけを かいているよ。';
      if(page==='quiz')entries.push('しろい てんてんは パス。きいろの やじるしは ひとの うごき。');
    }
    info.innerHTML='<div class="row sides"><h2 id="info-title">'+phrase('図の見方','ずの みかた')+'</h2>'+btn('close',icon('close'),'ctl','とじる')+'</div>'+entries.map(t=>'<p>'+t+'</p>').join('');
    info.showModal();

  }
  function stop(){
    clearTimeout(playing);playing=0;
    if(window.speechSynthesis) window.speechSynthesis.cancel();
    const b=$('.play'); if(b){b.innerHTML=icon('play',19,true);b.title=phrase('再生','うごかす');b.setAttribute('aria-label',b.title)}
  }
  function centerZoom(){
    const area=zoom.querySelector('.surface');
    if(!area||!zoom.open)return;
    const ball=displayData().balls[scene];
    const point=lesson.title==='ゴールをねらえ'&&scene===2 ? .16 : ball?(34+7.2*ball[0])/788:.5;
    area.scrollLeft=area.scrollWidth*point-area.clientWidth/2;
  }
  function displayData(){
    if(page==='quiz')return window.quizDiagram(lesson,phase);
    return variant ? window.offsideExample(lesson,variant) : lesson;
  }
  function keepSceneVisible(b){
    if(zoom.open)return;
    const box=b.getBoundingClientRect();
    const nav=$('#nav');
    const limit=(getComputedStyle(nav).position==='fixed'?nav.getBoundingClientRect().top:window.innerHeight)-10;
    if(box.top>limit||box.bottom<=0)return;
    const focus=box.height<=limit-8?box:b.querySelector('.scene-caption').getBoundingClientRect();
    const shift=Math.min(box.top-8,Math.max(0,focus.bottom-limit));
    if(shift)window.scrollBy(0,shift);
  }
  function updateScene(n,comparison=n===0?0:variant,initial=false){
    variant=comparison;
    scene=Math.max(0,Math.min(2,n));
    const b=$('.tactics'); if(!b)return;
    const data=displayData();
    setPitchStep(b,data,scene,kid);centerZoom();
    if(page==='quiz')return;
    if(record.frame!==scene){record.frame=scene;persist()}
    if(scene===2)note('lesson',idx);
    b.querySelectorAll('[data-variant]').forEach(el=>el.setAttribute('aria-pressed',String(+el.dataset.variant===variant)));
    b.querySelectorAll('.step').forEach((el,i)=>{
      el.setAttribute('aria-pressed',String(i===scene));el.classList.toggle('reached',i<=scene);
    });
    b.querySelector('.step-line').style.setProperty('--pos',(scene*50)+'%');
    b.querySelector('.frame-label').textContent=phrase('場面 ','ばめん ')+(scene+1)+' / 3';
    b.querySelector('[data-act="prev-step"]').disabled=scene===0;
    const next=b.querySelector('.next-scene'),quiz=b.querySelector('.start-quiz');
    const moveFocus=document.activeElement===next&&scene===2;
    next.hidden=scene===2;quiz.hidden=scene!==2;
    if(moveFocus)quiz.focus({preventScroll:true});
    b.querySelector('.scene').textContent=data.steps[scene];
    b.querySelector('.frame-note').textContent=window.frameNotes[course][idx][scene];
    if(!initial){
      keepSceneVisible(b);
      // Back from the quiz should reopen the frame the learner just saw.
      const target=link('learn')+(scene?'/step'+scene:'');
      if(location.hash!==target){
        try{history.replaceState(null,'',target)}catch{} // Local file restrictions
      }
    }
    if(kid&&playing)speak(narration());
  }
  function narration(){
    return displayData().steps[scene]+'　'+window.frameNotes[course][idx][scene];
  }
  function speak(words){
    if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){notice('この ブラウザでは おとが でないよ');return}
    speechSynthesis.cancel();
    const utterance=new SpeechSynthesisUtterance(kid?Strategy.say(words):words);utterance.lang='ja-JP';utterance.rate=.89;
    utterance.onerror=e=>{if(!['canceled','interrupted'].includes(e.error))notice('おとが でないよ。ぶんを よんでね。')};
    speechSynthesis.speak(utterance);
  }
  function togglePlay(){
    if(playing){stop();return}
    const b=$('.play');b.innerHTML=icon('pause',18,true);b.title=phrase('一時停止','とめる');b.setAttribute('aria-label',b.title);
    function advance(){
      if(scene===2){stop();return}
      updateScene(scene+1);playing=setTimeout(advance,readTime());
    }
    const readTime=()=>Math.max(kid?5600:4500,(kid?Strategy.say(narration()):narration()).length*(kid?235:116));
    playing=1;
    updateScene(scene===2?(variant?1:0):scene);
    playing=setTimeout(advance,readTime());
  }
  function note(action,n,ok=true){
    if(!Journey.note(kid,state,course,action,n,ok))volatile=true;
  }
  function example(){
    const match=Playbook.examples[course+'/'+(idx+1)];
    return match?'<details class="match-example"><summary>'+icon('field',19)+'マリノスの実例'+icon('down',16)+'</summary><b>'+match[0]+'</b><p>'+match[1]+'</p><a href="'+match[2]+'" rel="noopener noreferrer" target="_blank">公式の試合記録 ↗</a></details>':'';
  }
  function shirtGuide(){
    const symbol='<svg width="25" height="25" viewBox="0 0 32 32" aria-hidden="true"><path d="M10 3Q16 8 22 3L31 8L27 16L23 14V29H9V14L5 16L1 8Z" stroke="white" stroke-width="1.3" fill="#164fce"/><text x="16" y="22" text-anchor="middle" fill="white" font-size="15" font-weight="800">9</text></svg>';
    return btn('shirts',symbol+phrase('背番号とポジション','せばんごうと ポジション')+icon('right',17),'number-open');
  }
  function rolesInDiagram(){
    if(course==='kids')return '';
    const codes=new Set();
    const chips=lesson.players.map(([code,team],i)=>{
      if(team||codes.has(code))return '';
      codes.add(code);
      const name=kid?Strategy.roles[code]?.[0]:window.terms.find(t=>t[0]===code)?.[1];
      return name?'<button type="button" data-act="role" data-n="'+i+'"><b>'+code+'</b>'+name+'</button>':'';
    }).join('');
    if(!chips)return '';
    return '<section class="role-key"><h2>'+phrase('図のポジション','ずの ポジション')+'</h2><div>'+chips+'</div></section>';
  }
  function lessonScreen(start){
    const first=(course==='kids'||course==='intro')&&!idx;
    main.innerHTML=backToStudy()+head()+'<p class="lead">'+lesson.lead+'</p><div class="board-slot">'+board()+'</div>'+
      '<div class="watch-tip"><h2>'+icon('bulb',19)+phrase('試合で探してみよう','しあいで さがそう')+'</h2><p>'+lesson.tip+'</p></div>'+
      rolesInDiagram()+example()+'<div class="lesson-tools">'+(kid?shapeButton():'')+(first?shirtGuide():'')+
      '<a href="'+link('terms')+'">'+icon('terms',18)+textFor('terms')+'</a>'+
      '<a href="'+link('quiz')+'">'+icon('quiz',18)+phrase('直接クイズへ','クイズから やる')+'</a></div>';
    updateScene(start,0,true);
  }
  function quizScreen(which=study.choose(record,idx)){
    answer=-1;
    phase=which;
    task=study.question(lesson,phase);
    reviewing=study.due(record,idx) || record.retry.includes(idx);
    const recall=study.due(record,idx);
    const type=reviewing ? phrase('復習','おさらい') : lesson.focus?(phase?'こんどは？':'きみなら？'):phase ? phrase('応用','やってみよう') : phrase('基本','きほん');
    main.innerHTML='<a class="back-study" href="'+link('learn')+'/step'+record.frame+'">'+icon('left',16)+lesson.title+'</a><div class="topline"><span class="kicker">'+phrase('QUIZ ','クイズ ')+pad(idx+1)+'</span><span class="divline"></span>'+type+
      (reviewing?'':'<span class="quiz-meter">'+(phase+1)+' / 2</span>')+'</div>'+
      '<div class="question row sides"><h1>'+task.question+'</h1>'+soundButton()+'</div>'+
      '<div class="quiz-grid"><div class="board-slot">'+board()+'</div><div class="challenges">'+
      (recall?'<div class="recall"><p>'+phrase('図のどこを見て決めたか、ひと言で説明してみよう。','どこを みたのかな？ いってみよう！')+'</p>'+btn('reveal',phrase('選択肢を見る','えらぶ')+icon('down',17),'primary')+'</div>':'')+
      '<div class="answers" '+(recall?'hidden':'')+'>'+task.options.map((text,i)=>'<button type="button" data-act="answer" data-option="'+i+'"><b>'+('ABC'[i])+'</b><span>'+text+'</span></button>').join('')+'</div>'+
      '<div id="result" aria-live="polite"></div><a class="quiet" href="#study/'+course+'">'+icon('learn',16)+phrase('レッスン一覧','レッスンいちらん')+'</a></div></div>';
    updateScene(task.frame);
    if(task.marks&&!recall)showMarks();
    if(task.marks&&recall&&lesson.guide!=='score')$('.decision-key span').textContent='まず ずを みて かんがえよう';
    main.focus({preventScroll:true});
  }
  function showMarks(){
    Strategy.targets($('.tactics'),displayData(),task,answer);
  }
  function grade(i){
    if(answer!==-1)return;
    if(zoom.open)closeZoom();
    answer=i;stop();
    if(task.marks)showMarks();
    const ok=i===task.correct;
    const before=countDone();
    study.mark(record,idx,phase,ok);note('quiz',idx,ok);
    persist();updateMenu();
    main.querySelectorAll('button[data-option]').forEach((e,j)=>{
      e.disabled=true;
      if(j!==task.correct&&j!==i)return;
      const best=j===task.correct;
      e.classList.add(best?'yes':'no');
      e.setAttribute('aria-label',e.textContent+' '+(best?phrase('正解','せいかい'):phrase('選んだ答え','えらんだ こたえ')));
      e.insertAdjacentHTML('beforeend',icon(best?'check':'close',20));
    });
    const complete=countDone()===12 && !record.retry.length;
    const done=study.complete(record,idx);
    let title=ok ? phrase('正解！','せいかい！') : phrase('正解は ','こたえは ')+('ABC'[task.correct]);
    if(ok && done && before<countDone()){
      title=complete ? phrase('全12レッスンクリア！','ぜんぶ できたよ！') : phrase('2問クリア！','2もん できたね！');
    }
    const next=courses[course].map((_,n)=>(idx+1+n)%12).find(n=>!study.complete(record,n) || record.retry.includes(n));
    const promote=course==='intro'?'advanced':course==='kids'?'tactics':null;
    const to=complete && promote ? link('learn',state[promote].last,promote) : link('learn',next??0);
    const label=complete ? (promote ? names[promote]+'へ' : phrase('最初から復習','もういっかい')) : phrase('次のレッスン','つぎへ');
    const forward='<a class="primary" href="'+to+'">'+label+icon('arrow')+'</a>';
    let actions;
    if(!ok){
      actions=btn('again',icon('again',17)+phrase('もう一度答える','もういちど'),'primary');
    } else if(phase===0 && (!done || !reviewing)){
      actions=btn('apply',(lesson.focus?'ばめんを かえる':phrase('応用問題へ','つぎの クイズ'))+icon('arrow'),'primary');
    } else if(reviewing && reviews().length){
      actions=reviewLink();
    } else {
      actions=forward;
    }
    if(done&&ok&&(phase===1||reviewing)){
      if(lesson.focus&&phase===1)actions+=btn('contrast',icon('field',18)+'2つの ずを くらべる','compare-plays');
    }
    const review=record.review[idx];
    const delay=review.when-study.today();
    const followUp=delay===1 ? phrase('明日、図を見てもう一度。','あしたも やってみよう！')
      : delay>1 ? phrase('次の復習は'+delay+'日後。',delay+'にち あとに また やろう！')
      : phrase('復習を3回終えました。次は試合で探そう。','おさらい 3かい できたね！');
    const prompt=done && ok && (reviewing || phase===1) ? '<small>'+followUp+'</small>' : '';
    const feedback=task.risks?.[i]||task.why;
    const why=!ok&&task.marks?'<p class="why-alternative">'+task.why+'</p>':'';
    const result=$('#result');
    if(task.marks){
      $('.answers').hidden=true;
      if(!ok)title='えらんだ '+('ABC'[i])+'　'+task.options[i];
      if(lesson.guide!=='score')$('.decision-key span').textContent='みどりの やじるしを みよう';
    }
    const best=task.marks?'<b class="best-move">'+(ok?'':'おすすめ　')+'ABC'[task.correct]+'　'+task.options[task.correct]+'</b>':'';
    result.innerHTML='<div class="feedback '+(ok?'success':'')+'"><strong>'+icon(ok?'check':'bulb',20)+title+'</strong>'+
      (ok?best:'')+'<p>'+feedback+'</p>'+(ok?'':best)+why+prompt+'</div>'+actions;
    if(kid)speak(ok?title+'。'+feedback:task.marks?feedback+'。おすすめは、'+task.options[task.correct]+'。'+task.why:'こたえは、'+task.options[task.correct]+'。'+feedback);
    result.querySelector('button,a')?.focus({preventScroll:true});
    if(task.marks){
      // Leave the decision point and explanation on screen together, even on phones.
      const board=$('.board-slot').getBoundingClientRect();
      const bottom=result.querySelector('button,a').getBoundingClientRect().bottom;
      const shift=Math.min(board.top-8,Math.max(0,bottom+82-window.innerHeight));
      if(shift)window.scrollBy(0,shift);
    }else if(result.getBoundingClientRect().bottom>window.innerHeight-80)result.scrollIntoView({block:'center'});
  }
  const kidTerms=[
    ...Strategy.words,
    ['','ゴール','はんそくが なく、ボールが ぜんぶ ゴールに はいると 1てん！',''],
    ['','パス','なかまに ボールを おくること。',''],
    ['','ドリブル','ボールを あしで うごかしながら すすむよ。',''],
    ['','シュート','ゴールを ねらって ボールを けったり、あたまで うったり すること。',''],
    ['','キーパー','じぶんの ゴールを まもるひと。',''],
    ['','スペース','ひとが いない あいた ばしょだよ。',''],
    ['','プレス','ボールを もつ あいてに ちかづいて、じゆうに させないこと。',''],
    ['','サイドチェンジ','はんたいがわへ ボールを うつすこと。',''],
    ['','カバー','なかまが ぬかれても とめられる ところで まつこと。',''],
    ['','カウンター','ボールを とったら すぐに せめること。',''],
    ['','ファウル','あいての あしを ひっかけたり、おしたり する はんそくだよ。',''],
    ['','アドバンテージ','ファウルを されても、チャンスが あるなら そのまま せめて いいよ。',''],
    ['','イエローカード','きいろは きをつけてね の しるし。おなじ しあいで 2まい もらうと たいじょうだよ。',''],
    ['','レッドカード','あかは たいじょうの しるし。のこった なかまで しあいを つづけるよ。',''],
    ['','クロス','よこから ゴールの まえへ おくる パス。','']
  ];
  const clean=s=>s.normalize('NFKC').toLowerCase().replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96)).replace(/\s/g,'');
  function dictionary(){
    const list=(kid?kidTerms:window.terms).filter(t=>(!termFilter||t[3]===termFilter)&&clean(t.join(' ')).includes(clean(query)));
    $('#word-count').textContent=list.length+phrase('件','こ');
    $('#clear-search').hidden=!query&&!termFilter;
    $('#words').innerHTML=list.map(t=>'<details class="word"><summary>'+(t[0]?'<b>'+t[0]+'</b>':'')+'<span>'+t[1]+'</span>'+icon('down',18)+'</summary><div class="row sides"><p>'+t[2]+'</p>'+soundButton()+'</div></details>').join('')||'<p class="empty">'+phrase('見つかりません。短い言葉でもう一度お試しください。','みつからないよ。みじかい ことばで さがそう。')+'</p>';
  }
  function termsScreen(){
    query='';termFilter='';
    main.innerHTML=backToStudy()+'<h1>'+phrase('サッカー用語集','サッカーの ことば')+'</h1>'+(kid?shapeButton():'')+shirtGuide()+
      '<label class="search">'+icon('search')+'<input type="search" aria-label="'+phrase('用語を検索','ことばを さがす')+'" placeholder="'+phrase('用語を検索（例：CB、オフサイド）','ことばを さがす')+'"></label>'+
      (kid?'':'<div class="filters">'+['','ポジション','攻撃','守備','ルール'].map(c=>'<button data-act="filter" aria-pressed="'+(!c)+'" data-tag="'+c+'">'+(c||'すべて')+'</button>').join('')+'</div>')+
      '<div class="word-meta"><span id="word-count" role="status"></span><button data-act="clear" id="clear-search" hidden>'+icon('again',16)+phrase('検索をリセット','ぜんぶ みる')+'</button></div>'+
      '<div id="words"></div>';
    main.querySelector('input').oninput=e=>{query=e.target.value;dictionary()};
    dictionary();
  }
  function savedScreen(){
    const rows=tracks();
    function stack(key){
      return rows.map(c=>state[c][key].map(i=>'<a class="item row" href="'+link(key==='retry'?'quiz':'learn',i,c)+'"><b>'+names[c]+' '+pad(i+1)+'</b><span>'+courses[c][i].title+'</span>'+icon('right',18)+'</a>').join('')).join('');
    }
    const resume=Club.nextLesson(course,record);
    const tries=stack('retry')+rows.map(c=>courses[c].map((l,i)=>study.due(state[c],i)?'<a class="item row" href="'+link('quiz',i,c)+'"><b>'+names[c]+' '+pad(i+1)+'</b><span>'+l.title+'</span>'+icon('again',18)+'</a>':'').join('')).join('');
    main.innerHTML=backToStudy()+'<h1>'+textFor('saved')+'</h1>'+
      '<a class="library-resume" href="'+resume.href+'">'+icon('learn',22)+'<span>'+phrase('レッスンに戻る','レッスンへ')+'<strong>'+courses[course][resume.i].title+'</strong></span>'+icon('arrow')+'</a><h2>'+phrase('保存したレッスン','しおりを つけた レッスン')+'</h2><div class="box">'+(stack('book')||'<div class="empty">'+icon('saved',26)+'<p>'+phrase('レッスンのしおりを押すと、ここに保存されます。','しおりを おすと ここに はいるよ。')+'</p></div>')+'</div>'+
      '<h2>'+phrase('もう一度解く','もういちど やってみよう')+'</h2><div class="box">'+
      (tries||'<div class="empty"><p>'+phrase('今のところ復習する問題はありません。','いまは おさらいする もんだいは ないよ。')+'</p></div>')+'</div>';
  }
  function closeZoom(){
    if(zoom.querySelector('.tactics'))$('.board-slot').append(zoom.querySelector('.tactics'));
    if(zoom.open)zoom.close();
  }
  function render(){
    window.Training?.dispose();
    window.MatchNotes?.dispose();
    FiveScreen.dispose();Match.dispose();stop();closeZoom();if(info.open)info.close();if(drawer.open)drawer.close();
    const [p,c,n,action,seed,rank,pace,teamCode]=location.hash.slice(1).split('/');
    const replay=action==='demo'&&/^\d{1,10}$/.test(seed)&&+seed<=0xffffffff&&/^[0-3]$/.test(rank)&&/^[01]$/.test(pace)
      ?{seed:+seed,rank:+rank,live:pace==='1',teamCode}:null;
    page=['home','study','games','records','play','learn','terms','quiz','saved','match'].includes(p)?p:'home';
    course=Object.hasOwn(courses,c)?c:state.kidsMode?state.kidsCourse:state.adultCourse;
    kid=study.isKid(course);state.kidsMode=kid;
    if(['study','learn','quiz'].includes(page))state[kid?'kidsCourse':'adultCourse']=course;
    if(page==='home'&&n==='shirts')page='games'; // existing squad links
    record=state[course];
    idx=['learn','quiz'].includes(page)&&Number.isInteger(+n)&&+n>0&&+n<=12?+n-1:record.last;
    if(idx!==record.last){record.last=idx;record.frame=0}
    variant=0;lesson=courses[course][idx];persist();
    document.body.classList.toggle('kid',kid);
    document.body.dataset.page=page;
    document.body.dataset.course=course;
    document.title=(page==='learn'?lesson.title:textFor(page))+' ｜ PITCH NOTE';
    nav();updateMenu();
    if(['home','study','games','records'].includes(page))Club[page](main,kid,state,course,icon,n??'');
    else if(page==='learn')lessonScreen(/^step[012]$/.test(action)?+action[4]:0);
    else if(page==='match')FiveScreen.start(main,course,notice,note,n);
    else if(page==='play'){
      if(action==='demo'||action==='resume'){
        const keeper=n==='9'&&(action==='resume'?Journey.resume(kid):replay)?.teamCode?.startsWith('g');
        try{history.replaceState(null,'',location.hash.split('/').slice(0,3).join('/')+(keeper?'/keeper':''))}catch{}
      }
      Match.start(main,course,n,updateMenu,notice,speak,action,note,replay);
    }
    else ({quiz:quizScreen,terms:termsScreen,saved:savedScreen})[page]();
    $('footer').innerHTML=kid?page==='quiz'?'あおが マリノス。ずを みて えらぼう！':'あおが マリノス。みぎに せめよう！':'マリノスを例にした非公式の学習アプリ。戦術図は架空の場面で、一部の選手を省略しています。<br>学習記録はこのブラウザに保存されます。';
    if(['home','study','games','records','saved','terms'].includes(page))$('footer').textContent=phrase('横浜F・マリノスを例にした非公式の学習アプリ。記録はこのブラウザに保存されます。','きろくは この ブラウザに のこるよ。');
    if(page==='match')$('footer').textContent=phrase('横浜F・マリノスの登録選手を使った非公式のミニゲーム。編成と対戦相手はゲーム用です。','あおが マリノス。みぎに せめよう！');
    if(page==='play')$('footer').textContent=phrase('横浜F・マリノスの登録選手を使った非公式の練習ゲーム。配置・対戦相手は練習用です。','きいろの ▼ が きみだよ。');
    if(volatile)$('footer').textContent=phrase('このブラウザでは記録は一時的です。','きろくを ほぞん できないよ。');
    if(!volatile&&['home','games','match'].includes(page))window.PitchUpdate?.($('footer'),kid);
    if(page!=='play'&&!main.querySelector('.five-shell'))main.focus({preventScroll:true});
    window.scrollTo(0,0);
    if(action==='shirts'&&page==='learn'&&!idx&&!lesson.focus&&course!=='advanced')openShirts();
    if(page==='games'&&n==='shirts')openShirts();
  }
  // Merge updates when family members switch between tabs on the same device.
  window.addEventListener('storage',e=>{
    if(['home','games','records'].includes(page)&&(e.key===Journey.key(kid)||e.key===Playbook.key(kid)||e.key===Squad.key(kid)||e.key===FiveScreen.key?.(kid)))refreshReview();
    if(e.key!==storeKey||!e.newValue)return;
    try {
      const next=loadState(JSON.parse(e.newValue));
      for(const c of Object.keys(courses))state[c]=next[c];
      record=state[course];refreshReview();
    }catch{}
  });
  // Refresh calendar-day prompts when returning to an open tab.
  function refreshReview(){
    if(['home','study','games','records'].includes(page)){if(!document.hidden)Club[page](main,kid,state,course,icon);return}
    updateMenu();
    if(page==='saved')savedScreen();

  }
  window.addEventListener('pageshow',refreshReview);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshReview()});
  function changeCourse(c){
    const target=page==='match'?'#match/'+c+(location.hash.match(/\/(easy|small|pass|fk|pk|loft|corner|chip)$/)?.[0]||''):['home','games','records','terms','saved','study'].includes(page)?'#'+page+'/'+c:page==='play'?'#play/'+c+'/'+(location.hash.split('/')[2]||'mix')+(location.hash.endsWith('/keeper')?'/keeper':''):link('learn',state[c].last,c);
    if(location.hash===target)render();else location.hash=target;
  }
  function openShirts(){
    stop();
    if(page==='games')Shirts.open(info,kid,refreshReview,undefined,false,course);
    else Shirts.open(info,kid,null,undefined,true);
  }
  function showShape(code){
    stop();
    Strategy.formation(info,icon,soundButton(),speak,code,course==='tactics'&&idx>=8&&idx<11&&page==='learn');
  }
  function playerInfo(el){
    if(page==='quiz'||(kid&&!lesson.focus))return;
    stop();
    const [code,team]=lesson.players[Number(el.dataset.n)];
    if(lesson.focus){
      if(!team){showShape(code);return}
      const [name,attack,defend]=Strategy.roles[code];
      info.innerHTML='<div class="row sides"><b>あいての '+code+'</b>'+btn('close',icon('close'),'ctl','とじる')+'</div>'+
        '<h2 id="info-title">'+name+'</h2><p>せめるときは '+attack+'</p><p>まもるときは '+defend+'</p>';
      info.showModal();return;
    }
    const alphabet={A:'最初にパスを出す選手。Bを経由してCにボールを届ける。',B:'最初のパスを受けて、Cへつなぐ選手。',C:'3人目。AからBへパスが出る間に、次のパスを受ける場所へ走る。'};
    const term=window.terms.find(t=>t[0]===code) || (alphabet[code]?['','この場面の役割',alphabet[code]]:null);
    info.innerHTML='<div class="row sides"><span class="kicker">'+(team?'相手チーム':'マリノス')+'</span>'+btn('close',icon('close'),'ctl','閉じる')+'</div><h2 id="info-title">'+code+'　'+(term?term[1]:'選手')+'</h2><p>'+(term?term[2]:'この場面の選手を見分けるための記号です。')+'</p>';
    info.showModal();
  }
  document.addEventListener('click',e=>{
    const el=e.target.closest('[data-act],.man,a');
    if(!el){if([zoom,drawer,info].includes(e.target))e.target.close();return}
    if(el.matches('a')){if(!el.getAttribute('href')?.startsWith('#'))return;if(drawer.open)drawer.close();if(el.hash===location.hash)render();return}
    if(el.matches('.man')){playerInfo(el);return}
    switch(el.dataset.act){
      case 'small':location.hash='#match/'+course+'/small';break;
      case 'adult':if(kid)changeCourse(state.adultCourse);break;
      case 'kid':if(!kid)changeCourse(state.kidsCourse);break;
      case 'intro':case 'advanced':case 'tactics':case 'kids':changeCourse(el.dataset.act);break;
      case 'shape':showShape(page==='learn'?lesson.focus:undefined);break;
      case 'contrast':stop();Strategy.compare(info,lesson,icon);break;
      case 'bookmark':{
        const on=!record.book.includes(idx);
        (on?add:remove)(record.book,idx);persist();
        el.classList.toggle('active',on);el.innerHTML=icon('saved',22,on);el.title=on?phrase('保存を解除','おきにいりからはずす'):phrase('保存する','おきにいりにする');el.setAttribute('aria-label',el.title);
        notice(on?phrase('保存しました','おきにいりに いれたよ'):phrase('保存を解除しました','はずしたよ'));break;
      }
      case 'guide':guide();break;
      case 'shirts':openShirts();break;
      case 'role':playerInfo(el);break;
      case 'compare':compare(+el.dataset.variant);break;
      case 'close':el.closest('dialog').close();break;
      case 'play':togglePlay();break;
      case 'step':stop();updateScene(Number(el.dataset.step));break;
      case 'prev-step':stop();updateScene(scene-1);break;
      case 'next-step':stop();updateScene(scene+1);break;
      case 'zoom':
        if(zoom.open)closeZoom();
        else{zoom.innerHTML='<div class="row sides"><strong>'+(page==='quiz'?'クイズ':lesson.title)+'</strong>'+btn('close',icon('close'),'ctl','とじる')+'</div>';zoom.append($('.tactics'));zoom.showModal();centerZoom()}
        break;
      case 'reveal':
        $('.recall').remove();$('.answers').hidden=false;
        if(task.marks){showMarks();$('.decision-key span').textContent=decisionKey()}
        $('button[data-option]').focus({preventScroll:true});break;
      case 'mark':case 'answer':grade(Number(el.dataset.option));break;
      case 'again':stop();quizScreen(phase);window.scrollTo(0,0);break;
      case 'apply':stop();quizScreen(1);window.scrollTo(0,0);break;
      case 'listen':{
        const word=el.closest('.word');stop();
        speak(word?word.querySelector('span').textContent+'。'+word.querySelector('p').textContent:el.closest('.question')?task.question+($('.recall')?'':task.options.map((s,i)=>'。'+['エー','ビー','シー'][i]+'、'+s).join('')):narration());break;
      }
      case 'clear':{
        const field=main.querySelector('input');
        query=field.value=termFilter='';
        main.querySelectorAll('[data-tag]').forEach(t=>t.setAttribute('aria-pressed',String(t.dataset.tag==='')));
        dictionary();field.focus({preventScroll:true});break;
      }
      case 'filter':
        termFilter=el.dataset.tag;main.querySelectorAll('[data-tag]').forEach(t=>t.setAttribute('aria-pressed',String(t===el)));dictionary();break;
    }
  });
  document.addEventListener('keydown',e=>{
    if(page==='learn'&&!info.open&&!drawer.open&&!$('#pad-dialog').open&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&
       !e.target.closest('input,select,textarea,[contenteditable=true]')&&['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();stop();updateScene(scene+(e.key==='ArrowRight'?1:-1));return;
    }
    if(e.target.matches('.spot[role=button]')&&[' ','Enter'].includes(e.key)){e.preventDefault();grade(+e.target.dataset.option)}
    if(e.target.matches('.man')&&[' ','Enter'].includes(e.key)){e.preventDefault();playerInfo(e.target)}
  });
  $('#open-course').onclick=()=>{stop();drawer.innerHTML=menu();drawer.showModal();const current=drawer.querySelector('.current,.now');if(current)current.scrollIntoView({block:'nearest'})};
  zoom.addEventListener('close',closeZoom);
  window.addEventListener('hashchange',render);
  window.addEventListener('pagehide',stop);
  window.addEventListener('resize',centerZoom);
  render();
})();
