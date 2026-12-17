// Service worker minimal: shell offline. Naikkan CACHE kalau aset statis berubah.
const CACHE = 'splitbill-v1';
const SHELL = [
  './', 'index.html', 'css/tailwind.css', 'css/style.css', 'manifest.json',
  'logo.png', 'og-image.png',
  'js/motion.js', 'js/utils.js', 'js/state.js', 'js/api.js', 'js/storage.js',
  'js/transactions.js', 'js/ui.js', 'js/calculate.js', 'js/invoice.js',
  'js/auth.js', 'js/app.js'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // API & font dari host lain: biarkan network apa adanya.
  if (url.origin !== location.origin || url.pathname.startsWith('/api')) return;

  if (req.mode === 'navigate') {
    // HTML: jaringan dulu, fallback ke cache biar tetap kebuka saat offline.
    e.respondWith(fetch(req).catch(() => caches.match('index.html')));
    return;
  }

  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok && res.type === 'basic') {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
      }
      return res;
    }))
  );
});
