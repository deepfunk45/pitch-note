// Per-course history. "passed" keeps the single-question results from v1.
// A lesson now needs both questions. Later reviews never erase an earned star.
window.practice = (() => {
  const gaps = [1, 3, 7];
  const valid = n => Number.isInteger(n) && n >= 0 && n < 12;
  const indices = list => Array.from(new Set(Array.isArray(list) ? list.filter(valid) : []));
  function restore(data = {}) {
    const row = { last: valid(data?.last) ? data.last : 0, frame: [1,2].includes(data?.frame)?data.frame:0, review: {} };
    for (const key of ['book','passed','applied','retry']) row[key] = indices(data?.[key]);
    for (let i=0; i<12; i++) {
      const entry = data?.review?.[i];
      row.review[i] = {
        when: Number.isFinite(entry?.when) ? entry.when : 0,
        level: [0,1,2,3].includes(entry?.level) ? entry.level : 0,
        phase: entry?.phase === 1 ? 1 : 0
      };
    }
    return row;
  }
  const complete = (r,i) => r.passed.includes(i) && r.applied.includes(i);
  // Count local calendar days so a review becomes available on the next date.
  function today(now = new Date()) {
    return Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()) / 86400000);
  }
  const due = (r,i,day=today()) => complete(r,i) && !r.retry.includes(i)
    && r.review[i].when > 0 && day >= r.review[i].when;
  function choose(r,i,day=today()) {
    if (r.retry.includes(i) || due(r,i,day)) return r.review[i].phase;
    return r.passed.includes(i) && !r.applied.includes(i) ? 1 : 0;
  }
  function mark(r,i,phase,correct,day=today()) {
    const entry=r.review[i];
    const wasDue=due(r,i,day), wasDone=complete(r,i);
    const retrying=r.retry.includes(i);
    if (!correct) {
      if (!retrying) r.retry.push(i);
      entry.phase=phase;
      entry.level=entry.when=0;
      return;
    }
    const results=phase===1 ? r.applied : r.passed;
    if (!results.includes(i)) results.push(i);
    // Answering another question does not remove a missed question.
    if (retrying && entry.phase!==phase) return;
    r.retry=r.retry.filter(n=>n!==i);
    if (!complete(r,i)) return;
    if (wasDue && phase===entry.phase) {
      entry.level++;
      entry.phase=1-phase;
    } else if (!wasDone || retrying) {
      entry.level=0;
      entry.phase=retrying ? phase : 1;
    } else return; // repeated taps or practice on the same day
    entry.when=entry.level<gaps.length ? day+gaps[entry.level] : 0;
  }
  function question(lesson,phase,swap) {
    const {question,options,correct,frame,why,marks,from,risks,after}=phase ? lesson.transfer : lesson;
    const order=options.map((_,i)=>i);
    // Shuffle the diagram and its captions together. A fixed order is useful in tests.
    if(swap===true)order.reverse();
    if(swap===undefined)for(let i=order.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [order[i],order[j]]=[order[j],order[i]];
    }
    return {question,options:order.map(i=>options[i]),correct:order.indexOf(correct),frame,why,after,
      marks:marks&&order.map(i=>marks[i]),risks:risks&&order.map(i=>risks[i]),from};
  }
  const isKid=c=>c==='kids'||c==='tactics';
  return {restore,complete,due,choose,mark,question,today,isKid};
})();
