// Formation and live views use the same shirt-to-slot mapping as the match.
window.MatchBoard=(()=>{
  'use strict';
  const Q=window.Squad,R=window.MatchRoles;
  function lineup(kid){
    const xi=Q.lineup(kid);
    return Q.slots.map(slot=>xi[slot.id]);
  }
  const label=(kid,index,member,system)=>R.code(index,system)+' '+R.name(index,kid,system)+' '+Q.tag(member,kid);
  // Keep the actual frozen locations as dots. Move the captions, never the dots.
  const place=p=>{
    const g=window.PitchScale;
    return {x:7+(p.x-g.left)*86/(g.right-g.left),y:9+(p.y-g.top)*82/(g.bottom-g.top)};
  };
  function captions(s,w,h){
    const pixel=p=>({x:p.x*w/100,y:p.y*h/100});
    const anchors=s.players.map(p=>pixel(place(p)));
    const blocks=[...anchors,pixel(place(s.ball))];
    const used=[];
    const dx=Math.min(47,w/5.5),dy=25;
    for(const p of anchors.slice(0,s.teams[0].length)){
      let best=null,score=Infinity;
      const attempt=(x,y)=>{
        if(x<dx/2||x>w-dx/2||y<dy/2||y>h-dy/2)return;
        let cost=(p.x-x)**2+1.2*(p.y-y)**2+(y>p.y?70:0);
        if(cost>=score)return;
        for(const box of used){
          if(Math.abs(x-box.x)<dx&&Math.abs(y-box.y)<dy)return;
        }
        for(const b of blocks){
          if(Math.abs(x-b.x)<dx/2+3&&Math.abs(y-b.y)<dy/2+3)cost+=b===p?100000:5000;
        }
        if(cost<score){score=cost;best={x,y,px:p.x,py:p.y}}
      };
      for(const offset of [0,-8,8,-16,16,-26,26]){
        for(const y of [-18,18,-31,31,0])attempt(p.x+offset,p.y+y);
      }
      if(score>1900){
        for(let y=dy/2;y<=h-dy/2;y+=5)for(let x=dx/2;x<=w-dx/2;x+=6)attempt(x,y);
      }
      used.push(best||{...p,px:p.x,py:p.y});
    }
    return used;
  }
  // Use the same frozen decisions as the players. Do not rerun the AI
  // when opening the board, toggling the view or rotating the phone.
  function assignments(s){
    const links=[];
    if(s.phase!=='play'||s.drill||s.kickoffTaker||s.setPiece||s.flight?.restart||
        (s.flight&&s.flight.kind!=='pass'))return links;
    if(s.possession===1){
      s.marking?.lanes.forEach((to,i)=>{
        const from=s.bySlot[0][i];
        if(from&&to&&to!==s.owner)links.push({from,to});
      });
    }else if(s.overlap){
      const {runner:from,target:to,wing}=s.overlap;
      if(from!==s.owner&&Math.hypot(from.x-to.x,from.y-to.y)>window.PitchScale.unit)
        links.push({from,to,run:from===wing?'inside':'outside'});
    }
    return links;
  }
  function instructions(kid,s){
    const links=assignments(s);
    if(!links.length)return '';
    const {run,from}=links[0],number=p=>p.num+(kid?'ばん':'番');
    const label=run?(kid?'みずいろの やじるし':'水色の矢印'):(kid?'きいろの てんせん':'黄色の点線でマーク');
    const text=run?number(from)+(run==='inside'?(kid?'が なかへ':'が内側へ'):(kid?'が そとへ':'が外を追い越す')):
      links.map(({from,to})=>number(from)+(kid?' → あいての ':' → 相手')+number(to)).join('　');
    return `<div class="xi-brief"><b>${label}</b>　${text}</div>`;
  }
  function vectors(s,w,h){
    return assignments(s).map(({from,to,run})=>{
      const a=place(from),b=place(to),x=a.x*w/100,y=a.y*h/100,u=b.x*w/100,v=b.y*h/100;
      const line=`M${x} ${y}L${u} ${v}`;
      if(!run)return `<path data-mark d="${line}" stroke="#ffe76c" stroke-dasharray="4 3"/>
        <circle cx="${u}" cy="${v}" r="6.5" stroke="#ffe76c"/>`;
      const angle=Math.atan2(v-y,u-x),d=Math.min(6,.55*Math.hypot(v-y,u-x));
      const tip=t=>`${u-d*Math.cos(t)} ${v-d*Math.sin(t)}`;
      return `<path data-run d="${line} M${tip(angle-.55)}L${u} ${v}L${tip(angle+.55)}"
        stroke="#8bf5ff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;
    }).join('');
  }
  // Use actual positions and the current formation, including dismissals.
  // Sort a copy across the pitch so two defenders swapping places do not
  // make a crossed polygon. The line is descriptive, not an offside call.
  function defenders(s){
    const slots=window.Formations?.read(s.system).rows[0]||[1,2,3,4];
    return slots.map(i=>s.bySlot[0][i]).filter(p=>p&&!p.sentOff).sort((a,b)=>a.y-b.y);
  }
  function defensiveLine(s,w,h){
    const backs=defenders(s);
    if(backs.length<2)return '';
    const points=backs.map(player=>{
      const p=place(player);
      return p.x*w/100+','+p.y*h/100;
    }).join(' ');
    return `<g data-back-line stroke-linejoin="round">
      <polyline points="${points}" stroke="#062440ab" stroke-width="5"/>
      <polyline points="${points}" stroke="#87d8ff" stroke-width="2.5"/></g>`;
  }
  function countBehind(s,kid){
    const backs=defenders(s),behind=backs.filter(p=>p.x<=s.ball.x).length;
    if(!backs.length)return kid?'いまの ばしょ':'現在の配置';
    return `<i class="xi-line-key" aria-hidden="true"></i>${kid?'ボールの うしろのDF':'ボールより後ろのDF'}　${behind} / ${backs.length}`;
  }
  function track(views,index,w,h){
    if(views.length<2)return '';
    const pts=views.map(frame=>frame.bySlot[0][index]).filter(Boolean).reverse().map(player=>{
      const p=place(player);
      return [p.x*w/100,p.y*h/100];
    });
    if(pts.length<2)return '';
    const path='M'+pts.map(p=>p.join(' ')).join('L');
    const [x,y]=pts.at(-1);
    return `<g data-track stroke-linejoin="round" stroke-linecap="round">
      <path d="${path}" stroke="#062440" stroke-width="5"/>
      <path d="${path}" stroke="#ffe765" stroke-width="2.5"/>
      ${pts.slice(0,-1).map(([u,v])=>`<circle cx="${u}" cy="${v}" r="2.5" stroke="#122338" fill="#ffe765"/>`).join('')}
      <circle cx="${x}" cy="${y}" r="7" stroke="#ffe765" stroke-width="2"/></g>`;
  }
  function fit(modal,s,views=[],index){
    const field=modal.querySelector('.is-snapshot .xi-pitch');
    if(!field)return;
    const w=field.clientWidth,h=field.clientHeight;
    if(w<1||h<1)return;
    const tags=captions(s,w,h);
    const leads=field.querySelector('svg');
    leads.setAttribute('viewBox','0 0 '+w+' '+h);
    const color=i=>R.color(s.teams[0][i].slot,s.system);
    leads.innerHTML=defensiveLine(s,w,h)+vectors(s,w,h)+track(views,index,w,h)+tags.map(({x,y,px,py},i)=>
      `<path d="M${px} ${py}L${x} ${y}" stroke="${color(i)}"/>
       <circle cx="${px}" cy="${py}" r="4" fill="${color(i)}" stroke="#102341"/>`).join('');
    field.querySelectorAll('button').forEach((button,i)=>{
      button.style.left=tags[i].x/w*100+'%';
      button.style.top=tags[i].y/h*100+'%';
    });
  }
  function board(kid,team,selected,live=null,system=live?.system||0){
    const txt=(a,b)=>kid?b:a;
    const form=window.Formations;
    const positions=live?live.bySlot[0].map(p=>p&&place(p)):system?form.slots(system):Q.slots;
    const dot=(p,cls)=>`<i class="${cls}" style="left:${p.x}%;top:${p.y}%" aria-hidden="true"></i>`;
    const rows=form?.read(system).rows||[[1,2,3,4],[6,5,7],[8,9,10]];
    const lines=rows.map(row=>row.filter(i=>team[i]));
    const units=['GK','DF','MF','FW'];
    const count=units.map(pos=>team.filter((p,i)=>p&&(system?form.group(system,i):Q.slots[i].pos)===pos).length);
    const colors=units.map(pos=>R.color(Q.slots.findIndex((slot,i)=>(system?form.group(system,i):slot.pos)===pos),system));
    const shape=lines.map(row=>row.length);
    // A phone in portrait has room for one column per line of the
    // formation. Keep the width within each line and track substitutions
    // by slot, including a missing shirt after a dismissal.
    // Wing-backs in 3-4-3 can be level with a winger. Leave room for
    // two full-length names along the same touchline.
    const columns=[[10,34,58,82],[10,30,50,70,90],[10,34,58,86]][system];
    const compact=!live&&positions.map((p,i)=>({
      x:columns[1+rows.findIndex(row=>row.includes(i))],y:p.y
    }));
    const strokes=points=>lines.filter(row=>row.length>1).map(row=>
      `<polyline points="${row.map(i=>points[i].x+','+points[i].y).join(' ')}" stroke="${R.color(row[0],system)}"/>`).join('');
    const svg=live?'<svg class="xi-leads" aria-hidden="true"></svg>'+live.teams[1].map(p=>dot(place(p),'xi-opponent')).join(''):
      `<svg class="xi-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <g class="xi-normal">${strokes(positions)}</g><g class="xi-compact">${strokes(compact)}</g></svg>`;
    const buttons=team.map((p,i)=>{
      if(!p)return '';
      const pos=positions[i],name=kid?p.kana:p.short;
      const x=live?`left:${pos.x}%`:`--column:${compact[i].x}%;left:var(--line-x,${pos.x}%)`;
      return `<button type="button" class="xi-player" style="--role:${R.color(i,system)};${x};top:${pos.y}%" data-role-slot="${i}"
          aria-label="${label(kid,i,p,system)}" aria-pressed="${i===selected}">
          ${live?'':window.Shirts?.uniform||''}<span><b>${R.code(i,system)}</b><strong>${p.num}</strong></span>${live?'':`<small data-length="${name.length}">${name}</small>`}</button>`;
    }).join('');
    return `<div class="xi-field ${live?'is-snapshot':''}" data-xi-system="${system}">
        <div class="xi-caption"><strong>${live?countBehind(live,kid):shape.join('-')}</strong>
        <span>${!live?txt('選手をタップ','せんしゅを タップ')+'　':''}${txt('攻撃','せめ')} →</span></div>
        <div class="xi-pitch">${svg}${buttons}${live?dot(place(live.ball),'xi-ball'):''}</div>
        <div class="xi-key">${units.map((pos,j)=>`<span><b style="color:${colors[j]}">${pos}</b>${txt(['1人','守備 ','中盤 ','攻撃 '][j],['1にん','まもり ','なか ','せめ '][j])+(j?count[j]:'')}</span>`).join('')}</div>
      </div>`;
  }
  function detail(kid,i,p,expanded=false,system=0){
    const txt=(a,b)=>kid?b:a;
    return `<div class="xi-detail">
      ${window.PlayerPortrait?.render(p,{small:true})||''}
      <div class="xi-name"><b style="color:${R.color(i,system)}">${R.code(i,system)}</b><strong>${R.name(i,kid,system)}</strong>
        <span>${p.num} ${kid?p.kana:p.name}</span></div><p>${R.job(i,kid,system)}</p>
      ${expanded?`<div class="xi-assign"><div><b>${txt('攻撃','せめ')}</b>${R.attack(i,kid,system)}</div>
        <div><b>${txt('守備','まもり')}</b>${R.defend(i,kid,system)}</div></div>`:''}
    </div>`;
  }
  // A whistle freezes play until the user returns, even while the board is toggled.
  function timeline(kid,views,step){
    if(views.length<2)return '';
    return `<div class="xi-time" role="group" aria-label="${kid?'うごきを みる':'直前の動きを見る'}">
      ${views.map((frame,i)=>`<button type="button" data-step-back="${i}" aria-pressed="${step===i}"${kid&&i?' aria-label="'+frame.ago+'びょうまえ"':''}>${i?frame.ago+(kid?'びょう':'秒前'):(kid?'いま':'今')}</button>`).reverse().join('')}
    </div>`;
  }
  function inspect(kid,s,index,live,system=s.system||0,views=[],step=0){
    const txt=(a,b)=>kid?b:a,team=s.bySlot[0].map(p=>p?.member);
    const view=views[step]||s;
    // A pending change of system takes effect on resume. Only preview it
    // on the formation tab, never on recorded positions.
    const shown=live?s.system||0:system;
    if(!team[index])index=s.user.slot;
    return `<div class="xi-inspect"><div class="xi-inspect-head"><h2 id="five-status">ポジション</h2>
      <button type="button" data-five="continue" autofocus>${txt('試合に戻る','つづける')} ▶</button></div>
      <div class="xi-views"><div class="xi-switch" role="group" aria-label="${txt('配置を比較','くらべる')}">
        <button type="button" data-snapshot="0" aria-pressed="${!live}">${(s.system||0)===system?txt('基本配置','きほん'):txt('変更後の配置','つぎの ならび')}</button>
        <button type="button" data-snapshot="1" aria-pressed="${live}">${step?txt('直前の配置','さっき'):txt('現在の配置','いま')}</button>
      </div><span>${live?txt('橙は相手、白はボール','オレンジが あいて')+(views.length>step+1?'<br>'+txt('黄色の実線は選手の動き','きいろは うごいた みち'):''):txt('右に攻める時は上が左サイド','うえが ひだりサイド')}</span></div>
      <div class="xi-inspect-grid"><div data-diagram>${board(kid,team,index,live?view:null,shown)}${live?timeline(kid,views,step)+instructions(kid,view):''}</div>
        <div class="xi-notes" aria-live="polite">${detail(kid,index,team[index],true,shown)}
          <button type="button" data-controlled>${txt('操作中の選手へ','じぶんの せんしゅへ')}　${Q.tag(s.user.member,kid)}</button>
        </div></div></div>`;
  }
  return {lineup,board,detail,inspect,fit,captions};
})();
