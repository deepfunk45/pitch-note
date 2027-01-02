// Observe the final group movements in pitch coordinates, independently
// of viewport crop and of how many frames were rendered before a skip.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['soccer','squad','five-ai','referee','ball-control','five','five-field'])
  await import('./'+name+'.js');
const ctx=new Proxy({},{get:()=>()=>{}});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
let frame;
globalThis.Broadcast={create:()=>({
  lens:{x:0,y:0,zoom:1,height:640},pt:p=>({...p,k:1}),begin:()=>ctx,
  players(s,t,p,live,pose){
    frame=s.players.map(q=>({...q,pose:pose(q)}));
  }
})};
for(const xi of [true,false])for(const winner of [0,1,null]){
  const s=Five.make(false,0,30,xi?Object.values(Squad.lineup(false)):[],2831);
  Five.start(s);s.phase='end';s.score=[+(winner===0),+(winner===1)];
  const unit=xi?PitchScale.unit:35,team=winner??0;
  const find=(arr,i,t=team)=>arr.find(p=>p.team===t&&p.slot===i);
  const players=s.players;
  for(const p of players)Object.assign(p,{x:p.team?880:120,y:102+43*p.slot});
  Object.assign(find(players,2),{x:500,y:294});
  Object.assign(find(players,3),{x:500-4*unit,y:294});
  Object.assign(find(players,1,1-team),{x:500,y:294+4*unit});
  s.user=find(players,2);
  const snapshot=JSON.stringify(s);
  const draw=makeFiveField({},false);
  function at(t,reduce=false){
    draw.finish(s,t,reduce);
    return frame;
  }
  const first=at(0),later=at(1.6),end=at(3.8);
  for(const p of players){
    assert.equal(distance(p,find(first,p.slot,p.team)),0);
    const q=find(end,p.slot,p.team);
    assert.equal(q.speed,0);
    assert.equal(q.pose.reaction,1);
    assert.equal(distance(q,p)<=6.21*unit,true);
  }
  const lead=find(end,2),joined=winner===null?find(end,1,1-team):find(end,3);
  assert(distance(lead,joined)<2*unit&&distance(lead,joined)>unit,'meet without stacking');
  assert(find(later,2).speed>0);
  if(winner===null){
    assert(!end.some(p=>p.pose.hero||p.pose.join));
    if(xi){
      assert((joined.x-lead.x)*lead.dx>unit&&(lead.x-joined.x)*joined.dx>unit,
        'opponents turn to one another side-on');
      assert.equal(at(3.2).filter(p=>p.pose.greeting?.weight===1).length,2);
    }else assert(lead.dy>.95&&joined.dy<-.95,'opponents turn to one another');
    assert(!end.some(p=>p.pose.greeting));
  }else{
    assert(lead.pose.hero&&joined.pose.join);
    assert(lead.dx<-.95&&joined.dx>.95,'team-mates face each other');
    const other=find(end,1,1-team);
    assert((other.x-500)*(team?-1:1)>unit,'opponent walks towards their own half');
  }
  assert.deepEqual(at(1.6),later);
  assert.deepEqual(at(3.8),end);
  const still=at(3.8,true);
  for(const q of still){
    assert(!q.pose.hero&&!q.pose.join);
    assert.equal(distance(q,find(players,q.slot,q.team)),0);
  }
  assert.equal(JSON.stringify(s),snapshot);
}
console.log('✓ Winners gather, opponents walk back, draws meet, deterministic seeks and reduced motion');
