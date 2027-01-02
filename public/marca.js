// Ouve a música inteira, fora da tela, e marca cada batida e cada tempo 1. Também mede o desenho do som que a revisão do metrônomo mostra.
// A inteligência é o Beat This! pequeno (10 MB): vem do Hugging Face uma vez, em versão fixa, e fica guardada neste aparelho.
import { guardado, ligaMotor, solta } from './motor.js';
import { ouvido, escuta, pulsa, junta, falta, FPS, VERSAO } from './compasso.js';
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
  anda(0); const modelo = await navigator.locks.request('ensaio-batidas', () => guardado(MODELO, f => anda(f * .3))); // dois pedidos juntos não brigam pelo mesmo arquivo
  await ligaMotor(w, false); const s = await ort.InferenceSession.create(new Uint8Array(modelo), { executionProviders: ['wasm'], enableCpuMemArena: false, enableMemPattern: false }); // sem reserva de memória: o celular fecha a página quando ela passa do limite
  return async (e, t) => { const x = new ort.Tensor('float32', e, [1, t, 128]), r = await s.run({ spect: x }), d = { b: r.beat.data.slice(), u: r.downbeat.data.slice() }; for (const k in r) r[k].dispose(); solta(x); return d; };
}
/* jeito: o BPM do repertório ou, para o trecho não trocar de pulsação, o passo e o compasso da música. simples: um núcleo só, com menos memória.
   trecho: [começo, fim] em segundos, para ouvir de novo só um pedaço, com 12 segundos de cada lado para pegar o embalo.
   fundo: as batidas de agora, quando é o "Corrigir com IA" na música toda ou em um trecho (ver corrige) */
async function marca({ arqs, trecho, jeito, simples }) {
  const n = (arqs.voz.size - 44) / 4 | 0, ids = Object.keys(arqs), de = trecho ? Math.max(0, Math.round((trecho[0] - 12) * TAXA)) : 0, ate = trecho ? Math.min(n, Math.round((trecho[1] + 12) * TAXA)) : n, o = ouvido(), anda = feito => postMessage({ feito });
  const forca = []; for await (const y of pedacos(arqs, ids, de, ate)) { o.poe(y); for (let i = 0; i < y.length; i += 2205) { let s = 0; for (let k = i; k < Math.min(y.length, i + 2205); k++) s = Math.max(s, Math.abs(y[k])); forca.push(s); } }
  const alto = forca.reduce((m, v) => Math.max(m, v), 0); let fim = forca.length; while (fim && forca[fim - 1] < .03 * alto) fim--; // a música acabou antes do arquivo: não sobra batida no silêncio
  const p = pulsa(await escuta(o.fim(), await motor(anda, simples), f => anda(.3 + f * .7)), fim * .05 + .1, jeito); if (!p) return null; const h = t => +(t + de / TAXA).toFixed(3); return { ...p, lista: p.lista.map(([t, um]) => [h(t), um]), duvida: p.duvida.map(d => d.map(h)), v: VERSAO };
}
/* "Corrigir com IA". Ouve a bateria com o baixo na música toda. Onde isso basta e confirma as batidas que já estavam, elas ficam como estão. No resto, ouve também a música inteira e ela sem a voz, e junta tudo.
   Em um trecho, ouve logo dos três jeitos. fundo: [[hora, 1 no tempo forte]], as batidas de agora. Cada aviso diz a fase, para a tela nunca ficar parada sem explicar */
const COLUNA = TAXA / FPS;
async function corrige({ arqs, trecho, jeito, simples, fundo }) {
  const n = (arqs.voz.size - 44) / 4 | 0, ids = Object.keys(arqs), semVoz = ids.filter(x => x !== 'voz'), de = trecho ? Math.max(0, Math.round((trecho[0] - 12) * FPS)) * COLUNA : 0, ate = trecho ? Math.min(n, Math.round((trecho[1] + 12) * TAXA)) : n, em = de / TAXA;
  const diz = (fase, feito) => postMessage({ fase, feito }), agora = fundo.map(([t, um]) => [t - em, um]).filter(b => b[0] >= 0 && b[0] < (ate - de) / TAXA), ouve = async (g, a, z, anda) => { const o = ouvido(); let i = 0; for await (const y of pedacos(arqs, g, a, z)) { o.poe(y); i += y.length; anda?.(i / (z - a)); } return o.fim(); };
  diz('prepara', 0); const base = await ouve(['bateria', 'baixo'], de, ate, f => diz('prepara', f * .12)); diz('abre', .12); const roda = await motor(f => diz('abre', .12 + f * .1), simples); diz('ouve', .15);
  const limpa = await escuta(base, roda, f => diz('ouve', .15 + f * (trecho ? .3 : .45))), C = limpa.b.length, partes = trecho ? [[0, C]] : falta(limpa, agora), total = partes.reduce((s, [a, z]) => s + z - a, 0), vazia = () => ({ b: new Float32Array(C).fill(-20), u: new Float32Array(C).fill(-20) }), outras = [vazia(), vazia()], ini = trecho ? .45 : .6; let feito = 0;
  for (const [a, z] of partes) for (const [k, g] of [ids, semVoz].entries()) { // 2 segundos de folga de cada lado, que não valem
    const a0 = Math.max(0, a - 2 * FPS), z0 = Math.min(C, z + 2 * FPS), r = await escuta(await ouve(g, de + a0 * COLUNA, Math.min(ate, de + z0 * COLUNA)), roda, f => diz('ouve', ini + (feito + f * (z - a)) / (2 * total) * (1 - ini))); feito += z - a;
    for (let i = a; i < z && i - a0 < r.b.length; i++) { outras[k].b[i] = r.b[i - a0]; outras[k].u[i] = r.u[i - a0]; }
  }
  const tudo = junta([limpa, ...outras]), mexe = t => partes.some(([a, z]) => t * FPS >= a && t * FPS < z); for (const [t, um] of agora) if (!mexe(t)) for (let i = Math.round(t * FPS) - 3, q = 0; q < 7; q++, i++) if (i >= 0 && i < C) tudo.u[i] = um ? 5 : -5; // onde nada vai mudar, vale o tempo 1 de agora
  const p = pulsa(tudo, trecho ? (ate - de) / TAXA : Math.min(C / FPS, (agora.at(-1)?.[0] ?? C / FPS) + .1), { ...jeito, alisa: true }); if (!p) return null;
  const fica = t => { if (mexe(t)) return t; const b = agora.find(b => Math.abs(b[0] - t) < .07); return b ? b[0] : t; }, h = t => +(t + em).toFixed(3); return { ...p, lista: p.lista.map(([t, um]) => [h(fica(t)), um]), duvida: p.duvida.map(d => d.map(h)), v: VERSAO };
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
if (!self.name.startsWith('em-pthread')) onmessage = async ({ data }) => { try { postMessage(data.som ? { pulso: await ouveSolto(data) } : data.mp3 ? { mp3: await emMp3(data) } : data.desenho ? { desenho: await desenha(data) } : { pulso: await (data.fundo ? corrige : marca)(data) }); } catch (e) { postMessage({ erro: String(e?.message || e) }); } };
