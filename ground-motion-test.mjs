// XI ground contacts from the game, not prerecorded animation clips.
// Both teams, the ball and the referee must agree tick for tick with an
// identical game running without the optional 3D layer.
import assert from 'node:assert/strict'
globalThis.window=globalThis
globalThis.Path2D=class{}
for(const n of ['soccer','squad','match-roles','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','broadcast','match-replay','players','player-rig','footwork',
  'aerial-motion','ground-motion','five-field'])await import('./'+n+'.js')
const F=Five,g=PitchScale,m=g.unit,dt=1/120,motion=GroundMotion,batch=PlayerRig.create()
const noop=()=>{},mock=new Proxy({},{get:(o,k)=>k==='createLinearGradient'?()=>({addColorStop:noop}):noop})
const distance=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)
const lerp=(a,b,t)=>({x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y),z:a.z+t*(b.z-a.z)})
const difference=(a,b)=>Math.max(...a.map((v,i)=>distance(v,b[i])))
let observed,subject,rival,size=220
function inspect(s,p,t,gesture){
  const pose={...gesture(p),eleven:true,pixelHeight:size,watch:Math.atan2(s.ball.y-p.y,s.ball.x-p.x)}
  if(s.owner===p&&!s.flight)pose.ball=s.ball
  batch.begin()
  const b=batch.add(p,t,null,pose)
  const {vertices:v,vertexCount:count}=batch.end()
  const x=(s.ball.x-500)/m,y=(s.ball.z+g.ball)/m,z=(s.ball.y-g.mid)/m
  let gap=Infinity,floor=1
  for(let i=0;i<count*9;i+=9){
    gap=Math.min(gap,(x-v[i])**2+(y-v[i+1])**2+(z-v[i+2])**2)
    floor=Math.min(floor,v[i+1])
  }
  assert(floor>=-.0001,'mesh below the turf')
  for(const l of b.legs){
    assert(distance(l.hip,l.knee)<.488&&distance(l.knee,l.ankle)<.469,'leg stretched')
  }
  const feet=b.legs.map(({boot:{o,u,f}})=>({x:o.x-.081*u.x+.183*f.x,y:o.y-.081*u.y+.183*f.y,z:o.z-.081*u.z+.183*f.z}))
  return {feet,gap:Math.sqrt(gap)-g.ball/m,head:{...b.head.o},hip:{...b.hip},neck:{...b.neck},
    knees:b.legs.map(l=>({...l.knee})),ankles:b.legs.map(l=>({...l.ankle})),hands:b.arms.map(l=>({...l.hand}))}
}
Broadcast.create=()=>({spatial:true,lens:{height:640},begin:()=>mock,pt:({x,y})=>({x,y,k:1}),
  players(s,t,focus,show,gesture){
    observed=inspect(s,s.players[subject],t,gesture)
    if(rival!=null)observed.other=inspect(s,s.players[rival],t,gesture)
  }})
const paint=makeFiveField({},false)
function game(kind,side,kid){
  const s=F.make(kid,1,45,Object.values(Squad.lineup(kid)),282)
  F.start(s);s.kickoffTaker=null
  const p=s.user,q=s.teams[0][6]
  for(const u of s.players)if(u!==p)Object.assign(u,{x:u.team?840:160,y:130+u.slot*38})
  if(kind==='press'){
    const a=s.teams[1][9]
    Object.assign(a,{x:500,y:g.mid,dx:-1,dy:0,vx:-2.3*m,vy:0})
    Object.assign(p,{x:a.x-2.87*m,y:a.y+side*.72*m,dx:1,dy:0,vx:0,vy:0})
    Object.assign(s.ball,{x:a.x-.62*m,y:a.y,z:0})
    Object.assign(s,{shield:0,possession:1,user:p,owner:a,lastTouch:a,held:0,think:40,
      choice:{kind:'carry',x:a.x-65,y:a.y,speed:2.3*31.84}})
    BallControl.acquire(s,a,null,true);F.direction(s,1,0)
    rival=s.players.indexOf(a)
  }else if(kind==='turn'){
    F.direction(s,1,0)
  }else if(kind==='shoot'||kind==='inside'){
    const angle=side*.61
    Object.assign(p,{x:686,y:g.mid-side*6*m,dx:Math.cos(angle),dy:Math.sin(angle)})
    Object.assign(s.ball,{x:p.x+.6*m*p.dx,y:p.y+.6*m*p.dy,z:0})
    Object.assign(q,{x:p.x+13*m,y:p.y+9*m})
    BallControl.acquire(s,p,null,true)
  }else{
    Object.assign(q,{x:p.x+13*m,y:p.y})
    Object.assign(s.teams[0][10],{x:q.x+6*m,y:q.y+17*m})
    assert(F.kick(s,kind==='through'?'through':'pass',.28,{},q))
    F.direction(s,kind==='open'?0:1,side)
    s.dash=kind==='through'
  }
  subject=s.players.indexOf(s.user)
  return s
}
const state=s=>[s.clock,s.phase,s.score[0],s.score[1],s.players.indexOf(s.owner),s.possession,s.ball.x,s.ball.y,s.ball.z,
  s.flight?.kind,s.flight?.vx,s.flight?.vy,s.flight?.vz,s.cards.length,
  ...s.players.flatMap(p=>[p.x,p.y,p.vx,p.vy,p.step,p.kick,p.trap,p.tackle,p.recover])]
