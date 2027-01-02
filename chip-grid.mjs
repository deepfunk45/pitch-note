// Controlled XI finishes. Compare the same aiming direction, initial
// keeper and outfield positions with and without an explicit scoop.
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const file of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
    'body-physics','net-physics','five','chip-practice'])await import('./'+file+'.js');
const F=Five,P=PitchScale,m=P.unit;
const round=v=>Math.round(v*1000)/1000;
export function finish({kid=false,level=1,seed=3127,depth=8,distance=15.4,chip=true,
    power=.32,y=0,dt=1/120,live=false,run=false,dash=false}={}){
  const s=F.make(kid,level,30,Object.values(Squad.lineup(kid)),seed);
  F.start(s);F.practice(s,'chip');
  const g=s.teams[1][0],p=s.teams[0][9],b=s.ball;
  assert.equal(p,s.owner);
  if(live||run)s.drill=null;
  const trace=ChipPractice.watch(s);
  g.x=P.right-depth*m;
  if(depth<4)g.vx=0;
  b.x=P.right-distance*m;p.x=b.x-.6*m;
  if(run){
    // Release the striker from 24m. The keeper starts on his line and
    // decides how far to come out, while two defenders give chase.
    const place=(a,d)=>{a.x=P.right-d*m;a.vx=a.vy=0};
    place(g,1.65);place(p,24.55);place(b,24);
    place(s.teams[1][2],30);place(s.teams[1][3],31);
    BallControl.acquire(s,p,null,true);
    F.direction(s,1,0);s.dash=dash;
    for(let i=0;i<600&&s.owner===p&&(P.right-b.x)>distance*m;i++)F.advance(s,1/120);
    if(s.owner!==p||s.phase!=='play')return {lost:true,kid,level,distance,power,dash,seed,chip};
    depth=round((P.right-g.x)/m);
  }
  const start={...b};
  F.aim(s,'shoot',power,{y,chip});
  const a=s.aim,at=s.events.length;
  assert(F.kick(s,'shoot',power,{y,chip}));
  const f=s.flight;
  for(const k of ['vx','vy','vz','wx','wy','wz','goalZ','duration','peak'])assert(f[k]===a[k],k+' preview and launch');
  assert.equal(!!a.chip,chip);
  assert.equal(!!f.chip,chip);
  if(live)assert.equal(!!s.shotLog[0].chip,chip);
  let height=0,error=0,gap=Infinity,over;
  function record(){
    trace.tick();
    if(s.flight!==f||f.bounces||s.phase!=='play')return;
    const expected=BallPhysics.sample(start,a,f.elapsed);
    error=Math.max(error,Math.hypot(b.x-expected.x,b.y-expected.y,b.z-expected.z)/m);
    const d=Math.abs(b.x-g.x);
    if(d<gap){gap=d;over=b.z/m}
    height=Math.max(height,b.z/m);
  }
  for(let i=0;i<600&&s.phase==='play'&&s.flight===f;i++)F.advance(s,dt,null,record);
  const event=s.events.slice(at).find(e=>['parry','goal','save','block','post','bar'].includes(e))||
    s.setPiece?.kind||s.phase;
  return {kid,level,seed,chip,depth,distance,y,power,dash,seconds:round(f.elapsed),speed:s.lastShotKmh,
    peak:round(height),goalZ:round(a.goalZ/m),nearKeeper:round(over||0),error,event,
    goals:s.score[0],log:s.shotLog.length,chart:!!trace.result(kid),tip:trace.tip(kid,!!s.score[0],'B')};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  if(process.argv.includes('--run')){
    for(const level of [0,1,2])for(const seed of [3127,112899])for(const dash of [false,true])
      for(const distance of [17,15,13,11,9,7])for(const power of [.18,.45,.65])
        for(const chip of [false,true])console.log(JSON.stringify(finish({level,seed,dash,distance,power,chip,run:true,dt:1/30})));
  }else{
    const samples=[];
    for(const kid of [true,false])for(const level of [0,1,2])for(const seed of [3127,112899])
      for(const depth of [1.2,4.5,8])for(const distance of [12,15.4,19])
        for(const power of [0,.32,.62,.8,1])for(const chip of [true,false]){
          const row=finish({kid,level,seed,depth,distance,power,chip,live:true,dt:1/30});
          if(process.argv.includes('--raw'))console.log(JSON.stringify(row));
          samples.push(row);
        }
    if(!process.argv.includes('--raw'))for(const depth of [1.2,4.5,8])for(const chip of [true,false]){
      const cases=samples.filter(s=>s.depth===depth&&s.chip===chip);
      const goals=cases.filter(s=>s.goals);
      console.log({depth,chip,count:cases.length,goals:goals.length,short:goals.filter(s=>s.power<=.32).length,
        maximumError:Math.max(...cases.map(s=>s.error))});
    }
  }
}
