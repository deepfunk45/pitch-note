// Exercise projected labels and real pointer handlers, without a browser or image snapshots.
import assert from 'node:assert/strict';
globalThis.window=new EventTarget();
for(const name of ['squad','match-roles','soccer','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics','five','broadcast','five-field','play-touch','five-input'])
  await import('./'+name+'.js');
const {Squad,MatchRoles,Five,Broadcast}=window;
const figures=[],tags=[];
const noop=()=>{};
const ctx={
  save:noop,restore:noop,setTransform:noop,scale:noop,translate:noop,drawImage:noop,
  beginPath(){this.tag=null},closePath:noop,moveTo:noop,lineTo:noop,ellipse:noop,fill:noop,
  stroke(){if(this.tag)this.tag.border=this.strokeStyle},
  setLineDash:noop,putImageData:noop,
  getImageData:(x,y,w,h)=>({data:new Uint8Array(w*h*4)}),
  createImageData:(w,h)=>({data:new Uint8Array(w*h*4)}),
  roundRect(x,y,w,h){this.tag={x:x+w/2,y:y+h/2,w,h,text:[]};tags.push(this.tag)},
  fillText(str){tags.at(-1).text.push(str)}
};
window.drawStadium=window.drawMatchBall=noop;
window.drawFootballer=(c,p,t,scale)=>figures.push({p,scale});
window.Match={icon:()=>''};
window.PlayPad=()=>({reset:noop,poll:()=>({connected:false,down:[]})});
globalThis.document={createElement:()=>({getContext:()=>ctx}),querySelector:()=>null};
class Surface extends EventTarget{
  constructor(width,height){
    super();this.clientWidth=width;this.clientHeight=height;
    this.dataset={};this.classList={toggle:noop};this.style={};
  }
  getContext(){return ctx}
  getBoundingClientRect(){return {left:14,top:7,width:this.clientWidth,height:this.clientHeight}}
  focus(){}setPointerCapture(){}
  at(x,y){
    const {width:w,height:h}=this.getBoundingClientRect();
    const logical=this.height*1000/this.width,k=Math.min(w/1000,h/logical);
    return {clientX:14+w/2+(x-500)*k,clientY:7+h/2+(y-logical/2)*k};
  }
  tap(x,y){
    for(const event of ['pointerdown','pointerup'])
      this.dispatchEvent(Object.assign(new Event(event),this.at(x,y),{button:0,pointerId:7}));
  }
}
const pad=new Surface(),actions=new Surface();
actions.children=['through','shoot','pass','dash'].map(fiveKey=>({dataset:{fiveKey},classList:{toggle:noop}}));
pad.querySelector=name=>name==='.actions'?actions:new Surface();

