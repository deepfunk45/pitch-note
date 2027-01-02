// Check the tactical board, chosen shirt, roles and pause changes in Chromium.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync,mkdirSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const base=process.env.PITCH_URL||'http://127.0.0.1:3000/';
const dir=process.env.PITCH_CAPTURES;
if(dir)mkdirSync(dir,{recursive:true});
const executablePath=process.env.CHROMIUM||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined);
const browser=await chromium.launch({executablePath,headless:true});
async function exercise(name,w,h,kid=false){
  const mobile=w<=930;
  const p=await browser.newPage({viewport:{width:w,height:h},hasTouch:mobile,isMobile:mobile,locale:'ja-JP',
    reducedMotion:'reduce',serviceWorkers:'block'});
  p.setDefaultTimeout(10000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const act=sel=>p.locator(sel+':visible')[mobile?'tap':'click']();
  const shot=async what=>{
    if(dir)await p.screenshot({path:dir+'/'+name+'-'+what+'.png'});
  };
  const team=async()=>{if(await p.locator('[data-config=team]').isVisible())await act('[data-config=team]')};
  const choice=id=>'[data-choice=system][value="'+id+'"]';
  const csv='.xi-caption strong';
  const geometry=()=>p.evaluate(()=>{
    const shown=Array.from(document.querySelectorAll('.xi-field:not(.is-snapshot) .xi-player')).filter(el=>el.offsetWidth);
    const bad=[];
    const rect=el=>el.getBoundingClientRect();
    if(document.documentElement.scrollWidth>innerWidth)bad.push('page');
    const overlap=(a,b)=>(Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&
      Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2);
    for(const [i,el] of shown.entries()){
      const r=rect(el),p=rect(el.closest('.xi-pitch'));
      if(r.width<40||r.height<40||r.left<p.left-1||r.right>p.right+1)bad.push('bounds '+i);
      const label=el.querySelector('small');
      if(label.scrollWidth>label.clientWidth+2)bad.push('clipped '+i);
      const compact=el.closest('.five-lobby')&&matchMedia('(max-width:370px) and (orientation:portrait)').matches;
      if(compact){
        const field=rect(el.closest('.xi-field')),a=rect(label);
        if(r.width<44||r.height<44||r.top<p.top||r.bottom>p.bottom)bad.push('target '+i);
        if(a.left<field.left||a.right>field.right)bad.push('cut off '+i);
      }
      for(const [j,other] of shown.entries()){
        if(i===j)continue;
        if(compact&&j>i){
          for(const a of [r,rect(label)])for(const b of [rect(other),rect(other.querySelector('small'))]){
            if(Math.max(a.left-b.right,b.left-a.right,a.top-b.bottom,b.top-a.bottom)<1)
              bad.push('narrow pitch gap '+i+' '+j);
          }
        }
        if(j>i&&el.closest('.five-lobby')&&matchMedia('(orientation:landscape) and (max-height:420px)').matches&&
          overlap(r,rect(other)))bad.push('overlapping buttons '+i+' '+j);
        if(overlap(rect(label),rect(other.querySelector('svg'))))bad.push('name '+i+' shirt '+j);
        if(j>i&&overlap(rect(label),rect(other.querySelector('small'))))bad.push('names '+i+' '+j);
      }
    }
    const choices=Array.from(document.querySelectorAll('[data-choice=system]')).filter(el=>el.offsetWidth);
    for(const button of choices)if(button.scrollWidth>button.clientWidth+1||rect(button).height<44)bad.push('shape '+button.value);
    return {bad,players:shown.length,buttons:choices.length};
  });
  try{
    await p.goto(base+'#match/'+(kid?'tactics':'intro'));
    const tests=[];
    if(h<=420&&w>=560){
      const controls=await p.evaluate(()=>{
        const grid='.five-lobby [data-panel=base] button,.five-title button,.config-nav button,.kick-dock button';
        return [...document.querySelectorAll(grid)].filter(el=>el.offsetWidth).filter(el=>{
          const r=el.getBoundingClientRect();
          return r.top<0||r.bottom>innerHeight||r.height<40||el.scrollWidth>el.clientWidth+1||
            !el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
        }).map(el=>el.innerText);
      });
      assert.deepEqual(controls,[],name+' whole setup in reach');
      await shot('choices');
    }
    for(const id of [0,2,1]){
      await act('[data-config=plans]');await act(choice(id));
      assert.equal(await p.locator(choice(id)).getAttribute('aria-pressed'),'true');
      assert.equal(await p.locator(csv).textContent(),['4-3-3','4-2-3-1','3-4-3'][id]);
      await shot('plan'+id);
      const options=await geometry();tests.push(...options.bad);assert.equal(options.buttons,3);
      await team();
      const grid=await geometry();
      assert.equal(grid.players,11);
      for(const entry of grid.bad)tests.push(id+' '+entry);
      await act('[data-role-slot="'+(id===1?7:5)+'"]');
      const role=['DM','AM','CB'][id];
      assert.equal(await p.locator('.xi-detail .xi-name b').textContent(),role);
      await shot('team'+id);
      await act('[data-choose]');
      assert.equal(await p.locator('.sp-role h3 b').textContent(),role);
      await shot('duty'+id);
      if(id!==1){
        await act('[data-close]');
        continue;
      }
      const shirt=()=>p.evaluate(kid=>Squad.lineup(kid).rm.num,kid);
      const pick='[data-pick="40"]';
      assert.equal(await shirt(),28);
      if(mobile){
        // Compare without committing. The labels follow the new responsibilities.
        await act(pick);
        assert.deepEqual(await p.locator('.sp-pair small').allTextContents(),['AM','DM']);
        await shot('swap');
        await act('[data-close]');
        assert.equal(await shirt(),28);
        await act('[data-choose]');
      }
      await act(pick);
      if(mobile)await act('[data-confirm]');
      assert.equal(await shirt(),40);
      assert.equal(await p.locator('.xi-detail .xi-name b').textContent(),'AM');
      assert(await p.locator('[data-role-slot="7"]').textContent().then(t=>t.includes('40')));
    }
    await p.reload();await p.waitForSelector('.five-lobby');
    assert.equal(await p.locator(csv).textContent(),'4-2-3-1');
    await p.evaluate(()=>{
      const make=Five.make;
      Five.make=(...args)=>window.live=make(...args);
    });
    await act('[data-five=go]');await p.waitForSelector('[data-board]');
    assert.equal(await p.evaluate(()=>live.system),1);
    assert.equal(await p.evaluate(kid=>Squad.lineup(kid).rm.num,kid),40);
    assert.equal(await p.evaluate(kid=>Squad.lineup(!kid).rm.num,kid),28);
    await act('[data-board]');assert.equal(await p.locator(csv).textContent(),'4-2-3-1');
    await act('[data-role-slot="7"]');
    assert.equal(await p.locator('.xi-name b').textContent(),'AM');await shot('board');
    await act('[data-five=continue]');await act('[data-pause]');await act('[data-desk=plan]');
    await act(choice(2));await shot('pause');
    assert.equal(await p.evaluate(()=>live.system),1);
    await act('[data-five=continue]');
    assert.equal(await p.evaluate(()=>live.system),2);
    await act('[data-board]');assert.equal(await p.locator(csv).textContent(),'3-4-3');
    await act('[data-snapshot="1"]');await p.waitForSelector('.is-snapshot');
    await shot('live');await act('[data-five=continue]');
    await act('[data-pause]');await act('[data-five=lobby]');
    assert.equal(await p.locator(csv).textContent(),'3-4-3');
    assert.equal(await p.evaluate(kid=>FiveScreen.settings(!kid).system,kid),0);
    await act('[data-size="5"]');assert.equal(await p.locator('[data-choice=system]').count(),0);
    assert.deepEqual(errors,[]);
    assert.deepEqual(tests,[]);
    console.log('✓',name,w,h,'systems, all roles, storage, pause and 5v5');
  }catch(e){
    await shot('error').catch(()=>{});console.error(name,e.message,errors);process.exitCode=1;
  }finally{await p.close()}
}
try{
  for(const spec of [['pc',1440,900],['phone',390,844,true],['wide',844,390],['small',320,568],
    ['small-kid',320,568,true],['compact',667,375,true],['pocket',568,320,true],['pocket-adult',568,320],['laptop',1280,720],['tablet',768,1024,true]]){
    if(process.argv.length<3||process.argv.slice(2).includes(spec[0]))await exercise(...spec);
  }
}finally{await browser.close()}
