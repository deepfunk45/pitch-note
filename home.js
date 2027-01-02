window.Club=(()=>{
  'use strict';
  // Miniature tactical diagrams. Solid lines show the run, dotted lines show the ball.
  const boards=[
    [[[44,48]],[[100,57]],'M53 45L116 26',''],
    [[[28,31],[63,66]],[[70,31]],'M36 37L55 60','M72 63L102 49'],
    [[[23,49],[86,23],[85,71]],[[53,60]],'M31 46L76 26',''],
    [[[26,29],[60,68]],[[58,31]],'M33 35L55 60M66 61L93 28','M36 25Q65 8 91 24'],
    [[[23,26],[37,65],[97,66]],[[55,24],[82,33]],'M26 35L34 56M47 65L87 65',''],
    [[[29,53],[66,27]],[[19,23],[56,67]],'M38 49L59 32','M75 29L108 43'],
    [[[21,38],[57,69],[93,28]],[[55,34]],'M28 45L49 63M64 62L87 36',''],
    [[[38,65],[66,25]],[[79,53]],'M45 60L104 28','M76 25L103 25'],
    [[[76,46]],[[34,40]],'M43 40L62 43','M73 54Q62 63 49 51']
  ];
  function tile(type){
    const [team,opp,pass,run]=boards[type],defense=type===8;
    const shape=(point,away=false)=>{
      const [x,y]=point;
      return '<g transform="translate('+x+' '+y+')"><ellipse cy="3" rx="9" ry="8" fill="#003741" opacity=".33"/>'+
        (away?'<rect x="-7" y="-7" width="14" height="14" rx="4" fill="'+(type===0?'#ffca39':'#ff7543')+'" stroke="white" stroke-width="2"/>':
          '<circle r="8" fill="#1054eb" stroke="white" stroke-width="2.4"/>')+'</g>';
    };
    const [bx,by]=defense?opp[0]:team[0];
    return '<svg viewBox="0 0 132 92" class="mini-pitch" aria-hidden="true">'+
      '<rect width="132" height="92" fill="#138160"/><path d="M14 0v92m45 0V0m45 0v92" stroke="#40b67f" stroke-width="22" opacity=".32"/>'+
      '<path d="M0 9H122V83H0M122 17H93V75H122M93 32C80 36 80 57 93 60M11 0V92M11 31a15 15 0 0 1 0 30" fill="none" stroke="#ffffff80" stroke-width="1.25"/>'+
      '<path d="M122 30h7v32h-7" fill="#ffffff35" stroke="#fff" stroke-width="1.6"/>'+
      (type===7?'<path d="M79 4v84" stroke="#ffd755" stroke-dasharray="4 3" stroke-width="2.5"/>':'')+
      '<path d="'+pass+'" fill="none" stroke="white" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="2 5"/>'+
      (run?'<path d="'+run+'" fill="none" stroke="#ffe653" stroke-width="2.7" stroke-linecap="round"/>':'')+
      team.map(p=>shape(p)).join('')+opp.map(p=>shape(p,true)).join('')+
      '<circle cx="'+(bx+9)+'" cy="'+(by+4)+'" r="4.3" fill="white" stroke="#102644" stroke-width="1.4"/></svg>';
  }
  const stars=(score,icon)=>'<span class="tile-stars" aria-label="'+score+' / 3">'+
    [1,2,3].map(i=>'<i class="'+(i<=score?'earned':'')+'">'+icon('star',15,true)+'</i>').join('')+'</span>';
  const pad=n=>String(n).padStart(2,'0');
  const names={intro:'入門編',advanced:'中級編',kids:'きほん',tactics:'さくせん'};
  const chapters={
    intro:['ポジションとルール','攻撃を組み立てる','守備と切り替え','試合の流れを読む'],
    advanced:['位置を変えて崩す','攻守の連動','チームの戦い方'],
    tactics:['うしろから つなぐ','ゴールに せまる','まもりと かけひき'],
    kids:['ボールと ゴール','なかまと せめる','まもって せめる']
  };
  const courses=kid=>kid?['tactics','kids']:['intro','advanced'];
  const indices=c=>window[c].map((_,i)=>i);
  const cleared=(state,c)=>indices(c).filter(i=>window.practice.complete(state[c],i)).length;
  function week(kid,icon){
    const today=window.practice.today(),days=window.Journey.read(kid,today);
    const start=today-(new Date(today*86400000).getUTCDay()+6)%7;
    const week=Array.from({length:7},(_,i)=>start+i);
    const labels=kid?'げつ か すい もく きん ど にち'.split(' '):[...'月火水木金土日'];
    const active=n=>days[n]&&(days[n].studied||days[n].mask||days[n].plays||days[n].answers);
    return `<section class="week-summary"><div class="home-heading"><h2>${kid?'こんしゅう':'今週の記録'}</h2><b>${week.filter(active).length}${kid?'にち':'日'}</b></div>
      <ol>${week.map((n,i)=>`<li class="${n===today?'is-today ':''}${active(n)?'is-active':''}" ${n===today?'aria-current="date"':''}><span>${labels[i]}</span><b>${active(n)?icon('check',15):new Date(n*86400000).getUTCDate()}</b></li>`).join('')}</ol></section>`;
  }
  function boardArt(){
    const chip=(x,y,fill,away=false)=>`<g transform="translate(${x} ${y})"><ellipse cy="8" rx="19" ry="18" fill="#002f42" opacity=".55"/>
      ${away?`<rect x="-16" y="-16" width="32" height="32" rx="8" fill="${fill}" stroke="#fff" stroke-width="4"/>`:`<circle r="18" fill="${fill}" stroke="#fff" stroke-width="4"/>`}
      <path d="M-9-6Q-4-12 3-11" fill="none" stroke="white" opacity=".6" stroke-width="3" stroke-linecap="round"/></g>`;
    return `<svg viewBox="0 0 380 335" fill="none" aria-hidden="true">
      <g transform="rotate(10 187 166)">
      <rect x="53" y="38" width="260" height="280" rx="22" fill="#052d4d" opacity=".44"/>
      <rect x="46" y="29" width="260" height="280" rx="22" fill="#a6e0ed" stroke="#092e4b" stroke-width="5"/>
      <rect x="46" y="23" width="260" height="278" rx="22" fill="#f1f9ff" stroke="#102f52" stroke-width="5"/>
      <rect x="58" y="36" width="236" height="252" rx="13" fill="#188763"/>
      <path d="M58 92h236M58 176h236M58 258h236" stroke="#0b7357" stroke-width="41" opacity=".6"/>
      <g stroke="#bbefd9" stroke-width="2.5"><path d="M69 49H283V276H69ZM69 163H283M114 49V89H238V49M114 276V236H238V276M150 49V65H202V49M150 276V260H202V276"/><circle cx="176" cy="163" r="28"/></g>
      <path d="M133 21H155a21 21 0 0 1 42 0H220V48H133Z" fill="#bedbf1" stroke="#122c50" stroke-width="5" stroke-linejoin="round"/>
      <circle cx="176" cy="19" r="7" fill="#15315b"/><path d="M137 33H216" stroke="#fff" stroke-width="4"/>
      <path d="M117 225L204 202L245 98" stroke="#fff" stroke-dasharray="6 10" stroke-width="6" stroke-linecap="round"/>
      <path d="M133 131Q174 78 237 98" stroke="#ffeb65" stroke-width="8" stroke-linecap="round"/>
      <path d="M219 83l21 15-24 9" stroke="#ffeb65" stroke-width="8" stroke-linejoin="round"/>
      ${chip(106,230,'#1959f6')+chip(204,202,'#1959f6')+chip(117,143,'#1959f6')+chip(159,188,'#ff6745',true)+chip(200,126,'#ff6745',true)}
      <g transform="translate(131 226)"><circle r="12" fill="#fff" stroke="#092c42" stroke-width="2"/><path d="M0-6l6 4-2 7h-8l-2-7zM-3-11h6l-3 3M-11 0l3 4-3 1M11 0l-3 4 3 1" fill="#0e2c4a"/></g></g>
      <g stroke="#0b3251" stroke-width="4" transform="rotate(26 309 240)"><rect x="294" y="153" width="23" height="139" rx="6" fill="#ffd94b"/><path d="M294 288l12 29 11-29Z" fill="#ffecd0"/><path d="M301 307h9l-4 10z" fill="#0c3353"/><path d="M294 176h23"/></g>
      <path d="M44 54L24 35M39 76L14 72M321 40l10-19M336 54l20-11" stroke="#ffee7e" stroke-width="7" stroke-linecap="round"/></svg>`;
  }
  function highlights(kid,state,icon){
    const count=courses(kid).reduce((n,c)=>n+cleared(state,c),0);
    const rec=window.Playbook.read(kid);
    const stars=rec.scores.concat(rec.keeper).reduce((n,r)=>n+window.Playbook.stars(r),0);
    return `<div class="portal-log" style="--learned:${100*count/24}%;--earned:${100*stars/30}%">${week(kid,icon)}<dl>
      <div><dt>${icon('learn',17)}${kid?'レッスン':'レッスン完了'}</dt><dd>${count}<small> / 24</small></dd></div>
      <div><dt>${icon('star',17)}${kid?'れんしゅうの ほし':'練習のスター'}</dt><dd>${stars}<small> / 30</small></dd></div></dl></div>`;
  }
  const format=(n,kid)=>n+(kid?'たい':'対')+n;
  const levelName=(n,kid)=>(kid?['やさしい','ふつう','つよい']:['やさしい','標準','手ごわい'])[n];
  function home(main,kid,state,course,icon){
    const txt=(a,b)=>kid?b:a,art=window.HomeArt;
    const cfg=window.FiveScreen?.settings?.(kid)??{lastSize:11,seconds:kid?30:45,level:0};
    const crest=window.FiveScreen?.badge||(()=>'');
    const door=(key,title,label,visual,caption)=>`<a class="door door-${key}" href="#${key}/${course}">
      <div class="door-art">${visual}</div><div class="door-copy">
      <small lang="en">${label}</small><h2>${title}</h2><p>${caption}</p></div>${icon('arrow',24)}</a>`;
    main.innerHTML=`<section class="kick-hero">
      <div class="pn-cover" aria-hidden="true">${art.ground()}${art.captain(cfg.lastSize===5?cfg.nums[4]:window.Squad.lineup(kid).cf.num)}<i></i></div>
      <div class="kick-content">
        <div class="kick-label"><span class="pn-slash"></span>QUICK MATCH</div>
        <h1 aria-label="キックオフ">${art.title()}</h1>
        <div class="kick-clubs">${crest(0)}マリノス<em>VS</em>${crest(1)}ベイシティ</div>
        <div class="kick-details"><span>${format(cfg.lastSize,kid)}</span><span>${levelName(cfg.level,kid)}</span><span>${cfg.seconds}${txt('秒','びょう')} × 2</span>${cfg.passFirst?`<span>${txt('パス必須','パスしてから')}</span>`:''}</div>
        <div class="kick-controls">
          <a class="kick-primary quick-play" href="#match/${course}/quick">${icon('play',20,true)}${txt('試合を始める','すぐに しあい')}</a>
          <a class="kick-config setup-play" href="#match/${course}${cfg.lastSize===5?'/small':''}">${icon('tune',20)}${txt('設定・編成','せってい')}</a>
        </div>
      </div></section>
      <div class="home-strip"><div class="doors">
        ${door('games',txt('ゲーム','あそぶ'),'PLAY',art.ball(),txt('試合・練習・選手選択','しあいと れんしゅう'))}
        ${door('study',txt('レッスン','まなぶ'),'ACADEMY',boardArt(),txt('動く戦術ボードとクイズ','うごく ずと クイズ'))}
      </div>${highlights(kid,state,icon)}</div>`;
  }

  function records(main,kid,state,course,icon){
    const txt=(a,b)=>kid?b:a, cfg=window.FiveScreen.settings(kid);
    const tally=(n,[w,d,l])=>`<article class="season"><h2>${format(n,kid)}</h2>
      <dl>${[w,d,l].map((x,i)=>`<div><dt>${(kid?['かち','わけ','まけ']:['勝','分','敗'])[i]}</dt><dd>${x}</dd></div>`).join('')}</dl>
      <div class="season-meter" aria-hidden="true">${[w,d,l].map(x=>`<i style="flex:${x}"></i>`).join('')}</div></article>`;
    const history=cfg.history.map(({size,level,home,away,shots,day})=>{
      const date=new Date(day*86400000);
      return `<li><time>${date.getUTCMonth()+1}/${date.getUTCDate()}</time>
        <span>${format(size,kid)}</span><span>${levelName(level,kid)}</span>
        <strong>${home} – ${away}</strong><b>${home===away?txt('分','わけ'):home>away?txt('勝','かち'):txt('敗','まけ')}</b>
        <span>シュート ${shots}${txt('本','ほん')}</span></li>`;
    }).join('');
    main.innerHTML=`<div class="hub-heading"><h1>${txt('戦績と学習記録','きろく')}</h1>
      <span class="section-flag">${icon(kid?'kid':'adult',18)}${txt('大人','こども')}</span></div>
      <section class="pn-seasons">${tally(11,cfg.recordXI)}${tally(5,cfg.record)}</section>
      <section class="pn-fixtures"><h2>${txt('最近の試合','さいきんの しあい')}</h2>
        ${history?'<ul>'+history+'</ul>':'<p>'+txt('次の試合から、ここに結果が残ります。','しあいが おわると ここに のこるよ。')+'</p>'}
        <a href="#match/${course}">${txt('試合の準備へ','しあいの じゅんび')}${icon('right',16)}</a>
      </section>
      ${highlights(kid,state,icon)}
      <section class="pn-courses"><h2>${txt('コースの進み具合','レッスン')}</h2>
      ${courses(kid).map(c=>`<a href="#study/${c}">${names[c]}<progress max="12" value="${cleared(state,c)}"></progress>
        <b>${cleared(state,c)} / 12</b>${icon('right',16)}</a>`).join('')}
      <a href="#saved/${course}">${icon('saved')}${txt('保存・復習','しおり・おさらい')}${icon('right',16)}</a></section>`;
  }

  function nextLesson(c,r){
    const P=window.practice,ids=indices(c);
    // Resume the current unfinished lesson before suggesting an unrelated review.
    const studying=(r.frame||r.passed.includes(r.last))&&!P.complete(r,r.last)&&!r.retry.includes(r.last);
    const review=studying?undefined:r.retry[0]??ids.find(i=>P.due(r,i));
    if(review!==undefined)return {i:review,type:'review',href:'#quiz/'+c+'/'+(review+1)};
    const i=ids.map(n=>(r.last+n)%ids.length).find(n=>!P.complete(r,n));
    if(i===undefined)return {i:0,type:'again',href:'#learn/'+c+'/1'};
    if(r.passed.includes(i))return {i,type:'quiz',href:'#quiz/'+c+'/'+(i+1)};
    const step=i===r.last?r.frame:0;
    return {i,type:step?'resume':i||r.passed.length?'next':'first',href:'#learn/'+c+'/'+(i+1)+(step?'/step'+step:'')};
  }
  function study(main,kid,state,c,icon){
    const txt=(a,b)=>kid?b:a,r=state[c],P=window.practice;
    const next=nextLesson(c,r),item=window[c][next.i];
    const label={review:txt('復習する','おさらい'),quiz:txt('クイズの続き','クイズの つづき'),resume:txt('続きから','つづきから'),
      next:txt('次のレッスン','つぎの レッスン'),first:txt('ここから始める','ここから スタート'),again:txt('もう一度見る','もういちど みる')}[next.type];
    const tool=(name,title,href)=>href?`<a href="${href}">${icon(name,17)}${title}</a>`:`<button type="button" data-act="shape">${icon(name,17)}${title}</button>`;
    const tabs=courses(kid).map(key=>`<a href="#study/${key}" ${c===key?'aria-current="page"':''}>${names[key]}<small>${cleared(state,key)}/12</small></a>`).join('');
    const chapter=chapters[c],size=12/chapter.length;
    const groups=chapter.map((head,j)=>{
      const rows=window[c].slice(j*size,(j+1)*size).map((l,k)=>{
        const i=j*size+k,review=r.retry.includes(i)||P.due(r,i),done=P.complete(r,i);
        const badge=review?txt('復習','おさらい'):done?icon('check',16):r.passed.includes(i)?'1/2':'';
        return `<li><a href="#learn/${c}/${i+1}"><b>${pad(i+1)}</b><span>${l.title}</span>
          <em class="${done&&!review?'finished':''}" ${done&&!review?'aria-label="クリア"':''}>${badge}</em>${icon('right',15)}</a></li>`;
      }).join('');
      return `<section class="chapter"><h2><i>${pad(j+1)}</i>${head}</h2><ol>${rows}</ol></section>`;
    }).join('');
    main.innerHTML=`<div class="hub-heading"><h1>${txt('レッスン','まなぶ')}</h1>
      <div class="study-tools">${kid?tool('field','11にんの ならび'):''}${tool('terms',txt('用語集','ことば'),'#terms/'+c)}${tool('saved',txt('保存・復習','しおり・おさらい'),'#saved/'+c)}</div></div>
      <p class="hub-intro">${txt('3つの場面で選手の動きと理由を確認。クイズに2問正解すると、1レッスン完了です。','3つの ばめんを みて、なぜ うごいたか かんがえよう。2もん せいかいで クリア！')}</p>
      <div class="track-choice">${tabs}</div>
      <a class="next-study" href="${next.href}"><div><small>${label}</small><strong>${pad(next.i+1)}　${item.title}</strong><p>${item.lead}</p></div><div class="next-board">${boardArt()}</div><i>${icon('arrow',22)}</i></a>
      <div class="chapters" style="--groups:${chapter.length}">${groups}</div>`;
  }
  function games(main,kid,state,course,icon){
    const txt=(a,b)=>kid?b:a,B=window.Playbook,J=window.Journey;
    const rec=B.read(kid),session=J.resume(kid),today=window.practice.today();
    const squad=window.Squad,focus=squad.preferred(kid),chosen=squad.lineup(kid)[focus];
    const versus=(n,copy)=>`<span class="mode-num">${n}<i>v</i>${n}</span>
      <span class="mode-copy"><strong>${format(n,kid)}${txt('の試合','の しあい')}</strong><small>${copy}</small></span>
      <span class="mode-arrow">${icon('arrow',21)}</span>`;
    const matchLink=`<div class="match-choices">
      <a class="mode-xi" href="#match/${course}">${window.HomeArt.ground()}${versus(11,txt('戦術と連係でゴールを狙う','みんなで つないで ゴール！'))}</a>
      <button class="mode-small" data-act="small">${versus(5,txt('小さなピッチで速い攻防','ちいさな コートで あそぼう'))}</button>
    </div>`;
    const teamControl=`<button type="button" data-act="shirts" class="team-open">
      <span class="kit-number ${chosen.pos==='GK'?'is-keeper':''}">${chosen.num}</span>
      <span class="team-pick"><small>${txt('11対11・練習メンバー','11たい11と れんしゅう')}</small><strong>${chosen.pos}　${kid?chosen.kana:chosen.name}</strong></span>
      <span class="team-change">${txt('選手を選ぶ','せんしゅを えらぶ')}${icon('right',16)}</span></button>`;
    const keep=session?`<a class="resume-set" href="#play/${session.course}/${session.solo===null?'mix':session.solo+1}/resume">
      ${icon('again',17)}${txt('続きから','つづきから')} <b>${session.solo===null?'おまかせ':session.teamCode?.startsWith('g')?window.Goalkeeping.title[+kid]:B.drills[session.solo].title[+kid]}</b><span>${session.results.length+1} / 5</span>${icon('right',16)}</a>`:'';
    const targets=rec.scores.map((score,i)=>{
      const d=B.drills[i],retry=score.miss||score.due&&score.due<=today;
      return `<a class="drill-tile" href="#play/${course}/${i+1}">${tile(i)}
        <span class="tile-copy"><strong>${d.title[+kid]}</strong><span>${d.goal[+kid]}</span>
        <span class="drill-level">${stars(B.stars(score),icon)}${retry?'<em>'+txt('再挑戦','もういちど')+'</em>':''}</span></span>${icon('right',18)}</a>`;
    }).join('');
    const count=B.stars(rec.keeper)+rec.scores.reduce((n,s)=>n+B.stars(s),0);
    main.innerHTML=`<div class="hub-heading"><h1>${txt('ゲーム','あそぶ')}</h1></div>

      ${matchLink}${teamControl}${keep}<section class="drill-library"><div class="home-heading"><h2>${txt('練習ゲーム','れんしゅう')}</h2>
      <a class="mix-start" href="#play/${course}/mix">${Match.icon('mix',18)}${txt('おまかせ5本','おまかせ 5ほん')}</a></div>
      <p class="drill-explain">${txt('好きな練習を5本ずつ。操作画面の「お手本」で成功する動きを確認できます。','すきな わざを 5かい。こまったら「おてほん」で うごきを みよう。')}</p>
      <div class="drill-grid">${targets}</div>
      <a class="keeper-extra" href="#play/${course}/9/keeper">${Match.icon('shield',19)}<b>${window.Goalkeeping.title[+kid]}</b><span>${squad.tag(squad.lineup(kid).gk,kid)}</span>${stars(B.stars(rec.keeper),icon)}${icon('right',18)}</a></section>
      <section class="personal-records"><h2>${txt('練習の記録','れんしゅうの きろく')}</h2>
      <div class="totals">${[[txt('スター','ほし'),count+' / 30'],[txt('練習クリア','できた かず'),rec.total],[txt('最高連続クリア','れんぞく'),rec.best]].map(([a,b])=>`<div><span>${a}</span><strong>${b}</strong></div>`).join('')}</div></section>`;
    window.PadUI?.lobby(main,kid);
  }
  return {home,study,games,records,nextLesson,names};
})();
