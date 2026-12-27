// A letra da música: junta o que a IA ouviu com as versões que existem na internet, dá a hora de cada palavra e diz onde cai cada acorde.
// Só contas e a busca; a tela fica no app.js. Uma letra é { linhas: [[[hora, palavra], ...], ...], ... }.
export const limpo = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
const emLinhas = texto => texto.split(/\r?\n/).map(l => l.trim().split(/\s+/).filter(p => limpo(p))).filter(l => l.length);

function parecida(a, b) { // 1: igual. Aceita palavra ouvida quase certa
  if (a === b) return 1; const n = a.length, m = b.length, g = Math.max(n, m); if (Math.abs(n - m) > g * .45) return 0;
  let d = Array.from({ length: m + 1 }, (_, j) => j); for (let i = 1; i <= n; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= m; j++) { const t = d[j]; d[j] = Math.min(t + 1, d[j - 1] + 1, p + (a[i - 1] !== b[j - 1])); p = t; } } const s = 1 - d[m] / g; return s >= .55 ? s : 0;
}

/* Segue a letra escrita enquanto a voz canta. A cada palavra ouvida, o ponto da letra anda para a frente, pula para o começo de outra linha
   (refrão repetido, estrofe que faltou) ou sai da letra (fala, improviso). Fica o caminho que mais combina com a gravação inteira. */
export function acompanha(ouvidas, linhas) {
  const L = linhas.flatMap((l, i) => l.map((p, k) => ({ i, k, n: limpo(p) }))), N = ouvidas.length, M = L.length; if (!N || !M) return { mapa: [], acertos: 0 };
  const SAI = .9, PULA = 2.2, FORA = -.12, ruim = -.7, W = M + 1, veio = new Int32Array(N * W); let ant = new Float64Array(W).fill(-1e9); for (let j = 0; j < M; j++) if (!L[j].k) ant[j] = -.3; ant[M] = -SAI;
  const memoria = new Map();
  for (let i = 0; i < N; i++) {
    const o = limpo(ouvidas[i][2]), novo = new Float64Array(W); let sims = memoria.get(o); if (!sims) { sims = Float64Array.from(L, l => o ? parecida(o, l.n) : 0); memoria.set(o, sims); }
    let m = 0; for (let j = 1; j <= M; j++) if (ant[j] > ant[m]) m = j;
    for (let j = 0; j < M; j++) {
      let v = i ? -1e9 : ant[j], q = -1; const s = sims[j] ? sims[j] * 1.2 - .2 : ruim;
      if (i) { for (let d = 1; d <= 4 && d <= j; d++) { const x = ant[j - d] - (d - 1) * .35; if (x > v) { v = x; q = j - d; } } if (ant[j] - .5 > v) { v = ant[j] - .5; q = j; } if (!L[j].k && ant[m] - PULA > v) { v = ant[m] - PULA; q = m; } if (ant[M] - SAI > v) { v = ant[M] - SAI; q = M; } }
      novo[j] = v + s; veio[i * W + j] = q;
    }
    const f = ant[M], e = ant[m] - SAI; novo[M] = Math.max(f, e) + FORA; veio[i * W + M] = f >= e ? M : m; ant = novo;
  }
  let j = 0; for (let k = 1; k <= M; k++) if (ant[k] > ant[j]) j = k;
  const mapa = Array(N); let acertos = 0; for (let i = N - 1; i >= 0; i--) { mapa[i] = j === M ? -1 : j; if (j < M) acertos += memoria.get(limpo(ouvidas[i][2]))[j]; j = veio[i * W + j]; }
  return { mapa, acertos: acertos / N, L };
}

// Palavras sem hora ganham uma entre as vizinhas
function completa(linha, antes, depois) {
  const com = linha.map((p, i) => p[0] == null ? -1 : i).filter(i => i >= 0); if (!com.length) { const a = Math.min(antes + .2, Math.max(antes, (antes + depois) / 2)), passo = Math.min(.5, Math.max(.01, (depois - a) / (linha.length + 1))); return linha.map((p, i) => [a + i * passo, p[1]]); }
  return linha.map((p, i) => {
    if (p[0] != null) return p; const a = com.filter(k => k < i).at(-1), b = com.find(k => k > i);
    if (a == null) return [Math.max(antes, linha[b][0] - (b - i) * .3), p[1]]; if (b == null) return [Math.min(depois, linha[a][0] + (i - a) * .3), p[1]]; return [linha[a][0] + (linha[b][0] - linha[a][0]) * (i - a) / (b - a), p[1]];
  });
}
const arruma = linhas => linhas.map(l => l.map(([t, p]) => [Math.round(Math.max(0, t) * 100) / 100, p]));

