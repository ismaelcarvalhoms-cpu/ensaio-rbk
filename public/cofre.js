// O cofre: a música em um pacote pequeno, no lugar das faixas inteiras. Quatro minutos caem de uns 250 MB para uns 30 MB.
// som.zip leva as seis trilhas separadas e nunca muda; cada trilha autoral tem o seu, com o código dela. São os mesmos arquivos que vão para o Drive.
// Para tocar, as faixas são abertas de novo no aparelho, em pedaços de 10 segundos, e o primeiro já toca.
import { fazZip } from './zip.js';
import { noCaminho, achaDesvio } from './envia.js';
import { pastaDe } from './faixa.js';
import { FIXAS, PEDACO, ANTES, esteira, guardaPacote } from './remessa.js';
const TAXA = 44100;
export const decodifica = bytes => new OfflineAudioContext(2, 1, TAXA).decodeAudioData(bytes); // já sai em 44,1 kHz
// Os pacotes de uma música: [nome, trilhas que leva, amostras]
export const pacotesDe = m => [['som', FIXAS, Math.round(m.dura * TAXA)], ...Object.entries(m.minhas || {}).map(([id, t]) => [id, [id], t.amostras])];
const tamanho = async (pasta, nome) => { try { return (await (await pasta.getFileHandle(nome)).getFile()).size; } catch { return 0; } }, abrePasta = id => pastaDe(id).catch(() => null);

/* As faixas inteiras estão aqui? Uma que parou no meio não conta */
const inteiro = async (pasta, [, ids, amostras]) => { for (const id of ids) if (await tamanho(pasta, `${id}.wav`) !== 44 + amostras * 4) return false; return true; };
export async function temFaixas(m) { const pasta = await abrePasta(m.id); if (!pasta) return false; for (const p of pacotesDe(m)) if (!await inteiro(pasta, p)) return false; return true; }
/* O pacote guardado, ou null. O fim do zip está no lugar só quando ele foi gravado inteiro */
export async function pacote(m, nome) {
  try { const f = await (await (await pastaDe(m.id)).getFileHandle(`${nome}.zip`)).getFile(); return f.size > 22 && new DataView(await f.slice(-22).arrayBuffer()).getUint32(0, true) === 0x06054b50 ? f : null; } catch { return null; }
}
export async function temCofre(m) { let bytes = 0; for (const [nome] of pacotesDe(m)) { const f = await pacote(m, nome); if (!f) return 0; bytes += f.size; } return bytes; }

/* Guarda no cofre o que ainda não está. Precisa das faixas inteiras. sinal: AbortSignal; anda(0 a 1) */
export async function aperta(m, { quantos = 1, anda, sinal } = {}) {
  const faltam = []; for (const p of pacotesDe(m)) if (!await pacote(m, p[0])) faltam.push(p); const tudo = faltam.reduce((s, p) => s + p[1].length * p[2], 0); let feito = 0;
  for (const [nome, ids, total] of faltam) {
    sinal?.throwIfAborted(); const e = esteira({ musica: m.id, ini: 0, total, ids, cofre: true }), corta = () => e.larga(sinal.reason); sinal?.addEventListener('abort', corta); e.anda = () => anda?.((feito + e.feito * ids.length * total) / tudo); e.usa(quantos);
    try {
      const arquivo = fazZip([['ensaio.json', new TextEncoder().encode(JSON.stringify({ app: 'ensaio-rbk', cofre: 1, amostras: total }))], ...await e.pronto]); sinal?.throwIfAborted();
      if (!await guardaPacote(m.id, arquivo, `${nome}.zip`)) throw new Error('quota'); feito += ids.length * total;
    } finally { sinal?.removeEventListener('abort', corta); }
  }
}
/* Libera espaço: tira as faixas inteiras. Só depois de conferir que o cofre está completo. Devolve quantos bytes ficaram, ou 0 se não mexeu */
export async function solta(m) {
  const bytes = await temCofre(m); if (!bytes) return 0; const pasta = await pastaDe(m.id), sai = ['link.zip']; for (const [, ids] of pacotesDe(m)) for (const id of ids) sai.push(`${id}.wav`);
  for (const n of sai) await pasta.removeEntry(n).catch(e => { if (e.name !== 'NotFoundError') throw e; }); return bytes;
}
export const tiraPacote = async (id, nome) => { try { await (await pastaDe(id)).removeEntry(`${nome}.zip`); } catch {} };

