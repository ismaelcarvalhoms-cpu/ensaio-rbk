// A mesma música mexida em dois aparelhos. Junta as duas versões a partir da última que os dois conheciam:
// o que só um mudou, vale; o que os dois mudaram, vale o mais novo, e o outro não se perde: fica em "outra", para a pessoa trocar.
import { daPessoa } from './revisa.js';
const FICA = new Set(['id', 'pronta', 'salva', 'nuvem', 'veio', 'ate', 'ficou', 'demo', 'privada']); // só valem neste aparelho
const SOZINHO = new Set(['acordes', 'tom', 'semPulso', 'semVoz', 'semPartes', 'partesDe', 'levou', 'modo', 'quando', 'nomeou', 'arquivo', 'dura', 'outra']); // o app acha sozinho: a pessoa não perde nada se vier do outro
const arruma = x => Array.isArray(x) ? x.map(v => v === undefined ? null : arruma(v)) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).filter(k => x[k] !== undefined).sort().map(k => [k, arruma(x[k])])) : x;
export const texto = x => JSON.stringify(arruma(x)) ?? '', igual = (a, b) => texto(a) === texto(b);
export const campos = m => Object.fromEntries(Object.entries(m).filter(([k, v]) => !FICA.has(k) && v !== undefined));
export const poe = (m, d) => ({ ...Object.fromEntries(Object.entries(m).filter(([k]) => FICA.has(k))), ...campos(d) }); // os campos novos no lugar dos velhos, sem mexer no que é do aparelho
const semNada = v => v === undefined || v === null || v === false || v === '' || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Object.keys(v).length);

/* Listas com nome ou código: o que um pôs, entra; o que um tirou, sai; mudado nos dois, vale o mais novo */
export function juntaMapa(base = {}, meu = {}, deles = {}, meuVale) {
  const sai = {}; for (const k of new Set([...Object.keys(deles), ...Object.keys(meu)])) {
    const b = base[k], m = meu[k], d = deles[k], v = igual(m, b) ? d : igual(d, b) || igual(d, m) ? m : m === undefined ? d : d === undefined ? m : meuVale ? m : d; if (v !== undefined) sai[k] = v; // um tirou e o outro mudou: fica
  } return sai;
}
const porChave = (l, k) => Object.fromEntries((Array.isArray(l) ? l : []).map(x => [x[k], x]));
export const juntaLista = (base, meu, deles, meuVale, k = 'id') => Object.values(juntaMapa(porChave(base, k), porChave(meu, k), porChave(deles, k), meuVale));

/* Devolve { fica: a música junta, perdeu: o que ficou de fora, ou null }. meuVale: o deste aparelho é o mais novo */
export function junta(base, meu, deles, meuVale) {
  const fica = {}, perdeu = {}, b = base || {};
  for (const k of new Set([...Object.keys(deles), ...Object.keys(meu)])) {
    const m = meu[k], d = deles[k]; let v;
    if (igual(m, d)) v = d; else if (k === 'minhas' || k === 'falasMinhas') v = juntaMapa(b[k], m, d, meuVale); else if (k === 'mixes') v = juntaLista(b.mixes, m, d, meuVale, 'nome');
    else if (base && igual(m, b[k])) v = d; else if (base && igual(d, b[k])) v = m;
    else if (k === 'acordes' && !meu.minhaCifra !== !deles.minhaCifra) v = meu.minhaCifra ? m : d; // só um corrigiu a cifra à mão
    else if (SOZINHO.has(k) && !(k === 'acordes' && meu.minhaCifra)) v = d === undefined ? m : d;
    else if (k === 'pulso' && !(daPessoa(m) && daPessoa(d))) v = daPessoa(m) ? m : daPessoa(d) ? d : m && (m.v || 0) > (d?.v || 0) ? m : d || m; // só um corrigiu o metrônomo à mão: é esse. Nenhum corrigiu: o da inteligência mais nova
    else if ((k === 'partes' || k === 'minhasPartes') && !meu.minhasPartes !== !deles.minhasPartes) v = meu.minhasPartes ? m : d; // só um arrumou as partes à mão
    else if (k === 'partes' && !meu.minhasPartes) v = parseFloat(deles.partesDe) > (parseFloat(meu.partesDe) || 0) || m === undefined ? d ?? m : m; // as duas o app achou sozinho: não é escolha da pessoa
    else if (!base && (semNada(m) || semNada(d))) v = semNada(m) ? d : m; else { v = meuVale ? m : d; perdeu[k] = (meuVale ? d : m) ?? null; }
    if (v !== undefined && !(['minhas', 'mixes', 'falasMinhas'].includes(k) && semNada(v))) fica[k] = v;
  }
  return { fica, perdeu: Object.keys(perdeu).length ? perdeu : null };
}
/* Os repertórios, música por música. em, falhou e solto são da leitura do portal, que cada aparelho faz sozinho: não contam como mudança */
export const semLeitura = l => (Array.isArray(l) ? l : []).map(({ em, falhou, solto, ...r }) => r);
// A mesma música pode entrar duas vezes no repertório: a segunda leva o número dela
const quais = l => { const n = {}; return l.map(m => { const k = m.id || `${m.titulo}|${m.artista}`; n[k] = (n[k] || 0) + 1; return n[k] > 1 ? `${k}#${n[k]}` : k; }); };
export function juntaRepertorios(base, meus, deles) {
  const B = porChave(base, 'id'), M = porChave(meus, 'id'), D = porChave(deles, 'id'), sai = juntaMapa(B, M, D, true);
  for (const id in sai) {
    const b = B[id], m = M[id], d = D[id]; if (!m || !d || igual(m, d) || igual(m, b) || igual(d, b)) continue; const { musicas: bm = [], ...br } = b || {}, { musicas: mm = [], ...mr } = m, { musicas: dm = [], ...dr } = d;
    const por = l => { const k = quais(l); return Object.fromEntries(l.map((x, i) => [k[i], x])); }, J = juntaMapa(por(bm), por(mm), por(dm), true), pm = por(mm), pd = por(dm), pb = por(bm); for (const k in J) if (pm[k] && pd[k]) J[k] = juntaMapa(pb[k], pm[k], pd[k], true);
    const ordem = [...new Set([...igual(quais(mm), quais(bm)) ? [...quais(dm), ...quais(mm)] : [...quais(mm), ...quais(dm)]])]; sai[id] = { ...juntaMapa(br, mr, dr, true), musicas: ordem.filter(k => J[k]).map(k => J[k]) };
  }
  return Object.values(sai);
}
