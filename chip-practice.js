// A side view of the actual first shot. Distances from the goal line
// are horizontal, heights show the centre of the ball above the pitch.
window.ChipPractice=(()=>{
  'use strict';
  const keeper='<g fill="#ffb87c"><circle cy="-31" r="4"/>'+
    '<path d="M-5 -25H5V-11H-5Z"/><path d="M-4 -23l-6 -7M4 -23l5 -9M-3 -14L-7 -2M3 -14L7 -2" stroke="#ffb87c" stroke-width="4" stroke-linecap="round"/></g>';
  function entry(kid){
    return '<button class="chip-entry" data-try="chip" type="button"><span>'+
      'ループシュート'+'<small>'+(kid?'キーパーを こえよう':'飛び出したGKの頭上へ')+'</small></span>'+
      '<svg viewBox="0 0 150 68" aria-hidden="true"><path d="M2 61H148M119 61V30H138L147 61" fill="none" stroke="white" stroke-width="2"/>'+
      '<path d="M9 56Q60 -35 125 49" stroke="#ffdf67" stroke-width="2.5" stroke-dasharray="5 4" fill="none"/>'+
      '<circle cx="55" cy="14" r="6" fill="white" stroke="#062248" stroke-width="2"/>'+
      '<g transform="translate(74 61)">'+keeper+'</g></svg></button>';
  }
  const fmt=value=>Number(value.toFixed(2));
  function watch(s){
    const g=window.PitchScale,m=g.unit,b=s.ball,k=s.teams[1][0];
    let current,stopped=false,peak=0,near,gap=Infinity,speed;
    const points=[];
    function tick(){
      if(stopped)return;
      const f=s.flight;
      if(!current){
        if(f?.kind!=='shot'||f.from.team)return;
        current=f;speed=s.lastShotKmh;
      }
      if(current!==f||f.bounces||s.phase!=='play'){
        stopped=true;return;
      }
      const x=(g.right-b.x)/m,z=(b.z+g.ball)/m,d=Math.hypot(k.x-b.x,k.y-b.y);
      if(d<gap){near=(g.right-k.x)/m;gap=d}
      peak=Math.max(peak,z);
      points.push({x,z});
    }
    function result(kid){
      if(points.length<2)return '';
      const end=points[points.length-1];
      const distance=Math.max(8,points[0].x,near);
      const scale=Math.min(18,302/distance,94/Math.max(peak,2.5));
      const x=n=>fmt(325-n*scale),y=n=>fmt(110-n*scale);
      const path=points.filter((p,i)=>!(i%3)||p===end).map(p=>x(p.x)+','+y(p.z)).join(' ');
      const title=current.chip?'ループ':'シュート';
      return '<div class="chip-chart"><div><strong>'+title+'</strong><span>'+speed+' km/h</span><span>'+
        (kid?'たかさ ':'最高点 ')+peak.toFixed(1)+' m</span></div>'+
        '<svg viewBox="0 0 376 124" aria-hidden="true"><path fill="#0d525a" d="M0 110H376V124H0Z"/>'+
        '<path d="M0 110H376" stroke="#92ded5" stroke-width="2"/>'+
        '<path d="M325 110V'+y(2.44)+'H'+x(-1.1)+'L'+x(-2.2)+' 110Z" fill="#93e4e622" stroke="#edfaff" stroke-width="2"/>'+
        '<g transform="translate('+x(near)+' 110) scale('+fmt(1.78*scale/35)+')">'+keeper+'</g>'+
        '<polyline points="'+path+'" fill="none" stroke="#ffdf67" stroke-width="3" stroke-dasharray="5 5" stroke-linecap="round"/>'+
        '<circle cx="'+x(end.x)+'" cy="'+y(end.z)+'" r="5" fill="white" stroke="#001b36" stroke-width="2"/></svg></div>';
    }
    function tip(kid,success,command){
      const text=(a,b)=>kid?b:a;
      if(!current?.chip)return command+text('で、前に出たGKの頭上を狙えます。','で キーパーの うえを ねらおう。');
      if(success)return text('GKが前に出たら、頭上を越すチャンス。ゴールの近くにいるときは低いシュートも試そう。',
        'ゴール！ キーパーが まえに きたら、また ねらってみよう。');
      if(current.goalZ+2*g.ball>=g.goalHeight)return text('ボールが高く上がりました。次は早めに離して、バーの下へ。',
        'たかく あがったね。つぎは はやめに はなそう。');
      if(s.stats[1].saves)return text('GKが追いつきました。もう少し長く押して、山なりのボールで越してみよう。',
        'キーパーが とめたね。もうすこし ながく おしてみよう。');
      return text('ゴールの枠を見て、シュートの方向を合わせよう。','つぎは ゴールの まんなかを ねらおう。');
    }
    return {tick,tip,result};
  }
  return {watch,entry};
})();
