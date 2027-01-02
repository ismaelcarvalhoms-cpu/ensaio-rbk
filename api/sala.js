// A sala de ensaio: várias pessoas com a mesma música aberta, tocando no mesmo ponto. Tudo passa por POST { acao, ... }.
// O som não passa por aqui: cada aparelho baixa as trilhas pelo link do Enviar (m.js) e toca as suas. Aqui fica só quem está na sala, as músicas dela e o toque (_sala.js).
// Usa o mesmo banco do acesso. sala:CODIGO guarda os dados e as músicas, gente:CODIGO quem entrou, sp:CODIGO quem está agora, fichas:CODIGO a letra e a cifra dos repertórios, chat:CODIGO a conversa, av:CODIGO os aparelhos que pediram notificação, e sv:CODIGO um número que sobe a cada mudança. Uma sala sem uso some em 30 dias.
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { ligado, banco, objeto, podeUsar, leConfig, deOnde, noRegistro, resumo } from './_acesso.js';
import { lePortal } from './_portal.js';
import { loja, daSala, apagaDaSala } from './_blob.js';
import { avisa, chaves, inscricaoDe } from './_avisa.js';
import { CABEM, MUSICAS, REPERTORIOS, CONVERSA, VIVO, DIAS, LINK, PODERES, TEMAS, posicao, abre, aplica, misturaDe, regraDe, podeDe, inteira, repertorioDe, fichasDe, comLinks, contaVotos } from './_sala.js';
const responde = (x, status = 200) => Response.json(x, { status, headers: { 'cache-control': 'no-store' } }), erro = (e, status = 400) => responde({ erro: e }, status);
const texto = (s, n) => typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n) : '', dorme = ms => new Promise(ok => setTimeout(ok, ms));
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', CODIGO = /^[A-HJKMNP-Z2-9]{6}$/, SEG = DIAS * 86400, ESPERA = +process.env.SALA_ESPERA || 8000; // a espera cabe no limite de qualquer plano da Vercel
const codigoNovo = () => Array.from({ length: 6 }, () => LETRAS[randomInt(LETRAS.length)]).join(''), sorteio = () => randomBytes(6).toString('base64url'), idDe = passe => createHash('sha256').update(String(passe)).digest('base64url').slice(0, 12);
const CAIXAS = ['sala', 'gente', 'sp', 'fichas', 'chat', 'av', 'sv'], grava = (c, ...cs) => banco(...cs, ['INCR', `sv:${c}`], ...CAIXAS.map(k => ['EXPIRE', `${k}:${c}`, SEG]));
class Nao extends Error { constructor(e, status = 400) { super(e); this.status = status; } }

