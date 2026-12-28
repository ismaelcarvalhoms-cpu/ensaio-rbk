import { test } from 'node:test';
import assert from 'node:assert/strict';
import { levinha } from '../public/leve.js';
const TX = 44100, IDS = ['voz', 'bateria', 'baixo'], HZ = { voz: 440, bateria: 200, baixo: 110 }, T = TX * 12;
const ouve = async (id, de, n) => Float32Array.from({ length: n * 2 }, (_, i) => { const k = de + (i >> 1); return k < 0 || k >= T ? 0 : .2 * Math.sin(2 * Math.PI * HZ[id] * k / TX); });
const tudo = async p => { const f = await levinha({ ids: IDS, semitons: 0, vel: 1, ini: TX, ate: TX * 9, ...p }, ouve), s = []; for (let x; (x = await f());) s.push(x); return [0, 1].map(c => { const y = new Float32Array(s.reduce((n, x) => n + x[c].length, 0)); let k = 0; for (const x of s) { y.set(x[c], k); k += x[c].length; } return y; }); };
const forca = (x, hz, a = 0, z = x.length) => { let c = 0, s = 0; for (let i = a; i < z; i++) { c += x[i] * Math.cos(2 * Math.PI * hz * i / TX); s += x[i] * Math.sin(2 * Math.PI * hz * i / TX); } return 2 * Math.hypot(c, s) / (z - a); };
const faixa = (id, g = 1, lado = 0) => ({ id, g, lado });

test('fora da tela: a mistura é a soma exata das trilhas, com volume e lado', async () => {
  const [e, d] = await tudo({ faixas: [faixa('voz', .5), faixa('bateria', 0), faixa('baixo', 1, -1)] }); assert.equal(e.length, TX * 8); let erro = 0;
  for (let i = 0; i < e.length; i++) { const k = i + TX, v = .1 * Math.sin(2 * Math.PI * 440 * k / TX), b = .2 * Math.sin(2 * Math.PI * 110 * k / TX); erro = Math.max(erro, Math.abs(e[i] - v - b), Math.abs(d[i] - v)); } assert.ok(erro < 1e-5, `erro ${erro}`);
});

test('fora da tela: tom e velocidade saem certos, sem buraco do começo ao fim, e a bateria não muda de tom', async () => {
  const [e] = await tudo({ faixas: [faixa('voz'), faixa('bateria')], semitons: 2, vel: .8 }); assert.equal(e.length, Math.round(TX * 8 / .8)); const sobe = 440 * 2 ** (2 / 12);
  assert.ok(forca(e, sobe, TX, TX * 3) > .15); assert.ok(forca(e, 200, TX, TX * 3) > .15); assert.ok(forca(e, 440, TX, TX * 3) < .02);
  for (let i = 0; i + 4410 <= e.length; i += 4410) { let s = 0; for (let k = i; k < i + 4410; k++) s += e[k] ** 2; assert.ok(Math.sqrt(s / 4410) > .1, `buraco em ${(i / TX).toFixed(1)} s`); }
});

test('fora da tela: com tudo desligado sai silêncio, do tamanho certo', async () => { const [e] = await tudo({ faixas: [faixa('voz', 0)] }); assert.equal(e.length, TX * 8); assert.ok(e.every(v => !v)); });
