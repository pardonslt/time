// Com internet busca a versao nova; sem internet (ou rede lenta) abre a copia guardada.
const COPIA = 'time-v1';
const ARQUIVOS = ['./', 'app.css', 'manifest.webmanifest', 'js/app.js', 'js/store.js', 'js/calculos.js', 'js/cartao.js', 'js/demo.js',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/favicon-48.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(COPIA).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('time-') && k !== COPIA).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(COPIA);
    const guardada = await c.match(e.request, { ignoreSearch: true });
    const rede = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(url.origin + url.pathname, r.clone()); return r; });
    if (!guardada) return rede;
    rede.catch(() => {});
    const limite = new Promise(ok => setTimeout(() => ok(guardada), 2500));
    return Promise.race([rede.catch(() => guardada), limite]);
  })());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(js => js.length ? js[0].focus() : self.clients.openWindow('./#hoje')));
});
