// Acha as partes da música (verso, refrão...) pelas faixas já separadas: ouve compasso por compasso, vê o que se repete e onde a música muda.
// Só contas, sem tela. O ouvepartes.js lê as faixas e chama daqui.
import { notas } from './acordes.js';

const SEG = 1024 / 11025, DE = 28, ATE = 100, K = ATE - DE, FATIAS = 16;
const media = x => x.length ? x.reduce((a, b) => a + b, 0) / x.length : 0;

/* sons: { voz, bateria, baixo, harmonia }, em 11 kHz. lista: as batidas da música.
   Cada compasso vira: força de cada faixa, altura da voz, quanto dela canta, e dois retratos (notas da harmonia e som da voz) para comparar com os outros */
export function ouve(sons, lista) {
  const ini = lista.filter(b => b[1]).map(b => b[0]); if (ini.length < 6) return null;
  const X = Object.fromEntries(Object.entries(sons).map(([k, s]) => [k, notas(s, DE, ATE, 0)])), q = Math.min(...Object.values(X).map(x => x.q)), dura = q * SEG;
  const comum = ini.slice(1).map((t, i) => t - ini[i]).sort((a, b) => a - b)[ini.length >> 1]; ini.push(Math.min(dura, ini.at(-1) + comum)); // o último compasso também tem fim
  const forca = Object.fromEntries(Object.entries(X).map(([k, x]) => { const f = new Float32Array(q); for (let i = 0; i < q; i++) { let s = 0; for (let j = 0; j < K; j++) s += x.sai[i * K + j] ** 2; f[i] = Math.sqrt(s); } return [k, f]; }));
  const ordem = [...forca.voz].sort((a, b) => a - b), piso = Math.max(.5, ordem[Math.floor(q * .9)] * .12);
  const C = []; for (let c = 0; c + 1 < ini.length; c++) {
    const a = ini[c], z = ini[c + 1], i0 = Math.min(q - 1, Math.round(a / SEG)), i1 = Math.max(i0 + 1, Math.min(q, Math.round(z / SEG))), o = { t: a };
    for (const k in forca) o[k] = Math.log(1e-2 + media(forca[k].subarray(i0, i1)));
    let canta = 0, alto = 0, peso = 0, brilho = 0, bp = 0; for (let i = i0; i < i1; i++) { if (forca.voz[i] > piso) { canta++; let m = 12; for (let j = 12; j < 56; j++) if (X.voz.sai[i * K + j] > X.voz.sai[i * K + m]) m = j; alto += m; peso++; } for (let j = 0; j < K; j++) { const v = X.bateria.sai[i * K + j]; brilho += j * v; bp += v; } }
    o.canta = canta / (i1 - i0); o.alto = peso ? alto / peso : null; o.brilho = bp ? brilho / bp : 0;
    // Retrato da harmonia: notas da banda e do baixo em cada quarto do compasso. Retrato da voz: o som em 16 fatias, que guarda melodia e palavra
    o.har = new Float32Array(96); o.som = new Float32Array(FATIAS * 24); o.mel = new Float32Array(8 * 12);
    for (let f = 0; f < 4; f++) for (let i = Math.round((a + (z - a) * f / 4) / SEG), e = Math.round((a + (z - a) * (f + 1) / 4) / SEG); i < e && i < q; i++) for (let j = 0; j < K; j++) { o.har[f * 12 + (DE + j) % 12] += Math.log1p(X.harmonia.sai[i * K + j]); if (j < 28) o.har[48 + f * 12 + (DE + j) % 12] += Math.log1p(X.baixo.sai[i * K + j]); }
    for (let f = 0; f < FATIAS; f++) { const i = Math.min(q - 1, Math.round((a + (z - a) * (f + .5) / FATIAS) / SEG)); for (let j = 0; j < 72; j++) { const v = Math.log1p(X.voz.sai[i * K + j] / piso * 4); o.som[f * 24 + (j / 3 | 0)] += v; o.mel[(f >> 1) * 12 + (DE + j) % 12] += v; } }
    C.push(o);
  }
  return C;
}

const grupo = (v, n) => { const w = new Float32Array(v.length); for (let g = 0; g < v.length; g += n) { let m = 0; for (let j = 0; j < n; j++) m += v[g + j] / n; for (let j = 0; j < n; j++) w[g + j] = v[g + j] - m; } const d = Math.hypot(...w); return d > 1e-3 ? w.map(x => x / d) : null; };
const vezes = (a, b) => { if (!a || !b) return 0; let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };

