// Muda o tom e a velocidade. A peça pronta (pecas/tom.mjs) desafina os graves quando ela mesma muda o tom, até 17 centésimos de semitom,
// mas estica o tempo sem desafinar nada. Então aqui ela só estica, e a troca de tom vem de ler o resultado mais depressa ou mais devagar.
import Peca from './pecas/tom.mjs';
const PONTAS = 24, FASES = 256, TAXA_TOM = 44100;
const sinc = corte => { const t = new Float32Array((FASES + 1) * PONTAS); for (let f = 0; f <= FASES; f++) { let s = 0; for (let k = 0; k < PONTAS; k++) { const x = k - PONTAS / 2 + 1 - f / FASES, w = .5 + .5 * Math.cos(2 * Math.PI * x / PONTAS), y = x * corte * Math.PI; s += t[f * PONTAS + k] = (Math.abs(y) < 1e-9 ? 1 : Math.sin(y) / y) * Math.max(0, w); } for (let k = 0; k < PONTAS; k++) t[f * PONTAS + k] /= s; } return t; };

/* estica: quantas vezes o som fica mais longo. le: quantas vezes o tom sobe. O tempo final é estica / le */
export class Modula {
  constructor(w, canais = 2) { this.w = w; this.C = canais; w._presetDefault(canais, TAXA_TOM); w._setTransposeSemitones(0, 0); this.cabe = 0; this.sobraSai = 0; this.fila = Array.from({ length: canais }, () => new Float32Array(16384)); this.tem = PONTAS; this.onde = 0; this.ajusta(1, 1); }
  ajusta(estica, le) { if (this.estica === estica && this.le === le) return; this.estica = estica; this.le = le; this.tabela = sinc(Math.min(1, .97 / le)); }
  get atraso() { return this.w._inputLatency() * this.estica / this.le + (this.w._outputLatency() + PONTAS / 2) / this.le; } // em amostras de saída
  memoria(c, n) { const w = this.w; return new Float32Array((w.exports ? w.exports.memory : w.HEAP8).buffer, this.lugar + 4 * this.cabe * c, n); }
  poe(som, n) { // som: um Float32Array por canal
    const q = n * this.estica + this.sobraSai, m = Math.floor(q); this.sobraSai = q - m; if (Math.max(n, m) > this.cabe) { this.cabe = Math.max(n, m) + 64; this.lugar = this.w._setBuffers(this.C, this.cabe); }
    for (let c = 0; c < this.C; c++) { const a = this.memoria(c, n); if (som[c]) a.set(som[c].subarray(0, n)); else a.fill(0); } this.w._process(n, m);
    for (let c = 0; c < this.C; c++) { if (this.tem + m > this.fila[c].length) { const g = new Float32Array((this.tem + m) * 2); g.set(this.fila[c]); this.fila[c] = g; } this.fila[c].set(this.memoria(this.C + c, m), this.tem); } this.tem += m;
  }
  get pronto() { return Math.max(0, Math.ceil((this.tem - PONTAS - this.onde) / this.le)); }
  tira(sai, n) {
    const t = this.tabela; for (let c = 0; c < this.C; c++) { const f = this.fila[c], s = sai[c]; let o = this.onde; for (let i = 0; i < n; i++, o += this.le) { const b = Math.floor(o), g = (o - b) * FASES, a = Math.floor(g), r = g - a; let v = 0, z = 0; const p = a * PONTAS; for (let k = 0; k < PONTAS; k++) { v += f[b + k] * t[p + k]; z += f[b + k] * t[p + PONTAS + k]; } s[i] = v + (z - v) * r; } }
    this.onde += n * this.le; const b = Math.floor(this.onde); if (b > 4096) { for (const f of this.fila) f.copyWithin(0, b, this.tem); this.tem -= b; this.onde -= b; }
  }
}
export const modula = async canais => { const w = await Peca(); w._main(); return new Modula(w, canais); };

/* Devolve uma função que recebe [esq, dir] e dá o som no tom e na velocidade pedidos, já sem o atraso da peça. antes: quanto mais tirar do começo, em amostras que saem */
export async function muda(semitons, vel, antes = 0) {
  const m = await modula(2), le = 2 ** (semitons / 12); m.ajusta(le / vel, le); let fora = Math.round(m.atraso + antes);
  return som => {
    const sai = [[], []]; for (let i = 0; i < som[0].length; i += 1024) { const n = Math.min(1024, som[0].length - i); m.poe(som.map(x => x.subarray(i, i + n)), n); const p = m.pronto, l = [new Float32Array(p), new Float32Array(p)]; m.tira(l, p); const pula = Math.min(fora, p); fora -= pula; l.forEach((x, c) => sai[c].push(x.subarray(pula))); }
    return sai.map(l => { const y = new Float32Array(l.reduce((s, p) => s + p.length, 0)); let k = 0; for (const p of l) { y.set(p, k); k += p.length; } return y; });
  };
}

// Dentro do aparelho de som do navegador, ao vivo: o som entra e sai no mesmo passo, só o tom muda. Recebe quantas vezes o tom sobe e responde o atraso, em segundos.
// 'dorme': com o app fora da tela o som vem pronto, e a peça para de gastar o celular, meio segundo depois, já sem resto de som dentro. 'acorda' desfaz
if (typeof AudioWorkletProcessor === 'function') registerProcessor('ensaio-tom', class extends AudioWorkletProcessor {
  constructor() { super(); this.falta = Infinity; modula(2).then(m => { this.m = m; this.port.onmessage = ({ data: s }) => { this.falta = s === 'dorme' ? 172 : Infinity; if (typeof s === 'string') return; m.ajusta(s, s); this.port.postMessage(m.atraso / TAXA_TOM); }; this.port.postMessage('pronto'); }); }
  process([e], [s]) { const m = this.m; if (!m || this.falta <= 0) return true; this.falta--; m.poe(e, 128); if (m.pronto >= 128) m.tira(s, 128); return true; }
});
