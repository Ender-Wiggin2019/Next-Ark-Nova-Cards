/* global self, caches, fetch, Request, Response, URL */
const version = '__PACK_VERSION__';
const prefix = 'ark-nova-offline-';
const currentCache = prefix + version;
const downloads = new Map();
const aliases = /* offline aliases */ {};
const aliasIndex = '/__ark_pack_ready__/aliases.json';
const marker = (locale) => '/__ark_pack_ready__/' + encodeURIComponent(locale);

self.addEventListener('install', (event) =>
  event.waitUntil(self.skipWaiting()),
);
self.addEventListener('activate', (event) =>
  event.waitUntil(self.clients.claim()),
);

async function download(locale, progress) {
  const cache = await caches.open(currentCache);
  if (await cache.match(marker(locale))) return;
  const manifestResponse = await fetch(
    '/offline-manifest-' + version + '.json',
  );
  if (!manifestResponse.ok) throw new Error('Manifest unavailable');
  const groups = await manifestResponse.json();
  if (!Object.hasOwn(groups, locale) || locale === 'shared')
    throw new Error('Unsupported language');
  const files = groups.shared.concat(groups[locale]);
  const total = files.length;
  let cursor = 0;
  let completed = 0;
  let failed = false;
  const errors = await Promise.allSettled(
    Array.from({ length: 6 }, async () => {
      try {
        while (!failed && cursor < total) {
          const [url, integrity] = files[cursor++];
          if (!(await cache.match(url))) {
            const response = await fetch(
              new Request(url, { integrity, cache: 'reload' }),
            );
            if (!response.ok) throw new Error('Download failed: ' + url);
            // A redirect followed during download must not replay as a redirect on navigation.
            await cache.put(
              url,
              response.redirected
                ? new Response(response.body, { headers: response.headers })
                : response,
            );
          }
          completed++;
          if (completed === total || completed % 8 === 0)
            progress(Math.floor((100 * completed) / total));
        }
      } catch (error) {
        failed = true;
        throw error;
      }
    }),
  );
  const failure = errors.find((result) => result.status === 'rejected');
  if (failure) throw failure.reason;
  await cache.put(aliasIndex, new Response(JSON.stringify(aliases)));
  await cache.put(marker(locale), new Response('ready'));
  // Keep older language packs until a replacement for that language is installed.
  for (const name of await caches.keys()) {
    if (!name.startsWith(prefix) || name === currentCache) continue;
    const old = await caches.open(name);
    const ready = (await old.keys()).filter((r) =>
      new URL(r.url).pathname.startsWith('/__ark_pack_ready__/'),
    );
    if (
      ready.length &&
      (await Promise.all(ready.map((r) => cache.match(r)))).every(Boolean)
    )
      await caches.delete(name);
  }
}

self.addEventListener('message', (event) => {
  const port = event.ports[0];
  const { type, locale } = event.data || {};
  if (!port || typeof locale !== 'string') return;
  event.waitUntil(
    (async () => {
      if (type === 'status') {
        const ready = await caches.match(marker(locale), {
          cacheName: currentCache,
        });
        port.postMessage({ state: ready ? 'ready' : 'idle' });
        return;
      }
      if (type !== 'download') return;
      let task = downloads.get(locale);
      if (!task) {
        const ports = new Set([port]);
        const promise = download(locale, (percent) => {
          for (const client of ports)
            client.postMessage({ state: 'loading', percent });
        }).finally(() => downloads.delete(locale));
        task = { ports, promise };
        downloads.set(locale, task);
      } else task.ports.add(port);
      try {
        await task.promise;
        port.postMessage({ state: 'ready' });
      } catch (error) {
        console.error('Offline package:', error);
        port.postMessage({ state: 'error' });
      } finally {
        port.close();
      }
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    /^\/(?:api(?:\/|$)|__ark_pack_ready__|offline-manifest-)/.test(url.pathname)
  )
    return;
  let key;
  try {
    key =
      url.pathname
        .split('/')
        .map((x) => encodeURIComponent(decodeURIComponent(x)))
        .join('/')
        .replace(/\/$/, '') || '/';
  } catch {
    return;
  }
  event.respondWith(
    (async () => {
      const hit = await caches.match(aliases[key] ?? key, {
        cacheName: currentCache,
      });
      if (hit) return hit;
      try {
        return await fetch(request);
      } catch (error) {
        for (const name of await caches.keys()) {
          if (!name.startsWith(prefix) || name === currentCache) continue;
          const old = await caches.open(name);
          const index = await old.match(aliasIndex);
          const oldKey = index ? ((await index.json())[key] ?? key) : key;
          const previous = await old.match(oldKey);
          if (previous) return previous;
        }
        throw error;
      }
    })(),
  );
});