async function le(c) {
  const [ordem, s, g, v, f] = await banco(['GET', `sv:${c}`], ['HGETALL', `sala:${c}`], ['HGETALL', `gente:${c}`], ['HGETALL', `sp:${c}`], ['HGETALL', `chat:${c}`]), o = objeto(s); if (!o.info) throw new Nao('fechou', 404);
  const abertos = l => Object.fromEntries(Object.entries(objeto(l)).map(([k, t]) => [k, JSON.parse(t)])), agora = Date.now(), musicas = Object.entries(o).filter(([k]) => k.startsWith('m:')).map(([, t]) => JSON.parse(t)).filter(m => m.subiu + LINK > agora).sort((a, b) => a.quando - b.quando);
  const grupo = p => Object.fromEntries(Object.entries(o).filter(([k]) => k.startsWith(p)).map(([k, t]) => [k.slice(p.length), JSON.parse(t)])), links = grupo('a:'), conversa = Object.entries(abertos(f)).sort(([a], [b]) => a < b ? -1 : 1);
  const toque = o.toque ? JSON.parse(o.toque) : null; return { ordem: +ordem || 0, links, conversa, votos: grupo('v:'), nomes: grupo('n:'), reps: Object.values(grupo('r:')), info: JSON.parse(o.info), gente: abertos(g), perto: abertos(v), musicas, excecoes: grupo('p:'), mix: o.mix ? JSON.parse(o.mix) : null, toque: toque && musicas.some(m => m.link === toque.musica) ? toque : null };
}
const ehDono = (s, eu) => !!eu.p && eu.p === s.info.dono, manda = (s, eu) => ehDono(s, eu) || !!eu.p && !!eu.adm, podeQue = (s, eu, id) => podeDe(s.info, s.excecoes[eu.p || id], manda(s, eu)); // manda: quem criou a sala ou o ADM do app, que pode tudo em qualquer sala. // a exceção vale para o cadastro, em qualquer aparelho; sem login, só para aquele aparelho
const dela = (f, eu, id) => f.p ? f.p === eu.p : f.quem === id; // quem escreveu a mensagem, em qualquer aparelho do mesmo login
// Os votos de quem ainda está na sala: um por pessoa, em qualquer aparelho do mesmo login
const votosDe = (s, ficha) => { const daSala = new Set(Object.entries(s.gente).map(([k, g]) => g.p || k)), c = `${ficha}\n`; return Object.fromEntries(Object.entries(s.votos).filter(([k]) => k.startsWith(c)).map(([k, v]) => [k.slice(c.length), v]).filter(([k]) => daSala.has(k))); };
// O que cada pessoa vê. Os números de cadastro ficam só no servidor
function vista(c, s, id) {
  const eu = s.gente[id]; if (!eu) throw new Nao('saiu', 403); const agora = Date.now(), primeiro = {}; for (const [k, g] of Object.entries(s.gente).sort(([a], [b]) => a < b ? -1 : 1)) if (g.p) primeiro[g.p] ??= k; // o mesmo login em dois aparelhos é uma pessoa só
  const gente = Object.entries(s.gente).map(([k, g]) => { const p = s.perto[k] || {}; return { id: k, pessoa: primeiro[g.p] || k, nome: g.nome, ap: g.ap, dono: ehDono(s, g), ...g.adm && { adm: true }, pode: podeQue(s, g, k), aqui: agora - (p.visto || 0) < VIVO, pronta: p.pronta || '', ...p.fone && { fone: true }, visto: p.visto || g.entrou }; }).filter(g => g.aqui || agora - g.visto < 864e5).sort((a, b) => b.aqui - a.aqui || a.nome.localeCompare(b.nome)).map(({ visto, ...g }) => g);
  const v = { codigo: c, nome: s.info.nome, regra: regraDe(s.info), juntas: s.info.juntas !== false, dono: ehDono(s, eu), manda: manda(s, eu), tema: TEMAS.includes(s.info.tema) ? s.info.tema : TEMAS[0], pode: podeQue(s, eu, id), eu: id, gente, reps: comLinks(s.reps, s.links, s.musicas).map(r => ({ ...r, musicas: r.musicas.map(m => m.versoes ? { ...m, ...contaVotos(m.versoes, votosDe(s, m.id)), meu: s.votos[`${m.id}\n${eu.p || id}`] || '' } : m) })), chat: s.conversa.slice(-60).map(([k, f]) => ({ id: k, nome: f.nome, texto: f.texto, t: f.t, minha: dela(f, eu, id) })), musicas: s.musicas.map(({ quando, mix, chave, dados, ...m }) => ({ ...m, ...chave && { privada: true } })), toque: s.toque, mix: s.info.juntas !== false && s.toque && s.mix?.musica === s.toque.musica ? s.mix : null }; return { ...v, marca: createHash('sha256').update(JSON.stringify(v)).digest('base64url').slice(0, 16) };
}
// ordem: o número da mudança. É por ele, e não pela hora de cada servidor, que o aparelho sabe qual resposta é a mais nova
const mostra = async (c, id, mais) => { const s = await le(c); return responde({ ...vista(c, s, id), ...mais, ordem: s.ordem, agora: Date.now() }); };

// Contra quem tenta adivinhar códigos: 20 erros em 15 minutos por endereço
async function freio(q) { const k = `ts:${resumo(deOnde(q).ip)}`, [, n] = await banco(['SET', k, 0, 'EX', 900, 'NX'], ['INCR', k]); if (n > 20) throw new Nao('muitas', 429); return () => banco(['DEL', k]); }
// Várias pessoas esperando a mesma sala neste servidor fazem uma pergunta só ao banco
const versoes = new Map();
function versao(c) { const v = versoes.get(c); if (v && Date.now() - v.t < 350) return v.p; if (versoes.size > 300) versoes.clear(); const p = banco(['GET', `sv:${c}`]).then(r => r[0]); versoes.set(c, { t: Date.now(), p }); p.catch(() => versoes.delete(c)); return p; }

