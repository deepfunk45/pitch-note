// Demonstrate a solution on a fresh copy of this drill, never on the live match.
window.DrillDemo=(()=>{
  'use strict';
  const S=window.Soccer;
  const dt=1/60;
  const fresh=s=>S.make(s.type,s.seed,s.kid,s.rank,s.live,s.teamCode);
  const point=p=>({x:p.x,y:p.y});
  function route(s){
    const say=(adult,kid)=>s.kid?kid:adult;
    const y=v=>s.flip?688-v:v;
    const run=(x,y,label,tip)=>({action:'run',x,y,label,tip});
    const pass=(index,tip)=>{
      const {num,member}=s.blues[index];
      const target=member?window.Squad.tag(member,s.kid):num+say('番','ばん');
      return {action:'pass',num,label:target+say('にパス','に パス'),tip};
    };
    const shot={action:'shot'};
    const middle=run(720,344,say('中央へドリブル','まんなかへ はこぶ'),say('ゴールの正面まで運ぼう。','ゴールの まえまで いこう。'));
    switch(s.type){
      case 0:return [
        run(720,344,say('キーパーに近づく','すこし ちかづく'),say('キーパーの動きを見よう。','キーパーは どっちに うごく？')),shot
      ];
      case 1:return s.mark?[
        run(720,344,say('自分で突破','じぶんで すすむ'),say('相手は味方の近く。前が空いている。','あいては なかまの そば。まえが あいた！')),shot
      ]:[
        pass(1,say('相手が前をふさいだら、味方へ。','まえに あいてが いるよ。なかまへ！')),middle,shot
      ];
      case 2:return [
        pass(s.mark?1:2,say('相手がいない方の味方をタップ。','みちが あいた ほうを タップ。')),
        run(s.kid?640:665,y(s.mark?200:488),say('サイドを進む','はしを すすむ'),say('中央の相手から離れて運ぼう。','まんなかに あいてが いるよ。')),shot
      ];
      case 3:return [
        pass(1,say('パスを出した選手に注目。','パスを だしたら はしるよ。')),
        pass(0,say('走り出した味方へすぐに返そう。','はしった こに すぐ かえす！')),middle,shot
      ];
      case 4:return [
        pass(1,say('相手が少ない逆サイドを使おう。','はんたいがわの なかまを タップ。')),
        run(772,y(525),say('サイドを突破','はしを はしる'),say('空いたサイドを奥まで進もう。','あいた ところを すすもう。')),
        run(777,344,say('中央へ切り込む','まんなかへ'),say('相手の後ろからゴール前へ。','あいての うしろから ゴールへ！')),shot
      ];
      case 5:return [
        pass(s.mark?2:1,say('相手が戻る前に、空いた味方へ。','あいてが もどる まえに パス！')),middle,shot
      ];
      case 6:return [
        pass(1,say('前に相手がいる。横の味方を経由しよう。','まえに あいて。まず よこへ！')),
        pass(2,say('角度が変わったら、3人目へ。','みちが あいた！ 3にんめへ。')),middle,shot
      ];
      case 7:{
        const back=s.user.x>s.reds[1].x;
        const steps=back?[run(s.reds[1].x-45,s.user.y,say('いったん戻る','すこし もどる'),say('黄色の線より左に戻っておこう。','きいろい せんの ひだりへ。'))]:[];
        return [...steps,
          {action:'call',num:s.user.num,label:say('パスを呼ぶ','「よぶ」を おす'),tip:say('味方が蹴る瞬間は線の手前。','せんの てまえで よぼう。')},
          run(747,344,say('ゴール前へ走る','ゴールの まえへ'),say('パスが出たら、線を越えてOK。','けった あとは せんを こえて いいよ。')),shot
        ];
      }
      case 8:return [
        {action:'run',hold:'match',until:'cut',label:say('「対応」を長押し','「ふさぐ」を おす'),
          tip:say('飛び込まず、相手とゴールの間に入る。','あいてと ゴールの あいだに はいろう。')},
        {action:'run',hold:'match',until:'touch',label:say('ボールに注目','ボールを みよう'),
          tip:say('まだ「対応」。切り返しに付いていこう。','まだ「ふさぐ」だよ。あいてに ついていこう。')},
        {action:'run',hold:'press',label:say('ここで「プレス」','いま！「よせる」'),
          tip:say('ボールが足から離れた。押し替えて奪おう。','ボールが はなれた！「よせる」に かえよう。')}
      ];
    }
  }

  function issue(s,step){
    if(step.hold){S.guard(s,step.hold);return}
    switch(step.action){
      case 'ready':window.Goalkeeping.start(s);return;
      case 'dive':window.Goalkeeping.dive(s,step.side);return;
      case 'run':S.run(s,step.x,step.y);return;
      case 'shot':S.shoot(s,step.aim);return;
      default:S.pass(s,s.blues.find(p=>p.num===step.num));
    }
  }

  function plan(state){
    const s=fresh(state),steps=[];
    if(s.keeperMode)return window.Goalkeeping.plan(s);
    for(const step of route(s)){
      if(s.end)break;
      if(step.action==='shot'){
        step.aim=S.shotTarget(s);
        const side=step.aim<344?'上':'下';
        step.label=s.kid?(side==='上'?'うえ':'した')+'を ねらう':side+'の隅へシュート';
        step.tip=s.kid?'あいた ほうの まるを タップ！':'ゴールの空いた隅をタップ。';
      }
      step.origin=point(step.action==='run'?s.user:s.ball);
      const runner=s.blues.find(p=>p.num===step.num);
      if(runner)step.runner=point(runner);
      issue(s,step);
      if(!s.flight&&!s.target)return null;
      step.target=point(s.flight||s.target);
      step.frames=0;
      while((step.hold||s.flight||s.target)&&!s.end){
        if(++step.frames>8/dt)return null;
        S.advance(s,dt);
        if(step.until==='cut'&&s.duel.phase==='cut')break;
        if(step.until==='touch'&&s.duel.phase==='touch'&&S.dist(s.ball,s.owner)>50)break;
      }
      if(step.action==='run')step.target=point(s.user);
      steps.push(step);
    }
    // Only offer a demonstration that clears the objective under these exact rules.
    return s.end?.win?{steps,result:s.end.kind}:null;
  }

  // Yellow for a player's run, dashed white for the ball, like the lesson diagrams.
  function guide(canvas,step,progress,pulse,pt){
    if(progress>=.75)return;
    const c=canvas.getContext('2d');
    c.save();
    c.scale(canvas.width/1000,canvas.height/640);
    c.lineCap='round';c.lineJoin='round';c.globalAlpha=Math.min(1,(.75-progress)*3);
    function stroke(color,size){c.strokeStyle=color;c.lineWidth=size;c.stroke()}
    function arrow(a,b,player){
      const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
      if(d<70)return;
      c.save();
      c.translate(a.x,a.y);c.rotate(Math.atan2(dy,dx));
      c.beginPath();c.moveTo(player?36:25,0);c.lineTo(d-32,0);
      if(!player)c.setLineDash([14,16]);
      const color=player?'#ffe244':'white';
      stroke('#062145b8',13);stroke(color,7);
      c.setLineDash([]);
      c.beginPath();c.moveTo(d-49,-13);c.lineTo(d-29,0);c.lineTo(d-49,13);
      stroke('#062145dc',14);stroke(color,7);c.restore();
    }
    if(step.runner)arrow(pt(step.runner),pt(step.target),true);
    arrow(pt(step.origin),pt(step.target),step.action==='run');
    const spot=pt(step.action==='shot'?{x:950,y:step.aim}:step.runner||step.target);
    const r=(step.runner?37:25)+4*pulse;
    c.beginPath();c.ellipse(spot.x,spot.y,r,step.runner?r*.48:r,0,0,2*Math.PI);
    stroke('#062145c7',11);stroke('#ffe244',6);
    if(step.action==='run'){
      c.beginPath();c.arc(spot.x,spot.y,8,0,2*Math.PI);c.fillStyle='#ffe244';c.fill();
    }
    c.restore();
  }

  const shapes={
    prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',play:'M7 4l13 8-13 8z',
    pause:'M8 5v14M16 5v14',close:'M6 6l12 12M6 18 18 6',
    again:'M3 5v6h6M4 10a8 8 0 1 1 2 8',go:'M4 12h15m-6-6 6 6-6 6'
  };
  const icon=key=>'<svg width="19" height="19" viewBox="0 0 24 24" fill="'+(key==='play'?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(key==='pause'?3.5:2.4)+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+shapes[key]+'"/></svg>';
  function open({state,dialog,onTry}){
    if(dialog.open)return;
    const demo=plan(state),kid=state.kid,say=(a,b)=>kid?b:a;
    const name=(state.keeperMode?window.Goalkeeping:window.Playbook.drills[state.type]).title[+kid];
    const wrap='<section class="drill-demo"><header><h2 id="info-title"><span>'+say('お手本','おてほん')+'</span>'+name+'</h2>'+
      '<button type="button" data-demo="close" aria-label="とじる">'+icon('close')+'</button></header>';
    const tryButton='<button type="button" data-demo="try">'+say('自分でやる','やってみる')+icon('go')+'</button>';
    dialog.innerHTML=wrap+(demo?
      '<canvas role="img"></canvas><div class="demo-panel"><div class="demo-track" aria-hidden="true">'+demo.steps.map(()=>'<i></i>').join('')+'</div>'+
      '<div aria-live="polite" aria-atomic="true" class="demo-message"><strong></strong><p></p></div>'+
      '<div class="demo-nav"><button type="button" data-demo="prev" aria-label="'+say('前の動き','まえ')+'">'+icon('prev')+'</button>'+
      '<button type="button" data-demo="toggle"></button>'+
      '<button type="button" data-demo="next" aria-label="'+say('次の動き','つぎ')+'">'+icon('next')+'</button></div>'+tryButton+'</div>':
      '<div class="demo-panel"><p>'+say('この配置のお手本は準備できませんでした。','おてほんが みつからなかったよ。')+'</p>'+tryButton+'</div>')+'</section>';
    const root=dialog.querySelector('.drill-demo');
    const get=key=>root.querySelector('[data-demo="'+key+'"]');
    let raf=0;
    function cleanup(){cancelAnimationFrame(raf);raf=0}
    dialog.addEventListener('close',cleanup,{once:true});
    get('close').onclick=()=>dialog.close();
    get('try').onclick=()=>{cleanup();dialog.close();onTry()};
    dialog.showModal();
    if(!demo)return;

    const canvas=root.querySelector('canvas'),render=window.makeArena(canvas,kid,true);
    const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const {steps}=demo;
    const parts=root.querySelectorAll('.demo-track i');
    const toggle=get('toggle');
    let index=0,elapsed=0,playing=!reduce,done=false,s,frame=0,previous=0;
    const hold=kid?1950:1500;
    const duration=()=>Math.max(1000,steps[index].frames*dt*1550);
    function buttons(){
      const key=done?'again':playing?'pause':'play';
      const label=done?say('もう一度','もういちど'):playing?say('一時停止','とめる'):say('再生','うごかす');
      toggle.innerHTML=icon(key)+label;
      get('prev').disabled=index===0&&!done;
      get('next').disabled=done;
    }
    function caption(){
      const step=steps[index];
      const label=done?(state.keeperMode?'セーブ！':state.type===8?say('ボール奪取！','とれた！'):'ゴール！'):step.label;
      const tip=done?say('同じ配置で試してみよう。','つぎは きみの ばん！'):step.tip;
      root.querySelector('strong').innerHTML='<b>'+(index+1)+' / '+steps.length+'</b>'+label;
      root.querySelector('p').textContent=tip;
      canvas.setAttribute('aria-label',label+'。'+tip);
      buttons();
    }
    // Each step starts at the exact end of the previous one. Only advance the
    // cloned simulation during movement, never while the coaching text is held.
    function draw(){
      const step=steps[index],progress=Math.min(1,Math.max(0,(elapsed-hold)/duration()));
      const count=Math.floor(progress*step.frames);
      if(!frame&&count)issue(s,step);
      while(frame<count){S.advance(s,dt);frame++}
      const age=done||reduce?4:Math.max(0,(elapsed-hold-duration())/1000);
      render({...s,target:null},reduce?0:s.clock+1,age);
      guide(canvas,step,progress,reduce?0:Math.sin(elapsed/220),render.point);
      const pct=done?1:Math.min(1,elapsed/(hold+duration()));
      parts[index].style.setProperty('--fill',pct*100+'%');
    }
    function seek(n){
      done=n===steps.length;
      index=Math.min(n,steps.length-1);
      frame=0;elapsed=done?hold+duration():0;
      s=fresh(state);
      for(let j=0;j<index;j++){
        issue(s,steps[j]);
        for(let i=0;i<steps[j].frames;i++)S.advance(s,dt);
      }
      parts.forEach((part,i)=>part.style.setProperty('--fill',i<index?'100%':'0%'));
      caption();draw();
    }
    function tick(now){
      if(!dialog.open||!root.isConnected||!playing)return;
      if(previous&&!document.hidden)elapsed+=Math.min(90,now-previous);
      previous=now;
      draw();
      if(elapsed>=hold+duration()+(s.end?850:300)){
        if(index===steps.length-1){done=true;playing=false;caption();draw();return}
        index++;elapsed=frame=0;caption();
      }
      raf=requestAnimationFrame(tick);
    }
    function jump(n){
      cleanup();playing=false;
      seek(n);
    }
    get('prev').onclick=()=>jump(done?index:index-1);
    get('next').onclick=()=>jump(index+1);
    toggle.onclick=()=>{
      cleanup();
      if(done)seek(0);
      playing=!playing;previous=0;buttons();
      if(playing)raf=requestAnimationFrame(tick);
    };
    seek(0);
    if(playing)raf=requestAnimationFrame(tick);
  }
  // A replayable, isolated example for the drill selector. The exact
  // actions and duration come from the same coach as the in-game demo.
  function preview(type,kid){
    const goalkeeper=type===9;
    const s=S.make(goalkeeper?8:type,2831,kid,0,false,goalkeeper?'g':undefined);
    const example=plan(s);
    if(!example)return null;
    const {steps}=example,frames=[];
    const record=i=>frames.push({i,ball:point(s.ball),players:s.players.map(point)});
    record(0);
    for(const [i,step] of steps.entries()){
      step.at=frames.length-1;
      issue(s,step);
      for(let j=0;j<step.frames;j++){S.advance(s,dt);record(i)}
    }
    if(!s.end?.win)return null;
    return {steps,frames,result:s.end.kind,shirts:s.players.map(({team,gk,num})=>({team,gk,num}))};
  }
  return {open,plan,preview};
})();
