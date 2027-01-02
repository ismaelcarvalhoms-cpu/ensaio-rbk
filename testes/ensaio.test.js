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

/* Letra: textos inventados para o teste */
const VERSOS = 'Caminho cedo pela estrada fria\nLevo no bolso uma canção antiga\nVejo a janela que ninguém abria\nGuardo o silêncio dessa casa amiga', OUTRA = 'Barco pequeno na maré vazia\nVolta trazendo sal e ventania\nRede rasgada esconde tanto peixe\nPede que a lua nunca mais me deixe';
const canta = (texto, ini = 5, erra = () => false) => texto.split(/\s+/).map((p, i) => [ini + i * .5, ini + i * .5 + .4, erra(i) ? 'xiz' : p]);
const versao = (texto, artista, dura = 200) => ({ texto, titulo: 'Teste', artista, dura });

test('a letra: fica a versão mais parecida com o que foi ouvido, e duas iguais confirmam', async () => {
  const { escolhe, naInternet } = await import('../public/letra.js'), ouvidas = canta(`${VERSOS}\n${VERSOS}`, 5, i => i % 5 === 3);
  const r = escolhe(ouvidas, [versao(OUTRA, 'A'), versao(VERSOS, 'B'), versao(VERSOS, 'C', 230)]); assert.equal(r.votos, 2); assert.equal(r.linhas.length, 8); assert.equal(r.linhas[4].map(p => p[1]).join(' '), VERSOS.split('\n')[0]); assert.ok(Math.abs(r.linhas[4][0][0] - ouvidas[ouvidas.length / 2][0]) < .3);
  assert.equal(escolhe(ouvidas, [versao(VERSOS, 'B')]).votos, 1); assert.equal(escolhe(ouvidas, [versao(OUTRA, 'A')]), null);
  const trocada = VERSOS.replace('antiga', 'bonita'), m = escolhe(canta(VERSOS, 5, i => VERSOS.split(/\s+/)[i] === 'antiga'), [versao(trocada, 'A'), versao(VERSOS, 'B'), versao(VERSOS, 'C'), versao(VERSOS, 'D')]); assert.match(m.linhas[1].map(p => p[1]).join(' '), /antiga/); // a maioria vence
  const pedidos = [], achou = await naInternet('01 - Teste (Ao Vivo).mp3', ouvidas, async u => { pedidos.push(u); return { ok: true, json: async () => ['B', 'C'].map((a, id) => ({ id, plainLyrics: VERSOS, trackName: 'Teste', artistName: a, duration: 200 + id * 20 })) }; }); assert.equal(achou.votos, 2); assert.equal(pedidos.length, 1);
  await assert.rejects(naInternet('Teste', ouvidas, async () => { throw new Error('sem rede'); }));
});

test('a letra: corrigir guarda as horas, e cada acorde cai na sua palavra', async () => {
  const { corrige, comCifra, leAcorde, soOuvida } = await import('../public/letra.js'), l = soOuvida(canta('Caminho cedo pela estrada fria', 10)); assert.equal(l.length, 1);
  const n = corrige('Caminho tarde pela estrada\nfria e longa', l); assert.deepEqual(n[0].map(p => p[0]), [10, 10.5, 11, 11.5]); assert.equal(n[1][0][0], 12); assert.ok(n[1][2][0] > n[1][1][0]);
  const c = comCifra(l, [[2, 0, 0, -1], [10.05, 9, 1, -1], [11.4, 5, 0, -1], [30, 7, 0, -1]]); assert.deepEqual(c.map(v => v.palavras ? v.palavras.map(p => p.ac) : v.ac), [[0], [[1], [], [], [2], []], [3]]);
  assert.deepEqual(leAcorde('F#m7/C#'), [6, 'm7', 1]); assert.deepEqual(leAcorde('Bb'), [10, '', -1]); assert.equal(leAcorde('H'), null);
});

test('a edição na folha: mexer em uma frase não muda a hora das outras', async () => {
  const { trocaFrase, emTexto } = await import('../public/letra.js'), l = VERSOS.split('\n').map((v, i) => canta(v, 10 + i * 10).map(([t, , p]) => [t, p]));
  let r = trocaFrase(l, 1, 'Levo na bolsa uma canção antiga'); assert.equal(r.n, 1); assert.deepEqual(r.linhas[1].map(p => p[0]), l[1].map(p => p[0])); assert.equal(r.linhas[0], l[0]); assert.equal(r.linhas[2], l[2]);
  r = trocaFrase(l, 1, 'Levo no bolso\numa canção antiga'); assert.equal(r.n, 2); assert.equal(r.linhas.length, 5); assert.equal(r.linhas[2][0][0], l[1][3][0]);
  r = trocaFrase(l, 3, 'Guardo o silêncio dessa casa amiga hoje', false, 60); assert.ok(r.linhas[3].at(-1)[0] > l[3].at(-1)[0]); // a última frase cresce para a frente
  r = trocaFrase(l, 1, 'Outra coisa'); assert.ok(Math.abs(r.linhas[1][0][0] - l[1][0][0]) < .3); r = trocaFrase(l, 1, ' '); assert.equal(r.n, 0); assert.equal(r.linhas.length, 3);
  r = trocaFrase(l, 1, 'Frase que faltou', true); assert.equal(r.linhas.length, 5); assert.equal(emTexto(r.linhas[1]), 'Frase que faltou'); const h = r.linhas.flat().map(p => p[0]); assert.deepEqual(h, [...h].sort((a, b) => a - b));
});

