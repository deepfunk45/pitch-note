// Local-only checks for both profiles, daily menu, navigation data and resumable sets.
import assert from 'node:assert/strict';
globalThis.window={};
const values=new Map();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)
}});
for(const name of ['intro','advanced','kids','tactics','strategy','practice','playbook','squad','goalkeeping','soccer','journey','homeart','home']){
  await import('./'+name+'.js');
}
const {Journey:J,Playbook:B,Soccer:S,practice:P}=window;
globalThis.Match={icon:()=>''};
const state={intro:P.restore(),advanced:P.restore(),kids:P.restore(),tactics:P.restore()};
const day=P.today();
for(const kid of [false,true]){
  const c=kid?'kids':'intro';
  const plan=J.plan(kid,state,c);
  assert.equal(plan.type,0);
  assert.equal(plan.mask,0);
  const main={};
  window.Club.home(main,kid,state,c,()=>'<svg/>');
  assert(main.innerHTML.includes('#play/'+c+'/1/demo'));
  assert.equal((main.innerHTML.match(/class="drill-tile"/g)||[]).length,9);
  assert.equal((main.innerHTML.match(/class="today-step/g)||[]).length,4);
  assert(!main.innerHTML.includes('undefined'));
  J.note(kid,state,c,'lesson',1);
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
  J.checkpoint(s,c,2,[2,2],[false,true],[{...result,kind:'save'},result]);
  assert.equal(J.resume(kid).solo,2);
  J.checkpoint(s,c,2,[2,2,2,2,2],[true,true,true,true,true],Array(5).fill(result));
  assert.equal(J.resume(kid),null);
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
const coachHome={};
window.Club.home(coachHome,true,state,'tactics',()=>'<svg/>');
assert(coachHome.innerHTML.includes('#learn/tactics/1'));
assert(coachHome.innerHTML.includes('0 / 24'));
assert(!coachHome.innerHTML.includes('undefined'));
J.note(true,state,'tactics','lesson',0);
assert.equal(J.plan(true,state,'kids').mask,1);
assert.equal(J.plan(true,state,'kids').c,'tactics');
P.mark(state.tactics,0,0,true,day);
P.mark(state.tactics,0,1,true,day);
assert(P.complete(state.tactics,0));
assert(!P.complete(state.kids,0));
assert.equal(J.plan(true,state,'tactics',day+1).i,0);
assert.equal(B.lessonFor('tactics',7),'tactics/8');
B.byLesson.tactics.forEach((id,i)=>assert.equal(B.lessonFor('tactics',id,i),'tactics/'+(i+1)));
assert.equal(B.lessonFor('kids',7),null);
assert.equal(B.lessonFor('advanced',7),'intro/3');
values.set(J.key(false),'bad JSON');
assert.deepEqual(J.read(false),{});
Object.defineProperty(globalThis,'localStorage',{get(){throw Error('unavailable')}});
assert.equal(J.note(false,state,'intro','lesson',0),false);
assert.equal(J.plan(false,state,'intro').mask,1);
console.log('✓ Daily menus, age profiles, achievements, saved layouts, invalid storage and deliberate aim.');
