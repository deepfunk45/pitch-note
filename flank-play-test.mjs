// Kick off, receive the first pass wide and steer the actual ball carrier.
// Fixed input sequences exercise a specific route, not live-match odds.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+name+'.js');
const F=Five,P=PitchScale,m=P.unit;
const remaining=p=>(P.right-p.x)/m;
function start(kid,slot,kind='pass'){
  const lineup=Squad.lineup(kid);
  const s=F.make(kid,0,30,Squad.slots.map(role=>lineup[role.id]),556);
  F.setTempo(s,1.25);
  s.passFirst=true;
  F.start(s);
  const p=s.teams[0][slot];
  assert(F.kick(s,kind,.28,{},p));
  return {s,p,side:Math.sign(p.y-P.mid)};
}
function steer(s,slope){
  const length=Math.hypot(1,slope);
  F.direction(s,1/length,slope/length);
}
const playing=s=>s.phase==='play'&&!s.possession&&!s.setPiece;
function carry(kid,slot,dash,outward,turn,kind='pass',cut=0){
  const {s,p,side}=start(kid,slot,kind);
  let box=false,shot=false,received=false;
  for(let frame=0;frame<550&&playing(s);frame++){
    if(s.owner===p&&!shot){
      received=true;
      const x=remaining(p),y=P.mid-p.y;
      if(x<16.5&&Math.abs(y)<16.5*m+P.halfGoal)box=true;
      if(Math.hypot(P.right-s.ball.x,P.mid-s.ball.y)<14*m){
        assert(F.kick(s,'shoot',.55));
        F.direction(s,0,0);shot=true;
      }else{
        if(x<=0)break;
        if(cut){
          // Draw a defender wide, turn in early, then face the goal.
          steer(s,x>turn?side*outward:x>22?-side*cut:y/(P.right-p.x));
          s.dash=dash||x>turn||x<turn-3;
        }else{
          steer(s,x<=turn?Math.sign(y)*6:side*outward);
          s.dash=dash===true||(dash==='early'&&x>turn);
        }
      }
    }else if(s.owner||s.flight?.kind==='loose')break;
    F.advance(s,1/30);
  }
  // Include a shot that goes in off the post.
  if(shot&&!s.owner&&s.phase==='play')F.advance(s,1);
  assert(received);
  assert.equal(s.stats[0].passes,1);
  assert.equal(s.stats[0].completed,1);
  return {box,shot,goal:s.score[0],foul:s.stats[1].fouls>0};
}
function oneTwo(kid,slot){
  const {s,p,side}=start(kid,slot);
  let inside=null,returned=false,release;
  for(let frame=0;frame<400&&playing(s);frame++){
    if(s.owner===p&&!inside){
      steer(s,side*.3);
      const hint=F.suggestion(s);
      if(remaining(p)<=48&&hint?.receiver){
        inside=hint.receiver;release=p.x;
        F.direction(s,0,0);
        assert(F.kick(s,'pass',.28,{},inside));
      }
    }else if(inside&&s.owner===inside&&!returned&&s.held>.35){
      assert(F.kick(s,'pass',.4,{},p));returned=true;
    }else if(returned&&s.owner===p)break;
    F.advance(s,1/30);
  }
  assert.equal(s.stats[0].completed,3);
  assert(s.owner===p&&p.x>release+10*m,'winger can advance on a return pass');
}

for(const kid of [false,true])for(const wing of [8,10]){
  const jog=carry(kid,wing,false,.3,18);
  assert(!jog.box&&!jog.shot&&!jog.foul,'close the wing before the unopposed cut');
  assert(!carry(kid,wing,'early',.17,21,'through').goal);
  // Two adjacent timings for the cut. At least one should clear the cover.
  assert([39,40].some(turn=>carry(kid,wing,true,kid?.3:.38,turn,'pass',.55).shot),
    'a winger can earn a shot after turning inside a beaten defender');
  oneTwo(kid,wing);
}
console.log('✓ Kick-off to either wing, through balls, cut-ins and one-twos');
if(process.env.FLANK_GRID==='1'){
  const totals={routes:0,box:0,shot:0,goal:0,foul:0};
  for(const kid of [false,true])for(const slot of [8,10,6,7])for(const dash of [true,false])
    for(const outward of [0,.3,.8])for(const turn of [10,13,14,16,18,21,25]){
      const attempt=carry(kid,slot,dash,outward,turn);
      totals.routes++;
      for(const field in attempt)totals[field]+=Number(attempt[field]);
    }
  console.log('XI wing routes',totals);
  assert.equal(totals.routes,336);
  assert(totals.box<=12&&totals.shot<=6&&totals.goal<=2&&totals.foul<=20);

  const cuts={routes:0,box:0,shot:0,goal:0,foul:0};
  for(const kid of [false,true])for(const slot of [8,10])for(const dash of [true,false])
    for(const outward of [.22,.3,.38])for(const turn of [39,40,41])for(const cut of [.55,.65,.8]){
      const attempt=carry(kid,slot,dash,outward,turn,'pass',cut);
      cuts.routes++;
      for(const field in attempt)cuts[field]+=Number(attempt[field]);
    }
  console.log('XI early cut-ins',cuts);
  assert.equal(cuts.routes,216);
  assert(cuts.shot>=4&&cuts.shot<72&&cuts.goal<20);
}
