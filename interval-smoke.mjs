// Full matches in an isolated browser. Accelerate only the simulation ticks,
// retaining the real touches, commands, score and every recorded flight.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync,mkdirSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const base=process.env.PITCH_URL||'http://127.0.0.1:3000/';
const dir=process.env.PITCH_CAPTURES;
if(dir)mkdirSync(dir,{recursive:true});
const executablePath=process.env.CHROMIUM||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined);
const browser=await chromium.launch({executablePath,headless:true,args:['--disable-gpu']});
const cases={desktop:[1366,768],phone:[390,844,true],wide:[844,390,true],small:[320,568,true,true],
  compact:[667,375],short:[568,320,true],five:[390,844,true,true,true],side5:[844,390,false,false,true]};
async function exercise(name,width,height,kid=false,reduce=false,five=false){
  const touch=width<1100,p=await browser.newPage({locale:'ja-JP',viewport:{width,height},hasTouch:touch,isMobile:touch,
    serviceWorkers:'block',reducedMotion:reduce?'reduce':'no-preference'});
  p.setDefaultTimeout(45000);
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  const act=selector=>p.locator(selector+':visible').first()[touch?'tap':'click']();
  const shot=async label=>{
    const issues=await p.evaluate(()=>{
      const bad=[],box=document.querySelector('.five-panel');
      if(!box?.open)return ['panel closed'];
      if(box.scrollWidth>box.clientWidth+1)bad.push('oversize panel '+box.scrollWidth+'/'+box.clientWidth);
      if(document.documentElement.scrollWidth>innerWidth+1)bad.push('page width');
      for(const e of box.querySelectorAll('.iv-head>*,.iv-score>*,.pb-summary>*,.pb-tip>*,.iv-comparison b,.pb-controls button,.config-nav button,.ft-tabs button,.pb-sides button,.five-go,.xi-coach')){
        if(!e.clientWidth||e.closest('[hidden]'))continue;
        if(e.scrollWidth>e.clientWidth+2)bad.push(e.innerText+' width '+e.scrollWidth+'/'+e.clientWidth);
        if(e.scrollHeight>e.clientHeight+3)bad.push(e.innerText+' height');
      }
      return bad;
    });
    if(dir)await p.screenshot({animations:'disabled',path:dir+'/'+name+'-'+label+'.png'});
    assert.deepEqual(issues,[],name+' '+label);
  };
  async function passes(stage){
    const full=stage==='result';
    await act(full?'[data-ft-tab=passes]':'[data-desk=passes]');
    await p.waitForSelector('.pass-book svg.pb-field');
    const pins=await p.locator('.pb-field [data-pin]').count();
    assert.equal(pins,five?10:22);
    assert.equal(await p.locator('.pb-field .named').count(),2);
    const info=()=>p.locator('.pb-summary').innerText();
    const coords=()=>p.locator('[data-pb-ball]').getAttribute('transform');
    const text=await info(),a=await coords();
    assert(!/undefined|NaN/.test(text+a));
    await act('[data-pb-play]');
    await p.waitForFunction(a=>document.querySelector('[data-pb-ball]').getAttribute('transform')!==a,a);
    await shot(stage+'-pass');
    if(reduce)await act('[data-pb-play]');
    await p.waitForFunction(a=>document.querySelector('[data-pb-ball]').getAttribute('transform')===a,a);
    if(await p.locator('[data-pb-step="-1"][aria-disabled=false]').count()){
      await act('[data-pb-step="-1"]');
      await act('[data-pb-step="1"]');
      assert.equal(await info(),text);
    }
    if(await p.locator('[data-pb-side="1"]:enabled').count()){
      await act('[data-pb-side="1"]');
      assert.equal(await p.locator('.pb-field .away.named').count(),2);
      await shot(stage+'-opponent');
      await act('[data-pb-side="0"]');
      assert.equal(await info(),text);
    }
  }
  try{
    await p.addInitScript(kid=>{
      localStorage.setItem('pitch-note:five:26-27:'+(kid?'kid':'adult'),JSON.stringify({renderer:2,level:0,seconds:30,lighting:1}));
    },kid);
    await p.goto(base+'#home/'+(kid?'tactics':'intro'));
    await p.waitForSelector('.quick-play');
    if(five)await act('[data-quick-size="5"]');
    await p.evaluate(()=>{
      const make=Five.make,advance=Five.advance;
      Five.make=(...args)=>{args[4]=2831;return window.match=make(...args)};
      window.fast=false;
      Five.advance=(s,dt,input,record)=>{
        if(!window.fast)return advance(s,dt,input,record);
        for(let i=0;i<34&&s.phase!=='half'&&s.phase!=='end';i++){
          if(s.owner===s.user&&s.held>.81)Five.kick(s,Five.suggestion(s)?.kind||'pass',0);
          advance(s,.04,input,record);
        }
      };
    });
    await act('.quick-play');
    await act('[data-pause]');
    await p.waitForSelector('.iv-head');
    assert.equal(await p.locator('[data-desk=passes]').count(),0);
    await shot('start');await act('[data-five=continue]');
    if(touch)await act('[data-five-key=pass]');else await p.keyboard.press('x');
    await p.waitForFunction(()=>match.stats[0].completed>0);
    await act('[data-pause]');
    await shot('pause');
    const before=await p.evaluate(()=>[match.clock,...match.score]);
    await passes('pause');
    assert.deepEqual(await p.evaluate(()=>[match.clock,...match.score]),before);
    await act('[data-desk=display]');await shot('settings');
    await act('[data-five=continue]');
    await p.evaluate(()=>{window.fast=true});
    await p.waitForSelector('.ft-half[open]');await shot('half');await passes('half');
    await act('[data-five=continue]');
    await p.waitForSelector('.ft-report:not([hidden])');
    await shot('result');await passes('result');
    await act('[data-ft-tab=map]');await shot('shots');
    await act('[data-ft-tab=stats]');
    for(const [count,total] of await p.evaluate(()=>match.stats.map((a,i)=>[PassBook.entries(match,i).length,a.completed])))
      assert.equal(count,Math.min(32,total));
    assert.deepEqual(errors,[]);
    console.log('✓',name,width,height,'both sides, live pause, halftime, full time, pass playback and stats');
  }finally{await p.close()}
}
const args=process.argv.slice(2);
try{for(const n of args.length?args:Object.keys(cases))await exercise(n,...cases[n])}
finally{await browser.close()}
