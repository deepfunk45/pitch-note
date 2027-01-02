// End-to-end menu use via a simulated standard Gamepad API. This does not
// exercise Bluetooth, USB, physical buttons or the OS controller driver.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync,mkdirSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const base=process.env.PITCH_URL||'http://127.0.0.1:3000/';
const dir=process.env.PITCH_CAPTURES;
if(dir)mkdirSync(dir,{recursive:true});
const executablePath=process.env.CHROMIUM||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined);
const b=await chromium.launch({executablePath,headless:true});
try{
  for(const name of ['DualSense','Nintendo Switch 2 Pro Controller']){
    const page=await b.newPage({viewport:{width:1100,height:780},locale:'ja-JP',serviceWorkers:'block'});
    const errors=[];
    page.on('pageerror',e=>{console.log(e);errors.push(e.message)});
    await page.addInitScript(name=>{
      const pad={index:0,connected:true,id:name,mapping:'standard',axes:[0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))}
      Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
      window.dev=pad;
    },name);
    const press=button=>page.evaluate(async button=>{
      const wait=()=>new Promise(r=>requestAnimationFrame(r));
      dev.buttons[button]={pressed:true,value:1};await wait();await wait();
      dev.buttons[button]={pressed:false,value:0};await wait();await wait();
      return (document.activeElement.getAttribute('class')||'')+' '+document.activeElement.textContent.slice(0,14);
    },button);
    const selected=async selector=>page.evaluate(selector=>document.activeElement.matches(selector),selector);
    async function until(selector,button=5,limit=60){
      let prev='';
      for(let n=0;n<limit;n++){
        if(await selected(selector))return
        prev=await press(button);
      }
      throw Error('did not reach '+selector+' from '+prev);
    }
    const where=async selector=>page.waitForSelector(selector,{timeout:9000});
    try{
      await page.goto(base+'#home/intro');
      await where('.quick-play');
      await page.waitForTimeout(700);
      console.log(name,await press(15),await press(15));
      assert(await selected('.setup-play'));
      await press(0);await where('.five-lobby');
      await press(13);assert(await selected('[data-five=go]'));
      await until('[data-config=plans]',4);await press(0);
      await until('[data-choice=system][value="1"]');await press(0);
      assert.equal(await page.locator('.xi-caption strong').textContent(),'4-2-3-1');
      await press(1);await where('[data-config=base][aria-pressed=true]');
      await press(1);await where('.mode-xi');
      await press(1);await where('.quick-play');
      await press(13);await until('#pad-shortcut',4);
      await press(0);await where('#pad-dialog[open]');
      await press(13);assert(await selected('[data-labels]'));
      await press(13);assert(await selected('[data-bind=shoot]'));
      await press(14);assert.equal(await page.locator('[data-bind=shoot]').inputValue(),'1');
      await press(15);assert.equal(await page.locator('[data-bind=shoot]').inputValue(),'2');
      if(dir)await page.screenshot({path:dir+'/'+name.split(' ')[0]+'-settings.png'});
      await press(9);await page.waitForSelector('#pad-dialog',{state:'hidden'});
      await page.waitForTimeout(540);
      await until('.quick-play');await press(0);
      await where('.xi-match.pad-only');
      assert.equal(await page.locator('.actions').isVisible(),false);
      const clock=()=>page.locator('.five-clock b').textContent();
      assert.equal(await clock(),'0:45');
      await press(0);await page.waitForFunction(()=>document.querySelector('.five-clock b').textContent!=='0:45');
      console.log('clock',await clock());
      assert.notEqual(await clock(),'0:45');
      await press(9);await where('.intermission');
      await page.waitForTimeout(540);
      await until('[data-desk=plan]');await press(0);await where('[data-desk-page=plan]');
      await until('[data-choice=system][value="2"]');await press(0);
      if(dir)await page.screenshot({path:dir+'/'+name.split(' ')[0]+'-system.png'});
      await until('[data-choice=gamePlan][value="2"]');await press(0);
      await press(1);await page.waitForSelector('.intermission',{state:'hidden'});
      assert.equal(await page.evaluate(()=>FiveScreen.settings(false).system),2);
      await press(9);await where('.intermission');
      await page.waitForTimeout(540);
      await until('[data-five=lobby]',4);await press(0);await where('.five-lobby');
      assert.equal(await page.evaluate(()=>FiveScreen.settings(false).gamePlan),2);
      await press(1);await where('.mode-xi');
      await press(1);await where('.quick-play');
      await press(13);await until('.nav-records',4);await press(0);await where('.pn-fixtures');
      await press(1);await where('.quick-play');
      await press(13);await until('.door-study');await press(0);await where('.next-study');
      await press(13);await until('.next-study');await press(0);await where('.next-scene');
      await press(13);await until('.next-scene');await press(0);await press(0);await where('.start-quiz');
      await until('.start-quiz');await press(0);await where('.quiz-grid');
      await press(1);await where('.start-quiz');await press(1);await where('.next-study');
      await page.evaluate(()=>{dev.connected=false;window.dispatchEvent(new Event('gamepaddisconnected'))});
      await page.waitForSelector('#pad-shortcut:not(.online)');
      assert.deepEqual(errors,[]);
      console.log('ok',name);
    }catch(e){
      console.log(page.url(),await page.evaluate(()=>document.activeElement.outerHTML.slice(0,180)));
      if(dir)await page.screenshot({path:dir+'/error.png'});
      throw e;
    }
    await page.close();
  }
}finally{await b.close()}
