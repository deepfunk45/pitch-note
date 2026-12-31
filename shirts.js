// A fictional 4-3-3. A number stays with the player even when roles change.
window.Shirts=(()=>{
  const spots=[
    [1,10,50,'GK','ゴールキーパー','ゴールを守る。味方へのパスで攻撃を始めることもある。','キーパー','ゴールを まもるよ。'],
    [3,30,14,'SB','左サイドバック','左の端を守り、攻めるときは前へ走って味方を助ける。','ひだりの まもり','ひだりの はしを まもるよ。'],
    [5,26,38,'CB','センターバック','守備の中央で、ゴール前に入ってくるボールをはね返す。','まんなかの まもり','ゴールの まえで ボールを とめるよ。'],
    [4,26,62,'CB','センターバック','守備の中央で相手を止める。奪ったら中盤につなぐ。','まんなかの まもり','ボールを とって なかまに わたすよ。'],
    [2,30,86,'SB','右サイドバック','右の端を守り、味方を追い越してパスを受けることもある。','みぎの まもり','みぎの はしを まもるよ。'],
    [6,46,50,'MF','中盤の底','守備の前に立って中央を守る。攻撃では後ろからパスを受ける。','うしろの つなぎやく','うしろから パスを もらって つなぐよ。'],
    [8,58,26,'MF','中盤の左','味方がパスを出せる位置に動き、前線へボールを運ぶ。','ひだりの つなぎやく','パスを もらって まえへ はこぶよ。'],
    [10,58,74,'MF','中盤の右','前線の味方へ決定的なパスを狙う。10番が必ず司令塔とは限らない。','みぎの つなぎやく','まえの なかまに パスを だすよ。'],
    [11,78,14,'WG','左ウイング','前線の左端でパスを受け、縦に突破したり中央へ切り込んだりする。','ひだりの せめ','ひだりから ゴールに むかうよ。'],
    [9,85,50,'CF','センターフォワード','前線の中央でパスに合わせて得点を狙う。伝統的な9番のイメージ。','まんなかの せめ','ゴールの まえで シュート！'],
    [7,78,86,'WG','右ウイング','前線の右端に広がる。相手を抜いてゴール前にパスを送る。','みぎの せめ','みぎから ゴールの まえへ パス！']
  ];
  const uniform='<svg viewBox="0 0 48 44" aria-hidden="true"><path d="M16 3Q24 9 32 3L41 7 47 18 39 23 36 19V41H12V19L9 23 1 18 7 7Z" fill="currentColor" stroke="#fff" stroke-width="2" stroke-linejoin="round"/><path fill="#fff" d="M15 4Q24 8 33 4Q24 17 15 4ZM13 36H35V40H13Z"/><path fill="#ff4054" d="M13 36H35V38H13ZM3 16 5 13 12 17 10 20ZM45 16 43 13 36 17 38 20Z"/></svg>';
  const grass='<svg viewBox="0 0 500 320" preserveAspectRatio="none" aria-hidden="true"><g stroke="#ffffff96" fill="none" stroke-width="2"><path d="M19 10H481V310H19ZM250 10V310M19 72H92V248H19M481 72H408V248H481M19 122H48V198H19M481 122H452V198H481M19 133H5V187H19M481 133H495V187H481"/><circle cx="250" cy="160" r="44"/><circle cx="250" cy="160" r="3" fill="#fff"/><path d="M92 124Q132 160 92 196M408 124Q368 160 408 196"/></g></svg>';
  function open(dialog,kid){
    if(dialog.open)return;
    const say=(adult,child)=>kid?child:adult;
    let selected=9,swapped=false;
    dialog.innerHTML='<section class="shirt-guide">'+
      '<div class="row sides"><h2 id="info-title">'+say('背番号とポジション','せばんごう')+'</h2>'+
      '<button type="button" class="ctl" aria-label="とじる" data-dismiss><svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m5 5 14 14M5 19 19 5"/></svg></button></div>'+
      '<div class="shirt-caption">'+say('マリノスを例にした架空の配置','れんしゅうの ならびかた')+'<strong>4-3-3</strong></div>'+
      '<div class="shirt-board"><div class="shirt-instruction">'+say('番号をタップ','ばんごうを おそう')+'<span>'+say('攻撃方向','せめる')+' →</span></div>'+
      '<div class="shirt-field" role="group" aria-label="'+say('背番号を選ぶ','ばんごうを えらぶ')+'">'+grass+
      spots.map(([n])=>'<button type="button" data-number="'+n+'">'+uniform+'<b>'+n+'</b></button>').join('')+'</div></div>'+
      '<div class="shirt-role" aria-live="polite" aria-atomic="true"></div>'+
      '<button class="shirt-swap" type="button"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7H21L16 2M21 17H3L8 22"/></svg>'+say('9番と7番を入れ替える','9ばんと 7ばんを いれかえる')+'</button>'+
      '<p class="shirt-note">'+say('背番号は選手を見分ける目印。役割は立つ場所や動きで見よう。','おなじ ばんごうでも やることは かわるよ。')+'</p></section>';
    const guide=dialog.querySelector('.shirt-guide');
    const swap=guide.querySelector('.shirt-swap');
    function show(){
      for(const button of guide.querySelectorAll('[data-number]')){
        const n=+button.dataset.number;
        const changed=swapped&&(n===7||n===9);
        const [,x,y,code,role,description,simple,tip]=spots.find(row=>row[0]===(changed?16-n:n));
        const label=n+say('番','ばん')+'　'+say(role,simple);
        button.style.left=x+'%';button.style.top=y+'%';
        button.setAttribute('aria-label',label);
        button.setAttribute('aria-pressed',String(n===selected));
        if(n===selected){
          let words=say(description,tip);
          if(changed)words=n===9?say('同じ9番が右端から攻める。今の役割はウイング。','9ばんが みぎから せめるよ！'):
            say('7番が中央に移り、ゴール前で得点を狙う役割になった。','7ばんが まんなかで シュート！');
          guide.querySelector('.shirt-role').innerHTML='<strong>'+(kid?'':'<b>'+code+'</b>')+label+'</strong><p>'+words+'</p>';
        }
      }
    }
    guide.querySelector('[data-dismiss]').onclick=()=>dialog.close();
    for(const button of guide.querySelectorAll('[data-number]')){
      button.onclick=()=>{selected=+button.dataset.number;show()};
    }
    swap.onclick=()=>{swapped=!swapped;selected=9;show()};
    show();dialog.showModal();
  }
  return {open};
})();
