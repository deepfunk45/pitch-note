// A single top-layer surface keeps keyboard focus through the camera shot,
// the lower third and the match report, including in native fullscreen.
window.FullTime=(()=>{
  'use strict';
  const length=3.8;
  function stats(s,kid){
    const [a,b]=s.stats;
    const row=(label,key,show=v=>v)=>[label,show(a[key],a),show(b[key],b),a[key],b[key]];
    const rows=[
      row('シュート','shots'),
      row(kid?'パス せいこう':'パス成功 / 試行','completed',(n,t)=>kid?n:n+' / '+t.passes),
      row(kid?'セーブ':'GKセーブ','saves'),
      row(kid?'うかした パス':'浮き球','lofts')
    ];
    if(s.eleven)rows.push(row('ファウル','fouls'));
    if(!kid){
      const home=a.time+(a.added||0),away=b.time+(b.added||0);
      const pct=home+away?Math.round(home/(home+away)*100):50;
      rows.push(['ボール保持',pct+'%',(100-pct)+'%',pct,100-pct]);
    }
    return rows;
  }
  function markup({s,kid,result,badge,tip,training,gamesLink,format,replay}){
    const icon=window.Match.icon,txt=(a,b)=>kid?b:a;
    const title=(kid?['かった！','ひきわけ','まけたね']:['勝利','引き分け','敗戦'])[result];
    const names=['マリノス','ベイシティ'];
    const club=i=>'<div class="ft-club">'+badge(i)+'<strong>'+names[i]+'</strong></div>';
    const score='<div class="ft-line">'+club(0)+'<div class="ft-digits"><b>'+s.score[0]+'</b><i></i><b>'+s.score[1]+'</b></div>'+club(1)+'</div>';
    const rows=stats(s,kid).map(([label,home,away,a,b])=>{
      const bar=v=>'<i aria-hidden="true"><u style="--share:'+100*v/(a+b||1)+'%"></u></i>';
      return '<div><b>'+home+'</b>'+bar(a)+'<span>'+label+'</span>'+bar(b)+'<b>'+away+'</b></div>';
    }).join('');
    const running=[0,0];
    const goals=s.goals.map((g,i)=>{
      running[g.team]++;
      const time=Math.floor(g.clock/60)+':'+String(Math.floor(g.clock%60)).padStart(2,'0')+
        (g.added?' +'+g.added+txt('秒','びょう'):'');
      const member=!g.team&&window.Squad.byNum.get(g.num);
      const scorer=g.own?'オウンゴール':member?window.Squad.tag(member,kid):names[g.team]+' '+g.num+txt('番','ばん');
      const detail='<time>'+time+'</time><strong>'+running.join(' – ')+'</strong><b>'+scorer+'</b>';
      const watch=replay?.clips.has(i)&&window.MatchReplay?.player;
      const row=watch?'<button type="button" data-ft-watch="'+i+'" aria-label="'+
        txt('リプレイ','もういちど みる')+'　'+time+'　'+running.join(' – ')+'　'+scorer+'">'+
        icon('resume',16,true)+detail+'<span>'+txt('再生','みる')+'</span></button>':icon('football',14)+detail;
      return '<li class="'+(g.team?'ft-away':'ft-home')+'">'+row+'</li>';
    }).join('');
    // Keep decorative randomness out of the match and replay generators.
    const confetti=result===0?'<div class="ft-streamers" aria-hidden="true">'+Array.from({length:44},(_,i)=>
      '<i style="left:'+(i*37%100)+'%;--delay:'+(i*19%23)/10+'s;--fall:'+(2.4+i%6*.25)+'s;--drift:'+((i*23%39)-19)+'vw"></i>').join('')+'</div>':'';
    return '<div class="ft-scene">'+
      '<div class="ft-lower"><div class="ft-flag">FULL TIME</div>'+score+'<strong>'+txt('試合終了','しあい おわり')+'　'+title+'</strong></div>'+
      '<button type="button" data-ft-skip autofocus>'+txt('結果へ','けっかへ')+icon('arrow',16)+'</button>'+confetti+'</div>'+
      '<div class="ft-report" hidden><div class="ft-sheet">'+
      '<header><div class="ft-kicker"><span>FULL TIME</span></div>'+score+
      '<h2 id="five-status">'+title+'</h2></header>'+
      '<div class="ft-columns"><section class="ft-stats"><h3>'+icon('field',18)+format+'　'+txt('試合データ','きろく')+'</h3>'+rows+'</section>'+
      '<section class="ft-notes"><h3>'+icon('football',17)+txt('得点経過','ゴール')+'</h3>'+
      (goals?'<ol>'+goals+'</ol>':'<p>'+txt('両チームとも無得点','どちらも 0てん')+'</p>')+
      '<div class="ft-tip"><b>'+txt('次のプレーに向けて','つぎの ヒント')+'</b><p>'+tip+'</p>'+training+'</div></section></div>'+
      '<div class="ft-actions">'+gamesLink+'<button data-five="lobby">'+txt('編成に戻る','チームへ')+'</button>'+
      '<button data-five="go">'+icon('redo',20)+txt('再戦する','もう いっかい')+'</button></div></div></div>'+
      (replay?.clips.size&&window.MatchReplay?.player?
        '<section class="ft-review" hidden><div class="ft-review-top">'+
        '<em>REPLAY</em><h2 id="ft-review-title"></h2>'+
        '<button type="button" data-ft-return>'+icon('close',18)+txt('結果へ','もどる')+'</button></div>'+
        '<div class="ft-review-pitch"><canvas width="1000" height="640" aria-label="'+txt('ゴールのリプレイ','ゴールの ばめん')+'"></canvas></div>'+
        '<div class="ft-review-controls"><button type="button" data-ft-toggle></button>'+
        '<input type="range" min="0" max="1000" value="0" aria-label="'+txt('再生位置','みたい ところ')+'">'+
        '<span></span></div></section>':'');
  }
  // One player at a time, on explicit selection. Keep the report mounted
  // so both its scroll position and the scorer list survive each replay.
  function mountReplay({modal,replay,reduced,signal,kid},report,pad){
    const view=modal.querySelector('.ft-review'),find=q=>view.querySelector(q);
    const canvas=find('canvas'),toggle=find('[data-ft-toggle]'),range=find('input');
    const clock=find('.ft-review-controls span'),title=find('#ft-review-title');
    let player,trigger,t,playing,last,raf,axis=0;
    function resize(){
      if(!player)return false;
      player.resize();player.draw(t,reduced.matches);return true;
    }
    function controls(){
      toggle.innerHTML=window.Match.icon(playing?'pause':t>=player.duration?'redo':'resume',21);
      toggle.setAttribute('aria-label',playing?(kid?'とめる':'一時停止'):t>=player.duration?
        (kid?'もう いっかい':'最初から再生'):(kid?'みる':'再生'));
    }
    function draw(){
      player.draw(t,reduced.matches);
      range.value=String(Math.round(1000*t/player.duration));
      const time=t.toFixed(1)+' / '+player.duration.toFixed(1)+' s';
      if(clock.textContent!==time){clock.textContent=time;range.setAttribute('aria-valuetext',time)}
    }
    function close(){
      if(!trigger)return;
      cancelAnimationFrame(raf);raf=null;player=null;
      view.hidden=true;report.inert=false;
      modal.classList.remove('ft-reviewing');
      modal.setAttribute('aria-labelledby','five-status');
      trigger.focus({preventScroll:true});trigger=null;
    }
    function schedule(){
      if(player&&raf==null&&!signal.aborted)raf=requestAnimationFrame(frame);
    }
    function playPause(){
      if(t>=player.duration)t=0;
      playing=!playing;last=performance.now();
      controls();draw();schedule();
    }
    function seek(time){
      playing=false;t=Math.max(0,Math.min(player.duration,time));
      controls();draw();
    }
    function frame(ms){
      raf=null;
      if(!player||signal.aborted)return;
      const g=pad.poll();
      if(g.down.includes('cancel')||g.down.includes('loft')){close();return}
      const dir=Math.abs(g.x)>.5?Math.sign(g.x):0;
      if(dir&&dir!==axis)seek(t+dir*.3);
      else if(g.down.includes('pass')||g.down.includes('pause'))playPause();
      else if(playing){
        t=Math.min(player.duration,t+Math.max(0,(ms-last)/1000));
        if(t>=player.duration){playing=false;controls()}
        draw();
      }
      axis=dir;last=ms;
      if(playing||g.connected)schedule();
    }
    report.addEventListener('click',e=>{
      const button=e.target.closest('[data-ft-watch]');
      if(!button||player)return;
      const clip=replay.clips.get(+button.dataset.ftWatch);
      if(!clip)return;
      trigger=button;report.inert=true;view.hidden=false;
      modal.classList.add('ft-reviewing');
      title.textContent=button.getAttribute('aria-label');
      modal.setAttribute('aria-labelledby','ft-review-title');
      try{
        player=window.MatchReplay.player(canvas,clip);
        t=axis=0;playing=true;last=performance.now();
        player.resize();controls();draw();schedule();
        toggle.focus({preventScroll:true});
      }catch{
        // A device unable to allocate another canvas can still leave the report.
        const error=kid?'みられないよ':'再生できません';
        button.querySelector('span').textContent=error;
        button.setAttribute('aria-label',error);
        close();
      }
    },{signal});
    find('[data-ft-return]').addEventListener('click',close,{signal});
    toggle.addEventListener('click',playPause,{signal});
    range.addEventListener('input',()=>seek(+range.value/1000*player.duration),{signal});
    view.addEventListener('keydown',e=>{
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        e.preventDefault();seek(t+(e.key==='ArrowLeft'?-.25:.25));
      }else if(e.key===' '&&e.target===range){
        e.preventDefault();if(!e.repeat)playPause();
      }
    },{signal});
    modal.addEventListener('cancel',e=>{if(player){e.preventDefault();close()}},{signal});
    window.addEventListener('resize',resize,{signal});
    window.addEventListener('gamepadconnected',schedule,{signal});
    window.addEventListener('blur',()=>{if(player&&playing)playPause()},{signal});
    signal.addEventListener('abort',()=>{cancelAnimationFrame(raf);player=null},{once:true});
    return resize;
  }
  function start(options){
    const {root,modal,s,result,draw,reduced,signal,kid}=options;
    const pad=window.PlayPad(),at=performance.now();
    let elapsed=0,raf,done=false;
    root.classList.add('ft-ended');
    modal.classList.remove('xi-modal');
    modal.classList.add('ft-screen',['ft-win','ft-draw','ft-loss'][result]);
    modal.innerHTML=markup(options);
    const scene=modal.querySelector('.ft-scene'),report=modal.querySelector('.ft-report');
    const skip=scene.querySelector('[data-ft-skip]');
    const label=kid?'しあい おわり':'試合終了';
    modal.removeAttribute('aria-labelledby');
    modal.setAttribute('aria-label',label+'　マリノス '+s.score[0]+' 対 '+s.score[1]+' ベイシティ');
    const resize=options.replay?.clips.size&&window.MatchReplay?.player?mountReplay(options,report,pad):null;
    function redraw(){if(!resize?.())draw.finish(s,elapsed,reduced.matches)}
    function reveal(){
      if(done||signal.aborted)return;
      done=true;
      cancelAnimationFrame(raf);
      scene.inert=true;report.hidden=false;
      modal.classList.add('ft-complete');
      modal.setAttribute('aria-labelledby','five-status');
      modal.removeAttribute('aria-label');
      modal.scrollTop=0;
      report.querySelector('[data-five="go"]').focus({preventScroll:true});
    }
    function frame(ms){
      if(done||signal.aborted)return;
      elapsed=Math.min(length,Math.max(0,(ms-at)/1000));
      redraw();
      const keys=pad.poll().down;
      if(elapsed>=length||reduced.matches||keys.includes('pass')||keys.includes('pause'))reveal();
      else raf=requestAnimationFrame(frame);
    }
    skip.addEventListener('click',reveal,{signal});
    modal.addEventListener('cancel',reveal,{signal});
    signal.addEventListener('abort',()=>cancelAnimationFrame(raf),{once:true});
    modal.showModal();
    frame(at);
    return {redraw};
  }
  return {start,stats};
})();