test('a edição da cifra: o acorde cai na palavra tocada, anda para a do lado e sai', async () => {
  const { comCifra, insere, horaNaPalavra, horaDepois, moveAcorde, tiraAcorde, leAcorde } = await import('../public/letra.js'), l = VERSOS.split('\n').map((v, i) => canta(v, 10 + i * 10).map(([t, , p]) => [t, p])), onde = (ac, i) => comCifra(l, ac).flatMap(x => x.palavras || []).findIndex(p => p.ac.includes(i));
  const N = l.flat().length; for (let w = 0; w < N; w++) { const t = horaNaPalavra(l, [[0, -1, '', -1]], w), r = insere([[0, -1, '', -1]], t, [7, '', -1]); assert.equal(onde(r.acordes, r.i), w); }
  let r = insere([[0, 0, '', -1]], horaNaPalavra(l, [], 0), [7, 'm', -1]); for (let w = 1; w < N; w++) { r = moveAcorde(l, r.acordes, r.i, 1); assert.equal(onde(r.acordes, r.i), w); assert.deepEqual(r.acordes[r.i].slice(1), [7, 'm', -1]); } assert.equal(moveAcorde(l, r.acordes, r.i, 1), null); r = moveAcorde(l, r.acordes, r.i, -1); assert.equal(onde(r.acordes, r.i), N - 2);
  const t = horaDepois(l, r.acordes, r.i); assert.ok(t > r.acordes[r.i][0]); const d = insere(r.acordes, t, [2, '', -1]); assert.equal(onde(d.acordes, d.i), N - 2);
  assert.equal(tiraAcorde(d.acordes, d.i).length, 2); assert.equal(tiraAcorde(d.acordes, 0)[0][1], -1); assert.deepEqual(leAcorde('E4(7/9)/B'), [4, '4(7/9)', 11]);
});

test('arrastar o acorde: cai onde soltou, antes ou depois do que já estava lá', async () => {
  const { comCifra, levaAcorde } = await import('../public/letra.js'), l = VERSOS.split('\n').map((v, i) => canta(v, 10 + i * 10).map(([t, , p]) => [t, p])), onde = (ac, i) => comCifra(l, ac).flatMap(x => x.palavras || []).findIndex(p => p.ac.includes(i)), ac = [[0, 0, '', -1], [2, 9, 'm', -1], [10, 7, '', -1], [20, 2, '', -1]], N = l.flat().length;
  for (let w = 0; w < N; w++) for (const i of [1, 2, 3]) { const junto = ac.findIndex((_, k) => onde(ac, k) === w), r = levaAcorde(l, ac, i, w, junto === i ? -1 : junto); if (w === onde(ac, i)) { assert.equal(r, null); continue; } assert.equal(onde(r.acordes, r.i), w); assert.deepEqual(r.acordes[r.i].slice(1), ac[i].slice(1)); assert.equal(r.acordes.length, 4); assert.ok(r.acordes.every((a, k) => !k || a[0] > r.acordes[k - 1][0])); }
  const w = onde(ac, 2), antes = levaAcorde(l, ac, 3, w, 2, -1), depois = levaAcorde(l, ac, 3, w, 2, 1); assert.deepEqual([antes.i, depois.i], [2, 3]); assert.equal(onde(depois.acordes, 3), w); assert.equal(onde(antes.acordes, 2), w);
  let r = levaAcorde(l, ac, 3, -1, 1, 1); assert.equal(r.i, 2); assert.equal(onde(r.acordes, 2), -1); r = levaAcorde(l, ac, 1, -1, 0, 1); assert.equal(r, null); // na linha só de acordes
});

test('a cifra corrigida à mão vence a que o app achou no outro aparelho', async () => {
  const { junta } = await import('../public/junta.js'), b = { acordes: [[0, 0, 0, -1]] }, minha = { acordes: [[0, 7, '', -1]], minhaCifra: 1 }, app = { acordes: [[0, 2, 0, -1]] }, outra = { acordes: [[0, 4, '', -1]], minhaCifra: 1 };
  for (const vale of [true, false]) { assert.deepEqual(junta(b, minha, app, vale).fica.acordes, minha.acordes); assert.deepEqual(junta(b, app, minha, vale).fica.acordes, minha.acordes); }
  const r = junta(b, minha, outra, true); assert.deepEqual([r.fica.acordes, r.perdeu.acordes], [minha.acordes, outra.acordes]);
});

