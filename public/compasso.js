// A conta do metrônomo: prepara o som para a inteligência que ouve as batidas e transforma o que ela diz em compassos sem buraco.
// Sem nada do navegador aqui dentro, para os testes rodarem fora dele. Quem abre os arquivos é o marca.js.
const TX = 22050, N = 1024, PASSO = 441, NOTAS = 128;
export const FPS = TX / PASSO, VERSAO = 3; // VERSAO: muda quando a conta muda, e as músicas de antes são ouvidas de novo

// O espectrograma que o Beat This! aprendeu a ler: 50 colunas por segundo e 128 alturas (escala de mel de Slaney, de 30 a 11000 Hz)
const mel = f => f < 1000 ? f * 3 / 200 : 15 + Math.log(f / 1000) / Math.log(6.4) * 27, hz = m => m < 15 ? m * 200 / 3 : 1000 * Math.exp(Math.log(6.4) * (m - 15) / 27);
const cantos = Array.from({ length: NOTAS + 2 }, (_, i) => hz(mel(30) + (mel(11000) - mel(30)) * i / (NOTAS + 1)));
const filtros = Array.from({ length: NOTAS }, (_, k) => { const [a, b, c] = cantos.slice(k, k + 3), l = []; for (let i = 0; i <= N / 2; i++) { const f = i * TX / N, v = Math.min((f - a) / (b - a), (c - f) / (c - b)); if (v > 0) l.push([i, v]); } return l; });
const janela = Float64Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N)), cos = Float64Array.from({ length: N / 2 }, (_, i) => Math.cos(2 * Math.PI * i / N)), sen = Float64Array.from({ length: N / 2 }, (_, i) => -Math.sin(2 * Math.PI * i / N));
const troca = Uint16Array.from({ length: N }, (_, i) => { let r = 0; for (let b = 0; b < 10; b++) r |= (i >> b & 1) << 9 - b; return r; }), re = new Float64Array(N), im = new Float64Array(N), alturas = new Float64Array(N / 2 + 1);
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
      for (let i = 0; i < N; i++) { const j = troca[i]; re[j] = som[p + i] * janela[i]; im[j] = 0; } fft(); for (let i = 0; i <= N / 2; i++) alturas[i] = Math.sqrt(re[i] * re[i] + im[i] * im[i]);
      for (let f = 0; f < NOTAS; f++) { let s = 0; for (const [i, v] of filtros[f]) s += v * alturas[i]; sai[k * NOTAS + f] = Math.log1p(1000 * s / 32); } // 32: a raiz de N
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

/* Passa a inteligência pela música, em pedaços de 10 segundos, que pedem menos da metade da memória dos de 30 e acertam igual. roda(Float32Array, colunas) devolve { b, u }: a força da batida e a do tempo 1 em cada coluna */
export async function escuta({ n, x }, roda, anda = () => {}) {
  const C = 500, M = 25, b = new Float32Array(n).fill(-20), u = new Float32Array(n).fill(-20), des = []; for (let i = -M; i < n - M; i += C - 2 * M) des.push(i); if (n > C - 2 * M) des[des.length - 1] = n - C + M;
  for (const [k, de] of [...des.entries()].reverse()) { // o pedaço de trás para a frente: onde dois se cruzam, vale o primeiro
    const t = Math.min(C, n + M - de), e = new Float32Array(t * NOTAS), a = Math.max(0, de), z = Math.min(n, de + t); e.set(x.subarray(a * NOTAS, z * NOTAS), (a - de) * NOTAS); const r = await roda(e, t);
    for (let i = M; i < t - M; i++) if (de + i >= 0 && de + i < n) { b[de + i] = r.b[i]; u[de + i] = r.u[i]; } anda((des.length - k) / des.length);
  }
  return { b, u };
}

/* "Corrigir com IA": a mesma música ouvida de mais de um jeito (inteira, só bateria e baixo, sem a voz) vira uma escuta só. Em cada trecho pesa mais o jeito que ouviu as batidas com mais certeza:
   onde a bateria cala, valem os outros; onde a voz atrapalha, vale o que ficou sem ela. ouvidas: [{ b, u }], todas do mesmo tamanho */
