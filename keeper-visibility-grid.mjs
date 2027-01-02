// Keeper sight diagnostics. Compare identical shots with a player on the
// keeper’s sight line, just off it, well off it, or in the other shirt.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const file of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control',
    'body-physics','net-physics','five'])await import('./'+file+'.js');
const F=Five,A=FiveAI,P=PitchScale,m=P.unit;
function play(team,level,kid,side,d,wide,screen,mode){
  const s=F.make(kid,level,30,Object.values(Squad.lineup(kid)),15123+team+level*12);
  F.start(s);s.kickoffTaker=null;
  const g=s.teams[1-team][0],p=s.teams[team][9],q=s.teams[mode==='mate'?team:1-team][3];
  const dir=team?-1:1,goal=team?P.left:P.right;
  const place=(a,r,y)=>Object.assign(a,{x:goal-dir*r*m,y:P.mid+side*dir*y*m,
    dx:a.team===team?dir:-dir,dy:0,vx:0,vy:0});
  for(const a of s.players)place(a,40+20*a.team,4*a.slot-20);
  const a=2.8,dist=d-(d-a)*screen;
  place(s.teams[1-team][5],4,-20); // Keep a teammate in front of the keeper onside.
  place(p,d+.6,wide);place(s.ball,d,wide);place(g,a,wide*a/d);
  place(q,dist,wide*dist/d+(mode==='clear'?3:mode==='half'?.18:0));
  Object.assign(s,{owner:p,user:p,possession:team,lastTouch:p});
  BallControl.acquire(s,p,null,true);
  F.aim(s,'shoot',.72,{y:-side*dir});
  const aim=s.aim;
  assert(F.kick(s,'shoot',.72,{y:-side*dir}));
  if(mode==='mate')assert(!s.offside?.[team]?.includes(q));
  s.user=s.teams[0][9];
  const f=s.flight,at=s.events.length;
  for(const k of ['x','y','vx','vy','goalZ'])assert.equal(f[k],aim[k]);
  let reaction=null;
  while(s.phase==='play'&&s.flight===f&&f.elapsed<2){
    if(reaction==null&&A.target(s,g).speed)reaction=f.elapsed;
    F.advance(s,1/(s.tempo*120));
  }
  const first=s.events.slice(at).find(e=>['parry','goal','save','block','post','bar'].includes(e));
  return {team,level,kid,side,d,wide,screen,mode,sight:f.sight,delay:f.view?.delay||0,reaction,
    hit:first||s.setPiece?.kind||'other',score:s.score[team],elapsed:f.elapsed};
}
for(const team of [0,1])for(const level of [0,1,2])for(const kid of [false,true])
  for(const side of [-1,1])for(const d of [12,15,18,21,24])for(const wide of [0,6])
    for(const screen of [.25,.55])for(const mode of ['clear','on','half','mate'])
      console.log(JSON.stringify(play(team,level,kid,side,d,wide,screen,mode)));
