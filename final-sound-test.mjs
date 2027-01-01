// Check the real stereo waveform and scheduling against a fake audio clock.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
await import('./match.js');
const sources=[],recording={duration:2.41},rec={sound:true};
globalThis.document={documentElement:{dataset:{whistle:'whistle.mp3'}}};
globalThis.fetch=async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)});
let ctx,builds=0,seed=729;
Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
globalThis.AudioContext=class{
  constructor(){ctx=this}
  state='running';currentTime=1;
  async decodeAudioData(){return recording}
  createBuffer(channels,length,sampleRate){
    builds++;
    const tracks=Array.from({length:channels},()=>new Float32Array(length));
    return {duration:length/sampleRate,sampleRate,tracks,getChannelData:i=>tracks[i]};
  }
  createGain(){
    return {connect(){},disconnect(){this.off=true},gain:{setTargetAtTime(v){this.ending=v}}};
  }
  createBufferSource(){
    return {
      connect(gain){this.out=gain},disconnect(){this.off=true},
      start(){sources.push(this)},stop(t){this.stopped=t}
    };
  }
};
Match.finalCrowd(rec,0);
assert.equal(sources.length,0);
assert(Match.enableAudio(true));
assert.equal(builds,1);
Match.finalCrowd({sound:false},0);ctx.state='suspended';
Match.finalCrowd(rec,0);ctx.state='running';
assert.equal(sources.length,0,'muted or suspended');
let old;
const levels=[];
for(const result of [0,1,2]){
  Match.ping(rec,'fullTime');
  Match.finalCrowd(rec,result);
  await new Promise(resolve=>setImmediate(resolve));
  const [crowd,referee]=sources.slice(-2);
  assert.equal(referee.buffer,recording);
  const {duration,tracks,sampleRate}=crowd.buffer;
  assert(duration<=3.8&&duration>3.4);
  assert.equal(tracks.length,2);
  assert.notDeepEqual(tracks[0],tracks[1]);
  for(const data of tracks){
    const rms=(a,b)=>{
      const samples=data.subarray(a*sampleRate,b*sampleRate);
      return Math.sqrt(samples.reduce((sum,x)=>sum+x*x,0)/samples.length);
    };
    assert(data.every(x=>Math.abs(x)<1));
    const peak=rms(2.4,2.6);
    assert(peak>.05&&peak>rms(.8,1.8)*1.4,'crowd swells after the long whistle');
    assert(rms(0,.1)<peak*.1&&rms(duration-.1,duration)<peak*.02,'clean fades');
  }
  levels.push(crowd.out.gain.value);
  old?.onended();
  if(old)assert(old.off&&old.out.off);
  Match.finalCrowd(rec,result);
  assert.equal(sources.length,(result+1)*2,'no overlapping reactions');
  Match.stopWhistle();
  for(const node of [crowd,referee]){
    assert.equal(node.out.gain.ending,0);
    assert(node.stopped<=ctx.currentTime+.03,'mute stops both layers immediately');
  }
  old=crowd;
}
assert.equal(builds,1,'no synthesis on the final frame or replay');
assert(levels[0]>levels[1]&&levels[1]>levels[2]&&levels[2]>0);
console.log('✓ Full-time stereo crowd, whistle mix, win/draw/loss, fade, replay and mute');