test('baixar mixado: volumes, tom, velocidade e metrônomo saem no lugar certo', async () => {
  const { mistura } = await import('../public/mix.js'), total = TX * 8, ids = ['voz', 'bateria', 'baixo'];
  const som = { voz: t => .2 * Math.sin(2 * Math.PI * 440 * t), bateria: t => .5 * Math.sin(2 * Math.PI * 180 * t) * Math.exp(-(t % 1) * 40), baixo: t => .3 * Math.sin(2 * Math.PI * 110 * t) };
  const ouve = async (id, de, n) => { const x = new Float32Array(2 * n); for (let i = 0; i < n; i++) { const t = (de + i) / TX; if (t >= 0 && t < 8) x[2 * i] = x[2 * i + 1] = som[id](t); } return x; };
  const faz = async o => { const l = []; await mistura({ total, so: null, limpeza: false, semitons: 0, vel: 1, cliques: [], ...o }, ouve, ids, s => l.push(s[0])); const x = new Float32Array(l.reduce((s, p) => s + p.length, 0)); let k = 0; for (const p of l) { x.set(p, k); k += p.length; } return x; };
  const forca = (x, f, a = TX * 2, n = TX * 3) => { let c = 0, s = 0; for (let i = 0; i < n; i++) { const w = 2 * Math.PI * f * i / TX; c += x[a + i] * Math.cos(w); s += x[a + i] * Math.sin(w); } return 2 * Math.hypot(c, s) / n; };
  const golpes = x => { const h = []; for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > .3 && (!h.length || i / TX - h.at(-1) > .3)) h.push(i / TX); return h; };
  const a = await faz({ faixas: { voz: .25, baixo: 1 } }); assert.equal(a.length, total); assert.ok(Math.abs(forca(a, 440) / forca(a, 110) - .05 / .3) < .01); assert.ok(Math.abs(Math.max(...a.slice(TX, 2 * TX)) - .92) < .02);
  const b = await faz({ faixas: { voz: 1 }, semitons: 2, vel: .8 }); assert.equal(b.length, total / .8); assert.ok(forca(b, 440 * 2 ** (2 / 12)) > .7); assert.ok(forca(b, 440) < .1);
  const c = golpes(await faz({ faixas: { bateria: 1 }, semitons: 3, vel: .8 })); assert.equal(c.length, 8); c.forEach((h, i) => assert.ok(Math.abs(h - i / .8) < .03, `golpe ${i} em ${h}`));
  const d = golpes(await faz({ faixas: { voz: .0001 }, vel: .5, cliques: [[1, 1], [2, 0], [3, 0]] })); assert.deepEqual(d.map(h => Math.round(h * 100) / 100), [2, 4, 6]);
});

test('o nome da música: limpa o arquivo, confere no catálogo e monta o padrão', async () => {
  const { leNome, noCatalogo, confereNome, etiquetas, primeiroNome, nomeDoArquivo } = await import('../public/nome.js'), so = t => { const r = leNome(t); return [r.nome, r.artista]; };
  assert.deepEqual(so('01 - Fulana Dias - Estrada Fria (Ao Vivo) [dQw4w9WgXcQ].mp3'), ['Estrada Fria', 'Fulana Dias']); assert.deepEqual(so('y2mate.com - FULANA DIAS - CASA DE BARRO.mp3'), ['Casa de Barro', 'Fulana Dias']); assert.deepEqual(so('Estrada Fria-aB3xY7_kQ1z'), ['Estrada Fria', '']); assert.deepEqual(so('07 Letra e Música'), ['Letra e Música', '']);
  for (const c of ['IMG_2034', 'videoplayback (3)', 'WhatsApp Audio 2026-12-20 at 10.22.33', 'RPReplay_Final1734', 'a3f9c2e1b7d84', 'Áudio', 'Track 01']) assert.equal(leNome(c).sem, true, c);
  const lista = [{ nome: 'Estrada', artista: 'Fria' }, { nome: 'Estrada Fria (Ao Vivo)', artista: 'Fulana Dias; Beltrano' }, { nome: 'Outra Coisa', artista: 'Fulana Dias' }]; assert.equal(confereNome(['Estrada Fria Fulana Dias'], lista).artista, 'Fulana Dias'); assert.equal(confereNome(['Estrada Fria'], lista), null);
  const r = await noCatalogo(['Estrada Fria', 'Fulana Dias'], async u => ({ ok: true, json: async () => u.includes('musicbrainz') ? { recordings: [{ title: 'Estrada Fria', 'artist-credit': [{ name: 'Fulana Dias' }] }] } : [] })); assert.deepEqual(r, { nome: 'Estrada Fria', artista: 'Fulana Dias' }); await assert.rejects(noCatalogo(['Estrada Fria', 'Fulana'], async () => { throw new Error('sem rede'); }));
  assert.deepEqual(await noCatalogo(['Fulana Dias Barro Seco'], async u => ({ ok: true, json: async () => u.includes('musicbrainz') ? {} : /Fulana%20Dias$/.test(u) ? ['A', 'B', 'C'].map(t => ({ trackName: t, artistName: 'Fulana Dias' })) : [] })), { nome: 'Barro Seco', artista: 'Fulana Dias' });
  const cx = (n, ...p) => { const b = Buffer.concat(p.map(x => Buffer.from(x))), h = Buffer.alloc(8); h.writeUInt32BE(b.length + 8); h.write(n, 4, 'latin1'); return Buffer.concat([h, b]); }, q = (id, t) => { const b = Buffer.concat([Buffer.from([1, 255, 254]), Buffer.from(t, 'utf16le')]), h = Buffer.alloc(10); h.write(id); h.writeUInt32BE(b.length, 4); return Buffer.concat([h, b]); };
  const quadros = Buffer.concat([q('TIT2', 'Canção Nova'), q('TPE1', 'Fulana Dias')]), id3 = Buffer.concat([Buffer.from([73, 68, 51, 3, 0, 0, 0, 0, quadros.length >> 7, quadros.length & 127]), quadros]); assert.deepEqual(await etiquetas(new Blob([id3, new Uint8Array(500)])), { nome: 'Canção Nova', artista: 'Fulana Dias' });
  const dado = t => cx('data', [0, 0, 0, 1, 0, 0, 0, 0], t), mp4 = Buffer.concat([cx('ftyp', 'M4A \0\0\0\0'), cx('moov', cx('udta', cx('meta', [0, 0, 0, 0], cx('ilst', cx('\xa9nam', dado('Canção Nova')), cx('\xa9ART', dado('Fulana Dias'))))))]); assert.deepEqual(await etiquetas(new Blob([mp4])), { nome: 'Canção Nova', artista: 'Fulana Dias' });
  assert.deepEqual([primeiroNome('xx', { nome: 'Canção Nova', artista: 'FulanaDiasVEVO' }).nome, primeiroNome('xx', { nome: 'Fulana Dias - Canção Nova (Clipe Oficial)', artista: 'Canal do Zé' }).artista], ['Canção Nova', 'Fulana Dias']);
  assert.equal(nomeDoArquivo({ nome: 'Canção: Nova', artista: 'Fulana Dias' }, 'Trilha Baixo'), 'Canção Nova - Fulana Dias - Trilha Baixo'); assert.equal(nomeDoArquivo({ nome: 'Sem nome', artista: '' }, 'Trilha Voz'), 'Sem nome - Trilha Voz');
});

