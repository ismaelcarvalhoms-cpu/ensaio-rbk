// Ouve a música inteira, fora da tela, e marca cada batida e cada tempo 1. Também mede o desenho do som que a revisão do metrônomo mostra.
// A inteligência é o Beat This! pequeno (10 MB): vem do Hugging Face uma vez, em versão fixa, e fica guardada neste aparelho.
import { guardado, ligaMotor, solta } from './motor.js';
import { ouvido, escuta, pulsa, junta, VERSAO } from './compasso.js';
const TAXA = 44100, P = TAXA * 4, MODELO = { arquivo: 'batidas.onnx', nome: 'A inteligência das batidas', url: 'https://huggingface.co/openmirlab/beat-this-onnx/resolve/1677583e5382330c61ea206c5b84a1460f5cbe0a/beat_this_small0.onnx', tamanho: 10557237, sha: '74b5d843cf6ace5fd67045b3fa3825a1ed1d4c04ccc6063631484efa2455846d' };

// O som mono de um grupo de trilhas, em pedaços de 4 segundos
async function* pedacos(arqs, ids, de, ate) {
  for (let i = de; i < ate; i += P) {
    const z = Math.min(ate, i + P), y = new Float32Array(z - i);
    for (const x of await Promise.all(ids.map(async id => new Int16Array(await arqs[id].slice(44 + i * 4, 44 + z * 4).arrayBuffer())))) for (let k = 0; k < x.length >> 1; k++) y[k] += (x[2 * k] + x[2 * k + 1]) / 65536;
    yield y;
  }
}
async function motor(anda, simples) {
  const ort = await import('./pecas/ort.mjs'), w = ort.env.wasm; w.numThreads = self.crossOriginIsolated && !simples ? Math.min(navigator.hardwareConcurrency || 1, 4) : 1;
  const modelo = await navigator.locks.request('ensaio-batidas', () => guardado(MODELO, f => anda(f * .3))); // dois pedidos juntos não brigam pelo mesmo arquivo
  await ligaMotor(w, false); const s = await ort.InferenceSession.create(new Uint8Array(modelo), { executionProviders: ['wasm'], enableCpuMemArena: false, enableMemPattern: false }); // sem reserva de memória: o celular fecha a página quando ela passa do limite
  return async (e, t) => { const x = new ort.Tensor('float32', e, [1, t, 128]), r = await s.run({ spect: x }), d = { b: r.beat.data.slice(), u: r.downbeat.data.slice() }; for (const k in r) r[k].dispose(); solta(x); return d; };
}
/* jeito: o BPM do repertório ou, para o trecho não trocar de pulsação, o passo e o compasso da música. simples: um núcleo só, com menos memória.
   trecho: [começo, fim] em segundos, para ouvir de novo só um pedaço, com 12 segundos de cada lado para pegar o embalo.
   fundo: o "Corrigir com IA", que ouve de três jeitos e junta o que cada um achou */
async function marca({ arqs, trecho, jeito, simples, fundo }) {
  const n = (arqs.voz.size - 44) / 4 | 0, ids = Object.keys(arqs), de = trecho ? Math.max(0, Math.round((trecho[0] - 12) * TAXA)) : 0, ate = trecho ? Math.min(n, Math.round((trecho[1] + 12) * TAXA)) : n, grupos = fundo ? [ids, ['bateria', 'baixo'], ids.filter(x => x !== 'voz')] : [ids], anda = feito => postMessage({ feito });
  const forca = [], sons = []; for (const g of grupos) { const o = ouvido(); for await (const y of pedacos(arqs, g, de, ate)) { o.poe(y); if (g === ids) for (let i = 0; i < y.length; i += 2205) { let s = 0; for (let k = i; k < Math.min(y.length, i + 2205); k++) s = Math.max(s, Math.abs(y[k])); forca.push(s); } } sons.push(o.fim()); }
  const alto = forca.reduce((m, v) => Math.max(m, v), 0); let fim = forca.length; while (fim && forca[fim - 1] < .03 * alto) fim--; // a música acabou antes do arquivo: não sobra batida no silêncio
  const roda = await motor(anda, simples), ouvidas = []; for (const s of sons) ouvidas.push(await escuta(s, roda, f => anda(.3 + (ouvidas.length + f) / sons.length * .7)));
  const p = pulsa(junta(ouvidas), fim * .05 + .1, { ...jeito, alisa: fundo }); if (!p) return null; const h = t => +(t + de / TAXA).toFixed(3); return { ...p, lista: p.lista.map(([t, um]) => [h(t), um]), duvida: p.duvida.map(d => d.map(h)), v: VERSAO };
}
// Alguns segundos ouvidos pelo microfone, já em mono e em 44,1 kHz
async function ouveSolto({ som, jeito }) { const o = ouvido(); o.poe(som); return pulsa(await escuta(o.fim(), await motor(f => postMessage({ feito: f }), true), f => postMessage({ feito: .3 + f * .7 })), som.length / TAXA, jeito); }
// O contorno do som: o mais alto de cada centésimo de segundo, da bateria e da música toda
async function desenha({ arqs }) {
  const n = (arqs.voz.size - 44) / 4 | 0, C = TAXA / 100, mede = async ids => { const f = new Float32Array(Math.ceil(n / C)); let i = 0; for await (const y of pedacos(arqs, ids, 0, n)) for (const v of y) { const k = i++ / C | 0, a = Math.abs(v); if (a > f[k]) f[k] = a; } return f; };
  return { bateria: await mede(['bateria']), voz: await mede(['voz']), tudo: await mede(Object.keys(arqs)) };
}
// A música toda em um MP3 leve, de um canal, para o "Melhorar com IA". O servidor aceita até 4,4 MB
async function emMp3({ arqs }) {
  const { createEncoder } = await import('./pecas/mp3.mjs'), n = (arqs.voz.size - 44) / 4 | 0, s = n / TAXA, mp3 = await createEncoder('audio/mpeg', await WebAssembly.compile(await (await fetch('./pecas/mp3.wasm')).arrayBuffer())), l = [];
  mp3.configure({ channels: 1, sampleRate: TAXA, outputSampleRate: 22050, bitrate: s < 520 ? 64 : s < 700 ? 48 : 24 }); for await (const y of pedacos(arqs, Object.keys(arqs), 0, n)) { for (let i = 0; i < y.length; i++) y[i] = Math.max(-.99, Math.min(.99, y[i])); l.push(mp3.encode([y]).slice()); } l.push(mp3.finalize().slice()); return new Blob(l, { type: 'audio/mpeg' });
}
if (!self.name.startsWith('em-pthread')) onmessage = async ({ data }) => { try { postMessage(data.som ? { pulso: await ouveSolto(data) } : data.mp3 ? { mp3: await emMp3(data) } : data.desenho ? { desenho: await desenha(data) } : { pulso: await marca(data) }); } catch (e) { postMessage({ erro: String(e?.message || e) }); } };
