// A cifra anda junto com a música. Daqui sai em que linha a pessoa está em cada segundo do vídeo.
// O caminho vem dos tempos da letra no LRCLIB, quando a gravação é conhecida; sem eles, as linhas dividem a música por igual. Só os tempos são usados e guardados, nunca o texto de lá.
// Os acertos da pessoa (o toque na linha cantada) atrasam ou adiantam o caminho dali em diante. Uma posição é o número da linha, com a parte já andada depois da vírgula.
const palavras = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-z0-9]+/g) || [];
const cresce = l => { const f = []; for (const p of l) if (!f.length || (p[0] > f.at(-1)[0] && p[1] > f.at(-1)[1])) f.push(p); return f; };
// Interpola nos pontos [x, y]; fora deles, segue no passo dado
function reta(p, x, passo, i = 0, o = 1) {
  if (x <= p[0][i]) return p[0][o] + (x - p[0][i]) * passo; const u = p.at(-1); if (x >= u[i]) return u[o] + (x - u[i]) * passo;
  let k = 1; while (p[k][i] < x) k++; const a = p[k - 1], b = p[k]; return a[o] + (x - a[i]) / (b[i] - a[i]) * (b[o] - a[o]);
}
/* linhas: o texto de cada linha da tela ('' para as vazias e os nomes das partes). tempos: [[segundo, linha]] do LRCLIB, ou nada. dura: segundos da música */
export function caminho(linhas, dura, tempos) {
  const cheias = linhas.flatMap((l, i) => l ? [i] : []); if (!cheias.length) return null; const n = linhas.length;
  if (tempos?.length > 1) return { pontos: tempos, passo: (tempos.at(-1)[1] - tempos[0][1]) / (tempos.at(-1)[0] - tempos[0][0]) };
  const cada = dura / (cheias.length + 1), pontos = cheias.map((i, k) => [k * cada, i]); pontos.push([dura, n]); return { pontos: cresce(pontos), passo: 0 }; // a última linha acaba junto com a música
}
// Quem marca uma linha mais acima está repetindo uma parte que a cifra só escreve uma vez: dali em diante começa outro trecho, e só os acertos do trecho contam
function trecho(marcas, t) { const T = []; for (const x of [...marcas].sort((a, b) => a[0] - b[0])) if (T.length && x[1] > T.at(-1).at(-1)[1]) T.at(-1).push(x); else T.push([x]); return T.findLast(x => x[0][0] <= t) || T[0] || []; }
/* Onde a leitura está no segundo t. marcas: [[segundo, linha]] que a pessoa acertou. vel: a regulagem dela, 1 é no tempo da música */
export function onde(c, t, marcas = [], vel = 1) {
  const m = trecho(marcas, t), base = m.filter(x => x[0] <= t).at(-1), de = base ? base[0] : 0, s = de + (t - de) * vel; if (!m.length) return reta(c.pontos, s, c.passo);
  const desvio = m.map(([x, i]) => [x, quando(c, i) - x]);
  return reta(c.pontos, s + reta(desvio, s, 0), c.passo);
}
// O contrário, sem os acertos: em que segundo a leitura passa pela linha
export const quando = (c, linha) => reta(c.pontos.map(([a, b]) => [b, a]), linha, 1 / (c.passo || (c.pontos.at(-1)[1] - c.pontos[0][1]) / (c.pontos.at(-1)[0] - c.pontos[0][0]) || 1));
// Um acerto novo troca os que estiverem a menos de 4 segundos dele
export const marcaAqui = (marcas, t, linha) => [...(marcas || []).filter(([a]) => Math.abs(a - t) > 4), [Math.round(t * 10) / 10, Math.round(linha * 100) / 100]].sort((a, b) => a[0] - b[0]).slice(-80);

/* Põe os tempos do LRCLIB nas linhas da tela, palavra por palavra e em ordem. Devolve { pontos, certo: a parte do texto que casou } */
export function casa(linhas, lrc) {
  const A = linhas.flatMap((l, i) => palavras(l).map(p => [p, i])), L = [...lrc.matchAll(/^\s*\[(\d+):(\d+(?:\.\d+)?)\](.*)$/gm)].map(m => [+m[1] * 60 + +m[2], palavras(m[3])]), B = L.flatMap(([t, w], i) => { const cada = Math.min(.6, ((L[i + 1]?.[0] ?? t + 4) - t) / (w.length || 1)); return w.map((p, k) => [p, t + k * cada]); });
  const a = A.length, b = B.length; if (!a || !b || a * b > 4e6) return null; const T = Array.from({ length: a + 1 }, () => new Uint16Array(b + 1));
  for (let i = a - 1; i >= 0; i--) for (let j = b - 1; j >= 0; j--) T[i][j] = A[i][0] === B[j][0] ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
  const achou = new Map(); let i = 0, j = 0, k = 0; while (i < a && j < b) if (A[i][0] === B[j][0] && T[i][j] === T[i + 1][j + 1] + 1) { const x = achou.get(A[i][1]) || []; x.push(B[j][1]); achou.set(A[i][1], x); i++; j++; k++; } else if (T[i + 1][j] >= T[i][j + 1]) i++; else j++;
  const pontos = cresce([...achou].filter(([l, x]) => x.length >= Math.max(1, palavras(linhas[l]).length * .5)).map(([l, x]) => [Math.round(x[0] * 10) / 10, l])); return { pontos, certo: k / a };
}
/* Escolhe a gravação que mais casa com a cifra e com a duração do vídeo. Devolve os pontos, ou null quando nenhuma serve.
   Há registros com a duração certa e os tempos de outra versão: sai o que passa do fim da música, e ganha força o que concorda com outros registros */
export function escolheTempos(linhas, achados, dura) {
  const bons = []; for (const x of achados) { if (!x.syncedLyrics || Math.abs((x.duration || 0) - dura) > Math.max(12, dura * .06)) continue; const c = casa(linhas, x.syncedLyrics); if (!c || c.certo < .6 || c.pontos.length < 6 || c.pontos.at(-1)[0] > dura + 2) continue; bons.push({ nota: c.certo - Math.abs(x.duration - dura) / 100, pontos: c.pontos, em: new Map(c.pontos.map(([t, l]) => [l, t])) }); }
  const concorda = (a, b) => { let n = 0, k = 0; for (const [l, t] of a.em) if (b.em.has(l)) { n++; if (Math.abs(b.em.get(l) - t) < 1.5) k++; } return n > 4 && k / n > .7; };
  for (const a of bons) a.nota += .05 * Math.min(4, bons.filter(b => b !== a && concorda(a, b)).length); return bons.sort((a, b) => b.nota - a.nota)[0]?.pontos || null;
}
export async function gravacoes({ titulo, artista }, pega = u => fetch(u, { signal: AbortSignal.timeout(15000) })) {
  const achados = new Map(); for (const q of new Set([[titulo, artista].filter(Boolean).join(' '), titulo])) { if (!q) continue; const r = await pega(`https://lrclib.net/api/search?q=${encodeURIComponent(q)}`); if (!r.ok) throw new Error(`LRCLIB ${r.status}`); for (const x of await r.json()) achados.set(x.id, x); } return [...achados.values()];
}
