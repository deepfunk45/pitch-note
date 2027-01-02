// Optional Chromium run. Use a fresh profile for each size. The only
// simulated device is the standard gamepad used to check auto-hiding.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync,mkdirSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const base=process.env.PITCH_URL||'http://127.0.0.1:3000/';
const dir=process.env.PITCH_CAPTURES;
if(dir)mkdirSync(dir,{recursive:true});
const executablePath=process.env.CHROMIUM||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined);
const browser=await chromium.launch({executablePath,headless:true,args:['--disable-gpu']});
const sizes={desktop:[1366,768],wide:[844,390],compact:[667,375],short:[568,320],phone:[390,844],small:[320,568],
  tablet:[1024,768],tiny:[480,280],square:[740,690],narrow:[360,716]};
async function exercise(name){
  const [width,height]=sizes[name],touch=name!=='desktop',kid=touch&&name!=='compact';
  const p=await browser.newPage({locale:'ja-JP',viewport:{width,height},isMobile:touch,hasTouch:touch,serviceWorkers:'block'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(20000);
  const act=q=>p.locator(q+':visible')[touch?'tap':'click']();
  const shot=async label=>{if(dir)await p.screenshot({path:dir+'/'+name+'-'+label+'.png'})};
  async function layout(label,mode,pad=false){
    await p.waitForFunction(mode=>{
      const c=document.querySelector('.ground canvas');
      return c&&(c.dataset.immersive==='true')===mode;
    },mode);
    const result=await p.evaluate(async({mode,pad})=>{
      for(let i=0;i<3;i++)await new Promise(requestAnimationFrame);
      const rect=q=>document.querySelector(q).getBoundingClientRect();
      const issues=[],screen=rect('.ground canvas');
      if(document.documentElement.scrollWidth>innerWidth+1)issues.push('page width');
      if(mode&&(Math.abs(screen.width-innerWidth)>1||Math.abs(screen.height-innerHeight)>1))issues.push('crop');
      const panels=['.five-score','.five-clock','.five-tools','.five-strip','.stick','.actions','.five-radar'];
      const hit=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&
        Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
      for(const [i,key] of panels.entries()){
        const r=rect(key);
        if(!r.width||!r.height)continue;
        if(r.left<-.5||r.right>innerWidth+.5||r.top<-.5||r.bottom>innerHeight+.5)issues.push(key+' outside');
        for(const other of panels.slice(i+1))if(hit(r,rect(other)))issues.push(key+' hits '+other);
      }
      for(const b of document.querySelectorAll('.five-tools button,.five-strip button,.actions button')){
        const r=b.getBoundingClientRect();
        if(!r.width||!r.height)continue;
        const action=b.dataset.fiveKey;
        if(!b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))issues.push((action||b.outerHTML.slice(0,55))+' hidden');
        if(action&&mode&&r.height<43.5)issues.push(action+' small');
      }
      for(const e of document.querySelectorAll('.five-score b,.five-clock b,.five-strip :is(strong,.xi-active,.xi-cue,span)')){
        if(e.clientWidth&&e.scrollWidth>e.clientWidth+2)issues.push(e.innerText+' clipped by '+(e.scrollWidth-e.clientWidth));
      }
      if(pad!==(!rect('.actions').width))issues.push('pad visibility');
      return {issues,area:[screen.width,screen.height].map(Math.round)};
    },{mode,pad});
    await shot(label);
    assert.deepEqual(result.issues,[],name+' '+label);
    return result.area;
  }
  try{
    await p.addInitScript(kid=>{
      localStorage.setItem('pitch-note:five:26-27:'+(kid?'kid':'adult'),JSON.stringify({renderer:2,level:0}));
      window.controllers=[];
      Object.defineProperty(navigator,'getGamepads',{value:()=>window.controllers});
    },kid);
    await p.goto(base+'#home/'+(kid?'tactics':'intro'));
    await p.waitForSelector('.quick-play');
    await p.evaluate(()=>{
      const make=Five.make,field=window.makeFiveField;
      window.makeFiveField=(...args)=>window.fieldView=field(...args);
      Five.make=(...args)=>{args[4]=2831;return window.fixture=make(...args)};
    });
    await act('.quick-play');
    await p.waitForSelector('.on-air .air-portrait svg',{state:'attached'});
    const wide=width>height;
    const area=await layout('start',wide);
    if(!touch){
      assert.match(await p.locator('.five-strip>span').innerText(),/X/);
      await p.waitForTimeout(3300);
      assert(await p.locator('[data-view]').isVisible(),'camera stays available at kickoff');
    }
    if(wide)assert(await p.evaluate(()=>{
      const c=document.querySelector('.ground canvas').getBoundingClientRect();
      const lens=fieldView.lens,k=Math.min(c.width/1000,c.height/lens.height);
      const panel=document.querySelector('.five-strip').getBoundingClientRect();
      const receiver=fixture.hint?.receiver;
      return [fixture.user,receiver,fixture.ball].filter(Boolean).every(player=>{
        const q=lens.point(player),x=c.x+c.width/2+(q.x-500)*k,y=c.y+c.height/2+(q.y-lens.height/2)*k;
        return x+4<panel.left||x-4>panel.right||y+4<panel.top||y-PitchScale.height*q.k*k>panel.bottom;
      });
    }),name+' the active player, suggested player and ball stay clear of the name strip');
    await act('.five-strip [data-board]');
    await p.waitForSelector('dialog.xi-modal[open]');
    await p.keyboard.press('Escape');
    await p.waitForSelector('dialog[open]',{state:'hidden'});
    if(width>=530&&wide){
      if(!await p.locator('[data-fullscreen]').isVisible())await act('.show-tools');
      await act('[data-fullscreen]');
      await p.waitForSelector('[data-fullscreen][aria-pressed=true]',{state:'attached'});
      await layout('expanded',true);
      if(!await p.locator('[data-fullscreen]').isVisible())await act('.show-tools');
      await act('[data-fullscreen]');
      await p.waitForSelector('[data-fullscreen][aria-pressed=false]',{state:'attached'});
      await layout('in-tab',true);
    }
    if(name==='wide'||name==='phone'||!touch){
      await p.setViewportSize({width:height,height:width});
      await layout('turn',!wide);
      await p.setViewportSize({width,height});
      await layout('return',wide);
    }
    if(name!=='tiny'){
      await p.evaluate(()=>{
        controllers.push({index:0,connected:true,id:'DualSense',mapping:'standard',axes:[0,0],
          buttons:Array.from({length:17},()=>({pressed:false,value:0}))});
        dispatchEvent(new Event('gamepadconnected'));
      });
      await p.waitForSelector('.pad-only');
      await layout('pad',wide,true);
      await p.evaluate(()=>{controllers.length=0;dispatchEvent(new Event('gamepaddisconnected'))});
      await p.waitForSelector('.pad-only',{state:'detached'});
      await p.waitForSelector('.intermission');
      await act('[data-five=continue]');
      await layout('touch',wide);
    }
    let split;
    if(wide&&width>=530){
      for(const id of [1,0]){
        await act('[data-pause]');await act('[data-desk=display]');
        const choice='dialog [data-choice=splitControls][value="'+id+'"]';
        await act(choice);
        assert.equal(await p.locator(choice).getAttribute('aria-pressed'),'true');
        await act('[data-five=continue]');
        if(id)split=await layout('split',false);
        else await layout('broad',true);
      }
    }
    const before=await p.evaluate(()=>fixture.user.num);
    if(touch)await act('[data-five-key=pass]');else await p.keyboard.press('x');
    await p.waitForFunction(n=>fixture.user.num!==n,before);
    await p.waitForFunction(()=>fixture.clock>.8);
    await layout('received',wide);
    assert.deepEqual(errors,[]);
    console.log('✓',name,area,split||'', 'kickoff, board, gamepad, receiver');
  }finally{await p.close()}
}
const list=process.argv.slice(2);
try{for(const name of list.length?list:Object.keys(sizes))await exercise(name)}
finally{await browser.close()}
