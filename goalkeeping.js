// An optional one-on-one from the keeper's point of view. The same posts,
// whole-ball goal line and moving-ball contact tests as the regular drills apply.
window.Goalkeeping=(()=>{
  'use strict';
  const title=['GKセーブ','キーパーに ちょうせん'];
  const goal=['開始を押し、蹴ったら上下でコースに入ろう。','スタート！ けったら うえか したを おそう。'];
  function setup(s){
    const g=s.gk;
    s.keeperMode=true;s.blues=[g];s.players=[g,s.owner];
    s.first=s.user=g;
    g.y=344;g.home={x:g.x,y:g.y};
    const a=s.owner;
    a.x=542+(s.seed%57);a.y=342;
    a.home={x:a.x,y:a.y};
    s.saveSide=0;
    s.shotSide=s.flip?-1:1;
    s.strikeX=419+(s.seed%43);
  }
  function start(s){
    if(s.keeperMode&&!s.end)s.started=true;
  }
  function dive(s,side){
    if(!s.keeperMode||s.end||!s.flight||s.saveSide||!side)return;
    s.saveSide=Math.sign(side);
  }
  function advance(s,dt,attach,follow,kick,fly){
    if(!s.flight){
      const a=s.owner;
      follow(a,{x:s.strikeX,y:342},s.kid?158:212,dt);
      attach(s);
      if(a.x<=s.strikeX+.01){
        kick(s,344+s.shotSide*(s.mark?69:61),0,true);
        s.flight.speed=((s.kid?244:339)+s.rank*(s.kid?14:24))*(s.live?1:.72);
      }
      return;
    }
    if(Math.abs(s.input.y)>.32)dive(s,s.input.y);
    if(s.saveSide)follow(s.gk,{x:s.gk.x,y:344+s.saveSide*62},199,dt);
    fly(s,dt);
  }
  // The example waits until the direction is visible. Its second step starts
  // from that exact frame, including when stepping backwards in the viewer.
  function plan(s){
    const say=(a,b)=>s.kid?b:a;
    const a={action:'ready',label:say('開始を押す','スタートを おす'),tip:say('蹴るまで中央で待とう。','けるまで まんなかで まとう。'),
      origin:{x:s.owner.x,y:344},target:{x:s.strikeX,y:344},frames:0};
    start(s);
    while(!s.flight&&a.frames<130){window.Soccer.advance(s,1/60);a.frames++}
    for(let i=0;i<16;i++){window.Soccer.advance(s,1/60);a.frames++}
    const side=s.shotSide,up=side<0;
    const b={action:'dive',side,label:say((up?'上':'下')+'を押す',(up?'うえ':'した')+'を おす'),
      tip:say('最初の入力で方向が決まるよ。','ボールが くる ほうへ！'),
      origin:{x:s.gk.x,y:344},target:{x:s.gk.x,y:344+side*62},frames:0};
    dive(s,side);
    while(!s.end&&b.frames<150){window.Soccer.advance(s,1/60);b.frames++}
    return s.end?.win?{steps:[a,b],result:s.end.kind}:null;
  }
  return {title,goal,setup,start,dive,advance,plan};
})();
