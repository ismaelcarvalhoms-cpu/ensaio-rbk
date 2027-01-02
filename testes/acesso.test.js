import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIA, ligado, embaralha, confere, senhaNova, limpaSenha, prazo, foraDoRestrito, podeUsar, diaDe, ABERTURAS, aberturaDe } from '../api/_acesso.js';
import { POST } from '../api/acesso.js';

test('a senha fica embaralhada, e só a certa confere', async () => {
  const p = await embaralha('minha senha'); assert.ok(!JSON.stringify(p).includes('minha')); assert.ok(await confere('minha senha', p)); assert.ok(!await confere('outra', p)); assert.ok(!await confere('x', null));
  const s = senhaNova(); assert.match(s, /^[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/); assert.equal(limpaSenha(` ${s.toLowerCase()} `), s.replace('-', ''));
});
test('o prazo do visitante conta da primeira entrada, e o modo só clientes deixa o ADM entrar', () => {
  assert.equal(prazo({ dias: 3 }, 0), 0); assert.equal(prazo({ dias: 3 }, 1000), 1000 + 3 * DIA); assert.equal(prazo({ dias: 3, ate: 5 }, 1000), 5);
  const c = { restrito: true }; assert.deepEqual([{ tipo: 'adm' }, { tipo: 'usuario', cliente: true }, { tipo: 'usuario' }, { tipo: 'visitante', cliente: true }].map(p => foraDoRestrito(c, p)), [false, false, true, true]); assert.equal(foraDoRestrito(null, {}), false);
  assert.equal(diaDe(Date.UTC(2026, 11, 26, 2)), '2026-12-25');
});
test('sem o banco ligado, o app continua aberto', async () => {
  assert.equal(ligado(), false); assert.deepEqual(await podeUsar(new Request('http://x/')), { livre: true, linkLivre: true });
  const pede = (x, o = 'http://x') => POST(new Request('http://x/api/acesso', { method: 'POST', headers: { host: 'x', origin: o }, body: JSON.stringify(x) }));
  assert.equal((await (await pede({ acao: 'estado' })).json()).exige, false); assert.equal((await pede({ acao: 'painel' })).status, 503); assert.equal((await pede({ acao: 'estado' }, 'http://mau')).status, 403);
});
test('a abertura escolhida no ADM existe no app, e sem escolha vale a contagem com som', async () => {
  assert.deepEqual(aberturaDe(null), { qual: 'contagem', som: true }); assert.deepEqual(aberturaDe({ abertura: 'ligou', somAbertura: false }), { qual: 'ligou', som: false }); assert.equal(aberturaDe({ abertura: '</script>' }).qual, 'contagem');
  const { readFileSync } = await import('node:fs'), t = readFileSync(new URL('../public/abertura.js', import.meta.url), 'utf8').split('\n{\n')[0], app = new Function(`${t};return aberturaRBK`)(); assert.deepEqual(Object.keys(app.TODAS).sort(), [...ABERTURAS].sort()); assert.equal(app.escolhida({ qual: 'toString' }).qual, 'contagem');
});
test('a página do link leva a abertura escolhida, e não trava se o banco falhar', async () => {
  const { GET } = await import('../api/m.js'), antes = globalThis.fetch; process.env.DATABASE_URL = 'postgres://u:s@ep.teste.neon.tech/d'; const pega = async () => (await GET(new Request('https://x/api/m?c=AAAAAAAAAAAA', { headers: { host: 'x' } }))).text();
  try {
    globalThis.fetch = async () => Response.json({ results: [{ rows: [[JSON.stringify({ exige: true, abertura: 'separacao', somAbertura: false })]] }] }); assert.ok((await pega()).includes(`localStorage.setItem('ensaio-abertura','{"qual":"separacao","som":false}')`));
    globalThis.fetch = async () => { throw new Error('fora'); }; const p = await pega(); assert.ok(!p.includes('ensaio-abertura')); assert.ok(p.includes('location.replace(')); assert.ok(p.includes('visibility:hidden;animation:demorou 0s 5s forwards'));
  } finally { globalThis.fetch = antes; delete process.env.DATABASE_URL; }
});
test('o card do link sai mesmo quando o armazenamento não responde', async () => {
  const { GET } = await import('../api/m.js'), antes = globalThis.fetch; process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_LojaTeste_segredo';
  try {
    globalThis.fetch = (u, o) => new Promise((ok, nao) => { const t = setTimeout(ok, 9000, new Response('', { status: 500 })); o.signal.addEventListener('abort', () => { clearTimeout(t); nao(o.signal.reason); }); });
    const t0 = Date.now(), r = await GET(new Request('https://x/api/m?c=AAAAAAAAAAAA', { headers: { host: 'x' } })), p = await r.text(); assert.ok(Date.now() - t0 < 4000); assert.equal(r.headers.get('cache-control'), 'no-store'); assert.ok(p.includes('og:image" content="https://x/marca/capa-pistas.jpg'));
  } finally { globalThis.fetch = antes; delete process.env.BLOB_READ_WRITE_TOKEN; }
});
