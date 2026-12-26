// A música pronta em um arquivo só: um zip com um MP3 por instrumento e o ensaio.json, que leva a cifra, as batidas e o tom.
// Quem recebe abre no app e já ouve; e os MP3 também servem fora dele. Este ajudante comprime as faixas e, na volta, grava as que a tela abriu.
import { createEncoder } from './pecas/mp3.mjs';
import { leNoTempo, pastaDe, cabecalhoWav } from './faixa.js';
import { fazZip } from './zip.js';
const TAXA = 44100, B = TAXA * 2, AMOSTRA = 4096;

async function monta({ musica, dados, nomes, minhas }) {
  const wasm = await WebAssembly.compile(await (await fetch('./pecas/mp3.wasm')).arrayBuffer()), total = Math.round(dados.dura * TAXA), ids = Object.keys(nomes), arquivos = []; let feito = 0, alto = null;
  for (const id of ids) {
    const mp3 = await createEncoder('audio/mpeg', wasm), partes = []; mp3.configure({ channels: 2, sampleRate: TAXA, vbrQuality: 4 });
    for (let i = 0; i < total; i += B) {
      const n = Math.min(B, total - i), p = await leNoTempo(musica, id, minhas, i, i + n), e = new Float32Array(n), d = new Float32Array(n);
      for (let k = 0; k < n; k++) { e[k] = p[2 * k] / 32768; d[k] = p[2 * k + 1] / 32768; const v = Math.abs(p[2 * k] + p[2 * k + 1]); if (v > (alto?.v || 0)) alto = { v, id, em: i + k }; }
      partes.push(mp3.encode([e, d]).slice()); feito += n; postMessage({ feito: feito / total / ids.length });
    }
    partes.push(mp3.finalize().slice()); arquivos.push([`${nomes[id]}.mp3`, new Uint8Array(await new Blob(partes).arrayBuffer())]);
  }
  // Cada navegador abre o MP3 com um atraso diferente, de até 30 milésimos. Um pedacinho do som original diz de quanto foi
  let marca = null; if (alto) { const de = Math.max(0, Math.min(total - AMOSTRA, alto.em - AMOSTRA / 2)), n = Math.min(AMOSTRA, total); const p = await leNoTempo(musica, alto.id, minhas, de, de + n); marca = { id: alto.id, de, som: Array.from({ length: n }, (_, i) => p[2 * i] + p[2 * i + 1] >> 1) }; }
  return fazZip([['ensaio.json', new TextEncoder().encode(JSON.stringify({ app: 'ensaio-rbk', versao: 1, ...dados, amostras: total, nomes, marca }))], ...arquivos]);
}

/* O pacote do link. A mesma música, em pedaços de 10 segundos na ordem em que tocam: quem recebe começa a ouvir com o primeiro, sem esperar o resto.
   Cada pedaço leva uma sobra antes e outra depois, porque o MP3 estraga as pontas, e uma marca do som original para acertar o atraso do navegador */