// Quanto cada compasso se parece com cada outro, olhando também os vizinhos, porque uma repetição dura vários compassos
export function semelhanca(C) {
  const n = C.length, sai = {};
  for (const [k, tam] of [['har', 12], ['som', 24], ['mel', 12]]) {
    const V = C.map(c => k !== 'har' && c.canta < .15 ? null : grupo(c[k], tam)), S = Array.from({ length: n }, () => new Float32Array(n)); for (let i = 0; i < n; i++) for (let j = i; j < n; j++) S[i][j] = S[j][i] = vezes(V[i], V[j]);
    const D = Array.from({ length: n }, () => new Float32Array(n)); // janela de 4 compassos: a melhor posição em volta deste
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { let m = 0; for (let d = -3; d <= 0; d++) { let s = 0; for (let e = 0; e < 4; e++) s += S[i + d + e]?.[j + d + e] || 0; m = Math.max(m, s / 4); } D[i][j] = m; }
    sai[k] = D; sai[k + '1'] = S;
  }
  return sai;
}

const BASE = ['voz', 'bateria', 'baixo', 'harmonia', 'alto', 'brilho'];
/* O que se sabe de cada compasso, em números perto de 0: cada faixa comparada com ela mesma no resto da música, o que se repete, o antes e o depois, e o lugar na música */
export function tracos(C, S) {
  const n = C.length, V = C.map(c => [c.canta]);
  for (const k of BASE) { const x = C.map(c => c[k]).filter(v => v !== null).sort((a, b) => a - b), m = x[x.length >> 1] ?? 0, d = Math.max(k === 'alto' ? 1.5 : k === 'brilho' ? 2 : .35, (x[Math.floor(x.length * .85)] - x[Math.floor(x.length * .15)]) / 2 || 0); C.forEach((c, i) => V[i].push(c[k] === null ? 0 : Math.max(-3, Math.min(3, (c[k] - m) / d)))); }
  const canta = C.map(c => c.canta > .3), p = Math.max(0, canta.indexOf(true)), u = canta.lastIndexOf(true) < 0 ? n - 1 : canta.lastIndexOf(true), nB = V[0].length;
  const longe = (D, i, f) => { const r = []; for (let j = 0; j < n; j++) if (Math.abs(i - j) > 3) r.push(D[i][j]); return f(r); }, maior = r => r.reduce((a, b) => Math.max(a, b), 0);
  const rep = C.map((_, i) => [longe(S.som, i, maior), longe(S.mel, i, maior), longe(S.har, i, maior), longe(S.som, i, r => Math.min(4, r.filter(v => v > .72).length)) / 4, longe(S.mel, i, r => Math.min(4, r.filter(v => v > .72).length)) / 4, longe(S.har, i, r => Math.min(8, r.filter(v => v > .8).length)) / 8]);
  // Força da voz e da banda nos compassos parecidos com este: o refrão costuma ser o mais forte de todos
  const lin = V.map((v, i) => [...v, ...rep[i]]), larg = lin[0].length, trecho = (i, a, b) => { const m = new Float64Array(larg); let q = 0; for (let j = Math.max(0, i + a); j <= Math.min(n - 1, i + b); j++, q++) for (let k = 0; k < larg; k++) m[k] += lin[j][k]; return Array.from(m, x => q ? x / q : 0); };
  return lin.map((v, i) => {
    const antes = trecho(i, -4, -1), depois = trecho(i, 0, 3), longo = trecho(i, -8, 8);
    const muda = i > 1 && i + 1 < n ? 1 - (S.har1[i - 1][i] + S.har1[i - 2][i] + S.har1[i - 1][i + 1]) / 3 : 1;
    // O compasso anterior já combinava com o anterior da repetição? Se não, uma parte que se repete começa aqui
    let nasce = 0, morre = 0; for (let j = 1; j < n; j++) if (Math.abs(i - j) > 3 && i) { const ja = i > 0 && j > 0 ? S.som1[i - 1][j - 1] : 0, vai = (S.som1[i][j] + (S.som1[i + 1]?.[j + 1] || 0)) / 2; nasce = Math.max(nasce, vai - ja); morre = Math.max(morre, ja - vai); }
    const viz = d => V[Math.max(0, Math.min(n - 1, i + d))]; // os compassos encostados neste: o ponto exato da virada
    return [...v, ...antes, ...depois, ...longo.slice(0, nB), ...viz(-1), ...viz(-2), ...viz(1), i / n, i < p ? 1 : 0, i > u ? 1 : 0, Math.min(1, Math.abs(i - p) / 8), Math.min(1, Math.abs(i - u) / 8), i < 4 ? 1 : 0, muda, nasce, morre, (i - p) % 4 === 0 ? 1 : 0, (i - p) % 8 === 0 ? 1 : 0].map(x => Math.round(x * 1000) / 1000);
  });
}

