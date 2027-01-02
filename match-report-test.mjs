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
// Retain the original fixtures. Add a scoreless match with saves at both
// ends now that the opposition can escape pressure in the seed 5 fixture.
const games=[play(4),play(5),play(2),play(1,true)];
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
console.log('✓ Real shot origins and goals, scoreless highlights, save playback, tabs and held keys');
