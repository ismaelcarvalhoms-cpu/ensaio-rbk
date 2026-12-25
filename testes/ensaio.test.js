import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ouvinte, acordes, tomDe, TIPOS } from '../public/acordes.js';
const le = f => readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8');
const [Pulso, batidas] = new Function(`${le('pulso.js')};${le('batida.js')};return [Escuta, batidas]`)();
const TX = 44100, ouve = x => { const o = Pulso.ouvinte(TX); for (let i = 0; i < x.length; i += TX * 4) o.poe(x.subarray(i, i + TX * 4)); return o; };

test('o metrônomo do Ensaio segue uma música que acelera', () => {
  const x = new Float32Array(TX * 40), horas = []; for (let t = 1, k = 0; t < 39; t += 60 / (92 + t * .15), k++) { horas.push(t); const a = Math.round(t * TX); for (let i = 0; i < 4000; i++) x[a + i] += Math.sin(i * (k % 4 ? .05 : .012)) * Math.exp(-i / 700) * .6; }
  const r = batidas(ouve(x), ouve(new Float32Array(x.length)), [], Pulso); assert.ok(r); assert.ok(Math.abs(r.bpm - 95) < 2, `BPM ${r.bpm}`);
  const certas = horas.filter(h => r.lista.some(([t]) => Math.abs(t - h) < .05)).length; assert.ok(certas >= horas.length - 2, `${certas} de ${horas.length}`);
});

test('o Ensaio acha os acordes e o tom', () => {
  const S = 3, seq = [[0, [0, 4, 7]], [9, [0, 3, 7]], [5, [0, 4, 7]], [7, [0, 4, 7]], [0, [0, 4, 7]]], n = TX * S * seq.length, h = ouvinte(n), b = ouvinte(n), pcm = f => { const x = new Int16Array(n * 2); for (let i = 0; i < n; i++) x[2 * i] = x[2 * i + 1] = f(i) * 32767; return x; };
  const hz = m => 440 * 2 ** ((m - 69) / 12) * 2 * Math.PI / TX, em = i => seq[Math.floor(i / TX / S)];
  h.poe(pcm(i => { const [f, ns] = em(i); let v = 0; for (const x of ns) v += .15 * Math.sin(hz(60 + (f + x) % 12) * i); return v; }), 0); b.poe(pcm(i => .4 * Math.sin(hz(36 + em(i)[0]) * i)), 0);
  const l = acordes(h.som, b.som); assert.deepEqual(l.filter(a => a[1] >= 0).map(([, f, t]) => [f, TIPOS[t][0]]), [[0, ''], [9, 'm'], [5, ''], [7, ''], [0, '']]); assert.deepEqual(tomDe(l, S * seq.length), [0, 0]);
});

test('a música pronta vira um zip e abre de volta, inteira', async () => {
  const { fazZip, abreZip } = await import('../public/zip.js'), x = new Uint8Array(70000).map((_, i) => i * 7), z = fazZip([['ensaio.json', new TextEncoder().encode('{"a":"ção"}')], ['Guitarra e violão.mp3', x]]);
  const l = await abreZip(z); assert.deepEqual(Object.keys(l), ['ensaio.json', 'Guitarra e violão.mp3']); assert.equal(new TextDecoder().decode(await l['ensaio.json']()), '{"a":"ção"}'); assert.deepEqual(new Uint8Array(await l['Guitarra e violão.mp3']()), x);
  assert.equal(await abreZip(z.slice(0, 30000)), null);
});
