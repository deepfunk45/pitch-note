'use strict';
(() => {
  const $=s=>document.querySelector(s);
  const main=$('#main'), drawer=$('#drawer'), zoom=$('#zoom'), info=$('#info');
  const courses={intro:window.intro,advanced:window.advanced,kids:window.kids};
  const names={intro:'入門編',advanced:'中級編',kids:'こども'};
  const icons={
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
  const initial=()=>({book:[],passed:[],retry:[],last:0});
  let state={adultCourse:'intro',kidsMode:false,intro:initial(),advanced:initial(),kids:initial()};
  const storeKey='pitch-note:v1';
  try {
    const data=JSON.parse(localStorage.getItem(storeKey));
    if(data && ['intro','advanced'].includes(data.adultCourse) && Object.keys(courses).every(k=>data[k]&&Number.isInteger(data[k].last)&&data[k].last>=0&&data[k].last<12&&['book','passed','retry'].every(v=>Array.isArray(data[k][v])&&data[k][v].every(i=>Number.isInteger(i)&&i>=0&&i<12)))) state=data;
  } catch { volatile=true; }
  const persist=()=>{try{localStorage.setItem(storeKey,JSON.stringify(state));}catch{volatile=true}};
  function notice(text){
    const el=$('#toast');clearTimeout(messageTimer);el.textContent=text;el.classList.add('visible');
    messageTimer=setTimeout(()=>el.classList.remove('visible'),2200);
  }
  let course,idx,lesson,kid,page,record,scene=0,playing=0,answer=-1,termFilter='',query='';
  const phrase=(a,b)=>kid?b:a;
  const link=(p,i=idx,c=course)=>'#'+p+'/'+c+'/'+(i+1);
  const btn=(action,inner,css='',label='')=>'<button type="button" class="'+css+'" data-act="'+action+'"'+(label?' title="'+label+'" aria-label="'+label+'"':'')+'>'+inner+'</button>';
  const add=(arr,n)=>{if(!arr.includes(n))arr.push(n)};
  const remove=(arr,n)=>{const i=arr.indexOf(n);if(i>=0)arr.splice(i,1)};
  const textFor=(p)=>({learn:phrase('レッスン','まなぶ'),quiz:'クイズ',terms:phrase('用語集','ことば'),saved:phrase('保存済み','おきにいり')})[p];
  function nav(){
    const list=['learn','quiz','terms','saved'];
    $('#nav').innerHTML=list.map(p=>'<a href="'+link(p)+'" class="nav-'+p+'" '+(page===p?'aria-current="page"':'')+'>'+icon(p,19)+textFor(p)+'</a>').join('');
    $('#saved-link').href=link('saved');$('#saved-link').innerHTML=icon('saved',20,page==='saved')+'<span>'+textFor('saved')+'</span>';
    $('#saved-link').classList.toggle('isOn',page==='saved');
    $('#profiles').innerHTML=['adult','kid'].map((v,i)=>'<button type="button" data-act="'+v+'" aria-pressed="'+(i===Number(kid))+'">'+icon(v,17)+(i?'こども':phrase('大人','おとな'))+'</button>').join('');
    $('#open-course').innerHTML=icon('more',21)+phrase('一覧','えらぶ');
    $('#open-course').setAttribute('aria-label',phrase('レッスン一覧','レッスンをえらぶ'));
  }
  function menu(){
    const active=page==='quiz'?'quiz':'learn';
    const progress=record.passed.length;
    return '<div class="menu-top"><div class="row sides"><h2>'+phrase('学習コース','レッスン')+'</h2>'+btn('close',icon('close'),'close-drawer','とじる')+'</div>'+
      (kid?'':'<div class="levels">'+['intro','advanced'].map(c=>'<button type="button" data-act="'+c+'" aria-pressed="'+(course===c)+'">'+names[c]+'</button>').join('')+'</div>')+
      '<div class="row sides progress-text"><span>'+phrase('クリアしたレッスン','できた！')+'</span><span><b>'+progress+'</b> / 12</span></div><progress max="12" value="'+progress+'" aria-label="クリア"></progress></div>'+
      '<ol class="course-list">'+courses[course].map((l,i)=>'<li><a class="'+(i===idx?'current':'')+'" href="'+link(active,i)+'"><b>'+pad(i+1)+'</b><span>'+l.title+'</span>'+
      (record.passed.includes(i)?'<i class="done" aria-label="クリア">'+icon(kid?'star':'check',14,kid)+'</i>':record.retry.includes(i)?'<i class="retry" aria-label="復習">'+icon('again',15)+'</i>':'<i></i>')+'</a></li>').join('')+'</ol>';
  }
  function updateMenu(){$('#sidebar').innerHTML=menu()}
  function head(){
    const saved=record.book.includes(idx);
    return '<div class="lesson-head"><div class="topline"><span class="kicker">'+(kid?'レッスン '+(idx+1):'LESSON '+pad(idx+1))+'</span><span class="divline"></span><span>'+names[course]+'</span><span class="tiny-dot"></span><span>'+lesson.category+'</span></div>'+
      '<h1>'+lesson.title+'</h1><div class="quick">'+btn('bookmark',icon('saved',22,saved),'square '+(saved?'active':''),saved?phrase('保存を解除','おきにいりからはずす'):phrase('保存する','おきにいりにする'))+'</div></div>';
  }
  function soundButton(){
    return kid&&'speechSynthesis' in window&&'SpeechSynthesisUtterance' in window?btn('listen',icon('sound',22),'listen','きく'):'';
  }
  function board(){
    return '<div class="tactics"><div class="board-bar row sides"><div class="teams"><span><i></i>マリノス</span>'+(lesson.players.some(x=>x[1]===1)?'<span><i class="opp"></i>'+phrase('相手','あいて')+'</span>':'')+'</div>'+
      '<div class="direction">'+phrase('攻撃方向','せめる')+icon('arrow',20)+'</div></div>'+
      '<div class="surface">'+window.paintPitch(lesson,kid)+'</div>'+
      '<div class="controls">'+btn('play',icon('play',19,true),'play',phrase('再生','うごかす'))+
      '<div class="step-line">'+[0,1,2].map(i=>'<button type="button" class="step" data-act="step" data-step="'+i+'" aria-label="'+(i+1)+'"><span>'+(i+1)+'</span></button>').join('')+'</div>'+
      '<span class="stepcount"></span>'+btn('prev-step',icon('left',20),'ctl',phrase('前の場面','まえ'))+btn('next-step',icon('right',20),'ctl',phrase('次の場面','つぎ'))+btn('zoom',icon('expand',19),'ctl zoom-btn',phrase('拡大表示','おおきく'))+'</div>'+
      '<div class="voice"><div class="scene" aria-live="polite"></div>'+soundButton()+'</div></div>';
  }
  function stop(){
    clearTimeout(playing);playing=0;
    if(window.speechSynthesis) window.speechSynthesis.cancel();
    const b=$('.play'); if(b){b.innerHTML=icon('play',19,true);b.title=phrase('再生','うごかす');b.setAttribute('aria-label',b.title)}
  }
  function centerZoom(){
    const area=zoom.querySelector('.surface');
    if(!area||!zoom.open)return;
    const ball=lesson.balls[scene];
    const point=ball?(34+7.2*ball[0])/788:.5;
    area.scrollLeft=area.scrollWidth*point-area.clientWidth/2;
  }
  function updateScene(n){
    scene=Math.max(0,Math.min(2,n));
    const b=$('.tactics'); if(!b)return;
    setPitchStep(b,lesson,scene,kid);centerZoom();
    b.querySelectorAll('.step').forEach((el,i)=>{
      el.setAttribute('aria-pressed',String(i===scene));el.classList.toggle('reached',i<=scene);
    });
    b.querySelector('.step-line').style.setProperty('--pos',(scene*50)+'%');
    b.querySelector('.stepcount').textContent=(scene+1)+' / 3';
    b.querySelector('[data-act="prev-step"]').disabled=scene===0;
    b.querySelector('[data-act="next-step"]').disabled=scene===2;
    b.querySelector('.scene').textContent=lesson.steps[scene];
    if(kid&&playing)speak(lesson.steps[scene]);
  }
  function speak(words){
    if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return;
    speechSynthesis.cancel();
    const utterance=new SpeechSynthesisUtterance(words);utterance.lang='ja-JP';utterance.rate=.89;
    utterance.onerror=e=>{if(!['canceled','interrupted'].includes(e.error))notice('おとが でないよ。ぶんを よんでね。')};
    speechSynthesis.speak(utterance);
  }
  function togglePlay(){
    if(playing){stop();return}
    const b=$('.play');b.innerHTML=icon('pause',18,true);b.title=phrase('一時停止','とめる');b.setAttribute('aria-label',b.title);
    function advance(){
      if(scene===2){stop();return}
      updateScene(scene+1);playing=setTimeout(advance,kid?4800:4100);
    }
    const again=scene===2;
    playing=setTimeout(advance,kid?4600:again?2900:1650);
    updateScene(again?0:scene);
  }
  function lessonScreen(){
    main.innerHTML=head()+'<p class="lead">'+lesson.lead+'</p><div class="board-slot">'+board()+'</div>'+
      '<div class="lesson-actions"><details class="hint"><summary>'+icon('bulb',19)+phrase('観戦のヒント','ヒント')+icon('down',16)+'</summary><p>'+lesson.tip+'</p></details>'+
      '<a class="primary" href="'+link('quiz')+'">'+phrase('クイズに挑戦','クイズへ')+icon('arrow',19)+'</a></div>';
    updateScene(0);
  }
  function quizScreen(){
    answer=-1;
    main.innerHTML='<div class="topline"><span class="kicker">'+phrase('QUIZ ','クイズ ')+pad(idx+1)+'</span><span class="divline"></span>'+lesson.title+'</div>'+
      '<div class="question row sides"><h1>'+lesson.question+'</h1>'+soundButton()+'</div>'+
      '<div class="quiz-grid"><div class="board-slot">'+board()+'</div><div class="challenges"><div class="answers">'+lesson.options.map((text,i)=>'<button type="button" data-act="answer" data-option="'+i+'"><b>'+('AB'[i])+'</b><span>'+text+'</span></button>').join('')+'</div><div id="result" aria-live="polite"></div><a class="quiet" href="'+link('learn')+'">'+icon('left',16)+phrase('レッスンに戻る','もういちど みる')+'</a></div></div>';
    updateScene(2);
  }
  function grade(i){
    if(answer!==-1)return;
    answer=i;stop();
    const ok=i===lesson.correct;
    if(ok){add(record.passed,idx);remove(record.retry,idx)}else add(record.retry,idx);
    persist();updateMenu();
    main.querySelectorAll('[data-option]').forEach((e,j)=>{
      e.disabled=true;
      if(j===lesson.correct)e.classList.add('yes');else if(j===i)e.classList.add('no');
    });
    const complete=record.passed.length===12&&ok;
    const title=complete?phrase('全12問クリア！','ぜんぶ できたよ！'):ok?phrase('正解！','せいかい！'):phrase('正解は '+('AB'[lesson.correct]),'こたえは '+('AB'[lesson.correct])+' だよ');
    let next=complete?0:(idx+1)%12;
    if(idx===11&&!complete){const pending=courses[course].findIndex((_,i)=>!record.passed.includes(i));if(pending>=0)next=pending}
    const to=complete&&course==='intro'?link('learn',state.advanced.last,'advanced'):link('learn',next);
    const label=complete&&course==='intro'?'中級編へ':complete?phrase('最初から復習','もういっかい'):idx===11?phrase('レッスンへ','レッスンへ'):phrase('次のレッスン','つぎへ');
    $('#result').innerHTML='<div class="feedback '+(ok?'success':'')+'"><strong>'+icon(ok?'check':'bulb',20)+title+'</strong><p>'+lesson.why+'</p></div>'+
      (!ok?btn('again',icon('again',17)+phrase('もう一度答える','もういちど'),'retry-btn'):'')+
      '<a class="primary" href="'+to+'">'+label+icon('arrow')+'</a>';
    if(kid)speak(title+'。'+lesson.why);
    if($('#result').getBoundingClientRect().bottom>window.innerHeight-80)$('#result').scrollIntoView({block:'center'});
  }
  const kidTerms=[
    ['','ゴール','ボールが あいての ゴールに はいると １てん！',''],
    ['','パス','なかまに ボールを おくること。',''],
    ['','ドリブル','ボールを あしで うごかしながら すすむよ。',''],
    ['','シュート','ゴールを ねらって ボールを けること。',''],
    ['','キーパー','じぶんの ゴールを まもるひと。',''],
    ['','スペース','ひとが いない あいた ばしょだよ。',''],
    ['','カウンター','ボールを とったら すぐに せめること。',''],
    ['','クロス','よこから ゴールの まえへ おくる パス。','']
  ];
  const clean=s=>s.normalize('NFKC').toLowerCase().replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96)).replace(/\s/g,'');
  function dictionary(){
    const list=(kid?kidTerms:window.terms).filter(t=>(!termFilter||t[3]===termFilter)&&clean(t.join(' ')).includes(clean(query)));
    $('#words').innerHTML=list.map(t=>'<details class="word"><summary>'+(t[0]?'<b>'+t[0]+'</b>':'')+'<span>'+t[1]+'</span>'+icon('down',18)+'</summary><div class="row sides"><p>'+t[2]+'</p>'+soundButton()+'</div></details>').join('')||'<p class="empty">該当する用語がありません。</p>';
  }
  function termsScreen(){
    query='';termFilter='';
    main.innerHTML='<div class="topline"><span class="kicker">PITCH NOTE</span></div><h1>'+phrase('サッカー用語集','サッカーの ことば')+'</h1>'+
      (kid?'':'<label class="search">'+icon('search')+'<input type="search" aria-label="用語を検索" placeholder="用語を検索（例：CB、オフサイド）"></label><div class="filters">'+['','ポジション','攻撃','守備','ルール'].map(c=>'<button data-act="filter" aria-pressed="'+(!c)+'" data-tag="'+c+'">'+(c||'すべて')+'</button>').join('')+'</div>')+
      '<div id="words"></div>';
    if(!kid)main.querySelector('input').oninput=e=>{query=e.target.value;dictionary()};
    dictionary();
  }
  function savedScreen(){
    const rows=kid?['kids']:['intro','advanced'];
    function stack(key){
      return rows.map(c=>state[c][key].map(i=>'<a class="item row" href="'+link(key==='retry'?'quiz':'learn',i,c)+'"><b>'+names[c]+' '+pad(i+1)+'</b><span>'+courses[c][i].title+'</span>'+icon('right',18)+'</a>').join('')).join('');
    }
    const tries=stack('retry');
    main.innerHTML='<div class="topline"><span class="kicker">PITCH NOTE</span></div><h1>'+textFor('saved')+'</h1><div class="box">'+(stack('book')||'<div class="empty">'+icon('saved',26)+'<p>'+phrase('レッスンのしおりを押すと、ここに保存されます。','しおりを おすと ここに はいるよ。')+'</p></div>')+'</div>'+
      (tries?'<h2>'+phrase('もう一度解く','もういちど やってみよう')+'</h2><div class="box">'+tries+'</div>':'')+
      '<a class="quiet" href="'+link('learn')+'">'+icon('left',16)+phrase('レッスンに戻る','まなぶ')+'</a>';
  }
  function closeZoom(){
    if(zoom.querySelector('.tactics'))$('.board-slot').append(zoom.querySelector('.tactics'));
    if(zoom.open)zoom.close();
  }
  function render(){
    stop();closeZoom();if(info.open)info.close();if(drawer.open)drawer.close();
    const [p,c,n]=location.hash.slice(1).split('/');
    page=['learn','terms','quiz','saved'].includes(p)?p:'learn';
    course=Object.hasOwn(courses,c)?c:state.kidsMode?'kids':state.adultCourse;
    kid=course==='kids';state.kidsMode=kid;if(!kid)state.adultCourse=course;
    record=state[course];idx=Number.isInteger(+n)&&+n>0&&+n<=12?+n-1:record.last;record.last=idx;
    lesson=courses[course][idx];persist();
    document.body.classList.toggle('kid',kid);
    document.body.dataset.page=page;
    document.title=(page==='learn'?lesson.title:textFor(page))+' ｜ PITCH NOTE';
    nav();updateMenu();
    ({learn:lessonScreen,quiz:quizScreen,terms:termsScreen,saved:savedScreen})[page]();
    $('footer').innerHTML=kid?'あおが マリノス。みぎに せめよう！':'マリノスを例にした非公式の学習アプリ。戦術図は架空の場面です。<br>学習記録はこのブラウザに保存されます。';
    if(volatile)$('footer').textContent=phrase('このブラウザでは記録は一時的です。','きろくを ほぞん できないよ。');
    window.scrollTo(0,0);
  }
  // Merge updates when family members switch between tabs on the same device.
  window.addEventListener('storage',e=>{
    if(e.key!==storeKey||!e.newValue)return;
    try {
      const next=JSON.parse(e.newValue);
      for(const c of Object.keys(courses)){
        if(next[c]&&['book','passed','retry'].every(k=>Array.isArray(next[c][k])&&next[c][k].every(v=>Number.isInteger(v)&&v>=0&&v<12))){
          state[c]=next[c];
        }
      }
      record=state[course];updateMenu();
      if(page==='saved')savedScreen();
    }catch{}
  });
  function changeCourse(c){
    const target=link('learn',state[c].last,c);
    if(location.hash===target)render();else location.hash=target;
  }
  function playerInfo(el){
    if(kid)return;
    stop();
    const [code,team]=lesson.players[Number(el.dataset.n)];
    const term=window.terms.find(t=>t[0]===code);
    info.innerHTML='<div class="row sides"><span class="kicker">'+(team?'相手チーム':'マリノス')+'</span>'+btn('close',icon('close'),'ctl','閉じる')+'</div><h2 id="info-title">'+code+'　'+(term?term[1]:'選手')+'</h2><p>'+(term?term[2]:'この場面の選手を見分けるための記号です。')+'</p>';
    info.showModal();
  }
  document.addEventListener('click',e=>{
    const el=e.target.closest('[data-act],.man,a');
    if(!el){if([zoom,drawer,info].includes(e.target))e.target.close();return}
    if(el.matches('a')){if(drawer.open)drawer.close();if(el.hash===location.hash)render();return}
    if(el.matches('.man')){playerInfo(el);return}
    switch(el.dataset.act){
      case 'adult':if(kid)changeCourse(state.adultCourse);break;
      case 'kid':if(!kid)changeCourse('kids');break;
      case 'intro':case 'advanced':changeCourse(el.dataset.act);break;
      case 'bookmark':{
        const on=!record.book.includes(idx);
        (on?add:remove)(record.book,idx);persist();
        el.classList.toggle('active',on);el.innerHTML=icon('saved',22,on);el.title=on?phrase('保存を解除','おきにいりからはずす'):phrase('保存する','おきにいりにする');el.setAttribute('aria-label',el.title);
        notice(on?phrase('保存しました','おきにいりに いれたよ'):phrase('保存を解除しました','はずしたよ'));break;
      }
      case 'close':el.closest('dialog').close();break;
      case 'play':togglePlay();break;
      case 'step':stop();updateScene(Number(el.dataset.step));break;
      case 'prev-step':stop();updateScene(scene-1);break;
      case 'next-step':stop();updateScene(scene+1);break;
      case 'zoom':
        if(zoom.open)closeZoom();
        else{zoom.innerHTML='<div class="row sides"><strong>'+lesson.title+'</strong>'+btn('close',icon('close'),'ctl','とじる')+'</div>';zoom.append($('.tactics'));zoom.showModal();centerZoom()}
        break;
      case 'answer':grade(Number(el.dataset.option));break;
      case 'again':stop();quizScreen();break;
      case 'listen':{
        const word=el.closest('.word');stop();
        speak(word?word.querySelector('span').textContent+'。'+word.querySelector('p').textContent:el.closest('.question')?lesson.question+'。エー、'+lesson.options[0]+'。ビー、'+lesson.options[1]:lesson.steps[scene]);break;
      }
      case 'filter':
        termFilter=el.dataset.tag;main.querySelectorAll('[data-tag]').forEach(t=>t.setAttribute('aria-pressed',String(t===el)));dictionary();break;
    }
  });
  document.addEventListener('keydown',e=>{
    if(e.target.matches('.man')&&[' ','Enter'].includes(e.key)){e.preventDefault();playerInfo(e.target)}
  });
  $('#open-course').onclick=()=>{stop();drawer.innerHTML=menu();drawer.showModal();const current=drawer.querySelector('.current');if(current)current.scrollIntoView({block:'nearest'})};
  zoom.addEventListener('close',closeZoom);
  window.addEventListener('hashchange',render);
  window.addEventListener('pagehide',stop);
  window.addEventListener('resize',centerZoom);
  render();
})();
