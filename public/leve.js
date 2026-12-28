// A música já misturada, para tocar com o app fora da tela. Na tela, cada trilha toca separada, para os botões responderem na hora; fora dela ninguém mexe nos botões,
// e o celular, ocupado com outro app, engasga com tanto som ao vivo. Aqui sai um som só, com volumes, lados, limpeza, tom e velocidade já dentro, feito alguns segundos antes de tocar.
import { leNoTempo } from './faixa.js';
import { muda } from './tom.js';
import { limpa } from './limpa.js';
import { matriz } from './lado.js';
const TAXA = 44100, BLOCO = TAXA * 2, ANTES = TAXA / 2; // ANTES: a peça do tom começa meio segundo atrás, para já estar firme no primeiro som que vale

/* p: { ids, faixas: [{ id, g, lado, limpa, forte }], semitons, vel, ini, ate }. ouve(id, de, n) devolve n amostras, L e R alternados, de -1 a 1; fora da música, silêncio.
   Devolve uma função que dá o próximo pedaço, [esquerda, direita], no tempo em que ele toca, ou null no fim */
export async function levinha({ ids, faixas, semitons, vel, ini, ate }, ouve) {
  const mexe = semitons || vel !== 1, tocam = faixas.filter(f => f.g > 0), grupos = mexe ? [[tocam.filter(f => f.id !== 'bateria'), semitons], [tocam.filter(f => f.id === 'bateria'), 0]].filter(([q]) => q.length) : [[tocam, 0]]; // a bateria não muda de tom
  const filas = []; for (const [quais, st] of grupos) { const m = st || vel !== 1; filas.push({ quais, em: ini - (m ? ANTES : 0), muda: m ? await muda(st, vel, ANTES / vel) : x => x, resto: [[], []].map(() => new Float32Array(0)) }); }
  const total = Math.round((ate - ini) / vel); let saiu = 0;
  const poe = (s, L, R, { g, lado }) => { const [ll, lr, rl, rr] = matriz(lado).map(v => v * g); for (let k = 0; k < s[0].length; k++) { const l = L(k), r = R(k); s[0][k] += l * ll + r * rl; s[1][k] += l * lr + r * rr; } };
  async function mistura(quais, de, n) {
    const s = [new Float32Array(n), new Float32Array(n)], cruas = quais.filter(f => !f.limpa), limpas = quais.filter(f => f.limpa);
    for (const f of cruas) { const p = await ouve(f.id, de, n); poe(s, k => p[2 * k], k => p[2 * k + 1], f); }
    if (limpas.length) (await limpa(ouve, ids, limpas.map(({ id, forte }) => ({ id, forte })), de, n)).forEach(([e, d], i) => poe(s, k => e[k], k => d[k], limpas[i])); return s;
  }
  return async () => {
    const quer = Math.min(BLOCO, total - saiu); if (quer <= 0) return null; if (!filas.length) { saiu += quer; return [new Float32Array(quer), new Float32Array(quer)]; }
    for (const f of filas) while (f.resto[0].length < quer) { const y = f.muda(await mistura(f.quais, f.em, TAXA)); f.em += TAXA; f.resto = f.resto.map((r, c) => { const z = new Float32Array(r.length + y[c].length); z.set(r); z.set(y[c], r.length); return z; }); }
    const s = [0, 1].map(c => { const y = new Float32Array(quer); for (const f of filas) { const r = f.resto[c]; for (let k = 0; k < quer; k++) y[k] += r[k]; } return y; }); for (const f of filas) f.resto = f.resto.map(r => r.slice(quer)); saiu += quer; return s;
  };
}

if (typeof WorkerGlobalScope !== 'undefined') {
  let vez = 0, proximo = null, fila = Promise.resolve();
  // { vez, comeca } abre uma música; { vez } pede mais um pedaço. O que é de uma vez antiga não volta
  onmessage = ({ data: d }) => { vez = d.vez; fila = fila.then(async () => {
    if (d.vez !== vez) return;
    try {
      if (d.comeca) { const { musica, minhas, total } = d.comeca; proximo = await levinha(d.comeca, async (id, de, n) => { const x = new Float32Array(n * 2), a = Math.max(0, de), z = Math.min(total, de + n); if (z <= a) return x; const p = await leNoTempo(musica, id, minhas, a, z); for (let i = 0, j = (a - de) * 2; i < p.length; i++, j++) x[j] = p[i] / 32768; return x; }); }
      const som = await proximo(); postMessage({ vez: d.vez, som }, som ? som.map(x => x.buffer) : []);
    } catch (e) { postMessage({ vez: d.vez, erro: String(e?.message || e) }); }
  }); };
}
