'use strict';
window.Match=(()=>{
  const S=window.Soccer,B=window.Playbook;
  let active=null,audio;
  const paths={
    controller:'M7 6h10c3 0 4 4 5 12 0 3-3 3-5 0l-2-2H9l-2 2c-2 3-5 3-5 0C3 10 4 6 7 6Zm-1 5h4M8 9v4m7-1h.1m2.8-2h.1',
    redo:'M3 5v6h6M4 10a8 8 0 1 1 2 8', help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9.3 9a2.8 2.8 0 1 1 4.4 2.5c-1 .7-1.7 1.1-1.7 2.5M12 17h.01',
    mute:'M3 9h4l5-5v16l-5-5H3zm13 0 5 6m-5 0 5-6',sound:'M3 9h4l5-5v16l-5-5H3Zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
    star:'m12 2 3 6.5 7 .9-5.2 5 1.3 7-6.1-3.5-6.1 3.5 1.3-7L2 9.4l7-.9Z',
    mix:'M3 6h3c5 0 7 12 12 12h3M3 18h3c1.5 0 2.6-.8 3.6-2.1m4.7-7.8C15.4 6.6 16.4 6 18 6h3m-3-3 3 3-3 3m0 6 3 3-3 3',
    pass:'M3 11.5 21 3l-7.5 18-3-8-7.5-1.5Zm7.5 1.5L21 3',
    shoot:'M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 1 1 17 0M12 1v5m0 12v5M1 12h5m12 0h5M10 12a2 2 0 1 1 4 0 2 2 0 1 1-4 0',
    arrow:'M4 12h15m-6-6 6 6-6 6',close:'M6 6l12 12M6 18 18 6', move:'M4 12h16M12 4v16M9 7l3-3 3 3M9 17l3 3 3-3M7 9l-3 3 3 3m10-6 3 3-3 3',
    lesson:'M12 6C9 4 6 3 2 4v15c4-1 7 0 10 2 3-2 6-3 10-2V4c-4-1-7 0-10 2v15',
    shield:'M12 2 3 5v7c0 5 5 8 9 10 4-2 9-5 9-10V5ZM8 12l3 3 5-6'
  };
  const icon=(name,size=20,fill=false)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="'+(fill?'currentColor':'none')+'" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[name]+'"/></svg>';
  const $=sel=>document.querySelector(sel);
  const fmt=n=>String(n).padStart(2,'0');
  const starRow=n=>'<span class="medals" aria-label="'+n+' / 3">'+[1,2,3].map(i=>'<i class="'+(i<=n?'lit':'')+'">'+icon('star',14,true)+'</i>').join('')+'</span>';
  const button=(cmd,content,cls='',label='')=>'<button type="button" data-game="'+cmd+'" class="'+cls+'"'+(label?' aria-label="'+label+'" title="'+label+'"':'')+'>'+content+'</button>';
  function ping(rec,what){
    if(!rec.sound||!audio)return;
    const motif={pass:[340],shot:[203,128],goal:[523,659,784,1047],won:[523,784,1047],receive:[495],on:[660,880]}[what]||[300,229];
    motif.forEach((freq,i)=>{
      const osc=audio.createOscillator(),gain=audio.createGain(),time=audio.currentTime+i*.085;
      osc.type='sine';osc.frequency.setValueAtTime(freq,time);
      gain.gain.setValueAtTime(.001,time);gain.gain.exponentialRampToValueAtTime(.12,time+.01);
      gain.gain.exponentialRampToValueAtTime(.001,time+.19);
      osc.connect(gain);gain.connect(audio.destination);osc.start(time);osc.stop(time+.2);
    });
  }
  function menu(course){
    const kid=course==='kids',a=active,rec=a?.rec||B.read(kid);
    const lesson='#play/'+course+'/';
    const total=rec.scores.reduce((n,r)=>n+B.stars(r),0);
    const day=window.practice.today();
    return '<div class="play-menu"><div class="row sides"><h2>'+(kid?'れんしゅう':'トレーニング')+'</h2>'+button('close',icon('close'),'close-drawer','とじる')+'</div>'+
      '<div class="collection">'+icon('star',19,true)+'<b>'+total+'</b><span>/ 27</span><progress value="'+total+'" max="27" aria-label="スター"></progress></div>'+
      '<a class="mix-link '+(a?.solo==null?'on':'')+'" href="'+lesson+'mix">'+icon('mix',18)+(kid?'おまかせ 5ほん':'おまかせ 5本')+'</a>'+
      '<ol class="drill-list">'+B.drills.map((d,i)=>{
        const r=rec.scores[i],due=!!r.miss||r.due>0&&r.due<=day;
        return '<li><a class="'+(a?.type===i?'now':'')+'" href="'+lesson+(i+1)+'"'+(a?.type===i?' aria-current="true"':'')+'><b>'+fmt(i+1)+'</b><span>'+d.title[+kid]+'</span>'+
          (due?'<span class="training-due" aria-label="'+(kid?'もういちど':'復習')+'">'+icon('redo',13)+'</span>':'')+starRow(B.stars(r))+'</a></li>';
      }).join('')+'</ol><p class="streak">'+(kid?'れんぞく きろく':'最高連続クリア')+'<b>'+rec.best+'</b></p></div>';
  }
  function start(main,course,slot,updateMenu,notify,speak){
    const kid=course==='kids',k=+kid;
    const text=(a,b)=>kid?b:a;
    const solo=Number.isInteger(+slot)&&+slot>0&&+slot<=9?+slot-1:null;
    const rec=B.read(kid),history=[],results=[],abort=new AbortController(),keys=new Set();
    const on=(el,type,fn,opts={})=>el.addEventListener(type,fn,{...opts,signal:abort.signal});
    let s,raf,last=0,drawn=-1,doneAt=null,reported=false,joystick=null,drag=null,aim=null;
    const ctx=active={rec,solo,type:0,dispose(){
      abort.abort();cancelAnimationFrame(raf);active=null;
    }};
    const info=$('#info'),drawer=$('#drawer');
    main.innerHTML='<div class="game-shell">'+
      '<div class="game-meta"><div class="rounds"></div><div class="game-tools">'+
        button('sound','','game-tool')+button('restart',icon('redo',19),'game-tool',text('配置をリセット','やりなおす'))+
        button('help',icon('help',20),'game-tool',text('操作方法','あそびかた'))+'</div></div>'+
      '<div class="game-head"><h1></h1><span class="game-badge"></span></div>'+
      '<div class="mission"><span></span>'+(kid?button('listen',icon('sound',17),'say','きく'):'')+'</div>'+
      '<div class="game-card"><div class="ground">'+
        '<canvas width="1500" height="960" tabindex="0" role="application"></canvas>'+
        '<div class="clock" hidden></div><div class="banner" hidden></div></div>'+
      '<div class="match-pad"><div class="stick" aria-hidden="true"><div class="knob">'+icon('move',24)+'</div></div>'+
      '<div class="touch-hint"></div><div class="actions">'+
        button('pass','','pass-btn')+button('shoot','','shoot-btn')+'</div></div>'+
      '<div class="match-pad aim-pad" aria-live="polite" hidden></div>'+
      '<div class="outcome" aria-live="polite" hidden></div></div>'+
      '<div class="game-lower"><a id="back-lesson"></a><button type="button" data-game="help">'+icon('controller',19)+text('操作方法','あそびかた')+'</button></div></div>';
    const canvas=main.querySelector('canvas'),stick=$('.stick'),knob=$('.knob'),out=$('.outcome');
    const render=window.makeArena(canvas,kid);
    const soundBtn=main.querySelector('[data-game=sound]');
    function soundUI(){
      soundBtn.innerHTML=icon(rec.sound?'sound':'mute',18);
      soundBtn.title=rec.sound?text('効果音を消す','おとを けす'):text('効果音を出す','おとを だす');
      soundBtn.setAttribute('aria-label',soundBtn.title);soundBtn.setAttribute('aria-pressed',String(rec.sound));
    }
    function unlock(){
      if(!rec.sound)return;
      try{
        const Audio=window.AudioContext||window.webkitAudioContext;
        if(!Audio)throw Error();
        audio=audio||new Audio();
        if(audio.state==='suspended')audio.resume().catch(()=>{});
      }catch{rec.sound=false;soundUI();notify(text('この端末では効果音が使えません','おとが でないよ'))}
    }
    soundUI();
    on(window,'storage',event=>{
      if(event.key!==B.key(kid))return;
      Object.assign(rec,B.read(kid));
      soundUI();updateRounds();updateMenu();
    });
    function updateRounds(){
      const round=history.length;
      $('.rounds').innerHTML='<span class="kicker">'+text(solo===null?'MIX':'PLAY',solo===null?'おまかせ':'れんしゅう')+'</span>'+
        '<b>'+round+' <span>/ 5</span></b><div class="round-track">'+Array.from({length:5},(_,i)=>'<i class="'+(i<results.length?(results[i]?'hit':'miss'):i===round-1?'here':'')+'"></i>').join('')+'</div>';
      $('.game-badge').innerHTML=starRow(B.stars(rec.scores[s.type]));
    }
    function actions(){
      const come=s.type===7 && s.owner!==s.user;
      const defense=s.type===8;
      const a=$('.pass-btn'),b=$('.shoot-btn');
      a.hidden=s.type===0||defense;
      b.hidden=come;
      a.innerHTML=icon('pass',19)+'<span>'+(come?text('呼ぶ','よぶ'):'パス')+'</span>';
      b.innerHTML=icon(defense?'shield':'shoot',21)+'<span>'+(defense?text('寄せる','よせる'):'シュート')+'</span>';
      $('.touch-hint').innerHTML=defense?text('相手の前へ移動<br>近づくと自動で奪う','まえに でよう！'):
        come?text('移動してパスを呼ぶ','うごいて よぼう！'):text('ピッチをタップで移動<br>味方でパス・ゴールでシュート','いく ところを<br>タップ！');
      const keys=defense?'Zで寄せる。':come?'Xでパスを呼ぶ。':(a.hidden?'':'Xでパス、')+'Zでシュート。';
      canvas.setAttribute('aria-label',$('.mission span').textContent+' '+text('矢印キーで移動。'+keys,'いく ところを タップ。'));
    }
    function release(){
      joystick=drag=null;keys.clear();knob.style.transform='';
      if(s)S.steer(s,0,0);
    }
    // On repeat attempts, the player makes the decision previously assisted
    // by the pass/shot button. Direct taps on the field still work in one step.
    const pad=$('.match-pad'),chooser=$('.aim-pad');
    function aimMode(action){
      release();
      aim=action;
      chooser.hidden=!aim;
      pad.hidden=!!aim;
      if(!aim)return;
      const pass=aim==='pass';
      const targets=S.candidates(s).sort((a,b)=>a.y-b.y);
      chooser.classList.toggle('pass',pass);
      const choices=[0,1].map(i=>{
        const where=i?text('下','した'):text('上','うえ');
        const label=pass?targets[i].num+text('番','ばん'):where;
        return button(i?'lower':'upper','<span>'+(i?'↓':'↑')+'</span>'+label,'pick');
      });
      chooser.innerHTML=button('cancel',icon('close'),'cancel-aim',text('戻る','もどる'))+
        '<strong>'+(pass?text('誰にパス？','だれに パス？'):text('どちらに打つ？','どっちへ？'))+'</strong>'+choices.join('');
      if(document.activeElement===document.body)chooser.querySelector('.pick').focus({preventScroll:true});
    }
    function aimAt(bottom){
      const pass=aim==='pass';
      aimMode(null);
      if(pass)S.pass(s,S.candidates(s).sort((a,b)=>a.y-b.y)[+bottom]);
      else S.shoot(s,bottom?418:270);
    }
    function begin(same=false){
      release();
      if(!same){
        if(results.length===5){history.length=0;results.length=0}
        ctx.type=solo??B.pick(rec,kid,window.practice.today(),history);
        history.push(ctx.type);
      }
      const seed=same?s.seed:Math.floor(Math.random()*4294967296);
      s=S.make(ctx.type,seed,kid,same?s.rank:B.stars(rec.scores[ctx.type]));
      reported=false;doneAt=null;drawn=-1;aimMode(null);
      const d=B.drills[s.type];
      $('.game-head h1').textContent=d.title[k];$('.mission span').textContent=d.goal[k];
      if(kid){delete $('.mission .say').dataset.hint;$('.mission .say').setAttribute('aria-label','きく')}
      $('.banner').hidden=true;$('.clock').hidden=s.type!==5;
      out.hidden=true;out.innerHTML='';$('.match-pad').hidden=false;
      const target=d.lesson[k];
      const lessonLink=$('#back-lesson');
      if(!target){
        lessonLink.removeAttribute('href');
        lessonLink.dataset.game='offside';
        lessonLink.setAttribute('role','button');lessonLink.tabIndex=0;
        lessonLink.innerHTML=icon('lesson',17)+'ずで みる　オフサイド';
      }else{
        const [c,i]=target.split('/');
        delete lessonLink.dataset.game;
        lessonLink.removeAttribute('role');lessonLink.removeAttribute('tabindex');
        lessonLink.href='#learn/'+target;
        lessonLink.innerHTML=icon('lesson',17)+text('図で学ぶ　','ずを みる　')+window[c][+i-1].title;
      }
      actions();updateRounds();updateMenu();
      if(same||history.length>1)main.scrollIntoView({block:'nearest'});
    }
    function offsideGuide(){
      release();
      const diagram=(x,caption)=>'<figure><svg viewBox="0 0 168 116" role="img" aria-label="'+caption+'">'+
        '<rect width="168" height="116" fill="#117952"/><path d="M161 34H142V82H161ZM161 0V116" fill="none" stroke="white" stroke-width="2"/>'+
        '<path d="M96 0V116" stroke="#ffef54" stroke-width="3" stroke-dasharray="6 3"/>'+
        '<g stroke="#fff" stroke-width="2"><circle fill="#ff812b" cx="96" cy="81" r="10"/><circle fill="#ffbf15" cx="146" cy="62" r="9"/>'+
        '<circle fill="#164ddb" cx="22" cy="86" r="10"/><circle fill="#164ddb" cx="'+x+'" cy="42" r="10"/></g>'+
        '<path d="M'+(x-7)+' 15h14l-7 11z" fill="#ffed42"/><circle cx="34" cy="78" r="6" fill="white" stroke="#152747" stroke-width="2"/>'+
        '</svg><figcaption>'+caption+'</figcaption></figure>';
      info.innerHTML='<div class="row sides"><h2 id="info-title">オフサイド</h2>'+button('close',icon('close'),'ctl','とじる')+'</div>'+
        '<p>なかまが ける とき、きみは どこ？</p><div class="offside-guide">'+diagram(69,'○　よぶ')+diagram(119,'×　はやい')+'</div>'+
        '<p>この ずでは、せんの うえも OK。パスが でたら、せんを こえて うけよう！</p>';
      info.showModal();
    }
    function help(){
      release();
      const lines=kid?[
        ['move','きいろの ▼ が きみ。いきたい ところを タップ。'],
        ['pass','あおの なかまを タップで パス。'],
        ['shoot','ゴールの すみを タップ！'],
        ['controller','ほしを とると、パスや シュートの むきを えらべるよ。'],
        ['star','できたら ほし。ちがう ばしょで 3かい やろう。']
      ]:[
        ['move','黄色い▼が操作する選手。ピッチをタップ、または左のスティックで移動。'],
        ['pass','味方をタップしてパス。受け手に操作が移る。ボタンなら空いた味方を優先。'],
        ['shoot','ゴールをタップして狙う。シュートボタンはGKから遠い側を狙う。'],
        ['controller','星を取ったら、パス先が2人のときとGKとの1対1では、ボタンでも方向を選ぼう。上下キーでも選択できます。'],
        ['controller','キーボードは矢印かWASDで移動、Xでパス、Zでシュート。守備ではZで寄せる。'],
        ['star','各テーマで3回成功すると星が3つ。おまかせでは苦手な場面を繰り返す。']
      ];
      info.innerHTML='<div class="row sides"><h2 id="info-title">'+text('操作方法','あそびかた')+'</h2>'+button('close',icon('close'),'ctl','とじる')+'</div>'+
        lines.map(([i,l])=>'<p class="game-how">'+icon(i)+'<span>'+l+'</span></p>').join('')+
        '<p class="rule-note">'+text('操作を休むと時間も止まります。少人数の練習用ルールで、オフサイド判定は専用の練習のみです。','とまると あいても とまるよ。')+'</p>';
      info.showModal();
    }
    function report(t){
      if(reported)return;
      reported=true;doneAt=t;release();
      results.push(s.end.win);B.mark(rec,s,window.practice.today());
      if(!B.save(kid,rec))notify(text('この端末では記録は一時的です','きろくが のこらないよ'));
      updateRounds();updateMenu();
      $('.match-pad').hidden=true;
      const won=s.end.win,kind=s.end.kind;
      const title=won?(kind==='won'?'STOP!':'GOAL!'):s.end.goal?text('ゴール！ あと一歩','ゴール！ あとすこし'):text('もう一度！','もういちど！');
      const hint=(won?B.drills[s.type].tip:kind==='practice'?B.drills[s.type].goal:B.reasons[kind])[k];
      if(kid){
        $('.mission .say').dataset.hint=hint;
        $('.mission .say').setAttribute('aria-label','ヒントを きく');
      }
      const banner=$('.banner');banner.textContent=title;banner.hidden=false;
      banner.classList.toggle('won',won);
      const last=results.length===5;
      const label=last?text('次の5本','つぎの 5ほん'):text('次の1本','つぎへ');
      const summary=last?'<strong class="summary">'+text('今回の記録　','きろく　')+results.filter(Boolean).length+' / 5</strong>':'';
      out.hidden=false;
      out.innerHTML='<div>'+summary+'<p>'+hint+'</p></div><div class="out-actions">'+
        (won?'':button('retry',icon('redo',16)+text('再挑戦','もういちど'),'try-same'))+
        button('next',label+icon('arrow',17),'next-round')+'</div>';
      if(kid&&rec.sound)speak(hint);
    }
    function next(retry){
      if(!s.end)return;
      if(retry)results.pop();
      begin(retry);
    }
    function command(cmd){
      if(cmd==='close'){if(info.open)info.close();else drawer.close();return}
      if(cmd==='sound'){rec.sound=!rec.sound;unlock();soundUI();B.save(kid,rec);ping(rec,'on');return}
      if(cmd==='listen'){speak($('.mission .say').dataset.hint||$('.mission span').textContent);return}
      if(cmd==='help'){help();return}
      if(cmd==='offside'){offsideGuide();return}
      if(cmd==='cancel'){aimMode(null);return}
      if(cmd==='upper'||cmd==='lower'){if(aim)aimAt(cmd==='lower');return}
      if(cmd==='next'||cmd==='retry'){next(cmd==='retry');return}
      if(cmd==='restart'){if(s.end)next(!s.end.win);else begin(true);return}
      if(s.end||s.flight||aim)return;
      if(cmd==='pass'){
        if(s.rank&&S.candidates(s).length>1)aimMode(cmd);
        else S.pass(s);
        return;
      }
      if(cmd==='shoot'){
        if(s.type===8)S.run(s,s.owner.x-90,s.owner.y+(344-s.owner.y)*.38);
        else if(s.owner!==s.user)S.pass(s);
        else if(s.rank&&s.type===0)aimMode(cmd);
        else S.shoot(s);
      }
    }
    on(document,'click',e=>{
      const el=e.target.closest('[data-game]');
      if(!el)return;
      unlock();command(el.dataset.game);
    });
    function point(e){
      const r=canvas.getBoundingClientRect();
      return {x:(e.clientX-r.left)*1000/r.width,y:(e.clientY-r.top)*640/r.height};
    }
    function tap(p){
      if(s.end||s.flight)return;
      if(aim)aimMode(null);
      if(s.type===8){
        if(S.dist(s.owner,p)<64)command('shoot');
        else S.run(s,p.x,p.y);
        return;
      }
      if(s.user!==s.owner){
        if(S.dist(p,{x:s.owner.x,y:s.owner.y-28})<62)S.pass(s);
        else S.run(s,p.x,p.y);
        return;
      }
      const hit=S.candidates(s).find(q=>S.dist(p,{x:q.x,y:q.y-33})<57);
      if(hit)S.pass(s,hit);
      else if(p.x>867&&p.y>202&&p.y<464)S.shoot(s,p.y);
      else if(S.dist(p,{x:s.user.x,y:s.user.y-30})<41)S.steer(s,0,0);
      else S.run(s,p.x,p.y);
    }
    on(canvas,'pointerdown',e=>{
      if(s.end||s.flight||e.button!==0)return;
      if(aim)aimMode(null);
      unlock();canvas.focus({preventScroll:true});
      canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,start:point(e),moved:false};
    });
    on(canvas,'pointermove',e=>{
      if(drag?.id!==e.pointerId)return;
      const p=point(e);
      if(S.dist(p,drag.start)>17)drag.moved=true;
      if(drag.moved)S.run(s,p.x,p.y);
    });
    on(canvas,'pointerup',e=>{
      if(drag?.id!==e.pointerId)return;
      if(!drag.moved)tap(point(e));
      else S.run(s,point(e).x,point(e).y);
      drag=null;
    });
    on(canvas,'pointercancel',release);
    const joystickMove=e=>{
      if(e.pointerId!==joystick)return;
      const r=stick.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
      const radius=r.width*.28,d=Math.max(radius,Math.hypot(x,y));
      knob.style.transform='translate('+(x/d*radius)+'px,'+(y/d*radius)+'px)';
      S.steer(s,x/d,y/d);
    };
    on(stick,'pointerdown',e=>{
      if(s.end||e.button!==0)return;
      unlock();joystick=e.pointerId;stick.setPointerCapture(e.pointerId);joystickMove(e);
    });
    on(stick,'pointermove',joystickMove);
    for(const name of ['pointerup','lostpointercapture','pointercancel'])on(stick,name,e=>{if(e.pointerId===joystick)release()});
    const axis=()=>S.steer(s,
      Number(keys.has('arrowright')||keys.has('d'))-Number(keys.has('arrowleft')||keys.has('a')),
      Number(keys.has('arrowdown')||keys.has('s'))-Number(keys.has('arrowup')||keys.has('w')));
    on(window,'keydown',e=>{
      if(info.open||drawer.open||e.metaKey||e.ctrlKey||e.altKey)return;
      const key=e.key.toLowerCase();
      if(e.target?.dataset?.game==='offside'&&['enter',' '].includes(key)){e.preventDefault();offsideGuide();return}
      if(aim){
        if(['arrowup','arrowdown','w','s','escape'].includes(key)){
          e.preventDefault();
          if(!e.repeat){if(key==='escape')aimMode(null);else aimAt(key==='arrowdown'||key==='s')}
        }
        return;
      }
      if(!['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d','x','z','r'].includes(key))return;
      e.preventDefault();
      if(e.repeat)return;
      unlock();
      if(key==='x'||key==='z'||key==='r')command(({x:'pass',z:'shoot',r:'restart'})[key]);
      else {keys.add(key);axis()}
    });
    on(window,'keyup',e=>{if(keys.delete(e.key.toLowerCase()))axis()});
    on(window,'blur',release);
    on(document,'visibilitychange',()=>{last=0;release()});
    const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function frame(ms){
      const t=ms/1000,dt=Math.min(.06,last?t-last:0);last=t;
      if(!drawer.open&&!info.open&&!document.hidden&&!aim){
        const resting=!s.target&&!s.flight&&!s.input.x&&!s.input.y&&!s.events.length;
        if(resting&&drawn>=0&&t-drawn<1/12&&(!s.end||t-doneAt>2.6)){
          raf=requestAnimationFrame(frame);return;
        }
        drawn=t;
        S.advance(s,dt);
        for(const event of s.events){
          ping(rec,event);
          if(event==='receive')actions();
        }
        s.events.length=0;
        if(s.type===5)$('.clock').textContent=Math.max(0,s.timeLimit-s.clock).toFixed(1)+' s';
        if(s.end&&!reported)report(t);
        const age=doneAt===null?0:t-doneAt;
        render(s,reduce?0:t,reduce&&s.end?4:age);
      }else release();
      raf=requestAnimationFrame(frame);
    }
    begin();raf=requestAnimationFrame(frame);
  }
  return {icon,start,menu,dispose(){active?.dispose()}};
})();
