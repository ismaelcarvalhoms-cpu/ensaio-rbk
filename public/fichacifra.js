// A letra e a cifra que vêm do portal, dentro da sala de ensaio e na música aberta: monta as linhas, muda o tom e diz em que segundo cada linha passa.
// O texto fica como veio. Quem edita é o portal, ou a tela Repertórios de cada pessoa.
import { lerCifra, tomDaCifra, linhaDeAcordes, limpaCol, ehAcorde, semTom, raiz, TONS, TONS_M } from './cifrada.js';
import { caminho, casa, escolheTempos } from './anda.js';
import { TIPOS } from './acordes.js';
const menor = t => /^[A-G][#b]?m(?!aj)/.test(t || '');
export const andaTom = (t, n) => semTom(raiz(t)) < 0 ? '' : (menor(t) ? TONS_M : TONS)[(semTom(raiz(t)) + n + 120) % 12];
/* As linhas da folha: { k: 'parte', 'par', 'acordes', 'letra', 'tab' ou 'vazio', t, p }. meios: quanto a cifra anda desde o que está escrito */
export function linhasDaFicha({ cifra, letra }, meios = 0) {
  if (!cifra) return (letra || '').split('\n').map(l => l.trim()).map(t => t ? /^\[[^\]]+\]$/.test(t) ? { k: 'parte', t: t.slice(1, -1) } : { k: 'letra', t } : { k: 'vazio' });
  const de = tomDaCifra(cifra), n = (meios % 12 + 12) % 12; return lerCifra(cifra, de, n ? andaTom(de, n) : de).flatMap(l => { const c = l.k === 'acordes' && /^\s*\[([^\]]+)\]\s*(\S.*)$/.exec(l.t); return c ? [{ k: 'parte', t: c[1] }, { k: 'acordes', t: c[2] }] : [l]; });
}
export const cantada = l => l.k === 'par' ? l.p.map(p => p.map(q => q[1]).join('')).join('') : l.k === 'letra' ? l.t : '';
/* Quantos meios-tons separam a cifra escrita da gravação: compara os acordes escritos com os que o app ouviu ([segundo, nota, tipo, ...]). 0 quando não dá para saber */
export function meiosAteOSom(cifra, acordes, dura) {
  const escrita = new Float64Array(24), som = new Float64Array(24); for (const l of (cifra || '').split('\n')) if (linhaDeAcordes(l)) for (const x of l.replace(/\[[^\]]*\]/g, ' ').trim().split(/\s+/).map(limpaCol)) if (ehAcorde(x)) escrita[semTom(raiz(x)) + (menor(x) ? 12 : 0)]++;
  (acordes || []).forEach(([t, f, tipo], i) => { if (f >= 0) som[f + (/^m(?!aj)/.test(typeof tipo === 'string' ? tipo : TIPOS[tipo]?.[0] || '') ? 12 : 0)] += Math.max(0, (acordes[i + 1]?.[0] ?? dura) - t); });
  let melhor = 0, nota = 0; for (let n = 0; n < 12; n++) { let s = 0; for (let k = 0; k < 24; k++) if (escrita[k]) s += Math.sqrt(escrita[k]) * Math.sqrt(som[(k % 12 + n) % 12 + (k > 11 ? 12 : 0)]); if (s > nota * 1.0001) { nota = s; melhor = n; } } return melhor > 6 ? melhor - 12 : melhor;
}
/* Os segundos de cada linha: primeiro pela letra que o app ouviu nesta gravação ([[[hora, palavra], ...], ...]), depois pelas gravações do LRCLIB. [] quando nenhuma serve */
const relogio = t => `[${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}]`;
export function temposDaFicha(ficha, { ouvida, achados, dura }) {
  const textos = linhasDaFicha(ficha).map(cantada), c = ouvida?.length && casa(textos, ouvida.filter(l => l.length).map(l => relogio(l[0][0]) + l.map(p => p[1]).join(' ')).join('\n')); if (c && c.certo >= .5 && c.pontos.length > 3) return c.pontos;
  return achados && escolheTempos(textos, achados, dura) || [];
}
/* O caminho da folha pela música. certa: os tempos são desta gravação; sem eles, as linhas só dividem a música por igual */
export const rotaDaFicha = (linhas, dura, tempos) => ({ certa: tempos?.length > 1, ...caminho(linhas.map(l => l.k === 'parte' || l.k === 'vazio' ? '' : 'x'), dura, tempos) });
export function desenhaLinha(l, cria) {
  const d = cria('div', '', 'verso'); if (l.k === 'vazio') d.classList.add('vazio'); else if (l.k === 'parte') { d.classList.add('fParte'); d.append(cria('span', l.t)); } else if (l.k === 'tab') { d.classList.add('tab'); d.textContent = l.t; }
  else if (l.k === 'acordes') { d.classList.add('so'); d.append(...l.t.trim().split(/\s+/).map(a => cria('span', a, 'ac'))); } else if (l.k !== 'par') d.textContent = l.t;
  else for (const palavra of l.p) { const w = cria('span', '', 'fPal'); for (const [a, t] of palavra) { const p = cria('span', '', 'pal'), c = cria('span', '', 'acs'); if (a) c.append(cria('span', a, 'ac')); p.append(c, cria('span', t.trimEnd() || '\u00a0')); if (/\s$/.test(t)) p.classList.add('fEspaco'); w.append(p); } d.append(w); }
  return d;
}
