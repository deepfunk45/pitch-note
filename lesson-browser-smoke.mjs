// Run against an isolated local or published copy with PITCH_URL set.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync,mkdirSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const base=process.env.PITCH_URL||'http://127.0.0.1:3000/';
const dir=process.env.PITCH_CAPTURES;
if(dir)mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||
  (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),headless:true});
const devices=[['phone',390,844],['wide',844,390],['small',320,568],
  ['compact',568,320],['tablet',768,1024],['desktop',1366,768]];
async function run(name,width,height){
  const touch=name!=='desktop';
  const page=await browser.newPage({viewport:{width,height},locale:'ja-JP',hasTouch:touch,
    isMobile:touch,serviceWorkers:'block',reducedMotion:name==='small'?'reduce':'no-preference'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(20000);
  const act=selector=>page.locator(selector)[touch?'tap':'click']();
  const show=async(target,selector)=>{
    await page.evaluate(h=>{location.hash=h},target);
    await page.waitForSelector(selector);
    await page.evaluate(async()=>{
      await document.fonts.ready;
      const anim=document.getAnimations().filter(a=>a.effect.getTiming().iterations===1);
      await Promise.allSettled(anim.map(a=>a.finished));
    });
  };
  const snap=async label=>{
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' '+label);
    if(dir)await page.screenshot({path:dir+'/'+name+'-'+label+'.png',animations:'disabled'});
  };
  try{
    await page.goto(base+'#study/tactics');
    for(const c of ['tactics','kids','intro','advanced']){
      const id='#study/'+c;
      await show(id,'.track-choice [aria-current][href="'+id+'"]');
      const metrics=await page.evaluate(()=>{
        const rgb=v=>v.match(/[\d.]+/g).map(Number);
        const lum=color=>{
          const [r,g,b]=rgb(color).map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);
          return .2126*r+.7152*g+.0722*b;
        };
        function contrast(e){
          let parent=e;
          while(parent&&rgb(getComputedStyle(parent).backgroundColor)[3]===0)parent=parent.parentElement;
          const a=lum(getComputedStyle(e).color),b=lum(getComputedStyle(parent).backgroundColor);
          return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
        }
        const all=key=>Array.from(document.querySelectorAll(key));
        const links=all('#main a,#main button');
        const call=document.querySelector('.lesson-start'),r=call.getBoundingClientRect();
        return {
          min:Math.min(...all('.track-choice a,.track-choice small,.chapter h2,.chapter a,.lesson-start').map(contrast)),
          count:all('.chapter a').length,
          clipped:links.filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>el.innerText),
          small:links.filter(el=>el.offsetHeight<40||el.offsetWidth<40).map(el=>el.innerText),
          action:[r.top,r.bottom,call.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))],
          motion:getComputedStyle(document.querySelector('.lesson-field')).animationName
        };
      });
      const tag=name+' '+c+' '+JSON.stringify(metrics);
      assert.equal(metrics.count,12,tag);
      assert(metrics.min>=4.5,tag);
      assert.deepEqual(metrics.clipped,[],tag);
      assert.deepEqual(metrics.small,[],tag);
      assert(metrics.action[0]>=0&&metrics.action[1]<=height&&metrics.action[2],tag);
      if(name==='small')assert.equal(metrics.motion,'none');
      await snap(c);
      await act('.next-study');await page.waitForSelector('.scene-panel');
      await act('.next-scene');await page.waitForSelector('.step[data-step="1"][aria-pressed=true]');
      await act('#nav .nav-study');
      await page.waitForSelector('.next-study[href="#learn/'+c+'/1/step1"] .lesson-field[data-frame="1"]');
      await act('.next-study');
      await page.waitForSelector('.step[data-step="1"][aria-pressed=true]');
    }
    await show('#match/tactics','.five-lobby [data-config=try]');
    const fit=await page.locator('.five-lobby .config-nav button:visible').evaluateAll(list=>list.every(b=>
      b.scrollWidth<=b.clientWidth+1&&b.offsetHeight>=40));
    assert(fit,name+' setup tabs');await act('[data-config=try]');
    await page.waitForSelector('[data-try=chip]');await snap('practice');
    await show('#play/tactics/8','.game-progress');
    const tools=await page.evaluate(()=>{
      const read=e=>e.getBoundingClientRect();
      const m=read(document.querySelector('.mission'));
      const p=read(document.querySelector('.game-progress')),q=read(document.querySelector('.game-tools'));
      return {apart:p.right<=q.left+1&&(p.bottom<=m.top+1||(p.right<=m.left+1&&q.left>=m.right-1)),
        small:[...document.querySelectorAll('.game-meta button,.mission button')].filter(e=>e.offsetWidth&&
          (e.offsetWidth<40||e.offsetHeight<40)).map(e=>e.outerHTML.slice(0,100))};
    });
    assert(tools.apart,name+' separate instruction and controls');
    assert.deepEqual(tools.small,[],name+' '+JSON.stringify(tools));
    await snap('exercise');
    await act('.game-tools [data-game=pause]');await page.waitForSelector('.resume-btn');
    await act('.resume-btn');await page.waitForSelector('.pause-layer',{state:'hidden'});
    assert.deepEqual(errors,[]);
    console.log('✓',name,'4 courses, contrast, scene, resume, preparation and drill controls');
  }finally{await page.close()}
}
try{
  const selected=process.argv.slice(2);
  for(const params of devices)if(!selected.length||selected.includes(params[0]))await run(...params);
}finally{await browser.close()}
