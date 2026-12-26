// A tela inicial: as seis trilhas de cada música, desenhadas com o som dela. O desenho é medido uma vez, neste aparelho, e fica guardado.
import { noCaminho } from './envia.js';
import { decodifica, pacote, temFaixas } from './cofre.js';
import { PEDACO, ANTES } from './remessa.js';
const TAXA = 44100, IDS = ['voz', 'bateria', 'baixo', 'guitarra', 'piano', 'outros'], ROTULOS = ['Voz', 'Bateria', 'Baixo', 'Guitar', 'Piano', 'Outros'];
export const COLUNAS = 120;

/* O desenho é um texto curto: uma letra por coluna, de 0 a z, com as seis trilhas em seguida */
export function codifica(forcas) { const maior = Math.max(1e-6, ...forcas.map(f => Math.max(...f))); return forcas.map(f => Array.from(f, v => Math.round(Math.sqrt(Math.max(0, v) / maior) * 35).toString(36)).join('')).join(''); }
export const vale = d => typeof d === 'string' && d.length === 6 * COLUNAS && /^[0-9a-z]+$/.test(d);
export const abreDesenho = d => IDS.map((_, i) => Array.from(d.slice(i * COLUNAS, (i + 1) * COLUNAS), c => parseInt(c, 36) / 35));
// Os pedaços em que a trilha toca: [coluna em que começa, coluna em que termina]. Um silêncio curto não quebra o pedaço
export function pedacos(f, junta = 2) {
  const corte = Math.max(.2, .4 * Math.max(...f)), l = []; for (let c = 0; c < f.length; c++) { if (f[c] < corte) continue; const u = l.at(-1); if (u && c - u[1] <= junta) u[1] = c + 1; else l.push([c, c + 1]); } return l.filter(([a, z]) => z - a > 1);
}

/* Mede o som. Das faixas inteiras, quando estão aqui; senão, do pacote pequeno do celular, um pedaço de 10 segundos por vez. null: o som não está neste aparelho */
export async function mede(m, parou = () => false) {
  if (await temFaixas(m)) return new Promise((ok, nao) => {
    const w = new Worker('ondas.js', { type: 'module' }), fim = (f, x) => { w.terminate(); f(x); }; w.onerror = e => fim(nao, new Error(e.message || 'O ajudante não abriu'));
    w.onmessage = ({ data: d }) => d.erro ? fim(nao, new Error(d.erro)) : fim(ok, codifica(IDS.map(id => d.forcas[id]))); w.postMessage({ musica: m.id, ids: IDS, dura: m.dura, colunas: COLUNAS, de: 0, ate: COLUNAS });
  });
  const f = await pacote(m, 'som'); if (!f) return null; const total = m.dura * TAXA, soma = IDS.map(() => new Float64Array(COLUNAS)), conta = IDS.map(() => new Uint32Array(COLUNAS)), vez = {};
  for await (const [nome, bytes] of noCaminho({ corrente: f.stream(), tamanho: f.size }, parou)) {
    const i = IDS.indexOf(nome.slice(nome.indexOf('-') + 1)); if (i < 0) continue; const em = (vez[i] = (vez[i] ?? -1) + 1) * PEDACO; if (!bytes.length) continue; const x = (await decodifica(bytes.buffer)).getChannelData(0);
    for (let k = ANTES; k < x.length && k < ANTES + PEDACO; k += 8) { const c = Math.floor((em + k - ANTES) / total * COLUNAS); if (c >= COLUNAS) break; soma[i][c] += x[k] * x[k]; conta[i][c]++; }
    await new Promise(ok => setTimeout(ok, 30)); // deixa a tela respirar
  }
  return parou() ? null : codifica(soma.map((s, i) => Array.from(s, (v, c) => Math.sqrt(v / Math.max(1, conta[i][c])))));
}

// O exemplo de quem ainda não tem música: um arranjo inventado, com cada instrumento entrando na sua hora
export function exemplo() {
  const entra = [[[10, 38], [44, 74], [84, 112]], [[18, 80], [86, 116]], [[18, 74], [84, 116]], [[0, 16], [40, 82], [96, 120]], [[4, 44], [70, 120]], [[30, 40], [72, 96]]];
  return codifica(entra.map((l, i) => Array.from({ length: COLUNAS }, (_, c) => l.some(([a, z]) => c >= a && c < z) ? .3 + .7 * Math.abs(Math.sin(c * (.7 + i * .37)) * Math.cos(c * .19 + i)) : 0)));
}

const svg = (w, h, dentro) => `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">${dentro}</svg>`;
/* As seis trilhas grandes, com nome e onda */
export function trilhas(d) {
  const L = d && abreDesenho(d); return IDS.map((id, i) => {
    const l = L ? pedacos(L[i]) : [[0, COLUNAS]], blocos = l.map(([a, z]) => `M${a * 4} 0H${z * 4 - .7}V40H${a * 4}z`).join(''), onda = L ? l.flatMap(([a, z]) => L[i].slice(a, z).map((v, k) => { const h = Math.max(1.5, v * 15); return `M${(a + k) * 4 + .8} ${(20 - h).toFixed(1)}h1.7v${(2 * h).toFixed(1)}h-1.7z`; })).join('') : '';
    return `<div data-id="${id}"><span>${ROTULOS[i]}</span>${svg(COLUNAS * 4, 40, `<path class="bloco" d="${blocos}"/><path class="som" d="${onda}"/>`)}</div>`;
  }).join('');
}
/* A miniatura de cada música na lista: onde cada instrumento toca */
export function miniatura(d) {
  const L = d && abreDesenho(d); return svg(COLUNAS, 47, IDS.map((id, i) => `<g data-id="${id}"><path class="vao" d="M0 ${i * 8}h${COLUNAS}v7H0z"/>${L ? `<path d="${pedacos(L[i], 4).map(([a, z]) => `M${a} ${i * 8}H${z}v7H${a}z`).join('')}"/>` : ''}</g>`).join(''));
}
