// Simplified XI referee. Only careless contact during a challenge is
// adjudicated here. There is no random "foul chance" or card simulation.
window.Referee=(()=>{
  'use strict';
  const g=window.PitchScale,m=g.unit,mid=g.mid;
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const goal=team=>team?g.right:g.left;
  const sign=team=>team?-1:1;
  const gap=9.15*m;
  // The painted boundary belongs to its penalty area. Use the point of
  // contact on the carrier's feet, not the ball rolling ahead of him.
  function inside(p,team){
    return Math.abs(p.x-goal(team))<=16.5*m+g.halfLine&&
      Math.abs(p.y-mid)<=g.halfGoal+16.5*m+g.halfLine;
  }
  function check(s){
    if(!s.eleven||s.phase!=='play'||s.setPiece)return null;
    const f=s.flight,late=!s.owner;
    // A challenge can arrive a fraction late, just after the pass.
    const a=s.owner||(f?.kind==='pass'&&f.elapsed<.20&&f.from);
    if(!a||a.gk)return null;
    const b=s.ball;
    for(const q of s.teams[1-a.team]){
      if(q.gk||q.recover>0)continue;
      const tackle=q.tackle>0,press=q.team===1&&q===s.challengers?.[1];
      const touch=m*(tackle?.96:press?.9:.75);
      const x=a.x-q.x,y=a.y-q.y;
      if(Math.abs(x)>touch||Math.abs(y)>touch)continue;
      const d=Math.hypot(x,y);
      if(!d||d>touch)continue;
      // Closing relative speed and the challenger's own motion must both
      // be into the opponent. Running alongside him is not a charge.
      const toward=(q.vx*x+q.vy*y)/(d*m);
      const closing=toward-(a.vx*x+a.vy*y)/(d*m);
      const behind=(x*a.dx+y*a.dy)/d>.45;
      const reach=distance(q,b);
      if(reach<=q.reach+s.radius&&(!late||f.elapsed<.04))continue;
      if(late&&(reach<1.15*m||!tackle&&toward<(press?2.4:3.3)))continue;
      const trip=tackle&&closing>-.1&&toward>=0;
      const charge=toward>=(behind?2.05:3.45)&&closing>=(behind?1.15:2.85);
      // A committed presser can also clip the dribbler while reaching
      // across him. Do not penalise a static marker the attacker runs into.
      const clip=press&&toward>2.05&&closing>2.15;
      if(trip||charge||clip)return {kind:inside(a,q.team)?'penalty':'freeKick',
        team:a.team,x:a.x,y:a.y,offender:q,victim:a,reason:late?'late':behind?'behind':'charge'};
    }
    return null;
  }

  // Preserve the live shape wherever possible. Find the nearest legal point
  // for players who are inside the exclusion zone or stacked on a team-mate.
  function place(q,at,placed,legal){
    const clear=p=>p.x>=g.left&&p.x<=g.right&&p.y>=g.top&&p.y<=g.bottom&&
      legal(p)&&placed.every(a=>distance(a,p)>=1.35*m);
    if(clear(at)){q.x=at.x;q.y=at.y;return}
    for(let r=1.5*m;r<g.right-g.left;r+=1.5*m){
      for(let i=0;i<32;i++){
        const t=i*Math.PI/16,p={x:at.x+r*Math.cos(t),y:at.y+r*Math.sin(t)};
        if(clear(p)){q.x=p.x;q.y=p.y;return}
      }
    }
  }
  function setup(s,call){
    const {team,kind}=call,dir=sign(team),end=goal(1-team);
    const pk=kind==='penalty',keeper=s.teams[1-team][0];
    const taker=pk?s.teams[team][9]:call.victim;
    const x=pk?end-dir*11*m:call.x,y=pk?mid:call.y;
    const spot={x,y},wall=[];
    s.setPiece={...call,x,y,taker,wall};
    Object.assign(s.ball,{x,y,ox:x,oy:y,z:0,oz:0});
    s.trail.length=0;
    const range=Math.hypot(end-x,mid-y);
    const ux=(end-x)/range,uy=(mid-y)/range;
    const stance={x:x-.6*m*ux,y:y-.6*m*uy};
    if(stance.x<g.left||stance.x>g.right||stance.y<g.top||stance.y>g.bottom){
      stance.x=x;stance.y=y+(y<mid?1:-1)*.6*m;
    }
    Object.assign(taker,stance,{dx:ux,dy:uy});
    const placed=[taker];
    if(pk){
      Object.assign(keeper,{x:end,y:mid,dx:-dir,dy:0});
      placed.push(keeper);
    }else if(range<32*m&&Math.abs(end-x)>13*m){
      // Screen the near side, leaving the far corner to the keeper.
      Object.assign(keeper,{x:end-dir*m,y:mid+(y<mid?1:-1)*.82*m,dx:-dir,dy:0});
      placed.push(keeper);
      const defenders=s.teams[1-team].slice(1).sort((a,b)=>distance(a,spot)-distance(b,spot));
      for(let i=0;i<3;i++){
        const q=defenders[i],offset=(y<mid?-dir:dir)*(.4+i*1.32)*m;
        q.x=x+ux*(gap+.12*m)-uy*offset;
        q.y=y+uy*(gap+.12*m)+ux*offset;
        placed.push(q);wall.push(q);
      }
    }
    const ownArea=inside(spot,team);
    for(const q of s.players){
      if(q===taker||q===keeper&&placed.includes(keeper))continue;
      if(!wall.includes(q)){
        const at={x:q.x,y:q.y};
        if(pk)at.x=dir>0?Math.min(at.x,end-17*m):Math.max(at.x,end+17*m);
        const legal=p=>{
          if(pk)return dir*(x-p.x)>0&&!inside(p,1-team)&&distance(spot,p)>=gap;
          if(q.team===team)return distance(spot,p)>1.5*m;
          return distance(spot,p)>=gap&&(!ownArea||!inside(p,team));
        };
        place(q,at,placed,legal);placed.push(q);
      }
      const d=distance(q,spot);
      q.dx=(x-q.x)/d;q.dy=(y-q.y)/d;
    }
    return taker;
  }

  // Auto-takers choose the open side of the wall or a reachable teammate.
  function choose(s){
    const {kind,team,x,y,taker}=s.setPiece,end=goal(1-team);
    const penalty=kind==='penalty',range=Math.hypot(end-x,mid-y);
    if(penalty||range<29*m&&Math.abs(y-mid)<.72*range){
      const side=penalty?(s.random()<.5?-1:1):(y<mid?1:-1);
      const aim=team?2.25+.30*s.level+(s.random()-.5)*1.5:2.95;
      return {kind:'shoot',power:penalty?.73:.88,goalY:mid+side*aim*m};
    }
    let receiver,value=-Infinity,loft=false;
    for(const p of s.teams[team]){
      if(p===taker||p.gk)continue;
      const dx=p.x-x,dy=p.y-y,d=Math.hypot(dx,dy);
      let lane=6*m,space=8*m;
      for(const q of s.teams[1-team]){
        const u=clamp(((q.x-x)*dx+(q.y-y)*dy)/(d*d),0,1);
        lane=Math.min(lane,Math.hypot(q.x-x-u*dx,q.y-y-u*dy));
        space=Math.min(space,distance(q,p));
      }
      const score=dx*sign(team)*.58-Math.abs(d-17*m)*.76+space+.66*lane;
      if(score>value){value=score;receiver=p;loft=d>28*m||d>12*m&&lane<2*m}
    }
    return {kind:loft?'loft':'pass',receiver,power:.55};
  }
  return {check,setup,choose};
})();
