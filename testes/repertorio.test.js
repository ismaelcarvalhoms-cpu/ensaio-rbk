import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leLista, leLinha, idVideo, linkVideo } from '../public/lista.js';
import { achaMusica, lePortal, enderecoPortal, assinaPortal } from '../api/_portal.js';
import { lerCifra, tomDaCifra } from '../public/cifrada.js';
import { junta, tirou } from '../public/ligado.js';
import { folhaDoTexto, espelha, soLetra, desliza } from '../public/folhatexto.js';
import { limitador } from '../public/limite.js';
import { grade, marcaUm, reta } from '../public/ritmo.js';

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
    assert.deepEqual(x.repertorio.musicas, [{ id: 'a', titulo: 'Canção', artista: 'X', tom: 'F', bpm: '72', video: 'https://youtu.be/abcdefghijk', cifra: 'E  B', letra: 'letra' }]); assert.equal((await lePortal('https://p.dev', 'nada')).repertorio, null);
  } finally { globalThis.fetch = antes; }
  assert.equal(enderecoPortal('meu.pages.dev/x?y'), 'https://meu.pages.dev'); for (const s of ['http://a.dev', 'localhost', '127.0.0.1', '[::1]', 'https://a.dev:8080', 'x.internal']) assert.equal(enderecoPortal(s), '', s);
});
test('Abrir no YouTube leva o segundo em que a música está', () => { assert.equal(linkVideo('abcdefghijk', 83.7), 'https://youtu.be/abcdefghijk?t=83'); assert.equal(linkVideo('abcdefghijk', .4), 'https://youtu.be/abcdefghijk'); assert.equal(linkVideo('', 9), ''); });
test('a cifra do portal muda de tom', () => { const c = '[Intro] E  B4\n\nE       B4\nDeus amou o mundo'; assert.equal(tomDaCifra(c), 'E'); assert.ok(JSON.stringify(lerCifra(c, 'E', 'F')).includes('C4')); });

test('o repertório ligado segue o portal, e o acerto daqui vale até o portal mudar o mesmo item', () => {
  const m = (id, x = {}) => ({ id, titulo: id, artista: '', tom: 'E', bpm: '100', video: 'v', cifra: 'E', letra: '', ...x }), P = (...l) => ({ nome: 'Culto', data: '2026-12-27', musicas: l });
  const r = { nome: 'Culto', data: '2026-12-27', portal: 'r1', musicas: [{ titulo: 'a', tom: 'E', bpm: '100', video: 'v', laco: { a: 1, b: 3 } }] }, a = r.musicas[0]; // guardado pela versão antiga, sem ligação
  assert.deepEqual(junta(r, P(m('a'), m('b'))), []); assert.equal(r.musicas[0], a); assert.equal(a.laco.b, 3); assert.equal(r.musicas.length, 2);
  a.sobe = 2; a.bpm = '98'; r.musicas[1].video = 'meu'; assert.deepEqual(junta(r, P(m('a'), m('b'))), []); assert.equal(a.bpm, '98'); assert.equal(a.sobe, 2); assert.equal(r.musicas[1].video, 'meu');
  assert.deepEqual(junta(r, P(m('b'), m('a', { tom: 'D' }), m('c'))), ['a: tom D', 'entrou c']); assert.equal(r.musicas[1], a); assert.equal(a.tom, 'D'); assert.equal(a.sobe, undefined); assert.equal(a.bpm, '98');
  junta(r, P(m('b'), m('a', { tom: 'D', bpm: '104', cifra: 'D' }), m('c'))); assert.equal(a.bpm, '104'); assert.equal(a.cifra, 'D');
  r.fora = tirou(r, r.musicas.slice(0, 2)); r.musicas = [...r.musicas.slice(0, 2), { titulo: 'minha' }]; assert.deepEqual(r.fora, ['c#1']); junta(r, P(m('b'), m('a', { tom: 'D', bpm: '104' }), m('c'))); assert.deepEqual(r.musicas.map(x => x.titulo), ['b', 'a', 'minha']);
  assert.deepEqual(junta(r, P(m('b'))), ['saiu a']); assert.deepEqual(r.musicas.map(x => x.titulo), ['b', 'minha']); assert.equal(r.fora, undefined);
});
test('o metrônomo conta a partir do 1 marcado e se acerta em cada marca', () => {
  const t = l => l.map(x => +x[0].toFixed(3)); assert.deepEqual(grade([1], 120)(0, 3), [[0, false], [.5, false], [1, true], [1.5, false], [2, false], [2.5, false]]); assert.deepEqual(grade([1], 120, 3)(1, 3.1).map(x => x[1]), [true, false, false, true, false]);
  const real = 60 / 154.3, l = grade([2, 2 + real * 600], 154); assert.ok(Math.abs(l(2 + real * 700 - .01, 2 + real * 700 + .01)[0][0] - (2 + real * 700)) < 1e-6); // duas marcas distantes medem o andamento de verdade
  const perto = grade([2, 2.03 + 16 * .5], 120); assert.deepEqual(t(perto(20, 20.6)), [20.03, 20.53]); assert.deepEqual(marcaUm([2, 40], 41, 120), [2, 41]); const tudo = grade([2, 10.03, 60.1], 120)(-1, 80).map(x => x[0]); assert.ok(tudo.every((x, i) => !i || (x - tudo[i - 1] > .3 && x - tudo[i - 1] < .8)));
});
test('o relógio do vídeo aos saltos vira uma reta, e a busca recomeça a contagem', () => {
  const r = reta(); let re = 0; for (let i = 0; i < 100; i++) { const T = i * .04; if (r.poe(Math.floor((T + 5) * 4) / 4 - T) && i > 30) re++; } assert.ok(Math.abs(r.ref() - 5) < .13, r.ref()); assert.equal(re, 0);
  for (let i = 100; i < 120; i++) r.poe(60); assert.equal(r.ref(), 60);
});

