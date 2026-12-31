// An illustrative 4-2-3-1 and 4-4-2 using the child's own squad.
// The letters describe roles in these diagrams, not the club's registration.
window.Strategy=(()=>{
  'use strict';
  const roles={
    GK:['ゴールキーパー','あいてを ひきつけて、あいた なかまに つなぐ。','ゴールを まもりながら、CBの うしろも みる。',1,1],
    CB:['センターバック','パスが だせないときは、はこんで あいてを よぶ。','ひとりが よせたら、もう ひとりは うらを まもる。',2,10],
    SB:['サイドバック','WGが なかに はいったら、そとを おいこす。','そとを とめる。ボールが とおいときは なかに よる。',6,10],
    DM:['ボランチ','あいての かげから ずれて、CBの パスを うける。','CBの まえで、あいての たてパスを ねらう。',3,11],
    CM:['セントラルハーフ','パスが でる あいだに うごいて、つぎの パスを もらう。','DMと きょりを あわせて、まんなかを とおさない。',7,11],
    AM:['トップした','あいての ふたつの れつの あいだで うける。','CFと ならんで、あいてが まんなかに だす パスを けす。',4,9],
    WG:['ウイング','そとに ひろがり、あいてが きたら なかも ねらう。','もどって 4にんの れつに はいる。SBと はさもう。',5,9],
    CF:['センターフォワード','あいての せなかへ はしって ゴールを ねらう。','なかへの パスを きりながら、そとへ おいこむ。',8,9]
  };
  // Slot, label, attacking x/y, defending x/y. Keep the same eleven throughout.
  const xi=[
    ['gk','GK',9,50,8,50],
    ['lb','SB',27,14,24,18],['lcb','CB',27,38,24,39],
    ['rcb','CB',27,62,24,61],['rb','SB',27,86,24,82],
    ['dm','DM',46,36,45,39],['rm','CM',46,64,45,61],
    ['lw','WG',66,14,45,18],['lm','AM',66,50,66,38],['rw','WG',66,86,45,82],
    ['cf','CF',86,50,66,62]
  ];
  const words=[
    ...Object.entries(roles).map(([code,[label,a,b]])=>[code,label,'せめるときは '+a+' まもるときは '+b,'']),
    ['','フォーメーション','チームの ならびかた。キーパーを のぞいて、うしろから かぞえるよ。',''],
    ['','ビルドアップ','キーパーや うしろの なかまから、パスや ドリブルで せめを くみたてるよ。',''],
    ['','ハーフスペース','ピッチを たてに 5つに わけたとき、まんなかの すぐ よこに ある ふたつの ばしょ。',''],
    ['','オーバーラップ','ボールを もつ なかまの そとを おいこす うごき。',''],
    ['','インナーラップ','ボールを もつ なかまの うちがわを おいこす うごき。',''],
    ['','3にんめの うごき','ひとりめが パスを だすときに、べつの なかまが はしって ふたりめから うけるよ。',''],
    ['','うら','まもる あいての せなかと ゴールの あいだ。',''],
    ['','オフサイド','なかまが パスを だす とき、あいての はんぶんで ボールよりも うしろから 2にんめの あいてよりも まえに いたら、その パスを うけると はんそく。スローイン、ゴールキック、コーナーから ちょくせつなら OK。',''],
    ['','きりかえ','とったら せめへ。とられたら まもりへ。すぐに やくわりを かえるよ。','']
  ];
  const say=words=>words.replace(/\b(GK|CB|SB|DM|CM|AM|WG|CF)\b/g,code=>roles[code][0]);
  function entry(r,icon){
    const count=window.tactics.filter((_,i)=>window.practice.complete(r,i)).length;
    const n=r.retry[0]??window.tactics.findIndex((_,i)=>window.practice.due(r,i));
    const focus=n>=0?n:window.practice.complete(r,r.last)?window.tactics.findIndex((_,i)=>!window.practice.complete(r,i)):r.last;
    const next=focus<0?0:focus;
    return '<div class="coach-entry"><a href="#'+(n>=0?'quiz':'learn')+'/tactics/'+(next+1)+'">'+
      '<span class="coach-emblem">'+icon('field',27)+'</span><span><strong>ポジションと さくせん</strong>'+
      '<small>'+(n>=0?'おさらい　':'')+window.tactics[next].title+'</small></span>'+
      '<b>'+icon('star',15,true)+count+'/12</b>'+icon('right',17)+'</a>'+
      '<button type="button" data-act="shape">'+icon('learn',17)+'11にんの ならび</button></div>';
  }
  function formation(dialog,icon,listen,speak,focus='AM',defending=false){
    const team=window.Squad.lineup(true);
    let selected=xi.findIndex(x=>x[1]===focus);
    if(selected<0)selected=8;
    let phase=+defending;
    dialog.innerHTML='<section class="shape-guide"><div class="row sides"><h2 id="info-title">マリノスの 11にん</h2>'+
      '<button class="ctl" data-act="close" aria-label="とじる">'+icon('close')+'</button></div>'+
      '<div class="levels"><button data-shape="0">せめる　4-2-3-1</button><button data-shape="1">まもる　4-4-2</button></div>'+
      '<div class="shape-board"><div class="row sides"><span>ポジションを タップ</span><span>せめる →</span></div>'+
      '<div class="shape-field"><svg viewBox="0 0 500 320" preserveAspectRatio="none" aria-hidden="true">'+
      '<g stroke="#ffffffa8" fill="none" stroke-width="2"><path d="M20 10H480V310H20ZM250 10V310M20 72H92V248H20M480 72H408V248H480M20 122H48V198H20M480 122H452V198H480M20 133H6V187H20M480 133H494V187H480"/>'+
      '<circle cx="250" cy="160" r="44"/><circle cx="250" cy="160" r="3" fill="#fff"/></g></svg>'+
      xi.map(([slot,code],i)=>'<button type="button" data-xi="'+i+'" aria-label="'+roles[code][0]+' '+team[slot].kana+'">'+code+'</button>').join('')+
      '</div></div><p class="shape-tip"></p><div class="shape-info" aria-live="polite"></div>'+
      '<a class="primary"></a><small>れんしゅうの れい。GKの ほかの 10にんを うしろから かぞえるよ。</small></section>';
    const root=dialog.querySelector('section');
    function show(){
      const [id,code]=xi[selected],player=team[id],role=roles[code];
      root.querySelectorAll('[data-shape]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.shape===phase));
      root.querySelectorAll('[data-xi]').forEach((b,i)=>{
        b.setAttribute('aria-pressed',i===selected);
        b.style.left=xi[i][2+phase*2]+'%';b.style.top=xi[i][3+phase*2]+'%';
      });
      const tip=phase?'WGが さがって、AMが CFと ならぶ。':'WGが ひろがって、AMは CFの うしろへ。';
      root.querySelector('.shape-tip').textContent=tip;
      root.querySelector('.shape-info').innerHTML='<div><strong>'+code+'　'+role[0]+'</strong><b>'+player.num+'ばん　'+player.kana+'</b></div>'+
        '<div><p>'+role[1+phase]+'</p>'+listen+'</div>';
      const audio=root.querySelector('[data-act="listen"]');
      if(audio)audio.onclick=e=>{e.stopPropagation();speak(tip+'。'+role[0]+'。'+role[1+phase])};
      const link=root.querySelector('a'),n=role[3+phase];
      link.href='#learn/tactics/'+n;
      link.innerHTML=window.tactics[n-1].title+icon('arrow',18);
      link.onclick=()=>dialog.close();
    }
    root.addEventListener('click',e=>{
      const b=e.target.closest('button');
      if(!b)return;
      if(b.dataset.xi!==undefined)selected=+b.dataset.xi;
      else if(b.dataset.shape!==undefined)phase=+b.dataset.shape;
      else return;
      window.speechSynthesis?.cancel();
      show();
    });
    show();dialog.showModal();
    dialog.addEventListener('close',()=>window.speechSynthesis?.cancel(),{once:true});
  }

  // Put a letter on empty space, or tuck it against the outside of a player's shirt.
  const project=([x,y])=>[34+x*7.2,24+y*4.52];
  const dist=([x,y],[a,b])=>Math.hypot(x-a,y-b);
  function options(data,task){
    const men=data.players.map(row=>project(row.slice(2+task.frame*2)));
    const ball=project(data.balls[task.frame]);
    const marks=task.marks.map(project);
    const used=[];
    return marks.map(([x,y],i)=>{
      const loose=dist(ball,[x,y])<3;
      const on=loose||men.some(p=>dist(p,[x,y])<3);
      let label=[x,y];
      if(on){
        const gaps=men.concat(marks).filter(p=>dist(p,[x,y])>3);
        const room=([a,b])=>Math.min(a-29,759-a,b-29,471-b,(dist(ball,[x,y])<3?Infinity:dist([a,b],ball)-42),
          ...gaps.map(p=>dist([a,b],p)-72),...used.map(p=>dist([a,b],p)-62));
        const offsets=[[38,-38],[-38,-38],[38,38],[-38,38],[54,0],[-54,0],[0,-54],[0,54]];
        label=offsets.map(([u,v])=>[x+u,y+v]).sort((p,q)=>room(q)-room(p))[0];
      }
      used.push(label);
      return {x,y,on,loose,label};
    });
  }
  function targets(board,data,task,answer){
    const field=board.querySelector('.field');
    field.querySelector('.spots')?.remove();
    const spots=options(data,task), graded=answer>=0;
    if(graded){
      if(task.after){
        const routes=data.routes.slice();
        routes[task.frame]=task.after;
        window.setPitchStep(board,{...data,routes},task.frame,true);
      }
      const [x,y]=project(task.from),spot=spots[task.correct],dx=spot.x-x,dy=spot.y-y;
      const end=Math.hypot(dx,dy)-(spot.loose?24:spot.on?47:35);
      const start=data.players.some(p=>dist([x,y],project(p.slice(2+task.frame*2)))<3)?40:13;
      board.querySelector('.routes').insertAdjacentHTML('beforeend','<g transform="translate('+x+' '+y+') rotate('+Math.atan2(dy,dx)*180/Math.PI+')">'+
        (end>start?'<path d="M'+start+' 0H'+end+'" stroke="#103e42" stroke-width="13"/><path class="decision-run" d="M'+start+' 0H'+end+'" stroke="#a7ffb4" stroke-width="8"/>':'')+
        '<path d="M'+(end+4)+' 0l-21 -13v26Z" fill="#a7ffb4" stroke="#103e42" stroke-width="2"/></g>');
    }
    const markup=spots.map(({x,y,on,loose,label:[u,v]},i)=>{
      const kind=graded?(task.correct===i?'right':answer===i?'wrong':'other'):'';
      const text='ABC'[i];
      return '<g class="spot '+kind+'" '+(graded?'aria-hidden="true"':'role="button" tabindex="0" data-act="mark" data-option="'+i+'" aria-label="'+text+' '+task.options[i]+'"')+'>'+
        '<circle cx="'+x+'" cy="'+y+'" r="52" fill="transparent"/>'+
        (on?'<circle class="spot-ring" cx="'+x+'" cy="'+y+'" r="'+(loose?22:44)+'" fill="none" stroke-width="5"/>':'')+
        '<circle class="spot-label" cx="'+u+'" cy="'+v+'" r="'+(on?29:35)+'" stroke="#162e45" stroke-width="4"/>'+
        '<text x="'+u+'" y="'+(v+12)+'" text-anchor="middle" font-size="36" font-weight="900">'+text+'</text></g>';
    }).join('');
    field.insertAdjacentHTML('beforeend','<g class="spots">'+markup+'</g>');
  }
  // Keep the two decisions visible together. Each mini-pitch owns its SVG IDs.
  function compare(dialog,lesson,icon){
    dialog.innerHTML='<section class="compare-guide"><div class="row sides"><h2 id="info-title">どこが かわった？</h2>'+
      '<button class="ctl" data-act="close" aria-label="とじる">'+icon('close')+'</button></div><div class="compare-pair"></div></section>';
    for(const phase of [0,1]){
      const task=window.practice.question(lesson,phase,false),data=window.quizDiagram(lesson,phase);
      const fig=document.createElement('figure');
      const name=lesson.guide==='score'?(phase?'1 − 2':'2 − 1'):(phase?'つぎ':'はじめ');
      fig.innerHTML='<div class="surface">'+window.paintPitch(data,true,true)
        .replace(/(id="|url\(#)/g,'$1pair'+phase+'-')+'</div>'+
        '<figcaption><b>'+name+'</b>'+task.options[task.correct]+'</figcaption>';
      dialog.querySelector('.compare-pair').append(fig);
      window.setPitchStep(fig,data,task.frame,true);
      targets(fig,data,task,task.correct);
      // The answer order can shuffle between questions. Compare actions, not letters.
      fig.querySelector('.spots').remove();
    }
    dialog.showModal();
  }
  return {words,roles,say,entry,formation,targets,options,xi,compare};
})();
