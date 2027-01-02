// XI boot contact and replay in real match coordinates, at 120 Hz.
// No browser or GPU is required. Test the vertices sent to the renderer.
import assert from 'node:assert/strict'
globalThis.window=globalThis
globalThis.Path2D=class{}
for(const n of ['soccer','squad','match-roles','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','broadcast','match-replay','players','player-rig','footwork','five-field']){
  await import('./'+n+'.js')
}
const F=Five,m=PitchScale.unit,dt=1/120,track=Footwork
function untracked(count){
  const members=Object.values(Squad.lineup(false)).slice(0,count)
  const s=F.make(false,2,30,members,90)
  F.start(s);s.kickoffTaker=null;F.advance(s,dt)
  assert(!s.players.some(p=>p.plantWeight))
  assert.equal(track.record(s),undefined)
}
untracked(11) // Canvas fallback with the scripts present
const batch=PlayerRig.create()
untracked(5)
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
const horizontal=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const noop=()=>{},mock=new Proxy({},{get:(o,k)=>k==='createLinearGradient'?()=>({addColorStop:noop}):noop})
let subject,frame
Broadcast.create=()=>({pt:({x,y})=>({x,y,k:1}),lens:{height:640},begin:()=>mock,players(s,t,source,live,gesture){
  const p=s.players.find(q=>q.team===subject.team&&q.slot===subject.slot)
  const pose={...gesture(p),eleven:true,watch:Math.atan2(s.ball.y-p.y,s.ball.x-p.x)}
  if(s.owner===p&&!s.flight)pose.ball=s.ball
  frame={p,t,pose}
}})
const paint=makeFiveField({},false)
function boots({p,t,pose},pixels=85,check=false){
  batch.begin()
  const body=batch.add(p,t,null,{...pose,pixelHeight:pixels})
  const {vertices:v,vertexCount}=batch.end()
  return body.legs.map(({boot:{o,u,f}})=>{
    const a={x:o.x-.081*u.x+.183*f.x,y:o.y-.081*u.y+.183*f.y,z:o.z-.081*u.z+.183*f.z}
    assert(a.y>=-1e-6&&a.y<1)
    // A real mesh point, including the front stud in the close-up.
    if(check){
      let squared=Infinity
      for(let j=0;j<9*vertexCount;j+=9){
        squared=Math.min(squared,(v[j]-a.x)**2+(v[j+1]-a.y)**2+(v[j+2]-a.z)**2)
      }
      assert(squared<1e-10,'mesh misses the front of the sole')
    }
    return a
  })
}
function build(defend){
  const s=F.make(false,2,30,Object.values(Squad.lineup(false)),935)
  F.start(s);s.kickoffTaker=null
  const p=s.user
  for(const q of s.teams[1])Object.assign(q,{x:852,y:105+q.slot*46})
  for(const q of s.teams[0])if(q!==p)Object.assign(q,{x:137,y:105+q.slot*46})
  if(defend!=null){
    const holder=s.teams[defend?1:0][8],x=p.x+(defend?7:-24)*m
    Object.assign(holder,{x,y:p.y,vx:0,vy:0,dx:-1,dy:0})
    s.owner=holder;s.possession=holder.team;s.lastTouch=holder;s.held=0;s.think=40
    s.choice={kind:'carry',x,y:p.y,speed:0}
    Object.assign(s.ball,{x:x-.6*m,y:p.y,z:0,vx:0,vy:0,vz:0})
    BallControl.acquire(s,holder,null,true)
  }
  return s
}
const scripts=[
  ['sprint and stop',false,[[127,1,0,true],[151,0,0]]],
  ['walk',false,[[244,.21,.14]]],
  ['cuts',false,[[28,.71,0],[36,.21,.71],[34,.58,-.59],[43,.35,.84],[38,.43,-.75],[42,-.25,.67],[70,0,0]]],
  ['mark',true,[[112,0,.35],[88,0,-.34],[97,0,.33],[56,0,0]]],
  ['retreat',true,[[133,-.38,0],[54,0,.37],[83,-.29,-.1],[68,0,0]]],
  ['dribble',null,[[148,1,0,true],[65,.44,-.89,true],[180,0,0]]],
  ['stand by ball',null,[[246,0,0]]]
]
let contacts=0,measured=0,records=0,seeks=0,ballTouches=0,oldMax=0,maxDrift=0,maxReplay=0
const mechanics=s=>[s.ball.x,s.ball.y,s.ball.z,s.clock,s.phase,s.players.indexOf(s.owner),
  ...s.players.flatMap(p=>[p.x,p.y,p.vx,p.vy,p.speed,p.step])]