/* Antes de estar em uma sala */
const fora = {
  async cria(q, x) {
    const { p } = await podeUsar(q); if (!p) return erro('entrar', 401); const nome = texto(x.nome, 40) || `Ensaio de ${p.nome}`.slice(0, 40), [l] = await banco(['HGETALL', `salas:${p.id}`]); if (Object.values(objeto(l)).filter(t => JSON.parse(t).minha).length >= 10) return erro('demais', 409);
    for (let vez = 0; vez < 5; vez++) { const c = codigoNovo(); if (!(await banco(['HSETNX', `sala:${c}`, 'info', JSON.stringify({ nome, dono: p.id, criada: Date.now() })]))[0]) continue; await banco(...noRegistro(q, p, [['sala', `Criou a sala ${nome}`]])); return entraNa(q, c, p, p.nome); }
    return erro('banco', 502);
  },
  async entra(q, x) {
    const u = await podeUsar(q), c = texto(x.codigo, 20).toUpperCase().replace(/[^A-Z0-9]/g, ''); if (!u.p && !u.livre) return erro('entrar', 401); const nome = u.p?.nome || texto(x.nome, 40); if (!nome) return erro('nome');
    const solta = await freio(q), [info, barrado] = CODIGO.test(c) ? await banco(['HGET', `sala:${c}`, 'info'], ['HEXISTS', `sala:${c}`, `x:${u.p?.id || '-'}`]) : []; if (!info) return erro('semsala', 404); if (barrado && u.p?.tipo !== 'adm') return erro('saiu', 403); await solta();
    return entraNa(q, c, u.p, nome, x.passe);
  },
  // As salas da pessoa e os chamados que ela recebeu
  async minhas(q) {
    const { p } = await podeUsar(q); if (!p) return responde({ salas: [], chamados: [] }); const [a, b] = (await banco(['HGETALL', `salas:${p.id}`], ['HGETALL', `chamado:${p.id}`])).map(objeto), cs = [...new Set([...Object.keys(a), ...Object.keys(b)])]; if (!cs.length) return responde({ salas: [], chamados: [] });
    const infos = await banco(...cs.map(c => ['HGET', `sala:${c}`, 'info'])), vivas = Object.fromEntries(cs.map((c, i) => [c, infos[i] && JSON.parse(infos[i])])), mortas = cs.filter(c => !vivas[c]); if (mortas.length) await banco(['HDEL', `salas:${p.id}`, ...mortas], ['HDEL', `chamado:${p.id}`, ...mortas]);
    return responde({ salas: Object.keys(a).filter(c => vivas[c]).map(c => ({ codigo: c, nome: vivas[c].nome, minha: vivas[c].dono === p.id })), chamados: Object.entries(b).filter(([c]) => vivas[c]).map(([c, t]) => ({ codigo: c, nome: vivas[c].nome, de: JSON.parse(t).de })) });
  },
  async recusa(q, x) { const { p } = await podeUsar(q); if (!p) return erro('entrar', 401); await banco(['HDEL', `chamado:${p.id}`, texto(x.codigo, 6)]); return responde({ ok: true }); },
};
async function entraNa(q, c, p, nome, velho) {
  const [l] = await banco(['HGETALL', `gente:${c}`]), gente = objeto(l), antes = typeof velho === 'string' && gente[idDe(velho)] && JSON.parse(gente[idDe(velho)]), passe = antes && (antes.p || '') === (p?.id || '') ? velho : randomBytes(18).toString('base64url'), id = idDe(passe);
  if (!gente[id] && Object.keys(gente).length >= CABEM) { // cheia: saem primeiro os que não aparecem há mais tempo
    const [v] = await banco(['HGETALL', `sp:${c}`]), perto = objeto(v), visto = k => perto[k] ? JSON.parse(perto[k]).visto : 0, velhos = Object.keys(gente).filter(k => Date.now() - visto(k) > 36e5).sort((a, b) => visto(a) - visto(b)); if (!velhos.length) return erro('cheia', 409); await banco(['HDEL', `gente:${c}`, velhos[0]], ['HDEL', `sp:${c}`, velhos[0]], ['HDEL', `av:${c}`, velhos[0]]);
  }
  const s0 = await le(c), agora = Date.now(); await grava(c, ['HSET', `gente:${c}`, id, JSON.stringify({ nome, p: p?.id || '', ...p?.tipo === 'adm' && { adm: true }, ap: deOnde(q).aparelho.split(',')[0], entrou: agora })], ['HSET', `sp:${c}`, id, JSON.stringify({ visto: agora, pronta: '' })],
    ...p ? [['HSET', `salas:${p.id}`, c, JSON.stringify({ minha: s0.info.dono === p.id })], ['HDEL', `chamado:${p.id}`, c]] : []); return mostra(c, id, { passe });
}

