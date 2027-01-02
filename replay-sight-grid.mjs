// node replay-sight-grid.mjs [games=64] [logical height=1080]
// Independent line-of-sight check in world metres. The torso is a probe at
// 92 cm, not a substitute for verifying the hands in the rendered film.
import {pathToFileURL} from 'node:url';
globalThis.window=globalThis;
for(const name of ['soccer','squad','five-ai','referee','ball-physics','impact',
  'ball-control','body-physics','net-physics','five','broadcast','world-camera','match-replay'])
  await import('./'+name+'.js');
const g=PitchScale,m=g.unit;

export function clipsFor(i){
  const kid=i%5===1||i%5===4,level=[0,1,2,1,2,0,1,1][i%8];
  const wait=.75+(i%6)*.115;
  const s=Five.make(kid,level,30,Object.values(Squad.lineup(kid)),Math.imul(2654435761,i)+2831);
  Five.start(s);Five.setTempo(s,1.25);
  const rec=MatchReplay.recorder(s);
  for(let n=0;n<6500&&s.phase!=='end';n++){
    if(s.phase==='half')Five.start(s);
    if(s.phase==='play'&&s.owner===s.user&&s.held>wait){
      // Use the hint as an input on all three levels. Don't change the match.
      const hint=s.kickoffTaker?{kind:'pass'}:Five.suggestion({...s,level:0});
      if(hint||s.held>wait+.32)Five.kick(s,hint?.kind||'pass',0);
    }
    Five.advance(s,1/30,null,rec.tick);
  }
  if(s.phase!=='end')throw new Error('Unfinished game '+i);
  rec.tick();
  return [...rec.clips.values(),...rec.saves];
}

// Project the clearance of a 12 cm post or bar back to the subject depth.
function gap(eye,point,axis,lo,hi,x,y,z){
  const k=[x,y,z],a=axis===1?2:1,d=point.map((v,i)=>v-eye[i]);
  const t=((x-eye[0])*d[0]+(k[a]-eye[a])*d[a])/(d[0]**2+d[a]**2);
  if(!(t>0&&t<1))return Infinity;
  const v=eye[axis]+t*d[axis];
  return (Math.hypot(eye[0]+d[0]*t-x,eye[a]+d[a]*t-k[a],Math.max(0,v-hi,lo-v))-.06)/t;
}
function clearance(eye,side,obj,h){
  const x=side*52.5,p=[(obj.x-500)/m,h,(obj.y-g.mid)/m];
  return Math.min(gap(eye,p,1,0,2.5,x,0,-3.72),gap(eye,p,1,0,2.5,x,0,3.72),
    gap(eye,p,2,-3.72,3.72,x,2.5,0));
}
export function cameraFor(clip,height){
  const canvas={dataset:{angle:'goal',fitReplay:'true'}};
  let scene;
  window.makeFiveField=()=>s=>{scene=s};
  const player=MatchReplay.player(canvas,clip),lens=MatchLens3D.create();
  const base=Broadcast.makeLens(true,false,false,canvas);
  const line=MatchReplay.timeline(clip).when(clip.line);
  base.viewport(370,height);
  return (frame,angle='goal',reduce=false)=>{
    const time=line+frame/60;
    if(time<0||time>player.duration)return;
    canvas.dataset.angle=angle;
    player.draw(time,reduce);
    base.move(scene,time,reduce);
    lens.adjust(base,scene,reduce);
    const {ball,players,replay}=scene;
    const keeper=players.find(p=>p.gk&&p.team!==clip.team);
    const hit=lens.point(ball,ball.z+g.ball),kp=lens.point(keeper,m*.92);
    const side=clip.team?-1:1;
    return {eye:[...lens.eye],hit,kp,replay,
      ballPost:clearance(lens.eye,side,ball,(ball.z+g.ball)/m)<.11,
      bodyPost:clearance(lens.eye,side,keeper,.92)<.16,
      lost:kp.x<35||kp.x>965||kp.y<30||kp.y>height-30,
      out:hit.x<0||hit.x>1000||hit.y<0||hit.y>height};
  };
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const n=Number(process.argv[2]||64),height=Number(process.argv[3]||1080);
  const stats=()=>({clips:0,ballPost:0,bodyPost:0,frames:0,ballNear:0,bodyNear:0,keeperEdge:0,ballOut:0});
  const results={save:stats(),goal:stats()};
  for(let i=0;i<n;i++)for(const clip of clipsFor(i)){
    const row=clip.save?results.save:results.goal,view=cameraFor(clip,height);
    row.clips++;
    for(let frame=-48;frame<=36;frame++){
      const shot=view(frame);
      if(!shot)continue;
      if(!frame){
        row.ballPost+=shot.ballPost;
        row.bodyPost+=shot.bodyPost;
      }
      if(Math.abs(frame)<=15){
        row.frames++;
        row.ballNear+=shot.ballPost;
        row.bodyNear+=shot.bodyPost;
        row.keeperEdge+=shot.lost;
      }
      row.ballOut+=shot.out;
    }
  }
  console.log(n,'matches, 1000 ×',height,'at 60 Hz, near = ±0.25 s, out = –0.8 to +0.6 s');
  console.table(results);
}
