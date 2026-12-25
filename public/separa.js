// Separa a música neste aparelho, fora da tela para ela não travar. Cada faixa vai sendo gravada em arquivo, em pedaços, para gastar pouca memória.
import * as ort from './pecas/ort.mjs';
import { pastaDe } from './faixa.js';
import { TRECHO, QUADROS, FAIXAS_F, paraFrequencia, paraOnda } from './onda.js';

const CRUZA = 34398, PASSO = TRECHO - CRUZA, TAXA = 44100; // o modelo só aceita trechos de 7,8 segundos; eles se cruzam em 1/10. Com 1/4, o padrão do Demucs, o som medido é quase o mesmo e demora 20% mais
const FAIXAS = ['bateria', 'baixo', 'outros', 'voz', 'guitarra', 'piano']; // na ordem em que o modelo devolve
const diz = (tipo, x = {}) => postMessage({ tipo, ...x });

async function abreGz(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`O motor não baixou (${r.status})`);
  const b = await r.arrayBuffer(), v = new Uint8Array(b); if (v[0] !== 0x1f || v[1] !== 0x8b) return b; // o servidor já abriu
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

// O que o modelo aprendeu (55 MB) vem do Hugging Face uma vez e fica guardado. É só esse pedaço do arquivo de lá; o desenho do modelo está em pecas/grafo.gz.
const PESOS = { url: 'https://huggingface.co/StemSplitio/htdemucs-6s-onnx/resolve/49df9b6989cf2150840ea65b0bef77a2e471b678/htdemucs_6s_fp16weights.onnx', de: 81355445, tamanho: 55007049, sha: '98d18ea4afd95b594ae4b624dea7d7310a9a90bc45e8428bb72939d41cd441d6' };
async function pesos(pasta) {
  const arq = await pasta.getFileHandle('pesos.bin', { create: true });
  if ((await arq.getFile()).size !== PESOS.tamanho) {
    let r; for (let vez = 1; ; vez++) { // com muita gente baixando, o Hugging Face pede para esperar
      r = await fetch(PESOS.url, { headers: { Range: `bytes=${PESOS.de}-${PESOS.de + PESOS.tamanho - 1}` } }); if ((r.status !== 429 && r.status < 500) || vez > 4) break; await new Promise(ok => setTimeout(ok, vez * 5000));
    }
    if (r.status !== 206) throw new Error(`O modelo não baixou (${r.status})`);
    const s = await arq.createSyncAccessHandle();
    try {
      s.truncate(0); let n = 0; const le = r.body.getReader();
      for (;;) { const { done, value } = await le.read(); if (done) break; s.write(value, { at: n }); n += value.length; diz('baixa', { feito: n / PESOS.tamanho }); }
      if (n !== PESOS.tamanho) { s.truncate(0); throw new Error('O download parou no meio'); }
      s.flush();
    } finally { s.close(); }
  }
  const b = await (await arq.getFile()).arrayBuffer();
  const sha = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('');
  if (sha !== PESOS.sha) { await pasta.removeEntry('pesos.bin'); throw new Error('O download veio com defeito'); }
  return b;
}

