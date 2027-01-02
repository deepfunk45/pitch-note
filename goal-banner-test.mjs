// Drive the live match screen with an actual goal-line crossing and a manual RAF.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
globalThis.localStorage={getItem:()=>null,setItem(){}};
for(const n of ['soccer','squad','match-roles','match-board','five-ai','referee','ball-physics','impact',
  'ball-control','body-physics','net-physics','five','match','full-time','interval','five-screen'])await import('./'+n+'.js');

class Element{
  children=new Map();style={};dataset={};writes=0;
  classList=new class extends Set{
    toggle(k,on){on?this.add(k):this.delete(k)}
    remove(k){this.delete(k)}
  };
  set innerHTML(value){this.html=value;this.writes++}
  addEventListener(key,fn){this[key]=fn}
  querySelector(q){
    if(!this.children.has(q))this.children.set(q,new Element());
    return this.children.get(q);
  }
  querySelectorAll(){return []}
  attrs={};
  setAttribute(k,v){this.attrs[k]=v}
  showModal(){this.open=true}
  close(){this.open=false}
  focus(){}
}
let frame,state,reduced;
Object.assign(globalThis,{
  document:{body:new Element(),getElementById:()=>new Element(),addEventListener(){}},
  requestAnimationFrame:fn=>{frame=fn;return 1},cancelAnimationFrame(){frame=null},addEventListener(){},
  matchMedia:()=>({matches:reduced,addEventListener(){}}),
  practice:{isKid:c=>c==='kids'},Playbook:{read:()=>({sound:false})},PlayPad:{label:()=>''},
  Broadcast:{bind(){},options:()=>'',view:()=>'follow'},MatchReplay:{recorder:()=>({})},
  bindPlayTouches:()=>()=>{},FiveInput:()=>({poll(){},intent:()=>({vector:{}}),clear(){}}),
  makeFiveField:()=>Object.assign((s,t,reduce)=>{state=s;assert.equal(reduce,reduced)},{resize(){},lens:{zoom:1,height:640}})
});
Object.assign(Match,{ping(){},liveCrowd(){},stopWhistle(){}});

