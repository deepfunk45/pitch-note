// Same controls on the two sides of an XI practice. Direct corners
// isolate inswing, height, keeper interventions and frame rebounds.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit,dt=1/120,seed=Number(process.argv[2]||71851013);
function setup(kid,level,kind,side){
  for(let k=0;k<50;k++){
    const game=F.make(kid,level,45,Object.values(Squad.lineup(kid)),Math.imul(seed+k,2654435769));
    F.start(game);F.practice(game,kind);
    if(Math.sign(game.ball.y-P.mid)===side)return game;
  }
  throw Error('missing flank');
}
function trial(kid,level,kind,side,power,aim,charge){
  const s=setup(kid,level,kind,side),b=s.ball;
  const out={kid,level,kind,side,power,aim,charge};
  const near=p=>Math.min(...s.teams[1].filter(q=>!q.gk).map(q=>Math.hypot(p.x-q.x,p.y-q.y)/m));
  let f,p,shot,contact;
  function shoot(){
    if(s.owner!==p||s.phase!=='play')return;
    F.aim(s,'shoot',charge,{y:aim});const a=s.aim;
    out.range=Math.hypot(P.right-b.x,P.mid-b.y)/m;
    out.pressure=near(b);out.z=b.z/m;out.rise=p.leap?.z||0;
    out.angle=Math.atan2(P.mid-b.y,Math.max(.01,P.right-b.x))*180/Math.PI;
    assert(F.kick(s,'shoot',charge,{y:aim}));
    shot=s.flight;
    for(const k of ['vx','vy','vz','wz'])assert.equal(shot[k],a[k]);
    out.speed=Math.hypot(shot.vx,shot.vy,shot.vz)/m;out.bend=shot.wz;
    out.foot=p.strike.side;out.target=(shot.y-P.mid)/m;out.underBar=shot.goalZ/m;
  }
  if(kind==='corner'){p=s.owner;shoot()}
  else{
    assert(F.kick(s,'loft',power));
    f=s.flight;p=f.receiver;
    const first=Impact.first;
    Impact.first=(state,...args)=>{
      const h=first(state,...args);
      if(s.flight===f&&h?.kind==='take'&&!contact)contact=h;
      return h;
    };
    try{
      for(let i=0;i<420&&s.phase==='play'&&s.flight===f;i++)F.advance(s,dt,shoot);
    }finally{Impact.first=first}
    out.part=contact?.part;out.control=+(contact?.who===p);
    out.preSpeed=Math.hypot(f.vx,f.vy,f.vz)/m;
    out.hang=f.duration;out.before=f.duration-f.elapsed;
  }
  if(shot){
    for(let i=0;i<420&&s.phase==='play'&&!s.owner&&!s.setPiece;i++){
      F.advance(s,dt);
      if(!out.deflect&&s.flight?.kind==='loose'){
        out.deflect=s.notice;out.rebound=Math.hypot(s.flight.vx,s.flight.vy,s.flight.vz)/m;
      }
    }
    out.ground=shot.bounces;out.result=s.notice;out.goals=s.score[0];out.saves=s.stats[1].saves;
    out.shots=s.stats[0].shots;out.blocks=s.stats[1].blocks;
  }
  console.log(JSON.stringify(out));
}
for(const [kid,level] of [[true,0],[false,0],[false,1],[false,2]])for(const side of [-1,1]){
  for(const power of [0,.35,.55,.82,1]){
    trial(kid,level,'corner',side,power,0,power);
    for(const aim of [-1,0,1])trial(kid,level,'loft',side,power,aim,.72);
    if(level===0)trial(kid,level,'loft',side,power,0,0);
  }
}
