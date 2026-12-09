const C = 'organiza-v9';
const FILES = ['./', 'index.html', 'style.css', 'ui.js', 'coach.js', 'money.js', 'planilha.js', 'progresso.js', 'app.js', 'treino.js', 'treino2.js', 'fin.js', 'manifest.json', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(C).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())
));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => clients.claim())
));
// rede primeiro (revalida com o servidor: a atualização chega logo), cache como reserva para funcionar offline
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(
    fetch(new Request(r, { cache: 'no-cache' }))
      .then(res => {
        if (res.ok) { const cp = res.clone(); const u = new URL(r.url); u.search = ''; caches.open(C).then(c => c.put(u.href, cp)); }
        return res;
      })
      .catch(() => caches.match(r, { ignoreSearch: true }))
  );
});
