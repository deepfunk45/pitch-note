// Optional browser checks for XI cameras, a real GL context loss and
// the post-match player. Runs in isolated profiles. Supply a local server.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync,mkdirSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const base=process.env.PITCH_URL||'http://127.0.0.1:3000/';
const dir=process.env.PITCH_CAPTURES;
const light=process.env.PITCH_LIGHT||'day';
const lightId=['day','evening','night'].indexOf(light);
assert(lightId>=0,'PITCH_LIGHT must be day, evening or night');
if(dir)mkdirSync(dir,{recursive:true});
const executablePath=process.env.CHROMIUM||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined);
const browser=await chromium.launch({executablePath,headless:true});
async function exercise(name,width,height,kid=false,noGPU=false){
  const touch=width<=900;
  const p=await browser.newPage({locale:'ja-JP',viewport:{width,height},isMobile:touch,hasTouch:touch,serviceWorkers:'block'});
  const errors=[];
  p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
  p.on('console',m=>{if(m.type()==='error'&&/WebGL|shader/i.test(m.text()))errors.push(m.text())});
  p.setDefaultTimeout(30000);
  const click=q=>p.locator(q).first()[touch?'tap':'click']();
  const shot=async id=>{
    const info=await p.evaluate(()=>{
      const boxes=[...document.querySelectorAll('.with-world canvas')].filter(c=>!c.hidden&&c.clientWidth);
      const shifted=boxes.some(c=>{
        const a=c.getBoundingClientRect(),b=c.parentElement.querySelector('canvas').getBoundingClientRect();
        return ['width','height','x','y'].some(k=>Math.abs(a[k]-b[k])>1.1);
      });
      const clipped=[...document.querySelectorAll('.ft-review-top,.ft-review button,.ft-review-controls,.five-group button')]
        .filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>e.className+' '+e.textContent);
      return {width:document.documentElement.scrollWidth,shifted,clipped};
    });
    if(dir)await p.screenshot({path:dir+'/'+name+'-'+id+'.png'});
    assert(info.width<=width);assert(!info.shifted,'overlay alignment');
    assert.deepEqual(info.clipped,[],name+' '+id);
  };
  try{
    if(noGPU)await p.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(name,...args){
        return name==='webgl2'?null:get.call(this,name,...args);
      };
    });
    await p.goto(base+'#match/'+(kid?'tactics':'intro'));
    await click('[data-config=options]');
    await click('[data-choice=renderer][value="1"]');
    assert.equal(await p.evaluate(k=>FiveScreen.settings(k).renderer,kid),1);
    if(lightId)await click('[data-choice=lighting][value="'+lightId+'"]');
    assert.equal(await p.evaluate(k=>FiveScreen.settings(k).lighting,kid),lightId);
    await shot('options');
    await p.evaluate(()=>{
      const make=Five.make,advance=Five.advance,create=MatchWorld.create;
      Five.make=(...args)=>{args[2]=30;args[4]=2831;return window.matchState=make(...args)};
      MatchWorld.create=(...args)=>window.world= create(...args);
      window.faster=false;let i=0;
      Five.advance=(s,dt,input,tick)=>{
        if(!window.faster)return;
        // This is the seeded match-replay-test fixture. Execute more
        // simulation ticks between paints. All events and poses come from Five.
        for(let j=0;j<22&&s.phase!=='half'&&s.phase!=='end';j++){
          if(s.owner===s.user&&s.held>.81)Five.kick(s,Five.suggestion(s)?.kind||'pass',0);
          advance(s,[.02,.045,.03,.08][i++%4],null,tick);
        }
      };
    });
    await click('[data-five=go]');
    await p.waitForSelector('.ground canvas[data-world="'+(noGPU?'fallback':'3d')+'"]');
    assert.equal(await p.locator('.ground canvas').first().getAttribute('data-lighting'),light);
    await shot('start');
    if(!noGPU){
      const err=await p.evaluate(()=>{
        const s=matchState,c=document.querySelector('.ground canvas'),l=world.camera,b=c.getBoundingClientRect();
        const k=Math.min(b.width/1000,b.height/l.height);
        const errors=s.players.concat(s.ball).map(p=>{
          const xy=l.point(p);
          const a=Broadcast.touch(c,{clientX:b.left+b.width/2+k*(xy.x-500),clientY:b.top+b.height/2+k*(xy.y-l.height/2)});
          return Math.hypot(p.x-a.x,p.y-a.y);
        });
        return Math.max(...errors);
      });
      assert(err<.002,'3D touch unprojection '+err);
      if(await p.locator('.show-tools').isVisible())await click('.show-tools');
      await click('[data-view]');
      await p.waitForSelector('[data-xi-view=wide]');
      await shot('wide');
      await p.evaluate(()=>{
        window.original=matchState;
        document.querySelector('.pitch-world').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();
      });
      await p.waitForSelector('.ground canvas[data-world=fallback]');
      assert(await p.evaluate(()=>original===matchState&&!document.querySelector('.pitch-world')));
      await shot('fallback');
    }
    if(noGPU){
      assert.equal(await p.locator('.pitch-world').count(),0);assert.deepEqual(errors,[]);
      console.log('✓',name,'no WebGL2 → Canvas');return;
    }
    await p.evaluate(()=>{window.faster=true});
    await click('[data-five=continue]');
    await p.waitForSelector('.ft-report:not([hidden])');
    await click('[data-ft-tab=map]');
    await click('[data-ft-watch]');
    await p.locator('.ft-review input').evaluate(e=>{e.value=680;e.dispatchEvent(new Event('input',{bubbles:true}))});
    const check=async angle=>{
      const state=await p.evaluate(()=>{
        const e=document.querySelector('.ft-review canvas');
        return [e.dataset.world,e.dataset.angle,document.querySelector('.ft-review input').value,e.dataset.lighting];
      });
      assert.equal(state[0],angle==='flat'?'2d':'3d');assert.equal(state[1],angle);assert.equal(state[2],'680');
      assert.equal(state[3],light);
      await shot('replay-'+angle);
    };
    for(const a of ['side','goal','net','track','flat']){
      if(!touch&&a==='track')await p.keyboard.press('c');
      else await click('[data-ft-angle]');
      await check(a);
    }
    await click('[data-ft-return]');
    assert.equal(await p.locator('.pitch-world').count(),0);
    assert.deepEqual(errors,[]);
    console.log('✓',name,'3D, touch projection, wide, context loss, full match, four views, seek and cleanup');
  }finally{await p.close()}
}
const cases={desktop:[1280,800],phone:[390,844,true],landscape:[844,390],small:[320,568,true],fallback:[1024,768,false,true]};
try{
  for(const name of process.argv.length>2?process.argv.slice(2):Object.keys(cases))await exercise(name,...cases[name]);
}finally{await browser.close()}
