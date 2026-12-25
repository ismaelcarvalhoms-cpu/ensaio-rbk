// Separa a música neste aparelho, fora da tela para ela não travar. Cada faixa vai sendo gravada em arquivo, em pedaços, para gastar pouca memória.
import * as ort from './pecas/ort.mjs';
import { pastaDe, cabecalhoWav } from './faixa.js';
import { SAFARI, abreGz, guardado, ligaMotor, solta } from './motor.js';
import { TRECHO, QUADROS, FAIXAS_F, paraFrequencia, paraOnda } from './onda.js';

const CRUZA = 34398, PASSO = TRECHO - CRUZA, TAXA = 44100; // o modelo só aceita trechos de 7,8 segundos; eles se cruzam em 1/10. Com 1/4, o padrão do Demucs, o som medido é quase o mesmo e demora 20% mais
const FAIXAS = ['bateria', 'baixo', 'outros', 'voz', 'guitarra', 'piano']; // na ordem em que o modelo devolve
const diz = (tipo, x = {}) => postMessage({ tipo, ...x });

// O que o modelo aprendeu (55 MB) vem do Hugging Face uma vez e fica guardado. É só esse pedaço do arquivo de lá; o desenho do modelo está em pecas/grafo.gz.
const PESOS = { arquivo: 'pesos.bin', nome: 'O modelo', url: 'https://huggingface.co/StemSplitio/htdemucs-6s-onnx/resolve/49df9b6989cf2150840ea65b0bef77a2e471b678/htdemucs_6s_fp16weights.onnx', de: 81355445, tamanho: 55007049, sha: '98d18ea4afd95b594ae4b624dea7d7310a9a90bc45e8428bb72939d41cd441d6' };

let pronto = null; // numa fila, o motor abre uma vez só
async function motor(modo) {
  await ligaMotor(ort.env.wasm, modo === 'placa', f => diz('baixa', { feito: f * .15 }));
  const dados = await guardado(PESOS, f => diz('baixa', { feito: .15 + f * .85 }));
  diz('prepara');
  ort.env.wasm.numThreads = modo === 'simples' || !self.crossOriginIsolated ? 1 : Math.min(navigator.hardwareConcurrency || 1, 6);
  if (modo === 'placa') ort.env.webgpu.powerPreference = 'high-performance'; // notebook com duas placas: usa a forte
  // O modelo roda em 5 etapas, uma de cada vez: a memória de uma é reaproveitada pela seguinte. Inteiro, ele pedia 1,7 GB; assim, 650 MB.
  // Poupando, cada etapa abre, faz a conta e fecha: 500 MB, um pouco mais devagar.
  const grafo = await abreGz('./pecas/grafo.gz'), tams = new Uint32Array(grafo, 0, 5), etapas = [], poupa = modo !== 'placa' && (modo === 'simples' || SAFARI || /Android/.test(navigator.userAgent));
  for (let k = 0, p = 20; k < 5; p += tams[k++]) {
    const de = p, tam = tams[k], abre = () => ort.InferenceSession.create(new Uint8Array(grafo, de, tam), { executionProviders: [modo === 'placa' ? 'webgpu' : 'wasm'], externalData: [{ path: 'pesos.bin', data: new Uint8Array(dados) }] });
    etapas.push(poupa ? abre : await abre());
  }
  return etapas;
}

// Lê o som guardado, um canal depois do outro, só o pedaço pedido
const leSom = async (som, n, de, ate) => { const p = c => som.slice((c * n + de) * 4, (c * n + ate) * 4).arrayBuffer().then(b => new Float32Array(b)); return Promise.all([p(0), p(1)]); };

