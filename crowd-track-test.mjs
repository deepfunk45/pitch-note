// Run the public audio lifecycle against a controlled decoder and clock.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const code=readFileSync(new URL('./match.js',import.meta.url),'utf8');
const drained=()=>new Promise(resolve=>setImmediate(resolve));
const rec={sound:true},state={phase:'play',events:[],ball:{x:500,y:344},possession:0};
function studio(failure){
  const voices=[],requests=[];
  const node=()=>({connect(out){this.out=out},disconnect(){this.off=true}});
  const param=()=>({
    ramps:[],targets:[],exponentialRampToValueAtTime(){},setValueAtTime(v){this.value=v},
    linearRampToValueAtTime(v,t){this.ramps.push([v,t])},
    setTargetAtTime(v,t,d){this.targets.push([v,t,d])},cancelScheduledValues(){}
  });
  let resolve;const promise=new Promise(done=>{resolve=done});
  class Context {
    state='running';currentTime=1;destination={};sampleRate=24000;
    createBuffer(numberOfChannels,n,sampleRate){
      const data=Array.from({length:numberOfChannels},()=>new Float32Array(n));
      return {numberOfChannels,duration:n/sampleRate,sampleRate,getChannelData:i=>data[i]};
    }
    createGain(){return {...node(),gain:param()}}
    createBiquadFilter(){return {...node(),frequency:{},Q:{}}}
    createBufferSource(){
      return {...node(),playbackRate:param(),
        start(...args){this.args=args;voices.push(this)},stop(t){this.stopAt=t}};
    }
    async decodeAudioData(name){
      if(name==='ref')return whistle;
      if(failure==='decoder')throw Error('cannot decode');
      return promise;
    }
  }
  const ctx=new Context(),whistle={duration:2.41};
  const tape=ctx.createBuffer(2,15*ctx.sampleRate,ctx.sampleRate);
  for(let k=0;k<2;k++){
    const a=tape.getChannelData(k);
    for(let i=0;i<a.length;i++)a[i]=i<8.9*ctx.sampleRate ? .1*Math.sin(i*.07+k):.5;
  }
  const scope={document:{documentElement:{dataset:{whistle:'ref',crowd:'fans'}}},
    webkitAudioContext:class{constructor(){return ctx}},
    fetch:async url=>{requests.push(url);return {ok:url==='ref'||failure!=='404',arrayBuffer:()=>url}}};
  scope.window=scope;runInNewContext(code,scope);
  const M=scope.Match;
  assert(M.enableAudio(true));assert(M.enableAudio(true));
  const live=()=>M.liveCrowd(rec,state);
  return {M,ctx,tape,whistle,resolve,live,voices,requests};
}
for(const failure of ['404','decoder','short']){
  const {M,live,voices,requests,resolve}=studio(failure);
  resolve({duration:3,numberOfChannels:2});await drained();
  for(let i=0;i<60;i++)live();
  assert.equal(voices.length,1);
  assert.equal(voices[0].loopEnd,6);
  assert.equal(requests.filter(r=>r==='fans').length,1);
  M.stopWhistle();
}
for(const muted of [true,false]){
  const {M,ctx,tape,whistle,resolve,live,voices,requests}=studio();
  live();const old=voices[0];assert(old.loop);
  assert.equal(requests.filter(r=>r==='fans').length,1);
  if(muted)M.stopWhistle();
  resolve(tape);await drained();
  assert.equal(voices.length,1,'decode completion must never start playback');
  if(muted){
    ctx.state='suspended';live();assert.equal(voices.length,1);
    ctx.state='running';
  }
  ctx.currentTime=2;live();
  const bed=voices.at(-1);
  assert(bed.loop&&bed.loopEnd===7.2&&bed.buffer.duration===7.2);
  assert(bed.args[1]>=0&&bed.args[1]<bed.loopEnd);
  assert(old.stopAt<3);
  for(const k of [0,1]){
    const a=bed.buffer.getChannelData(k);
    assert(a.every(x=>Math.abs(x)<.15),'the roar must not leak into the loop');
    assert(Math.abs(a[0]-a.at(-1))<.01);
  }
  if(!muted){
    M.stopWhistle();assert(old.stopAt<=2.04&&bed.stopAt<=2.04);
    live();
  }
  old.onended();assert(old.off);
  const current=voices.at(-1);
  live();assert.equal(voices.at(-1),current,'old buffer cleanup leaves new one attached');
  M.ping(rec,'goal',state);
  const goal=voices.at(-1);
  assert.equal(goal.buffer,tape);
  assert.deepEqual(goal.args,[2,9.11,1.65]);
  assert.equal(goal.out.gain.ramps.at(-1)[0],0);
  M.finalCrowd(rec,0);assert.equal(voices.at(-1),goal);
  M.ping(rec,'whistle');await drained();
  assert.equal(voices.at(-1).buffer,whistle);assert(goal.stopAt&&!current.stopAt);
  const levels=[];
  for(let result=0;result<3;result++){
    M.ping(rec,'fullTime');M.finalCrowd(rec,result);
    const closing=voices.at(-1);
    assert.equal(closing.buffer,tape);
    assert.deepEqual(closing.args,[2,9.11,3.75]);
    const ramps=closing.out.gain.ramps;
    assert(ramps[2][1]>=2+2.41&&ramps[2][0]>ramps[1][0]*2);
    assert.equal(ramps.at(-1)[0],0);levels.push(ramps[2][0]);
    M.stopWhistle();await drained();
    assert.equal(voices.at(-1),closing,'mute cancels pending whistle');
    assert(closing.stopAt<=2.03);
  }
  assert(levels[0]>levels[1]&&levels[1]>levels[2]);
  const count=voices.length;
  for(const kind of ['pass','shot'])M.ping(rec,'receive',{...state,flight:{kind}});
  assert.equal(voices.length,count,'a queued kick does not also sound like a trap');
  M.ping(rec,'goal',{...state,half:2,seconds:30,clock:60,score:[1,0]});
  const late=voices.at(-1);
  assert.equal(late.buffer,tape);
  assert.deepEqual(late.args,[2,9.11,5.4]);
  ctx.currentTime+=1.65;
  M.ping(rec,'fullTime');M.finalCrowd(rec,0);await drained();
  assert.equal(voices.at(-2),late,'one continuous cheer under the final whistle');
  assert.equal(voices.at(-1).buffer,whistle);
  assert(!late.stopAt);
  M.stopWhistle();assert(late.stopAt<=ctx.currentTime+.03);
}
console.log('✓ Stereo crowd loop, asynchronous handover, mute, full time and decoder fallback');
