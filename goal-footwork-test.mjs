// Preserve the last tracked stride from a shot through the first moments
// of the goal reaction. Exercise both attacking directions and reverse seeks.
import assert from 'node:assert/strict'
globalThis.window=globalThis
globalThis.Path2D=class{}
for(const name of ['soccer','squad','match-roles','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','broadcast','match-replay','players','player-rig','footwork','five-field']){
  await import('./'+name+'.js')
}
const F=Five,g=PitchScale,dt=1/120,batch=PlayerRig.create()
const noop=()=>{},mock=new Proxy({},{get:(o,k)=>k==='createLinearGradient'?()=>({addColorStop:noop}):noop})
let result
Broadcast.create=()=>({pt:({x,y})=>({x,y,k:1}),lens:{height:640},spatial:true,begin:()=>mock,
  players(s,t,source,live,gesture){
    result=[]
    for(const p of s.players){
      if(p.gk)continue
      const pose={...gesture(p),eleven:true,pixelHeight:53,watch:Math.atan2(s.ball.y-p.y,s.ball.x-p.x)}
      batch.begin()
      const b=batch.add(p,t,null,pose)
      for(const l of b.legs)result.push({...l.toe})
    }
  }})
const paint=makeFiveField({},false)
const displacement=(a,b)=>Math.max(...a.map((u,i)=>Math.hypot(u.x-b[i].x,u.y-b[i].y,u.z-b[i].z)))
let maxLine=0,maxMove=0,maxSeek=0
for(const team of [0,1]){
  const s=F.make(false,0,45,Object.values(Squad.lineup(false)),724)
  F.start(s);s.kickoffTaker=null
  F.direction(s,.78,.53);s.dash=true;F.advance(s,.58)
  const shooter=s.teams[team][9],dir=team?-1:1
  s.owner=null;s.lastTouch=shooter;s.possession=team
  // A fast shot already clear of the keeper, on the way across the line.
  s.flight={kind:'shot',from:shooter,receiver:null,vx:dir*300,vy:0,vz:0,elapsed:.45,drag:0}
  Object.assign(s.ball,{x:team?87:913,y:g.mid-g.corner,z:0})
  const rec=MatchReplay.recorder(s)
  let previous
  for(let i=0;i<9&&s.phase==='play';i++){
    paint(s,.58+i*dt,false)
    previous=result
    F.advance(s,dt,null,rec.tick)
  }
  assert.equal(s.phase,'goal')
  const live=[]
  for(let i=0;i<=52;i++){
    paint(s,.7+i*dt,false)
    assert.equal(result.length,40)
    const d=displacement(result,previous)
    if(!i)maxLine=Math.max(maxLine,d)
    maxMove=Math.max(maxMove,d)
    live.push(previous=result)
    F.advance(s,dt,null,rec.tick)
  }
  assert(s.players.every(p=>!p.plantWeight),'the goal animation must hand off the feet')
  const clip=rec.clips.get(0),player=MatchReplay.player({dataset:{angle:'track'}},clip)
  const start=clip.frames[0].at
  for(const t of [0,30,8,36,12,0,18,42]){
    player.draw(2*(clip.line+t-start)*dt)
    maxSeek=Math.max(maxSeek,displacement(result,live[t]))
  }
}
console.log({maxLine,maxMove,maxSeek})
assert(maxLine<.13&&maxMove<.21,'boots jumped at the start of the goal animation')
assert(maxSeek<.0004,'goal stride changed with the seek order')
