// Run with node pwa-test.mjs. Simulates a GitHub Pages subdirectory without a browser.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read = path => readFileSync(new URL(path, import.meta.url));
const html = read('index.html').toString();
const manifest = JSON.parse(read('manifest.webmanifest'));
assert.equal(manifest.display, 'standalone');
assert.equal(manifest.scope, './');
assert.equal(manifest.start_url, './');
assert.match(html, /rel="manifest" href="\.\/manifest\.webmanifest"/);
assert.match(html, /rel="apple-touch-icon" sizes="180x180" href="\.\/apple-touch-icon.png"/);
assert.match(html, /src="\.\/pwa\.js\?v=\d+"/);
assert.deepEqual(manifest.icons.map(icon => icon.sizes), ['192x192','512x512']);
for (const icon of [...manifest.icons, {src:'./apple-touch-icon.png', sizes:'180x180'}]) {
  const bytes = read(icon.src);
  assert.equal(bytes.toString('ascii', 1, 4), 'PNG');
  assert.equal(bytes.readUInt32BE(16) + 'x' + bytes.readUInt32BE(20), icon.sizes);
}

const scope = 'https://example.org/pitch-note/';
const files = new Map();
const events = {};
let online = true, page = html, unavailable = false, claimed = false, directory, checks=0;
const url = input => input.url || input;
async function fetch(input) {
  if (!online) throw Error('offline');
  const path = url(input).slice(scope.length).split(/[?#]/)[0];
  if (!path && directory) return new Response(directory);
  if (path === 'index.html' && url(input).includes('?check=')) checks++;
  if (!path || path === 'index.html') return new Response(page);
  return new Response(read(path));
}
const cache = {
  async addAll(requests) {
    const resources = await Promise.all(requests.map(fetch));
    requests.forEach((request, i) => files.set(request.url, resources[i]));
  },
  async keys() { return [...files.keys()].map(url => ({url})); },
  async match(key) { return files.get(url(key))?.clone(); },
  async put(key, response) { files.set(url(key), response); },
  async delete(key) { files.delete(url(key)); }
};
runInNewContext(read('sw.js').toString(), {
  URL, Request, fetch,
  caches: {async open(key) {
    if (unavailable) throw Error('storage disabled');
    assert(key.includes(scope));
    return cache;
  }},
  self: {
    registration: {scope},
    addEventListener: (type, fn) => events[type] = fn,
    clients: {async claim() { claimed = true; }}
  }
});
function dispatch(type, request) {
  let result;
  const capture = task => { result = task; };
  events[type]({request, waitUntil:capture, respondWith:capture});
  return result;
}
function navigate(path) {
  return dispatch('fetch', {method:'GET', headers:new Headers(), mode:'navigate', url:scope + path});
}
await dispatch('install');
await dispatch('activate');
assert(claimed);
for (const [, ref] of html.matchAll(/(?:href|src|data-whistle|data-crowd)="(\.\/[^"]+)"/g)) {
  assert(files.has(new URL(ref, scope).href), ref);
}
for (const icon of manifest.icons) assert(files.has(new URL(icon.src, scope).href));
assert.equal(dispatch('fetch', new Request('https://example.org/elsewhere/')), undefined);
assert.equal(dispatch('fetch', new Request(scope, {method:'POST'})), undefined);
assert.equal(navigate('unrelated.html'), undefined);

online = false;
assert.equal(await (await navigate('?v=25#games/intro')).text(), html);
assert.equal(await (await navigate('index.html#home')).text(), html);
const whistle = new Request(new URL(html.match(/data-whistle="([^"]+)"/)[1], scope));
assert.deepEqual(Buffer.from(await (await dispatch('fetch', whistle)).arrayBuffer()), read('whistle.mp3'));
const crowdRef = html.match(/data-crowd="(\.\/crowd\.mp3\?v=\d+)"/)?.[1];
assert(crowdRef, 'Version the stadium recording with the app assets');
const crowd = new Request(new URL(crowdRef, scope));
assert.deepEqual(Buffer.from(await (await dispatch('fetch', crowd)).arrayBuffer()), read('crowd.mp3'));
assert.equal(dispatch('fetch', new Request(crowd, {headers:{Range:'bytes=0-1023'}})), undefined);

// A broken release must leave the entire previous version playable offline.
online = true;
page = html.replace('./mark.svg', './missing.svg');
assert.equal(await (await navigate('')).text(), html);
page = html.replace(crowdRef, './missing-crowd.mp3?v=1').replaceAll('./mark.svg', './mark.svg?v=2');
assert.equal(await (await navigate('')).text(), html);
assert(!files.has(scope + 'mark.svg?v=2'), 'A missing recording must not partially update the cache');
online = false;
assert.equal(await (await navigate('')).text(), html);
assert.deepEqual(Buffer.from(await (await dispatch('fetch', crowd)).arrayBuffer()), read('crowd.mp3'));
online = true;
const nextCrowd = crowdRef.replace(/\d+$/, v => Number(v) + 1);
page = html.replace(crowdRef, nextCrowd).replaceAll('./mark.svg', './mark.svg?v=2');
assert.equal(await (await navigate('')).text(), page);
assert(!files.has(scope + 'mark.svg'));
assert(files.has(scope + 'mark.svg?v=2'));
online = false;
assert.equal(await (await navigate('')).text(), page);
assert(!files.has(crowd.url), 'Discard the previous recording after a successful update');
const updated = new Request(new URL(nextCrowd, scope));
assert.deepEqual(Buffer.from(await (await dispatch('fetch', updated)).arrayBuffer()), read('crowd.mp3'));
online = true;
unavailable = true;
page = html;
assert.equal(await (await navigate('')).text(), html);
console.log('✓ PWA icons, scoped offline routes, whistle, crowd, atomic shell updates and storage fallback');

// An installed app left in the background can check without a reload.
// Use the same service worker routing as above, including its offline cache.
const release = Number(html.match(/data-release="(\d+)"/)?.[1]);
assert(Number.isSafeInteger(release));
assert(release >= Math.max(...[...html.matchAll(/\?v=(\d+)"/g)].map(m=>Number(m[1]))));
// A stale directory response must not undo a completed update. If the
// checked index is also stale, retry once and keep the playable version.
unavailable=false;
directory=html;
const newer=html.replace('data-release="'+release+'"','data-release="'+(release+1)+'"');
const route='?v='+(release+1)+'#home/intro';
assert.equal(await (await navigate(route)).text(),html);
assert.equal(checks,1);
page=newer.replace('./mark.svg','./missing.svg');
assert.equal(await (await navigate(route)).text(),html);
assert.equal(checks,2);
page=newer;
assert.equal(await (await navigate(route)).text(),newer);
assert.equal(checks,3);
assert.equal(await (await navigate('')).text(),newer);
assert.equal(await (await navigate(route)).text(),newer);
assert.equal(checks,3);
online=false;
assert.equal(await (await navigate('')).text(),newer);
online=true;directory=undefined;page=html;
const app = read('pwa.js').toString();
const window = {}, navigation = [];
let playing = false, forcedPage;
const location = {
  protocol:'https:', href:scope+'?v='+release+'&source=home#match/intro',
  reload:()=>navigation.push('reload'),
  replace:href=>navigation.push(href)
};
const document = {
  body:{classList:{contains:()=>playing}},documentElement:{dataset:{release}},
  createElement(tag){
    return {tag,isConnected:true,append(...children){this.children=children},setAttribute(k,v){this[k]=v}};
  }
};
runInNewContext(app,{window,document,location,URL,setTimeout,clearTimeout,AbortController,
  async fetch(url,options){
    assert.equal(url.pathname,'/pitch-note/index.html');
    assert(url.searchParams.has('check'));
    assert.equal(options.cache,'no-store');
    if(forcedPage)return forcedPage;
    return dispatch('fetch', new Request(url,options));
  }
});
function footer(kid){
  const root=document.createElement('footer');
  window.PitchUpdate(root,kid);
  const [row]=root.children,[label,button,status]=row.children;
  assert(label.textContent.endsWith('v'+release));
  assert.equal(status.role,'status');
  return {row,button,status};
}
unavailable=false;
for(const kid of [false,true]){
  const {button,status,row}=footer(kid);
  const count=navigation.length;
  page=html;online=true;
  await button.onclick();
  assert.match(status.textContent,kid?/いちばん/:/最新版/);
  assert.equal(navigation.length,count);
  online=false;
  await button.onclick();
  assert.match(status.textContent,kid?/ネット/:/通信状況/);
  assert(!button.disabled);
  online=true;
  for(const bad of [new Response('',{status:503}),new Response('<html></html>'),
      new Response(html.replace('data-release="'+release+'"','data-release="0"'))]){
    forcedPage=bad;
    await button.onclick();
    assert.match(status.textContent,kid?/ネット/:/通信状況/);
    assert.equal(navigation.length,count);
  }
  forcedPage=null;
  page=html.replace('data-release="'+release+'"','data-release="'+(release+1)+'"');
  await button.onclick();
  assert.match(button.textContent,kid?/あたらしい ばんに する/:/に更新/);
  assert.equal(navigation.length,count);
  playing=true;await button.onclick();playing=false;
  row.isConnected=false;await button.onclick();
  assert.equal(navigation.length,count);
  row.isConnected=true;await button.onclick();
  assert.equal(navigation.length,count+1);
  assert.equal(navigation.at(-1),scope+'?v='+(release+1)+'&source=home#match/intro');
  // Same hash, same target release, but the old document was served.
  const before=location.href;
  location.href=navigation.at(-1);
  const retry=footer(kid);
  assert.match(retry.status.textContent,kid?/まえの/:/完了していません/);
  assert.equal(navigation.length,count+1);
  await retry.button.onclick();
  assert.equal(navigation.length,count+1);
  playing=true;await retry.button.onclick();playing=false;
  assert.equal(navigation.length,count+1);
  await retry.button.onclick();
  assert.equal(navigation.at(-1),'reload');
  assert.equal(navigation.length,count+2);
  location.href=before;
}
console.log('✓ In-app version checks, offline recovery, newer releases, explicit reload and active-match guard');
