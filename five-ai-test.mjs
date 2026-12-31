// Run with node five-ai-test.mjs. Tactical decisions are independent of rendering.
import assert from 'node:assert/strict';
globalThis.window={};
await import('./five-ai.js');
const {target,attack}=window.FiveAI;
const side=(team,points)=>points.map(([x,y],slot)=>({
  x,y,team,slot,gk:slot===0,vx:0,vy:0,dx:team?-1:1,dy:0
}));
function scenario(){
  const blue=side(0,[[116,344],[310,344],[518,258],[495,556],[694,390]]);
  const red=side(1,[[884,344],[732,344],[442,171],[442,518],[616,344]]);
  return {teams:[blue,red],user:blue[4],owner:red[4],possession:1,
    ball:{x:594,y:344},held:1,clock:12,level:1,kid:false,random:()=>.1};
}

{
  const s=scenario(),[blue,red]=s.teams;
  // A defender in one passing lane should change the selected flank.
  const open=attack(s);
  assert.equal(open.kind,'pass');
  assert.equal(open.receiver,red[3]);
  assert(open.through);
  blue[2].y=114;
  blue[3].y=457;
  assert.equal(attack(s).receiver,red[2]);
  s.held=.05;
  assert.equal(attack(s).kind,'carry');
  s.ball={x:244,y:344};
  s.owner.x=266;
  s.held=1;
  blue[0].y=312;
  const shot=attack(s);
  assert.equal(shot.kind,'shot');
  assert(shot.y>344);
}

{
  const s=scenario(),g=s.teams[0][0];
  // A goalkeeper cannot react to the aim guide or anticipate the shot.
  const pre=target(s,g);
  s.aim={kind:'shoot',x:85,y:399};
  assert.deepEqual(pre,target(s,g));
  s.owner=null;
  s.flight={kind:'shot',elapsed:.03,vx:-650,vy:-115};
  assert.equal(target(s,g).speed,0);
  s.flight.elapsed=.32;
  s.ball.x=232;
  assert(target(s,g).y<344);
  s.flight.vy=115;
  assert(target(s,g).y>344);
  // A loose ball draws one runner from each team, regardless of last touch.
  s.flight={kind:'loose',vx:0,vy:0};
  s.ball={x:510,y:344};
  for(const team of s.teams){
    const runs=team.slice(1).map(p=>target(s,p));
    assert.equal(runs.filter(t=>t.x===s.ball.x&&t.y===s.ball.y).length,1);
  }
}

for(const kid of [false,true])for(const level of [0,1,2]){
  const s={...scenario(),kid,level};
  for(let x=85;x<=915;x+=83)for(let y=82;y<=606;y+=131){
    s.ball={x,y};
    Object.assign(s.owner,s.ball);
    for(const p of s.teams.flat()){
      if(p===s.owner||p===s.user)continue;
      const t=target(s,p);
      assert(t.x>=85&&t.x<=915&&t.y>=82&&t.y<=606&&t.speed>=0&&t.speed<250);
    }
    const a=attack(s);
    if(a.kind==='carry')assert(a.speed>0&&a.x>=85&&a.x<=915&&a.y>=82&&a.y<=606);
    else{
      assert(a.power>=0&&a.power<=1);
      if(a.kind==='pass')assert(a.receiver!==s.owner&&s.teams[1].includes(a.receiver));
      else assert(a.kind==='shot'&&a.y>=270&&a.y<=418);
    }
  }
}
console.log('✓ 5v5 passing lanes, shot selection, keeper reaction, loose balls and pitch limits');
