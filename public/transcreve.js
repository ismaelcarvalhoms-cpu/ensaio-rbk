// Ouve a faixa da voz e escreve as palavras com a hora de cada uma. Usa o Whisper, neste aparelho. Só abre quando a pessoa pede a letra.
import { pipeline, env } from './pecas/transformers.mjs';
import { leFaixa } from './faixa.js';
import { trechos } from './trechos.js';
const TAXA = 44100, BAIXA = 16000, MODELOS = {
  leve: { nome: 'onnx-community/whisper-small_timestamped', revision: '65caa70f294b46e1c33ff820aae6b16d048ab818', dtype: 'q8', mb: 250 },
  cuidado: { nome: 'onnx-community/whisper-large-v3-turbo_timestamped', revision: 'b3f77bf9a8c4d5ea3415827033d1ffea7955fd9a', dtype: 'q4', mb: 760 },
};

// De 44,1 kHz estéreo para 16 kHz mono, em pedaços: 160 amostras novas a cada 441
const V = 24, filtros = Array.from({ length: 160 }, (_, f) => { const c = f * 441 / 160 % 1, h = Float32Array.from({ length: 2 * V }, (_, i) => { const x = i - V + 1 - c, a = Math.PI * x * .34; return (Math.abs(x) < 1e-9 ? 1 : Math.sin(a) / a) * (.5 + .5 * Math.cos(Math.PI * x / V)); }), s = h.reduce((a, b) => a + b); return h.map(v => v / s / 65536); });
async function voz(musica, total) {
  const n = Math.floor(total * 160 / 441), sai = new Float32Array(n), B = 160 * 2000;
  for (let i = 0; i < n; i += B) {
    const fim = Math.min(n, i + B), de = Math.max(0, i * 441 / 160 - V), ate = Math.min(total, Math.ceil(fim * 441 / 160) + V), p = await leFaixa(musica, 'voz', de, ate);
    for (let k = i; k < fim; k++) { const h = filtros[k % 160], a = Math.floor(k * 441 / 160 + 1e-6) - V + 1 - de; let v = 0; for (let q = 0; q < 2 * V; q++) { const j = 2 * (a + q); if (j >= 0 && j < p.length) v += (p[j] + p[j + 1]) * h[q]; } sai[k] = v; }
  }
  return sai;
}

if (!self.name.startsWith('em-pthread')) onmessage = async ({ data: { musica, total, modelo } }) => {
  try {
    const m = MODELOS[modelo], x = await voz(musica, total), T = trechos(x, BAIXA); if (!T.length) return postMessage({ palavras: [] });
    env.allowLocalModels = false; env.useWasmCache = false; const w = env.backends.onnx.wasm; w.proxy = false; w.numThreads = self.crossOriginIsolated ? Math.min(navigator.hardwareConcurrency || 1, 6) : 1;
    w.wasmPaths = { mjs: new URL('./pecas/ort-wasm.mjs', import.meta.url).href };
    const b = new Uint8Array(await (await fetch('./pecas/ort.wasm.gz')).arrayBuffer()); w.wasmBinary = b[0] === 0x1f && b[1] === 0x8b ? await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b.buffer;
    const baixou = {}, ouve = await pipeline('automatic-speech-recognition', m.nome, { revision: m.revision, device: 'wasm', dtype: { encoder_model: m.dtype, decoder_model_merged: m.dtype },
      progress_callback: p => { if (p.status === 'progress' && p.total > 1e7) { baixou[p.file] = p.loaded; postMessage({ feito: Math.min(1, Object.values(baixou).reduce((a, q) => a + q, 0) / 1e6 / m.mb), fase: 'baixa' }); } } });
    w.wasmBinary = undefined; const palavras = [], tudo = T.reduce((s, [a, z]) => s + z - a, 0); let foi = 0; postMessage({ feito: 0, fase: 'ouve' });
    for (const [a, z] of T) {
      // Limites para a IA não ficar presa repetindo a mesma palavra
      const r = await ouve(x.slice(a * BAIXA, z * BAIXA), { language: 'portuguese', task: 'transcribe', return_timestamps: 'word', no_repeat_ngram_size: 6, max_new_tokens: Math.min(440, Math.round(20 + (z - a) * 9)) });
      for (const c of r.chunks) { const p = c.text.trim(); if (p) palavras.push([+(a + c.timestamp[0]).toFixed(2), +(a + (c.timestamp[1] ?? c.timestamp[0] + .3)).toFixed(2), p]); }
      foi += z - a; postMessage({ feito: foi / tudo, fase: 'ouve' });
    }
    postMessage({ palavras });
  } catch (e) { postMessage({ erro: String(e?.message || e) }); }
};
