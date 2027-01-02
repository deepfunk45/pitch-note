// Three original miniature stadium views for the broadcast settings.
// The drawing is SVG, including the scoreboard, roof truss and floodlights.
window.Daylight=(()=>{
  'use strict';
  const modes=['day','evening','night'];
  const name=i=>modes[i]||modes[0];
  const labels=kid=>kid?['ひる','ゆうがた','よる']:['昼','夕方','夜'];
  const icon=i=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+[
    '<circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
    '<path d="M4 21h16M1 17h22M7 17a5 5 0 0 1 10 0M12 4v4M3 9l2 2m14 0 2-2"/>',
    '<path d="M20.6 14a9.5 9.5 0 0 1-11-11.3A9.5 9.5 0 1 0 20.6 14Z"/><path fill="currentColor" stroke-width="1" d="M17 2l1.3 3.7L22 7l-3.7 1.3L17 12l-1.3-3.7L12 7l3.7-1.3Z"/>'
  ][i]+'</svg>';
  // One continuous drawing. Reused in the panorama and the three choices.
  const art=modes.map((mode,i)=>{
    const night=i===2,dusk=i===1;
    const [sky,rim,glow,sun,bowl,bank,turf]=[
      ['#1577d7','#a8e7ff','#ffe5a9','#fffbd1','#092957','#21569a','#27996e'],
      ['#7958a8','#ffb16f','#ff8a56','#fff1a9','#172346','#704366','#549547'],
      ['#061330','#144587','#549aff','#defaff','#04142d','#164488','#12856c']
    ][i];
    const x=dusk?144:151,y=dusk?38:20;
    const bankLight=(x,y,angle)=>'<g transform="translate('+x+' '+y+') rotate('+angle+')">'+
      '<path d="M-1 0L-4 38H4L1 0Z" fill="'+bowl+'"/><path d="M-9 -5H10V4H-9Z" fill="'+bank+'"/>'+
      '<path d="M-8 -4H9V3H-8Z" fill="url(#bulbs)"/>'+
      (night||dusk?'<ellipse rx="30" ry="19" fill="url(#light)"/>':'')+'</g>';
    const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 92" preserveAspectRatio="none">'+
      '<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="'+sky+'"/><stop offset=".56" stop-color="'+rim+'"/></linearGradient>'+
      '<radialGradient id="light"><stop stop-color="#fff" stop-opacity=".95"/><stop offset=".32" stop-color="'+sun+'" stop-opacity=".48"/><stop offset="1" stop-color="'+glow+'" stop-opacity="0"/></radialGradient>'+
      '<pattern id="bulbs" width="3" height="3" patternUnits="userSpaceOnUse"><rect width="2.35" height="2.35" rx=".45" fill="'+(night?'#fff':sun)+'"/></pattern>'+
      '<pattern id="stands" width="13" height="6" patternUnits="userSpaceOnUse">'+
      '<rect width="13" height="6" fill="'+bowl+'"/><path d="M0 1H13M0 4H13" stroke="'+bank+'" stroke-width="2"/>'+
      '<path d="M1 1H2M7 4H9M12 1H13" stroke="#9ed5ff"/><path d="M5 1H7M2 4H3" stroke="#ffaf8f"/></pattern></defs>'+
      '<path fill="url(#sky)" d="M0 0H220V92H0Z"/>'+
      (night?'<path d="M75 8h1m33 12h1m-16-3h1m63-8h1m-21 7h1m-75 15h1" stroke="#f5ffff"/>'+
        '<path fill="'+sun+'" d="M139 9a10 10 0 1 0 11 13 11 11 0 0 1-11-13"/>':
        '<circle cx="'+x+'" cy="'+y+'" r="47" fill="url(#light)"/><circle cx="'+x+'" cy="'+y+'" r="9" fill="'+sun+'"/>'+
        '<path d="M7 22l43-6 9 2 35-1-39 5zm52 7 27-3 39-1-34 5zm63 5 35-4 29 2-48 4z" fill="'+sun+'" opacity=".5"/>')+
      '<path d="M0 47L35 37 65 42 94 36 118 41 157 38 182 42 220 35V72H0Z" fill="'+bank+'"/>'+
      bankLight(42,18,6)+bankLight(181,17,-6)+
      '<path d="M0 18Q102 66 220 18V75H0Z" fill="url(#stands)"/>'+
      '<path d="M0 19Q102 67 220 19L220 29Q102 73 0 29Z" fill="'+bowl+'"/>'+
      '<path d="M0 19Q102 67 220 19" fill="none" stroke="'+sun+'" stroke-width="2"/>'+
      '<path d="M0 28Q102 72 220 28" fill="none" stroke="#d7edff" stroke-width="1.7" stroke-dasharray="6 2"/>'+
      '<path d="M0 48Q107 70 220 48M0 63Q107 72 220 63" fill="none" stroke="'+bowl+'" stroke-width="3"/>'+
      '<path d="M0 66Q102 73 220 66" fill="none" stroke="#4acaff" stroke-dasharray="14 3"/>'+
      '<path d="M0 69Q110 72 220 69V92H0Z" fill="'+turf+'"/>'+
      '<path d="M0 75H220M0 85H220" stroke="#002e2b" opacity=".22" stroke-width="5"/>'+
      '<g fill="none" stroke="#deffed" stroke-width="1"><path d="M0 73H220M110 73V92"/><ellipse cx="110" cy="86" rx="29" ry="5"/></g></svg>';
    return 'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")';
  });
  const style=i=>' style=\'--stadium-art:'+art[i]+'\'';
  function controls(kid,id){
    const label=kid?'いつ あそぶ？':'試合の時間帯';
    return '<div class="sky-list" role="group" aria-label="'+label+'"><strong>'+label+'</strong><div>'+
      modes.map((mode,i)=>'<button type="button" data-choice="lighting" value="'+i+'" aria-pressed="'+(id===i)+'"'+style(i)+'>'+
        '<span>'+icon(i)+labels(kid)[i]+'</span></button>').join('')+'</div></div>';
  }
  function banner(kid,id){
    const when=labels(kid)[id],label=kid?'いつ あそぶ？':'時間帯を変更';
    return '<button type="button" data-sky-options aria-label="'+label+'　'+when+'"'+style(id)+'>'+
      '<span>'+icon(id)+when+'<svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true">'+
      '<path d="m5 3 5 5-5 5" fill="none" stroke="currentColor" stroke-width="2"/></svg></span></button>';
  }
  return {name,controls,banner,artwork:i=>art[i]||art[0]};
})();
