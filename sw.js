const CACHE_NAME = 'xiaohu-english-v5-phone2';
const AUDIO_CACHE = 'xiaohu-english-audio';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/styles.css?v=phone2',
  './js/deck_data.js',
  './js/trail_content.js',
  './js/trail_art.js',
  './js/trail.js?v=phone1',
  './js/coach.js',
  './js/app.js?v=phone2',
  './js/audio_engine.js',
  './js/sequencer_fsm.js',
  './js/practice_engine.js',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS.map(path => new Request(path, {cache:'reload'}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then(async keys => {
        const audio = await caches.open(AUDIO_CACHE);
        for (const name of keys) {
          if (!name.startsWith('xiaohu-english-') || [CACHE_NAME,AUDIO_CACHE].includes(name)) continue;
          const old = await caches.open(name);
          for (const req of await old.keys()) {
            if (new URL(req.url).pathname.includes('/assets/audio/')) {
              await audio.put(req, await old.match(req));
            }
          }
          await caches.delete(name);
        }
      })
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.includes('/assets/audio/')) {
    event.respondWith(
      caches.open(AUDIO_CACHE).then((cache) =>
        cache.match(req).then((cached) => {
          if (cached) return cached;
          return fetch(req).then((resp) => {
            if (resp.ok) cache.put(req, resp.clone());
            return resp;
          });
        })
      )
    );
    return;
  }

  event.respondWith(
    fetch(req, {cache:'no-cache'})
      .then((resp) => {
        if (resp.ok) {
          const copy = resp.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return resp;
      })
      .catch(async () => (await caches.match(req)) || (req.mode === 'navigate' ? caches.match('./') : Response.error()))
  );
});
