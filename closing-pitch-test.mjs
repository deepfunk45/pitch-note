// The last frame is a presentation of an immutable match, even after a
// resize or an immediate skip. Observe projected players and actual joints.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
globalThis.Path2D=class {};
for(const n of ['soccer','squad','match-roles','five-ai','referee','ball-control','five',
  'players','broadcast','five-field'])await import('./'+n+'.js');
const noop=()=>{},near=(a,b)=>assert(Math.abs(a-b)<1e-6);
const paths=[],ovals=[],actors=[];
let tags=0,path;
const ctx=new Proxy({
  getImageData:(x,y,w,h)=>({data:new Uint8Array(w*h*4)}),
  createImageData:(w,h)=>({data:new Uint8Array(w*h*4)}),
  createLinearGradient:()=>({addColorStop:noop}),
  beginPath(){path=[]},moveTo(x,y){path.push({x,y})},lineTo(x,y){path.push({x,y})},
  stroke(){paths.push(path)},ellipse(x,y){ovals.push({x,y})},fillText(){tags++}
},{get:(o,k)=>o[k]??noop});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
globalThis.drawStadium=globalThis.drawMatchBall=noop;
function pose(outcome){
  paths.length=ovals.length=0;
  drawFootballer(ctx,{dx:1,dy:0,team:0,num:11},2,1,null,{eleven:true,pixelHeight:25,reaction:1,outcome});
  const hands=paths.filter(p=>p.length===3).map(p=>p[2].y);
  assert.equal(hands.length,2);
  return {head:ovals.at(-1).y,hands};
}
const win=pose(1),drawn=pose(0),loss=pose(-1);
assert(win.hands.every(y=>y<win.head-3),'winners raise both arms');
assert(drawn.hands.every(y=>y>drawn.head+15),'arms resting on a draw');
assert(loss.head>drawn.head+6,'losing side bows');

globalThis.drawFootballer=(c,p,t,k,hit,pose)=>actors.push({p,t,k,pose});
for(const xi of [true,false])for(const result of [-1,0,1])for(const reduced of [true,false]){
  const canvas={clientWidth:860,clientHeight:370,dataset:{immersive:'true',xiView:'follow'},getContext:()=>ctx};
  const s=Five.make(false,1,30,xi?Object.values(Squad.lineup(false)):[],711);
  Five.start(s);
  Object.assign(s.user,{vx:xi?47:123,speed:.75});
  s.score=[1+result,1];s.phase='end';
  for(const item of [s,s.ball,s.stats,...s.stats,s.players,...s.players])Object.freeze(item);
  const render=makeFiveField(canvas,false);
  render(s,8,reduced);
  const camera=()=>[render.lens.x,render.lens.y,render.lens.zoom];
  const start=camera();
  function shot(t){
    actors.length=tags=0;
    render.finish(s,t,reduced);
    assert.equal(tags,0);
    for(const {p,pose} of actors){
      assert(Number.isFinite(p.x+p.y+p.speed+p.step));
      assert.equal(pose.outcome,p.team?-result||0:result);
    }
    return actors.find(a=>!a.p.team&&a.p.slot===s.user.slot).p;
  }
  const first=shot(0);
  start.forEach((v,i)=>near(v,camera()[i]));
  const mid=shot(.18),end=shot(3.8),final=camera();
  assert.equal(end.speed,0);
  assert(actors.every(a=>a.pose.reaction===1));
  if(reduced){
    assert.deepEqual(start,final);near(first.x,end.x);
  }else{
    assert(first.speed>mid.speed&&mid.speed>0);
    assert(final[2]>start[2]);
  }
  // Direct skip and resize must not accumulate additional pan or drift.
  const skipped=makeFiveField(canvas,false);
  skipped(s,8,reduced);skipped.finish(s,3.8,reduced);
  final.forEach((v,i)=>near(v,[skipped.lens.x,skipped.lens.y,skipped.lens.zoom][i]));
  render.resize();near(shot(3.8).x,end.x);
}
console.log('✓ Full-time pitch, result gestures, continuous framing, skip, resize and reduced motion');

// A goal at the end of added time has no intervening kick-off. Verify
// the last display copies and camera feed directly into the closing shot.
for(const team of [0,1])for(const tie of [false,true]){
  const s=Five.make(false,1,30,Object.values(Squad.lineup(false)),711);
  Five.start(s);
  const hero=s.teams[team][9],dir=team?-1:1,net=team?82:918;
  Object.assign(s,{phase:'goal',half:2,clock:60,phaseTime:1.62,scorer:team,kickoffTaker:null,
    possession:team,owner:null,flight:{kind:'shot',from:hero,vx:dir*170,vy:0}});
  s.score[team]=1;s.score[1-team]=+tie;
  s.goals.push({team,num:hero.num,clock:60});
  Object.assign(hero,{x:net-dir*112,y:330});
  Object.assign(s.user,{x:net-dir*107,y:300});
  Object.assign(s.ball,{x:net,y:350,z:0});
  const canvas={clientWidth:920,clientHeight:500,dataset:{immersive:'true',xiView:'follow'},getContext:()=>ctx};
  const draw=makeFiveField(canvas,false);
  const scene=(t)=>{
    actors.length=0;
    if(t==null)draw(s,9,false);else draw.finish(s,t,false);
    const item=actors.find(a=>a.p.team===team&&a.p.slot===hero.slot);
    return {position:[item.p.x,item.p.y,draw.lens.zoom,draw.lens.x,draw.lens.y],pose:item.pose};
  };
  const last=scene();
  assert(last.pose.hero);
  s.phase='end';s.phaseTime=0;
  const frozen=JSON.stringify([s.players,s.score,s.stats,s.ball]);
  for(const frame of [scene(),scene(0)]){
    last.position.forEach((value,i)=>near(value,frame.position[i]));
    assert.equal(frame.pose.hero,true);
  }
  const end=scene(3.8);
  assert.equal(end.pose.outcome,tie?0:1);
  assert.equal(JSON.stringify([s.players,s.score,s.stats,s.ball]),frozen);
}
console.log('✓ Added-time winner and equaliser continue through the final whistle');
