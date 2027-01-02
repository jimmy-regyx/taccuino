// Tiene OFFTHAI sul telefono: dopo la prima apertura non serve più internet.
const GUSCIO = 'guscio-5', BASE = new URL('./', location.href).pathname;
const FISSI = ['index.html', 'manifest.webmanifest', 'offthai-180.png', 'offthai-512.png'];
let attuale;
// La copia buona è la più recente fra quelle scritte fino in fondo (app-index si scrive per ultimo)
async function trova() {
  for (const k of (await caches.keys()).filter(k => k.startsWith('dati-')).sort().reverse()) {
    if (await (await caches.open(k)).match('app-index')) return k;
  }
  return null;
}
const leggi = async nome => { attuale ??= await trova(); return attuale ? (await caches.open(attuale)).match(nome) : undefined; };
// al rientro da un'altra app l'archivio del telefono può rispondere a vuoto un istante: si riprova prima di arrendersi
const nellaCopia = async nome => { for (let n = 0; n < 3; n++) { try { const r = await leggi(nome); if (r || attuale || n) return r; } catch { attuale = undefined; } await new Promise(r => setTimeout(r, 120 * (n + 1))); } return undefined; };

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
      // il film è una seconda pagina della stessa copia
      const film = nome === 'film' || nome.startsWith('film/');
      if (nome === 'film') return Response.redirect(BASE + 'film/');
      const r = u.searchParams.has('nuova') ? undefined : await nellaCopia(film ? 'film/index.html' : 'app-index');
      if (film && !r) return Response.redirect(BASE);
      return r || fetch(e.request).catch(async () => (await caches.match('index.html', { cacheName: GUSCIO })) || Response.error());
    }
    return (await nellaCopia(nome)) || (await caches.match(nome, { cacheName: GUSCIO })) || fetch(e.request);
  })());
});