for(const [name,defend,commands] of scripts){
  const s=build(defend),rec=MatchReplay.recorder(s),owner=s.owner,live=[]
  subject=s.user
  window.Footwork=undefined
  const reference=build(defend)
  window.Footwork=track
  let last,old,lastStep=0,stand=0
  const capture=()=>{
    rec.tick()
    const i=live.length,p=subject
    assert.equal(s.owner,owner);assert.equal(s.user,p)
    assert.equal(p.plantWeight,1)
    assert.equal(s.teams[1][0].plantWeight||0,0)
    const travelled=last?Math.hypot(last.x-p.x,last.y-p.y)/m:0
    stand=travelled<.0001?stand+1:0
    assert(Math.abs(Math.min(1,travelled/dt/7.5)-p.plantSpeed)<1e-8)
    last={x:p.x,y:p.y}
    paint(s,i*dt,false)
    const a=boots(frame,[27,51,110,236][i%4],true)
    const b=boots({...frame,p:{...p,plantWeight:0}})
    if(i){
      for(let j=0;j<2;j++){
        const prev=live[i-1][j]
        if(a[j].y<.008&&prev.y<.008){
          maxDrift=Math.max(maxDrift,horizontal(a[j],prev));contacts++
          if(travelled>.001)measured++
        }
        if(b[j].y<.008&&old[j].y<.008)oldMax=Math.max(oldMax,horizontal(b[j],old[j]))
        assert(distance(prev,a[j])<.157,name+' abrupt step at '+i)
      }
    }
    if(stand>75)assert(a.every(q=>q.y<1e-6),name+' still feet at rest '+i)
    if(s.owner===p&&Math.floor(p.step/Math.PI+.5)!==Math.floor(lastStep/Math.PI+.5)){
      const dx=(s.ball.x-500)/m,dz=(s.ball.y-PitchScale.mid)/m
      const gap=Math.min(...a.map(q=>Math.hypot(q.x-dx,q.y+.045-PitchScale.ball/m,q.z-dz)))
      assert(gap<.18,'missed dribble at '+i);ballTouches++
    }
    lastStep=p.step;old=b;live.push(a)
  }
  for(const [ticks,x,y,dash=false] of commands){
    for(const q of [s,reference]){F.direction(q,x,y);q.dash=dash}
    for(let i=0;i<ticks;i++){
      F.advance(s,dt,null,capture)
      window.Footwork=undefined;F.advance(reference,dt);window.Footwork=track
      assert.deepEqual(mechanics(s),mechanics(reference),'animation changed game state')
    }
  }
  s.phase='goal';s.scorer=0;s.goals.push({team:0,num:subject.num});rec.tick()
  const clip=rec.clips.get(0),player=MatchReplay.player({dataset:{angle:'goal'}},clip)
  const at=i=>player.duration-((clip.line-i)+Math.min(clip.line-i,120))/120
  const seek=i=>{player.draw(at(i));return boots(frame)}
  const times=new Set(clip.frames.map(f=>f.at))
  for(const f of clip.frames)assert.equal(f.feet.byteLength,22*14*2)
  const rendered=[]
  for(let i=0;i<live.length;i++){
    const a=seek(i)
    for(let j=0;j<2;j++){
      if(times.has(i)){maxReplay=Math.max(maxReplay,distance(a[j],live[i][j]));records++}
      if(i&&Math.max(a[j].y,rendered[i-1][j].y,live[i][j].y,live[i-1][j].y)<.008){
        assert(horizontal(a[j],rendered[i-1][j])<.0002,'replay moved planted foot')
      }
    }
    rendered.push(a)
  }
  for(const i of [4,87,2,162,79,20,0,60]){
    assert.deepEqual(seek(i),rendered[i],'seek must not depend on earlier draws');seeks++
  }
}
assert(oldMax>.01&&maxDrift<1e-5&&measured>700&&ballTouches>=7)
assert(maxReplay<.0002&&records>800)
console.log({contacts,measured,ballTouches,records,seeks,oldMax,maxDrift,maxReplay})
