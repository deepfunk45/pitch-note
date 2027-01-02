// Same positions and kick, changing only whether the defender is closing.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['soccer','squad','formations','five-ai','referee','ball-physics','impact',
  'ball-control','body-physics','net-physics','five'])await import('./'+name+'.js');
const F=Five;
function start(kid,system=0){
  const s=F.make(kid,2,30,Object.values(Squad.lineup(kid)),2831);
  F.setTempo(s,1.25);Formations.set(s,system);F.start(s);
  for(let frame=0;frame<90;frame++){
    if(s.owner===s.user&&s.held>.75){
      if(s.kickoffTaker)assert(F.kick(s,'pass'));
      else return s;
    }
    F.advance(s,1/30);
  }
  assert.fail('No kickoff reception');
}
for(const kid of [true,false])for(const system of [0,1]){
  const s=start(kid,system),p=s.owner;
  const striker=s.teams[0].find(q=>q.num===9),marker=s.teams[1].find(q=>q.num===9);
  const pick=(v={},q=null,kind='pass')=>{
    F.aim(s,kind,0,v,q);
    return s.aim.receiver;
  };
  const safer=pick(),toward={x:striker.x-p.x,y:striker.y-p.y};
  assert.equal(safer.num,28);
  assert.equal(pick({x:.2}),safer);
  assert.equal(pick(toward),striker);
  assert.equal(pick({},striker),striker);
  assert.equal(pick({},null,'through'),striker);
  const {vx,vy}=marker;
  marker.vx=marker.vy=0;
  assert.equal(pick(),striker);
  marker.vx=-vx;marker.vy=-vy;
  assert.equal(pick(),striker);
  Object.assign(marker,{vx,vy});
  for(const flag of [{drill:'through'},{level:1},{kickoffTaker:p},{setPiece:{kind:'freeKick'}}]){
    const alt={...s,...flag};
    F.aim(alt,'pass',0);
    assert.equal(alt.aim.receiver,striker);
  }
  assert.equal(pick(),safer);
  const aim=s.aim;
  assert(F.kick(s,'pass'));
  assert(s.flight.receiver===safer&&s.flight.x===aim.x&&s.flight.y===aim.y);
  for(let t=0;t<100&&!s.owner;t++)F.advance(s,1/60);
  assert.equal(s.owner,safer);
  // The old lane is still playable when explicitly requested. The actual
  // defender can cut it; the selected route never changes tackle rules.
  const held=start(kid,system);
  assert(F.kick(held,'pass',0,{},held.teams[0].find(q=>q.num===9)));
  for(let t=0;t<100&&!held.owner;t++)F.advance(held,1/60);
  assert.equal(held.owner?.team,1);
  assert.equal(held.owner?.num,9);
}
console.log('✓ Closing defenders, free runners, pass preview, explicit and directed kicks, both profiles');