// Medido em 25 músicas fora do treino: com estas notas a parte está certa, no nome e na hora, em cerca de 7 de cada 10 vezes; abaixo delas, em 4. Aí ela aparece com um ? e a voz não fala
const CERTEZA = .6, VIRADA = -.5, FRACOS = ['pre', 'ponte'];
const NOMES = ['intro', 'verso', 'pre', 'refrao', 'ponte', 'instrumental', 'final'];
// Quanto custa passar de uma parte (linha) para outra (coluna): introdução só no começo, e nada volta do final
const PASSA = [
  [0, 0, 1.2, .7, 2.5, 1.2, 4], [9, 0, 0, 0, 1.2, .8, 2], [9, 1.8, 0, 0, 2, 1.2, 3.5], [9, .2, 1.5, 0, .4, .1, .2],
  [9, .8, .8, 0, 0, .8, 1.5], [9, .1, .8, .2, .6, 0, 1], [9, 9, 9, 9, 9, 9, 0]
];
/* notas: para cada compasso, quanto ele parece cada parte e quanto parece um começo. Acha a divisão da música que melhor combina com tudo.
   Devolve [[compasso, nome, certeza 0 a 1]] */
export function divide(notas, S, aj = {}) {
  const { junta = .3, corta = 1.2, solto = 1, sozinho = 1.1 } = aj, n = notas.length, N = NOMES.length, logp = notas.map(z => { const m = Math.max(...z.slice(0, N)), e = z.slice(0, N).map(v => Math.exp(v - m)), s = e.reduce((a, b) => a + b); return e.map(v => Math.log(v / s + 1e-4)); });
  // Compassos com a mesma letra e a mesma melodia votam juntos: o refrão é refrão em todas as vezes
  const P = logp.map((p, i) => { const v = new Float64Array(N); let w = 0; for (let j = 0; j < n; j++) { const f = Math.abs(i - j) < 4 ? 0 : Math.max(0, S.som[i][j] - .6) * 2.5; if (!f) continue; w += f; for (let k = 0; k < N; k++) v[k] += f * logp[j][k]; } return w ? p.map((x, k) => k === 0 || k === N - 1 ? x : x * (1 - junta) + junta * v[k] / w) : p; });
  const soma = Array.from({ length: N }, (_, k) => { const a = new Float64Array(n + 1); for (let i = 0; i < n; i++) a[i + 1] = a[i] + P[i][k]; return a; });
  const custo = (d, k) => (d < 2 ? 5 : d < 4 ? (k === 2 || k === 0 || k === N - 1 || k === 5 ? 1.2 : 2.5) : d % 4 === 0 ? 0 : d % 2 === 0 ? .5 : 1) + (d > 32 && k !== 5 ? (d - 32) * .1 : 0) + (k === 2 && d > 12 ? (d - 12) * .3 : 0);
  const M = Array.from({ length: n + 1 }, () => new Float64Array(N).fill(-1e9)), veio = Array.from({ length: n + 1 }, () => Array(N)), ini = notas.map(z => corta * Math.max(-4, Math.min(3, z[N])));
  for (let z = 1; z <= n; z++) for (let k = 0; k < N; k++) for (let a = Math.max(0, z - 64); a < z; a++) {
    const corpo = soma[k][z] - soma[k][a] - custo(z - a, k); if (!a) { const v = corpo - (k === 0 ? 0 : k === N - 1 ? 9 : sozinho); if (v > M[z][k]) { M[z][k] = v; veio[z][k] = [0, -1]; } continue; }
    for (let q = 0; q < N; q++) { if (q === k) continue; const v = M[a][q] + corpo + ini[a] - solto - PASSA[q][k]; if (v > M[z][k]) { M[z][k] = v; veio[z][k] = [a, q]; } }
  }
  let k = 0, z = n; for (let q = 1; q < N; q++) if (M[n][q] > M[n][k]) k = q;
  const sai = []; while (z > 0) { const [a, q] = veio[z][k], m = Array.from({ length: N }, (_, x) => Math.exp((soma[x][z] - soma[x][a]) / (z - a))), t = m.reduce((x, y) => x + y); sai.unshift([a, NOMES[k], m[k] / t]); z = a; k = q; }
  return sai;
}

/* A conta aprendida com músicas que um músico já tinha dividido (pesos em pesospartes.js): três redes pequenas, e vale a média delas */
export const nota = (redes, x) => { const s = new Float64Array(NOMES.length + 1); for (const { m, d, a, b, c, e } of redes) { const h = a.map((l, i) => { let v = b[i]; for (let k = 0; k < l.length; k++) v += l[k] * (x[k] - m[k]) / d[k]; return Math.tanh(v); }); c.forEach((l, i) => { let v = e[i]; for (let k = 0; k < l.length; k++) v += l[k] * h[k]; s[i] += v / redes.length; }); } return [...s]; };

/* As partes prontas para a música: [[hora, nome, 1 se é bom conferir]] */
export function partes(C, redes) {
  const S = semelhanca(C), notas = tracos(C, S).map(x => nota(redes, x)), d = divide(notas, S);
  return d.map(([i, nome, certeza]) => [Math.round(C[i].t * 1000) / 1000, nome, ...certeza < CERTEZA || FRACOS.includes(nome) || i && notas[i][NOMES.length] < VIRADA ? [1] : []]);
}
