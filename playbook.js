window.Playbook=(()=>{
  // Label, mission and feedback in both reading levels, plus the lesson to revisit.
  const drills=[
    {
      title:['GKとの1対1','ゴールを ねらえ！'],
      goal:['キーパーを見て、空いた隅を狙おう。','ゴールの あいた ほうを ねらおう！'],
      tip:['GKが寄った側の反対に、シュートの道ができた。','キーパーの はんたいが あいていたね。'],
      lesson:['intro/1','kids/1']
    },{
      title:['2対1を突破','2たい1'],
      goal:['パスかドリブルで相手をかわして決めよう。','パス？ はこぶ？ あきを みよう！'],
      tip:['守る人は1人。相手が寄らなかった側がチャンス。','あいてが いない ほうへ すすめたね。'],
      lesson:['intro/5','kids/6']
    },{
      title:['パスコースを探せ','パスの みち'],
      goal:['空いている味方にパスしてゴール。','とおる みちを さがして パス！'],
      tip:['相手の横を通すと、味方が前を向いて受けられる。','ボールの みちに あいてが いなかったね。'],
      lesson:['intro/6','kids/3']
    },{
      title:['ワンツー','パスを かえそう'],
      goal:['パスを出して、元の選手に返してゴール。','パス → もとの こに パス → ゴール！'],
      tip:['パスの後に走り、違う場所でもう一度受けた。','パスした あとに はしると、また もらえるね。'],
      lesson:['advanced/8','kids/5']
    },{
      title:['サイドチェンジ','はんたいへ パス'],
      goal:['反対サイドの味方へつないでゴール。','はんたいの はしへ パスして ゴール！'],
      tip:['相手が片側に集まった瞬間、逆側は広く使える。','あいてが あつまったら はんたいを みよう。'],
      lesson:['intro/10','kids/11']
    },{
      title:['カウンター','いっきに せめよう'],
      goal:['前へつないで5秒以内に決めよう。','まえに すすんで 8びょうで ゴール！'],
      tip:['奪ってすぐ前を向くと、追いつかれる前に攻められる。','はやく まえを みたから まにあったね！'],
      lesson:['intro/9','kids/10']
    },{
      title:['3人目の動き','3にんで つなごう'],
      goal:['3人で順にパスをつないでゴール。','ちがう こへ 2かい パスして ゴール！'],
      tip:['直接通らない場所にも、もう1人を経由すると届く。','ひとり はさむと パスが とおるね。'],
      lesson:['advanced/8','kids/7']
    },{
      title:['オフサイドの境界','せんを みて はしろう'],
      goal:['黄色い線の手前でパスを呼び、抜け出して決めよう。','きいろの せんの てまえで「よぶ」！'],
      tip:['蹴る瞬間に線上か手前なら、その後に追い越して受けてもOK。','ボールが でてから せんの さきへ！'],
      lesson:['intro/3',null]
    },{
      title:['ゴールを守れ','ボールを とろう'],
      goal:['まず「対応」。ボールが離れたら「プレス」！','「ふさぐ」から「よせる」に かえよう！'],
      tip:['ゴールと相手の間に入ると、前進を止めやすい。','ゴールの まえに はいって とめたね！'],
      lesson:['intro/7','kids/9']
    }
  ];
  const reasons={
    post:['ポストに当たった。少し内側を狙おう。','ポストに あたった！ もうすこし なかを ねらおう。'],
    wide:['枠の外。白いポストの間を狙おう。','しろい はしらの あいだを ねらおう。'],
    offside:['蹴る瞬間に線の先にいたよ。線の手前でパスを呼ぼう。','せんを こえる まえに よぼう！'],
    tackle:['相手に近づきすぎた。相手の横か、空いた味方を見よう。','ちかづきすぎたよ。よこに よけよう。'],
    block:['相手がシュートコースにいた。少し横へずれてみよう。','まえに あいてが いたよ。よこへ ずれよう。'],
    cut:['パスの途中に相手がいた。横に動いて角度を変えよう。','あいだに あいてが いるよ。よこへ うごこう。'],
    save:['キーパーの届くコースだった。横にずれて、空いた隅を狙おう。','よこに うごいて あいた すみを ねらおう。'],
    lost:['まず「対応」で進路をふさぎ、相手のタッチが大きくなったら「プレス」。','「ふさぐ」で まって ボールが はなれたら「よせる」！'],
    late:['守備が戻ってきた。最初のパスで一気に前進しよう。','もっと はやく まえに パスしてみよう。']
  };
  // Every lesson has a practical follow-up. The practice drill name remains explicit.
  const byLesson={
    intro:[0,2,7,2,1,2,8,8,5,4,6,2],
    advanced:[2,7,2,6,8,1,1,6,4,8,5,2],
    kids:[0,8,2,1,3,1,4,8,8,5,4,1],
    tactics:[2,1,2,3,4,1,6,7,8,8,8,5]
  };
  function lessonFor(course,id,last) {
    if(course==='tactics'&&byLesson.tactics[last]===id)return 'tactics/'+(last+1);
    if(course==='tactics')return 'tactics/'+[8,2,3,4,5,12,7,8,10][id];
    return drills[id].lesson[+window.practice.isKid(course)];
  }
  const matchURL='https://www.jleague.jp/match/acle/2025/031103/live-commentary/';
  const examples={
    'intro/4':['2025.3.11　上海海港戦・2分','植中朝日が左の空いた場所へパス。走り込んだ遠野大弥が決めた。',matchURL],
    'intro/7':['2025.11.9　京都戦・72分','相手陣内でパスをカット。谷村海那の折り返しに天野純が合わせ、GKが弾いたボールを自ら押し込んだ。','https://www.jleague.jp/match/j1/2025/110916/review/'],
    'intro/9':['2025.3.11　上海海港戦・29分','ジャン クルードが自陣からドリブル。スルーパスに反応したアンデルソン ロペスが決めた。',matchURL],
    'intro/10':['2025.3.11　上海海港戦・44分','左のジャン クルードから中央のアンデルソン ロペスを経て右へ。フリーのヤン マテウスが得点した。',matchURL],
    'advanced/8':['2024.6.19　広島戦・27分','ヤン マテウスは天野純に預け、返してもらって得点。パスを出した本人が受ける「ワンツー」と、別の味方が受ける「3人目」を比べよう。','https://www.f-marinos.com/matches/20240619/report']
  };
  const key=kid=>'pitch-note:play:1:'+(kid?'kid':'adult');
  const num=x=>Number.isSafeInteger(x)&&x>0 ? x:0;
  function read(kid){
    let data;
    try{data=JSON.parse(localStorage.getItem(key(kid)))}catch{}
    const loadScore=old=>{
      return {wins:num(old?.wins),best:num(old?.best),miss:num(old?.miss),due:num(old?.due),stage:Math.min(3,num(old?.stage))};
    };
    const scores=drills.map((_,i)=>loadScore(data?.scores?.[i]));
    return {scores,keeper:loadScore(data?.keeper),sound:data?.sound===true,total:num(data?.total),streak:num(data?.streak),best:num(data?.best)};
  }
  function save(kid,record){
    try{localStorage.setItem(key(kid),JSON.stringify(record));return true}catch{return false}
  }
  function mark(rec,s,day){
    const row=s.keeperMode?rec.keeper:rec.scores[s.type];
    if(s.end.win){
      row.wins++;rec.total++;rec.streak++;
      rec.best=Math.max(rec.best,rec.streak);
      row.best=Math.min(row.best||Infinity,Math.round(s.clock*100));
      if(row.miss || !row.due || day>=row.due){
        if(row.due && day>=row.due && !row.miss)row.stage=Math.min(3,row.stage+1);
        row.due=day+[1,3,7,14][row.stage];
      }
      row.miss=0;
    } else {
      rec.streak=0;row.stage=0;row.miss++;row.due=day+1;
    }
  }
  const stars=r=>Math.min(r.wins,3);
  // Vary difficulty without locking any drill. Prefer overdue practice and earlier misses.
  function pick(rec,kid,day,history,random=Math.random){
    if(!history.length&&rec.scores.every(x=>!x.wins&&!x.miss))return kid?0:1;
    let chosen=-1,best=-Infinity;
    rec.scores.forEach((r,i)=>{
      if(history.slice(-2).includes(i))return;
      const priority= (r.miss?4:0) + (r.due && r.due<=day ? 5:0) + (3-stars(r))*.8
        + (kid&&rec.total<4&&[0,1,2,8].includes(i)?2:0)
        - (history.includes(i)?3:0) + random()*3;
      if(priority>best){best=priority;chosen=i}
    });
    return chosen;
  }
  return {drills,reasons,examples,byLesson,lessonFor,key,read,save,mark,pick,stars};
})();
