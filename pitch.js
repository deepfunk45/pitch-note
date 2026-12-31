// The release and reception of a pass are different moments.
// These comparisons change just the release frame (blue attacks to the right).
window.offsideExample = function offsideExample(lesson,id) {
  const players=lesson.players.map(row=>row.slice());
  const fw=players.find(p=>p[0]==='FW' && !p[1]);
  const mf=players.find(p=>p[0]==='MF' && !p[1]);
  const line=players.filter(p=>p[1]).map(p=>p[4]).sort((a,b)=>b-a)[1];
  fw[4]=id===1 ? line : line+8;
  const balls=lesson.balls.slice(), steps=lesson.steps.slice();
  if(id===3){
    mf[4]=line+10;mf[5]=66;mf[6]=line+12;mf[7]=66;
    balls[1]=[line+15,66];
  }
  steps[1]=[
    lesson.steps[1],
    'FWは相手の2人目と横並び。ここからパスを受けてもオフサイドにならない。',
    'FWは相手の2人目とボールの両方より先。そこにいるだけなら反則ではないが、このパスを直接受けると反則。',
    'FWはDFより先でも、ボールより後ろ。ここからパスを受けてもオフサイドにならない。'
  ][id];
  const target=balls[2];
  steps[2]=[
    lesson.steps[2],
    '蹴る瞬間は横並び。そこから走ってパスを受けたので、このプレーは続けられる。',
    '蹴る瞬間にオフサイドの位置だったFWが、パスに直接触れた。ここでオフサイドの反則。',
    '蹴る瞬間はボールより後ろ。DFより前でパスを受けても、このプレーは続けられる。'
  ][id];
  return {...lesson,players,balls,steps,routes:[[],[],[[...balls[1],...target,'pass']]]};
};

