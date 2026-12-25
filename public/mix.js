// Monta o áudio que a pessoa baixa, do jeito que a tela está (volumes, quem toca, limpeza, tom, velocidade e metrônomo): a mixagem em MP3 ou uma faixa em WAV.
// Vai em pedaços, da leitura ao MP3, para uma música longa não encher a memória do celular.
import { createEncoder } from './pecas/mp3.mjs';
import { leNoTempo, cabecalhoWav } from './faixa.js';
import { modula } from './tom.js';
import { limpaVarias, reforco } from './limpa.js';
const TAXA = 44100, B = TAXA * 4;

/* Devolve uma função que recebe [esq, dir] e dá o som no tom e na velocidade pedidos, já sem o atraso da peça */
export async function muda(semitons, vel) {
  const m = await modula(2), le = 2 ** (semitons / 12); m.ajusta(le / vel, le); let fora = Math.round(m.atraso);
  return som => {
    const sai = [[], []]; for (let i = 0; i < som[0].length; i += 1024) { const n = Math.min(1024, som[0].length - i); m.poe(som.map(x => x.subarray(i, i + n)), n); const p = m.pronto, l = [new Float32Array(p), new Float32Array(p)]; m.tira(l, p); const pula = Math.min(fora, p); fora -= pula; l.forEach((x, c) => sai[c].push(x.subarray(pula))); }
    return sai.map(l => { const y = new Float32Array(l.reduce((s, p) => s + p.length, 0)); let k = 0; for (const p of l) { y.set(p, k); k += p.length; } return y; });
  };
}
const soma = (a, b) => a.map((x, c) => { const y = new Float32Array(Math.max(x.length, b[c].length)); y.set(x); b[c].forEach((v, i) => { y[i] += v; }); return y; });

/* faixas: { baixo: volume de 0 a 1 }, só as que tocam. so: a isolada. cru: uma faixa para outro programa, no volume dela. cliques: [[hora, tempo forte]], no volume clica.
   Faixa que não está em ids é trilha autoral: não passa pela limpeza. pontas: a música foi cortada, e o som entra e sai macio */
