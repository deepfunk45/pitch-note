// The camera owns projection. This layer moves only the TV graphics.
// Decide from the measured panel bounds so a rotation, zoom, notch or
// different player name doesn't require a second set of screen coordinates.
window.LiveHUD=(()=>{
  'use strict';
  function mount(shell){
    const strip=shell.querySelector('.five-strip');
    shell.classList.add('on-air');
    const badge=document.createElement('div');
    badge.className='air-portrait';badge.setAttribute('aria-hidden','true');
    strip.prepend(badge);
    const avatars=new Map();
    const score=shell.querySelector('.five-score');
    let last,side;
    return s=>{
      if(s.user!==last){
        last=s.user;
        const member=last.member;
        if(member&&window.PlayerPortrait){
          if(!avatars.has(member.num)){
            const view=document.createElement('div');
            view.innerHTML=PlayerPortrait.render(member,{small:true});
            avatars.set(member.num,view.firstElementChild);
          }
          badge.replaceChildren(avatars.get(member.num));
        }
      }
      const active=s.phase==='play'?(s.possession?'away':'home'):'';
      if(active!==side){
        score.dataset.side=side=active;
      }
    };
  }
  const overlap=(panel,p,extra=0,x=panel.x)=>{
    if(!p||p.d!=null&&p.d<.15)return false;
    return Math.abs(p.x-x)<panel.w/2+extra+p.r&&p.bottom>panel.y-panel.h/2-extra&&
      p.top<panel.y+panel.h/2+extra;
  };
  function field(pt,s){
    const dots=[];
    function protect(src,z,actor){
      if(!src)return;
      const q=pt(src),lift=pt.atHeight?.(src,z);
      if(!q||q.x<0||q.x>1000)return;
      const y=lift?lift.y:q.y-z*q.k;
      if(actor)dots.push({x:q.x,top:y-6,bottom:q.y+7,r:Math.max(8,q.k*4),d:q.d});
      else dots.push({x:lift?.x??q.x,top:y-12,bottom:y+12,r:12,d:q.d});
    }
    protect(s.ball,(s.ball.z||0)+s.radius,false);
    const h=window.PitchScale.height;
    protect(s.user,h,true);
    if(s.owner!==s.user)protect(s.owner,h,true);
    const player=s.flight?.receiver||s.aim?.receiver||s.hint?.receiver;
    if(player&&player!==s.user&&player!==s.owner)protect(player,h,true);
    return dots;
  }
  // Move the notes only when an alternative is clear. Keep controls
  // anchored under a pressed thumb. All geometry is in lens coordinates.
  function create(){
    let until=0,prev;
    const dimmed=new Set();
    function reset(){
      if(prev){prev.classList.remove('air-away');prev=null}
      for(const el of dimmed)el.classList.remove('air-fade');
      dimmed.clear();until=0;
    }
    function protect(s,t,pt,panels){
      if(!s.eleven||s.phase!=='play'||s.drill||s.replay){
        const moved=!!prev;reset();return moved;
      }
      const dots=field(pt,s);
      let moved=false;
      for(const box of panels){
        const el=box.panel;
        if(!el?.classList)continue;
        const isPlayer=el.classList.contains('five-strip');
        const tools=el.classList.contains('five-tools');
        const isControl=tools||el.classList.contains('actions')||el.classList.contains('stick');
        let blocked=dots.some(p=>overlap(box,p,dimmed.has(el)?13:4));
        if(isPlayer&&blocked&&t>=until&&!el.matches(':active,:focus-within')&&
           !dots.some(p=>overlap(box,p,18,1000-box.x))){
          const right=!el.classList.contains('air-away');
          el.classList.toggle('air-away',right);
          prev=right?el:null;
          until=t+.88;
          moved=true;
          blocked=false;
        }
        if(blocked&&isControl&&el.matches(':active,:focus-visible'))blocked=false;
        if(dimmed.has(el)!==blocked){
          el.classList.toggle('air-fade',blocked);
          if(blocked)dimmed.add(el);else dimmed.delete(el);
        }
      }
      return moved;
    }
    return {protect,reset};
  }
  return {mount,create};
})();
