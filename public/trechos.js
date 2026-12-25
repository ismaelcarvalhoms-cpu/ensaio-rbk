// Corta a voz em trechos de até 28 segundos, sempre num respiro, e pula onde ninguém canta. A IA de transcrição inventa palavras no silêncio.
export function trechos(voz, taxa = 16000) {
  const P = taxa / 20, n = Math.floor(voz.length / P), f = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let k = i * P; k < (i + 1) * P; k++) s += voz[k] ** 2; f[i] = Math.sqrt(s / P); }
  const forte = [...f].sort((a, b) => a - b)[Math.floor(n * .95)] || 0, piso = Math.max(.002, forte * .06), canta = [];
  for (let i = 0; i < n; i++) if (f[i] > piso) { const u = canta.at(-1); if (u && i - u[1] <= 12) u[1] = i + 1; else canta.push([i, i + 1]); }
  const frases = canta.filter(([a, b]) => b - a >= 5), MAX = 28 * 20, sai = [];
  const poe = (a, b) => { const u = sai.at(-1); if (u && b - u[0] <= MAX && a - u[1] < 50) u[1] = b; else sai.push([a, b]); };
  for (let [a, b] of frases) {
    while (b - a > MAX) { let c = a + MAX * .5; for (let i = c; i < a + MAX - 4; i++) if (f[i - 1] + f[i] + f[i + 1] < f[c - 1] + f[c] + f[c + 1]) c = i; poe(a, c); a = c; } // frase longa demais: corta no ponto mais baixo
    poe(a, b);
  }
  return sai.map(([a, b]) => [Math.max(0, a / 20 - .2), Math.min(voz.length / taxa, b / 20 + .3)]);
}
