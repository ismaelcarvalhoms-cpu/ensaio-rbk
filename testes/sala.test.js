import { test } from 'node:test';
import { versoesDe } from '../api/_portal.js';
import assert from 'node:assert/strict';
import { ANTES, posicao, abre, aplica, misturaDe, regraDe, podeDe, repertorioDe, fichasDe, contaVotos, comLinks } from '../api/_sala.js';
import { readFileSync } from 'node:fs';
const M = { link: 'AAAAAAAAAAAA', dura: 100 }, parada = abre(M, 0, 'a'), T = 1e6;
test('o play vale daqui a pouco, igual para todos, e a pausa guarda o ponto', () => {
  const t = aplica(parada, { toca: true }, T, 100, 'b'); assert.deepEqual([t.toca, t.pos, t.em, t.n], [true, 0, T + ANTES, 'b']); assert.equal(posicao(t, T, 100), 0); assert.equal(posicao(t, T + ANTES + 5000, 100), 5);
  const p = aplica(t, { toca: false }, T + ANTES + 5000, 100, 'c'); assert.deepEqual([p.toca, p.pos], [false, 5]); assert.equal(aplica(parada, { toca: true, conta: 3000 }, T, 100, 'b').em, T + ANTES + 3000);
});
test('voltar 5 segundos muda o ponto de todos; o tom não mexe no ponto', () => {
  const t = aplica(parada, { toca: true, pos: 30 }, T, 100, 'b'), v = aplica(t, { pos: 25 }, T + ANTES + 9000, 100, 'c'); assert.deepEqual([v.toca, v.pos, v.n], [true, 25, 'c']); const s = aplica(t, { tom: 40 }, T + 5000, 100, 'c'); assert.deepEqual([s.tom, s.n, s.em], [12, 'b', t.em]);
  assert.equal(aplica(parada, { pos: 40 }, T, 100, 'c').toca, false);
});
test('a velocidade continua do ponto em que a música vai estar', () => {
  const t = aplica(parada, { toca: true }, T, 100, 'b'), v = aplica(t, { vel: .5 }, T + ANTES + 10000, 100, 'c'); assert.equal(v.pos, 10 + ANTES / 1000); assert.equal(posicao(v, v.em + 4000, 100), v.pos + 2);
});
test('a repetição dá a volta, e sem ela a música segue de onde está', () => {
  const t = aplica(aplica(parada, { toca: true }, T, 100, 'b'), { laco: [10, 14] }, T + 9000, 100, 'c'); assert.equal(t.pos, 10); assert.equal(posicao(t, t.em + 9000, 100), 11); const s = aplica(t, { laco: null }, t.em + 9000 - ANTES, 100, 'd'); assert.deepEqual([s.laco, s.pos], [null, 11]);
});
test('no fim a música para, o play recomeça, e pedido estranho não passa', () => {
  const t = aplica(parada, { toca: true, pos: 95 }, T, 100, 'b'); assert.equal(posicao(t, T + 20000, 100), null); assert.deepEqual([aplica(t, { toca: true }, T + 20000, 100, 'c').pos, aplica(t, { tom: 1 }, T + 20000, 100, 'c').toca], [0, false]);
  for (const x of [{ pos: 'x' }, { pos: NaN }, { vel: null }, { laco: [5, 5.5] }, { laco: [90, 300] }, { toca: 1 }, { tom: '2' }]) assert.equal(aplica(parada, x, T, 100, 'b'), null);
});
test('a conta do ponto é a mesma no servidor e no app', () => { const tira = f => /export function posicao[\s\S]*?\n}/.exec(readFileSync(new URL(f, import.meta.url), 'utf8'))[0].replace(/ *\/\/.*/g, ''); assert.equal(tira('../api/_sala.js'), tira('../public/sala.js')); });
test('sem o banco, a sala avisa que está desligada, e outro site não entra', async () => {
  const { POST } = await import('../api/sala.js'), pede = (x, o = 'http://x') => POST(new Request('http://x/api/sala', { method: 'POST', headers: { host: 'x', origin: o }, body: JSON.stringify(x) })); assert.equal((await pede({ acao: 'cria' })).status, 503); assert.equal((await pede({ acao: 'hora' }, 'http://mau')).status, 403); assert.ok(Math.abs((await (await pede({ acao: 'hora' })).json()).agora - Date.now()) < 1000);
});
test('a mistura da sala guarda o que vale e não apaga a trilha que a outra pessoa não tem', () => {
  const a = misturaDe({ v: { voz: 50, minhaab1: 30, invadiu: 9 }, iso: ['minhaab1'], ganho: { voz: 40 }, marca: { metro: { liga: true, vol: 20 } } }, null, 'n', 'Ana'); assert.deepEqual([a.v, a.iso, a.ganho], [{ voz: 50, minhaab1: 30 }, ['minhaab1'], { voz: 12 }]); assert.deepEqual(a.marca, { metro: { liga: true, soa: true, vol: 20 }, guia: { liga: false, soa: true, vol: 100 } });
  const b = misturaDe({ v: { voz: 80, baixo: 10 }, fora: ['baixo'], marca: { guia: { liga: true, soa: true, vol: 60 } } }, a, 'm', 'Beto'); assert.deepEqual([b.v, b.iso, b.fora, b.ganho], [{ voz: 80, minhaab1: 30, baixo: 10 }, ['minhaab1'], ['baixo'], {}]); assert.deepEqual([b.marca.metro.vol, b.marca.guia.liga], [20, true]); for (const x of [null, {}, { v: 3 }, { v: { voz: 'x' } }]) assert.equal(misturaDe(x), null);
});
test('a escolha feita para uma pessoa ganha da regra de todos, e quem criou pode tudo', () => {
  assert.deepEqual(regraDe({}), { toca: true, trilhas: true, musicas: true, poe: true, traz: false, fala: true }); assert.deepEqual(regraDe({ todos: false }), { toca: false, trilhas: true, musicas: false, poe: false, traz: false, fala: true }); const info = { regra: { toca: false, trilhas: false, musicas: true } };
  assert.deepEqual(podeDe(info, { toca: true, musicas: false }), { toca: true, trilhas: false, musicas: false, poe: false, traz: false, fala: true }); assert.deepEqual(podeDe(info, { musicas: false }, true), { toca: true, trilhas: true, musicas: true, poe: true, traz: true, fala: true }); assert.deepEqual(podeDe(info, { musicas: false, poe: true, traz: true }), { toca: false, trilhas: false, musicas: false, poe: true, traz: true, fala: true });
});
test('o repertório do portal vira fichas: sem música, com música no ar e com o link vencido', () => {
  const r = { id: 'r1', nome: 'Domingo', data: '2026-12-27', musicas: [{ id: 'a', titulo: 'A', artista: 'X', tom: 'G', bpm: '70', video: 'v', cifra: 'G D', letra: 'oi' }, { id: 'b', titulo: 'B', artista: '', tom: '', bpm: '', video: '', cifra: '', letra: '' }, { id: 'c', titulo: 'C' }, { id: '', titulo: 'sem número' }] }, s = repertorioDe(r, 'Ana', 5);
  assert.deepEqual(s.musicas.map(m => [m.id, m.texto]), [['a', true], ['b', false], ['c', false]]); assert.ok(!JSON.stringify(s).includes('G D')); assert.equal(fichasDe(r).a.cifra, 'G D'); assert.deepEqual(Object.keys(fichasDe(r)), ['a', 'b', 'c']);
  const velho = { ...s, id: 'r0', data: '2026-12-20' }, [um, dois] = comLinks([velho, s], { a: 'L1', b: 'L2' }, [{ link: 'L1' }]); assert.equal(um.id, 'r1'); assert.equal(dois.id, 'r0'); assert.deepEqual(um.musicas.map(m => [m.link, m.venceu]), [['L1', undefined], [undefined, true], [undefined, undefined]]);
});
test('a cifra que vale na sala: a mais votada; sem votos ou no empate, a do portal', () => {
  const l = [{ id: 'a', cifra: 'G D', autor: 'Um', assinaturas: [{ nome: 'Dois' }, { nome: 'Dois' }, {}] }, { id: 'b', cifra: 'A E', valendo: true }, { id: 'b', cifra: 'repetida' }, { id: 'c' }], v = versoesDe(l, 'A E'), vale = votos => contaVotos(v, votos).vale;
  assert.deepEqual(v.map(x => [x.id, x.assinou, x.valendo]), [['a', ['Dois'], false], ['b', [], true]]);
  assert.equal(vale({}), 'b'); assert.equal(vale({ x: 'a' }), 'a'); assert.equal(vale({ x: 'a', y: 'b' }), 'b'); assert.equal(vale({ x: 'sumiu' }), 'b'); assert.deepEqual(contaVotos(v, { x: 'a', y: 'a', z: 'b' }).votos, { a: 2, b: 1 });
  assert.deepEqual(versoesDe([{ id: 'a', cifra: 'G D' }], 'C').map(x => [x.id, x.cifra, x.valendo]), [['atual', 'C', true], ['a', 'G D', false]]); assert.deepEqual(versoesDe(undefined, 'C'), []);
  const s = repertorioDe({ id: 'r', musicas: [{ id: 'm', titulo: 'M', cifra: 'A E', versoes: v }] }, 'Ana', 1); assert.ok(!JSON.stringify(s).includes('G D')); assert.equal(fichasDe({ musicas: [{ id: 'm', cifra: 'A E', versoes: v }] }).m.versoes.length, 2);
});
