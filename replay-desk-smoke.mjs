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
const cases={pads:[1200,740],desktop:[1366,768],phone:[390,844,true],wide:[844,390,true],small:[320,568,true,true],
  compact:[667,375],short:[568,320,true],five:[390,844,true,true,true],side5:[844,390,false,false,true],tablet:[768,1024],tiny:[480,280,true]};
async function exercise(name,width,height,kid=false,reduce=false,five=false){
  const touch=width<1100,p=await browser.newPage({locale:'ja-JP',viewport:{width,height},hasTouch:touch,isMobile:touch,
    serviceWorkers:'block',reducedMotion:reduce?'reduce':'no-preference'});
  p.setDefaultTimeout(45000);
  const errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  const act=selector=>p.locator(selector+':visible').first()[touch?'tap':'click']();
  const shot=async label=>{
    const issues=await p.evaluate(()=>{
      const bad=[],view=document.querySelector('.ft-review.with-notes');
      if(!view||view.hidden)return ['review closed'];
      const rows='.ft-review-top,.rd-banner,.ft-review-pitch,.rd-line,.rd-strip-controls,.ft-review-controls';
      if(view.scrollWidth>view.clientWidth+1)bad.push('width '+view.scrollWidth);
      if(view.scrollHeight>view.clientHeight+2)bad.push('height '+view.scrollHeight);
      const canvas=view.querySelector('canvas:not(.pitch-world)');
      const pitch=canvas.getBoundingClientRect(),box=canvas.parentElement.getBoundingClientRect();
      if(pitch.top<box.top-1||pitch.bottom>box.bottom+1||pitch.width>box.width+1)
        bad.push('film outside its row');
      const portrait=matchMedia('(orientation:portrait) and (max-aspect-ratio:4/5) and (prefers-reduced-motion:no-preference)').matches;
      if(portrait&&canvas.dataset.fitReplay==='true'){
        if(Math.abs(pitch.height-Math.min(box.height,box.width*1.08))>1)
          bad.push('unused portrait area');
      }else if(Math.abs(pitch.width*.64-pitch.height)>1)bad.push('landscape aspect');
      const boxes=[];
      for(const el of view.querySelectorAll(rows)){
        const r=el.getBoundingClientRect();
        if(r.width<1||r.height<1||r.top<0||r.bottom>innerHeight+1)bad.push(el.className+' hidden');
        if(el.scrollHeight>el.clientHeight+2)bad.push(el.className+' tall');
        for(const [e,q] of boxes){
          if(Math.min(r.right,q.right)>Math.max(r.left,q.left)+1&&Math.min(r.bottom,q.bottom)>Math.max(r.top,q.top)+1)
            bad.push(el.className+' on '+e.className);
        }
        boxes.push([el,r]);
      }
      for(const el of view.querySelectorAll('button,dd,dt,h2,.rd-banner p')){
        const r=el.getBoundingClientRect();
        if(el.hidden||!r.width)continue;
        if(el.scrollWidth>el.clientWidth+2||el.scrollHeight>el.clientHeight+3)bad.push(el.textContent+' clipped');
        if(el.matches('button')&&(r.height<34||r.width<32))bad.push(el.textContent+' size');
      }
      if(/NaN|undefined|Infinity/.test(view.innerHTML))bad.push('missing data');
      return bad;
    });
    if(dir)await p.screenshot({animations:'disabled',path:dir+'/'+name+'-'+label+'.png'});
    assert.deepEqual(issues,[],name+' '+label);
  };
  try{
    if(name==='pads')await p.addInitScript(()=>{
      window.device=null;
      Object.defineProperty(navigator,'getGamepads',{value:()=>device?[device]:[]});
    });
    await p.goto(base+'#home/'+(kid?'tactics':'intro'));
    await p.waitForSelector('.quick-play');
    if(five)await act('[data-quick-size="5"]');
    await p.evaluate(()=>{
      const make=Five.make,advance=Five.advance;
      Five.make=(...args)=>{args[2]=30;args[4]=2831;return window.match=make(...args)};
      let seq=0;
      Five.advance=(s,dt,input,record)=>{
        for(let i=0;i<38&&s.phase!=='half'&&s.phase!=='end';i++){
          if(s.owner===s.user&&s.held>.81)Five.kick(s,Five.suggestion(s)?.kind||'pass',0);
          advance(s,[.02,.045,.03,.08][seq++%4],null,record);
        }
      };
    });
    await act('.quick-play');
    await p.waitForSelector('.ft-half[open]');
    await act('[data-five=continue]');
    await p.waitForSelector('.ft-report:not([hidden])');
    const clips=await p.locator('[data-ft-watch]').count();
    assert(clips>0,'no saves or goals');
    for(let i=0;i<Math.min(clips,2);i++){
      const target=p.locator('[data-ft-watch]').nth(i);
      await target[touch?'tap':'click']();
      await p.waitForSelector('.review-notes:not([hidden]) .rd-banner');
      if(height>308)assert(await p.locator('.review-notes .rd-map').isVisible());
      const range=p.locator('.ft-review input');
      await act('[data-rd-pos="0"]');
      assert.equal(await range.inputValue(),'0');
      const n=await p.locator('[data-rd-pos]').count();
      assert(n>=2);
      await act('[data-rd-pos="1"]');
      assert(Number(await range.inputValue())>0);
      await shot('strike'+i);
      const text=await p.locator('.rd-line').innerText();
      if(five)assert(!text.includes('km/h'));
      else if(n===3)assert(text.includes('km/h'));
      await act('[data-rd-speed]');
      assert.equal(await p.locator('[data-rd-speed]').getAttribute('aria-pressed'),'true');
      await act('[data-rd-pos="'+(n-1)+'"]');
      const time=await range.inputValue();
      await shot('moment'+i);
      await p.keyboard.press('j');
      assert.equal(await range.inputValue(),'0');
      await p.keyboard.press('m');
      assert.equal(await p.locator('[data-rd-speed]').getAttribute('aria-pressed'),'false');
      assert(Number(time)>0);
      if(name==='pads'){
        const id=i?'Nintendo Switch 2 Pro Controller':'DualSense';
        await p.evaluate(async id=>{
          device={id,index:0,connected:true,mapping:'standard',axes:[0,0],
            buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
          window.dispatchEvent(new Event('gamepadconnected'));
          await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        },id);
        const press=b=>p.evaluate(async n=>{
          const tick=()=>new Promise(r=>requestAnimationFrame(r));
          device.buttons[n]={pressed:true,value:1};await tick();await tick();
          device.buttons[n]={pressed:false,value:0};await tick();await tick();
        },b);
        const pad=q=>p.locator('[data-rd-key='+q+'] kbd').textContent();
        assert.equal(await pad('shoot'),i?'Y':'□');
        assert.equal(await pad('through'),i?'X':'△');
        assert.equal(await pad('pass'),i?'B':'×');
        await press(3);assert(Number(await range.inputValue())>0);
        await press(2);assert.equal(await p.locator('[data-rd-speed]').getAttribute('aria-pressed'),'true');
        for(const [width,height] of [[1200,740],[844,390],[768,1024],[568,320],[390,844],[320,568]]){
          await p.setViewportSize({width,height});await shot('controller'+i+'-'+width);
        }
        await press(0);
        const start=Number(await range.inputValue());
        await p.waitForFunction(n=>Number(document.querySelector('.ft-review input').value)>n,start);
        await press(1);
        await p.evaluate(()=>{device=null;window.dispatchEvent(new Event('gamepaddisconnected'))});
        await p.setViewportSize({width,height});
      }else await act('[data-ft-return]');
      assert(await target.evaluate(e=>e===document.activeElement));
    }
    assert.deepEqual(errors,[]);
    console.log('✓',name,width,height,'actual highlights',clips,'jumps, speed, focus, no overlap');
  }finally{await p.close()}
}
const args=process.argv.slice(2);
try{for(const n of args.length?args:Object.keys(cases))await exercise(n,...cases[n])}
finally{await browser.close()}