const PEDACO = TAXA * 10, ANTES = 4608, DEPOIS = 2304, MARCA = 1024;
const MUDO = 33; // abaixo de -60 dB ninguém ouve: a faixa vai vazia e volta como silêncio
// cofre: é a cópia que fica no lugar das faixas inteiras, no celular e no Drive, e por isso vai na qualidade em que não se ouve diferença
// Vários ajudantes preparam o pacote ao mesmo tempo. Cada um faz o pedaço k que o remessa.js pedir, entrega e espera o próximo.
// ini e dura: só o pedaço da música que ficou depois do corte
let prensa = null;
async function pedaco({ k, musica, ini, dura, ids, minhas, cofre }) {
  const mp3 = await (prensa ??= fetch('./pecas/mp3.wasm').then(r => r.arrayBuffer()).then(b => WebAssembly.compile(b)).then(w => createEncoder('audio/mpeg', w))), total = Math.round(dura * TAXA);
  const de = k * PEDACO - ANTES, n = Math.min(PEDACO, total - k * PEDACO) + ANTES + DEPOIS, a = Math.max(0, de), z = Math.min(total, de + n), mp3s = []; let alto = { v: 0 };
  for (const id of ids) {
    const p = await leNoTempo(musica, id, minhas, ini + a, ini + z), e = new Float32Array(n), d = new Float32Array(n); let forte = { v: 0 }, pico = 0;
    for (let i = 0, o = a - de; i < z - a; i++) { e[o + i] = p[2 * i] / 32768; d[o + i] = p[2 * i + 1] / 32768; pico = Math.max(pico, Math.abs(p[2 * i]), Math.abs(p[2 * i + 1])); const v = Math.abs(p[2 * i] + p[2 * i + 1]); if (v > forte.v && o + i >= ANTES && o + i < n - DEPOIS) forte = { v, i }; }
    if (pico < (cofre ? MUDO / 4 : MUDO)) { mp3s.push([`${k}-${id}`, new Uint8Array(0)]); continue; }
    if (forte.v > alto.v) { const m = Math.max(0, Math.min(z - a - MARCA, forte.i - MARCA / 2)); alto = { v: forte.v, id, em: m + a - de, som: Int16Array.from({ length: MARCA }, (_, x) => (p[2 * (m + x)] || 0) + (p[2 * (m + x) + 1] || 0) >> 1) }; }
    mp3.configure({ channels: 2, sampleRate: TAXA, vbrQuality: cofre ? 2 : id === 'baixo' ? 6 : 5 }); const partes = [mp3.encode([e, d]).slice(), mp3.finalize().slice()]; mp3s.push([`${k}-${id}`, new Uint8Array(await new Blob(partes).arrayBuffer())]);
  }
  postMessage({ k, arquivos: [[`${k}-marca`, new TextEncoder().encode(JSON.stringify(alto.id ? { id: alto.id, em: alto.em, som: [...alto.som] } : null))], ...mp3s] });
}

// Guarda um pacote pronto junto da música. Sem espaço, fica sem
async function guardaPacote({ musica, guarda, nome }) {
  const pasta = await pastaDe(musica, true), s = await (await pasta.getFileHandle(nome, { create: true })).createSyncAccessHandle(); let certo = false;
  try { s.truncate(0); const b = new Uint8Array(await guarda.arrayBuffer()); certo = s.write(b, { at: 0 }) === b.length; s.flush(); } finally { s.close(); if (!certo) await pasta.removeEntry(nome); } if (!certo) throw new Error('quota');
}

// Um pedaço de pacote que está chegando do Drive: fica logo no aparelho, para a descida continuar daqui se o app fechar
async function recebe({ musica, nome, descida, em }) {
  const s = await (await (await pastaDe(musica, true)).getFileHandle(nome, { create: true })).createSyncAccessHandle();
  try { if (!em) s.truncate(0); if (s.write(descida, { at: em }) !== descida.length) throw new Error('quota'); s.flush(); } finally { s.close(); }
}

// Grava um pedaço de cada faixa a partir da amostra "em". O primeiro pedaço cria o arquivo
async function grava({ musica, faixas, desvio, total, em = 0, n: quantas = total }) {
  const pasta = await pastaDe(musica, true), q = v => Math.round(Math.max(-1, Math.min(1, v || 0)) * 32767);
  for (const [id, [esq, dir]] of Object.entries(faixas)) {
    const s = await (await pasta.getFileHandle(id + '.wav', { create: true })).createSyncAccessHandle();
    try {
      if (!em) { s.truncate(0); s.write(cabecalhoWav(total), { at: 0 }); }
      for (let i = 0; i < quantas; i += B) { const n = Math.min(B, quantas - i), p = new Int16Array(2 * n); for (let k = 0; k < n; k++) { p[2 * k] = q(esq[i + k + desvio]); p[2 * k + 1] = q(dir[i + k + desvio]); } if (s.write(p, { at: 44 + (em + i) * 4 }) !== n * 4) throw new Error('quota'); }
      s.flush();
    } finally { s.close(); }
  }
}

onmessage = async ({ data: d }) => { try { if (d.faixas) { await grava(d); postMessage({ gravou: 1 }); } else if (d.descida) { await recebe(d); postMessage({ gravou: 1 }); } else if ('k' in d) await pedaco(d); else if (d.guarda) { await guardaPacote(d); postMessage({ gravou: 1 }); } else postMessage({ arquivo: await monta(d) }); } catch (e) { postMessage({ erro: String(e?.message || e) }); } };
