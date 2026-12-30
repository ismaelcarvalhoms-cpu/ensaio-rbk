// As contas da sala de ensaio, sem banco nem rede. O "_" no nome faz a Vercel não abrir este arquivo ao público. Usado por sala.js.
// O toque é o que a sala está ouvindo: { musica, toca, pos, em, vel, tom, laco, n, quem }. "pos" é o ponto da música, em segundos, no instante "em" do relógio do servidor.
// Com isso, cada aparelho calcula sozinho onde a música está, e ninguém precisa receber o som dos outros. A conta posicao() é igual à de public/sala.js.
export const ANTES = 1800, CABEM = 30, MUSICAS = 40, REPERTORIOS = 10, CONVERSA = 100, VIVO = 25000, DIAS = 30, LINK = 7 * 864e5; // ANTES: o play vale daqui a 1,8 segundo, para dar tempo de o aviso chegar a todos
const entre = (v, a, b) => Math.min(b, Math.max(a, v)), n3 = v => Math.round(v * 1000) / 1000;
export function posicao(t, agora, dura) {
  if (!t.toca) return t.pos; let p = t.pos + Math.max(0, agora - t.em) / 1000 * t.vel; const [a, b] = t.laco || []; if (b && t.pos < b && p >= b) p = a + (p - a) % (b - a);
  return dura && p >= dura ? null : p; // null: a música acabou
}
export const abre = (musica, agora, n) => ({ musica: musica.link, toca: false, pos: 0, em: agora, vel: musica.vel || 1, tom: musica.tom || 0, laco: null, n, quem: '' });
/* As trilhas da sala: { v: volumes de 0 a 100, fora: desligadas, iso: isoladas, ganho: em dB, marca: o metrônomo e a voz guia, { liga, soa, vol } }. Uma trilha que quem pediu não conhece, como a autoral de outra pessoa, continua como estava */
const TRILHA = /^(voz|bateria|baixo|guitarra|piano|outros|minha[a-z0-9]{1,12})$/;
export function misturaDe(x, antes, n, quem) {
  if (!x || typeof x !== 'object' || !x.v || typeof x.v !== 'object') return null; const v = {}, ganho = {}, num = (n, a, b) => typeof n === 'number' && Number.isFinite(n) ? entre(Math.round(n), a, b) : null;
  for (const [id, n] of Object.entries(x.v).slice(0, 12)) if (TRILHA.test(id) && num(n, 0, 100) !== null) v[id] = num(n, 0, 100); const minhas = Object.keys(v), lista = (nova, velha) => [...(velha || []).filter(id => !(id in v)), ...minhas.filter(id => Array.isArray(nova) && nova.includes(id))]; if (!minhas.length) return null;
  const marca = {}; for (const [id, padrao] of [['metro', 80], ['guia', 100]]) { const m = x.marca?.[id], a = antes?.marca?.[id]; marca[id] = m ? { liga: m.liga === true, soa: m.soa !== false, vol: num(m.vol, 0, 100) ?? padrao } : a || { liga: false, soa: true, vol: padrao }; }
  for (const id of [...minhas, 'metro', 'guia']) { const g = num(x.ganho?.[id], -12, 12); if (g) ganho[id] = g; } for (const id in antes?.ganho) if (!(id in v) && !(id in marca)) ganho[id] = antes.ganho[id];
  return { v: { ...antes?.v, ...v }, fora: lista(x.fora, antes?.fora), iso: lista(x.iso, antes?.iso), ganho, marca, n, quem };
}
/* O que cada pessoa pode: toca (play, pausa, ponto, tom, velocidade e repetição), trilhas (isolar e volumes de todos), musicas (colocar, abrir e tirar) e fala (escrever no chat). Quem criou pode tudo.
   info.regra vale para todos; excecoes, por pessoa, ganham dela. todos é o nome antigo da regra, das salas da Versão 43 */
