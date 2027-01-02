// Optional browser checks. Serve the project at PITCH_URL first. Browser
// state is isolated from the user's profile, even when testing a public copy.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync,mkdirSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const base=process.env.PITCH_URL||'http://127.0.0.1:3000/';
const dir=process.env.PITCH_CAPTURES;
if(dir)mkdirSync(dir,{recursive:true});
const executablePath=process.env.CHROMIUM||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined);
const browser=await chromium.launch({executablePath,headless:true});
async function exercise(name,width,height,touch){
  const context=await browser.newContext({locale:'ja-JP',viewport:{width,height},isMobile:touch,hasTouch:touch,
    serviceWorkers:'block',reducedMotion:'reduce'});
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.setDefaultTimeout(20000);
  const act=selector=>page.locator(selector)[touch?'tap':'click']();
  const shot=async id=>{
    const geometry=await page.evaluate(()=>({
      doc:document.documentElement.scrollWidth, viewport:innerWidth,
      clipped:[...document.querySelectorAll('button,a,strong,small,h1')].filter(el=>
        el.offsetWidth&&el.clientWidth&&el.scrollWidth>el.clientWidth+3&&
        getComputedStyle(el).whiteSpace==='nowrap').map(el=>el.innerText)
    }));
    assert(geometry.doc<=geometry.viewport+1,JSON.stringify({id,...geometry}));
    assert.deepEqual(geometry.clipped,[],name+' '+id);
    if(dir)await page.screenshot({path:dir+'/'+name+'-'+id+'.png'});
  };
  const visible=async selector=>{
    const shown=await page.locator(selector).evaluate(el=>{
      const r=el.getBoundingClientRect();
      return r.top>=0&&r.bottom<=innerHeight&&r.height>=40&&el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    });
    assert(shown,name+' '+selector+' should be usable without scrolling');
  };
  try{
    await page.goto(base+'#home/intro');
    await page.waitForSelector('.quick-play');
    await visible('.quick-play');
    await shot('home');
    for(const size of [5,11]){
      const option='[data-quick-size="'+size+'"]';
      await visible(option);await act(option);
      assert.equal(await page.locator('.kick-hero').evaluate(el=>el.scrollTop),0);
      assert.equal(await page.locator('.match-log').getAttribute('href'),'#records/intro/'+size);
      assert.equal(await page.locator(option).getAttribute('aria-pressed'),'true');
      assert.equal((await page.locator('.setup-play').getAttribute('href')).endsWith('/small'),size===5);
      await visible('.quick-play');
    }
    await act('.match-log');await page.waitForSelector('.pn-fixtures');
    assert.equal(await page.locator('[data-history-size="11"]').getAttribute('aria-pressed'),'true');
    await act('[data-history-size="5"]');
    assert((await page.locator('.recent-matches>a').getAttribute('href')).endsWith('/small'));
    await act('#nav .nav-home');await page.waitForSelector('.quick-play');
    await act('.setup-play');await page.waitForSelector('.five-lobby');
    await visible('[data-five=go]');
    await shot('setup');
    await act('[data-config=plans]');
    await act('[data-choice=gamePlan][value="1"]');
    await act('[data-config=options]');
    await act('[data-choice=passFirst][value="1"]');
    await act('[data-config-pad] button');
    await page.waitForSelector('#pad-dialog[open]');
    await page.selectOption('[data-labels]','switch');
    assert.equal(await page.locator('[data-bind=shoot] option:checked').textContent(),'Y');
    await page.selectOption('[data-bind=shoot]','0');
    assert.equal(await page.locator('[data-bind=pass]').inputValue(),'2');
    await act('[data-pad-reset]');await act('.pad-foot [data-pad-close]');
    await act('[data-config=base]');
    if(await page.locator('[data-config=team]').isVisible()){
      await act('[data-config=team]');
      if(height>width){
        await page.setViewportSize({width:844,height:390});
        await page.waitForSelector('[data-config=base][aria-pressed=true]');
        await page.setViewportSize({width,height});
        await act('[data-config=team]');
      }
    }
    await act('[data-role-slot="9"]');
    await act('[data-choose]');await act('[data-pick="24"]');
    if(touch||width<=740||height<=500){
      await visible('[data-confirm]');
      await act('[data-confirm]');
    }
    assert.equal(await page.locator('[data-role-slot="9"] strong').textContent(),'24');
    await act('[data-size="5"]');
    await act('[data-choice=seconds][value="30"]');
    await act('[data-five=go]');
    await page.waitForSelector('.five-shell:not(.xi-match)');
    await act('[data-pause]');await page.waitForSelector('.intermission');
    await act('[data-five=lobby]');
    await act('#nav .nav-home');await page.waitForSelector('.setup-play[href$="/small"]');
    await act('.quick-play');await page.waitForSelector('.five-shell:not(.xi-match)');
    assert.equal(new URL(page.url()).hash,'#match/intro/small');
    await page.reload();await page.waitForSelector('.five-lobby');
    await act('#nav .nav-home');await act('[data-act=kid]');await page.waitForSelector('.kid .quick-play');
    assert.match(await page.locator('[data-quick-size][aria-pressed=true]').innerText(),/11たい11/);
    await act('.quick-play');await page.waitForSelector('.xi-match .five-bar');
    await shot('live');
    await act('[data-pause]');await page.waitForSelector('.intermission');
    await shot('pause');await act('[data-desk=plan]');
    await act('[data-choice=defensePlan][value="1"]');
    await act('[data-desk=display]');
    await act('[data-five=continue]');
    await act('[data-pause]');
    await act('[data-five=lobby]');
    await act('#nav .nav-records');
    await page.waitForSelector('.pn-fixtures');
    assert.equal(await page.locator('.pn-fixtures li').count(),0,'abandoned matches are never saved');
    await act('#nav .nav-study');await page.waitForSelector('.next-study');
    await act('.next-study');await page.waitForSelector('.scene-panel');
    await visible('.next-scene');
    await shot('lesson');
    await act('[data-act=bookmark]');
    await act('[data-act=next-step]');
    assert.equal(await page.getAttribute('.step[aria-pressed=true]','data-step'),'1');
    if(!touch){
      await page.keyboard.press('ArrowLeft');
      assert.equal(await page.getAttribute('.step[aria-pressed=true]','data-step'),'0');
      await page.keyboard.press('ArrowRight');
    }
    await act('[data-act=next-step]');
    await act('.start-quiz');await page.waitForSelector('.quiz-grid');
    await shot('quiz');
    await act('.answers [data-option="0"]');
    assert.equal(await page.locator('.answers button.yes svg').count(),1);
    await page.waitForSelector('#result .feedback');
    await act('#main .back-study');
    await page.waitForSelector('.start-quiz');
    assert.equal(await page.getAttribute('.step[aria-pressed=true]','data-step'),'2');
    await act('#nav .nav-study');
    await act('.study-tools a[href^="#saved"]');
    await page.waitForSelector('.library-resume');
    assert.equal(await page.locator('.box .item[href^="#learn/"]').count(),1);
    await act('.back-study');
    await act('.study-tools a[href^="#terms"]');
    await act('#profiles [data-act=adult]');
    await page.waitForSelector('.filters');
    await page.fill('.search input','ＣＢ');
    assert.ok(await page.locator('#words .word').count());
    await act('#clear-search');
    assert.equal(await page.inputValue('.search input'),'');
    await act('#profiles [data-act=kid]');
    await page.waitForSelector('.kid .search');
    await page.fill('.search input','ぱす');
    assert.ok(await page.locator('#words .word').count());
    await shot('dictionary');
    await act('.back-study');
    await page.waitForSelector('.next-study');
    assert.deepEqual(errors,[]);
    console.log('✓',name,width+'×'+height,touch?'touch':'mouse',await page.locator('html').getAttribute('data-release'));
  }catch(error){
    if(dir)await page.screenshot({path:dir+'/'+name+'-error.png'}).catch(()=>{});
    console.error(name,page.url(),errors);throw error;
  }finally{await context.close()}
}
try{
  for(const spec of [['desktop',1366,768,false],['phone',390,844,true],['landscape',844,390,true],['small',320,568,true]]){
    if(!process.argv[2]||process.argv.slice(2).includes(spec[0]))await exercise(...spec);
  }
}finally{await browser.close()}
