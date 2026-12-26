// Descobre os acordes pelas faixas já separadas: sem voz e bateria no meio, as notas do acorde aparecem mais limpas, e o baixo ajuda a dizer quem é a fundamental.
// Recebe pedaços de som e devolve [[início em segundos, fundamental 0 a 11, tipo, baixo ou -1], ...]. Fundamental -1: sem acorde.
import { fft } from './onda.js';

const N = 4096, TAXA = 44100 / 4, SALTO = 1024, SEG = SALTO / TAXA;
// Notas de cada tipo e quanto ele precisa ganhar do acorde simples para valer
export const TIPOS = [['', [0, 4, 7], 0], ['m', [0, 3, 7], 0], ['7', [0, 4, 7, 10], .035], ['m7', [0, 3, 7, 10], .03], ['7M', [0, 4, 7, 11], .035], ['4', [0, 5, 7], .09], ['°', [0, 3, 6], .06]];
const janela = Float64Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N));
// Molde: as notas do acorde e um pouco dos harmônicos delas (a quinta e a terça de cada nota também soam)
const MOLDES = TIPOS.flatMap(([, notas, custo], t) => Array.from({ length: 12 }, (_, f) => {
  const m = new Float64Array(12); for (const x of notas) { m[(f + x) % 12] += 1; m[(f + x + 7) % 12] += .18; m[(f + x + 4) % 12] += .06; }
  const media = m.reduce((a, b) => a + b) / 12, d = Math.hypot(...m.map(v => v - media)); return { f, t, custo, notas: notas.map(x => (f + x) % 12), m: m.map(v => (v - media) / d) };
}));

// Uma faixa de 44,1 kHz vira uma de 11 kHz, em pedaços, com um filtro que tira os agudos antes
export function ouvinte(total) {
  const n = Math.floor(total / 4), som = new Float32Array(n), F = 32, h = Float64Array.from({ length: F }, (_, i) => { const x = (i - (F - 1) / 2) / 4.6; return Math.sin(Math.PI * x) / (Math.PI * x) * (.54 - .46 * Math.cos(2 * Math.PI * i / (F - 1))); });
  const s = h.reduce((a, b) => a + b); return { som, poe(pcm, ini) { // pcm: esquerda e direita alternadas
    const m = pcm.length / 2; for (let k = Math.ceil(ini / 4); k * 4 < ini + m && k < n; k++) { let v = 0; const c = k * 4 - ini; for (let i = 0; i < F; i++) { const j = c + i - F / 2; if (j >= 0 && j < m) v += (pcm[2 * j] + pcm[2 * j + 1]) * h[i]; } som[k] += v / s / 65536; }
  } };
}

// Força de cada nota do teclado, quadro a quadro. Dois quadros por conta: um na parte real, outro na imaginária
export function notas(som, de, ate, afina) {
  const q = Math.max(1, Math.ceil(som.length / SALTO)), K = ate - de, sai = new Float32Array(q * K), re = new Float64Array(N), im = new Float64Array(N);
  const bandas = Array.from({ length: K }, (_, k) => { const c = 440 * 2 ** ((de + k - 69 + afina) / 12) * N / TAXA, l = Math.max(.9, c * .025), b = []; for (let i = Math.ceil(c - l * 1.6); i <= c + l * 1.6; i++) b.push([i, Math.exp(-(((i - c) / l) ** 2))]); return b; });
  for (let a = 0; a < q; a += 2) {
    for (let i = 0; i < N; i++) { const p = a * SALTO + i - N / 2; re[i] = (som[p] || 0) * janela[i]; im[i] = (som[p + SALTO] || 0) * janela[i]; }
    fft(re, im);
    for (let k = 0; k < K; k++) { let x = 0, y = 0; for (const [i, w] of bandas[k]) { const j = N - i, r1 = re[i] + re[j], i1 = im[i] - im[j], r2 = im[i] + im[j], i2 = re[j] - re[i]; x += w * Math.hypot(r1, i1); y += w * Math.hypot(r2, i2); } sai[a * K + k] = x; if (a + 1 < q) sai[(a + 1) * K + k] = y; }
  }
  return { sai, q, K, de };
}

