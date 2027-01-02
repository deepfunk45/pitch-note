// Play an actual scoreless draw and a match with goals. Exercise both
// panels and the replay UI without a browser, using an inert canvas.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const file of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','broadcast','match','match-replay','full-time'])await import('./'+file+'.js');
const play=(seed,small=false)=>{
  const members=Object.values(Squad.lineup(false));
  const s=Five.make(false,1,30,small?members.slice(0,5):members,Math.imul(2654435761,seed)+2831);
  const replay=MatchReplay.recorder(s),wait=.75+seed*.115;
  Five.start(s);Five.setTempo(s,1.25);
  for(let i=0;i<6500&&s.phase!=='end';i++){
    if(s.phase==='half'){replay.tick();Five.start(s)}
    if(s.phase==='play'&&s.owner===s.user&&s.held>wait){
      const a=s.kickoffTaker?{kind:'pass'}:Five.suggestion({...s,level:0});
      if(a||s.held>wait+.32)Five.kick(s,a?.kind||'pass',0);
    }
    Five.advance(s,1/30,null,replay.tick);
  }
  replay.tick();
  assert.equal(s.phase,'end');
  for(const team of [0,1]){
    const shots=s.shotLog.filter(p=>p.team===team);
    assert.equal(shots.length,s.stats[team].shots);
    assert.equal(shots.filter(p=>p.goal).length,s.score[team]);
    assert(shots.every(p=>p.x>70&&p.x<930&&p.y>60&&p.y<627));
  }
  return {s,replay};
};
const events=new EventTarget();
window.addEventListener=events.addEventListener.bind(events);
let focus,scene,frame=0;
globalThis.makeFiveField=()=>Object.assign(data=>{scene=data},{resize(){}});
globalThis.PlayPad=()=>({poll:()=>({down:[]}),reset(){}});
globalThis.requestAnimationFrame=()=>++frame;
globalThis.cancelAnimationFrame=()=>{};
class Node extends EventTarget{
  dataset={};classList=new Set();children=new Map();
  constructor(){super();this.classList.remove=this.classList.delete}
  querySelector(key){
    if(!this.children.has(key))this.children.set(key,new Node());
    return this.children.get(key);
  }
  querySelectorAll(key){return [this.querySelector(key+'0'),this.querySelector(key+'1')]}
  closest(key){return this.hit===key?this.querySelector(key):null}
  setAttribute(key,val){this[key]=val}
  removeAttribute(key){delete this[key]}
  getAttribute(key){return this[key]}
  showModal(){}
  focus(){focus=this}
}
// Keep the scoring draw in seed 4 as well as a scoreless fixture
// with two saves, so both result paths exercise real match footage.
const games=[play(3),play(5),play(2),play(1,true),play(4)];
assert.deepEqual(games[4].s.score,[1,1]);
assert.deepEqual(games[0].s.score,[0,0]);
assert.equal(games[0].replay.saves.length,2);
assert(games[1].s.goals.length>0);
for(const {s,replay} of games)for(const kid of [false,true]){
  const snapshot=JSON.stringify([s.shotLog,s.score,s.stats,s.players]);
  const modal=new Node(),root=new Node(),ctrl=new AbortController(),signal=ctrl.signal;
  const report=modal.querySelector('.ft-report'),review=modal.querySelector('.ft-review');
  const result=s.score[0]===s.score[1]?1:s.score[0]>s.score[1]?0:2;
  FullTime.start({s,kid,root,modal,draw:{finish(){}},reduced:{matches:true},signal,
    badge:()=>'',format:'XI',tip:'tip',training:'',gamesLink:'',replay,result});
  assert(!/undefined|NaN/.test(modal.innerHTML));
  assert.equal((modal.innerHTML.match(/class="(away|home)( scored)?"/g)||[]).length,s.shotLog.length);
  assert.equal((modal.innerHTML.match(/ scored"/g)||[]).length,s.goals.length);
  const home=s.shotLog.filter(p=>!p.team);
  if(s.eleven&&home.length){
    const n=home.filter(p=>PitchScale.goalDistance(p)<=22).length;
    assert(modal.innerHTML.includes((kid?'22mまで ':'22m以内 ')+n+' / '+home.length));
    for(const p of s.shotLog)assert(modal.innerHTML.includes(Math.round(PitchScale.goalDistance(p,p.team))+'m</title>'));
  }else assert.doesNotMatch(modal.innerHTML,/22m/);
  if(kid)assert.doesNotMatch(modal.innerHTML,/\p{Script=Han}/u);
  const tabs=report.querySelectorAll('[data-ft-tab]'),views=report.querySelectorAll('[data-ft-view]');
  report.hit='[data-ft-tab]';
  for(const i of [0,1]){
    const key=i?'map':'stats';
    tabs[i].dataset.ftTab=key;views[i].dataset.ftView=key;
  }
  for(const i of [1,0]){
    report.children.set(report.hit,tabs[i]);report.dispatchEvent(new Event('click'));
    assert(!views[i].hidden&&views[1-i].hidden);
    assert.equal(tabs[i]['aria-pressed'],'true');
  }
  for(const [index,clip] of replay.saves.entries()){
    const key=-index-1;
    assert(modal.innerHTML.includes('data-ft-watch="'+key+'"'));
    report.hit='[data-ft-watch]';
    const trigger=report.querySelector(report.hit);
    trigger.dataset.ftWatch=String(key);trigger.setAttribute('aria-label','save');
    report.dispatchEvent(new Event('click'));
    assert(!review.hidden&&report.inert);
    assert.equal(scene.phase,'replay');assert.equal(scene.scorer,1-clip.save.team);
    review.querySelector('[data-ft-return]').dispatchEvent(new Event('click'));
    assert(review.hidden&&!report.inert&&focus===trigger);
  }
  for(const key of ['Enter',' ']){
    const event=new Event('keydown',{cancelable:true});
    Object.assign(event,{key,repeat:true});modal.dispatchEvent(event);
    assert(event.defaultPrevented);
  }
  ctrl.abort();
  assert.equal(JSON.stringify([s.shotLog,s.score,s.stats,s.players]),snapshot);
}
// Spot selection uses true kick coordinates in either half. Two kicks
// from precisely the same spot remain reachable using the button pair.
globalThis.DOMPoint=class{
  constructor(x,y){this.x=x;this.y=y}
  matrixTransform(m){return {x:this.x*m.a+m.e,y:this.y*m.d+m.f}}
};
for(const kid of [true,false])for(const eleven of [false,true])for(const n of [0,1,3]){
  const shotLog=[{team:1,num:10,x:168,y:344},{team:0,num:9,x:832,y:344,goal:true},
    {team:0,num:40,x:832,y:344}].slice(0,n);
  if(n===3){
    shotLog[1].route={lead:[680,313,720,340],ball:[850,344,916,344],clock:29,added:0};
    shotLog[2].route={lead:[],ball:[870,355],clock:60,added:1};
    if(eleven){
      shotLog[1].route.speed=91;shotLog[2].route.speed=102;
      shotLog[1].route.arc={kind:'line',cm:[11,114,106],ms:393};
      shotLog[2].route.arc={kind:'parry',cm:[11,94],ms:163};
    }
  }
  const s={shotLog,eleven,score:[+(n>1),0],goals:n>1?[{team:0,clock:30,num:9}]:[],
    stats:[0,1].map(team=>({shots:shotLog.filter(p=>p.team===team).length,time:25,saves:0,completed:0,passes:0,lofts:0,fouls:0}))};
  const modal=new Node(),root=new Node(),ctrl=new AbortController();
  const before=JSON.stringify(s);
  FullTime.start({s,kid,root,modal,draw:{finish(){}},reduced:{matches:true},signal:ctrl.signal,
    badge:()=>'',format:'XI',tip:'tip',training:'',gamesLink:'',result:n>1?0:1});
  const html=modal.innerHTML;
  assert.equal(html.includes('class="ft-selection"'),n>0);
  assert.equal(html.includes('data-ft-shot='),n>1);
  if(kid)assert.doesNotMatch(html,/\p{Script=Han}/u);
  if(n<2){ctrl.abort();continue}
  assert.match(html,/data-index="1"/);
  assert.match(html,/class="ft-scored"/);
  assert.match(html,/class="ft-lead"/);
  assert.match(html,/class="ft-flight"/);
  assert.match(html,/>0:29</);
  assert.equal(html.includes('91 km/h'),eleven);
  assert.equal(html.includes('1.1m'),eleven);
  assert.equal(html.includes('0.39'),eleven);
  const map=modal.querySelector('.ft-report').querySelector('.ft-map');
  const row=map.querySelector('.ft-attempts'),pitch=map.querySelector('svg');
  const caption=map.querySelector('.ft-selection'),cursor=map.querySelector('.ft-target');
  row.dataset.index='1';row.hit='[data-ft-shot]';
  const step=row.querySelector(row.hit);
  step.dataset.ftShot='1';step.focus();row.dispatchEvent(new Event('click'));
  assert.equal(row.dataset.index,'2');assert.equal(focus,step);
  assert.match(caption.innerHTML,/>40<\/span>/);
  const path=map.querySelector('.ft-trace'),meta=map.querySelector('.ft-trace-info');
  assert(!path.innerHTML.includes('ft-lead'));
  assert(path.innerHTML.includes('ft-flight'));
  assert(meta.innerHTML.includes('1:00 +1'));
  assert.equal(meta.innerHTML.includes('102 km/h'),eleven);
  assert.equal(caption.innerHTML.includes('10.5m'),eleven);
  assert.equal(cursor.transform,'translate(378 136)');
  row.dispatchEvent(new Event('click'));assert.equal(row.dataset.index,'0');
  assert.match(caption.innerHTML,/ベイシティ/);
  assert.equal(path.innerHTML,'');
  assert(meta.innerHTML.includes(kid?'ばしょ のみ':'位置のみ'));
  assert.equal(map.querySelector('.ft-profile').innerHTML,'');
  const key=Object.assign(new Event('keydown',{cancelable:true}),{key:'ArrowLeft'});
  row.dispatchEvent(key);assert(key.defaultPrevented);assert.equal(row.dataset.index,'2');
  pitch.getScreenCTM=()=>({a:.5,d:.5,e:80,f:35});
  const tap=x=>pitch.dispatchEvent(Object.assign(new Event('click'),{clientX:x,clientY:103}));
  tap(180);assert.equal(row.dataset.index,'2');
  tap(120);assert.equal(row.dataset.index,'0');
  assert.equal(cursor.transform,'translate(42 136)');
  tap(269);assert.equal(row.dataset.index,'1');
  assert.match(caption.innerHTML,/ゴール！/);
  assert(path.innerHTML.includes('ft-lead')&&meta.innerHTML.includes('0:29'));
  const pick=cursor.querySelector('.ft-pick');
  assert.match(pick.innerHTML,/stroke="white"/);
  tap(269);assert.equal(row.dataset.index,'2');
  assert(!pick.innerHTML.includes('white'));
  assert.equal(caption.innerHTML.includes(kid?'はじいた':'GKが弾く'),eleven);
  assert.equal(map.querySelector('.ft-profile').innerHTML.includes('0.16'),eleven);
  tap(269);assert.equal(row.dataset.index,'1');
  ctrl.abort();tap(101);assert.equal(row.dataset.index,'1');
  assert.equal(JSON.stringify(s),before);
}
console.log('✓ Shot origins, tap and keyboard selection, overlapping attempts, scoreless highlights, save playback and tabs');
