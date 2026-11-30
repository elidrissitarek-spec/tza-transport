/* Tazzada Transport — service worker de l'app agents
   Rôle : rendre l'app installable. Stratégie « réseau d'abord » :
   la version en ligne est toujours utilisée (mises à jour immédiates) ;
   la copie en cache ne sert que si le réseau est coupé, pour afficher la page.
   Les appels à Supabase (données) ne sont jamais mis en cache. */
const CACHE = 'tazzada-app-v4';
const SHELL = ['/app/', '/app/manifest.json', '/app/icons/icon-1024.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Uniquement les fichiers de l'app sur notre domaine (jamais Supabase ni les CDN)
  if (url.origin !== self.location.origin || !url.pathname.startsWith('/app/')) return;

  // cache: 'no-store' : on ignore le cache du navigateur, pour toujours avoir la dernière version
  e.respondWith(
    fetch(req, { cache: 'no-store' })
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          const key = req.mode === 'navigate' ? '/app/' : req;
          caches.open(CACHE).then((c) => c.put(key, copy));
        }
        return res;
      })
      .catch(() => caches.match(req.mode === 'navigate' ? '/app/' : req))
  );
});
