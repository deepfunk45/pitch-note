import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['broadcast','squad','goalkeeping','soccer','five-ai','five'])await import('./'+name+'.js');
const {makeLens,touch,playerDistance,select}=Broadcast;
let scenes=0;
const close=(a,b)=>assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<1e-6);
const inFrame=(q,x,top,bottom)=>assert.ok(q.x>=x&&q.x<=1000-x&&q.y>=top&&q.y<=640-bottom);
function check(m,s){
  const u=m.point(s.user);
  inFrame(u,15,70*u.k,10);
  inFrame(m.point(s.ball),12,11,11);
  if(s.hint?.receiver){
    const a=m.point(s.hint.receiver);
    inFrame(a,10,50*a.k,20);
  }
  close(m.inverse(u.x,u.y),s.user);
  scenes++;
}
for(const kid of [true,false]){
  select(kid,'follow');
  for(const [width,height] of [[390,300],[828,305],[1000,640]]){
    const canvas={getBoundingClientRect:()=>({left:12,top:5,width,height})};
    const scale=Math.min(width/1000,height/640);
    const pick=(x,y)=>touch(canvas,{clientX:12+width/2+(x-500)*scale,clientY:5+height/2+(y-320)*scale});
    const m=makeLens(true,kid,false,canvas);
    const s=Five.make(kid,1,30,[],755);Five.start(s);
    for(const [mode,reduced] of [['follow',false],['wide',false],['follow',true]]){
      select(kid,mode);m.move(s,2,reduced);
      assert.equal(m.zoom>1,mode==='follow'&&!reduced);
      for(const p of [...s.players,s.ball,{x:950,y:293},{x:950,y:395}]){
        const q=m.point(p);
        close(pick(q.x,q.y),p);
        assert.ok(playerDistance(canvas,p,pick(q.x,q.y-32*q.k))<1e-6);
      }
    }
    const fixed=makeLens(false,kid,true);
    fixed.move(s,3,false);
    assert.equal(fixed.zoom,1);
  }
  for(let n=0;n<9;n++){
    const s=Five.make(kid,n%3,30,[],422+n);Five.start(s);
    const m=makeLens(true,kid);
    for(let i=0;i<850;i++){
      if(s.phase==='play'){
        s.press=s.possession===1;s.dash=true;
        if(s.user===s.owner){
          const p=s.user;
          if(p.x>650&&s.held>.18)Five.kick(s,'shoot',.96);
          else if(s.held>.4&&p.x<500)Five.kick(s,'pass',.8,{x:1,y:0});
          else Five.direction(s,1,(344-p.y)/215);
        }else Five.direction(s,0,0);
      }
      Five.advance(s,1/30);s.hint=Five.suggestion(s);m.move(s,1+i/30,false);
      if(s.phase==='play')check(m,s);
    }
  }
  for(let type=0;type<=8;type++)for(let seed=1;seed<=80;seed++){
    const s=Soccer.make(type,seed*15471,kid,1,true);
    const m=makeLens(false,kid);m.move(s,1,false);check(m,s);
    for(const p of s.players){
      const q=m.point(p);inFrame(q,15,65*q.k,10);
    }
  }
}
select(true,'wide');assert.equal(Broadcast.view(false),'follow');
console.log('OK: camera framing, touch projection, reduced motion and profiles, '+scenes+' scenes');