test('enviar: o nome vai dentro do MP3 e o link leva ao app com o título certo', async () => {
  const { etiqueta, etiquetas, primeiroNome } = await import('../public/nome.js'), b = new Blob([etiqueta('Canção Nova', 'Fulana Dias', 'Baixo em destaque'), new Uint8Array(500)]), d = await etiquetas(b);
  assert.deepEqual(d, { nome: 'Canção Nova (Baixo em destaque)', artista: 'Fulana Dias' }); const r = primeiroNome('x', d); assert.deepEqual([r.nome, r.artista], ['Canção Nova', 'Fulana Dias']); assert.equal(etiqueta('', '', 'x').length, 0);
  const { GET, POST } = await import('../api/m.js'), antes = globalThis.fetch, posto = {}; let usado = 0;
  const manda = (x, h = {}) => POST(new Request('https://app.teste/api/m', { method: 'POST', headers: { host: 'app.teste', origin: 'https://app.teste', ...h }, body: JSON.stringify(x) }));
  assert.equal((await manda({ tamanho: 5 })).status, 503); process.env.BLOB_READ_WRITE_TOKEN = 'vercel_blob_rw_LojaTeste_segredo';
  globalThis.fetch = async (u, o = {}) => { u = new URL(u); if (o.method === 'PUT') { posto[u.searchParams.get('pathname')] = o.body; return Response.json({}); } if (u.host === 'vercel.com') return Response.json({ blobs: [{ size: usado }] }); assert.equal(u.host, 'lojateste.public.blob.vercel-storage.com'); const c = posto[u.pathname.slice(1)]; return new Response(c || '', { status: c ? 200 : 404 }); };
  try {
    const a = await (await manda({ tamanho: 5e6 })).json(), t = a.cabecalhos.authorization.split('_').pop(), [, dados] = Buffer.from(t, 'base64').toString().split('.'), p = JSON.parse(Buffer.from(dados, 'base64')); assert.equal(p.pathname, `m/${a.id}.zip`); assert.equal(p.maximumSizeInBytes, 5e6); assert.equal(p.ttlDays, 7); assert.ok(!JSON.stringify(a).includes('segredo'));
    usado = 949e6; assert.equal((await manda({ tamanho: 5e6 })).status, 507); assert.equal((await manda({ tamanho: 5e8 })).status, 413); assert.equal((await manda({ tamanho: 5 }, { origin: 'https://outro.site' })).status, 403); assert.equal((await manda({ id: '../x', titulo: 'a', dados: {} })).status, 400);
    const { codigo } = await (await manda({ id: a.id, titulo: 'Canção <b>"Nova"', dados: { nome: 'Canção' }, mix: {}, fim: 'x' })).json(), pega = q => GET(new Request(`https://app.teste/api/m?${q}`, { headers: { host: 'app.teste' } })), pagina = await (await pega(`c=${codigo}`)).text();
    assert.ok(pagina.includes('og:title" content="Canção &#60;b&#62;&#34;Nova&#34;"')); assert.ok(pagina.includes(`location.replace("/?m=${codigo}"+location.hash)`)); assert.ok(pagina.includes('og:image" content="https://app.teste/marca/capa-pistas.jpg"')); // o card do app vai junto com a música assert.equal((await (await pega(`dados=1&c=${codigo}`)).json()).zip, `https://lojateste.public.blob.vercel-storage.com/m/${a.id}.zip`);
    assert.equal((await pega('dados=1&c=AAAAAAAAAAAA')).status, 404); assert.ok(!(await (await pega('c="><script>alert(1)</script>')).text()).includes('<script>alert'));
  } finally { globalThis.fetch = antes; delete process.env.BLOB_READ_WRITE_TOKEN; }
});

test('a trilha autoral entra no lugar certo da música', async () => {
  const { fft } = await import('../public/onda.js'), { ouveSom, encaixe } = new Function(`${le('pulso.js')};${le('encaixa.js')};return { ouveSom: (f) => ouveSom(f, Escuta), encaixe }`)(), S = 40, musica = new Float32Array(TX * S); let s = 5; const sorte = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let t = .3; t < S - 1; t += .25 + Math.floor(sorte() * 3) * .125) { const f = 110 * 2 ** (Math.floor(sorte() * 24) / 12), a = Math.round(t * TX); for (let i = 0; i < 12000; i++) musica[a + i] += .3 * Math.sin(2 * Math.PI * f * i / TX) * Math.exp(-i / 4000); }
  const ouve = x => { const o = ouveSom(fft); for (let i = 0; i < x.length; i += TX * 4) o.poe(x.subarray(i, i + TX * 4)); return o.fim(); }, M = ouve(musica);
  const r = encaixe({ todos: M, bateria: { ataque: new Float32Array(M.ataque.length) }, banda: M }, ouve(musica.slice(12.34 * TX, 12.34 * TX + 14 * TX).map(v => v * .4)), 0);
  assert.ok(Math.abs(r.em - 12.34) < .01, `entrou em ${r.em}`); assert.equal(r.certo, true); assert.equal(encaixe({ todos: M, bateria: M, banda: M }, ouve(new Float32Array(TX * 8)), 0), null);
});

