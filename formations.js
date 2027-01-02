// A shirt keeps its registration and slot when the coach changes the system.
// Rows are ordered from the left touchline to the right within each line.
window.Formations=(()=>{
  'use strict';
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const systems=[
    {name:'4-3-3',rows:[[1,2,3,4],[6,5,7],[8,9,10]],front:[8,9,10],
      hint:['両翼で幅を取り、中盤の3人で三角形を作る。','みぎと ひだりに ひらこう。なかは さんかく！']},
    {name:'4-2-3-1',rows:[[1,2,3,4],[6,5],[8,7,10],[9]],front:[9],
      board:[[9,50],[28,14],[25,38],[25,62],[28,86],[46,68],[46,32],[65,50],[67,14],[86,50],[67,86]],
      start:[null,null,null,null,null,[304,421],[304,267],[389,344],[401,128],null,[401,560]],
      hint:['中盤の底を2人で守り、トップ下を経由して前へ。','まんなかを ふたりで まもろう。ひとり まえで パスを つなごう。']},
    {name:'3-4-3',rows:[[2,5,3],[1,6,7,4],[8,9,10]],front:[8,9,10],
      board:[[10,50],[53,13],[31,22],[31,78],[53,87],[29,50],[52,38],[52,62],[77,18],[85,50],[77,82]],
      start:[null,[332,116],[219,208],[219,480],[332,572],[205,344],[325,281],[325,407],[432,183],null,[432,505]],
      hint:['両サイドが高く上がり、奪われたら最終ラインへ戻る。','りょうがわから かけあがろう！ とられたら もどろう。']}
  ];
  const ids=Object.freeze(systems.map((_,i)=>i));
  const read=id=>systems[ids.includes(id)?id:0];
  function slots(id){
    const points=read(id).board;
    return points?points.map(([x,y])=>({x,y})):window.Squad.slots;
  }
  function group(id,slot){
    if(slot===0)return 'GK';
    const form=read(id);
    return form.rows[0].includes(slot)?'DF':form.front.includes(slot)?'FW':'MF';
  }
  function kickoff(s,p,taker){
    if(!s.system||p.team||p===taker)return;
    const at=systems[s.system].start[p.slot];
    if(at)[p.x,p.y]=at;
    if(!taker.team){
      // Two short, safe options for the opening pass. The 10 stays
      // outside the centre circle when the other side kicks off.
      const lower=s.system===1?5:7;
      if(p.slot===6||p.slot===lower){
        p.x=431;p.y=p.slot===6?290:398;
      }else if(p.slot===7&&s.system===1){p.x=384;p.y=344}
    }
  }
  function set(s,value){
    const id=s.eleven&&!s.drill&&ids.includes(value)?value:0;
    if(id===(s.system||0))return;
    s.system=id;
    s.rotation=s.marking=s.insideRun=s.overlap=s.wideRuns=null;
    // No repositioning while paused in a live game, including dead balls.
    // The players run to the new spaces using their ordinary acceleration.
    if(s.phase==='ready'&&s.kickoffTaker){
      const taker=s.kickoffTaker;
      for(const p of s.teams[0])if(p!==taker){
        p.x=p.home.x;p.y=p.home.y;
        if(!taker.team&&(p.slot===6||p.slot===7)){
          p.x=431;p.y=p.slot===6?290:398;
        }
        kickoff(s,p,taker);
      }
    }
  }
  // Read the nine's body orientation and the travel of the pass before
  // the trap. A marked player needs a short angle more than a deep run.
  function rotation(s){
    const f=s.flight,nine=s.owner||(f?.kind==='pass'?f.receiver:null);
    const ten=s.bySlot[0][7];
    if(!nine||nine.team||nine.slot!==9||!ten||s.drill||s.kickoffTaker||s.setPiece||
       f?.restart||s.wideRuns||s.ballControl?.corner)return null;
    const now=s.motionTime,old=s.rotation,live=s.owner===nine;
    if(old?.live===live&&now<old.until)return old;
    const m=window.PitchScale.unit,mid=344;
    const at=live?s.ball:f.meet||nine;
    const base=clamp(111+.485*at.x,197,508);
    const deep=at.x<base+26*m&&at.x<window.PitchScale.right-25*m;
    const space=window.Referee.offsideLine(s,0)-at.x;
    const danger=s.teams[1].some(q=>q.recover<=0&&Math.hypot(q.x-at.x,q.y-at.y)<3.4*m);
    const ahead=deep&&space>6.8*m&&(!danger||nine.dx>.42&&s.gamePlan!==1);
    const preferred=Math.abs(at.y-mid)>3*m?-Math.sign(at.y-mid):Math.sign(ten.y-mid)||1;
    let best=-Infinity,side=preferred;
    // Choose the shoulder on which a pass can reach the midfielder.
    for(const flank of [-1,1]){
      const dx=m*(ahead?10:-7),dy=mid+flank*(ahead?7:5)*m-at.y;
      const len=dx*dx+dy*dy;
      let gap=3.5,room=5;
      for(const q of s.teams[1]){
        const x=q.x+q.vx*.19-at.x,y=q.y+q.vy*.19-at.y;
        room=Math.min(room,Math.hypot(x-dx,y-dy)/m);
        const u=clamp((x*dx+y*dy)/len,.27,1);
        gap=Math.min(gap,Math.hypot(x-u*dx,y-u*dy)/m);
      }
      const value=room+gap*1.3+(preferred===flank?1.8:0)+(old?.side===flank?1.2:0);
      if(value>best){best=value;side=flank}
    }
    return {ahead,side,live,until:now+.24};
  }
  function next(s,p,t,own){
    if(!s.system||p.team||p.gk||s.drill||s.setPiece||s.kickoffTaker||
       s.flight?.restart||s.ballControl?.corner||s.owner===p)return t;
    const m=window.PitchScale.unit,i=p.slot,mid=344;
    const bx=s.ball.x,by=(s.ball.y-mid)/m,deep=clamp((450-bx)/240,0,1);
    const side=i===1||i===2||i===6||i===8?-1:1;
    const near=clamp(.5+side*by/24,0,1);
    const wing=i===8||i===10,flank=i===1||i===4,centre=i===2||i===3;
    const base=own?clamp(111+.485*bx,197,508):clamp(84+.42*bx,166,440);
    const keep=s.gamePlan===1,breakaway=s.gamePlan===2;
    const front=clamp((bx-500)/270,0,1),drift=Math.sin((s.motionTime??s.clock)*1.13+i*2.1);
    let x=t.x,y=(t.y-mid)/m;
    if(s.system===1){
      // In a double pivot the near midfielder shows for a return, the
      // other stays behind the ball. The 10 finds the opposite shoulder.
      if(i===5||i===6){
        if(own){
          x=base+m*(11+near*5+drift*1.3);
          if(keep)x=.55*x+.45*clamp(bx-m*(12-6*near),258,598);
          if(breakaway)x+=near*front*4*m;
          y=side*(7.4+near*2)+by*.28+drift;
        }else{
          x=base+m*(8.7+near*2.25);
          y=side*(7.3-deep*1.4)+by*.31;
        }
      }else if(i===7){
        if(own){
          const carrier=s.owner;
          const between=clamp(base+31*m,356,764);
          x=clamp(between+m*(drift*1.8+(breakaway?4:keep?-3:0)),354,768);
          y=clamp(by*.29+drift*4.4,-10,10);
          if(Math.abs(by)>15)y=by*.34;
          const choice=s.rotation;
          if(choice&&!s.wideRuns){
            const at=carrier?s.ball:s.flight?.meet||s.bySlot[0][9]||s.ball;
            if(choice.ahead){
              x=clamp(Math.max(x,at.x+9*m),408,762);
              y=choice.side*(6.5+drift*1.4);
            }else{
              x=clamp(at.x-(s.gamePlan===1?6:8)*m,329,765);
              y=clamp(.35*(at.y-mid)/m+choice.side*5.2,-12,12);
            }
          }else if(carrier?.slot===9){
            // When the nine drops to help, exchange depth. A return pass
            // behind a high striker is still useful in the final third.
            const line=(carrier.x-base)/m;
            if(line<26&&carrier.x<window.PitchScale.right-25*m){
              x=clamp(Math.max(x,carrier.x+9*m),408,762);
              const channel=Math.abs(by)>3?-Math.sign(by):Math.sign(p.y-mid)||1;
              y=channel*(6.5+drift*1.4);
            }else x=clamp(carrier.x-8*m,358,765);
          }
        }else{
          x=base+(breakaway?14:18)*m;y=by*.42;
        }
      }else if(wing){
        if(own){
          x-=m*(1-front)*(near*6+2);
          y+=side*near*(1-front)*1.8;
        }else{
          x=base+m*(breakaway?12:16.5)-near*2*m;
          y=side*(18.5-deep*3)+by*.27;
        }
      }else return t;
    }else{
      // Three staggered stoppers. When a wing-back steps out, the outer
      // centre-back moves across, the middle player protects the goal.
      if(centre){
        x=base+m*((own?2.3:1.2)+(own?3:2)*near);
        y=side*(own?15:12-deep*1.9)+by*.24;
      }else if(i===5){
        x=base-m*(own?1.2:.6);y=by*(own?.16:.21);
      }else if(flank){
        if(own){
          x=base+m*(19+near*8+(keep?-3:breakaway?5:0)+front*6);
          y=side*(25+2.1*near)+by*.045;
        }else{
          x=base+m*(4+near*4-deep*3);
          y=side*(22-deep*5.8)+by*.22;
          t.speed=Math.max(t.speed,181);
        }
      }else if(wing){
        if(own){
          y=side*(14.4+near*2.2-front*2.1)+by*.095+drift;
          x+=m*(2-2.5*near);
        }else{
          y=side*13+by*.3;
          x=base+m*(breakaway?16:22)-3*near*m;
        }
      }else if(i===6||i===7){
        x=base+m*(own?14+near*5+(breakaway?near*6:0):10+near*3);
        y=side*(own?7.6:7.1)+by*.27+drift;
      }else return t;
    }
    if(own){
      if(Math.abs(x-bx)<6*m&&Math.abs(y-by)<6){
        y+=Math.sign(y-by||side)*5;
        x+=Math.sign(x-bx||-1)*3.8*m;
      }
      // Slide a receiving point off a marker without moving the carrier
      // or altering any selected pass, tackle timing or kick power.
      if(i>=6||flank)for(const q of s.teams[1]){
        const dy=y-(q.y-mid)/m,dx=(x-q.x)/m;
        if(Math.abs(dx)>4.7||Math.abs(dy)>4.7)continue;
        const shift=Math.max(0,4.7-Math.hypot(dx,dy));
        y+=Math.sign(dy||side)*shift*.68;
        x+=Math.sign(dx||-1)*m*shift*.38;
      }
      if(!s.flight&&x>500)x=Math.min(x,window.Referee.offsideLine(s,0)-1.3*m);
    }
    t.x=clamp(x,window.PitchScale.left+2,window.PitchScale.right-2);
    t.y=clamp(mid+m*y,window.PitchScale.top+2,window.PitchScale.bottom-2);
    return t;
  }
  return {ids,read,slots,group,kickoff,set,next,rotation};
})();
