// Repeat live XI corners using the same control callback as a buffered shot.
// No motion, target, referee, or goalkeeper overrides after the restart.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])await import('./'+name+'.js');
const F=Five,P=PitchScale,m=P.unit,dt=1/120;
const gap=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)/m;
const ap=process.argv.slice(2).filter(q=>!q.startsWith('--')),first=Number(ap[0]||0),N=Number(ap[1]||20);
const powers=String(ap[2]||'.15,.55,.82,1').split(',').map(Number),levels=String(ap[3]||'0').split(',').map(Number);
const record=process.argv.includes('--raw'),kid=process.argv.includes('--kid'),cpu=Number(process.argv.includes('--cpu')),delay=process.argv.includes('--wait')?.65:0;
function corner(seed,side,power,level){
  const s=F.make(kid,level,45,Object.values(Squad.lineup(kid)),Math.imul(seed+1,2654435769));
  F.start(s);
  const from=s.teams[1-cpu][3],dir=cpu?-1:1;
  Object.assign(s,{owner:null,kickoffTaker:null,lastTouch:from,possession:1-cpu,
    flight:{from,kind:'shot',vx:dir*190,vy:0,vz:0,elapsed:1,drag:0}});
  const edge=s.radius+P.halfLine-.1;
  Object.assign(s.ball,{x:cpu?P.left-edge:P.right+edge,y:P.mid+side*18*m,z:0});
  F.advance(s,.81);
  assert.equal(s.setPiece?.kind,'corner');
  if(!cpu)assert(F.kick(s,'loft',power));
  else for(let i=0;s.setPiece&&i<480;i++)F.advance(s,dt);
  const f=s.flight,b=s.ball;
  if(!f.loft)return {short:1};
  const out={seed,side,power,level,kid,cpu,delay};
  const q=f.receiver,target={x:q.x,y:q.y},origin={...b};
  const charge=power<.3?0:power>=1?1:.88;
  const hit=Impact.first;
  let contact,flight;
  Impact.first=(s,...a)=>{
    const h=hit(s,...a);
    if(s.flight===f&&h?.kind==='take'&&!contact)contact=h;
    return h;
  };
  const live=()=>s.phase==='play'&&!s.setPiece&&s.possession===cpu;
  const shoot=()=>{
    if(cpu||!live()||s.owner!==q)return;
    F.aim(s,'shoot',charge);
    assert(F.kick(s,'shoot',charge));
    flight=s.flight;
    out.shotZ=b.z/m;
    out.speed=Math.hypot(flight.vx,flight.vy,flight.vz)/m;
    out.goalZ=flight.goalZ/m;
  };
  try{
    for(let i=0;i<425&&live()&&s.flight===f&&!f.bounces;i++)F.advance(s,dt,delay?null:shoot);
    const p=contact?.who||q;
    const rivals=s.teams[1-p.team].filter(e=>!e.gk).sort((a,b)=>gap(p,a)-gap(p,b));
    out.idx=p.slot;out.receiver=q.slot;out.part=contact?.part||'none';
    out.x=(P.right-(cpu?1000-p.x:p.x))/m;out.y=(p.y-P.mid)/m;
    out.z=b.z/m;out.original=gap(origin,target);
    out.eta=f.duration-f.elapsed;
    out.sec=f.elapsed;
    out.off=gap(target,p);
    out.offset=gap(p,b);
    out.receiverTouch=+(q===contact?.who);out.clean=+(q===contact?.who&&(s.owner===q||!!flight));
    out.rival=gap(p,rivals[0]);out.close=+(out.rival<1.2);out.front=rivals[0].slot;
    out.defensive=+(p.team!==cpu);
    out.rise=p.leap?.z||0;out.otherRise=rivals[0].leap?.z||0;
    out.air=+(out.rise>.01);out.duel=+(out.air&&out.otherRise>.01&&out.close);
    if(delay&&live()&&s.owner===q){F.advance(s,delay);shoot()}
    for(let i=0;i<(cpu?360:220)&&live()&&(!s.owner||cpu);i++){
      F.advance(s,dt);
      if(cpu&&!flight&&s.flight?.kind==='shot'&&s.flight.from===q){
        flight=s.flight;out.shotZ=q.strike.height;out.speed=s.lastShotKmh/3.6;out.goalZ=flight.goalZ/m;
      }
    }
    const atk=s.stats[cpu],def=s.stats[1-cpu];
    out.goals=s.score[cpu];out.shots=atk.shots;
    out.saves=def.saves;out.blocks=def.blocks;
    out.head=+(out.part==='head');
    out.header=+(out.head&&out.shotZ>1.22);out.high=+(out.z>1.78);
    return out;
  }finally{Impact.first=hit}
}
for(const level of levels)for(const power of powers){
  const cases=[];
  for(let seed=first;seed<first+N;seed++)for(const side of [-1,1]){
    const c=corner(seed,side,power,level);
    if(record)console.log(JSON.stringify(c));
    if(!c.short)cases.push(c);
  }
  const count=k=>cases.reduce((a,b)=>a+(b[k]||0),0);
  const range=k=>{
    const x=cases.map(c=>c[k]).filter(Number.isFinite).sort((a,b)=>a-b);
    return [0,.5,1].map(q=>x[Math.floor((x.length-1)*q)]?.toFixed(2)).join('/');
  };
  const sum='clean close head high air duel defensive shots header goals saves blocks'.split(' ').map(k=>k+'='+count(k)).join(' ');
  const spread='z speed rival'.split(' ').map(k=>k+' '+range(k)).join(' ');
  console.log('CK',level,power,cases.length,sum,spread);
}