test('o portal trocou a cifra ou o vídeo: os acertos da rolagem daquela música saem', () => {
  const base = { id: 'a', titulo: 'A', tom: 'C', video: 'v1', cifra: 'C\nlinha', letra: 'linha' }, novo = (x = {}) => ({ nome: 'R', data: '', musicas: [{ ...base, ...x }] }), rep = { musicas: [] }; junta(rep, novo()); const poe = () => Object.assign(rep.musicas[0], { marcas: { c: [[1, 1]] }, tempos: { c: [] }, anda: 1.2 });
  poe(); junta(rep, novo({ tom: 'D' })); assert.ok(rep.musicas[0].marcas); junta(rep, novo({ tom: 'D', cifra: 'D\noutra' })); assert.equal(rep.musicas[0].marcas, undefined); assert.equal(rep.musicas[0].anda, 1.2); poe(); junta(rep, novo({ tom: 'D', cifra: 'D\noutra', video: 'v2' })); assert.equal(rep.musicas[0].tempos, undefined);
});

test('a busca no portal vai assinada, e o segredo não sai do servidor', async () => {
  const seg = 'ab'.repeat(32), chave = `0123456789ab.${seg}`, a = assinaPortal(chave, '1700000000'); assert.deepEqual(a, assinaPortal(chave, '1700000000')); assert.notEqual(a['X-Agape-Assinatura'], assinaPortal(chave, '1700000001')['X-Agape-Assinatura']);
  assert.match(a['X-Agape-Assinatura'], /^[a-f0-9]{64}$/); assert.ok(!JSON.stringify(a).includes(seg)); for (const x of ['', 'abc', `0123456789ab.${seg}0`, `0123456789AB.${seg}`, seg]) assert.deepEqual(assinaPortal(x), {}, x);
  const f = globalThis.fetch, v = process.env.PORTAL_CHAVE; let h; delete process.env.PORTAL_CHAVE; assert.deepEqual(assinaPortal(), {});
  try { process.env.PORTAL_CHAVE = chave; globalThis.fetch = async (u, o) => { h = o.headers; return Response.json({ erro: 'x' }, { status: 423 }); }; await assert.rejects(lePortal('https://p.dev'), e => e.fechado === true); assert.equal(h['X-Agape-App'], '0123456789ab'); assert.ok(!JSON.stringify(h).includes(seg)); }
  finally { globalThis.fetch = f; if (v === undefined) delete process.env.PORTAL_CHAVE; else process.env.PORTAL_CHAVE = v; }
});
test('sincar: das batidas saem o BPM e o tempo 1, mesmo com a mão um pouco fora', async () => {
  const { mede } = await import('../public/ritmo.js'), erro = [.02, -.015, .01, -.02, .015, 0, -.01, .02], bate = (bpm, n, de = 5) => Array.from({ length: n }, (_, i) => de + i * 60 / bpm + erro[i % 8]);
  const a = mede(bate(86.4, 8), 0, 86); assert.equal(a.bpm, 86); assert.ok(Math.abs(a.um - 5) < .03); assert.equal(mede(bate(43, 6), 0, 86).bpm, 43); assert.equal(mede(bate(172, 9), 0, 86).bpm, 172); // perto do que a música já tem, da metade ou do dobro, vale ele
  assert.equal(mede(bate(120.4, 9), 0, 86).bpm, 120); assert.equal(mede(bate(120, 3), 0, 0), null); assert.equal(mede([0, .5, 1.3, 1.6, 2.5], 0, 0), null); // poucas, ou soltas
  const falta = bate(100, 9); falta.splice(4, 1); assert.equal(mede(falta, 0, 0).bpm, 100); // pulou uma
  const o = Array.from({ length: 30 }, (_, i) => 60 + i * 60 / 85.6), m = mede(o, 12, 86, .0025); assert.equal(m.bpm, 85.6); assert.ok(Math.abs(m.um - o[12]) < .02); assert.equal(mede(o.map((x, i) => 60 + i * 60 / 86.05), 0, 0, .0025).bpm, 86); // ouvindo, a medida é mais fina
});

