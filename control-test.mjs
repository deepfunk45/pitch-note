// Run with node control-test.mjs. Input events use milliseconds, the simulation seconds.
import assert from 'node:assert/strict';

globalThis.window={};
await import('./squad.js');
await import('./goalkeeping.js');
await import('./soccer.js');
await import('./control.js');
await import('./pad.js');
const {Soccer:S,FootControls,PlayPad}=window;

function drill(type,{kid=false,live=true,hz=60,seed=2}={}){
  const s=S.make(type,seed,kid,0,live),c=FootControls(s);
  let now=0;
  function step(count=1){
    for(let i=0;i<count;i++){
      now+=1000/hz;
      c.update(now);
      S.advance(s,1/hz);
    }
  }
  function kick(kind,frames=1){
    c.press('right',kind,now);
    step(frames);
    c.lift('right',now);
  }
  return {s,c,step,kick,time:()=>now};
}

for(const kid of [false,true]){
  // The assisted neutral shot remains available. Once a side is chosen,
  // each additional stick movement tracks the guide towards that post.
  for(const side of [-1,1]){
    let previous=0;
    for(const strength of [.25,.4,.55,.7,.85,1]){
      const {s,c}=drill(0,{kid});
      assert.equal(S.stickAim(s,.16*side),S.shotTarget(s));
      c.direction(0,side*strength,0);
      c.press('right','shoot',0);
      c.update(160);
      const expected=S.stickAim(s,s.charge.aimY);
      c.lift('right',160);
      assert.equal(s.flight.aim,expected);
      const offset=(s.flight.aim-344)*side;
      assert(offset>previous);
      previous=offset;
      if(strength===1)assert.equal(s.flight.aim,S.corner(s,side));
    }
  }
  for(const hz of [30,60,120]){
    // Identical runs, with only the sprint button changed. Releasing either
    // thumb must not lift the other or discard the second input.
    const walk=drill(0,{kid,hz}),run=drill(0,{kid,hz});
    const {s,c,step,time}=run;
    c.press(1,'dash',0);
    for(const d of [walk,run]){
      d.c.direction(1,0,0);
      d.step(hz/3);
    }
    assert(s.user.x>walk.s.user.x+10);
    c.direction(0,0,time());
    assert(s.dash);
    c.direction(-1,1,time());
    c.lift(1,time());
    assert(!s.dash && s.input.x<0 && s.input.y>0);
    assert(Math.abs(Math.hypot(s.input.x,s.input.y)-1)<1e-6);
    step(hz/3);
    assert(s.vx<0 && s.vy>0);
    c.clear();
    assert.deepEqual(s.input,{x:0,y:0});

    // Both clocks wait at kickoff. Only the live opponent keeps advancing.
    for(const live of [true,false]){
      const d=drill(8,{live,kid,hz});
      d.step(hz);
      assert.equal(d.s.clock,0);
      d.c.direction(0,1,d.time());
      d.step(3);
      d.c.direction(0,0,d.time());
      const {clock,owner:{x}}=d.s;
      d.step(hz/3);
      assert.equal(d.s.clock>clock,live);
      assert.equal(d.s.owner.x<x,live);
    }
    // Begin and release a shot while the previous pass is still moving.
    for(const kind of ['pass','through']){
      const d=drill(2,{kid,hz});
      d.kick(kind);
      const pass=d.s.flight,p=pass.receiver;
      assert.equal(pass.kind,'pass');
      assert.equal(pass.x>p.x,kind==='through');
      assert.equal(pass.through,kind==='through');
      d.step(2);
      d.kick('shoot',2);
      assert.equal(d.s.flight,pass);
      assert.equal(d.c.buffered(),'shoot');
      for(let i=0;i<hz*2&&d.s.flight===pass;i++)d.step();
      assert.equal(d.s.owner,p);
      assert(Math.abs(p.x-pass.x)<2);
      d.step();
      assert.equal(d.s.flight.kind,'shot');
      assert.equal(d.s.flight.from,p);
      assert(!d.c.buffered());
      d.step(hz);
      assert(d.s.end);
      assert.equal(d.s.events.filter(e=>e==='shot').length,1);
    }
  }
  // Longer holds fill the gauge and produce faster kicks without auto-firing.
  for(const kind of ['pass','through','shoot']){
    const quick=drill(2,{kid}),held=drill(2,{kid});
    quick.kick(kind);
    held.c.press(1,kind,0);
    held.step(20);
    assert(held.s.charge.power>0 && held.s.charge.power<1);
    held.step(60);
    assert.equal(held.s.charge.power,1);
    assert(!held.s.flight);
    held.c.lift(1,held.time());
    assert(!held.s.charge);
    assert(held.s.flight.speed>quick.s.flight.speed);
  }
  for(const y of [-1,1]){
    // Directions refer to the visible pitch even on mirrored layouts.
    for(const seed of [2,1000]){
      const d=drill(2,{kid,seed});
      d.c.direction(.6,y,0);
      d.kick('pass');
      assert((d.s.flight.receiver.y-d.s.owner.y)*y>0);
      const shot=drill(0,{kid,seed});
      shot.c.direction(.6,y,0);
      shot.kick('shoot');
      assert((shot.s.flight.aim-344)*y>0);
    }
  }
  const press=drill(8,{kid}),contain=drill(8,{kid});
  press.c.press('face','press',0);
  contain.c.press('trigger','match',0);
  assert(contain.s.target.x<press.s.target.x && press.s.target.x<press.s.owner.x);
  contain.step(20);
  assert(contain.s.target.x<contain.s.owner.x);
  contain.c.lift('trigger',contain.time());
  assert(!contain.s.target);
  assert.equal(contain.s.duel.mode,null);
  contain.c.press('trigger','match',contain.time());
  for(let i=0;i<240&&S.dist(contain.s.owner,contain.s.ball)<44;i++)contain.step();
  contain.c.lift('trigger',contain.time());
  contain.c.press('face','press',contain.time());
  contain.step(60);
  assert.equal(contain.s.end?.kind,'won');
  assert.equal(contain.s.contact.player,contain.s.user);
  press.step(360);
  assert.equal(press.s.duel.phase,'escape');
  if(!kid)assert.equal(press.s.end?.kind,'lost');
}
console.log('✓ Live and study clocks, sprint, steering, aiming, charged and through balls, one-touch finishes and defending at 30/60/120 Hz.');

