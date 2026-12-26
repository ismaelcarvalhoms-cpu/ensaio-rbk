// A voz guia: conta a entrada no andamento da música e avisa cada parte logo antes, como "refrão, 3, 4".
export const PARTES = { intro: 'Introdução', verso: 'Verso', pre: 'Pré-refrão', refrao: 'Refrão', ponte: 'Ponte', solo: 'Solo', instrumental: 'Instrumental', final: 'Final' };
const NUMEROS = ['um', 'dois', 'tres', 'quatro', 'cinco', 'seis'];
// Quanto cada nome leva para ser falado, e quanto antes do tempo a voz precisa começar para a sílaba forte cair em cima dele
const LEVA = { intro: .7, pre: .62, instrumental: .75 }, FOLGA = .35;

const fortes = lista => { const l = []; lista.forEach((b, i) => { if (b[1]) l.push(i); }); return l.length ? l : [0]; };
const perto = (lista, uns, t) => uns.reduce((m, i) => Math.abs(lista[i][0] - t) < Math.abs(lista[m][0] - t) ? i : m, uns[0]);
// Quem marca toca um pouco antes ou depois: a parte vai para o começo de compasso mais próximo
export const noCompasso = (lista, t) => lista[perto(lista, fortes(lista), t)][0];

// A batida mais perto; o começo do compasso ganha quando está quase tão perto quanto ela
export function noTempo(lista, t) {
  const j = perto(lista, lista.map((_, i) => i), t), um = perto(lista, fortes(lista), t), passo = Math.abs((lista[j + 1] || lista[j])[0] - (lista[j + 1] ? lista[j] : lista[j - 1] || lista[j])[0]); return lista[Math.abs(lista[um][0] - t) <= passo * .8 ? um : j][0];
}
/* A pessoa disse que a parte começa em t. Se o mesmo nome já começa ali perto, ele vem para cá; se t é o começo de outra, ela troca de nome; senão, nasce uma parte.
   Devolve [partes, qual delas] */
export function poeParte(partes, t, qual, lista) {
  const uns = fortes(lista), comp = uns.length > 1 ? (lista[uns.at(-1)][0] - lista[uns[0]][0]) / (uns.length - 1) : 2, l = partes.filter(p => Math.abs(p[0] - t) > .05); let m = -1; l.forEach((p, k) => { if (p[1] === qual && Math.abs(p[0] - t) < 4.5 * comp && (m < 0 || Math.abs(p[0] - t) < Math.abs(l[m][0] - t))) m = k; });
  // Só puxa a vizinha: com outra parte no meio, é uma parte nova
  if (m > -1 && !l.some(p => p !== l[m] && (p[0] - t) * (p[0] - l[m][0]) < 0)) l.splice(m, 1); l.push([t, qual]); l.sort((a, b) => a[0] - b[0]); return [l, l.findIndex(p => p[0] === t)];
}

/* lista: as batidas da música, [hora, 1 no tempo forte]. partes: [[hora, código da parte]]. de e ate: o pedaço que toca.
   Devolve { antes, falas: [[hora, fala]] }, com a hora em que a sílaba forte bate. antes: quantos segundos a contagem precisa antes de a música começar */
export function roteiro(lista, partes = [], de = 0, ate = Infinity) {
  const l = lista.filter(b => b[0] >= de && b[0] < ate); if (l.length < 2) return { antes: 0, falas: [] };
  const uns = fortes(l), vezes = {}; uns.slice(1).forEach((x, i) => { const n = x - uns[i]; vezes[n] = (vezes[n] || 0) + 1; });
  const comum = +Object.entries(vezes).sort((a, b) => b[1] - a[1])[0]?.[0] || 4, n = comum >= 2 && comum <= 6 ? comum : 4, p = uns[0];
  const passos = l.slice(1).map((b, i) => b[0] - l[i][0]).sort((a, b) => a - b), passo = passos[passos.length >> 1], falas = [], comeco = l.slice(0, 9).slice(1).map((b, i) => b[0] - l[i][0]).sort((a, b) => a - b), pe = comeco[comeco.length >> 1];
  for (let k = n; k; k--) falas.push([l[p - k]?.[0] ?? l[p][0] - k * pe, NUMEROS[n - k]]);
  const antes = Math.max(0, de - falas[0][0] + FOLGA), todas = l.map((_, i) => i), salto = passo < .42 && n % 2 === 0 ? 2 : 1; let livre = l[p][0]; // salto: música muito rápida, a voz conta de dois em dois tempos
  // O nome e os dois últimos tempos chegam logo antes da parte, contados para trás a partir dela: não depende de o tempo 1 da música estar certo
  for (const [t, parte] of [...partes].sort((a, b) => a[0] - b[0])) {
    if (t < de - .05 || t >= ate) continue; const j = perto(l, todas, t), nome = Math.ceil((LEVA[parte] || .5) / (passo * salto)), conta = Math.max(0, Math.min(2, n - nome)); let i = j - (nome + conta) * salto; while (i < 0 || l[i]?.[0] < livre - .05) i += salto; if (i >= j) continue;
    falas.push([l[i][0], parte]); for (let k = conta; k; k--) { const b = l[j - k * salto]; if (b && b[0] - l[i][0] > passo * salto * (nome - .5)) falas.push([b[0], NUMEROS[n - k]]); } livre = l[j][0];
  }
  return { antes, falas: falas.sort((a, b) => a[0] - b[0]) };
}

/* Os sons das falas, prontos para tocar: { código: Float32Array }, em 44100. forte: em que segundo do som cai a sílaba que bate no tempo. abre: decodifica um MP3 */
export async function abreFalas(abre) {
  const { FALAS, FORTE } = await import('./falas.js'), sons = {};
  await Promise.all(Object.entries(FALAS).map(async ([k, t]) => {
    const x = (await abre(Uint8Array.from(atob(t), c => c.charCodeAt(0)).buffer)).getChannelData(0), alto = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0) * .04;
    sons[k] = x.slice(Math.max(0, x.findIndex(v => Math.abs(v) > alto) - 60)); sons[k].forte = FORTE[k] || 0; // cada navegador deixa um silêncio diferente no começo do MP3
  })); return sons;
}
