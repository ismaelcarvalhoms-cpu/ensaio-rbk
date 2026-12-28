// O limitador do ganho: olha 5 ms à frente e só abaixa o instante em que o som passaria do máximo, sem rasgar. O que está abaixo do máximo sai igual ao que entrou.
export function limitador(taxa, teto = .97) {
  const n = Math.round(taxa * .005), solta = 1 - Math.exp(-1 / (taxa * .18)), alvos = new Float32Array(n).fill(1), medias = new Float32Array(n).fill(1); let filas = [], k = 0, ganho = 1, soma = n;
  // Muda canais no lugar, com 5 ms de atraso
  return canais => {
    while (filas.length < canais.length) filas.push(new Float32Array(n)); const quantos = canais[0].length;
    for (let i = 0; i < quantos; i++) {
      let pico = 0; for (const c of canais) pico = Math.max(pico, Math.abs(c[i])); alvos[k] = pico > teto ? teto / pico : 1; let menor = 1; if (ganho < 1 || pico > teto) for (let j = 0; j < n; j++) if (alvos[j] < menor) menor = alvos[j];
      ganho = menor < ganho ? menor : Math.min(1, ganho + (menor - ganho) * solta + 1e-7); if (ganho > menor) ganho = menor; soma += ganho - medias[k]; medias[k] = ganho; const g = Math.min(1, soma / n); // a média chega ao ponto certo bem na hora do pico
      const antes = k; k = (k + 1) % n; canais.forEach((c, q) => { const v = filas[q][antes]; filas[q][antes] = c[i]; c[i] = v * g; }); if (!antes) { soma = 0; for (const v of medias) soma += v; }
    }
  };
}
if (typeof registerProcessor === 'function') registerProcessor('limite', class extends AudioWorkletProcessor {
  constructor() { super(); this.limita = limitador(sampleRate); }
  process([entra], [sai]) { if (entra.length) { sai.forEach((c, i) => c.set(entra[i] || entra[0])); this.limita(sai); } return true; }
});