test('a voz guia diz o nome e conta o compasso inteiro antes da parte', async () => {
  const { roteiro, noCompasso } = await import('../public/guia.js'), lista = Array.from({ length: 65 }, (_, i) => [i * .5, +(i % 4 === 0)]), conta = t => ['um', 'dois', 'tres', 'quatro'].map((n, i) => [t - 2 + i * .5, n]), r = roteiro(lista, [[8, 'refrao'], [0, 'intro']]);
  assert.deepEqual(r.falas, [[-2.5, 'intro'], ...conta(0), [5.5, 'refrao'], ...conta(8)]); assert.equal(r.antes, 2.85); assert.equal(noCompasso(lista, 8.7), 8);
  const c = roteiro(lista, [[3, 'verso'], [13, 'final']], 7.9, 16); assert.deepEqual(c.falas, [...conta(8), [10.5, 'final'], ...conta(13)]); // corte: o que ficou de fora não fala; no meio do compasso, o aviso vai junto
  const fim = roteiro(lista, [[17.5, 'finaliza']], 0, Infinity, () => .745).falas.slice(4); assert.deepEqual(fim, [[14.5, 'finaliza'], [15.5, 'um'], [16, 'dois'], [16.5, 'tres'], [17, 'quatro']]); // a última nota, no meio do compasso, cai um tempo depois do quatro
  const valsa = roteiro(Array.from({ length: 20 }, (_, i) => [4 + i, +(i % 3 === 1)]), []); assert.deepEqual(valsa.falas, [[2, 'um'], [3, 'dois'], [4, 'tres']]); assert.equal(valsa.antes, 0); assert.deepEqual(roteiro([]), { antes: 0, falas: [] });
  const de = (p, leva) => roteiro(lista, [p], 0, Infinity, leva).falas.slice(4); assert.deepEqual(de([8, 'verso', 0, 2]), [[6.5, 'verso'], [7, 'um'], [7.5, 'dois']]); assert.deepEqual(de([8, 'verso', 0, -2]), [[6.5, 'verso'], [7, 'tres'], [7.5, 'quatro']]); assert.deepEqual(de([8, 'verso', 0, 0]), [[7.5, 'verso']]); assert.deepEqual(de([8, 'verso', 0, -1]), []);
  assert.deepEqual(de([8, 'meio', 0, 0], () => .9), [[7, 'meio']]); // nome comprido começa antes
  assert.deepEqual(roteiro(lista.map(([t, u]) => [t * .6, u]), [[9.6, 'solo']]).falas.slice(4).map(f => [+f[0].toFixed(2), f[1]]), [[6.6, 'solo'], [7.2, 'um'], [7.8, 'dois'], [8.4, 'tres'], [9, 'quatro']]); // música rápida: de dois em dois tempos
  const curta = roteiro(lista, [[8, 'verso'], [10, 'solo'], [11, 'final']]).falas.filter(f => f[0] >= 8); assert.deepEqual(curta, [[8.5, 'solo'], [9, 'tres'], [9.5, 'quatro'], [10.5, 'final']]); // parte curta: nunca uma fala em cima da outra
});

test('cada nome da voz guia tem som, e a pessoa põe a parte onde quiser', async () => {
  const { noTempo, poeParte, parteCom, PARTES, MAIS } = await import('../public/guia.js'), a = await import('../public/falas.js'), b = await import('../public/falasmais.js'), lista = Array.from({ length: 65 }, (_, i) => [i * .5, +(i % 4 === 0)]);
  for (const [nomes, m] of [[PARTES, a], [MAIS, b]]) { for (const k in nomes) assert.ok(m.FALAS[k], k); for (const k in m.FALAS) assert.ok(m.FORTE[k] >= 0 && m.FORTE[k] < .35, k); }
  assert.deepEqual([parteCom(1, 'a'), parteCom(1, 'a', 1), parteCom(1, 'a', 0, 0), parteCom(1, 'a', 1, 2)], [[1, 'a'], [1, 'a', 1], [1, 'a', 0, 0], [1, 'a', 1, 2]]);
  assert.equal(noTempo(lista, 8.3), 8); assert.equal(noTempo(lista, 9.1), 9); assert.equal(noTempo(lista, 9.7), 10);
  const p = [[0, 'intro'], [8, 'verso', 0, 2], [20, 'refrao']]; assert.deepEqual(poeParte(p, 10, 'verso', lista), [[[0, 'intro'], [10, 'verso', 0, 2], [20, 'refrao']], 1]); // o mesmo nome ali perto vem junto, com a contagem que tinha
  assert.deepEqual(poeParte(p, 8, 'ponte', lista), [[[0, 'intro'], [8, 'ponte', 0, 2], [20, 'refrao']], 1]); assert.deepEqual(poeParte(p, 28, 'verso', lista)[0].length, 4);
});

