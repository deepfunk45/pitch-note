// Pitch data is expressed as percentages from the upper left. All attacks go right.
window.paintPitch = function paintPitch(data, kid) {
  const px = x => 34 + x * 7.2, py = y => 24 + y * 4.52;
  const end = '<path d="M34 114H148V386H34 M34 187H74V313H34 M148 195Q208 250 148 305 M34 36Q46 36 46 24 M34 464Q46 464 46 476"/><circle cx="110" cy="250" r="2.2" fill="white"/><rect x="16" y="215" width="18" height="70" rx="2" fill="url(#net)"/>';
  const radius = kid ? 33 : 21;
  const tokens = data.players.map(([name,team,x,y],n)=>{
    const long = name.length>=3;
    const size = kid ? (name.length===4?15:long?19:23) : (long?15:18);
    const role = team ? '相手' : 'マリノス';
    const token = team
      ? '<rect x="-'+radius+'" y="-'+radius+'" width="'+(2*radius)+'" height="'+(2*radius)+'" rx="'+(kid?14:11)+'"'
      : '<circle r="'+radius+'"';
    return '<g class="man" data-n="'+n+'" style="transform:translate('+px(x)+'px,'+py(y)+'px)" '+(kid?'':'tabindex="0" role="button" aria-label="'+role+' '+name+' の説明"')+'>'+
      '<g class="piece"><circle r="'+(radius+8)+'" fill="transparent"/>'+
      token+' transform="translate(0 3)" fill="#052846" opacity=".38" />'+
      token+' stroke="#ffffff" stroke-width="3" fill="url(#'+(team?'away':'home')+')" />'+
      '<text text-anchor="middle" fill="white" font-size="'+size+'" y="'+(size*.36)+'" font-weight="800">'+name+'</text></g></g>';
  }).join('');
  return '<svg class="field" viewBox="0 0 788 500" aria-label="マリノスが右に攻める戦術ボード" role="group">'+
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
    const trim=close(c,d)?Math.min(size*.48,kid?35:25):0;
    const headX=c-u*trim,headY=d-v*trim;
    const col=kind==='run'?'#ffea83':'#fff';
    return '<g transform="translate('+headX+' '+headY+') rotate('+Math.atan2(v,u)*180/Math.PI+')" fill="'+col+'" stroke-linejoin="round">'+
      '<path d="M'+(-size+trim)+' 0H-7" fill="none" stroke="'+col+'" stroke-width="4.2" '+(kind==='pass'?'stroke-dasharray="10 7"':'')+'/>'+
      '<path d="M1 0 -15 -8 -12 0 -15 8Z"/></g>';
  }).join('');
  const offside=data.title==='オフサイド' && index===1
    ? '<rect x="538" y="24" width="216" height="452" fill="#ffab5280"/><path d="M538 24V476" stroke="#ffed96" stroke-width="4" stroke-dasharray="10 6"/>' : '';
  board.querySelector('.routes').innerHTML=offside+paths;
};
