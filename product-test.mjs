// Local-only checks for separate study and game hubs, profiles and resumable sessions.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
const values=new Map();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)
}});
for(const name of ['intro','advanced','kids','tactics','strategy','practice','playbook','squad','goalkeeping','soccer','journey','homeart','home','match']){
  await import('./'+name+'.js');
}
const {Journey:J,Playbook:B,Soccer:S,practice:P,Club}=window;
const state={intro:P.restore(),advanced:P.restore(),kids:P.restore(),tactics:P.restore()};
const day=P.today();
const links=html=>Array.from(html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g),m=>m[1]);
const current=html=>links((html.match(/<a\b[^>]*aria-current="page"[^>]*>/g)||[]).join(''));
function hub(view,c,profile=state){
  const main={},kid=P.isKid(c);
  Club[view](main,kid,profile,c,()=>'<svg/>');
  const html=main.innerHTML;
  assert(!html.includes('undefined'),view+' '+c);
  if(kid)assert.doesNotMatch(html,/\p{Script=Han}/u);
  if(view==='home')assert.deepEqual(links(html),['#match/'+c+'/quick','#match/'+c,'#games/'+c,'#study/'+c,'#records/'+c+'/11']);
  if(view==='study')assert.doesNotMatch(html,/#(games|play|match)\/|data-act="shirts"/);
  if(view==='games')assert.doesNotMatch(html,/#(study|learn|quiz|terms|saved)\//);
  return html;
}
for(const c of Object.keys(state)){
  const kid=P.isKid(c),tracks=kid?['tactics','kids']:['intro','advanced'];
  const home=hub('home',c);
  assert.match(home,/<dd>0<small> \/ 24<\/small>/);
  assert.match(home,/<dd>0<small> \/ 30<\/small>/);
  assert.equal((home.match(/aria-current="date"/g)||[]).length,1);
  const study=hub('study',c);
  assert.deepEqual(links(study).filter(h=>h.startsWith('#study/')),tracks.map(t=>'#study/'+t));
  assert.deepEqual(current(study),['#study/'+c]);
  assert(links(study).includes('#terms/'+c)&&links(study).includes('#saved/'+c));
  assert.equal(study.includes('data-act="shape"'),kid);
  assert.deepEqual(links(study).filter(h=>h.startsWith('#learn/')),
    ['#learn/'+c+'/1',...window[c].map((_,i)=>'#learn/'+c+'/'+(i+1))]);
  assert.equal((study.match(/class="chapter"/g)||[]).length,c==='intro'?4:3);
  const games=hub('games',c);
  assert.deepEqual(links(games),['#match/'+c,'#play/'+c+'/mix',
    ...B.drills.map((_,i)=>'#play/'+c+'/'+(i+1)),'#play/'+c+'/9/keeper']);
  assert.equal((games.match(/class="drill-tile"/g)||[]).length,9);
  assert(games.includes('data-act="shirts"'));
  assert.doesNotMatch(Match.menu(c),/#(study|learn|quiz|terms|saved)\//);

  // A saved scene belongs to its own lesson. A quiz in progress or due review takes priority.
  const r=P.restore({last:3,frame:1});
  function expectNext(type,page,path){
    const href='#'+page+'/'+c+'/'+path;
    assert.equal(Club.nextLesson(c,r).type,type);
    const markup=hub('study',c,{...state,[c]:r});
    assert(markup.includes('class="next-study" href="'+href+'"'),c+' '+type);
  }
  expectNext('resume','learn','4/step1');
  r.retry=[9];
  expectNext('resume','learn','4/step1');
  r.retry=[];
  r.frame=2;
  expectNext('resume','learn','4/step2');
  P.mark(r,3,0,true,day);
  expectNext('quiz','quiz',4);
  P.mark(r,3,1,true,day);
  expectNext('next','learn',5);
  r.review[3].when=day;
  expectNext('review','quiz',4);
  P.mark(r,6,0,false,day);
  expectNext('review','quiz',7);
  assert.equal(P.restore({frame:3}).frame,0);
  assert.equal(Club.nextLesson(c,state[c]).type,'first');
}
for(const kid of [false,true]){
  const c=kid?'kids':'intro';
  const plan=J.plan(kid,state,c);
  assert.equal(plan.type,0);
  assert.equal(plan.mask,0);
  J.note(kid,state,c,'lesson',1);
  assert.match(hub('home',c),/class="is-today is-active"/);
  J.note(kid,state,c,'play',0,false);
  J.note(kid,state,c,'quiz',0,false);
  assert.equal(J.plan(kid,state,c).mask,0);
  J.note(kid,state,c,'lesson',0);
  J.note(kid,state,c,'quiz',0);
  J.note(kid,state,c,'play',0);
  assert.equal(J.plan(kid,state,c).mask,7);
  assert.equal(J.plan(kid,state,c).wins,1);
  if(!kid)assert.equal(J.plan(true,state,'kids').mask,0);

  const s=S.make(2,12345,kid,2,true);
  assert.equal(J.resume(kid),null);
  const result={seed:4,rank:0,live:true,kind:'goal',time:112};
  J.checkpoint(s,c,null,[0,2],[true],[result]);
  const pending=J.resume(kid);
  assert.equal(pending.seed,s.seed);
  assert.deepEqual(pending.details,[result]);
  assert.equal(pending.history.length,2);
  assert.equal(J.resume(kid,day+1),null);
  assert(links(hub('games',c)).includes('#play/'+c+'/mix/resume'));
  assert(!hub('games',kid?'intro':'kids').includes('/resume'));
  assert(!hub('home',c).includes('/resume')&&!hub('study',c).includes('/resume'));
  J.checkpoint(s,c,2,[2,2],[false,true],[{...result,kind:'save'},result]);
  assert.equal(J.resume(kid).solo,2);
  assert(links(hub('games',kid?'tactics':'advanced')).includes('#play/'+c+'/3/resume'));
  J.checkpoint(s,c,2,[2,2,2,2,2],[true,true,true,true,true],Array(5).fill(result));
  assert.equal(J.resume(kid),null);
  assert(!hub('games',c).includes('/resume'));
  const storage=J.key(kid)+':set';
  values.set(storage,'{');
  assert.equal(J.resume(kid),null);
  values.set(storage,JSON.stringify({...pending,details:[{...result,seed:'bad'}]}));
  assert.equal(J.resume(kid),null);
  values.delete(storage);
  state[c].retry=[4];
  assert.equal(J.plan(kid,state,c).i,0);
  const tomorrow=J.plan(kid,state,c,day+1);
  assert.equal(tomorrow.i,4);
  assert.equal(tomorrow.mask,0);
  assert.equal(tomorrow.days[day].mask,7);
  state[c].retry=[];
  assert.equal(J.read(kid,day+92)[day],undefined);

  // After the introductory assist the player needs to read the keeper.
  let neutral=0,aimed=0;
  for(let i=0;i<180;i++){
    const seed=(Math.imul(2654435761,i)+2831)>>>0;
    for(const manual of [true,false]){
      const trial=S.make(0,seed,kid,kid?2:1,true);
      assert(S.pickSide(trial));
      const side=trial.gk.y<344?1:-1;
      const y=S.stickAim(trial,manual?side:0);
      if(!manual)assert.equal(y,344);
      S.shoot(trial,y);S.advance(trial,2);
      if(trial.end.win){if(manual)aimed++;else neutral++}
    }
  }
  assert(aimed>165&&neutral<40);
}
// A new tactical track has separate lessons but shares its child's match history.
assert.equal(J.plan(true,state,'tactics').c,'kids'); // keep today's started menu
values.delete(J.key(true));
J.plan(true,state,'kids');
const tactics=J.plan(true,state,'tactics');
assert.equal(tactics.c,'tactics'); // can replace an untouched assignment
assert.equal(tactics.type,2);
assert(links(hub('study','tactics')).includes('#learn/tactics/1'));
J.note(true,state,'tactics','lesson',0);
assert.equal(J.plan(true,state,'kids').mask,1);
assert.equal(J.plan(true,state,'kids').c,'tactics');
P.mark(state.tactics,0,0,true,day);
P.mark(state.tactics,0,1,true,day);
assert(P.complete(state.tactics,0));
assert(!P.complete(state.kids,0));
assert.match(hub('home','kids'),/<dd>1<small> \/ 24<\/small>/);
assert.match(hub('home','intro'),/<dd>0<small> \/ 24<\/small>/);
assert.match(hub('study','kids'),/さくせん<small>1\/12<\/small>/);
assert.match(hub('study','kids'),/きほん<small>0\/12<\/small>/);
assert.equal(J.plan(true,state,'tactics',day+1).i,0);
assert.equal(B.lessonFor('tactics',7),'tactics/8');
B.byLesson.tactics.forEach((id,i)=>assert.equal(B.lessonFor('tactics',id,i),'tactics/'+(i+1)));
assert.equal(B.lessonFor('kids',7),null);
assert.equal(B.lessonFor('advanced',7),'intro/3');

// Exercise the hash router with only the shell DOM. Games need no canvas for the nav check.
{
  const nodes=new Map(),handlers={};
  function querySelector(selector){
    if(selector==='.play')return null;
    if(!nodes.has(selector))nodes.set(selector,{
      focus(){},addEventListener(){},querySelector(){return null},
      setAttribute(name,value){this[name]=value},getAttribute(name){return this[name]}
    });
    return nodes.get(selector);
  }
  globalThis.document={querySelector,body:{classList:{toggle(){}},dataset:{}},addEventListener(){}};
  globalThis.location={hash:'#home/intro'};
  globalThis.FiveScreen={dispose(){},start(){}};
  globalThis.Match={...window.Match,start(){}};
  window.addEventListener=(name,handler)=>{handlers[name]=handler};
  window.scrollTo=()=>{};
  values.set('pitch-note:v1',JSON.stringify({advanced:{last:4,frame:2},tactics:{last:1,frame:1}}));
  await import('./app.js');
  for(const [c,other,frame] of [['advanced','intro','5/step2'],['tactics','kids','2/step1']]){
    for(const [route,section] of [['study/'+c,'study'],['home/'+c,'home'],['games/'+c,'games'],
      ['play/'+other+'/2','games'],['match/'+other,'games'],['study/'+c,'study']]){
      location.hash='#'+route;
      handlers.hashchange();
      const nav=querySelector('#nav').innerHTML;
      assert.deepEqual(links(nav),['#home/'+c,'#games/'+c,'#study/'+c,'#records/'+c]);
      assert.deepEqual(current(nav),['#'+section+'/'+c]);
      if(section==='study')assert(links(querySelector('#main').innerHTML).includes('#learn/'+c+'/'+frame));
    }
  }
}
values.set(J.key(false),'bad JSON');
assert.deepEqual(J.read(false),{});
Object.defineProperty(globalThis,'localStorage',{get(){throw Error('unavailable')}});
assert.equal(J.note(false,state,'intro','lesson',0),false);
assert.equal(J.plan(false,state,'intro').mask,1);
console.log('✓ Home, study and game isolation, course tabs, lesson and game resume, profiles, diary, storage and deliberate aim.');
