// Optional Chromium interaction checks. PITCH_URL may point at a local
// server or a portable HTML document. No real controller is required.
import {createRequire} from 'node:module';
import {existsSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const base=process.env.PITCH_URL||'http://127.0.0.1:3000/';
const out=process.env.PITCH_CAPTURES;
if(out)mkdirSync(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||
  (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),headless:true});
const screens={desktop:[1440,900],laptop:[1100,720],tablet:[768,1024],
  phone:[390,844],small:[320,568],wide:[844,390],compact:[568,320]};
async function visit(name,kid){
  const [width,height]=screens[name],touch=width<1050;
  const p=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,
    locale:'ja-JP',serviceWorkers:'block',reducedMotion:kid?'reduce':'no-preference'});
  const errors=[],course=kid?'tactics':'intro';
  p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
  p.setDefaultTimeout(45000);
  const click=selector=>p.locator(selector).first()[touch?'tap':'click']();
  const capture=async n=>{
    if(out)await p.screenshot({path:out+'/'+name+'-'+Number(kid)+'-'+n+'.png'});
  };
  const inspect=async()=>{
    const result=await p.evaluate(()=>{
      const test=q=>Array.from(document.querySelectorAll(q)).filter(el=>el.clientWidth);
      const buttons=test('.training button,.training a');
      const short=buttons.filter(e=>e.offsetHeight<44||e.offsetWidth<44).map(e=>e.outerHTML.slice(0,85));
      const bad=test('.training :is(button,a,h3,p,b,strong),.mode-copy,.training-top,.train-comment,.train-action')
        .filter(el=>el.scrollWidth>el.clientWidth+2||el.scrollHeight>el.clientHeight+2).map(e=>e.outerHTML.slice(0,90));
      const primary=document.querySelector('.train-go'),r=primary.getBoundingClientRect();
      const clear=[r.top+3,r.bottom-3].every(y=>primary.contains(document.elementFromPoint(r.x+12,y)));
      return {bad,short,clear,w:document.documentElement.scrollWidth,
        count:test('.training .drill-grid a').length,
        current:document.querySelector('.training .drill-grid [aria-current]').hash,
        go:primary.hash,han:/\p{Script=Han}/u.test(document.querySelector('.training').innerText)};
    });
    assert(result.w<=width,name+' scrolls horizontally');
    assert.deepEqual(result.bad,[]);assert.deepEqual(result.short,[]);
    assert.equal(result.current,result.go);
    if(kid)assert(!result.han);
    return result;
  };
  try{
    await p.goto(base+'#games/'+course);await p.waitForSelector('.train-board [data-orb]');
    await p.waitForTimeout(330);
    await capture('start');
    const start=await inspect();
    assert.equal(start.count,10);
    assert.equal(start.go,'#play/'+course+'/1');
    if((width<=400&&height>=568)||height>=780)assert(start.clear,name+' start under navigation');
    const profile=()=>p.evaluate(k=>localStorage.getItem(Playbook.key(k)),kid);
    const before=await profile();
    const orb=()=>p.locator('[data-orb]').getAttribute('transform');
    await p.locator('.train-field').scrollIntoViewIfNeeded();
    if(kid){
      const still=await orb();await p.waitForTimeout(690);assert.equal(still,await orb());
      await click('[data-animate]');
    }
    await p.waitForFunction(()=>document.querySelector('.train-comment i').style.transform!=='scaleX(0)');
    await click('[data-animate]');
    const freeze=await orb();await p.waitForTimeout(150);assert.equal(freeze,await orb());
    for(const [j,n] of [[1,3],[2,5],[3,2]]){
      await click('[data-group="'+j+'"]');
      assert.equal((await inspect()).count,n);
    }
    await click('[data-step="-1"]');
    assert.equal((await inspect()).go,'#play/'+course+'/9/keeper');
    await p.locator('.training-view').scrollIntoViewIfNeeded();
    await capture('keeper');
    await click('[data-step="1"]');
    assert.equal((await inspect()).go,'#play/'+course+'/9');
    await click('[data-group="0"]');
    assert.equal((await inspect()).count,10);
    if(!touch){
      await p.locator('.drill-tile').nth(3).hover();
      await p.waitForSelector('.drill-tile[aria-current][href$="/4"]');
      await p.locator('.drill-tile').nth(4).focus();
      assert.equal((await inspect()).go,'#play/'+course+'/5');
    }
    assert.equal(await profile(),before);
    await click('[data-group="2"]');
    await p.locator('.training-view').scrollIntoViewIfNeeded();
    await capture('passes');
    const link=(await inspect()).go;
    await click('.train-go');
    await p.waitForSelector('[data-page=play] canvas');
    assert.equal(new URL(p.url()).hash,link);
    await p.goBack();await p.waitForSelector('.training-view');
    assert.deepEqual(errors,[]);
    console.log('✓',name,course,'animation, drill filters, touch targets, back and progress');
  }finally{await p.close()}
}
try{
  for(const name of (process.argv.length>2?process.argv.slice(2):Object.keys(screens))){
    for(const kid of [false,true])await visit(name,kid);
  }
}finally{await browser.close()}