test('o que a IA responde é conferido, e sem a chave nada é enviado', async () => {
  delete process.env.GEMINI_CHAVE; const { leResposta, POST, GET } = await import('../api/partes.js'), l = JSON.stringify({ partes: [{ inicio: '01:02.5', nome: 'refrao' }, { inicio: '00:00.0', nome: 'intro' }, { inicio: '9:00', nome: 'final' }, { inicio: 'x', nome: 'verso' }, { inicio: '00:20', nome: 'inventado' }] });
  assert.deepEqual(leResposta(l, 200), [[0, 'intro'], [62.5, 'refrao']]); assert.equal(leResposta('nada', 200), null); assert.deepEqual(await GET().json(), { ligado: false });
  const pede = (origin, corpo = 'x'.repeat(9000)) => POST(new Request('http://x/api/partes?dura=200', { method: 'POST', headers: { host: 'x', origin }, body: corpo })); assert.equal((await pede('http://mau')).status, 403); assert.equal((await pede('http://x')).status, 503);
  process.env.GEMINI_CHAVE = 'chave-de-teste-chave-de-teste'; const antes = globalThis.fetch, idas = []; globalThis.fetch = async (u, o) => { idas.push([u, o]); return idas.length === 1 ? Response.json({ error: { message: 'cheio' } }, { status: 429 }) : Response.json({ candidates: [{ content: { parts: [{ text: 'pensei', thought: true }, { text: l }] } }] }); };
  try { const r = await pede('http://x'); assert.equal(r.status, 200); assert.deepEqual((await r.json()).partes, [[0, 'intro'], [62.5, 'refrao']]); assert.equal(idas.length, 2); assert.ok(!idas[0][0].includes('chave-de')); assert.equal(idas[0][1].headers['x-goog-api-key'], 'chave-de-teste-chave-de-teste'); } finally { globalThis.fetch = antes; delete process.env.GEMINI_CHAVE; }
});

test('se um modelo da IA demora ou está cheio, o seguinte entra e a pessoa não espera à toa', async () => {
  const { corre } = await import('../api/partes.js'), antes = globalThis.fetch, bom = () => Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ partes: [{ inicio: '00:00.0', nome: 'intro' }] }) }] } }] }), ruim = status => () => Response.json({ error: { message: 'x' } }, { status });
  const preso = o => new Promise((_, nao) => o.signal.addEventListener('abort', () => nao(o.signal.reason))), tempos = { espera: 30, total: 300, pausa: 5 };
  const roda = async quem => { const idas = [], sinais = []; globalThis.fetch = async (u, o) => { const m = /models\/(.+):/.exec(u)[1]; idas.push(m); sinais.push(o.signal); assert.equal(JSON.parse(o.body).generationConfig.thinkingConfig.thinkingLevel, 'low'); return quem(m, idas.filter(x => x === m).length, o); }; return [await corre('AAAA', 200, tempos), idas, sinais]; };
  try {
    let [r, idas, sinais] = await roda((m, n, o) => m === 'gemini-3.8-flash' ? preso(o) : bom()); assert.equal(r.modelo, 'gemini-3.6-flash'); assert.equal(idas.length, 2); assert.ok(sinais[0].aborted); // o primeiro travou: o segundo resolve, e o primeiro é cancelado
    [r, idas] = await roda(() => bom()); assert.equal(r.modelo, 'gemini-3.8-flash'); assert.equal(idas.length, 1);
    [r, idas] = await roda(async (m, n, o) => m === 'gemini-3.8-flash' ? (await new Promise(ok => setTimeout(ok, 100)), bom()) : preso(o)); assert.equal(r.modelo, 'gemini-3.8-flash'); // lento, mas chegou antes dos outros
    [r, idas] = await roda((m, n) => n === 1 ? ruim(503)() : bom()); assert.equal(r.modelo, 'gemini-3.8-flash'); assert.equal(idas.length, 4); // todos cheios: tenta de novo
    [r, idas] = await roda(ruim(503)); assert.deepEqual(r, { erro: 'ia' }); assert.equal(idas.length, 6);
    [r, idas] = await roda(ruim(429)); assert.deepEqual(r, { erro: 'limite' }); assert.equal(idas.length, 3); [r, idas] = await roda(ruim(403)); assert.deepEqual(r, { erro: 'chaveruim' }); assert.equal(idas.length, 1);
    [r, idas] = await roda((m, n, o) => preso(o)); assert.deepEqual(r, { erro: 'demorou' }); assert.equal(idas.length, 3);
  } finally { globalThis.fetch = antes; }
});

test('cada trilha sai inteira por um lado, sem vazar para o outro', async () => {
  const { mistura } = await import('../public/mix.js'), total = TX * 3, ids = ['voz', 'baixo'], sai = [[], []], ouve = async (id, de, n) => { const x = new Float32Array(2 * n); for (let i = 0; i < n; i++) { const t = (de + i) / TX; if (t >= 0 && t < 3) x[2 * i + (id === 'voz')] = .4 * Math.sin(2 * Math.PI * (id === 'voz' ? 440 : 110) * t); } return x; };
  const fala = new Float32Array(4410).fill(.5); await mistura({ total, faixas: { voz: 1, baixo: 1 }, so: ['voz', 'baixo'], limpeza: false, semitons: 0, vel: 1, cliques: [[1, 1]], lados: { voz: 1, baixo: 1, metro: -1, guia: -1 }, guia: { sons: { um: fala }, forte: { um: .04 }, falas: [[-1, 'um']], ganho: 1, antes: 1.05 } }, ouve, ids, s => s.forEach((c, i) => sai[i].push(c)));
  const [L, R] = sai.map(l => l.flatMap(c => [...c])), vao = Math.round(1.05 * TX), maior = l => l.reduce((m, v) => Math.max(m, Math.abs(v)), 0); assert.equal(L.length, total + vao);
  assert.equal(L.findIndex(v => v), Math.round(-1.04 * TX) + vao); assert.equal(maior(R.slice(0, vao)), 0); // a contagem, só no L
  assert.ok(maior(L.slice(vao + TX, vao + TX + 2205)) > .4); assert.equal(maior(L.slice(vao + TX + 2205)), 0); assert.ok(maior(R.slice(vao)) > .3); // o clique no L, a música toda no R
});

