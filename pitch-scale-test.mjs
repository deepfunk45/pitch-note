// Match scale and camera invariants are shared by both profiles.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
const stored=new Map();
globalThis.localStorage={getItem:k=>stored.get(k),setItem:(k,v)=>stored.set(k,v)};
for(const name of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five','broadcast'])await import('./'+name+'.js');
const {PitchScale:g,Broadcast:B,Five:F}=window;
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' expected '+b);
near((g.right-g.left)/g.unit,105);
near((g.bottom-g.top)/g.unit,68);
near((g.goalBottom-g.goalTop)/g.unit,7.32);
near(g.goalHeight/g.unit,2.44);
near(g.postR*2/g.unit,.12);
near(g.bodyScale*67/g.unit,1.78);
const visible=p=>p.x>0&&p.y>0&&p.x<1000&&p.y<640;
let frames=0,shots=0;
for(const kid of [true,false]){
  const start=(level,seed)=>{
    const lineup=Squad.lineup(kid);
    const s=F.make(kid,level,30,Squad.slots.map(q=>lineup[q.id]),seed);
    F.start(s);s.hint=F.suggestion(s);
    return s;
  };
  const s=start(0,235),lens=B.makeLens(true,kid);
  assert.equal(B.view(kid,true),'follow');
  lens.move(s,0,false);
  assert(lens.zoom>3.5);
  // An unrequested suggestion on the opposite wing shouldn't drag the
  // player across the screen. Off-screen picks are tested in eleven-view.
  const before=lens.point(s.user);
  s.hint={receiver:s.teams[0][10]};lens.move(s,.1,false);
  near(lens.point(s.user).y,before.y);
  near(lens.point(s.user).k,before.k);
  near(lens.bodyScale*67,g.height);
  const centre=lens.point({x:500,y:g.mid}),end=lens.point({x:g.right,y:g.mid});
  near((end.x-centre.x)/(centre.k*g.height),52.5/1.78);
  B.select(kid,'wide');lens.move(s,1,false);near(lens.zoom,1);
  for(const x of [g.left,g.right])for(const y of [g.top,g.bottom])assert(visible(lens.point({x,y})));
  B.select(kid,'follow');lens.move(s,2,true);near(lens.zoom,1);
  // Defender handover across the pitch. Keep the ball on screen, ease
  // the pan rather than jumping, and settle on the new player within 250 ms.
  s.user=s.teams[0][8];s.ball.x=s.user.x;s.ball.y=s.user.y;s.hint=null;s.possession=1;
  lens.move(s,3,false);s.user=s.teams[0][10];
  for(let i=1;i<=30;i++){
    const before=lens.point(s.ball);
    lens.move(s,3+i/60,false);
    const after=lens.point(s.ball);
    assert(visible(after));
    assert(Math.hypot(before.x-after.x,before.y-after.y)<100);
    if(i>=15)assert(visible(lens.point(s.user)));
  }
  for(const level of [0,1,2]){
    const game=start(level,122+level);
    // Whistles, celebrations and set-piece decisions pause the match clock.
    // Budget those separately so a match with several fouls still completes.
    let focus,age=0,liveFrames=0;
    for(let i=0;i<9000&&game.phase!=='end';i++){
      if(game.phase==='play'&&!game.setPiece)liveFrames++;
      if(game.phase==='half')F.start(game);
      if(game.phase==='play'){
        game.press=game.possession===1;game.dash=true;
        if(game.owner===game.user){
          const hint=F.suggestion(game);
          if(hint&&game.held>.64)F.kick(game,hint.kind,.5,{},hint.receiver);
          else if(game.user.x>685&&game.held>.18)F.kick(game,'shoot',.96);
          else if(game.held>.45&&game.user.x<505)F.kick(game,'pass',.8,{x:1,y:0});
          else F.direction(game,1,(344-game.user.y)/225);
        }else F.direction(game,0,0);
      }
      F.advance(game,1/60);game.hint=F.suggestion(game);
      lens.move(game,i/60,false);frames++;
      if(focus!==game.user){focus=game.user;age=0}
      const ball=lens.point(game.ball),user=lens.point(game.user);
      assert(visible(ball));
      // A switch of play can take several seconds. Only the remote pass
      // receiver may still be off-screen after the usual defender handover.
      // Show them before the final fifth of the pass and within 8 metres.
      if(age++>=15&&!visible(user)){
        const f=game.flight;
        assert.equal(f?.kind,'pass');
        assert.equal(f.receiver,game.user);
        assert(f.travel<.8*f.range);
        assert(Math.hypot(game.user.x-game.ball.x,game.user.y-game.ball.y)>8*g.unit);
      }
      assert(lens.zoom>=1&&lens.zoom<=4.35);
      for(const p of [game.ball,game.user]){
        const q=lens.point(p),inv=lens.inverse(q.x,q.y);
        near(inv.x,p.x);near(inv.y,p.y);
      }
    }
    assert.equal(game.phase,'end');
    assert.equal(game.clock,60);assert(liveFrames<=4300);
    shots+=game.stats[0].shots+game.stats[1].shots;
  }
}
assert(shots>0);
console.log('✓ XI metric proportions, switching, reduced motion, camera tracking and picking across '+frames+' frames');
