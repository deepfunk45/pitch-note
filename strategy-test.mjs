// Run with node strategy-test.mjs. Coordinates use the same SVG units as pitch.js.
import assert from 'node:assert/strict';

globalThis.window={};
await import('./tactics.js');
await import('./practice.js');
await import('./strategy.js');
await import('./squad.js');
await import('./pitch.js');
await import('./playbook.js');
const {tactics,practice:study,quizDiagram,Playbook}=window;
const {Strategy,Squad}=window;
assert.equal(Strategy.xi.length,11);
assert.deepEqual(Strategy.xi.map(x=>x[0]).sort(),Squad.slots.map(s=>s.id).sort());
assert.doesNotMatch(JSON.stringify(Strategy.words),/\p{Script=Han}/u);
for(const [,code] of Strategy.xi){
  const role=Strategy.roles[code];
  assert.equal(Strategy.say(code+'は'),role[0]+'は');
  for(const n of role.slice(3))assert(tactics[n-1]);
}
for(const phase of [0,1]){
  const lines={};
  for(const [,code,...xy] of Strategy.xi){
    if(code==='GK')continue;
    const x=xy[phase*2];lines[x]=(lines[x]||0)+1;
  }
  assert.deepEqual(Object.values(lines),phase?[4,4,2]:[4,2,3,1]);
}
const roles=['GK','CB','DM','AM','WG','SB','CM','CF','CF','CB','DM','CM'];
assert.deepEqual(tactics.map(l=>l.focus),roles);
assert.equal(new Set(tactics.map(l=>l.title)).size,roles.length);
assert.equal(study.isKid('tactics'),true);
assert.equal(Playbook.byLesson.tactics.length,roles.length);
for(const drill of Playbook.byLesson.tactics)assert(Playbook.drills[drill]);

const distance=([x,y],[a,b])=>Math.hypot((x-a)*7.2,(y-b)*4.52);
function point(p,where,margin=false){
  assert(Array.isArray(p)&&p.length===2&&p.every(Number.isFinite),where);
  const [x,y]=p;
  assert(margin?x>=5&&x<=95&&y>=9&&y<=91:x>=0&&x<=100&&y>=0&&y<=100,
    where+' outside pitch: '+p);
}
function separate(a,b,min,where){
  assert(distance(a,b)>=min,where+' overlap: '+a+' / '+b);
}
function layout(data,n,where){
  const players=data.players.map(row=>row.slice(2+n*2,4+n*2));
  const ball=data.balls[n];
  point(ball,where+' ball');
  for(const [i,p] of players.entries()){
    point(p,where+' player '+i,true);
    separate(p,ball,51,where+' ball');
    for(const other of players.slice(0,i))separate(p,other,86,where+' players');
  }
  return {players,ball};
}
for(const [i,l] of tactics.entries()){
  const id='tactics '+(i+1)+' '+l.title;
  assert.doesNotMatch(JSON.stringify(l),/\p{Script=Han}/u,id);
  assert.equal(l.players.filter(([role,team])=>!team&&role===l.focus).length,1,id);
  assert(l.players.every(([role,team])=>roles.includes(role)&&[0,1].includes(team)),id);
  for(const key of ['steps','balls','routes'])assert.equal(l[key].length,3,id+' '+key);
  for(const n of [0,1,2])layout(l,n,id+' scene '+(n+1));

  const original=JSON.stringify(l);
  const diagrams=[];
  for(const phase of [0,1]){
    const q=phase?l.transfer:l;
    const where=id+' question '+(phase+1);
    assert([0,1].includes(q.frame),where+' must precede the outcome');
    assert([0,1,2].includes(q.correct),where+' correct');
    assert.equal(q.options.length,3,where);
    assert.equal(new Set(q.options).size,3,where);
    assert.equal(q.marks.length,3,where);
    assert.equal(q.risks.length,3,where);
    q.risks.forEach((reason,j)=>assert.equal(!reason,j===q.correct,where+' feedback'));
    for(const s of [l.title,l.lead,l.tip,...l.steps,q.question,q.why,...q.options]){
      assert(typeof s==='string'&&s.trim(),where+' missing text');
    }
    const scene=layout(quizDiagram(l,phase),q.frame,where);
    diagrams.push(scene);
    point(q.from,where+' from');
    assert([...scene.players,scene.ball].some(p=>distance(q.from,p)===0),where+' arrow origin');
    for(const [j,m] of q.marks.entries()){
      point(m,where+' mark '+j,true);
      for(const other of q.marks.slice(0,j))separate(m,other,105,where+' marks');
      for(const p of scene.players)if(distance(m,p))separate(m,p,80,where+' mark/player');
      // A loose ball is itself a legal pressing target.
      if(distance(m,scene.ball))separate(m,scene.ball,51,where+' mark/ball');
    }
    // The A/B/C labels, tap targets and feedback arrow must describe the same play.
    for(const swap of [false,true,undefined]){
      const shown=study.question(l,phase,swap);
      const d=quizDiagram(l,phase);
      const spots=Strategy.options(d,shown);
      const field=window.paintPitch(d,true,true);
      assert(!field.includes('tabindex'));
      const [bx,by]=scene.ball;
      for(const {label:[x,y]} of spots){
        assert(x>=29&&x<=759&&y>=29&&y<=471,where+' letter cropped');
        assert(Math.hypot(x-34-bx*7.2,y-24-by*4.52)>41,where+' letter covers ball');
      }
      const routes={innerHTML:'',insertAdjacentHTML(_,html){this.innerHTML+=html}};
      const nodes=d.players.map(()=>({style:{}}));
      const surface={querySelector:()=>null,insertAdjacentHTML(_,html){this.html=html}};
      const orb={style:{}};
      const board={dataset:{},classList:{toggle(){}},querySelectorAll:()=>nodes,
        querySelector:sel=>({'.field':surface,'.routes':routes,'.ball':orb})[sel]};
      window.setPitchStep(board,d,q.frame,true);
      Strategy.targets(board,d,shown,-1);
      assert.equal((surface.html.match(/data-act="mark"/g)||[]).length,3);
      assert(!routes.innerHTML.includes('decision-run'));
      Strategy.targets(board,d,shown,shown.correct);
      assert(!surface.html.includes('data-act="mark"'));
      assert(surface.html.includes('spot right'));
      assert(!/undefined|NaN/.test(surface.html+routes.innerHTML));
      assert(routes.innerHTML.includes('decision-run'),where+' missing feedback arrow');
      assert.deepEqual(shown.from,q.from,where);
      assert.equal(shown.frame,q.frame,where);
      assert.equal(shown.why,q.why,where);
      assert.equal(shown.options[shown.correct],q.options[q.correct],where);
      assert.deepEqual(shown.marks[shown.correct],q.marks[q.correct],where);
      assert.deepEqual(shown.options.slice().sort(),q.options.slice().sort(),where);
      for(const [j,label] of shown.options.entries()){
        const source=q.options.indexOf(label);
        if(swap!==undefined)assert.equal(source,swap?2-j:j,where);
        assert.deepEqual(shown.marks[j],q.marks[source],where+' '+label);
        assert.equal(shown.risks[j],q.risks[source],where);
      }
    }
  }
  assert.notDeepEqual(diagrams[0],diagrams[1],id+' transfer reused the same layout');
  assert.equal(JSON.stringify(l),original,id+' quiz changed the lesson');
}
console.log('✓ 12 tactical lessons, 36 scenes, 24 decisions, 72 targets and shuffled answers.');
