// Run on a local server. Compare the same camera at a fixed match instant
// across both raster paths. Block workers in a fresh page to exercise fallback.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)('playwright');
const base=process.env.PITCH_URL||'http://127.0.0.1:3000/';
const dir=process.env.PITCH_CAPTURES;
if(dir)mkdirSync(dir,{recursive:true});
const executablePath=process.env.CHROMIUM||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined);
const browser=await chromium.launch({executablePath,headless:true,args:['--disable-gpu']});
const cases=[
  ['day',390,844,true,'day'],['evening',844,390,true,'evening'],
  ['night',1366,768,true,'night'],['small',390,844,false,'day']
];
async function exercise([name,width,height,xi,lighting],path){
  const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try{
    await page.goto(base+'#home/intro');
    const data=await page.evaluate(async ({path,xi,lighting,save})=>{
      const original=window.Worker;
      let created=0,ended=0;
      if(path==='sync')window.Worker=undefined;
      else if(path==='denied')window.Worker=class {
        constructor(){throw new DOMException('Worker denied','SecurityError')}
      };
      else window.Worker=class extends original{
        constructor(url){
          super(url);created++;
          if(path==='lost')this.postMessage=()=>setTimeout(()=>this.onerror(new Event('error')),30);
        }
        terminate(){ended++;super.terminate()}
      };
      const s=Five.make(false,0,30,xi?Object.values(Squad.lineup(false)):[],2831);
      Five.start(s);
      const canvas=document.createElement('canvas');
      canvas.style.cssText='position:fixed;left:0;top:0;width:100vw;height:64vw';
      canvas.dataset.render='2d';
      document.body.append(canvas);
      const camera=Broadcast.create(canvas,false,true,true);
      const frame=()=>{
        const c=camera.begin(s,1,true,-1);
        return c;
      };
      if(path==='change'){
        for(const light of ['night','evening']){
          canvas.dataset.lighting=light;
          frame();
        }
      }
      canvas.dataset.lighting=lighting;
      const start=performance.now(),ctx=frame(),first=performance.now()-start;
      const initial=canvas.dataset.surface;
      const capture=()=>canvas.toDataURL().split(',')[1];
      const preview=save?capture():null;
      const q={x:419,y:185},pre=camera.pt(q);
      let count=0;
      while(canvas.dataset.surface!=='ready'){
        if(performance.now()-start>18000)throw new Error('stadium not ready');
        await new Promise(resolve=>requestAnimationFrame(resolve));
        frame();count++;
      }
      const ready=performance.now()-start,end=camera.pt(q);
      const read=camera.lens.inverse(end.x,end.y);
      frame();frame();
      const copy=document.createElement('canvas');
      copy.width=256;copy.height=164;
      const small=copy.getContext('2d',{willReadFrequently:true});
      small.drawImage(ctx.canvas,0,0,256,164);
      const pixels=Array.from(small.getImageData(0,0,256,164).data);
      const result=save?capture():null;
      camera.dispose();
      return {first,ready,count,initial,created,ended,pre,end,read,pixels,preview,result};
    },{path,xi,lighting,save:!!dir&&path==='async'});
    assert.deepEqual(errors,[]);
    assert.deepEqual(data.pre,data.end);
    assert(Math.hypot(data.read.x-419,data.read.y-185)<1e-6);
    const sync=['sync','denied'].includes(path);
    assert.equal(data.initial,sync?'ready':'preparing');
    assert.equal(data.created,sync?0:path==='change'?3:1);
    assert.equal(data.created,data.ended);
    if(data.preview){
      for(const key of ['preview','result'])
        writeFileSync(dir+'/'+name+'-'+key+'.png',Buffer.from(data[key],'base64'));
    }
    console.log(name,path,'first',Math.round(data.first),'ready',Math.round(data.ready),
      'frames',data.count,'workers',data.created);
    return data.pixels;
  }finally{await page.close()}
}
try{
  for(const spec of cases){
    if(process.argv.length>2&&!process.argv.includes(spec[0]))continue;
    const ref=await exercise(spec,'sync');
    for(const path of spec[0]==='day'?['async','change','denied','lost']:['async']){
      const pixels=await exercise(spec,path);
      let sum=0,big=0;
      for(let i=0;i<pixels.length;i++){
        const d=Math.abs(pixels[i]-ref[i]);sum+=d;if(d>16)big++;
      }
      const mean=sum/pixels.length;
      console.log('✓',spec[0],path,'average channel delta',mean.toFixed(4),'outliers',big);
      assert(mean<2&&big<pixels.length*.02,'finished field matches the synchronous pitch');
    }
  }
}finally{await browser.close()}
