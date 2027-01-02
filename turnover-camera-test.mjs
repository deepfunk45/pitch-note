import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['squad','soccer','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','broadcast'])await import('./'+name+'.js');
// Intercept a real through pass from either interior. At all three refresh
// rates the camera should decelerate, then follow the counter within 240 ms.
for(const fps of [30,60,120])for(const mobile of [false,true])for(const slot of [6,7]){
  const s=Five.make(false,1,30,Object.values(Squad.lineup(false)),987);
  Five.start(s);Five.setTempo(s,1.25);
  const camera=Broadcast.makeLens(true,false,false,{dataset:mobile?{immersive:'true',padRight:'184',padTop:'232'}:{}});
  const h=mobile?462:640;
  camera.viewport(mobile?844:1000,h);
  let i=0,prev,peak=0,turn,peakPan=0,change=0;
  function step(){
    const dt=1/fps;
    Five.advance(s,dt);s.hint=Five.suggestion(s);
    camera.move(s,1+i++*dt,false);
    const z=camera.zoom,x=(500-camera.x)/z,y=(h/2-camera.y)/z;
    // Normalize the movement of the previous screen centre to 60 Hz.
    const vx=(x-prev?.x)*z*fps/60||0,vy=(y-prev?.y)*z*fps/60||0;
    if(s.possession===1&&!turn)turn=i;
    if(turn){
      const accel=Math.hypot(vx-prev.vx,vy-prev.vy)*fps/60;
      peak=Math.max(peak,accel);
      peakPan=Math.max(peakPan,Math.hypot(vx,vy));
      change=Math.max(change,-vx);
      for(const p of [s.user,s.ball]){
        const q=camera.point(p);
        assert(q.x>0&&q.x<1000&&q.y>0&&q.y<h);
      }
    }
    prev={x,y,vx,vy};
  }
  step();
  const first=s.teams[0][slot];
  assert(Five.kick(s,'pass',.75,{},first));
  for(let k=0;k<fps*3&&s.flight;k++)step();
  assert.equal(s.owner,first);
  for(let k=0;k<fps/6;k++)step();
  assert(Five.kick(s,'through',.85,{},s.teams[0][9]));
  for(let k=0;k<fps*2&&(!turn||i-turn<fps*.24);k++)step();
  const report=JSON.stringify({fps,mobile,slot,turn,peak,peakPan,change});
  assert(turn&&s.possession===1,report);
  assert(peak<2.5&&peakPan<11,report);
  assert(change>5,'must follow the counter '+report);
}
console.log('✓ XI turnover pan, both passing lanes at 30/60/120 Hz, desktop and touch');
