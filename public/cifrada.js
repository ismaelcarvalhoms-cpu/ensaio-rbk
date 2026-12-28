// A cifra que veio do portal: separa partes, acordes e letra, e muda o tom sem tirar o acorde de cima da sílaba. Nasceu do src/musica.js do portal Ágape Music.
export const NOTAS_S = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
export const NOTAS_B = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
export const TONS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export const TONS_M = ['Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm'];
const COM_BEMOL = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm']);
export const bemolEm = t => COM_BEMOL.has(t);
const NOTAS_RARAS = { 'E#': 5, 'B#': 0, Fb: 4, Cb: 11 };
export const semTom = n => { const i = NOTAS_S.indexOf(n), j = i < 0 ? NOTAS_B.indexOf(n) : i; return j < 0 ? NOTAS_RARAS[n] ?? -1 : j; };
export const raiz = t => (/^[A-G][#b]?/.exec(t || '') || [''])[0];
const ACORDE = /^[A-G][#b]?(?:maj|min|dim|aug|sus|add|m|M|º|°|ø|\+|-|\d|#|b|\([^)\s]*\)|\/\d+)*(?:\/[A-G][#b]?)?$/;
export const ehAcorde = x => ACORDE.test(x);
export const limpaCol = x => x.replace(/^[([{|]+(?=[A-G])/, '').replace(/[|\]}]+$/, '');
export function linhaDeAcordes(l) {
  const t = l.replace(/\[[^\]]*\]/g, ' ').trim().split(/\s+/).filter(x => x && !/^([|%()\-–.]+|\(?\d+x\)?|x\d+)$/i.test(x));
  return t.length > 0 && t.every(x => ehAcorde(limpaCol(x)));
}
export function transpoeAcorde(a, n, bemol) {
  const N = bemol ? NOTAS_B : NOTAS_S, tr = r => N[(semTom(r) + n + 120) % 12];
  return a.replace(/^([A-G][#b]?)/, tr).replace(/\/([A-G][#b]?)$/, (_, r) => '/' + tr(r));
}
function transpoeLinha(l, n, bemol) {
  let out = '';
  for (const m of l.matchAll(/\[[^\]]*\]|\S+/g)) {
    const c = limpaCol(m[0]), novo = ehAcorde(c) ? m[0].replace(c, () => transpoeAcorde(c, n, bemol)) : m[0];
    out = out.padEnd(Math.max(m.index, out ? out.length + 1 : 0)) + novo;
  }
  return out;
}
// Tom maior e o menor relativo (C e Am) usam as mesmas notas: de um para o outro a cifra não anda
const relativo = t => semTom(raiz(t)) + (/^[A-G][#b]?m(?!aj)/.test(t) ? 3 : 0);
const distancia = (de, para) => de && para && semTom(raiz(de)) >= 0 && semTom(raiz(para)) >= 0 ? (relativo(para) - relativo(de) + 12) % 12 : 0;
const MARCA_TOM = /^[ \t]*\[Tom ([A-G][#b]?m?)\][ \t]*$/m;
export const temMarcaDeTom = texto => MARCA_TOM.test(texto);
// Vale a marca [Tom X]; sem ela, o primeiro acorde da cifra.
export function tomDaCifra(texto) {
  const dito = MARCA_TOM.exec(texto); if (dito) return dito[1];
  const l = texto.split('\n').find(linhaDeAcordes); if (!l) return '';
  const a = l.replace(/\[[^\]]*\]/g, ' ').trim().split(/\s+/).map(limpaCol).find(ehAcorde);
  const m = /^([A-G][#b]?)(m(?!aj))?/.exec(a); return m[1] + (m[2] || '');
}
// Devolve linhas prontas para desenhar: parte, acordes, letra ou par (acordes sobre a letra). vista: true mostra tudo em bemol, false em sustenido.
export function lerCifra(texto, de, para, vista) {
  let n = distancia(de, para), alvo = para, bemol = vista ?? COM_BEMOL.has(para); const L = texto.replace(/\r/g, '').replace(/\t/g, '    ').split('\n'), out = [];
  for (let i = 0; i < L.length; i++) {
    const l = L[i].trimEnd();
    if (!l) { out.push({ k: 'vazio' }); continue; }
    if (MARCA_TOM.test(l)) continue;
    const mod = /^\s*\[Modula ([+-]?\d+)\]\s*$/i.exec(l);
    if (mod) { // Daqui para baixo tudo sobe ou desce junto.
      const s = +mod[1], T = /m$/.test(alvo) ? TONS_M : TONS; n = (n + s + 120) % 12; if (alvo) { alvo = T[(semTom(raiz(alvo)) + s + 120) % 12]; bemol = vista ?? COM_BEMOL.has(alvo); }
      out.push({ k: 'parte', t: `Modulação${alvo ? ' para ' + (vista === undefined ? alvo : transpoeAcorde(alvo, 0, vista)) : ''}` }); continue;
    }
    if (/^\s*\[[^\]]+\]\s*$/.test(l)) { out.push({ k: 'parte', t: l.trim().slice(1, -1) }); continue; }
    if (!linhaDeAcordes(l)) { out.push({ k: /[-|]{4,}/.test(l) ? 'tab' : 'letra', t: l }); continue; }
    const a = n || bemol || vista !== undefined ? transpoeLinha(l, n, bemol) : l, prox = (L[i + 1] || '').trimEnd();
    if (!prox || linhaDeAcordes(prox) || /^\s*\[/.test(prox) || /\[/.test(l) || /[-|]{4,}/.test(prox)) { out.push({ k: 'acordes', t: a }); continue; }
    // As posições vêm da linha original, para o acorde não sair de cima da sílaba.
    const pos = [...l.matchAll(/\S+/g)].map(m => { const c = limpaCol(m[0]); return [m.index, ehAcorde(c) ? m[0].replace(c, () => transpoeAcorde(c, n, bemol)) : m[0]]; });
    out.push({ k: 'par', p: juntar(pos, prox) }); i++;
  }
  return out;
}
// Quebra a letra em palavras; cada palavra é uma lista de [acorde, texto].
function juntar(pos, letra) {
  const fim = Math.max(letra.length, pos[pos.length - 1][0] + 1), s = letra.padEnd(fim), cortes = new Set([0, fim]), em = {};
  // Acorde em cima do espaço vale para a palavra seguinte, para não abrir um buraco na letra.
  pos.forEach(([i, a], k) => { if (s[i] === ' ' && i && s[i - 1] !== ' ' && s[i + 1] && s[i + 1] !== ' ' && pos[k + 1]?.[0] !== i + 1) i++; cortes.add(i); em[i] = a; });
  for (let i = 1; i < fim; i++) if (s[i - 1] === ' ' && s[i] !== ' ') cortes.add(i);
  const c = [...cortes].sort((a, b) => a - b), palavras = [];
  for (let k = 0; k < c.length - 1; k++) {
    const seg = [em[c[k]] || '', s.slice(c[k], c[k + 1])];
    if (!palavras.length || s[c[k] - 1] === ' ') palavras.push([seg]); else palavras[palavras.length - 1].push(seg);
  }
  return palavras;
}

/* O mesmo texto, aberto para editar (folhatexto.js). Cada linha guarda em raw como estava escrita, para o que não mudou voltar igual, e em n o quanto ela anda até o tom da tela.
   frase: palavras com os acordes de cada uma, e o: em que letra da palavra o acorde cai. acordes: linha só de acordes */
export function abreCifra(texto, de, para) {
  let n = distancia(de, para), alvo = para; const L = texto.replace(/\r/g, '').replace(/\t/g, '    ').split('\n'), out = [];
  const um = (m, o = 0) => { const c = limpaCol(m), ac = ehAcorde(c); return { ac, o, raw: m, nome: ac && n ? transpoeAcorde(c, n, COM_BEMOL.has(alvo)) : ac ? c : m }; }, letra = l => [...l.matchAll(/\S+/g)].map(m => ({ t: m[0], em: m.index, ac: [] }));
  for (let i = 0; i < L.length; i++) {
    const l = L[i].trimEnd(), raw = [L[i]]; if (!l) { out.push({ k: 'vazio', raw }); continue; } if (MARCA_TOM.test(l)) { out.push({ k: 'marca', raw }); continue; }
    const mod = /^\s*\[Modula ([+-]?\d+)\]\s*$/i.exec(l); if (mod) { const s = +mod[1], T = /m$/.test(alvo) ? TONS_M : TONS; n = (n + s + 120) % 12; if (alvo) alvo = T[(semTom(raiz(alvo)) + s + 120) % 12]; out.push({ k: 'modula', t: `Modulação${alvo ? ` para ${alvo}` : ''}`, raw }); continue; }
    if (/^\s*\[[^\]]+\]\s*$/.test(l)) { out.push({ k: 'parte', t: l.trim().slice(1, -1), raw }); continue; }
    if (!linhaDeAcordes(l)) { out.push(/[-|]{4,}/.test(l) ? { k: 'tab', t: l, raw } : { k: 'frase', n, palavras: letra(l), raw }); continue; }
    const prox = (L[i + 1] || '').trimEnd(), pre = /^\s*(\[[^\]]+\])/.exec(l)?.[1] || '';
    if (!prox || linhaDeAcordes(prox) || /^\s*\[/.test(prox) || /\[/.test(l) || /[-|]{4,}/.test(prox)) { out.push({ k: 'acordes', n, pre, ac: l.replace(pre, '').trim().split(/\s+/).map(m => um(m)), raw }); continue; }
    const P = letra(prox); for (const m of l.matchAll(/\S+/g)) { // em cima do espaço, vale para a palavra que vem logo depois, como em juntar
      const c = m.index, logo = P.find(p => p.em === c + 1), dono = (prox[c] === ' ' && prox[c - 1] !== ' ' && logo) || P.findLast(p => p.em <= c); if (!dono) { if (P[0].t) P.unshift({ t: '', em: 0, ac: [] }); P[0].ac.push(um(m[0], c)); } else dono.ac.push(um(m[0], Math.max(0, c - dono.em)));
    } out.push({ k: 'frase', n, palavras: P, raw: [L[i], L[i + 1]] }); i++;
  } return out;
}
