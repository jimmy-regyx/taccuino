// Tiene il taccuino sul telefono: dopo la prima apertura non serve più internet.
const GUSCIO = 'guscio-1', BASE = new URL('./', location.href).pathname;
const FISSI = ['index.html', 'manifest.webmanifest', 'icona-180.png', 'icona-512.png'];
let attuale;
// La copia buona è la più recente fra quelle scritte fino in fondo (app-index si scrive per ultimo)
async function trova() {
  for (const k of (await caches.keys()).filter(k => k.startsWith('dati-')).sort().reverse()) {
    if (await (await caches.open(k)).match('app-index')) return k;
  }
  return null;
}
const nellaCopia = async nome => { attuale ??= await trova(); return attuale ? (await caches.open(attuale)).match(nome) : undefined; };

self.addEventListener('install', e => e.waitUntil(caches.open(GUSCIO).then(c => c.addAll(FISSI.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('guscio-') && k !== GUSCIO).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'nuova') attuale = undefined; });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(BASE)) return;
  const nome = decodeURIComponent(u.pathname.slice(BASE.length));
  if (nome === 'dati.bin' || nome === 'versione.json') return;
  e.respondWith((async () => {
    if (e.request.mode === 'navigate') {
      attuale = undefined;
      const r = u.searchParams.has('nuova') ? undefined : await nellaCopia('app-index');
      return r || fetch(e.request).catch(async () => (await caches.match('index.html', { cacheName: GUSCIO })) || Response.error());
    }
    return (await nellaCopia(nome)) || (await caches.match(nome, { cacheName: GUSCIO })) || fetch(e.request);
  })());
});
