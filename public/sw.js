// Abre o app sem internet. Com internet, tudo vem sempre do site, na versão publicada; a cópia daqui só serve quando a internet não responde.
// Sem internet, a página inteira sai da cópia, para nunca misturar arquivos de duas versões. A cópia guarda os cabeçalhos de cada página (COOP e COEP).
const COPIA = 'ensaio-app-1', NUNCA = /^\/api\/|\/pecas\/ort|\/adm\./, ESPERA = 3000; // o motor da separação é grande e só serve para músicas novas
const semRede = new Set(); // as páginas abertas da cópia
const chaveDe = u => u.pathname === '/index.html' ? '/' : u.pathname + (/^\/marca\//.test(u.pathname) ? u.search : '');
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => { for (const n of await caches.keys()) if (n.startsWith('ensaio-app-') && n !== COPIA) await caches.delete(n); await self.clients.claim(); await copia().catch(() => {}); })()));

/* Copia o app inteiro, seguindo os arquivos que cada um cita. Troca tudo de uma vez, no fim. Refaz quando a versão publicada mudou e, por garantia, a cada 6 horas */
let copiando = null;
const copia = () => copiando ??= (async () => {
  const VALE = 6 * 36e5, marcaDe = l => ['etag', 'last-modified', 'content-length'].map(h => l.map(r => r.headers.get(h))).join(), pega = c => fetch(c, { cache: 'no-cache' }), inicio = await pega('/'), app = await pega('/app.js'); if (!inicio.ok || !app.ok) return; const marca = marcaDe([inicio, app]), guarda = await caches.open(COPIA);
  const [antes, quando] = await (await guarda.match('/_marca'))?.json() || []; if (antes === marca && Date.now() - quando < VALE) return; const vistos = new Set(['/', '/app.js']), fila = [['/', inicio], ['/app.js', app]], prontos = [];
  while (fila.length) {
    const [c, r] = fila.shift(); if (!r.ok) continue; prontos.push([c, r.clone()]); if (!/html|javascript|css|manifest/.test(r.headers.get('content-type') || '')) continue;
    const novos = []; for (const [, p] of (await r.text()).matchAll(/["'`(]((?:\.{0,2}\/)?[\w/-]+\.(?:m?js|css|html|wasm|svg|png|woff2|gz|json|webmanifest)(?:\?\d+)?)["'`)#]/g)) { const u = new URL(p, new URL(c, self.location.origin)), k = chaveDe(u); if (u.origin === self.location.origin && !vistos.has(k) && !NUNCA.test(k)) { vistos.add(k); novos.push(k); } }
    fila.push(...await Promise.all(novos.map(async k => [k, await pega(k)])));
  }
  if (marcaDe(await Promise.all(['/', '/app.js'].map(pega))) !== marca) return; // publicaram no meio da cópia: a próxima abertura copia
  await Promise.all(prontos.map(([c, r]) => guarda.put(c, r))); for (const q of await guarda.keys()) { const u = new URL(q.url); if (!vistos.has(chaveDe(u)) && u.pathname !== '/_marca') await guarda.delete(q); } await guarda.put('/_marca', Response.json([marca, Date.now()]));
})().finally(() => { copiando = null; });

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== self.location.origin || NUNCA.test(u.pathname) || e.request.headers.has('range')) return;
  const daCopia = async () => (await caches.open(COPIA)).match(chaveDe(u));
  if (e.request.mode === 'navigate') return e.respondWith((async () => {
    const corta = new AbortController(), temos = await daCopia(), relogio = temos && setTimeout(() => corta.abort(), ESPERA);
    try { const r = await fetch(e.request, { signal: corta.signal }); e.waitUntil(copia().catch(() => {})); return r; } catch (x) { if (!temos) throw x; semRede.add(e.resultingClientId); return temos; } finally { clearTimeout(relogio); }
  })());
  e.respondWith((async () => { if (semRede.has(e.clientId)) { const c = await daCopia(); if (c) return c; } try { return await fetch(e.request); } catch (x) { const c = await daCopia(); if (c) return c; throw x; } })());
});

/* As notificações da sala. O iPhone exige mostrar todas as que chegam */
self.addEventListener('push', e => {
  let a = {}; try { a = e.data.json(); } catch {} e.waitUntil(self.registration.showNotification(a.titulo || 'Ensaio RBK', { body: a.corpo || 'Novidade na sala de ensaio', icon: '/marca/192.png', badge: '/marca/192.png', lang: 'pt-BR', tag: `sala-${a.sala}-${a.tipo}`, renotify: true, data: { sala: a.sala, tipo: a.tipo } }));
});
// O toque leva para a sala: no app já aberto ou em um novo
self.addEventListener('notificationclick', e => {
  e.notification.close(); const aviso = e.notification.data || {}, sala = /^[A-Z0-9]{6}$/.test(aviso.sala || '') ? aviso.sala : '';
  e.waitUntil((async () => { const l = (await self.clients.matchAll({ type: 'window' })).filter(c => new URL(c.url).pathname === '/'), c = l.find(c => c.focused) || l[0]; if (c) { try { await c.focus(); c.postMessage({ aviso }); return; } catch {} } await self.clients.openWindow(sala ? `/?sala=${sala}` : '/'); })());
});
