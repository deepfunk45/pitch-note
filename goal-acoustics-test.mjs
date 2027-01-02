// Goal-line contacts through Match.ping. No browser, decoder or audio device.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const nodes=[],rec={sound:true},m=830/105;
const param=()=>({
  value:1,
  setValueAtTime(v){this.initial??=v},
  linearRampToValueAtTime(v){this.level=v},
  exponentialRampToValueAtTime(){},setTargetAtTime(){}
});
const wire=()=>({connect(target){this.out=target},disconnect(){this.off=true}});
const ctx={
  currentTime:0,state:'running',destination:{},
  createBuffer(channels,n,rate){
    const samples=new Float32Array(n);
    return {sampleRate:rate,duration:n/rate,getChannelData(){return samples}};
  },
  createGain:()=>({...wire(),gain:param()}),
  createBiquadFilter:()=>({...wire(),frequency:param(),Q:param()}),
  createStereoPanner:()=>({...wire(),pan:param()}),
  createBufferSource(){
    return {...wire(),playbackRate:param(),start(at,offset){this.at=at;this.offset=offset;nodes.push(this)},
      stop(until){this.until=until}};
  },
  createOscillator(){return {...this.createBufferSource(),frequency:param()}}
};
const env={PitchScale:{unit:m},AudioContext:class{constructor(){return ctx}},
  Math:Object.assign(Object.create(Math),{random:()=>.5})};
env.window=env;
runInNewContext(readFileSync(new URL('./match.js',import.meta.url),'utf8'),env);
const M=env.Match;
assert(M.enableAudio());

function state(speed=21,extra=0){
  const step=speed*m/120;
  const trail=[{x:914-step,y:344,z:8},{x:914,y:344,z:8}];
  for(let k=1;k<=extra;k++)trail.push({x:914-.68*step*k,y:344,z:8});
  return {eleven:true,lastShotKmh:110,ball:{x:914,y:344,z:8},events:['post'],trail,
    flight:{kind:'loose',elapsed:.002+extra/120,vx:-.68*speed*m,vy:0,vz:0}};
}
function measure(kind,s){
  const count=nodes.length,before=JSON.stringify(s);
  ctx.currentTime+=.95;
  M.ping(rec,kind,s);
  assert.equal(JSON.stringify(s),before,'audio cannot write back to match state');
  const parts=nodes.slice(count),src=parts.find(p=>p.buffer);
  const eq=src.out,env=eq.out,bus=env.out;
  return {parts,src,filter:eq.frequency.value,gain:env.gain.level*bus.gain.value,
    rate:src.playbackRate.value,length:src.until-src.at};
}
const post=measure('post',state()),bar=measure('bar',state());
assert.equal(post.parts.length,3);assert.equal(bar.parts.length,3);
assert.equal(post.src.buffer,bar.src.buffer);
assert.notEqual(post.src.offset,bar.src.offset,'independent resonances for each rail');
assert(post.length<bar.length);
assert(post.filter>bar.filter);
for(const [kind,hard] of [['post',post],['bar',bar]]){
  const soft=measure(kind,state(3));
  assert(soft.gain<hard.gain*.7,'deflected shot loses energy despite unchanged shot km/h');
  assert(soft.filter<hard.filter);
  for(const skipped of [1,3,6]){
    const later=measure(kind,state(21,skipped));
    assert(Math.abs(hard.gain-later.gain)<1e-8,'use the interval before the rebound');
  }
  const child=measure(kind,{...state(),kid:true});
  assert(child.filter<hard.filter&&child.gain<hard.gain);
  const far=measure(kind,{...state(),ball:{x:914,y:315}});
  const near=measure(kind,{...state(),ball:{x:914,y:373}});
  assert(near.gain>far.gain&&near.filter>far.filter);
}
function mesh(panel,impulse,residual){
  const waves=new Float32Array(16);
  waves[4*panel+3]=impulse;
  const net={waves,vx:0,vy:0,vz:0};
  net[['vx','vz','vy','vy'][panel]]=residual*m*(panel===2?-1:1);
  return measure('mesh',{...state(),phase:'goal',net});
}
const rear=mesh(0,18,0),roof=mesh(1,18,0),side=mesh(2,18,0);
assert(rear.rate<side.rate&&side.rate<roof.rate);
for(const panel of [0,1,2,3]){
  const early=mesh(panel,6,12),late=mesh(panel,18,0);
  assert.equal(early.parts.length,1,'the entire ripple uses one sampled sound');
  assert.equal(early.gain,late.gain,'account for tension still building');
  assert(mesh(panel,1,0).gain<late.gain*.7);
}
for(const {src,length,rate} of [post,bar,rear,roof,side]){
  assert.equal(src.buffer,post.src.buffer);
  assert(src.offset+length*rate<src.buffer.duration-1.2,'leave the training noise intact');
}
assert(post.src.buffer.getChannelData(0).length<90000);
ctx.createStereoPanner=undefined;
const burst=measure('bar',state()),count=nodes.length;
for(let n=0;n<24;n++)M.ping(rec,n%2?'post':'bar',state());
assert.equal(nodes.length,count,'a joint hit has only one attack');
M.stopWhistle();
assert(burst.parts.every(p=>p.until<=ctx.currentTime+.02));
ctx.state='suspended';M.ping(rec,'mesh',state());
ctx.state='running';M.ping({sound:false},'post',state());assert.equal(nodes.length,count);
assert(measure('post',state()).gain>0,'resume in mono');
console.log('✓ Frame impulse, rail timbres, mesh tension, range, child levels, mono and mute');
