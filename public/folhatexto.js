// A folha de uma música do repertório: um texto com os acordes escritos na linha de cima da letra. A edição (editaletra.js) mexe em palavras e acordes, e daqui sai o texto de novo.
// Só as linhas em que a pessoa mexeu são escritas outra vez; o resto do texto fica como veio. Os nomes de acorde entram e saem no tom que está na tela, e o texto guarda o tom em que foi escrito.
import { limpo } from './letra.js';
import { abreCifra, ehAcorde, limpaCol, transpoeAcorde, bemolEm, NOTAS_S, NOTAS_B } from './cifrada.js';

// Em que palavra antiga cada palavra nova está. As iguais ficam presas; as outras, entre as vizinhas
function lugares(nova, velha) {
  const n = nova.length, m = velha.length, a = nova.map(limpo), b = velha.map(limpo), D = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1)); for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) D[i][j] = a[i] === b[j] ? D[i + 1][j + 1] + 1 : Math.max(D[i + 1][j], D[i][j + 1]);
  const p = [[-1, -1]]; for (let i = 0, j = 0; i < n && j < m;) if (a[i] === b[j]) p.push([i++, j++]); else if (D[i + 1][j] >= D[i][j + 1]) i++; else j++; p.push([n, m]);
  return nova.map((_, i) => { const k = p.findIndex(x => x[0] >= i), [x1, y1] = p[k], [x0, y0] = p[k - 1] || p[0]; return x1 === i ? y1 : y0 + (i - x0) * (y1 - y0) / (x1 - x0); });
}
const palavrasDe = t => t.trim().split(/\s+/).filter(Boolean).map(t => ({ t, ac: [] })), escrita = f => f.palavras.map(p => p.t).filter(Boolean).join(' '), ehParte = t => /^\[[^\]]+\]$/.test(t.trim());
// Acordes na linha de cima e letra na de baixo, com espaço para um nome não encostar no outro nem escorregar para a palavra do lado
function escreveFrase(f) {
  let c = '', l = ''; for (const p of f.palavras) {
    let em = l ? l.length + 1 : 0; if (p.ac.length && c) em = Math.max(em, c.length + 1 - Math.min(p.ac[0].o, Math.max(0, p.t.length - 1))); l = l.padEnd(em) + p.t;
    p.ac.forEach(a => { const col = Math.max(em + a.o, c ? c.length + 1 : 0); c = c.padEnd(col) + a.raw; l = l.padEnd(col >= em + p.t.length ? col + 1 : 0); });
  } return c ? [c, l.trimEnd()] : [l.trimEnd()];
}

