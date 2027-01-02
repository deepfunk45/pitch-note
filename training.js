// Drill selection and an isolated demonstration on a perspective tactics board.
window.Training=(()=>{
  'use strict';
  const numbers=i=>String(i+1).padStart(2,'0');
  const groups=[1,1,2,2,2,1,2,2,3,3];
  let dispose=()=>{};
  function suggest(scores,day){
    const due=s=>s.due&&s.due<=day;
    for(const test of [s=>s.miss,due,s=>!s.wins,s=>s.wins<3]){
      const index=scores.findIndex(test);
      if(index>=0)return index;
    }
    return Math.max(0,day%scores.length);
  }
  const project=({x,y})=>[264+(x-500)*.505*(1+(y-344)*.00048),122+(y-344)*.36];
  function ground(){
    const line=points=>'M'+points.map(([x,y])=>project({x,y}).map(n=>n.toFixed(1)).join(' ')).join('L');
    const arc=(cx,cy,r,a=0,b=2)=>line(Array.from({length:33},(_,i)=>{
      const t=Math.PI*(a+i*(b-a)/32);
      return [cx+Math.cos(t)*r,cy+Math.sin(t)*r];
    }));
    const pitch=line([[85,84],[915,84],[915,604],[85,604]])+'Z';
    const bin=(x,w,y,h)=>line([[x,344-y],[x+w,344-y],[x+w,344+y],[x,344+y]])+(h?'Z':'');
    const bands=Array.from({length:6},(_,i)=>bin(85+830*i/6,830/12,260,true)).join('');
    const lines=[pitch,line([[500,84],[500,604]]),arc(500,344,87),bin(85,158,171),bin(915,-158,171),
      bin(85,61,109),bin(915,-61,109),arc(185,344,84,-.255,.255),arc(815,344,84,.745,1.255)].join('');
    return `<defs>
      <linearGradient id="pn-grass" x2="0" y2="1">
        <stop stop-color="#0b5865"/><stop offset=".55" stop-color="#07776c"/><stop offset="1" stop-color="#098369"/>
      </linearGradient>
      <pattern id="pn-mesh" patternUnits="userSpaceOnUse" width="5" height="5"><path d="M5 0H0V5" fill="none" stroke="#ccfaff" stroke-width=".9"/></pattern>
    </defs>
    <path d="${pitch}" fill="url(#pn-grass)"/>
    <path d="${bands}" fill="#73ffe4" opacity=".075"/>
    <path d="${lines}" fill="none" stroke="#a8f4ec" stroke-width="1.65" opacity=".69"/>
    <path d="${bin(85,-38,94,true)+bin(915,38,94,true)}" fill="url(#pn-mesh)" stroke="#ecffff" stroke-width="2.8"/>
    <path d="M33 18H495M10 228H518" stroke="#5ebfcb" stroke-width="3" stroke-dasharray="39 3 12 4" opacity=".42"/>
    <path d="M50 10H245M283 10H478" stroke="#75ffff" stroke-width="2" opacity=".16"/> `;
  }
  function badge({team,gk,num}){
    const colour=team?(gk?'#ffc444':'#ff7341'):(gk?'#7cf9bd':'#0759f2');
    const shape=team?'<rect x="-14" y="-14" width="28" height="28" rx="7"/>':'<circle r="15"/>';
    return `<g data-token><ellipse cy="11" rx="19" ry="9" fill="#042d36" opacity=".54"/>
      <g fill="#0b314a" transform="translate(0 4)">${shape}</g>
      <g fill="${colour}" stroke="#f5ffff" stroke-width="2.5">${shape}</g>
      <text text-anchor="middle" y="5.5" fill="${team||gk?'#071d36':'white'}" font-family="Arial,sans-serif" font-weight="900" font-size="16">${num}</text></g>`;
  }
  function board(svg,example){
    svg.innerHTML=ground()+`<path data-route fill="none" stroke-linecap="round" stroke-width="3.6"/>
      <path data-trail fill="none" stroke="#e6fffb" opacity=".57" stroke-linecap="round" stroke-width="3"/>`+
      example.shirts.map(badge).join('')+`<g data-orb><ellipse cy="5" rx="9" ry="5" fill="#04253c" opacity=".72"/>
        <circle r="8" fill="white" stroke="#05263c" stroke-width="1.75"/>
        <path d="M0-4 4-1 2 3H-2L-4-1Z" fill="#061e42"/></g>`;
    const tokens=svg.querySelectorAll('[data-token]'),ball=svg.querySelector('[data-orb]');
    const route=svg.querySelector('[data-route]'),trail=svg.querySelector('[data-trail]');
    const move=(el,p)=>el.setAttribute('transform','translate('+project(p).join(' ')+')');
    return (frame,index)=>{
      const positions=example.frames[frame],step=example.steps[index];
      positions.players.forEach((p,i)=>move(tokens[i],p));
      move(ball,positions.ball);
      const run=step.action==='run'||step.action==='dive';
      route.setAttribute('stroke',run?'#ffe061':'#f7ffff');
      route.setAttribute('stroke-dasharray',run?'none':'2 8');
      route.setAttribute('d',step.action==='ready'||frame===example.frames.length-1?'':'M'+project(step.origin)+'L'+project(step.target));
      const from=Math.max(frame-10,0);
      trail.setAttribute('d','M'+example.frames.slice(from,frame+1).map(t=>project(t.ball)).join('L'));
    };
  }

  function mount(main,{kid,rec,course,today,icon,stars}){
    dispose();
    const root=main.querySelector('.drill-library');
    if(!root||!window.DrillDemo?.preview)return;
    const txt=(a,b)=>kid?b:a;
    const grid=root.querySelector('.drill-grid');
    const keeper=root.querySelector('.keeper-extra');
    const scores=[...rec.scores,rec.keeper],catalog=[...window.Playbook.drills,window.Goalkeeping];
    const recommended=suggest(scores,today);
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    root.querySelector('h2').textContent=txt('練習場','れんしゅう');
    root.querySelector('.drill-explain').remove();
    const section=document.createElement('div');
    section.className='training';
    const categories=kid?['ぜんぶ','せめる','つなぐ','まもる']:['すべて','攻撃','パス','守備'];
    section.innerHTML=`<section class="training-view" aria-labelledby="train-title">
      <div class="training-top"><span class="training-slot"></span><div class="training-page">
        <button type="button" data-step="-1" aria-label="${txt('前の練習','まえの れんしゅう')}">${icon('left')}</button>
        <b></b>
        <button type="button" data-step="1" aria-label="${txt('次の練習','つぎの れんしゅう')}">${icon('right')}</button>
      </div></div>
      <div class="train-action">
        <div><h3 id="train-title" aria-live="polite"></h3><div class="training-stars"></div></div>
        <a class="train-go"><span>${txt('5本練習','やってみる')}</span>${icon('arrow',18)}</a>
      </div>
      <div class="train-field">
        <svg class="train-board" viewBox="0 0 528 240" aria-hidden="true"></svg>
        <div class="train-comment"><button type="button" data-animate></button>
          <span></span><b></b><i></i></div>
      </div>
      <p></p>
    </section>
    <div class="train-index"><div role="group" aria-label="${txt('練習の種類','れんしゅうの しゅるい')}" class="train-tabs">
      ${categories.map((name,i)=>`<button type="button" data-group="${i}" aria-pressed="${i===0}">${name}</button>`).join('')}
    </div></div>`;
    root.insertBefore(section,grid);
    section.querySelector('.train-index').append(grid);
    grid.append(keeper);
    const items=[...grid.children],groupsUI=[...section.querySelectorAll('[data-group]')];
    const view=section.querySelector('.training-view'),field=view.querySelector('.train-field');
    const get=q=>view.querySelector(q);
    const toggle=get('[data-animate]'),label=get('.train-comment span'),bar=get('.train-comment i');
    const go=get('.train-go'),svg=get('.train-board');
    let selected=-1,visible=items.map((e,i)=>i),group=0;
    let raf=0,check=0,playing=false,done=false,onscreen=false,last=0,elapsed=0,end=0;
    let example,draw,sequence,frame=-1,index=-1;
    const clips=new Map();
    function cancel(){
      cancelAnimationFrame(raf);raf=0;last=0;
    }
    function playback(enable){
      cancel();playing=enable;
      const name=done?txt('もう一度見る','もういちど みる'):playing?txt('見本を一時停止','おてほんを とめる'):txt('見本を再生','おてほんを みる');
      toggle.setAttribute('aria-label',name);
      toggle.title=name;
      toggle.innerHTML=icon(done?'again':playing?'pause':'play',18,true);
      if(playing&&onscreen)raf=requestAnimationFrame(tick);
    }
    function paint(){
      if(!example)return;
      const i=sequence.findIndex(s=>elapsed<s.end);
      const phase=i<0?sequence.length-1:i;
      const step=example.steps[phase],timing=sequence[phase];
      const p=Math.max(0,Math.min(1,(elapsed-timing.start)/timing.move));
      const n=step.at+Math.floor(p*step.frames);
      if(n!==frame||index!==phase){
        draw(n,phase);frame=n;
        bar.style.transform='scaleX('+(n/(example.frames.length-1))+')';
      }
      if(index!==phase||done){
        label.textContent=done?(selected===9?txt('セーブ成功','セーブ！'):selected===8?txt('ボール奪取','とれた！'):'ゴール！'):step.label;
        get('.train-comment b').textContent=phase+1+' / '+sequence.length;
        index=phase;
      }
    }
    function tick(now){
      raf=0;
      if(!onscreen||!playing||!view.isConnected)return;
      if(last&&!document.hidden)elapsed+=Math.min(100,now-last);
      last=now;done=elapsed>=end;
      paint();
      if(done)playback(false);
      else raf=requestAnimationFrame(tick);
    }
    function choose(i){
      if(i===selected)return;
      selected=i;
      const row=scores[i],d=catalog[i],title=d.title[+kid];
      const retry=!!row.miss||row.due&&row.due<=today;
      const hint=retry?txt('再挑戦','もういちど'):i===recommended?'おすすめ':categories[groups[i]];
      get('.training-slot').textContent=txt('プレー例','おてほん')+'　/　'+hint;
      get('.training-page b').textContent=numbers(visible.indexOf(i))+' / '+visible.length;
      get('h3').textContent=title;
      get('.training-stars').innerHTML=stars(window.Playbook.stars(row),icon);
      get('p').textContent=d.goal[+kid];
      go.href=items[i].getAttribute('href');
      go.setAttribute('aria-label',title+txt('を5本練習','　5ほん やってみる'));
      items.forEach((item,j)=>{
        if(i===j)item.setAttribute('aria-current','true');
        else item.removeAttribute('aria-current');
      });
      cancel();
      if(!clips.has(i))clips.set(i,window.DrillDemo.preview(i,kid));
      example=clips.get(i);field.hidden=!example;
      if(!example)return;
      draw=board(svg,example);
      elapsed=end=0;frame=index=-1;done=false;
      sequence=example.steps.map(step=>{
        const start=end+540,move=Math.max(440,step.frames*22);
        end=start+move;return {start,move,end};
      });
      paint();playback(!reduced.matches);
    }
    toggle.onclick=()=>{
      if(done){elapsed=0;done=false;index=-1;paint()}
      playback(!playing);
    };
    for(const b of view.querySelectorAll('[data-step]'))b.onclick=()=>{
      choose(visible[(visible.indexOf(selected)+Number(b.dataset.step)+visible.length)%visible.length]);
    };
    for(const b of groupsUI)b.onclick=()=>{
      group=Number(b.dataset.group);
      for(const btn of groupsUI)btn.setAttribute('aria-pressed',String(b===btn));
      visible=[];
      items.forEach((el,i)=>{
        el.hidden=!!group&&groups[i]!==group;
        if(!el.hidden)visible.push(i);
      });
      clearTimeout(check);
      const i=visible.includes(selected)?selected:visible.includes(recommended)?recommended:visible[0];
      selected=-1;choose(i);
    };
    const follow=matchMedia('(min-width: 820px)');
    items.forEach((item,i)=>{
      item.style.setProperty('--drill','"'+numbers(i)+'"');
      item.addEventListener('focus',()=>{if(follow.matches)choose(i)});
      item.addEventListener('pointermove',e=>{
        if(e.pointerType==='mouse'&&follow.matches&&selected!==i){
          clearTimeout(check);check=setTimeout(()=>choose(i),100);
        }
      });
      item.addEventListener('pointerleave',()=>clearTimeout(check));
    });
    const observer=window.IntersectionObserver&&new IntersectionObserver(entries=>{
      onscreen=entries.at(-1).isIntersecting;
      cancel();if(onscreen&&playing)raf=requestAnimationFrame(tick);
    });
    if(observer)observer.observe(field);
    else onscreen=true;
    const stop=()=>{if(reduced.matches)playback(false)};
    reduced.addEventListener?.('change',stop);
    dispose=()=>{
      cancel();clearTimeout(check);observer?.disconnect();
      reduced.removeEventListener?.('change',stop);
      dispose=()=>{};
    };
    choose(recommended);
  }
  return {mount,suggest,dispose:()=>dispose()};
})();
