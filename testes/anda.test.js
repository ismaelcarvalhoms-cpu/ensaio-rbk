// A cifra que anda junto com a música: em que linha a leitura está em cada segundo
import test from 'node:test'; import assert from 'node:assert/strict';
import { caminho, onde, quando, marcaAqui, casa, escolheTempos, gravacoes } from '../public/anda.js';
const perto = (a, b, e = .02) => assert.ok(Math.abs(a - b) < e, `${a} não é ${b}`);
test('sem os tempos da letra, as linhas dividem a música por igual, pulando nomes de partes e linhas vazias', () => {
  const c = caminho(['', 'a', 'b', '', 'c'], 100); perto(onde(c, 0), 1); perto(onde(c, 25), 2); perto(onde(c, 50), 4); perto(onde(c, 100), 5); perto(onde(c, 500), 5); assert.equal(caminho(['', ''], 100), null);
  for (const t of [0, 10, 37, 80]) perto(quando(c, onde(c, t)), t); // o caminho de volta
});
test('com os tempos, segue cada linha; a regulagem acelera desde o começo', () => {
  const c = caminho(Array(6).fill('x'), 60, [[10, 0], [20, 2], [50, 4]]); perto(onde(c, 15), 1); perto(onde(c, 35), 3); perto(onde(c, 60), 5); perto(onde(c, 20, [], 1.5), onde(c, 30)); perto(onde(c, 40, [], .5), onde(c, 20));
});
test('o acerto da pessoa vale naquele ponto e dali em diante, também com a regulagem', () => {
  const c = caminho(Array(20).fill('x'), 210), m = marcaAqui([], 50, 7); perto(onde(c, 50, m), 7); perto(onde(c, 60, m), 8); perto(onde(c, 50, m, 1.3), 7); perto(onde(c, 60, m, 2), 9);
  const d = marcaAqui(m, 100, 15); perto(onde(c, 50, d), 7); perto(onde(c, 100, d), 15); assert.ok(onde(c, 75, d) > 9 && onde(c, 75, d) < 13);
  assert.deepEqual(marcaAqui(d, 52, 6), [[52, 6], [100, 15]]); assert.equal(marcaAqui(d, 80, 3).length, 3); // perto demais troca; longe, soma
});
const cifra = ['', 'Firme nas promessas do meu Salvador', 'Cantarei louvores ao meu Criador', '', 'Fico pelos séculos do seu amor', 'Firme nas promessas de Jesus', 'Linha que só existe aqui', 'Outra parte da canção', 'Mais um verso para cantar'];
const lrc = ['[00:10.00] Firme nas promessas do meu salvador', '[00:15.50] Cantarei louvores ao meu criador!', '[00:21.00] Fico pelos seculos do seu amor', '[00:26.00] Firme, nas promessas de Jesus', '[00:40.00]', '[00:44.00] Outra parte da canção', '[00:50.00] Mais um verso para cantar'].join('\n');
test('casa a letra com tempos e as linhas da tela, sem acento nem pontuação', () => {
  const { pontos, certo } = casa(cifra, lrc); assert.deepEqual(pontos, [[10, 1], [15.5, 2], [21, 4], [26, 5], [44, 7], [50, 8]]); assert.ok(certo > .8);
});
test('só usa a gravação que casa com a cifra e com a duração do vídeo', async () => {
  const x = (duration, syncedLyrics, id) => ({ id, duration, syncedLyrics }); assert.equal(escolheTempos(cifra, [x(60, lrc)], 200), null); assert.equal(escolheTempos(cifra, [x(60, '[00:01.00] nada a ver com isto')], 60), null); assert.equal(escolheTempos(cifra, [x(60, null)], 60), null);
  assert.equal(escolheTempos(cifra, [x(70, lrc.replaceAll('[00:1', '[00:0')), x(61, lrc)], 60)[0][0], 10);
  const pedidos = [], todas = await gravacoes({ titulo: 'Firme', artista: 'Harpa' }, async u => { pedidos.push(decodeURIComponent(u.split('q=')[1])); return Response.json([x(60, lrc, 1)]); }); assert.deepEqual(pedidos, ['Firme Harpa', 'Firme']); assert.equal(todas.length, 1);
});
test('uma parte que a música repete e a cifra escreve uma vez: marcar mais acima volta para lá, sem estragar o que veio antes', () => {
  const c = caminho(Array(20).fill('x'), 210), m = marcaAqui(marcaAqui([], 50, 5), 120, 3); perto(onde(c, 50, m), 5); perto(onde(c, 110, m), 11); perto(onde(c, 120, m), 3); perto(onde(c, 140, m), 5);
  const n = marcaAqui(m, 160, 9); perto(onde(c, 160, n), 9); perto(onde(c, 120, n), 3); perto(onde(c, 50, n), 5);
});
test('entre registros da mesma duração, vale o que concorda com outros e sai o que passa do fim da música', () => {
  const mais = s => lrc.replace(/\[00:(\d\d)/g, (_, x) => `[00:${String(+x + s).padStart(2, '0')}`), x = (id, syncedLyrics) => ({ id, duration: 58, syncedLyrics });
  assert.equal(escolheTempos(cifra, [x(1, mais(5)), x(2, lrc), x(3, lrc)], 58)[0][0], 10); assert.equal(escolheTempos(cifra, [x(1, mais(9))], 50), null);
});
