// Render the actual home and records hubs without a browser. Reuse the
// focused button objects and model the DOM nodes which change in place.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
const data=new Map();
let write=true;
globalThis.localStorage={getItem:k=>data.get(k),setItem(k,v){
  if(!write)throw Error('storage unavailable');data.set(k,v);
}};
for(const n of ['intro','advanced','kids','tactics','strategy','practice','playbook','squad','goalkeeping',
  'soccer','journey','homeart','home','match','match-roles','match-board','five-ai','referee','ball-physics',
  'impact','ball-control','body-physics','net-physics','five','five-screen'])await import('./'+n+'.js');
const state=Object.fromEntries(['intro','advanced','tactics','kids'].map(c=>[c,practice.restore()]));
const icon=()=>'<svg/>';
const button=(name,n,pressed)=>({
  dataset:{[name]:String(n)},pressed:String(pressed),
  getAttribute(k){assert.equal(k,'aria-pressed');return this.pressed},
  setAttribute(k,v){assert.equal(k,'aria-pressed');this.pressed=v},
  addEventListener(k,fn){assert.equal(k,'click');this.click=fn}
});
function mock(){
  const quick=[11,5].map(n=>button('quickSize',n,n===11));
  const filters=[0,11,5].map(n=>button('historySize',n,!n));
  const nodes={};
  for(const name of ['shirt-art','kit-name','setup-play','match-log','recent-matches']){
    nodes['.'+name]={setAttribute(k,v){this[k]=v}};
  }
  return {quick,filters,nodes,querySelector:k=>nodes[k],
    querySelectorAll:k=>k==='[data-quick-size]'?quick:filters};
}
for(const kid of [false,true]){
  const course=kid?'tactics':'intro',key=FiveScreen.key(kid),other=FiveScreen.key(!kid);
  const cfg=FiveScreen.settings(kid),base={level:1,day:practice.today(),shots:3,away:0};
  cfg.nums[4]=kid?30:24;
  Object.assign(cfg,{tempo:1.45,renderer:kid?1:2,seconds:90,passFirst:1,gamePlan:1,
    record:[1,2,0],recordXI:[4,0,1],history:[
      {...base,size:11,home:2},{...base,size:5,home:1},{...base,size:5,home:0},
      {...base,size:11,home:0,away:3}
    ]});
  const original=JSON.stringify(cfg),foreign=data.get(other);
  data.set(key,original);
  const main=mock(),q=main.quick,n=main.nodes;
  Club.home(main,kid,state,course,icon);
  assert(main.innerHTML.includes('2 – 0'));
  assert.equal(data.get(key),original);
  assert.equal((main.innerHTML.match(/data-quick-size=/g)||[]).length,2);
  assert(main.innerHTML.includes('1.45×'));
  q[1].click();
  assert.deepEqual(q.map(x=>x.pressed),['false','true']);
  assert(n['.shirt-art'].innerHTML.includes('>'+cfg.nums[4]+'</text>'));
  assert(n['.kit-name'].innerHTML.includes(kid?'アラウージョ':'近藤'));
  assert.equal(n['.setup-play'].href,'#match/'+course+'/small');
  assert.match(n['.match-log'].innerHTML,/1 – 0/);
  assert.equal(n['.match-log'].href,'#records/'+course+'/5');
  const direct=mock();
  Club.records(direct,kid,state,course,icon,'5');
  assert.equal(direct.innerHTML.match(/<time>/g).length,2);
  assert.match(direct.innerHTML,/data-history-size="5" aria-pressed="true"/);
  assert.doesNotMatch(direct.innerHTML,/2 – 0/);
  assert.deepEqual(FiveScreen.settings(kid),{...cfg,lastSize:5});
  assert.equal(data.get(other),foreign);
  Club.records(main,kid,state,course,icon);
  assert.equal(main.innerHTML.match(/<time>/g).length,4);
  assert.match(main.innerHTML,/\/small"/);
  if(kid)assert.doesNotMatch(main.innerHTML,/\p{Script=Han}/u);
  for(const i of [1,2,0]){
    main.filters[i].click();
    const list=n['.recent-matches'].innerHTML;
    assert.equal(list.match(/<time>/g).length,i?2:4);
    assert.equal(main.filters.filter(x=>x.pressed==='true').length,1);
    assert.equal(list.includes('/small"'),i!==1);
    assert(list.includes('シュート <b>'+(i?6:12)+'</b>'));
    assert(list.includes('2 – 0')===(i!==2));
    assert(list.includes('1 – 0')===(i!==1));
  }
  // An older home cannot overwrite a new result from a second tab.
  data.set(key,JSON.stringify({...cfg,lastSize:5,record:[2,2,0]}));
  q[0].click();
  assert.deepEqual(FiveScreen.settings(kid),{...cfg,record:[2,2,0]});
  FiveScreen.setFormat(kid,7);assert.equal(FiveScreen.settings(kid).lastSize,11);
}
write=false;
FiveScreen.setFormat(true,5);assert.equal(FiveScreen.settings(true).lastSize,5);
assert.equal(FiveScreen.settings(false).lastSize,11);
console.log('✓ Home format switch, separate profiles, temporary storage, record filters and settings');