/* Dentro da sala. s: a sala como está; eu: a ficha de quem pede */
const poe = (c, f, v) => ['HSET', `sala:${c}`, f, JSON.stringify(v)], INTEIRA = { v: Object.fromEntries(['voz', 'bateria', 'baixo', 'guitarra', 'piano', 'outros'].map(id => [id, 100])) };
// A música abre para todos com as trilhas do jeito que estavam em quem colocou
const abreJunto = (c, m, eu) => [poe(c, 'toque', { ...abre(m, Date.now(), sorteio()), quem: eu.nome }), poe(c, 'mix', { ...m.mix || misturaDe(INTEIRA), n: sorteio(), quem: '', musica: m.link })];
const temFicha = (s, id) => !!id && s.reps.some(r => r.musicas.some(m => m.id === id));
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/, arquivosDe = (s, quais = () => true) => s.musicas.filter(m => m.chave && quais(m)).flatMap(m => [m.id, m.dados]);
const PRECISA = { toque: 'toca', trilhas: 'trilhas', abre: 'musicas', musica: 'poe', tira: 'musicas', portal: 'traz', repertorio: 'traz', nomeia: 'traz', fala: 'fala' }; // o que cada pedido exige. chama, o convite, é de todos
// Lê o portal para a sala. O acesso é o da própria pessoa ou, para quem foi liberado na sala, o de quem a criou ou do ADM que está nela. Se o ADM tirar o de quem criou, os liberados perdem junto
const temAcesso = p => !!p && !p.bloqueada && (p.tipo === 'adm' || p.tipo === 'usuario' && !!p.portal);
async function doPortal(q, c, s, eu, id, nomes = s.nomes) {
  const { p } = await podeUsar(q); if (!(p && p.id === eu.p && temAcesso(p))) {
    if (ehDono(s, eu)) return { falha: erro('semportal', 403) }; const k = `tp:${c}`, donos = [...new Set([s.info.dono, ...Object.values(s.gente).filter(g => g.adm && g.p).map(g => g.p)])], [, n, ...ds] = await banco(['SET', k, 0, 'EX', 600, 'NX'], ['INCR', k], ...donos.map(d => ['HGET', 'pessoas', d])); if (!ds.some(d => d && temAcesso(JSON.parse(d)))) return { falha: erro('donosemportal', 403) }; if (n > 40) return { falha: erro('muitas', 429) };
  }
  const { portal } = await leConfig() || {}; if (!portal) return { falha: erro('portaldesligado', 409) };
  try { return { r: await lePortal(portal, id, { assinaturas: true, nomes }) }; } catch (e) { console.warn(e); return { falha: e.fechado ? erro('portalfechado', 423) : erro('portalfora', 502) }; }
}
// Notificação para quem está fora da tela da sala. Quem está com ela na frente já vê o aviso no app, e quem mandou não recebe
async function notifica(c, s, eu, id, corpo, tipo) {
  try {
    const [l] = await banco(['HGETALL', `av:${c}`]), todos = Object.entries(objeto(l)).map(([k, t]) => [k, JSON.parse(t)]), meu = todos.find(([k]) => k === id)?.[1].endpoint, agora = Date.now(), vao = new Map();
    const naTela = k => { const p = s.perto[k]; return p && !p.fora && agora - (p.visto || 0) < VIVO; }, vendo = new Set(todos.filter(([k]) => naTela(k)).map(([, i]) => i.endpoint)); for (const [k, i] of todos) { const g = s.gente[k]; if (g && k !== id && !(eu.p && g.p === eu.p) && i.endpoint !== meu && !vendo.has(i.endpoint)) vao.set(i.endpoint, i); }
    if (!vao.size) return; const mortas = new Set((await avisa([...vao.values()], { titulo: s.info.nome, corpo: corpo.slice(0, 180), sala: c, tipo })).map(i => i.endpoint)), saem = todos.filter(([, i]) => mortas.has(i.endpoint)).map(([k]) => k); if (saem.length) await banco(['HDEL', `av:${c}`, ...saem]);
  } catch (e) { console.warn(e); }
}
// Na Vercel, a notificação sai depois da resposta, e quem escreveu não espera por ela. Fora de lá, espera
const depois = p => { const w = globalThis[Symbol.for('@vercel/request-context')]?.get?.()?.waitUntil; return w ? void w(p) : p; };
const dentro = {
  // Liga ou desliga a notificação deste aparelho nesta sala. Sem inscrição no pedido, só devolve a chave pública do app
  async avisos(q, x, c, s, eu, id) {
    if (x.inscricao === undefined) return responde({ chave: (await chaves()).publica }); if (x.inscricao === null) { await banco(['HDEL', `av:${c}`, id]); return responde({ ok: true }); }
    const i = inscricaoDe(x.inscricao); if (!i) return erro('pedido'); await banco(['HSET', `av:${c}`, id, JSON.stringify(i)], ['EXPIRE', `av:${c}`, SEG]); return responde({ ok: true });
  },
  // A pessoa saiu da tela: a partir daqui ela recebe por notificação
  async longe(q, x, c, s, eu, id) { await banco(['HSET', `sp:${c}`, id, JSON.stringify({ ...s.perto[id], fora: true })]); return responde({ ok: true }); },
  // O play, a pausa, o ponto da música, a velocidade, o tom e a repetição
  async toque(q, x, c, s, eu) {
    const m = s.musicas.find(m => m.link === s.toque?.musica); if (!m || x.musica !== m.link) return erro('mudou', 409); const t = aplica(s.toque, x, Date.now(), m.dura, sorteio()); if (!t) return erro('pedido'); await grava(c, poe(c, 'toque', { ...t, quem: eu.nome }));
  },
  // Isolar, ligar, desligar, volume e ganho, quando as trilhas são as mesmas para todos
  async trilhas(q, x, c, s, eu) {
    if (s.info.juntas === false || !s.toque || x.musica !== s.toque.musica) return erro('mudou', 409); const m = misturaDe(x.mix, s.mix?.musica === x.musica ? s.mix : null, sorteio(), eu.nome); if (!m) return erro('pedido'); await grava(c, poe(c, 'mix', { ...m, musica: x.musica }));
  },
  async abre(q, x, c, s, eu) { const m = s.musicas.find(m => m.link === x.link); if (!m) return erro('semmusica', 404); await grava(c, ...abreJunto(c, m, eu)); },
  // Uma música que já subiu, trancada. A chave fica só na sala e sai por aqui, em baixa, para quem está nela
  async musica(q, x, c, s, eu, id) {
    if (!/^[\w-]{12}$/.test(x.link || '')) return erro('pedido'); if (!x.chave) return erro('velha', 409); if (!/^[\w-]{43}$/.test(x.chave) || ![x.id, x.dados].every(i => UUID.test(i || ''))) return erro('pedido'); if (s.musicas.some(m => m.link === x.link || m.id === x.id)) return erro('pedido'); const ficha = texto(x.ficha, 80); if (ficha && !temFicha(s, ficha)) return erro('semficha', 404); const velho = ficha && s.links[ficha], troca = podeQue(s, eu, id).musicas; if (!troca && s.musicas.some(m => m.link === velho)) return erro('naomanda', 403); if (s.musicas.length >= MUSICAS) return erro('cheiademusica', 409); if ((await Promise.all([x.id, x.dados].map(i => fetch(daSala(i), { method: 'HEAD' })))).some(r => !r.ok)) return erro('semmusica', 404); const num = (v, a, b, d) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d;
    const m = { link: x.link, id: x.id, dados: x.dados, chave: x.chave, titulo: texto(x.titulo, 200) || 'Música', dura: num(x.dura, 1, 1000, 1), de: num(x.de, 0, 1000, 0), tom: Math.round(num(x.tom, -12, 12, 0)), vel: num(x.vel, .5, 1.5, 1), mix: misturaDe(x.mix), por: eu.nome, ...ficha && { ficha }, subiu: Date.now(), quando: Date.now() };
    const parada = !s.toque || posicao(s.toque, Date.now(), s.musicas.find(m => m.link === s.toque.musica).dura) === null || !s.toque.toca && !s.toque.pos; await grava(c, poe(c, `m:${m.link}`, m), ...ficha ? [poe(c, `a:${ficha}`, m.link)] : [], ...velho && velho !== m.link && velho !== s.toque?.musica ? [['HDEL', `sala:${c}`, `m:${velho}`]] : [], ...parada && (troca || !s.toque) ? abreJunto(c, m, eu) : []); // sem nada andando, ela já abre para todos. Quem só coloca não tira da tela a que está aberta
    if (velho && velho !== s.toque?.musica) await depois(apagaDaSala(arquivosDe(s, m => m.link === velho))); await depois(notifica(c, s, eu, id, `${eu.nome} colocou a música "${m.titulo}"`, 'musica'));
  },
  async tira(q, x, c, s) { if (!s.musicas.some(m => m.link === x.link)) return erro('semmusica', 404); await grava(c, ['HDEL', `sala:${c}`, `m:${x.link}`, ...Object.keys(s.links).filter(k => s.links[k] === x.link).map(k => `a:${k}`), ...s.toque?.musica === x.link ? ['toque'] : []]); await depois(apagaDaSala(arquivosDe(s, m => m.link === x.link))); },
  // Onde está a música e a chave dela. Só responde a quem está na sala; as de antes da Versão 53 ainda abrem pelo link antigo
  async baixa(q, x, c, s) { const m = s.musicas.find(m => m.link === x.link); return !m ? erro('semmusica', 404) : m.chave ? responde({ id: m.id, chave: m.chave, zip: daSala(m.id), dados: daSala(m.dados), subiu: m.subiu }) : responde({ antiga: true }); },
  // Os repertórios do portal, para escolher qual trazer
  async portal(q, x, c, s, eu) { const { falha, r } = await doPortal(q, c, s, eu, ''); return falha || responde({ repertorios: r.repertorios }); },
  // Traz um repertório do portal para a sala, ou lê de novo um que já está nela. As músicas já enviadas continuam ligadas às fichas
  async repertorio(q, x, c, s, eu, id) {
    const { falha, r: { repertorio: r } = {} } = await doPortal(q, c, s, eu, texto(x.id, 80) || '-'); if (falha) return falha; if (!r) return erro('semrepertorio', 404);
    if (!s.reps.some(y => y.id === r.id) && s.reps.length >= REPERTORIOS) return erro('cheiaderep', 409); const novas = fichasDe(r), fichas = Object.entries(novas).flatMap(([k, f]) => [k, JSON.stringify(f)]), em = Date.now(), velho = s.reps.find(y => y.id === r.id), [l] = velho ? await banco(['HGETALL', `fichas:${c}`]) : [], antes = objeto(l);
    await grava(c, poe(c, `r:${r.id}`, repertorioDe(r, eu.nome, em)), ...fichas.length ? [['HSET', `fichas:${c}`, ...fichas]] : []);
    versoes.delete(c); return mostra(c, id, { lido: { id: r.id, em, ...velho && { semNome: r.musicas.filter(m => m.falta && m.titulo === 'Música sem nome').length, mudaram: Object.keys(novas).filter(k => antes[k] !== JSON.stringify(novas[k])).map(k => novas[k].titulo), sairam: velho.musicas.filter(m => !novas[m.id]).map(m => m.titulo) } } }); // o que mudou no portal desde a última leitura
  },
  // O nome de uma música que o portal manda sem nome. Lê o portal de novo na hora: se houver lá uma música com este nome, ela vem com o tom, a letra e a cifra
  async nomeia(q, x, c, s, eu, id) {
    const f = texto(x.ficha, 80), nome = texto(x.nome, 90), r = s.reps.find(r => r.musicas.some(m => m.id === f && m.falta)); if (!r || !nome) return erro('semficha', 404);
    await grava(c, poe(c, `n:${f}`, nome)); const s2 = await le(c); let ultima; for (const y of s2.reps.filter(y => y.musicas.some(m => m.id === f))) { ultima = await dentro.repertorio(q, { id: y.id }, c, s2, eu, id); if (!ultima.ok) break; } return ultima;
  },
  // A letra e a cifra de uma música do repertório. Só lê
  async ficha(q, x, c, s) { const id = texto(x.id, 80); if (!temFicha(s, id)) return erro('semficha', 404); const [t] = await banco(['HGET', `fichas:${c}`, id]); return t ? responde({ ficha: { id, ...JSON.parse(t) } }) : erro('semficha', 404); },
  // A escolha da cifra: cada pessoa tem um voto por música, e pode mudar ou tirar (versao vazia). Um campo por voto: dois ao mesmo tempo não se apagam
  async vota(q, x, c, s, eu, id) { const f = texto(x.ficha, 80), m = s.reps.flatMap(r => r.musicas).find(m => m.id === f), k = `v:${f}\n${eu.p || id}`; if (!m?.versoes || x.versao && !m.versoes.some(v => v.id === x.versao)) return erro('semficha', 404); await grava(c, x.versao ? poe(c, k, x.versao) : ['HDEL', `sala:${c}`, k]); },
  // O chat da sala. Cada mensagem é uma ficha com a hora no nome, e só as últimas ficam
  async fala(q, x, c, s, eu, id) {
    const t = typeof x.texto === 'string' ? x.texto.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, 500) : '', agora = Date.now(); if (!t) return erro('pedido'); if (s.conversa.filter(([, f]) => dela(f, eu, id) && agora - f.t < 10000).length >= 8) return erro('calma', 429);
    const velhas = s.conversa.slice(0, Math.max(0, s.conversa.length + 1 - CONVERSA)).map(([k]) => k); await grava(c, ['HSET', `chat:${c}`, `${agora}-${sorteio()}`, JSON.stringify({ nome: eu.nome, p: eu.p, quem: id, t: agora, texto: t })], ...velhas.length ? [['HDEL', `chat:${c}`, ...velhas]] : []); await depois(notifica(c, s, eu, id, `${eu.nome}: ${t}`, 'fala'));
  },
  // Quem escreveu apaga a sua; quem manda na sala apaga qualquer uma
  async apaga(q, x, c, s, eu, id) { const m = s.conversa.find(([k]) => k === x.id); if (!m) return erro('pedido'); if (!dela(m[1], eu, id) && !manda(s, eu)) return erro('naomanda', 403); await grava(c, ['HDEL', `chat:${c}`, x.id]); },
  async chama(q, x, c, s, eu) {
    if (!eu.p) return erro('entrar', 401); const solta = await freio(q), login = texto(x.login, 40).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, '.'), [id] = await banco(['HGET', 'logins', login || '-']); if (!id) return erro('semlogin', 404); await solta();
    await banco(['HSET', `chamado:${id}`, c, JSON.stringify({ de: eu.nome })], ['EXPIRE', `chamado:${id}`, SEG], ['HDEL', `sala:${c}`, `x:${id}`]);
  },
};
const doDono = {
  // Tira o repertório. As músicas que já subiram continuam na sala, soltas
  async tiraRep(q, x, c, s) { const r = s.reps.find(r => r.id === x.id); if (!r) return erro('pedido'); const sobram = new Set(s.reps.filter(y => y !== r).flatMap(y => y.musicas.map(m => m.id))), saem = r.musicas.map(m => m.id).filter(k => !sobram.has(k)); await grava(c, ['HDEL', `sala:${c}`, `r:${r.id}`, ...saem.map(k => `a:${k}`), ...Object.keys(s.votos).filter(k => saem.some(f => k.startsWith(`${f}\n`))).map(k => `v:${k}`)], ...saem.length ? [['HDEL', `fichas:${c}`, ...saem]] : []); },
  // O que todos podem. Mudar aqui vale para todos mesmo: a escolha feita pessoa por pessoa, naquele item, sai
  async regra(q, x, c, s) {
    if (!PODERES.includes(x.qual) || typeof x.sim !== 'boolean') return erro('pedido'); const { todos, ...info } = s.info, limpas = Object.entries(s.excecoes).map(([k, e]) => [k, inteira(e)]).map(([k, { [x.qual]: _, ...e }]) => poe(c, `p:${k}`, e)); await grava(c, poe(c, 'info', { ...info, regra: { ...regraDe(s.info), [x.qual]: x.sim } }), ...limpas);
  },
  async pessoa(q, x, c, s) { const g = Object.hasOwn(s.gente, x.quem || '') && s.gente[x.quem]; if (!g || manda(s, g) || !PODERES.includes(x.qual) || typeof x.sim !== 'boolean') return erro('pedido'); const k = g.p || x.quem; await grava(c, poe(c, `p:${k}`, { ...x.qual === 'musicas' && { poe: podeQue(s, g, x.quem).poe }, ...inteira(s.excecoes[k]), [x.qual]: x.sim })); },
  async juntas(q, x, c, s) { if (typeof x.sim !== 'boolean') return erro('pedido'); await grava(c, poe(c, 'info', { ...s.info, juntas: x.sim })); },
  async renomeia(q, x, c, s) { const nome = texto(x.nome, 40); if (!nome) return erro('nomesala'); await grava(c, poe(c, 'info', { ...s.info, nome })); },
  async tema(q, x, c, s) { if (!TEMAS.includes(x.tema)) return erro('pedido'); await grava(c, poe(c, 'info', { ...s.info, tema: x.tema })); },
  // Ninguém tira o ADM nem quem criou
  async tiraGente(q, x, c, s, eu, id) { const g = s.gente[x.quem]; if (!g || x.quem === id || g.p !== eu.p && manda(s, g)) return erro('pedido'); const ids = g.p && g.p !== s.info.dono ? Object.keys(s.gente).filter(k => s.gente[k].p === g.p) : [x.quem]; await grava(c, ['HDEL', `gente:${c}`, ...ids], ['HDEL', `sp:${c}`, ...ids], ['HDEL', `av:${c}`, ...ids], ...g.p && g.p !== s.info.dono ? [poe(c, `x:${g.p}`, 1), ['HDEL', `salas:${g.p}`, c]] : []); },
  async fecha(q, x, c, s, eu) { await banco(...CAIXAS.map(k => ['DEL', `${k}:${c}`]), ['HDEL', `salas:${s.info.dono}`, c]); await depois(apagaDaSala(arquivosDe(s))); return responde({ ok: true }); },
};
// Fica esperando uma mudança por até 8 segundos e responde na hora em que ela acontece. calmo: a sala está parada há um tempo, e a pergunta ao banco é mais espaçada
async function ouve(x, c, id) {
  const ate = Date.now() + ESPERA, [ficha, cru] = await banco(['HGET', `gente:${c}`, id], ['HGET', `sp:${c}`, id]); if (!ficha) { await le(c); return erro('saiu', 403); } const p = cru ? JSON.parse(cru) : {}, pronta = texto(x.pronta, 12), fone = x.fone === true, agora = Date.now(), mudou = agora - (p.visto || 0) > VIVO || (p.pronta || '') !== pronta || !!p.fone !== fone;
  const visto = ['HSET', `sp:${c}`, id, JSON.stringify({ visto: agora, pronta, ...fone && { fone }, ...x.fora === true && { fora: true } })]; if (mudou) await grava(c, visto); else await banco(visto);
  for (let v = null, fim = false; ;) {
    const n = await versao(c); if (n === null) return erro('fechou', 404);
    if (n !== v || fim) { v = n; const s = await le(c), o = vista(c, s, id); if (o.marca !== x.marca) return responde({ ...o, ordem: s.ordem, agora: Date.now() }); }
    if (fim) return responde({ igual: true }); await dorme(x.calmo ? 1200 : 400); fim = Date.now() >= ate;
  }
}

