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
const narrow={matches:true,addEventListener(event,fn){resize=fn}};
globalThis.matchMedia=query=>query.includes('max-width')?narrow:{matches:false};
const panel=name=>({classList:{contains:key=>key===name},contains(el){return el===this}});
const lineup=panel('five-lineup'),config=panel('five-config');
const row={children:[lineup,config],
  prepend(el){assert.notEqual(el,document.activeElement);this.children=[el,this.children[0]]},
  append(el){assert.notEqual(el,document.activeElement);this.children=[this.children[1],el]}};
main.querySelector=sel=>sel==='.five-lobby .five-lower'?row:undefined;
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
  assert.deepEqual(row.children,[config,lineup]);
  document.activeElement=lineup;narrow.matches=false;resize();
  assert.deepEqual(row.children,[lineup,config]);
  narrow.matches=true;document.activeElement=null;
  assert.equal(main.innerHTML.match(/<details /g).length,2);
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
