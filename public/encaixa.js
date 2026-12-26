// Acha onde uma trilha autoral entra na música: compara os ataques das notas e as notas que soam em cada posição possível.
// Também mede o desenho do som bem de perto (5 milésimos por ponto), para o ajuste fino feito à mão.
if (typeof importScripts === 'function') importScripts('pulso.js');
const TX = 44100, FINO = 220, LENTO = 10; // FINO: amostras por ponto do desenho. LENTO: ataques por quadro de notas

/* Ouve um som em pedaços (mono, 44,1 kHz). fft: a conta do onda.js */
function ouveSom(fft, E = Escuta) {
  const at = E.ouvinte(TX), N = 4096, SALTO = 1100, re = new Float64Array(N), im = new Float64Array(N), notas = [], desenho = []; let som = new Float32Array(0), pico = 0, conta = 0;
  const janela = Float64Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / N)), nota = Int8Array.from({ length: N / 2 }, (_, k) => { const f = k * TX / 4 / N; return f < 80 || f > 1700 ? -1 : (Math.round(69 + 12 * Math.log2(f / 440)) + 120) % 12; });
  const mede = tudo => {
    let p = 0; for (; p + N <= som.length || tudo && p < som.length; p += SALTO) {
      for (let i = 0; i < N; i++) { re[i] = (som[p + i] || 0) * janela[i]; im[i] = 0; } fft(re, im); const c = new Float32Array(12); for (let k = 0; k < N / 2; k++) if (nota[k] >= 0) c[nota[k]] += Math.hypot(re[k], im[k]);
      let m = 0; for (let j = 0; j < 12; j++) { c[j] = Math.log1p(c[j]); m += c[j] / 12; } for (let j = 0; j < 12; j++) c[j] -= m; notas.push(c);
    }
    som = som.slice(Math.min(p, som.length));
  };
  return {
    poe(x) { // x.length múltiplo de 4
      at.poe(x); const y = new Float32Array(som.length + x.length / 4); y.set(som); for (let i = 0, k = som.length; i < x.length; i += 4) y[k++] = (x[i] + x[i + 1] + x[i + 2] + x[i + 3]) / 4; som = y; mede();
      for (const v of x) { pico = Math.max(pico, Math.abs(v)); if (++conta === FINO) { desenho.push(pico); pico = conta = 0; } }
    },
    fim() { mede(true); return { ataque: Float32Array.from(at.ataque), fps: at.fps, notas, desenho: Float32Array.from(desenho) }; }
  };
}
// Tira a média em volta: sobra só o que ataca, com a mesma altura nos trechos fortes e fracos
function ataques(x, fps) {
  const n = x.length, r = Math.round(fps * .4), s = new Float64Array(n + 1), q = new Float64Array(n + 1), y = new Float32Array(n); for (let i = 0; i < n; i++) { s[i + 1] = s[i] + x[i]; q[i + 1] = q[i] + x[i] ** 2; } const geral = Math.sqrt(q[n] / (n || 1)) || 1;
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - r), b = Math.min(n, i + r + 1), m = (s[b] - s[a]) / (b - a), d = Math.sqrt(Math.max(0, (q[b] - q[a]) / (b - a) - m * m)); y[i] = Math.min(4, Math.max(0, x[i] - m) / (d + geral * .3)); }
  return y.map((v, i) => .5 * v + .25 * ((y[i - 1] || 0) + (y[i + 1] || 0)));
}
/* Nota de cada posição: quanto as duas listas se parecem, só onde se encontram. passo: quantos valores tem cada ponto */
function compara(M, O, de, ate, passo = 1) {
  const m = M.length / passo, o = O.length / passo, sm = new Float64Array(m + 1), so = new Float64Array(o + 1), sai = new Float32Array(ate - de + 1); for (let i = 0; i < m; i++) { let v = 0; for (let j = 0; j < passo; j++) v += M[i * passo + j] ** 2; sm[i + 1] = sm[i] + v; } for (let i = 0; i < o; i++) { let v = 0; for (let j = 0; j < passo; j++) v += O[i * passo + j] ** 2; so[i + 1] = so[i] + v; }
  for (let l = de; l <= ate; l++) { const a = Math.max(0, -l), b = Math.min(o, m - l); if (b <= a) continue; let s = 0; for (let i = a * passo, k = (a + l) * passo, z = b * passo; i < z; i++, k++) s += O[i] * M[k]; const e = so[b] - so[a]; sai[l - de] = s / Math.sqrt(e * (sm[b + l] - sm[a + l]) + 1e-9) * Math.sqrt(e / (so[o] + 1e-9)); }
  return sai;
}
const metade = x => { const y = new Float32Array(x.length >> 1); for (let i = 0; i < y.length; i++) y[i] = (x[2 * i] + x[2 * i + 1]) / 2; return y; };
const padrao = x => { let m = 0, d = 0; for (const v of x) m += v / x.length; for (const v of x) d += (v - m) ** 2 / x.length; d = Math.sqrt(d) || 1; return x.map(v => (v - m) / d); };
const listaNotas = n => { const y = new Float32Array(n.length * 12); n.forEach((c, i) => { const d = Math.max(.5, Math.hypot(...c)); for (let j = 0; j < 12; j++) y[i * 12 + j] = c[j] / d; }); return y; };
const PESOS = { todos: 1, bateria: .5, banda: .5 };

