// Optional browser test using a throwaway profile and a local HTTP server.
// The two matches finish through the normal end screen and its save hook.
import {createRequire} from 'node:module';
import {existsSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright');
const base=process.env.PITCH_URL||'http://127.0.0.1:3000/';
const dir=process.env.PITCH_CAPTURES;
if(dir)mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||
  (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),headless:true});
const context=await browser.newContext({viewport:{width:1280,height:800},locale:'ja-JP',
  hasTouch:true,serviceWorkers:'block',reducedMotion:'reduce'});
const errors=[];
async function page(){
  const p=await context.newPage();
  p.setDefaultTimeout(90000);
  p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
  return p;
}
const snap=(p,id)=>dir?p.screenshot({path:dir+'/'+id+'.png'}):null;
async function play(kid,lowSpace=false){
  const p=await page(),course=kid?'tactics':'intro';
  await p.goto(base+'#match/'+course+(kid?'/small':''));
  if(lowSpace)await p.evaluate(()=>{
    const put=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(key===FiveScreen.key(false)&&JSON.parse(value).history[0]?.note){
        throw new DOMException('full','QuotaExceededError');
      }
      return put.call(this,key,value);
    };
  });
  await p.evaluate(()=>{
    const make=Five.make,advance=Five.advance;
    let i=0;
    Five.make=(...args)=>{
      args[1]=0;args[2]=30;args[4]=2831;
      return window.game=make(...args);
    };
    Five.advance=(s,dt,input,record)=>{
      for(let j=0;j<30&&s.phase!=='half'&&s.phase!=='end';j++){
        if(s.owner===s.user&&s.held>.81)Five.kick(s,Five.suggestion(s)?.kind||'pass',0);
        advance(s,[.02,.045,.03,.08][i++%4],null,record);
      }
    };
  });
  await p.locator('[data-five=go]').first().click();
  await p.locator('[data-five=continue]').first().click();
  await p.waitForSelector('.ft-report:not([hidden])');
  if(lowSpace){
    const ok=await p.evaluate(()=>{
      const {history:[now,before]}=JSON.parse(localStorage.getItem(FiveScreen.key(false)));
      return !now.note&&now.home===game.score[0]&&now.away===game.score[1]&&MatchNotes.valid(before);
    });
    assert(ok);await p.close();
    console.log('✓ quota fallback kept both the new score and preceding note');return;
  }
  const saved=await p.evaluate(async kid=>{
    const row=FiveScreen.settings(kid).history[0];
    const replay=await MatchNotes.read(kid,row);
    return {live:game.score,size:row.size,score:[row.home,row.away],valid:MatchNotes.valid(row),
      clips:replay?.clips.size,saves:replay?.saves.length,goals:row.note.goals.length};
  },kid);
  assert(saved.valid);assert.deepEqual(saved.live,saved.score);
  assert.equal(saved.size,kid?5:11);
  assert(saved.clips+saved.saves>0);
  console.log('saved',course,JSON.stringify(saved));await p.close();
}
async function recall(kid){
  const course=kid?'tactics':'intro',size=kid?5:11;
  const p=await page();await p.goto(base+'#records/'+course+'/'+size);
  const click=selector=>p.locator(selector).first().tap();
  const before=await p.evaluate(k=>localStorage.getItem(FiveScreen.key(k)),kid);
  for(const [name,width,height] of [['pc',1280,800],['phone',390,844],['wide',844,390],['short',568,320],['small',320,568]]){
    await p.setViewportSize({width,height});
    const button=p.locator('[data-recall="0"]');
    await button.scrollIntoViewIfNeeded();
    await snap(p,course+'-'+name+'-list');
    const info=await p.evaluate(()=>{
      const r=document.querySelector('.has-note'),b=r.querySelector('button');
      return [r.scrollWidth-r.clientWidth,document.documentElement.scrollWidth,b.offsetHeight,
        /\p{Script=Han}/u.test(r.textContent)];
    });
    assert(info[0]<=2&&info[1]<=width&&info[2]>=44,name+JSON.stringify(info));
    if(kid)assert(!info[3]);
    assert.equal(await button.locator('.five-badge:visible').count(),2);
    await click('[data-recall="0"]');
    await p.waitForSelector('.note-recall .ft-report:not([hidden])');
    await snap(p,course+'-'+name+'-note');
    const arrow=p.locator('[data-note-return] path');
    assert((await arrow.getAttribute('d')).startsWith('M'));
    await click('[data-ft-tab=map]');
    const pitch=p.locator('.ft-map > svg');
    await pitch.scrollIntoViewIfNeeded();
    const box=await pitch.boundingBox();
    assert(box.width>195&&box.height>130,name+' pitch: '+JSON.stringify(box));
    assert(await p.locator('.ft-attempts button').evaluateAll(buttons=>
      buttons.every(b=>b.clientWidth>=42&&b.clientHeight>=42)));
    await snap(p,course+'-'+name+'-shots');
    const state=await p.evaluate(()=>{
      const d=document.querySelector('.note-recall');
      return {spill:d.scrollWidth-d.clientWidth,clipped:Array.from(d.querySelectorAll('button, a, h2')).filter(
        e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>e.outerHTML.slice(0,80)),
        han:/\p{Script=Han}/u.test(d.innerText)};
    });
    assert(state.spill<3,JSON.stringify(state));assert.deepEqual(state.clipped,[]);
    if(kid)assert(!state.han);
    await click('[data-ft-watch]');
    await p.waitForSelector('.note-recall.ft-reviewing');
    const range=p.locator('.ft-review input');
    await range.evaluate(e=>{e.value=360;e.dispatchEvent(new Event('input',{bubbles:true}))});
    assert.equal(await range.inputValue(),'360');
    await snap(p,course+'-'+name+'-replay');
    await p.keyboard.press('Escape');await p.waitForSelector('.ft-review',{state:'hidden'});
    await click(name==='small'?'[data-note-return]':'[data-five=lobby]');
    await p.waitForSelector('.note-recall',{state:'detached'});
    assert(await button.evaluate(e=>document.activeElement===e));
    assert.equal(await p.evaluate(k=>localStorage.getItem(FiveScreen.key(k)),kid),before);
    console.log('✓ reopened',course,name);
  }
  // Lose access to IndexedDB, while retaining the independent score lines.
  await p.evaluate(()=>Object.defineProperty(window,'indexedDB',{get(){throw Error('blocked')}}));
  await click('[data-recall]');
  await p.waitForSelector('.ft-report:not([hidden])');
  assert.equal(await p.locator('[data-ft-watch]').count(),0);
  await click('[data-ft-tab=map]');
  await p.keyboard.press('Escape');
  await p.waitForSelector('.note-recall',{state:'detached'});
  await p.close();
}
async function mixedHistory(kid){
  const p=await page(),url=base+'#records/'+(kid?'tactics':'intro');
  await p.goto(url);
  const original=await p.evaluate(k=>{
    const key=FiveScreen.key(k),raw=localStorage.getItem(key),cfg=JSON.parse(raw);
    const row=cfg.history[0];
    cfg.history=Array.from({length:10},(_,i)=>{
      const fixture={...row,level:i%3,size:i%2===0?11:5,day:20810-i};
      if(i===2)delete fixture.note;
      return fixture;
    });
    localStorage.setItem(key,JSON.stringify(cfg));return raw;
  },kid);
  await p.reload();
  for(const [width,height] of [[320,568],[390,844],[698,390],[940,600],[1280,810]]){
    await p.setViewportSize({width,height});
    await p.locator('[data-recall="1"]').scrollIntoViewIfNeeded();
    await snap(p,'mixed-'+Number(kid)+'-'+width);
    const rows=p.locator('.recent-matches li');
    assert.equal(await rows.count(),10);
    assert.equal(await p.locator('[data-recall]').count(),9);
    const spill=await rows.evaluateAll(els=>els.filter(e=>e.scrollWidth-e.clientWidth>2).map(e=>e.outerHTML.slice(0,70)));
    assert.deepEqual(spill,[],width+JSON.stringify(spill));
  }
  await p.click('[data-history-size="5"]');
  assert.equal(await p.locator('.recent-matches li').count(),5);
  await p.click('[data-recall="3"]');
  assert.equal(await p.locator('.note-menu small').innerText().then(t=>t.endsWith(kid?'5たい5':'5対5')),true);
  assert.equal(await p.locator('[data-ft-watch]').count(),0);
  await p.click('[data-note-return]');
  await p.evaluate(([k,raw])=>localStorage.setItem(FiveScreen.key(k),raw),[kid,original]);
  await p.close();console.log('✓ mixed records and filters',kid);
}
async function retention(){
  const p=await page();
  await p.goto(base+'#records/intro');
  const counts=await p.evaluate(async()=>{
    const original=FiveScreen.settings(false).history[0],other=FiveScreen.settings(true).history[0];
    const replay=await MatchNotes.read(false,original);
    const rows=[original],writes=[];
    for(let i=0;i<4;i++){
      rows.unshift({...original,note:{...original.note,id:'extra-match-'+i}});
      writes.push(MatchNotes.save(false,rows,replay));
    }
    if(!(await Promise.all(writes)).every(Boolean))return [];
    const saved=async(kid,row)=>{
      const r=await MatchNotes.read(kid,row);
      return r&&!!(r.clips.size+r.saves.length);
    };
    const all=await Promise.all(rows.map(row=>saved(false,row)));
    return [...all,await saved(true,other),await saved(true,rows[0]),await saved(false,other)];
  });
  assert.deepEqual(counts,[true,true,true,false,false,true,false,false]);
  await p.evaluate(()=>Object.defineProperty(window,'indexedDB',{value:{open:()=>({})}}));
  await p.click('[data-recall]');
  await p.waitForSelector('.note-recall .ft-report:not([hidden])',{timeout:8000});
  await p.click('[data-note-return]');
  await p.click('[data-recall]');
  await p.evaluate(()=>{location.hash='#games/intro'});
  await p.waitForSelector('.training-view');
  await p.waitForFunction(()=>!document.querySelector('.note-recall'));
  await p.close();
  console.log('✓ last three, isolated profiles, blocked database and navigation');
}
async function controller(model,kid){
  const p=await page();
  await p.addInitScript(id=>{
    const dev=window.padTest={id,index:0,connected:true,mapping:'standard',axes:[0,0],
      buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[dev]});
  },model);
  await p.goto(base+'#records/'+(kid?'tactics':'intro'));
  await p.waitForSelector('#pad-shortcut.online',{timeout:15000});
  const press=n=>p.evaluate(async i=>{
    const step=()=>new Promise(r=>requestAnimationFrame(r));
    padTest.buttons[i]={pressed:true,value:1};await step();await step();
    padTest.buttons[i]={pressed:false,value:0};await step();await step();
  },n);
  const reach=async(q,n)=>{
    for(let i=0;i<25;i++){
      if(await p.evaluate(selector=>document.activeElement.matches(selector),q))return;
      await press(n);
    }
    throw Error(model+' failed to reach '+q+' at '+await p.evaluate(()=>document.activeElement.outerHTML.slice(0,100)));
  };
  await reach('[data-recall]',5);
  await press(0);
  await p.waitForSelector('.note-recall .ft-report:not([hidden])',{timeout:10000});
  await reach('[data-ft-watch]',13);
  await press(0);
  await p.waitForSelector('.note-recall.ft-reviewing',{timeout:10000});
  await press(1);
  await p.waitForSelector('.ft-review',{state:'hidden',timeout:10000});
  await press(1);
  await p.waitForSelector('.note-recall',{state:'detached',timeout:10000});
  assert(await p.evaluate(()=>document.activeElement.matches('[data-recall]')));
  await p.close();
  console.log('✓ simulated gamepad, notes → replay → notes → records',model,kid);
}
try{
  await play(false);await play(true);
  await recall(false);await recall(true);
  await controller('DualSense',false);
  await controller('Nintendo Switch 2 Pro Controller',true);
  await mixedHistory(false);await mixedHistory(true);
  await retention();await play(false,true);
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
