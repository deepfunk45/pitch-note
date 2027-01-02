// Replay annotations are based only on recorded positions and the release
// in this clip. There is no second game, prediction or inferred score.
window.ReplayDesk=(()=>{
  'use strict';
  function analyse(clip){
    const {line,frames,save,eleven,team}=clip;
    const time=window.MatchReplay.timeline(clip);
    const end=frames.findIndex(p=>p.at>=line);
    const last=end<0?frames.length-1:end;
    let index=-1;
    for(let n=last;n>=0;n--){
      const f=frames[n];
      if(f.release){index=n;break}
      // A new possession or distribution after a shot breaks the trace.
      if(n<last&&(f.owner>=0||f.flight==='pass'))break;
    }
    const shot=index<0?null:frames[index].release;
    const marks=[{type:'start',t:0}];
    const moment=time.when(line);
    if(shot){
      const t=time.when(frames[index].at);
      if(t>.08&&t<moment-.02)marks.push({type:'shot',t});
    }
    if(moment>.01)marks.push({type:save?'save':'goal',t:moment});
    const width=eleven?PitchScale.unit:1,dir=team?-1:1;
    const deep=p=>dir*(team?85-p.x:915-p.x)/width;
    const side=p=>dir*(p.y-344)/width;
    const distance=eleven&&shot?Math.round(PitchScale.goalDistance(shot,shot.team)):null;
    const trace=frames.slice(index<0?Math.max(0,last-15):index,last+1).map(p=>({
      t:time.when(p.at),x:side(p.ball),y:deep(p.ball)
    }));
    if(shot)trace[0]={...trace[0],x:side(shot),y:deep(shot)};
    const impact=trace.at(-1);
    return {shot,trace,distance,impact,marks,time};
  }
  function crest(side,number,keeper){
    const fill=keeper?'#00ae90':side?'#ff7826':'#175bed';
    return '<svg class="rd-strip" viewBox="0 0 88 82" aria-hidden="true">'+
      '<path d="M29 4 L11 12 1 35 18 42 22 34 20 77 Q44 83 68 77 L66 34 70 42 87 35 77 12 59 4Z" stroke="#bdd9fd" stroke-width="1.5" fill="'+fill+'"/>'+
      '<path d="M29 4Q44 18 59 4Q54 22 44 20Q34 22 29 4M2 33L19 40 21 36 4 29M86 33L69 40 67 36 84 29" fill="#fff"/>'+
      '<path d="M21 71Q44 77 67 71V77Q44 83 21 77M30 4Q44 12 58 4Q44 20 30 4" fill="'+
      (keeper?'#03485d':side?'#182740':'#ed2844')+'"/>'+
      '<path d="M44 20L57 10 67 18 66 36 68 76 44 79Z" fill="#00144020"/>'+
      (number==null?'':'<text x="44" y="59" text-anchor="middle" fill="white" style="font:900 37px Arial,sans-serif">'+number+'</text>')+'</svg>';
  }
  function field(clip,info,label){
    // Rotate the attack towards the top. Keep the goal centred on either
    // side of the pitch. Five-a-side is drawn in its own non-metric lens.
    const xi=clip.eleven;
    const hw=xi?34:262,half=xi?3.66:74;
    const box=xi?16.5:145,span=xi?20.16:167;
    const small=xi?5.5:54,area=xi?9.16:115;
    const spot=xi?11:101,radius=xi?9.15:74;
    const arc=Math.sqrt(radius**2-(box-spot)**2);
    const depth=Math.max(xi?29:285,...info.trace.map(p=>p.y));
    const k=Math.min(222/(2*hw),104/(depth+1));
    const x=v=>120+k*v,y=v=>12+k*v;
    const line=(a,b)=>'<path d="M'+x(-b)+' 12V'+y(a)+'H'+x(b)+'V12"/>';
    const start=info.trace[0],end=info.impact;
    const route=info.trace.map((p,i)=>(i?'L':'M')+x(p.x).toFixed(2)+' '+y(p.y).toFixed(2)).join('');
    const marker=(p,r,color)=>'<circle cx="'+x(p.x)+'" cy="'+y(p.y)+'" r="'+r+'" stroke="#061c2f" stroke-width="1.3" fill="'+color+'"/>';
    const html='<svg viewBox="0 0 240 126" class="rd-map" role="img" aria-label="'+label+'">'+
      '<path d="M'+x(-hw)+' 12H'+x(hw)+'V126H'+x(-hw)+'Z" fill="#0d534e"/>'+
      '<g fill="none" stroke="#709f9e" stroke-width="1.2"><path d="M'+x(-hw)+' 126V12H'+x(hw)+'V126"/>'+
      line(box,span)+line(small,area)+
      '<path d="M'+x(-arc)+' '+y(box)+'a'+radius*k+' '+radius*k+' 0 0 0 '+2*arc*k+' 0"/>'+
      '<circle cx="120" cy="'+y(spot)+'" r="1.25" fill="#b5d3da" stroke="none"/>'+
      '<path d="M'+x(-half)+' 12V4H'+x(half)+'V12" stroke="#ecf8ff" stroke-width="2"/></g>'+
      '<path d="'+route+'" stroke="#85fef1" stroke-width="2" fill="none"/>'+
      marker(start,3.5,'#81fcf2')+marker(end,5,'#ffcd49')+
      '<circle data-rd-ball r="3.4" stroke="#06172c" stroke-width="1.6" fill="white"/></svg>';
    return {html,x,y};
  }
  function open(view,clip,kid,seek,signal){
    const pane=view.querySelector('.review-notes');
    if(!pane||!clip.frames?.length)return;
    const info=analyse(clip),{shot,distance,marks,trace}=info;
    const txt=(a,b)=>kid?b:a,keeper=clip.save,event=keeper||clip.goal;
    const kind=keeper?keeper.kind==='parry'?txt('弾いた','はじいた'):txt('キャッチ','つかんだ'):
      clip.goal?.own?'オウンゴール':'ゴール';
    const side=keeper?keeper.team:clip.team;
    const heading=keeper?'SAVE':'GOAL';
    const num=event?.own?null:event?.num??shot?.num;
    const member=side?null:window.Squad?.byNum.get(num);
    const title=view.querySelector('#ft-review-title');
    if(title&&clip.score){
      title.setAttribute('aria-label',title.textContent);
      title.textContent=clip.score.join(' – ');
      title.classList.add('rd-score');
    }
    const names={start:txt('最初から','はじめ'),shot:'シュート',save:'セーブ',goal:'ゴール'};
    const time=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
    const map=field(clip,info,txt('ゴール前のボールの軌跡','ボールの うごき'));
    const figures=[];
    if(shot){
      figures.push([txt('シュート','けった人'),shot.num,txt('番','ばん')]);
      if(distance!=null)figures.push(['ゴールまで',distance,'m']);
      if(shot.speed!=null)figures.push([txt('初速','はやさ'),shot.speed,'km/h']);
    }
    const team=side?'ベイシティ':'マリノス';
    pane.innerHTML=
      '<div class="rd-banner">'+crest(side,num,keeper)+'<div><b>'+heading+'</b>'+
      '<p></p></div>'+
      (event?'<time>'+time(event.clock)+(event.added?' +'+event.added:'')+'</time>':'')+'</div>'+
      '<div class="rd-line">'+map.html+'<dl>'+figures.map(([k,n,u])=>
        '<div><dt>'+k+'</dt><dd>'+n+' <small>'+u+'</small></dd></div>').join('')+'</dl></div>'+
      '<div class="rd-strip-controls" role="group" aria-label="'+txt('再生位置を選ぶ','みたい ところ')+'">'+
      marks.map((m,i)=>'<button type="button" data-rd-pos="'+i+'" title="'+names[m.type]+'">'+
        '<i aria-hidden="true"></i>'+names[m.type]+'</button>').join('')+
      '<button type="button" data-rd-speed aria-keyshortcuts="M" aria-pressed="false" aria-label="'+txt('スロー再生','ゆっくり みる')+'">1×</button></div>';
    const guide=document.createElement('div');
    guide.className='rd-guide';guide.setAttribute('aria-hidden','true');
    title.after(guide);
    function hints(){
      const pad=window.PlayPad,info=pad?.inspect?.(),using=!!info?.device;
      guide.classList.toggle('rd-connected',using);
      const actions=[
        ['pass','',txt('再生','みる')],['switch','C','カメラ'],
        ['through','J',txt('次の場面','つぎ')],['shoot','M','スロー'],['loft','Esc',txt('戻る','もどる')]
      ];
      const items=[];
      for(const [action,key,word] of actions){
        if(!key&&!using||action==='switch'&&!clip.eleven)continue;
        const span=document.createElement('span'),label=document.createElement('kbd');
        span.dataset.rdKey=action;
        label.textContent=using?pad.button(info.map[action],info):key;
        span.append(label,word);items.push(span);
      }
      guide.replaceChildren(...items);
    }
    hints();
    window.addEventListener('gamepadconnected',hints,{signal});
    window.addEventListener('gamepaddisconnected',hints,{signal});
    const player=member?(kid?member.kana:member.short):'';
    const name=player?team+'　'+player:team;
    pane.querySelector('.rd-banner p').textContent=keeper||event?.own?name+'　'+kind:name;
    const dot=pane.querySelector('[data-rd-ball]'),buttons=pane.querySelectorAll('[data-rd-pos]');
    const speedButton=pane.querySelector('[data-rd-speed]');
    let current=-1,rate=1;
    const jumps=()=>marks.map(m=>m.t);
    function next(t){
      seek(jumps().find(q=>q>t+.02)??0);
    }
    function speed(){
      rate=rate===1?.5:1;
      speedButton.setAttribute('aria-pressed',String(rate===.5));
      speedButton.textContent=rate+'×';
    }
    function sync(t){
      const i=marks.findLastIndex(m=>t>=m.t-1e-6);
      if(current!==i){
        buttons.forEach((b,n)=>b.setAttribute('aria-current',n===i?'step':'false'));
        current=i;
      }
      const n=trace.findIndex(p=>p.t>=t),b=n<0?trace.at(-1):trace[n];
      const a=n>0?trace[n-1]:b;
      const u=a===b?0:(t-a.t)/(b.t-a.t||1);
      const px=map.x(a.x+(b.x-a.x)*u),py=map.y(a.y+(b.y-a.y)*u);
      dot.setAttribute('transform','translate('+px+' '+py+')');
      dot.style.visibility=t>=trace[0].t?'visible':'hidden';
    }
    function click(e){
      const b=e.target.closest('button');
      if(!b)return;
      if(b===speedButton)speed();else if(b.dataset.rdPos!=null)seek(marks[Number(b.dataset.rdPos)].t);
    }
    pane.addEventListener('click',click,{signal});
    view.classList.add('with-notes');pane.hidden=false;
    return {sync,next,speed,rate:()=>rate,close(){
      window.removeEventListener('gamepadconnected',hints);
      window.removeEventListener('gamepaddisconnected',hints);
      guide.remove();
      if(title){
        title.classList.remove('rd-score');
        title.removeAttribute('aria-label');
      }
      pane.removeEventListener('click',click);
      view.classList.remove('with-notes');pane.hidden=true;pane.replaceChildren();
    }};
  }
  return {open,analyse};
})();