function cabecalhoWav(amostras) {
  const v = new DataView(new ArrayBuffer(44)), t = (p, s) => [...s].forEach((c, i) => v.setUint8(p + i, c.charCodeAt(0))), n = amostras * 4;
  t(0, 'RIFF'); v.setUint32(4, 36 + n, true); t(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
  v.setUint32(24, TAXA, true); v.setUint32(28, TAXA * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); t(36, 'data'); v.setUint32(40, n, true);
  return v;
}

async function motor(modo) {
  let dados = await pesos(await pastaDe('', true));
  diz('prepara');
  ort.env.wasm.numThreads = modo === 'simples' || !self.crossOriginIsolated ? 1 : Math.min(navigator.hardwareConcurrency || 1, 6);
  if (modo === 'placa') ort.env.webgpu.powerPreference = 'high-performance'; // notebook com duas placas: usa a forte
  ort.env.wasm.wasmPaths = { mjs: new URL('./pecas/ort-wasm.mjs', import.meta.url).href };
  ort.env.wasm.wasmBinary = await abreGz('./pecas/ort.wasm.gz');
  // O modelo roda em 5 etapas, uma de cada vez: a memória de uma é reaproveitada pela seguinte. Inteiro, ele pedia 1,7 GB; assim, 650 MB.
  const grafo = await abreGz('./pecas/grafo.gz'), tams = new Uint32Array(grafo, 0, 5), etapas = [];
  for (let k = 0, p = 20; k < 5; p += tams[k++]) etapas.push(await ort.InferenceSession.create(new Uint8Array(grafo, p, tams[k]), {
    executionProviders: [modo === 'placa' ? 'webgpu' : 'wasm'], externalData: [{ path: 'pesos.bin', data: new Uint8Array(dados) }],
  }));
  ort.env.wasm.wasmBinary = undefined;
  return etapas;
}

let pronto = null; // numa fila, o motor abre uma vez só
async function separa({ esq, dir, modo, musica }) {
  const etapas = await (pronto ??= motor(modo)), pasta = await pastaDe(musica, true), n = esq.length;
  // O Demucs trabalha com a música nivelada; no fim cada faixa volta ao volume original
  let soma = 0, quad = 0; for (let i = 0; i < n; i++) { const m = (esq[i] + dir[i]) / 2; soma += m; quad += m * m; }
  const media = soma / n, desvio = Math.sqrt(Math.max(quad / n - media * media, 0)) + 1e-8;

  const partes = Math.max(1, Math.ceil((n - TRECHO) / PASSO) + 1);
  const janela = new Float32Array(TRECHO); for (let i = 0; i < TRECHO; i++) janela[i] = Math.min(1, Math.min(i + 1, TRECHO - i) / CRUZA);
  const acumula = FAIXAS.map(() => [new Float32Array(TRECHO), new Float32Array(TRECHO)]), peso = new Float32Array(TRECHO);
  // Cada arquivo fecha depois de cada parte: assim a tela já pode tocar o que ficou pronto
  const grava = async (f, faz) => { const s = await (await pasta.getFileHandle(f + '.wav', { create: true })).createSyncAccessHandle(); try { faz(s); s.flush(); } finally { s.close(); } };
  for (const f of FAIXAS) await grava(f, s => { s.truncate(0); s.write(cabecalhoWav(n), { at: 0 }); });
  const entra = new Float32Array(2 * TRECHO), espectro = new Float32Array(4 * FAIXAS_F * QUADROS), pcm = new Int16Array(2 * TRECHO);
  diz('parte', { feito: 0, total: partes });
  for (let p = 0; p < partes; p++) {
    const ini = p * PASSO, tam = Math.min(TRECHO, n - ini);
    entra.fill(0);
    for (let i = 0; i < tam; i++) { entra[i] = (esq[ini + i] - media) / desvio; entra[TRECHO + i] = (dir[ini + i] - media) / desvio; }
    paraFrequencia(entra, espectro);
    let r = { mix: new ort.Tensor('float32', entra, [1, 2, TRECHO]), spec: new ort.Tensor('float32', espectro, [1, 4, FAIXAS_F, QUADROS]) };
    for (const e of etapas) Object.assign(r, await e.run(Object.fromEntries(e.inputNames.map(n => [n, r[n]]))));
    const y = r.onda.data, z = r.z.data;
    for (let f = 0; f < 6; f++) paraOnda(z, f, y);
    if (!Number.isFinite(y[1000]) || !Number.isFinite(y[y.length >> 1])) throw new Error('A conta deu errado neste modo');
    for (let i = 0; i < tam; i++) peso[i] += janela[i];
    const sai = p === partes - 1 ? tam : PASSO; // o começo já não recebe mais nada: pode ir para o arquivo
    for (let f = 0; f < 6; f++) {
      for (let c = 0; c < 2; c++) {
        const a = acumula[f][c], o = (f * 2 + c) * TRECHO;
        for (let i = 0; i < tam; i++) a[i] += y[o + i] * janela[i];
        for (let i = 0; i < sai; i++) { const v = a[i] / peso[i] * desvio + media; pcm[2 * i + c] = Math.round(Math.max(-1, Math.min(1, v)) * 32767); }
        a.copyWithin(0, PASSO); a.fill(0, TRECHO - PASSO);
      }
      await grava(FAIXAS[f], s => s.write(new Uint8Array(pcm.buffer, 0, sai * 4), { at: 44 + ini * 4 }));
    }
    peso.copyWithin(0, PASSO); peso.fill(0, TRECHO - PASSO);
    r = null;
    diz('parte', { feito: p + 1, total: partes, pronto: ini + sai });
  }
  diz('pronto');
}

// O motor abre ajudantes com este mesmo arquivo; neles, quem manda é o motor.
if (!self.name.startsWith('em-pthread')) onmessage = e => separa(e.data).catch(x => diz('erro', { texto: String(x?.message || x) }));