function render(draw,s,t=1){
  tags.length=figures.length=0;
  draw(s,t,false);
  if(Broadcast.view(s.kid,true)==='wide')assert.equal(figures.length,22);
  for(const [i,a] of tags.entries()){
    assert.ok(a.x>a.w/2&&a.x<1000-a.w/2&&a.y>a.h/2&&a.y<draw.lens.height-a.h/2);
    for(const b of tags.slice(0,i))
      assert.ok(Math.abs(a.x-b.x)>(a.w+b.w)/2||Math.abs(a.y-b.y)>(a.h+b.h)/2);
  }
}
function match(kid,level){
  const s=Five.make(kid,level,30,Object.values(Squad.lineup(kid)),982);
  Five.start(s);return s;
}
for(const kid of [false,true]){
  assert.equal(Broadcast.view(kid,true),'follow');
  assert.equal(Broadcast.view(kid),'follow');
  Broadcast.select(kid,'wide');
  assert.match(Broadcast.options(kid,true),/data-lens="wide" aria-pressed="true"/);
  for(const [width,height] of [[320,270],[390,320],[850,312],[1000,640]]){
    const canvas=new Surface(width,height),s=match(kid,0);
    const draw=window.makeFiveField(canvas,kid);
    const input=window.FiveInput({canvas,pad,s,enabled:()=>true,pause:noop,change:noop});
    render(draw,s);
    assert.equal(tags.length,11);
    for(const {p,scale} of figures){
      const a=Broadcast.project(p.source);
      assert.ok(Math.abs(a.x-p.x)<1e-6&&Math.abs(a.y-p.y)<1e-6);
      assert.ok(Math.abs(scale-a.k*window.PitchScale.bodyScale)<1e-6);
    }
    for(const tag of [...tags]){
      const player=Broadcast.touch(canvas,canvas.at(tag.x,tag.y)).badge;
      assert.equal(player.team,0);
      assert.deepEqual(tag.text,[MatchRoles.code(player.slot),String(player.num)]);
      if(player===s.user)continue;
      canvas.tap(tag.x,tag.y);
      assert.equal(s.flight?.receiver,player);
      Object.assign(s,match(kid,2));render(draw,s,2);
      const q=s.teams[0][player.slot];
      const p=figures.find(f=>f.p.source===q).p;
      canvas.tap(p.x,p.y-32*p.k);
      assert.equal(s.flight?.receiver,q);
      Object.assign(s,match(kid,0));render(draw,s,3);
    }
    s.showRoles=false;render(draw,s);
    for(const tag of tags){
      const player=Broadcast.touch(canvas,canvas.at(tag.x,tag.y)).badge;
      assert.deepEqual(tag.text,[String(player.num)]);
    }
    const g=window.PitchScale;
    const goal=Broadcast.project({x:g.right+g.netDepth/2,y:g.mid-g.corner});
    canvas.tap(goal.x,goal.y);assert.equal(s.flight.kind,'shot');
    Object.assign(s,match(kid,1),{showRoles:true});
    s.possession=1;s.owner=s.teams[1][9];input.poll();
    render(draw,s);
    const marked=tags.filter(a=>a.border==='#98edff');
    assert.equal(marked.length,1);
    const {x,y}=marked[0],candidate=Broadcast.touch(canvas,canvas.at(x,y)).badge;
    assert.equal(candidate,Five.nextDefender(s));
    Five.change(s);assert.equal(s.user,candidate);
    for(const tag of tags){
      const player=Broadcast.touch(canvas,canvas.at(tag.x,tag.y)).badge;
      if(!player.gk){canvas.tap(tag.x,tag.y);assert.equal(s.user,player)}
    }
    Broadcast.select(kid,'follow');
    assert.equal(Broadcast.view(kid,true),'follow');
    render(draw,s,4);
    for(const tag of tags){
      const player=Broadcast.touch(canvas,canvas.at(tag.x,tag.y)).badge;
      assert.equal(tag.text[0],MatchRoles.code(player.slot));
    }
    Broadcast.select(kid,'wide');
    // In focus mode keep both ends of a pass, but leave unlabelled shirts
    // available to the very same pitch tap and defensive switch handlers.
    const markedPlayers=()=>tags.map(a=>Broadcast.touch(canvas,canvas.at(a.x,a.y)).badge);
    Object.assign(s,match(kid,0),{focusLabels:true});
    const receiver=s.teams[0][7],other=s.teams[0][6];
    s.hint={kind:'pass',receiver};render(draw,s,5);
    assert.deepEqual(markedPlayers(),[s.user,receiver]);
    for(const [i,p] of markedPlayers().entries())assert.deepEqual(tags[i].text,[String(p.num)]);
    const marker=figures.find(f=>f.p.source===other).p;
    canvas.tap(marker.x,marker.y-32*marker.k);
    assert.equal(s.flight?.receiver,other);
    Object.assign(s,match(kid,1),{focusLabels:true});
    s.possession=1;s.owner=s.teams[1][9];input.poll();render(draw,s,6);
    assert.deepEqual(markedPlayers(),[s.user,Five.nextDefender(s)]);
    const switchTag=tags[1],defender=Five.nextDefender(s);
    canvas.tap(switchTag.x,switchTag.y);assert.equal(s.user,defender);
  }
  // Both orientations should show nearby support and allow direct taps
  // to a suggested player even when that player is outside the view.
  {
    Broadcast.select(kid,'follow');
    const canvas=new Surface(370,396),s=match(kid,0);
    canvas.dataset.xiView='follow';
    const draw=window.makeFiveField(canvas,kid),lens=draw.lens;
    window.FiveInput({canvas,pad,s,enabled:()=>true,pause:noop,change:noop});
    for(const [w,h] of [[370,396],[475,304],[320,256],[370,396]]){
      canvas.clientWidth=w;canvas.clientHeight=h;draw.resize();
      Object.assign(s,match(kid,0));
      s.hint=Five.suggestion(s);render(draw,s);
      assert.equal(lens.height,Math.round(h*1000/w));
      const user=lens.point(s.user);
      const body=user.k*window.PitchScale.height*w/1000;
      assert(body>=18&&body<29);
      for(const slot of [6,7]){
        const p=s.teams[0][slot],q=lens.point(p);
        assert(q.x>0&&q.x<1000&&q.y>0&&q.y<lens.height);
        const pick=Broadcast.touch(canvas,canvas.at(q.x,q.y));
        assert(Math.hypot(pick.x-p.x,pick.y-p.y)<.01);
      }
      s.kickoffTaker=null; // Measure the camera while actually sprinting.
      Five.direction(s,1,0);s.dash=true;
      for(let i=1;i<=60;i++){
        Five.advance(s,1/60);s.hint=Five.suggestion(s);
        render(draw,s,1+i/60);
        assert(Math.abs(lens.point(s.user).y-user.y)*w/1000<3);
      }
      assert(s.user.x>525);
      const far=s.teams[0][10];
      s.focusLabels=w===370;s.hint={kind:'pass',receiver:far};render(draw,s,2.1);
      assert(lens.point(far).y>lens.height);
      const tag=tags.find(a=>Broadcast.touch(canvas,canvas.at(a.x,a.y)).badge===far);
      assert(tag);
      canvas.tap(tag.x,tag.y);
      assert.equal(s.flight?.receiver,far);
      // The direction marker must not disappear when control changes to
      // the distant receiver. The camera is still following the ball.
      render(draw,s,2.1);
      assert.equal(s.user,far);
      assert(lens.point(far).y>lens.height);
      assert(tags.some(a=>Broadcast.touch(canvas,canvas.at(a.x,a.y)).badge===far));
    }
    Broadcast.select(kid,'wide');
  }
  // Play through midfield on a small phone. A compact position tag must
  // still land on the correct shirt when the lines compress.
  const canvas=new Surface(360,300),s=match(kid,1);
  const draw=window.makeFiveField(canvas,kid);
  for(let i=0;i<450;i++){
    if(s.phase==='play'){
      s.press=s.possession===1;s.dash=true;
      if(s.user===s.owner){
        if(s.user.x>650&&s.held>.18)Five.kick(s,'shoot',.96);
        else if(s.held>.35&&s.user.x<500)Five.kick(s,'pass',.8,{x:1,y:Math.sin(s.clock*4)});
        else Five.direction(s,1,(344-s.user.y)/215);
      }else Five.direction(s,0,0);
    }
    Five.advance(s,1/30);
    if(s.phase!=='play')continue;
    render(draw,s,1+i/30);
    const slots=new Set();
    for(const tag of tags){
      const p=Broadcast.touch(canvas,canvas.at(tag.x,tag.y)).badge;
      assert.equal(tag.text[0],MatchRoles.code(p.slot));
      slots.add(p.slot);
    }
    assert.equal(slots.size,11);
  }
}
console.log('✓ XI projected role labels, shirt numbers, cameras, mobile picks, keeper passes and defender changes');