export function acordes(harmonia, baixo) {
  // Afinação da gravação: a que deixa a energia mais concentrada nas notas
  let afina = 0, maior = -1; const trecho = harmonia.subarray(Math.floor(harmonia.length * .3), Math.floor(harmonia.length * .3) + TAXA * 30 | 0);
  for (let a = -.4; a < .5; a += .1) { const { sai } = notas(trecho, 57, 81, a); let s = 0; for (const v of sai) s += v * v; if (s > maior) { maior = s; afina = a; } }
  const H = notas(harmonia, 45, 88, afina), B = notas(baixo, 28, 52, afina), q = Math.min(H.q, B.q);
  const croma = (X, i, peso) => { const c = new Float64Array(12); for (let k = 0; k < X.K; k++) c[(X.de + k) % 12] += Math.log1p(X.sai[i * X.K + k] * 2) * (peso?.(X.de + k) ?? 1); return c; };
  // Suaviza meio segundo em volta e compara com cada molde
  const ch = [], cb = [], forca = new Float64Array(q); for (let i = 0; i < q; i++) { ch.push(croma(H, i, m => m < 52 ? .6 : m > 80 ? .5 : 1)); cb.push(croma(B, i)); forca[i] = ch[i].reduce((a, b) => a + b); }
  const ordem = [...forca].sort((a, b) => a - b), piso = Math.max(.4, ordem[Math.floor(q * .8)] * .08);
  const suave = (L, i, r) => { const c = new Float64Array(12); for (let j = Math.max(0, i - r); j <= Math.min(q - 1, i + r); j++) for (let n = 0; n < 12; n++) c[n] += L[j][n]; return c; };
  const E = MOLDES.length + 1, TROCA = .55; let ant = new Float64Array(E); const de = [];
  for (let i = 0; i < q; i++) {
    const c = suave(ch, i, 2), b = suave(cb, i, 2), media = c.reduce((a, x) => a + x) / 12, d = Math.hypot(...c.map(x => x - media)) || 1, mb = Math.max(...b), temB = mb > 1;
    let melhor = 0; for (let e = 1; e < E; e++) if (ant[e] > ant[melhor]) melhor = e;
    const novo = new Float64Array(E), veio = new Uint8Array(E);
    for (let e = 0; e < E; e++) {
      let p; if (e === E - 1) p = forca[i] < piso ? 1 : .2;
      else { const M = MOLDES[e]; p = -M.custo; for (let n = 0; n < 12; n++) p += (c[n] - media) / d * M.m[n]; if (temB) p += .22 * b[M.f] / mb + .06 * Math.max(...M.notas.map(n => b[n])) / mb; if (forca[i] < piso) p -= .8; }
      const fica = ant[e], muda = ant[melhor] - TROCA; veio[e] = fica >= muda ? e : melhor; novo[e] = Math.max(fica, muda) + p;
    }
    de.push(veio); ant = novo;
  }
  let e = 0; for (let k = 1; k < E; k++) if (ant[k] > ant[e]) e = k;
  const cam = new Uint8Array(q); for (let i = q - 1; i >= 0; i--) { cam[i] = e; e = de[i][e]; }
  const sai = [];
  for (let i = 0; i < q;) {
    let j = i; while (j < q && cam[j] === cam[i]) j++;
    const M = MOLDES[cam[i]]; let bx = -1;
    if (M) { const b = new Float64Array(12); for (let k = i; k < j; k++) for (let n = 0; n < 12; n++) b[n] += cb[k][n]; let m = 0; for (let n = 1; n < 12; n++) if (b[n] > b[m]) m = n; if (m !== M.f && M.notas.slice(1, 3).includes(m) && b[m] > 1.35 * b[M.f] && b[m] > (j - i)) bx = m; }
    sai.push([+(i * SEG).toFixed(2), M ? M.f : -1, M ? M.t : 0, bx]); i = j;
  }
  return sai;
}

// O tom da música: a escala que melhor cobre os acordes, contando o tempo de cada um. Empate se decide pelo acorde da casa
export function tomDe(lista, dura) {
  let melhor = null, nota = 0;
  for (let t = 0; t < 12; t++) for (const menor of [0, 1]) {
    const escala = (menor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]).map(x => (t + x) % 12); let s = 0;
    lista.forEach(([ini, f, tp], i) => { if (f < 0) return; const d = (lista[i + 1]?.[0] ?? dura) - ini, ns = TIPOS[tp][1].map(x => (f + x) % 12); s += d * ns.filter(n => escala.includes(n)).length / ns.length; const m = /^m/.test(TIPOS[tp][0]) ? 1 : 0; if (f === t && m === menor) s += d * .5; if (f === (t + 7) % 12 && !m) s += d * .15; });
    if (s > nota) { nota = s; melhor = [t, menor]; }
  }
  return melhor;
}
