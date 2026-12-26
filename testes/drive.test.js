import { test } from 'node:test';
import assert from 'node:assert/strict';
import { junta, juntaRepertorios, campos, poe, semLeitura } from '../public/junta.js';
process.env.GOOGLE_CLIENT_SECRET = 'segredo-de-teste'; const { fecha, abre, POST, GET } = await import('../api/drive.js');

const base = { nome: 'A', dura: 10, volumes: { voz: 100 }, mixes: [{ nome: 'x', vel: 1 }], minhas: { minhaa: { nome: 'Voz', desloc: 0, amostras: 5 } } };
test('o que só um aparelho mudou, vale; nada se perde', () => {
  const { fica, perdeu } = junta(base, { ...base, volumes: { voz: 50 } }, { ...base, partes: [[1, 'refrao']] }, true); assert.equal(perdeu, null); assert.deepEqual(fica.volumes, { voz: 50 }); assert.deepEqual(fica.partes, [[1, 'refrao']]);
});
test('mudado nos dois, vale o mais novo e o outro fica guardado', () => {
  const meu = { ...base, volumes: { voz: 50 } }, deles = { ...base, volumes: { voz: 20 } }; let r = junta(base, meu, deles, true); assert.deepEqual([r.fica.volumes, r.perdeu], [{ voz: 50 }, { volumes: { voz: 20 } }]); r = junta(base, meu, deles, false); assert.deepEqual([r.fica.volumes, r.perdeu], [{ voz: 20 }, { volumes: { voz: 50 } }]);
});
test('mixagens e trilhas autorais dos dois aparelhos ficam; a que um apagou sai', () => {
  const r = junta(base, { ...base, mixes: [...base.mixes, { nome: 'y' }] }, { ...base, mixes: [{ nome: 'z' }], minhas: { ...base.minhas, minhab: { nome: 'Violão' } } }, true); assert.deepEqual(r.fica.mixes.map(m => m.nome).sort(), ['y', 'z']); assert.deepEqual(Object.keys(r.fica.minhas).sort(), ['minhaa', 'minhab']); assert.equal(r.perdeu, null);
  assert.equal(junta(base, { ...base, minhas: undefined }, { ...base, nome: 'B' }, true).fica.minhas, undefined);
});
test('o metrônomo e as partes corrigidos à mão ganham dos automáticos', () => {
  const r = junta({}, { pulso: { bpm: 90 }, partes: [[0, 'verso']] }, { pulso: { bpm: 91, mao: true }, partes: [[1, 'verso']], minhasPartes: 1 }, true); assert.equal(r.fica.pulso.bpm, 91); assert.deepEqual(r.fica.partes, [[1, 'verso']]); assert.equal(r.perdeu, null);
});
test('o que é só do aparelho não viaja', () => {
  const m = { id: 'a', nome: 'A', salva: 3, nuvem: {}, volumes: {} }; assert.deepEqual(campos(m), { nome: 'A', volumes: {} }); assert.deepEqual(poe(m, { id: 'b', nome: 'B' }), { id: 'a', salva: 3, nuvem: {}, nome: 'B' });
});
test('repertórios: juntam música por música e ignoram a leitura do portal', () => {
  const b = [{ id: '1', nome: 'D', musicas: [{ id: 'a', titulo: 'A' }, { id: 'b', titulo: 'B' }] }], m = structuredClone(b), d = structuredClone(b); m[0].musicas[0].sobe = 2; d[0].musicas[1].rola = 3; d.push({ id: '2', nome: 'N', musicas: [] });
  const r = juntaRepertorios(b, m, d); assert.deepEqual(r.map(x => x.id).sort(), ['1', '2']); assert.deepEqual(r.find(x => x.id === '1').musicas, [{ id: 'a', sobe: 2, titulo: 'A' }, { id: 'b', rola: 3, titulo: 'B' }].map(x => x.sobe ? { id: 'a', titulo: 'A', sobe: 2 } : { id: 'b', titulo: 'B', rola: 3 })); assert.deepEqual(semLeitura([{ id: '1', em: 5, falhou: 1, solto: 1 }]), [{ id: '1' }]);
});
test('a autorização do Google fica cifrada, e o app segue sem o Google ligado', async () => {
  const c = fecha('abc'); assert.ok(!c.includes('abc')); assert.equal(abre(c), 'abc'); assert.equal(abre(`${c.slice(0, -2)}xx`), null);
  const r = await POST(new Request('http://x/api/drive', { method: 'POST', headers: { host: 'x', origin: 'http://x' }, body: '{"acao":"chave"}' })); assert.equal(r.status, 503); assert.equal((await POST(new Request('http://x/api/drive', { method: 'POST', headers: { host: 'x', origin: 'http://mau' }, body: '{}' }))).status, 403);
  assert.equal((await GET(new Request('http://x/api/drive?state=a', { headers: { host: 'x' } }))).headers.get('location'), '/?drive=falhou');
});

test('repertórios: a música que aparece duas vezes não se perde na junção', () => {
  const mus = x => [{ id: 'a', titulo: 'A' }, { id: 'b', titulo: 'B' }, { id: 'a', titulo: 'A', ...x }], rep = x => [{ id: '1', nome: 'R', musicas: mus(x) }];
  const [r] = juntaRepertorios(rep(), rep({ sobe: 2 }), rep({ rola: 3 })); assert.deepEqual(r.musicas, mus({ sobe: 2, rola: 3 }));
});
test('partes que o app achou sozinho nos dois aparelhos não viram dúvida para a pessoa', () => {
  const r = junta({}, { partes: [[0, 'verso']], partesDe: '2.1' }, { partes: [[1, 'verso']], partesDe: '3.1' }, true); assert.deepEqual(r.fica.partes, [[1, 'verso']]); assert.equal(r.perdeu, null);
});
