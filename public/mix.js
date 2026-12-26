// Monta o áudio que a pessoa baixa, do jeito que a tela está (volumes, quem toca, limpeza, tom, velocidade e metrônomo): a mixagem em MP3 ou uma faixa em WAV.
// Vai em pedaços, da leitura ao MP3, para uma música longa não encher a memória do celular.
import { createEncoder } from './pecas/mp3.mjs';
import { leNoTempo, cabecalhoWav } from './faixa.js';
import { modula } from './tom.js';
import { limpa, reforco, sobeJunto } from './limpa.js';
import { matriz } from './lado.js';
import { ADIANTA } from './guia.js';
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

/* faixas: { baixo: volume de 0 a 1 }, só as que tocam. so: [as isoladas]. cru: uma faixa para outro programa, no volume dela. cliques: [[hora, tempo forte]], no volume clica.
   lados: { baixo: de -1 (só L) a 1 (só R) }, também para metro e guia. guia: { sons, falas: [[hora, fala]], ganho, antes }, a voz guia; antes: a contagem que vem antes da música.
   Faixa que não está em ids é trilha autoral: não passa pela limpeza. pontas: a música foi cortada, e o som entra e sai macio */
export async function mistura({ total, faixas, so, cru, limpeza, semitons, vel, cliques, clica = 1, pontas, lados = {}, guia }, ouve, ids, poe, avisa = () => {}) {
  const tocam = Object.keys(faixas), dela = x => ids.includes(x), daMusica = tocam.filter(dela), mexe = semitons || vel !== 1, tamanho = Math.round(total / vel), fortes = {}, vao = Math.round((guia?.antes || 0) / vel * TAXA); let sobe = 1; // vao: a contagem, antes da música
  const soma1 = (sai, [e, d], g, id) => { const [ll, lr, rl, rr] = matriz(lados[id] || 0); for (let k = 0; k < e.length; k++) { sai[0][k] += (e[k] * ll + d[k] * rl) * g; sai[1][k] += (e[k] * lr + d[k] * rr) * g; } };
  const pega = async (quais, i, n) => { const s = [new Float32Array(n), new Float32Array(n)]; for (const id of quais) { const p = await ouve(id, i, n); soma1(s, [0, 1].map(c => { const x = new Float32Array(n); for (let k = 0; k < n; k++) x[k] = p[2 * k + c]; return x; }), faixas[id], id); } return s; };
  const inteira = daMusica.length === ids.length && new Set(daMusica.map(id => faixas[id])).size === 1; limpeza &&= !inteira; // com tudo no mesmo volume é a própria gravação: limpar só tiraria som
  if (!so?.length || !so.every(dela)) so = null; if (limpeza || so) { for (const id of daMusica) fortes[id] = await reforco(ouve, id, total); if (so && !cru) sobe = sobeJunto(so.map(id => fortes[id])); }
  const limpas = async (quais, i, n) => { const m = quais.filter(dela), s = await pega(quais.filter(x => !dela(x)), i, n); if (m.length) (await limpa(ouve, ids, m.map(id => ({ id, forte: fortes[id].forte })), i, n)).forEach((x, k) => soma1(s, x, faixas[m[k]], m[k])); return s; };
  if (!so && !cru) { // baixar os outros deixa a música fraca: o conjunto volta a um volume bom, sem estourar
    let pico = 0; for (let i = 0; i < total; i += B) for (const c of await pega(tocam, i, Math.min(B, total - i))) for (const v of c) pico = Math.max(pico, Math.abs(v)); sobe = pico < .003 ? 1 : Math.min(4, .92 / pico);
  }
  // A bateria anda na velocidade, mas não muda de tom
  const grupos = mexe ? [[tocam.filter(x => x !== 'bateria'), semitons], [tocam.filter(x => x === 'bateria'), 0]].filter(g => g[0].length) : [[tocam, 0]], filas = []; for (const [quais, st] of grupos) filas.push({ quais, muda: mexe ? await muda(st, vel) : x => x, resto: [new Float32Array(0), new Float32Array(0)] });
  // O metrônomo e a voz guia entram por cima, no lugar certo do arquivo. de: a amostra em que o pedaço s começa
  const clicar = [1100, 1650].map((f, um) => Float32Array.from({ length: 2205 }, (_, j) => Math.sin(2 * Math.PI * f * j / TAXA) * Math.exp(-j / 350) * Math.min(1, j / 20) * (um ? .75 : .5)));
  const marcas = [...cliques.map(([h, um]) => [Math.round(h / vel * TAXA) + vao, clicar[+!!um], clica, 'metro']), ...(guia?.falas || []).map(([h, k]) => [Math.round((h / vel - ADIANTA) * TAXA) + vao, guia.sons[k], guia.ganho, 'guia'])];
  const marca = (s, de) => { const n = s[0].length; for (const [h, x, g, id] of marcas) { const a = Math.max(0, de - h), z = Math.min(x.length, de + n - h); if (z > a) { const y = x.subarray(a, z); const so = [new Float32Array(z - a), new Float32Array(z - a)]; soma1(so, [y, y], g, id); so.forEach((q, c) => q.forEach((v, k) => { s[c][h + a + k - de] += v; })); } } };
  const solta = s => { for (const c of s) for (let k = 0; k < c.length; k++) c[k] = Math.max(-.99, Math.min(.99, c[k])); poe(s); };
  for (let i = 0; i < vao; i += B) { const n = Math.min(B, vao - i), s = [new Float32Array(n), new Float32Array(n)]; marca(s, i); solta(s); }
  let saiu = 0;
  for (let i = 0; saiu < tamanho; i += B) {
    for (const f of filas) {
      const n = Math.min(B, Math.max(0, total - i)); let x = !n ? [new Float32Array(B), new Float32Array(B)] : limpeza ? await limpas(f.quais, i, n) : await pega(f.quais, i, n); if (n < B && mexe) x = x.map(c => { const y = new Float32Array(B); y.set(c); return y; }); // o silêncio no fim empurra para fora o que ficou na peça
      const y = f.muda(x); f.resto = f.resto.map((r, c) => { const z = new Float32Array(r.length + y[c].length); z.set(r); z.set(y[c], r.length); return z; });
    }
    const n = Math.min(tamanho - saiu, ...filas.map(f => f.resto[0].length)); if (!n) continue; const s = filas.map(f => f.resto.map(r => r.slice(0, n))).reduce(soma); for (const f of filas) f.resto = f.resto.map(r => r.slice(n));
    for (const c of s) for (let k = 0; k < n; k++) c[k] *= sobe;
    if (pontas) for (const c of s) for (let k = 0; k < n; k++) { const p = Math.min(saiu + k, tamanho - 1 - saiu - k); if (p < 400) c[k] *= p / 400; }
    marca(s, vao + saiu); solta(s); saiu += n; avisa(saiu / tamanho);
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
