// XI shares the training lineup. Each format maintains a separate match record.
window.FiveScreen=(()=>{
  'use strict';
  const F=window.Five,Q=window.Squad,icon=window.Match.icon;
  const memory=new Map(),positions=['GK','DF','MF','MF','FW'],lengths=[30,45,90];
  const key=kid=>'pitch-note:five:26-27:'+(kid?'kid':'adult');
  // A pass is an estimate until the first touch. Use the actual meeting
  // point of a checking runner, or the target of a through ball.
  function shotRange(s,next){
    if(!s.eleven||s.drill||s.phase!=='play'||s.possession||s.setPiece||s.kickoffTaker||s.advantage)return null;
    const f=s.flight;
    const incoming=f?.kind==='pass'&&f.receiver?.team===0&&!f.receiver.gk;
    if(f&&!incoming||!incoming&&(!s.owner||s.owner!==s.user)||F.needsPass(s)&&!f?.manual)return null;
    const p=incoming?f.meet||f:s.ball,g=window.PitchScale;
    const d=g.goalDistance(p);
    if(!Number.isFinite(d))return null;
    const far=d>=30,close=d<=22&&Math.abs(p.y-g.mid)<Math.max(38,(g.right-p.x)*.85);
    const metres=Math.max(1,Math.round(d))+'m';
    const hint=incoming&&s.level===0&&close&&!next&&!f.loft?(s.kid?'ゴールまえ！':'ゴール前！'):'';
    const queued=incoming&&next==='shoot'&&far?(s.kid?'とおくから うつ':'ロングシュート予約'):'';
    return {label:(incoming?(s.kid?'うけたら やく':'受けたら 約'):'ゴールまで ')+metres,
      hint,queued,tone:queued?'long':hint?'near':''};
  }
  function distanceTip(s){
    if(!s.eleven||s.level!==0||s.drill||s.score[0])return '';
    const home=s.shotLog.filter(p=>!p.team);
    const far=home.filter(p=>window.PitchScale.goalDistance(p)>=30).length;
    if(far<2||far*2<=home.length)return '';
    return s.kid?'ゴールが とおかったね。パスで ちかづこう。「シュート！」が あいずだよ。':
      home.length+'本中'+far+'本が30m以上。パスで近づいて「シュート！」の合図で打とう。';
  }
  function settings(kid,mode){
    let data=memory.get(key(kid));
    if(!data)try{data=JSON.parse(localStorage.getItem(key(kid)))}catch{}
    const xi=Q.lineup(kid);
    let nums=['gk','lcb','lm','rm','cf'].map(id=>xi[id].num);
    const fav=xi[Q.preferred(kid)];
    if(fav&&!nums.includes(fav.num))nums[positions.indexOf(fav.pos)]=fav.num;
    const n=data?.nums;
    if(Array.isArray(n)&&n.length===5&&new Set(n).size===5&&n.every((num,i)=>Q.byNum.get(num)?.pos===positions[i]))nums=n;
    const tally=a=>[0,1,2].map(i=>Number.isSafeInteger(a?.[i])&&a[i]>=0?a[i]:0);
    const history=Array.isArray(data?.history)?data.history.filter(row=>row&&[5,11].includes(row.size)&&
      [0,1,2].includes(row.level)&&['home','away','shots','day'].every(k=>Number.isSafeInteger(row[k])&&row[k]>=0&&row[k]<=100000)).slice(0,10):[];
    return {nums,history,lastSize:data?.lastSize===5?5:11,passFirst:mode==='pass'||data?.passFirst===1?1:0,
      level:mode!=='easy'&&[0,1,2].includes(data?.level)?data.level:0,
      tempo:F.tempos.includes(data?.tempo)?data.tempo:1.25,
      renderer:[1,2].includes(data?.renderer)?data.renderer:0,
      lighting:[1,2].includes(data?.lighting)?data.lighting:0,
      splitControls:data?.splitControls===1?1:0,
      system:window.Formations?.ids.includes(data?.system)?data.system:0,
      gamePlan:F.plans.includes(data?.gamePlan)?data.gamePlan:0,
      defensePlan:F.plans.includes(data?.defensePlan)?data.defensePlan:0,
      seconds:lengths.includes(data?.seconds)?data.seconds:kid?30:45,
      record:tally(data?.record),recordXI:tally(data?.recordXI),showRoles:[0,2].includes(data?.showRoles)?data.showRoles:1};
  }
  function applyLabels(s,cfg){
    s.showRoles=cfg.showRoles===1;
    s.focusLabels=cfg.showRoles===2;
  }
  // All three examples show the same two shirts. Only the tags change.
  function labelOptions(kid,cfg){
    const title=kid?'せんしゅの ひょうじ':'選手の表示';
    const names=kid?['ばんごう','ばしょと ばんごう','ちゅうもく']:['背番号だけ','位置＋背番号','注目のみ'];
    const sample=mode=>{
      function shirt(x,y,selected){
        const w=mode===1?33:18;
        const text=(mode===1?(selected?'CF ':'CB '):'')+(selected?'9':'22');
        return '<g transform="translate('+x+' '+y+')">'+
          '<ellipse cy="1" rx="10" ry="3.3" fill="#03244299" stroke="'+(selected?'#ffed5b':'none')+'" stroke-width="1.5"/>'+
          '<path d="M-4 -14l-5 3 2 5 2 -1v6H5v-6l2 1 2 -5 -5 -3Q0 -10 -4 -14" fill="#1e5df2" stroke="#deeaff"/>'+
          (selected||mode!==2?
            '<rect x="'+(-w/2)+'" y="-30" width="'+w+'" height="13" rx="3" fill="'+(selected?'#ffed5b':'#041631')+'"/>'+
            '<text y="-20" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="10" fill="'+(selected?'#05182b':'#fff')+'">'+text+'</text>':'')+'</g>';
      }
      return '<svg aria-hidden="true" viewBox="0 0 90 48"><path d="M51 0l-8 48M46 7a22 18 0 0 1-6 36" fill="none" stroke="#e0fff872"/>'+
        shirt(21,42,false)+shirt(68,33,true)+'<circle cx="78" cy="36" r="2.6" fill="white" stroke="#092039"/></svg>';
    };
    return '<div class="xi-labels" role="group" aria-label="'+title+'"><strong>'+title+'</strong><div>'+
      [1,0,2].map(n=>'<button type="button" data-choice="showRoles" value="'+n+'" aria-pressed="'+(n===cfg.showRoles)+'">'+
        sample(n)+'<span>'+names[n]+'</span></button>').join('')+'</div><small>'+
      (kid?'「ちゅうもく」は うごかす ひとと パスさき、つぎに まもる ひとだけ。':
        '「注目のみ」は操作選手、パス先、守備の切替候補に背番号を表示。')+'</small></div>';
  }
  function store(kid,cfg){
    try{localStorage.setItem(key(kid),JSON.stringify(cfg));memory.delete(key(kid));return true}
    catch{memory.set(key(kid),cfg);return false}
  }
  function setFormat(kid,size){
    const cfg=settings(kid);
    if((size===5||size===11)&&cfg.lastSize!==size){
      cfg.lastSize=size;
      store(kid,cfg);
    }
    return cfg;
  }
  const badge=side=>'<svg class="five-badge" width="44" height="50" viewBox="0 0 48 54" aria-hidden="true">'+
    '<path d="M2 4 Q24 -2 46 4 V26 Q45 41 24 52 Q3 41 2 26Z" fill="'+(side?'#ff9144':'#306bff')+'" stroke="#fff" stroke-width="2.5"/>'+
    (side?'<path d="M5 15 24 27 43 15V24L24 37 5 24Z" fill="#132346"/><circle cx="24" cy="12" r="4" fill="#fff"/>':
      '<path d="M4 21 h40v6H4z" fill="#fff"/><path d="M4 27h40l-2 6H6Z" fill="#fc4352"/><path d="m24 5 2 5 6 1-4 4 1 5-5-3-5 3 1-5-4-4 6-1Z" fill="#fff"/>')+'</svg>';
  // Use the recorded scorer, including a shot deflected in by a keeper.
  // The other club has numbers but no names in the home squad database.
  function goalBanner(g,score,kid){
    const team=g.team?'ベイシティ':'マリノス';
    const player=!g.team&&!g.own&&Q.byNum.get(g.num);
    const number=g.num==null?'':g.num+(kid?'ばん':'番');
    const who=g.own?'オウンゴール':number+(player?' '+(kid?player.kana:player.name):'');
    const say=team+'、ゴール！'+(who?who+'。':'')+'マリノス '+score[0]+' 対 '+score[1]+' ベイシティ';
    return '<div class="xi-goal-say">'+say+'</div>'+
      '<div class="xi-goal-card'+(g.team?' xi-goal-away':'')+'" aria-hidden="true">'+
      '<i>'+(kid?'ゴール！':'GOAL')+'</i>'+badge(g.team)+'<b>'+team+'</b>'+
      '<b class="xi-goal-score">'+score.join(' – ')+'</b><small>'+who+'</small></div>';
  }
  // A small full-pitch view keeps the far side legible during a camera pan.
  function radarMarkup(s,kid){
    const g=window.PitchScale,xi=s.eleven;
    let rect='<rect x="85" y="82" width="830" height="524"/>';
    let lines=rect+'<path d="M500 82V606 M85 177H230V511H85 M915 177H770V511H915"/><circle cx="500" cy="344" r="78"/>';
    if(xi){
      const box=16.5*g.unit,y=g.goalTop-box,z=g.goalBottom+box;
      rect=`<rect x="${g.left}" y="${g.top}" width="${g.right-g.left}" height="${g.bottom-g.top}"/>`;
      lines=rect+`<path d="M500 ${g.top}V${g.bottom} M${g.left} ${y}h${box}V${z}h${-box} M${g.right} ${y}h${-box}V${z}h${box}"/>
        <circle cx="500" cy="${g.mid}" r="${9.15*g.unit}"/>`;
    }
    lines+=`<defs><clipPath id="radar-bounds">${rect}</clipPath></defs>
      <polygon data-camera fill="#ffffff25" stroke="#ffffffbc" stroke-width="6" clip-path="url(#radar-bounds)"/>`;
    const top=xi?g.goalTop:292,bottom=xi?g.goalBottom:396;
    const nets=`<path d="M85 ${top}H62V${bottom}H85M915 ${top}H938V${bottom}H915" stroke="#f0faff" stroke-width="9"/>`;
    return '<svg class="five-radar" viewBox="30 32 940 624" role="img" aria-label="'+
      (kid?'まるが なかま、しかくが あいて':'両チームの位置。丸が味方、四角が相手')+'">'+
      '<g fill="none" stroke="#c6daed91" stroke-width="8">'+lines+nets+'</g>'+
      (xi?'<path data-pass-lane fill="none" stroke="#a1ffed" stroke-width="10" stroke-dasharray="16 11" visibility="hidden"/>':'')+
      s.players.map(q=>{
        const r=xi?19:q.gk?24:26;
        return q.team?`<rect x="${-r}" y="${-r}" width="${2*r}" height="${2*r}" rx="6" fill="#ff984d" stroke="#26190f" stroke-width="5" data-player />`:
          `<circle r="${r}" fill="#419aff" stroke="#b9e6ff" stroke-width="5" data-player />`;
      }).join('')+
      (xi?'<path data-outlet d="M0 -42 42 0 0 42 -42 0Z" fill="none" stroke="#9bffe4" stroke-width="11" visibility="hidden"/>':'')+
      (xi?'<circle data-next-switch r="30" fill="none" stroke="#91ecff" stroke-width="9" stroke-dasharray="30 17" visibility="hidden"/>':'')+
      '<circle data-user r="'+(xi?32:42)+'" fill="none" stroke="#ffe656" stroke-width="11"/><circle data-ball r="'+(xi?17:20)+'" fill="white" stroke="#142945" stroke-width="5"/></svg>';
  }
  function trackRadar(map,s,lens){
    const camera=map.querySelector('[data-camera]'),next=map.querySelector('[data-next-switch]');
    const outlet=s.eleven&&map.querySelector('[data-outlet]'),lane=map.querySelector('[data-pass-lane]');
    const dots=map.querySelectorAll('[data-player]'),active=map.querySelector('[data-user]'),ball=map.querySelector('[data-ball]');
    const point=q=>Math.round(q.x)+','+Math.round(q.y);
    const sides=s.players.map(p=>p.team);
    const move=(dot,q)=>{dot.setAttribute('cx',Math.round(q.x));dot.setAttribute('cy',Math.round(q.y))};
    let previous=-100;
    return ms=>{
      if(ms-previous<65&&ms>=previous)return;
      previous=ms;
      // Circle and square slots belong to their original side even when
      // one team is down a player. Never shift an opponent onto a blue dot.
      const counts=[0,0];
      dots.forEach((dot,i)=>{
        const team=sides[i],q=s.teams[team][counts[team]++];
        if(!q){dot.setAttribute('visibility','hidden');return}
        if(q.team)dot.setAttribute('transform',`translate(${Math.round(q.x)} ${Math.round(q.y)})`);
        else move(dot,q);
      });
      move(active,s.user);move(ball,s.ball);
      if(outlet){
        // Mirror the on-pitch hint, including the aim while holding a
        // button. Never reveal a rival's plan or draw through a loose ball.
        const target=s.phase==='play'&&s.owner===s.user&&!s.flight&&(s.aim||s.hint)?.receiver;
        const show=target&&target.team===0&&target!==s.user&&s.teams[0].includes(target);
        outlet.setAttribute('visibility',show?'visible':'hidden');
        lane.setAttribute('visibility',show?'visible':'hidden');
        if(show){
          outlet.setAttribute('transform','translate('+point(target)+')');
          lane.setAttribute('d','M'+point(s.user)+'L'+point(target));
        }
      }
      if(next){
        const q=s.phase==='play'&&!s.setPiece&&F.nextDefender(s);
        next.setAttribute('visibility',q?'visible':'hidden');
        if(q)move(next,q);
      }
      if(camera){
        const cropped=lens.zoom>1||lens.zoom*640>lens.height+1;
        const points=cropped?[[0,0],[1000,0],[1000,lens.height],[0,lens.height]].map(([x,y])=>{
          const p=lens.inverse(x,y);
          return Math.round(p.x)+','+Math.round(p.y);
        }).join(' '):'';
        camera.setAttribute('points',points);
      }
    };
  }
  const clock=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
  // Schematic lines of the intended defensive shape. The positions
  // on the live board still show the actual players, including chasers.
  function opposition(s){
    if(!s.rivalBlock||s.drill)return '';
    const shape={balance:'4-3-3',screen:'4-1-4-1',press:'4-4-2'};
    const advice={
      balance:['前の3人を引きつけて、中盤の空いた味方へ。','あいてが きたら、あいた なかまへ。'],
      screen:['中央が厚い。外から運んで折り返そう。','まんなかは こんでるよ。そとから せめよう。'],
      press:['前に出る2人の脇から、最終ラインの裏へ。','まえの ふたりを よけて、うらに パス！']
    };
    const plan=s.rivalBlock,lines=shape[plan].split('-').map(Number);
    const half=s.phase==='half',changed=half&&s.firstBlock&&plan!==s.firstBlock;
    const title=s.kid?(half?'こうはんの あいて':'あいての まもり'):(half?'相手の後半守備':'相手の守備');
    const dots=lines.map((count,i)=>Array.from({length:count},(_,j)=>
      '<circle cx="'+(56-47*i/(lines.length-1))+'" cy="'+(22+10*(j-(count-1)/2))+'" r="3"/>').join('')).join('');
    return '<div class="xi-opposition"><svg viewBox="0 0 66 44" aria-hidden="true">'+
      '<path d="M1 1H65V43H1Z M33 1V43 M65 12H54V32H65"/><circle cx="33" cy="22" r="6"/>'+
      '<g>'+dots+'</g></svg><div><b>'+title+'　'+(changed?shape[s.firstBlock]+' → ':'')+
      shape[plan]+'</b><span>'+advice[plan][+s.kid]+'</span></div></div>';
  }
  // Opt-in, local display. Measure RAF delivery separately from work done
  // inside the callback. JS timings do not include asynchronous GPU work.
  function frameMeter(canvas){
    if(new URLSearchParams(window.location?.search).get('perf')!=='1')return;
    const label=document.createElement('span');
    label.className='five-perf';
    canvas.parentNode.append(label);
    let count=0,elapsed=0,sim=0,draw=0,used=0,delivered=0,filled=false;
    return (gap,dt,start,moved,native,extra)=>{
      if(!gap){count=elapsed=sim=draw=used=delivered=0;filled=false;return}
      count++;elapsed+=gap;used+=dt;delivered+=native;filled||=extra;
      sim+=moved-start;draw+=performance.now()-moved;
      if(elapsed<1000)return;
      label.textContent=(count*1000/elapsed).toFixed(1)+' fps  '+canvas.width+'×'+canvas.height+
        (filled?'  補完中 rAF '+(delivered*1000/elapsed).toFixed(1):'')+
        '  計算 '+(sim/count).toFixed(1)+' ms  描画JS '+(draw/count).toFixed(1)+' ms  進行 '+Math.round(used*100000/elapsed)+'%';
      count=elapsed=sim=draw=used=delivered=0;filled=false;
    };
  }
  let leave;
  function dispose(){leave?.();leave=null}
  function start(main,course,notify,note,mode){
    dispose();
    const kid=window.practice.isKid(course),txt=(a,b)=>kid?b:a;
    const button=window.PlayPad.label;
    const drills={loft:txt('浮き球','うきだま'),corner:txt('CK','コーナー'),fk:'FK',pk:'PK'};
    if(window.ChipPractice)drills.chip='ループ';
    const trial=kind=>Object.hasOwn(drills,kind);
    const levels=kid?['やさしい','ふつう','つよい']:['やさしい','標準','手ごわい'];
    const info=document.getElementById('info'),cfg=settings(kid,mode);
    const gamesLink='<a href="#games/'+course+'">'+icon('back',17)+txt('ゲーム一覧','ゲームいちらん')+'</a>';
    const listeners=new AbortController();
    window.Broadcast.bind(main,kid,listeners.signal);
    const B=window.MatchBoard,R=window.MatchRoles,forms=window.Formations;
    let matchOff,eleven=mode==='quick'?cfg.lastSize===11:mode!=='small';
    let selected=Q.slots.findIndex(d=>d.id===Q.preferred(kid));
    const format=()=>eleven?txt('11対11','11たい11'):txt('5対5','5たい5');
    const tempo=()=>choice('tempo',txt('試合速度','はやさ'),F.tempos,
      kid?['ゆっくり','ふつう','はやい']:['1.0倍','1.25倍','1.45倍']);
    const light=window.Daylight;
    const display=(match=true)=>choice('renderer',txt('映像','えいぞう'),[0,1,2],[txt('自動','おまかせ'),'3D',txt('2D 軽量','2D')])+
      (match?choice('splitControls',txt('横画面','よこがめん'),[0,1],[txt('ピッチを広く','おおきく'),txt('操作欄を分ける','わける')]):'')+
      (light?.controls(kid,cfg.lighting)||'')+
      labelOptions(kid,cfg);
    const planHint=()=>[
      txt('サイドと中央を使い分け、状況に合わせて攻める。','そとと なか、あいた ほうから せめよう。'),
      txt('近くの味方と三角形を作り、逆サイドに広げる。','ちかくで さんかくを つくって パス！'),
      txt('両翼が中盤まで戻り、奪った瞬間に前へ走る。','みんなで もどり、とったら まえへ ダッシュ！')
    ][cfg.gamePlan];
    const defenseHint=()=>[
      txt('近い選手が寄せ、味方が中央の走り込みを追う。','ひとりが よせて、なかまが ゴールを まもるよ。'),
      txt('高い位置から奪いに行く。最終ラインの背後に注意。','まえで うばおう。うしろに パスを だされるかも！'),
      txt('自陣に戻り、中央を固める。奪ったら前へ運ぼう。','ゴールの ちかくに もどって、まんなかを まもろう。')
    ][cfg.defensePlan];
    const attackLabels=kid?['バランス','つなぐ','はやぜめ']:['バランス','ボール保持','カウンター'];
    const defenseLabels=kid?['いつも','まえから','もどる']:['標準守備','ハイプレス','自陣を固める'];
    const systemHint=()=>forms.read(cfg.system).hint[+kid];
    function formations(){
      if(!forms)return '';
      const title=txt('フォーメーション','ならびかた');
      return '<div class="fm-system" role="group" aria-label="'+title+'"><strong>'+title+'</strong><div>'+
        forms.ids.map(id=>{
          const art=forms.slots(id).map(({x,y},i)=>
            '<circle cx="'+x+'" cy="'+(.64*y)+'" r="3.8" fill="'+R.color(i,id)+'"/>').join('');
          return '<button type="button" data-choice="system" value="'+id+'" aria-pressed="'+(id===cfg.system)+'">'+
            '<svg aria-hidden="true" viewBox="0 0 100 64"><path d="M50 1V63M1 18H14V46H1M99 18H86V46H99" fill="none" stroke="#b0dfff69" stroke-width="1.25"/>'+
            '<circle cx="50" cy="32" r="10" fill="none" stroke="#b0dfff69"/>'+art+'</svg>'+
            '<span>'+forms.read(id).name+'</span></button>';
        }).join('')+'</div><small data-system-hint role="status">'+systemHint()+'</small></div>';
    }
    const tactics=()=>'<div class="five-plan">'+formations()+choice('gamePlan',txt('攻撃','せめ'),F.plans,attackLabels)+
      '<small data-plan-hint role="status">'+planHint()+'</small>'+
      choice('defensePlan',txt('守備','まもり'),F.plans,defenseLabels)+
      '<small data-defense-hint role="status">'+defenseHint()+'</small></div>';
    leave=()=>{matchOff?.();listeners.abort();document.body.classList.remove('match-focus')};
    function save(finished=false){
      // A settings change in an older tab must not erase newer results.
      if(!finished){
        const {history,record,recordXI}=settings(kid);
        Object.assign(cfg,{history,record,recordXI});
      }
      let stored=store(kid,cfg);
      if(!stored&&finished&&cfg.history[0]?.note){
        // An optional note can exceed the remaining quota. Retry the
        // original score format before keeping the result in memory only.
        const [{note,...score},...older]=cfg.history;
        const light={...cfg,history:[score,...older]};
        if(store(kid,light)){
          stored=true;cfg.history=light.history;
          notify(txt('容量不足のため、今回は結果のみ保存しました','こんかいは けっかだけ のこしたよ'));
        }else memory.set(key(kid),cfg);
      }
      if(!stored)notify(txt('この画面では記録は一時的です','きろくが のこらないよ'));
      return stored;
    }
    const tag=p=>Q.tag(p,kid);
    const members=()=>eleven?B.lineup(kid):cfg.nums.map(n=>Q.byNum.get(n));
    const levelHint=()=>cfg.level===0?txt('パスの目印・シュート補助・自動守備','てんてんの さきへ パス！ まもりも おてつだい'):
      cfg.level===1?txt('守備を少しサポート','まもりを すこし おてつだい'):txt('素早い寄せとカウンター','あいてが すぐに くるよ');
    const choice=(name,label,values,labels)=>'<div class="five-group'+
      (['renderer','splitControls','tempo','passFirst','gamePlan','defensePlan'].includes(name)?' inline-choice':'')+'" role="group" aria-label="'+label+'"><strong>'+label+'</strong><div>'+
      labels.map((item,i)=>'<button data-choice="'+name+'" value="'+values[i]+'" aria-pressed="'+(values[i]===cfg[name])+'">'+item+'</button>').join('')+'</div></div>';
    function selection(){
      return members().map((p,i)=>'<button class="five-pick" data-slot="'+i+'" aria-label="'+p.pos+' '+p.num+' '+(kid?p.kana:p.name)+' '+txt('を変更','を かえる')+'">'+
        (window.Shirts?.uniform||'')+'<b>'+p.num+'</b><span>'+(kid?'':'<small>'+p.pos+'</small>')+(kid?p.kana:p.short)+'</span></button>').join('');
    }
    function roleSummary(){
      const label=txt('攻守の役割・選手交代','しごと・こうたい');
      return B.detail(kid,selected,members()[selected],false,cfg.system)+
        '<button class="xi-more" type="button" data-choose aria-label="'+label+'">'+
        '<span>'+label.replace('・','<span>・</span>')+'</span>'+icon('arrow',15)+'</button>';
    }
    function choose(slot){
      window.SquadPicker.open(info,{slot,kid,eleven,team:members(),system:cfg.system,onChoose:n=>assign(slot,n)});
    }
    function assign(slot,n){
      if(eleven){
        const preferred=Q.preferred(kid);
        Q.select(kid,Q.slots[slot].id,n);
        Q.focus(kid,preferred);
        info.close();
        main.querySelector('[data-diagram]').innerHTML=B.board(kid,members(),selected,null,cfg.system);
        main.querySelector('[data-role-summary]').innerHTML=roleSummary();
        main.querySelector('[data-role-slot="'+selected+'"]').focus({preventScroll:true});
      }else{
        const j=cfg.nums.indexOf(n);
        if(j!==-1)cfg.nums[j]=cfg.nums[slot];
        cfg.nums[slot]=n;save();info.close();
        main.querySelector('.five-picks').innerHTML=selection();
        main.querySelector('[data-slot="'+slot+'"]').focus({preventScroll:true});
      }
    }
    function help(){
      const title=txt(format()+'の遊び方','しあいの あそびかた');
      const goal=txt('前後半は各'+cfg.seconds+'秒。合計で相手より多く得点すれば勝ち。同点なら引き分けです。',
        cfg.seconds+'びょうずつ 2かい。あわせて ゴールが おおい ほうが かち！');
      const lines=[
        ['resume',txt('キックオフは味方をタップしてパス。蹴るまで時計は進みません。最初の選手はそのままドリブルできません。',
          'はじめは あおい なかまを タップして パス！ けるまで じかんは とまっているよ。')],
        ['move',txt('左側で指を置いた場所がスティックの中心です。動きたい方向へ滑らせると、▼の選手が動きます。パスが届くと操作が受け手に移ります。','ひだりに ゆびを おいて、いきたい ほうへ すべらせよう。パスしたら、もらった こを うごかせるよ。')],
        ['controller',txt('一時停止で試合速度とカメラを変更できます。試合時間とキックの長押し時間は同じです。全体図の黄色い輪が自分、白がボールです。','とめると はやさと カメラを かえられるよ。ちいさな ずの きいろい わが きみ。しろが ボール！')],
        ['pass',txt('相手が寄ってきたら、空いた味方をタップしてパス。走る先に出すなら「スルー」。','あいてが きたら、あいた なかまを タップで パス。「スルー」は はしる さきへ！')],
        ['shoot',txt('右のゴールをタップ。指を上下に滑らせて狙い、離してシュート。ボタンなら左スティックの上下でコースを調整。短押しで低く、長押しで強く高く。方向を入れなければ自動で狙います。','みぎの ゴールを タップ！ スティックを うえか したに たおすと ねらう ばしょが かわるよ。まよったら「シュート」だけで OK！')],
        ['shield',txt('奪われたら「切替」でボールに近い選手へ。「対応」で道をふさぎ、ボールが足から離れたら「プレス」。','とられたら「かえる」で ちかい こへ。「ふさぐ」で まって、ボールが あしから はなれたら「よせる」！')]
      ];
      if(eleven)lines.splice(2,0,
        ['loft',txt('GKが飛び出したらループシュート。「シュート」を上に滑らせて離すか、Bキー。コントローラーは','キーパーが まえに でたら「シュート」を うえに すべらせて ぱっ！ Bキーや ')+
          button('switch')+' + '+button('shoot')+txt('。',' でも うてるよ。')],
        ['field',cfg.system?forms.read(cfg.system).name+'　'+systemHint():txt('4-3-3は、GKを除いて自陣からDF4人・MF3人・FW3人。右に攻めるので、画面の上が左サイドです。','4-3-3 は キーパーの まえに、まもりが 4にん、まんなかに 3にん、せめが 3にん。みぎへ せめるから、うえが ひだりサイドだよ。')],
        ['controller',txt('選手の上の英字がポジション、数字が背番号です。画面上の「配置」で試合を止め、基本位置と今の位置を見比べられます。','せんしゅの うえの えいごが ポジションだよ。「ならび」で とめて、きほんと いまを くらべよう。')]);
      if(eleven&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
        lines.push(['field',txt('「全体」で22人の配置を確認。「中継」でボールに寄ります。画面の端に矢印と背番号が出たら、タップでその味方にパスできます。','「ぜんたい」で みんなを みよう。「おう」で ボールに ちかづくよ。はしの やじるしの ばんごうを おすと パス！')]);
      if(cfg.passFirst)lines.splice(1,0,['pass',txt(
        '「パス必須」では、ボールを奪うたびに自分で味方へパスを通すとシュートできます。GKの自動パスは数えません。PKはそのまま蹴れます。',
        'ボールを とったら まず パス！ なかまが うけたら シュートできるよ。キーパーの おまかせパスは かぞえないよ。PKは そのまま けろう。')]);
      if(eleven)lines.push(
        ['field',txt('「配置」の「現在の配置」では、黄色の点線がマークする相手、水色の矢印が味方の追い越す方向を示します。守備では相手のパス中にもプレスで寄せ、対応で中央をふさげます。','「ならび」の「いま」で きいろの てんせんは ついていく あいて。みずいろの やじるしは なかまの はしる ほうだよ。')],
        ['pass',txt('サイドで相手を引きつけたら、内側の味方へパス。出した選手が相手の背後に走ったら、ボールを返そう。これがワンツーです。','サイドで あいてが きたら、なかの なかまに パス！ さっき パスした こが はしったら、ボールを かえそう。これが ワンツー！')],
        ['loft',txt('味方を長押しして離すと、その選手への浮き球。サイドからは「浮き球」でゴール前へクロス。着地点の輪を見ましょう。','なかまを ながおしして はなすと、あいての あたまの うえを こえるよ。サイドで「うかす」を おすと ゴールまえへ！')],
        ['field',txt('コーナーキック（CK）は「クロス」でゴール前へ、「パス」で近くの味方へ。スローインは味方をタップ。再開した選手は誰かが触るまでボールを触れません。','コーナーは「うかす」で ゴールまえへ。「パス」なら ちかくへ。スローインは なかまを タップして なげよう！')],
        ['pass',txt('オフサイドは味方が蹴った瞬間の位置で決まります。相手陣でボールと後ろから2人目の相手より前にいて、次に触ると相手の間接FK。CK、スローイン、ゴールキックから直接受ける場合は例外です。','パスを ける まえに あいての うしろへ でると、オフサイドに なることが あるよ。けってから とびだそう！')],
        ['tackle',txt('タックルは相手の足からボールが離れた瞬間に。並走して肩が触れるだけならプレー続行。先にボールに触れても、危険な勢いで突っ込むとファウルです。','ボールが あしから はなれたら タックル！ さきに ボールに さわっても、つよく ぶつかると ファウルだよ。')],
        ['resume',txt('「アドバンテージ →」はファウルを受けても攻め続けるチャンス。左矢印なら相手のチャンスです。すぐにボールを失うと反則地点に戻って再開します。','「アドバンテージ →」が でたら そのまま せめよう！「←」なら まもろう。すぐに とられたら ファウルの ばしょに もどるよ。')],
        ['shoot',txt('接触の反則は直接フリーキック（FK）。守る側が自陣のペナルティーエリア内で犯すとPKです。FKはスティックの上下でコース、左右でカーブを調整。パスも選べます。PKは隅を狙ってシュート。試合中は9秒待つと自動で蹴ります。','ファウルを されると フリーキック（FK）。よこに たおすと まがるよ。ゴールまえの おおきな わくの なかなら PK。ゴールの すみを ねらおう！')]);
      const note=eleven?txt('GKは自動。オフサイドは足元の位置とボールへの接触で判定します。カードは省略しています。','キーパーは おまかせ。カードは ないよ。'):
        txt('GKは自動です。5対5はオフサイドとファウルなしです。','キーパーは おまかせ。5たい5は オフサイドと ファウルは ないよ。');
      const keys=txt('矢印か WASD で移動、Shift でダッシュ。攻撃は X パス、Z シュート、C スルー。守備は X プレス、Z 対応、C 切替。',
        'やじるしで うごく。Shift で ダッシュ。せめるときは X パス、Z シュート、C スルー。まもるときは X よせる、Z ふさぐ、C かえる。');
      const pad=txt('左スティックか十字キーで移動。','ひだりの スティックか じゅうじキーで うごこう。')+
        button('dash')+' ダッシュ。'+button('pass')+' パス、'+button('through')+' スルー、'+
        button('shoot')+' シュート、'+button('loft')+txt(' 浮き球・クロス。',' うかす。')+
        txt('守備は ','まもるときは ')+button('switch')+txt(' 選手切替、',' かえる、')+
        button('pass')+txt(' プレス、',' よせる、')+button('shoot')+' または '+button('matchup')+txt(' 対応',' ふさぐ')+
        (eleven?'、'+button('loft')+' タックル':'')+'。'+button('cancel')+txt(' でキックを取り消し。',' で キックを やめる。')+
        button('pause')+txt(' で一時停止・再開。',' で とめる・つづける。');
      const special=eleven?txt('攻撃時は浮き球、守備時はタックル。','せめは「うかす」、まもりは「タックル」。'):txt('浮き球。','うかす。');
      Match.guide(info,kid,{title,goal,lines,note,
        keys:keys+' V で'+special,pad});
    }
    function planLabel(){
      return (cfg.system?forms.read(cfg.system).name+'　':'')+attackLabels[cfg.gamePlan]+' / '+defenseLabels[cfg.defensePlan];
    }
    function playLabel(){
      return (cfg.passFirst?txt('パス必須','パスしてから'):txt('通常','ふつう'))+' / '+cfg.tempo+'×';
    }
    function updateLobbyLink(){
      const suffix=!eleven?'/small':cfg.passFirst?'/pass':mode==='easy'&&!cfg.level?'/easy':'';
      try{history.replaceState(null,'','#match/'+course+suffix)}catch{}
    }
    function lobby(){
      matchOff?.();matchOff=null;
      document.body.classList.remove('match-focus');
      const [w,d,l]=eleven?cfg.recordXI:cfg.record;
      const title=format()+txt('の試合','の しあい');
      document.title=title+' ｜ PITCH NOTE';
      const heading=txt('試合の準備','しあいの じゅんび');
      const groups=[['base',txt('基本','きほん')],['team',txt('編成','チーム')]];
      if(eleven)groups.push(['plans',txt('作戦','さくせん')]);
      groups.push(['options',txt('操作','そうさ')]);
      if(eleven)groups.push(['try',txt('練習','れんしゅう')]);
      const tabs=groups.map(([key,label])=>`<button type="button" data-config="${key}" aria-pressed="${key==='base'}">${label}</button>`).join('');
      const lineup=eleven?`<div data-diagram>${B.board(kid,members(),selected,null,cfg.system)}</div>
          <div class="xi-summary" data-role-summary aria-live="polite">${roleSummary()}</div>`:
          `<div class="five-pitch"><div class="five-picks">${selection()}</div></div>
          <p>${txt('選手をタップして変更　·　GKは自動操作','タップで こうたい　キーパーは おまかせ')}</p>`;
      const drillsPanel=eleven?`<div data-panel="try" class="xi-try"><strong>${txt('プレー練習','れんしゅう')}</strong>
        ${Object.entries(drills).map(([id,title])=>id==='chip'?window.ChipPractice.entry(kid):`<button data-try="${id}">${icon(id==='corner'?'field':id==='loft'?'loft':'shoot',20)}${title}</button>`).join('')}
        <p>${txt('選んだ場面から何度でも挑戦できます。戦績には残りません。','おすと はじまるよ。なんかいでも やってみよう！')}</p></div>`:'';
      main.innerHTML=`<div class="five-lobby">
        <div class="five-title"><h1>${heading}</h1>
          <div class="xi-switch" role="group" aria-label="${txt('試合形式','にんずう')}">
            <button data-size="11" aria-pressed="${eleven}">${txt('11対11','11たい11')}</button>
            <button data-size="5" aria-pressed="${!eleven}">${txt('5対5','5たい5')}</button>
          </div>
        </div>
        <div class="five-board">
          <div class="five-pair"${eleven&&light?' data-kickoff="'+light.name(cfg.lighting)+'"':''}>${eleven&&light?light.banner(kid,cfg.lighting):''}<div>${badge(0)}マリノス</div><em>VS</em><div>${badge(1)}ベイシティ</div></div>
          <div class="five-lower" data-config-page="base">
            <div class="config-nav" role="group" aria-label="${txt('設定メニュー','せってい')}">${tabs}</div>
            <section class="five-lineup" aria-label="${txt('チーム編成','チーム')}">${lineup}</section>
            <section class="five-config">
              <div data-panel="base">
                ${choice('level',txt('相手の強さ','あいての つよさ'),[0,1,2],levels)}
                <div class="five-level-hint" role="status">${levelHint()}</div>
                ${choice('seconds',txt('前半・後半の長さ','じかん'),lengths,lengths.map(n=>n+txt('秒','びょう')+' ×2'))}
                ${tempo()}
                <div class="setup-summary">${eleven?`<span data-summary="plans">${planLabel()}</span>`:''}
                  <span data-summary="play">${playLabel()}</span></div>
                <p>${eleven?txt('右に攻撃。オフサイド・接触ファウルあり。','あおが きみ。みぎに せめよう！'):
                  txt('右に攻撃。オフサイド・ファウルなし。','みぎに せめよう！　あおが きみだよ。')}</p>
              </div>
              ${eleven?`<div data-panel="plans">${tactics()}</div>`:''}
              <div data-panel="options">
                ${window.Broadcast.options(kid,eleven)}${eleven?display():''}
                ${choice('passFirst',txt('シュート条件','シュート'),[0,1],[txt('通常','ふつう'),txt('パス必須','パスしてから')])}
                <div data-config-pad></div>
              </div>
              ${drillsPanel}
            </section>
            <div class="kick-dock">
              <button class="five-go kick-primary" data-five="go">${icon('football',23)}キックオフ${icon('arrow',21)}</button>
            </div>
          </div>
        </div>
        <div class="five-links">${gamesLink}<span class="xi-tally">${format()}　${txt(w+'勝 '+d+'分 '+l+'敗',w+'かち '+d+'わけ '+l+'まけ')}</span>
          <button type="button" data-five="help">${icon('help')}${txt('試合の遊び方','あそびかた')}</button>
        </div></div>`;
      window.PadUI?.lobby(main,kid);
    }
    main.addEventListener('click',e=>{
      const b=e.target.closest('button');
      if(!b)return;
      if(b.hasAttribute('data-sky-options')){
        main.querySelector('[data-config=options]').click();
        const current=main.querySelector('[data-choice=lighting][aria-pressed=true]');
        current.focus({preventScroll:true});
        const bounds=current.getBoundingClientRect();
        if(bounds.top<0||bounds.bottom>main.querySelector('.kick-dock').getBoundingClientRect().top)
          current.scrollIntoView({block:'center'});
        return;
      }
      if(b.dataset.config){
        const area=b.closest('.five-lower');
        area.dataset.configPage=b.dataset.config;
        for(const t of area.querySelectorAll('[data-config]'))t.setAttribute('aria-pressed',String(t===b));
        // A sticky kick-off bar must not cover the newly opened settings.
        // Keep the tab row in sight as the page height changes.
        if(area.getBoundingClientRect&&window.innerHeight<801){
          const nav=area.querySelector('.config-nav'),dock=area.querySelector('.kick-dock');
          const panel=area.querySelector(b.dataset.config==='team'?'.five-lineup':'.five-config');
          if(nav&&panel&&dock&&panel.getBoundingClientRect().bottom>dock.getBoundingClientRect().top+1){
            nav.scrollIntoView({block:'start',inline:'nearest'});
          }
        }
        return;
      }
      if(b.dataset.size){
        eleven=b.dataset.size==='11';
        updateLobbyLink();
        lobby();main.querySelector('[data-size="'+b.dataset.size+'"]').focus({preventScroll:true});return;
      }
      if(b.hasAttribute('data-role-slot')&&!b.closest('dialog')){
        selected=+b.dataset.roleSlot;
        for(const item of main.querySelectorAll('[data-role-slot]'))item.setAttribute('aria-pressed',String(b===item));
        const summary=main.querySelector('[data-role-summary]');
        summary.innerHTML=roleSummary();
        const dock=main.querySelector('.kick-dock');
        if(window.innerHeight<700&&dock&&summary.getBoundingClientRect().bottom>dock.getBoundingClientRect().top){
          summary.scrollIntoView({block:'nearest',inline:'nearest'});
        }
        return;
      }
      if(b.hasAttribute('data-choose'))choose(selected);
      if(b.dataset.five==='help')help();
      if(b.dataset.slot!=null)choose(+b.dataset.slot);
      if(b.dataset.choice){
        cfg[b.dataset.choice]=+b.value;save();
        if(b.dataset.choice==='lighting'){
          const band=main.querySelector('[data-kickoff]');
          if(band){
            band.dataset.kickoff=light.name(cfg.lighting);
            band.querySelector('[data-sky-options]').outerHTML=light.banner(kid,cfg.lighting);
          }
        }
        if(b.dataset.choice==='system'){
          main.querySelector('[data-system-hint]').textContent=systemHint();
          const field=main.querySelector('.five-lobby [data-diagram]');
          if(field){
            const animate=field.offsetWidth>0&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
            const from=animate?Array.from(field.querySelectorAll('.xi-player'),el=>el.getBoundingClientRect()):[];
            field.innerHTML=B.board(kid,members(),selected,null,cfg.system);
            if(from.length){
              const buttons=Array.from(field.querySelectorAll('.xi-player'));
              const to=buttons.map(el=>el.getBoundingClientRect());
              buttons.forEach((el,i)=>{
                const dx=from[i].x-to[i].x,dy=from[i].y-to[i].y;
                if(Math.hypot(dx,dy)>1)el.animate?.([
                  {transform:'translate('+dx+'px,'+dy+'px)'},{transform:'translate(0,0)'}
                ],{duration:320,easing:'cubic-bezier(.23,.77,.22,1)'});
              });
            }
            main.querySelector('[data-role-summary]').innerHTML=roleSummary();
          }
        }
        if(b.dataset.choice==='level')main.querySelector('.five-level-hint').textContent=levelHint();
        if(b.dataset.choice==='gamePlan')main.querySelector('[data-plan-hint]').textContent=planHint();
        if(b.dataset.choice==='defensePlan')main.querySelector('[data-defense-hint]').textContent=defenseHint();
        if(b.dataset.choice==='passFirst'||b.dataset.choice==='level')updateLobbyLink();
        for(const label of main.querySelectorAll?.('[data-summary]')||[])
          label.textContent=label.dataset.summary==='plans'?planLabel():playLabel();
        for(const x of b.parentNode.children)x.setAttribute('aria-pressed',String(x===b));
      }
      if(eleven&&trial(b.dataset.try)){play(b.dataset.try);return}
      if(b.dataset.five==='go'){play()}
      if(b.dataset.five==='lobby'){
        if(trial(location.hash.split('/')[2]))updateLobbyLink();
        lobby();main.querySelector('[data-five=go]').focus({preventScroll:true});
      }
    },{signal:listeners.signal});
    const split=window.matchMedia?.('(min-width:851px), (min-width:560px) and (orientation:landscape) and (max-height:540px)');
    split?.addEventListener?.('change',()=>{
      if(split.matches)main.querySelector('[data-config-page="team"] [data-config="base"]')?.click();
    },{signal:listeners.signal});
    if(trial(mode))play(mode);
    else if(mode==='quick'){updateLobbyLink();play()}
    else lobby();
    function play(drill){
      matchOff?.();
      const ctrl=new AbortController(),signal=ctrl.signal;
      if(drill){
        document.title=drills[drill]+txt('の練習','の れんしゅう')+' ｜ PITCH NOTE';
        try{history.replaceState(null,'','#match/'+course+'/'+drill)}catch{}
      }
      if(!drill){
        if(cfg.lastSize!==(eleven?11:5)||mode==='easy'||mode==='pass'){
          cfg.lastSize=eleven?11:5;
          save();
        }
        document.title=format()+txt('の試合','の しあい')+' ｜ PITCH NOTE';
      }
      const s=F.make(kid,cfg.level,drill?12:cfg.seconds,members(),Math.random()*4294967296);
      if(!drill&&eleven)forms?.set(s,cfg.system);
      const replay=drill?null:window.MatchReplay.recorder(s);
      const trace=drill?null:window.PassBook?.attach(s);
      const chip=drill==='chip'?window.ChipPractice.watch(s):null;
      const record=chip?.tick||(trace?()=>{replay.tick();trace()}:replay?.tick);
      applyLabels(s,cfg);
      s.passFirst=!drill&&!!cfg.passFirst;
      if(!drill){F.setTempo(s,cfg.tempo);F.setPlan(s,cfg.gamePlan);F.setDefense(s,cfg.defensePlan)}
      const rec=Playbook.read(kid),reduced=matchMedia('(prefers-reduced-motion: reduce)');
      const pointer=matchMedia('(pointer:fine)');
      if(rec.sound&&!Match.enableAudio(true))rec.sound=false;
      const easy=cfg.level===0;
      const bulletin=eleven&&!drill;
      let raf=0,paused=false,last=null,ending;
      const opening=()=>s.phase==='play'&&s.kickoffTaker===s.user;
      const waiting=()=>!s.clock&&!s.flight&&!s.target&&!s.input.x&&!s.input.y;
      const waitForKick=()=>(drill==='loft'||drill==='chip')&&waiting();
      const chipKeys=()=>input.connected?button('switch')+' + '+button('shoot'):pointer.matches?'B キー':txt('シュートを上へ','シュートを うえへ');
      document.body.classList.add('match-focus');
      main.innerHTML='<div class="game-shell five-shell'+(eleven?' xi-match':'')+'"><div class="five-bar">'+
        '<div class="five-clock"><span></span><b></b></div><div class="five-score" aria-live="'+(bulletin?'off':'polite')+'"><span title="マリノス">'+
        badge(0)+'マリノス</span><b></b><span title="ベイシティ">ベイシティ'+badge(1)+'</span></div>'+
        '<div class="five-tools"><button class="game-tool xi-camera" type="button" data-view></button>'+
        '<button class="game-tool" data-sound></button><button class="game-tool" data-pause aria-label="'+txt('一時停止','とめる')+'">'+icon('pause')+'</button></div></div>'+
        '<div class="five-strip"><strong></strong>'+
        (eleven?'<b class="xi-active"></b><em class="xi-cue"></em><button type="button" data-board>'+icon('field',16)+txt('配置','ならび')+'</button>':'')+
        '<span></span>'+(bulletin?'<div class="xi-goal" role="status" aria-atomic="true"></div>':'')+'</div>'+
        '<div class="game-card"><div class="ground"><canvas tabindex="0" aria-label="'+txt('青がマリノス。右ゴールに攻めます','あおが きみだよ。みぎに せめよう')+'"></canvas>'+
        '<div class="five-call" role="status" hidden></div>'+
        (bulletin?'<div class="ref-call" role="status" aria-atomic="true" hidden></div>':'')+'</div>'+radarMarkup(s,kid)+'<div class="match-pad"></div></div>'+
        '<dialog class="five-panel" aria-labelledby="five-status"></dialog></div>';
      const root=main.firstElementChild,$=q=>root.querySelector(q),canvas=$('canvas'),modal=$('dialog');
      const setLiveTouch=window.bindPlayTouches(root,signal);
      const draw=window.makeFiveField(canvas,kid),pad=$('.match-pad');
      const bookings=bulletin?window.Bookings?.mount(root,s,kid):null;
      const updateRadar=trackRadar($('.five-radar'),s,draw.lens);
      const liveHUD=bulletin?window.LiveHUD?.mount(root):null;
      const camera=$('[data-view]');
      if(eleven&&!drill)canvas.dataset.fitPitch='true';
      if(draw.dispose)signal.addEventListener('abort',draw.dispose,{once:true});
      if(eleven)canvas.addEventListener('renderfallback',()=>{
        notify(txt('安定した動作のため、この試合は2D表示に切り替えました','うごきやすい 2Dに かえたよ'));
      },{signal});
      let refreshLayout,waitingForKick;
      function cameraUI(){
        if(eleven){
          canvas.dataset.render=['auto','3d','2d'][cfg.renderer];
          canvas.dataset.lighting=light?.name(cfg.lighting)||'day';
          if(bulletin){
            const tv=cfg.splitControls?'0':'1';
            if(canvas.dataset.tv!==tv){
              canvas.dataset.tv=tv;
              refreshLayout?.();
            }
          }
        }
        if(!camera)return;
        const wide=Broadcast.view(kid,eleven)==='wide';
        canvas.dataset[eleven?'xiView':'fiveView']=wide||reduced.matches&&!chip?'wide':'follow';
        draw.resize();
        camera.hidden=reduced.matches;
        camera.textContent=wide?txt('中継','おう'):txt('全体','ぜんたい');
        camera.setAttribute('aria-label',wide?txt('中継に切り替え','ボールを おう'):txt('全体に切り替え','ぜんたいを みる'));
      }
      cameraUI();
      if(camera){
        reduced.addEventListener('change',cameraUI,{signal});
        camera.onclick=()=>{
          Broadcast.select(kid,Broadcast.view(kid,eleven)==='wide'?'follow':'wide');
          cameraUI();canvas.focus({preventScroll:true});
        };
      }
      const input=window.FiveInput({root,canvas,pad,s,enabled:()=>!paused&&s.phase==='play',pause,change:()=>F.change(s),signal});
      matchOff=()=>{cancelAnimationFrame(raf);input.clear();ctrl.abort();Match.stopWhistle();if(modal.open)modal.close()};
      refreshLayout=window.PadUI?.mount(root,signal,{holdTools:()=>bulletin&&opening(),resize(){
        draw.resize();
        if(ending)ending.redraw();
        else if(paused||s.phase==='half'||s.phase==='end')draw(s,lastPaint*.001,reduced.matches);
      }});
      function audioUI(){
        const b=$('[data-sound]');
        b.innerHTML=icon(rec.sound?'sound':'mute',18);b.setAttribute('aria-pressed',String(rec.sound));
        b.setAttribute('aria-label',txt('効果音','おと'));
      }
      audioUI();
      $('[data-sound]').onclick=()=>{
        rec.sound=!rec.sound&&Match.enableAudio(true);
        Playbook.save(kid,{...Playbook.read(kid),sound:rec.sound});audioUI();
        if(rec.sound)Match.ping(rec,'on');
        else Match.stopWhistle();
      };
      const call=$('.five-call'),score=$('.five-score b'),time=$('.five-clock b'),half=$('.five-clock span');
      const banner=bulletin&&$('.xi-goal');
      let shownGoal=null;
      const player=$('.five-strip strong'),status=$('.five-strip span');
      const active=$('.xi-active'),cue=$('.xi-cue');
      const pending={pass:txt('ダイレクトパス','すぐ パス'),through:txt('ダイレクトスルー','すぐ スルー'),
        loft:txt('ダイレクトで浮き球','すぐ うかす'),shoot:txt('ダイレクトシュート','すぐ シュート')};
      const update=(el,value)=>{if(el.textContent!==value)el.textContent=value};
      const words={lost:txt('ボールロスト','とられた！'),won:txt('奪い返した！','とった！'),save:'セーブ！',post:'ポスト！',
        gather:txt('GKがこぼれ球を確保','キーパーが おさえた！'),
        claim:txt('GKがクロスをキャッチ','キーパーが キャッチ！'),
        punch:txt('GKがパンチング！','キーパーが はじいた！'),
        deflect:txt('こぼれ球！','ボールを とろう！'),parry:txt('GKが弾いた！','キーパーが はじいた！'),block:txt('シュートブロック！','ブロック！'),
        bar:txt('クロスバー！','バー！'),line:eleven?'スローイン':'キックイン',goalKick:'ゴールキック',corner:'コーナーキック'};
      let identity;
      const points=()=>s.score.join(' – ');
      const calls={
        offside:'オフサイド',doubleTouch:txt('キッカーの二度触り','おなじ こが 2かい さわった'),
        dismissal:txt('退場する選手の関与','たいじょうの せんしゅが さわった'),
        behind:txt('背後からの接触','うしろから ぶつかった'),late:txt('遅れたタックル','タックルが おそい'),
        charge:txt('無理なチャージ','つよく ぶつかった'),trip:txt('足を引っかけた','あしを ひっかけた'),
        danger:txt('危険な接触','あぶない ぶつかりかた'),keeper:txt('捕球したGKへの接触','キーパーに ぶつかった'),
        push:txt('攻撃側の体当たり','せめる こが たいあたり'),early:txt('受ける前の体当たり','もらう まえに たいあたり')
      };
      const restartName=piece=>piece.boundary?words[piece.kind]||words.line:
        piece.kind==='indirect'?txt('間接FK','かんせつFK'):piece.kind==='penalty'?'PK':txt('直接FK','フリーキック');
      function pieceHint(piece){
        if(piece.team)return txt('相手の','あいての ')+restartName(piece);
        if(piece.kind==='goalKick')return txt('ゴールキック（自動）','キーパーが けるよ');
        if(piece.kind==='throwIn')return input.connected?button('pass')+txt(' で投げる',' で なげよう'):txt('味方をタップして投げる','タップで なげよう');
        if(piece.kind==='kickIn')return txt('キックイン　味方へパス','パスで はじめよう');
        if(piece.kind==='corner')return input.connected?button('loft')+' クロス':eleven?txt('「クロス」でゴール前へ','「うかす」で ゴールまえへ'):txt('CK　味方にパス','パスしよう');
        if(piece.kind==='indirect')return txt('間接FK　味方へパス','なかまに パス！');
        if(piece.kind==='penalty')return input.connected?button('shoot')+' シュート':txt('PK　ゴールをなぞって狙う','PK　ゴールを なぞろう');
        if(s.aim?.kind==='shoot'&&s.aim.wz)
          return 'カーブ'+(s.aim.wz<0?' ◀':' ▶');
        return txt('FK　左右でカーブ','FK　よこで カーブ');
      }
      function paint(ms){
        const intent=input.intent(ms);
        const needPass=F.needsPass(s)&&s.owner===s.user&&s.phase==='play';
        const advantage=eleven&&s.phase==='play'&&s.advantage;
        if(bulletin&&waitingForKick!==opening()){
          waitingForKick=opening();
          refreshLayout?.wake?.();
        }
        liveHUD?.(s);
        update(score,points());
        const added=!!s.lastPlay;
        time.classList.toggle('added',added);
        const left=Math.ceil(Math.max(0,s.seconds*s.half-s.clock-1e-6));
        const shown=added?'+'+clock(Math.floor(s.addedTime+1e-6)):clock(left);
        if(time.textContent!==shown){
          time.textContent=shown;
          if(bulletin)time.style.backgroundSize=(added?0:Math.min(100,100*left/s.seconds))+'% 2px';
        }
        update(half,drill?drills[drill]:s.half===1?txt('前半','ぜんはん'):txt('後半','こうはん'));
        if(identity!==s.user){
          identity=s.user;
          update(player,tag(s.user.member));
        }
        const guide=shotRange(s,intent.next),range=guide?.label;
        if(eleven){
          const i=s.user.slot;
          update(active,R.code(i,s.system)+' '+R.name(i,kid,s.system));
          const key=i+'-'+(s.system||0);
          if(active.dataset.role!==key){active.style.color=R.color(i,s.system);active.dataset.role=key}
          const sp=s.setPiece;
          const runner=!s.possession&&s.owner===s.user&&s.overlap?.runner;
          const ahead=runner&&runner!==s.owner&&s.overlap.target.x>runner.x+window.PitchScale.unit&&
            runner.x>s.ball.x-7*window.PitchScale.unit;
          const instruction=advantage?
            advantage.team?txt('相手の攻撃に備えよう','まもろう！'):txt('そのまま攻めよう','そのまま せめよう！'):
            sp?.boundary?restartName(sp):sp?.kind==='indirect'?calls[sp.reason]:
            opening()||needPass?txt('まず味方にパス','まず パスしよう'):
            sp&&s.phase==='play'?
            sp.team?txt('再開に備えよう','まもる じゅんび'):
            sp.kind==='penalty'?txt('ゴールの隅を狙おう','すみを ねらおう'):
            sp.wall.length?txt('壁を越すなら強さ6割','かべの うえを ねらおう'):txt('空いた味方を探そう','なかまを さがそう'):
            chip&&(waiting()||s.flight?.chip)?txt('GKの頭上を狙う','キーパーの うえ！'):
            drill==='loft'&&waiting()?txt('ゴール前へクロス','ゴールまえへ！'):
            ahead?txt(runner.num+'番が'+(runner===s.overlap.wing?'内側へ':'外を追い越す'),runner.num+'ばんが '+(runner===s.overlap.wing?'なかへ':'そとへ')):
            R.cue(i,kid,!!s.possession,s.system);
          update(cue,range||instruction);
          const tone=guide?.tone||'';
          if(cue.dataset.zone!==tone)cue.dataset.zone=tone;
          if(range&&cue.dataset.tip!==instruction)cue.dataset.tip=instruction;
        }
        const loose=s.flight?.kind==='loose';
        s.hint=F.suggestion(s,intent.vector);
        const help=s.hint?.kind==='shoot'?'シュート！':
          s.hint?.underPressure?txt('寄せてきた！'+s.hint.receiver.num+'番へ',s.hint.receiver.num+'ばんが あいた！'):
          s.hint?.receiver?txt(s.hint.receiver.num+'番へパス',s.hint.receiver.num+'ばんに パス'):
          easy&&s.possession&&s.phase==='play'&&!s.press&&!s.contain&&!s.target&&!s.input.x&&!s.input.y?txt('守備サポート中','いっしょに まもる'):'';
        const guidance=help||(loose?txt('こぼれ球を拾おう','ボールを とろう'):s.possession?txt('← 守備','← まもる'):txt('攻撃 →','せめる →'));
        const goal=s.phase==='goal',restart=s.phase==='restart';
        // Mount once per goal so repainting never restarts the entrance
        // or announces it again. Follow the match clock through pauses.
        const news=banner&&goal?s.goals.at(-1):null;
        if(banner&&news!==shownGoal){
          shownGoal=news;
          banner.parentNode.classList.toggle('goal-strip',!!news);
          banner.innerHTML=news?goalBanner(news,s.score,kid):'';
        }
        const piece=s.setPiece;
        const foul=restart&&piece&&!piece.boundary;
        const label=foul?(piece.team?'マリノス':'ベイシティ')+'　'+(piece.kind==='indirect'?
          calls[piece.reason]:piece.offender.num+txt('番のファウル','ばんの ファウル')):
          restart&&s.notice==='passFirst'?txt('パス未成立　相手のゴールキック','まず パスだよ！'):
          opening()?input.connected?button('pass')+' でパス':txt('味方をタップでパス','あおい なかまを タップ！'):
          goal?(s.scorer?'ベイシティ':'マリノス')+'　GOAL！':restart?(s.possession?'ベイシティ':'マリノス')+'　'+words[s.notice]:
          s.clock+s.addedTime<s.noticeUntil&&s.phase==='play'?words[s.notice]||'':'';
        const stripOnly=eleven&&!goal&&!restart;
        const airborne=s.flight?.loft&&!s.flight.bounces&&s.flight.kind==='pass';
        const auto=piece&&!piece.team&&!piece.taker?.gk&&!drill&&s.phase==='play'&&!s.aim&&s.phaseTime>=piece.wait-3;
        const tooHigh=eleven&&s.aim?.kind==='shoot'&&s.aim.goalZ+2*s.radius>=window.PitchScale.goalHeight;
        const runNext=eleven&&!drill&&s.target&&s.phase==='play'&&s.flight?.kind==='pass'&&
          s.flight.receiver===s.user&&!s.possession;
        const strip=advantage?(advantage.team?'← アドバンテージ':'アドバンテージ →'):
          intent.next?guide?.queued||pending[intent.next]:
          runNext?txt('受けてドリブル','うけて はしる'):
          needPass&&!opening()&&!piece&&!auto?
          (s.hint?.receiver?txt('まず'+s.hint.receiver.num+'番へパス','まず '+s.hint.receiver.num+'ばんに パス'):txt('まず味方にパス','まず パスしよう')):
          tooHigh?txt('高すぎる！','たかすぎる！'):auto?txt(piece.kind==='throwIn'?'自動スロー ':'自動キック ','おまかせ ')+Math.max(1,Math.ceil(piece.wait-s.phaseTime)):piece?pieceHint(piece):
          s.aim?.chip?txt('離してループ','はなして ループ！'):
          s.flight?.chip?'ループシュート':
          chip&&waiting()?chipKeys():
          drill==='loft'&&waiting()?(input.connected?button('loft')+' クロス':txt('浮き球を押そう','「うかす」を おそう')):
          s.aim?.kind==='shoot'?s.aim.power<.35?txt('低いシュート','ひくく ける'):
          s.aim.power>.78?txt('強いシュート','つよく ける'):txt('上下でコース調整','うえ したで ねらおう'):
          s.aim?.kind==='loft'?txt('離して浮き球','はなして キック'):
          airborne?txt('着地点を見よう','わっかを みよう'):
          stripOnly&&label?opening()&&!input.connected&&s.hint?.receiver?
          (pointer.matches?
            txt('X で'+s.hint.receiver.num+'番へ','X で '+s.hint.receiver.num+'ばんへ'):
            txt(s.hint.receiver.num+'番をタップ',s.hint.receiver.num+'ばんを タップ')):label:guide?.hint||guidance;
        update(status,strip);
        // Short landscape phones have room for the distance in place of
        // the role, leaving the current command visible in either layout.
        if(eleven)cue.classList.toggle('xi-range',!!range);
        const emphasis=guide?.queued?'long':intent.next||runNext?'next':s.aim?.kind==='shoot'||s.hint?.kind==='shoot'?'finish':
          eleven&&s.hint?.receiver&&!piece&&!advantage&&(!label||opening())?'outlet':'';
        if(status.dataset.cue!==emphasis)status.dataset.cue=emphasis;
        call.hidden=!!news||stripOnly||!label;call.classList.toggle('major',goal||restart);
        call.classList.toggle('offence',!!foul);
        call.classList.toggle('goal-ribbon',goal&&!news);
        call.classList.toggle('goal-away',goal&&!news&&!!s.scorer);
        if(foul){
          const line=piece.kind==='indirect'?(piece.team?'ベイシティ':'マリノス')+'　'+restartName(piece):
            calls[piece.reason]+' → '+restartName(piece)+(piece.recalled?txt('に戻る','に もどる'):'');
          if(call.textContent!==label+line)call.innerHTML='<strong>'+label+'</strong><small>'+line+'</small>';
        }else update(call,news?'':label);
        draw(s,ms*.001,reduced.matches);
        updateRadar(ms);
      }
      function review(){
        const [a,b]=s.stats;
        const shooting=distanceTip(s);
        if(shooting)return [2,shooting];
        if(a.lastFoul==='push')return [3,txt('相手が正面で待っていたら、ダッシュを緩めて横にかわそう。','まえに あいてが いたら、よこに よけよう。')];
        if(a.lastFoul==='keeper')return [9,txt('GKがボールを手で押さえたら、少し離れてパスの出し先を見よう。','キーパーが つかんだら はなれよう。')];
        if(a.fouls>0)return [9,txt('タックルの前に相手の正面に回ろう。ボールが足から離れたら奪うチャンス。','まえに まわろう。ボールが はなれたら タックル！')];
        if(b.shots>=a.shots+2||s.score[1]>s.score[0]&&s.score[1]>=2)
          return [9,txt('守備はまず中央へ。相手とゴールの間に入ろう。','あいてと ゴールの あいだに はいろう！')];
        if(a.passes>=3&&a.completed/a.passes<.62)
          return [3,txt('味方までの道がふさがれたら、横の選手を探そう。','あいてが いない ほうに パス！')];
        if(a.shots&&!s.score[0])
          return [1,txt('GKを片方に引きつけて、逆の隅を狙おう。','キーパーと はんたいに シュート！')];
        if(!a.shots||a.completed<2)
          return [2,txt('相手が寄ってきたら、味方にパスして前へ。','あいてが きたら なかまに パス！')];
        return [4,txt('次はパスのあとに走り、リターンを受けてみよう。','パスして うごいて もういちど もらおう！')];
      }
      function panel(){
        setLiveTouch(false);
        const end=s.phase==='end',halfTime=s.phase==='half';
        if(drill&&end){
          const success=s.score[0]>0;
          const note=chip?chip.tip(kid,success,chipKeys()):drill==='corner'?txt('「クロス」でゴール前へ。「パス」なら近くの味方に預けるショートコーナー。相手の位置を見て選ぼう。','「うかす」で ゴールまえへ。「パス」で ちかくの なかまへ。こんどは どっち？'):
            drill==='loft'?txt('中央の味方へ浮き球。届く前にシュートを押すと、受けてすぐに打てます。','「うかす」で ゴールまえへ！ とどく まえに シュートを おしてみよう。'):
            drill==='fk'?txt('強さ6割で壁越え。左スティックの上下でコースを決め、左右でカーブをかけよう。','シュートを おしながら、ひだりの スティックを よこに たおすと まがるよ。'):
            txt('右ゴールに触れたまま上下に動かして、狙ったコースで指を離そう。左スティックの傾きでも調整できます。','みぎの ゴールを ゆびで なぞって、ねらった ところで はなそう！');
          modal.classList.remove('xi-modal');
          modal.classList.add('trial-result');
          modal.classList.toggle('chip-result',!!chip);
          modal.innerHTML='<div class="five-report"><h2 id="five-status">'+(success?'GOAL！':txt('練習終了','れんしゅう おわり'))+'</h2>'+
            (chip?.result(kid)||'')+'<p class="five-lesson">'+(!chip&&s.lastShotKmh?'<strong>'+txt('シュート初速 ','はやさ ')+s.lastShotKmh+' km/h</strong><br>':'')+note+'</p><button class="five-go" data-try="'+drill+'" autofocus>'+icon('redo',19)+txt('もう一度','もう いっかい')+'</button>'+
            '<div class="five-links">'+Object.entries(drills).filter(([id])=>id!==drill).map(([id,name])=>'<button data-try="'+id+'">'+name+'</button>').join('')+
            '<button data-five="lobby">'+txt('試合の準備へ','チームへ')+'</button></div></div>';
          if(!modal.open)modal.showModal();
          return;
        }
        const [id,tip]=review();
        if(end){
          if(ending)return;
          // Persist once at the final whistle, even if the user navigates
          // away before the last camera shot has finished.
          const result=s.abandoned||s.score[0]===s.score[1]?1:s.score[0]>s.score[1]?0:2;
          if(s.abandoned)Match.stopWhistle();
          else{
            const fresh=settings(kid);
            const row={size:eleven?11:5,level:cfg.level,home:s.score[0],away:s.score[1],
              shots:s.stats[0].shots,day:window.practice.today()};
            if(window.MatchNotes)row.note=MatchNotes.capture(s,id,cfg);
            cfg.history=[row,...fresh.history.slice(0,9)];
            cfg.record=fresh.record;cfg.recordXI=fresh.recordXI;
            cfg[eleven?'recordXI':'record'][result]++;
            if(save(true))window.MatchNotes?.save(kid,cfg.history,replay);
            note('match',-1);
            Match.finalCrowd(rec,result);
          }
          const training='<a href="#play/'+course+'/'+id+'">'+icon('controller',18)+Playbook.drills[id-1].title[+kid]+icon('arrow',15)+'</a>';
          ending=window.FullTime.start({s,result,root,modal,draw,kid,badge,format:format(),tip,training,gamesLink,reduced,signal,replay});
          return;
        }
        const title=halfTime?'ハーフタイム':txt('一時停止','おやすみ');
        const row=window.Interval.row;
        const scorer=s.goals.filter(g=>!g.team).map(g=>g.own?'オウンゴール':tag(Q.byNum.get(g.num)));
        const coaching=opposition(s);
        const groups=[];
        if(!drill)groups.push(['stats',txt('戦況','きろく'),`${Interval.note(s,kid,tip)}<div class="five-stats iv-comparison">${window.FullTime.stats(s,kid).map(row).join('')}</div>
          ${scorer.length?'<div class="five-scorers">'+icon('football',16)+[...new Set(scorer)].map(name=>name+(scorer.filter(x=>x===name).length>1?' ×'+scorer.filter(x=>x===name).length:'')).join('　')+'</div>':''}
          ${s.cards?.length&&window.Bookings?Bookings.totals(s,kid)+Bookings.list(s,kid):''}`]);
        if(!drill&&window.PassBook?.total(s))groups.push(['passes','パス',PassBook.markup(s,kid)]);
        if(!drill&&eleven)groups.push(['plan',txt('作戦','さくせん'),coaching+tactics()]);
        groups.push(['display',txt('設定','せってい'),(drill?'':tempo())+
          window.Broadcast.options(kid,eleven)+(eleven?display(!drill):'')+
          '<button type="button" class="xi-coach" data-pad-settings>'+icon('controller',18)+txt('コントローラー設定','コントローラーの せってい')+'</button>']);
        if(paused)groups.push(['help',txt('操作','そうさ'),'<div class="five-how">'+
            (easy?'<p>'+txt('点線の先にいる味方をタップしてパス。守備は手を離すと自動で補助します。','てんてんの さきを タップ！ まもりは おまかせでも いいよ。')+'</p>':'')+
            '<p>'+txt('スティックか矢印キーで移動。長く押すほど強くキックします。','ひだりで うごく。みぎで キック！')+'</p>'+
            '<p>'+txt('X パス　Z シュート　C スルー','なかまを タップで パス。ゴールを タップで シュート！')+'</p>'+
            '<p>'+txt('守備は Z で待ち、X で寄せ、C で選手切替。','「ふさぐ」で まって「よせる」で とろう。「かえる」で ちかい こへ。')+'</p>'+
            '<p>'+(eleven?txt('V で攻撃時は浮き球、守備時はタックル。味方の長押しでも浮き球。','「うかす」で とおくへ パス。タックルは ボールを ねらおう！'):txt('V で浮き球やクロス。','V で ボールを うかそう！'))+'</p>'+
            (eleven?'<p>'+txt('危険なタックルはカードの対象です。警告2枚かレッドカードで退場になります。','タックルは ボールを ねらおう。きいろ 2まいか あか 1まいで たいじょうだよ。')+'</p>':'')+
            (kid?'':'<p>Shift ダッシュ　P 一時停止</p>')+'</div>']);
        const current=groups[0][0];
        modal.classList.remove('xi-modal');
        modal.classList.toggle('ft-half',halfTime);
        modal.innerHTML=`<div class="five-report intermission">
          <div class="interval-lead">
            ${Interval.board(s,kid,title,cfg.lighting,badge)}
            <button class="five-go" data-five="continue" autofocus>${icon('resume')}${halfTime?txt('後半キックオフ','こうはん スタート'):txt(drill?'練習に戻る':'試合に戻る','つづける')}</button>
            ${eleven&&paused?`<button class="xi-coach" data-board>${icon('field',18)}${txt('配置と役割を見る','ならびと しごと')}</button>`:''}
            ${halfTime?coaching:''}
          </div>
          <div class="interval-data">
            <div class="config-nav" role="group" aria-label="${title}">
              ${groups.map(([id,label])=>`<button type="button" data-desk="${id}" aria-pressed="${current===id}">${label}</button>`).join('')}
            </div>
            ${groups.map(([id,,html])=>`<div data-desk-page="${id}" ${id===current?'':'hidden'}>${html}</div>`).join('')}
          </div>
          <div class="five-links">${gamesLink}<button data-five="lobby">${drill?txt('練習をやめて編成へ','やめて チームへ'):txt('試合をやめて編成へ','やめて チームへ')}</button></div>
        </div>`;
        window.PassBook?.bind(modal,s,kid);
        if(!modal.open)modal.showModal();
        modal.scrollTop=0;
      }
      function resume(){
        if(!drill){F.setTempo(s,cfg.tempo);F.setPlan(s,cfg.gamePlan);F.setDefense(s,cfg.defensePlan)}
        if(!drill&&eleven)forms?.set(s,cfg.system);
        if(s.phase==='half'){modal.classList.remove('ft-half');Match.stopWhistle();F.start(s)}
        cameraUI();paused=false;applyLabels(s,cfg);modal.close();setLiveTouch(true);input.clear();canvas.focus({preventScroll:true});
        startClock();
      }
      function pause(){
        if(paused){resume();return}
        if(s.phase==='half'||s.phase==='end')return;
        paused=true;stopWatch();input.clear();Match.stopWhistle();panel();
      }
      let inspected,live,views=[],step=0;
      const refit=()=>{if(live&&modal.open)B.fit(modal,views[step]||s,views.slice(step),inspected)};
      if(eleven)window.addEventListener('resize',refit,{signal});
      function openBoard(index=s.user.slot,current=!s.kickoffTaker&&s.phase==='play',back=0){
        if(!eleven||s.phase==='half'||s.phase==='end')return;
        paused=true;stopWatch();input.clear();Match.stopWhistle();setLiveTouch(false);inspected=index;live=current;
        if(!back)views=current?[s,...(replay?.recent?.()||[])]:[];
        step=views[back]?back:0;
        modal.classList.add('xi-modal');
        const preview=drill?s.system:cfg.system;
        modal.innerHTML=B.inspect(kid,s,index,current,preview,views,step);
        if(!modal.open)modal.showModal();
        refit();
        modal.scrollTop=0;
      }
      if(eleven)$('[data-board]').onclick=()=>openBoard();
      modal.addEventListener('keydown',e=>{
        if(paused&&!e.repeat&&e.key.toLowerCase()==='p'){
          e.stopPropagation();e.preventDefault();resume();
        }
      },{signal});
      modal.addEventListener('cancel',e=>{e.preventDefault();if(paused)resume()},{signal});
      modal.addEventListener('click',e=>{
        const b=e.target.closest('button');
        if(!b)return;
        if(b.dataset.desk){
          for(const tab of modal.querySelectorAll('[data-desk]'))tab.setAttribute('aria-pressed',String(tab===b));
          for(const page of modal.querySelectorAll('[data-desk-page]'))page.hidden=page.dataset.deskPage!==b.dataset.desk;
        }
        if(b.dataset.five==='continue')resume();
        if(b.hasAttribute('data-board'))openBoard();
        if(b.hasAttribute('data-role-slot')||b.hasAttribute('data-controlled')){
          inspected=b.hasAttribute('data-controlled')?s.user.slot:+b.dataset.roleSlot;
          for(const item of modal.querySelectorAll('[data-role-slot]'))
            item.setAttribute('aria-pressed',String(+item.dataset.roleSlot===inspected));
          modal.querySelector('.xi-detail').outerHTML=B.detail(kid,inspected,s.bySlot[0][inspected].member,true,live||drill?s.system:cfg.system);
          refit();
        }
        if(b.hasAttribute('data-step-back')){
          const top=modal.scrollTop;
          openBoard(inspected,true,+b.dataset.stepBack);
          modal.scrollTop=top;
          modal.querySelector('[data-step-back="'+step+'"]').focus({preventScroll:true});
        }
        if(b.hasAttribute('data-snapshot')){
          live=b.dataset.snapshot==='1';openBoard(inspected,live);
          modal.querySelector('[data-snapshot="'+Number(live)+'"]').focus({preventScroll:true});
        }
      },{signal});
      $('[data-pause]').onclick=pause;
      function hide(){if(!paused)pause()}
      window.addEventListener('blur',hide,{signal});
      document.addEventListener('visibilitychange',()=>{if(document.hidden)hide()},{signal});
      const measure=frameMeter(canvas);
      // Some foreground tabs deliver one RAF per second even when a
      // complete match frame takes just a few ms. Keep one RAF pending.
      // A single watchdog fills sustained gaps only while work is cheap.
      const monitor=!drill&&typeof document.hasFocus==='function';
      const foreground=()=>!document.hidden&&document.hasFocus();
      const running=()=>!paused&&!signal.aborted&&s.phase!=='half'&&s.phase!=='end';
      const interval=40,late=100;
      let lastPaint=0,native=0,arrival=null,timer=null,delayed=false,fill=false,healthy=0;
      function stopWatch(){
        if(timer!==null)clearTimeout(timer);
        timer=arrival=null;delayed=fill=false;native=healthy=0;
      }
      function watch(delay){
        if(timer===null&&running())timer=setTimeout(wake,Math.max(1,Math.ceil(delay)));
      }
      function startClock(){
        stopWatch();last=null;
        if(monitor&&foreground()&&running()){
          arrival=performance.now();
          watch(2*late);
        }
      }
      signal.addEventListener('abort',stopWatch,{once:true});
      function wake(){
        timer=null;
        if(!running()||!foreground()){stopWatch();return}
        const ms=performance.now();
        if(!fill){
          // Two missed 100 ms windows, either consecutive or in the
          // same stall. A single uneven frame leaves RAF in charge.
          const wait=(delayed?late:2*late)-(ms-arrival);
          if(wait>0){watch(wait);return}
          fill=true;last??=arrival;
        }
        if(ms-last>=interval)frame(ms,true);
        if(signal.aborted||s.phase==='end')cancelAnimationFrame(raf);
        if(fill)watch(interval-(performance.now()-last));
      }
      function animate(stamp){
        if(signal.aborted||s.phase==='end')return;
        // RAF stamps describe the browser's frame, which can precede
        // the most recent timer. Use one monotonic clock for both paths.
        const ms=monitor?performance.now():stamp;
        if(monitor&&document.hidden){
          stopWatch();last=null;
        }else{
          // Embedded previews can report hasFocus() === false even as
          // their normal RAF stream runs. Only the timer needs focus.
          if(monitor&&!document.hasFocus())stopWatch();
          else if(monitor&&running()){
            const gap=arrival===null?0:ms-arrival;
            arrival=ms;native++;delayed=gap>=late;
            healthy=fill&&gap<=65?healthy+1:0;
            if(healthy>=2&&ms-last>=6)fill=false;
          }
          if(!fill||ms-last>=interval)frame(ms,false);
        }
        if(!signal.aborted&&s.phase!=='end')raf=requestAnimationFrame(animate);
      }
      function frame(ms,extra){
        input.poll(ms);
        const gap=last===null?0:Math.max(0,ms-last),dt=Math.min(.25,gap/1000);
        last=ms;
        if(running()){
          const phase=s.phase;
          const timing=measure&&phase==='play'&&!s.setPiece&&!s.kickoffTaker&&!waitForKick();
          const start=timing&&performance.now();
          if(!waitForKick())F.advance(s,dt,input.finishPass,record);
          const moved=timing&&performance.now();
          if(phase!==s.phase)input.clear();
          bookings?.(dt);
          if(!drill)Match.liveCrowd(rec,s);
          for(const evt of s.events){
            if(evt==='whistle'&&(drill||s.setPiece?.boundary))continue;
            if(evt==='punch'||evt==='claim')Match.ping(rec,evt==='claim'?'save':'parry',s);
            else if(['shot','pass','receive','save','goal','post','bar','parry','block','tackle','foul','whistle','halfTime','fullTime','drillEnd'].includes(evt)){
              Match.ping(rec,evt==='goal'&&s.scorer?'against':evt,s);
            }
          }
          s.events.length=0;
          // Poll inputs every frame, even when only the idle poses are moving.
          if((!opening()&&!waitForKick())||s.aim||shownGoal||ms-lastPaint>=65){
            paint(ms);lastPaint=ms;
          }
          measure?.(timing?gap:0,dt,start,moved,native,extra);native=0;
          if(s.phase==='half'||s.phase==='end'){stopWatch();replay?.tick();panel()}
          else if(monitor&&foreground()){
            // Leave headroom for input, layout and compositing. A slow
            // callback disarms the timer until a cheap native frame.
            if(performance.now()-ms>28)stopWatch();
            else if(!fill)watch(2*late);
          }
        }
      }
      F.start(s);if(drill)F.practice(s,drill);paint(0);canvas.focus({preventScroll:true});startClock();raf=requestAnimationFrame(animate);
    }
  }
  return {start,dispose,settings,badge,key,setFormat,shotRange,distanceTip};
})();
