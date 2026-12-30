// Lê os repertórios do portal do ministério. Não é uma página: só o acesso.js usa, e só para quem o ADM liberou.
// O endereço do portal fica no banco. Daqui saem as músicas e os seus atributos; escala e foto nunca saem, e nome de pessoa só o de quem editou ou assinou uma cifra, e só para a sala de ensaio (assinaturas: true).
import { createHmac } from 'node:crypto';
// A chave fica só na variável PORTAL_CHAVE da Vercel, no formato id.segredo. O segredo nunca é enviado: vai só a assinatura do horário, que o portal aceita por 5 minutos.
export function assinaPortal(chave = process.env.PORTAL_CHAVE, hora = String(Math.floor(Date.now() / 1000))) {
  const [id, segredo] = String(chave || '').trim().split('.');
  if (!/^[a-f0-9]{12}$/.test(id) || !/^[a-f0-9]{64}$/.test(segredo || '')) return {};
  return { 'X-Agape-App': id, 'X-Agape-Hora': hora, 'X-Agape-Assinatura': createHmac('sha256', segredo).update(`GET\n/api/dados\n${hora}`).digest('hex') };
}
const curto = (s, n) => typeof s === 'string' ? s.trim().slice(0, n) : '';
export function enderecoPortal(s) { // só um site público com https; devolve a origem, sem caminho
  let u; try { u = new URL(/^https?:/i.test(s) ? s : `https://${s}`); } catch { return ''; }
  return u.protocol === 'https:' && !u.port && !u.username && /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(u.hostname) && !/\.(local|internal|localhost)$/i.test(u.hostname) ? u.origin : '';
}
// As cifras de uma música no Cifra Certa do portal: { id, cifra, autor, em, valendo, assinou: [nomes] }. Lista vazia enquanto o portal não entrega a caixa cifras. A que vale no portal está sempre na lista
export function versoesDe(l, atual = '') {
  const vistos = new Set(), t = curto(atual, 30000), vs = (Array.isArray(l) ? l : []).filter(v => v && typeof v === 'object' && curto(v.cifra, 30000)).slice(0, 8).map((v, i) => ({ id: curto(String(v.id ?? ''), 60) || `v${i}`, cifra: curto(v.cifra, 30000), autor: curto(v.autor, 60), em: Date.parse(v.em) || 0, valendo: v.valendo === true,
    assinou: [...new Set((Array.isArray(v.assinaturas) ? v.assinaturas : []).map(a => curto(a?.nome, 60)).filter(Boolean))].slice(0, 30) })).filter(v => !vistos.has(v.id) && vistos.add(v.id));
  if (vs.length && !vs.some(v => v.valendo)) { const v = vs.find(v => v.cifra === t); if (v) v.valendo = true; else if (t) vs.unshift({ id: 'atual', cifra: t, autor: '', em: 0, valendo: true, assinou: [] }); } return vs;
}
const liso = s => curto(s, 200).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), nomeDe = m => curto(m?.titulo, 90) || curto(m?.nome, 90) || curto(m?.title, 90), viva = m => !!m && typeof m === 'object' && !m.apagada;
// Um código feito do nome da música, como "grande-e-o-senhor". Um código sorteado não vira nome
const nomeDoCodigo = k => { const p = String(k).toLowerCase().replace(/[-_]\d{1,2}$/, '').split(/[-_]/); return p.length < 9 && p.every(x => /^[a-z]{1,14}$/.test(x)) && p.every(x => x.length < 4 || /[aeiouy]/.test(x)) && p.some(x => x.length > 3) ? p.join(' ').replace(/^./, x => x.toUpperCase()) : ''; };
/* O cadastro de uma música do repertório. O caminho normal é o código dela em musicas. Se faltar o cadastro ou o nome, procura: no próprio item, pelo código em outra caixa que guarde músicas, e pelo nome, para achar a que foi cadastrada de novo com outro código.
   nome: o que a pessoa escreveu no app. Devolve { k: o código em que achou, m, titulo, falta }. falta: o que o portal não mandou, só quando o nome não veio de lá */