test('a grade do metrônomo completa o silêncio e aceita um compasso quebrado', async () => {
  const { pulsa, FPS } = await import('../public/compasso.js'), n = 40 * FPS, b = new Float32Array(n).fill(-9), u = new Float32Array(n).fill(-9), horas = []; let t = 1, k = 0;
  for (let c = 0; c < 18; c++) for (let q = 0; q < (c === 7 ? 2 : 4); q++, t += .5) { horas.push([t, +!q]); const i = Math.round(t * FPS); if (c === 12) continue; b[i] = 5; b[i - 1] = b[i + 1] = 0; u[i] = q ? -5 : 4; k++; } // o compasso 7 tem 2 tempos; o 12 está em silêncio
  const p = pulsa({ b, u }); assert.equal(p.bpm, 120); assert.equal(p.tempos, 4); const a = p.lista.findIndex(x => Math.abs(x[0] - 1) < .02), passos = p.lista.slice(1).map((x, i) => x[0] - p.lista[i][0]); assert.ok(passos.every(d => Math.abs(d - .5) < .03)); assert.ok(p.lista[0][0] < .5 && p.lista.at(-1)[0] > 39.4); // vai de ponta a ponta no mesmo passo
  horas.forEach(([h, um], i) => { assert.ok(Math.abs(p.lista[a + i][0] - h) < .02, `${p.lista[a + i]} em vez de ${h}`); assert.equal(p.lista[a + i][1], um, `tempo 1 em ${h}`); });
  assert.equal(p.duvida.length, 1); assert.ok(p.duvida[0][0] < 24 && p.duvida[0][1] > 25); assert.equal(pulsa({ b: new Float32Array(500).fill(-9), u: new Float32Array(500).fill(-9) }), null);
});

test('o metrônomo mantém a mesma pulsação do começo ao fim', async () => {
  const { pulsa, firma, FPS } = await import('../public/compasso.js'), n = 60 * FPS, som = fala => { const b = new Float32Array(n).fill(-9), u = new Float32Array(n).fill(-9); for (let k = 0; k < 118; k++) { const t = .5 + k * .5, i = Math.round(t * FPS); if (!fala(t, k)) continue; b[i] = 5; u[i] = k % 4 ? -5 : 4; } return { b, u }; };
  const firme = l => l.slice(1).every((x, i) => Math.abs(x[0] - l[i][0] - .5) < .03), certo = l => l.filter(x => x[1]).every(x => Math.abs((x[0] - .5) / 2 - Math.round((x[0] - .5) / 2)) < .02);
  for (const fala of [() => true, (t, k) => t < 20 || t > 40 || k % 2 === 0, (t, k) => t < 30 || k % 2 === 0, t => t < 15 || t > 35]) { const p = pulsa(som(fala)); assert.ok(firme(p.lista) && certo(p.lista)); assert.equal(p.tempos, 4); assert.ok(p.lista.at(-1)[0] > 59); } // meio, final pela metade, e silêncio no meio
  const velha = Array.from({ length: 118 }, (_, k) => k).filter(k => k < 40 || k > 80 || k % 2 === 0).map((k, i) => [.5 + k * .5, k < 40 || k > 80 ? +(k % 4 === 0) : +(k % 8 === 0)]), p = firma({ lista: velha, bpm: 120, tempos: 4, v: 2 }, 60); assert.ok(firme(p.lista)); assert.equal(p.tempos, 4); assert.equal(p.v, 2);
  assert.equal(firma({ lista: velha }, 60, 61).bpm, 60); assert.equal(firma({ lista: velha }, 60, 90).bpm, 120); // o BPM do repertório só escolhe entre a pulsação, o dobro e a metade
});

test('entre dois aparelhos, vale o metrônomo da inteligência mais nova, menos o que a pessoa corrigiu', async () => {
  const { junta } = await import('../public/junta.js'), novo = { bpm: 90, v: 3 }, velho = { bpm: 45, v: 2 }, revisto = { ...velho, mao: true }, mexido = { ...revisto, auto: [] }, fica = (a, b) => junta({ pulso: { bpm: 1 } }, { pulso: a }, { pulso: b }, false).fica.pulso;
  assert.equal(fica(novo, velho), novo); assert.equal(fica(velho, novo), novo); assert.equal(fica(novo, revisto), novo); assert.equal(fica(novo, mexido), mexido); assert.equal(fica(mexido, novo), mexido);
});

test('o ouvido do metrônomo dá o mesmo resultado em pedaços e por inteiro', async () => {
  const { ouvido } = await import('../public/compasso.js'), x = Float32Array.from({ length: TX * 3 }, (_, i) => Math.sin(i * .1) * .3), a = ouvido(), c = ouvido(); a.poe(x); for (let i = 0; i < x.length; i += 7001) c.poe(x.subarray(i, i + 7001));
  const p = a.fim(), q = c.fim(); assert.equal(p.n, q.n); assert.ok(Math.abs(p.n - 151) <= 1); assert.ok(p.x.every((v, i) => Math.abs(v - q.x[i]) < 1e-4)); const m = p.x.subarray(75 * 128, 76 * 128); assert.ok(m.indexOf(Math.max(...m)) > 20 && m.indexOf(Math.max(...m)) < 45); // 702 Hz
});