// A transfer question can describe a different decision point. Don't draw
// the original run/pass arrows over a changed starting position.
window.quizDiagram=function quizDiagram(lesson,phase) {
  if(!phase)return lesson.focus?{...lesson,routes:[[],[],[]]}:lesson;
  if(lesson.title==='オフサイド')return window.offsideExample(lesson,2);
  const {frame,moves,extra,ball}=lesson.transfer;
  if(!moves && !extra && ball===undefined)return lesson;
  const players=lesson.players.map(p=>p.slice()), balls=lesson.balls.slice();
  for(const [n,x,y] of moves||[])players[n].splice(2+frame*2,2,x,y);
  for(const [code,team,x,y] of extra||[])players.push([code,team,x,y,x,y,x,y]);
  if(ball!==undefined)balls[frame]=ball;
  return {...lesson,players,balls,routes:[[],[],[]]};
};
// Pitch data is expressed as percentages from the upper left. All attacks go right.
window.paintPitch = function paintPitch(data, kid, fixed=false) {
  const px = x => 34 + x * 7.2, py = y => 24 + y * 4.52;
  const end = '<path d="M34 114H148V386H34 M34 187H74V313H34 M148 195Q208 250 148 305 M34 36Q46 36 46 24 M34 464Q46 464 46 476"/><circle cx="110" cy="250" r="2.2" fill="white"/><rect x="16" y="215" width="18" height="70" rx="2" fill="url(#net)"/>';
  const radius = kid ? 33 : 21;
  const tokens = data.players.map(([name,team,x,y],n)=>{
    const long = name.length>=3;
    const size = data.focus ? 29 : kid ? (name.length===4?15:long?19:23) : (long?15:18);
    const role = team ? (kid?'あいて':'相手') : 'マリノス';
    const interactive = !fixed && (!kid || data.focus);
    const highlight = data.focus===name && !team;
    const token = team
      ? '<rect x="-'+radius+'" y="-'+radius+'" width="'+(2*radius)+'" height="'+(2*radius)+'" rx="'+(kid?14:11)+'"'
      : '<circle r="'+radius+'"';
    return '<g class="man" data-n="'+n+'" style="transform:translate('+px(x)+'px,'+py(y)+'px)" '+(interactive?'tabindex="0" role="button" aria-label="'+role+' '+name+(kid?' の やくわり':' の説明')+'"':'')+'>'+
      '<g class="piece"><circle r="'+(radius+8)+'" fill="transparent"/>'+
      token+' transform="translate(0 3)" fill="#052846" opacity=".38" />'+
      token+' stroke="'+(highlight?'#ffe560':'#ffffff')+'" stroke-width="'+(highlight?7:3)+'" fill="url(#'+(team?'away':'home')+')" />'+
      '<text text-anchor="middle" fill="white" font-size="'+size+'" y="'+(size*.36)+'" font-weight="800">'+name+'</text></g></g>';
  }).join('');
  return '<svg class="field" viewBox="0 0 788 500" aria-label="'+(kid?'サッカーの ず':'マリノスの戦術ボード')+'" role="group">'+
    '<defs>'+
      '<linearGradient id="grass" x2="0" y2="1"><stop stop-color="#168564"/><stop offset=".55" stop-color="#14805e"/><stop offset="1" stop-color="#0e7357"/></linearGradient>'+
      '<linearGradient id="home" x2="0" y2="1"><stop stop-color="#2771ff"/><stop offset="1" stop-color="#0742d4"/></linearGradient>'+
      '<linearGradient id="away" x2="0" y2="1"><stop stop-color="#ff8c49"/><stop offset="1" stop-color="#d64716"/></linearGradient>'+
      '<pattern id="net" patternUnits="userSpaceOnUse" width="6" height="6"><path d="M0 0H6V6" fill="none" stroke="white" stroke-width="1" opacity=".8"/></pattern>'+
      '<pattern id="cut" width="120" height="10" patternUnits="userSpaceOnUse" x="34"><rect width="60" height="10" fill="#ffffff" opacity=".052"/></pattern>'+
      '<filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".84" numOctaves="2" stitchTiles="stitch"/></filter>'+
    '</defs>'+
    '<rect width="788" height="500" fill="url(#grass)"/><rect width="788" height="500" fill="url(#cut)"/><rect width="788" height="500" filter="url(#grain)" opacity=".087"/>'+
    '<g stroke="#edfff2" fill="none" stroke-width="2.25" opacity=".76"><path d="M34 24H754V476H34Z M394 24V476"/><circle cx="394" cy="250" r="64"/><circle cx="394" cy="250" r="3.3" fill="#fff"/>'+end+'<g transform="translate(788 0) scale(-1 1)">'+end+'</g></g>'+
    '<g class="routes"></g>'+tokens+
    '<g class="ball" pointer-events="none"><circle cy="3" r="11.8" fill="#001d24" opacity=".35"/><circle r="11.5" fill="#fff" stroke="#19314a" stroke-width="1.4"/><path d="M0-5 5-1 3 4H-3L-5-1Z M-3-11 0-8 4-11 M10-6 8-2 11 1 M10 6 5 7 4 10 M-10 6-5 7-4 10 M-10-6-8-2-11 1" fill="#132337" stroke="#132337"/></g></svg>';
};
window.setPitchStep = function setPitchStep(board,data,index,kid) {
  const px=x=>34+x*7.2, py=y=>24+y*4.52;
  const transform = (el,x,y)=> {el.style.transform='translate('+px(x)+'px,'+py(y)+'px)'};
  const previous=Number(board.dataset.lastFrame);
  const comparison=['マンツーマンとゾーン','戦術の相性'].includes(data.title);
  const cut=(comparison && (previous===2 || index===2)) || Math.abs(previous-index)>1;
  board.dataset.lastFrame=String(index);
  board.classList.toggle('no-motion',cut);
  board.querySelectorAll('.man').forEach((el,n)=>{
    const row=data.players[n];
    transform(el,row[2+index*2],row[3+index*2]);
  });
  const orb=board.querySelector('.ball'),ball=data.balls[index];
  orb.style.opacity=ball?1:0;
  if(ball) {
    // Leave the labels legible even when a teammate is very close to the ball.
    let [x,y]=ball;
    const positions=data.players.map(p=>[p[index*2+2],p[index*2+3]]);
    const distance=([i,j])=>Math.hypot((x-i)*7.2,(y-j)*4.52);
    const closest=positions.sort((p,q)=>distance(p)-distance(q))[0];
    const d=distance(closest), gap=kid?54:37;
    if(d>0 && d<gap) {
      x=closest[0]+(x-closest[0])*gap/d;
      y=closest[1]+(y-closest[1])*gap/d;
    }
    transform(orb,x,y);
  }
  const paths = data.routes[index].map(([x,y,ex,ey,kind])=>{
    const a=px(x),b=py(y),c=px(ex),d=py(ey);
    const size=Math.hypot(c-a,d-b);
    if(size<2) return '';
    const u=(c-a)/size,v=(d-b)/size;
    const close=(sx,sy)=>data.players.some(p=>Math.hypot(sx-px(p[2+2*index]),sy-py(p[3+2*index])) < (kid?32:22));
    const atBall=ball && kind==='pass' && Math.hypot(c-px(ball[0]),d-py(ball[1]))<10;
    const trim=Math.min(size*.48,close(c,d)?(kid?44:27):atBall?14:0);
    const headX=c-u*trim,headY=d-v*trim;
    const col=kind==='run'?'#ffea83':'#fff';
    return '<g transform="translate('+headX+' '+headY+') rotate('+Math.atan2(v,u)*180/Math.PI+')" fill="'+col+'" stroke-linejoin="round">'+
      '<path d="M'+(-size+trim)+' 0H-7" fill="none" stroke="'+col+'" stroke-width="4.2" '+(kind==='pass'?'stroke-dasharray="10 7"':'')+'/>'+
      '<path d="M1 0 -15 -8 -12 0 -15 8Z"/></g>';
  }).join('');
  let guide='';
  if((data.title==='オフサイド'||data.guide==='line') && index===1){
    const second=data.players.filter(p=>p[1]).map(p=>p[4]).sort((a,b)=>b-a)[1];
    const x=px(Math.max(50,second,ball[0]));
    guide='<rect x="'+x+'" y="24" width="'+(754-x)+'" height="452" fill="#ffab5270"/><path d="M'+x+' 24V476" stroke="#ffed96" stroke-width="4" stroke-dasharray="10 6"/>';
  } else if(data.title==='ハーフスペース'||data.guide==='lanes'){
    guide=[20,60].map(y=>'<rect x="34" y="'+py(y)+'" width="720" height="90.4" fill="#fce471" opacity=".27"/>').join('')+
      [20,40,60,80].map(y=>'<path d="M34 '+py(y)+'h720" fill="none" stroke="#fff9af" stroke-width="2.5" stroke-dasharray="9 6"/>').join('');
  }
  // On a phone the difference between touching and crossing the line is
  // only a few pixels. Magnify the actual position, with the same scale.
  if(data.title==='ゴールをねらえ' && index===2){
    const cx=157+(px(ball[0])-px(100))*3.8;
    guide='<g aria-hidden="true"><rect x="53" y="42" width="221" height="146" rx="14" fill="#0a6346" stroke="white" stroke-width="3"/>'+
      '<path d="M157 46V184" stroke="#fff" stroke-width="7"/><path d="M161 47h93v136h-93Z" fill="url(#net)" opacity=".55"/>'+
      '<g transform="translate('+cx+' 115) scale(3.8)">'+orb.innerHTML+'</g></g>';
  }
  board.querySelector('.routes').innerHTML=guide+paths;
};
