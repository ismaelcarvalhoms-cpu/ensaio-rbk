// Passa a onda para frequências e volta, do jeito que o Demucs espera. Feito aqui, e não dentro do modelo, economiza uns 250 MB de memória.
const N = 4096, H = 1024, LOG = 12;
export const TRECHO = 343980, QUADROS = 336, FAIXAS_F = 2048;
const janela = Float64Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N));
const cos = Float64Array.from({ length: N / 2 }, (_, i) => Math.cos(2 * Math.PI * i / N)), sen = Float64Array.from({ length: N / 2 }, (_, i) => -Math.sin(2 * Math.PI * i / N));
const troca = Uint16Array.from({ length: N }, (_, i) => { let r = 0; for (let b = 0; b < LOG; b++) r |= (i >> b & 1) << LOG - 1 - b; return r; });
const re = new Float64Array(N), im = new Float64Array(N);
export function fft(re, im) {
  for (let i = 0; i < N; i++) { const j = troca[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let m = 1, salto = N / 2; m < N; m *= 2, salto /= 2) for (let k = 0; k < m; k++) {
    const c = cos[k * salto], s = sen[k * salto];
    for (let a = k; a < N; a += 2 * m) { const b = a + m, x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; }
  }
}
const espelho = i => i < 0 ? -i : i >= TRECHO ? 2 * (TRECHO - 1) - i : i;

// onda: esquerda e direita em seguida. sai: [4, 2048, 336], com parte real e imaginária de cada lado. Os dois lados vão numa conta só
export function paraFrequencia(onda, sai) {
  const g = FAIXAS_F * QUADROS;
  for (let q = 0; q < QUADROS; q++) {
    const ini = q * H - 1536;
    for (let i = 0; i < N; i++) { const p = espelho(ini + i); re[i] = onda[p] * janela[i]; im[i] = onda[TRECHO + p] * janela[i]; }
    fft(re, im);
    for (let k = 0; k < FAIXAS_F; k++) {
      const j = N - k & N - 1, o = k * QUADROS + q;
      sai[o] = (re[k] + re[j]) / 128; sai[g + o] = (im[k] - im[j]) / 128; sai[2 * g + o] = (im[k] + im[j]) / 128; sai[3 * g + o] = (re[j] - re[k]) / 128;
    }
  }
}

const TAM = TRECHO + 2 * N, soma = [new Float64Array(TAM), new Float64Array(TAM)];
// O peso das janelas somadas conta também os quadros vazios das pontas, como no Demucs
const pesos = new Float64Array(TAM); for (let q = -2; q < QUADROS + 2; q++) for (let i = 0; i < N; i++) { const p = q * H + i - 1536 + N; if (p >= 0 && p < TAM) pesos[p] += janela[i] ** 2; }
// z: [6, 2, 2, 2048, 336]. Soma o resultado da faixa f em y ([6, 2, TRECHO])
export function paraOnda(z, f, y) {
  const g = FAIXAS_F * QUADROS, b = f * 4 * g;
  soma[0].fill(0); soma[1].fill(0);
  for (let q = 0; q < QUADROS; q++) {
    re[N / 2] = im[N / 2] = 0;
    for (let k = 0; k < FAIXAS_F; k++) { // esquerda + i·direita; a inversa sai pela mesma conta, com o sinal da parte imaginária trocado
      const o = b + k * QUADROS + q, a = z[o], c = k ? z[g + o] : 0, d = z[2 * g + o], e = k ? z[3 * g + o] : 0;
      re[k] = a - e; im[k] = -(c + d);
      if (k) { re[N - k] = a + e; im[N - k] = -(d - c); }
    }
    fft(re, im);
    const p = q * H - 1536 + N;
    for (let i = 0; i < N; i++) { soma[0][p + i] += re[i] * janela[i]; soma[1][p + i] -= im[i] * janela[i]; }
  }
  for (let c = 0; c < 2; c++) { const s = soma[c], o = (f * 2 + c) * TRECHO; for (let i = 0; i < TRECHO; i++) y[o + i] += s[N + i] / pesos[N + i] / 64; }
}