test('a revisão do metrônomo mexe só no trecho', async () => {
  const R = await import('../public/revisa.js'), l = Array.from({ length: 40 }, (_, i) => [+(i * .5).toFixed(3), +(i % 4 === 0)]), uns = x => x.filter(p => p[1]).map(p => p[0]), fora = (x, a, z) => x.filter(p => p[0] < a || p[0] > z);
  assert.equal(R.andamento(l), 120); assert.equal(R.tempos(l), 4); assert.deepEqual(R.numeros(l.slice(2)).slice(0, 4), [3, 4, 1, 2]);
  const falho = l.filter((_, i) => ![17, 18, 21].includes(i)); assert.deepEqual(R.igual(falho, [7.9, 11.1]), l); // completa os buracos e volta a contar certo
  const d = R.dobra(l, [4, 8]); assert.equal(d.length, 49); assert.deepEqual(uns(d).slice(2, 6), [4, 5, 6, 7]); assert.deepEqual(fora(d, 4, 8.5), fora(l, 4, 8.5)); assert.deepEqual(uns(R.metade(d, [4, 8.4])), uns(l));
  assert.deepEqual(uns(R.compasso(l, [4, 9.9], 3)), [0, 2, 4, 5.5, 7, 8.5, 10, 12, 14, 16, 18]);
  assert.deepEqual(uns(R.oUm(l, 10, [4, 9.9])).slice(0, 7), [0, 2, 4, 5, 7, 9, 10]); assert.deepEqual(uns(R.oUm(l, 9, [4, 9.9])).slice(0, 5), [0, 2, 4.5, 6.5, 8.5]); // de 5 em diante conta de novo; o que vem antes e depois fica
  assert.deepEqual(uns(R.oUm(l, 9, null)).slice(0, 3), [.5, 2.5, 4.5]);
  const b = R.batidas(l, [4.02, 4.61, 5.2, 5.8, 6.4]); assert.deepEqual(b.filter(p => p[0] > 3.6 && p[0] < 6.6).map(p => p[0]), [4.02, 4.61, 5.2, 5.8, 6.4]); assert.deepEqual(uns(b).slice(0, 4), [0, 2, 4.02, 6.4]);
  assert.equal(R.apaga(l, 4)[4][1], 1); assert.equal(R.poe(l, 4)[5][0], 2.25); assert.equal(R.move(l, 4, 9)[4][0], 2.4); assert.deepEqual(R.emenda(l, [[4.2, 1], [30, 1]], [4, 5]).filter(p => p[0] >= 4 && p[0] <= 5), [[4.2, 1]]);
  const som = new Float32Array(500).fill(.02); som[200] = .5; assert.ok(Math.abs(R.encosta(1.96, som) - 2) < .011); assert.equal(R.encosta(3, som), 3); assert.equal(R.mudancas(l, l), 0); assert.equal(R.mudancas(l, R.move(l, 4, 2.2)), 1);
});

test('as partes seguem as notas de cada compasso, e compassos iguais ganham o mesmo nome', async () => {
  const { divide } = await import('../public/partes.js'), n = 32, nomes = [0, 1, 3, 1, 3, 6], tam = [4, 8, 4, 4, 8, 4], S = { som: Array.from({ length: n }, () => new Float32Array(n)) };
  const qual = tam.flatMap((d, i) => Array(d).fill(nomes[i])), notas = qual.map((k, i) => [...Array.from({ length: 7 }, (_, x) => x === k ? 4 : 0), i && qual[i - 1] !== k ? 2 : -3]);
  assert.deepEqual(divide(notas, S).map(p => p.slice(0, 2)), [[0, 'intro'], [4, 'verso'], [12, 'refrao'], [16, 'verso'], [20, 'refrao'], [28, 'final']]);
  for (let i = 12; i < 16; i++) { notas[i][1] = notas[i][3] = 2; for (let j = 20; j < 28; j++) S.som[i][j] = S.som[j][i] = .95; } // o primeiro refrão ficou em dúvida, mas é igual ao segundo
  assert.equal(divide(notas, S).find(p => p[0] === 12)[1], 'refrao');
});

test('a voz guia vai junto quando o metrônomo é corrigido, também com um compasso de outro tamanho', async () => {
  const { roteiro, noCompasso } = await import('../public/guia.js');
  const lista = [0, 4, 8, 13, 17, 21].flatMap((a, c, l) => Array.from({ length: (l[c + 1] ?? 25) - a }, (_, k) => [(a + k) * .52, +(k === 0)])); // o terceiro compasso tem 5 tempos
  const alvo = noCompasso(lista, 8), { falas } = roteiro(lista, [[alvo, 'refrao']]), batidas = new Set(lista.map(b => b[0])); assert.equal(alvo, 17 * .52);
  assert.ok(falas.slice(4).every(f => batidas.has(f[0]))); assert.deepEqual(falas.slice(4), [[12 * .52, 'refrao'], [13 * .52, 'um'], [14 * .52, 'dois'], [15 * .52, 'tres'], [16 * .52, 'quatro']]);
});
test('no computador a mensagem do WhatsApp vai sem emoji; no celular vai inteira', async () => {
  const { paraZap, noPc } = await import('../public/envia.js'), t = '🎸 Curta!\n\n🎶 *Canção 7* - Zé 🎤\n\n⏳ Até 04/01.', le = pc => new URL(paraZap(t, pc)).searchParams.get('text');
  assert.equal(le(true), 'Curta!\n\n*Canção 7* - Zé \n\nAté 04/01.'); assert.equal(le(false), t); assert.equal(noPc('Mozilla/5.0 (Windows NT 10.0)'), true); assert.equal(noPc('Mozilla/5.0 (iPhone)'), false); assert.equal(noPc('Mozilla/5.0 (Linux; Android 15)'), false);
});
