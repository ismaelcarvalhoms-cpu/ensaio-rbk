// Acha cada batida da música inteira, para o metrônomo acompanhar também quem acelera ou segura o andamento.
// A escuta do Metrônomo RBK diz o BPM de cada trecho; daqui sai o caminho de batidas que melhor passa pelos ataques.
if (typeof importScripts === 'function') importScripts('rbk/escuta.js');
const TX = 44100;

function batidas(toque, resto, acordes, E = Escuta) {
  const n = Math.min(toque.ataque.length, resto.ataque.length), { fps } = toque, forca = x => Math.sqrt(x.reduce((s, v) => s + v * v, 0) / x.length) || 1;
  // A bateria manda quando existe; o resto da banda entra com metade do peso
  const som = o => o.forca.reduce((s, v) => s + v, 0), pb = Math.min(1, 4 * som(toque) / (som(resto) + 1e-9)) / forca(toque.ataque), pr = .5 / forca(resto.ataque);
  const at = new Float32Array(n), gr = new Float32Array(n); for (let i = 0; i < n; i++) { at[i] = pb * toque.ataque[i] + pr * resto.ataque[i]; gr[i] = pb * toque.grave[i] + pr * resto.grave[i]; }
  // BPM de cada trecho de 24 segundos
  const J = Math.min(n, Math.round(24 * fps)), tr = []; for (let a = 0; ; a += Math.round(12 * fps)) {
    a = Math.min(a, n - J); const p = x => x.slice(a, a + J), r = E.analisa({ fps, ataque: p(at), grave: p(gr), cor: p(resto.cor), forca: p(resto.forca), hora: resto.hora }); if (r) tr.push({ c: a + J / 2, bpm: r.bpm, peso: r.certeza }); if (a >= n - J) break;
  }
  const total = tr.reduce((s, t) => s + t.peso, 0); if (!total || total / tr.length < .12) return null;
  // O andamento mais votado; os trechos em que a conta achou o dobro ou a metade voltam para ele
  let geral = 0, votos = -1; for (const t of tr) { const v = tr.reduce((s, u) => s + u.peso * Math.max(0, 1 - Math.abs(Math.log2(u.bpm / t.bpm)) / .1), 0); if (v > votos) { votos = v; geral = t.bpm; } }
  const pts = []; for (const t of tr) for (const m of [1, 2, .5]) if (t.peso > .1 && Math.abs(Math.log2(t.bpm * m / geral)) < .12) { pts.push([t.c, t.bpm * m]); break; }
  if (!pts.length) return null; const bpmEm = i => { let k = pts.findIndex(p => p[0] >= i); if (k < 0) return pts.at(-1)[1]; if (!k) return pts[0][1]; const [a, x] = pts[k - 1], [b, y] = pts[k]; return x + (y - x) * (i - a) / (b - a); };
  // Ataques na mesma altura do começo ao fim, um pouco alargados
  const x = new Float32Array(n), R = Math.round(2 * fps); let s1 = 0, s2 = 0, a = 0, z = 0; const med = new Float32Array(n), dp = new Float32Array(n);
  for (let i = 0; i < n; i++) { while (z < Math.min(n, i + R)) { s1 += at[z]; s2 += at[z] ** 2; z++; } while (a < i - R) { s1 -= at[a]; s2 -= at[a] ** 2; a++; } const c = z - a; med[i] = s1 / c; dp[i] = Math.sqrt(Math.max(0, s2 / c - med[i] ** 2)); }
  const geralDp = forca(at) * .3; for (let i = 0; i < n; i++) { const v = j => j < 0 || j >= n ? 0 : Math.max(0, at[j] - med[j]) / (dp[j] + geralDp); x[i] = Math.min(4, v(i) + .5 * (v(i - 1) + v(i + 1))); }
  const nota = new Float32Array(n), veio = new Int32Array(n).fill(-1); for (let i = 0; i < n; i++) {
    const L = 60 * fps / bpmEm(i); let m = 0, q = -1; for (let j = Math.max(0, Math.round(i - 1.5 * L)); j <= i - .6 * L; j++) { const v = nota[j] - 60 * Math.log((i - j) / L) ** 2; if (v > m) { m = v; q = j; } } nota[i] = x[i] + m; veio[i] = q;
  }
  let f = n - 1; for (let i = Math.max(0, n - Math.round(1.5 * 60 * fps / bpmEm(n))); i < n; i++) if (nota[i] > nota[f]) f = i;
  const B = []; for (let i = f; i >= 0; i = veio[i]) B.unshift(i);
  // A música acabou antes do arquivo: não sobra batida no silêncio
  const vol = i => toque.forca[i] + resto.forca[i]; let alto = 0, ult = 0; for (let i = 0; i < n; i++) alto = Math.max(alto, vol(i)); for (let i = 0; i < n; i++) if (vol(i) > .03 * alto) ult = i;
  while (B.length && B.at(-1) > ult) B.pop(); if (B.length < 8) return null;
  // Tempo 1: onde o grave ataca e o acorde muda. Quase sempre anda de 4 em 4 (ou de 3 em 3), mas pode pular se a música pular
  const L = 60 * fps / geral, hs = B.map(i => resto.hora(i)), gm = B.reduce((s, i) => s + gr[i], 0) / B.length || 1;
  const peso = B.map((i, k) => Math.min(2, Math.max(gr[i], gr[i - 1] || 0, gr[i + 1] || 0) / gm) * .5); for (const [t, fund] of acordes || []) { if (fund < 0) continue; let m = 0; for (let k = 1; k < hs.length; k++) if (Math.abs(hs[k] - t) < Math.abs(hs[m] - t)) m = k; if (Math.abs(hs[m] - t) < .5 * L / fps) peso[m] += 1.5; }
  const media = peso.reduce((s, v) => s + v, 0) / peso.length;
  const conta = c => { let v = new Float64Array(c); const de = peso.map((p, k) => { const m = v.indexOf(Math.max(...v)), w = new Float64Array(c), d = Array(c); for (let e = 0; e < c; e++) { const b = (e + c - 1) % c, pula = v[m] - 5 > v[b]; d[e] = pula ? m : b; w[e] = v[d[e]] + (e ? 0 : (p - media) * c / 4); } v = w; return d; }); let e = v.indexOf(Math.max(...v)); const nota = v[e], t = []; for (let k = de.length - 1; k >= 0; k--) { t[k] = e; e = de[k][e]; } return { nota, t }; };
  const q = conta(4), t3 = conta(3), usa = t3.nota > 1.15 * q.nota ? t3 : q;
  return { bpm: E.fino(60 * (B.length - 1) / (hs.at(-1) - hs[0])), tempos: usa === q ? 4 : 3, lista: hs.map((h, k) => [+h.toFixed(3), usa.t[k] ? 0 : 1]) };
}

if (typeof importScripts === 'function') onmessage = async ({ data: { arqs, acordes } }) => {
  try {
    const n = (arqs.bateria.size - 44) / 4, P = TX * 4, o = [Escuta.ouvinte(TX), Escuta.ouvinte(TX)];
    for (let i = 0; i < n; i += P) {
      const pega = async id => new Int16Array(await arqs[id].slice(44 + i * 4, 44 + Math.min(n, i + P) * 4).arrayBuffer());
      const mono = xs => { const y = new Float32Array(xs[0].length / 2); for (const x of xs) for (let k = 0; k < y.length; k++) y[k] += (x[2 * k] + x[2 * k + 1]) / 65536; return y; };
      o[0].poe(mono([await pega('bateria')])); o[1].poe(mono(await Promise.all(['baixo', 'guitarra', 'piano', 'outros'].map(pega))));
    }
    postMessage({ pulso: batidas(o[0], o[1], acordes) });
  } catch (e) { postMessage({ erro: String(e?.message || e) }); }
};
if (typeof module !== 'undefined') module.exports = batidas;
