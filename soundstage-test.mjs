// Contacts and the stand behind the goal on the public Web Audio clock.
// The fixture has no network or sound device, and never advances the game.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const script=readFileSync(new URL('./match.js',import.meta.url),'utf8');
const rec={sound:true},sources=[],param=()=>({
  targets:[],value:1,
  setValueAtTime(v){this.value=v},cancelScheduledValues(){},
  linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},
  setTargetAtTime(v,t,k){this.targets.push([v,t,k])}
});
const node=()=>({connect(out){this.out=out},disconnect(){this.off=true}});
class Context{
  currentTime=1;state='running';sampleRate=48000;destination={};
  createGain(){return {...node(),gain:param()}}
  createBiquadFilter(){return {...node(),frequency:param(),Q:param()}}
  createStereoPanner(){return {...node(),pan:param()}}
  createBuffer(numberOfChannels,n,sampleRate){
    const tracks=Array.from({length:numberOfChannels},()=>new Float32Array(n));
    return {numberOfChannels,sampleRate,duration:n/sampleRate,getChannelData:i=>tracks[i]};
  }
  createBufferSource(){
    return {...node(),playbackRate:param(),
      start(at,offset=0){this.at=at;this.offset=offset;sources.push(this)},
      stop(t){this.stopAt=t}};
  }
  createOscillator(){return {...this.createBufferSource(),frequency:param()}}
  async decodeAudioData(name){return name==='fans'?tape:{duration:2.41}}
}
const ctx=new Context(),tape=ctx.createBuffer(2,16000*15,16000);
const env={
  document:{documentElement:{dataset:{whistle:'ref',crowd:'fans'}}},navigator:{hardwareConcurrency:8},
  fetch:async name=>({ok:true,arrayBuffer:async()=>name}),
  AudioContext:class{constructor(){return ctx}}
};
env.window=env;runInNewContext(script,env);
const M=env.Match;
assert(M.enableAudio(true));await new Promise(resolve=>setImmediate(resolve));
const user={x:846,y:331,step:1,speed:.86};
const s={phase:'play',eleven:true,events:[],user,ball:{x:854,y:338,z:0},possession:0,lastShotKmh:96};
function move(dt,events=[]){
  const n=sources.length;
  ctx.currentTime+=dt;s.events=events;M.liveCrowd(rec,s);
  return sources.slice(n);
}
function hit(kind){
  const n=sources.length;
  ctx.currentTime+=.64;M.ping(rec,kind,s);
  return sources.slice(n).find(p=>p.buffer&&p.buffer!==tape);
}
const [bed]=move(0);assert(bed.loop);
const [rise]=move(.2,['shot']);assert.equal(rise.buffer,tape);
assert(rise.at>ctx.currentTime&&rise.out.out.pan.value>.2);
assert.equal(move(.31,['parry','post']).length,0,'one returning reaction');
assert(rise.out.gain.targets.length>=4);
s.phase='goal';s.net={};
assert.equal(move(.1,['goal']).length,0,'the line is not the net');
assert(rise.stopAt<=ctx.currentTime+.041);
const w=s.net.waves=new Float32Array(16);
w[3]=8;w[2]=.012;
const [mesh]=move(.075);assert(mesh.buffer&&mesh.offset>0);
w[7]=9;assert.equal(move(.05).length,0,'multiple panels, one first contact');
M.stopWhistle();assert(mesh.stopAt<=ctx.currentTime+.02);
assert.equal(move(.03).length,1,'resuming does not replay the mesh');
s.phase='play';s.net=null;s.flight={bounces:0,vz:-58};
move(.13);s.flight.bounces++;s.flight.vz=19;
assert.equal(move(.21).length,2,'first turf bounce');
assert.equal(move(.21).length,0,'no repeat while the same ball rises');
s.ball.z=12;
const glance=move(.13,['deflect']).at(-1);
assert(glance.buffer===mesh.buffer);
s.flight=null;s.ball.z=0;
user.step+=Math.PI;
const [grass]=move(.3);assert(grass.buffer===mesh.buffer);
assert.equal(move(.35).length,0);
const touch=hit('receive'),kick=hit('pass'),frame=hit('post'),punch=hit('parry'),catchBall=hit('save');
assert.equal(new Set([mesh,glance,grass,touch,kick,frame,punch,catchBall].map(p=>p.offset)).size,8);
const bank=mesh.buffer;
assert.equal(bank.numberOfChannels,1);assert(bank.getChannelData(0).length<90000);
assert(bank.getChannelData(0).every(x=>Math.abs(x)<=1));
for(const p of [mesh,glance,grass,touch,kick,frame,punch,catchBall]){
  assert.equal(p.buffer,bank,'a single reusable mono buffer');
  assert(p.offset+(p.stopAt-p.at)*p.playbackRate.value<=bank.duration);
}
ctx.currentTime+=.75;
const n=sources.length;
s.events=['shot','parry','post','tackle'];
for(const evt of s.events)M.ping(rec,evt,s);
const transients=sources.slice(n).filter(p=>p.frequency);
assert(transients.length>=5&&transients.every(p=>p.out.out.gain.value<.62),'headroom on coincident transients');
M.stopWhistle();
env.navigator.hardwareConcurrency=2;
assert.equal(move(.4).length,1);
assert.equal(move(.4,['shot']).length,0,'use the loop alone on low-power hardware');
user.step+=Math.PI;assert.equal(move(.4).length,0);
assert(hit('shot').buffer===bank);
s.eleven=false;s.phase='goal';
const before=sources.length;
M.ping(rec,'goal',s);
assert.equal(sources[before].offset,mesh.offset,'compact pitch has its own immediate rebound');
assert.equal(sources.at(-1).buffer,tape);
M.stopWhistle();const muted=sources.length;
M.liveCrowd({sound:false},s);M.ping({sound:false},'goal',s);assert.equal(sources.length,muted);
console.log('✓ Mesh timing, boot materials, turf, perspective, crowd response, headroom, low-power and compact pitch');
