// Run with a local server and an isolated Chromium profile.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync,mkdirSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const base=process.env.PITCH_URL||'http://127.0.0.1:3000/';
const dir=process.env.PITCH_CAPTURES;
if(dir)mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||
  (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),headless:true});
const errors=[];
async function run(name,width,height,kid=false,controller){
  const p=await browser.newPage({viewport:{width,height},locale:'ja-JP',serviceWorkers:'block',
    hasTouch:name!=='desktop',isMobile:name!=='desktop',reducedMotion:process.env.PITCH_REDUCED?'reduce':'no-preference'});
  const shot=suffix=>dir?p.screenshot({path:dir+'/'+name+'-'+suffix+'.png'}):null;
  p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
  const course=kid?'tactics':'intro';
  p.setDefaultTimeout(25000);
  if(controller)await p.addInitScript(id=>{
    const dev=window.dev={index:0,id,connected:true,mapping:'standard',axes:[0,0],
      buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[dev]});
  },controller);
  await p.goto(base+'#match/'+course);
  await p.waitForSelector('.five-lobby');
  const before=await p.evaluate(k=>JSON.stringify(FiveScreen.settings(k).history),kid);
  await p.evaluate(()=>{
    const make=Five.make;
    Five.make=(...args)=>(window.match=make(...args));
  });
  const remap=name==='custom';
  if(remap)await p.evaluate(()=>{
    PlayPad.assign('standard','switch',8);
    PlayPad.assign('standard','shoot',3);
  });
  await p.locator('[data-config=try]').click();
  await p.locator('[data-try=chip]').scrollIntoViewIfNeeded();
  await shot('select');
  await p.click('[data-try=chip]');
  await p.waitForFunction(()=>window.match?.drill==='chip'&&match.phase==='play');
  await shot('ready');
  console.log(name,'ready',await p.locator('.five-strip').innerText());
  assert.equal(await p.evaluate(()=>match.clock),0);
  const cdp=await p.context().newCDPSession(p);
  const touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
  const button=p.locator('.actions [data-five-key=shoot]');
  if(controller){
    await p.waitForFunction(()=>PlayPad.inspect().device);
    await p.evaluate(custom=>{dev.buttons[custom?8:4]=dev.buttons[custom?3:2]={pressed:true,value:1}},remap);
  }else if(name==='desktop'){
    await p.keyboard.down('b');
  }else{
    const box=await button.boundingBox();
    const point={x:box.x+box.width/2,y:box.y+box.height*.63,id:1};
    await touch('touchStart',[point]);
    await touch('touchMove',[{...point,y:point.y-43}]);
  }
  await p.waitForFunction(()=>window.match.aim?.chip===true);
  const lift=await p.evaluate(()=>match.aim.power);
  if(controller)await p.evaluate(custom=>{dev.buttons[custom?8:4]=dev.buttons[custom?3:2]={pressed:false,value:0}},remap);
  else if(name==='desktop')await p.keyboard.up('b');
  else await touch('touchEnd',[]);
  await p.waitForFunction(()=>match.lastChip);
  await shot('ball');
  await p.waitForSelector('.chip-result[open]');
  await shot('result');
  const summary=await p.evaluate(()=>{
    const d=document.querySelector('.chip-result');
    return {text:d.innerText.trim().replaceAll('\n',' '),spill:d.scrollWidth-d.clientWidth,score:match.score[0],
      chart:!!d.querySelector('.chip-chart polyline'),time:match.clock,
      vertical:d.scrollHeight-d.clientHeight,
      clipped:Array.from(d.querySelectorAll('button')).filter(e=>e.clientWidth<44||e.clientHeight<43||
        e.scrollWidth>e.clientWidth+2||e.clientHeight>65).map(e=>e.textContent)};
  });
  console.log(name,lift,summary);
  assert.equal(summary.spill,0);assert(summary.chart);
  assert(summary.vertical<3,JSON.stringify(summary));
  assert.deepEqual(summary.clipped,[]);
  if(lift<.45)assert.equal(summary.score,1);
  if(kid)assert(!/\p{Script=Han}/u.test(summary.text));
  assert.equal(await p.evaluate(k=>JSON.stringify(FiveScreen.settings(k).history),kid),before);
  assert(p.url().endsWith('/chip'));
  await p.click('.chip-result [data-try=chip]');
  await p.waitForFunction(()=>match.phase==='play'&&match.clock===0);
  if(name==='phone'){
    const box=await button.boundingBox(),point={x:box.x+box.width/2,y:box.y+box.height/2,id:2};
    await touch('touchStart',[point]);
    await touch('touchMove',[{...point,y:point.y-44}]);
    await p.waitForFunction(()=>window.match.aim?.chip);
    await touch('touchCancel',[]);
    assert(await p.evaluate(()=>!match.aim&&!match.flight&&!match.clock));
    await touch('touchStart',[point]);
    await touch('touchMove',[{...point,y:point.y-42}]);
    await touch('touchMove',[point]);
    await touch('touchEnd',[]);
    await p.waitForFunction(()=>match.lastChip===false);
    console.log('✓ upward flick, cancel and return to normal');
  }
  if(name==='desktop'){
    await p.keyboard.down('b');
    await p.waitForFunction(()=>match.aim?.power===1);
    await p.keyboard.up('b');
    await p.waitForSelector('.chip-result[open]');
    await shot('high');
    assert.equal(await p.evaluate(()=>match.score[0]),0);
    assert((await p.locator('.five-lesson').textContent()).includes('早め'));
    await p.click('.chip-result [data-five=lobby]');
    await p.waitForSelector('.five-lobby');
    assert(!p.url().endsWith('/chip'));
  }
  await p.close();
}
try{
  for(const args of [['phone',390,844,true],['wide',844,390,false],['short',568,320,true],['desktop',1280,800],['small',320,568,true],
    ['ps',1100,740,false,'DualSense'],['pro',720,360,true,'Nintendo Switch 2 Pro Controller'],
    ['custom',780,360,false,'DualSense']]){
    if(process.argv.length===2||process.argv.includes(args[0]))await run(...args);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
