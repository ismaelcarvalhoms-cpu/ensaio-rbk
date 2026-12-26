// A voz guia: conta a entrada no andamento da música e avisa cada parte um compasso antes, como "refrão, 3, 4".
export const PARTES = { intro: 'Introdução', verso: 'Verso', pre: 'Pré-refrão', refrao: 'Refrão', ponte: 'Ponte', solo: 'Solo', instrumental: 'Instrumental', final: 'Final' };
export const ADIANTA = .04; // a fala começa um pouco antes, para a vogal cair em cima da batida
const NUMEROS = ['um', 'dois', 'tres', 'quatro', 'cinco', 'seis'], NOME = .8; // NOME: segundos que o nome mais comprido leva para ser falado

const fortes = lista => { const l = []; lista.forEach((b, i) => { if (b[1]) l.push(i); }); return l.length ? l : [0]; };
const perto = (lista, uns, t) => uns.reduce((m, i) => Math.abs(lista[i][0] - t) < Math.abs(lista[m][0] - t) ? i : m, uns[0]);
// Quem marca toca um pouco antes ou depois: a parte vai para o começo de compasso mais próximo
export const noCompasso = (lista, t) => lista[perto(lista, fortes(lista), t)][0];

/* lista: as batidas da música, [hora, 1 no tempo forte]. partes: [[hora, código da parte]]. de e ate: o pedaço que toca.
   Devolve { antes, falas: [[hora, fala]] }. antes: quantos segundos a contagem precisa antes de a música começar */
export function roteiro(lista, partes = [], de = 0, ate = Infinity) {
  const l = lista.filter(b => b[0] >= de && b[0] < ate); if (l.length < 2) return { antes: 0, falas: [] };
  const uns = fortes(l), vezes = {}; uns.slice(1).forEach((x, i) => { const n = x - uns[i]; vezes[n] = (vezes[n] || 0) + 1; });
  const comum = +Object.entries(vezes).sort((a, b) => b[1] - a[1])[0]?.[0] || 4, n = comum >= 2 && comum <= 6 ? comum : 4, p = uns[0];
  const passos = l.slice(0, 9).slice(1).map((b, i) => b[0] - l[i][0]).sort((a, b) => a - b), passo = passos[passos.length >> 1], falas = [];
  for (let k = n; k; k--) falas.push([l[p - k]?.[0] ?? l[p][0] - k * passo, NUMEROS[n - k]]);
  const antes = Math.max(0, de - falas[0][0] + ADIANTA + .01), feitas = new Set([p]); // no primeiro compasso fala a contagem, não o nome
  for (const [t, parte] of [...partes].sort((a, b) => a[0] - b[0])) {
    if (t < de - .05 || t >= ate) continue; const j = perto(l, uns, t), i = uns[uns.indexOf(j) - 1]; if (feitas.has(j)) continue; feitas.add(j); falas.push([l[i][0], parte]);
    for (let k = i + 2; k < j && k - i < NUMEROS.length; k++) if (l[k][0] - l[i][0] >= NOME) falas.push([l[k][0], NUMEROS[k - i]]);
  }
  return { antes, falas: falas.sort((a, b) => a[0] - b[0]) };
}

/* Os sons das falas, prontos para tocar: { código: Float32Array }, em 44100. abre: decodifica um MP3 */
export async function abreFalas(abre) {
  const { FALAS } = await import('./falas.js'), sons = {};
  await Promise.all(Object.entries(FALAS).map(async ([k, t]) => {
    const x = (await abre(Uint8Array.from(atob(t), c => c.charCodeAt(0)).buffer)).getChannelData(0), alto = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0) * .04;
    sons[k] = x.slice(Math.max(0, x.findIndex(v => Math.abs(v) > alto) - 60)); // cada navegador deixa um silêncio diferente no começo do MP3
  })); return sons;
}
