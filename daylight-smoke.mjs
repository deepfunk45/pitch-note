// Optional local match setup check for display preferences and the 2D path.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync,mkdirSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const base=process.env.PITCH_URL||'http://127.0.0.1:3000/';
const dir=process.env.PITCH_CAPTURES;
if(dir)mkdirSync(dir,{recursive:true});
const executablePath=process.env.CHROMIUM||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined);
const browser=await chromium.launch({executablePath,headless:true,args:["--disable-gpu"]});
async function exercise(name,width,height,kid=false){
  const touch=width<=900;
  const p=await browser.newPage({locale:'ja-JP',viewport:{width,height},isMobile:touch,hasTouch:touch,serviceWorkers:'block'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(30000);
  const act=q=>p.locator(q+':visible')[touch?'tap':'click']();
  const choice=id=>'[data-choice=lighting][value="'+id+'"]';
  const capture=async id=>{
    const bad=await p.evaluate(()=>{
      const problems=[];
      if(document.documentElement.scrollWidth>innerWidth)problems.push('page width');
      const band=document.querySelector('.five-pair[data-kickoff]');
      const rect=e=>e.getBoundingClientRect();
      if(band?.offsetWidth){
        const a=rect(band.querySelector('div:last-child .five-badge')),b=rect(band.querySelector('[data-sky-options] span'));
        if(a.right+3>b.left)problems.push('crowded away team '+(b.left-a.right));
        if(rect(band.querySelector('div')).left<rect(band).left)problems.push('home badge');
      }
      for(const b of document.querySelectorAll('.sky-list button,[data-sky-options]')){
        if(!b.offsetWidth)continue;
        if(rect(b.querySelector('span')).width>b.clientWidth+1||rect(b).height<44)problems.push(b.textContent);
      }
      return problems;
    });
    if(dir)await p.screenshot({path:dir+'/'+name+'-'+id+'.png'});
    errors.push(...bad);
  };
  try{
    await p.goto(base+'#match/'+(kid?'tactics':'intro'));
    await p.waitForSelector('[data-five=go]');
    await capture('day');
    const quick=p.locator('[data-sky-options]');
    if(await quick.isVisible()){
      await act('[data-sky-options]');
      assert(await p.locator(choice(0)).evaluate(e=>e===document.activeElement));
    }else await act('[data-config=options]');
    await act('[data-choice=renderer][value="2"]');
    for(const id of [1,2]){
      await act(choice(id));
      assert.equal(await p.locator(choice(id)).getAttribute('aria-pressed'),'true');
      assert.equal(await p.evaluate(kid=>FiveScreen.settings(kid).lighting,kid),id);
      assert.equal(await p.evaluate(kid=>FiveScreen.settings(!kid).lighting,kid),0);
      await capture(id===1?'dusk':'night');
    }
    await p.reload();await p.waitForSelector('[data-kickoff=night]',{state:'attached'});
    if(!process.env.LOBBY_ONLY){
      await p.evaluate(()=>{
        const draw=window.drawStadium;
        window.rasters=[];
        window.drawStadium=Object.assign((...args)=>{
          if(args[3])rasters.push(args[4]);
          return draw(...args);
        },draw);
      });
      await act('[data-five=go]');
      const game='.ground canvas[data-world="2d"]';
      const canvas=p.locator(game);
      await canvas.waitFor();await p.waitForFunction(()=>rasters?.length);
      const pixels=()=>canvas.evaluate(c=>{
        const ctx=c.getContext('2d'),d=ctx.getImageData(0,0,c.width,c.height).data;
        const sum=[0,0,0];for(let i=0;i<d.length;i+=64)for(let k=0;k<3;k++)sum[k]+=d[i+k];
        return sum.map(v=>+(v*64/d.length).toFixed(2));
      });
      const field=[];
      for(const [i,light] of ['night','evening','day'].entries()){
        if(i){
          await act('[data-pause]');await act('[data-desk=display]');
          await act(choice(2-i));await capture('pause'+i);
          await act('[data-five=continue]');
          await p.waitForFunction(n=>rasters.length===n,i+1);
        }
        await p.waitForFunction(()=>document.querySelector('.ground canvas[data-world="2d"]').dataset.surface==='ready');
        assert.equal(await canvas.getAttribute('data-lighting'),light);
        await capture('pitch-'+light);
        field.push(await pixels());
      }
      assert.deepEqual(await p.evaluate(()=>rasters),['night','evening','day']);
      console.log(name,'RGB night, evening, day',field);
      assert(new Set(field.map(rgb=>rgb.join(','))).size===3);
      await act('[data-pause]');await act('[data-five=lobby]');
    }
    await act('[data-size="5"]');
    assert.equal(await p.locator('[data-choice=lighting]').count(),0);
    assert.deepEqual(errors,[]);
    console.log('✓',name,width,height,'lighting choices and saved profile');
  }catch(e){
    console.error(name,e.message,errors);
    if(dir)await p.screenshot({path:dir+'/'+name+'-error.png'}).catch(()=>{});
    process.exitCode=1;
  }finally{await p.close()}
}
try{
  for(const args of [['desktop',1440,900],['phone',390,844,true],['landscape',844,390],
    ['small',320,568,true],['compact',667,375,true],['tablet',768,1024],['narrow',360,710]]){
    if(process.argv.length<3||process.argv.slice(2).includes(args[0]))await exercise(...args);
  }
}finally{await browser.close()}