export function junta(ouvidas) {
  if (ouvidas.length < 2) return ouvidas[0]; const n = ouvidas[0].b.length, S = Math.ceil(n / FPS), pesos = ouvidas.map(({ b }) => {
    const s = Float64Array.from({ length: S }, (_, k) => { let m = -20; for (let i = k * FPS; i < Math.min(n, (k + 1) * FPS); i++) if (b[i] > m) m = b[i]; return 1 / (1 + Math.exp(-m)); }); // a batida mais certa de cada segundo
    return s.map((_, k) => { let t = 0, q = 0; for (let j = Math.max(0, k - 3); j <= Math.min(S - 1, k + 3); j++) { t += s[j]; q++; } return (t / q) ** 2 + 1e-3; });
  });
  const b = new Float32Array(n), u = new Float32Array(n), corta = v => Math.max(-8, Math.min(8, v)); for (let i = 0; i < n; i++) { const k = i / FPS | 0; let t = 0; ouvidas.forEach((o, j) => { const p = pesos[j][k]; b[i] += p * corta(o.b[i]); u[i] += p * corta(o.u[i]); t += p; }); b[i] /= t; u[i] /= t; }
  return { b, u };
}
/* Os pedaços em que a bateria e o baixo não bastam: onde eles calam, ou onde não batem com as batidas que a música já tem. Só ali a IA ouve dos outros jeitos, que é o que demora.
   o: a escuta { b, u }. lista: as batidas de agora. Devolve [[coluna, coluna]], em blocos de 5 segundos, com um de folga de cada lado */
export function falta(o, lista) {
  const n = o.b.length, T = 5 * FPS, q = Math.ceil(n / T), ruim = Array(q).fill(false), dentro = Array.from({ length: q }, () => []); for (const [t] of lista) { const k = Math.floor(t * FPS / T); if (dentro[k]) dentro[k].push(t); }
  const picos = topos(o.b).filter(p => p.v > 0).map(p => p.t); let j = 0; const perto = t => { while (j + 1 < picos.length && Math.abs(picos[j + 1] - t) <= Math.abs(picos[j] - t)) j++; return picos.length && Math.abs(picos[j] - t) < .06; };
  dentro.forEach((l, k) => { const sim = l.filter(perto).length, passos = l.slice(1).map((t, i) => t - l[i]), m = passos.length ? meio(passos) : 0, a = k * T / FPS, sons = picos.filter(t => t >= a && t < a + 5).length; ruim[k] = l.length < 2 || sim < .9 * l.length || sons > l.length + 1 || passos.some(d => Math.abs(d / m - 1) > .15); });
  const quer = ruim.map((_, k) => ruim[k - 1] || ruim[k] || ruim[k + 1]), sai = []; quer.forEach((v, k) => { if (!v) return; const p = [k * T, Math.min(n, (k + 1) * T)], era = sai.at(-1); if (era && p[0] - era[1] <= T) era[1] = p[1]; else sai.push(p); }); return sai;
}
/* Batidas incertas entre duas certas ficam todas do mesmo tamanho, se o espaço entre elas cabe no passo da música. Um buraco comprido continua marcado para a pessoa conferir.
   l: [{ t, c }], a hora e a certeza */
export function alisa(l) {
  const sai = [], passos = l.slice(1).map((p, i) => p.t - l[i].t); for (let i = 0; i < l.length; i++) {
    sai.push(l[i]); if (l[i].c < .6) continue; let j = i + 1; while (j < l.length && l[j].c < .6) j++; if (j >= l.length || j === i + 1) continue;
    const perto = [...passos.slice(Math.max(0, i - 12), i), ...passos.slice(j, j + 12)]; if (perto.length < 4) continue; const p = meio(perto), vao = l[j].t - l[i].t, n = Math.round(vao / p); if (n < 1 || Math.abs(vao / n / p - 1) > .06) continue;
    for (let q = 1; q < n; q++) sai.push({ t: l[i].t + vao * q / n, c: n > 9 ? .3 : .5 }); i = j - 1;
  } return sai;
}
const meio = l => { const s = [...l].sort((a, b) => a - b); return s[s.length >> 1]; };
const prende = (v, a, b) => Math.min(b, Math.max(a, v)), certo = v => 1 / (1 + Math.exp(-v));
// Os lugares onde pode haver batida: cada topo da força, com a hora mais fina que a coluna de 20 milésimos
function topos(b) {
  const l = []; for (let i = 0; i < b.length; i++) { if (b[i] < -5) continue; let maior = true; for (let j = Math.max(0, i - 3); j <= Math.min(b.length - 1, i + 3); j++) if (b[j] > b[i] || (b[j] === b[i] && j < i)) { maior = false; break; } if (!maior) continue;
    const a = b[i - 1] ?? b[i], c = b[i + 1] ?? b[i], d = a - 2 * b[i] + c; l.push({ i, t: (i + (d < 0 ? prende((a - c) / (2 * d), -.5, .5) : 0)) / FPS, v: b[i] }); }
  return l;
}
/* O passo da música: um só, do começo ao fim. É o que explica mais tempo de música; se um pedaço bom dela anda no dobro, vale o dobro, porque a contagem mais lenta cabe nele e o contrário não.
   passos: [[hora, distância até a batida anterior]] */
