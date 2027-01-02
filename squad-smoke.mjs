// Portraits, lineup storage and controller focus, in isolated browser profiles.
// Run a server at PITCH_URL and install Playwright locally before running this.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync,mkdirSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const base=process.env.PITCH_URL||'http://127.0.0.1:3000/';
const dir=process.env.PITCH_CAPTURES;
if(dir)mkdirSync(dir,{recursive:true});
const executablePath=process.env.CHROMIUM||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined);
const browser=await chromium.launch({executablePath,headless:true});
async function device(name,width,height,touch,kid){
  const context=await browser.newContext({locale:'ja-JP',viewport:{width,height},hasTouch:touch,
    isMobile:touch,serviceWorkers:'block',reducedMotion:'reduce'});
  try{
    const page=await context.newPage(),errors=[];
    page.setDefaultTimeout(8000);
    page.on('pageerror',e=>errors.push(e.message));
    const click=selector=>page.locator(selector)[touch?'tap':'click']();
    const shot=async id=>{if(dir)await page.screenshot({path:dir+'/'+name+'-'+id+'.png'})};
    const choose=async slot=>{
      await click('[data-role-slot="'+slot+'"]');await click('[data-choose]');
      await page.locator('.squad-stage').waitFor();
    };
    const previewFirst=touch||width<=740||height<=500;
    const pick=async number=>{
      await click('[data-pick="'+number+'"]');
      if(!previewFirst)return;
      assert.equal(await page.locator('[data-preview]').getAttribute('data-pick'),String(number));
      const usable=await page.locator('[data-confirm]').evaluate(el=>{
        const r=el.getBoundingClientRect();
        return !el.disabled&&r.height>=44&&r.bottom<=innerHeight&&r.right<=innerWidth&&
          el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      });
      assert(usable,'confirmation is fully visible');
      await click('[data-confirm]');
    };
    const team=async()=>{
      if(await page.locator('[data-config=team]').isVisible())await click('[data-config=team]');
    };
    const course=kid?'tactics':'intro';
    const current=()=>page.evaluate(kid=>({numbers:Object.values(Squad.lineup(kid)).map(m=>m.num),
      focus:Squad.preferred(kid),other:Object.values(Squad.lineup(!kid)).map(m=>m.num)}),kid);
    await page.goto(base+'#match/'+course);
    await team();
    await page.evaluate(kid=>Squad.focus(kid,'dm'),kid);
    const before=await current();
    await choose(9);
    await shot('starting');
    // Inspect every possible portrait for each position. Browsing rows must
    // be side-effect free, including after a confirmation key is cancelled.
    const layout=await page.evaluate(kid=>{
      const dialog=document.querySelector('#info'),seen=new Set(),bad=[],checked=[];
      const find=sel=>dialog.querySelector(sel),rect=el=>el.getBoundingClientRect();
      const test=(ok,id)=>{if(!ok&&!bad.includes(id))bad.push(id)};
      const overflow=(el,desc)=>test(el.scrollWidth<=el.clientWidth+2,desc);
      const count=()=>Array.from(dialog.querySelectorAll('[data-pick]'));
      dialog.close();
      for(const [i,role] of Squad.slots.entries()){
        document.querySelector('[data-role-slot="'+i+'"]').click();
        const summary=document.querySelector('.xi-summary');
        const name=summary.querySelector('.xi-name span'),choose=summary.querySelector('[data-choose]');
        overflow(name,'truncated summary '+role.id);
        test(rect(name).bottom<=rect(summary).bottom+1,'name height '+role.id);
        test(rect(name).right<=rect(choose).left+1||rect(name).bottom<=rect(choose).top+1,'name and button '+role.id);
        choose.click();
        const profile=find('.sp-profile'),list=find('.five-roster'),poster=find('.sp-poster');
        const lower=rect(dialog),rows=count(),first=rows[0];
        test(lower.left>=0&&lower.right<=innerWidth+1&&lower.top>=0&&lower.bottom<=innerHeight+1,'dialog');
        test(document.activeElement===first&&first.matches('[aria-pressed=true]'),'initial focus');
        rows[1].dispatchEvent(new PointerEvent('pointerover',{pointerType:'mouse',bubbles:true}));
        test(find('.sp-copy b').textContent===first.dataset.pick,'poster matches first row '+role.id);
        test(rect(list).height>=2*rect(first).height-1,'too few options');
        test(rows.length===Squad.list.filter(m=>m.pos===role.pos).length,'registration');
        test(profile.clientHeight>=profile.scrollHeight-1,'role overflow '+role.id);
        for(const row of rows){
          const num=+row.dataset.pick,p=Squad.byNum.get(num);
          seen.add(num);checked.push(num);row.focus();
          test(find('.sp-copy b').textContent===String(num),'number');
          test(find('.sp-copy strong').textContent===(kid?p.kana:p.name),'name');
          test(rect(row).height>=44,'row height');
          const status=find('.sp-copy small');
          test(rect(status).height<parseFloat(getComputedStyle(status).fontSize)*2,'split status '+num);
          test(rect(find('.sp-copy')).bottom<=rect(poster).bottom+2,'portrait clipped '+num);
          // The stadium artwork bleeds past the poster edge. Check actual
          // words, including both lines of long names, against the silhouette.
          for(const word of dialog.querySelectorAll('.sp-copy strong span'))
            test(rect(word).right<=rect(find('.sp-portrait svg')).left+3,'name overlap '+num);
          for(const el of [dialog,profile,find('.sp-portrait'),list,row,find('.sp-copy')])overflow(el,'wide '+el.className+' '+num);
        }
        if(find('.sp-about').offsetWidth){
          find('.sp-about').click();
          test(find('#sp-notes').offsetHeight>0,'open notes');
          test(profile.clientHeight>=profile.scrollHeight-1,'detail overflow '+role.id);
          find('.sp-about').click();
          test(find('#sp-notes').offsetHeight===0,'close notes');
        }
        dialog.close();
      }
      return {players:seen.size,checked:checked.length,bad};
    },kid);
    console.log(name,JSON.stringify(layout));
    assert.equal(layout.players,30);
    await choose(2);
    await page.locator('[data-pick="17"]').focus();
    await shot('defender');
    await page.keyboard.press('Escape');
    assert.deepEqual(await current(),before);
    if(previewFirst){
      await choose(9);
      const top=()=>page.locator('.five-roster').evaluate(e=>e.getBoundingClientRect().bottom);
      const bottom=await top();
      for(const num of [7,11,7,7]){
        await click('[data-pick="'+num+'"]');
        assert.equal(await page.locator('.sp-copy b').textContent(),String(num));
        assert.equal(await top(),bottom);
        assert.deepEqual(await current(),before);
        assert.equal(await page.locator('[data-confirm]').textContent(),num===11?
          (kid?'いれかえ':'入れ替える'):(kid?'こうたい':'交代する'));
      }
      await shot('preview');
      await click('[data-pick="9"]');
      assert(await page.locator('[data-confirm]').isDisabled());
      await click('[data-pick="11"]');await click('[data-close]');
      assert.deepEqual(await current(),before);
    }
    await choose(9);await pick(11);
    const swapped=await current();
    assert.deepEqual(swapped.numbers.slice(9),[11,9]);
    assert.equal(swapped.focus,'dm');
    await choose(9);await pick(26);
    const replaced=await current();
    assert.deepEqual(replaced.numbers.slice(9),[26,9]);
    assert.deepEqual(replaced.other,before.other);
    assert.equal(replaced.focus,'dm');
    assert.equal(new Set(replaced.numbers).size,11);
    await page.goto(base+'#match/'+course+'/small');
    await team();await click('.five-pick[data-slot="2"]');
    await shot('five');
    const n=+(await page.locator('.five-pick[data-slot="2"] b').textContent());
    const n2=+(await page.locator('.five-pick[data-slot="3"] b').textContent());
    await pick(n2);
    assert.equal(+(await page.locator('.five-pick[data-slot="3"] b').textContent()),n);
    await click('.five-pick[data-slot="4"]');await pick(19);
    await page.reload();
    await team();
    assert.equal(await page.locator('.five-pick[data-slot="4"] b').textContent(),'19');
    assert.deepEqual(await current(),replaced);
    // Simulate the standard physical layout only. A real device is still required.
    await page.goto(base+'#match/'+course);
    await team();await choose(9);
    await page.evaluate(name=>{
      const controller={index:0,id:name,connected:true,mapping:'standard',axes:[0,0],
        buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
      Object.defineProperty(navigator,'getGamepads',{value:()=>[controller]});
      window.testPad=controller;
      window.dispatchEvent(new Event('gamepadconnected'));
    },kid?'Nintendo Switch 2 Pro Controller':'DualSense');
    const press=key=>page.evaluate(async key=>{
      const frame=()=>new Promise(done=>requestAnimationFrame(done));
      const target=testPad.buttons[key];
      await frame();target.pressed=true;target.value=1;await frame();await frame();
      target.pressed=false;target.value=0;await frame();await frame();
    },key);
    await press(13);
    assert.equal(await page.locator('.sp-copy b').textContent(),'7');
    await press(1);
    assert(!await page.locator('#info').isVisible());
    assert.deepEqual(await current(),replaced);
    await choose(9);await press(13);await press(0);
    assert.equal((await current()).numbers[9],7);
    assert.deepEqual(errors,[]);
    assert.deepEqual(layout.bad,[],name);
  }finally{await context.close()}
}
try{
  const sizes=[['desktop',1440,900,false,false],['small',320,568,true,false],['small-kid',320,568,true,true],
    ['phone',390,844,true,true],['landscape',844,390,true,false],['compact',568,320,true,true],
    ['tablet',768,1024,true,false],['narrow',375,667,true,false],
    ['medium',360,780,true,false],['wide',800,450,true,false],['laptop',1280,720,false,false],
    ['short',667,375,true,false],['portrait',390,844,true,false]];
  for(const args of sizes){
    if(process.env.VIEWS&&!process.env.VIEWS.split(',').includes(args[0]))continue;
    try{await device(...args)}catch(e){console.error(args[0],e);process.exitCode=1}
  }
}finally{await browser.close()}
