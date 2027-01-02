// Exercise the actual match and practice renderers at several viewport shapes.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['squad','match-roles','soccer','goalkeeping','five-ai','referee','ball-physics',
  'impact','ball-control','body-physics','net-physics','five','broadcast','five-field','arena'])
  await import('./'+name+'.js');

let ball;
const noop=()=>{};
const ctx={
  save:noop,restore:noop,setTransform:noop,scale:noop,translate:noop,rotate:noop,drawImage:noop,
  beginPath:noop,closePath:noop,moveTo:noop,lineTo:noop,stroke:noop,fill:noop,setLineDash:noop,
  fillRect:noop,roundRect:noop,fillText:noop,strokeText:noop,putImageData:noop,
  ellipse(x,y,w,h){assert(w>=0&&h>=0&&Number.isFinite(x+y+w+h))},
  getImageData:(x,y,w,h)=>({data:new Uint8Array(w*h*4)}),
  createImageData:(w,h)=>({data:new Uint8Array(w*h*4)}),
  createLinearGradient:()=>({addColorStop:noop})
};
globalThis.document={createElement:()=>({getContext:()=>ctx})};
window.drawStadium=window.drawFootballer=noop;
window.drawMatchBall=(c,x,y,angle,r)=>{ball={x,y,r}};
const surface=()=>({
  dataset:{},clientWidth:390,clientHeight:250,getContext:()=>ctx,
  getBoundingClientRect(){return {left:19,top:6,width:this.clientWidth,height:this.clientHeight}}
});
const sizes=[[1920,1080],[844,390],[2560,720],[1024,768]];
const logical=(w,h)=>Math.round(1000*h/w);
function visible(p,height,pad=0){
  assert(p.x>=pad&&p.x<=1000-pad&&p.y>=pad&&p.y<=height-pad,
    JSON.stringify({p,height,pad}));
}
function pick(canvas,point,p){
  const q=point(p),box=canvas.getBoundingClientRect();
  const h=1000*canvas.height/canvas.width,k=Math.min(box.width/1000,box.height/h);
  const tap=Broadcast.touch(canvas,{
    clientX:box.left+box.width/2+(q.x-500)*k,clientY:box.top+box.height/2+(q.y-h/2)*k
  });
  assert(Math.hypot(tap.x-p.x,tap.y-p.y)<1e-6);
  assert(Math.abs(tap.scale-k*q.k)<1e-6);
}
function resize(canvas,draw,w,h){
  canvas.clientWidth=w;canvas.clientHeight=h;draw.resize();
}
for(const kid of [false,true]){
  for(const xi of [false,true]){
    const canvas=surface(),draw=makeFiveField(canvas,kid),lens=draw.lens;
    const make=()=>{
      const s=Five.make(kid,1,30,xi?Object.values(Squad.lineup(kid)):[],987);
      Five.start(s);return s;
    };
    const game=make();
    if(xi)canvas.dataset.xiView='follow';
    resize(canvas,draw,844,390);draw(game,1,false);
    assert.equal(lens.height,640);
    canvas.dataset.immersive='true';
    draw(game,2,false);
    assert.equal(lens.height,logical(844,390));
    for(const [w,h] of sizes){
      const height=logical(w,h);
      resize(canvas,draw,w,h);
      for(const [mode,reduce] of [['follow',false],['wide',false],['follow',true]]){
        Broadcast.select(kid,mode);draw(game,3,reduce);
        assert.equal(lens.height,height);
        assert.equal(canvas.height,canvas.width*height/1000);
        visible(ball,height,ball.r);
        const points=[game.user,game.ball];
        if(mode==='wide'||reduce){
          assert.equal(lens.zoom,Math.min(1,height/640));
          points.push(...game.players);
          for(const x of [0,1000])for(const y of [0,640])
            visible({x:lens.x+x*lens.zoom,y:lens.y+y*lens.zoom},height);
        }else assert(lens.zoom>=1&&640*lens.zoom>=height);
        for(const p of points){
          visible(lens.point(p),height);
          pick(canvas,lens.point,p);
        }
      }
      if(xi){
        const g=PitchScale;
        for(const drill of ['pk','fk','corner','loft']){
          const s=make();Five.practice(s,drill);draw(s,4,false);
          visible(ball,height,ball.r);visible(lens.point(s.user),height);
          for(const y of [g.goalTop,g.goalBottom]){
            const post={x:g.right,y};
            visible(lens.point(post),height);pick(canvas,lens.point,post);
          }
        }
      }
    }
    // Exercise player handovers and fast clearances on an ultrawide screen.
    // XI pans to the new player over 235 ms and must never lose the ball.
    resize(canvas,draw,2560,720);draw(game,5,false);
    let user=game.user,age=0;
    for(let i=0;i<960;i++){
      if(game.phase==='play'){
        game.press=game.possession===1;game.dash=true;
        if(game.user===game.owner&&game.held>.4)Five.kick(game,game.user.x>650?'shoot':'pass',.8,{x:1,y:0});
        else Five.direction(game,1,0);
      }
      Five.advance(game,1/30);game.hint=Five.suggestion(game);
      lens.move(game,5+(i+1)/30,false);
      if(user!==game.user){user=game.user;age=0}
      if(game.phase!=='play')continue;
      const b=lens.point(game.ball);
      b.y-=((xi?game.radius:0)+(game.ball.z||0))*b.k;
      visible(b,lens.height,game.radius*b.k);
      // In XI the camera can follow a long pass before the receiver comes
      // into frame. Require both on the approach, even on a 32:9 screen.
      const f=game.flight;
      const distant=xi&&f?.kind==='pass'&&f.receiver===user&&f.travel<.8*f.range&&
        Math.hypot(user.x-game.ball.x,user.y-game.ball.y)>8*PitchScale.unit;
      if(!xi||++age>8&&!distant)visible(lens.point(user),lens.height);
    }
    delete canvas.dataset.immersive;
    resize(canvas,draw,390,400);draw(game,5,false);
    assert.equal(lens.height,xi?logical(390,400):640);
    pick(canvas,lens.point,game.user);
    if(xi){
      // The ordinary match can use the vertical space between the two
      // control panels without entering fullscreen or stretching a tap.
      const live=make();
      canvas.dataset.fitPitch='true';
      Broadcast.select(kid,'follow');
      for(const [w,h] of [[540,270],[915,544],[954,802],[720,748]]){
        resize(canvas,draw,w,h);draw(live,6,false);
        assert.equal(lens.height,logical(w,h));
        visible(ball,lens.height,ball.r);
        pick(canvas,lens.point,live.user);
        pick(canvas,lens.point,live.teams[0][6]);
      }
      canvas.dataset.xiView='wide';
      resize(canvas,draw,860,550);draw(live,7,true);
      assert.equal(lens.height,640);
    }
  }
  const canvas=surface(),render=makeArena(canvas,kid);
  for(let type=0;type<=8;type++){
    const s=Soccer.make(type,7143,kid,1,true);
    canvas.dataset.immersive='true';
    for(const [w,h] of sizes){
      resize(canvas,render,w,h);
      const height=logical(w,h);
      for(const t of [1,0]){
        render(s,t);
        assert.equal(canvas.height,canvas.width*height/1000);
        visible(ball,height,ball.r);
        for(const p of [...s.players,{x:type===8?50:950,y:265},{x:type===8?50:950,y:423}]){
          visible(render.point(p),height);
          pick(canvas,render.point,p);
        }
      }
    }
    delete canvas.dataset.immersive;render(s,2);
    assert.equal(canvas.height,canvas.width*.64);
  }
}
// The action buttons can cover the lower post on compact phones and on
// phones with a landscape safe area. Disconnect/reconnect must restore framing.
for(const [w,h,right,top] of [[844,390,184,232],[667,375,134,241]]){
  for(const mode of ['practice','five','fk','corner']){
    const canvas=surface(),practice=mode==='practice',xi=!practice&&mode!=='five';
    canvas.dataset.immersive='true';
    const draw=practice?makeArena(canvas,false):makeFiveField(canvas,false);
    const point=practice?draw.point:draw.lens.point;
    const s=practice?Soccer.make(2,7143,false,1,true):
      Five.make(false,1,30,xi?Object.values(Squad.lineup(false)):[],987);
    if(!practice){
      Five.start(s);
      if(xi)Five.practice(s,mode);
      else s.ball.x=s.user.x=740;
    }
    resize(canvas,draw,w,h);
    const g=PitchScale;
    const post=xi?{x:g.right+g.netDepth/2,y:g.goalBottom}:{x:950,y:practice?423:395};
    const paint=(reduced=false)=>practice?draw(s,reduced?0:1):draw(s,1,reduced);
    const check=p=>{
      const q=point(p);
      visible(q,logical(w,h));pick(canvas,point,p);
      assert(q.x*w/1000<=w-right+.001||q.y*w/1000<=top+.001,JSON.stringify({mode,w,q}));
    };
    paint();
    const normal=point(post);
    canvas.dataset.padRight=String(right);canvas.dataset.padTop=String(top);draw.resize();
    paint();check(post);check(s.user);check(s.ball);
    if(practice)for(const p of s.players)visible(point(p),logical(w,h));
    const corrected=point(post);
    paint();assert.deepEqual(point(post),corrected);
    delete canvas.dataset.padRight;delete canvas.dataset.padTop;draw.resize();
    paint();assert.deepEqual(point(post),normal);
    canvas.dataset.padRight=String(right);canvas.dataset.padTop=String(top);draw.resize();
    paint(true);check(post);
    const fixed=point(post);
    s.ball.x=s.user.x=900;s.ball.y=s.user.y=585;
    paint(true);assert.deepEqual(point(post),fixed);
  }
}
console.log('✓ Fullscreen matches and drills, landscape resize, goals, touch, wide and reduced motion');