function passoUnico(passos) {
  const perto = (v, x) => Math.abs(Math.log2(v / x)) < .11, soma = x => passos.reduce((s, [, d]) => s + (perto(d, x) ? d : 0), 0), todo = passos.reduce((s, [, d]) => s + d, 0);
  let bom = 0, maior = -1; for (const [, d] of passos) { const v = soma(d); if (v > maior) { maior = v; bom = d; } } const centro = x => meio(passos.filter(([, d]) => perto(d, x)).map(([, d]) => d)); bom = centro(bom);
  return bom > .56 && soma(bom / 2) > .3 * todo ? centro(bom / 2) : bom;
}
// O BPM que a pessoa já tem da música, no repertório, tira a dúvida entre a pulsação, o dobro e a metade. Fora disso, vale o que se ouve
const peloBpm = (p, bpm) => (bpm > 0 && [1, .5, 2].map(k => p * k).find(x => Math.abs(Math.log2(x * bpm / 60)) < .12)) || p;
/* A grade: um caminho pelos topos que anda sempre no passo da música. Ela pode respirar com quem toca, mas não dobra nem cai pela metade. Onde a música cala, completa por igual.
   P: [{ t, v }], a hora e a força de cada topo. Devolve [{ t, c }]: a hora e a certeza de 0 a 1 */
export function caminho(P, ate = Infinity, { passo, bpm } = {}) {
  const fortes = P.filter(p => p.v > 0); if (fortes.length < 6) return []; // passo: quando a música já tem um
  const passos = fortes.slice(1).map((p, i) => [p.t, p.t - fortes[i].t]).filter(d => d[1] > .22 && d[1] < 2); if (passos.length < 5) return [];
  const geral = passo || peloBpm(passoUnico(passos), bpm), iguais = passos.map(([t, d]) => [t, d > 1.5 * geral ? d / 2 : d]).filter(d => Math.abs(Math.log2(d[1] / geral)) < .2), perto = t => { const v = iguais.filter(d => Math.abs(d[0] - t) < 6).map(d => d[1]); return v.length > 4 ? meio(v) : geral; };
  const L = P.map(p => perto(p.t)), so = P.map(p => prende(p.v, -5, 5) + .5), nota = so.slice(), veio = P.map(() => -1), quantas = P.map(() => 1);
  for (let i = 0; i < P.length; i++) for (let j = i - 1; j >= 0; j--) {
    const d = P[i].t - P[j].t, l = (L[i] + L[j]) / 2; if (d < .7 * l) continue; if (d > 8.5 * l && d > 6 && veio[i] >= 0) break; const k = Math.max(1, Math.round(d / l)), foge = Math.abs(Math.log2(d / k / l));
    const v = nota[j] + so[i] - Math.min(9, 40 * foge * foge + 4 * foge) - Math.min(12, (k - 1) * 1.2); if (v > nota[i]) { nota[i] = v; veio[i] = j; quantas[i] = k; }
  }
  let f = 0; for (let i = 0; i < P.length; i++) if (nota[i] > nota[f]) f = i; const l = [];
  for (let i = f; i >= 0; i = veio[i]) { l.unshift({ t: P[i].t, c: certo(P[i].v) }); const j = veio[i], k = quantas[i]; if (j >= 0) for (let q = k - 1; q > 0; q--) l.unshift({ t: P[j].t + (P[i].t - P[j].t) * q / k, c: 0 }); }
  // Até as pontas da música, no mesmo passo
  for (const l0 = L[P.findIndex(p => p.t === l[0].t)]; l[0].t - l0 >= 0;) l.unshift({ t: l[0].t - l0, c: .5 }); if (ate < Infinity) for (const l1 = L[f]; l.at(-1).t + l1 <= ate;) l.push({ t: l.at(-1).t + l1, c: .5 }); return l;
}
/* Em que batida cai cada tempo 1. O compasso é um só na música inteira. Se ela pula ou sobra um tempo, a contagem recomeça no lugar certo e segue igual, mas só com prova forte: recomeçar custa caro */
const ESTRANHO = { 2: 2.5, 3: .3, 4: 0, 5: 2, 6: 1, 7: 2 }, RECOMECA = 24;
export function compassos(l, u, tempos = 0) {
  const forca = l.map(({ t }) => { const i = Math.round(t * FPS); return prende(Math.max(u[i - 1] ?? -9, u[i] ?? -9, u[i + 1] ?? -9), -6, 6); }), n = l.length; let bom = null;
  for (const c of tempos ? [tempos] : [4, 3, 2, 6, 5, 7]) {
    // nota[r]: a melhor conta até aqui com a batida de agora sendo a de número r do compasso
    let nota = Array(c).fill(0).map((_, r) => forca[0] * (r ? -.6 : 1)); const de = [null];
    for (let i = 1; i < n; i++) { const m = nota.indexOf(Math.max(...nota)), w = [], v = nota.map((_, r) => { const a = (r + c - 1) % c, novo = !r && nota[m] - RECOMECA > nota[a]; w.push(novo ? m : a); return (novo ? nota[m] - RECOMECA : nota[a]) + forca[i] * (r ? -.6 : 1); }); de.push(w); nota = v; }
    let r = nota.indexOf(Math.max(...nota)); const vale = nota[r] - ESTRANHO[c] * n / 4; if (bom && vale <= bom.vale) continue; const um = new Set(); for (let i = n - 1; i >= 0; i--) { if (!r) um.add(i); r = de[i]?.[r]; } bom = { vale, um, c };
  }
  return bom;
}
/* O pulso da música: { bpm, tempos, lista: [[hora, 1 no tempo forte]], duvida: [[começo, fim]] }. ate: até onde há som, em segundos. duvida: os trechos que vale a pena conferir.
   jeito: { bpm } do repertório, se houver, ou { passo, tempos } da música, quando só um trecho dela é ouvido de novo, para ele não trocar de pulsação */
