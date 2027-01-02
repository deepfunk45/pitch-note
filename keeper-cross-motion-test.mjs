// Follow the rendered skeleton through the same live contacts as the
// physics test. Use an artificial clip boundary only after the landing.
import assert from 'node:assert/strict';
import {setup} from './keeper-cross-grid.mjs';
globalThis.Path2D=class{};
for(const f of ['match-roles','broadcast','players','player-rig','footwork','aerial-motion','ground-motion',
  'five-field','match-replay'])await import('./'+f+'.js');
const P=PitchScale,m=P.unit,dt=1/120,batch=PlayerRig.create();
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const noop=()=>{},blank=new Proxy({},{get:(o,k)=>k==='createLinearGradient'?()=>({addColorStop:noop}):noop});
let team,frame,head=0,wrist=0,worst=0,seeks=0,nearest=0;
Broadcast.create=()=>({spatial:true,lens:{height:640},begin:()=>blank,pt:({x,y})=>({x,y,k:1}),
  players(s,t,focus,show,gesture){
    const g=s.players.find(q=>q.gk&&q.team===team),a={...gesture(g),eleven:true,pixelHeight:208,
      watch:Math.atan2(s.ball.y-g.y,s.ball.x-g.x)};
    if(g.dive||s.owner===g||a.dive)a.ball=s.ball;
    batch.begin();
    const p=batch.add(g,t,g.contact,a);
    const b={x:(s.ball.x-500)/m,y:(s.ball.z+P.ball)/m,z:(s.ball.y-P.mid)/m};
    const {vertices,vertexCount}=batch.end();
    let min=Infinity,floor=Infinity;
    for(let i=0;i<vertexCount*9;i+=9){
      floor=Math.min(floor,vertices[i+1]);
      min=Math.min(min,(b.x-vertices[i])**2+(b.y-vertices[i+1])**2+(b.z-vertices[i+2])**2);
    }
    const pts=[p.head.o,p.hip,...p.arms.map(q=>q.hand),...p.legs.map(q=>q.ankle)];
    frame={pts:pts.map(({x,y,z})=>({x,y,z})),gap:Math.sqrt(min)-P.ball/m,floor};
  }});
const draw=makeFiveField({},false);
for(const service of [{depth:3,offset:-2,power:.85,seed:1283},{depth:4.5,offset:0,power:.85,seed:1296}]){
  for(team of [0,1]){
    const {s,g,f}=setup({...service,team,side:team?-1:1});
    const recorder=MatchReplay.recorder(s),live=[];
    let hit=-1;
    for(let i=0;i<350;i++){
      if(s.flight!==f&&hit<0)hit=i;
      if(i>130){
        draw(s,1+i*dt,false);live[i]=frame;
        if(i===hit)nearest=Math.max(nearest,Math.abs(frame.gap));
        const prev=live[i-1];
        if(prev&&(g.leap||g.punch||g.contact)&&frame.pts[0].y>1){
          head=Math.max(head,dist(frame.pts[0],prev.pts[0]));
          wrist=Math.max(wrist,...[2,3].map(n=>dist(frame.pts[n],prev.pts[n])));
        }
        if(hit>=0&&i-hit>=55)break;
      }
      Five.advance(s,dt,null,recorder.tick);
    }
    assert(hit>135&&hit<260);
    assert(live[hit].pts[0].y>1.92);
    assert(Math.min(...live[hit].pts.slice(-2).map(p=>p.y))>.28);
    for(const a of live.slice(hit-10,hit+48)){
      assert(a.pts[0].y>1.25,'must not fall into the horizontal parry recovery');
      assert(a.floor>=-.002);
    }
    assert(Math.min(...live[hit+36].pts.slice(-2).map(p=>p.y))<.16);
    s.phase='goal';s.scorer=1-team;s.goals.push({team:1-team,num:9,clock:s.clock});
    recorder.tick();
    const clip=recorder.clips.get(0),player=MatchReplay.player({dataset:{}},clip);
    const marks=MatchReplay.timeline(clip);
    const times=clip.frames.filter(a=>a.at>=hit-26&&a.at<hit+50).map(a=>a.at);
    assert(times.includes(hit));
    const poses=new Map();
    for(const i of [...times,...times.reverse()]){
      player.draw(marks.when(i));
      for(const [j,v] of frame.pts.entries())worst=Math.max(worst,dist(v,live[i].pts[j]));
      if(poses.has(i))assert.deepEqual(frame.pts,poses.get(i));
      poses.set(i,frame.pts);seeks++;
    }
  }
}
console.log('XI keeper high-ball reach, upright landing and seeks',{seeks,head,wrist,nearest,worst});
assert(head<.1&&wrist<.2&&nearest<.075&&worst<.001);