// Procura o cadastro em qualquer canto do que o portal mandou: um campo com o código da música, ou um item com ele em id ou m, que tenha título. Ter título é o que separa uma música de uma pessoa
const ehMusica = x => viva(x) && !Array.isArray(x) && !Array.isArray(x.blocos) && !!curto(x.titulo, 90);
function noFundo(x, k, nivel = 0) {
  if (!x || typeof x !== 'object' || nivel > 6) return null; if (!Array.isArray(x) && Object.hasOwn(x, k) && ehMusica(x[k])) return x[k]; if (ehMusica(x) && [x.id, x.m, x.codigo].some(v => v !== undefined && String(v) === k)) return x;
  for (const y of Object.values(x)) { const r = noFundo(y, k, nivel + 1); if (r) return r; } return null;
}
const chavesDe = x => x && typeof x === 'object' ? Object.keys(x).slice(0, 14).join(', ') || 'vazio' : 'não veio';
export function achaMusica(c, i, nome = '') {
  const M = c.musicas, k = String(i.m), m = M[k]; if (nomeDe(m)) return { k, m, titulo: nomeDe(m) };
  const dentroDele = Object.values(i).find(ehMusica), porId = Object.entries(M).find(([, x]) => viva(x) && x.id !== undefined && String(x.id) === k && nomeDe(x)) || [dentroDele || noFundo(c, k)].filter(Boolean).map(x => [k, x])[0]; if (porId) return { k: porId[0], m: { ...m, ...porId[1] }, titulo: nomeDe(porId[1]) };
  const doItem = curto(i.titulo, 90) || curto(i.nome, 90), chamada = doItem || curto(nome, 90) || nomeDoCodigo(k), iguais = chamada ? Object.entries(M).filter(([, x]) => viva(x) && liso(nomeDe(x)) === liso(chamada)) : [], comCifra = iguais.filter(([, x]) => curto(x.cifra, 9)), certa = iguais.length === 1 ? iguais[0] : comCifra.length === 1 ? comCifra[0] : null;
  if (certa) return { k: certa[0], m: { ...doItem && i, ...certa[1] }, titulo: nomeDe(certa[1]), ...!doItem && { falta: 'outra' } };
  return { k, m: { ...m, ...doItem && i }, titulo: chamada, ...!doItem && { falta: !m ? 'cadastro' : m.apagada ? 'apagada' : 'titulo', pista: `item: ${chavesDe(i)}. cadastro: ${chavesDe(m)}. caixas: ${chavesDe(c)}`.slice(0, 300) } }; // pista: só os nomes dos campos, para saber onde o portal guarda o nome
}
export async function lePortal(origem, id = '', { assinaturas = false, nomes = {} } = {}) {
  const r = await fetch(`${origem}/api/dados`, { redirect: 'error', cache: 'no-store', headers: { ...assinaPortal(), 'cache-control': 'no-cache' }, // sempre a leitura de agora, nunca uma cópia guardada no caminho
    signal: AbortSignal.timeout(9000) }); if (r.status === 423) throw Object.assign(new Error('Portal 423'), { fechado: true }); if (!r.ok) throw new Error(`Portal ${r.status}`);
  const c = (await r.json())?.caixas, M = c?.musicas, L = c?.letras || {}, reps = Object.values(c?.repertorios || {}).filter(x => x && !x.apagada && !x.exemplo && Array.isArray(x.blocos)); if (!M) throw new Error('Portal sem músicas');
  const itens = b => (Array.isArray(b?.itens) ? b.itens : []).filter(i => i?.m && i.m !== 'video-da-oferta'), quantas = x => x.blocos.reduce((s, b) => s + itens(b).length, 0);
  const cabeca = x => ({ id: String(x.id), nome: curto(x.nome, 80) || curto(x.tema, 80) || 'Repertório', data: /^\d{4}-\d\d-\d\d$/.test(x.data) ? x.data : '' });
  if (!id) return { repertorios: reps.map(x => ({ ...cabeca(x), quantas: quantas(x) })).filter(x => x.quantas).sort((a, b) => b.data.localeCompare(a.data)).slice(0, 60) };
  const x = reps.find(x => x.id === id); if (!x) return { repertorio: null };
  const varios = x.blocos.filter(b => itens(b).length).length > 1;
  return { repertorio: { ...cabeca(x), musicas: x.blocos.flatMap(b => itens(b).map(i => {
    const { k, m, titulo, falta, pista } = achaMusica(c, i, nomes[i.m]), l = L[k]; return { id: curto(String(i.m), 80), titulo: titulo || 'Música sem nome', ...assinaturas && falta && { falta, ...pista && { pista } }, artista: curto(m.artista, 90), tom: curto(i.tom, 8) || curto(m.tom, 8), bpm: curto(m.bpm, 6), video: curto(m.video, 200), cifra: curto(m.cifra, 30000), letra: curto(l && !l.apagada ? l.texto : '', 20000) || curto(m.letra, 20000), ...varios && { bloco: curto(b.nome, 40) }, ...assinaturas && { versoes: versoesDe(c.cifras?.[k], m.cifra) } };
  })).slice(0, 80) } };
}
