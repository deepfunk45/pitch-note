// Top team only. 2026/27, checked 2026-12-31 at https://www.f-marinos.com/player
// Number and registration are facts. Slots and starting XI belong to this practice board.
window.Squad=(()=>{
  'use strict';
  const list=[
    [1,'GK','朴 一圭','パク'],[20,'GK','坪井 湧也','つぼい'],[21,'GK','飯倉 大樹','いいくら'],
    [36,'GK','ルベン ブランコ','ブランコ'],
    [13,'DF','井上 太聖','いのうえ'],[15,'DF','渡邊 泰基','わたなべ'],
    [17,'DF','ジェイソン キニョーネス','キニョーネス'],[22,'DF','角田 涼太朗','つのだ'],
    [27,'DF','松原 健','まつばら'],[33,'DF','諏訪間 幸成','すわま'],[35,'DF','関富 貫太','せきとみ'],
    [44,'DF','トーマス デン','デン'],
    [8,'MF','喜田 拓也','きだ'],[14,'MF','知念 慶','ちねん'],[25,'MF','鈴木 冬一','すずき'],
    [28,'MF','山根 陸','やまね'],[32,'MF','田中 雄大','たなか'],[34,'MF','木村 卓斗','きむら'],
    [40,'MF','天野 純','あまの'],[47,'MF','三井寺 眞','みいでら'],
    [7,'FW','遠野 大弥','とおの'],[9,'FW','谷村 海那','たにむら'],
    [11,'FW','ジョルディ クルークス','クルークス'],[18,'FW','オナイウ 情滋','オナイウ'],
    [19,'FW','テヴィス','テヴィス'],[23,'FW','宮市 亮','みやいち'],[24,'FW','近藤 友喜','こんどう'],
    [26,'FW','ディーン デイビッド','デイビッド'],[30,'FW','ユーリ アラウージョ','アラウージョ'],
    [43,'FW','二田 理央','にった']
  ].map(([num,pos,name,kana])=>({num,pos,name,kana,short:/^[ァ-ヶー ]+$/.test(name)?kana:name.split(' ')[0]}));
  const byNum=new Map(list.map(p=>[p.num,p]));
  const slots=[
    ['gk',1,10,50,'ゴールキーパー','キーパー',8],
    ['lb',35,30,14,'左サイドバック','ひだりの まもり',8],
    ['lcb',22,26,38,'センターバック','まんなかの まもり',8],
    ['rcb',17,26,62,'センターバック','まんなかの まもり',8],
    ['rb',27,30,86,'右サイドバック','みぎの まもり',8],
    ['dm',8,46,50,'中盤の底','うしろの つなぎやく',2],
    ['lm',40,58,26,'中盤の左','ひだりの つなぎやく',3],
    ['rm',28,58,74,'中盤の右','みぎの つなぎやく',1],
    ['lw',23,78,14,'左ウイング','ひだりの せめ',0],
    ['cf',9,85,50,'センターフォワード','まんなかの せめ',0],
    ['rw',11,78,86,'右ウイング','みぎの せめ',0]
  ].map(([id,num,x,y,role,krole,drill])=>({id,num,x,y,role,krole,drill,pos:byNum.get(num).pos}));
  const slot=id=>slots.find(s=>s.id===id);
  const key=kid=>'pitch-note:xi:26-27:'+(kid?'kid':'adult');
  const memory=new Map();
  function read(kid){
    let raw=memory.get(key(kid));
    if(!raw)try{raw=JSON.parse(localStorage.getItem(key(kid)))}catch{}
    const numbers=raw?.numbers;
    const valid=Array.isArray(numbers)&&numbers.length===11&&new Set(numbers).size===11&&
      slots.every((s,i)=>byNum.get(numbers[i])?.pos===s.pos);
    return {numbers:valid?numbers:slots.map(s=>s.num),focus:valid&&slot(raw.focus)?raw.focus:'cf'};
  }
  function store(kid,data){
    try{localStorage.setItem(key(kid),JSON.stringify(data));memory.delete(key(kid))}
    catch{memory.set(key(kid),data)}
  }
  function lineup(kid){
    const {numbers}=read(kid);
    return Object.fromEntries(slots.map((s,i)=>[s.id,byNum.get(numbers[i])]));
  }
  function select(kid,id,num){
    const i=slots.findIndex(s=>s.id===id);
    if(i<0||byNum.get(num)?.pos!==slots[i].pos)return false;
    const data=read(kid),n=data.numbers,j=n.indexOf(num);
    if(j>=0)n[j]=n[i];
    n[i]=num;data.focus=id;
    store(kid,data);return true;
  }
  function focus(kid,id){
    if(slot(id))store(kid,{...read(kid),focus:id});
  }
  const preferred=kid=>read(kid).focus;
  // Use tactical slots, not a player's number, when deciding where a pass goes.
  function roles(s){
    const favorite=preferred(s.kid);
    const left=s.flip?'rw':'lw',right=s.flip?'lw':'rw';
    const pick=(pos,fallback)=>slot(favorite).pos===pos?favorite:fallback;
    const fw=pick('FW','cf'),mid=pick('MF','lm');
    const assignments=[
      [fw],[pick('MF','rm'),fw],[pick('MF','dm'),left,right],[mid,fw],
      [left,right,'dm'],[mid,left,'cf'],['dm',mid==='dm'?'lm':mid,fw],[mid,fw],
      ['gk',pick('DF','lcb')]
    ];
    return assignments[s.type];
  }
  // A recap may be opened after substitutions. Accept only distinct players in
  // the right registrations, even for a hand-edited link or an old saved set.
  function assign(s,code){
    const eleven=lineup(s.kid);
    const ids=roles(s);
    const goalie=s.type===8&&typeof code==='string'&&/^g(?:[0-9]{1,2})?$/.test(code);
    if(goalie)ids.pop();
    const nums=typeof code==='string'&&/^g?\d{1,2}(?:-\d{1,2}){0,2}$/.test(code)
      ?code.replace(/^g/,'').split('-').map(Number):[];
    const valid=nums.length===ids.length&&new Set(nums).size===ids.length&&
      ids.every((id,i)=>byNum.get(nums[i])?.pos===slot(id).pos);
    if(goalie)window.Goalkeeping.setup(s);
    s.blues.forEach((p,i)=>{
      const member=valid?byNum.get(nums[i]):eleven[ids[i]];
      p.member=member;p.num=member.num;
      p.slot=slots.find(d=>eleven[d.id]===member)?.id||ids[i];
    });
    s.teamCode=(goalie?'g':'')+s.blues.map(p=>p.num).join('-');
  }
  const tag=(player,kid)=>player.num+' '+(kid?player.kana:player.short);
  return {list,slots,slot,byNum,key,lineup,select,preferred,focus,assign,tag};
})();