/* M: { todos, bateria, banda }, cada um do ouveSom. O: a trilha. perto: onde ela está agora, em segundos.
   Devolve { em, certo, grau, lugares }: grau 3 é certeza, 2 é parte que se repete, 1 é só o mais parecido. Músicas repetem partes, então pode haver vários lugares quase iguais: aí vale o mais perto de onde a pessoa pôs.
   folga: procura só até esta distância, em segundos. É o caso da gravação feita no app, que já nasce quase no lugar */
function encaixe(M, O, perto, folga) {
  const { fps } = O, longo = {}, curto = {}, eu = ataques(O.ataque, fps), eu2 = metade(eu); if (eu2.length < fps || !eu.some(v => v > 0)) return null;
  for (const k in PESOS) { longo[k] = ataques(M[k].ataque, fps); curto[k] = metade(longo[k]); }
  const cabe = Math.round(Math.min(eu2.length, curto.todos.length) * .5), de = cabe - eu2.length, ate = curto.todos.length - cabe, z = new Float32Array(ate - de + 1); for (const k in PESOS) padrao(compara(curto[k], eu2, de, ate)).forEach((v, i) => { z[i] += v * PESOS[k]; });
  const p = LENTO / 2, n0 = Math.floor(de / p), c = compara(listaNotas(M.todos.notas), listaNotas(O.notas), n0, Math.ceil(ate / p) + 1, 12); padrao(z.map((_, i) => { const x = (i + de) / p - n0, q = Math.floor(x); return c[q] * (1 - x + q) + c[q + 1] * (x - q); })).forEach((v, i) => { z[i] += v; });
  const hora = i => (i + de) * 2 / fps; if (folga) z.forEach((v, i) => { if (Math.abs(hora(i) - perto) > folga) z[i] = -9; });
  let m = 0; z.forEach((v, i) => { if (v > z[m]) m = i; }); if (z[m] === -9) return null; const picos = []; z.forEach((v, i) => { if (v >= z[m] * .92 && v >= (z[i - 1] ?? -9) && v >= (z[i + 1] ?? -9)) picos.push(i); });
  const b = picos.reduce((a, i) => Math.abs(hora(i) - perto) < Math.abs(hora(a) - perto) ? i : a, m), l = (b + de) * 2, f = new Float32Array(9); for (const k in PESOS) compara(longo[k], eu, l - 4, l + 4).forEach((v, i) => { f[i] += v * PESOS[k]; });
  let q = 4; f.forEach((v, i) => { if (v > f[q]) q = i; }); const a = f[q - 1], s = f[q + 1], d = a == null || s == null ? 0 : (a - s) / (2 * (a - 2 * f[q] + s) || 1);
  const forte = z[m] > (folga ? 5 : 4.5), certo = forte && !picos.some(i => Math.abs(i - b) * 2 / fps > .15), lugares = [b], parecidos = []; z.forEach((v, i) => { if (v >= z[m] * .85 && v >= (z[i - 1] ?? -9) && v >= (z[i + 1] ?? -9)) parecidos.push(i); });
  for (const i of parecidos.sort((x, y) => z[y] - z[x])) if (lugares.length < 5 && lugares.every(k => Math.abs(k - i) * 2 / fps > 1)) lugares.push(i);
  return { em: (l - 4 + q + Math.max(-.5, Math.min(.5, d))) / fps, certo, grau: certo ? 3 : forte ? 2 : 1, lugares: lugares.map(hora).sort((x, y) => x - y) };
}

if (typeof importScripts === 'function') {
  let M = null; const minhas = {}, BANDA = ['baixo', 'guitarra', 'piano', 'outros'];
  const mono = async (arq, i, n) => { const p = new Int16Array(await arq.slice(44 + i * 4, 44 + (i + n) * 4).arrayBuffer()), y = new Float32Array(p.length / 2); for (let k = 0; k < y.length; k++) y[k] = (p[2 * k] + p[2 * k + 1]) / 65536; return y; };
  const junta = l => { const y = l[0].slice(); for (const x of l.slice(1)) for (let k = 0; k < y.length; k++) y[k] += x[k] || 0; return y; };
  let fila = Promise.resolve(); onmessage = ({ data: d }) => { fila = fila.then(async () => {
    try {
      const { fft } = await import('./onda.js'), B = TX * 4, anda = f => postMessage({ vez: d.vez, feito: f });
      if (!M) {
        const n = Math.floor((d.arqs.voz.size - 44) / 16) * 4, o = { todos: ouveSom(fft), bateria: Escuta.ouvinte(TX), banda: Escuta.ouvinte(TX) };
        for (let i = 0; i < n; i += B) { const q = Math.min(B, n - i), bat = await mono(d.arqs.bateria, i, q), banda = junta(await Promise.all(BANDA.map(id => mono(d.arqs[id], i, q)))); o.bateria.poe(bat); o.banda.poe(banda); o.todos.poe(junta([bat, banda, await mono(d.arqs.voz, i, q)])); anda(i / n); }
        M = { todos: o.todos.fim(), bateria: o.bateria, banda: o.banda };
      }
      if (!minhas[d.id]) { const o = ouveSom(fft), n = Math.floor((d.arquivo.size - 44) / 16) * 4; for (let i = 0; i < n; i += B) o.poe(await mono(d.arquivo, i, Math.min(B, n - i))); minhas[d.id] = o.fim(); }
      postMessage({ vez: d.vez, musica: d.desenho && M.todos.desenho, minha: d.desenho && minhas[d.id].desenho, achou: d.procura ? encaixe(M, minhas[d.id], d.perto, d.folga) : null });
    } catch (e) { postMessage({ vez: d.vez, erro: String(e?.message || e) }); }
  }); };
}
