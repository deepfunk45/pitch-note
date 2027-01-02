// Exercise the actual lobby settings, formation targets and live movement.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
const storage=new Map();
globalThis.localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)};
for(const n of ['soccer','squad','match-roles','match-board','five-ai','referee','ball-physics','impact',
  'ball-control','body-physics','net-physics','five','playbook','match','five-screen'])await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit;
const key='pitch-note:five:26-27:adult',recordXI=[9,3,2];
assert.deepEqual(F.plans,[0,1,2]);
for(const gamePlan of [undefined,null,'2',-1,1.5,3,0,1,2]){
  storage.set(key,JSON.stringify({gamePlan,defensePlan:gamePlan,recordXI,passFirst:1,tempo:1.45}));
  const cfg=FiveScreen.settings(false);
  assert.equal(cfg.gamePlan,F.plans.includes(gamePlan)?gamePlan:0);
  assert.equal(cfg.defensePlan,F.plans.includes(gamePlan)?gamePlan:0);
  assert.deepEqual(cfg.recordXI,recordXI);assert.equal(cfg.passFirst,1);assert.equal(cfg.tempo,1.45);
  assert.equal(FiveScreen.settings(true).gamePlan,0);
}
// Dispatch a choice to the same delegated listener used in the lobby.
globalThis.document={body:{classList:{remove(){}}},getElementById:()=>({addEventListener(){}})};
globalThis.practice={isKid:course=>course==='kids'};
globalThis.PlayPad={label:()=>''};
globalThis.Broadcast={bind(){},options:()=>''};
for(const kid of [true,false]){
  const hints={'[data-plan-hint]':{},'[data-defense-hint]':{}};
  const main={
    addEventListener(name,listener){if(name==='click')this.click=listener},
    querySelector(name){assert(hints[name]);return hints[name]}
  };
  const open=mode=>FiveScreen.start(main,kid?'kids':'intro',()=>{},()=>{},mode);
  open();
  assert.equal(main.innerHTML.match(/data-choice="gamePlan"/g).length,3);
  assert.match(main.innerHTML,kid?/はやぜめ/:/カウンター/);
  assert.equal(main.innerHTML.match(/data-choice="defensePlan"/g).length,3);
  assert.match(main.innerHTML,kid?/まえから/:/ハイプレス/);
  assert.equal(main.innerHTML.match(/data-choice="showRoles"/g).length,3);
  assert.match(main.innerHTML,kid?/ちゅうもく/:/注目のみ/);
  const options={};
  options.children=[1,0,2].map(value=>({
    value:String(value),dataset:{choice:'showRoles'},parentNode:options,
    setAttribute(k,v){this[k]=v},hasAttribute:()=>false,closest(){return this}
  }));
  assert.equal(FiveScreen.settings(kid).showRoles,1);
  for(const option of options.children){
    main.click({target:option});
    assert.equal(FiveScreen.settings(kid).showRoles,+option.value);
    for(const o of options.children)assert.equal(o['aria-pressed'],String(o===option));
  }
  for(const choice of ['gamePlan','defensePlan']){
    const hint=hints[choice==='gamePlan'?'[data-plan-hint]':'[data-defense-hint]'];
    const parentNode={};
    parentNode.children=F.plans.map(value=>({
      value:String(value),dataset:{choice},parentNode,
      setAttribute(k,v){this[k]=v},hasAttribute:()=>false,closest(){return this}
    }));
    for(const plan of [1,2]){
      const prior=hint.textContent;
      main.click({target:parentNode.children[plan]});
      assert(hint.textContent&&hint.textContent!==prior);
      assert.equal(FiveScreen.settings(kid)[choice],plan);
      for(const b of parentNode.children)assert.equal(b['aria-pressed'],String(+b.value===plan));
    }
  }
  open('small');assert.doesNotMatch(main.innerHTML,/data-choice="gamePlan"/);
  assert.doesNotMatch(main.innerHTML,/data-choice="showRoles"/);
  assert.doesNotMatch(main.innerHTML,/data-choice="defensePlan"/);
  open();assert.match(main.innerHTML,/data-choice="gamePlan" value="2" aria-pressed="true"/);
  assert.match(main.innerHTML,/data-choice="showRoles" value="2" aria-pressed="true"/);
  assert.match(main.innerHTML,/data-choice="defensePlan" value="2" aria-pressed="true"/);
  FiveScreen.dispose();
}
assert.deepEqual(FiveScreen.settings(false).recordXI,recordXI);

function make(kid,plan,small=false){
  const s=F.make(kid,0,30,small?[]:MatchBoard.lineup(kid),556);
  F.setPlan(s,plan);F.start(s);return s;
}
assert.equal(make(false,2,true).gamePlan,0);
assert.equal(make(false,'2').gamePlan,0);
for(const plan of [1,2]){
  const s=make(false,plan),wing=s.teams[0][8];
  const unchanged=p=>{
    const t={x:580,y:250,speed:135};
    assert.deepEqual(F.position(s,p,{...t},true),t);
  };
  unchanged(wing); // kick-off
  s.kickoffTaker=null;unchanged(s.owner);unchanged(s.teams[0][0]);unchanged(s.teams[1][8]);
  // Once the defensive line is broken, the ball itself sets the line.
  // Check the transition towards the box as the build-up shape fades.
  s.owner=s.user=s.teams[0][5];
  s.ball.x=P.right-24*m;s.owner.x=s.ball.x-.6*m;
  for(const p of s.teams[1].slice(1))p.x=622;
  FiveAI.mark(s);
  for(const p of s.teams[0].slice(6))
    assert(FiveAI.target(s,p).x<=Referee.offsideLine(s,0),'supporting run beyond the ball');
  F.practice(s,'corner');F.setPlan(s,plan);assert.equal(s.gamePlan,0);unchanged(wing);
}
for(const kid of [false,true]){
  // Identical kick-off and first pass. Compare real support positions after
  // acceleration, including a formation switch while the ball is in flight.
  const matches=F.plans.map(plan=>{
    const s=make(kid,0),receiver=s.teams[0][6];
    assert(F.kick(s,'pass',.4,{},receiver));F.advance(s,.15);
    const ball={...s.ball},flight={...s.flight},players=s.players.map(p=>[p.x,p.y,p.vx,p.vy]);
    F.setPlan(s,plan);
    assert.deepEqual(s.ball,ball);assert.deepEqual(s.flight,flight);
    assert.deepEqual(s.players.map(p=>[p.x,p.y,p.vx,p.vy]),players);
    F.advance(s,1.65);assert.equal(s.owner,receiver);
    return s;
  });
  const [base,keep,counter]=matches.map(s=>s.teams[0]);
  for(const slot of [8,10]){
    assert(counter[slot].x>base[slot].x+1.5*m);
    assert(Math.abs(counter[slot].y-P.mid)<Math.abs(keep[slot].y-P.mid));
  }
  assert(keep[5].y<base[5].y-2*m,'pivot comes towards the receiver');
  // On a turnover both wingers recover under the counter plan.
  const def=matches.map(s=>{
    s.possession=1;s.owner=s.teams[1][9];s.ball.x=500;s.ball.y=P.mid;
    FiveAI.mark(s);
    return [8,10].map(slot=>FiveAI.target(s,s.teams[0][slot]));
  });
  for(const side of [0,1])assert(def[2][side].x<def[0][side].x-10*m);
}
console.log('✓ XI lobby plans, profile persistence, onside support, live switches, first passes and counter recovery');