export function pulsa({ b, u }, ate = Infinity, jeito = {}) {
  const l = caminho(topos(b).filter(p => p.t <= ate), Math.min(ate, b.length / FPS), jeito); return monta(jeito.alisa ? alisa(l) : l, u, jeito.tempos);
}
function monta(l, u, tempos) {
  if (l.length < 8) return null; const { um, c } = compassos(l, u, tempos), bpm = 60 / meio(l.slice(1).map((p, i) => p.t - l[i].t));
  return { bpm: Math.abs(bpm - Math.round(bpm)) < .2 ? Math.round(bpm) : +bpm.toFixed(1), tempos: c, lista: l.map((p, i) => [+p.t.toFixed(3), um.has(i) ? 1 : 0]), duvida: duvidas(l) };
}
/* Uma grade antiga, que troca de pulsação no meio, no mesmo passo do começo ao fim. É conta pura: vale na hora e sem internet, enquanto a inteligência não ouve de novo */
export function firma(pulso, dura, bpm) {
  const u = []; for (const [t, um] of pulso.lista) u[Math.round(t * FPS)] = um ? 3 : -3; const p = monta(caminho(pulso.lista.map(([t]) => ({ t, v: 3 })), dura, { bpm }), u); return p ? { ...pulso, ...p } : pulso;
}
// Trechos com batida que a inteligência não ouviu bem, ou com o passo fora do que vem em volta
export function duvidas(l) {
  const d = l.map((p, i) => i ? p.t - l[i - 1].t : 0), ruim = l.map((p, i) => { const v = d.slice(Math.max(1, i - 6), i + 7), m = meio(v.length ? v : [1]); return +(p.c < .35) + +(i > 0 && Math.abs(Math.log2(d[i] / m)) > .16); }), sai = [];
  for (let i = 0; i < l.length; i++) { const a = Math.max(0, i - 3), z = Math.min(l.length, i + 4); if (!ruim[i] || ruim.slice(a, z).filter(Boolean).length < 2) continue; const p = [l[a].t, l[z - 1].t], q = sai.at(-1); if (q && p[0] - q[1] < 2) q[1] = p[1]; else sai.push(p); }
  return sai.map(p => p.map(t => +t.toFixed(2)));
}
