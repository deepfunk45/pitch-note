// Real XI snapshots. The camera is stubbed so the 2D game callback supplies
// its actual gesture, frozen release and replay state in world coordinates.
globalThis.window=globalThis
globalThis.Path2D=class{}
for(const n of ['soccer','squad','match-roles','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five','broadcast','match-replay','players','player-rig','five-field'])require('./'+n+'.js')
const F=Five,g=PitchScale,m=g.unit,dt=1/120
const noop=()=>{},mock=new Proxy({},{get:(o,k)=>k==="createLinearGradient"?()=>({addColorStop:noop}):noop})
let actor,frame
const point=b=>({x:b.x,y:b.y,z:b.z||0})
Broadcast.create=()=>({pt:({x,y})=>({x,y,k:1}),lens:{height:640},begin:()=>mock,players(s,t,source,live,gesture){
  const q=s.players.find(o=>o.team===actor.team&&o.slot===actor.slot)
  const pose={...gesture(q),eleven:true,pixelHeight:260,watch:Math.atan2(s.ball.y-q.y,s.ball.x-q.x)}
  const ball=point(s.ball);ball.angle=s.ball.angle||0
  if(q.dive||s.owner===q&&!s.flight&&!s.end||pose.dive)pose.ball=ball
  const contact=q.contact||(s.contact?.player===q?s.contact:null)
  const p={}
  for(const k in q)if(q[k]===null||typeof q[k]!=='object')p[k]=q[k]
  if(q.strike)p.strike={...q.strike}
  if(q.parry)p.parry={...q.parry}
  frame={p,t,pose,contact:contact?point(contact):null,ball}
}})
const paint=makeFiveField({},false)
const snap=(s,a,i,paused=false)=>{actor=a;paint(s,i*dt,paused);return frame}
function match(seed=282,kid=false){
  const s=F.make(kid,0,30,Object.values(Squad.lineup(kid)),seed)
  F.start(s);s.kickoffTaker=null
  for(const q of s.teams[1])Object.assign(q,{x:840,y:150+q.slot*28})
  return s
}
function keeper(offset=1.6,height=.65,team=1){
  const s=match(333,!team)
  for(const q of s.players)Object.assign(q,{x:500+3*q.slot,y:200})
  const p=s.teams[team][0],from=s.teams[1-team][9]
  const dir=team?-1:1,start=(team?g.right:g.left)+dir*m*2
  Object.assign(p,{x:start,y:g.mid,vx:0,vy:0})
  Object.assign(s.ball,{x:start+dir*m*9,y:g.mid+offset*m,z:height*m})
  s.owner=null;s.lastTouch=from;s.possession=1-team
  s.flight={from,receiver:null,kind:'shot',vx:-dir*m*19,vy:0,vz:height?4.905*9/19*m:0,drag:0,elapsed:0,y:g.mid+offset*m}
  const frames=[],rec=MatchReplay.recorder(s)
  let hit=-1,kind='miss'
  for(let i=0;i<135;i++){
    F.advance(s,dt)
    if(s.phase!=='play')break
    rec.tick()
    if(hit<0&&(s.owner===p||p.parry)){hit=i;kind=s.owner?'catch':'parry'}
    frames.push(snap(s,p,i))
    if(hit>=0&&i-hit>68)break
  }
  const replay=()=>{
    s.phase='goal';s.scorer=1-team;s.goals.push({team:1-team,num:9});rec.tick()
    const clip=rec.clips.get(0),play=MatchReplay.player({},clip)
    return at=>{
      actor=p
      play.draw(play.duration-2*(clip.line-at)*dt)
      return frame
    }
  }
  return {frames,hit,kind,replay}
}
function run(){
  const s=match(),p=s.user,frames=[]
  s.dash=true;F.direction(s,1,0)
  for(let i=0;i<222;i++){
    if(i===124)F.direction(s,.62,-.78)
    if(i===182)F.direction(s,0,0)
    F.advance(s,dt)
    frames.push(snap(s,p,i))
  }
  return {frames}
}
function receive(){
  const s=match(),p=s.teams[0][6],frames=[]
  Object.assign(p,{x:500+13*m,y:g.mid})
  F.kick(s,'pass',0,{},p);F.direction(s,0,0)
  let hit=-1
  for(let i=0;i<430;i++){
    F.advance(s,dt);frames.push(snap(s,p,i))
    if(hit===-1&&s.owner===p)hit=i
    if(hit>=0&&i-hit>=48)break
  }
  if(hit<0)throw Error('lost pass')
  return {frames:frames.slice(hit-57),hit:57}
}
function shoot(ahead=.6,offset=.12,height=0,angle=0,kid=false){
  const s=F.make(kid,0,30,Object.values(Squad.lineup(kid)),478),p=s.user,frames=[]
  F.start(s);s.kickoffTaker=null
  const dx=Math.cos(angle),dy=Math.sin(angle),target=g.mid
  Object.assign(s.ball,{x:g.right-10*m,y:target-Math.tan(angle)*10*m,z:height*m})
  Object.assign(p,{x:s.ball.x-(ahead*dx-offset*dy)*m,y:s.ball.y-(offset*dx+ahead*dy)*m,dx,dy})
  const power=.88
  for(let i=0;i<35;i++){
    F.aim(s,'shoot',power*i/34,{},null,target)
    frames.push(snap(s,p,i))
  }
  if(!F.kick(s,'shoot',power,{},null,target))throw Error('failed shot')
  const hit=frames.length
  frames.push(snap(s,p,hit))
  for(let i=0;i<43;i++){
    F.advance(s,dt)
    frames.push(snap(s,p,i+hit+1))
  }
  return {frames,hit}
}
module.exports={run,receive,keeper,shoot}
