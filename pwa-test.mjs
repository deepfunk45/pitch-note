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
let online = true, page = html, unavailable = false, claimed = false;
const url = input => input.url || input;
async function fetch(input) {
  if (!online) throw Error('offline');
  const path = url(input).slice(scope.length).split(/[?#]/)[0];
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
for (const [, ref] of html.matchAll(/(?:href|src|data-whistle)="(\.\/[^"]+)"/g)) {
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

// A broken release must leave the entire previous version playable offline.
online = true;
page = html.replace('./mark.svg', './missing.svg');
assert.equal(await (await navigate('')).text(), html);
page = html.replaceAll('./mark.svg', './mark.svg?v=2');
assert.equal(await (await navigate('')).text(), page);
assert(!files.has(scope + 'mark.svg'));
assert(files.has(scope + 'mark.svg?v=2'));
online = false;
assert.equal(await (await navigate('')).text(), page);
online = true;
unavailable = true;
page = html;
assert.equal(await (await navigate('')).text(), html);
console.log('✓ PWA icons, scoped offline routes, whistle, atomic shell updates and storage fallback');
