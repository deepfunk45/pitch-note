import assert from 'node:assert/strict';
globalThis.window=globalThis;
await import('./squad.js');
await import('./match-roles.js');
const {slots}=Squad,R=MatchRoles;
const codes={gk:'GK',lb:'LB',lcb:'CB',rcb:'CB',rb:'RB',dm:'DM',lm:'IH',rm:'IH',lw:'LW',cf:'CF',rw:'RW'};
assert.equal(new Set(slots.map(q=>q.id)).size,11);
assert.deepEqual(slots.map(q=>q.id),Object.keys(codes));
const colors=new Map();
function luminance(hex){
  return hex.slice(1).match(/../g).reduce((sum,v,i)=>{
    const c=parseInt(v,16)/255;
    return sum+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  },0);
}
function check(text,max){
  assert.ok(text.trim()===text&&text.length>0&&text.length<=max,text);
  assert.doesNotMatch(text,/[<>\n]/);
}
for(const [i,{pos,id}] of slots.entries()){
  assert.equal(R.code(i),codes[id]);
  const color=R.color(i);
  assert.match(color,/^#[0-9a-f]{6}$/i);
  assert.ok((luminance(color)+.05)/(luminance('#132346')+.05)>=4.5);
  if(colors.has(pos))assert.equal(colors.get(pos),color);
  colors.set(pos,color);
  for(const kid of [false,true]){
    check(R.name(i,kid),13);
    if(id.startsWith('l'))assert.ok(R.name(i,kid).startsWith(kid?'ひだり':'左'));
    if(id.startsWith('r'))assert.ok(R.name(i,kid).startsWith(kid?'みぎ':'右'));
    for(const field of ['job','attack','defend']){
      const text=R[field](i,kid);
      check(text,38);
      if(kid)assert.doesNotMatch(text,/\p{Script=Han}/u);
    }
    assert.notEqual(R.attack(i,kid),R.defend(i,kid));
    for(const defending of [false,true])check(R.cue(i,kid,defending),11);
    assert.notEqual(R.cue(i,kid,false),R.cue(i,kid,true));
  }
}
assert.equal(new Set(colors.values()).size,4);
for(const kid of [false,true])assert.equal(new Set(slots.map((_,i)=>R.name(i,kid))).size,11);
console.log('✓ 11 roles, adult and child names, jobs, attack/defence tips, short cues and four contrasting position colors.');
