// Match notes live alongside the ten existing score lines. The optional
// video data is kept out of localStorage and out of the cache for the app.
window.MatchNotes=(()=>{
  'use strict';
  const fields=['shots','passes','completed','lofts','saves','fouls','steals','blocks','parries','time','added','reds','yellows'];
  const whole=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
  const range=(n,max)=>Number.isFinite(n)&&n>=0&&n<=max;
  const validScorer=p=>p&&whole(p.team,1)&&whole(p.num,99)&&range(p.clock,10000)&&whole(p.added,1000);
  const pairs=(a,max)=>Array.isArray(a)&&a.length<=max&&a.length%2===0&&
    a.every((n,i)=>whole(n,i%2?640:1000));
  const validArc=(arc,pairs)=>arc==null||(
    ['line','block','touch','catch','parry','bar','post','wide','high'].includes(arc.kind)&&
    whole(arc.ms,10000)&&Array.isArray(arc.cm)&&arc.cm.length===1+pairs/2&&
    arc.cm.length>=2&&arc.cm.every(n=>whole(n,3000)));
  const validRoute=a=>a&&whole(a.clock,10000)&&whole(a.added,1000)&&
    (a.speed==null||whole(a.speed,500))&&pairs(a.lead,80)&&pairs(a.ball,96)&&validArc(a.arc,a.ball.length);
  const validShot=p=>p&&whole(p.team,1)&&whole(p.num,99)&&range(p.x,1000)&&range(p.y,640)&&
    (p.route==null||validRoute(p.route));
  const bounded=(list,max,test)=>Array.isArray(list)&&list.length<=max&&list.every(test);
  function valid(row){
    const a=row?.note;
    return !!(a?.v===1&&typeof a.id==='string'&&/^[0-9a-z-]{8,64}$/.test(a.id)&&
      whole(a.drill,9)&&a.drill>0&&whole(a.light,2)&&whole(a.render,2)&&
      bounded(a.stats,2,r=>r&&fields.every(k=>range(r[k],10000)))&&a.stats.length===2&&
      a.stats[0].shots===row.shots&&bounded(a.shots,200,validShot)&&
      bounded(a.goals,100,validScorer)&&a.goals.filter(g=>g.team===0).length===row.home&&
      a.goals.filter(g=>g.team===1).length===row.away);
  }
  function capture(s,drill,cfg){
    const id=window.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.round(performance.now()*100);
    const stats=s.stats.map(t=>Object.fromEntries(fields.map(k=>[k,t[k]??0])));
    return {v:1,id,stats,drill:Number(drill),light:cfg.lighting??0,render:cfg.renderer??0,
      shots:s.shotLog.map((shot,i)=>{
        const {x,y,num,team,goal,chip}=shot,row={x,y,num,team,goal:!!goal,chip:!!chip};
        // Keep old notes readable and put a bound on the storage per game.
        const route=window.MatchReplay?.route?.(shot);
        if(i>=s.shotLog.length-32&&validRoute(route)){
          row.route={...route,lead:route.lead.slice(),ball:route.ball.slice()};
          if(route.arc)row.route.arc={...route.arc,cm:route.arc.cm.slice()};
        }
        return row;
      }),
      goals:s.goals.map(({team,num,own,clock,added})=>({team,num,own:!!own,clock,added:added||0}))};
  }

  // Keep a goal and a save from each of the last three completed matches.
  // Prefer the home side's plays. The whole match is never copied.
  function select(replay){
    if(!replay)return;
    const items=[...replay.clips].reverse(),saves=replay.saves||[];
    const goal=items.find(([,c])=>!c.team)||items[0];
    const save=saves.find(c=>!c.save.team)||saves.at(-1);
    if(!goal&&!save)return;
    return {goal,save};
  }
  function database(){
    return new Promise(resolve=>{
      let settled=false;
      const done=db=>{
        if(settled){db?.close();return}
        clearTimeout(timer);
        settled=true;resolve(db);
      };
      const timer=setTimeout(()=>done(null),4500);
      try{
        const key='pitch-note:replay:1:'+location.pathname;
        const open=indexedDB.open(key,1);
        open.onupgradeneeded=()=>open.result.createObjectStore('clips');
        open.onerror=open.onblocked=()=>done(null);
        open.onsuccess=()=>{
          const db=open.result;
          db.onversionchange=()=>db.close();
          done(db);
        };
      }catch{done(null)}
    });
  }
  const prefix=kid=>kid?'kid/':'adult/';
  async function store(kid,history,data){
    const db=await database();
    if(!db)return false;
    try{
      const head=prefix(kid),keep=history.slice(0,3).filter(valid).map(row=>head+row.note.id);
      return await new Promise(resolve=>{
        const tx=db.transaction('clips','readwrite');
        tx.oncomplete=()=>resolve(true);
        tx.onabort=()=>resolve(false);
        const table=tx.objectStore('clips');
        if(data&&valid(history[0]))table.put(data,keep[0]);
        const keys=table.getAllKeys();
        keys.onsuccess=()=>{
          for(const key of keys.result)if(typeof key==='string'&&key.startsWith(head)&&!keep.includes(key))table.delete(key);
        };
      });
    }finally{db.close()}
  }
  let saving=Promise.resolve();
  function save(kid,history,replay){
    const data=select(replay);
    const latest=history.slice(0,3);
    saving=saving.then(()=>store(kid,latest,data)).catch(()=>false);
    return saving;
  }
  function unpack(row,kid,pair){
    const clips=new Map(),saves=[];
    // A substitution or dismissal can change a lineup within the clip.
    const squad=list=>bounded(list,row.size*2,p=>p&&whole(p.team,1)&&whole(p.num,99))&&list.length>1;
    const stride=row.size===11?21:17;
    const frame=f=>f&&Number.isFinite(f.at)&&squad(f.squad)&&f.data instanceof Float32Array&&
      f.data.length===stride*f.squad.length&&Array.isArray(f.special)&&f.ball&&
      ['x','y','z','angle'].every(k=>Number.isFinite(f.ball[k]));
    const safe=c=>c&&c.kid===kid&&c.eleven===(row.size===11)&&whole(c.team,1)&&squad(c.squad)&&
      bounded(c.frames,300,frame)&&c.frames.length>1&&Number.isFinite(c.line)&&
      bounded(c.score,2,v=>whole(v,1000))&&c.score.length===2;
    if(Array.isArray(pair?.goal)){
      const [i,c]=pair.goal;
      const g=row.note.goals[i];
      if(whole(i,99)&&safe(c)&&g&&c.goal?.num===g.num&&c.team===g.team&&c.goal.clock===g.clock)clips.set(i,c);
    }
    if(safe(pair?.save)&&validScorer(pair.save.save))saves.push(pair.save);
    return {clips,saves};
  }
  async function read(kid,row){
    if(!valid(row))return;
    await saving;
    const db=await database();
    if(!db)return;
    try{
      const pair=await new Promise((resolve,reject)=>{
        const tx=db.transaction('clips','readonly');
        const request=tx.objectStore('clips').get(prefix(kid)+row.note.id);
        request.onsuccess=()=>resolve(request.result);
        request.onerror=()=>reject(request.error);
      });
      return unpack(row,kid,pair);
    }catch{return}
    finally{db.close()}
  }

  // A stalled storage request must not block the score or the back button.
  async function highlights(kid,row){
    let timer;
    try{
      return await Promise.race([read(kid,row),new Promise(resolve=>{timer=setTimeout(resolve,1600)})]);
    }finally{clearTimeout(timer)}
  }

  // All points come from the final shot log. The XI and the small pitch
  // share the goal lines but use different touchlines.
  function map(game){
    const top=game.size===11?window.PitchScale.top:82;
    const x=p=>Math.min(263,Math.max(7,7+(p.x-85)*256/830));
    const y=p=>Math.min(171,Math.max(7,7+(p.y-top)*164/(688-2*top)));
    const area='<path d="M7 37H48V141H7M7 65H22V113H7M48 72Q59 89 48 106"/>';
    const pts=[...game.note.shots].sort((a,b)=>Number(!!a.goal)-Number(!!b.goal));
    const marks=pts.map(p=>{
      const shape=p.team?'<path d="M0 -6 6 0 0 6 -6 0Z"/>':'<circle r="5.5"/>';
      return '<g transform="translate('+x(p)+' '+y(p)+')" fill="'+(p.team?'#ff924b':'#3eadff')+
        '" stroke="'+(p.goal?'white':'#072642')+'" stroke-width="'+(p.goal?2.1:1.4)+'">'+shape+'</g>';
    }).join('');
    return '<svg class="note-map" viewBox="0 0 270 178" aria-hidden="true">'+
      '<path fill="#057072" d="M0 0H270V178H0Z"/>'+
      '<path d="M21 0V178M77 0V178M133 0V178M189 0V178M245 0V178" stroke="#28a194" opacity=".32" stroke-width="28"/>'+
      '<g fill="none" stroke="#c4ffff" opacity=".64" stroke-width="1.3">'+
      '<path d="M7 7H263V171H7ZM135 7V171M7 77H2V101H7M263 77H268V101H263"/>'+
      '<circle cx="135" cy="89" r="22"/>'+area+'<g transform="translate(270) scale(-1 1)">'+area+'</g></g>'+marks+'</svg>';
  }
  function lead(game,i,kid,icon,level){
    const {home,away,shots,size,day,note}=game;
    const date=new Date(day*86400000);
    const txt=(a,b)=>kid?b:a;
    const [ours]=note.stats;
    const fmt=size+txt('対','たい')+size;
    const when=(date.getUTCMonth()+1)+'/'+date.getUTCDate();
    const result=home>away?txt('勝利','かち'):home===away?txt('引き分け','わけ'):txt('敗戦','まけ');
    const badge=window.FiveScreen.badge;
    return '<li class="has-note note-lead"><button data-recall="'+i+'" type="button" aria-haspopup="dialog">'+
      '<span class="note-summary"><span class="note-caption">'+when+'　'+fmt+'　'+level+'</span>'+
      '<span class="note-final">'+badge(0)+'<b>'+home+' – '+away+'</b>'+badge(1)+'<em>'+result+'</em></span>'+
      '<span class="note-stat"><b>シュート '+shots+'</b><b>'+txt('パス成功','パス せいこう')+' '+ours.completed+' / '+ours.passes+'</b></span>'+
      '<span class="note-read">'+txt('試合ノートを開く','しあいを みる')+icon('arrow',18)+'</span></span>'+map(game)+'</button></li>';
  }
  function link(game,i,kid,icon){
    if(!valid(game))return '';
    const date=new Date(game.day*86400000);
    const title=kid?'みる':'試合ノート';
    const label=(date.getUTCMonth()+1)+'/'+date.getUTCDate()+'　'+game.home+(kid?'たい':'対')+game.away+
      (kid?'の しあいを みる':'の試合ノートを開く');
    return '<button type="button" data-recall="'+i+'" aria-haspopup="dialog" aria-label="'+label+'">'+
      icon('field',18)+title+icon('right',15)+'</button>';
  }
  let dispose=()=>{};
  function mount(main,history,course,kid,icon){
    dispose();
    const host=main.querySelector('.pn-fixtures');
    if(!host||!history.some(valid))return;
    const txt=(a,b)=>kid?b:a;
    const hint=document.createElement('p');
    hint.className='notes-storage';
    hint.textContent=txt('試合ノートはこの端末に10試合分。直近3試合ではゴールとセーブを各1本まで保存します。',
      'この ブラウザで 10しあい みられるよ。さいきんの 3しあいは ゴールや セーブも のこるよ。');
    host.append(hint);
    const lifetime=new AbortController();
    let modal,live,button,cancelled=false;
    function close(){
      live?.abort();live=null;
      if(modal){
        if(modal.open)modal.close();
        modal.remove();modal=null;
      }
      if(button){
        button.removeAttribute('aria-busy');
        if(!cancelled&&button.isConnected)button.focus({preventScroll:true});
        button=null;
      }
    }
    host.addEventListener('click',async e=>{
      const b=e.target.closest('[data-recall]');
      if(!b||button)return;
      const index=+b.dataset.recall,row=history[index];
      if(!valid(row))return;
      button=b;b.setAttribute('aria-busy','true');
      const replay=index<3?await highlights(kid,row):null;
      if(cancelled||!b.isConnected){close();return}
      b.removeAttribute('aria-busy');
      const a=row.note,date=new Date(row.day*86400000);
      const s={eleven:row.size===11,score:[row.home,row.away],stats:a.stats,goals:a.goals,shotLog:a.shots,kid};
      const result=row.home===row.away?1:row.home>row.away?0:2;
      const practice=window.Playbook.drills[a.drill-1];
      const training='<a href="#play/'+course+'/'+a.drill+'">'+icon('field',18)+practice.title[+kid]+icon('arrow',15)+'</a>';
      const label=txt('戦績に戻る','きろくへ');
      const gamesLink='<button data-five="lobby" type="button">'+icon('left',17)+label+'</button>'+
        '<a data-five="go" href="#match/'+course+(s.eleven?'':'/small')+'">'+txt('次の試合へ','つぎの しあい')+icon('arrow',18)+'</a>';
      const format=(date.getUTCMonth()+1)+'/'+date.getUTCDate()+'　'+row.size+txt('対','たい')+row.size;
      const root=document.createElement('div');
      modal=document.createElement('dialog');
      modal.className='five-panel note-recall';
      main.append(modal);
      live=new AbortController();
      const {signal}=live;
      const reduced=matchMedia('(prefers-reduced-motion: reduce)');
      const archive={render:['auto','3d','2d'][a.render],lighting:['day','evening','night'][a.light]};
      FullTime.start({s,kid,badge:FiveScreen.badge,result,format,training,gamesLink,tip:practice.goal[+kid],
        modal,root,draw:{finish(){}},reduced,signal,replay,archive});
      modal.querySelector('[data-five="lobby"]').addEventListener('click',close,{signal});
      modal.querySelector('[data-note-return]').addEventListener('click',close,{signal});
      modal.addEventListener('close',close,{signal});
      modal.addEventListener('click',e=>{
        if(e.target.closest('a[href]'))modal.close();
      },{signal});
    },{signal:lifetime.signal});
    dispose=()=>{
      cancelled=true;lifetime.abort();close();dispose=()=>{};
    };
  }
  return {mount,lead,link,valid,capture,save,read,select,unpack,dispose:()=>dispose()};
})();
