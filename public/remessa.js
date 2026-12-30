// O envio de uma música por link: prepara as trilhas, sobe uma vez e cria o link. Usado pelo Enviar, no app, e pelo acesso criado na área de ADM.
import { fazZip } from './zip.js';
import { nomeDoArquivo } from './nome.js';
import { autoriza, sobe, criaLink } from './envia.js';
import { novaChave, tranca } from './sigilo.js';
import { pastaDe } from './faixa.js';
const TAXA = 44100, DIA = 864e5;
export const PRAZO = 7 * DIA, PEDACO = TAXA * 10, ANTES = 4608; // PEDACO e ANTES são os mesmos do pacote.js
export const FIXAS = ['voz', 'bateria', 'baixo', 'guitarra', 'piano', 'outros'];
export const durou = m => m.corte ? m.corte[1] - m.corte[0] : m.dura;
export const jaSubiu = nuvem => !!nuvem && Date.now() - nuvem.quando < DIA; // no mesmo dia, outro link da música usa as trilhas que já subiram
const mega = b => (b / 1e6).toFixed(1).replace('.', ',');

// O que vai junto com a música. Fica de fora o que só vale neste aparelho
export const paraFora = m => { const { id, quando, pronta, salva, volumes, extras, destaque, nuvem, veio, ate, ficou, demo, jeito, outra, privada, ...dados } = m; if (dados.pulso?.auto) { const { auto, ...pulso } = dados.pulso; dados.pulso = pulso; } return dados.minhas ? { ...dados, minhas: inteiras(dados.minhas, Math.round(m.dura * TAXA)) } : dados; };
// A trilha autoral sai já no lugar dela, do começo ao fim da música
const inteiras = (minhas, amostras) => Object.fromEntries(Object.entries(minhas).map(([id, t]) => [id, { nome: t.nome, desloc: 0, amostras }]));
/* Quem recebe um link ganha a música como ela ficou: só o pedaço que sobrou do corte sobe, e a cifra, as batidas e a letra contam a partir dele */
export function recorta(d) {
  if (!d.corte) return d; const { corte: [a, b], ...x } = d, h = t => +Math.max(0, t - a).toFixed(3), dentro = t => t >= a - .05 && t < b; x.dura = Math.round((b - a) * TAXA) / TAXA;
  if (d.minhas) x.minhas = inteiras(d.minhas, Math.round(x.dura * TAXA));
  if (d.acordes) x.acordes = d.acordes.filter(([t], i) => t < b && (d.acordes[i + 1]?.[0] ?? d.dura) > a).map(([t, ...r]) => [h(t), ...r]);
  if (d.pulso) x.pulso = { ...d.pulso, lista: d.pulso.lista.filter(p => dentro(p[0])).map(([t, um]) => [h(t), um]), duvida: d.pulso.duvida?.filter(([p, z]) => p < b && z > a).map(([p, z]) => [h(p), h(Math.min(b, z))]) };
  if (d.partes) x.partes = d.partes.filter(p => dentro(p[0])).map(([t, ...resto]) => [h(t), ...resto]);
  if (d.letra) x.letra = { ...d.letra, linhas: d.letra.linhas.map(l => l.filter(p => dentro(p[0])).map(([t, ...r]) => [h(t), ...r])).filter(l => l.length), ...(d.letra.ouvidas && { ouvidas: d.letra.ouvidas.filter(p => dentro(p[0])).map(([t, z, p]) => [h(t), h(z), p]) }) };
  return x;
}
/* O pacote pronto fica guardado junto da música, em link.zip, para o próximo Enviar só subir. A marca diz de que versão da música ele é:
   se o corte ou uma trilha autoral mudou, ele não serve mais */
const marcaDe = m => JSON.stringify([1, m.corte || 0, Object.entries(m.minhas || {}).map(([id, t]) => [id, t.desloc, t.amostras])]);
async function guardado(m) {
  try {
    const b = await (await (await (await pastaDe(m.id)).getFileHandle('link.zip')).getFile()).arrayBuffer(), v = new DataView(b); if (v.getUint32(b.byteLength - 22, true) !== 0x06054b50) return null; // parou no meio
    const de = 30 + v.getUint16(26, true), { marca } = JSON.parse(new TextDecoder().decode(new Uint8Array(b, de, v.getUint32(18, true)))); return marca === marcaDe(m) ? new Blob([b], { type: 'application/zip' }) : null;
  } catch { return null; }
}
export const guardaPacote = (musica, guarda, nome) => new Promise(ok => { const w = new Worker('pacote.js', { type: 'module' }), fim = certo => { w.terminate(); ok(certo); }; w.onerror = () => fim(false); w.onmessage = ({ data: d }) => { if (d.erro) console.warn(d.erro); fim(!d.erro); }; w.postMessage({ musica, guarda, nome }); });
// Quantos ajudantes trabalham quando a pessoa está esperando. Um núcleo fica livre, para a música que está tocando não falhar
export const TODOS = Math.max(1, Math.min(globalThis.matchMedia?.('(pointer:coarse)').matches ? 3 : 6, (navigator.hardwareConcurrency || 2) - 1));
/* Vários ajudantes comprimindo pedaços de 10 segundos ao mesmo tempo. cada: o que vai para o pacote.js, com total em amostras.
   Devolve { feito, pronto: promessa dos arquivos na ordem, usa(quantos ajudantes), larga(motivo) } */
