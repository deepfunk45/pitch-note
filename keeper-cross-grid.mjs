// Isolate a variety of deliveries across the six-yard area. The winger is
// onside and the initial shape varies. The regular loft, drift, movement,
// contact, referee and second-ball code take over as soon as the ball is hit.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+name+'.js');
const P=PitchScale,m=P.unit,dt=1/120;
function setup({seed=1283,side=1,power=.88,depth=4,offset=0,level=1,team=1,kid=false,cover=0,short=0}){
  const s=Five.make(kid,level,45,Object.values(Squad.lineup(kid)),seed);Five.start(s);
  const dir=team?-1:1,line=team?P.right:P.left;
  const d=p=>dir*(p.x-line)/m,lat=p=>side*(p.y-P.mid)/m;
  function place(p,x,y,v=0,w=0){
    Object.assign(p,{x:line+dir*x*m,y:P.mid+side*y*m,vx:dir*v*m,vy:side*w*m});
  }
  const def=s.teams[team],atk=s.teams[1-team],g=def[0],wing=atk[8],cf=atk[9],b=s.ball;
  for(const p of def)place(p,22+(p.slot%3)*2,(p.slot-5)*5);
  for(const p of atk)place(p,32+(p.slot%3)*2,(p.slot-5)*5);
  place(atk[0],95,0);
  place(g,2.5,2.65);
  place(wing,short?2.9:9.7,short?18:26,-1,-.3);
  place(def[1],1,-12);
  place(def[2],cover?Math.max(1.2,depth-.65):15,offset+(cover===2?-.7:1));
  place(def[3],10,9);
  place(cf,depth,offset);
  place(b,d(wing)-.6,lat(wing)-.1);
  Object.assign(s,{owner:wing,held:.7,user:wing,kickoffTaker:null,lastTouch:wing,possession:wing.team});
  BallControl.acquire(s,wing,null,true);
  assert(!Referee.isOffside(s,wing,cf));
  assert(Five.kick(s,'loft',power,{},cf));
  const f=s.flight;
  if(!team)s.user=def[3];
  assert(f.loft);
  return {s,f,team,cf,g,b,d,lat,place,atk,def};
}
function play(options){
  const {s,f,team,cf,g,b,d,lat}=setup(options);
  const start={x:g.x,y:g.y},original=Impact.first;
  let touch,contact,front=Infinity,across=Infinity,high=0,ran=0,stepOut=0,leap=0;
  Impact.first=(state,...args)=>{
    const h=original(state,...args);
    if(s.flight===f&&h?.kind==='take'&&!contact)contact=h;
    return h;
  };
  const kick=()=>{
    if(team&&s.owner===cf&&s.phase==='play')Five.kick(s,'shoot',.65);
  };
  try{
    for(let i=0;i<380&&s.flight===f&&!s.setPiece&&s.phase==='play';i++){
      if(f.vz<0&&b.z/m<2.4&&b.z/m>1.15){
        const dist=Math.hypot(b.x-g.x,b.y-g.y)/m;
        if(dist<across){front=d(b);across=dist;high=b.z/m}
      }
      Five.advance(s,dt,kick);
      ran=Math.max(ran,Math.hypot(g.x-start.x,g.y-start.y)/m);
      stepOut=Math.max(stepOut,d(g));leap=Math.max(leap,g.leap?.z||0);
    }
    const who=contact?.who,part=contact?.part||'none';
    touch={caught:s.owner===g,punch:s.flight?.punchedBy===g,attack:!!who&&who.team!==team,
      glove:part==='glove',part,contactDepth:d(b),y:lat(b),z:b.z/m,t:f.elapsed,
      dist:Math.hypot(g.x-b.x,g.y-b.y)/m,keeper:d(g),ky:lat(g),front,across,high,stepOut,ran,leap};
    for(let i=0;i<180&&s.phase==='play'&&!s.setPiece&&s.owner!==g&&!s.owner;i++)Five.advance(s,dt,kick);
    return {...touch,shots:s.stats[1-team].shots,goals:s.score[1-team]};
  }finally{Impact.first=original}
}
export {setup,play};
const count=process.argv[1]?.endsWith("keeper-cross-grid.mjs")?Number(process.argv[2]||0):0;
const results=[];
for(let i=0;i<count;i++){
  const o={seed:1283+i,depth:[3,4.5,6,8,11,13][i%6],offset:[-2,2,0][Math.floor(i/6)%3],
    cover:Math.floor(i/18)%3,side:(i+Math.floor(i/6))%2?1:-1,power:[.85,.35,1][Math.floor(i/54)%3],short:Math.floor(i/162)%2,
    team:Number(process.env.DEFEND??1),kid:!!process.env.KID,level:Number(process.env.LEVEL??1)};
  const r={...o,...play(o)};results.push(r);
  if(process.env.DETAIL)console.log(JSON.stringify(r));
}
if(count)for(const width of [5,8,13]){
  const rows=results.filter(r=>r.depth<=width&&r.depth>({5:0,8:5,13:8})[width]);
  const total=f=>rows.filter(f).length;
  console.log(width,rows.length,
    {taken:total(r=>r.caught),punch:total(r=>r.punch),attacker:total(r=>r.attack),
      shot:total(r=>r.shots),goal:total(r=>r.goals),high:total(r=>r.glove&&r.z>1.5),
      step:total(r=>r.stepOut>=3.5),jump:total(r=>r.leap>.02)});
}
