// Record the projected geometry without comparing pixels or requiring a browser.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['squad','match-roles','soccer','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five','broadcast','five-field'])
  await import('./'+name+'.js');
const g=PitchScale,noop=()=>{},near=(x,y)=>assert.ok(Math.abs(x-y)<1e-5,x+' vs '+y);
const ellipse=[],tags=[],strokes=[],players=[];
let ball,path;
const ctx={
  save:noop,restore:noop,setTransform:noop,scale:noop,translate:noop,drawImage:noop,
  closePath:noop,fill:noop,setLineDash:noop,putImageData:noop,fillText:noop,fillRect:noop,
  getImageData:(x,y,w,h)=>({data:new Uint8Array(w*h*4)}),
  createImageData:(w,h)=>({data:new Uint8Array(w*h*4)}),
  createLinearGradient:()=>({addColorStop:noop}),
  beginPath(){path=[]},moveTo(x,y){path.push({x,y})},lineTo(x,y){path.push({x,y})},
  stroke(){strokes.push({color:this.strokeStyle,path})},
  ellipse(x,y,r,h){ellipse.push({x,y,r,h})},
  roundRect(x,y,w,h){tags.push({x,y,w,h})}
};
globalThis.document={createElement:()=>({getContext:()=>ctx})};
globalThis.drawStadium=noop;
globalThis.drawFootballer=(c,p,t,k,contact,pose)=>players.push({p,contact,pose});
globalThis.drawMatchBall=(c,x,y,angle,r)=>{ball={x,y,r}};
const visible=q=>q.x>0&&q.x<1000&&q.y>0&&q.y<640;
let frames=0;
for(const kid of [false,true]){
  const canvas={clientWidth:kid?320:830,clientHeight:kid?205:531,getContext:()=>ctx};
  const draw=makeFiveField(canvas,kid),pt=draw.lens.point;
  const s=Five.make(kid,1,30,Object.values(Squad.lineup(kid)),434);
  Five.start(s);
  const show=t=>{
    ellipse.length=tags.length=strokes.length=players.length=0;
    draw(s,t,false);frames++;
    const shadow=pt(s.ball);
    near(ball.x,shadow.x);near(ball.y,shadow.y-(s.ball.z+s.radius)*shadow.k);
    near(ball.r,s.radius*shadow.k);
    assert.ok(visible(ball)&&visible(shadow));
    assert.ok(ellipse.some(q=>q.x===shadow.x&&q.y===shadow.y&&q.r>q.h));
    for(const tag of tags)assert.ok(ball.x+ball.r<tag.x||ball.x-ball.r>tag.x+tag.w||
      ball.y+ball.r<tag.y||ball.y-ball.r>tag.y+tag.h);
  };
  const target=s.teams[0][8];
  target.x=683;target.y=288;
  Five.aim(s,'loft',.76,{},target);
  show(1);
  const curve=strokes.find(q=>q.path.length===33).path;
  const end=pt(s.aim);
  near(curve[0].y,ball.y);near(curve[32].x,end.x);near(curve[32].y,end.y-s.radius*end.k);
  assert.ok(curve[16].y<Math.min(curve[0].y,curve[32].y));
  Five.kick(s,'loft',.76,{},target);
  let high=0;
  for(let frame=1;frame<=180&&s.flight?.loft&&!s.flight.bounces;frame++){
    Five.advance(s,1/60);show(1+frame/60);
    high=Math.max(high,s.ball.z);
    if(s.flight?.loft&&!s.flight.bounces){
      const land=pt(s.flight);
      assert.ok(ellipse.some(q=>q.x===land.x&&q.y===land.y&&q.r>=18));
    }
  }
  assert.ok(high>g.height);
  // A high pass at the far touchline still fits in both views.
  Object.assign(s.ball,{x:500,y:g.top,z:10*g.unit});
  for(const mode of ['wide','follow']){Broadcast.select(kid,mode);show(7)}
  const shooter=s.teams[0][9],keeper=s.teams[1][0];
  s.owner=s.user=shooter;s.flight=null;s.possession=0;
  shooter.x=g.right-11.6*g.unit;shooter.y=g.mid;
  keeper.x=g.right;keeper.y=g.mid;
  Object.assign(s.ball,{x:g.right-11*g.unit,y:g.mid,z:0});
  s.setPiece={x:s.ball.x,y:g.mid,kind:'penalty',team:0};
  show(8);
  assert.equal(players.find(q=>q.p.source===keeper).pose.ready,1);
  for(const y of [g.goalTop,g.goalBottom])assert.ok(visible(pt({x:g.right,y})));
  for(const y of [-.42,.56,.83]){
    Five.aim(s,'shoot',.4,{y});show(8.5);
    const target=pt(s.aim);
    const centre=ellipse.filter(e=>e.r===1&&e.h===1);
    assert.equal(centre.length,1);
    near(centre[0].x,target.x);
    near(centre[0].y,target.y-(s.aim.goalZ+s.radius)*target.k);
  }
  s.setPiece.kind='freeKick';
  shooter.x=g.right-24.6*g.unit;
  s.ball.x=s.setPiece.x=g.right-24*g.unit;
  Five.aim(s,'shoot',1,{});show(9);
  assert.ok(strokes.some(q=>q.path.length===33&&q.color==='#ff775e'));
  s.setPiece=s.aim=null;s.owner=keeper;s.possession=1;
  Object.assign(s.ball,{x:keeper.x-2,y:keeper.y,z:g.unit*1.6});
  keeper.contact={...s.ball};
  show(10);
  const hit=players.find(q=>q.p.source===keeper).contact;
  near(hit.x,ball.x);near(hit.y,ball.y);
}
console.log('✓ XI airborne ball, turf shadow, pass arc, touchdown, labels, goal views and catch over '+frames+' frames');
