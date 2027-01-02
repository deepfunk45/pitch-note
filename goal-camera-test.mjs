// The live goal shot uses display poses. Only frames after the ball has
// crossed may leave the net and the next kick-off must use normal play.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','broadcast'])await import('./'+n+'.js');
const g=PitchScale,near=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} vs ${b}`);
function trial({team=0,kid=false,height=620,wide=false,reduce=false,hz=60,far=false,pad=false}){
  const canvas={dataset:pad?{immersive:'true',padRight:'190',padTop:String(height*.6)}:{}};
  const m=Broadcast.makeLens(true,kid,false,canvas);
  m.viewport(1000,height);
  Broadcast.select(kid,wide?'wide':'follow');
  const s=Five.make(kid,1,30,Object.values(Squad.lineup(kid)),7751);
  Five.start(s);s.possession=team;s.kickoffTaker=null;
  const dir=team?-1:1,x=team?g.left:g.right,hero=s.teams[team][9];
  Object.assign(hero,{x:x-dir*18*g.unit,y:g.mid+dir*8*g.unit});
  Object.assign(s.ball,{x:x-dir*1.5,y:g.mid+dir*2.8*g.unit,z:1});
  s.owner=null;s.user=s.teams[0][team?3:9];
  if(team)Object.assign(s.user,{x:hero.x-5,y:hero.y+20});
  s.flight={kind:'shot',vx:dir*175,vy:6,from:hero};
  for(let n=0;n<hz;n++)m.move(s,n/hz,false);
  const active=m.zoom;
  Object.assign(s,{phase:'goal',scorer:team,flight:null});
  s.ball.x=x+dir*1.5;
  const icon={...hero};
  if(far)icon.x=x-dir*80*g.unit;
  const frame=t=>{
    const p={...icon,x:icon.x+dir*8*t};
    const data={...s,phaseTime:t,goalHero:p,goalSource:s};
    m.move(data,1+t,reduce);
    const ball=m.point(s.ball),q=m.point(p);
    near(m.inverse(q.x,q.y).x,p.x);
    if(t<.31||wide||reduce||far){
      assert(ball.x>=0&&ball.x<=1000&&ball.y>=0&&ball.y<=height,JSON.stringify({ball,t,far,wide,reduce,team,height,pad}));
    }
    return {x:q.x,y:q.y,z:m.zoom,bx:ball.x,by:ball.y};
  };
  const start=frame(0);
  let last=start;
  for(let n=1;n<=hz*1.6;n++){
    const p=frame(n/hz);
    if(wide||reduce||n/hz<=.31){
      near(p.z,start.z);near(p.bx,start.bx);near(p.by,start.by);
    }else{
      assert(p.z>=last.z-1e-8);
      assert(Math.abs(Math.log(p.z/last.z))*hz<.7);
    }
    last=p;
  }
  if(!wide&&!reduce){
    assert(last.z>start.z*1.4);
    assert(Math.abs(Math.log(active/start.z))<.05);
    if(!far)assert(Math.abs(last.x-500)<95&&Math.abs(last.y-height/2)<height*.27);
  }
  // Restore normal tracking immediately at the restart.
  Object.assign(s,{phase:'play',possession:1-team,phaseTime:0});
  s.ball.x=500;s.ball.y=g.mid;s.user=s.teams[0][9];s.kickoffTaker=s.user;
  Object.assign(s.user,{x:495,y:g.mid});
  m.move(s,3,reduce);
  const fresh=Broadcast.makeLens(true,kid,false,canvas);
  fresh.viewport(1000,height);fresh.move(s,3,reduce);
  near(m.zoom,fresh.zoom);near(m.x,fresh.x);near(m.y,fresh.y);
  return last;
}
for(const team of [0,1])for(const kid of [false,true])for(const height of [285,462,640,1000]){
  const args={team,kid,height};
  for(const option of ['wide','reduce','far','pad'])trial({...args,[option]:true});
  const low=trial({...args,hz:20}),high=trial({...args,hz:120});
  near(low.z,high.z);near(low.x,high.x);near(low.y,high.y);
}
console.log('✓ Live goal camera, net hold, scorer, long-range fallback, fixed view and return to kick-off');
