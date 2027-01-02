// Share the referee's actual decisions between the live picture, interval and
// match report. An advantage is never announced as a card before the stoppage.
window.Bookings=(()=>{
  'use strict';
  const sides=['マリノス','ベイシティ'];
  const reason={
    reckless:['無謀なタックル','むりな タックル'],
    persistent:['繰り返しの反則','ファウルを くりかえした'],
    serious:['危険なプレー','あぶない プレー'],
    dogso:['決定機の妨害','ゴールの チャンスを とめた']
  };
  const names={
    yellow:['警告','きいろ'],secondYellow:['警告2枚で退場','きいろ 2まいで たいじょう'],red:['一発退場','あかで たいじょう']
  };
  const mark=kind=>'<i class="ref-sign '+kind+'" aria-hidden="true"></i>';
  const code=({team,num},kid)=>sides[team]+' '+num+(kid?'ばん':'番');
  const label=(c,kid)=>names[c.kind][+kid];
  const detail=(c,kid)=>reason[c.reason][+kid];
  function time(c){
    const t=Math.floor(c.clock+1e-6);
    return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')+(c.added?' +'+c.added:'');
  }
  function list(s,kid){
    if(!s.cards?.length)return '';
    const row=c=>'<li>'+mark(c.kind)+'<span><b>'+code(c,kid)+'</b><small>'+label(c,kid)+'　'+detail(c,kid)+
      '</small></span><time>'+(c.half===1?(kid?'まえ':'前半'):(kid?'あと':'後半'))+' '+time(c)+'</time></li>';
    return '<ol class="ref-list" aria-label="カード">'+s.cards.map(row).join('')+'</ol>';
  }
  function totals(s,kid){
    const n=s.teams.map(t=>t.length);
    return '<div class="ref-total">'+(kid?'いまの にんずう':'ピッチ上の人数')+
      '<strong>'+n[0]+(kid?' たい ':' 対 ')+n[1]+'</strong></div>';
  }
  function abandoned(s,kid){
    const club=sides[s.abandoned.team];
    return kid?club+'が 7にん より すくないので、しあいは ここまで。きろくに のこらないよ。':
      club+'が7人未満になったため中止しました。勝敗や戦績には含まれません。';
  }
  function mount(root,s,kid){
    const note=root.querySelector('.ref-call');
    const badges=root.querySelectorAll('.five-score>span');
    const shirt=root.querySelector('.five-strip strong');
    let count=0,display=0,remaining=0,caution=false;
    function totalsChanged(){
      badges.forEach((el,i)=>{
        const n=s.stats[i].reds;
        if(!n)return;
        el.dataset.dismissed=String(n);
        el.setAttribute('aria-label',sides[i]+' '+(kid?'たいじょう '+n+'にん':'退場'+n+'人'));
      });
    }
    return dt=>{
      if(!s.cards.length)return;
      if(count!==s.cards.length){count=s.cards.length;totalsChanged()}
      const booked=!!s.user?.yellows;
      if(caution!==booked){
        caution=booked;
        shirt.classList.toggle('ref-booked',caution);
        if(caution)shirt.setAttribute('title',kid?'きいろ 1まい':'警告1枚');
        else shirt.removeAttribute('title');
      }
      if(s.phase==='half'||s.phase==='end'){
        // Both screens carry the full log. Don't replay an old booking at kickoff.
        note.hidden=true;display=count;remaining=0;return;
      }
      if(s.phase==='goal'){note.hidden=true;return}
      if(remaining>0)remaining-=dt;
      if(remaining<=0){
        if(display>=count){if(!note.hidden)note.hidden=true;return}
        const card=s.cards[display++];
        note.innerHTML='<div>'+mark(card.kind)+'<span><b>'+code(card,kid)+'　'+label(card,kid)+
          '</b><small>'+detail(card,kid)+'</small></span></div>';
        remaining=2.65;
      }
      if(note.hidden)note.hidden=false;
    };
  }
  return {mount,list,totals,abandoned};
})();
