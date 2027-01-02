// A practice XI. Registration positions come from the club, role descriptions
// describe this 4-3-3, not a claim about a player's usual match assignment.
window.Shirts=(()=>{
  'use strict';
  const tips={
    gk:['シュートを止め、味方につなぐ。','シュートを とめよう！'],
    lb:['左を守り、味方の攻撃を助ける。','ひだりを まもろう。'],
    lcb:['ゴールの前で相手を止める。','ゴールの まえで とめよう。'],
    rcb:['中央を守り、奪ったら味方へ。','とったら なかまに パス！'],
    rb:['右を守り、味方の攻撃を助ける。','みぎを まもろう。'],
    dm:['守備の前でボールを受けてつなぐ。','うしろから パスを つなごう。'],
    lm:['パスを受けて前へ運ぶ。','もらったら まえに はこぼう。'],
    rm:['ゴールに近い味方へパスを狙う。','まえの なかまに パス！'],
    lw:['左から相手のゴールへ向かう。','ひだりから せめよう！'],
    cf:['ゴール前で味方のパスに合わせる。','ゴールの まえで シュート！'],
    rw:['右からゴール前へパスを送る。','みぎから パスを おくろう。']
  };
  const uniform=`<svg viewBox="0 0 60 54" aria-hidden="true">
    <path d="M20 3Q30 9 40 3L51 7 59 20 48 27 45 23 46 51Q30 53 14 51L15 23 12 27 1 20 9 7Z" fill="currentColor" stroke="#e7faff" stroke-width="1.4" stroke-linejoin="round"/>
    <path fill="#001354" opacity=".24" d="M14 13L17 27 20 38 16 49H43L33 47 46 40 46 51H14L15 23 10 24ZM43 12L50 16 45 23 42 39Z"/>
    <path fill="#85efff" opacity=".44" d="M9 8L20 4 25 11 15 8 4 18ZM42 4L50 8 57 19 47 10 37 8ZM16 26L18 44 24 42 17 47Z"/>
    <path fill="#ff334e" d="M18 4Q30 10 42 4L39 8Q30 15 21 8ZM3 16L14 23 12 26 1 19ZM46 23L57 16 59 19 48 26Z"/>
    <path fill="#fff" d="M19 3Q30 8 41 3L39 6Q30 11 21 6ZM2 18L13 25 12 27 1 20ZM47 25L58 18 59 20 48 27ZM15 48Q30 50 45 48V50Q30 52 15 50Z"/>
  </svg>`;
  const grass='<svg viewBox="0 0 500 320" preserveAspectRatio="none" aria-hidden="true"><g stroke="#ffffff96" fill="none" stroke-width="2"><path d="M19 10H481V310H19ZM250 10V310M19 72H92V248H19M481 72H408V248H481M19 122H48V198H19M481 122H452V198H481M19 133H5V187H19M481 133H495V187H481"/><circle cx="250" cy="160" r="44"/><circle cx="250" cy="160" r="3" fill="#fff"/><path d="M92 124Q132 160 92 196M408 124Q368 160 408 196"/></g></svg>';
  const swap='<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7H21L16 2M21 17H3L8 22"/></svg>';
  const play='<svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M3 1v14l12-7Z"/></svg>';
  function open(dialog,kid=false,onchange,initialSlot,studyOnly=false,course=kid?'kids':'intro'){
    if(dialog.open)return;
    const S=window.Squad;
    const say=(adult,child)=>kid?child:adult;
    const slotById=S.slot;
    const positions={GK:'gk',DF:'lcb',MF:'dm',FW:'cf'};
    const labels={GK:'キーパー',DF:'まもる',MF:'つなぐ',FW:'せめる'};
    const title=p=>kid?p.kana:p.name;
    const tag=p=>p.num+say('番','ばん')+' '+title(p);
    let slot=slotById(initialSlot)||slotById(S.preferred(kid))||slotById('cf');
    dialog.innerHTML=`<section class="shirt-guide">
      <div class="shirt-head">
        <h2 id="info-title">${say('マリノスの選手','マリノスの せんしゅ')}</h2>
        <span>2026/27</span>
        <button type="button" class="ctl" aria-label="とじる" data-dismiss><svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m5 5 14 14M5 19 19 5"/></svg></button>
      </div>
      <div class="shirt-board">
        <div class="shirt-instruction"><b>4-3-3</b> ${say('背番号を選択','ばんごうを おそう')}<span>${say('攻撃','せめる')} →</span></div>
        <div class="shirt-field" role="group" aria-label="${say('練習用のメンバー','れんしゅうの なかま')}">${grass}
          ${S.slots.map(s=>`<button type="button" data-slot="${s.id}" style="left:${s.x}%;top:${s.y}%">
            ${uniform}<b></b><span></span></button>`).join('')}
        </div>
      </div>
      <div class="shirt-detail" aria-live="polite" aria-atomic="true"></div>
      <div class="shirt-list">
        <div class="shirt-groups" role="group" aria-label="${say('登録ポジション','ポジション')}">
          ${Object.keys(positions).map(pos=>`<button type="button" data-group="${pos}">${say(pos,labels[pos])}</button>`).join('')}
        </div>
        <div class="shirt-options" role="group"></div>
      </div>
      <div class="shirt-actions"><button class="shirt-swap" type="button" aria-expanded="false"></button><a class="shirt-launch"></a></div>
      <div class="shirt-footer"><span>${say('登録はクラブ発表・配置は練習用','れんしゅうの ならびかた')}</span><a href="https://www.f-marinos.com/player" target="_blank" rel="noopener noreferrer">${say('公式選手一覧','せんしゅ いちらん')} ↗</a></div>
    </section>`;
    const guide=dialog.querySelector('.shirt-guide');
    const find=selector=>guide.querySelector(selector);
    const picker=find('.shirt-options'),toggle=find('.shirt-swap'),launch=find('.shirt-launch');
    if(studyOnly){
      guide.classList.add('study-shirts');
      toggle.closest('.shirt-actions').remove();
      guide.querySelector('.shirt-list').remove();
    }
    const changeView=expanded=>{
      guide.classList.toggle('shirt-picking',expanded);
      toggle.setAttribute('aria-expanded',String(expanded));
      toggle.innerHTML=expanded?say('配置に戻る','もどる'):swap+say('選手交代','こうたい');
    };
    function show(){
      const xi=S.lineup(kid),player=xi[slot.id];
      positions[slot.pos]=slot.id;
      for(const b of guide.querySelectorAll('[data-slot]')){
        const s=slotById(b.dataset.slot),p=xi[s.id];
        b.dataset.number=p.num;
        b.querySelector('b').textContent=p.num;
        b.querySelector('span').textContent=kid?p.kana:p.short;
        b.setAttribute('aria-label',tag(p)+' '+p.pos+' '+say(s.role,s.krole));
        b.setAttribute('aria-pressed',String(s===slot));
      }
      for(const b of guide.querySelectorAll('[data-group]')){
        b.setAttribute('aria-pressed',String(b.dataset.group===slot.pos));
      }
      find('.shirt-detail').innerHTML=`${window.PlayerPortrait?.render(player,{small:true})||''}<strong><b>${player.pos}</b>${tag(player)}</strong>
        <div><span>${say(slot.role,slot.krole)}</span>${tips[slot.id][+kid]}</div>`;
      if(studyOnly){
        find('.shirt-detail').innerHTML+='<p>'+say('番号は選手を見分ける印です。同じ番号でも、チームや作戦によって役割が変わります。','ばんごうは だれかを みわける しるし。おなじ ばんごうでも やくわりは かわるよ。')+'</p>';
        return;
      }
      const keeper=slot.pos==='GK';
      launch.href='#play/'+course+'/'+(keeper?'9/keeper':slot.drill+1);
      launch.innerHTML=play+(keeper?say('セーブに挑戦','とめよう！'):player.num+say('番でプレイ','ばんで あそぶ'));
      picker.setAttribute('aria-label',slot.pos+say('の交代候補','の なかま'));
      const starters=Object.values(xi).map(p=>p.num);
      picker.innerHTML=S.list.filter(p=>p.pos===slot.pos).map(p=>{
        const active=p.num===player.num;
        const other=!active&&starters.includes(p.num);
        const verb=active?say('選択中','いまの せんしゅ'):other?say('位置を交換','ばしょを かえる'):say('交代','こうたい');
        return `<button type="button" data-pick="${p.num}" aria-label="${tag(p)}　${verb}" aria-pressed="${active}">
          <b>${p.num}</b><span>${title(p)}</span>${active?'<i aria-hidden="true">✓</i>':other?swap:''}
        </button>`;
      }).join('');
      picker.scrollTop=0;
    }
    find('[data-dismiss]').onclick=()=>dialog.close();
    launch.onclick=()=>{
      S.focus(kid,slot.id);
      dialog.close();
      onchange?.();
    };
    toggle.onclick=()=>{
      const expanded=!guide.classList.contains('shirt-picking');
      changeView(expanded);
      if(expanded)picker.scrollTop=0;
      find(expanded?'[data-group][aria-pressed=true]':'[data-slot][aria-pressed=true]').focus({preventScroll:true});
    };
    guide.addEventListener('click',event=>{
      const b=event.target.closest('button');
      if(!b)return;
      if(b.dataset.slot||b.dataset.group){
        slot=slotById(b.dataset.slot||positions[b.dataset.group]);
        show();
      }else if(b.dataset.pick){
        const num=Number(b.dataset.pick);
        if(num!==S.lineup(kid)[slot.id].num&&S.select(kid,slot.id,num)){
          onchange?.();
        }
        changeView(false);
        show();
        find('[data-slot][aria-pressed=true]').focus({preventScroll:true});
      }
    });
    if(!studyOnly)changeView(false);
    show();
    dialog.showModal();
    dialog.scrollTop=0;
  }
  return {open,uniform};
})();