export function esteira({ total, ...cada }) {
  const vezes = Math.ceil(total / PEDACO), partes = [], ws = new Set(); let quantos = 0, n = 0, vez = 0, parou = false, ok, nao;
  const falha = e => { parou = true; ws.forEach(w => w.terminate()); ws.clear(); nao(e); };
  const anda = w => { if (vez >= vezes || ws.size > quantos) { w.terminate(); ws.delete(w); } else w.postMessage({ k: vez++, dura: total / TAXA, ...cada }); };
  const abre = () => {
    const w = new Worker('pacote.js', { type: 'module' }); ws.add(w); w.onerror = e => falha(new Error(e.message || 'O ajudante não abriu'));
    w.onmessage = ({ data: d }) => { if (d.erro) return falha(new Error(d.erro)); partes[d.k] = d.arquivos; eu.feito = ++n / vezes; eu.anda?.(); anda(w); if (n === vezes) ok(partes.flat()); }; anda(w);
  };
  const eu = { feito: 0, larga: (e = new DOMException('', 'AbortError')) => falha(e), usa: q => { quantos = q; if (!parou) while (ws.size < quantos && vez < vezes) abre(); }, pronto: new Promise((a, b) => { ok = a; nao = b; }) };
  eu.pronto.catch(() => {}); return eu;
}
/* Comprime as trilhas para um link. Nada sai do aparelho aqui. Devolve { feito, pronto: promessa do arquivo,
   guardou: promessa que diz se ficou guardado, serve(m), usa(quantos ajudantes), larga }.
   antes: o que esperar se for preciso comprimir, porque no celular as faixas inteiras podem não estar abertas */
export function prepara(m, quantos = TODOS, antes) {
  const { minhas } = m, marca = marcaDe(m), total = Math.round(durou(m) * TAXA), e = esteira({ musica: m.id, ini: Math.round((m.corte?.[0] || 0) * TAXA), total, ids: [...FIXAS, ...Object.keys(minhas || {})], minhas }); let abriu = false;
  e.anda = () => { eu.feito = e.feito; eu.anda?.(); };
  const eu = { feito: 0, usa: q => { quantos = q; if (abriu) e.usa(q); }, serve: x => x.id === m.id && marcaDe(x) === marca, larga: () => e.larga() };
  eu.pronto = guardado(m).then(async b => {
    if (b) { eu.feito = 1; eu.guardou = Promise.resolve(true); return b; } await antes?.(); abriu = true; e.usa(quantos); const partes = await e.pronto;
    const arquivo = fazZip([['ensaio.json', new TextEncoder().encode(JSON.stringify({ app: 'ensaio-rbk', link: 1, amostras: total, marca }))], ...partes]); eu.guardou = guardaPacote(m.id, arquivo, 'link.zip'); return arquivo;
  }); eu.pronto.catch(() => {}); return eu;
}
/* Põe a música em uma sala. As trilhas e os dados sobem trancados, sem link público: só abre quem recebe a chave da sala. Cada vez que a música entra em uma sala, a chave é outra */
export async function fazPrivado({ musica, trilhas, antes, mix, signal, passo }) {
  passo('Preparando as trilhas', null); const tela = await navigator.wakeLock?.request('screen').catch(() => null);
  try {
    const p = trilhas(); p.anda = () => passo(`Preparando as trilhas: ${Math.round(p.feito * 100)}%`, p.feito * .2); p.anda(); const chave = novaChave(), arquivo = await tranca(await p.pronto, chave); signal.throwIfAborted();
    const manda = async (b, anda) => { const vaga = await autoriza(b.size, signal, true); await sobe(b, vaga, anda, signal); return vaga.id; };
    passo('Enviando as trilhas', .2); const id = await manda(arquivo, f => passo(`Enviando as trilhas: ${mega(arquivo.size * f)} de ${mega(arquivo.size)} MB`, .2 + f * .78)); p.larga(); await antes?.();
    passo('Colocando na sala', null); const m = musica(), dados = recorta(paraFora(m)), caixa = await manda(await tranca(new Blob([JSON.stringify({ dados, mix })]), chave), () => {});
    return { link: novaChave().slice(0, 12), id, dados: caixa, chave, titulo: nomeDoArquivo(m, ''), dura: dados.dura };
  } finally { tela?.release().catch(() => {}); }
}
/* Sobe o que falta e cria o link. musica: função que devolve a música como está guardada agora; trilhas: função que devolve o preparo;
   antes: o que esperar para criar o link; subiu: guarda onde as trilhas ficaram; passo(texto, feito de 0 a 1 ou null) */
export async function fazLink({ musica, trilhas, antes, subiu, mix, fim, signal, passo }) {
  passo('Preparando as trilhas', null); const tela = await navigator.wakeLock?.request('screen').catch(() => null); // tela apagada no meio corta o envio
  const cria = async nuvem => { await antes?.(); const m = musica(); return criaLink({ id: nuvem.id, subiu: nuvem.quando, titulo: nomeDoArquivo(m, fim), dados: recorta(paraFora(m)), mix, fim }, signal); };
  try {
    let { nuvem } = musica(), link; if (!jaSubiu(nuvem)) {
      const p = trilhas(); p.anda = () => passo(`Preparando as trilhas: ${Math.round(p.feito * 100)}%`, p.feito * .2); p.anda(); const arquivo = await p.pronto; signal.throwIfAborted();
      passo('Enviando as trilhas', .2); const vaga = await autoriza(arquivo.size, signal); nuvem = { id: vaga.id, quando: Date.now() }; link = cria(nuvem); link.catch(() => {});
      await sobe(arquivo, vaga, f => passo(`Enviando as trilhas: ${mega(arquivo.size * f)} de ${mega(arquivo.size)} MB`, .2 + f * .8), signal); p.larga(); subiu(nuvem);
    }
    passo('Criando o link', null); return { link: await (link || cria(nuvem)), ate: nuvem.quando + PRAZO };
  } finally { tela?.release().catch(() => {}); }
}
