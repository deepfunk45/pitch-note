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
  function matchBadge(){
    const crest=(x,tilt,base,stripe)=>'<g transform="translate('+x+' 5) rotate('+tilt+' 20 24)">'+
      '<path d="M1 5 20 0 39 5V22Q39 37 20 46 1 37 1 22Z" fill="'+base+'" stroke="white" stroke-width="3"/>'+
      '<path d="M3 20 37 10V17L3 27Z" fill="white"/><path d="M3 26 37 16V21L5 31Z" fill="'+stripe+'"/>'+
      '<path d="M17 34 20 29 23 34 20 39Z" fill="white"/></g>';
    return '<svg class="match-badge" viewBox="-2 0 98 60" aria-hidden="true">'+
      crest(3,-9,'#175afe','#ff4654')+crest(51,9,'#ff823a','#122957')+'</svg>';
  }
  const active=r=>!!(r&&(r.mask||r.plays||r.answers));
  function home(main,kid,state,course,icon){
    const txt=(a,b)=>kid?b:a,B=window.Playbook,J=window.Journey;
    const rec=B.read(kid),p=J.plan(kid,state,course),session=J.resume(kid);
    const drill=B.drills[p.type],drillLink='#play/'+p.c+'/'+(p.type+1);
    const squad=window.Squad,focus=squad.preferred(kid),chosen=squad.lineup(kid)[focus];
    const matchLink='<a class="match-entry" href="#match/'+course+'">'+matchBadge()+
      '<span class="match-entry-copy"><strong>'+txt('5対5の試合','5たい5の しあい')+'</strong>'+
      '<small>'+txt('マリノスでCPUに挑戦','マリノスで あそぼう')+'</small></span>'+
      '<span class="match-entry-go"><span>'+txt('キックオフ','あそぶ')+'</span>'+icon('right',18)+'</span></a>';
    const teamControl='<button type="button" data-act="shirts" class="team-open">'+
      '<span class="kit-number '+(chosen.pos==='GK'?'is-keeper':'')+'">'+chosen.num+'</span>'+
      '<span class="team-pick"><small>YOKOHAMA F・MARINOS　2026/27</small><strong>'+chosen.pos+'　'+(kid?chosen.kana:chosen.name)+'</strong></span>'+
      '<span class="team-change">'+txt('選手を選ぶ','せんしゅを えらぶ')+icon('right',16)+'</span></button>';
    const lesson=window[p.c][p.i],learnLink='#learn/'+p.c+'/'+(p.i+1);
    const checked=[1,2,4].filter(bit=>p.mask&bit).length;
    const date=new Date(p.day*86400000),monday=p.day-(date.getUTCDay()+6)%7;
    const week=Array.from({length:7},(_,n)=>monday+n);
    const count=week.filter(n=>active(p.days[n])).length;
    const weekdays=kid?'げつ か すい もく きん ど にち'.split(' '):[...'月火水木金土日'];
    const weekHTML=week.map((n,i)=>{
      const on=active(p.days[n]),today=n===p.day;
      return '<li class="'+(today?'is-today ':'')+(on?'is-active':'')+'" '+(today?'aria-current="date"':'')+'><span>'+weekdays[i]+'</span><b>'+
        (on?icon('check',15):new Date(n*86400000).getUTCDate())+'</b></li>';
    }).join('');
    const missions=[
      [1,learnLink,'learn',txt('図で学ぶ','ずを みる'),lesson.title],
      [2,learnLink.replace('#learn/','#quiz/'),'quiz','クイズ',txt('1問正解','1もん せいかい')],
      [4,drillLink,'controller',txt('プレイ','あそぶ'),txt('1回クリア','1かい クリア')]
    ];
    const cards=missions.map(([bit,href,name,label,sub])=>{
      const done=!!(p.mask&bit);
      return '<a class="today-step '+(done?'is-done':'')+'" href="'+href+'"><i>'+
        (done?icon('check',21):name==='controller'?Match.icon(name,23):icon(name,22))+
        '</i><span><strong>'+label+'</strong><small>'+(done?txt('達成！','できた！'):sub)+'</small></span>'+icon('right',16)+'</a>';
    }).join('');
    const keep=session?'<a class="resume-set" href="#play/'+session.course+'/'+(session.solo===null?'mix':session.solo+1)+'/resume">'+
      icon('again',17)+txt('続きから','つづきから')+' <b>'+(session.solo===null?'おまかせ':session.teamCode?.startsWith('g')?window.Goalkeeping.title[+kid]:B.drills[session.solo].title[+kid])+'</b><span>'+(session.results.length+1)+' / 5</span>'+icon('right',16)+'</a>':'';
    const lessons=kid?['tactics','kids']:['intro','advanced'];
    const due=lessons.flatMap(c=>window[c].flatMap((l,i)=>
      state[c].retry.includes(i)||window.practice.due(state[c],i)?['#quiz/'+c+'/'+(i+1)]:[]));
    const mastered=lessons.reduce((n,c)=>n+window[c].filter((l,i)=>window.practice.complete(state[c],i)).length,0);
    const allStars=B.stars(rec.keeper)+rec.scores.reduce((total,v)=>total+B.stars(v),0);
    const intro=txt('今日の練習','きょうの れんしゅう');
    const gameTitle=drill.title[+kid];
    const dateLabel=(date.getUTCMonth()+1)+' / '+date.getUTCDate();
    const targets=rec.scores.map((score,i)=>{
      const d=B.drills[i],retry=score.miss||score.due&&score.due<=p.day;
      return '<a class="drill-tile" href="#play/'+course+'/'+(i+1)+'">'+tile(i)+
        '<span class="tile-copy"><small>'+(retry?'<em>'+txt('復習','もういちど')+'</em>':(kid?'れんしゅう ':'DRILL ')+String(i+1).padStart(2,'0'))+
        '</small><strong>'+d.title[+kid]+'</strong>'+stars(B.stars(score),icon)+'</span>'+icon('right',18)+'</a>';
    }).join('');
    main.innerHTML='<div class="hero-training"><div class="hero-lines"></div><div class="hero-art" aria-hidden="true">'+window.homeArt(kid)+'</div>'+
      '<div class="hero-text"><div class="training-date"><span>'+intro+'</span><time>'+dateLabel+'</time></div>'+
      '<h1 class="'+(gameTitle.length>8?'lengthy':'')+'">'+gameTitle+'</h1><p>'+drill.goal[+kid]+'</p>'+
      '<div class="start-buttons"><a class="start-primary" href="'+drillLink+'">'+Match.icon('controller',23)+txt('プレイする','あそぶ')+'</a>'+
      '<a class="start-demo" href="'+drillLink+'/demo">'+icon('play',16,true)+txt('お手本を見る','おてほん')+'</a></div></div></div>'+
      matchLink+(kid?window.Strategy.entry(state.tactics,icon):'')+teamControl+keep+'<div class="daily-row"><section class="today-plan"><div class="home-heading"><h2>'+txt('今日のメニュー','きょうの メニュー')+'</h2><span class="day-count">'+
      (checked===3?icon('star',16,true)+txt('コンプリート！','ぜんぶ できた！'):checked+' / 3')+'</span></div><div class="today-steps">'+cards+'</div></section>'+
      '<section class="week-summary"><div class="home-heading"><h2>'+txt('今週の記録','こんしゅう')+'</h2><b>'+count+txt(' 日','にち')+'</b></div><ol>'+weekHTML+'</ol></section></div>'+
      '<section class="drill-library"><div class="home-heading"><h2>'+txt('トレーニング','れんしゅうを えらぶ')+'</h2><a class="mix-start" href="#play/'+course+'/mix">'+Match.icon('mix',18)+txt('おまかせ5本','おまかせ 5ほん')+'</a></div>'+
      '<div class="drill-grid">'+targets+'</div>'+
      '<a class="keeper-extra" href="#play/'+course+'/9/keeper">'+Match.icon('shield',19)+'<b>'+window.Goalkeeping.title[+kid]+'</b><span>'+squad.tag(squad.lineup(kid).gk,kid)+'</span>'+stars(B.stars(rec.keeper),icon)+icon('right',18)+'</a></section>'+
      '<section class="personal-records"><div class="home-heading"><h2>'+txt('これまでの記録','いままでの きろく')+'</h2>'+
      (due.length?'<a class="quick-review" href="'+due[0]+'">'+icon('again',16)+txt('復習','おさらい')+' '+due.length+icon('right',15)+'</a>':'')+'</div>'+
      '<div class="totals">'+[[txt('レッスン','まなび'),mastered+' / '+(lessons.length*12)],[txt('スター','ほし'),allStars+' / 30'],[txt('練習クリア','できた かず'),rec.total],[txt('最高連続クリア','れんぞく'),rec.best]].map(([a,b])=>'<div><span>'+a+'</span><strong>'+b+'</strong></div>').join('')+'</div></section>';
  }
  return {home};
})();
