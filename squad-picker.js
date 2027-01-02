// A choice always names the destination, even when swapping two starters.
// Only a click commits a lineup change. Looking around cannot edit storage.
window.SquadPicker=(()=>{
  'use strict';
  const preview=(member,small=false)=>window.PlayerPortrait?.render(member,{small})||'';
  const icon=(d,size=19)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>';
  const swap=icon('M4 7h15l-4-4m5 14H5l4 4'),tick=icon('m4 12 5 5L20 6');
  const mini=[[12,50],[32,50],[55,25],[55,75],[83,50]];
  function diagram(slot,eleven){
    const points=eleven?window.Squad.slots:mini.map(([x,y])=>({x,y}));
    return '<svg class="sp-diagram" viewBox="0 0 158 116" aria-hidden="true">'+
      '<g fill="none" stroke="#8acafba3" stroke-width="1.35"><path d="M4 4H154V112H4ZM79 4V112M4 34H26V82H4M154 34H132V82H154"/>'+
      '<circle cx="79" cy="58" r="14"/></g>'+points.map((p,i)=>{
        const x=p.x*1.5+4,y=1.08*p.y+4;
        return '<circle cx="'+x+'" cy="'+y+'" r="'+(slot===i?6:3.6)+'" fill="'+
          (slot===i?'#6cffdd" stroke="#0c294e" stroke-width="2':'#add4ee')+'"/>';
      }).join('')+'</svg>';
  }
  function duties(slot,eleven,kid){
    const txt=(a,b)=>kid?b:a;
    const R=window.MatchRoles;
    let title,job,on,off,code;
    if(eleven){
      title=R.name(slot,kid);job=R.job(slot,kid);
      on=R.attack(slot,kid);off=R.defend(slot,kid);code=R.code(slot);
    }else{
      const lines=[
        ['GK','キーパー','ゴール前を守る','ゴールを まもろう','空いた味方から始める','あいた なかまへ','ボールの正面に入る','ボールの まえへ'],
        ['DF',txt('最終ライン','うしろの まもり'),'最後尾からパスをつなぐ','うしろから パス！','中盤の左右を見て出す','みぎと ひだりを みよう','ゴールまでの道を塞ぐ','ゴールへの みちを ふさごう'],
        ...[txt('左','ひだり'),txt('右','みぎ')].map(side=>['MF',txt('中盤の','つなぎの ')+side,'攻守のつなぎ役','せめと まもりを つなごう',
          '前の味方を追い越す','なかまを おいこそう','ボールとゴールの間に戻る','ボールの うしろへ']),
        ['FW',txt('センターフォワード','まんなかの せめ'),'最前線でパスを受ける','まえで パスを もらおう',
          'マークを外してシュート','あいてを かわして シュート','前からパスの道を切る','パスの みちを ふさごう']
      ];
      const row=lines[slot];[code,title]=row;
      job=row[2+Number(kid)];on=row[4+Number(kid)];off=row[6+Number(kid)];
    }
    return '<div class="sp-role"><div class="sp-role-title"><h3><b>'+code+'</b>'+title+'</h3>'+
      '<button class="sp-about" type="button" aria-expanded="false" aria-controls="sp-notes">'+
      '<span>'+txt('役割を見る','しごと')+'</span><span>'+txt('戻る','もどる')+'</span>'+
      icon('m9 5 7 7-7 7',14)+'</button></div><p>'+job+'</p>'+
      diagram(slot,eleven)+'<dl id="sp-notes"><dt>'+txt('攻撃','せめ')+'</dt><dd>'+on+'</dd>'+
      '<dt>'+txt('守備','まもり')+'</dt><dd>'+off+'</dd></dl></div>';
  }
  function open(info,{slot,kid,eleven,team}){
    const Q=window.Squad,R=window.MatchRoles,active=team[slot],pos=active.pos;
    const names=team.map(p=>p.num),choices=Q.list.filter(p=>p.pos===pos);
    const txt=(a,b)=>kid?b:a,label=p=>kid?p.kana:p.name;
    const surname=p=>label(p).split(' ').map(w=>'<span>'+w+'</span>').join(' ');
    const tag=p=>p.num+txt('番','ばん')+' '+label(p);
    const action=p=>{
      const i=names.indexOf(p.num);
      return p===active||i===slot?txt('選択中','いま'):i<0?txt('交代','こうたい'):
        (eleven?R.code(i)+' ':'')+txt('入替','いれかえ');
    };
    const row=p=>{
      const i=names.indexOf(p.num),here=i===slot;
      return '<button type="button" data-pick="'+p.num+'" aria-pressed="'+here+
        '" aria-label="'+tag(p)+'　'+action(p)+'"><span class="sp-crop">'+preview(p,true)+'</span>'+
        '<b>'+p.num+'</b><span class="sp-label">'+surname(p)+'</span><small>'+action(p)+
        (here?tick:i>=0?swap:icon('m9 5 7 7-7 7'))+'</small></button>';
    };
    info.innerHTML='<section class="squad-stage"><header>'+
      '<h2 id="info-title">'+txt('選手を選ぶ','せんしゅを えらぶ')+'</h2>'+
      '<span>'+txt(eleven?'11対11':'5対5',eleven?'11たい11':'5たい5')+'</span>'+
      '<button class="ctl" type="button" data-close aria-label="'+txt('変更せずに閉じる','とじる')+'">'+
      icon('m6 6 12 12M18 6 6 18',22)+'</button></header>'+
      '<div class="sp-profile"><div class="sp-poster"><div class="sp-sky">'+window.HomeArt.ground().replaceAll('id="pn-','id="sp-').replaceAll('#pn-','#sp-')+'</div>'+
      '<div class="sp-portrait"></div></div>'+duties(slot,eleven,kid)+
      '<p class="sp-footnote">'+txt('イラストはゲーム用のアバターです。','ゲームの キャラクターだよ。')+'</p></div>'+
      '<div class="sp-options"><div class="sp-list-head"><strong>'+pos+'</strong><span>'+
      txt('選ぶとすぐに交代','えらぶと すぐに こうたい')+'</span></div>'+
      '<div class="five-roster" role="group" aria-label="'+txt('交代する選手','こうたいする せんしゅ')+'">'+
      [active,...choices.filter(p=>p.num!==active.num)].map(row).join('')+'</div>'+
      '<p>'+txt(eleven?'練習の11人にも反映します。':'5対5のメンバーだけが変わります。',
       eleven?'れんしゅうの なかまも かわるよ。':'5たい5の なかまを かえるよ。')+'</p></div></section>';
    const poster=info.querySelector('.sp-portrait'),list=info.querySelector('.five-roster');
    let shown;
    function show(p){
      if(p===shown)return;
      shown=p;
      const long=label(p).length>=8;
      poster.innerHTML='<div class="sp-copy"><small>'+txt(p.num===active.num?'先発':'交代候補',
        p.num===active.num?'いまの せんしゅ':'えらんでいるよ')+'</small>'+
        '<div><b>'+p.num+'</b> <i>'+p.pos+'</i></div><strong'+(long?' class="long"':'')+'>'+
        surname(p)+'</strong>'+
        (kid||p.name===p.kana?'':'<p>'+p.kana+'</p>')+'</div>'+preview(p);
    }
    function inspect(e){
      const button=e.target.closest('[data-pick]');
      if(button)show(Q.byNum.get(+button.dataset.pick));
    }
    const more=info.querySelector('.sp-about');
    more.onclick=()=>{
      const opened=info.querySelector('.sp-profile').classList.toggle('sp-read');
      more.setAttribute('aria-expanded',String(opened));
    };
    list.addEventListener('focusin',inspect);
    list.addEventListener('pointerdown',inspect);
    list.addEventListener('pointerover',e=>{if(e.pointerType==='mouse')inspect(e)});
    list.addEventListener('pointerleave',()=>{
      const n=document.activeElement?.dataset?.pick;show(Q.byNum.get(+n)||active);
    });
    show(active);
    info.showModal();info.scrollTop=0;
    list.firstElementChild.focus({preventScroll:true});
  }
  return {open,preview};
})();
