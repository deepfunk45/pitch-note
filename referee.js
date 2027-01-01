// XI referee. Contact and offside decisions follow events on the pitch.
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
  // Laws 15–17. Keep the restart geometry separate from open-play AI.
  // Distances in these layouts are metres from the goal and centre axis.
  function boundary(s,kind,team){
    const b=s.ball,dir=sign(team),near=b.y<mid?-1:1;
    const corner=kind==='corner',throwing=kind==='throwIn';
    const line=near<0?g.top:g.bottom,end=goal(corner?1-team:team);
    const x=throwing?clamp(b.x,g.left,g.right):end+dir*(corner?-.55:4.6)*m;
    const y=throwing?line:corner?line-near*.57*m:mid+near*3.5*m;
    const at={x,y},own=s.teams[team],opponents=s.teams[1-team];
    const taker=corner?own[near===-dir?8:10]:throwing?
      own.slice(1).sort((p,q)=>distance(p,at)-distance(q,at))[0]:own[0];
    const placeAt=(p,depth,lateral)=>{
      p.x=end+(corner?-dir:dir)*depth*m;p.y=mid+near*lateral*m;
    };
    if(corner){
      // A short option, three runs across the box and cover for a clearance.
      const same=near===-dir;
      const [full,farFull,half,farHalf,wing]=same?[1,4,6,7,10]:[4,1,7,6,8];
      placeAt(own[0],92,0);placeAt(own[full],8,29);
      placeAt(own[farFull],43,-10);placeAt(own[2],40,8);
      placeAt(own[3],12,-1);placeAt(own[5],25,3);
      placeAt(own[half],17,12);placeAt(own[farHalf],18,-8);
      placeAt(own[9],8,4);placeAt(own[wing],7,-6);
      const defence=[[1.4,1.3],[5,6.3],[6.1,.08+1.45*s.random()],[6.2+s.random()*.85,2.6+s.random()*2.5],[4,-7],
        [10,-1.6],[13,10],[14,-8],[8,22],[35,4],[21,-1]];
      // Vary the marking before the user picks a target. These positions
      // are visible during setup and never change in response to aiming.
      const mirror=[0,4,3,2,1,5,7,6,10,9,8];
      defence.forEach(([d,w],i)=>placeAt(opponents[same?mirror[i]:i],d,w));
    }else if(!throwing){
      // Two short passing options inside the area. Opponents start outside.
      const shape=[[0,0],[19,-26],[12,-10],[12,10],[19,26],[21,1],
        [30,-13],[30,13],[42,-27],[49,0],[42,27]];
      const press=[[98,0],[62,24],[64,8],[64,-8],[62,-24],[51,0],
        [39,11],[39,-11],[25,20],[19,2],[25,-20]];
      for(const group of [own,opponents]){
        const points=group===own?shape:press;
        for(const p of group){
          const [d,w]=points[p.slot];placeAt(p,d,w*near*dir);
        }
      }
    }else{
      // Keep the live shape on a throw. Offer a reachable outlet even
      // when the ball went out behind every nearby teammate.
      const closest=own.slice(1).filter(p=>p!==taker).sort((a,b)=>distance(a,at)-distance(b,at))[0];
      const placed=[at];
      for(const p of [closest,...s.players]){
        if(p===taker||placed.includes(p))continue;
        const short=p===closest&&distance(p,at)>16*m;
        const target=short?{x:clamp(x+dir*6*m,g.left+2*m,g.right-2*m),y:y-near*7*m}:p;
        place(p,target,placed,v=>distance(v,at)>=(p.team===team?3:2.1)*m);
        placed.push(p);
      }
    }
    taker.x=throwing?x:x-dir*(corner?.22:.6)*m;
    taker.y=corner?y+near*.55*m:y;
    for(const p of s.players){
      const dx=x-p.x,dy=y-p.y,d=Math.hypot(dx,dy);
      p.dx=d?dx/d:0;p.dy=d?dy/d:-near;
    }
    s.setPiece={kind,team,x,y,taker,wall:[],boundary:true};
    Object.assign(b,{x,y,ox:x,oy:y,z:0,oz:0});
    s.trail.length=0;
    return taker;
  }
  function setup(s,call){
    const {team,kind}=call,dir=sign(team),end=goal(1-team);
    const pk=kind==='penalty',keeper=s.teams[1-team][0];
    const taker=pk?s.teams[team][9]:call.victim;
    const y=pk?mid:call.y;
    // An attacking indirect kick in the goal area moves to its front line.
    const inGoalArea=kind==='indirect'&&Math.abs(call.x-end)<=5.5*m+g.halfLine&&
      Math.abs(y-mid)<=g.halfGoal+5.5*m+g.halfLine;
    const x=pk?end-dir*11*m:inGoalArea?end-dir*5.5*m:call.x;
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
    // For a close indirect FK the keeper may stand on the goal line.
    if(pk||kind==='indirect'&&range<gap){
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
    if(penalty||kind==='freeKick'&&range<29*m&&Math.abs(y-mid)<.72*range){
      const side=penalty?(s.random()<.5?-1:1):(y<mid?1:-1);
      const aim=team?2.25+.30*s.level+(s.random()-.5)*1.5:2.95;
      return {kind:'shoot',power:penalty?.73:.88,goalY:mid+side*aim*m};
    }
    let receiver,value=-Infinity,loft=false;
    for(const p of s.teams[team]){
      if(p===taker||p.gk||isOffside(s,taker,p))continue;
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
  // IFAB Law 11. Use each player's ground position as the proxy for their
  // playable body, never their arms, dive or tackle reach. Both teams use
  // the same signed axis, increasing towards the goal under attack.
  function offsideLine(s,team){
    const dir=sign(team);
    let first=-Infinity,second=-Infinity;
    for(const q of s.teams[1-team]){
      const x=dir*clamp(q.x,g.left,g.right);
      if(x>=first){second=first;first=x}
      else if(x>second)second=x;
    }
    const halfway=dir*(g.left+g.right)/2+g.halfLine;
    return Math.max(halfway,dir*s.ball.x+g.ball,second);
  }
  function exempt(s,kind){
    return !s.eleven||s.drill||kind==='throwIn'||kind==='goalKick'||kind==='corner';
  }
  function isOffside(s,p,q,kind=s.setPiece?.kind){
    return !exempt(s,kind)&&q!==p&&q.team===p.team&&
      sign(p.team)*q.x>offsideLine(s,p.team);
  }
  // Freeze membership on contact. A defender's deflection or save preserves
  // the other side's snapshot but counts as a new touch for their own side.
  // A post or bar never triggers this function.
  function snapshot(s,from,kind=s.setPiece?.kind){
    if(exempt(s,kind)){s.offside=null;return}
    const team=from.team,dir=sign(team),line=offsideLine(s,team);
    if(kind!=='deflection'||!s.offside)s.offside=[[],[]];
    s.offside[team]=s.teams[team].filter(q=>q!==from&&dir*q.x>line);
  }
  // Called on actual involvement, not on selection of a pass destination.
  // A runner coming back into their own half is still judged at the kick.
  function offence(s,who){
    if(!s.eleven||!s.offside?.[who.team].includes(who))return null;
    const team=1-who.team;
    const x=clamp(s.ball.x,g.left,g.right),y=clamp(s.ball.y,g.top,g.bottom);
    let victim,best=Infinity;
    for(const p of s.teams[team]){
      if(p.gk)continue;
      const d=distance(p,s.ball);
      if(d<best){best=d;victim=p}
    }
    return {kind:'indirect',team,x,y,victim,reason:'offside',offender:who};
  }
  return {check,setup,choose,boundary,isOffside,snapshot,offence};
})();
