// One cache per installation path. Other GitHub Pages projects share this origin.
const scope = self.registration.scope;
const cacheName = 'pitch-note:' + scope;

async function refresh(cache, page) {
  const html = await page.clone().text();
  const files = new Set(['./icon-192.png', './icon-512.png']);
  for (const [, path] of html.matchAll(/\b(?:href|src|data-whistle|data-crowd)="(\.\/[^"]+)"/g)) {
    files.add(path);
  }
  const assets = [...files].map(path => new URL(path, scope).href);
  if (!assets.some(url => url.endsWith('/manifest.webmanifest')) ||
      assets.some(url => !url.startsWith(scope))) throw new Error('Invalid PITCH NOTE shell');

  // addAll is atomic. Only promote the new HTML when every dependency loaded.
  await cache.addAll(assets.map(url => new Request(url, { cache: 'no-cache' })));
  await cache.put(scope, page.clone());
  for (const old of await cache.keys()) {
    if (old.url !== scope && !assets.includes(old.url)) await cache.delete(old);
  }
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const page = await fetch(scope, { cache: 'no-cache' });
    if (!page.ok) throw new Error('PITCH NOTE unavailable');
    await refresh(await caches.open(cacheName), page);
  })());
});

self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

function release(html) {
  return Number(html.match(/<html\b[^>]*\bdata-release="(\d+)"/i)?.[1]) || 0;
}

async function navigate(cache, request, saved) {
  let page;
  try {
    page = await fetch(request, { cache: 'no-cache' });
    if (!page.ok) return saved || page;
    const current = saved && await saved.clone().text();
    let html = await page.clone().text();
    const requested = Number(new URL(request.url).searchParams.get('v'));
    // The version check can see a newer index than the directory URL
    // during publication. Retry that index once before using the fallback.
    if (Number.isSafeInteger(requested) && requested > release(html) &&
        (!current || requested > release(current))) {
      const fresh = new URL('index.html', scope);
      fresh.searchParams.set('check',Date.now());
      const retry = await fetch(fresh.href, {cache:'no-store'}).catch(() => null);
      if (retry?.ok) {
        const candidate = await retry.clone().text();
        if (release(candidate) > release(html)) {
          page = retry;
          html = candidate;
        }
      }
    }
    if (current && release(current) > release(html)) return saved;
    if (current !== html) {
      await refresh(cache, page);
    }
    return page;
  } catch (error) {
    if (saved || page) return saved || page;
    throw error;
  }
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(scope) || request.headers.has('Range')) return;
  const entry = request.mode === 'navigate';
  const path = request.url.split(/[?#]/)[0];
  if (entry && path !== scope && path !== scope + 'index.html') return;
  event.respondWith((async () => {
    let cache, saved;
    try {
      cache = await caches.open(cacheName);
      saved = await cache.match(entry ? scope : request);
    } catch {
      return fetch(request);
    }
    return entry ? navigate(cache, request, saved) : saved || fetch(request);
  })());
});
