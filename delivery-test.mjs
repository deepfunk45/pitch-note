// Use the match decision loop on both flanks. The same passer and target
// can play along the turf or over a defender closing the lane.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
    'body-physics','net-physics','five'])await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit;
function delivery(side,level,kind,run=0){
  const s=F.make(false,level,30,Object.values(Squad.lineup(false)),288);
  F.start(s);
  const [blue,red]=s.teams;
  const a=red[side>0?8:10],q=red[7];
  const put=(p,d,y)=>Object.assign(p,{x:P.left+m*d,y:P.mid+side*m*y,vx:0,vy:0});
  for(const p of s.players)put(p,76+p.team*8+p.slot,-28+p.slot*5);
  put(blue[0],2,0);put(blue[2],6,-23);
  const [x,y,tx,ty]=kind==='cutback'?[14,24,18,6]:kind==='cross'?[22,22,11,-5]:[50,22,46,-10];
  put(a,x,y);put(q,tx,ty);put(s.ball,x-.6,y);put(blue[3],x+4,y+1);
  if(run){
    put(blue[5],x-.6+.8*(tx-x+.6)+5.85,y+.8*(ty-y));
    blue[5].vx=run*5*m;
  }
  Object.assign(s,{owner:a,possession:1,lastTouch:a,kickoffTaker:null,user:blue[2],held:.74,think:0});
  BallControl.acquire(s,a,null,true);s.random=()=>.5;
  F.advance(s,1/120);
  const f=s.flight;
  assert(f&&f.receiver===q&&!f.through&&f.from===a,[side,level,kind,run,s.choice.kind]);
  return !!f.loft;
}
for(const side of [-1,1])for(const level of [0,1,2]){
  assert(!delivery(side,level,'switch'));
  assert(!delivery(side,level,'switch',1),'defender moving away');
  assert(delivery(side,level,'switch',-1),'defender closing');
  assert(!delivery(side,level,'cutback'));
  assert(delivery(side,level,'cross'),'far post');
}
console.log('✓ XI CPU switches, moving markers, cutbacks and far-post crosses');
