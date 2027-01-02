// Keep the last line intact when fullbacks become wing-backs and the
// holding midfielder becomes the middle of a back three.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const n of ['soccer','squad','formations','five-ai','referee','ball-physics','impact',
  'ball-control','body-physics','net-physics','five'])await import('./'+n+'.js');
const F=Five,P=PitchScale,m=P.unit;
function game(id,plan){
  const s=F.make(false,1,30,Object.values(Squad.lineup(false)),556);
  Formations.set(s,id);F.setPlan(s,plan);F.start(s);
  s.kickoffTaker=null;
  return s;
}
for(const id of Formations.ids)for(const side of [-1,1])for(const plan of F.plans){
  const s=game(id,plan),a=s.bySlot[0],wing=a[side<0?8:10],back=a[side<0?1:4];
  const far=a[side<0?4:1],central=a[5],three=id===2;
  const name=Formations.read(id).name+' side '+side+' plan '+plan;
  const place=(p,d,w)=>Object.assign(p,{x:P.right-d*m,y:P.mid+side*w*m});
  s.owner=s.user=wing;
  place(wing,29.6,22);place(s.ball,29,22);place(back,32,27);
  place(far,41,-21);place(central,48,0);place(a[2],44,-12);place(a[3],44,12);
  BallControl.acquire(s,wing,null,true);
  for(const q of s.teams[1].slice(1))place(q,6+q.slot,2*q.slot-12);
  function run(expected,reason){
    FiveAI.mark(s);
    assert.equal(s.overlap?.runner===back,expected,name+' '+reason);
    if(expected){
      const t=FiveAI.target(s,back);
      assert(t.x>s.ball.x&&side*(t.y-s.ball.y)>4*m);
      assert(t.x<Referee.offsideLine(s,0));
    }
  }
  run(true,'all covered');
  place(far,23,-21);run(three,'opposite flank ahead');
  place(far,41,-21);place(central,23,0);run(!three,'slot 5 ahead');
  place(central,48,0);
  for(const i of [2,3]){
    const p=a[i],x=p.x;
    p.x=s.ball.x+3*m;run(false,'outside CB '+i+' ahead');
    p.x=x;run(true,'outside CB '+i+' recovered');
  }
  // Rebuild the active list after a red. Use the same slots as the pitch
  // even though the index of the remaining players has now changed.
  const sent=three?central:a[2];
  s.pendingCards.push({player:sent,reason:'serious',direct:true});
  assert.equal(Referee.issue(s)[0],sent);
  a[sent.slot]=null;F.rebuild(s);
  assert(!s.players.includes(sent));run(false,'missing centre back');
}

// Isolate one eligible marker. The two closest players are already
// pressing and covering. A distant check short must not pull a centre
// back out of the line, but a wing-back can still follow the same run.
for(const id of Formations.ids)for(const side of [-1,1]){
  const flank=side<0?1:4;
  for(const slot of [2,3,5,flank])for(const gap of [7,13]){
    const s=game(id,1),[blue,red]=s.bySlot;
    F.setDefense(s,1);
    s.possession=1;s.owner=red[6];s.user=blue[9];s.space=0;
    const place=(p,d,w)=>Object.assign(p,{x:P.left+d*m,y:P.mid+side*w*m});
    for(const p of blue.slice(1))place(p,29+p.slot%3,5*p.slot-26);
    for(const p of red.slice(1))place(p,78+p.slot%3,5*p.slot-26);
    place(red[6],65,23);place(s.ball,64.4,23);
    place(blue[8],63,21);place(blue[9],61,19);
    const lane=slot===flank?15:0;
    place(red[9],55,lane);place(blue[slot],55-gap,lane);
    BallControl.acquire(s,red[6],null,true);
    FiveAI.mark(s);
    assert(s.marking?.highLine);
    assert.equal(s.marking.press,blue[8]);assert.equal(s.marking.cover,blue[9]);
    const back=Formations.group(id,slot)==='DF';
    const follows=s.marking.lanes[slot]===red[9];
    assert.equal(follows,gap===7||!back,Formations.read(id).name+' slot '+slot+' gap '+gap+'m');
  }
}
console.log('✓ Back three and four, both wings, overlap cover after a red, short and long high-press assignments');

// The diagram follows the same active line. The two wing-backs do not
// contribute to the count in a 3-4-3, even if both drop behind the ball.
for(const n of ['match-roles','match-board'])await import('./'+n+'.js');
for(const id of Formations.ids){
  const s=game(id,0),a=s.bySlot[0],line=Formations.read(id).rows[0];
  s.ball.x=510;
  for(const p of a.slice(1))p.x=p.slot===2?550:310+4*p.slot;
  const lead={setAttribute(){}};
  const pitch={clientWidth:360,clientHeight:218,querySelector:()=>lead,querySelectorAll:()=>[]};
  const check=()=>{
    const before=JSON.stringify([s.players,s.ball]);
    const active=line.filter(i=>a[i]),n=active.length;
    for(const kid of [false,true]){
      const html=MatchBoard.inspect(kid,s,9,true);
      assert(html.includes((n-1)+' / '+n));
      assert(html.includes(kid?'ボールの うしろのDF':'ボールより後ろのDF'));
      assert(!MatchBoard.inspect(kid,s,9,false).includes('xi-line-key'));
    }
    MatchBoard.fit({querySelector:()=>pitch},s);
    assert.doesNotMatch(lead.innerHTML,/NaN|undefined/);
    const points=lead.innerHTML.match(/data-back-line[^>]*>\s*<polyline points="([^"]+)"/)[1].split(' ');
    assert.equal(points.length,n);
    const slots=active.slice().sort((i,j)=>a[i].y-a[j].y);
    for(const [j,dot] of points.entries()){
      const p=a[slots[j]],[x,y]=dot.split(',').map(Number);
      assert(Math.abs(x-360*(.07+.86*(p.x-P.left)/(P.right-P.left)))<1e-5);
      assert(Math.abs(y-218*(.09+.82*(p.y-P.top)/(P.bottom-P.top)))<1e-5);
    }
    assert.equal(JSON.stringify([s.players,s.ball]),before);
  };
  check();
  const sent=a[id===2?5:4];
  s.pendingCards.push({player:sent,reason:'serious',direct:true});
  Referee.issue(s);a[sent.slot]=null;F.rebuild(s);
  check();
}
console.log('✓ Snapshot lines and counts follow every formation, including a missing defender');
