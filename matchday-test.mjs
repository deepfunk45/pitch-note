// Home shortcuts always use the active profile. Consume /quick before the
// first frame, so refresh opens setup and never overwrites a record.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
const store=new Map();
globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
for(const name of ['intro','advanced','kids','tactics','strategy','practice','playbook','squad','goalkeeping','soccer','journey','homeart','home','match','match-roles','match-board','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five','five-screen']){
  await import('./'+name+'.js');
}
const state=Object.fromEntries(['intro','advanced','tactics','kids'].map(c=>[c,practice.restore()]));
const main={addEventListener(){},querySelector(){}};
const classList=new Set();
classList.remove=classList.delete;
globalThis.document={body:{classList},getElementById:()=>({addEventListener(){}})};
globalThis.history={replaceState(_state,_name,url){this.last=url}};
globalThis.PlayPad={label(){}};
globalThis.Broadcast={bind(){},options:()=>''};
let resize;
const layout={matches:false,addEventListener(event,fn){resize=fn}};
globalThis.matchMedia=query=>query.includes('min-width')?layout:{matches:false};
let switched;
main.querySelector=sel=>sel==='[data-config-page="team"] [data-config="base"]'?{click(){switched=true}}:undefined;
for(const kid of [false,true]){
  const course=kid?'tactics':'intro',key=FiveScreen.key(kid);
  const before=JSON.stringify({level:1,passFirst:1,seconds:90,recordXI:[1,2,3]});
  store.set(key,before);
  const number=kid?18:24;
  Squad.select(kid,'cf',number);
  Club.home(main,kid,state,course,()=>'<svg/>');
  assert(main.innerHTML.includes('>'+number+'</text>'));
  assert(main.innerHTML.includes('href="#match/'+course+'/quick"'));
  assert(main.innerHTML.includes(kid?'90びょう':'90秒'));
  assert(main.innerHTML.includes(kid?'パスしてから':'パス必須'));
  if(kid)assert.doesNotMatch(main.innerHTML,/\p{Script=Han}/u);
  FiveScreen.start(main,course,()=>{},()=>{});
  assert.match(main.innerHTML,/data-config="base" aria-pressed="true"/);
  assert.deepEqual([...main.innerHTML.matchAll(/data-config="(\w+)"/g)].map(x=>x[1]),['base','team','plans','options','try']);
  assert.equal(main.innerHTML.match(/data-panel="/g).length,4);
  assert.match(main.innerHTML,/data-summary="plans"/);
  assert(main.innerHTML.includes(kid?'パスしてから / 1.25×':'パス必須 / 1.25×'));
  switched=false;resize();assert(!switched);
  layout.matches=true;resize();assert(switched);layout.matches=false;
  assert(main.innerHTML.includes('data-five="go"'));
  assert(main.innerHTML.includes(kid?'1かち 2わけ 3まけ':'1勝 2分 3敗'));
  const sentinel=Error('Reached recorder');
  globalThis.MatchReplay={recorder(s){
    assert(s.eleven);assert.equal(s.level,1);assert.equal(s.teams[0][9].num,number);
    assert.equal(history.last,'#match/'+course+'/pass');throw sentinel;
  }};
  assert.throws(()=>FiveScreen.start(main,course,()=>{},()=>{},'quick'),e=>e===sentinel);
  assert.equal(store.get(key),before);
  FiveScreen.dispose();
}
console.log('✓ Profile-specific shirt, kickoff, consumed shortcut, settings and match records');
// A small-sided match can have a different striker. Entering it via /quick
// must keep the other profile's XI and historic win/draw/loss counts intact.
for(const kid of [true,false]){
  const course=kid?'tactics':'intro',key=FiveScreen.key(kid),other=store.get(FiveScreen.key(!kid));
  const cfg=FiveScreen.settings(kid);
  cfg.lastSize=5;cfg.nums[4]=kid?24:18;
  cfg.level=2;cfg.seconds=45;cfg.record=[7,6,5];
  const entry={size:5,level:2,home:4,away:3,day:practice.today(),shots:6};
  cfg.history=[
    null,{...entry,day:-1},{...entry,shots:'<svg onload=1>'},{...entry,home:NaN},{...entry,size:7},
    ...Array.from({length:12},(_,n)=>({...entry,day:entry.day-n}))
  ];
  const before=JSON.stringify(cfg);
  store.set(key,before);
  const opts=FiveScreen.settings(kid);
  assert.deepEqual(opts.history,cfg.history.slice(5,15));
  assert.deepEqual(opts.record,[7,6,5]);
  assert.deepEqual(opts.recordXI,[1,2,3]);
  Club.home(main,kid,state,course,()=>'<svg/>');
  assert(main.innerHTML.includes('>'+cfg.nums[4]+'</text>'));
  assert(main.innerHTML.includes('href="#match/'+course+'/small"'));
  assert(main.innerHTML.includes(kid?'5たい5':'5対5'));
  Club.records(main,kid,state,course,()=>'<svg/>');
  assert.equal(main.innerHTML.match(/<time>/g).length,10);
  assert.match(main.innerHTML,/4 – 3/);
  assert.doesNotMatch(main.innerHTML,/onload|undefined|NaN/);
  if(kid)assert.doesNotMatch(main.innerHTML,/\p{Script=Han}/u);
  const sentinel=Error('small kickoff');
  globalThis.MatchReplay={recorder(s){
    assert.equal(s.eleven,false);assert.equal(s.seconds,45);assert.equal(s.level,2);
    assert.equal(s.teams[0][4].num,cfg.nums[4]);assert.equal(history.last,'#match/'+course+'/small');
    throw sentinel;
  }};
  assert.throws(()=>FiveScreen.start(main,course,()=>{},()=>{},'quick'),e=>e===sentinel);
  FiveScreen.dispose();
  assert.equal(store.get(key),before);assert.equal(store.get(FiveScreen.key(!kid)),other);
}
console.log('✓ Saved five-a-side lineup, bounded histories and isolated profiles');
