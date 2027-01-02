import test from 'node:test'; import assert from 'node:assert/strict'; import { junta, alisa, falta, pulsa, FPS } from '../public/compasso.js'; import { mudancas } from '../public/revisa.js';
const PASSO = .5, DURA = 60, N = DURA * FPS;
// Uma escuta de mentira: batida a cada meio segundo, tempo 1 a cada quatro. forca(t): a certeza naquele ponto
const ouve = (forca, falsas = []) => { const b = new Float32Array(N).fill(-9), u = new Float32Array(N).fill(-9); for (let k = 1; k * PASSO < DURA; k++) { const i = Math.round(k * PASSO * FPS), f = forca(k * PASSO); if (i < N && f > b[i]) { b[i] = f; if (k % 4 === 1) u[i] = f; } } for (const [t, f] of falsas) b[Math.round(t * FPS)] = f; return { b, u }; };
const certas = l => l.filter(([t]) => t > .4 && t < DURA - .6).every(([t]) => Math.abs(t / PASSO - Math.round(t / PASSO)) < .06);
test('uma escuta só passa direto', () => { const o = ouve(() => 4); assert.equal(junta([o]), o); });
test('onde a música inteira confunde, vale o que foi ouvido só na bateria e no baixo', () => {
  const ruim = ouve(t => t > 20 && t < 35 ? -7 : 5, Array.from({ length: 22 }, (_, i) => [20.3 + i * .67, -1])), limpa = ouve(() => 5), p = pulsa(junta([ruim, limpa, ruim]), DURA);
  assert.equal(p.bpm, 120); assert.equal(p.tempos, 4); assert.ok(certas(p.lista)); assert.deepEqual(p.duvida, []);
});
test('onde a bateria cala, a escuta calada não apaga as outras', () => { const cala = ouve(t => t > 20 && t < 40 ? -20 : 5), cheia = ouve(() => 4), p = pulsa(junta([cheia, cala, cheia]), DURA); assert.ok(certas(p.lista)); assert.deepEqual(p.duvida, []); });
test('batidas tortas e incertas entre duas certas ficam por igual', () => {
  const l = Array.from({ length: 40 }, (_, i) => ({ t: i * PASSO, c: 1 })); l[20] = { t: 10.14, c: .2 }; l[21] = { t: 10.4, c: .1 }; const r = alisa(l); assert.equal(r.length, 40); assert.ok(r.every((p, i) => Math.abs(p.t - i * PASSO) < 1e-6)); assert.ok(r[20].c >= .35);
  l.splice(21, 1); assert.equal(alisa(l).length, 40, 'a batida que faltava entra');
});
test('buraco comprido é preenchido, mas segue marcado para conferir', () => { const l = Array.from({ length: 60 }, (_, i) => ({ t: i * PASSO, c: i > 20 && i < 40 ? .1 : 1 })), r = alisa(l); assert.equal(r.length, 60); assert.ok(r[30].c < .35); });
test('se a música mudou de andamento no buraco, nada é forçado', () => { const l = Array.from({ length: 40 }, (_, i) => ({ t: i * PASSO + (i > 20 ? .22 : 0), c: i === 20 ? .1 : 1 })); assert.deepEqual(alisa(l), l); });
test('sem falha, nada muda', () => { const o = ouve(() => 5), a = pulsa(o, DURA), b = pulsa(junta([o, o, o]), DURA, { alisa: true }); assert.equal(mudancas(a.lista, b.lista), 0); });
const grade = (torce = t => t) => Array.from({ length: DURA / PASSO - 1 }, (_, i) => [torce((i + 1) * PASSO), i % 4 === 0 ? 1 : 0]), cobre = (l, t) => l.some(([a, z]) => t * FPS >= a && t * FPS < z);
test('com a bateria confirmando tudo, não precisa ouvir de novo', () => assert.deepEqual(falta(ouve(() => 5), grade()), []));
test('onde a bateria cala, ou onde as batidas de agora não batem com ela, a IA ouve mais', () => {
  const a = falta(ouve(t => t > 30 && t < 40 ? -20 : 5), grade()); assert.ok(cobre(a, 32) && cobre(a, 38)); assert.ok(!cobre(a, 10) && !cobre(a, 55));
  const b = falta(ouve(() => 5), grade(t => t > 20 && t < 25 ? t + .2 : t)); assert.ok(cobre(b, 22)); assert.ok(!cobre(b, 50));
});
test('sem bateria nenhuma, ouve a música inteira', () => assert.deepEqual(falta(ouve(() => -20), grade()), [[0, N]]));
