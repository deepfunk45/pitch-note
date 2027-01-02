// Use the live collision sweep and referee in both directions. All speeds
// below are in metres per second, integrated by the regular 120 Hz engine.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const file of ['soccer','squad','match-roles','match-board','broadcast','match-replay',
    'five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+file+'.js');
const F=Five,R=Referee,g=PitchScale,m=g.unit,dt=1/120,mid=g.mid;
function match(kid=false,level=1){
  const s=F.make(kid,level,30,MatchBoard.lineup(kid),4107);
  F.start(s);
  return s;
}
function contest(team,{s=match(),slot=2,depth=48,pace=0,speed=4.8,tackle=false,wide=0}={}){
  const dir=team?-1:1,end=team?g.left:g.right;
  for(const p of s.players){
    Object.assign(p,{x:p.team?670:330,y:mid+(p.slot<5?-1:1)*(12+p.slot)*m,
      vx:0,vy:0,speed:0,tackle:0,recover:0,kick:0,cooldown:0});
  }
  const a=s.bySlot[team][9],q=s.bySlot[1-team][slot];
  Object.assign(a,{x:end-dir*depth*m,y:mid+wide*m,dx:dir,dy:0,vx:dir*pace*m});
  Object.assign(q,{x:a.x-dir*(tackle?.93:.645)*m,y:a.y,vx:dir*speed*m,tackle:tackle?.17:0,tx:dir,ty:0});
  Object.assign(s.ball,{x:a.x+dir*.64*m,y:a.y,z:0});
  Object.assign(s,{phase:'play',possession:team,owner:a,lastTouch:a,user:team&&!q.gk?q:s.teams[0][1],
    held:0,think:0,shield:0,flight:null,offside:null,advantage:null,setPiece:null,kickoffTaker:null});
  if(!team)s.user=a;
  BallControl.acquire(s,a,null,true);
  return {s,a,q,b:s.ball,dir,end};
}
function out(s,a){
  s.owner=null;
  s.flight={kind:'loose',from:a,vx:0,vy:-12*m,vz:0,elapsed:.2};
  Object.assign(s.ball,{x:500,y:g.top,z:0});
  F.advance(s,.06);
}
function check(s,q,kind,reason){
  const card=s.cards.at(-1);
  assert.equal(card?.kind,kind,JSON.stringify(s.cards));
  assert.equal(card.reason,reason);assert.equal(card.team,q.team);assert.equal(card.num,q.num);
  assert.equal(card.half,s.half);assert.equal(card.added,Math.floor(s.addedTime));
  assert.equal(q.sentOff,kind!=='yellow');
  assert.equal(s.players.includes(q),kind==='yellow');
  assert.equal(s.teams[q.team].includes(q),kind==='yellow');
  assert(s.events.includes(kind==='yellow'?'yellowCard':'redCard'));
  assert(!s.pendingCards.length);
}
for(const team of [0,1]){
  const other=1-team;
  // Only the same player's repeated minor infringements build to a caution.
  for(const kid of [true,false]){
    const s=match(kid,kid?0:2);
    for(let i=1;i<=6;i++){
      const {q}=contest(team,{s});
      F.advance(s,dt);
      assert.equal(s.setPiece?.kind,'freeKick');
      assert.equal(s.stats[other].fouls,i);
      assert.equal(q.yellows,Math.floor(i/3));
      assert.equal(s.stats[other].yellows,Math.floor(i/3));
      assert.equal(s.cards.length,Math.floor(i/3));
      if(i===3)check(s,q,'yellow','persistent');
      if(i===6)check(s,q,'secondYellow','persistent');
      for(const p of s.teams[other])if(p!==q)assert.equal(p.yellows,0);
    }
    assert.equal(s.stats[other].reds,1);assert.equal(s.bySlot[other][2],null);
  }
  for(const [speed,kind,reason] of [[6.1,'yellow','reckless'],[7.4,'red','serious']]){
    const {s,q}=contest(team,{speed,tackle:true});
    F.advance(s,dt);
    check(s,q,kind,reason);
    assert.equal(s.stats[other].fouls,1);
    assert.equal(s.stats[other].yellows,+(kind==='yellow'));
    assert.equal(s.stats[other].reds,+(kind==='red'));
    assert.equal(s.setPiece?.reason,'danger');
  }
  // Denial of an obvious opportunity requires control and a clear route.
  for(const mode of ['clear','cover','wide','back','heavy','keeper','high','far']){
    const {s,a,q,b,dir}=contest(team,{depth:mode==='far'?41:20,pace:2.55,wide:mode==='wide'?18:0});
    if(mode==='cover')Object.assign(s.bySlot[other][4],{x:a.x+dir*7*m,y:mid});
    if(mode==='back')a.vx=-dir*2*m;
    if(mode==='heavy')b.x+=dir*2*m;
    if(mode==='keeper')Object.assign(s.bySlot[other][0],{x:b.x+dir*1.25*m,y:mid});
    if(mode==='high')b.z=m;
    q.x=a.x-dir*.63*m;
    const c=R.check(s,R.contacts(s),null,1);
    assert(c);
    const booking=R.report(s,c);
    if(mode==='clear')assert.deepEqual(booking,{player:q,reason:'dogso',direct:true});
    else assert(!booking,mode);
  }
  // Inside the area distinguish a genuine side-on challenge for the ball
  // from bringing down the last attacker from behind.
  for(const side of [true,false]){
    const {s,a,q,b,dir}=contest(team,{depth:13,pace:2.55});
    if(side){
      Object.assign(q,{x:a.x,y:a.y+dir*.635*m,vx:1.1*dir*m,vy:-dir*4.6*m});
      b.x=a.x+dir*.86*m;s.shield=1;
    }
    F.advance(s,dt);
    check(s,q,side?'yellow':'red','dogso');
    assert.equal(s.setPiece?.kind,'penalty');
    assert.equal(s.setPiece.team,team);
  }
  // The same broken clear run is a red on recall and a caution if the
  // runner continues unimpeded. No changes to the lineup during the wait.
  for(const earned of [true,false]){
    const {s,a,q,dir}=contest(team,{depth:24,pace:3.7,speed:5.8});
    F.direction(s,dir,0);
    F.advance(s,dt);
    assert.equal(s.advantage?.booking?.reason,'dogso');
    assert.equal(s.cards.length,0);assert(s.players.includes(q));
    q.x=500;
    if(earned){
      F.advance(s,.83);
      assert(!s.advantage);
      assert.equal(s.pendingCards[0].direct,false);
    }
    out(s,a);
    check(s,q,earned?'yellow':'red','dogso');
    assert.equal(s.setPiece.kind,earned?'throwIn':'freeKick');
    assert.equal(!!s.setPiece.recalled,!earned);
  }
  // A dangerous late lunge must not erase a legal goal in flight. A
  // missed shot comes back for the penalty. Both outcomes show one red.
  for(const goal of [true,false]){
    const {s,a,b,dir,q}=contest(team,{depth:10,speed:7.6,tackle:true});
    s.owner=null;
    s.flight={kind:'shot',from:a,elapsed:.06,vx:22*dir*m,vy:0,vz:0,travel:m,range:10*m};
    b.x=a.x+dir*1.7*m;
    if(!goal)b.y=mid-7*m;
    s.clock=s.seconds-dt;
    F.advance(s,dt);
    assert(s.advantage);assert.equal(s.cards.length,0);
    F.advance(s,.52);
    assert.equal(s.score[team],+goal);
    assert.equal(s.phase,goal?'goal':'restart');
    if(!goal)assert.equal(s.setPiece.kind,'penalty');
    assert.equal(s.stats[other].fouls,1);
    assert.equal(s.cards.length,1);
    check(s,q,'red','serious');
  }
}
console.log('✓ XI cards in both directions, overlapping cautions, keeper cover, clear chances, recalls and shots in flight');
// Slot indexes are stable for tactics. Live arrays stay dense for physics,
// controls and rendering. Remove every slot in turn on both sides.
function verify(s){
  assert.deepEqual(s.players,s.teams.flat());
  assert(s.teams[0].includes(s.user)&&!s.user.gk);
  assert(!s.owner||s.players.includes(s.owner));
  for(const team of [0,1]){
    const group=s.teams[team];
    assert.deepEqual(s.bySlot[team].filter(Boolean),group);
    assert.equal(group.filter(p=>p.gk).length,1);
    assert(group[0].gk);
    for(const p of group){
      assert.equal(p,s.bySlot[team][p.slot]);assert(!p.sentOff);
      assert(Number.isFinite(p.x+p.y+p.vx+p.vy+p.dx+p.dy));
    }
  }
  const next=F.nextDefender(s);
  if(next)assert(s.teams[0].includes(next)&&!next.gk);
}
for(const team of [0,1])for(let slot=0;slot<11;slot++){
  const {s,q}=contest(team,{slot,speed:7.7,tackle:true});
  const other=1-team,replacement=s.bySlot[other][5];
  const member=replacement.member;
  if(slot===0){
    replacement.yellows=1;
    if(other===0)s.user=replacement;
  }
  s.clock=s.seconds-dt;
  F.advance(s,dt);
  check(s,q,'red','serious');
  assert.equal(s.phase,'restart');
  assert.equal(s.players.length,21);assert.equal(s.teams[other].length,10);
  if(slot===0){
    assert.equal(s.bySlot[other][5],null);
    assert.equal(s.teams[other][0],replacement);
    assert.equal(replacement.member,member);
    assert.equal(replacement.yellows,1);
    assert.equal(replacement.roleId,'gk');
    assert.equal(replacement.x,replacement.home.x);assert.equal(replacement.y,mid);
  }else assert.equal(s.bySlot[other][slot],null);
  verify(s);
  const before=s.user;
  F.select(s,q);assert.equal(s.user,before);
  assert(!s.setPiece.wall.includes(q));
  assert.equal(F.tackle(s),false);
  for(const kid of [true,false])for(const live of [true,false]){
    const html=MatchBoard.inspect(kid,s,slot,live);
    assert.doesNotMatch(html,/undefined|NaN/);
    assert.equal(html.match(/data-role-slot=/g).length,s.teams[0].length);
    if(live)assert.equal(html.match(/class="xi-opponent"/g).length,s.teams[1].length);
    if(!other&&slot)assert(!html.includes('data-role-slot="'+slot+'"'));
  }
  assert.equal(MatchBoard.captions(s,340,220).length,s.teams[0].length);
  F.advance(s,1.7);assert.equal(s.phase,'half');
  F.start(s);assert.equal(s.half,2);
  assert(s.teams[1].includes(s.kickoffTaker));
  assert(s.teams[1].includes(s.kickoffWing));assert.notEqual(s.kickoffTaker,s.kickoffWing);
  assert.equal(s.kickoffTaker.y,mid);
  assert.equal(s.cards.length,1);
  F.advance(s,1.4);verify(s);
  assert.equal(s.kickoffTaker,null);
  // Both corners and all other restarts must use a live taker.
  for(const side of [0,1])for(const kind of ['throwIn','goalKick','corner','penalty','freeKick']){
    s.ball.y=side?g.top:g.bottom;
    const p=kind==='penalty'||kind==='freeKick'?
      R.setup(s,{team:side,kind,victim:q,x:500,y:mid}):R.boundary(s,kind,side);
    assert(s.teams[side].includes(p));verify(s);
  }
}
console.log('✓ All 22 dismissals, emergency keepers, live controls, pitch board, second-half kick-off and set pieces');
// Repeated dismissals cannot be filled from the bench. Losing a fifth
// player leaves fewer than seven, which ends the match immediately.
for(const team of [0,1]){
  const s=match(),other=1-team;
  for(const [i,slot] of [9,8,10,6,7].entries()){
    const {q}=contest(team,{s,slot,speed:7.7,tackle:true});
    F.advance(s,dt);check(s,q,'red','serious');
    verify(s);assert.equal(s.teams[other].length,10-i);
    assert.equal(s.phase,i===4?'end':'restart');
    if(i===3){
      F.advance(s,4);
      if(s.owner===s.user)assert(F.kick(s,'pass',.45));
      F.advance(s,1);verify(s);
    }
  }
  assert.deepEqual(s.abandoned,{team:other,reason:'players'});
  assert.equal(s.setPiece,null);
  const clock=s.clock;
  F.advance(s,1);
  assert.equal(s.clock,clock);assert.equal(s.phase,'end');
}
// No cards in practice or on the small pitch.
{
  const {s}=contest(0,{speed:8,tackle:true});
  s.drill='loft';F.advance(s,dt);
  assert.equal(s.cards.length,0);
  const small=F.make(true,0,30,[],4);
  F.start(small);assert.equal(R.contacts(small,dt),null);
  assert.equal(small.players.length,10);
}
console.log('✓ Minimum size enforced without affecting short-pitch games or drills');
// During a long run under advantage, the player cannot be warned again
// for persistence without having seen the original caution.
{
  const {s,q,a,dir}=contest(0);
  q.x=a.x-dir*.63*m;
  const c=R.check(s,R.contacts(s),null,1);
  for(let i=0;i<8;i++)R.report(s,c);
  assert.equal(s.pendingCards.length,1);
  out(s,a);
  check(s,q,'yellow','persistent');
  assert.equal(q.minorFouls,0);
}
// A player already on a yellow whose second booking was delayed cannot
// come back to break up the move. Stop for the indirect free kick.
for(const team of [0,1]){
  const {s,a,q,dir}=contest(team,{depth:24,pace:3.7,speed:5.8});
  q.yellows=1;
  F.direction(s,dir,0);F.advance(s,dt);
  q.x=500;
  F.advance(s,.83);
  assert(!s.advantage);
  assert.equal(s.pendingCards[0].direct,false);
  assert.equal(s.cards.length,0);
  assert(s.players.includes(q));
  Object.assign(q,{x:500,y:mid,vx:0,vy:0,dx:dir,dy:0,tackle:0,recover:0});
  Object.assign(s.ball,{x:q.x-dir*.55*m,y:mid,z:0});
  s.owner=null;s.flight={kind:'loose',from:a,vx:dir*3*m,vy:0,vz:0,elapsed:.29};
  F.advance(s,dt);
  check(s,q,'secondYellow','dogso');
  assert.equal(s.setPiece?.kind,'indirect');
  assert.equal(s.setPiece.reason,'dismissal');
}
// A red shown at the instant of a goal changes neither the earlier poses
// nor the jersey associated with each pose in the saved clip.
for(const team of [0,1]){
  const {s,a,q,dir,b}=contest(team,{slot:9,depth:10,speed:7.6,tackle:true});
  const rec=MatchReplay.recorder(s);
  const ids=players=>players.map(p=>[p.team,p.num,p.slot,p.gk]);
  const before=ids(s.players);
  s.owner=null;
  s.flight={kind:'shot',from:a,elapsed:.06,vx:dir*22*m,vy:0,vz:0,travel:m,range:10*m};
  b.x=a.x+dir*1.7*m;
  F.advance(s,1.1,null,rec.tick);
  check(s,q,'red','serious');
  assert.equal(s.phase,'goal');
  const clip=rec.clips.get(0),after=ids(s.players);
  assert(clip);assert.equal(before.length,22);assert.equal(after.length,21);
  let scene;
  window.makeFiveField=()=>state=>{scene=state};
  const view=MatchReplay.player({},clip);
  for(const t of [0,view.duration,view.duration*.2,view.duration*.75,0]){
    view.draw(t);
    assert.deepEqual(ids(scene.players),scene.phase==='goal'?after:before);
    for(const p of scene.players)assert(Number.isFinite(p.x+p.y+p.dx+p.dy+p.speed));
  }
  F.advance(s,1.2,null,rec.tick);
  verify(s);
  if(team){
    const active=s.user;
    assert.equal(s.kickoffTaker,active);
    assert.equal(active.y,mid);
    F.select(s,q);assert.equal(s.user,active);
    F.aim(s,'pass',.5,{},q);assert.equal(s.aim,null);
    assert(!F.kick(s,'pass',.5,{},q));assert(!s.flight);
    assert(F.kick(s,'pass',.5));assert.notEqual(s.flight.receiver,q);
  }else{
    assert(s.teams[1].includes(s.flight?.receiver||s.owner));
  }
  view.draw(0);assert.deepEqual(ids(scene.players),before);
}
console.log('✓ Delayed cards, interference, same-tick goal replay, live receivers and stale commands');
// The actual XI screen and input handlers, with no browser or audio.
for(const file of ['pad','play-touch','five-input','match','five-screen'])await import('./'+file+'.js');
class Element{
  nodes=new Map();style={};dataset={};children=[];attrs={};
  classList={toggle(){},add(){},remove(){}};
  addEventListener(key,fn){this[key]=fn}
  querySelector(q){
    if(!this.nodes.has(q)){
      const node=new Element();
      if(q==='.actions')node.children=['through','shoot','pass','dash','loft'].map(fiveKey=>({dataset:{fiveKey},classList:{toggle(){}}}));
      this.nodes.set(q,node);
    }
    return this.nodes.get(q);
  }
  querySelectorAll(q){return q==='[data-player]'?dots:[]}
  setAttribute(k,v){this.attrs[k]=v}
  showModal(){this.open=true}
  close(){this.open=false}
  focus(){}
}
let raf,dots,root,state,now=500;
const events={};
Object.assign(globalThis,{
  performance:{now:()=>now},location:{search:'',hash:'#match/intro'},
  document:{body:new Element(),hidden:false,querySelector:()=>null,getElementById:()=>new Element(),
    addEventListener(k,f){events[k]=f},createElement:()=>new Element()},
  addEventListener(k,f){events[k]=f},
  requestAnimationFrame(f){raf=f;return 1},
  cancelAnimationFrame(){raf=null},
  matchMedia:()=>({matches:false,addEventListener(){}}),practice:{isKid:()=>false,today:()=>20820},
  Playbook:{read:()=>({sound:false}),drills:Array(10).fill({title:['test']})},
  makeFiveField:()=>Object.assign(s=>{state=s},{resize(){},lens:{zoom:1,height:640}})
});
Object.assign(Match,{ping(){},liveCrowd(){},stopWhistle(){},finalCrowd(){}});
const down=key=>events.keydown({key,target:{},preventDefault(){}});
const up=key=>events.keyup({key});
function render(ms=100){now+=ms;raf(now)}
function start(){
  dots=Array.from({length:22},()=>new Element());
  const main=new Element();root=main.firstElementChild=new Element();
  Object.assign(root.querySelector('canvas'),{width:960,height:540,parentNode:{append(){}}});
  FiveScreen.start(main,'intro',()=>{},()=>{},'intro');
  main.click({target:{closest(){return this},dataset:{five:'go'},hasAttribute:()=>false}});
  render();
}
for(const mode of ['charge','defend','buffer']){
  start();
  const team=+(mode==='defend'),{s,a,q,b}=contest(team,{s:state,speed:7.8,tackle:true});
  if(mode==='buffer'){
    s.flight={kind:'pass',from:s.teams[0][1],receiver:a,x:a.x,y:a.y,
      elapsed:.4,vx:13*m,vy:0,vz:0,range:20*m,travel:14*m};
    s.owner=null;b.x=a.x-4*m;
    down('z');up('z');
  }else{
    down('Shift');down('d');down('x');
    assert(s.dash);
  }
  render();
  assert.equal(s.phase,'restart');
  assert(q.sentOff);
  assert.equal(s.players.length,21);
  assert(!s.press&&!s.contain&&!s.dash&&!s.target&&!s.aim);
  assert.deepEqual(s.input,{x:0,y:0});
  const live=dots.filter(p=>p.attrs.visibility!=='hidden');
  assert.equal(live.length,21);
  for(let i=0;i<live.length;i++){
    const {x,y,team}=s.players[i];
    if(team)assert.equal(live[i].attrs.transform,'translate('+Math.round(x)+' '+Math.round(y)+')');
    else assert.equal(live[i].attrs.cx,Math.round(x));
  }
  for(let i=0;i<16;i++)render();
  assert.equal(s.phase,'play');
  up('x');up('d');up('Shift');render();
  assert(!s.flight);
  assert.equal(s.owner,a);
  assert.equal(s.setPiece.kind,'freeKick');
  assert(!s.press&&!s.contain&&!s.dash&&!s.target&&!s.aim);
  assert(!s.user.sentOff);
  if(!team){
    down('x');up('x');
    assert.equal(s.flight.kind,'pass');
    assert(s.teams[0].includes(s.flight.receiver));
  }
  FiveScreen.dispose();
}
console.log('✓ Active dots on both radar sides, charge, queued finish and held defensive inputs cleared');
