// 인터넷이 되면 늘 새것을 받고, 안 되면 마지막으로 받아 둔 것으로 연다.
// (캐시를 먼저 보여 주면 고친 내용이 두 번째로 열 때에야 보여서 바꿨다)
const CACHE = 'ttak-6';
const SHELL = ['./', 'say.js', 'voices/voices.json', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

// ttak-mine 은 부모 목소리 녹음 — 버전을 올려도 지우지 않는다
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== 'ttak-mine').map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.open(CACHE).then(cache =>
    fetch(e.request).then(res => {
      if (res.ok || res.type === 'opaque') cache.put(e.request, res.clone());
      return res;
    }).catch(() => cache.match(e.request).then(hit => hit || Response.error())),
  ));
});
