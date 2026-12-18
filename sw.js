// Lets Comic Drive open with no internet (for reading downloaded comics).
// Only the app's own files and its fonts are cached here; comic pages live in the app's own storage,
// and nothing from Google Drive passes through this file.
const CACHE = 'comic-drive-v6';
const SHELL = ['./', './index.html', './apple-touch-icon.png', './icon-512.png', './favicon.png', './unrar.mjs', './unrar.wasm'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const own = url.origin === self.location.origin;
  const font = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (!own && !font) return; // Google sign-in and Drive go straight to the network

  if (req.mode === 'navigate' || own) {
    // Network first so updates show up right away; fall back to the saved copy when offline.
    e.respondWith(fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req.mode === 'navigate' ? './' : req, copy)); }
      return res;
    }).catch(() => caches.match(req.mode === 'navigate' ? './' : req, { ignoreSearch: true }).then(r => r || caches.match('./'))));
    return;
  }
  // Fonts: saved copy first.
  e.respondWith(caches.match(req).then(r => r || fetch(req).then(res => {
    const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); return res;
  })));
});
