'use strict';
window.Match=(()=>{
  const S=window.Soccer,B=window.Playbook;
  let active=null,audio;
  const paths={
    field:'M2 5H22V19H2Z M12 5V19 M2 9H5V15H2 M22 9H19V15H22 M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
    pause:'M8 5v14M16 5v14',resume:'M6 4l13 8-13 8Z',
    expand:'M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5',shrink:'M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5',
    windowed:'M3 4H21V20H3ZM3 8H21M6 12h3v3m6-2v3h3',
    loft:'M2 17C6 2 16 2 21 15m-5-2 5 3 1-6M2 21h4m4 0h4m4 0h4',
    tackle:'M2 17h6l5-5 5 5H8M3 12h4M5 8h6m10 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    through:'M3 17l3-3m3-3 3-3m4-3h5v5m-8 3 8-8M9 20h4m4 0h4',
    dash:'m3 5 7 7-7 7m10-14 7 7-7 7',
    controller:'M7 6h10c3 0 4 4 5 12 0 3-3 3-5 0l-2-2H9l-2 2c-2 3-5 3-5 0C3 10 4 6 7 6Zm-1 5h4M8 9v4m7-1h.1m2.8-2h.1',
    redo:'M3 5v6h6M4 10a8 8 0 1 1 2 8', help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9.3 9a2.8 2.8 0 1 1 4.4 2.5c-1 .7-1.7 1.1-1.7 2.5M12 17h.01',
    mute:'M3 9h4l5-5v16l-5-5H3zm13 0 5 6m-5 0 5-6',sound:'M3 9h4l5-5v16l-5-5H3Zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
    star:'m12 2 3 6.5 7 .9-5.2 5 1.3 7-6.1-3.5-6.1 3.5 1.3-7L2 9.4l7-.9Z',
    mix:'M3 6h3c5 0 7 12 12 12h3M3 18h3c1.5 0 2.6-.8 3.6-2.1m4.7-7.8C15.4 6.6 16.4 6 18 6h3m-3-3 3 3-3 3m0 6 3 3-3 3',
    football:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 8l4 3-1.5 4.5h-5L8 11Zm0 0V4l-3-1m3 1 3-1M8 11 4 10 3 7m1 3-2 2m14-1 4-1 1-3m-1 3 2 2M9.5 15.5 7 19l-3-1m3 1 .5 2M14.5 15.5 17 19l3-1m-3 1-.5 2',
    pass:'M3 11.5 21 3l-7.5 18-3-8-7.5-1.5Zm7.5 1.5L21 3',
    shoot:'M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 1 1 17 0M12 1v5m0 12v5M1 12h5m12 0h5M10 12a2 2 0 1 1 4 0 2 2 0 1 1-4 0',
    arrow:'M4 12h15m-6-6 6 6-6 6',close:'M6 6l12 12M6 18 18 6', move:'M4 12h16M12 4v16M9 7l3-3 3 3M9 17l3 3 3-3M7 9l-3 3 3 3m10-6 3 3-3 3',
    back:'M20 12H5m7-7-7 7 7 7',down:'M6 9l6 6 6-6',
    shield:'M12 2 3 5v7c0 5 5 8 9 10 4-2 9-5 9-10V5ZM8 12l3 3 5-6'
  };
  const icon=(name,size=20,fill=false)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="'+(fill?'currentColor':'none')+'" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[name]+'"/></svg>';
  const $=sel=>document.querySelector(sel);
  const fmt=n=>String(n).padStart(2,'0');
  const starRow=n=>'<span class="medals" aria-label="'+n+' / 3">'+[1,2,3].map(i=>'<i class="'+(i<=n?'lit':'')+'">'+icon('star',14,true)+'</i>').join('')+'</span>';
  const button=(cmd,content,cls='',label='')=>'<button type="button" data-game="'+cmd+'" class="'+cls+'"'+(label?' aria-label="'+label+'" title="'+label+'"':'')+'>'+content+'</button>';
  // One take with three separate breaths. Cut only in the quiet gaps.
  // Times are in seconds of source audio, independent of the game tempo.
  const whistles={
    whistle:[0,.41],foul:[.416,.56],drillEnd:[0,.41],
    halfTime:[0,.98],fullTime:[0,2.41]
  };
  let whistleBuffer,crowdBuffer,playing,crowd,sequence=0;
  function stopWhistle(){
    stopEffects();
    quietStand();
    stopCues();
  }
  function stopCues(keepTail=false){
    sequence++; // Also invalidate a pending load on mute, replay or navigation.
    for(const sound of [playing,keepTail?null:crowd]){
      if(!sound)continue;
      sound.gain.gain.cancelScheduledValues?.(audio.currentTime);
      sound.gain.gain.setTargetAtTime(0,audio.currentTime,.004);
      sound.source.stop(audio.currentTime+.025);
    }
    playing=null;
    if(!keepTail)crowd=null;
  }
  async function loadWhistle(){
    const response=await fetch(document.documentElement.dataset.whistle);
    if(!response.ok)throw Error('Whistle unavailable');
    return audio.decodeAudioData(await response.arrayBuffer());
  }
  function prepareWhistle(){
    // Retry on a later event if the request or decoder failed.
    return whistleBuffer??=loadWhistle().catch(()=>{whistleBuffer=null;return null});
  }
  async function whistle(rec,cue){
    stopCues(cue===whistles.fullTime&&crowd?.late);
    const id=sequence,requested=audio.currentTime;
    try{
      const buffer=await prepareWhistle();
      if(!buffer||id!==sequence||!rec.sound||audio.state!=='running'||audio.currentTime-requested>.65)return;
      const source=audio.createBufferSource(),gain=audio.createGain();
      source.buffer=buffer;
      gain.gain.value=.15;
      source.connect(gain);gain.connect(audio.destination);
      source.onended=()=>{
        source.disconnect();gain.disconnect();
        if(playing?.source===source)playing=null;
      };
      source.start(audio.currentTime,...cue);
      playing={source,gain};
    }catch{ /* Audio interruptions must not interrupt play. */ }
  }
  // Broad resonant noise makes a bank of distant voices, or a sharp
  // handclap with a shorter decay. Render everything into one stereo cue.
  const crowdRate=16000,crowdLength=3.75;
  // An optional stereo recording, independent of the referee's whistle.
  // Decode only on a sound gesture. A late result may populate the cache
  // but cannot start a voice after a pause, a mute or leaving the match.
  let terraces,loadingTerraces=false;
  async function loadTerraces(){
    const url=window.document?.documentElement?.dataset?.crowd;
    if(!url||loadingTerraces||terraces)return;
    loadingTerraces=true;
    try{
      const response=await fetch(url);
      if(!response.ok)return;
      const tape=await audio.decodeAudioData(await response.arrayBuffer());
      if(tape.numberOfChannels!==2||tape.duration<14.6)return;
      // Room tone occupies the first 8.9 seconds. Overlap two quiet
      // sections away from the MP3 padding and the swell at 9 seconds.
      const rate=tape.sampleRate,n=Math.round(rate*7.2),overlap=Math.round(rate*.55);
      const bed=audio.createBuffer(2,n,rate),offset=Math.round(rate*.12);
      for(let side=0;side<2;side++){
        const src=tape.getChannelData(side).subarray(offset),dst=bed.getChannelData(side);
        dst.set(src.subarray(0,n));
        for(let i=0;i<overlap;i++){
          const a=i/overlap;
          dst[i]=(src[i]*a+src[n+i]*(1-a))/Math.hypot(a,1-a);
        }
      }
      terraces={bed,tape};
    }catch{ /* Built-in ambience also works offline and on older decoders. */ }
    finally{
      loadingTerraces=false;
      if(!terraces)prepareCrowd();
    }
  }
  function crowdBand(data,start,end,k,amp,lift,decay){
    let low=0,band=0;
    for(let i=start;i<end;i++){
      const step=k+lift*Math.min(crowdRate,i);
      low+=step*band;
      band+=step*(Math.random()*2-1-low-.38*band);
      data[i]+=amp*band;
      amp*=decay;
    }
  }
  function stand(data){
    // Overlapping vowel bands rise as the crowd stands up.
    for(const [hz,level] of [[320,.2],[620,.17],[1080,.09]]){
      const k=2*Math.sin(Math.PI*hz/crowdRate);
      crowdBand(data,0,data.length,k,level,k*.15/crowdRate,1);
    }
    // Each spectator claps at a different pace and resonance.
    for(let j=0;j<44;j++){
      const period=.18+.19*Math.random(),k=.43+Math.random()*.43;
      const level=.05+.3*Math.random()**4;
      for(let t=.24+Math.random();t<crowdLength;t+=period+.04*Math.random()){
        const start=Math.floor(t*crowdRate),end=Math.min(data.length,start+.05*crowdRate);
        crowdBand(data,start,end,k,level*(.6+.4*Math.random()),0,.993);
      }
    }
    // Leave room for the last whistle, swell into the score reveal
    // and fade out before the post-match controls take over.
    for(let i=0;i<data.length;i++){
      const t=i/crowdRate,rise=Math.min(1,t/.8);
      const swell=Math.min(1,Math.max(0,(t-1.85)/.62));
      const tail=Math.min(1,(crowdLength-t)/1.25);
      data[i]*=rise*(.5+.5*swell)*tail*tail;
    }
  }
  function prepareCrowd(){
    if(crowdBuffer)return crowdBuffer;
    try{
      const buffer=audio.createBuffer(2,crowdRate*crowdLength,crowdRate);
      for(let side=0;side<2;side++)stand(buffer.getChannelData(side));
      return crowdBuffer=buffer;
    }catch{return null}
  }
  const finalLevels=[.14,.09,.055]; // Win, draw, defeat.
  function applause(rec,level,goal=false,lateScore){
    if(!rec.sound||!audio||audio.state!=='running'||crowd)return;
    try{
      const buffer=terraces?.tape||prepareCrowd();
      if(!buffer)return;
      const source=audio.createBufferSource(),gain=audio.createGain();
      source.buffer=buffer;
      const now=audio.currentTime;
      const late=!!(terraces&&lateScore);
      gain.gain.value=level;
      if(terraces){
        // The referee has the foreground until the last blast. Let the
        // stand peak on the score reveal and clear before the menu.
        const shape=goal?[[.22,level],[1.04,level*.92]]:[];
        if(late||!goal){
          // With no restart after an added-time goal, carry the roar
          // across the 1.65 s celebration and under the final whistle.
          const delay=late?1.65:0;
          const [home,away]=lateScore||[0,0];
          const result=home===away?1:home>away?0:2;
          const closing=late?1.25*finalLevels[result]:level;
          if(late)shape.push([delay,closing*.43]);
          for(const [t,k] of [[.58,.30],[1.85,.42],[2.42,1],[2.73,.93],[crowdLength,0]])
            shape.push([delay+t,closing*k]);
        }else shape.push([1.64,0]);
        gain.gain.setValueAtTime(0,now);
        for(const [t,g] of shape)gain.gain.linearRampToValueAtTime(g,now+t);
      }else if(goal){
        // At a goal, go straight to the clapping part of the cue.
        gain.gain.setValueAtTime(0,audio.currentTime);
        gain.gain.linearRampToValueAtTime(level,audio.currentTime+.19);
      }
      source.connect(gain);gain.connect(audio.destination);
      source.onended=()=>{
        source.disconnect();gain.disconnect();
        if(crowd?.source===source)crowd=null;
      };
      if(terraces)source.start(now,9.11,late?1.65+crowdLength:goal?1.65:crowdLength);
      else source.start(now,goal?1.68:0);
      crowd={source,gain,late};
    }catch{ /* The referee's recording can play without the crowd. */ }
  }
  function finalCrowd(rec,result){
    applause(rec,finalLevels[result]);
  }
  // One looping stereo bed. Lower, darker vowel bands than the applause,
  // with an overlap at the seam so a long spell in midfield has no clicks.
  let murmur,stands,noStand=false;
  function prepareStand(){
    if(murmur)return murmur;
    const rate=12000,overlap=rate/4,period=rate*6;
    const buffer=audio.createBuffer(2,period+overlap,rate);
    for(let side=0;side<2;side++){
      const data=buffer.getChannelData(side);
      for(const [hz,level] of [[165,.19],[310,.16],[455,.12],[840,.052]]){
        const k=2*Math.sin(Math.PI*hz/rate);
        crowdBand(data,0,data.length,k,level,0,1);
      }
      for(let i=0;i<overlap;i++){
        const a=i/overlap;
        data[i]=(data[i]*a+data[period+i]*(1-a))/Math.hypot(a,1-a);
      }
    }
    return murmur=buffer;
  }
  function stereo(out,value=0){
    if(!audio.createStereoPanner)return;
    try{
      const node=audio.createStereoPanner();
      node.pan.value=value;node.connect(out);
      return node;
    }catch{ /* Mono playback is still available. */ }
  }
  function quietRise(a,now){
    const rise=a.rise;
    if(!rise)return;
    a.rise=null;
    rise.gain.gain.cancelScheduledValues?.(now);
    rise.gain.gain.setTargetAtTime(0,now,.006);
    rise.source.stop(now+.04);
  }
  function quietStand(){
    if(!stands)return;
    const {gain,effects,reflection,source,outgoing}=stands,now=audio.currentTime;
    quietRise(stands,now);stands=null;
    if(outgoing){
      outgoing.gain.gain.setTargetAtTime(0,now,.006);
      outgoing.source.stop(now+.04);
    }
    gain.gain.setTargetAtTime(0,now,.006);
    effects.gain.setTargetAtTime(0,now,.006);
    reflection?.gain.gain.setTargetAtTime(0,now,.006);
    source.stop(now+.04);
  }
  // One quiet return from the stand, shared by all pitch effects.
  // No feedback, and no additional loop, sample or scheduled voice.
  function wallReflection(input){
    if(!audio.createDelay)return;
    try{
      const delay=audio.createDelay(.1),wall=audio.createBiquadFilter(),gain=audio.createGain();
      delay.delayTime.value=.064;
      wall.type='lowpass';wall.frequency.value=1680;wall.Q.value=.54;
      wall.channelCountMode='explicit';wall.channelCount=1;
      gain.gain.value=.115;
      input.connect(delay);delay.connect(wall);wall.connect(gain);gain.connect(audio.destination);
      return {gain,disconnect(){delay.disconnect();wall.disconnect();gain.disconnect()}};
    }catch{ /* The dry mix also works on reduced Web Audio implementations. */ }
  }
  function openStand(now,previous){
    const source=audio.createBufferSource(),gain=audio.createGain();
    const effects=previous?.effects||audio.createGain();
    const device=window.navigator;
    const light=device?.hardwareConcurrency<=4||device?.deviceMemory<=3||device?.connection?.saveData;
    const pan=light?null:stereo(audio.destination);
    source.buffer=terraces?.bed||prepareStand();
    source.loop=true;source.loopEnd=source.buffer.duration-(terraces?0:.25);
    gain.gain.value=0;
    source.connect(gain);gain.connect(pan||audio.destination);
    if(!previous)effects.connect(audio.destination);
    const reflection=previous?previous.reflection:wallReflection(effects);
    const layer={...previous,source,gain,pan,effects,reflection,light,natural:!!terraces,next:0,target:0,lean:0,
      peak:previous?.peak||0,until:previous?.until||0,lastTap:previous?.lastTap??now};
    source.onended=()=>{
      source.disconnect();gain.disconnect();pan?.disconnect();
      if(!layer.replaced){effects.disconnect();reflection?.disconnect()}
      if(stands?.source===source)stands=null;
    };
    source.start(now,terraces?Math.random()*source.loopEnd:0);
    if(previous){
      // Crossfade only the ambience. Kicks and catches keep their bus.
      previous.replaced=true;
      previous.gain.gain.setTargetAtTime(0,now,.16);
      previous.source.stop(now+.8);
      layer.outgoing=previous;
      const ended=previous.source.onended;
      previous.source.onended=()=>{layer.outgoing=null;ended()};
    }
    return layer;
  }
  const reactions={shot:.13,save:.18,parry:.21,block:.14,post:.24,bar:.24,goal:.27,against:.16};
  const unitRange=x=>Math.min(1,Math.max(0,x));
  const pitchUnit=s=>s.eleven?(window.PitchScale?.unit||830/105):35;
  function frameForce(s){
    // The last shot can be stale after a deflection. Walk back from the
    // loose ball to the last whole 120 Hz interval before the rebound.
    // Its change of velocity includes the frame's .68 restitution.
    const f=s.flight,path=s.trail,m=pitchUnit(s);
    let speed=(s.lastShotKmh||76)/3.6;
    if(f?.kind==='loose'&&Number.isFinite(f.vx)&&Number.isFinite(f.vy)){
      const j=(path?.length||0)-1-Math.floor((f.elapsed||0)*120);
      const a=path?.[j-1],b=path?.[j];
      speed=a&&b?Math.hypot(120*(b.x-a.x)-f.vx,120*(b.y-a.y)-f.vy,
        120*((b.z||0)-(a.z||0))-(f.vz||0))/(1.68*m):
        Math.hypot(f.vx,f.vy,f.vz||0)/(.8*m);
    }
    return Math.sqrt(unitRange(speed/24));
  }
  function netImpact(s){
    const n=s.net,w=n?.waves,m=pitchUnit(s);
    if(!w)return {panel:0,force:Math.sqrt(unitRange(Math.abs(n?.vx||0)/(19*m)))||.72};
    let impulse=0,panel=0;
    for(let i=0;i<16;i+=4){
      if(!(w[i+3]>0))continue;
      // The net may still be stretching on this frame. Include remaining
      // inward speed so a different display cadence gives the same attack.
      const velocity=i===0?(s.scorer?-1:1)*n.vx:i===4?n.vz:i===8?-n.vy:n.vy;
      const strength=w[i+3]+Math.max(0,velocity||0)/m;
      if(strength>impulse){impulse=strength;panel=i/4}
    }
    return {panel,force:Math.sqrt(unitRange(impulse/26))};
  }
  let lastMesh;
  // The microphone nearest the play picks up boot studs between touches.
  // Strides and bounces come from the simulation, never the audio clock.
  function fieldSounds(rec,s,a,now){
    if(s.phase==='goal'){
      const n=s.net,w=n?.waves;
      if(w&&lastMesh!==n){
        for(let i=3;i<16;i+=4)if(w[i]>0&&w[i-1]<.26){
          lastMesh=n;ping(rec,'mesh',s);break;
        }
      }
      return;
    }
    const f=s.flight,p=s.user,c=s.ballControl;
    const leg=p&&Math.floor((p.step||0)/Math.PI+.5);
    if(s.events.includes('deflect'))ping(rec,'deflect',s);
    if(s.phase==='play'&&!s.events.length){
      if(c&&p&&p===s.owner&&p===c.player&&!c.trapping&&c===a.control&&c.step!==a.step&&
        p.speed>.2&&now-a.lastTap>.17){
        ping(rec,'tap',s);a.lastTap=now;
      }else if(f&&f===a.flight&&f.bounces>a.bounces&&now-a.lastTap>.1){
        ping(rec,'bounce',s);a.lastTap=now;
      }else if(!a.light&&p&&p===a.runner&&leg!==a.leg&&p.speed>.54&&now-a.lastTap>.21&&
        Math.hypot(p.x-s.ball.x,p.y-s.ball.y)<pitchUnit(s)*5.5){
        ping(rec,'grass',s);a.lastTap=now;
      }
    }
    a.control=c;a.step=c?.step;a.runner=p;a.leg=leg;a.flight=f;a.bounces=f?.bounces||0;
  }
  // One short reaction from behind the threatened goal. A rebound can
  // lift the same bank again. The goal and final calls take precedence.
  function crowdRise(a,s,evt,now,impact){
    if(!a.natural||a.light||crowd)return;
    try{
      if(a.rise&&now-a.rise.at>.87)quietRise(a,now);
      const shot=evt==='shot',frame=evt==='post'||evt==='bar';
      if(!a.rise){
        const source=audio.createBufferSource(),gain=audio.createGain();
        const side=(s.ball.x-500)/415;
        const pan=stereo(audio.destination,.34*side);
        source.buffer=terraces.tape;
        source.playbackRate.value=shot?.84:frame?.82:.91;
        gain.gain.value=0;source.connect(gain);gain.connect(pan||audio.destination);
        source.onended=()=>{
          source.disconnect();gain.disconnect();pan?.disconnect();
          if(a.rise?.source===source)a.rise=null;
        };
        const start=frame?9.31+.23*Math.random():10.94+.71*Math.random();
        source.start(now+.055,start,2.1);
        a.rise={source,gain,at:now,swell:frame};
      }
      const env=a.rise.gain.gain;
      env.cancelScheduledValues?.(now);
      // Let the impact reach the goal microphone before the short gasp.
      const level=shot?.063:frame?(.114+.076*impact)*(a.rise.swell?.68:1):.128;
      env.setTargetAtTime(level*(s.kid?.88:1),now+(frame?.104:.065),frame?.053:.078);
      env.setTargetAtTime(0,now+(shot?.22:frame?.39:.34),frame?.21:.183);
    }catch{ /* The looping crowd continues without the extra reaction. */ }
  }
  function liveCrowd(rec,s){
    if(noStand||!rec.sound||!audio||audio.state!=='running'||s.drill||s.phase==='half'||s.phase==='end'){
      quietStand();return;
    }
    try{
      const now=audio.currentTime;
      if(!stands||terraces&&!stands.natural)stands=openStand(now,stands);
      const a=stands;
      fieldSounds(rec,s,a,now);
      if(now<a.next&&!s.events.length)return;
      a.next=now+.12;
      if(now>=a.until)a.peak=0;
      // A parry, post and goal can all happen on a single animation frame.
      // Let only the largest reaction through, without stacking voices.
      let cue,impact;
      for(const evt of s.events){
        let level=reactions[evt==='goal'&&s.scorer?'against':evt];
        if(!level)continue;
        if(evt==='bar'||evt==='post'){
          impact??=frameForce(s);
          level*=.73+.27*impact;
        }
        if(s.kid)level*=.92;
        const stop=evt==='save'||evt==='parry';
        if(stop||evt==='shot')level+=.021*unitRange(((s.lastShotKmh||60)-60)/48);
        if(level>=a.peak){a.peak=level;a.until=now+(evt==='goal' ? .86:stop ? .49:.34);cue=evt}
      }
      if(s.phase==='goal'||cue==='goal')quietRise(a,now);
      else if(cue)crowdRise(a,s,cue,now,impact);
      const distance=(s.possession?s.ball.x-85:915-s.ball.x)+.55*Math.abs(s.ball.y-344);
      const threat=s.phase==='play'?unitRange(1-distance/280):0;
      // A line-breaking pass into the box lifts the same bed as the
      // attack. Backward passes and harmless circulation let it settle.
      const vx=s.flight?.vx??s.owner?.vx??0;
      const rush=unitRange((s.possession?-vx:vx)/(13*pitchUnit(s)));
      const target=Math.max(a.peak,.052+(.066+.013*rush)*threat);
      const lean=(s.ball.x-500)/415*(.052+.111*threat);
      if(Math.abs(lean-a.lean)>.022){
        a.pan?.pan.setTargetAtTime?.(lean,now,.31);a.lean=lean;
      }
      if(Math.abs(target-(a.target||0))<.002)return;
      const rise=target>a.target;
      a.target=target;
      const opening=cue==='goal'||cue==='post'||cue==='bar';
      a.gain.gain.setTargetAtTime(target,now,rise?(opening?.15:a.peak?.085:.24):.47);
      a.source.playbackRate.setTargetAtTime(a.natural?.99+target*.16:.96+target*.54,now,.42);
    }catch{
      // An optional audio layer must never stop the match or retry per frame.
      noStand=true;quietStand();
    }
  }
  // Each short effect owns its partials and one fade. Keep at most four
  // active effects, including delayed notes, separate from the whistle
  // and crowd. Stop them even in drills where no stand is playing.
  const activeEffects=new Set();
  function releaseEffect(voice){
    activeEffects.delete(voice);
    const now=audio.currentTime;
    voice.bus.gain.setTargetAtTime(0,now,.003);
    if(!voice.parts.size){voice.bus.disconnect();voice.pan?.disconnect()}
    for(const source of voice.parts){
      try{source.stop(now+.016)}catch{source.disconnect()}
    }
  }
  function stopEffects(){
    for(const voice of activeEffects)releaseEffect(voice);
  }
  function contactPoint(s,kind){
    const b=s.ball;
    if(kind==='shot'||kind==='pass'){
      const p=s.flight?.from,a=p?.strike;
      if(a?.ox!=null&&a.oy!=null){
        const m=pitchUnit(s);
        return {x:a.ox+(a.x||0)*m,y:a.oy+(a.y||0)*m};
      }
      return p||b;
    }
    if(kind==='save'||kind==='receive'||kind==='tap')return s.owner?.contact||s.owner||b;
    if(kind==='parry'||kind==='block'||kind==='deflect')return s.lastTouch||b;
    if(kind==='tackle'||kind==='grass')return s.user||b;
    return b;
  }
  function openEffect(s,kind,now){
    const group=kind==='bar'||kind==='post'?'frame':
      kind==='save'||kind==='block'||kind==='parry'||kind==='deflect'?'stop':kind;
    for(const v of activeEffects){
      if(v.until<=now)activeEffects.delete(v);
      // A frame may contain several physics substeps at the same
      // contact. Keep the first attack and leave room for the rebound.
      else if(s?.events?.length&&v.group===group&&now-v.at<.056)return;
    }
    if(activeEffects.size===4)releaseEffect(activeEffects.values().next().value);
    const bus=audio.createGain();
    let out=stands?.effects||audio.destination,pan,air=1,level=1;
    if(s?.ball){
      const point=contactPoint(s,kind);
      const near=unitRange(.5+((point.y??344)-344)/550);
      // The far touchline is quieter and loses more of the boot's
      // high frequencies. Keep both speakers audible at the posts.
      level=.68+.43*near;air=.68+.52*near;
      if(group==='frame'||kind==='mesh'){
        // A second perspective within the width of the goal mouth.
        const side=unitRange(.5+((point.y??344)-344)/(s.eleven?7.32*pitchUnit(s):148));
        level*=.92+.16*side;air*=.89+.22*side;
      }
      if(s.kid&&(kind==='shot'||group==='frame'||kind==='mesh')){level*=.86;air*=.82}
      pan=stereo(out,Math.max(-.52,Math.min(.52,((point.x??500)-500)*(.00097+.00043*near))));
      if(pan)out=pan;
    }
    // Impacts found in the same physics frame can have coincident
    // transients. Share headroom across the whole cluster, not just
    // the last contact. Solitary kicks keep their full dynamics.
    let voices=1;
    for(const v of activeEffects)if(now-v.at<.016)voices++;
    const trim=1/Math.sqrt(voices);
    if(voices>1)for(const v of activeEffects)if(now-v.at<.016){
      if(v.at===now)v.bus.gain.value=v.level*trim;
      else v.bus.gain.setTargetAtTime(v.level*trim,now,.001);
    }
    level/=1+.09*(activeEffects.size+1-voices);
    bus.gain.value=level*trim;
    bus.connect(out);
    const voice={group,at:now,until:now,parts:new Set(),bus,pan,air,level};
    activeEffects.add(voice);
    return voice;
  }
  // Render the short impacts into one mono buffer. Each burst is in
  // milliseconds (start, decay, level), each resonance in Hz, ms, level.
  // The live player adds the low shell note, air loss and field position.
  let materials;
  // Isolate the two long sample loops from clip setup. Their only
  // state is the current material, even while building the first bank.
  function resonance(a,i,x,c,d){
    let y=0;
    for(;i<a.length;i++){
      a[i]+=x;
      const z=c*x-d*y;
      y=x;x=z;
    }
  }
  function normalizeClip(a){
    let peak=.001;
    for(let i=0;i<a.length;i++)peak=Math.max(peak,Math.abs(a[i]));
    const gain=.92/peak;
    for(let i=0;i<a.length;i++)a[i]*=gain;
  }
  function impactBank(){
    if(materials)return materials;
    const rate=22050,clips={};
    let seed=173,offset=0;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const samples=ms=>Math.round(ms*rate/1000);
    const buffer=audio.createBuffer(1,Math.round(rate*3.9),rate),data=buffer.getChannelData(0);
    function burst(a,i,g,k){
      for(;i<a.length&&g>.001;i++,g*=k)a[i]+=g*(2*random()-1);
    }
    function sweep(a,i,hz,to,k,gain){
      const step=2*Math.PI/rate;
      let phase=0;
      for(;i<a.length&&gain>.001;i++,gain*=k){
        phase+=step*hz;hz=to+(hz-to)*k;
        a[i]+=gain*Math.sin(phase);
      }
    }
    function echo(a,d,g){
      for(let i=Math.min(a.length,d+samples(47))-1;i>=d;i--)a[i]+=g*a[i-d];
    }
    function make(name,ms,bursts,rings=[],cords=[]){
      const n=samples(ms),a=data.subarray(offset,offset+n);
      for(const [start,decay,amp] of bursts){
        burst(a,samples(start),amp,Math.exp(-1000/(rate*decay)));
      }
      for(const [hz,decay,amp,start=0] of rings){
        const k=Math.exp(-1000/(rate*decay)),w=2*Math.PI*hz/rate;
        resonance(a,samples(start),amp*Math.sin(w),2*k*Math.cos(w),k*k);
      }
      // Each row of cords tightens then falls in pitch as the ball
      // comes to rest. These short sweeps cost no live oscillators.
      for(const [delay,from,to,decay,amp] of cords){
        sweep(a,samples(delay),from,to,Math.exp(-1000/(rate*decay)),amp);
      }
      // Diffuse early returns from the turf and hoardings, before
      // the much later shared reflection from the opposite stand.
      for(const [t,g] of [[17,.139],[28,-.106],[39,.087],[49,.058],[78,-.041]]){
        echo(a,samples(t),g);
      }
      normalizeClip(a);
      clips[name]={at:offset/rate,time:n/rate};
      offset+=n+32;
    }
    // Boot leather, cushioned touch, forehead, gloves and the goal frame.
    make('boot',150,[[0,2,.7],[1.6,8,1],[7,12,.34],[27,16,.24],[52,13,.13]],
      [[278,25,.57],[509,18,.46],[1184,9,.35],[2043,5,.18]]);
    make('instep',165,[[0,3,.85],[1,5,1.3],[4,8,.76],[19,11,.26],[37,16,.22],[63,13,.13]],
      [[334,22,.62],[611,14,.43],[1370,12,.38],[2850,5,.23]]);
    make('trap',130,[[0,10,.43],[4,15,.56],[30,18,.26],[51,8,.12]],
      [[267,18,.56],[431,12,.35],[817,9,.28]]);
    make('head',115,[[0,6,.8],[2,13,.56]],[[227,17,.82],[375,13,.44],[721,9,.27]]);
    make('glove',180,[[0,9,.8],[4,17,.43],[33,11,.8],[59,18,.37],[76,11,.17]],
      [[250,16,.62],[455,11,.47],[822,7,.36]]);
    make('punch',160,[[0,3,.93],[1,8,1.1],[12,6,.76],[26,9,.88],[51,12,.36]],
      [[303,14,.4],[655,9,.39],[1300,8,.35],[2464,6,.26]]);
    // Short, bright modes of the upright. The closely spaced upper
    // pair beats briefly as the vibration reaches the post socket.
    make('metal',420,[[0,3,1.4],[3,12,.56],[17,7,.21],[38,5,.23]],
      [[292,35,.43],[473,58,.3],[712,46,.25],[1095,65,.23],
       [1481,93,.25],[1498,87,.14,1.6],[1848,61,.14,2.8],[2221,51,.18],[2731,30,.23],
       [3640,16,.17],[812,55,.17,19],[1481,49,.086,61]]);
    // A succession of contacts in the grass or along a net panel.
    const ticks=(count,length,decay,spring=false)=>Array.from({length:count},(_,i)=>{
      const f=(i+random())/count;
      const time=spring?f*(.52+.48*f):f*f;
      return [time*length,decay*(.45+random()),(.18+.82*random())*(1-.75*f)];
    });
    make('turf',180,[[1,36,.23],...ticks(19,135,3)],[[176,22,.27],[311,18,.17]]);
    // Tension spreads across the cords. A slack snap at the far edge
    // returns as shorter, quieter clicks at irregular spacings.
    make('net',480,[[0,3,.53],[2,10,.53],[11,5,.34],[19,5,.34],[30,4,.36],[44,6,.38],
      [56,7,.38],[76,3,.54],[94,4,.33],[111,4,.41],[130,7,.29],[164,5,.19],[188,3,.17],
      [215,3,.12],[253,4,.095],...ticks(62,353,3,true)],
      [[152,26,.56],[258,20,.31,4],[941,12,.15,32],[367,21,.22,66],[218,39,.19,83],
       [618,13,.18,74],[1304,7,.14,91],[411,18,.16,112],[1090,7,.11,145]],
      [[6,329,238,24,.29],[17,542,426,17,.21],[55,682,473,13,.17],[84,419,309,18,.21]]);
    // The longer top rail rings lower. A wave travelling to the joints
    // sets the net hooks rattling after the shell has sprung away.
    make('bar',630,[[0,3,1.1],[3,11,.53],[18,5,.21],[39,5,.5],[63,5,.32],
      [86,4,.19],[95,2,.15],[126,3,.18],[173,6,.095],[249,3,.062]],
      [[172,42,.4],[307,112,.24],[318,92,.16,2.1],[496,67,.31],[731,93,.35],
       [956,44,.24],[1213,51,.19],[1591,46,.18],[2097,32,.21],[2968,11,.19],
       [307,83,.105,48],[584,75,.15,78],[1617,36,.16,37],[1934,57,.12,39],
       [1166,44,.095,92],[855,39,.06,153]]);
    // Leave the final 1.2 seconds of the same buffer for training cues.
    for(let i=offset;i<data.length;i++)data[i]=random()*2-1;
    return materials={buffer,clips};
  }
  function ping(rec,what,s){
    if(!rec.sound||!audio||audio.state!=='running')return;
    // The queued kick itself is the first touch of a one-touch pass.
    if(what==='receive'&&(s?.flight?.kind==='pass'||s?.flight?.kind==='shot'))return;
    if(Object.hasOwn(whistles,what)){whistle(rec,whistles[what]);return}
    if(s&&!s.drill&&(what==='goal'||what==='against')){
      // XI has a separate mesh impulse, often several frames after the
      // goal. The compact pitch instead has an immediate damped rebound.
      if(!s.eleven||!s.net)ping(rec,'mesh',s);
      const late=s.half===2&&s.clock>=s.seconds*2;
      applause(rec,(what==='goal'?.22:.105)*(s.kid?.9:1),true,late?s.score:null);
      return;
    }
    const now=audio.currentTime;
    let voice;
    try{
      voice=openEffect(s,what,now);
      if(voice)playEffect(what,s,voice);
    }catch{
      // An interrupted audio device must not stop a match frame.
      if(voice)releaseEffect(voice);
    }
  }
  function playEffect(what,s,voice){
    const now=voice.at;
    function sound(source,level,delay,length,attack=.006,part=source,sampled=false){
      const env=audio.createGain(),start=now+delay;
      env.gain.setValueAtTime(.0001,start);
      env.gain.linearRampToValueAtTime(level,start+attack);
      if(sampled)env.gain.setValueAtTime(level,start+length-.008);
      env.gain.exponentialRampToValueAtTime(.0001,start+length);
      source.connect(env);env.connect(voice.bus);
      voice.until=Math.max(voice.until,start+length);
      voice.parts.add(part);
      part.onended=()=>{
        if(part!==source)part.disconnect();
        source.disconnect();env.disconnect();
        voice.parts.delete(part);
        if(!voice.parts.size){
          voice.bus.disconnect();voice.pan?.disconnect();
          activeEffects.delete(voice);
        }
      };
      return start;
    }
    function pitch(from,to,level,length,delay=0,attack=.006){
      const osc=audio.createOscillator();
      const start=sound(osc,level,delay,length,attack);
      osc.frequency.setValueAtTime(from,start);
      if(s&&from>1.35*to)
        osc.frequency.exponentialRampToValueAtTime(.36*from+.64*to,start+length*.13);
      osc.frequency.exponentialRampToValueAtTime(to,start+length*.6);
      osc.start(start);osc.stop(start+length);
    }
    function rustle(hz,level,length,attack=.004){
      const src=audio.createBufferSource(),eq=audio.createBiquadFilter();
      src.buffer=impactBank().buffer;eq.type='bandpass';eq.frequency.value=hz*voice.air;eq.Q.value=.82;
      src.connect(eq);
      const start=sound(eq,level,0,length,attack,src);
      src.start(start,src.buffer.duration-1.2+Math.random()*(1.2-length));src.stop(start+length);
    }
    function contact(name,hz,level,delay=0,rate=1){
      const bank=impactBank(),clip=bank.clips[name];
      const src=audio.createBufferSource(),eq=audio.createBiquadFilter();
      src.buffer=bank.buffer;
      const variation=name==='bar'||name==='metal'?.007:.038;
      const speed=src.playbackRate?rate*(1+variation*(2*Math.random()-1)):1;
      if(src.playbackRate)src.playbackRate.value=speed;
      eq.type='lowpass';eq.frequency.value=hz*voice.air;eq.Q.value=.2;
      src.connect(eq);
      const time=clip.time/speed;
      const start=sound(eq,level,delay,time,name==='net'?.002:.0008,src,true);
      src.start(start,clip.at);src.stop(start+time);
    }
    if(s){
      // Low shell resonance, a filtered burst at the point of contact,
      // and a short second partial only on firmer strikes.
      const tint=.965+.07*Math.random();
      const speed=unitRange(((s.lastShotKmh||82)-44)/66);
      if(what==='save'||what==='parry'||what==='block'){
        const caught=what==='save',punch=what==='parry';
        const force=.69+.35*speed;
        // A catch absorbs the shell's ring. The second attack of a
        // clearance sits just behind the impact on the gloves.
        pitch((caught?108:punch?169:142)*tint,caught?86:117,(caught?.128:punch?.112:.16)*force,caught?.114:.14,0,.002);
        contact(caught?'glove':punch?'punch':'boot',caught?2200:punch?5680:2870,(caught?.32:.4)*force);
        if(punch)pitch(412*tint,301,.052*force,.072,.023,.002);
        return;
      }
      if(what==='deflect'){
        const high=s.ball.z>pitchUnit(s)*1.06;
        pitch((high?116:143)*tint,98,.098,.125,0,.003);
        contact(high?'head':'trap',high?1310:2240,.198);return;
      }
      if(what==='tackle'){
        contact('turf',3850,.18,0,.71);contact('turf',1720,.092,.076,.94);return;
      }
      if(what==='grass'){contact('turf',2940,.05+.043*unitRange(s.user?.speed||0));return}
      if(what==='bounce'){
        const hard=unitRange(Math.abs(s.flight?.vz||0)/(3.8*pitchUnit(s)));
        pitch(112*tint,92,.026+.064*hard,.114,0,.002);
        contact('turf',1350,.065+.075*hard,0,1.28);return;
      }
      if(what==='mesh'){
        const {panel,force}=netImpact(s);
        const rate=(panel===0?.91:panel===1?1.15:1.05)*(.95+.09*force);
        contact('net',2770+1480*force,.302*(.37+.63*force),s.eleven?0:.033,rate);return;
      }
      if(what==='bar'||what==='post'){
        const high=what==='post',impact=frameForce(s),force=.33+.67*impact;
        pitch((high?181:145)*tint,high?111:94,(high?.094:.088)*force,high?.111:.164,0,.0015);
        pitch(high?678:304,high?673:299,(high?.021:.023)*force,high?.44:.63,.002,.002);
        contact(high?'metal':'bar',(high?3950:3120)+2380*impact,(high?.318:.385)*force);
        return;
      }
      if(what==='receive'||what==='tap'){
        const c=s.ballControl,tap=what==='tap';
        const absorbed=Math.hypot(c?.tx||0,c?.ty||0,c?.tz||0)/pitchUnit(s);
        const force=tap?.12+.095*unitRange(s.owner?.speed||0):.27+.13*unitRange(absorbed/2.6);
        pitch((tap?144:124)*tint,96,.21*force,tap?.081:.121,0,.003);
        contact('trap',(tap?2290:1620)*tint,.37*force,0,tap?1.28:1);
        return;
      }
      if(what==='pass'||what==='shot'){
        const f=s.flight,a=f?.from?.strike,shot=what==='shot';
        if(f?.restart==='throwIn'){contact('turf',1280,.125,0,.78);return}
        const pace=Math.hypot(f?.vx||0,f?.vy||0,f?.vz||0)/pitchUnit(s);
        const effort=unitRange(a?.power??.62);
        const hard=shot?unitRange(((s.lastShotKmh||pace*3.6||90)-40)/69):unitRange(((pace||16)-6)/16);
        const force=shot?.53+.39*hard+.08*effort:.35+.31*hard+.16*effort;
        if(a?.height>1.22){
          pitch(123*tint,97,.164*force,.133,0,.004);
          contact('head',1340*tint,.31*force);
          return;
        }
        const chip=f?.loft||a?.kind==='loft',through=f?.through||a?.kind==='through';
        const volley=!chip&&a?.height>.33;
        const snap=volley?5790:chip?2140:through?4520:shot?4910:2760;
        const shell=volley?178:chip?117:through?152:shot?148:134;
        pitch((shell+21*hard)*tint,chip?93:shot?114:108,.19*force,chip?.178:shot?.221:.16,0,chip?.004:.002);
        contact(shot||through||volley?'instep':'boot',snap*tint,(volley?.485:.422)*force,0,chip?.87:1);
        if(shot||through||volley)
          pitch((through?387:volley?436:338)*tint,278,.056*force,.083,.003,.001);
        return;
      }
    }
    if(['pass','shot','receive','against','block','cut','tackle','save'].includes(what)){
      const hard=what==='shot'||what==='against',soft=what==='receive';
      pitch(hard?210:175,68,hard ? .24:soft ? .08:.16,hard ? .19:.13);
      rustle(hard?1450:900,soft ? .12:.26,hard ? .095:.07);
      return;
    }
    if(what==='post'){
      pitch(865,835,.102,.43);pitch(1543,1520,.037,.3);rustle(2420,.16,.05);
      return;
    }
    if(what==='goal'||what==='won')rustle(1200,.17,1.2,.22);
    const motif={goal:[523,659,784,1047],won:[523,784,1047],on:[660,880],practice:[523,659]}[what]||[300,229];
    motif.forEach((freq,i)=>pitch(freq,freq,.085,.24,i*.09));
  }
  function enableAudio(inMatch=false){
    try{
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)return false;
      audio=audio||new Audio();
      if(audio.state==='suspended')audio.resume().catch(()=>{});
      if(inMatch){
        noStand=false;prepareWhistle();loadTerraces();
        // Warm the boot and glove sounds while the local recording
        // loads. Only synthesize applause when that recording is absent.
        if(loadingTerraces)impactBank();
        else if(!terraces)prepareCrowd();
      }
      return true;
    }catch{return false}
  }
  function menu(course){
    const kid=window.practice.isKid(course),a=active,rec=a?.rec||B.read(kid);
    const base='#play/'+course+'/';
    const total=B.stars(rec.keeper)+rec.scores.reduce((n,r)=>n+B.stars(r),0);
    const day=window.practice.today();
    return '<div class="play-menu"><div class="row sides"><h2>'+(kid?'れんしゅう':'トレーニング')+'</h2>'+button('close',icon('close'),'close-drawer','とじる')+'</div>'+
      '<div class="collection">'+icon('star',19,true)+'<b>'+total+'</b><span>/ 30</span><progress value="'+total+'" max="30" aria-label="スター"></progress></div>'+
      '<a class="match-menu-link" href="#match/'+course+'">'+icon('football',21)+(kid?'11たい11の しあい':'11対11の試合')+icon('arrow',17)+'</a>'+
      '<a class="mix-link '+(a?.solo==null?'on':'')+'" href="'+base+'mix">'+icon('mix',18)+(kid?'おまかせ 5ほん':'おまかせ 5本')+'</a>'+
      '<ol class="drill-list">'+B.drills.map((d,i)=>{
        const r=rec.scores[i],due=!!r.miss||r.due>0&&r.due<=day;
        return '<li><a class="'+(!a?.keeper&&a?.type===i?'now':'')+'" href="'+base+(i+1)+'"'+(!a?.keeper&&a?.type===i?' aria-current="true"':'')+'><b>'+fmt(i+1)+'</b><span>'+d.title[+kid]+'</span>'+
          (due?'<span class="training-due" aria-label="'+(kid?'もういちど':'復習')+'">'+icon('redo',13)+'</span>':'')+starRow(B.stars(r))+'</a></li>';
      }).join('')+'</ol><a href="'+base+'9/keeper" class="goalie-link '+(a?.keeper?'now':'')+'">'+icon('shield',18)+window.Goalkeeping.title[+kid]+starRow(B.stars(rec.keeper))+'</a><p class="streak">'+(kid?'れんぞく きろく':'最高連続クリア')+'<b>'+rec.best+'</b></p></div>';
  }
  function guide(info,kid,{title,goal,lines,diagram='',note,keys,pad}){
    info.innerHTML='<div class="row sides"><h2 id="info-title">'+title+'</h2>'+
      '<button type="button" data-act="close" class="ctl" aria-label="とじる">'+icon('close')+'</button></div>'+
      '<p><strong>'+goal+'</strong></p>'+diagram+
      lines.map(([i,l])=>'<p class="game-how">'+icon(i)+'<span>'+l+'</span></p>').join('')+
      '<p class="rule-note">'+note+'</p>'+
      '<details class="hint"><summary>キーボード・ゲームパッド'+icon('down',17)+'</summary>'+
      '<p>'+keys+(kid?'　P で とめる。':'　P で一時停止。')+'</p><p>'+pad+'</p></details>'+
      '<button type="button" class="primary" data-act="close">'+icon('back',17)+(kid?'もどる':'戻る')+'</button>';
    info.showModal();
    info.scrollTop=0;
  }
  function start(main,course,slot,updateMenu,notify,speak,action,note,replay){
    const kid=window.practice.isKid(course),k=+kid;
    const text=(a,b)=>kid?b:a;
    const solo=Number.isInteger(+slot)&&+slot>0&&+slot<=9?+slot-1:null;
    const rec=B.read(kid),history=[],results=[],details=[],abort=new AbortController(),keys=new Set();
    const gamesLink='<a href="#games/'+course+'">'+icon('back',17)+text('ゲーム一覧','ゲームいちらん')+'</a>';
    const previous=action==='resume'?Journey.resume(kid):null;
    const resume=previous?.course===course&&previous.solo===solo?previous:null;
    if(resume){history.push(...resume.history);results.push(...resume.results);details.push(...resume.details)}
    const keeperSet=solo===8&&(action==='keeper'||(resume||replay)?.teamCode?.startsWith('g'));
    const scoreRow=()=>s.keeperMode?rec.keeper:rec.scores[s.type];
    const on=(el,type,fn,opts={})=>el.addEventListener(type,fn,{...opts,signal:abort.signal});
    let s,raf,last=0,drawn=-1,doneAt=null,reported=false,drag=null,controls;
    const pref=B.key(kid)+':pace',pad=window.PlayPad(),fingers=new Map();
    let savedKickoff=false,live=!kid,paused=false,padMoving=false,padPresent=false,opened=false;
    try{const pace=localStorage.getItem(pref);if(pace)live=pace==='live'}catch{}
    if(replay)live=replay.live;
    const orientation=window.matchMedia('(orientation:landscape) and (max-height:540px) and (min-width:530px)');
    const ctx=active={rec,solo,keeper:keeperSet,type:0,dispose(){
      stopEffects();
      document.body.classList.remove('match-focus');abort.abort();cancelAnimationFrame(raf);active=null;
    }};
    const info=$('#info'),drawer=$('#drawer'),settings=$('#pad-dialog');
    main.innerHTML='<div class="game-shell">'+
      '<div class="game-meta"><div class="game-progress"><div class="rounds"></div>'+button('pace','','pace')+button('demo',icon('resume',14)+text('お手本','おてほん'),'show-demo')+'</div><div class="game-tools">'+
        button('sound','','game-tool')+button('restart',icon('redo',19),'game-tool',text('配置をリセット','やりなおす'))+
        button('help',icon('help',20),'game-tool',text('操作方法','あそびかた'))+
        button('pause',icon('pause',18),'game-tool',text('一時停止','とめる'))+
        button('expand','','game-tool')+'</div></div>'+
      '<div class="game-head"><h1></h1><span class="game-badge"></span></div>'+
      '<div class="mission"><span></span>'+(kid?button('listen',icon('sound',17),'say','きく'):'')+'</div>'+
      '<div class="game-card"><div class="ground">'+
        '<canvas width="1500" height="960" tabindex="0" role="application"></canvas>'+
        button('roster','','active-kit')+'<span class="press-cue" hidden></span>'+
        '<div class="clock" hidden></div><div class="banner" hidden></div></div>'+
      '<div class="match-pad"><div class="stick" aria-hidden="true"><div class="knob">'+icon('move',25)+'</div></div>'+
      '<div class="touch-hint"></div><div class="actions">'+
        button('through','','through-btn')+button('shoot','','shoot-btn')+
        button('pass','','pass-btn')+button('dash',icon('dash',20)+'<span>ダッシュ</span>','dash-btn')+'</div></div>'+
      '<div class="pause-layer" hidden><div class="pause-panel">'+button('pause',icon('resume',22)+text('再開','つづける'),'resume-btn')+
      button('demo',icon('resume',16)+text('お手本','おてほん'))+button('restart',icon('redo',16)+text('やり直す','やりなおす'))+
      button('help',icon('controller',17)+text('操作方法','あそびかた'))+
      gamesLink+'<button type="button" data-pad-settings>'+icon('controller',17)+text('コントローラー設定','コントローラーの せってい')+'</button>'+
      window.Broadcast.options(kid)+'</div></div>'+
      '<div class="outcome" aria-live="polite" hidden></div></div>'+
      '<div class="game-lower">'+gamesLink+button('help','')+'</div></div>';
    const canvas=main.querySelector('canvas'),stick=$('.stick'),knob=$('.knob'),out=$('.outcome');
    const shell=$('.game-shell'),buttons=$('.actions'),hint=$('.touch-hint');
    const setLiveTouch=window.bindPlayTouches(shell,abort.signal);
    const render=window.makeArena(canvas,kid);
    window.Broadcast.bind(shell,kid,abort.signal);
    const soundBtn=main.querySelector('[data-game=sound]');
    function soundUI(){
      soundBtn.innerHTML=icon(rec.sound?'sound':'mute',18);
      soundBtn.title=rec.sound?text('効果音を消す','おとを けす'):text('効果音を出す','おとを だす');
      soundBtn.setAttribute('aria-label',soundBtn.title);soundBtn.setAttribute('aria-pressed',String(rec.sound));
    }
    function unlock(){
      if(!rec.sound)return;
      if(!enableAudio()){rec.sound=false;soundUI();notify(text('この端末では効果音が使えません','おとが でないよ'))}
    }
    soundUI();
    on(window,'storage',event=>{
      if(event.key!==B.key(kid))return;
      Object.assign(rec,B.read(kid));
      soundUI();updateRounds();updateMenu();
    });
    function updateRounds(){
      const round=history.length;
      $('.rounds').innerHTML='<span class="kicker">'+text(solo===null?'MIX':'PLAY',solo===null?'おまかせ':'れんしゅう')+'</span>'+
        '<b>'+round+' <span>/ 5</span></b><div class="round-track">'+Array.from({length:5},(_,i)=>'<i class="'+(i<results.length?(results[i]?'hit':'miss'):i===round-1?'here':'')+'"></i>').join('')+'</div>';
      $('.game-badge').innerHTML=starRow(B.stars(scoreRow()));
    }
    const tool=name=>shell.querySelector('[data-game="'+name+'"]');
    function paceUI(){
      const el=tool('pace');
      el.classList.toggle('live',live);
      el.textContent=live?'ライブ':'じっくり';
      el.title=live?text('じっくりに切替','とまって かんがえる'):text('ライブに切替','ライブに する');
      el.setAttribute('aria-pressed',String(live));
    }
    function focusView(on){
      opened=on;
      document.body.classList.toggle('match-focus',on);
      if(window.PadUI)return;
      const btn=tool('expand');
      btn.title=on?text('元の画面へ','もどる'):text('画面を広げる','おおきくする');
      btn.setAttribute('aria-label',btn.title);
      btn.setAttribute('aria-pressed',String(on));
      btn.innerHTML=icon(on?'shrink':'expand',18);
    }
    function pause(value){
      paused=value&&!s.end;
      if(paused)stopEffects();
      setLiveTouch(!paused&&!s.end);
      release();last=0;
      $('.pause-layer').hidden=!paused;
      const el=tool('pause');
      el.title=paused?text('再開','つづける'):text('一時停止','とめる');
      el.setAttribute('aria-label',el.title);
      el.innerHTML=icon(paused?'resume':'pause',18);
    }
    function displayMember(){
      const p=s.user.member,b=tool('roster');
      b.innerHTML='<b>'+p.num+'</b><span>'+p.pos+'</span><strong>'+text(p.name,p.kana)+'</strong>'+icon('arrow',13);
      b.setAttribute('aria-label',text('選手を選ぶ　','せんしゅを えらぶ　')+p.pos+' '+window.Squad.tag(p,kid));
      b.classList.toggle('keeper',!!s.user.gk);
    }
    function actions(){
      displayMember();
      if(s.keeperMode){
        buttons.dataset.mode='keeper';
        tool('dash').hidden=tool('through').hidden=true;
        const up=tool('shoot'),down=tool('pass');
        up.hidden=!s.started;down.hidden=false;
        up.innerHTML='<span>▲ '+text('上','うえ')+'</span>';
        down.innerHTML=s.started?'<span>▼ '+text('下','した')+'</span>':icon('resume',17)+text('開始','スタート');
        down.classList.toggle('kick-start',!s.started);
        canvas.setAttribute('aria-label',text('Xで開始。シュートが来たら上か下を入力。','タップで スタート。うえか したを おそう！'));
        showHint();return;
      }
      tool('dash').hidden=false;tool('pass').classList.remove('kick-start');
      const come=s.type===7&&s.owner!==s.user&&!s.flight;
      const defense=s.type===8;
      const mode=defense?'defend':come?'call':s.type===0?'finish':'attack';
      buttons.dataset.mode=mode;
      const a=tool('pass'),b=tool('shoot'),c=tool('through');
      a.hidden=s.type===0;
      b.hidden=come;
      c.hidden=come||defense||s.type===0;
      a.innerHTML=icon(defense?'shield':'pass',19)+'<span>'+(come?text('呼ぶ','よぶ'):defense?text('プレス','よせる'):'パス')+'</span>';
      b.innerHTML=icon(defense?'shield':'shoot',20)+'<span>'+(defense?text('対応','ふさぐ'):'シュート')+'</span>';
      c.innerHTML=icon('through',20)+'<span>スルー</span>';
      showHint();
      const keys=defense?'Xでプレス、Zで対応。':come?'Xでパスを呼ぶ。':(a.hidden?'':'Xでパス、Cでスルーパス、')+'Zでシュート。';
      canvas.setAttribute('aria-label',$('.mission span').textContent+' '+text('矢印キーで移動。'+keys,'いく ところを タップ。'));
    }
    function showHint(){
      const mode=buttons.dataset.mode;
      const hints={
        defend:text('対応で待つ → プレスで奪う','ふさぐ → よせる'),
        keeper:text('Xで開始。蹴ったら↑か↓でセーブ','スタート → うえか した！'),
        call:text('線を見てパスを呼ぶ','せんを みて よぼう'),
        finish:text('上下で狙い、離してシュート','すみを ねらおう'),
        attack:text('スティックで狙い、離してキック','むけて はなそう')
      };
      hint.innerHTML=padPresent?icon('controller',18)+text('パッド接続中','つながったよ！'):hints[mode];
    }
    function release(){
      joystick.clear();drag=null;keys.clear();knob.style.transform='';stick.classList.remove('active');
      controls?.clear();fingers.clear();padMoving=false;pad.reset();
      for(const b of buttons.children)b.classList.remove('pressed','buffered');
    }
    paceUI();focusView(orientation.matches||!!window.PadUI?.expanded());
    window.PadUI?.mount(shell,abort.signal,{
      focusView:on=>focusView(on||orientation.matches),
      resize(){
        render.resize();
        if(paused)render(s,reduce?0:last,0);
        drawn=-1;
      }
    });
    on(orientation,'change',e=>focusView(e.matches||!!window.PadUI?.expanded()));
    function checkpoint(){
      if(!Journey.checkpoint(s,course,solo,history,results,details))notify(text('この端末では続きから再開できません','きろくが のこらないよ'));
    }
    function begin(same=false,restore=false){
      release();
      const recover=restore&&history.length>results.length;
      if(recover)ctx.type=history.at(-1);
      else if(!same){
        if(results.length===5){history.length=0;results.length=0;details.length=0}
        ctx.type=solo??B.pick(rec,kid,window.practice.today(),history);
        history.push(ctx.type);
      }
      const seed=replay?replay.seed:recover?resume.seed:same?s.seed:Math.floor(Math.random()*4294967296);
      const rank=replay?replay.rank:recover?resume.rank:same?s.rank:B.stars(keeperSet?rec.keeper:rec.scores[ctx.type]);
      const savedTeam=replay?.teamCode??(recover?resume.teamCode:same?s.teamCode:undefined);
      s=S.make(ctx.type,seed,kid,rank,live,savedTeam??(keeperSet?'g':undefined));replay=null;
      $('.press-cue').hidden=true;tool('pass').classList.remove('pounce');
      savedKickoff=false;
      reported=false;doneAt=null;drawn=-1;controls=window.FootControls(s);pause(false);tool('pause').disabled=false;
      const d=s.keeperMode?window.Goalkeeping:B.drills[s.type];
      $('.game-head h1').textContent=d.title[k];$('.mission span').textContent=S.pickSide(s)?
        text('遠くからは上下で狙おう。ゴールの丸をタップしてもOK。','あいている ほうの まるを タップ！'):
        s.type===4?text(s.blues[1].num+'番の'+s.blues[1].member.short+'へ展開してゴール。',s.blues[1].num+'ばんに パスして ゴール！'):d.goal[k];
      if(kid){delete $('.mission .say').dataset.hint;$('.mission .say').setAttribute('aria-label','きく')}
      $('.banner').hidden=true;$('.clock').hidden=s.type!==5;
      out.hidden=true;out.innerHTML='';$('.match-pad').hidden=false;
      $('.game-lower button').innerHTML=icon('controller',19)+(s.type===7?text('オフサイドと操作','オフサイドの ず'):text('操作方法','あそびかた'));
      actions();updateRounds();updateMenu();
      if(!opened&&(same||history.length>1))main.scrollIntoView({block:'nearest'});
      if(same||history.length>1)checkpoint();
    }
    function offsideGuide(){
      const diagram=(x,caption)=>'<figure><svg viewBox="0 0 168 116" role="img" aria-label="'+caption+'">'+
        '<rect width="168" height="116" fill="#117952"/><path d="M161 34H142V82H161ZM161 0V116" fill="none" stroke="white" stroke-width="2"/>'+
        '<path d="M96 0V116" stroke="#ffef54" stroke-width="3" stroke-dasharray="6 3"/>'+
        '<g stroke="#fff" stroke-width="2"><circle fill="#ff812b" cx="96" cy="81" r="10"/><circle fill="#ffbf15" cx="146" cy="62" r="9"/>'+
        '<circle fill="#164ddb" cx="22" cy="86" r="10"/><circle fill="#164ddb" cx="'+x+'" cy="42" r="10"/></g>'+
        '<path d="M'+(x-7)+' 15h14l-7 11z" fill="#ffed42"/><circle cx="34" cy="78" r="6" fill="white" stroke="#152747" stroke-width="2"/>'+
        '</svg><figcaption>'+caption+'</figcaption></figure>';
      return '<div class="offside-guide">'+diagram(69,text('○　呼ぶ','○　よぶ'))+diagram(119,text('×　早い','×　はやい'))+'</div>';
    }
    function help(){
      release();
      const keeper=s.keeperMode,defense=s.type===8,call=s.type===7;
      const task=[
        text('GKを片側に引きつけ、反対の隅へシュート。','キーパーを ひきつけて、はんたいの すみに シュート！'),
        text('相手が寄れば味方にパス。パスを警戒したら自分で運んでゴール。','あいてが きたら パス！ こなければ じぶんで すすんで ゴール！'),
        text('味方との間に相手がいない道を見つけてパス。受けた選手でゴール。','あいてが いない みちに パス。もらった こで ゴール！'),
        text('パスを出した選手が前に走ります。その選手に返してゴール。','パスした こが まえに はしるよ。その こに パスを かえして ゴール！'),
        $('.mission span').textContent,
        text('最初のパスで前へ。相手が戻る前に'+s.timeLimit+'秒以内でゴール。','まず まえに パス。あいてが もどる まえに '+s.timeLimit+'びょうで ゴール！'),
        text('2本目のパスを、まだ触っていない3人目に通してゴール。','2かいめの パスは まだ さわっていない こへ。3にんめで ゴール！'),
        text('味方が蹴る瞬間は黄色い線の上か手前に。「呼ぶ」でパスを受けてゴール。','なかまが ける とき、きいろの せんの うえか てまえで「よぶ」！'),
        keeper?text('相手のシュートを読んで、左のゴールを守ろう。','シュートを とめて、ひだりの ゴールを まもろう！'):
          text('相手と左のゴールの間に入り、ボールを奪おう。','あいてと ひだりの ゴールの あいだで ボールを とろう！')
      ][s.type];
      const lines=[];
      if(keeper){
        lines.push(['resume',text('「開始」を押し、相手が蹴るまで待ちます。','「スタート」を おして、けるまで まとう。')],
          ['shield',text('ボールを見て「上」か「下」を押します。ゴールの上下をタップしてもOK。飛ぶのは一度だけ。','ボールを みて「うえ」か「した」を おそう。とべるのは 1かいだけ！')]);
      }else{
        if(call)lines.push(['pass',text('パスが出たら線を越えてOK。受けたら右のゴールを狙います。','パスが でたら せんを こえても OK。もらったら みぎに シュート！')]);
        lines.push(['move',text('左側で指を置いた場所がスティックの中心です。行きたい方向に滑らせます。「ダッシュ」で加速します。','ひだりに ゆびを おいて、いきたい ほうへ すべらせよう。「ダッシュ」で はやく はしろう。')]);
        if(defense){
          lines.push(['shield',text('「対応」を押し続けて進路をふさぎます。先に飛び込むと切り返されます。','「ふさぐ」を おしたまま、あいての まえで まとう。')],
            ['dash',text('相手の足からボールが離れた瞬間に「プレス」に切り替えます。','ボールが あしから はなれたら「よせる」に かえよう！')]);
        }else{
          if(s.type!==0&&!call)lines.push(['pass',text('味方をタップするか、味方に向けて「パス」。「スルー」なら走る先へ出せます。','なかまを タップで パス。「スルー」は はしる さきへ！')]);
          lines.push(['shoot',text('右のゴールで狙う場所をタップ。「シュート」を押しながらスティックを上下に大きく倒すほど隅を狙えます。長押しで強くなります。','みぎの ゴールで ねらう ところを タップ！「シュート」を おしながら スティックを うえか したに おおきく たおすと すみを ねらえるよ。')]);
        }
      }
      lines.push(['resume',text('1セットは5本。「お手本」で同じ配置の動きを見られます。','5ほんで 1セット。「おてほん」で うごきを みてみよう！')]);
      const note=keeper?text('「じっくり」に切り替えると球速が下がります。','「じっくり」に すると ボールが ゆっくりに なるよ。'):
        text('「ライブ」は操作を始めると時間が進みます。押して「じっくり」に替えると、ボールも選手も止まったときに考えられます。','「ライブ」だと あいても うごくよ。「じっくり」に すると とまって かんがえられるよ。');
      let keys=text('矢印か WASD で移動、Shift でダッシュ。','やじるしで うごく。Shift で ダッシュ。');
      const label=window.PlayPad.label;
      let pad=text('左スティックで移動。','ひだりの スティックで うごく。')+label('dash')+' でダッシュ。';
      if(keeper){
        keys=text('X で開始。蹴ったら ↑ か ↓。','X で スタート。けったら ↑ か ↓。');
        pad=label('pass')+text(' で開始。左スティックを上下に倒してセーブ。',' で スタート。ひだりの スティックで うえか したへ！');
      }else if(defense){
        keys+=text('Z 対応、X プレス。','Z ふさぐ、X よせる。');
        pad+=label('matchup')+' または '+label('shoot')+text(' で対応、',' で ふさぐ。')+label('pass')+text(' でプレス。',' で よせる。');
      }else{
        if(call){
          keys+=text('X 呼ぶ、','X よぶ、');
          pad+=label('pass')+text(' で呼ぶ、',' で よぶ、');
        }else if(s.type!==0){
          keys+='X パス、C スルー、';
          pad+=label('pass')+' でパス、'+label('through')+' でスルー、';
        }
        keys+='Z シュート。';
        pad+=label('shoot')+' でシュート。'+label('cancel')+text(' でキックを取り消し。',' で キックを やめる。');
      }
      pad+=label('pause')+text(' で一時停止・再開。',' で とめる・つづける。')+label('restart')+text(' でやり直し。',' で やりなおす。');
      guide(info,kid,{title:$('.game-head h1').textContent,goal:task,lines,note,keys,pad,diagram:call?offsideGuide():''});
    }
    function review(){
      if(!s.review||info.open)return;
      const {goal}=S,defense=s.type===8,kind=s.end.kind;
      const stopped=s.contact?.player===s.gk,post=kind==='post';
      const title=post?'ポスト！':stopped?'セーブ！':defense?text('失点','あいての ゴール！'):'ゴール！';
      const why=post?text('ボールの端がポストに触れました。','ボールが ポストに あたったよ。'):
        stopped?text('黄色い円がキーパーの届く範囲です。','きいろい まるまで キーパーが とどくよ。'):
        text('ボール全体が白線を越えました。','ボールが ぜんぶ しろい せんを こえたよ！');
      const ox=defense?0:705,oy=207,w=295,h=274;
      const x=defense?goal.left:goal.right,netX=defense?x-65:x;
      // Use the captured positions, including the last partial simulation step.
      const path=s.review.path;
      let start=path.length-1;
      while(start>0){
        const p=path[start-1];
        if(p.x<ox||p.x>ox+w||p.y<oy||p.y>oy+h)break;
        start--;
      }
      const frames=path.slice(start),last=frames.length-1;
      const duration=frames[last].t-frames[0].t;
      info.innerHTML='<div class="row sides"><h2 id="info-title">'+title+'</h2>'+button('close',icon('close'),'ctl','とじる')+'</div>'+
        '<div class="goal-review"><canvas class="goal-view" width="885" height="822" role="img" aria-label="'+title+' '+why+'"></canvas>'+
        '<div><p>'+why+'</p><div class="replay-tools"'+(duration>0?'':' hidden')+'>'+
        '<button type="button" class="replay-toggle"></button>'+
        '<input type="range" min="0" max="1000" value="1000" aria-label="'+text('判定までの時間','じかんを もどす')+'"></div></div></div>';
      const cv=info.querySelector('canvas'),c=cv.getContext('2d');
      const slider=info.querySelector('input'),toggle=info.querySelector('.replay-toggle');
      c.setTransform(3,0,0,3,-3*ox,-3*oy);
      function circle(x,y,r,fill){
        c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill();
      }
      function draw(){
        const t=frames[0].t+duration*Number(slider.value)/1000;
        let i=0;
        while(i<last&&frames[i+1].t<=t)i++;
        const a=frames[i],b=frames[Math.min(i+1,last)],k=(t-a.t)/(b.t-a.t||1);
        const lerp=key=>a[key]+k*(b[key]-a[key]);
        const bx=lerp('x'),by=lerp('y'),gx=lerp('gx'),gy=lerp('gy');
        c.fillStyle='#0f7956';c.fillRect(ox,oy,w,h);
        c.fillStyle='#fff1';
        for(let n=0;n<w;n+=108)c.fillRect(ox+n,oy,54,h);
        c.fillStyle='#063f44';c.fillRect(netX,goal.top,65,goal.bottom-goal.top);
        c.beginPath();
        for(let n=0;n<=65;n+=13){c.moveTo(netX+n,goal.top);c.lineTo(netX+n,goal.bottom)}
        for(let n=0;n<=16;n++){const y=goal.top+n*(goal.bottom-goal.top)/16;c.moveTo(netX,y);c.lineTo(netX+65,y)}
        c.strokeStyle='#b6edff61';c.lineWidth=1;c.stroke();
        c.strokeStyle='#d9f8ff';c.lineWidth=2;c.strokeRect(netX,goal.top,65,goal.bottom-goal.top);
        c.fillStyle='white';c.fillRect(x-goal.halfLine,oy,goal.halfLine*2,h);
        for(const y of [goal.top,goal.bottom]){
          circle(x,y,goal.post,'#092544');circle(x,y,goal.post-1.2,'#fff');
        }
        c.beginPath();c.moveTo(frames[0].x,frames[0].y);
        for(let n=1;n<=i;n++)c.lineTo(frames[n].x,frames[n].y);
        c.lineTo(bx,by);c.lineWidth=3;c.strokeStyle='#fff';c.setLineDash([6,5]);c.stroke();c.setLineDash([]);
        circle(gx,gy,s.gk.reach,'#ffe34a');circle(gx,gy,s.gk.reach-2.5,'#b07418');
        circle(gx,gy,15.5,'#ffe34a');
        c.fillStyle='#102746';c.font='bold 14px Arial,sans-serif';c.textAlign='center';c.textBaseline='middle';
        c.fillText('GK',gx,gy+1);
        window.drawMatchBall(c,bx,by,s.ball.angle+(bx-s.ball.x)/s.radius,s.radius);
      }
      let rafId=0;
      function stop(){
        cancelAnimationFrame(rafId);rafId=0;
        toggle.innerHTML=icon('resume',16)+'スロー';
      }
      toggle.onclick=()=>{
        if(rafId){stop();return}
        if(slider.valueAsNumber===1000)slider.value=0;
        const ms=Math.max(950,duration*5000),from=performance.now()-ms*slider.valueAsNumber/1000;
        toggle.innerHTML=icon('pause',16)+text('停止','とめる');
        function play(now){
          if(!info.open||!cv.isConnected||abort.signal.aborted){stop();return}
          slider.value=(now-from)*1000/ms;draw();
          if(slider.valueAsNumber<1000)rafId=requestAnimationFrame(play);
          else stop();
        }
        rafId=requestAnimationFrame(play);
      };
      slider.oninput=()=>{stop();draw()};
      info.addEventListener('close',stop,{once:true});
      stop();draw();info.showModal();
    }
    function showDemo(){
      if(info.open)return;
      release();
      if(s.started&&!s.end)pause(true);
      window.DrillDemo.open({state:s,dialog:info,onTry(){
        if(s.end){results.pop();details.pop()}
        begin(true);
        canvas.focus({preventScroll:true});
      }});
    }
    function recap(){
      if(!s.end||results.length!==5||info.open)return;
      const total=results.filter(Boolean).length,miss=history.find((type,i)=>!results[i]);
      const title=total===5?text('全クリア！','ぜんぶ できた！'):text('5本の振り返り','5ほんの きろく');
      const rewatch=i=>'#play/'+course+'/'+(history[i]+1)+'/demo/'+details[i].seed+'/'+details[i].rank+'/'+Number(details[i].live)+(details[i].teamCode?'/'+details[i].teamCode:'');
      const labels={save:'セーブ',post:'ポスト',wide:'枠外',tackle:'ボールロスト',block:'ブロック',cut:'パスカット',offside:'オフサイド',practice:'課題未達',lost:'失点',late:'時間切れ'};
      const rows=history.map((type,i)=>{
        const d=details[i],outcome=results[i]?text((d.time/100).toFixed(2)+' 秒','できた！'):text(labels[d.kind]||'復習','もういちど');
        return '<li><a href="'+rewatch(i)+'"><b>'+fmt(i+1)+'</b><span>'+(d.teamCode?.startsWith('g')?window.Goalkeeping:B.drills[type]).title[k]+'</span>'+
          '<em class="'+(results[i]?'cleared':'')+'">'+outcome+'</em>'+icon('resume',14)+'</a></li>';
      }).join('');
      const retry=miss==null?'':'<a class="recap-weak" href="'+rewatch(results.indexOf(false))+'">'+icon('redo',16)+text('苦手な練習のお手本','おてほんを みる')+'</a>';
      info.innerHTML='<div class="row sides"><h2 id="info-title">'+title+'</h2>'+button('close',icon('close'),'ctl','とじる')+'</div>'+
        '<div class="recap"><div class="recap-score">'+icon('star',25,true)+'<strong>'+total+' <small>/ 5</small></strong><span>'+text('最高連続クリア　','れんぞく　')+rec.best+'</span></div>'+
        '<p class="recap-help">'+text('1本選ぶと、同じ配置のお手本を見られます。','えらんで おてほんを みよう。')+'</p><ol>'+rows+'</ol>'+retry+button('newset',text('次の5本','つぎの 5ほん')+icon('arrow',16),'recap-go')+
        '<a class="recap-home" href="#games/'+course+'">'+text('ゲーム一覧','ゲームいちらん')+'</a></div>';
      info.showModal();
    }
    function report(t){
      if(reported)return;
      setLiveTouch(false);
      reported=true;doneAt=t;release();tool('pause').disabled=true;
      const oldBest=scoreRow().best;
      details.push({seed:s.seed,rank:s.rank,live:s.live,teamCode:s.teamCode,kind:s.end.kind,time:Math.round(s.clock*100)});
      results.push(s.end.win);B.mark(rec,s,window.practice.today());
      note('play',s.keeperMode?9:s.type,s.end.win);checkpoint();
      if(!B.save(kid,rec))notify(text('この端末では記録は一時的です','きろくが のこらないよ'));
      updateRounds();updateMenu();
      $('.match-pad').hidden=true;
      const won=s.end.win,kind=s.end.kind;
      const keeper=s.contact?.player===s.gk;
      const title=keeper?'セーブ！':kind==='post'?'ポスト！':kind==='lost'?text('失点','あいての ゴール！'):
        kind==='wide'?text('枠の外','そとに でたよ'):kind==='won'?'STOP!':s.end.goal?'GOAL!':text('もう一度！','もういちど！');
      const hint=s.keeperMode?(won?text('ボールを見て、コースに入れた！','ボールを みて とめたね！'):
        s.saveSide&&s.shotSide!==s.saveSide?text('反対の隅だった。蹴ったあとの向きを見よう。','ぎゃくの ほうだよ。ボールを みよう！'):
        text('シュートが離れたら、すぐに上下どちらかを押そう。','けったら すぐ うえか したを おそう。')):
        s.type===8&&kind==='lost'&&s.duel.phase==='escape'?text('寄せるのが早かった。切り返すまでは「対応」で待とう。','はやすぎたよ。「ふさぐ」で まってみよう。'):
        kind==='practice'?text('得点！ 課題に再挑戦。','はいった！ つぎは ')+B.drills[s.type].goal[k]:
        s.type===0&&won&&!s.review.shot?text('GKをかわして、そのままボールを運べた。','キーパーを かわして はこべたね！'):
        keeper&&won?text('味方のGKがセーブ。次はシュートの前に寄せよう。','キーパーが とめた！ つぎは さきに とろう。'):
        s.type===0&&keeper&&s.review.shot?(
          s.gk.home.y>=344?text('最初はGKが下寄り。上の丸を狙ってみよう。','はじめに うえの まるを ねらおう。'):
          text('最初はGKが上寄り。下の丸を狙ってみよう。','はじめに したの まるを ねらおう。')):
        keeper&&!s.review.shot?text('ドリブルを止められた。もう少し手前でシュートしよう。','もうすこし てまえで シュートしよう。'):
        (won?B.drills[s.type].tip:B.reasons[kind])[k];
      const check=s.review?button('verdict',icon('resume',15)+text('判定を見る','ずで みる'),'verdict-link'):'';
      if(kid){
        $('.mission .say').dataset.hint=hint;
        $('.mission .say').setAttribute('aria-label','ヒントを きく');
      }
      const banner=$('.banner');banner.textContent=title;banner.hidden=false;
      banner.classList.toggle('won',won||s.end.goal);
      const last=results.length===5;
      const label=last?text('振り返る','きろくを みる'):text('次の1本','つぎへ');
      const summary=last?'<strong class="summary">'+text('今回の記録　','きろく　')+results.filter(Boolean).length+' / 5</strong>':'';
      const record=scoreRow();
      const score=won&&!last?'<strong class="round-best">'+icon('star',14,true)+' '+Math.min(3,record.wins)+' / 3'+
        (kid?'':('　'+s.clock.toFixed(2)+' 秒'+(oldBest&&oldBest>record.best?'　自己ベスト！':'')))+'</strong>':'';
      out.hidden=false;
      const listen=kid?button('listen',icon('sound',17),'say outcome-listen','ヒントを きく'):'';
      out.innerHTML='<div>'+summary+score+'<p>'+hint+'</p>'+listen+check+'</div><div class="out-actions">'+
        (won?'':button('retry',icon('redo',16)+text('再挑戦','もういちど'),'try-same'))+
        button('next',label+icon('arrow',17),'next-round')+'</div>';
      if(kid&&rec.sound)speak(hint);
    }
    function next(retry){
      if(!s.end)return;
      if(!retry&&results.length===5){recap();return}
      if(retry){results.pop();details.pop()}
      begin(retry);
    }
    function command(cmd){
      if(cmd==='close'){if(info.open)info.close();else drawer.close();return}
      if(cmd==='sound'){
        rec.sound=!rec.sound;unlock();soundUI();B.save(kid,rec);
        if(rec.sound&&audio)audio.resume().then(()=>ping(rec,'on')).catch(()=>{rec.sound=false;soundUI()});
        else{stopEffects();window.speechSynthesis?.cancel()}
        return;
      }
      if(cmd==='listen'){speak($('.mission .say').dataset.hint||$('.mission span').textContent);return}
      if(cmd==='roster'){
        if(s.started&&!s.end)pause(true);
        window.Shirts.open(info,kid,()=>{
          if(!s.started&&!s.end){
            window.Squad.assign(s,s.keeperMode?'g':undefined);
            if(s.type===4)$('.mission span').textContent=text(s.blues[1].num+'番の'+s.blues[1].member.short+'へ展開してゴール。',s.blues[1].num+'ばんに パスして ゴール！');
            actions();
          }
        },s.user.slot);
        return;
      }
      if(cmd==='help'){help();return}
      if(cmd==='demo'){showDemo();return}
      if(cmd==='newset'){info.close();begin();canvas.focus({preventScroll:true});return}
      if(cmd==='verdict'){review();return}
      if(cmd==='pace'){
        live=!live;s.live=live;
        try{localStorage.setItem(pref,live?'live':'study')}catch{}
        paceUI();
        notify(s.keeperMode?(live?text('ライブ　通常の球速','ライブ　ふつうの はやさ'):text('じっくり　球速が下がります','たまが ゆっくりに なるよ')):
          live?text('ライブ　操作後も試合が進みます','ライブ　あいても うごくよ'):text('じっくり　止まって考えられます','とまって かんがえよう'));
        return;
      }
      if(cmd==='expand'){if(!window.PadUI)focusView(!opened);return}
      if(cmd==='pause'){if(!s.end)pause(!paused);return}
      if(cmd==='next'||cmd==='retry'){next(cmd==='retry');return}
      if(cmd==='restart'){if(s.end)next(!s.end.win);else begin(true)}
    }
    function translate(kind){
      if(s.type!==8)return kind;
      if(kind==='pass')return 'press';
      if(kind==='shoot')return 'match';
      return kind;
    }
    const obscuredByUI=()=>drawer.open||info.open||document.hidden||settings?.open;
    const blocked=()=>s.end||paused||obscuredByUI();
    // A button has its own pointer. Releasing one thumb never releases the other.
    function down(id,kind){
      if(blocked())return;
      unlock();controls.press(id,translate(kind),performance.now());
    }
    function up(id,cancel=false){
      controls.lift(id,performance.now(),cancel);
    }
    function lightButtons(){
      for(const b of buttons.children){
        const kind=translate(b.dataset.game);
        b.classList.toggle('pressed',controls.holding(kind));
        b.classList.toggle('buffered',controls.buffered()===kind);
      }
    }
    on(document,'click',e=>{
      const el=e.target.closest('[data-game]');
      if(!el)return;
      if(buttons.contains(el)){
        // Assistive technologies/space/enter generate a click without pointer input.
        if(!e.detail){down('click',el.dataset.game);up('click')}
        return;
      }
      unlock();command(el.dataset.game);
    });
    on(buttons,'pointerdown',e=>{
      const el=e.target.closest('button');
      if(!el||e.button!==0||blocked())return;
      e.preventDefault();
      const id=e.pointerId;
      buttons.setPointerCapture(id);
      fingers.set(id,el.dataset.game);
      down(id,el.dataset.game);lightButtons();
    });
    on(buttons,'pointermove',e=>{
      const id=e.pointerId;
      if(!fingers.has(id)||blocked())return;
      const el=document.elementFromPoint(e.clientX,e.clientY)?.closest('button');
      if(!el||!buttons.contains(el)||el.dataset.game===fingers.get(id))return;
      up(id,true);
      fingers.set(id,el.dataset.game);down(id,el.dataset.game);
      lightButtons();
    });
    for(const name of ['pointerup','lostpointercapture','pointercancel'])on(buttons,name,e=>{
      if(!fingers.delete(e.pointerId))return;
      up(e.pointerId,name!=='pointerup');lightButtons();
    });
    const point=e=>window.Broadcast.touch(canvas,e);
    const distanceTo=(q,p)=>window.Broadcast.playerDistance(canvas,q,p);
    function tap(p){
      if(blocked())return;
      if(s.keeperMode){
        if(!s.started)window.Goalkeeping.start(s);
        else window.Goalkeeping.dive(s,p.y<344?-1:1);
        return;
      }
      if(s.flight)return;
      if(s.type===8){
        if(distanceTo(s.owner,p)<64)S.run(s,s.owner.x-90,s.owner.y+(344-s.owner.y)*.38);
        else S.run(s,p.x,p.y);
        return;
      }
      if(s.user!==s.owner){
        if(distanceTo(s.owner,p)<62)S.pass(s);
        else S.run(s,p.x,p.y);
        return;
      }
      if(p.x>867&&p.y>202&&p.y<464){
        // Only assist beyond the safe edges. A tap inside the mouth keeps
        // its exact position regardless of screen size and camera zoom.
        S.shoot(s,Math.max(S.corner(s,-1),Math.min(S.corner(s,1),p.y)));
        return;
      }
      const distance=q=>distanceTo(q,p);
      const hit=S.candidates(s).sort((a,b)=>distance(a)-distance(b))[0];
      if(hit&&distance(hit)<57)S.pass(s,hit);
      else if(distanceTo(s.user,p)<41)S.steer(s,0,0);
      else S.run(s,p.x,p.y);
    }
    on(canvas,'pointerdown',e=>{
      if(blocked()||e.button!==0||drag)return;
      const origin=!s.keeperMode&&joystick.candidate(e);
      if(s.flight&&!s.keeperMode&&!origin)return;
      e.preventDefault();unlock();canvas.focus({preventScroll:true});
      canvas.setPointerCapture(e.pointerId);drag={id:e.pointerId,start:point(e),origin,moved:false,inFlight:!!s.flight&&!s.keeperMode};
    });
    on(canvas,'pointermove',e=>{
      if(drag?.id!==e.pointerId)return;
      if(joystick.take(e,drag.origin)){drag=null;return}
      if(drag.inFlight)return;
      const p=point(e);
      if(Math.hypot(p.sx-drag.start.sx,p.sy-drag.start.sy)>17)drag.moved=true;
      if(drag.moved&&!s.keeperMode)S.run(s,p.x,p.y);
    });
    on(canvas,'pointerup',e=>{
      if(drag?.id!==e.pointerId)return;
      if(drag.inFlight){drag=null;return}
      if(!drag.moved||s.keeperMode)tap(point(e));
      else S.run(s,point(e).x,point(e).y);
      drag=null;
    });
    for(const name of ['pointercancel','lostpointercapture'])on(canvas,name,e=>{
      if(drag?.id===e.pointerId)drag=null;
    });
    function direct(x,y,fresh=false){
      const d=Math.max(1,Math.hypot(x,y));
      const radius=stick.clientWidth*.285;
      knob.style.transform='translate('+(x/d*radius)+'px,'+(y/d*radius)+'px)';
      stick.classList.toggle('active',!!(x||y));
      controls.direction(x/d,y/d,performance.now(),fresh);
    }
    const joystick=window.bindFloatingStick({
      stick,signal:abort.signal,enabled:()=>!blocked(),dead:.055,travel:.29,
      move(x,y,fresh){if(fresh)unlock();direct(x,y,fresh)},
      release:cancel=>axis(cancel)
    });
    const axis=(fresh=false)=>direct(
      Number(keys.has('arrowright')||keys.has('d'))-Number(keys.has('arrowleft')||keys.has('a')),
      Number(keys.has('arrowdown')||keys.has('s'))-Number(keys.has('arrowup')||keys.has('w')),fresh);
    const commands={x:'pass',z:'shoot',c:'through',shift:'dash'};
    const arrows=['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d'];
    on(window,'keydown',e=>{
      if(obscuredByUI()||e.metaKey||e.ctrlKey||e.altKey)return;
      const key=e.key.toLowerCase();
      if(s.end&&key==='enter'&&!e.repeat&&e.target===canvas){e.preventDefault();next(false);return}
      if(!(arrows.includes(key)||commands[key]||['p','r','escape'].includes(key)))return;
      if(key!=='shift')e.preventDefault();
      if(e.repeat)return;
      if(key==='escape'&&opened){focusView(false);return}
      if(key==='p'||key==='escape'){command('pause');return}
      if(key==='r'){command('restart');return}
      if(blocked())return;
      if(commands[key])down(key,commands[key]);
      else {keys.add(key);if(!joystick.active)axis()}
    });
    on(window,'keyup',e=>{
      const key=e.key.toLowerCase();
      if(commands[key])up(key,blocked());
      if(keys.delete(key)&&!joystick.active&&!blocked())axis();
    });
    const drillActions=['pass','shoot','through'];
    function checkPad(){
      const p=pad.poll();
      if(padPresent!==p.connected){
        padPresent=p.connected;showHint();
        if(padPresent){
          // The controls may disappear while a finger is still on a button.
          for(const id of fingers.keys())up(id,true);
          fingers.clear();
          joystick.cancel();
        }else{
          if((s.live||s.keeperMode)&&s.started&&!s.end)pause(true);
          else release();
        }
      }
      if(!p.connected)return;
      if(s.end){
        if(p.down.includes('through')){showDemo();return}
        if(p.down.includes('pass'))next(false);
        else if(p.down.includes('restart')||p.down.includes('shoot'))next(!s.end.win);
        return;
      }
      if(p.down.includes('pause')){command('pause');return}
      if(p.down.includes('restart')){command('restart');return}
      if(paused)return;
      if(p.down.includes('cancel')){release();return}
      if(!joystick.active&&!keys.size){
        if(p.x||p.y){padMoving=true;direct(p.x,p.y)}
        else if(padMoving){padMoving=false;direct(0,0)}
      }
      for(const kind of p.down)if(drillActions.includes(kind))down('pad-'+kind,kind);
      for(const kind of p.up)if(drillActions.includes(kind))up('pad-'+kind);
      if(p.dash){if(!controls.holding('dash'))down('pad-dash','dash')}else up('pad-dash');
      if(p.matchup&&s.type===8){if(!controls.holding('match'))down('pad-mark','match')}else up('pad-mark');
    }
    function suspend(){
      if((s.live||s.keeperMode)&&s.started&&!s.end)pause(true);
      else release();
    }
    on(window,'blur',suspend);
    on(document,'visibilitychange',()=>{last=0;if(document.hidden)suspend()});
    const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let obscured=false;
    function frame(ms){
      const t=ms/1000,dt=Math.min(.075,last?t-last:0);last=t;
      raf=requestAnimationFrame(frame);
      if(obscuredByUI()){
        if(!obscured)release();
        obscured=true;return;
      }
      obscured=false;checkPad();
      if(paused)return;
      controls.update(ms);
      const resting=!((s.live||s.keeperMode)&&s.started&&!s.end)&&!s.charge&&!s.target&&!s.flight&&!s.input.x&&!s.input.y&&!s.events.length&&!s.dash;
      if(resting&&drawn>=0&&((s.end&&t-doneAt>3.2)||(!s.end&&t-drawn<1/15)))return;
      drawn=t;
      S.advance(s,dt);
      if(!savedKickoff&&s.started&&!s.end){savedKickoff=true;checkpoint()}
      controls.update(ms);
      for(const event of s.events){
        try{ping(rec,event)}catch{rec.sound=false;soundUI()}
        if(event==='receive'||event==='pass'&&s.type===7)actions();
      }
      s.events.length=0;
      if(s.keeperMode&&s.started&&tool('shoot').hidden)actions();
      if(s.type===8){
        const cue=$('.press-cue');
        const coach=kid||s.rank<2;
        const now=!s.end&&(s.keeperMode?s.flight&&!s.saveSide:coach&&s.duel.phase==='touch'&&!s.flight);
        if(cue.hidden===!!now){
          cue.hidden=!now;
          cue.textContent=s.keeperMode?text('上下を選ぼう！','うえ？ した？'):text('今だ！ プレス','いま！ よせる');
          tool('pass').classList.toggle('pounce',!!now&&!s.keeperMode);
        }
      }
      lightButtons();
      if(s.type===5){
        const clock=$('.clock'),time=Math.max(0,s.timeLimit-s.clock).toFixed(1)+' s';
        if(clock.textContent!==time)clock.textContent=time;
      }
      if(s.end&&!reported)report(t);
      const age=doneAt===null?0:t-doneAt;
      render(s,reduce?0:t,reduce&&s.end?4:age);
    }
    begin(false,!!resume);
    raf=requestAnimationFrame(frame);
    if(action==='demo')showDemo();
  }
  return {icon,guide,start,menu,enableAudio,ping,liveCrowd,finalCrowd,stopWhistle,dispose(){active?.dispose()}};
})();