// Cancelling a hold or clearing controls on pause cannot kick the ball.
{
  const d=drill(2);
  d.c.press(1,'shoot',0);
  d.c.lift(1,270,true);
  assert(!d.s.charge && !d.s.flight);
  d.kick('pass');
  d.kick('shoot');
  assert(d.c.buffered());
  d.c.clear();
  d.step(60);
  assert(!d.s.flight && !d.s.events.includes('shot'));
}
console.log('✓ Cancelled shots and cleared first-touch actions.');

// The three commands can be entered before even the first pass has arrived.
for(const kid of [false,true]){
  for(const hz of [30,60,120]){
    const d=drill(3,{kid,hz});
    d.kick('pass');d.kick('pass');d.kick('shoot');
    assert.equal(d.c.buffered(),'pass');
    assert.equal(d.s.passes.length,0);
    d.step(3*hz);
    assert.deepEqual(d.s.passes,[[40,9],[9,40]]);
    assert.equal(d.s.events.filter(e=>e==='shot').length,1);
    assert.equal(d.s.owner.num,40);
    assert(!d.c.buffered());
  }
}
console.log('✓ Rapid give-and-go followed by a shot.');

// Mock the same standard physical positions across button-label conventions.
const original=Object.getOwnPropertyDescriptor(globalThis,'navigator');
try{
  const api={},pad=PlayPad();
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:api});
  const neutral={connected:false,x:0,y:0,dash:false,matchup:false,held:[],down:[],up:[]};
  for(const fn of [undefined,()=>{throw Error('denied')},()=>[null,{mapping:''}]]){
    api.getGamepads=fn;
    assert.deepEqual(pad.poll(),neutral);
  }
  const device={index:1,id:'Sim',mapping:'standard',connected:true,axes:[.08,.06],
    buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
  api.getGamepads=()=>[null,device];
  const hold=(index,state=true)=>{device.buttons[index].pressed=state};
  hold(0);
  assert.deepEqual(pad.poll(),{...neutral,connected:true});
  hold(0,false);
  assert.deepEqual(pad.poll().up,[]);
  for(const [i,name] of [[0,'pass'],[2,'shoot'],[3,'through'],[1,'loft'],[4,'switch'],[5,'cancel'],[8,'restart'],[9,'pause']]){
    hold(i);
    assert.deepEqual(pad.poll().down,[name]);
    assert.deepEqual(pad.poll(),{...neutral,connected:true,held:[name]});
    hold(i,false);
    assert.deepEqual(pad.poll().up,[name]);
    assert.deepEqual(pad.poll().up,[]);
  }
  hold(2);hold(3);
  assert.equal(pad.poll().held.length,2);
  pad.reset();
  assert.deepEqual(pad.poll().held,[]);
  hold(2,false);hold(3,false);
  assert.deepEqual(pad.poll().up,[]);
  hold(12);hold(15);
  const diagonal=pad.poll();
  assert(Math.abs(diagonal.x-Math.SQRT1_2)<1e-6 && diagonal.y<0);
  device.axes=[-.58,0];
  assert(Math.abs(pad.poll().x+.5)<1e-6);
  device.buttons[7].value=.8;
  device.buttons[6].value=.15;
  assert(pad.poll().dash && !pad.poll().matchup);
  device.buttons[6].value=.7;
  assert(pad.poll().matchup);
  device.connected=false;
  assert.deepEqual(pad.poll(),neutral);
}finally{
  if(original)Object.defineProperty(globalThis,'navigator',original);
  else delete globalThis.navigator;
}
console.log('✓ Simulated standard gamepad mapping, dead zone, triggers, reset, disconnect and denied access.');
