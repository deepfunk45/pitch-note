// Run with node test.mjs, without a server or a browser.
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { runInNewContext, Script } from 'node:vm';

const root = new URL('./', import.meta.url);
const read = name => readFileSync(new URL(name, root), 'utf8');
const assets = new Set();
for (const [, ref] of read('index.html').matchAll(/\b(?:href|src)\s*=\s*["']([^"']+)["']/gi)) {
  if (/^(?:#|https?:|data:|\/\/)/i.test(ref)) continue;
  const url = new URL(ref, root);
  assert(url.href.startsWith(root.href), `Asset outside the project: ${ref}`);
  const file = statSync(url);
  assert(file.isFile() && file.size > 0, `Missing or empty asset: ${ref}`);
  const name = url.pathname.slice(root.pathname.length);
  assets.add(name);
  if (name.endsWith('.js')) new Script(read(name), { filename: name });
}
for (const name of ['intro.js', 'advanced.js', 'kids.js', 'tactics.js', 'strategy.js', 'strategy.css', 'terms.js', 'pitch.js', 'practice.js', 'app.js', 'styles.css', 'broadcast.js', 'match-board.js', 'match-roles.js', 'match-board.css', 'commentary.js', 'navigation.css', 'mark.svg']) {
  assert(assets.has(name), `index.html is missing ${name}`);
}

function array(value, count, where) {
  assert(Array.isArray(value), `${where} must be an array`);
  if (count !== null) assert.equal(value.length, count, where);
}

function point(x, y, where, goal = false) {
  assert(Number.isFinite(y) && y >= 0 && y <= 100, `${where}: invalid y ${y}`);
  // The last shot in the first children's lesson may stop inside the net.
  if (goal && x === 102 && y === 50) return;
  assert(Number.isFinite(x) && x >= 0 && x <= 100, `${where}: invalid x ${x}`);
}

const explanations={};
runInNewContext(read('commentary.js'),{window:explanations});
const uniqueNotes=new Set();
for (const course of ['intro', 'advanced', 'kids', 'tactics']) {
  const window = {};
  const filename = `${course}.js`;
  runInNewContext(read(filename), { window }, { filename });
  const lessons = window[course];
  array(lessons, 12, course);
  array(explanations.frameNotes[course],12,course+' explanations');
  const titles = new Set();
  for (const [i, lesson] of lessons.entries()) {
    const where = `${course} #${i + 1}`;
    const text = (s, field) => {
      assert(typeof s === 'string' && s.trim(), `${where} ${field}: text required`);
      if (course === 'kids'||course==='tactics') assert.doesNotMatch(s, /\p{Script=Han}/u, `${where} ${field}: 漢字を含む表記「${s}」`);
    };
    for (const key of ['title', 'category', 'lead', 'tip', 'question', 'why']) text(lesson[key], key);
    const notes=explanations.frameNotes[course][i];
    array(notes,3,where+' explanations');
    for (const [j,note] of notes.entries()){
      text(note,'explanation '+j);
      assert.doesNotMatch(note,/[<>]/u);
      assert(note.length>=15 && note!==lesson.steps[j] && !uniqueNotes.has(note),where+' missing or repeated explanation');
      uniqueNotes.add(note);
    }
    assert(!titles.has(lesson.title), `${where}: duplicate title ${lesson.title}`);
    titles.add(lesson.title);
    for (const key of ['steps', 'balls', 'routes']) array(lesson[key], 3, `${where} ${key}`);
    for (const step of lesson.steps) text(step, 'step');
    array(lesson.options, course==='tactics'?3:2, `${where} options`);
    for (const option of lesson.options) text(option, 'option');
    assert.notEqual(lesson.options[0].trim(), lesson.options[1].trim(), `${where}: duplicate options`);
    assert(lesson.options[lesson.correct], `${where}: invalid answer`);

    array(lesson.players, null, `${where} players`);
    assert(lesson.players.length > 0, `${where}: no players`);
    for (const [j, player] of lesson.players.entries()) {
      const label = `${where} player ${j + 1}`;
      array(player, 8, label);
      text(player[0], 'player label');
      assert([0, 1].includes(player[1]), `${label}: invalid team`);
      for (let n = 2; n < 8; n += 2) point(player[n], player[n + 1], label);
    }
    for (let j = 0; j < 3; j++) {
      const frame = `${where} frame ${j + 1}`;
      const goal = course === 'kids' && i === 0 && j === 2;
      const ball = lesson.balls[j];
      if (ball !== null) {
        array(ball, 2, `${frame} ball`);
        point(ball[0], ball[1], `${frame} ball`, goal);
      }
      array(lesson.routes[j], null, `${frame} routes`);
      for (const route of lesson.routes[j]) {
        array(route, 5, `${frame} route`);
        const [x, y, ex, ey, kind] = route;
        assert(['run', 'pass'].includes(kind), `${frame}: invalid route kind`);
        point(x, y, `${frame} start`);
        point(ex, ey, `${frame} end`, goal && kind === 'pass' && ball?.[0] === ex);
      }
    }
  }
  console.log(`✓ ${course}: ${lessons.length} lessons`);
}
console.log(`✓ All 48 lessons, 144 illustrated explanations and ${assets.size} local assets passed.`);

// Test the actual frame used for each question, including changed opponents.
const sandbox = {window:{}};
for(const file of ['practice','pitch','intro','advanced','kids','terms']){
  runInNewContext(read(file+'.js'),sandbox,{filename:file+'.js'});
}
const {practice,paintPitch,setPitchStep,offsideExample,quizDiagram,terms}=sandbox.window;
const known=new Set(terms.map(t=>t[0]).concat(['A','B','C']));
function renderFrame(d,n,kid,where){
  const elements=d.players.map(()=>({style:{}}));
  const ball={style:{},innerHTML:'<circle/>'}, routes={};
  const board={dataset:{},classList:{toggle(){}},querySelectorAll(){return elements},
    querySelector(sel){return sel==='.ball'?ball:routes}};
  setPitchStep(board,d,n,kid);
  assert(!/NaN|undefined/.test(routes.innerHTML),where);
  const coords=el=>el.style.transform.match(/-?[\d.]+/g).map(Number);
  const pos=elements.map(coords);
  const radius=kid?43:26;
  for(const [j,[x,y]] of pos.entries()){
    assert(Number.isFinite(x+y),where);
    const p=d.players[j];
    point(p[n*2+2],p[n*2+3],where);
    if(!kid)assert(known.has(p[0]),where+' '+p[0]);
    if(d.balls[n]){
      const [a,b]=coords(ball);
      assert(Math.hypot(a-x,b-y)>=radius+8,where+' ball covers label '+j);
    }
    for(const [a,b] of pos.slice(0,j))assert(Math.hypot(x-a,y-b)>=radius*2,where+' player overlap '+j);
  }
  return routes.innerHTML;
}
let changed=0;
for(const k of ['intro','advanced','kids']){
  const kid=k==='kids';
  const history=practice.restore();
  for(const [i,l] of sandbox.window[k].entries()){
    const id=k+' '+(i+1);
    for(const n of [0,1,2])renderFrame(l,n,kid,id+' frame '+(n+1));
    assert.notEqual(l.question,l.transfer.question,id+' duplicate prompt');
    for(const phase of [0,1]){
      const q=phase ? l.transfer : l;
      const where=id+' question '+(phase+1);
      assert([0,1,2].includes(q.frame),where);
      assert([0,1].includes(q.correct),where);
      array(q.options,2,where);
      assert.notEqual(q.options[0],q.options[1],where);
      for(const field of [q.question,q.why,...q.options]){
        assert.equal(typeof field,'string',where);
        assert(field.trim(),where);
        if(kid)assert.doesNotMatch(field,/\p{Script=Han}/u,where);
      }
      for(const swap of [true,false]){
        const shown=practice.question(l,phase,swap);
        assert.equal(shown.options[shown.correct],q.options[q.correct],where);
        assert.equal(shown.why,q.why,where);
        assert.equal(shown.frame,q.frame,where);
      }
      const d=quizDiagram(l,phase);
      if(phase && (d!==l || l.frame!==q.frame))changed++;
      const svg=paintPitch(d,kid,true);
      assert.equal((svg.match(/class="man"/g)||[]).length,d.players.length,where);
      assert(!svg.includes('tabindex'),where+' answer hint');
      if(q.ball)point(...q.ball,where);
      renderFrame(d,q.frame,kid,where);
      assert.equal(practice.choose(history,i,10),phase,where);
      practice.mark(history,i,phase,false,10);
      assert(history.retry.includes(i),where);
      assert.equal(practice.choose(history,i,10),phase,where);
      practice.mark(history,i,phase,true,10);
      assert(!history.retry.includes(i),where);
      assert.equal(practice.complete(history,i),phase===1,where);
    }
  }
}
const off=sandbox.window.intro[2];
for(const id of [0,1,2,3]){
  const d=id ? offsideExample(off,id) : off;
  const second=d.players.filter(p=>p[1]).map(p=>p[4]).sort((a,b)=>b-a)[1];
  const fw=d.players.find(p=>p[0]==='FW')[4];
  const limit=Math.max(50,second,d.balls[1][0]);
  assert.equal(fw>limit,id===2);
  assert.equal(fw===limit,id===1);
  const svg=renderFrame(d,1,false,'offside variant '+id);
  renderFrame(d,2,false,'offside reception '+id);
  if(id===2)assert(d.steps[2].includes('ここでオフサイドの反則'));
  assert(svg.includes('M'+(34+7.2*limit)+' 24V476'));
}
const goal=sandbox.window.kids[0];
assert((goal.balls[2][0]-100)*7.2>12.2);
assert.equal(quizDiagram(goal,1).balls[2][0],100);
const old=practice.restore({passed:[0,1],retry:[1],last:1,book:[4]});
assert.equal(practice.choose(old,0),1);
assert.equal(practice.choose(old,1),0);
assert.equal(old.book[0],4);
assert.equal(old.last,1);
assert(!practice.complete(old,0));
practice.mark(old,0,1,true,100);
assert(practice.complete(old,0));
assert(!practice.due(old,0,100));
for(const [day,phase] of [[101,1],[104,0],[111,1]]){
  assert(practice.due(old,0,day));
  assert.equal(practice.choose(old,0,day),phase);
  practice.mark(old,0,phase,true,day);
  practice.mark(old,0,phase,true,day); // same-day practice cannot skip levels
  assert(!practice.due(old,0,day));
  assert(!practice.due(old,0,day+1));
}
assert(!practice.due(old,0,999));
practice.mark(old,0,0,false,112);
assert(!practice.due(old,0,113));
assert(old.retry.includes(0));
practice.mark(old,0,0,true,113);
assert(practice.due(old,0,114));
assert.equal(practice.choose(old,0,114),0);
console.log('✓ 72 two-choice quizzes, '+changed+' alternative views, both answer orders, line decisions & review dates passed.');
