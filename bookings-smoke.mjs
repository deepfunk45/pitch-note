// Local browser regression for discipline. Arrange the initial contact only.
// The actual collision sweep, card decision, user switch and report run in-game.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync,mkdirSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const base=process.env.PITCH_URL||'http://127.0.0.1:3000/';
const dir=process.env.PITCH_CAPTURES;
if(dir)mkdirSync(dir,{recursive:true});
const executablePath=process.env.CHROMIUM||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined);
const b=await chromium.launch({headless:true,executablePath});
async function test(name,width,height,kid){
  const touch=width<1000;
  const p=await b.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,serviceWorkers:'block',locale:'ja-JP',reducedMotion:'reduce'});
  const err=[];
  p.on('pageerror',e=>{console.error(e);err.push(e.message)});
  p.setDefaultTimeout(15000);
  const scan=async id=>{
    const info=await p.evaluate(()=>({
      width:document.documentElement.scrollWidth,
      clipped:[...document.querySelectorAll('.ref-call,.ref-list,.ref-list b,.ref-list li,.ref-total,.ft-tabs button,.ft-stats,.ft-headline')]
        .filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+2).map(el=>el.className)
    }));
    if(dir)await p.screenshot({path:dir+'/'+name+'-'+id+'.png'});
    assert(info.width<=width);
    assert.deepEqual(info.clipped,[],name+' '+id);
  };
  const click=q=>p.locator(q).first()[touch?'tap':'click']();
  try{
    await p.goto(base+'#home/'+(kid?'tactics':'intro'));
    await p.waitForSelector('.quick-play');
    await p.evaluate(kid=>{
      const make=Five.make,advance=Five.advance;
      Five.make=(...args)=>{args[4]=42777;return window.state=make(...args)};
      Five.advance=(s,dt,...rest)=>{
        if(window.hold)return;
        const n=s.cards.length;
        advance(s,dt,...rest);
        if(s.cards.length>n)window.hold=true;
      };
      const cfg=FiveScreen.settings(kid);
      Object.assign(cfg,{seconds:30,tempo:1.25,level:1,lastSize:11});
      localStorage.setItem(FiveScreen.key(kid),JSON.stringify(cfg));
    },kid);
    await click('.quick-play');
    await p.waitForSelector('.five-shell');
    const contact=async(slot,speed=7.75)=>{
      const before=await p.evaluate(({slot,speed})=>{
        const s=window.state,g=PitchScale,m=g.unit;
        for(const p of s.players)Object.assign(p,p.home,{vx:0,vy:0,tackle:0,kick:0,recover:0});
        const a=s.bySlot[1][9],q=s.bySlot[0][slot];
        Object.assign(a,{x:500,y:g.mid,vx:0,dy:0,dx:-1});
        Object.assign(q,{x:a.x+.93*m,y:a.y,vx:-speed*m,tackle:.17,tx:-1,ty:0});
        Object.assign(s.ball,{x:a.x-.64*m,y:a.y,z:0});
        Object.assign(s,{phase:'play',possession:1,owner:a,lastTouch:a,user:q.gk?s.bySlot[0][9]:q,
          held:0,think:0,shield:0,flight:null,offside:null,advantage:null,setPiece:null,kickoffTaker:null});
        BallControl.acquire(s,a,null,true);
        window.hold=false;
        return s.cards.length;
      },{slot,speed});
      await p.waitForFunction(n=>state.cards.length>n,before);
      return p.evaluate(()=>state.cards.at(-1));
    };
    assert.equal((await contact(2,6.1)).kind,'yellow');
    await p.waitForSelector('.ref-call .yellow');await scan('yellow');
    await click('[data-pause]');await p.waitForSelector('.intermission .ref-list');await scan('pause');
    await click('[data-five=continue]');await p.waitForSelector('.intermission',{state:'hidden'});
    assert.equal((await contact(2,6.1)).kind,'secondYellow');
    await p.waitForSelector('.ref-call .secondYellow');
    assert.equal(await p.getAttribute('.five-score>span:first-child','data-dismissed'),'1');
    await scan('second');
    await p.evaluate(()=>{
      Object.assign(state,{phase:'play',clock:29.9999,lastPlay:null,addedTime:0,setPiece:null,owner:state.user,lastTouch:state.user,possession:0,flight:null,advantage:null,held:0});
      Object.assign(state.user,{x:500,y:344,dx:1,dy:0});
      Object.assign(state.ball,{x:505,y:344,z:0});
      BallControl.acquire(state,state.user,null,true);window.hold=false;
    });
    await p.waitForSelector('.ft-half .ref-list');
    await scan('half');
    await click('[data-five=continue]');
    assert.equal((await contact(0)).kind,'red');
    assert.equal(await p.evaluate(()=>state.teams[0][0].gk),true);
    await p.waitForSelector('.ref-call .red');
    await scan('keeper');
    for(const slot of [3,4,6])await contact(slot);
    await p.waitForSelector('.ft-complete [data-ft-tab=cards]');
    await scan('abandoned');
    assert.match(await p.innerText('#five-status'),kid?/ちゅうし/:/中止/);
    await click('[data-ft-tab=cards]');
    assert.equal(await p.locator('.ref-list li').count(),6);
    await scan('list');
    const settings=await p.evaluate(kid=>FiveScreen.settings(kid),kid);
    assert.deepEqual(settings.recordXI,[0,0,0]);assert.deepEqual(settings.history,[]);
    await click('[data-five=go]');await p.waitForFunction(()=>state.cards.length===0);
    assert.equal(await p.evaluate(()=>state.players.length),22);
    assert.deepEqual(err,[]);
    console.log('✓ Bookings, emergency GK, abandonment, report and rematch',name,width,height);
  }catch(e){
    console.log(name,await p.evaluate(()=>[location.hash,window.state?.phase,window.state?.cards]));
    if(dir)await p.screenshot({path:dir+'/'+name+'-error.png'});
    throw e;
  }finally{await p.close()}
}
try{
  for(const v of [['pc',1280,800,false],['mobile',390,844,true],['wide',844,390,false],['small',320,568,true]])
    if(!process.argv[2]||process.argv.slice(2).includes(v[0]))await test(...v);
}finally{await b.close()}
