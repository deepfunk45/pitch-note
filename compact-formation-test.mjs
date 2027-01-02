// The narrow lobby uses CSS columns aligned with the SVG rows. This is
// geometry in CSS pixels, not a substitute for tapping on the target phone.
import assert from 'node:assert/strict';
globalThis.window=globalThis;
for(const file of ['squad','formations','match-roles','match-board'])await import('./'+file+'.js');
const clearance=(a,b)=>Math.max(Math.abs(a.x-b.x)-(a.w+b.w)/2,Math.abs(a.y-b.y)-(a.h+b.h)/2);
let checked=0,minGap=Infinity;
for(const id of Formations.ids)for(const kid of [false,true]){
  const team=MatchBoard.lineup(kid),lines=Formations.read(id).rows;
  const html=MatchBoard.board(kid,team,9,null,id);
  const columns=[...html.matchAll(/--column:(\d+)%;[^"]*?top:(\d+)%/g)].map(([,x,y])=>({x:+x,y:+y}));
  assert.equal(columns.length,11);
  const group=html.match(/<g class="xi-compact">(.*?)<\/g>/)[1];
  for(const line of lines)if(line.length>1)
    assert(group.includes('points="'+line.map(i=>columns[i].x+','+columns[i].y).join(' ')+'"'));
  // Test the longest eligible names in each slot (including bench players).
  for(const width of [244,266,281,306]){
    const bounds=columns.map(({x,y},i)=>{
      const length=Math.max(...Squad.list.filter(p=>p.pos===team[i].pos).map(p=>(kid?p.kana:p.short).length));
      const scale=id!==1?1:length===6?.73:length===5?.87:1;
      const button={x:x*width/100,y:y*232/100,w:44,h:52};
      const label={x:button.x,y:button.y+17,w:(length*11*.945+4)*scale,h:17};
      assert(button.x>=22&&button.x<=width-22&&button.y>=26&&button.y<=232-26);
      assert(label.x-label.w/2>=-4&&label.x+label.w/2<=width+4);
      return [button,label];
    });
    for(let i=0;i<bounds.length;i++)for(let j=0;j<i;j++){
      const gap=Math.min(...bounds[i].flatMap(a=>bounds[j].map(b=>clearance(a,b))));
      assert(gap>1,'overlap at '+[id,kid,width,i,j]);
      minGap=Math.min(minGap,gap);checked++;
    }
  }
}
console.log('✓ Compact XI columns, full names and shirt targets',checked,'pairs, minimum gap',minGap.toFixed(2),'px');
