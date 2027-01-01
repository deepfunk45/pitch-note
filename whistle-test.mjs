// Run with node whistle-test.mjs. Real match events, stubbed Web Audio clock.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
globalThis.window=globalThis;
for(const file of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five','match'])
  await import('./'+file+'.js');

const F=Five,load=name=>readFileSync(new URL(name,import.meta.url));
const make=(kid,xi)=>F.make(kid,0,30,xi?Object.values(Squad.lineup(kid)):[],300);
const endCues=s=>s.events.filter(e=>['halfTime','fullTime','drillEnd'].includes(e));
for(const kid of [false,true])for(const xi of [false,true])for(const speed of F.tempos){
  const s=make(kid,xi);
  F.setTempo(s,speed);F.start(s);
  assert.deepEqual(s.events,['whistle']);
  assert(F.kick(s,'pass',.4));
  s.clock=s.seconds-.01;
  F.advance(s,.05);assert.equal(s.phase,'half');
  assert.deepEqual(endCues(s),['halfTime']);
  F.start(s);F.advance(s,.5);s.clock=s.seconds*2-.01;
  F.advance(s,.06);assert.equal(s.phase,'end');
  F.advance(s,4);
  assert.deepEqual(endCues(s),['halfTime','fullTime']);
}
// A shot already airborne can score after time runs out. Wait for the goal.
{
  const s=make(false,false);F.start(s);
  s.half=2;s.clock=2*s.seconds-.002;
  s.owner=s.kickoffTaker=null;s.lastTouch=s.teams[0][4];
  Object.assign(s.ball,{x:900,y:295});
  s.flight={from:s.lastTouch,kind:'shot',vx:820,vy:0,elapsed:0};
  F.advance(s,.09);assert.equal(s.phase,'goal');assert.deepEqual(endCues(s),[]);
  F.advance(s,2);assert.deepEqual(endCues(s),['fullTime']);
}
for(const drill of ['loft','corner','fk','pk']){
  const s=make(true,true);F.start(s);F.practice(s,drill);
  assert(F.kick(s,drill==='pk'?'shoot':'pass',.5));
  s.clock=s.seconds-.01;
  F.advance(s,5);
  assert.deepEqual(endCues(s),['drillEnd']);
}

const url=load('index.html').toString().match(/data-whistle="([^"]+)"/)[1];
const bytes=load(url);
globalThis.document={documentElement:{dataset:{whistle:url}}};
let calls=0,ctx,resolveLoad;
globalThis.fetch=async path=>{
  assert.equal(path,url);calls++;
  if(calls===1)return {ok:false};
  await new Promise(resolve=>{resolveLoad=resolve});
  return {ok:true,arrayBuffer:async()=>new Uint8Array(bytes).buffer};
};
const sources=[];
globalThis.AudioContext=class{
  constructor(){ctx=this}
  currentTime=1;state='running';
  async decodeAudioData(data){assert.deepEqual(Buffer.from(data),bytes);return {duration:2.41}}
  createGain(){return {connect(){},disconnect(){},gain:{setTargetAtTime(){}}}}
  createBufferSource(){
    return {connect(){},disconnect(){},stop(t){this.stopped=t},
      start(time,offset,length){sources.push(Object.assign(this,{time,offset,length}))}};
  }
};
const rec={sound:true},flush=()=>new Promise(resolve=>setImmediate(resolve));
assert(Match.enableAudio());
Match.ping({sound:false},'fullTime');assert.equal(calls,0);
Match.ping(rec,'whistle');await flush();assert.equal(sources.length,0);
Match.ping(rec,'fullTime');Match.stopWhistle();resolveLoad();await flush();
assert.equal(sources.length,0,'late loads must not play after leaving');
for(const cue of ['whistle','halfTime','fullTime','drillEnd','foul']){
  Match.ping(rec,cue);await flush();ctx.currentTime+=.1;
}
assert.equal(calls,2,'one retry, reuse the decoded buffer');
assert.deepEqual(sources.map(s=>[s.offset,s.length]),[[0,.41],[0,.98],[0,2.41],[0,.41],[.416,.56]]);
assert(sources[2].stopped<sources[2].time+.15,'a rematch cancels the long whistle');
sources[2].onended();Match.stopWhistle();
assert(sources.at(-1).stopped,'stale onended cannot clear the current sound');
console.log('✓ Kickoff, halftime, final whistle, last shot, drills, caching, mute and immediate replay');
