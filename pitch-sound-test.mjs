// Inspect the public match sound graph with a controllable Web Audio clock.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
await import('./soccer.js');
await import('./match.js');
const rec={sound:true},unit=PitchScale.unit;
const node=()=>({connect(dest){this.out=dest},disconnect(){this.off=true}});
const param=()=>({
  setValueAtTime(value){this.initial=value},linearRampToValueAtTime(value){this.peak=value},
  exponentialRampToValueAtTime(value){this.end=value},setTargetAtTime(value){this.target=value}
});
let ctx;
const sources=[],delays=[];
globalThis.AudioContext=class{
  constructor(){ctx=this}
  state='running';currentTime=1;sampleRate=48000;destination={};
  createBuffer(channels,n,rate){
    const data=Array.from({length:channels},()=>new Float32Array(n));
    return {duration:n/rate,sampleRate:rate,getChannelData:i=>data[i]};
  }
  createStereoPanner(){return {...node(),pan:param()}}
  createBiquadFilter(){return {...node(),frequency:param(),Q:param()}}
  createGain(){return {...node(),gain:param()}}
  createDelay(){const d={...node(),delayTime:param()};delays.push(d);return d}
  createBufferSource(){
    return {...node(),playbackRate:param(),start(t){this.at=t;sources.push(this)},stop(t){this.until=t}};
  }
  createOscillator(){return {...this.createBufferSource(),frequency:param()}}
};
const base={phase:'play',eleven:true,ball:{x:500,y:344},possession:0,events:[]};
assert(Match.enableAudio());
function hit(what,extra={}){
  const n=sources.length;
  ctx.currentTime+=.7;
  Match.ping(rec,what,{...base,events:[what],...extra});
  const parts=sources.slice(n);
  const fundamental=parts[0],bus=fundamental.out.out;
  assert(parts.length<=3);
  return {count:parts.length,low:fundamental.frequency.initial,noise:parts[1].out.frequency.value,
    level:fundamental.out.gain.peak,gain:bus.gain.value,pan:bus.out.pan?.value};
}
const kick=(kind,pace,power,height=0,ox=500,oy=344)=>hit(kind==='shoot'?'shot':'pass',{
  flight:{vx:pace*unit,vy:0,from:{x:500,y:344,strike:{kind,power,height,ox,oy}}}
});
const soft=kick('pass',9,.16),firm=kick('pass',22,.91);
assert(firm.level>soft.level*1.5);
const through=kick('through',19,.7),chip=kick('loft',19,.7);
assert(through.noise>chip.noise*1.6&&through.low>chip.low);
const volley=kick('shoot',23,.8,.8),header=kick('shoot',23,.8,1.63);
assert(volley.low>header.low&&volley.noise>header.noise*2);
assert(header.count<volley.count);
assert(hit('save',{lastShotKmh:61}).level<hit('save',{lastShotKmh:106}).level);
assert(hit('save').noise<hit('parry').noise);
assert(hit('receive',{ballControl:{tx:2}}).level<hit('receive',{ballControl:{tx:20}}).level);
const left=kick('pass',16,.7,0,110),right=kick('pass',16,.7,0,890);
assert(left.pan<-.2&&right.pan>.2&&Math.abs(left.pan+right.pan)<1e-6,
  'pan from the position at release even after the ball has moved');
const near=kick('pass',16,.7,0,500,600),far=kick('pass',16,.7,0,500,92);
assert(near.gain>far.gain*1.3&&near.noise>far.noise);
assert(hit('save',{owner:{contact:{x:870,y:320}}}).pan>0);
ctx.createStereoPanner=()=>{throw new Error('stereo unavailable')};
assert(hit('save').level>0,'mono fallback');

// Simultaneous substeps can report the same contact repeatedly. Limit
// the transient groups without losing the strike, deflection or frame.
ctx.currentTime+=1;
const events=['shot','shot','parry','block','bar','post'];
const n=sources.length;
for(let i=0;i<20;i++)for(const event of events)Match.ping(rec,event,{...base,events});
assert(sources.length-n<=9&&sources.length-n>=6);
const batch=sources.slice(n);
for(const event of ['pass','tackle','receive'])Match.ping(rec,event,{...base,events:[event]});
assert(batch.some(s=>s.until<=ctx.currentTime+.02),'retire oldest sounds');
Match.ping(rec,'on');
const last=sources.length;
Match.stopWhistle();
for(const sound of sources.slice(n)){
  assert(sound.until<=ctx.currentTime+.02,'mute includes delayed notes and drills');
  sound.onended();assert(sound.off&&sound.out.off);
}
Match.ping({sound:false},'shot',base);
assert.equal(sources.length,last);

// No repeated automation at rest, and only one shared early reflection.
ctx.currentTime+=1;
const attacking={...base,ball:{x:841,y:344},flight:{vx:-15*unit}};
Match.liveCrowd(rec,attacking);
const bed=sources.at(-1),quiet=bed.out.gain.target;
attacking.flight.vx*=-1;ctx.currentTime+=.2;
Match.liveCrowd(rec,attacking);
assert(bed.out.gain.target>quiet);
assert.equal(delays.length,1);
const wall=delays[0].out,returnGain=wall.out;
assert(wall.type==='lowpass'&&returnGain.gain.value<.2);
Match.stopWhistle();
assert.equal(returnGain.gain.target,0);
bed.onended();assert(delays[0].off&&wall.off&&returnGain.off);
console.log('✓ Ball and glove timbre, strength, placement, event bursts, mute, crowd anticipation and mono fallback');
