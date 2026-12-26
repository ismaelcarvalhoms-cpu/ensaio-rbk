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
/* A descida de um pacote do Drive. Grava no aparelho à medida que chega, sem depender de a música estar aberta. Se o app fechar no meio, a próxima
   continua do ponto em que parou: a marca diz de qual arquivo do Drive é o pedaço que ficou. Uma descida por pacote; quem pedir de novo entra na mesma */
const descidas = new Map(), LOTE = 512 * 1024, MARCAS = 'ensaio-descidas', marcas = () => { try { return JSON.parse(localStorage.getItem(MARCAS)) || {}; } catch { return {}; } };
const marca1 = (k, arq) => { const { [k]: _, ...l } = marcas(); try { localStorage.setItem(MARCAS, JSON.stringify(arq ? { ...l, [k]: arq } : l)); } catch {} };
export const metades = () => [...new Set(Object.keys(marcas()).map(k => k.split('/')[0]))]; // as músicas que ficaram com um pedaço
export const esqueceMetades = id => { for (const k in marcas()) if (k.startsWith(`${id}/`)) marca1(k, null); };
// Para as descidas, de uma música ou de todas menos uma. O que já desceu fica
export const paraDescidas = (qual, menos) => Promise.all([...descidas.values()].filter(d => menos ? d.id !== qual : d.id === qual).map(d => { d.corta.abort(); return d.pronto.catch(() => {}); }));
function desce(m, nome, doDrive, anda) {
  const k = `${m.id}/${nome}`; let d = descidas.get(k); if (d) { if (anda) d.andam.add(anda); return d; }
  d = { id: m.id, tem: 0, tamanho: 0, fim: false, corta: new AbortController(), esperam: new Set(), andam: new Set(anda ? [anda] : []) }; descidas.set(k, d); let comecou, naoComecou; d.comecou = new Promise((a, b) => { comecou = a; naoComecou = b; }); d.comecou.catch(() => {});
  const avisa = () => { for (const f of d.esperam) f(); d.esperam.clear(); for (const f of d.andam) f(d.tem / d.tamanho); };
  d.pronto = (async () => {
    const w = new Worker('pacote.js', { type: 'module' }), grava = (descida, em) => new Promise((ok, nao) => { w.onerror = e => nao(new Error(e.message || 'O ajudante não abriu')); w.onmessage = ({ data: r }) => r.erro ? nao(new Error(r.erro)) : ok(); w.postMessage({ musica: m.id, nome: `${nome}.zip`, descida, em }, [descida.buffer]); });
    try {
      const pasta = await pastaDe(m.id, true), f = await doDrive(nome, d.corta.signal, { arq: marcas()[k], tem: await tamanho(pasta, `${nome}.zip`) }); if (!f) throw Object.assign(new Error('O som não está no Drive'), { codigo: 'semsom' });
      d.corta.signal.throwIfAborted(); d.tamanho = f.tamanho; d.tem = f.de; marca1(k, f.arq); comecou(); avisa(); const l = f.corrente.getReader(); let lote = [], n = 0;
      for (;;) {
        const { done, value } = await l.read(); if (value) { lote.push(value); n += value.length; }
        if (n >= LOTE || (done && n)) { const x = new Uint8Array(n); let em = 0; for (const p of lote) { x.set(p, em); em += p.length; } await grava(x, d.tem); d.tem += n; lote = []; n = 0; avisa(); } if (done) break;
      }
      if (d.tem !== d.tamanho) throw new Error('download incompleto'); marca1(k, null); if (!await pacote(m, nome)) { await tiraPacote(m.id, nome); throw new Error('download estragado'); }
    } catch (e) { d.erro = e; naoComecou(e); throw e; } finally { w.terminate(); d.fim = true; descidas.delete(k); avisa(); }
  })(); d.pronto.catch(() => {}); return d;
}
// Lê o pacote do aparelho enquanto ele ainda desce
function leDescida(m, nome, d) {
  let em = 0; return new ReadableStream({ async pull(c) {
    while (em >= d.tem && !d.fim) await new Promise(ok => d.esperam.add(ok)); if (em >= d.tem) return d.erro ? c.error(d.erro) : c.close();
    for (let vez = 0; ; vez++) try { const b = new Uint8Array(await (await (await (await pastaDe(m.id)).getFileHandle(`${nome}.zip`)).getFile()).slice(em, Math.min(d.tem, em + LOTE)).arrayBuffer()); if (!b.length) throw new Error('A leitura falhou'); em += b.length; return c.enqueue(b); } catch (e) { if (vez > 8) return c.error(e); await new Promise(ok => setTimeout(ok, 25 * (vez + 1))); } // o arquivo mudou no meio da leitura
  } }, { highWaterMark: 0 });
}
/* Abre as faixas que faltam, do cofre ou de fora. doDrive(nome, sinal, antes): devolve { corrente, tamanho, de, arq }, ou nada; guarda: o pacote que vem de fora também fica no aparelho.
   As trilhas autorais vão na frente: quando o primeiro pedaço das outras chega, já dá para tocar tudo junto */
export async function abreFaixas(m, { parou = () => false, sinal, doDrive, guarda = false, pedaco } = {}) {
  const pasta = await pastaDe(m.id, true), [som, ...minhas] = pacotesDe(m); for (const p of [...minhas, som]) {
    const [nome, ids, amostras] = p; if (parou()) return false; if (await inteiro(pasta, p)) { if (p === som) await pedaco?.(amostras, 1); continue; }
    const f = await pacote(m, nome); let corrente = f?.stream(), total = f?.size;
    if (!f && doDrive && guarda) { const d = desce(m, nome, doDrive); await d.comecou; corrente = leDescida(m, nome, d); total = d.tamanho; } else if (!f) { const fora = await doDrive?.(nome, sinal); corrente = fora?.corrente; total = fora?.tamanho; }
    if (!corrente) throw Object.assign(new Error('O som não está neste aparelho'), { codigo: 'semsom' });
    await desembrulha({ musica: m.id, fonte: { corrente, tamanho: total }, ids, parou, pedaco: p === som ? pedaco : undefined, comeca: n => { if (n !== amostras) throw new Error('download estragado'); } }); if (parou()) return false;
  }
  return true;
}
// Só guarda os pacotes que faltam, sem abrir: a música fica pronta para tocar sem internet
export async function traz(m, doDrive, anda) { for (const [nome] of pacotesDe(m)) if (!await pacote(m, nome)) await desce(m, nome, doDrive, anda).pronto; }
