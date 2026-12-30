import { test } from 'node:test';
import assert from 'node:assert/strict';
import { linhasDaFicha, cantada, meiosAteOSom, temposDaFicha, rotaDaFicha, andaTom } from '../public/fichacifra.js';
const cifra = '[Tom G]\n[Verso]\nG       D\nQuão grande é o meu Deus\nEm    C\nCantarei e todos verão\nG     D\nQuão grande é o Senhor\nC\nSó Ele é digno';
test('a cifra do portal vira linhas, no tom pedido, com a letra inteira', () => {
  const l = linhasDaFicha({ cifra }, 2); assert.deepEqual(l.map(x => x.k), ['parte', 'par', 'par', 'par', 'par']); assert.equal(cantada(l[1]), 'Quão grande é o meu Deus'); assert.deepEqual(l[2].p.flat().map(s => s[0]).filter(Boolean), ['F#m', 'D']); assert.equal(andaTom('Em', -1), 'Ebm');
  assert.deepEqual(linhasDaFicha({ letra: '[Refrão]\nAleluia\n' }).map(x => x.k), ['parte', 'letra', 'vazio']);
});
test('o tom do som sai dos acordes ouvidos: a gravação em Lá sobe a cifra de Sol em 2', () => {
  assert.equal(meiosAteOSom(cifra, [[0, 9, 0], [4, 4, 0], [8, 6, 1], [12, 2, 0], [16, 9, 0]], 20), 2); assert.equal(meiosAteOSom(cifra, [], 20), 0); assert.equal(meiosAteOSom(cifra, [[0, 4, 0], [4, 11, 0], [8, 1, 1], [12, 9, 0]], 16), -3);
});
test('os tempos saem da letra ouvida; sem ela, as linhas dividem a música e não acendem', () => {
  const ouvida = ['Quão grande é o meu Deus', 'Cantarei e todos verão', 'Quão grande é o Senhor', 'Só Ele é digno'].map((l, i) => l.split(' ').map((p, k) => [5 + i * 6 + k * .5, p])), t = temposDaFicha({ cifra }, { ouvida, dura: 40 }); assert.deepEqual(t.map(p => p[1]), [1, 2, 3, 4]); assert.ok(Math.abs(t[1][0] - 11) < .6);
  assert.equal(rotaDaFicha(linhasDaFicha({ cifra }), 40, t).certa, true); assert.deepEqual(temposDaFicha({ cifra }, { dura: 40, achados: [] }), []); assert.equal(rotaDaFicha(linhasDaFicha({ cifra }), 40, []).certa, false);
});
