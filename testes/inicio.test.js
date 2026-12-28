import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COLUNAS, abreDesenho, codifica, exemplo, miniatura, pedacos, trilhas, vale } from '../public/inicio.js';
test('o desenho das trilhas vai e volta em um texto curto', () => {
  const f = Array.from({ length: 6 }, (_, i) => new Float32Array(COLUNAS).fill(i === 5 ? 0 : .1 * (i + 1))), d = codifica(f); assert.ok(vale(d)); assert.equal(d.length, 720);
  const v = abreDesenho(d); assert.equal(v[4][0], 1); assert.equal(v[5][0], 0); assert.ok(Math.abs(v[0][7] ** 2 - .2) < .03); assert.ok(vale(codifica(f.map(() => new Float32Array(COLUNAS))))); assert.ok(vale(exemplo()));
});
test('desenho estragado não vale', () => { for (const x of [undefined, '', '<b>', 'a'.repeat(719), '"'.repeat(720)]) assert.ok(!vale(x)); });
test('os pedaços juntam silêncio curto, e trilha muda não tem pedaço', () => { const f = Array(COLUNAS).fill(0); f.fill(1, 10, 20); f.fill(1, 21, 30); f.fill(1, 60, 70); assert.deepEqual(pedacos(f), [[10, 30], [60, 70]]); assert.deepEqual(pedacos(Array(COLUNAS).fill(0)), []); });
test('sem desenho, as seis trilhas aparecem do mesmo jeito', () => { assert.equal(trilhas('').match(/<div/g).length, 6); assert.equal(miniatura('').match(/<g /g).length, 6); });

test('o estilo da abertura não pega nos botões "abre" da lista, do ganho e do player', () => {
  const css = readFileSync(new URL('../public/estilo.css', import.meta.url), 'utf8'), html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /(^|[},]|\[data-tema=escuro\] )\s*\.abre\b/m); assert.match(css, /\.telaAbre\{position:fixed/); assert.match(html, /id="abre" class="telaAbre"/);
});