// As cores da sala, em tons pastéis. A primeira é a de toda sala que ninguém mudou
export const TEMAS = ['bege', 'manteiga', 'pessego', 'coral', 'rosa', 'lilas', 'lavanda', 'ceu', 'agua', 'menta', 'salvia', 'nevoa'];
export const PODERES = ['toca', 'trilhas', 'musicas', 'poe', 'traz', 'fala']; // poe: colocar músicas novas. traz: trazer repertórios do portal, que começa só com quem criou
export const regraDe = info => ({ toca: info.regra?.toca ?? info.todos ?? true, trilhas: info.regra?.trilhas ?? true, musicas: info.regra?.musicas ?? info.todos ?? true, poe: info.regra?.poe ?? info.regra?.musicas ?? info.todos ?? true, traz: info.regra?.traz ?? false, fala: info.regra?.fala ?? true });
// Antes da Versão 47, trocar e colocar músicas eram uma permissão só. A escolha antiga vale para as duas até alguém mexer
export const inteira = e => e && 'musicas' in e && !('poe' in e) ? { ...e, poe: e.musicas } : e || {};
export const podeDe = (info, excecao, dono) => Object.fromEntries(Object.entries(regraDe(info)).map(([k, r]) => [k, dono || (inteira(excecao)[k] ?? r)]));
/* Um repertório do portal dentro da sala. Aqui ficam só os nomes; a letra e a cifra, que são grandes, ficam à parte e vão quando alguém abre a ficha. A mesma música em dois repertórios é uma ficha só */
export const repertorioDe = (r, quem, agora) => ({ id: r.id, nome: r.nome, data: r.data, por: quem, em: agora, musicas: r.musicas.filter(m => m.id).map(({ id, titulo, artista, tom, bpm, bloco, cifra, letra, versoes, falta, pista }) => ({ id, titulo, artista, tom, bpm, ...falta && { falta, ...pista && { pista } }, ...bloco && { bloco }, texto: !!(cifra || letra), ...versoes?.length && { versoes: versoes.map(({ cifra, ...v }) => v) } })) });
export const fichasDe = r => Object.fromEntries(r.musicas.filter(m => m.id).map(m => [m.id, { titulo: m.titulo, artista: m.artista, tom: m.tom, bpm: m.bpm, video: m.video, cifra: m.cifra, letra: m.letra, ...m.versoes?.length && { versoes: m.versoes.map(({ id, cifra }) => ({ id, cifra })) } }]));
/* Qual cifra vale na sala: a mais votada; no empate, ou sem votos, a que vale no portal, depois a que tem mais assinaturas e a mais nova. votos: { pessoa: versão } */
export function contaVotos(versoes, votos = {}) {
  const n = Object.fromEntries(versoes.map(v => [v.id, 0])); for (const v of Object.values(votos)) if (Object.hasOwn(n, v)) n[v]++; return { votos: n, vale: [...versoes].sort((a, b) => n[b.id] - n[a.id] || b.valendo - a.valendo || b.assinou.length - a.assinou.length || b.em - a.em)[0].id };
}
// link: a música já subiu e está no ar. venceu: subiu, mas os 7 dias acabaram. Sem nenhum dos dois, falta enviar
export const comLinks = (reps, links, musicas) => { const vivos = new Set(musicas.map(m => m.link)); return [...reps].sort((a, b) => (b.data || '').localeCompare(a.data || '') || b.em - a.em).map(r => ({ ...r, musicas: r.musicas.map(m => { const l = links[m.id]; return !l ? m : vivos.has(l) ? { ...m, link: l } : { ...m, venceu: true }; }) })); };
/* Um pedido da pessoa sobre o toque: { toca, pos, vel, tom, laco, conta }. conta: milésimos da contagem da voz guia antes do começo. Devolve o toque novo, ou null se o pedido não serve */
export function aplica(t, x, agora, dura, n) {
  const bom = v => typeof v === 'number' && Number.isFinite(v), novo = { ...t }; let ancora = false, quer = t.toca && posicao(t, agora, dura) !== null; if (t.toca && !quer) Object.assign(novo, { toca: false, pos: 0, em: agora });
  if (x.tom !== undefined) { if (!bom(x.tom)) return null; novo.tom = entre(Math.round(x.tom), -12, 12); }
  if (x.laco !== undefined) { const l = x.laco; if (l !== null && !(Array.isArray(l) && l.length === 2 && l.every(bom) && l[0] >= 0 && l[1] - l[0] >= 1 && l[1] <= dura + .5)) return null; ancora = true; novo.laco = l && l.map(n3); }
  if (x.vel !== undefined) { if (!bom(x.vel)) return null; const v = entre(Math.round(x.vel * 20) / 20, .5, 1.5); if (v !== t.vel) { ancora = true; novo.vel = v; } }
  if (x.pos !== undefined) { if (!bom(x.pos)) return null; ancora = true; }
  if (x.toca !== undefined) { if (typeof x.toca !== 'boolean') return null; if (x.toca !== quer) ancora = true; quer = x.toca; }
  if (!ancora) return novo;
  const em = quer ? agora + ANTES + (bom(x.conta) ? entre(x.conta, 0, 15000) : 0) : agora, tocava = novo.toca;
  novo.pos = n3(entre(x.pos ?? (novo.laco && !t.laco ? novo.laco[0] : posicao(t, tocava && quer ? em : agora, dura) ?? 0), 0, Math.max(0, dura - .1))); if (quer && novo.laco && novo.pos >= novo.laco[1]) novo.pos = novo.laco[0];
  return Object.assign(novo, { toca: quer, em, n });
}
