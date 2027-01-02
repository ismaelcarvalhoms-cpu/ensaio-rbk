// A voz guia: conta a entrada no andamento da música e avisa cada parte antes, como "refrão, 1, 2, 3, 4".
export const PARTES = { intro: 'Introdução', verso: 'Verso', pre: 'Pré-refrão', refrao: 'Refrão', ponte: 'Ponte', solo: 'Solo', instrumental: 'Instrumental', final: 'Final' };
// finaliza: a marca fica na última nota, e a voz fala "Finaliza em 1, 2, 3, 4" nos tempos de antes: a nota bate logo depois do 4.
// Mais nomes, já gravados na mesma voz (falasmais.js). Fora estes, a pessoa escreve o dela e a voz é feita no aparelho (diz.js)
export const MAIS = { finaliza: 'Finaliza em', verso1: 'Verso um', verso2: 'Verso dois', verso3: 'Verso três', refrao1: 'Primeiro refrão', refrao2: 'Segundo refrão', refraofim: 'Último refrão', meio: 'Meio da música', interludio: 'Interlúdio', ponte2: 'Segunda ponte', parte1: 'Primeira parte', parte2: 'Segunda parte', parte3: 'Terceira parte', comeco: 'Volta ao começo', denovo: 'De novo', repete: 'Repete', ultima: 'Última vez', sovoz: 'Só voz', sobateria: 'Só bateria', soteclado: 'Só teclado', soviolao: 'Só violão', soguitarra: 'Solo de guitarra', sosolo: 'Solo de teclado', capela: 'À capela', coral: 'Coral', todos: 'Todos juntos', banda: 'Entra a banda', virada: 'Virada', ministra: 'Ministração', suave: 'Bem suave', cresce: 'Vai crescendo', sobetom: 'Sobe o tom', segura: 'Segura', parada: 'Parada', prepara: 'Prepara', encerra: 'Encerrando' };
// Cada parte é [hora, código, 1 se em dúvida, conta]. conta, o que a voz fala antes dela: sem nada, o nome e o compasso todo; 2, o nome e "1, 2"; -2, o nome e os dois últimos; 0, só o nome; -1, nada
export const parteCom = (t, qual, duvida, conta) => conta === undefined || conta === null ? duvida ? [t, qual, 1] : [t, qual] : [t, qual, duvida ? 1 : 0, conta];
export const CONTAS = [2, -2, 0, -1];
const NUMEROS = ['um', 'dois', 'tres', 'quatro', 'cinco', 'seis'];
const FOLGA = .35; // a voz começa um pouco antes, para a sílaba forte cair em cima do tempo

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
  const uns = fortes(lista), comp = uns.length > 1 ? (lista[uns.at(-1)][0] - lista[uns[0]][0]) / (uns.length - 1) : 2, l = partes.filter(p => Math.abs(p[0] - t) > .05); let m = -1, conta = partes.find(p => Math.abs(p[0] - t) <= .05)?.[3]; l.forEach((p, k) => { if (p[1] === qual && Math.abs(p[0] - t) < 4.5 * comp && (m < 0 || Math.abs(p[0] - t) < Math.abs(l[m][0] - t))) m = k; });
  // Só puxa a vizinha: com outra parte no meio, é uma parte nova
  if (m > -1 && !l.some(p => p !== l[m] && (p[0] - t) * (p[0] - l[m][0]) < 0)) conta = l.splice(m, 1)[0][3]; l.push(parteCom(t, qual, 0, conta)); l.sort((a, b) => a[0] - b[0]); return [l, l.findIndex(p => p[0] === t)];
}

/* lista: as batidas da música, [hora, 1 no tempo forte]. partes: [[hora, código da parte]]. de e ate: o pedaço que toca.
   Devolve { antes, falas: [[hora, fala]] }, com a hora em que a sílaba forte bate. antes: quantos segundos a contagem precisa antes de a música começar */
export function roteiro(lista, partes = [], de = 0, ate = Infinity, leva = () => .5) { // leva: quantos segundos o nome soa depois da sílaba forte
  const l = lista.filter(b => b[0] >= de && b[0] < ate); if (l.length < 2) return { antes: 0, falas: [] };
  const uns = fortes(l), vezes = {}; uns.slice(1).forEach((x, i) => { const n = x - uns[i]; vezes[n] = (vezes[n] || 0) + 1; });
  const comum = +Object.entries(vezes).sort((a, b) => b[1] - a[1])[0]?.[0] || 4, n = comum >= 2 && comum <= 6 ? comum : 4, p = uns[0], meio = x => x.sort((a, b) => a - b)[x.length >> 1], passos = l.slice(1).map((b, i) => b[0] - l[i][0]);
  const passo = meio([...passos]), pe = meio(passos.slice(0, 8)), salto = passo < .42 && n % 2 === 0 ? 2 : 1, todas = l.map((_, i) => i), falas = []; // salto: música muito rápida, a voz conta de dois em dois tempos
  const hora = i => l[i]?.[0] ?? l[0][0] + i * pe, numeros = c => c === 2 ? [1, 2] : c === -2 ? [n - 1, n] : c === 0 || c === -1 ? [] : Array.from({ length: n }, (_, k) => k + 1); // antes da primeira batida, a contagem segue no mesmo passo
  // Tudo é contado para trás a partir da parte: não depende de o tempo 1 da música estar certo
  const chama = (j, qual, conta, salta, livre) => {
    const quer = numeros(conta), nome = qual ? Math.max(1, Math.ceil((leva(qual) - .1) / (passo * salta))) : 0;
    for (const x of [quer, ...quer.length > 2 ? [quer.slice(-2)] : [], ...quer.length ? [[]] : []]) { // sem espaço para tudo, conta só o final; sem espaço nem para isso, só o nome
      const i = j - (x.length + nome) * salta; if (hora(i) < livre - .05) continue; if (qual) falas.push([hora(i), qual]); x.forEach((v, k) => falas.push([hora(j - (x.length - k) * salta), NUMEROS[v - 1]])); return;
    }
  };
  const ordem = partes.filter(x => x[0] >= de - .05 && x[0] < ate).sort((a, b) => a[0] - b[0]).map(x => [perto(l, todas, x[0]), x[1], x[3]]), abre = ordem[0]?.[0] <= p ? ordem.shift() : null;
  chama(p, abre && abre[2] !== -1 ? abre[1] : '', undefined, 1, -Infinity); let livre = hora(p); // a entrada: a música espera a contagem
  for (const [j, qual, conta] of ordem) { if (conta !== -1) chama(j, qual, conta, salto, livre); livre = hora(j); }
  falas.sort((a, b) => a[0] - b[0]); return { antes: Math.max(0, de - falas[0][0] + FOLGA), falas };
}

/* Os sons das falas, prontos para tocar: { código: Float32Array }, em 44100. forte: em que segundo do som cai a sílaba que bate no tempo. abre: decodifica um MP3 */
export async function abreFala(abre, texto, forte = 0) {
  const x = (await abre(Uint8Array.from(atob(texto), c => c.charCodeAt(0)).buffer)).getChannelData(0), alto = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0) * .04;
  const s = x.slice(Math.max(0, x.findIndex(v => Math.abs(v) > alto) - 60)); s.forte = forte; return s; // cada navegador deixa um silêncio diferente no começo do MP3
}
export async function abreFalas(abre, mais) {
  const { FALAS, FORTE } = await import(mais ? './falasmais.js' : './falas.js'), sons = {}; await Promise.all(Object.entries(FALAS).map(async ([k, t]) => { sons[k] = await abreFala(abre, t, FORTE[k]); })); return sons;
}
