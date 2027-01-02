// Optional local WebGL2 check. No server, profiles or external assets.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const {chromium}=createRequire(import.meta.url)('playwright');
const executablePath=process.env.CHROMIUM||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined);
const browser=await chromium.launch({executablePath,headless:true,args:['--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage({viewport:{width:1080,height:720}});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.setContent('<div><canvas data-xi-view="follow" data-render="3d"></canvas></div>');
  for(const name of ['stadium','players','broadcast','arena','squad','goalkeeping','soccer','officials',
    'player-rig','footwork','world-camera','world-shaders','pitch-geometry','stand-model','match-world',
    'match-roles','five-ai','referee','ball-physics','impact','ball-control','body-physics','net-physics',
    'five','five-field','match-replay']){
    await page.addScriptTag({path:fileURLToPath(new URL('./'+name+'.js',import.meta.url))});
  }
  const results=await page.evaluate(()=>{
    const canvas=document.querySelector('canvas');
    let world;
    const create=MatchWorld.create;
    MatchWorld.create=(...args)=>world=create(...args);
    const make=()=>Five.make(false,0,30,Object.values(Squad.lineup(false)),2831);
    const s=make();Five.start(s);
    const paint=makeFiveField(canvas,false);
    const results=[];
    const test=(name,resize,render,w,h)=>{
      canvas.style.width=w+'px';canvas.style.height=h+'px';resize();
      let first,gl,start;
      function draw(mode){
        if(mode)canvas.dataset.lighting=mode;
        else delete canvas.dataset.lighting;
        render();
        if(canvas.dataset.world!=='3d'||!world)throw new Error('WebGL2 unavailable');
        first??=world;
        if(world!==first)throw new Error('Recreated context while switching');
        gl??=canvas.nextElementSibling.getContext('webgl2');
        const image=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
        gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,image);
        if(gl.getError()!==gl.NO_ERROR)throw new Error('WebGL error in '+mode);
        const lens=world.camera;
        const transform=[...lens.eye,...lens.forward,...lens.lens].join(',');
        start??=transform;
        if(start!==transform)throw new Error('Camera moved');
        const y=.56*lens.height,q=lens.point(lens.inverse(532,y));
        if(Math.hypot(q.x-532,q.y-y)>.002)throw new Error('Incorrect touch projection');
        return image;
      }
      function changed(a,b){
        let n=0;
        for(let i=0;i<a.length;i+=4)n+=a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2];
        return n*4/a.length;
      }
      const day=draw(),evening=draw('evening'),night=draw('night');
      const reset=changed(day,draw('day')),repeat=changed(night,draw('night'));
      const unknown=changed(day,draw('unknown'));
      results.push({name,reset,repeat,unknown,sunset:changed(day,evening),lamps:changed(evening,night)});
    };
    test('portrait',paint.resize,()=>paint(s,1,false),390,421);
    test('full',paint.resize,()=>paint(s,1,false),960,614);
    test('reduced',paint.resize,()=>paint(s,1,true),960,614);
    paint.dispose();
    const match=make(),r=MatchReplay.recorder(match);Five.start(match);
    for(let i=0;i<9000&&match.phase!=='end';i++){
      if(match.phase==='half')Five.start(match);
      if(match.owner===match.user&&match.held>.81)Five.kick(match,Five.suggestion(match)?.kind||'pass',0);
      Five.advance(match,1/60,null,r.tick);
    }
    const clip=r.clips.get(0)||r.saves[0];
    if(!clip)throw new Error('No goal or save in fixture');
    const viewer=MatchReplay.player(canvas,clip);
    for(const angle of ['goal','net','track']){
      canvas.dataset.angle=angle;
      test(angle,viewer.resize,()=>viewer.draw(viewer.duration*.91),490,529);
    }
    viewer.dispose();
    if(document.querySelector('.pitch-world'))throw new Error('Leaked surface');
    return results;
  });
  assert.deepEqual(errors,[]);
  for(const {name,reset,repeat,unknown,sunset,lamps} of results){
    assert.equal(reset+repeat+unknown,0,name+' deterministic light switching');
    assert(sunset>.35&&lamps>.35,name+' distinct lighting');
  }
  console.log('✓ Day, evening and night, live switching, touch coordinates, reduced motion, replays and cleanup');
}finally{await browser.close()}
