// A música pronta em um arquivo só: um zip com um MP3 por instrumento e o ensaio.json, que leva a cifra, as batidas e o tom.
// Quem recebe abre no app e já ouve; e os MP3 também servem fora dele. Este ajudante comprime as faixas e, na volta, grava as que a tela abriu.
import { createEncoder } from './pecas/mp3.mjs';
import { leFaixa, pastaDe, cabecalhoWav } from './faixa.js';
import { fazZip } from './zip.js';
const TAXA = 44100, B = TAXA * 2, AMOSTRA = 4096;

async function monta({ musica, dados, nomes }) {
  const wasm = await WebAssembly.compile(await (await fetch('./pecas/mp3.wasm')).arrayBuffer()), total = Math.round(dados.dura * TAXA), ids = Object.keys(nomes), arquivos = []; let feito = 0, alto = null;
  for (const id of ids) {
    const mp3 = await createEncoder('audio/mpeg', wasm), partes = []; mp3.configure({ channels: 2, sampleRate: TAXA, vbrQuality: 4 });
    for (let i = 0; i < total; i += B) {
      const n = Math.min(B, total - i), p = await leFaixa(musica, id, i, i + n), e = new Float32Array(n), d = new Float32Array(n);
      for (let k = 0; k < n; k++) { e[k] = p[2 * k] / 32768; d[k] = p[2 * k + 1] / 32768; const v = Math.abs(p[2 * k] + p[2 * k + 1]); if (v > (alto?.v || 0)) alto = { v, id, em: i + k }; }
      partes.push(mp3.encode([e, d]).slice()); feito += n; postMessage({ feito: feito / total / ids.length });
    }
    partes.push(mp3.finalize().slice()); arquivos.push([`${nomes[id]}.mp3`, new Uint8Array(await new Blob(partes).arrayBuffer())]);
  }
  // Cada navegador abre o MP3 com um atraso diferente, de até 30 milésimos. Um pedacinho do som original diz de quanto foi
  let marca = null; if (alto) { const de = Math.max(0, Math.min(total - AMOSTRA, alto.em - AMOSTRA / 2)), n = Math.min(AMOSTRA, total); const p = await leFaixa(musica, alto.id, de, de + n); marca = { id: alto.id, de, som: Array.from({ length: n }, (_, i) => p[2 * i] + p[2 * i + 1] >> 1) }; }
  return fazZip([['ensaio.json', new TextEncoder().encode(JSON.stringify({ app: 'ensaio-rbk', versao: 1, ...dados, amostras: total, nomes, marca }))], ...arquivos]);
}

async function grava({ musica, id, esq, dir, desvio, total }) {
  const s = await (await (await pastaDe(musica, true)).getFileHandle(id + '.wav', { create: true })).createSyncAccessHandle();
  try {
    s.truncate(0); s.write(cabecalhoWav(total), { at: 0 }); const q = v => Math.round(Math.max(-1, Math.min(1, v || 0)) * 32767);
    for (let i = 0; i < total; i += B) { const n = Math.min(B, total - i), p = new Int16Array(2 * n); for (let k = 0; k < n; k++) { p[2 * k] = q(esq[i + k + desvio]); p[2 * k + 1] = q(dir[i + k + desvio]); } s.write(p, { at: 44 + i * 4 }); }
    s.flush();
  } finally { s.close(); }
}

onmessage = async ({ data: d }) => { try { if (d.esq) { await grava(d); postMessage({ gravou: 1 }); } else postMessage({ arquivo: await monta(d) }); } catch (e) { postMessage({ erro: String(e?.message || e) }); } };
