// Run with node game-test.mjs. No DOM, real profile data or network required.
import assert from 'node:assert/strict';

const memory=new Map();
globalThis.window={};
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:key=>memory.get(key)??null,
  setItem:(key,value)=>memory.set(key,value)
}});
await import('./squad.js');
await import('./goalkeeping.js');
await import('./soccer.js');
await import('./playbook.js');
const {Soccer:S,Playbook:P}=window;
const seedFor=i=>(Math.imul(2654435761,i)+2831)>>>0;
const mirror=(s,y)=>s.flip?688-y:y;
const positions=s=>JSON.stringify(s.players.map(p=>[p.num,p.x,p.y]));
const id=s=>JSON.stringify({type:s.type,seed:s.seed,kid:s.kid,rank:s.rank,live:s.live});

// Each action corresponds to a pitch tap, a teammate number or a button.
// Mirror the reference moves when a drill starts on the opposite wing.
const center=[720,344];
const routes=[
  ()=>[center,'shot'],
  s=>s.mark?[center,'shot']:['pass',center,'shot'],
  s=>['pass',[s.kid?640:665,s.mark?200:488],'shot'],
  ()=>['pass','pass',center,'shot'],
  s=>[s.blues[1].num,[772,525],[777,344],'shot'],
  s=>[s.blues[s.mark?2:1].num,center,'shot'],
  ()=>[40,9,center,'shot'],
  s=>s.user.x>s.reds[1].x
    ? [[s.reds[1].x-45,mirror(s,s.user.y)],'pass',[747,344],'shot']
    : ['pass',[747,344],'shot'],
  ()=>['match','press']
];
function play(s,steps,hz=60){
  for(const command of steps){
    if(s.end)break;
    if(command==='pass')assert(S.pass(s));
    else if(command==='shot')assert(S.shoot(s));
    else if(s.type===8)S.guard(s,command);
    else if(Array.isArray(command))S.run(s,command[0],mirror(s,command[1]));
    else {
      const teammate=s.blues.find(p=>p.num===command);
      assert(teammate && S.pass(s,teammate));
    }
    let frames=0;
    while(!s.end && (s.type===8 || s.target || s.flight)){
      if(++frames>hz*8)assert.fail('Stuck action '+id(s));
      S.advance(s,1/hz);
      if(command==='match'&&S.dist(s.owner,s.ball)>43)break;
    }
  }
  return s;
}

assert.equal(P.drills.length,9);
for(const track of ['intro','advanced','kids','tactics']){
  assert.equal(P.byLesson[track].length,12);
  for(const drill of P.byLesson[track])assert(P.drills[drill]);
}
let scenarios=0;
for(const [type,route] of routes.entries()){
  for(const kid of [true,false]){
    const layouts=new Set(),flips=new Set(),marks=new Set();
    for(let i=0;i<300;i++){
      const seed=seedFor(i);
      const initial=S.make(type,seed,kid);
      const initialPositions=positions(initial);
      layouts.add(initialPositions);
      flips.add(initial.flip);
      marks.add(initial.mark);
      for(const live of [false,true])for(let rank=0;rank<=3;rank++){
        const s=S.make(type,seed,kid,rank,live);
        assert.equal(positions(s),positions(S.make(type,seed,kid,rank,live)),'Seed and rank must reproduce the layout');
        if(type===7)assert.equal(s.user.x>s.reds[1].x,rank>=1 && s.mark);
        play(s,route(s),[120,60,30,45][i%4]);
        if(!s.end?.win)assert.fail(id(s)+' '+(s.end?.kind||'unfinished'));
        assert.equal(s.end.kind,type===8?'won':'goal');
        if(type===8)assert.equal(s.contact.player,s.user);
        assert.equal(s.flight,null);
        assert(Number.isFinite(s.ball.x+s.ball.y+s.clock));
        if(s.end.goal){
          assert(s.ball.x>915 && s.ball.y>=250 && s.ball.y<=438);
          assert(S.objective(s));
        }
        if(type===3)assert.deepEqual(s.passes,[[40,9],[9,40]]);
        if(type===5)assert(s.clock<=s.timeLimit);
        if(type===6)assert.deepEqual(s.passes,[[8,40],[40,9]]);
        scenarios++;
      }
    }
    assert.equal(layouts.size,300);
    assert.equal(flips.size,2);
    assert.equal(marks.size,2);
  }
}
assert.equal(scenarios,43200);
console.log('✓ 43,200 routes completed (9 drills × 2 age groups × 300 layouts × 4 ranks × 2 clock modes).');

