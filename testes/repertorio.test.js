import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leLista, leLinha, idVideo } from '../public/lista.js';
import { lePortal, enderecoPortal } from '../api/_portal.js';
import { lerCifra, tomDaCifra } from '../public/cifrada.js';

test('a lista colada vira repertório com nome, tom, cantor e vídeo', () => {
  const r = leLista(`*Repertório de Domingo*\n\n1. Bondade de Deus - Isaías Saad (G)\nhttps://youtu.be/abcdefghijk?si=xyz\n2) Ousado Amor - Tom: F#m\nOferta:\n🎵 GRANDE É O SENHOR | Adhemar de Campos\nhttps://www.youtube.com/watch?v=ABCDEFGHI_-&t=3\n10 mil razões`.split('\n'));
  assert.equal(r.nome, 'Repertório de Domingo'); assert.deepEqual(r.musicas, [
    { titulo: 'Bondade de Deus', artista: 'Isaías Saad', tom: 'G', video: 'abcdefghijk' }, { titulo: 'Ousado Amor', artista: '', tom: 'F#m', video: '' },
    { titulo: 'GRANDE É O SENHOR', artista: 'Adhemar de Campos', tom: '', video: 'ABCDEFGHI_-' }, { titulo: '10 mil razões', artista: '', tom: '', video: '' }]);
  assert.equal(leLinha('A Casa é Sua - Casa Worship - A').tom, 'A'); assert.equal(leLinha('Tom de amor').titulo, 'Tom de amor'); assert.equal(idVideo('https://exemplo.com/abcdefghijk'), '');
});
test('do portal saem as músicas com os atributos, e nenhum nome de pessoa', async () => {
  const caixas = { repertorios: { r1: { id: 'r1', nome: 'Culto', data: '2026-12-27', vocal: ['maria'], por: 'maria', blocos: [{ nome: 'Principal', itens: [{ m: 'a', tom: 'F', quem: 'maria' }, { m: 'video-da-oferta' }] }] }, r2: { id: 'r2', apagada: 1, blocos: [] } }, musicas: { a: { titulo: 'Canção', artista: 'X', tom: 'E', bpm: '72', cifra: 'E  B', video: 'https://youtu.be/abcdefghijk', dono: 'maria' } }, letras: { a: { texto: 'letra', editores: [{ p: 'maria' }] } }, pessoas: { maria: { nome: 'Maria' } } };
  const antes = globalThis.fetch; globalThis.fetch = async () => Response.json({ caixas });
  try {
    assert.deepEqual((await lePortal('https://p.dev')).repertorios, [{ id: 'r1', nome: 'Culto', data: '2026-12-27', quantas: 1 }]); const x = await lePortal('https://p.dev', 'r1'); assert.ok(!/maria/i.test(JSON.stringify(x)));
    assert.deepEqual(x.repertorio.musicas, [{ titulo: 'Canção', artista: 'X', tom: 'F', bpm: '72', video: 'https://youtu.be/abcdefghijk', cifra: 'E  B', letra: 'letra' }]); assert.equal((await lePortal('https://p.dev', 'nada')).repertorio, null);
  } finally { globalThis.fetch = antes; }
  assert.equal(enderecoPortal('meu.pages.dev/x?y'), 'https://meu.pages.dev'); for (const s of ['http://a.dev', 'localhost', '127.0.0.1', '[::1]', 'https://a.dev:8080', 'x.internal']) assert.equal(enderecoPortal(s), '', s);
});
test('a cifra do portal muda de tom', () => { const c = '[Intro] E  B4\n\nE       B4\nDeus amou o mundo'; assert.equal(tomDaCifra(c), 'E'); assert.ok(JSON.stringify(lerCifra(c, 'E', 'F')).includes('C4')); });
