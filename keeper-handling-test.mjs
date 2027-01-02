// Feed the same last metres of an XI shot to two keepers. Flight age
// changes preparation, but must not change reach or the point of impact.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit,dt=1/120;
function send(team,side,{age=.8,pace=23,vy=3.35,offset=1.25,z=.72,bounces=0,restart}={}){
  const s=F.make(false,1,30,Object.values(Squad.lineup(false)),718);
  F.start(s);
  const g=s.teams[1-team][0],dir=team?-1:1,from=s.teams[team][9];
  for(const p of s.players)Object.assign(p,{x:440+120*p.team,y:110+35*p.slot,vx:0,vy:0});
  Object.assign(g,{x:(team?P.left:P.right)-dir*4*m,y:P.mid,vy:side*vy*m,dive:1});
  s.owner=s.kickoffTaker=null;s.possession=team;s.lastTouch=from;
  Object.assign(s.ball,{x:g.x-dir*2.4*m,y:P.mid+side*offset*m,z:z*m});
  const f=s.flight={kind:'shot',from,vx:dir*pace*m,vy:0,vz:0,drag:0,wz:0,
    y:s.ball.y,goalZ:0,elapsed:age,bounces,restart};
  let n=0;
  while(s.phase==='play'&&s.flight===f&&n<40){n++;F.advance(s,dt)}
  return {s,g,f,n};
}
for(const team of [0,1])for(const side of [-1,1]){
  const shot=opts=>send(team,side,opts);
  const held=shot(),{s,g}=held;
  assert.equal(s.owner,g);
  assert(!g.feetOnly&&g.contact&&!g.parry);
  assert.equal(s.events.at(-1),'save');
  assert.equal(s.stats[g.team].saves,1);
  assert.equal(s.stats[g.team].parries,0);
  F.advance(s,.3);
  assert.equal(s.owner,g,'retain possession through landing');
  assert.equal(s.stats[g.team].saves,1);

  // No second glove on rushed, high, very hard or bouncing shots,
  // a dive against momentum, or a direct free kick.
  for(const opts of [{age:.29},{z:1.5},{pace:30},{bounces:1},{vy:-2},{restart:'freeKick'}]){
    const hit=shot(opts);
    assert.equal(hit.f.parriedBy,hit.g);
    assert.equal(hit.s.stats[hit.g.team].parries,1);
    if(opts.age)assert.equal(hit.n,held.n,'same frame of contact');
  }

  // Farther to the side a clean palm still turns the drive away
  // without spinning it behind. A reflex touch can cost a corner.
  const palm=shot({offset:1.78}),late=shot({offset:1.78,age:.29});
  assert.equal(palm.n,late.n);
  assert.equal(palm.f.parriedBy,palm.g);
  assert.equal(late.f.parriedBy,late.g);
  assert(side*palm.f.vy>0);
  assert(Math.abs(palm.f.wz)<Math.abs(late.f.wz));
  for(let i=0;i<144;i++){
    F.advance(palm.s,dt);
    if(!late.s.setPiece)F.advance(late.s,dt);
  }
  assert(!palm.s.setPiece&&palm.s.phase==='play');
  assert(side*(palm.s.ball.y-P.mid)>8*m);
  assert.equal(late.s.setPiece?.kind,'corner');

  // At the fingertips the same impulse applies regardless of age.
  const tip=shot({offset:2.02}),graze=shot({offset:2.02,age:.29});
  assert.equal(tip.f.parriedBy,tip.g);
  for(const k of ['vx','vy','vz','wx','wy','wz'])assert.equal(tip.f[k],graze.f[k]);
  assert.equal(shot({offset:2.5}).s.phase,'goal');
}
console.log('✓ XI handling on both sides and goals, two hands, palm, spin, corner, fingertips and reach');
