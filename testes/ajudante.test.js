import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { ajudanteLigado, mostraSeLigado, pinga, puxa, guardaChave, explicaAjudante } from '../public/ajudante.js';
let pedidos, responde, caixa;
beforeEach(() => {
  caixa = {}; pedidos = []; responde = () => { throw new TypeError('Failed to fetch'); };
  globalThis.localStorage = { getItem: k => caixa[k] ?? null, setItem: (k, v) => { caixa[k] = String(v); }, removeItem: k => { delete caixa[k]; } };
  globalThis.fetch = async (u, o) => { pedidos.push([u, o]); return responde(u, o); };
});
const json = (x, status = 200) => new Response(JSON.stringify(x), { status }), codigo = c => e => e.codigo === c;

test('ajudante: sem chave não chama nada, e o botão fica escondido', async () => {
  const b = { hidden: true }; await mostraSeLigado(b); assert.equal(b.hidden, true); assert.equal(await pinga(), 'sem'); await assert.rejects(puxa('x'), codigo('chave')); assert.equal(pedidos.length, 0);
});

test('ajudante: desligado, com a chave errada ou com resposta estranha, o botão fica escondido', async () => {
  guardaChave('abc'); const b = { hidden: true };
  for (const [r, diz] of [[responde, 'fora'], [() => json({ ok: false, erro: 'chave' }, 401), 'chave'], [() => json({ ok: false }, 500), 'fora'], [() => new Response('<html>'), 'fora'], [() => json({ ok: false }), 'fora']]) { responde = r; await mostraSeLigado(b); assert.equal(b.hidden, true); assert.equal(await pinga(), diz); }
});

test('ajudante: quem não responde é largado em 1,5 segundo', async () => {
  guardaChave('abc'); responde = (u, o) => new Promise((ok, nao) => o.signal.addEventListener('abort', () => nao(o.signal.reason))); const t = Date.now(), vivo = setInterval(() => {}, 50); assert.equal(await ajudanteLigado(), false); clearInterval(vivo); assert.ok(Date.now() - t >= 1400 && Date.now() - t < 3000);
});

test('ajudante: ligado, o botão aparece, e a chave vai só no cabeçalho', async () => {
  guardaChave('abc'); responde = () => json({ ok: true, versao: 1 }); const b = { hidden: true }; await mostraSeLigado(b); assert.equal(b.hidden, false);
  assert.equal(pedidos[0][0], 'http://localhost:47821/ping'); assert.equal(pedidos[0][1].headers['X-RBK-Chave'], 'abc');
});

test('ajudante: o áudio vira um arquivo com o nome certo', async () => {
  guardaChave('abc'); responde = () => new Response(new Uint8Array([82, 73, 70, 70]), { headers: { 'X-RBK-Nome': encodeURIComponent('Artista - Canção nº 1'), 'Content-Type': 'audio/wav' } });
  const f = await puxa('https://exemplo.com/a'); assert.ok(f instanceof File); assert.equal(f.name, 'Artista - Canção nº 1.wav'); assert.equal(f.type, 'audio/wav'); assert.equal(f.size, 4);
  const [u, o] = pedidos[0]; assert.equal(u, 'http://localhost:47821/baixar'); assert.equal(o.method, 'POST'); assert.equal(o.headers['Content-Type'], 'application/json'); assert.deepEqual(JSON.parse(o.body), { link: 'https://exemplo.com/a' });
  responde = () => new Response('x'); assert.equal((await puxa('x')).name, 'audio.wav'); responde = () => new Response('x', { headers: { 'X-RBK-Nome': '%E0%A4%A' } }); assert.equal((await puxa('x')).name, 'audio.wav');
});

test('ajudante: cada erro tem a sua frase, e cancelar não é erro do Ajudante', async () => {
  guardaChave('abc'); await assert.rejects(puxa('x'), codigo('fora')); const frases = new Set();
  for (const [s, c] of [[400, 'link'], [401, 'chave'], [502, 'download']]) { responde = () => json({ ok: false, erro: c }, s); await assert.rejects(puxa('x'), codigo(c)); frases.add(explicaAjudante({ codigo: c })); } assert.equal(frases.size, 3);
  const corta = new AbortController(); responde = (u, o) => new Promise((ok, nao) => o.signal.addEventListener('abort', () => nao(o.signal.reason))); const p = puxa('x', { sinal: corta.signal }); corta.abort(); await assert.rejects(p, codigo('cancelado'));
});

test('ajudante: apagar tira a chave deste navegador', () => { guardaChave('abc'); guardaChave(''); assert.deepEqual(caixa, {}); });

test('ajudante: sem resposta, a frase depende da licença do navegador', async () => {
  guardaChave('abc'); const antes = Object.getOwnPropertyDescriptor(globalThis, 'navigator'); let state;
  try {
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { permissions: { query: async ({ name }) => { assert.equal(name, 'loopback-network'); return { state }; } } } });
    for (const [s, c] of [['granted', 'fora'], ['prompt', 'talvez'], ['denied', 'licenca']]) { state = s; assert.equal(await pinga(), c); await assert.rejects(puxa('x'), codigo(c)); }
  } finally { Object.defineProperty(globalThis, 'navigator', antes); }
});
