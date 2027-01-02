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
  function markup({s,kid,result,badge,tip,training,gamesLink,format}){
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
    const goals=s.goals.map(g=>{
      running[g.team]++;
      const time=Math.floor(g.clock/60)+':'+String(Math.floor(g.clock%60)).padStart(2,'0')+
        (g.added?' +'+g.added+txt('秒','びょう'):'');
      const member=!g.team&&window.Squad.byNum.get(g.num);
      const scorer=g.own?'オウンゴール':member?window.Squad.tag(member,kid):names[g.team]+' '+g.num+txt('番','ばん');
      return '<li class="'+(g.team?'ft-away':'ft-home')+'">'+icon('football',14)+'<time>'+time+'</time><strong>'+running.join(' – ')+'</strong><b>'+scorer+'</b></li>';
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
      '<button data-five="go">'+icon('redo',20)+txt('再戦する','もう いっかい')+'</button></div></div></div>';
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
    function redraw(){draw.finish(s,elapsed,reduced.matches)}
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
