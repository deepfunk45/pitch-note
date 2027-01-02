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
    if(s.cards?.length){
      rows.push(row(kid?'きいろ':'警告','yellows'),row(kid?'たいじょう':'退場','reds'));
    }
    if(!kid){
      const home=a.time+(a.added||0),away=b.time+(b.added||0);
      const pct=home+away?Math.round(home/(home+away)*100):50;
      rows.push(['ボール保持',pct+'%',(100-pct)+'%',pct,100-pct]);
    }
    return rows;
  }
  // Keep the recorded order for navigation, but paint goals above other
  // attempts. Never infer a ball path or an outcome from a final position.
  const shotTeam=team=>team?'ベイシティ':'マリノス';
  function shotPoint(s,p){
    const top=s.eleven?window.PitchScale.top:82;
    return {x:Math.round(420*(p.x-85)/830),y:Math.round((p.y-top)*136/(344-top))};
  }
  function shotFocus(s,i){
    const {x,y}=shotPoint(s,s.shotLog[i]);
    return 'translate('+x+' '+y+')';
  }
  const routeFor=p=>window.MatchReplay?.route?.(p)||p.route;
  function shotRoute(s,p){
    const route=routeFor(p);
    if(!route)return '';
    const pair=(x,y)=>{
      const q=shotPoint(s,{x,y});
      return q.x+','+q.y;
    };
    const at=pair(p.x,p.y),coords=values=>{
      const points=[];
      for(let j=0;j<values.length;j+=2){
        const q=pair(values[j],values[j+1]);
        if(q!==points.at(-1))points.push(q);
      }
      return points;
    };
    const lead=coords(route.lead),ball=coords(route.ball);
    function line(points,kind){
      if(!points.some(q=>q!==at))return '';
      const path='M'+points.join('L'),end=kind==='lead'?points[0]:points.at(-1);
      return '<g class="ft-'+kind+'"><path class="ft-shadow" d="'+path+'"/>'+
        '<path class="ft-segment" pathLength="1" d="'+path+'"/>'+
        '<circle transform="translate('+end.replace(',',' ')+')" r="5"/></g>';
    }
    return line([...lead,at],'lead')+line([at,...ball],'flight');
  }
  // The final point is the first save, block, frame impact or line
  // crossing. A subsequent deflection into goal may still change the score.
  function finishLabel(arc,kid){
    const labels={catch:['キャッチ','キャッチ'],parry:['GKが弾く','はじいた'],
      block:['ブロック','ブロック'],touch:['味方に接触','みかたに あたる'],
      post:['ポスト','ポスト'],bar:['バー','バー'],line:['ゴール','ゴール'],
      high:['枠の上','うえに それた'],wide:['枠の外','そとに それた']};
    return labels[arc.kind][+kid];
  }
  // Side elevation over the distance actually travelled on the grass.
  // Display heights relative to the centre of the ball in both directions
  // of attack. No extrapolation to a goal plane past the first touch.
  function shotHeight(p,kid){
    const route=routeFor(p),arc=route?.arc;
    if(!arc)return '';
    const {cm,ms}=arc,xy=route.ball;
    const top=Math.max(...cm),scale=44/Math.max(270,top+17);
    const high=height=>+(52-scale*height).toFixed(2);
    const along=[0];
    for(let i=0;i<xy.length;i+=2){
      const dx=xy[i]-(i?xy[i-2]:p.x),dy=xy[i+1]-(i?xy[i-1]:p.y);
      along.push(along.at(-1)+Math.hypot(dx,dy));
    }
    const range=along.at(-1);
    if(!range)return '';
    const x=i=>+(7+206*along[i]/range).toFixed(1);
    const path='M'+cm.map((v,i)=>x(i)+','+high(v)).join('L');
    const y=high(244),last=high(cm.at(-1));
    const peak=(top/100).toFixed(1)+'m',time=(ms/1000).toFixed(2)+(kid?'びょう':'秒');
    const title=kid?'いちばん たかい':'最高点';
    const label=finishLabel(arc,kid);
    return '<div class="ft-arc" role="img" aria-label="'+(kid?'ボールの たかさ':'ボールの高さ')+
      '　'+title+' '+peak+'　'+time+'　'+label+'">'+
      '<svg viewBox="0 0 220 60" aria-hidden="true">'+
      '<path d="M7 52H213" stroke="#6ea9b6" stroke-width="1.3"/>'+
      '<path d="M58 6V52M110 6V52M162 6V52" stroke="#84bddd" opacity=".21"/>'+
      '<path d="M7 '+y+'H213" stroke="#95bad8" stroke-dasharray="4 4"/>'+
      '<path d="'+path+'V52H7Z" fill="#ffdf6a" opacity=".115"/>'+
      '<path d="'+path+'" stroke="#ffe768" stroke-width="2.7" stroke-linejoin="round" fill="none"/>'+
      '<circle cx="7" cy="'+high(cm[0])+'" r="3.4" fill="#ffe768"/>'+
      '<circle cx="213" cy="'+last+'" r="5.3" stroke="#062540" stroke-width="1.7" fill="#fff"/></svg>'+
      '<span>'+title+' <b>'+peak+'</b></span>'+
      '<small><i></i>バー 2.44m　'+label+' ・ '+time+'</small></div>';
  }
  function selectedMark(p){
    // Cover any goal or shot at exactly the same spot with the currently
    // selected attempt. A white edge must never migrate to a missed shot.
    return '<g fill="'+(p.team?'#ffa455':'#71b6ff')+'" stroke="'+(p.goal?'white':'#061b3c')+
      '" stroke-width="'+(p.goal?3.5:2.5)+'">'+
      (p.team?'<path d="M0 -11 11 0 0 11 -11 0Z"/>':'<circle r="9"/>')+'</g>';
  }
  function shotInfo(p,kid){
    const a=routeFor(p);
    if(!a)return '<div class="ft-trace-key">'+(kid?'ばしょ のみ':'位置のみ')+'</div>';
    const clock=Math.floor(a.clock/60)+':'+String(a.clock%60).padStart(2,'0')+(a.added?' +'+a.added:'');
    return '<div class="ft-trace-key"><time>'+clock+'</time>'+
      (a.lead.length?'<span class="ft-before">'+(kid?'うつまえ':'直前')+'</span>':'')+
      (a.ball.length?'<span class="ft-after">シュート</span>':'')+
      (a.speed?'<span class="ft-kmh">'+a.speed+' km/h</span>':'')+'</div>';
  }
  function shotDetail(s,i,kid){
    const p=s.shotLog[i],side=p.team?'away':'home';
    const distance=s.eleven?window.PitchScale.goalDistance(p,p.team).toFixed(1)+'m':'';
    const arc=routeFor(p)?.arc;
    const outcome=arc?finishLabel(arc,kid):p.chip?'ループ':'シュート';
    const chip=p.chip&&!p.goal&&arc?' ・ループ':'';
    return '<div class="ft-attempt" data-side="'+side+'">'+
      '<span class="ft-shirt" aria-label="'+p.num+(kid?'ばん':'番')+'" role="img">'+p.num+'</span>'+
      '<span class="ft-shooter">'+shotTeam(p.team)+chip+'<strong'+(p.goal?' class="ft-scored"':'')+'>'+
      (p.goal?(p.chip?'ループでゴール！':'ゴール！'):outcome)+'</strong></span>'+
      '<span class="ft-range">'+(i+1)+' / '+s.shotLog.length+(distance?'<strong>'+distance+'</strong>':'')+'</span></div>';
  }
  function shotMap(s,kid){
    const shots=s.shotLog||[],txt=(a,b)=>kid?b:a;
    const distance=p=>window.PitchScale.goalDistance(p,p.team);
    const describe=p=>shotTeam(p.team)+' '+p.num+txt('番','ばん')+(p.goal?' ゴール':' シュート')+
      (s.eleven?'　'+Math.round(distance(p))+'m':'');
    const counts=s.stats.map((a,i)=>shotTeam(i)+' '+a.shots+txt('本','ほん'));
    const points=shots.map((p,i)=>({p,i})).sort((a,b)=>Number(!!a.p.goal)-Number(!!b.p.goal)).map(({p,i})=>{
      const mark=p.team?'<path d="M0 -11 11 0 0 11 -11 0Z"/>':'<circle r="9"/>';
      return '<g transform="'+shotFocus(s,i)+'" class="'+(p.team?'away':'home')+(p.goal?' scored':'')+'">'+
        '<title>'+describe(p)+'</title>'+mark+'</g>';
    }).join('');
    const selected=Math.max(0,shots.map(p=>!!p.goal).lastIndexOf(true));
    const cursor=shots.length?'<g class="ft-target" transform="'+shotFocus(s,selected)+'">'+
      '<circle r="16" stroke="#052135" stroke-width="6"/><circle r="16" stroke="#ffe768" stroke-width="3.5"/><g class="ft-pick">'+selectedMark(shots[selected])+'</g></g>':'';
    const step=(delta,title)=>shots.length>1?'<button type="button" data-ft-shot="'+delta+'" aria-label="'+title+'">'+
      window.Match.icon('arrow',21)+'</button>':'';
    const detail=shots.length?'<div class="ft-attempts" data-index="'+selected+'">'+
      step(-1,txt('前のシュート','まえの シュート'))+
      '<div role="status" aria-atomic="true" class="ft-selection">'+shotDetail(s,selected,kid)+'</div>'+
      step(1,txt('次のシュート','つぎの シュート'))+'</div>':'';
    const route=shots.length?'<g class="ft-trace" aria-hidden="true">'+shotRoute(s,shots[selected])+'</g>':'';
    const key=shots.length?'<div class="ft-trace-info" role="status">'+shotInfo(shots[selected],kid)+'</div>':'';
    const profile=shots.some(p=>routeFor(p)?.arc)?'<div class="ft-profile">'+shotHeight(shots[selected],kid)+'</div>':'';
    const box='<path d="M0 55H66V217H0M0 99H22V173H0M66 107a36 36 0 0 1 0 58"/><circle cx="44" cy="136" r="1.7"/>';
    const home=shots.filter(p=>!p.team);
    const range=s.eleven&&home.length?txt('マリノス 22m以内 ','マリノス 22mまで ')+
      home.filter(p=>distance(p)<=22).length+' / '+home.length+txt('本','ほん'):'';
    // One SVG unit equals 25 cm in XI. Show the same region as the live cue.
    const zone=range?'<path d="M420 48a88 88 0 0 0 0 176Z" fill="#80ccff" fill-opacity=".21" stroke="#b8e8ff" stroke-width="1.7" stroke-dasharray="4 4"/>':'';
    return '<div class="ft-map" data-ft-view="map" hidden>'+
      '<div class="ft-key"><span>● '+counts[0]+' →</span><span>← '+counts[1]+' ◆</span></div>'+
      '<svg role="img" aria-label="'+txt('シュート位置','シュートした ところ')+'　'+counts.join('　')+'" viewBox="-20 -20 460 312">'+
      zone+'<g fill="none" stroke="#ffffff80" stroke-width="1.4"><path d="M0 0H420V272H0ZM210 0V272M0 121H-7V151H0M420 121H427V151H420"/>'+
      '<circle cx="210" cy="136" r="36"/>'+box+'<g transform="translate(420) scale(-1 1)">'+box+'</g></g>'+route+points+cursor+'</svg>'+key+detail+profile+
      '<small>'+(range?'<b>'+range+'</b>'+(shots.some(p=>p.goal)?txt('　白枠は得点','　しろわくは ゴール'):''):
        shots.length?txt('白い縁は得点につながったシュート','しろい わくは ゴール') :
        txt('両チームともシュートなし','どちらも シュートは なかったよ'))+'</small></div>';
  }
  function bindShots(report,s,kid,signal){
    const shots=s.shotLog;
    if(!shots||shots.length<2)return;
    const map=report.querySelector('.ft-map'),row=map.querySelector('.ft-attempts');
    const cursor=map.querySelector('.ft-target'),card=map.querySelector('.ft-selection');
    const pitch=map.querySelector('svg');
    function select(i){
      if(+row.dataset.index===i)return;
      row.dataset.index=String(i);
      cursor.setAttribute('transform',shotFocus(s,i));
      cursor.querySelector('.ft-pick').innerHTML=selectedMark(shots[i]);
      card.innerHTML=shotDetail(s,i,kid);
      const profile=map.querySelector('.ft-profile');
      if(profile)profile.innerHTML=shotHeight(shots[i],kid);
      map.querySelector('.ft-trace').innerHTML=shotRoute(s,shots[i]);
      map.querySelector('.ft-trace-info').innerHTML=shotInfo(shots[i],kid);
    }
    function change(delta){
      select((+row.dataset.index+delta+shots.length)%shots.length);
    }
    row.addEventListener('click',e=>{
      const btn=e.target.closest('[data-ft-shot]');
      if(btn)change(+btn.dataset.ftShot);
    },{signal});
    row.addEventListener('keydown',e=>{
      if(e.ctrlKey||e.metaKey||e.altKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;
      e.preventDefault();change(e.key==='ArrowLeft'?-1:1);
    },{signal});
    // Measure only on tap. SVG letterboxing and page scroll are part of
    // the transform. Arrows still reach every shot from identical spots.
    pitch.addEventListener('click',e=>{
      const matrix=pitch.getScreenCTM();
      if(!matrix)return;
      let nearest=-1,gap=22;
      shots.forEach((p,i)=>{
        const point=shotPoint(s,p);
        const q=new DOMPoint(point.x,point.y).matrixTransform(matrix);
        const distance=Math.hypot(e.clientX-q.x,e.clientY-q.y);
        if(distance<gap){gap=distance;nearest=i}
      });
      if(nearest<0)return;
      const q=shotFocus(s,nearest);
      const same=[];
      // Drawing order is non-goals followed by goals. Pick the visible
      // mark first, then step through the stack on repeated taps.
      for(const goal of [true,false])for(let i=shots.length-1;i>=0;i--){
        if(!!shots[i].goal===goal&&shotFocus(s,i)===q)same.push(i);
      }
      select(same[(same.indexOf(+row.dataset.index)+1)%same.length]);
    },{signal});
  }
  function highlights(s,kid,replay){
    const txt=(a,b)=>kid?b:a,names=['マリノス','ベイシティ'];
    const player=e=>{
      if(e.own)return 'オウンゴール';
      const member=!e.team&&window.Squad.byNum.get(e.num);
      return member?window.Squad.tag(member,kid):names[e.team]+' '+e.num+txt('番','ばん');
    };
    const running=[0,0];
    let ahead,behind=false;
    const items=s.goals.map((g,i)=>{
      running[g.team]++;
      if(running[0]<running[1])behind=true;
      if(running[g.team]===running[1-g.team]+1)ahead=g;
      return {event:g,key:i,score:running.join(' – '),watch:replay?.clips.has(i)};
    });
    // Negative keys keep the goal indices stable, including after the
    // oldest goal clips were discarded from a long match.
    for(const [i,clip] of (replay?.saves||[]).entries())
      items.push({event:clip.save,key:-1-i,watch:true});
    items.sort((a,b)=>a.event.clock-b.event.clock||(a.event.added||0)-(b.event.added||0));
    const rows=items.map(({event:g,key,score,watch})=>{
      const time=Math.floor(g.clock/60)+':'+String(Math.floor(g.clock%60)).padStart(2,'0')+
        (g.added?' +'+g.added+txt('秒','びょう'):'');
      const action=score||(g.kind==='parry'?txt('セーブ','はじいた'):txt('キャッチ','つかんだ'));
      const detail='<time>'+time+'</time><strong>'+action+'</strong><b>'+player(g)+'</b>';
      const row=watch&&window.MatchReplay?.player?'<button type="button" data-ft-watch="'+key+'" aria-label="'+
        txt('リプレイ','もういちど みる')+'　'+time+'　'+action+'　'+player(g)+'">'+
        window.Match.icon('resume',16,true)+detail+'<span>'+txt('再生','みる')+'</span></button>':
        '<div>'+window.Match.icon('football',16)+detail+'</div>';
      return '<li class="'+(g.team?'ft-away':'ft-home')+'">'+row+'</li>';
    }).join('');
    const [a,b]=s.score,last=s.goals.at(-1),[home,away]=s.stats;
    let note;
    if(!last){
      const n=home.saves+away.saves;
      note=n?txt('両チーム合わせて'+n+'本のセーブ', 'キーパーが あわせて '+n+'ほん とめたよ'):
        txt('両チームとも無得点','どちらも 0てん');
    }else if(a===b){
      note=last.own?txt('オウンゴールで同点','オウンゴールで おいついた'):
        player(last)+txt('が同点ゴール','が ゴールして おいついた');
    }else if(a>b&&behind){
      note=txt('先にリードを許すも逆転勝利','おいついて ぎゃくてん！');
    }else if(a>b&&b===0){
      note=home.saves?txt('GKが'+home.saves+'本を防いで完封','キーパーが '+home.saves+'ほん とめて 0てんに おさえたよ'):
        txt('相手を無得点に抑えて勝利','あいてを 0てんに おさえたよ');
    }else if(a<b&&kid){
      note=home.completed?home.completed+'ほん パスが つながったよ':'もう いっかい ちょうせん！';
    }else if(ahead&&!ahead.own){
      note=player(ahead)+txt('のゴールで勝ち越し','が きめて リード！');
    }else note=txt('オウンゴールで勝ち越し','オウンゴールで リード');
    return {rows,note,count:items.length};
  }
  function wakeMenu(){
    if(window.dispatchEvent&&typeof Event==='function')window.dispatchEvent(new Event('pitch-menu-ready'));
  }
  function markup({s,kid,result,badge,tip,training,gamesLink,format,replay,archive}){
    const icon=window.Match.icon,txt=(a,b)=>kid?b:a;
    const title=s.abandoned?txt('試合中止','しあい ちゅうし'):(kid?['かった！','ひきわけ','まけたね']:['勝利','引き分け','敗戦'])[result];
    const names=['マリノス','ベイシティ'];
    const club=i=>'<div class="ft-club">'+badge(i)+'<strong>'+names[i]+'</strong></div>';
    const score='<div class="ft-line">'+club(0)+'<div class="ft-digits"><b>'+s.score[0]+'</b><i></i><b>'+s.score[1]+'</b></div>'+club(1)+'</div>';
    const rows=stats(s,kid).map(([label,home,away,a,b])=>{
      const bar=v=>'<i aria-hidden="true"><u style="--share:'+100*v/(a+b||1)+'%"></u></i>';
      return '<div><b>'+home+'</b>'+bar(a)+'<span>'+label+'</span>'+bar(b)+'<b>'+away+'</b></div>';
    }).join('');
    const story=highlights(s,kid,replay);
    const passes=window.PassBook?.markup(s,kid)||'';
    const flag=archive?'MATCH NOTE':s.abandoned?'STOPPED':'FULL TIME';
    if(s.abandoned)story.note=window.Bookings.abandoned(s,kid);
    const cards=s.cards?.length&&window.Bookings?
      '<section data-ft-view="cards" hidden>'+Bookings.totals(s,kid)+Bookings.list(s,kid)+'</section>':'';
    const matchView=(id,name,path)=>'<button type="button" data-ft-tab="'+id+'" aria-pressed="'+(id==='stats')+'">'+icon(path,17)+name+'</button>';
    // Keep decorative randomness out of the match and replay generators.
    const confetti=!archive&&result===0?'<div class="ft-streamers" aria-hidden="true">'+Array.from({length:44},(_,i)=>
      '<i style="left:'+(i*37%100)+'%;--delay:'+(i*19%23)/10+'s;--fall:'+(2.4+i%6*.25)+'s;--drift:'+((i*23%39)-19)+'vw"></i>').join('')+'</div>':'';
    return '<div class="ft-scene">'+
      '<div class="ft-lower"><div class="ft-flag">'+flag+'</div>'+score+'<strong>'+txt('試合終了','しあい おわり')+'　'+title+'</strong></div>'+
      '<button type="button" data-ft-skip autofocus>'+txt('結果へ','けっかへ')+icon('arrow',16)+'</button>'+confetti+'</div>'+
      '<div class="ft-report" hidden><div class="ft-sheet">'+
      '<header>'+(window.matchGround?.()||'')+
      (archive?'<div class="note-menu"><button type="button" data-note-return aria-label="'+txt('戦績に戻る','きろくに もどる')+'">'+icon('back',20)+'</button>'+
        '<span>'+flag+'</span><small>'+format+'</small></div>':
        '<small class="ft-format">'+format+'</small><div class="ft-kicker"><span>'+flag+'</span></div>')+score+
      '<div class="ft-headline"><h2 id="five-status">'+title+'</h2><p>'+story.note+'</p></div></header>'+
      '<div class="ft-columns"><section class="ft-stats"><div class="ft-tabs" role="group" aria-label="'+format+txt('の振り返り','の ふりかえり')+'">'+
      matchView('stats',txt(passes?'戦況':'試合データ','きろく'),'field')+
      matchView('map',passes||cards?'シュート':txt('シュート位置','シュートの ばしょ'),'shoot')+
      (passes?matchView('passes','パス','pass'):'')+
      (cards?matchView('cards','カード','tackle'):'')+
      '</div><div class="ft-rows" data-ft-view="stats">'+rows+'</div>'+shotMap(s,kid)+(passes?'<div data-ft-view="passes" hidden>'+passes+'</div>':'')+cards+'</section>'+
      '<section class="ft-notes"><h3>'+icon('football',18)+txt('ハイライト','みどころ')+
      (story.count?'<span class="ft-count">'+story.count+'</span>':'')+'</h3>'+
      (story.rows?'<ol>'+story.rows+'</ol>':'<p>'+txt('ゴールやセーブの映像はありません','みられる ばめんは なかったよ')+'</p>')+
      '<div class="ft-tip"><b>'+txt('次のプレーに向けて','つぎの ヒント')+'</b><p>'+tip+'</p>'+training+'</div></section></div>'+
      '<div class="ft-actions">'+(archive?gamesLink:
        gamesLink+'<button data-five="lobby">'+txt('編成に戻る','チームへ')+'</button>'+
        '<button data-five="go">'+icon('redo',20)+txt('再戦する','もう いっかい')+'</button>')+'</div></div></div>'+
      ((replay?.clips.size||replay?.saves?.length)&&window.MatchReplay?.player?
        '<section class="ft-review" hidden><div class="ft-review-top">'+
        '<em>REPLAY</em><h2 id="ft-review-title"></h2>'+
        '<button type="button" data-ft-angle aria-keyshortcuts="C" hidden><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true" stroke-width="2">'+
        '<rect x="2" y="5" width="14" height="14" rx="3"/><path d="M16 10l6-4v12l-6-4z"/></svg><span></span>'+icon('down',13)+'</button>'+
        '<button type="button" data-ft-return aria-keyshortcuts="Escape">'+icon('close',18)+txt(archive?'ノートへ':'結果へ','もどる')+'</button></div>'+
        '<div class="ft-review-pitch"><canvas width="1000" height="640" aria-label="'+txt('試合のリプレイ','しあいの リプレイ')+'"></canvas></div>'+
        '<div class="ft-review-controls"><button type="button" data-ft-toggle></button>'+
        '<input type="range" min="0" max="1000" value="0" aria-label="'+txt('再生位置','みたい ところ')+'">'+
        '<span></span></div><section class="review-notes" hidden></section></section>':'');
  }
  // One player at a time, on explicit selection. Keep the report mounted
  // so both its scroll position and the scorer list survive each replay.
  function mountReplay({modal,replay,reduced,signal,kid,root,archive},report,pad){
    const view=modal.querySelector('.ft-review'),find=q=>view.querySelector(q);
    const canvas=find('canvas'),toggle=find('[data-ft-toggle]'),range=find('input');
    const clock=find('.ft-review-controls span'),title=find('#ft-review-title');
    const camera=find('[data-ft-angle]');
    const options=['flat','side','goal','net','track'];
    const angles=kid?['2D','3D','ゴールよこ','ゴールうら','おいかけ']:['2D','3D 中継','ゴール横','ゴール裏','追走'];
    let player,trigger,t,playing,last,raf,desk,axis=0;
    function showAngle(){
      if(camera.hidden)return;
      if(canvas.dataset.world==='fallback'){
        camera.querySelector('span').textContent='2D';
        camera.disabled=true;
        camera.setAttribute('aria-label',kid?'2Dで みてね':'この端末では2Dで再生します');
        return;
      }
      const selected=canvas.dataset.world==='3d'?Math.max(1,options.indexOf(canvas.dataset.angle)):0;
      camera.querySelector('span').textContent=angles[selected];
      const next=(selected+1)%(reduced.matches?2:options.length);
      camera.dataset.next=String(next);
      camera.setAttribute('aria-label',(kid?'カメラを かえる。':'カメラ切替。現在は')+angles[selected]+
        (kid?'。つぎは ':'。次は')+angles[next]);
      camera.title=camera.getAttribute('aria-label');
    }
    function switchAngle(){
      if(!player||camera.hidden||camera.disabled)return;
      const next=+camera.dataset.next;
      canvas.dataset.render=next?'3d':'2d';canvas.dataset.angle=options[next];
      player.draw(t,reduced.matches);
      showAngle();last=performance.now();
    }
    function resize(){
      if(!player)return false;
      player.resize();player.draw(t,reduced.matches);showAngle();return true;
    }
    function controls(){
      toggle.innerHTML=window.Match.icon(playing?'pause':t>=player.duration?'redo':'resume',21);
      toggle.setAttribute('aria-label',playing?(kid?'とめる':'一時停止'):t>=player.duration?
        (kid?'もう いっかい':'最初から再生'):(kid?'みる':'再生'));
    }
    function draw(){
      player.draw(t,reduced.matches);
      range.value=String(Math.round(1000*t/player.duration));
      desk?.sync(t);
      const time=t.toFixed(1)+' / '+player.duration.toFixed(1)+' s';
      if(clock.textContent!==time){clock.textContent=time;range.setAttribute('aria-valuetext',time)}
    }
    function close(){
      if(!trigger)return;
      cancelAnimationFrame(raf);raf=null;player?.dispose?.();player=null;
      desk?.close();desk=null;
      view.hidden=true;report.inert=false;
      modal.classList.remove('ft-reviewing');
      modal.setAttribute('aria-labelledby','five-status');
      trigger.focus({preventScroll:true});trigger=null;wakeMenu();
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
      if(g.down.includes('switch'))switchAngle();
      else if(desk&&g.down.includes('through'))desk.next(t);
      else if(desk&&g.down.includes('shoot'))desk.speed();
      else if(dir&&dir!==axis)seek(t+dir*.3);
      else if(g.down.includes('pass')||g.down.includes('pause'))playPause();
      else if(playing){
        t=Math.min(player.duration,t+Math.max(0,(ms-last)/1000)*(desk?.rate()??1));
        if(t>=player.duration){playing=false;controls()}
        draw();
      }
      axis=dir;last=ms;
      if(playing||g.connected)schedule();
    }
    report.addEventListener('click',e=>{
      const button=e.target.closest('[data-ft-watch]');
      if(!button||player)return;
      const key=+button.dataset.ftWatch;
      const clip=key<0?replay.saves?.[-1-key]:replay.clips.get(key);
      if(!clip)return;
      pad.reset?.();
      trigger=button;report.inert=true;view.hidden=false;
      modal.classList.add('ft-reviewing');
      title.textContent=button.getAttribute('aria-label');
      modal.setAttribute('aria-labelledby','ft-review-title');
      try{
        camera.hidden=!clip.eleven||!window.MatchWorld;
        canvas.dataset.fitReplay=clip.eleven&&!reduced.matches?'true':'false';
        camera.disabled=false;
        if(clip.eleven){
          const live=archive||root.querySelector('.ground canvas')?.dataset;
          canvas.dataset.render=live?.world==='fallback'?'2d':live?.render||'auto';
          canvas.dataset.lighting=live?.lighting||'day';
          canvas.dataset.angle='side';
        }
        player=window.MatchReplay.player(canvas,clip);
        desk=window.ReplayDesk?.open(view,clip,kid,seek,signal);
        t=axis=0;playing=true;last=performance.now();
        player.resize();controls();draw();showAngle();last=performance.now();schedule();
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
    camera.addEventListener('click',switchAngle,{signal});
    canvas.addEventListener('renderfallback',showAngle,{signal});
    range.addEventListener('input',()=>seek(+range.value/1000*player.duration),{signal});
    view.addEventListener('keydown',e=>{
      if(e.altKey||e.ctrlKey||e.metaKey)return;
      if(e.key==='c'||e.key==='C'){
        e.preventDefault();if(!e.repeat)switchAngle();
      }else if(desk&&(e.key==='m'||e.key==='M'||e.key==='j'||e.key==='J')){
        e.preventDefault();
        if(!e.repeat){
          if(e.key.toLowerCase()==='m')desk.speed();else desk.next(t);
        }
      }else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        e.preventDefault();seek(t+(e.key==='ArrowLeft'?-.25:.25));
      }else if(e.key===' '&&e.target===range){
        e.preventDefault();if(!e.repeat)playPause();
      }
    },{signal});
    modal.addEventListener('cancel',e=>{if(player){e.preventDefault();close()}},{signal});
    window.addEventListener('resize',resize,{signal});
    window.addEventListener('gamepadconnected',schedule,{signal});
    window.addEventListener('blur',()=>{if(player&&playing)playPause()},{signal});
    signal.addEventListener('abort',()=>{cancelAnimationFrame(raf);player?.dispose?.();player=null;desk?.close();desk=null},{once:true});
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
    window.PassBook?.bind(report,s,kid);
    bindShots(report,s,kid,signal);
    const skip=scene.querySelector('[data-ft-skip]');
    const label=s.abandoned?(kid?'しあい ちゅうし':'試合中止'):kid?'しあい おわり':'試合終了';
    modal.removeAttribute('aria-labelledby');
    modal.setAttribute('aria-label',label+'　マリノス '+s.score[0]+(kid?' たい ':' 対 ')+s.score[1]+' ベイシティ');
    const resize=(options.replay?.clips.size||options.replay?.saves?.length)&&window.MatchReplay?.player?mountReplay(options,report,pad):null;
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
      report.querySelector(options.archive?'[data-note-return]':'[data-five="go"]').focus({preventScroll:true});
      wakeMenu();
    }
    function frame(ms){
      if(done||signal.aborted)return;
      elapsed=Math.min(length,Math.max(0,(ms-at)/1000));
      redraw();
      const keys=pad.poll().down;
      if(elapsed>=length||reduced.matches||keys.includes('pass')||keys.includes('pause'))reveal();
      else raf=requestAnimationFrame(frame);
    }
    report.addEventListener('click',e=>{
      const tab=e.target.closest?.('[data-ft-tab]');
      if(!tab)return;
      for(const option of report.querySelectorAll('[data-ft-tab]'))
        option.setAttribute('aria-pressed',String(option===tab));
      for(const panel of report.querySelectorAll('[data-ft-view]'))
        panel.hidden=panel.dataset.ftView!==tab.dataset.ftTab;
    },{signal});
    modal.addEventListener('keydown',e=>{
      if(e.repeat&&(e.key==='Enter'||e.key===' '))e.preventDefault();
    },{signal});
    skip.addEventListener('click',reveal,{signal});
    modal.addEventListener('cancel',reveal,{signal});
    signal.addEventListener('abort',()=>cancelAnimationFrame(raf),{once:true});
    modal.showModal();
    if(s.abandoned||options.archive)reveal();else frame(at);
    return {redraw};
  }
  return {start,stats};
})();