for(const mode of ['intro','kids','small','fk']){
  reduced=mode==='kids';
  const main=new Element(),root=main.firstElementChild=new Element();
  const strip=root.querySelector('.five-strip'),banner=root.querySelector('.xi-goal'),call=root.querySelector('.five-call');
  banner.parentNode=strip;
  FiveScreen.start(main,reduced?'kids':'intro',()=>{},()=>{},mode);
  if(mode!=='fk')main.click({target:{closest(){return this},dataset:{five:'go'},hasAttribute:()=>false}});
  let ms=1;
  const tick=dt=>frame(ms+=dt);
  tick(0);
  const s=state,xi=s.eleven&&!s.drill;
  assert.equal(main.html.includes('class="xi-goal" role="status" aria-atomic="true"'),xi);
  assert.ok(main.html.includes('class="five-score" aria-live="'+(xi?'off':'polite')+'"'));
  const radar=root.querySelector('.five-radar'),outlet=radar.querySelector('[data-outlet]');
  const lane=radar.querySelector('[data-pass-lane]');
  if(xi){
    const {x,y}=s.hint.receiver;
    assert.equal(outlet.attrs.visibility,'visible');
    assert.equal(outlet.attrs.transform,'translate('+Math.round(x)+','+Math.round(y)+')');
    assert.equal(lane.attrs.visibility,'visible');
    assert.equal(root.querySelector('.five-clock b').style.backgroundSize,'100% 2px');
    assert.equal((main.html.match(/<rect [^>]*data-player/g)||[]).length,11);
    assert.equal((main.html.match(/<circle [^>]*data-player/g)||[]).length,11);
  }
  for(const [team,type] of xi?[[0,'deflected'],[1,'normal'],[0,'own']]:[[0,'normal']]){
    const own=type==='own',shot=type==='deflected',dir=team?-1:1;
    const from=s.teams[own?1-team:team].at(-1);
    for(const p of s.players)p.y=180;
    s.owner=s.kickoffTaker=s.setPiece=s.restartTouch=null;
    s.possession=from.team;
    s.lastTouch=shot?s.teams[1-team][0]:from;
    s.flight={kind:'loose',from,elapsed:.2,vx:dir*180,vy:0,vz:0,shotBy:shot?from:null};
    Object.assign(s.ball,{x:team?86:914,y:344,z:0});
    const before=banner.writes;
    tick(100);
    assert.equal(s.phase,'goal',mode);
    if(xi){
      assert.equal(outlet.attrs.visibility,'hidden');
      assert.equal(lane.attrs.visibility,'hidden');
    }
    assert.equal(s.goals.at(-1).own,own);
    assert.equal(strip.classList.has('goal-strip'),xi);
    assert.equal(call.hidden,xi);
    assert.equal(call.classList.has('goal-ribbon'),!xi);
    if(!xi){
      assert.match(call.textContent,/マリノス.*GOAL！/);
      assert.equal(banner.writes,0);
      break;
    }
    const visible=banner.html.slice(banner.html.indexOf('class="xi-goal-card'));
    assert.equal(call.textContent,'');
    assert.ok(visible.includes(s.score.join(' – ')));
    assert.ok(banner.html.includes('マリノス '+s.score.join(' 対 ')+' ベイシティ'));
    assert.ok(visible.includes(reduced?'ゴール！':'GOAL'));
    assert.ok(visible.includes(team?'ベイシティ':'マリノス'));
    assert.equal(visible.includes('xi-goal-away'),!!team);
    const name=own?'オウンゴール':from.num+(reduced?'ばん':'番')+(team?'':' '+(reduced?from.member.kana:from.member.name));
    assert.ok(banner.html.includes('<small>'+name+'</small>'),name);
    const frozen=s.clock;
    if(shot){
      const pause=root.querySelector('[data-pause]').onclick,at=s.phaseTime;
      pause();tick(3000);
      assert.equal(s.phaseTime,at);
      assert.equal(banner.writes,before+1);
      pause();tick(1);
    }
    while(s.phaseTime<1.59){
      tick(40);
      assert.equal(s.phase,'goal');
      assert.equal(s.clock,frozen);
      assert.equal(banner.writes,before+1);
    }
    tick(80);
    assert.equal(s.phase,'play');
    assert.equal(s.kickoffTaker.team,1-team);
    assert.equal(banner.html,'');
    assert.ok(!strip.classList.has('goal-strip'));
  }
  FiveScreen.dispose();
}
// Use the same screen clock with the optional local frame meter. Exclude
// idle time, keep the simulation cap, and start fresh after resuming.
{
  reduced=false;
  window.location={search:'?perf=1'};
  const main=new Element(),root=main.firstElementChild=new Element(),meter=new Element();
  document.createElement=()=>meter;
  Object.assign(root.querySelector('canvas'),{width:1000,height:540,parentNode:{append(n){assert.equal(n,meter)}}});
  FiveScreen.start(main,'intro',()=>{},()=>{},'intro');
  main.click({target:{closest(){return this},dataset:{five:'go'},hasAttribute:()=>false}});
  frame(1);frame(3001);
  assert.equal(meter.textContent,undefined);
  assert(Five.kick(state,'pass',.5));
  frame(3501);frame(4001);
  assert.match(meter.textContent,/2\.0 fps  1000×540 .*進行 50%/);
  const pause=root.querySelector('[data-pause]').onclick;
  pause();frame(7001);pause();frame(8001);
  for(let i=1;i<=20;i++)frame(8001+50*i);
  assert.match(meter.textContent,/20\.0 fps .*進行 100%/);
  FiveScreen.dispose();
}
console.log('✓ XI live goals, scorer after deflection, own goals, kids, announcement timing, small games, practice and frame meter');
