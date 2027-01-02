import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','match-roles','match-board','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit,B=MatchBoard;
function make(kid=false,level=2,seed=37){
  const s=F.make(kid,level,30,B.lineup(kid),seed);
  F.start(s);s.phase='half';s.clock=30;F.start(s);return s;
}
function diagram(s){
  const svg={setAttribute(){}};
  const field={clientWidth:290,clientHeight:218,querySelector:()=>svg,querySelectorAll:()=>[]};
  B.fit({querySelector:()=>field},s);
  assert.doesNotMatch(svg.innerHTML,/NaN|undefined/);
  return svg.innerHTML;
}
for(const side of [1,-1]){
  const kid=side<0,s=make(kid),[blue,red]=s.teams;
  const place=(p,x,y)=>Object.assign(p,{x:P.left+m*x,y:P.mid+side*m*y});
  s.kickoffTaker=null;s.owner=red[6];s.space=0;
  place(red[6],23,11);place(s.ball,22.6,11);
  place(red[9],15,1);place(red[8],18,7);place(red[10],20,-12);
  FiveAI.mark(s);
  const d=s.marking,targets=d.lanes.filter(Boolean);
  assert.equal(targets.length,2);
  assert.equal(new Set(targets).size,targets.length);
  assert(!targets.includes(s.owner));
  assert(!d.lanes[d.press.slot]&&!d.lanes[d.cover.slot]&&!d.lanes[0]);
  assert.equal(diagram(s).match(/data-mark/g).length,targets.length);
  assert.match(B.inspect(kid,s,3,true),kid?/きいろの てんせん/:/黄色の点線/);
  assert.doesNotMatch(B.inspect(kid,s,3,false),/xi-brief/);
  F.setDefense(s,0);assert.equal(s.marking,d);
  const slot=d.lanes.indexOf(red[9]),marker=blue[slot];
  assert(marker);
  const tracked=FiveAI.target(s,marker);
  s.marking=null;
  const free=FiveAI.target(s,marker);
  const gap=p=>Math.hypot(p.x-red[9].x,p.y-red[9].y);
  assert(gap(tracked)<gap(free));
  place(red[9],3,1);s.motionTime+=.2;FiveAI.mark(s);
  assert(!s.marking.lanes.includes(red[9]),'do not drop the line for an offside player');
  // With the same live positions only the target of a free defender changes.
  place(red[6],68,11);place(s.ball,67.6,11);
  for(const p of red.slice(8))place(p,53,p.slot*3-26);
  s.motionTime+=.2;
  const coords=s.players.map(p=>[p.x,p.y]);
  const [normal,high,low]=[0,1,2].map(plan=>{
    F.setDefense(s,plan);FiveAI.mark(s);
    assert.equal(!!s.marking?.highLine,plan===1);
    assert.deepEqual(s.players.map(p=>[p.x,p.y]),coords);
    return FiveAI.target(s,blue[2]).x;
  });
  assert(high>normal+4*m&&normal>low+5*m);
  F.setDefense(s,'2');assert.equal(s.defensePlan,0);
  s.possession=0;s.owner=blue[8];FiveAI.mark(s);assert.equal(s.marking,null);
  s.overlap={runner:blue[1],wing:blue[8],target:blue[8]};
  assert.match(diagram(s),/data-run/);assert.match(B.inspect(kid,s,3,true),kid?/やじるし/:/水色の矢印/);
  s.setPiece={};assert.doesNotMatch(diagram(s),/data-run|data-mark/);
  F.practice(s,'corner');F.setDefense(s,2);assert.equal(s.defensePlan,0);
}
const small=F.make(false,1,30,[],1);F.setDefense(small,2);assert.equal(small.defensePlan,0);
// A real pass travels past a stationary manual defender. Press can reach
// the ball. Contain steps toward goal instead. No input stays manual on hard.
for(const mode of ['press','contain','idle']){
  const s=make();F.advance(s,.34);
  const f=s.flight,b=s.ball,p=s.teams[0][6];
  assert.equal(f.kind,'pass');F.select(s,p);
  const v=Math.hypot(f.vx,f.vy);
  const x=p.x=b.x+f.vx*.47+f.vy/v*1.75*m,y=p.y=b.y+f.vy*.47-f.vx/v*1.75*m;
  p.vx=p.vy=0;
  if(mode!=='idle')s[mode]=true;
  for(let t=0;t<5;t++)F.advance(s,.1);
  assert.equal(s.user,p);
  if(mode==='press')assert.equal(s.owner,p);
  else{
    assert.equal(s.possession,1);
    if(mode==='contain')assert(p.x<x-.65*m);
    else assert(Math.hypot(p.x-x,p.y-y)<.01*m);
  }
}
console.log('✓ Both sides mark distinct runners, respect offside, show live assignments and press during passes.');

// Reproducible sample of the first attack after half-time. Report a frame
// once even if multiple attackers in it have no marker within six metres.
if(process.env.MARK_GRID==='1')for(const press of [false,true]){
  const result={press,frames:0,open:0,shots:0,goals:0,passes:0,completed:0,fouls:0};
  for(const level of [0,1,2])for(let i=0;i<16;i++){
    const s=make(!!(i%2),level,Math.imul(i,2654435761)+2831);
    F.setTempo(s,1.25);
    const backs=s.teams[0].slice(1);
    for(let t=0;t<900&&s.phase==='play'&&!s.setPiece&&s.possession===1;t++){
      if(press)s.press=true;
      F.advance(s,1/30);
      if(!s.possession)break;
      if(t%6||s.ball.x>P.left+40*m||s.flight?.kind==='shot')continue;
      result.frames++;
      const onside=-Referee.offsideLine(s,1);
      if(s.teams[1].slice(1).some(p=>p!==s.owner&&p.x>=onside&&p.x<=P.left+27*m&&
          Math.abs(p.y-P.mid)<=16*m&&p.x<=s.ball.x+9*m&&
          backs.every(q=>Math.hypot(q.x-p.x,q.y-p.y)>6*m)))result.open++;
    }
    const st=s.stats[1];result.shots+=st.shots;result.goals+=s.score[1];result.fouls+=s.stats[0].fouls;
    result.passes+=st.passes;result.completed+=st.completed;
  }
  console.log(result);
}