export async function mistura({ total, faixas, so, cru, limpeza, semitons, vel, cliques, clica = 1, pontas }, ouve, ids, poe, avisa = () => {}) {
  const tocam = Object.keys(faixas), dela = x => ids.includes(x), daMusica = tocam.filter(dela), mexe = semitons || vel !== 1, tamanho = Math.round(total / vel), fortes = {}; let sobe = 1;
  const pega = async (quais, i, n) => { const e = new Float32Array(n), d = new Float32Array(n); for (const id of quais) { const p = await ouve(id, i, n), g = faixas[id]; for (let k = 0; k < n; k++) { e[k] += p[2 * k] * g; d[k] += p[2 * k + 1] * g; } } return [e, d]; };
  const inteira = daMusica.length === ids.length && new Set(daMusica.map(id => faixas[id])).size === 1; limpeza &&= !inteira; // com tudo no mesmo volume é a própria gravação: limpar só tiraria som
  if (!dela(so)) so = null; if (limpeza || so) for (const id of daMusica) { const r = await reforco(ouve, id, total); fortes[id] = r.forte; if (so && !cru) sobe = r.ganho; }
  const limpas = async (quais, i, n) => { const m = quais.filter(dela), a = quais.filter(x => !dela(x)), x = m.length ? await limpaVarias(ouve, ids, m.map(id => ({ id, forte: fortes[id], ganho: faixas[id] })), i, n) : null; return !x ? pega(a, i, n) : a.length ? soma(x, await pega(a, i, n)) : x; };
  if (!so && !cru) { // baixar os outros deixa a música fraca: o conjunto volta a um volume bom, sem estourar
    let pico = 0; for (let i = 0; i < total; i += B) for (const c of await pega(tocam, i, Math.min(B, total - i))) for (const v of c) pico = Math.max(pico, Math.abs(v)); sobe = pico < .003 ? 1 : Math.min(4, .92 / pico);
  }
  // A bateria anda na velocidade, mas não muda de tom
  const grupos = mexe ? [[tocam.filter(x => x !== 'bateria'), semitons], [tocam.filter(x => x === 'bateria'), 0]].filter(g => g[0].length) : [[tocam, 0]], filas = []; for (const [quais, st] of grupos) filas.push({ quais, muda: mexe ? await muda(st, vel) : x => x, resto: [new Float32Array(0), new Float32Array(0)] });
  let saiu = 0, c0 = 0; const horas = cliques.map(([h, um]) => [Math.round(h / vel * TAXA), um]);
  for (let i = 0; saiu < tamanho; i += B) {
    for (const f of filas) {
      const n = Math.min(B, Math.max(0, total - i)); let x = !n ? [new Float32Array(B), new Float32Array(B)] : limpeza ? await limpas(f.quais, i, n) : await pega(f.quais, i, n); if (n < B && mexe) x = x.map(c => { const y = new Float32Array(B); y.set(c); return y; }); // o silêncio no fim empurra para fora o que ficou na peça
      const y = f.muda(x); f.resto = f.resto.map((r, c) => { const z = new Float32Array(r.length + y[c].length); z.set(r); z.set(y[c], r.length); return z; });
    }
    const n = Math.min(tamanho - saiu, ...filas.map(f => f.resto[0].length)); if (!n) continue; const s = filas.map(f => f.resto.map(r => r.slice(0, n))).reduce(soma); for (const f of filas) f.resto = f.resto.map(r => r.slice(n));
    for (const c of s) for (let k = 0; k < n; k++) c[k] *= sobe;
    while (c0 < horas.length && horas[c0][0] + 2205 <= saiu) c0++; for (let k = c0; k < horas.length && horas[k][0] < saiu + n; k++) { const [h, um] = horas[k], f = um ? 1650 : 1100; for (let j = Math.max(0, saiu - h); j < 2205 && h + j - saiu < n; j++) { const v = Math.sin(2 * Math.PI * f * j / TAXA) * Math.exp(-j / 350) * Math.min(1, j / 20) * (um ? .75 : .5) * clica; s[0][h + j - saiu] += v; s[1][h + j - saiu] += v; } }
    if (pontas) for (const c of s) for (let k = 0; k < n; k++) { const p = Math.min(saiu + k, tamanho - 1 - saiu - k); if (p < 400) c[k] *= p / 400; }
    for (const c of s) for (let k = 0; k < n; k++) c[k] = Math.max(-.99, Math.min(.99, c[k]));
    poe(s); saiu += n; avisa(saiu / tamanho);
  }
}

if (typeof WorkerGlobalScope !== 'undefined') onmessage = async ({ data: d }) => {
  try {
    const ouve = async (id, de, n) => { const x = new Float32Array(n * 2), a = Math.max(0, de), z = Math.min(d.total, de + n), ini = d.ini || 0; if (z <= a) return x; const p = await leNoTempo(d.musica, id, d.minhas, ini + a, ini + z); for (let i = 0, j = (a - de) * 2; i < p.length; i++, j++) x[j] = p[i] / 32768; return x; };
    const partes = [], conta = feito => postMessage({ feito });
    if (d.wav) { await mistura(d, ouve, d.ids, s => { const p = new Int16Array(2 * s[0].length); for (let i = 0; i < s[0].length; i++) { p[2 * i] = s[0][i] * 32767; p[2 * i + 1] = s[1][i] * 32767; } partes.push(new Blob([p])); }, conta); return postMessage({ arquivo: new Blob([cabecalhoWav(partes.reduce((s, p) => s + p.size, 0) / 4), ...partes], { type: 'audio/wav' }) }); }
    const mp3 = await createEncoder('audio/mpeg', await WebAssembly.compile(await (await fetch('./pecas/mp3.wasm')).arrayBuffer())); mp3.configure({ channels: 2, sampleRate: TAXA, bitrate: 192 }); // taxa fixa: com a variável, alguns celulares mostram a duração errada
    await mistura(d, ouve, d.ids, s => partes.push(mp3.encode(s).slice()), conta); partes.push(mp3.finalize().slice()); postMessage({ arquivo: new Blob(partes, { type: 'audio/mpeg' }) });
  } catch (e) { postMessage({ erro: String(e?.message || e) }); }
};
