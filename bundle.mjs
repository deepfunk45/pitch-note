// Build one portable HTML document from exactly the assets referenced by index.html.
// Usage: node bundle.mjs <new-file.html>
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const output=process.argv[2];
assert(output&&output.endsWith('.html'),'Specify an HTML output path');
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const inline=[];
const html=read('index.html')
  // The portable page must never install a worker in its host directory.
  .replace(/<link rel="(?:manifest|apple-touch-icon)"[^>]*>/g,'')
  .replace(/<script src="\.\/pwa\.js\?v=\d+" defer><\/script>/,'')
  .replaceAll('./mark.svg','data:image/svg+xml;base64,'+Buffer.from(read('mark.svg')).toString('base64'))
  .replace(/\.\/((?:whistle|crowd)\.mp3)\?v=\d+/g,(_,name)=>'data:audio/mpeg;base64,'+
    readFileSync(new URL(name,import.meta.url)).toString('base64'))
  .replace(/<link rel="stylesheet" href="\.\/([\w-]+\.css)\?v=\d+">/g,
    (_,name)=>'<style>'+read(name)+'</style>')
  .replace(/<script src="\.\/([\w-]+\.js)\?v=\d+" defer><\/script>/g,(_,name)=>{
    const source=read(name);assert(!/<\/script/i.test(source));
    inline.push('<script>\n'+source+'\n</script>');
    return '';
  })
  .replace('</body>',()=>inline.join('\n')+'\n</body>');
assert(!/(?:href|src|data-whistle|data-crowd)="\.\//i.test(html)&&inline.length>0,'A dependency is missing from the bundle');
writeFileSync(output,html,{flag:'wx'});
console.log('✓ Portable app created from '+inline.length+' scripts');
