// Paired 60-second XI games. Seeded waits, no alterations to player or
// ball positions. Timed commands use the easy guide on a copy for the kind
// of action only, as in opening-grid. Crosses and shot buffers use game APIs.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five'])
  await import('./'+n+'.js');
const F=Five,g=PitchScale,m=g.unit;
const args=process.argv.slice(2),[first=83844283,count=24]=args.map(Number);
const opening=args.includes('--opening');
for(let i=0;i<count;i++)for(const level of (opening?[1]:[0,1,2])){
  const seed=Math.imul(first+i,2654435761)+2831;
  const kid=!opening&&level===0&&i%2===0;
  const s=F.make(kid,level,30,Object.values(Squad.lineup(kid)),seed);
  F.start(s);F.setTempo(s,1.25);
  let state=Math.imul(first+i,82371)>>>0;
  const wait=()=>opening?.75+(i%6)*.115:.75+((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)*.575;
  const style=opening?'neutral':['neutral','forward','neutral','held','angle','neutral'][i%6];
  const power=[.55,.82,.15,1,.45,.7][i%6],side=Math.floor(i/6)%2?1:-1;
  const out={i,seed,level,kid,style,power,lofts:[0,0],headers:[0,0],corners:[0,0],crosses:[0,0]};
  let due=wait(),previous,oldShot=0,firstTouch,planned;
  function hit(){
    if(!planned)return;
    if(s.phase==='play'&&s.owner===planned&&s.user===s.owner&&!s.setPiece){
      F.kick(s,'shoot',.65);
    }
    planned=null;
  }
  for(let step=0;step<6500&&s.phase!=='end';step++){
    if(s.phase==='half')F.start(s);
    if(s.phase==='play'){
      const live=!s.setPiece&&!s.kickoffTaker,move=live&&(!s.possession||style==='held');
      const x=move?(style==='forward'?1:style==='angle'?.79:style==='held'?.92:0):0;
      const y=move?(style==='angle'?.46*side:style==='held'?.24*side:0):0;
      if(!opening&&(s.input.x!==x||s.input.y!==y))F.direction(s,x,y);
      if(s.owner===s.user&&s.held>due){
        const trigger=!opening&&(s.setPiece?.kind==='corner'||live&&s.ball.x>g.right-25*m&&Math.abs(s.ball.y-g.mid)>15*m);
        const hint=s.kickoffTaker?{kind:'pass'}:trigger?{kind:'loft'}:F.suggestion({...s,level:0});
        if(hint||s.held>due+.32){
          const p=s.owner;
          if(F.kick(s,hint?.kind||'pass',trigger?power:0)){
            if(trigger&&s.flight.receiver.x>g.right-20*m&&Math.abs(s.flight.receiver.y-g.mid)<15*m)planned=s.flight.receiver;
            due=wait();
          }
        }
      }
    }
    F.advance(s,1/30,planned?hit:null);
    const f=s.flight;
    if(f&&f!==previous&&f.loft){
      const t=f.from.team;
      out.lofts[t]++;
      if(f.restart==='corner')out.corners[t]++;
      if((500-f.from.x)*(t?1:-1)>170&&Math.abs(f.from.y-g.mid)>108)out.crosses[t]++;
    }
    previous=f;
    if(s.shotLog.length!==oldShot){
      const q=s.shotLog[oldShot++];
      if(!q.team&&s.half===1&&!out.first)out.first={num:q.num,from:s.previousPass?.num,
        time:s.clock,distance:Math.hypot(g.right-q.x,g.mid-q.y)/m,side:q.y>g.mid?1:-1};
      const p=s.teams[q.team].find(p=>p.num===q.num);
      if(p?.strike?.kind==='shoot'&&p.strike.height>1.22)out.headers[q.team]++;
    }
  }
  assert.equal(s.phase,'end');
  out.score=s.score;out.stats=s.stats;
  console.log(JSON.stringify(out));
}
