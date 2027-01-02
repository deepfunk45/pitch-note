// The hub must show the same starting positions as the screen it opens,
// including a changed question, without giving away answers.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const name of ['intro','advanced','kids','tactics','pitch','practice','home']){
  await import('./'+name+'.js');
}
const courses=['intro','advanced','kids','tactics'];
let checked=0;
function check(c,i,frame,phase){
  const quiz=phase!=null,lesson=window[c][i];
  const before=Array.from({length:i},(_,j)=>j);
  const state=Object.fromEntries(courses.map(name=>[name,practice.restore()]));
  const record=state[c]=practice.restore({last:i,frame,passed:phase?[...before,i]:before,applied:before,
    retry:phase===0?[i]:[]});
  const target=quiz?quizDiagram(lesson,phase):lesson;
  const step=quiz?(phase?lesson.transfer:lesson).frame:frame;
  const actual={};
  const saved=JSON.stringify([state,lesson]);
  Club.study(actual,practice.isKid(c),state,c,()=>'<svg/>');
  assert.equal(JSON.stringify([state,lesson]),saved);
  const html=actual.innerHTML;
  assert(!/undefined|NaN|Infinity/.test(html));
  assert.equal((html.match(/class="lesson-progress"/g)||[]).length,2);
  assert.equal((html.match(/<i class="complete"/g)||[]).length,i);
  assert.equal((html.match(/<i class="half"/g)||[]).length,phase===1?1:0);
  assert.equal((html.match(/class="upcoming"/g)||[]).length,1);
  assert(html.includes('class="upcoming"><a href="#learn/'+c+'/'+(i+1)+'"'));
  const link=html.match(/class="next-study" href="([^"]+)"/)[1];
  const expected='#'+(quiz?'quiz':'learn')+'/'+c+'/'+(i+1)+(quiz||!frame?'':'/step'+frame);
  assert.equal(link,expected);
  const field=html.match(/<svg class="lesson-field".*?<\/svg>/s)[0];
  assert(field.includes('data-frame="'+step+'"'));
  assert(!field.includes(lesson.why));
  assert.equal((field.match(/ transform="translate\([^)]+\) scale\(/g)||[]).length,target.players.length);
  assert.equal((field.match(/fill="#ff7231"/g)||[]).length,target.players.filter(p=>p[1]).length);
  const point=(x,y)=>[+(200+(x-50)*(2.92+.0084*y)).toFixed(2),+(18+1.54*y).toFixed(2)].join(' ');
  for(const p of target.players){
    const xy=point(p[2+2*step],p[3+2*step]);
    assert(field.includes('translate('+xy+') scale'),c+' '+i+' '+step+' '+xy);
  }
  if(target.balls[step])assert(field.includes('translate('+point(...target.balls[step])+')"><ellipse cy="2"'));
  else assert(!field.includes('<circle cy="-3"'));
  assert.equal(practice.complete(record,i),false);
  checked++;
}
for(const c of courses){
  for(let i=0;i<window[c].length;i++){
    for(const frame of [0,1,2])check(c,i,frame);
    for(const phase of [0,1])check(c,i,0,phase);
  }
}
console.log('✓ Lesson previews, progress and deep links',checked);
