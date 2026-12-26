// Limpeza ao vivo do instrumento isolado. As outras faixas dizem o que não é dele: em cada frequência e a cada instante,
// o que pertence mais aos outros abaixa. Trabalha em pedaços, um pouco antes de tocar, com contexto dos dois lados para não ter emenda.
import { fft } from './onda.js';
import { leFaixa } from './faixa.js';
const N = 4096, H = 1024, BINS = N / 2 + 1, TAXA = 44100;
// A janela entra duas vezes (na ida e na volta); com passo de 1/4 a soma dela ao quadrado dá sempre 2
const janela = Float64Array.from({ length: N }, (_, i) => Math.sqrt(.5 - .5 * Math.cos(2 * Math.PI * i / N)));
const PISO = .03, RIVAL = .15, VOLTA = 4, PAUSA = 10 ** (-26 / 20); // piso: nunca zera de vez, para o som não ficar picotado. rival: quanto pesa o que é dos outros
const GRAVE = { voz: 80, bateria: 0, baixo: 25, guitarra: 65, piano: 25, outros: 0 }; // abaixo disso o instrumento não toca

// ouve(id, de, n) devolve n amostras (esquerda e direita alternadas, -1 a 1) a partir de "de"; fora da música, silêncio
// forte: o volume normal do instrumento. Quando ele fica muito abaixo disso está em pausa, e o que sobra é resto dos outros
// quais: [{ id, forte, ganho }]. Devolve [esquerda, direita] de cada uma, separadas, porque cada trilha pode sair por um lado
export async function limpa(ouve, ids, quais, ini, n) {
  const q0 = Math.floor(ini / H) - 4 - VOLTA, q1 = Math.ceil((ini + n) / H) + 1 + VOLTA, Q = q1 - q0 + 1, de = q0 * H, tam = (Q - 1) * H + N;
  const P = ids.map(() => new Float32Array(Q * BINS)), R = ids.map(() => Array(Q)), I = ids.map(() => Array(Q)), querem = new Set(quais.map(x => ids.indexOf(x.id)));
  const sons = await Promise.all(ids.map(x => ouve(x, de, tam)));
  sons.forEach((x, f) => {
    for (let q = 0; q < Q; q++) {
      const re = new Float64Array(N), im = new Float64Array(N), p = P[f]; for (let i = 0, j = q * H * 2; i < N; i++) { re[i] = x[j++] * janela[i]; im[i] = x[j++] * janela[i]; }
      fft(re, im); for (let k = 0; k < BINS; k++) { const m = N - k & N - 1; p[q * BINS + k] = re[k] ** 2 + im[k] ** 2 + re[m] ** 2 + im[m] ** 2; }
      if (querem.has(f)) { R[f][q] = re; I[f][q] = im; }
    }
  });
  // A força de cada som em volta de cada ponto: média de 3 instantes por 3 frequências
  const S = P.map(p => { const v = new Float32Array(Q * BINS), t = new Float32Array(Q * BINS); for (let q = 0; q < Q; q++) for (let k = 0, i = q * BINS; k < BINS; k++, i++) v[i] = p[i] + (k ? p[i - 1] : 0) + (k < BINS - 1 ? p[i + 1] : 0); for (let q = 0; q < Q; q++) for (let k = 0, i = q * BINS; k < BINS; k++, i++) t[i] = v[i] + (q ? v[i - BINS] : 0) + (q < Q - 1 ? v[i + BINS] : 0); return t; });
  return quais.map(({ id, forte = 0, ganho = 1 }) => {
    const e = new Float32Array(n), d = new Float32Array(n), eu = ids.indexOf(id), corte = GRAVE[id] * N / TAXA, nivel = Float64Array.from({ length: Q }, (_, q) => { let s = 0, c = 0; for (let j = Math.max(0, q * H - VOLTA * H) * 2, z = Math.min(tam, q * H + N + VOLTA * H) * 2; j < z; j += 4) { s += sons[eu][j] ** 2; c++; } return Math.sqrt(s / c); });
    for (let q = VOLTA; q < Q - VOLTA; q++) {
      const re = R[eu][q], im = I[eu][q], porta = Math.max(.08, 1 / (1 + (forte * PAUSA / (nivel[q] + 1e-9)) ** 2)) * ganho;
      for (let k = 0; k < BINS; k++) {
        const i = q * BINS + k, s = S[eu][i]; let r = 0; for (let f = 0; f < S.length; f++) if (f !== eu) r += S[f][i];
        let g = Math.max(PISO, s / (s + RIVAL * r + 1e-9)) * porta; if (k < corte) g *= (k / corte) ** 2;
        re[k] *= g; im[k] *= g; if (k && k < N / 2) { re[N - k] *= g; im[N - k] *= g; }
      }
      for (let i = 0; i < N; i++) im[i] = -im[i]; fft(re, im); // a volta é a mesma conta com o sinal trocado
      const z = de + q * H - ini; for (let i = Math.max(0, -z); i < N && z + i < n; i++) { e[z + i] += re[i] * janela[i] / N / 2; d[z + i] -= im[i] * janela[i] / N / 2; }
    }
    return [e, d];
  });
}

// Um instrumento baixinho sobe de volume quando fica sozinho, sem passar do limite. Faixa quase vazia não sobe, para não aumentar chiado
export async function reforco(ouve, id, total) {
  const n = 22050, fs = []; let pico = 0;
  for (let k = 0; k < 40; k++) { const x = await ouve(id, Math.round((total - n) * (k + .5) / 40), n); let s = 0; for (const v of x) { s += v * v; pico = Math.max(pico, Math.abs(v)); } fs.push(Math.sqrt(s / x.length)); }
  const forte = fs.sort((a, b) => a - b)[33]; return { forte, pico };
}
// Quanto sobe o conjunto dos isolados. É um ganho só para todos, para o equilíbrio entre eles continuar o da gravação
export function sobeJunto(rs) { const forte = Math.hypot(...rs.map(r => r.forte)), pico = rs.reduce((s, r) => s + r.pico, 0); return !rs.length || forte < .003 ? 1 : Math.max(1, Math.min(4, .12 / forte, .8 / pico)); }

if (typeof WorkerGlobalScope !== 'undefined') {
  let ids, total, musica; const ouve = async (id, de, n) => {
    const x = new Float32Array(n * 2), a = Math.max(0, de), z = Math.min(total, de + n); if (z <= a) return x;
    const p = await leFaixa(musica, id, a, z); for (let i = 0, j = (a - de) * 2; i < p.length; i++, j++) x[j] = p[i] / 32768; return x;
  };
  let fila = Promise.resolve();
  onmessage = ({ data: d }) => { fila = fila.then(async () => {
    try {
      ({ ids, total, musica } = d); // total: até onde a separação já chegou
      if (d.reforco) return postMessage({ vez: d.vez, ...await reforco(ouve, d.id, total) });
      const sons = await limpa(ouve, ids, d.quais, d.ini, d.n); postMessage({ vez: d.vez, sons }, sons.flat().map(x => x.buffer));
    } catch (e) { postMessage({ vez: d.vez, erro: String(e?.message || e) }); }
  }); };
}
