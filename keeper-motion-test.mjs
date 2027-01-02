// Shoot at real keepers and trace their projected joints. A camera pan
// must not disguise a jump between the approach, save and recovery.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
globalThis.Path2D=class{};
for(const n of ['soccer','squad','match-roles','five-ai','referee','ball-physics','impact','ball-control',
  'body-physics','net-physics','five','broadcast','players','five-field','match-replay'])await import('./'+n+'.js');
const F=Five,g=PitchScale,m=g.unit,dt=1/120;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
let frame,team;
const noop=()=>{},canvas=new Proxy({},{get:()=>noop});
window.Broadcast.create=()=>({
  pt:({x,y})=>({x,y,k:1}),lens:{height:640},begin:()=>canvas,
  players(s,t,p,live,gesture){
    const gk=s.players.find(p=>p.team===team&&p.gk);
    const point=b=>{
      const base=(b.y-gk.y)*.93/g.bodyScale,rx=(b.x-gk.x)/g.bodyScale;
      return {x:rx+base*(team?.16:-.16),y:base-((b.z||0)+g.ball)/g.bodyScale,base};
    };
    const actor={...gk,x:0,y:0},pose={...gesture(gk),eleven:true,pixelHeight:26,
      depth:.93,skew:team?.1488:-.1488,ballRadius:g.ball/g.bodyScale};
    if(gk.dive||s.owner===gk||pose.dive)pose.ball=point(s.ball);
    frame={actor,pose,contact:gk.contact?point(gk.contact):null,b:point(s.ball)};
  }
});
const paint=makeFiveField({},false);
function joints(f){
  const boots=[],hands=[];
  let path,head;
  const c=new Proxy({
    beginPath(){path=[]},moveTo(x,y){path.push({x,y})},lineTo(x,y){path.push({x,y})},
    stroke(){
      for(const pt of path)assert(Number.isFinite(pt.x+pt.y));
      if(this.strokeStyle==='#0c1830')boots.push(path[1]);
      if(path.length===3)hands.push(path[2]);
    },
    ellipse(x,y,w,h){if(w===4.16&&h===4.92)head={x,y}},
    createLinearGradient:()=>({addColorStop:noop})
  },{get:(o,k)=>o[k]??noop});
  drawFootballer(c,f.actor,1,1,f.contact,f.pose);
  assert.equal(hands.length,2);assert.equal(boots.length,2);assert(head);
  return {boots,hands,head,dist:Math.min(...hands.map(q=>distance(q,f.b)))};
}
function shot(offset,height){
  const kid=team===0,s=F.make(kid,0,30,Object.values(Squad.lineup(kid)),333);
  F.start(s);
  const from=s.teams[1-team][9],keeper=s.teams[team][0];
  for(const p of s.players)Object.assign(p,{x:500+3*p.slot,y:200});
  const dir=team?-1:1,start=(team?g.right:g.left)+dir*m*2;
  Object.assign(keeper,{x:start,y:g.mid,vx:0,vy:0});
  Object.assign(s.ball,{x:start+dir*m*9,y:g.mid+offset*m,z:height*m});
  s.owner=null;s.lastTouch=from;s.possession=1-team;s.kickoffTaker=null;
  s.flight={from,receiver:null,kind:'shot',vx:-dir*m*19,vy:0,
    vz:height?4.905*(9/19)*m:0,drag:0,elapsed:0,y:g.mid+offset*m};
  const frames=[],rec=MatchReplay.recorder(s);
  let hit=-1,kind='';
  for(let i=0;i<135;i++){
    F.advance(s,dt);
    if(s.phase!=='play')break;
    rec.tick();
    if(hit<0&&(s.owner===keeper||keeper.parry)){
      hit=i;kind=s.owner?'catch':'parry';
      paint(s,1,true);assert(!frame.pose.gloves);
    }
    paint(s,1,false);
    frames.push(frame);
    if(hit>=0&&i-hit>68)break;
  }
  return {frames,hit,kind,rec,s,keeper};
}
let catches=0,parries=0,plants=0;
for(team of [0,1])for(const side of [-1,1]){
  for(const [offset,height] of [[0,0],[.5,.65],[.5,1.3],[1.6,.65],[1.65,1.8]]){
    const {frames,hit,kind,rec,s,keeper}=shot(side*offset,height);
    assert(hit>0);
    const jointsByStep=frames.map(joints);
    const impact=jointsByStep[hit];
    // A 67-unit player must not jump a body length in one 120 Hz step,
    // even on the second catch after a high ball comes back down.
    for(const [i,q] of jointsByStep.entries()){
      if(!i)continue;
      const before=jointsByStep[i-1];
      assert(distance(q.head,before.head)<12,'head stays with the torso');
      for(let hand=0;hand<2;hand++)assert(distance(q.hands[hand],before.hands[hand])<14);
    }
    if(kind==='catch'){
      catches++;
      assert(impact.dist<7);
      assert(jointsByStep[hit+20].dist<7,'hold through the cushion');
      assert(!keeper.contact);
      if(!height){
        assert(impact.head.y>-20&&jointsByStep[hit-1].head.y>-20);
        assert(jointsByStep.at(-1).head.y<-48);
      }
    }else{
      parries++;
      assert(impact.dist<10);
      const anchor=frames[hit].pose.gloves;
      const later=frames[hit+8].pose.gloves;
      assert.equal(anchor.age,0);
      assert.equal(later.x,anchor.x);assert.equal(later.y,anchor.y);
      assert(distance(frames[hit+8].b,frames[hit].b)>7);
      assert(!keeper.parry);
      // During the first tenth of a second on the ground, one palm
      // and the rear toe stay planted relative to the sliding player.
      // The other boot tucks under him. Exclude a loose ball coming
      // back to the gloves, which calls for a second reach instead.
      const from=hit+28,to=hit+40;
      if(frames.slice(from,to+1).every(f=>f.pose.gloves?.follow===0)){
        plants++;
        const motion=key=>[0,1].map(j=>Math.max(...jointsByStep.slice(from,to+1)
          .map(q=>distance(q[key][j],jointsByStep[from][key][j]))));
        const hands=motion('hands'),boots=motion('boots');
        assert(Math.min(...hands)<.5&&Math.max(...hands)>7,'load one palm');
        assert(Math.min(...boots)<.5&&Math.max(...boots)>12,'step under the chest');
        for(let i=hit+1;i<=to;i++)
          assert(distance(jointsByStep[i-1].head,jointsByStep[i].head)<6,'cushion the landing');
      }
    }
    // Close the recorder after this save so we can seek into its lead-in.
    // The clip is < 1 s before the line at the instant of the save.
    s.phase='goal';s.scorer=1-team;s.goals.push({team:1-team,num:9});
    rec.tick();
    const clip=rec.clips.get(0),play=MatchReplay.player({},clip);
    const sample=clip.frames.find(f=>f.at>=hit+12);
    const landing=clip.frames.find(f=>f.at>=hit+38);
    for(const at of [sample.at,landing.at,hit,landing.at,sample.at]){
      play.draw(play.duration-2*(clip.line-at)*dt);
      const a=joints(frame),b=jointsByStep[at];
      assert(distance(a.head,b.head)<.01);
      assert(distance(a.hands[0],b.hands[0])<.01);
    }
  }
}
assert(catches>=8&&parries>=4&&plants>=4);
console.log('✓ XI keeper approaches, '+catches+' catches, '+parries+' parries, '+plants+' palm plants, recovery and replay seeks');
