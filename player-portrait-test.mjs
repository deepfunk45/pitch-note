import assert from 'node:assert/strict';
globalThis.window=globalThis;
await import('./squad.js');
await import('./player-portrait.js');

const random=Math.random;
try{
  Math.random=()=>assert.fail('Rendering artwork must not advance the match RNG');
  const ids=new Set(),portraits=new Set();
  const normalise=s=>s.replace(/pn-bust-\d+-/g,'pn-bust-');
  for(const member of Squad.list){
    const {num,pos}=member;
    const detailed=PlayerPortrait.render(member);
    const compact=PlayerPortrait.render(member,{small:true});
    assert.equal(normalise(detailed),normalise(PlayerPortrait.render({...member})));
    for(const art of [detailed,compact]){
      assert.match(art,/^<svg .*class="pn-portrait" viewBox="0 0 240 300" aria-hidden="true" focusable="false">/);
      assert(art.endsWith('</svg>'));
      assert.doesNotMatch(art,/NaN|undefined|Infinity|<image|<foreignObject|<script|href=|style=|onload=/i);
      assert(art.includes(pos==='GK'?'#ffcd16':'#0760df'));
      const local=new Set();
      for(const [,id] of art.matchAll(/ id="([^"]+)"/g)){
        assert(!ids.has(id),'Gradients are scoped to one instance');
        ids.add(id);local.add(id);
      }
      for(const [,id] of art.matchAll(/url\(#([^)]+)\)/g))assert(local.has(id));
    }
    assert(detailed.includes('>'+num+'</text>'));
    assert(!compact.includes('<defs>')&&!compact.includes('<text'));
    assert(compact.length<detailed.length*.66);
    portraits.add(compact);
  }
  assert.equal(portraits.size,Squad.list.length,'Silhouettes differ without relying on the printed number');
  for(const num of [0,-1,100,NaN,3.5,'9','<img>'])assert.equal(PlayerPortrait.render({num}),'');
  assert.equal(PlayerPortrait.render(null),'');
  assert.doesNotMatch(PlayerPortrait.render({num:12,name:'<injected>',pos:'<injected>'}),/injected/);
  console.log('✓',portraits.size,'original portraits, shirt numbers, goalkeeper colours, unique SVG ids, compact rendering');
}finally{Math.random=random}