/* Abre um pacote no aparelho enquanto ele chega. comeca(amostras): confere antes de gravar; pedaco(até que amostra dá para tocar, quanto já veio) */
export async function desembrulha({ musica, fonte, ids, parou, comeca, pedaco }) {
  const w = new Worker('pacote.js', { type: 'module' }), grava = (d, passa) => new Promise((ok, nao) => { w.onerror = e => nao(new Error(e.message || 'O ajudante não abriu')); w.onmessage = ({ data: r }) => r.erro ? nao(new Error(r.erro)) : ok(); w.postMessage(d, passa); });
  let total = 0, k = 0, marca, desvio = null, faixas = {};
  try {
    for await (const [nome, bytes, veio] of noCaminho(fonte, parou)) {
      if (nome === 'ensaio.json') { total = JSON.parse(new TextDecoder().decode(bytes)).amostras; await comeca?.(total); continue; }
      const i = nome.indexOf('-'), id = nome.slice(i + 1); if (id === 'marca') { marca = JSON.parse(new TextDecoder().decode(bytes)); continue; } if (!ids.includes(id)) continue; if (!(total > 0)) throw new Error('download estragado');
      if (!bytes.length) faixas[id] = [new Float32Array(1), new Float32Array(1)]; else { const som = await decodifica(bytes.buffer), esq = som.getChannelData(0).slice(); faixas[id] = [esq, som.numberOfChannels > 1 ? som.getChannelData(1).slice() : esq.slice()]; }
      if (Object.keys(faixas).length < ids.length) continue;
      desvio = achaDesvio(marca, faixas[marca?.id] || faixas[ids[0]], desvio); const em = k++ * PEDACO, n = Math.min(PEDACO, total - em); if (n <= 0) throw new Error('download estragado');
      await grava({ musica, faixas, desvio: desvio + ANTES, total, em, n }, Object.values(faixas).flat().map(x => x.buffer)); faixas = {}; await pedaco?.(em + n, veio);
    }
    if (!parou() && (!total || k * PEDACO < total)) throw new Error('download incompleto'); return total;
  } finally { w.terminate(); }
}
/* Abre as faixas que faltam, do cofre ou de fora. doDrive(nome): devolve { corrente, tamanho }, ou nada; guarda: deixa também o pacote que veio de fora.
   As trilhas autorais vão na frente: quando o primeiro pedaço das outras chega, já dá para tocar tudo junto */
export async function abreFaixas(m, { parou = () => false, doDrive, guarda = false, pedaco } = {}) {
  const pasta = await pastaDe(m.id, true), [som, ...minhas] = pacotesDe(m); for (const p of [...minhas, som]) {
    const [nome, ids, amostras] = p; if (parou()) return false; if (await inteiro(pasta, p)) { if (p === som) await pedaco?.(amostras, 1); continue; }
    const f = await pacote(m, nome), fora = f ? null : await doDrive?.(nome); if (!f && !fora) throw Object.assign(new Error('O som não está neste aparelho'), { codigo: 'semsom' });
    let corrente = f ? f.stream() : fora.corrente, copia; if (fora && guarda) { let outra; [corrente, outra] = corrente.tee(); copia = new Response(outra).blob().catch(() => null); }
    const veio = await desembrulha({ musica: m.id, fonte: { corrente, tamanho: f?.size || fora.tamanho }, ids, parou, pedaco: p === som ? pedaco : undefined, comeca: n => { if (n !== amostras) throw new Error('download estragado'); } });
    if (parou()) return false; const b = await copia; if (b && b.size === fora.tamanho && veio) await guardaPacote(m.id, b, `${nome}.zip`);
  }
  return true;
}
// Só guarda os pacotes que faltam, sem abrir: a música fica pronta para tocar sem internet
export async function traz(m, doDrive, anda) {
  for (const [nome] of pacotesDe(m)) { if (await pacote(m, nome)) continue; const f = await doDrive(nome); if (!f) throw Object.assign(new Error('O som não está no Drive'), { codigo: 'semsom' });
    let veio = 0; const b = await new Response(f.corrente.pipeThrough(new TransformStream({ transform(x, c) { veio += x.length; anda?.(veio / f.tamanho); c.enqueue(x); } }))).blob(); if (b.size !== f.tamanho) throw new Error('download incompleto'); if (!await guardaPacote(m.id, b, `${nome}.zip`)) throw new Error('quota'); }
}
