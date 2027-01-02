import assert from 'node:assert/strict';
import {finish} from './chip-grid.mjs';
await import('./broadcast.js');
const g=PitchScale,m=g.unit;
for(const level of [0,1,2])for(const kid of [false,true]){
  for(const seed of [3127,112899]){
    const args={level,kid,seed};
    const chip=finish(args);
    const ordinary=finish({...args,chip:false});
    assert.equal(chip.event,'goal');assert(chip.nearKeeper>2.5);
    assert(chip.peak>ordinary.peak+1.5);
    assert(chip.speed<ordinary.speed);
    assert(chip.error<1e-8&&ordinary.error<1e-8);
    assert.equal(chip.log,0);
    assert(chip.chart);
    const near=finish({...args,depth:1.2});
    assert.equal(near.event,'save');
    const over=finish({...args,power:1});
    assert.equal(over.goals,0);
    assert(over.goalZ>2.44);
    assert(!/\p{Script=Han}/u.test(kid?chip.tip+over.tip+near.tip:''));
    for(const dt of [1/30,1/60]){
      const next=finish({...args,dt});
      assert.equal(next.event,chip.event);assert.equal(next.peak,chip.peak);
    }
  }
}
// In live play the keeper chooses his own depth. The best window
// opens after he leaves the line and shuts as the players converge.
for(const level of [0,1,2]){
  const run=distance=>finish({run:true,level,distance,power:.65,dt:1/30});
  const early=run(17),just=run(11),late=run(7);
  assert(!early.lost&&!late.lost&&!just.lost);
  assert(just.depth>early.depth);
  assert.equal(just.goals,1);
  assert.equal(late.goals,0);
  assert.equal(just.log,1);
}
for(const kid of [true,false]){
  const members=Object.values(Squad.lineup(kid));
  const make=()=>Five.make(kid,1,30,members,758);
  for(const kind of ['kickoff','loft','corner','pk','fk','small']){
    const s=kind==='small'?Five.make(kid,0,30,members.slice(0,5),758):make();
    Five.start(s);
    if(kind!=='kickoff'&&kind!=='small')Five.practice(s,kind);
    Five.aim(s,'shoot',.4,{chip:true});
    assert(!s.aim?.chip,kind);
  }
  for(const [w,h] of [[1000,640],[375,1080],[844,540]]){
    const s=make();Five.start(s);Five.practice(s,'chip');
    const lens=Broadcast.makeLens(true,kid);
    lens.viewport(w,h);lens.move(s,0,true);
    const view=()=>[lens.x,lens.y,lens.zoom];
    const fixed=view();assert(lens.zoom>2);
    for(const p of [s.user,s.ball,s.teams[1][0],{x:g.right,y:g.goalTop},{x:g.right,y:g.goalBottom}]){
      const a=lens.point(p),b=lens.inverse(a.x,a.y);
      assert(a.x>0&&a.x<1000&&a.y>0&&a.y<h);
      assert(Math.hypot(p.x-b.x,p.y-b.y)<1e-7);
    }
    s.ball.y+=m*3;
    lens.move(s,.5,true);assert.deepEqual(fixed,view());
    s.ball.x=g.right-32*m;
    lens.move(s,1,true);assert(lens.zoom<=1);
  }
  Broadcast.select(kid,'wide');
  const s=make();Five.start(s);Five.practice(s,'chip');
  const lens=Broadcast.makeLens(true,kid);lens.move(s,0,true);assert.equal(lens.zoom,1);
}
console.log('✓ XI chips, reaction to keeper depth, overhit efforts, practice isolation and static box framing');
