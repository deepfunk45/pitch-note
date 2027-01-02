// Keep the two shirts clear at the whistle, even for a pair initially
// running straight down the camera axis. Use both real pitch projections.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
globalThis.Path2D=class{};
for(const name of ['soccer','squad','match-roles','five-ai','referee','ball-control',
  'five','players','player-rig','broadcast','world-camera','five-field'])await import('./'+name+'.js');
const ctx=new Proxy({},{get:()=>()=>{}}),m=PitchScale.unit,rig=PlayerRig.create();
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
let lens,world,pair;
Broadcast.create=()=>({
  lens,pt:lens.point,
  begin(s,t,reduce,phase,shot){
    lens.move(s,t,reduce,shot);world.adjust(lens,s,reduce,shot,t);
    return ctx;
  },
  players(s,t,focus,live,gesture){
    pair=s.players.filter(q=>q.slot===2).map(q=>({...q,pose:gesture(q)}));
  }
});
const metrics=[[],[]];
let maxHandGap=0;
function paintedHands(q){
  const hands=[];
  let path;
  const painter=new Proxy({beginPath(){path=[]},moveTo(x,y){path.push({x,y})},
    lineTo(x,y){path.push({x,y})},stroke(){if(path?.length===3)hands.push(path[2])}
  },{get:(o,k)=>o[k]??(()=>{})});
  const p=lens.point(q),k=p.k*PitchScale.bodyScale;
  drawFootballer(painter,{...q,...p},4.2,k,null,{...q.pose,eleven:true,pixelHeight:25});
  return hands.map(h=>({x:p.x+k*h.x,y:p.y+k*h.y}));
}
for(const [width,height] of [[844,390],[1440,900]])for(const x of [165,500,835]){
  for(let i=0;i<24;i++){
    const s=Five.make(false,0,30,Object.values(Squad.lineup(false)),2831);
    Five.start(s);s.phase='end';s.score=[0,0];
    s.user=s.teams[0][2];s.owner=null;
    for(const p of s.players){
      const side=p.team?1:-1,a=i*Math.PI/12;
      if(p.slot===2)Object.assign(p,{x:x+side*2*m*Math.cos(a),y:344+side*2*m*Math.sin(a)});
      else Object.assign(p,{x:x>500?140:860,y:100+p.slot*40});
    }
    Object.assign(s.ball,{x,y:344});
    lens=Broadcast.makeLens(true,false);lens.viewport(width,1000*height/width);
    world=MatchLens3D.create();
    const draw=makeFiveField({},false);
    draw(s,1,false);draw.finish(s,3.2,false);
    const hands=pair.map(q=>{
      rig.begin();
      const arm=rig.add(q,4.2,null,q.pose).arms[1];
      assert(distance(arm.shoulder,arm.elbow)<.312&&distance(arm.wrist,arm.elbow)<.277);
      return {...arm.hand};
    });
    maxHandGap=Math.max(maxHandGap,distance(...hands));
    for(const [j,cam] of [lens,world].entries()){
      const [a,b]=pair.map(q=>cam.point(q));
      assert([a,b].every(p=>p.x>100&&p.x<900&&p.y>0&&p.y<cam.height));
      metrics[j].push(Math.abs(a.x-b.x)/(m*(a.k+b.k)/2));
    }
    const [left,right]=pair.map(paintedHands);
    assert(left.some(a=>right.some(b=>Math.hypot(a.x-b.x,a.y-b.y)<.01)),'painted hands meet');
    draw.finish(s,3.2,true);
    assert(pair.every(p=>!p.pose.greeting));
    if(i===0){
      // An intervening team-mate blocks the mark. A distant opponent
      // also stays out of reach. Neither pair should offer a hand.
      const blocker=s.teams[0][3];
      Object.assign(blocker,{x,y:344});
      const crowded=makeFiveField({},false);
      crowded(s,1,false);crowded.finish(s,3.2,false);
      assert(pair.every(p=>!p.pose.greeting&&Math.hypot(p.x-x,p.y-344)>=.94*m));
      blocker.x=x>500?140:860;
      s.teams[1][2].x=x+5*m;
      const distant=makeFiveField({},false);
      distant(s,1,false);distant.finish(s,3.2,false);
      assert(pair.every(p=>!p.pose.greeting));
    }
  }
}

assert(maxHandGap<.01,'hands meet');
assert(metrics.every(gaps=>Math.min(...gaps)>.75),'shirts stay separated');
console.log('✓ Draw framing in 144 views per renderer, hand contact, arm lengths and reduced motion');