/* A edição da letra e da cifra juntas */
const CIFRA = '[Tom G]\n[Intro] G  D/F#\n\n[Verso]\nG        D/F#      Em7\nCaminho cedo pela estrada fria\n      C          G\nLevo no bolso uma canção';
const folhaDe = (texto, para) => { const x = { texto }; x.f = folhaDoTexto({ texto: () => x.texto, tons: () => ({ de: tomDaCifra(x.texto), para: para || tomDaCifra(x.texto) }), guarda: t => { x.texto = t; }, estado: () => x.texto, volta: t => { x.texto = t; }, trocou: (a, b) => { x.trocou = [a, b]; } }); return x; };
test('editar a cifra: só a linha mexida muda, e o acorde entra no tom em que o texto foi escrito', () => {
  const x = folhaDe(CIFRA, 'A'), { f } = x; assert.deepEqual(f.acordes().map(a => a.nome), ['A', 'E/G#', 'A', 'E/G#', 'F#m7', 'D', 'A']);
  const linha = f.cifra().find(l => l.palavras?.[0].p === 'Levo'), id = f.poe({ alvo: linha.palavras[2].alvo }, 'E'); assert.equal(f.nome(id), 'E'); assert.deepEqual(x.texto.split('\n').slice(0, 6), CIFRA.split('\n').slice(0, 6));
  assert.deepEqual(folhaDe(x.texto).f.cifra().find(l => l.palavras?.[0].p === 'Levo').palavras.map(p => p.ac.map(a => a.nome).join()), ['', 'C', 'D', '', 'G']); f.volta(CIFRA); assert.equal(x.texto, CIFRA); assert.equal(f.valida('xis'), null);
});
test('editar a letra: os acordes seguem as palavras, ao trocar, dividir e juntar', () => {
  const x = folhaDe(CIFRA), { f } = x, i = f.frases().find(l => l.texto?.startsWith('Caminho')).i, onde = () => folhaDe(x.texto).f.cifra().flatMap(l => l.palavras || []).filter(p => p.ac.length).map(p => `${p.ac.map(a => a.nome)}:${p.p}`).slice(0, 3);
  f.troca(i, 'O caminho cedo pela estrada fria'); assert.deepEqual(onde(), ['G:caminho', 'D/F#:cedo', 'Em7:estrada']); assert.deepEqual(x.trocou, ['Caminho cedo pela estrada fria', 'O caminho cedo pela estrada fria']);
  assert.equal(f.troca(i, 'O caminho cedo\npela estrada fria'), 2); assert.deepEqual(onde(), ['G:caminho', 'D/F#:cedo', 'Em7:estrada']); f.junta(i, i + 1); assert.equal(f.texto(i), 'O caminho cedo pela estrada fria'); assert.equal(f.acordes().length, 7);
});
test('a mudança vai para o texto só da letra, e as marcas da rolagem andam com as linhas', () => {
  assert.equal(soLetra(CIFRA), 'Caminho cedo pela estrada fria\nLevo no bolso uma canção'); assert.equal(espelha('Levo no bolso\noutra\nlevo no bolso', 'Levo no bolso', 'Levo na mão'), 'Levo na mão\noutra\nLevo na mão');
  assert.deepEqual(desliza(['a', 'b', 'c'], ['a', 'x', 'y', 'b', 'c'])([[1, 0], [5, 1], [9, 2]]), [[1, 0], [5, 3], [9, 4]]); assert.deepEqual(desliza(['a', 'b'], ['a', 'z'])([[1, 1]]), [[1, 1]]);
});
test('o portal trocou a cifra de uma música editada aqui: a edição e os acertos ficam', () => {
  const p = c => ({ nome: 'R', data: '', musicas: [{ id: 'a', titulo: 'A', cifra: c, letra: 'l' }] }), r = { nome: '', data: '', musicas: [] }; junta(r, p('G\num')); r.musicas = r.musicas.map(m => ({ ...m, minhaCifra: 'D\num', marcas: { c: [[1, 0]] } }));
  const avisos = junta(r, p('A\num')); assert.match(avisos.join(), /sua edição/); assert.equal(r.musicas[0].minhaCifra, 'D\num'); assert.equal(r.musicas[0].cifra, 'A\num'); assert.ok(r.musicas[0].marcas);
});
test('o limitador do ganho não deixa passar do máximo e não mexe no que está abaixo dele', () => {
  const T = 44100, seno = g => Float32Array.from({ length: 128 * 400 }, (_, i) => g * Math.sin(2 * Math.PI * 220 * i / T)), roda = x => { const l = limitador(T); for (let i = 0; i < x.length; i += 128) l([x.subarray(i, i + 128)]); return x; }, n = Math.round(T * .005);
  const alto = roda(seno(3.5)); assert.ok(alto.every(v => Math.abs(v) <= .971)); const era = seno(.9), baixo = roda(seno(.9)); for (let i = n; i < era.length; i += 97) assert.ok(Math.abs(baixo[i] - era[i - n]) < 1e-5);
});
test('a música do portal sem cadastro ou sem nome é procurada, e o que falta é dito', () => {
  const c = { musicas: { a: { titulo: 'Canção' }, b: { apagada: 1 }, c: { artista: 'X' }, n1: { titulo: 'Louve', cifra: 'G  D' }, z: { titulo: 'Outra', apagada: 1 }, d1: { titulo: 'Dupla' }, d2: { titulo: 'dupla', cifra: 'C  F  G' } }, avulsas: { q9: { titulo: 'Avulsa', cifra: 'E' } }, pessoas: { p1: { nome: 'Maria' } }, repertorios: {} }, x = (m, nome, i) => { const r = achaMusica(c, { m, ...i }, nome); return [r.k, r.titulo, r.falta]; };
  assert.deepEqual(x('a'), ['a', 'Canção', undefined]); assert.deepEqual(x('b'), ['b', '', 'apagada']); assert.deepEqual(x('c9x2'), ['c9x2', '', 'cadastro']); assert.deepEqual(x('q9'), ['q9', 'Avulsa', undefined]); assert.deepEqual(x('p1'), ['p1', '', 'cadastro']);
  assert.deepEqual(x('b', 'LOUVE!'), ['n1', 'Louve', 'outra']); assert.deepEqual(x('louve-2'), ['n1', 'Louve', 'outra']); assert.deepEqual(x('c9x2', 'dupla'), ['d2', 'dupla', 'outra']); assert.deepEqual(x('c9x2', 'Outra'), ['c9x2', 'Outra', 'cadastro']); assert.deepEqual(x('c9x2', '', { titulo: 'Do item' }), ['c9x2', 'Do item', undefined]);
  // o cadastro dentro do item, dentro do repertório ou em uma lista
  assert.equal(achaMusica(c, { m: 'x1', musica: { titulo: 'Louve', artista: 'Lu Alone', video: 'v' } }).m.artista, 'Lu Alone'); assert.equal(achaMusica(c, { m: 'x1', titulo: 'Louve', artista: 'Lu Alone' }).m.artista, 'Lu Alone');
  for (const caixas of [{ repertorios: { r: { blocos: [], novas: { x1: { titulo: 'Louve' } } } } }, { sugestoes: [{ id: 'x1', titulo: 'Louve' }] }, { a: { b: { c: [{ m: 'x1', titulo: 'Louve' }] } } }]) assert.equal(achaMusica({ musicas: {}, ...caixas }, { m: 'x1' }).titulo, 'Louve');
  assert.match(achaMusica(c, { m: 'zz1', tom: 'D' }).pista, /item: m, tom\. cadastro: não veio\. caixas: musicas/);
});
