// The nine is moving towards the far centre-back when the winger returns
// the ball. Check the playable side with the same plan and kick as the game.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','formations','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit;
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} differs from ${b}`);
function fixture(side,kid,tempo){
  const s=F.make(kid,0,45,Object.values(Squad.lineup(kid)),2831);
  F.setTempo(s,tempo);Formations.set(s,1);F.start(s);
  const [home,away]=s.teams,nine=home[9],wing=home[side<0?8:10];
  function place(p,depth,y,vx=0,vy=0){
    Object.assign(p,{x:P.right-depth*m,y:P.mid+side*y*m,vx:vx*m,vy:side*vy*m});
  }
  for(const p of home.slice(1))place(p,68+p.slot,-20+4*p.slot);
  for(const p of away.slice(1))place(p,42+p.slot,-23+4*p.slot);
  place(away[0],2,0);place(away[2],16,-12);
  place(nine,23,0,5.8,-2);
  place(wing,30.5,25);place(s.ball,30,25);
  s.user=s.owner=wing;s.previousPass=nine;
  s.kickoffTaker=s.kickoffWing=null;s.held=.1;
  const preview=(vector={},receiver=null,kind='pass')=>{
    F.aim(s,kind,0,vector,receiver);
    return s.aim;
  };
  return {s,nine,away,place,preview};
}
for(const kid of [false,true])for(const tempo of F.tempos){
  let previous;
  for(const side of [-1,1]){
    const {s,nine,away,place,preview}=fixture(side,kid,tempo);
    // With a clear lane the usual lead along the runner's velocity wins.
    const straight=preview();
    assert(straight.onRun&&straight.receiver===nine);
    near((straight.y-nine.y)/(straight.x-nine.x),nine.vy/nine.vx);
    // The defender guards the usual endpoint, leaving the near side free.
    place(away[3],18,-4);
    const a=preview(),feet=preview({},nine);
    assert(a.onRun&&a.receiver===nine&&side*(a.y-nine.y)>0);
    assert(!feet.onRun&&a.x>feet.x+.3*m);
    assert(Math.hypot(a.x-nine.x,a.y-nine.y)<=5*m+1e-7);
    if(previous){near(a.x,previous.x);near(a.y+previous.y,2*P.mid)}
    previous=a;
    function ordinary(p,what){
      assert(p.receiver===nine&&!p.onRun,what);
      near(p.x,feet.x);near(p.y,feet.y);
    }
    ordinary(preview({x:.3,y:-side}),'directed');
    for(const kind of ['through','loft'])assert(!preview({},null,kind).onRun);
    for(const [key,value] of [['held',.5],['previousPass',null],['level',1],['level',2],
      ['setPiece',{kind:'freeKick',team:0}],['drill','pass']]){
      const old=s[key];s[key]=value;
      ordinary(preview(),key);s[key]=old;
    }
    // The second defender blocks the corridor, guards the endpoint while
    // moving away, or steps into it from outside the initial safety radius.
    const marker=away[4],old={x:marker.x,y:marker.y,vx:marker.vx,vy:marker.vy};
    for(const [label,depth,y,vy] of [['lane',24.5,13,0],['close',19,-.35,-5],['closing',19,-2,5]]){
      place(marker,depth,y,0,vy);
      const blocked=preview();
      assert(!blocked.onRun&&blocked.receiver===nine,label);
    }
    Object.assign(marker,old);
    assert(F.kick(s,'pass'));
    assert(s.flight.onRun&&s.flight.receiver===nine);
    near(s.flight.x,a.x);near(s.flight.y,a.y);
    for(let i=0;s.flight&&i<360;i++)F.advance(s,1/(tempo*120));
    assert(s.owner===nine&&s.stats[0].completed===1,'the return has to reach the runner');
  }
}
console.log('✓ XI wing returns, normal and near-side leads, protected lanes, manual targets and reception');
