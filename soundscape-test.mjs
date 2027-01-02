// Exercise the live stereo buffers, ball contacts, and mute lifecycle without an audio device.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
await import('./match.js');
const rec={sound:true},recording={},sources=[],pans=[],buffers=[];
globalThis.document={documentElement:{dataset:{whistle:'whistle.mp3'}}};
globalThis.fetch=async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)});
let ctx,seed=179;
Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const node=()=>({connect(dest){this.out=dest},disconnect(){this.off=true}});
const param=()=>({
  changes:[],
  setTargetAtTime(v,t,k){this.changes.push({v,t,k})},
  setValueAtTime(v){this.initial=v},
  linearRampToValueAtTime(v){this.level=v},
  exponentialRampToValueAtTime(v){this.tail=v}
});
globalThis.webkitAudioContext=class{
  constructor(){ctx=this}
  state='running';currentTime=1;sampleRate=48000;destination={};
  async decodeAudioData(){return recording}
  createBuffer(channels,length,sampleRate){
    const tracks=Array.from({length:channels},()=>new Float32Array(length));
    const buf={duration:length/sampleRate,sampleRate,tracks,getChannelData:i=>tracks[i]};
    buffers.push(buf);return buf;
  }
  createGain(){return {...node(),gain:param()}}
  createStereoPanner(){const pan={...node(),pan:{}};pans.push(pan);return pan}
  createBiquadFilter(){return {...node(),frequency:param(),Q:{}}}
  createBufferSource(){
    return {...node(),playbackRate:param(),start(t,offset=0){this.offset=offset;sources.push(this)},stop(t){this.stopped=t}};
  }
  createOscillator(){return {...this.createBufferSource(),frequency:param()}}
};
const state={phase:'play',events:[],ball:{x:500,y:344},possession:0};
const step=(dt=0,events=[])=>{
  ctx.currentTime+=dt;state.events=events;
  Match.liveCrowd(rec,state);
};
assert(Match.enableAudio(true));
Match.liveCrowd({sound:false},state);
Match.liveCrowd(rec,{...state,drill:'corner'});
ctx.state='suspended';step();assert.equal(sources.length,0);
ctx.state='running';step();
const bed=sources[0],changes=bed.out.gain.changes,level=()=>changes.at(-1).v;
assert(bed.loop&&bed.loopEnd>=4);
const {tracks,sampleRate}=bed.buffer;
assert.equal(tracks.length,2);
assert.notDeepEqual(tracks[0],tracks[1]);
for(const data of tracks){
  const n=Math.round(bed.loopEnd*sampleRate);
  const rms=Math.sqrt(data.reduce((sum,x)=>sum+x*x,0)/data.length);
  assert(data.every(x=>Math.abs(x)<1));
  assert(Math.abs(data[0]-data[n-1])<rms,'smooth loop boundary');
  assert(rms*level()>.001&&rms*level()<.007,'quiet room for the referee');
}
const idle=level();
for(let i=0;i<600;i++)step(1/60);
assert.equal(changes.length,1,'no redundant automation at midfield');
assert.equal(sources.length,1);
state.ball.x=860;step(.2);
const attack=level();assert(attack>idle);
state.possession=1;step(.2);assert.equal(level(),idle,'turnover relieves pressure');
state.ball.x=140;step(.2);assert.equal(level(),attack,'mirrored attacks');
step(.02,['shot']);const shot=level();
step(.02,['parry','post']);const rebound=level();
assert(rebound>shot&&shot>attack);
step(.2);assert.equal(level(),rebound);
step(.5);assert.equal(level(),attack);
assert.equal(sources.length,1,'multi-event reaction uses the same stereo source');
const cue=kind=>{
  const before=sources.length;
  Match.ping(rec,kind,state);
  return sources.slice(before);
};
const pitch=kind=>cue(kind)[0].frequency.initial;
assert(pitch('save')<pitch('block')&&pitch('block')<pitch('parry'));
assert(pitch('bar')<pitch('post'));
assert(pans.at(-1).pan.value<0);
state.ball.x=880;
const gain=kind=>cue(kind)[0].out.gain.level;
assert(gain('receive')<gain('pass')&&gain('pass')<gain('shot'));
assert(pans.at(-1).pan.value>0);
state.flight={restart:'throwIn'};
assert(!cue('pass').some(s=>s.frequency),'a throw-in has no kick');
state.flight=null;
state.user=state.owner={speed:.9};
state.ballControl={player:state.user,step:2};
step(.1);
const before=sources.length;
step(.2);assert.equal(sources.length,before,'no tap between touches');
state.ballControl.step++;step(.2);
assert(sources.length>before,'a real dribble touch makes a sound');
ctx.createStereoPanner=undefined;
cue('tackle');assert.equal(buffers.length,3,'applause, stands and impact noise cached');
step(0,['goal']);
const home=cue('goal').at(-1);
assert.equal(home.buffer,buffers[0]);
cue('whistle');await new Promise(resolve=>setImmediate(resolve));
assert(home.stopped&&!bed.stopped,'restart quiets applause but keeps the stands');
assert.equal(sources.at(-1).buffer,recording);
const away=cue('against').at(-1);
assert(home.out.gain.level>away.out.gain.level);
Match.stopWhistle();
assert.equal(level(),0);
assert(away.stopped&&bed.stopped<ctx.currentTime+.05);
step(.1);const resumed=sources.at(-1);
assert.equal(resumed.buffer,bed.buffer);
bed.onended();assert(bed.off&&bed.out.off&&!resumed.stopped);
state.phase='half';step(.01);assert(resumed.stopped);
state.phase='play';step(.1);
const second=sources.at(-1);
state.phase='end';step(.1);assert(second.stopped);
assert.equal(buffers.length,3);
console.log('✓ Stereo stadium loop, threat, impacts, goals, whistle, mute, breaks and replay');