// Sem versão escrita: as linhas seguem os respiros de quem canta
export function soOuvida(ouvidas) {
  const sai = []; let fim = -9; for (const [a, b, p] of ouvidas) { if (!limpo(p)) continue; const u = sai.at(-1); if (u && a - fim < .8 && u.length < 9 && !(u.length > 3 && /^[A-ZÀ-Ü]/.test(p) && a - fim > .25)) u.push([a, p]); else sai.push([[a, p]]); fim = Math.min(b, a + 1.5); }
  return arruma(sai.map(l => { l[0][1] = l[0][1][0].toUpperCase() + l[0][1].slice(1); return l; }));
}

export function monta(ouvidas, linhas, { mapa, L }) {
  const grupos = []; ouvidas.forEach(([t, , p], i) => {
    const j = mapa[i], u = grupos.at(-1); if (j < 0) { if (u?.fora) u.fora.push(ouvidas[i]); else grupos.push({ fora: [ouvidas[i]] }); return; }
    const { i: l, k } = L[j]; if (u && u.l === l && k >= u.k) { if (k > u.k) u.p[k] = t; u.k = k; } else grupos.push({ l, k, p: { [k]: t }, ult: t });
    grupos.at(-1).ult = t;
  });
  const bons = grupos.filter(g => g.fora ? g.fora.length >= 3 : Object.keys(g.p).length >= Math.min(2, linhas[g.l].length)), sai = [];
  const ini = g => g.fora ? g.fora[0][0] : g.p[Math.min(...Object.keys(g.p))], fimDe = g => g.fora ? g.fora.at(-1)[0] : g.ult;
  bons.forEach((g, n) => {
    const a = bons[n - 1], antes = a ? fimDe(a) : 0, depois = bons[n + 1] ? ini(bons[n + 1]) : 1e9;
    // Uma ou duas linhas que a IA não ouviu, mas cabem no tempo entre as vizinhas
    if (a && !a.fora && !g.fora) { const falta = g.l - a.l - 1, vao = ini(g) - antes; if (falta > 0 && falta < 3 && vao > falta * 1.5) for (let k = 1; k <= falta; k++) sai.push(completa(linhas[a.l + k].map(p => [null, p]), antes + vao * k / (falta + 1) - .5, ini(g))); }
    if (g.fora) sai.push(...soOuvida(g.fora)); else sai.push(completa(linhas[g.l].map((p, k) => [g.p[k] ?? null, p]), antes, depois));
  });
  return arruma(sai);
}

/* A regra: das versões da internet, vale a que mais se parece com a gravação. Se duas ou mais dizem a mesma coisa, a letra está confirmada;
   quando elas discordam entre si, a maioria vence. */
const iguais = (a, b) => { const x = a.linhas.flat().map(limpo), y = b.linhas.flat().map(limpo); if (Math.min(x.length, y.length) < .6 * Math.max(x.length, y.length)) return 0; let d = new Uint16Array(y.length + 1); for (const p of x) { let q = 0; for (let j = 1; j <= y.length; j++) { const t = d[j]; d[j] = p === y[j - 1] ? q + 1 : Math.max(d[j], d[j - 1]); q = t; } } return d[y.length] / Math.max(x.length, y.length); };
export function escolhe(ouvidas, versoes) {
  const v = versoes.map(x => ({ ...x, linhas: emLinhas(x.texto) })).filter(x => x.linhas.flat().length > 15).map(x => ({ ...x, ...acompanha(ouvidas, x.linhas) })).filter(x => x.acertos >= .45).sort((a, b) => b.acertos - a.acertos);
  if (!v.length) return null; const perto = v.filter(x => x.acertos > v[0].acertos - .12);
  for (const x of perto) { x.iguais = perto.map(y => x === y ? 1 : iguais(x, y)); const quem = new Set(perto.filter((y, i) => x.iguais[i] >= .9).map(y => `${limpo(y.artista)}|${Math.round(y.dura / 3)}`)); x.votos = quem.size; x.nota = x.acertos + .03 * Math.min(4, x.votos - 1) + .02 * x.iguais.reduce((s, q) => s + q, 0) / perto.length; }
  const m = perto.sort((a, b) => b.nota - a.nota)[0];
  return { linhas: monta(ouvidas, m.linhas, m), votos: m.votos, acertos: Math.round(m.acertos * 100) / 100, titulo: m.titulo, artista: m.artista };
}