// feitas: quantas partes já estavam gravadas quando a página fechou
async function separa({ modo, musica, amostras: n, feitas = 0 }) {
  const pasta = await pastaDe(musica, true), som = await (await pasta.getFileHandle('som.pcm')).getFile(); if (som.size !== n * 8) throw new Error('O som guardado está incompleto');
  const etapas = await (pronto ??= motor(modo));
  // O Demucs trabalha com a música nivelada; no fim cada faixa volta ao volume original
  let soma = 0, quad = 0; for (let a = 0; a < n; a += TAXA * 20) { const [esq, dir] = await leSom(som, n, a, Math.min(n, a + TAXA * 20)); for (let i = 0; i < esq.length; i++) { const m = (esq[i] + dir[i]) / 2; soma += m; quad += m * m; } }
  const media = soma / n, desvio = Math.sqrt(Math.max(quad / n - media * media, 0)) + 1e-8;

  const partes = Math.max(1, Math.ceil((n - TRECHO) / PASSO) + 1);
  const janela = new Float32Array(TRECHO); for (let i = 0; i < TRECHO; i++) janela[i] = Math.min(1, Math.min(i + 1, TRECHO - i) / CRUZA);
  const acumula = FAIXAS.map(() => [new Float32Array(TRECHO), new Float32Array(TRECHO)]), peso = new Float32Array(TRECHO);
  // Cada arquivo fecha depois de cada parte: assim a tela já pode tocar o que ficou pronto
  const grava = async (f, faz) => { const s = await (await pasta.getFileHandle(f + '.wav', { create: true })).createSyncAccessHandle(); try { faz(s); s.flush(); } finally { s.close(); } };
  feitas = Math.min(feitas, partes); if (feitas) for (const f of FAIXAS) { const t = await pasta.getFileHandle(f + '.wav').then(h => h.getFile()).then(a => a.size, () => 0); if (t < 44 + (feitas === partes ? n : feitas * PASSO) * 4) feitas = 0; }
  if (!feitas) for (const f of FAIXAS) await grava(f, s => { s.truncate(0); s.write(cabecalhoWav(n), { at: 0 }); });
  const entra = new Float32Array(2 * TRECHO), espectro = new Float32Array(4 * FAIXAS_F * QUADROS), pcm = new Int16Array(2 * TRECHO);
  diz('parte', { feito: feitas, total: partes, pronto: Math.min(n, feitas * PASSO) });
  // Ao continuar, refaz a última parte sem gravar: o fim dela se cruza com a próxima
  if (feitas < partes) for (let p = Math.max(0, feitas - 1); p < partes; p++) {
    const ini = p * PASSO, tam = Math.min(TRECHO, n - ini), [esq, dir] = await leSom(som, n, ini, ini + tam);
    entra.fill(0);
    for (let i = 0; i < tam; i++) { entra[i] = (esq[i] - media) / desvio; entra[TRECHO + i] = (dir[i] - media) / desvio; }
    paraFrequencia(entra, espectro);
    const r = { mix: new ort.Tensor('float32', entra, [1, 2, TRECHO]), spec: new ort.Tensor('float32', espectro, [1, 4, FAIXAS_F, QUADROS]) };
    for (const [k, e] of etapas.entries()) {
      const s = typeof e === 'function' ? await e() : e; usa[k] ??= s.inputNames; ort.env.wasm.wasmBinary = undefined;
      Object.assign(r, await s.run(Object.fromEntries(s.inputNames.map(n => [n, r[n]])))); if (s !== e) await s.release();
      if (usa.length === etapas.length) for (const n in r) if (!['mix', 'spec', 'onda', 'z'].includes(n) && !usa.slice(k + 1).some(u => u.includes(n))) { solta(r[n]); delete r[n]; }
    }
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
      if (p >= feitas) await grava(FAIXAS[f], s => { if (s.write(new Uint8Array(pcm.buffer, 0, sai * 4), { at: 44 + ini * 4 }) !== sai * 4) throw new Error('quota'); });
    }
    peso.copyWithin(0, PASSO); peso.fill(0, TRECHO - PASSO);
    solta(r.onda); solta(r.z);
    if (p >= feitas) diz('parte', { feito: p + 1, total: partes, pronto: ini + sai });
  }
  diz('pronto');
}
const usa = []; // o que cada etapa precisa receber, para saber quando soltar cada conta do meio

// O motor abre ajudantes com este mesmo arquivo; neles, quem manda é o motor.
if (!self.name.startsWith('em-pthread')) onmessage = e => separa(e.data).catch(x => diz('erro', { texto: String(x?.message || x) }));
