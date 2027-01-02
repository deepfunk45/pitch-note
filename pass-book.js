// A compact record of completed passes. The flight object is the identity
// of one kick, including accidental completions to someone else. Samples
// are read after simulation, never reused for decisions or input.
window.PassBook=(()=>{
  'use strict';
  const books=new WeakMap(),limit=32;
  function attach(s){
    const book={last:null,teams:[[],[]]};
    books.set(s,book);
    return ()=>{
      const a=book.last;
      if(!a)return;
      if(a.flight!==s.flight||s.phase!=='play'||a.flight.kind!=='pass'){
        book.last=null;return;
      }
      if(a.samples.length<60&&s.motionTime-a.next>=-1e-6){
        sample(a,s);
        a.next=s.motionTime+.075;
      }
    };
  }
  function sample(a,s){
    // Quarter-pixel precision for field coordinates in a 1000-unit lens.
    // Team and shirt number are copied on release and survive substitutions.
    const frame=new Int16Array(3+2*a.players.length);
    frame[0]=Math.round(s.ball.x*4);frame[1]=Math.round(s.ball.y*4);
    frame[2]=Math.round((s.ball.z||0)*4);
    let i=3;
    for(const p of s.players){
      frame[i++]=Math.round(p.x*4);frame[i++]=Math.round(p.y*4);
    }
    a.samples.push(frame);
    a.times.push(Math.max(0,s.motionTime-a.start));
  }
  function release(s){
    const b=books.get(s);
    if(!b)return;
    const f=s.flight;
    if(f.kind!=='pass'||s.drill){b.last=null;return}
    const a=b.last={flight:f,start:s.motionTime,next:s.motionTime+.075,samples:[],times:[],
      half:s.half,elapsed:s.clock-(s.half-1)*s.seconds,added:s.addedTime,
      team:f.from.team,from:s.players.indexOf(f.from),loft:!!f.loft,through:!!f.through,
      players:s.players.map(p=>({num:p.num,team:p.team})),origin:{x:s.ball.x,y:s.ball.y}};
    sample(a,s);
  }
  // Called only at the place where Five credits a completed pass. A
  // turnover, ricochet, interception or foul can't produce an invented path.
  function complete(s,to){
    const b=books.get(s),a=b?.last;
    if(!a||a.flight!==s.flight)return;
    b.last=null;
    a.to=s.players.indexOf(to);
    if(a.flight.kind!=='pass'||to.team!==a.team||a.to<0||a.from<0||a.to===a.from||
      s.players.length!==a.players.length)return;
    sample(a,s);delete a.flight;
    a.length=Math.hypot(a.origin.x-s.ball.x,a.origin.y-s.ball.y);
    a.goalward=(s.ball.x-a.origin.x)*(a.team?-1:1);
    a.duration=a.times.at(-1);
    const previous=b.teams[a.team];
    previous.push(a);
    if(previous.length>limit)previous.shift();
  }
  const entries=(s,team=0)=>books.get(s)?.teams[team]||[];
  const total=s=>entries(s).length+entries(s,1).length;
  const clock=x=>Math.floor(x/60)+':'+String(Math.floor(x%60)).padStart(2,'0');
  const copy=(kid,adult,child)=>kid?child:adult;
  function describe(s,a,kid){
    const text=(adult,child)=>copy(kid,adult,child);
    const from=a.players[a.from].num,to=a.players[a.to].num;
    const kind=a.loft?text('浮き球','うかした パス'):a.through?text('スルーパス','スルーパス'):'パス';
    const time=text(a.half===1?'前半':'後半',a.half===1?'ぜんはん':'こうはん')+' '+
      clock(Math.max(0,a.elapsed))+(a.added>=1?' +'+Math.floor(a.added):'');
    const xi=s.eleven,dist=xi?Math.round(a.length/PitchScale.unit):null;
    const first=a.samples[0],last=a.samples.at(-1),i=3+2*a.to;
    const movement=Math.hypot(first[i]-last[i],first[i+1]-last[i+1])/4;
    const forward=a.goalward>(xi?3*PitchScale.unit:40);
    const retreat=a.goalward<-(xi?3*PitchScale.unit:40);
    const swap=Math.abs(first[1]-last[1])>4*(xi?29*PitchScale.unit:235);
    const noun=kind+(dist==null?'':'　'+dist+'m');
    let tip=swap?text('大きくサイドを変えたパス。','はんたいの サイドに パス！'):
      forward?text('相手ゴールへ前進。','ゴールに ちかづいた！'):
      retreat?text('後ろの味方へ戻すパス。','うしろの なかまに もどしたよ。'):
      text('横の味方につないだパス。','よこの なかまに パス！');
    if(xi&&movement>1.5*PitchScale.unit)tip+=text(to+'番は'+Math.round(movement/PitchScale.unit)+'m移動。',to+'ばんが うごいたよ。');
    return {from,to,kind,time,noun,tip,dist};
  }
  // Choose the two shirt labels as a pair across all captured frames.
  // Place leaders away from the pass and never move the players to fit text.
  function labels(a,top){
    const options=[[0,-54],[0,54],[62,0],[-62,0],[-47,-43],[47,-43],[-47,43],[47,43],
      [-80,-25],[80,-25],[-80,25],[80,25],[0,-88],[0,88]];
    const ends=[a.from,a.to];
    const choices=ends.map(i=>options.map(([dx,dy],n)=>{
      const pts=[];
      let cost=n*.8;
      for(const sample of a.samples){
        const cx=sample[3+i*2]/4+dx,cy=sample[4+i*2]/4+dy;
        pts.push([cx,cy]);
        if(cx<87||cx>913||cy<top+4||cy>684-top)cost+=50000;
        for(let j=0;j<a.players.length;j++){
          if(j===i)continue;
          const x=Math.abs(cx-sample[3+j*2]/4),y=Math.abs(cy-sample[4+j*2]/4);
          if(x<52&&y<39)cost+=ends.includes(j)?100:5;
        }
        if(Math.abs(cx-sample[0]/4)<51&&Math.abs(cy-sample[1]/4)<39)cost+=40;
      }
      return {dx,dy,cost,pts};
    }));
    let pair,least=Infinity;
    for(const from of choices[0])for(const to of choices[1]){
      let cost=from.cost+to.cost;
      if(cost>=least)continue;
      for(let i=0;i<from.pts.length;i++){
        const [x,y]=from.pts[i],p=to.pts[i];
        if(Math.abs(p[0]-x)<76&&Math.abs(p[1]-y)<56)cost+=10000;
      }
      if(cost<least){least=cost;pair=[from,to]}
    }
    return pair;
  }
  // Each frame uses metric XI proportions, or the 5v5 ground dimensions.
  function field(s,a,words,kid){
    const xi=s.eleven,top=xi?PitchScale.top:82,bottom=688-top,h=bottom-top;
    const dist=xi?16.5*PitchScale.unit:116,gh=xi?PitchScale.halfGoal:74;
    const box=xi?dist+gh:165;
    const circle=xi?9.15*PitchScale.unit:77;
    const goal='<path d="M85 '+(344-gh)+'h-16v'+(2*gh)+'h16M85 '+(344-box)+'h'+dist+'v'+(box*2)+'H85"/>';
    let stripes='';
    for(let i=0;i<10;i+=2)stripes+='<rect x="'+(85+i*83)+'" y="'+top+'" width="83" height="'+h+'"/>';
    const trace=(i,j)=>a.samples.map((f,k)=>(k?'L':'M')+f[i]/4+' '+f[j]/4).join('');
    const path=trace(0,1),n=3+a.to*2;
    const pair=labels(a,top);
    const kit=(p,i)=>{
      const named=i===a.from||i===a.to,team=p.team?'away':'home';
      let tag='';
      if(named){
        const {dx,dy}=pair[Number(i===a.to)];
        tag='<path d="M0 0 L'+dx+' '+dy+'"/><g transform="translate('+dx+' '+dy+')">'+
          '<rect class="pb-tag" x="-34" y="-23" width="68" height="46" rx="11"/>'+
          '<text text-anchor="middle" y="12">'+p.num+'</text></g>';
      }
      return '<g data-pin="'+i+'" class="'+team+(named?' named':'')+(i===a.to?' target':'')+'">'+
        tag+(p.team?'<rect x="-14" y="-14" width="28" height="28" rx="5"/>':'<circle r="14"/>')+'</g>';
    };
    return '<svg class="pb-field" role="img" aria-label="'+words.from+copy(kid,'番から','ばんから')+words.to+
      copy(kid,'番へ ','ばんへ ')+words.noun+'" viewBox="48 '+(top-26)+' 904 '+(h+52)+'">'+
      '<g fill="#fff" opacity=".05">'+stripes+'</g><g fill="none" stroke="#ccfff3a1" stroke-width="3">'+
      '<rect x="85" y="'+top+'" width="830" height="'+h+'"/><path d="M500 '+top+'V'+bottom+'"/><circle cx="500" cy="344" r="'+circle+'"/>'+
      goal+'<g transform="translate(1000 0) scale(-1 1)">'+goal+'</g></g>'+
      '<path class="pb-run" d="'+trace(n,n+1)+'"/><path class="pb-flight" d="'+path+'"/>'+
      a.players.map((p,i)=>i!==a.from&&i!==a.to?kit(p,i):'').join('')+kit(a.players[a.from],a.from)+kit(a.players[a.to],a.to)+
      '<g data-pb-ball><circle r="10" stroke="#06162d" stroke-width="3" fill="white"/></g></svg>';
  }
  function markup(s,kid){
    if(!total(s))return '';
    const t=(a,b)=>copy(kid,a,b);
    const side=(i,name)=>'<button type="button" data-pb-side="'+i+'"'+(entries(s,i).length?'':' disabled')+'>'+
      '<i aria-hidden="true"></i>'+name+'<small>'+s.stats[i].completed+t('本','ほん')+'</small></button>';
    const arrow=i=>'<button type="button" data-pb-step="'+i+'" aria-label="'+(i<0?t('前のパス','まえの パス'):t('次のパス','つぎの パス'))+'">'+
      '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4"><path d="'+
      (i<0?'M15 5 8 12l7 7':'M9 5l7 7-7 7')+'"/></svg></button>';
    return '<section class="pass-book" aria-label="'+t('成功したパス','つながった パス')+'">'+
      '<div class="pb-sides" role="group" aria-label="'+t('チーム選択','チームを えらぶ')+'">'+side(0,'マリノス')+side(1,'ベイシティ')+'</div>'+
      '<div class="pb-summary" aria-live="polite"></div><div class="pb-pitch"></div>'+
      '<div class="pb-controls">'+arrow(-1)+'<button type="button" data-pb-play>'+
      '<svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 1L15 8L3 15Z" fill="currentColor"/></svg>'+
      t('動きを見る','うごきを みる')+'</button>'+arrow(1)+'</div><p class="pb-tip"></p></section>';
  }
  // Draw on demand, without a second simulation or persistent animation.
  function bind(root,s,kid){
    const region=root.querySelector('.pass-book');
    if(!region)return;
    const $=q=>region.querySelector(q);
    const render=$('.pb-pitch'),caption=$('.pb-summary'),tip=$('.pb-tip'),go=$('[data-pb-play]');
    const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let team=entries(s).length?0:1;
    const at=[0,1].map(t=>entries(s,t).length-1);
    let data,pins,ball,progress,raf,visibleEnd;
    const t=(a,b)=>copy(kid,a,b);
    function pose(v){
      let i=0;
      const time=data.duration*v;
      while(i+2<data.times.length&&data.times[i+1]<=time)i++;
      const a=data.samples[i],b=data.samples[i+1];
      const f=v===1?1:Math.min(1,Math.max(0,(time-data.times[i])/(data.times[i+1]-data.times[i]||1)));
      const read=j=>(a[j]+(b[j]-a[j])*f)/4;
      const put=(dot,n,scale=1)=>dot.setAttribute('transform','translate('+read(n)+' '+read(n+1)+') scale('+scale+')');
      for(const dot of pins)put(dot,3+2*Number(dot.dataset.pin));
      put(ball,0,1+Math.min(.7,read(2)/85));
      progress.style.transform='scaleX('+v+')';
    }
    function select(){
      cancelAnimationFrame(raf);
      const list=entries(s,team),i=at[team];
      data=list[i];
      const words=describe(s,data,kid);
      caption.innerHTML='<strong>'+words.from+' <span>→</span> '+words.to+'</strong><span>'+words.noun+'</span>'+
        '<small>'+words.time+'</small>';
      render.innerHTML=field(s,data,words,kid)+'<div class="pb-progress" aria-hidden="true"></div>';
      progress=$('.pb-progress');pins=region.querySelectorAll('[data-pin]');ball=$('[data-pb-ball]');
      const total=s.stats[team].completed;
      tip.innerHTML='<strong>'+(total>limit?t('直近','さいきん '):'')+(i+1)+' / '+list.length+'</strong><span>'+words.tip+'</span>';
      for(const button of region.querySelectorAll('[data-pb-side]'))
        button.setAttribute('aria-pressed',String(Number(button.dataset.pbSide)===team));
      for(const button of region.querySelectorAll('[data-pb-step]')){
        const next=i+Number(button.dataset.pbStep);
        button.setAttribute('aria-disabled',String(next<0||next>=list.length));
      }
      still();
    }
    function still(end=true){
      visibleEnd=end;
      pose(end?1:0);
      const label=reduced?.matches?(end?t('出す前を見る','だす まえ'):t('受けた所を見る','うけた ところ')):t('動きを見る','うごきを みる');
      go.lastChild.nodeValue=label;
    }
    function replay(){
      cancelAnimationFrame(raf);
      if(reduced?.matches){still(!visibleEnd);return}
      const duration=Math.max(1250,Math.min(4000,data.duration*1750));
      let began;
      const frame=now=>{
        if(!region.isConnected||!region.getClientRects().length||reduced?.matches){still();return}
        if(began==null)began=now;
        const f=Math.min(1,(now-began)/duration);
        if(f<1){pose(f);raf=requestAnimationFrame(frame)}
        else still();
      };
      raf=requestAnimationFrame(frame);
    }
    region.addEventListener('click',e=>{
      const button=e.target.closest('button');
      if(!button||button.disabled||button.getAttribute('aria-disabled')==='true')return;
      if(button.hasAttribute('data-pb-play'))return replay();
      if(button.dataset.pbStep)at[team]+=Number(button.dataset.pbStep);
      if(button.hasAttribute('data-pb-side'))team=Number(button.dataset.pbSide);
      select();
    });
    select();
  }
  return {attach,release,complete,entries,total,describe,labels,markup,bind};
})();