// O LRCLIB é aberto, grátis e sem cadastro. Vai para lá só o nome da música (ou, se não achar, uma frase repetida da letra), nunca o som
const LIXO = /\b(ao vivo|live|oficial|official|v[ií]deo|video|clipe|clip|lyrics?|letra|legendado|[aá]udio|audio|hd|4k|cover|playback|karaok[eê]|remaster\w*|ac[uú]stico)\b/gi;
export function buscas(nome, ouvidas = []) {
  const base = nome.replace(/_/g, ' ').replace(/\[[^\]]*\]|\([^)]*\)/g, ' ').replace(LIXO, ' ').replace(/^\s*\d{1,3}\s*[.-]\s+/, '').replace(/\s+/g, ' ').replace(/^[\s|-]+|[\s|-]+$/g, ''), partes = base.split(/\s+[-–|]\s+/).map(s => s.trim()).filter(Boolean);
  const q = /^(img|vid|rpreplay|whatsapp|screen|gravacao|audio|ptt|\d)/i.test(limpo(base)) ? [] : [partes.join(' '), ...partes].filter(s => limpo(s).length > 3), conta = new Map(), p = ouvidas.map(o => o[2].replace(/[^\p{L}\p{N}'-]/gu, '')).filter(Boolean);
  for (let n = 3; n <= 5; n++) for (let i = 0; i + n <= p.length; i++) { const f = p.slice(i, i + n); if (new Set(f.map(limpo)).size < 3) continue; const c = f.join(' ').toLowerCase(); conta.set(c, (conta.get(c) || 0) + 1 + n * .01); }
  return { nome: [...new Set(q)], frases: [...conta].filter(c => c[1] >= 2).sort((a, b) => b[1] - a[1]).slice(0, 3).map(c => c[0]) };
}
export async function naInternet(nome, ouvidas, pega = u => fetch(u)) {
  const { nome: a, frases } = buscas(nome, ouvidas), vistas = new Map(); let melhor = null, falhou = null;
  for (const lista of [a, frases]) {
    for (const q of lista) {
      try { const r = await pega(`https://lrclib.net/api/search?q=${encodeURIComponent(q)}`); if (!r.ok) throw new Error(`A busca respondeu ${r.status}`); for (const x of await r.json()) if (x.plainLyrics) vistas.set(x.id, { texto: x.plainLyrics, titulo: x.trackName, artista: x.artistName || '', dura: x.duration || 0 }); } catch (e) { falhou = e; }
      melhor = escolhe(ouvidas, [...vistas.values()]); if (melhor?.votos >= 2) return melhor;
    }
  }
  if (!vistas.size && falhou) throw falhou; return melhor;
}

// A pessoa corrigiu o texto: as palavras que ficaram guardam a hora, e as novas entram entre as vizinhas. antes e fim: até onde as novas podem ir
export function corrige(texto, antiga, antes = 0, fim) {
  const linhas = emLinhas(texto), x = linhas.flat(), y = antiga.flat(), n = x.length, m = y.length, D = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1)), a = x.map(limpo), b = y.map(p => limpo(p[1]));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) D[i][j] = a[i] === b[j] ? D[i + 1][j + 1] + 1 : Math.max(D[i + 1][j], D[i][j + 1]);
  const h = Array(n).fill(null); let ui = -1, uj = -1; const troca = (i, j) => { if (i - ui === j - uj) for (let k = 1; ui + k < i; k++) h[ui + k] = y[uj + k][0]; ui = i; uj = j; }; // mesma quantidade no meio: cada nova fica na hora da que saiu
  for (let i = 0, j = 0; i < n && j < m;) if (a[i] === b[j]) { troca(i, j); h[i++] = y[j++][0]; } else if (D[i + 1][j] >= D[i][j + 1]) i++; else j++;
  troca(n, m); let k = 0; const com = linhas.map(l => l.map(p => [h[k++], p])), hora = l => l.find(p => p[0] != null)?.[0];
  return arruma(com.map((l, i) => { let depois = null; for (let q = i + 1; q < com.length && depois == null; q++) depois = hora(com[q]); const r = completa(l, antes, depois ?? fim ?? antes + 4); antes = r.at(-1)[0]; return r; }));
}

