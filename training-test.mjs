// The route shown in the training selector must work in the real drill
// without consuming a session, changing a squad or recording any attempts.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
const values=new Map();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)
}});
for(const name of ['playbook','squad','goalkeeping','soccer','demo','training'])await import('./'+name+'.js');
let played=0,ticks=0;
for(const kid of [false,true]){
  const day=21098,book=Playbook.read(kid),scores=[...book.scores,book.keeper];
  assert.equal(Training.suggest(scores,day),0);
  scores[0].wins=1;assert.equal(Training.suggest(scores,day),1);
  scores[9].due=day;assert.equal(Training.suggest(scores,day),9);
  scores[8].miss=1;assert.equal(Training.suggest(scores,day),8);
  for(const s of scores)Object.assign(s,{wins:3,miss:0,due:day+1});
  assert.equal(Training.suggest(scores,day),day%10);
  Playbook.save(kid,book);
  const before=new Map(values);
  for(let i=0;i<10;i++){
    const example=DrillDemo.preview(i,kid);
    assert(example);
    const {steps,result,frames,shirts}=example;
    assert.equal(result,i<8?'goal':'won');
    assert.equal(steps[0].at,0);
    assert.equal(steps.at(-1).at+steps.at(-1).frames,frames.length-1);
    assert.equal(frames.length,steps.reduce((n,s)=>n+s.frames,1));
    assert(frames.length<360);
    assert(shirts.some(p=>!p.team));assert(shirts.some(p=>p.team));
    if(i===9)assert(shirts.some(p=>p.gk&&!p.team));
    for(const [j,step] of steps.entries()){
      if(kid)assert.doesNotMatch(step.label,/\p{Script=Han}/u);
      assert.equal(frames[step.at+1].i,j);
      for(const p of [step.origin,step.target])assert(Number.isFinite(p.x+p.y));
    }
    for(const f of frames){
      assert.equal(f.players.length,shirts.length);
      for(const p of [...f.players,f.ball])assert(p.x>=0&&p.y>=0&&p.x<1000&&p.y<640);
    }
    assert.deepEqual(values,before);
    ticks+=frames.length;played++;
  }
}
console.log('✓ Training routes from the live solver, both profiles and no progress writes',{played,ticks});
