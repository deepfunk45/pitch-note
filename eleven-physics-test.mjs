// Regulation dimensions affect play, including contacts and timings, in both profiles.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])await import('./'+name+'.js');
const F=Five,P=PitchScale,metres=P.unit,dt=1/120;
const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' vs '+y);
const speed=p=>Math.hypot(p.vx,p.vy)/metres;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)/metres;
const make=(kid=false,level=0)=>{
  const s=F.make(kid,level,30,Object.values(Squad.lineup(kid)),17);F.start(s);
  return s;
};
for(const kid of [true,false]){
  const s=make(kid),p=s.user;
  near(s.radius*2*Math.PI/metres,.69);
  near(distance(s.ball,p),.6);
  F.direction(s,1,0);s.dash=true;
  // The first second is clear of the opponents' defensive line.
  const initial=p.x,jog=make(kid);
  // Measure acceleration in open play at midfield.
  s.kickoffTaker=jog.kickoffTaker=null;
  F.direction(jog,1,0);
  for(let i=0;i<120;i++){
    F.advance(s,dt);F.advance(jog,dt);
    assert.equal(p,s.owner);
    assert(speed(p)<=8.4+1e-6);
    assert(distance(p,s.ball)>.45&&distance(p,s.ball)<1.20);
    if(i===23)assert(speed(p)>2&&speed(p)>speed(jog.user)+.25);
    if(i===59)assert((p.x-initial)/metres>1.3&&p.x-jog.user.x>.15*metres);
  }
  near(speed(p),kid?164*1.4*5.9/188:7.25);
  assert(Math.abs((p.x-initial)/metres-4.7)<.1);
  const forward=p.vx;
  const turn=p.x;
  F.direction(s,-1,0);F.advance(s,dt);
  assert(p.vx>0&&p.vx<forward);
  for(let i=1;i<60;i++)F.advance(s,dt);
  assert(p.vx<0&&s.owner===p);
  assert((p.x-turn)/metres>1.5&&(p.x-turn)/metres<1.8);
  for(const slot of [0,6,8]){
    const m=make(kid),target=m.teams[0][slot];
    F.kick(m,'pass',.4,{},target);
    const initialSpeed=speed(m.flight);
    assert(initialSpeed>11&&initialSpeed<=26);
    F.advance(m,.3);
    assert(speed(m.flight)<initialSpeed);
    while(m.clock<3&&m.flight)F.advance(m,dt);
    assert.equal(m.owner,target);
    if(!slot)assert(m.clock>1.5,'the 49 m pass to the goalkeeper needs flight time');
  }
  for(const slot of [6,7,8,10]){
    const m=make(kid),target=m.teams[0][slot],x=target.x;
    F.kick(m,'through',.5,{},target);
    assert(m.flight.x-x>6*metres);
    while(m.clock<3&&m.flight)F.advance(m,dt);
    assert.equal(m.owner,target);
    assert(target.x>x+5*metres);
    assert.equal(m.stats[0].completed,1);
  }
  const m=make(kid);
  F.kick(m,'shoot',1);
  near(speed(m.flight),31);
  near(Math.abs(m.flight.y-P.mid)/metres,2.95);
}
for(const team of [0,1])for(const side of [-1,1]){
  const fire=(y,x=910,v=300)=>{
    const s=make(),from=s.teams[team][9];
    s.owner=null;s.lastTouch=from;s.possession=team;
    s.ball.x=team?1000-x:x;s.ball.y=y;
    s.flight={kind:'shot',from,elapsed:0,vx:team?-v:v,vy:0};
    return s;
  };
  // Inside edge of a 12 cm post, allowing for the full ball.
  const y=P.mid+side*(3.66*metres-P.ball);
  const clip=fire(y+side*.05);
  F.advance(clip,2*dt);
  assert(clip.events.includes('post'));assert.equal(clip.score[team],0);
  const inside=fire(y-side*.05);
  F.advance(inside,.05);assert.equal(inside.score[team],1);
  // One centimetre of the ball still above the line cannot count.
  const shot=fire(P.mid+side*P.corner,P.right+P.halfLine+P.ball-.01*metres-300*dt);
  F.advance(shot,dt);assert.equal(shot.phase,'play');
  F.advance(shot,dt);assert.equal(shot.phase,'goal');
  for(let i=0;i<100;i++){
    F.advance(shot,dt);
    const depth=(team?1000-shot.ball.x:shot.ball.x)-P.right;
    assert(depth>0&&depth+P.ball<=P.netDepth);
    assert(Math.abs(shot.ball.y-P.mid)+P.ball<=P.halfGoal+1e-6);
  }
  // A ball that misses the regulation goal must trigger a restart.
  const missed=fire(P.mid+side*4*metres);
  F.advance(missed,.05);assert.equal(missed.notice,'goalKick');
  // No take from two metres away as the ball flashes past a standing keeper.
  const missGK=fire(P.mid+side*2*metres,871);
  F.advance(missGK,.17);
  assert.equal(missGK.stats[1-team].saves,0);
  assert.equal(missGK.score[team],1);
}
console.log('✓ XI metric strides and ball size, pass weight, runs onto through balls, regulation posts, line and net');
