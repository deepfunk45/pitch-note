// The intermission shares the chosen ground, club marks and live clock.
window.Interval=(()=>{
  'use strict';
  const clock=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
  function board(s,kid,title,light,badge){
    const half=s.phase==='half',txt=(a,b)=>kid?b:a;
    const left=Math.max(0,Math.ceil(s.half*s.seconds-s.clock-1e-6));
    const stage=s.half===1?txt('前半','ぜんはん'):txt('後半','こうはん');
    const shown=half?txt('前半終了','ぜんはん おわり'):
      stage+(s.lastPlay?' +'+clock(s.addedTime):' '+txt('残り ','のこり ')+clock(left));
    const art=window.Daylight?.artwork(s.eleven?light:0);
    const club=i=>'<span>'+badge(i)+(i?'ベイシティ':'マリノス')+'</span>';
    return '<div class="iv-head"><h2 id="five-status">'+title+'</h2><small>'+shown+'</small></div>'+
      '<div class="five-result iv-score"'+(art?' style=\'--stand:'+art+'\'':'')+'>'+
      club(0)+'<b>'+s.score[0]+' <i>–</i> '+s.score[1]+'</b>'+club(1)+'</div>';
  }
  function note(s,kid,tip){
    const txt=(a,b)=>kid?b:a;
    const a=s.stats[0],b=s.stats[1],passes=window.PassBook?.entries(s);
    const play=passes?.at(-1),pitch=window.PitchScale;
    const kicker=s.kickoffTaker===s.user&&s.kickoffTaker;
    let label=txt('次のプレー','つぎの プレー');
    if(kicker){
      const p=s.hint?.receiver;
      label=txt('キックオフ','キックオフ');
      tip=p?txt('点線の先にいる'+p.num+'番へ。パスのあと、右のゴールを目指そう。',p.num+'ばんに パス！ みぎの ゴールに すすもう。'):
        txt('近くの味方にパス。右のゴールを目指そう。','なかまに パス！ みぎへ すすもう。');
    }else if(b.shots>=a.shots+2||a.fouls){
      label=txt('守備のヒント','まもる コツ');
    }else if(!a.shots&&a.completed>2&&play&&!s.possession){
      const from=play.players[play.from].num,to=play.players[play.to].num;
      label=txt('直近のパス ','さいごの パス ')+from+' → '+to;
      const near=s.eleven&&s.owner===s.user&&pitch.goalDistance(s.ball)<=22;
      if(near)tip=txt('ゴールまで22m以内。相手の空いた側にシュートを打とう。','ゴールが ちかいよ。あいての いない ほうに シュート！');
      else if(play.goalward<0)tip=txt('後ろに戻したら逆サイドを見よう。相手が少ない側へ。','うしろに もどしたら はんたいの ほうを みよう。');
    }
    return '<aside class="iv-note">'+window.Match.icon('field',20)+'<div><strong>'+label+
      '</strong><p>'+tip+'</p></div></aside>';
  }
  function row([name,h,v,a,b]){
    const sum=a+b;
    const bar=value=>'<i aria-hidden="true"><u style="--part:'+(sum?100*value/sum:0)+'%"></u></i>';
    return '<div><b>'+h+'</b>'+bar(a)+'<span>'+name+'</span>'+bar(b)+'<b>'+v+'</b></div>';
  }
  return {board,note,row};
})();