function command(s,kind,i){
  if(kind==='press'&&i===22)assert(F.tackle(s))
  if(kind==='turn'){
    if(i===130)F.direction(s,-1,0)
    if(i===187)F.direction(s,0,0)
  }
  if(kind!=='shoot'&&kind!=='inside')return
  const kick=kind==='shoot',args=[kick?'shoot':'pass',.84,{},kick?null:s.teams[0][6],kick?g.mid:null]
  if(i>=5&&i<55){args[1]*=(i-4)/50;F.aim(s,...args)}
  if(i===55)assert(F.kick(s,...args))
}
let contacts=0,turns=0,seeks=0,ticks=0,maxStep=0,maxGap=0,maxSeek=0,maxBody=0,minShin=Infinity,minTorso=Infinity
for(const [kind,side,kid] of [['open',-1],['open',1,true],['through',0],['return',.7,true],
    ['shoot',1],['shoot',-1,true],['inside',0],['press',0],['press',1,true],['turn',0]]){
  rival=null
  const s=game(kind,side,!!kid),copy=game(kind,side,!!kid),rec=MatchReplay.recorder(s)
  const live=[],p=s.players[subject]
  const finish=match=>{
    if(kind==='return'&&match.owner===match.players[subject])
      assert(F.kick(match,'pass',.72,{},match.teams[0][10]))
  }
  let hit=-1,anchor
  for(let i=0;i<270;i++){
    command(s,kind,i)
    window.GroundMotion=undefined;command(copy,kind,i);window.GroundMotion=motion
    if(!i){Footwork.prepare(s);Footwork.prepare(copy)}
    size=[26,59,109,220][i%4];paint(s,1+i*dt,false)
    const q=observed
    live.push(q)
    if(i){
      const step=difference(live[i-1].feet,q.feet)
      maxStep=Math.max(maxStep,step)
      assert(step<.209,kind+' sudden step '+step+' at '+i)
    }
    if(kind==='turn'&&i===130){turns++;hit=i}
    if(hit<0&&(p.kick===1||p.trap===1)){
      hit=i;contacts++
      assert(p.ground,'missing contact pose')
      assert(q.head.y>1.14&&q.head.y<1.89)
      for(size of [24,210]){
        paint(s,1+i*dt,false)
        assert(Math.abs(observed.gap)<.024,kind+' missed the ball '+observed.gap)
        maxGap=Math.max(maxGap,Math.abs(observed.gap))
      }
      if(kind==='shoot'){
        assert.equal(p.ground.side,p.strike.side)
        anchor=p.strike.side>0?0:1
      }
    }
    if(anchor!=null&&i-hit<10)assert(distance(live[hit].feet[anchor],q.feet[anchor])<.0001,'support foot slid')
    if(q.other&&hit>=0&&i-hit<=56){
      minTorso=Math.min(minTorso,distance(q.hip,q.other.hip),distance(q.neck,q.other.neck))
      for(let j=0;j<2;j++)for(let k=0;k<2;k++)for(let a=0;a<=4;a++)for(let b=0;b<=4;b++)
        minShin=Math.min(minShin,distance(lerp(q.knees[j],q.ankles[j],a/4),lerp(q.other.knees[k],q.other.ankles[k],b/4)))
    }
    if(hit>=0&&i-hit>=(kind==='turn'?107:65))break
    F.advance(s,dt,()=>finish(s),rec.tick)
    window.GroundMotion=undefined;F.advance(copy,dt,()=>finish(copy));window.GroundMotion=motion
    assert.deepEqual(state(s),state(copy),'visual motion changed a game result')
    ticks++
  }
  assert(hit>0,kind+' action was not played')
  s.phase='goal';s.scorer=0;s.goals.push({team:0,num:p.num});rec.tick()
  const clip=rec.clips.get(0),player=MatchReplay.player({dataset:{angle:'track'}},clip)
  const marked=new Set(clip.frames.map(f=>f.at))
  assert(clip.frames.every(f=>!f.special.some((a,i)=>a?.ground&&s.players[i].gk)))
  assert(clip.frames.every(f=>f.feet.byteLength===22*14*2))
  const seen=new Map()
  for(const i of [hit,hit-11,hit+18,hit-1,hit+38,hit,hit+18,hit-11]){
    const rest=clip.line-i;size=210
    player.draw(player.duration-(rest+Math.min(rest,120))*dt)
    if(marked.has(i)){
      maxSeek=Math.max(maxSeek,difference(live[i].feet,observed.feet))
      maxBody=Math.max(maxBody,distance(live[i].head,observed.head),distance(live[i].hip,observed.hip),
        difference(live[i].hands,observed.hands))
    }
    if(seen.has(i))assert.deepEqual(observed,seen.get(i),'seek depended on the previous camera frame')
    seen.set(i,observed);seeks++
  }
}
console.log({contacts,turns,seeks,ticks,maxStep,maxGap,maxSeek,maxBody,minShin,minTorso})
assert.equal(contacts,9)
assert(maxBody<.001,'upper body changed on replay')
assert(maxSeek<.0002&&minShin>.114&&minTorso>.36)