export async function POST(q) {
  const origem = q.headers.get('origin'); if (!origem || new URL(origem).host !== q.headers.get('host')) return erro('origem', 403);
  let x; try { const t = await q.text(); if (t.length > 4000) return erro('grande', 413); x = JSON.parse(t); } catch { return erro('pedido'); } const a = x?.acao, tem = o => typeof a === 'string' && Object.hasOwn(o, a);
  if (a === 'hora') return responde({ agora: Date.now() }); if (!ligado()) return erro('desligado', 503); // hora: para cada aparelho acertar o relógio com o daqui
  try {
    if (tem(fora)) return await fora[a](q, x); if (!CODIGO.test(x?.codigo || '') || typeof x.passe !== 'string') return erro('pedido'); const c = x.codigo, id = idDe(x.passe); if (a === 'ouve') return await ouve(x, c, id);
    if (a === 'sai') { const [f] = await banco(['HGET', `gente:${c}`, id]), p = f && JSON.parse(f).p; if (f) await grava(c, ['HDEL', `gente:${c}`, id], ['HDEL', `sp:${c}`, id], ['HDEL', `av:${c}`, id]); if (p) { const [i] = await banco(['HGET', `sala:${c}`, 'info']); if (!i || JSON.parse(i).dono !== p) await banco(['HDEL', `salas:${p}`, c]); } return responde({ ok: true }); }
    if (!tem(dentro) && !tem(doDono)) return erro('pedido'); const s = await le(c), eu = s.gente[id]; if (!eu) return erro('saiu', 403);
    if (eu.adm && !ehDono(s, eu)) { const { p } = await podeUsar(q); if (p?.id !== eu.p || p.tipo !== 'adm') eu.adm = false; } // a ficha diz que é o ADM; aqui se confere no cadastro, a cada pedido
    if (tem(doDono) && !manda(s, eu) || PRECISA[a] && !podeQue(s, eu, id)[PRECISA[a]]) return erro('naomanda', 403); if (a === 'musica' && !loja()) return erro('semlink', 503);
    const r = await (tem(dentro) ? dentro : doDono)[a](q, x, c, s, eu, id); versoes.delete(c); return r || await mostra(c, id);
  } catch (e) { if (e instanceof Nao) return erro(e.message, e.status); console.error(e); return erro('banco', 502); }
}