for(const kid of [true,false]){
  // Judge position at release. Being level is legal, running past later is legal.
  for(const offset of [-2,0,10]){
    const s=S.make(7,seedFor(0),kid);
    assert.equal(S.shoot(s),false);
    s.user.x=s.reds[1].x+offset;
    assert(S.pass(s));
    assert.equal(s.flight.off,offset>0);
    assert.equal(s.end,null);
    assert.equal(S.pass(s),false);
    S.advance(s,1);
    if(offset>0){
      assert.equal(s.end.kind,'offside');
      assert.equal(s.end.win,false);
      assert.equal(s.passes.length,0);
    }else{
      assert.equal(s.end,null);
      assert.equal(s.owner,s.user);
      assert(s.owner.x>s.reds[1].x);
    }
  }
  const blocked=S.make(2,seedFor(1),kid);
  play(blocked,[blocked.blues[blocked.mark?2:1].num]);
  assert.equal(blocked.end.kind,'cut');
  assert(!blocked.end.win);

  // Shooting immediately may still produce a goal, but cannot clear a tactic.
  for(let type=1;type<=6;type++){
    const s=S.make(type,seedFor(4),kid);
    assert(!S.objective(s));
    play(s,['shot']);
    assert.equal(s.end.win,false);
    assert(!S.pass(s) && !S.shoot(s));
  }
  const defend=S.make(8,seedFor(0),kid);
  assert(!S.pass(defend) && !S.shoot(defend));
  S.steer(defend,-1,1);
  S.advance(defend,6);
  assert.equal(defend.end.kind,'lost');
  const counter=S.make(5,seedFor(1),kid);
  const start=positions(counter);
  S.advance(counter,12);
  assert.equal(counter.clock,0);
  assert.equal(positions(counter),start);
  play(counter,[counter.blues[counter.mark?2:1].num]);
  counter.clock=counter.timeLimit;
  S.steer(counter,1,0);
  S.advance(counter,.03);
  assert.equal(counter.end.kind,'late');
}
console.log('✓ Offside, blocked passes, missed objectives, defending and the active-play clock.');

const rec=P.read(false),row=rec.scores[4];
assert.equal(P.pick(rec,false,100,[]),1);
assert.equal(P.pick(P.read(true),true,100,[]),0);
function mark(win,day,clock=2){
  P.mark(rec,{type:4,end:{win},clock},day);
}
mark(true,100);
assert.equal(row.due,101);
mark(true,100,4);
assert.equal(row.stage,0);
assert.equal(row.best,200);
for(const [day,due] of [[101,104],[104,111],[111,125],[125,139]]){
  mark(true,day);
  assert.equal(row.due,due);
}
assert.equal(P.stars(row),3);
mark(false,126);
assert.equal(row.stage,0);
assert.equal(row.miss,1);
assert.equal(rec.streak,0);
assert.equal(rec.best,6);
assert.equal(P.pick(rec,false,127,[2,3],()=>0),4);
assert(![3,4].includes(P.pick(rec,false,127,[3,4],()=>0)));
mark(true,127,1.5);
assert.equal(row.miss,0);
assert.equal(row.due,128);
assert.equal(row.best,150);
assert(P.save(false,rec));
assert.deepEqual(P.read(false),rec);
assert.equal(P.read(true).total,0);
assert.equal(P.read(true).scores[4].wins,0);
console.log('✓ Spaced review, retry priority, best times, streaks and separate profiles.');
