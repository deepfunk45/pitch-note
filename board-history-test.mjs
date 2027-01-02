// Scrubbing the formation must never rewind the actual match, borrow a
// shirt from a different lineup or reveal a marking decision from the future.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','formations','five-ai','referee','ball-physics','impact',
  'ball-control','body-physics','net-physics','five','match-roles','match-replay','match-board'])
  await import('./'+n+'.js');
const F=Five,P=PitchScale,B=MatchBoard;
const game=(kid,id)=>{
  const s=F.make(kid,1,30,B.lineup(kid),561);
  Formations.set(s,id);F.start(s);
  return s;
};
const state=s=>JSON.stringify([s.clock,s.addedTime,s.motionTime,s.score,s.stats,s.ball.x,s.ball.y,
  s.players.map(p=>[p.x,p.y,p.vx,p.vy,p.slot,p.num])]);
let layouts=0;
for(const kid of [false,true])for(const id of Formations.ids)for(const tempo of F.tempos){
  const s=game(kid,id),r=MatchReplay.recorder(s);
  F.setTempo(s,tempo);
  assert.deepEqual(r.recent(),[]);
  F.kick(s,'pass',.32);
  const log=[];
  for(let i=0;i<5;i++){
    F.advance(s,.5,null,r.tick);
    log.push([s.clock,s.players.map(p=>[p.x,p.y])]);
  }
  const before=state(s),views=[s,...r.recent()];
  assert.equal(views.length,5);
  for(const [step,view] of views.entries()){
    if(step){
      assert.equal(view.ago,step*.5);
      const [clock,at]=log[4-step];
      assert(Math.abs(clock+view.ago-s.clock)<.009);
      assert.equal(view.players.length,22);
      for(const [i,p] of view.players.entries()){
        assert.equal(view.bySlot[p.team][p.slot],p);
        assert.equal(p.num,s.players[i].num);
        assert(Math.hypot(at[i][0]-p.x,at[i][1]-p.y)<.1*P.unit);
      }
    }
    // A pending formation switch is not applied to the historical shirts.
    const html=B.inspect(kid,s,5,true,(id+1)%3,views,step);
    assert(html.includes('data-xi-system="'+id+'"'));
    assert(!/NaN|undefined/.test(html));
    assert.equal(html.match(/data-step-back=/g).length,5);
    assert(html.includes('data-step-back="'+step+'" aria-pressed="true"'));
    assert(html.includes(kid?'>1.5びょう</button>':'>1.5秒前</button>'));
    if(kid)assert(html.includes('aria-label="1.5びょうまえ"'));
    if(step)assert(!html.includes('xi-brief'));
    for(const [w,h] of [[220,218],[350,220],[430,266]]){
      const svg={setAttribute(){}};
      const field={clientWidth:w,clientHeight:h,querySelector:()=>svg,querySelectorAll:()=>[]};
      B.fit({querySelector:()=>field},view,views.slice(step),5);
      assert(!/NaN|undefined/.test(svg.innerHTML));
      assert.equal(svg.innerHTML.includes('data-track'),step<4);
      assert.equal(svg.innerHTML.includes('data-back-line'),true);
      layouts++;
    }
  }
  assert(!B.inspect(kid,s,5,false,id,views).includes('data-step-back'));
  views[2].players[1].x=-10;views[2].ball.x=-10;
  assert(r.recent()[1].players[1].x>0&&r.recent()[1].ball.x>0);
  assert.equal(state(s),before);
  Formations.set(s,(id+1)%3);assert.deepEqual(r.recent(),[]);
  F.advance(s,.6,null,r.tick);
  assert.equal(r.recent().length,1);
  s.bySlot[0][2]=null;F.rebuild(s);assert.deepEqual(r.recent(),[]);
  F.advance(s,.6,null,r.tick);
  assert.equal(r.recent()[0].bySlot[0][2],null);
  s.setPiece={kind:'throw'};r.tick();s.setPiece=null;
  assert.equal(r.recent().length,0);
}
// An actual tempo change and added time in the same passage of play.
{
  const s=game(false,2),r=MatchReplay.recorder(s);
  s.kickoffTaker=null;
  let elapsed=0;
  for(let n=0;n<320;n++){
    F.setTempo(s,n<120?1:1.45);
    elapsed+=1/(120*s.tempo);
    s.clock=Math.min(30,29.3+elapsed);
    s.addedTime=Math.max(0,elapsed-.7);
    s.ball.x=500+60*elapsed;
    r.tick();
  }
  for(const view of r.recent())assert(Math.abs(view.ball.x-(s.ball.x-60*view.ago))<.01);
  assert.equal(r.recent().length,4);
  s.phase='goal';assert.deepEqual(r.recent(),[]);
}
console.log('✓ '+layouts+' layouts, half-second samples at each tempo, time added, dismissals, resets, no match mutation');
