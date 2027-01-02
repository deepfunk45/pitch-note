// A choice always names the destination, even when swapping two starters.
// A touch can inspect as many players as needed before confirming.
window.SquadPicker=(()=>{
  'use strict';
  const preview=(member,small=false)=>window.PlayerPortrait?.render(member,{small})||'';
  const icon=(d,size=19)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>';
  const swap=icon('M4 7h15l-4-4m5 14H5l4 4'),tick=icon('m4 12 5 5L20 6');
  const mini=[[12,50],[32,50],[55,25],[55,75],[83,50]];
  function diagram(slot,eleven,system){
    const points=eleven?(system?window.Formations.slots(system):window.Squad.slots):mini.map(([x,y])=>({x,y}));
    return '<svg class="sp-diagram" viewBox="0 0 158 116" aria-hidden="true">'+
      '<g fill="none" stroke="#8acafba3" stroke-width="1.35"><path d="M4 4H154V112H4ZM79 4V112M4 34H26V82H4M154 34H132V82H154"/>'+
      '<circle cx="79" cy="58" r="14"/></g>'+points.map((p,i)=>{
        const x=p.x*1.5+4,y=1.08*p.y+4;
        return '<circle cx="'+x+'" cy="'+y+'" r="'+(slot===i?6:3.6)+'" fill="'+
          (slot===i?'#6cffdd" stroke="#0c294e" stroke-width="2':'#add4ee')+'"/>';
      }).join('')+'</svg>';
  }
  function duties(slot,eleven,kid,system){
    const txt=(a,b)=>kid?b:a;
    const R=window.MatchRoles;
    let title,job,on,off,code;
    if(eleven){
      title=R.name(slot,kid,system);job=R.job(slot,kid,system);
      on=R.attack(slot,kid,system);off=R.defend(slot,kid,system);code=R.code(slot,system);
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
      diagram(slot,eleven,system)+'<dl id="sp-notes"><dt>'+txt('攻撃','せめ')+'</dt><dd>'+on+'</dd>'+
      '<dt>'+txt('守備','まもり')+'</dt><dd>'+off+'</dd></dl></div>';
  }
  function open(info,{slot,kid,eleven,team,onChoose,system=0}){
    const Q=window.Squad,R=window.MatchRoles,active=team[slot],pos=active.pos;
    const names=team.map(p=>p.num),choices=Q.list.filter(p=>p.pos===pos);
    const txt=(a,b)=>kid?b:a,label=p=>kid?p.kana:p.name;
    const surname=p=>label(p).split(' ').map(w=>'<span>'+w+'</span>').join(' ');
    const tag=p=>p.num+txt('番','ばん')+' '+label(p);
    const action=p=>{
      const i=names.indexOf(p.num);
      return p===active||i===slot?txt('選択中','いま'):i<0?txt('交代','こうたい'):
        (eleven?R.code(i,system)+' ':'')+txt('入替','いれかえ');
    };
    const row=p=>{
      const i=names.indexOf(p.num),here=i===slot;
      return '<button type="button" data-pick="'+p.num+'" aria-pressed="'+here+
        '" aria-label="'+tag(p)+'　'+action(p)+'"><span class="sp-crop">'+preview(p,true)+'</span>'+
        '<b>'+p.num+'</b><span class="sp-label">'+surname(p)+'</span><small>'+action(p)+
        (here?tick:i>=0?swap:icon('m9 5 7 7-7 7'))+'</small></button>';
    };
    const shared=txt(eleven?'練習の11人にも反映します':'5対5だけに反映します',
      eleven?'れんしゅうでも かわるよ':'5たい5だけ かわるよ');
    info.innerHTML='<section class="squad-stage"><header>'+
      '<h2 id="info-title">'+txt('選手を選ぶ','せんしゅを えらぶ')+'</h2>'+
      '<span>'+txt(eleven?'11対11':'5対5',eleven?'11たい11':'5たい5')+'</span>'+
      '<button class="ctl" type="button" data-close aria-label="'+txt('変更せずに閉じる','とじる')+'">'+
      icon('m6 6 12 12M18 6 6 18',22)+'</button></header>'+
      '<div class="sp-profile"><div class="sp-poster"><div class="sp-sky">'+window.HomeArt.ground().replaceAll('id="pn-','id="sp-').replaceAll('#pn-','#sp-')+'</div>'+
      '<div class="sp-portrait"></div></div>'+duties(slot,eleven,kid,system)+
      '<p class="sp-footnote">'+txt('イラストはゲーム用のアバターです。','ゲームの キャラクターだよ。')+'</p></div>'+
      '<div class="sp-options"><div class="sp-list-head"><strong>'+pos+'</strong><span>'+
      shared+'</span></div>'+
      '<div class="five-roster" role="group" aria-label="'+txt('交代する選手','こうたいする せんしゅ')+'">'+
      [active,...choices.filter(p=>p.num!==active.num)].map(row).join('')+'</div>'+
      '<div class="sp-change"><div class="sp-pair" role="status" aria-atomic="true"></div>'+
      '<button type="button" data-confirm disabled></button></div></div></section>';
    const poster=info.querySelector('.sp-portrait'),list=info.querySelector('.five-roster');
    const pair=info.querySelector('.sp-pair'),confirm=info.querySelector('[data-confirm]');
    const first=list.firstElementChild,compact=window.matchMedia('(max-width:740px), (max-height:500px), (pointer:coarse)');
    let shown,pending,directTouch;
    function commit(p){
      if(!info.open||!p)return;
      if(p.num===active.num)info.close();
      else onChoose(p.num);
    }
    const idCard=(p,caption)=>'<span><small>'+caption+'</small><strong><b>'+p.num+'</b> '+
      txt(p.short,p.kana)+'</strong></span>';
    function review(row){
      pending?.removeAttribute('data-preview');
      pending=row===first?null:row;
      pending?.setAttribute('data-preview','');
      const p=pending&&Q.byNum.get(+pending.dataset.pick);
      const other=p?names.indexOf(p.num):-1;
      const switching=other>=0;
      const verb=switching?txt('入れ替える','いれかえ'):txt('交代する','こうたい');
      const role=i=>eleven?R.code(i,system):i===2?txt('左','ひだり'):txt('右','みぎ');
      const source=switching?role(slot):txt('現在','いま');
      const dest=switching?role(other):txt('候補','つぎ');
      pair.innerHTML=p?idCard(active,source)+(switching?swap:icon('M3 12h18m-7-7 7 7-7 7'))+
        idCard(p,dest):'<span class="sp-hint">'+(compact.matches||directTouch?
          txt('候補をタップして比較','タップして くらべよう'):txt('候補をクリックして決定','クリックで けってい'))+'</span>';
      confirm.disabled=!p;
      confirm.textContent=p?verb:txt('決定','きめる');
      confirm.setAttribute('aria-label',p?tag(active)+' と '+tag(p)+' を'+verb:confirm.textContent);
      show(p||active);
    }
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
    const button=e=>e.target.closest('[data-pick]');
    const member=row=>Q.byNum.get(+row?.dataset.pick);
    info.querySelector('[data-close]').onclick=()=>info.close();
    confirm.onclick=()=>commit(member(pending));
    const more=info.querySelector('.sp-about');
    more.onclick=()=>{
      const opened=info.querySelector('.sp-profile').classList.toggle('sp-read');
      more.setAttribute('aria-expanded',String(opened));
    };
    // Do not preview on pointerdown. It might be the start of a scroll.
    // Some Safari versions deliver a MouseEvent for the subsequent tap.
    list.addEventListener('pointerdown',e=>{
      directTouch=e.pointerType==='touch'||e.pointerType==='pen'?button(e):null;
    });
    list.addEventListener('touchstart',e=>{directTouch=button(e)},{passive:true});
    list.addEventListener('pointercancel',()=>{directTouch=null});
    list.addEventListener('click',e=>{
      const row=button(e);
      if(!row)return;
      const touch=e.pointerType==='touch'||e.pointerType==='pen'||e.detail>0&&directTouch===row;
      // Keyboard, assistive activation and a pad's .click() have detail 0.
      if(touch||compact.matches&&e.detail>0)review(row);
      else commit(member(row));
      directTouch=null;
    });
    list.addEventListener('focusin',e=>{
      const row=button(e);
      if(!row||row===directTouch)return;
      if(pending&&row!==pending)review(row);
      else show(member(row));
    });
    // Opening or scrolling the dialog under a stationary mouse fires
    // pointerover. Leave the focused starter on the poster until the user
    // moves the mouse. Compact layouts compare candidates on tap or click.
    list.addEventListener('pointermove',e=>{
      if(compact.matches||pending||e.pointerType!=='mouse'||(!e.movementX&&!e.movementY))return;
      const row=button(e);
      if(row)show(member(row));
    });
    list.addEventListener('pointerleave',e=>{
      if(!pending&&e.pointerType==='mouse')show(member(document.activeElement)||active);
    });
    review(null);
    info.showModal();info.scrollTop=0;
    list.firstElementChild.focus({preventScroll:true});
  }
  return {open,preview};
})();