/* Onde cai cada acorde: na palavra que está sendo cantada, ou na próxima se ela vem logo. Longe das palavras, vira uma linha só de acordes.
   Devolve [{ t, palavras: [{ t, p, ac: [índices] }] } ou { t, ac: [índices] }] */
export function comCifra(linhas, acordes) {
  const sai = linhas.map(l => ({ t: l[0][0], palavras: l.map(([t, p]) => ({ t, p, ac: [] })) })), W = sai.flatMap(l => l.palavras), soltos = []; let k = 0;
  acordes.forEach(([t, f], i) => {
    if (f < 0) return; while (k < W.length && W[k].t <= t + .1) k++; const antes = W[k - 1], depois = W[k], a = antes ? t - antes.t : 1e9, d = depois ? depois.t - t : 1e9;
    if (d < .45 && d < a) depois.ac.push(i); else if (a < 1.6) antes.ac.push(i); else if (d < .9) depois.ac.push(i); else soltos.push([t, i]);
  });
  for (const [t, i] of soltos) { let n = sai.findIndex(l => l.t > t); if (n < 0) n = sai.length; const u = sai[n - 1]; if (u && !u.palavras) u.ac.push(i); else sai.splice(n, 0, { t, ac: [i] }); }
  return sai;
}

// "F#m7/C#" vira [6, 'm7', 1]. Vazio ou "-" é sem acorde. Devolve null se não entender
const NOTAS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function leAcorde(s) {
  s = s.trim().replace(/♯/g, '#').replace(/♭/g, 'b'); if (!s || /^[-–]$/.test(s)) return [-1, '', -1]; const m = s.match(/^([A-Ga-g])([#b]?)((?:\([^()\s]*\)|[^/\s()])*)(?:\/([A-Ga-g])([#b]?))?$/); if (!m) return null;
  const n = (l, a) => (NOTAS[l.toUpperCase()] + (a === '#' ? 1 : a === 'b' ? 11 : 0)) % 12; return [n(m[1], m[2]), m[3], m[4] ? n(m[4], m[5]) : -1];
}

/* A edição direta na folha: uma frase ou um acorde por vez, sem mexer na hora do resto */
export const emTexto = l => l.map(p => p[1]).join(' ');
// Escreve na frase i, ou em uma nova no lugar i. O texto pode virar várias frases, ou nenhuma. Devolve { linhas, n: quantas ficaram no lugar }
export function trocaFrase(linhas, i, texto, nova = false, fim = 1e9) {
  const velha = nova ? [] : linhas[i], antes = linhas[i - 1]?.at(-1)[0] ?? 0, depois = linhas[nova ? i : i + 1]?.[0][0] ?? fim; let l = corrige(texto, [velha], antes, Math.max(antes, depois));
  if (velha.length && l.length && !l.flat().some(p => velha.some(q => limpo(q[1]) === limpo(p[1])))) l = corrige(texto, [velha], Math.max(antes, velha[0][0] - .2), Math.max(antes, depois)); // tudo outro: começa onde a frase começava
  return { linhas: [...linhas.slice(0, i), ...l, ...linhas.slice(nova ? i : i + 1)], n: l.length };
}
const lugarDe = (linhas, acordes, i) => comCifra(linhas, acordes).flatMap(l => l.palavras || []).findIndex(p => p.ac.includes(i)); // a palavra em que o acorde aparece, contando da primeira. -1: em uma linha só de acordes
export function insere(acordes, t, valor) { // onde a pessoa põe um acorde, deixa de ser um trecho sem acorde
  const l = acordes.filter(a => a[1] >= 0 || a[0] < t - .3 || a[0] > t + 1), novo = [t, ...valor], i = l.findIndex(a => a[0] > t), k = i < 0 ? l.length : i; return { acordes: [...l.slice(0, k), novo, ...l.slice(k)], i: k };
}
const redonda = t => Math.round(Math.max(0, t) * 1000) / 1000;
// Uma hora que faz o acorde novo cair na palavra w, sem ficar em cima de outro acorde. null: não cabe
export function horaNaPalavra(linhas, acordes, w) {
  const p = linhas.flat()[w]; if (!p) return null; const livre = t => acordes.every(a => a[1] < 0 || Math.abs(a[0] - t) > .04);
  for (const d of [0, -.05, -.1, -.15, -.2, .05, .1, .2, .3, .45, .6, .8, 1, 1.3]) { const t = redonda(p[0] + d); if (!livre(t)) continue; const r = insere(acordes, t, [0, '', -1]); if (lugarDe(linhas, r.acordes, r.i) === w) return t; } return null;
}
// Mais um acorde logo depois do acorde i, na mesma palavra ou na mesma linha de acordes
export function horaDepois(linhas, acordes, i) {
  const t0 = acordes[i][0], w = lugarDe(linhas, acordes, i), prox = acordes[i + 1]?.[1] >= 0 ? acordes[i + 1][0] : 1e9;
  for (const d of [1, .8, .6, .45, .3, .2, .1]) { const t = redonda(t0 + d); if (t > prox - .04) continue; const r = insere(acordes, t, [0, '', -1]); if (lugarDe(linhas, r.acordes, r.i) === w) return t; } return null;
}
// O mesmo, logo antes do acorde i
function horaAntes(linhas, acordes, i) {
  const t0 = acordes[i][0], w = lugarDe(linhas, acordes, i), ant = acordes[i - 1]?.[1] >= 0 ? acordes[i - 1][0] : -1;
  for (const d of [1, .8, .6, .45, .3, .2, .1, .05]) { if (t0 - d < 0) continue; const t = redonda(t0 - d); if (t < ant + .04) continue; const r = insere(acordes, t, [0, '', -1]); if (lugarDe(linhas, r.acordes, r.i) === w) return t; } return null;
}
/* Arrastar: solta o acorde i na palavra w, ou em uma linha só de acordes (w = -1). junto: o acorde que já está ali, se houver. lado: 1 solta depois dele, -1 antes.
   Devolve { acordes, i }, ou null se nada muda */
export function levaAcorde(linhas, acordes, i, w, junto = -1, lado = 1) {
  const [, ...valor] = acordes[i], era = lugarDe(linhas, acordes, i), resto = acordes.filter((_, k) => k !== i), k = junto > i ? junto - 1 : junto; if (junto === i || (junto < 0 && w === era)) return null;
  const aoLado = junto < 0 ? null : lado > 0 ? horaDepois(linhas, resto, k) : horaAntes(linhas, resto, k), t = aoLado ?? (w >= 0 ? horaNaPalavra(linhas, resto, w) : null); if (t === null) return null;
  if (junto >= 0 && w === era && junto === i - lado) return null; // já estava deste lado dele
  return insere(resto, t, valor);
}
// Leva o acorde para a palavra do lado. d: 1 ou -1. Devolve { acordes, i }, ou null se não há para onde ir
export function moveAcorde(linhas, acordes, i, d, de = 0, ate = 1e9) {
  const W = linhas.flat(), [t, ...valor] = acordes[i], w = lugarDe(linhas, acordes, i), resto = acordes.filter((_, k) => k !== i); let v = w >= 0 ? w + d : d > 0 ? W.findIndex(p => p[0] > t) : W.findLastIndex(p => p[0] < t);
  for (; W[v] && W[v][0] >= de && W[v][0] < ate; v += d) { const h = horaNaPalavra(linhas, resto, v); if (h !== null) return insere(resto, h, valor); } return null;
}
// Sem ele, o acorde de antes continua. O primeiro da música vira um trecho sem acorde
export const tiraAcorde = (acordes, i) => i ? acordes.filter((_, k) => k !== i) : acordes.map((a, k) => k ? a : [a[0], -1, '', -1]);