/* app: texto(), tons(): { de, para }, guarda(texto), estado(), volta(estado), trocou(antes, depois): uma frase mudou, para mudar também no outro texto da música */
export function folhaDoTexto(app) {
  let doc = []; const abre = () => { const { de, para } = app.tons(); doc = abreCifra(app.texto(), de, para); }; abre();
  const grava = () => { const sai = []; doc.forEach((x, i) => { const antes = doc[i - 1]; if (x.k === 'frase' && antes?.k === 'acordes' && !x.palavras.some(p => p.ac.length)) sai.push(''); sai.push(...x.raw || (x.k === 'frase' ? escreveFrase(x) : [`${x.pre ? `${x.pre} ` : ''}${x.ac.map(a => a.raw).join('  ')}`])); }); app.guarda(sai.join('\n')); };
  const listas = () => doc.flatMap((x, i) => x.k === 'frase' ? x.palavras.map((p, w) => ({ i, w, l: p.ac })) : x.k === 'acordes' ? [{ i, w: -1, l: x.ac }] : []), todos = () => listas().flatMap(q => q.l.filter(a => a.ac).map(a => ({ ...q, a }))), idDe = a => todos().findIndex(x => x.a === a), acha = id => todos()[id];
  const cru = (n, i) => { const x = doc[i]; return x.n ? transpoeAcorde(n, -x.n, bemolEm(app.tons().de)) : n; }, novo = (n, i) => ({ ac: true, o: 0, nome: n, raw: cru(n, i) }), mexeu = i => { delete doc[i].raw; };
  // Sem nenhum acorde de verdade, o que sobra na linha de cima, como "(2x)", seria lido como letra: sai junto
  const limpa = () => { doc.forEach(x => { const L = x.raw ? [] : x.k === 'frase' ? x.palavras.map(p => p.ac) : x.k === 'acordes' ? [x.ac] : []; if (!L.some(l => l.some(a => a.ac))) L.forEach(l => l.splice(0)); });
    doc = doc.flatMap(x => x.k === 'acordes' && !x.ac.length ? x.pre ? [{ k: 'parte', t: x.pre.slice(1, -1), raw: [x.pre] }] : [] : [x]); }, valida = s => { const n = s.trim().replace(/♯/g, '#').replace(/♭/g, 'b').replace(/^[a-g]/, c => c.toUpperCase()).replace(/\/[a-g]/, c => c.toUpperCase()); return ehAcorde(n) ? n : null; };
  const alvoDe = s => { const [i, w] = s.split(':').map(Number); return { i, w, l: w < 0 ? doc[i].ac : doc[i].palavras[w].ac }; };
  // Tira o acorde de onde está e põe no lugar k da lista de outra palavra. Em outro ponto da música o tom pode ser outro: o nome na tela é que fica
  function passa(q, d, k, o) { const a = q.a; q.l.splice(q.l.indexOf(a), 1); a.o = o; a.raw = cru(a.nome, d.i); d.l.splice(k, 0, a); mexeu(q.i); mexeu(d.i); limpa(); grava(); return idDe(a); }
  return {
    titulos: true, temLetra: () => doc.some(x => x.k === 'frase'), temCifra: () => true, conta: () => doc.length, texto: i => doc[i]?.k === 'frase' ? escrita(doc[i]) : doc[i]?.k === 'parte' ? doc[i].t : '', hora: () => undefined,
    frases: () => doc.flatMap((x, i) => x.k === 'frase' ? [{ i, o: i, texto: escrita(x) }] : x.k === 'parte' ? [{ i, o: i, texto: x.t, tipo: 'parte' }] : x.k === 'vazio' ? [{ i, o: i, tipo: 'vazio' }] : []),
    troca(i, texto, nova) {
      const velho = nova ? null : doc[i], era = velho?.k === 'frase' ? escrita(velho) : '', l = texto.split(/\r?\n/).map(t => t.trim()).filter(Boolean); if (velho?.k === 'parte' && l.length && !ehParte(l[0])) l[0] = `[${l[0].replace(/[[\]]/g, '')}]`;
      const novas = l.map(t => ehParte(t) ? { k: 'parte', t: t.slice(1, -1), raw: [t] } : { k: 'frase', n: velho?.n || 0, palavras: palavrasDe(t) });
      if (era && velho.palavras.some(p => p.ac.length)) { const P = novas.flatMap(x => x.palavras || []), onde = lugares(P.map(p => p.t), velho.palavras.map(p => p.t)); if (P.length) velho.palavras.forEach((p, q) => { if (!p.ac.length) return; let k = 0; onde.forEach((v, j) => { if (Math.abs(v - q) < Math.abs(onde[k] - q)) k = j; }); P[k].ac.push(...p.ac.map(a => ({ ...a, o: Math.min(a.o, Math.max(0, P[k].t.length - 1)) }))); }); }
      doc.splice(i, nova ? 0 : 1, ...novas); grava(); if (era && novas.length === 1 && novas[0].k === 'frase') app.trocou?.(era, escrita(novas[0])); return novas.length;
    },
    junta(j, i) { const a = doc[j], b = doc[i]; if (a?.k !== 'frase' || b?.k !== 'frase') return false; a.palavras.push(...b.palavras); mexeu(j); doc.splice(i, 1); grava(); return true; },
    cifra() { let id = 0; const um = a => a.ac ? { id: id++, nome: a.nome } : { texto: a.nome }; return doc.flatMap((x, i) => x.k === 'frase' ? [{ i, o: i, palavras: x.palavras.map((p, w) => ({ p: p.t, alvo: `${i}:${w}`, ac: p.ac.map(um) })) }] : x.k === 'acordes' ? [{ i, o: i, so: true, alvo: `${i}:-1`, pre: x.pre?.slice(1, -1), ac: x.ac.map(um) }] : x.k === 'marca' ? [] : [{ i, o: i, tipo: x.k, texto: x.t }]); },
    acordes: () => todos().map(({ a }, id) => ({ id, nome: a.nome })), nome: id => acha(id)?.a.nome, horaDo: () => undefined, notas: () => bemolEm(app.tons().para) ? NOTAS_B : NOTAS_S, valida,
    poe(onde, n) { if (!valida(n)) return null; const q = onde.depois === undefined ? alvoDe(onde.alvo) : acha(onde.depois), a = novo(n, q.i), k = onde.depois === undefined ? q.l.length : q.l.indexOf(q.a) + 1; a.o = q.l[k - 1]?.o || 0; q.l.splice(k, 0, a); mexeu(q.i); grava(); return idDe(a); },
    trocaAcordes(ids, n) { if (!valida(n)) return false; const T = todos(); for (const id of ids) { const { a, i } = T[id], era = limpaCol(a.raw); a.raw = a.raw.replace(era, () => cru(n, i)); a.nome = n; mexeu(i); } grava(); return true; },
    cabeDepois: () => true, tira(id) { const q = acha(id); q.l.splice(q.l.indexOf(q.a), 1); mexeu(q.i); limpa(); grava(); },
    anda(id, d) { const q = acha(id), W = listas().filter(x => x.w >= 0), eu = W.findIndex(x => x.l === q.l), k = eu >= 0 ? eu + d : d > 0 ? W.findIndex(x => x.i > q.i) : W.findLastIndex(x => x.i < q.i); return W[k] ? passa(q, W[k], d > 0 ? 0 : W[k].l.length, 0) : null; },
    leva(id, alvo, junto, lado) { const q = acha(id), d = alvoDe(alvo); if (junto === id || (junto < 0 && d.l === q.l)) return null; const j = junto < 0 ? null : acha(junto).a, sem = d.l.filter(a => a !== q.a), k = j ? sem.indexOf(j) + (lado > 0) : sem.length; if (d.l === q.l && d.l.indexOf(q.a) === k) return null; return passa(q, d, k, j?.o || 0); },
    bruto: () => app.texto(), todo(t) { app.guarda(t); abre(); }, estado: app.estado, volta(s) { app.volta(s); abre(); }, apaga() {},
  };
}
// Troca, em outro texto da mesma música, as frases iguais à que mudou
export function espelha(texto, antes, depois) { let sai = texto; const f = folhaDoTexto({ texto: () => sai, tons: () => ({}), guarda: t => { sai = t; } }); for (const { i, texto: t, tipo } of f.frases()) if (!tipo && limpo(t) === limpo(antes) && t !== depois) f.troca(i, depois); return sai; }
// Só a letra de uma cifra, com uma linha vazia entre as partes. comPartes: deixa também os títulos, como [Refrão]
export function soLetra(texto, comPartes) { const sai = []; for (const { texto: t, tipo } of folhaDoTexto({ texto: () => texto, tons: () => ({}), guarda() {} }).frases()) if (!tipo) sai.push(t); else { if (sai.at(-1)) sai.push(''); if (comPartes && tipo === 'parte') sai.push(`[${t}]`); } while (sai.length && !sai.at(-1)) sai.pop(); return sai.join('\n'); }
// Entraram ou saíram linhas: para onde vai cada ponto [segundo, linha]. O que está antes da mudança fica, e o que está depois anda junto
export function desliza(antes, depois) {
  let a = 0, z = 0; const n = antes.length, m = depois.length; while (a < n && a < m && antes[a] === depois[a]) a++; while (z < n - a && z < m - a && antes[n - 1 - z] === depois[m - 1 - z]) z++;
  return pontos => n === m || !n ? pontos : pontos.map(([t, i]) => [t, i < a ? i : i >= n - z ? i + m - n : Math.min(i, Math.max(a, m - z - 1))]).filter((p, k, l) => !k || p[1] > l[k - 1][1] || pontos[k][1] <= pontos[k - 1][1]);
}
