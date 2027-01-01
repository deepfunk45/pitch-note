import assert from 'node:assert/strict';
globalThis.window=globalThis;
const data=new Map();
globalThis.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
for(const file of ['squad','match-roles','match-board','soccer','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five','playbook','match','five-screen'])await import('./'+file+'.js');
const B=MatchBoard;
const old='pitch-note:five:26-27:adult';
localStorage.setItem(old,JSON.stringify({nums:[1,22,40,28,9],record:[2,1,3],seconds:45,level:1}));
assert.deepEqual(FiveScreen.settings(false).recordXI,[0,0,0]);
assert.equal(FiveScreen.settings(false).showRoles,1);
const prefs={...FiveScreen.settings(false),showRoles:0,recordXI:[5,2,1]};
localStorage.setItem(old,JSON.stringify(prefs));
assert.deepEqual(FiveScreen.settings(false),prefs);
assert.equal(FiveScreen.settings(true).showRoles,1);
assert.deepEqual(FiveScreen.settings(true).recordXI,[0,0,0]);
assert.deepEqual(FiveScreen.settings(false).record,[2,1,3]);
Squad.select(false,'cf',23);
assert.equal(B.lineup(false)[8].num,9);
assert.equal(B.lineup(false)[9].num,23);
assert.equal(B.lineup(true)[9].num,9);
let layouts=0;
for(const kid of [true,false]){
  const players=B.lineup(kid),s=Five.make(kid,1,30,players,37);
  Five.start(s);
  for(const [i,member] of players.entries()){
    const basic=B.inspect(kid,s,i,false),live=B.inspect(kid,s,i,true);
    for(const output of [basic,live]){
      assert.equal(output.match(/data-role-slot=/g).length,11);
      assert.ok(output.includes('data-role-slot="'+i+'"'));
      assert.ok(output.includes(MatchRoles.attack(i,kid)));
      assert.ok(output.includes(MatchRoles.defend(i,kid)));
      assert.ok(output.includes(kid?member.kana:member.name));
      assert.doesNotMatch(output,/undefined|NaN/);
    }
    assert.equal(live.match(/class="xi-opponent"/g).length,11);
    assert.match(basic,/4-3-3/);
    assert.doesNotMatch(basic,/xi-opponent/);
  }
  for(let f=0;f<120;f++){
    if(s.owner===s.user&&s.held>.25)Five.kick(s,'pass',.5);
    Five.advance(s,.14);
    for(const [w,h] of [[222,218],[290,218],[409,186],[525,300]]){
      const captions=B.captions(s,w,h);
      assert.equal(captions.length,11);
      for(const [i,a] of captions.entries()){
        assert.ok(Math.abs(a.px/w-(.07+(s.teams[0][i].x-85)*.86/830))<1e-6);
        assert.ok(a.x>=20&&a.y>=12&&a.x<=w-20&&a.y<=h-12);
        for(const b of captions.slice(0,i))assert.ok(Math.abs(a.x-b.x)>=40||Math.abs(a.y-b.y)>=25);
      }
      layouts++;
    }
  }
}
console.log('✓ 11 positions, saved teams, distinct records, both profiles and '+layouts+' live diagram layouts.');
