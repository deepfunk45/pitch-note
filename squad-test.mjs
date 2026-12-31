// Run with node squad-test.mjs. No browser, network or real user storage.
import assert from 'node:assert/strict';
globalThis.window={};
const db=new Map();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)
}});
for(const module of ['squad','goalkeeping','soccer','demo','control','practice','playbook','journey']){
  await import('./'+module+'.js');
}
const {Squad:Q,Soccer:S,DrillDemo:D,FootControls,Journey:J,Playbook:P}=window;
const expected={GK:[1,20,21,36],DF:[13,15,17,22,27,33,35,44],
  MF:[8,14,25,28,32,34,40,47],FW:[7,9,11,18,19,23,24,26,30,43]};
assert.equal(Q.list.length,30);
assert.equal(Q.byNum.size,30);
for(const [pos,nums] of Object.entries(expected)){
  assert.deepEqual(Q.list.filter(p=>p.pos===pos).map(p=>p.num),nums);
}
let choices=0;
for(const kid of [false,true]){
  const opposite=JSON.stringify(Q.lineup(!kid));
  for(const slot of Q.slots){
    for(const member of Q.list){
      const ok=member.pos===slot.pos;
      assert.equal(Q.select(kid,slot.id,member.num),ok);
      if(!ok)continue;
      assert.equal(Q.preferred(kid),slot.id);
      assert.equal(Q.lineup(kid)[slot.id],member);
      assert.equal(new Set(Object.values(Q.lineup(kid))).size,11);
      assert(!/[一-龯]/.test(member.kana));
      const s=S.make(slot.drill,2048,kid,3,true,slot.id==='gk'?'g':undefined);
      assert.equal(s.user.member,member);
      assert.equal(s.user.num,member.num);
      assert(D.plan(s));
      choices++;
    }
  }
  assert.equal(JSON.stringify(Q.lineup(!kid)),opposite);
  for(const slot of Q.slots){
    Q.focus(kid,slot.id);
    for(let type=0;type<9;type++){
      for(const seed of [42,5678]){
        const s=S.make(type,seed,kid,2,false);
        assert.equal(new Set(s.blues.map(p=>p.num)).size,s.blues.length);
        const plan=D.plan(s);
        assert(plan);
        for(const step of plan.steps){
          if(step.action==='pass'||step.action==='call')assert(s.blues.some(p=>p.num===step.num));
        }
      }
    }
  }
}
assert.equal(choices,180);
console.log('✓ All 30 players, 180 in-position substitutions, duplicate prevention and isolated profiles.');
db.clear();
Q.select(false,'lm',14);
const play=S.make(3,412,false,1,false);
assert.equal(play.teamCode,'14-9');
const before=D.plan(play);
Q.select(false,'lm',40);Q.select(false,'cf',7);
assert.deepEqual(D.plan(play),before);
assert.deepEqual(before.steps.filter(x=>x.num).map(x=>x.num),[9,14]);
assert.equal(S.make(3,412,false,1,false).teamCode,'40-7');
assert.equal(S.make(3,412,false,1,false,'9-9').teamCode,'40-7');
assert.equal(S.make(3,412,false,1,false,'14-9').teamCode,'14-9');
const record=P.read(false);
let cases=0;
for(const kid of [false,true])for(const live of [false,true])for(let r=0;r<=3;r++){
  for(let i=0;i<100;i++){
    const seed=(Math.imul(i,2654435761)+2831)>>>0;
    const hz=[30,60,120][i%3];
    const num=expected.GK[i%4];
    for(const decision of [1,-1,0]){
      const s=S.make(8,seed,kid,r,live,'g'+num);
      assert.equal(s.gk,s.user);assert.equal(s.user.num,num);
      assert.equal(s.blues.length,1);
      const c=FootControls(s);
      S.advance(s,1);
      assert.equal(s.clock,0);
      c.press('start','press',0);c.lift('start',20);
      for(let n=0;n<hz*5&&!s.end;n++){
        if(!s.saveSide&&decision&&s.flight?.elapsed>.31){
          const side=Math.sign(s.ball.y-344)*decision;
          if(i%2)c.direction(0,side,n);
          else c.press('dive',side<0?'match':'press',n);
        }
        S.advance(s,1/hz);
      }
      assert.equal(s.end?.kind,decision>0?'won':'lost');
      assert(s.review?.path.length>1);
      if(decision===1){
        assert.equal(s.contact.player,s.gk);
        assert.equal(D.plan(s)?.result,'won');
        if(cases===0){
          P.mark(record,s,2);assert.equal(record.keeper.wins,1);assert.equal(record.scores[8].wins,0);
          J.checkpoint(s,'intro',8,[8],[],[]);
          assert.equal(J.resume(false).teamCode,'g'+num);
        }
      }
      cases++;
    }
  }
}
console.log('✓ '+cases+' GK attempts with correct, wrong or absent input, including 1,600 guided saves. Replays retain the original XI.');
db.set(Q.key(false),'bad');
assert.equal(Q.preferred(false),'cf');
db.set(Q.key(false),JSON.stringify({focus:'gk',numbers:Array(11).fill(1)}));
assert.equal(Q.lineup(false).cf.num,9);
Object.defineProperty(globalThis,'localStorage',{get(){throw Error('offline')}});
Q.select(false,'cf',23);
assert.equal(S.make(0,42).user.num,23);
console.log('✓ Invalid and blocked storage handling.');
