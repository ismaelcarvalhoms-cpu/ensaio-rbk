// A conta do metrônomo: prepara o som para a inteligência que ouve as batidas e transforma o que ela diz em compassos sem buraco.
// Sem nada do navegador aqui dentro, para os testes rodarem fora dele. Quem abre os arquivos é o marca.js.
const TX = 22050, N = 1024, PASSO = 441, NOTAS = 128;
export const FPS = TX / PASSO;

// O espectrograma que o Beat This! aprendeu a ler: 50 colunas por segundo e 128 alturas (escala de mel de Slaney, de 30 a 11000 Hz)
const mel = f => f < 1000 ? f * 3 / 200 : 15 + Math.log(f / 1000) / Math.log(6.4) * 27, hz = m => m < 15 ? m * 200 / 3 : 1000 * Math.exp(Math.log(6.4) * (m - 15) / 27);
const cantos = Array.from({ length: NOTAS + 2 }, (_, i) => hz(mel(30) + (mel(11000) - mel(30)) * i / (NOTAS + 1)));
const filtros = Array.from({ length: NOTAS }, (_, k) => { const [a, b, c] = cantos.slice(k, k + 3), l = []; for (let i = 0; i <= N / 2; i++) { const f = i * TX / N, v = Math.min((f - a) / (b - a), (c - f) / (c - b)); if (v > 0) l.push([i, v]); } return l; });
const janela = Float64Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N)), cos = Float64Array.from({ length: N / 2 }, (_, i) => Math.cos(2 * Math.PI * i / N)), sen = Float64Array.from({ length: N / 2 }, (_, i) => -Math.sin(2 * Math.PI * i / N));
const troca = Uint16Array.from({ length: N }, (_, i) => { let r = 0; for (let b = 0; b < 10; b++) r |= (i >> b & 1) << 9 - b; return r; }), re = new Float64Array(N), im = new Float64Array(N);
function fft() {
  for (let m = 1, salto = N / 2; m < N; m *= 2, salto /= 2) for (let k = 0; k < m; k++) { const c = cos[k * salto], s = sen[k * salto]; for (let a = k; a < N; a += 2 * m) { const b = a + m, x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
}
// De 44,1 para 22,05 kHz sem deixar o agudo virar som falso
const V = 32, passa = (() => { const h = Float32Array.from({ length: 2 * V + 1 }, (_, i) => { const x = i - V, a = Math.PI * x * .49; return (x ? Math.sin(a) / a : 1) * (.5 + .5 * Math.cos(Math.PI * x / (V + 1))); }), s = h.reduce((a, b) => a + b); return h.map(v => v / s); })();

/* Recebe o som mono em 44,1 kHz aos pedaços (poe) e, no fim, devolve o espectrograma inteiro: { n: colunas, x: Float32Array de n × 128 } */
export function ouvido() {
  let cru = new Float32Array(V), som = new Float32Array(0), comecou = false; const partes = []; let n = 0;
  const colunas = () => {
    let p = 0, k = 0; const q = Math.max(0, Math.floor((som.length - N) / PASSO) + 1), sai = new Float32Array(q * NOTAS);
    for (; p + N <= som.length; p += PASSO, k++) {
      for (let i = 0; i < N; i++) { const j = troca[i]; re[j] = som[p + i] * janela[i]; im[j] = 0; } fft();
      for (let f = 0; f < NOTAS; f++) { let s = 0; for (const [i, v] of filtros[f]) s += v * Math.hypot(re[i], im[i]); sai[k * NOTAS + f] = Math.log1p(1000 * s / 32); } // 32: a raiz de N
    }
    som = som.slice(p); partes.push(sai); n += q;
  };
  const emenda = (a, b) => { const y = new Float32Array(a.length + b.length); y.set(a); y.set(b, a.length); return y; };
  const poe = x => {
    cru = emenda(cru, x); const q = Math.max(0, Math.floor((cru.length - 2 * V - 1) / 2) + 1), y = new Float32Array(q); for (let i = 0; i < q; i++) { let s = 0; const a = 2 * i; for (let j = 0; j <= 2 * V; j++) s += cru[a + j] * passa[j]; y[i] = s; } cru = cru.slice(2 * q); som = emenda(som, y);
    if (!comecou) { if (som.length <= N) return; comecou = true; som = emenda(som.slice(1, N / 2 + 1).reverse(), som); } colunas(); // as pontas se espelham, para a primeira coluna cair na hora zero
  };
  return { poe, fim() { poe(new Float32Array(V + 1)); if (comecou) { som = emenda(som, som.slice(-N / 2 - 1, -1).reverse()); colunas(); } const x = new Float32Array(n * NOTAS); let k = 0; for (const p of partes) { x.set(p, k); k += p.length; } return { n, x }; } };
}

/* Passa a inteligência pela música, em pedaços de 30 segundos. roda(Float32Array, colunas) devolve { b, u }: a força da batida e a do tempo 1 em cada coluna */
export async function escuta({ n, x }, roda, anda = () => {}) {
  const C = 1500, M = 6, b = new Float32Array(n).fill(-20), u = new Float32Array(n).fill(-20), des = []; for (let i = -M; i < n - M; i += C - 2 * M) des.push(i); if (n > C - 2 * M) des[des.length - 1] = n - C + M;
  for (const [k, de] of [...des.entries()].reverse()) { // o pedaço de trás para a frente: onde dois se cruzam, vale o primeiro
    const t = Math.min(C, n + M - de), e = new Float32Array(t * NOTAS), a = Math.max(0, de), z = Math.min(n, de + t); e.set(x.subarray(a * NOTAS, z * NOTAS), (a - de) * NOTAS); const r = await roda(e, t);
    for (let i = M; i < t - M; i++) if (de + i >= 0 && de + i < n) { b[de + i] = r.b[i]; u[de + i] = r.u[i]; } anda((des.length - k) / des.length);
  }
  return { b, u };
}

const meio = l => { const s = [...l].sort((a, b) => a - b); return s[s.length >> 1]; };
const prende = (v, a, b) => Math.min(b, Math.max(a, v)), certo = v => 1 / (1 + Math.exp(-v));
// Os lugares onde pode haver batida: cada topo da força, com a hora mais fina que a coluna de 20 milésimos
function topos(b) {
  const l = []; for (let i = 0; i < b.length; i++) { if (b[i] < -5) continue; let maior = true; for (let j = Math.max(0, i - 3); j <= Math.min(b.length - 1, i + 3); j++) if (b[j] > b[i] || (b[j] === b[i] && j < i)) { maior = false; break; } if (!maior) continue;
    const a = b[i - 1] ?? b[i], c = b[i + 1] ?? b[i], d = a - 2 * b[i] + c; l.push({ i, t: (i + (d < 0 ? prende((a - c) / (2 * d), -.5, .5) : 0)) / FPS, v: b[i] }); }
  return l;
}
/* A grade: um caminho pelos topos que anda no compasso da música, segundo por segundo. Onde a música cala, completa com o andamento em volta.
   Devolve [{ t, c }]: a hora e a certeza de 0 a 1 */
export function caminho(b) {
  const P = topos(b), fortes = P.filter(p => p.v > 0); if (fortes.length < 6) return [];
  const passos = fortes.slice(1).map((p, i) => [p.t, p.t - fortes[i].t]).filter(d => d[1] > .22 && d[1] < 2); if (passos.length < 5) return [];
  const geral = meio(passos.map(d => d[1])), perto = t => { const v = passos.filter(d => Math.abs(d[0] - t) < 6).map(d => d[1]); return v.length > 4 ? meio(v) : geral; };
  const L = P.map(p => perto(p.t)), nota = P.map(p => prende(p.v, -5, 5) + .5), veio = P.map(() => -1), quantas = P.map(() => 1), so = nota.slice();
  for (let i = 0; i < P.length; i++) for (let j = i - 1; j >= 0; j--) {
    const d = P[i].t - P[j].t, l = (L[i] + L[j]) / 2; if (d < .4 * l) continue; if (d > 8.5 * l && d > 6) break; const k = Math.max(1, Math.round(d / l)), foge = Math.abs(Math.log2(d / k / l));
    const v = nota[j] + so[i] - Math.min(9, 40 * foge * foge + 4 * foge) - (k - 1) * 1.2; if (v > nota[i]) { nota[i] = v; veio[i] = j; quantas[i] = k; }
  }
  let f = 0; for (let i = 0; i < P.length; i++) if (nota[i] > nota[f]) f = i; const l = [];
  for (let i = f; i >= 0; i = veio[i]) { l.unshift({ t: P[i].t, c: certo(P[i].v) }); const j = veio[i], k = quantas[i]; if (j >= 0) for (let q = k - 1; q > 0; q--) l.unshift({ t: P[j].t + (P[i].t - P[j].t) * q / k, c: 0 }); }
  return l;
}
/* Em que batida cai cada tempo 1. O compasso pode mudar no meio (a música quebrada tem um de 2 ou de 5 perdido), mas mudar custa: só muda com motivo */
const TAMANHOS = [2, 3, 4, 5, 6, 7], ESTRANHO = { 2: 1.5, 3: .3, 4: 0, 5: 1.5, 6: 1, 7: 1.5 };
export function compassos(l, u) {
  const forca = l.map(({ t }) => { const i = Math.round(t * FPS); return prende(Math.max(u[i - 1] ?? -9, u[i] ?? -9, u[i + 1] ?? -9), -6, 6); }), n = l.length;
  // melhor[i][c]: a melhor conta em que um compasso de c tempos começa na batida i
  const M = Array.from({ length: n + 1 }, () => TAMANHOS.map(() => -1e9)), de = Array.from({ length: n + 1 }, () => TAMANHOS.map(() => null));
  const dentro = [0]; for (const f of forca) dentro.push(dentro.at(-1) + f); const fora = (a, z) => -(dentro[z] - dentro[a]) * .6; // tempo 1 no meio do compasso conta contra
  TAMANHOS.forEach((_, k) => { for (let i = 0; i < Math.min(n, 7); i++) { M[i][k] = fora(0, i) - .2 * i; } });
  for (let i = 0; i < n; i++) TAMANHOS.forEach((c, k) => {
    if (M[i][k] < -1e8) return; const z = Math.min(n, i + c), v = M[i][k] + forca[i] + fora(i + 1, z) - ESTRANHO[c] * (z - i) / 4;
    TAMANHOS.forEach((_, q) => { const w = v - (q === k ? 0 : 1.5); if (w > M[z][q]) { M[z][q] = w; de[z][q] = [i, k]; } });
  });
  const um = new Set(); let z = n, k = M[n].indexOf(Math.max(...M[n])); while (de[z][k]) { const [i, q] = de[z][k]; um.add(i); z = i; k = q; } return um;
}
/* O pulso da música: { bpm, tempos, lista: [[hora, 1 no tempo forte]], duvida: [[começo, fim]] }. ate: até onde há som, em segundos. duvida: os trechos que vale a pena conferir */
export function pulsa({ b, u }, ate = Infinity) {
  const l = caminho(b).filter(p => p.t <= ate); if (l.length < 8) return null; const um = compassos(l, u), lista = l.map((p, i) => [+p.t.toFixed(3), um.has(i) ? 1 : 0]);
  const d = l.slice(1).map((p, i) => p.t - l[i].t), bpm = 60 / meio(d), uns = [...um].sort((a, b) => a - b), conta = {}; uns.slice(1).forEach((x, i) => { const c = x - uns[i]; conta[c] = (conta[c] || 0) + 1; });
  return { bpm: Math.abs(bpm - Math.round(bpm)) < .2 ? Math.round(bpm) : +bpm.toFixed(1), tempos: +(Object.entries(conta).sort((a, b) => b[1] - a[1])[0]?.[0] || 4), lista, duvida: duvidas(l) };
}
// Trechos com batida que a inteligência não ouviu bem, ou com o passo fora do que vem em volta
export function duvidas(l) {
  const d = l.map((p, i) => i ? p.t - l[i - 1].t : 0), ruim = l.map((p, i) => { const v = d.slice(Math.max(1, i - 6), i + 7), m = meio(v.length ? v : [1]); return +(p.c < .35) + +(i > 0 && Math.abs(Math.log2(d[i] / m)) > .16); }), sai = [];
  for (let i = 0; i < l.length; i++) { const a = Math.max(0, i - 3), z = Math.min(l.length, i + 4); if (!ruim[i] || ruim.slice(a, z).filter(Boolean).length < 2) continue; const p = [l[a].t, l[z - 1].t], q = sai.at(-1); if (q && p[0] - q[1] < 2) q[1] = p[1]; else sai.push(p); }
  return sai.map(p => p.map(t => +t.toFixed(2)));
}
