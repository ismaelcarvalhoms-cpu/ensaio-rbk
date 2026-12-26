// Faz a voz guia falar um nome escrito pela pessoa, com a mesma voz das falas gravadas. Roda uma vez por nome, neste aparelho; o som pronto fica guardado com a música.
// A voz é o Supertonic 3 (voz F1, licença OpenRAIL-M, Supertone Inc.): vem do Hugging Face uma vez, em versão fixa, uns 400 MB, e fica guardada.
import { guardado, ligaMotor, solta } from './motor.js';
import { createEncoder } from './pecas/mp3.mjs';
const TAXA = 44100, PASSOS = 12, RAPIDEZ = 1.05, CASA = 'https://huggingface.co/Supertone/supertonic-3/resolve/724fb5abbf5502583fb520898d45929e62f02c0b/';
const PECAS = {
  letras: ['onnx/unicode_indexer.json', 277676, '9bf7346e43883a81f8645c81224f786d43c5b57f3641f6e7671a7d6c493cb24f'], jeito: ['voice_styles/F1.json', 292046, 'bbdec6ee00231c2c742ad05483df5334cab3b52fda3ba38e6a07059c4563dbc2'],
  duracao: ['onnx/duration_predictor.onnx', 3700147, 'c3eb91414d5ff8a7a239b7fe9e34e7e2bf8a8140d8375ffb14718b1c639325db'], texto: ['onnx/text_encoder.onnx', 36416150, 'c7befd5ea8c3119769e8a6c1486c4edc6a3bc8365c67621c881bbb774b9902ff'],
  desenho: ['onnx/vector_estimator.onnx', 256534781, '883ac868ea0275ef0e991524dc64f16b3c0376efd7c320af6b53f5b780d7c61c'], som: ['onnx/vocoder.onnx', 101424195, '085de76dd8e8d5836d6ca66826601f615939218f90e519f70ee8a36ed2a4c4ba'],
}, TUDO = Object.values(PECAS).reduce((s, p) => s + p[1], 0);
let veio = 0; const anda = (fase, feito) => postMessage({ feito, fase });
const peca = async k => { const [onde, tamanho, sha] = PECAS[k], b = await guardado({ arquivo: `voz-${k}.bin`, nome: 'A voz', url: CASA + onde, tamanho, sha }, f => anda('baixa', (veio + f * tamanho) / TUDO)); veio += tamanho; return b; };
const json = async k => JSON.parse(new TextDecoder().decode(await peca(k)));
const sorteio = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

// Tira o silêncio das pontas, iguala o volume com as falas gravadas e acha onde bate a primeira sílaba
export function arruma(x) {
  const H = 220, forca = []; for (let i = 0; i + H <= x.length; i += H) { let s = 0; for (let k = i; k < i + H; k++) s += x[k] * x[k]; forca.push(Math.sqrt(s / H)); }
  const alto = forca.reduce((m, v) => Math.max(m, v), 0); if (!(alto > .001)) throw new Error('A voz saiu muda'); const a = forca.findIndex(v => v > .03 * alto), z = forca.findLastIndex(v => v > .008 * alto), y = x.slice(Math.max(0, a * H - 130), Math.min(x.length, (z + 4) * H));
  const rms = Math.sqrt(y.reduce((s, v) => s + v * v, 0) / y.length), fim = Math.min(1400, y.length >> 2); for (let i = 0; i < y.length; i++) y[i] = Math.tanh(y[i] / rms * .18 / .9) * .9 * Math.min(1, i / 60, (y.length - i) / fim);
  const meio = forca.slice(a, a + 60).reduce((m, v) => Math.max(m, v), 0) * .5; return { y, forte: +Math.min(.3, Math.max(0, forca.slice(a).findIndex(v => v > meio) * H / TAXA)).toFixed(3) };
}
async function fala(nome) {
  const letras = await json('letras'), jeito = await json('jeito'), ort = await import('./pecas/ort.mjs'), w = ort.env.wasm; w.numThreads = self.crossOriginIsolated ? Math.min(navigator.hardwareConcurrency || 1, 4) : 1; await ligaMotor(w, false);
  const f32 = (v, d) => new ort.Tensor('float32', Float32Array.from(v), d), estilo = k => f32(jeito[k].data.flat(Infinity), jeito[k].dims);
  // Uma peça de cada vez na memória: é o que deixa caber no celular
  const usa = async (k, faz) => { const s = await ort.InferenceSession.create(new Uint8Array(await peca(k)), { executionProviders: ['wasm'], enableCpuMemArena: false, enableMemPattern: false }); try { return await faz(s); } finally { await s.release(); } };
  const ids = [...`<pt>${nome.normalize('NFKD').replace(/\s+/g, ' ').trim().replace(/[.!?,;:]*$/, '')}.</pt>`].map(c => letras[c.charCodeAt(0)] ?? -1).filter(i => i >= 0), text_ids = new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]), text_mask = f32(ids.map(() => 1), [1, 1, ids.length]);
  const dura = await usa('duracao', async s => Object.values(await s.run({ text_ids, style_dp: estilo('style_dp'), text_mask }))[0].data[0] / RAPIDEZ), style_ttl = estilo('style_ttl');
  const text_emb = await usa('texto', async s => Object.values(await s.run({ text_ids, style_ttl, text_mask }))[0]), n = Math.ceil(dura * TAXA / 3072), latent_mask = f32(Array(n).fill(1), [1, 1, n]);
  let x = f32(Array.from({ length: 144 * n }, sorteio), [1, 144, n]); await usa('desenho', async s => { for (let k = 0; k < PASSOS; k++) { const novo = Object.values(await s.run({ noisy_latent: x, text_emb, style_ttl, text_mask, latent_mask, current_step: f32([k], [1]), total_step: f32([PASSOS], [1]) }))[0]; solta(x); x = novo; anda('fala', (k + 1) / PASSOS); } });
  const { y, forte } = arruma(await usa('som', async s => Float32Array.from(Object.values(await s.run({ latent: x }))[0].data)));
  const mp3 = await createEncoder('audio/mpeg', await WebAssembly.compile(await (await fetch('./pecas/mp3.wasm')).arrayBuffer())); mp3.configure({ channels: 1, sampleRate: TAXA, bitrate: 64 }); const b = new Uint8Array(await new Blob([mp3.encode([y]).slice(), mp3.finalize().slice()]).arrayBuffer());
  let t = ''; for (const v of b) t += String.fromCharCode(v); return { som: btoa(t), forte };
}
if (typeof WorkerGlobalScope !== 'undefined' && !self.name.startsWith('em-pthread')) onmessage = async ({ data: { nome } }) => { try { postMessage({ fala: await fala(nome) }); } catch (e) { postMessage({ erro: String(e?.message || e) }); } };
