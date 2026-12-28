// A entrada e a área de ADM. Tudo passa por POST { acao, ... }. Precisa do banco Neon ligado na Vercel e da variável ADM_CHAVE, que só o dono conhece.
// Sem o banco, ou enquanto nenhum ADM foi criado, o app funciona aberto, como antes.
import { randomBytes, randomUUID } from 'node:crypto';
import { ABERTURAS, aberturaDe, DIA, GUARDA, SEG, ligado, banco, objeto, lePessoa, gravaPessoa, leConfig, resumo, embaralha, confere, mesmaChave, senhaNova, limpaSenha, biscoito, aparelhoDe, deOnde, prazo, foraDoRestrito, quem, noRegistro, diaDe, leDemo } from './_acesso.js';
import { loja, naLoja, ficaAte } from './_blob.js';
import { enderecoPortal, lePortal } from './_portal.js';
import { larga as largaDrive } from './drive.js';
const responde = (x, status = 200, cookies = []) => { const h = new Headers({ 'content-type': 'application/json', 'cache-control': 'no-store' }); for (const c of cookies) h.append('set-cookie', c); return new Response(JSON.stringify(x), { status, headers: h }); };
const erro = (e, status = 400, mais = {}) => responde({ erro: e, ...mais }, status);
const texto = (s, n = 60) => typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n) : '';
const loginDe = s => texto(s, 40).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, '.').replace(/[^a-z0-9._@-]/g, '');
const inteiro = (v, a, b, padrao) => Number.isFinite(+v) && v !== '' && v !== null ? Math.min(b, Math.max(a, Math.round(+v))) : padrao;
const boa = s => typeof s === 'string' && s.length >= 8 && s.length <= 100;
const FEZ = new Set(['abriu', 'separou', 'comecou', 'ouviu', 'baixou', 'salvou', 'letra', 'autoral', 'instalou', 'estudou']);
const DEMO = 30; // dias da música de demonstração
const eu = (p, ate) => ({ nome: p.nome, login: p.login || '', tipo: p.tipo, ate: ate || 0, trocar: !!p.trocar, portal: p.tipo === 'adm' || (p.tipo === 'usuario' && !!p.portal) });

// Freio contra quem tenta adivinhar: 12 erros em 15 minutos por endereço e 40 por login
async function freio(q, login) {
  const ks = [`t:${resumo(deOnde(q).ip)}`, ...login ? [`tl:${resumo(login)}`] : []], r = await banco(...ks.flatMap(k => [['SET', k, 0, 'EX', 900, 'NX'], ['INCR', k]]));
  return { cheio: r[1] > 12 || (login && r[3] > 40), solta: () => banco(...ks.map(k => ['DEL', k])) };
}
async function abreSessao(q, p, nome, casa) {
  const [banido] = await banco(['HEXISTS', 'banidos', aparelhoDe(q) || '-']), barrada = p.tipo === 'adm' ? '' : banido ? 'bloqueada' : foraDoRestrito(await leConfig(), p) ? 'restrito' : '';
  if (barrada) { await banco(...noRegistro(q, p, [['recusado', barrada === 'restrito' ? 'O app está restrito a clientes' : 'Aparelho banido']])); return erro(barrada, 403); }
  const agora = Date.now(), a = aparelhoDe(q) || randomBytes(16).toString('base64url'), o = deOnde(q), k = `a:${p.id}`;
  const l = objeto((await banco(['HGETALL', k]))[0]), antes = l[a] && JSON.parse(l[a]), outros = Object.entries(l).filter(([x]) => x !== a).map(([, x]) => JSON.parse(x));
  if (!antes && p.max && outros.length >= p.max) { await banco(...noRegistro(q, p, [['recusado', `Aparelho a mais${nome ? `, com o nome ${nome}` : ''}. O limite é ${p.max}`]]), ['HSET', 'uso', `${p.id}:suspeita`, `Tentou entrar em um aparelho a mais: ${[o.aparelho, o.cidade].filter(Boolean).join(', ')}`]); return erro('aparelhos', 403, { max: p.max }); }
  if (p.dias && !p.ate) await banco(['HSETNX', 'uso', `${p.id}:inicio`, agora]); // o prazo do visitante conta da primeira entrada
  const [inicio] = await banco(['HGET', 'uso', `${p.id}:inicio`]), ate = prazo(p, inicio); if (ate && ate < agora) { await banco(...noRegistro(q, p, [['recusado', 'Prazo vencido']])); return erro('venceu', 403); }
  const minusculo = s => (s || '').toLowerCase(), outroNome = nome && outros.find(x => x.nome && minusculo(x.nome) !== minusculo(nome)), outraCidade = o.cidade && outros.find(x => x.cidade && x.cidade !== o.cidade);
  const suspeita = antes || p.tipo === 'adm' ? '' : outroNome ? `Entrou como ${nome} e antes como ${outroNome.nome}` : outraCidade ? `Dois aparelhos em cidades diferentes: ${outraCidade.cidade} e ${o.cidade}` : '';
  const s = randomBytes(32).toString('base64url'), vive = ate ? Math.ceil((ate - agora) / 1000) + 30 * 86400 : SEG; // passa do prazo para o app saber dizer que venceu
  await banco(['SET', `s:${resumo(s)}`, JSON.stringify({ p: p.id, a, v: p.v, t: agora }), 'EX', vive], ['HSET', k, a, JSON.stringify({ nome: nome || antes?.nome || '', aparelho: o.aparelho, casa: !!casa, ip: o.ip, cidade: o.cidade, desde: antes?.desde || agora, ultimo: agora })], ['EXPIRE', k, SEG],
    ['HSET', 'uso', `${p.id}:ultimo`, agora, `${p.id}:cidade`, o.cidade, ...suspeita ? [`${p.id}:suspeita`, suspeita] : []], ['HINCRBY', 'uso', `${p.id}:acessos`, 1], ...noRegistro(q, p, [['entrou', [nome && nome !== p.nome ? `Como ${nome}` : '', antes ? '' : 'Aparelho novo', suspeita].filter(Boolean).join('. ')]]));
  return responde({ ok: true, pessoa: eu(p, ate) }, 200, [biscoito('ensaio_sessao', s, vive), biscoito('ensaio_aparelho', a, 34560000)]);
}

/* A porta */
const porta = {
  async estado(q) {
    if (!ligado()) return responde({ ligado: false, exige: false, link: true });
    const c = await leConfig(); if (!c) return responde({ ligado: true, adm: false, exige: false, link: true, chave: (process.env.ADM_CHAVE || '').length >= 8 });
    const x = await quem(q), ok = x.p && !x.motivo; let cookies = [];
    if (ok && !x.ate && Date.now() - x.desde > DIA) { const k = `s:${resumo(x.sessao)}`; await banco(['SET', k, JSON.stringify({ p: x.p.id, a: x.aparelho, v: x.p.v, t: Date.now() }), 'EX', SEG], ['EXPIRE', `a:${x.p.id}`, SEG]); cookies = [biscoito('ensaio_sessao', x.sessao, SEG)]; } // quem usa sempre não precisa entrar de novo
    const demo = ok || (!c.exige && x.motivo !== 'bloqueada') ? await leDemo().catch(e => { console.error(e); }) : null; // null: não há; ausente: não deu para saber
    return responde({ ligado: true, adm: true, demo, abertura: aberturaDe(c), exige: c.exige || x.motivo === 'bloqueada', link: c.link !== false, motivo: x.motivo, pessoa: ok ? eu(x.p, x.ate) : null }, 200, cookies);
  },
  async entra(q, x) {
    const login = loginDe(x.login), senha = String(x.senha || '').slice(0, 100), f = await freio(q, login); if (f.cheio) return erro('muitas', 429);
    const [id] = await banco(['HGET', 'logins', login || '-']), p = id ? await lePessoa(id) : null, certa = await confere(p?.trocar ? limpaSenha(senha) : senha, p);
    if (!certa) { if (p) await banco(...noRegistro(q, p, [['recusado', 'Senha errada']])); return erro('senha', 401); }
    if (p.bloqueada) { await banco(...noRegistro(q, p, [['recusado', 'Pessoa banida']])); return erro('bloqueada', 403); }
    await f.solta(); return abreSessao(q, p, '', x.casa);
  },
  async visita(q, x) {
    const nome = texto(x.nome, 40), senha = limpaSenha(x.senha || '').slice(0, 20); if (!nome) return erro('nome'); const f = await freio(q); if (f.cheio) return erro('muitas', 429);
    const [id] = await banco(['HGET', 'visitas', resumo(senha)]), p = id ? await lePessoa(id) : null; if (!p) return erro('senha', 401);
    if (p.bloqueada) { await banco(...noRegistro(q, p, [['recusado', `Acesso banido, com o nome ${nome}`]])); return erro('bloqueada', 403); }
    await f.solta(); return abreSessao(q, p, nome, x.casa);
  },
  // O primeiro ADM, ou a volta de quem esqueceu a senha. Só com a ADM_CHAVE, que fica nas variáveis da Vercel
  async chave(q, x) {
    const certa = process.env.ADM_CHAVE || ''; if (certa.length < 8) return erro('semchave', 503); const f = await freio(q); if (f.cheio) return erro('muitas', 429);
    if (!mesmaChave(String(x.chave || ''), certa)) return erro('chave', 401); const login = loginDe(x.login), nome = texto(x.nome, 40); if (login.length < 3 || !nome) return erro('login'); if (!boa(x.senha)) return erro('curta');
    const [id] = await banco(['HGET', 'logins', login]), velho = id ? await lePessoa(id) : null; if (velho && velho.tipo !== 'adm') return erro('existe', 409);
    const p = { ...velho || { id: randomUUID(), criado: Date.now(), tipo: 'adm', login, max: 0 }, nome, ...await embaralha(x.senha), trocar: false, bloqueada: false, v: (velho?.v || 0) + 1 };
    if (!velho && !(await banco(['HSETNX', 'logins', login, p.id]))[0]) return erro('existe', 409);
    await gravaPessoa(p); await banco(['SET', 'config', JSON.stringify({ exige: true, link: true }), 'NX'], ...noRegistro(q, p, [['adm', velho ? 'Trocou a senha com a chave do ADM' : 'Criou o acesso de ADM']])); await f.solta(); return abreSessao(q, p, '', x.casa);
  },
};
/* Para quem já entrou */
const dentro = {
  async sai(q, x, { p, sessao }) { await banco(['DEL', `s:${resumo(sessao)}`], ...noRegistro(q, p, [['saiu', '']])); return responde({ ok: true }, 200, [biscoito('ensaio_sessao', '', 0)]); },
  async senha(q, x, { p }) {
    if (p.tipo === 'visitante') return erro('pedido'); if (!boa(x.nova)) return erro('curta'); const f = await freio(q, p.login); if (f.cheio) return erro('muitas', 429);
    if (!p.trocar && !await confere(String(x.atual || ''), p)) return erro('senha', 401); if (await confere(p.trocar ? limpaSenha(x.nova) : x.nova, p)) return erro('igual');
    const primeira = !!p.trocar, novo = { ...p, ...await embaralha(x.nova), trocar: false, v: p.v + 1 }; await gravaPessoa(novo); await f.solta(); // muda o v: os outros aparelhos precisam entrar de novo
    await banco(...noRegistro(q, p, [['senha', primeira ? 'Criou a própria senha' : 'Trocou a própria senha']])); return abreSessao(q, novo, '', x.casa);
  },
  // Os repertórios do portal do ministério: a lista, ou um inteiro quando vem o id. Só o ADM e quem ele liberou. quieto: a atualização sozinha, que não entra no Registro
  async portal(q, x, { p }) {
    if (!eu(p).portal) return erro('semportal', 403); const { portal } = await leConfig() || {}; if (!portal) return erro('portaldesligado', 409);
    let r; try { r = await lePortal(portal, texto(x.id, 80)); } catch (e) { console.warn(e); return e.fechado ? erro('portalfechado', 423) : erro('portalfora', 502); }
    if (r.repertorio === null) return erro('semrepertorio', 404); if (r.repertorio && x.quieto !== true) await banco(...noRegistro(q, p, [['trouxe', r.repertorio.nome]])); return responde(r);
  },
  // O que a pessoa fez e o que está fazendo agora. Vem do app a cada poucos minutos
  async fez(q, x, { p, aparelho, dados, ate }) {
    const agora = Date.now(), o = deOnde(q), linhas = (Array.isArray(x.lista) ? x.lista : []).slice(0, 20).filter(l => Array.isArray(l) && FEZ.has(l[0])).map(([a, t]) => [a, texto(t, 160)]); let cabe = true;
    if (linhas.length) { const [, n] = await banco(['SET', `f:${p.id}`, 0, 'EX', 3600, 'NX'], ['INCRBY', `f:${p.id}`, linhas.length]); cabe = n <= 300; }
    const separou = linhas.filter(l => l[0] === 'separou').length;
    await banco(['HSET', 'uso', `${p.id}:ultimo`, agora, `${p.id}:faz`, texto(x.faz, 120), `${p.id}:cidade`, o.cidade], ['HSET', `a:${p.id}`, aparelho, JSON.stringify({ ...dados, ip: o.ip, cidade: o.cidade, aparelho: o.aparelho, casa: !!x.casa || dados.casa, ultimo: agora })],
      ...cabe && separou ? [['HINCRBY', 'uso', `${p.id}:separou`, separou]] : [], ...cabe && linhas.length ? noRegistro(q, p, linhas) : []);
    return responde({ ok: true, pessoa: eu(p, ate) });
  },
};
/* Só para o ADM */
const semSegredo = ({ hash, sal, v, codigo, ...p }) => p;
const adm = {
  async painel() {
    const [ps, us, c, bs, d] = await banco(['HGETALL', 'pessoas'], ['HGETALL', 'uso'], ['GET', 'config'], ['HGETALL', 'banidos'], ['GET', 'demo']), uso = objeto(us), velhas = [], agora = Date.now();
    const pessoas = Object.values(objeto(ps)).map(t => { const p = JSON.parse(t), u = n => uso[`${p.id}:${n}`]; if (+u('ultimo') < agora - GUARDA * DIA && u('cidade')) velhas.push(`${p.id}:cidade`, `${p.id}:suspeita`, `${p.id}:faz`);
      return { ...semSegredo(p), inicio: +u('inicio') || 0, ate: prazo(p, u('inicio')), ultimo: +u('ultimo') || 0, cidade: u('cidade') || '', acessos: +u('acessos') || 0, separou: +u('separou') || 0, faz: u('faz') || '', suspeita: u('suspeita') || '' }; });
    if (velhas.length) await banco(['HDEL', 'uso', ...velhas]);
    return responde({ agora, demo: d ? JSON.parse(d) : null, config: JSON.parse(c), pessoas, banidos: Object.entries(objeto(bs)).map(([id, t]) => ({ id, ...JSON.parse(t) })) });
  },
  async registro(q, x) {
    const n = inteiro(x.dias, 1, GUARDA, 7), pula = inteiro(x.pula, 0, GUARDA, 0), dias = Array.from({ length: n }, (_, i) => diaDe(Date.now() - (i + pula) * DIA));
    return responde({ linhas: (await banco(...dias.map(d => ['LE', d, 1500]))).flat().map(t => JSON.parse(t)) });
  },
  async pessoa(q, x) { const [l] = await banco(['HGETALL', `a:${x.id}`]), todos = Object.entries(objeto(l)).map(([id, t]) => ({ id, ...JSON.parse(t) })), velho = a => a.ultimo < Date.now() - GUARDA * DIA, fora = todos.filter(velho).map(a => a.id); if (fora.length) await banco(['HDEL', `a:${x.id}`, ...fora]);
    return responde({ aparelhos: todos.filter(a => !velho(a)).sort((a, b) => b.ultimo - a.ultimo) }); },
  async cria(q, x, { p: chefe }) {
    const tipo = ['visitante', 'adm'].includes(x.tipo) ? x.tipo : 'usuario', nome = texto(x.nome, 40); if (!nome) return erro('nome');
    const senha = senhaNova(), p = { id: randomUUID(), tipo, nome, criado: Date.now(), v: 1, max: inteiro(x.max, 0, 99, tipo === 'visitante' ? 2 : 3), obs: texto(x.obs, 200) };
    if (tipo === 'visitante') { p.dias = inteiro(x.dias, 1, 365, 3); p.codigo = resumo(limpaSenha(senha)); await gravaPessoa(p); await banco(['HSET', 'visitas', p.codigo, p.id]); }
    else { p.login = loginDe(x.login || nome); if (p.login.length < 3) return erro('login'); Object.assign(p, await embaralha(limpaSenha(senha)), { trocar: true, cliente: !!x.cliente && tipo === 'usuario' }); if (!(await banco(['HSETNX', 'logins', p.login, p.id]))[0]) return erro('existe', 409); await gravaPessoa(p); }
    await banco(...noRegistro(q, chefe, [['adm', `Criou o acesso de ${nome}`]])); return responde({ pessoa: semSegredo(p), senha });
  },
  async muda(q, x, { p: chefe }) {
    const p = await lePessoa(x.id); if (!p) return erro('sumiu', 404); const fez = [], meu = p.id === chefe.id;
    if (typeof x.nome === 'string' && texto(x.nome, 40) && texto(x.nome, 40) !== p.nome) { fez.push(`Mudou o nome de ${p.nome} para ${texto(x.nome, 40)}`); p.nome = texto(x.nome, 40); }
    if (typeof x.obs === 'string') p.obs = texto(x.obs, 200);
    if (typeof x.bloqueada === 'boolean') { if (meu) return erro('voce'); p.bloqueada = x.bloqueada; if (x.bloqueada) p.v++; fez.push(`${x.bloqueada ? 'Baniu' : 'Tirou o banimento de'} ${p.nome}`);
      if (x.bloqueada) { const [l] = await banco(['HGETALL', `a:${p.id}`]), meu = aparelhoDe(q), t = Object.entries(objeto(l)).filter(([a]) => a !== meu).flatMap(([a, d]) => [a, JSON.stringify({ p: p.id, nome: p.nome, aparelho: JSON.parse(d).aparelho, t: Date.now() })]); if (t.length) await banco(['HSET', 'banidos', ...t]); } // os aparelhos vão juntos, para a pessoa não voltar com outra senha
      else { const [l] = await banco(['HGETALL', 'banidos']), t = Object.entries(objeto(l)).filter(([, d]) => JSON.parse(d).p === p.id).map(([a]) => a); if (t.length) await banco(['HDEL', 'banidos', ...t]); } }
    if (typeof x.cliente === 'boolean' && p.tipo === 'usuario') { p.cliente = x.cliente; fez.push(`${x.cliente ? 'Marcou' : 'Desmarcou'} ${p.nome} como cliente`); }
    if (typeof x.portal === 'boolean' && p.tipo === 'usuario') { p.portal = x.portal; fez.push(`${x.portal ? 'Liberou' : 'Tirou'} o repertório do portal para ${p.nome}`); }
    if (x.max !== undefined) { p.max = inteiro(x.max, 0, 99, p.max); fez.push(`Limite de aparelhos de ${p.nome}: ${p.max || 'sem limite'}`); }
    if (x.mais) { const n = inteiro(x.mais, 1, 365, 3), [i] = await banco(['HGET', 'uso', `${p.id}:inicio`]); if (p.tipo === 'visitante' && !i) p.dias += n; else p.ate = Math.max(Date.now(), prazo(p, i)) + n * DIA; fez.push(`Deu mais ${n} ${n === 1 ? 'dia' : 'dias'} para ${p.nome}`); }
    if (x.semPrazo && p.tipo !== 'visitante') { p.ate = 0; fez.push(`Tirou o prazo de ${p.nome}`); }
    if (x.vista) await banco(['HDEL', 'uso', `${p.id}:suspeita`]);
    await gravaPessoa(p); if (fez.length) await banco(...noRegistro(q, chefe, fez.map(t => ['adm', t]))); return responde({ pessoa: semSegredo(p) });
  },
  async redefine(q, x, { p: chefe }) {
    const p = await lePessoa(x.id); if (!p) return erro('sumiu', 404); if (p.id === chefe.id) return erro('voce'); const senha = senhaNova(); p.v++;
    if (p.tipo === 'visitante') { const velho = p.codigo; p.codigo = resumo(limpaSenha(senha)); await gravaPessoa(p); await banco(['HSET', 'visitas', p.codigo, p.id], ['HDEL', 'visitas', velho]); } else { Object.assign(p, await embaralha(limpaSenha(senha)), { trocar: true }); await gravaPessoa(p); }
    await banco(['DEL', `a:${p.id}`], ['HDEL', 'uso', `${p.id}:suspeita`], ...noRegistro(q, chefe, [['adm', `Gerou senha nova para ${p.nome}`]])); return responde({ pessoa: semSegredo(p), senha });
  },
  async desliga(q, x, { p: chefe }) { const p = await lePessoa(x.id); if (!p) return erro('sumiu', 404); await banco(x.aparelho ? ['HDEL', `a:${p.id}`, x.aparelho] : ['DEL', `a:${p.id}`], ...noRegistro(q, chefe, [['adm', `Desconectou ${x.aparelho ? 'um aparelho' : 'todos os aparelhos'} de ${p.nome}`]])); return responde({ ok: true }); },
  async apaga(q, x, { p: chefe }) {
    const p = await lePessoa(x.id); if (!p) return erro('sumiu', 404); if (p.id === chefe.id) return erro('voce');
    await largaDrive(p.id).catch(e => console.warn(e));
    await banco(['HDEL', 'pessoas', p.id], ['DEL', `a:${p.id}`], ['HDEL', 'uso', ...['inicio', 'ultimo', 'cidade', 'acessos', 'separou', 'faz', 'suspeita'].map(n => `${p.id}:${n}`)], p.login ? ['HDEL', 'logins', p.login] : ['HDEL', 'visitas', p.codigo], ...noRegistro(q, chefe, [['adm', `Apagou o acesso de ${p.nome}`]])); return responde({ ok: true });
  },
  async perdoa(q, x, { p: chefe }) { await banco(['HDEL', 'banidos', texto(x.aparelho)], ...noRegistro(q, chefe, [['adm', 'Liberou um aparelho banido']])); return responde({ ok: true }); },
  // A música de demonstração: { codigo } põe a de um link recém-criado, { renova } dá mais 30 dias, e sem nada tira. A que sai volta ao prazo normal de um link
  async demo(q, x, { p: chefe }) {
    if (!loja()) return erro('semblob', 503); const [t] = await banco(['GET', 'demo']), velha = t ? JSON.parse(t) : null, codigo = x.renova ? velha?.codigo : x.codigo; let nova = null;
    if (x.renova || x.codigo) {
      if (typeof codigo !== 'string' || !/^[\w-]{12}$/.test(codigo)) return erro('semdemo', 404); const r = await fetch(naLoja(`e/${codigo}.json`)); if (r.status === 404) return erro('semdemo', 404); if (!r.ok) throw new Error(`Blob ${r.status}`);
      const m = await r.json(), ate = Date.now() + DEMO * DIA; try { await ficaAte(`m/${m.id}.zip`, ate); await ficaAte(`e/${codigo}.json`, ate); } catch (e) { if (e.status === 404 || e.status === 410) return erro('semdemo', 404); throw e; }
      nova = { codigo, id: m.id, titulo: texto(m.titulo, 200), ate };
    }
    await banco(nova ? ['SET', 'demo', JSON.stringify(nova)] : ['DEL', 'demo'], ...noRegistro(q, chefe, [['adm', nova ? `${x.renova ? 'Renovou' : 'Escolheu'} a música de demonstração: ${nova.titulo}` : 'Tirou a música de demonstração']]));
    if (velha && velha.id !== nova?.id) await Promise.all([`m/${velha.id}.zip`, `e/${velha.codigo}.json`].map(c => ficaAte(c, Date.now() + DIA, 7).catch(e => console.warn(e)))); return responde({ demo: nova });
  },
  // O endereço do portal. Vazio desliga. Só guarda se os repertórios abrirem de verdade
  async ligaPortal(q, x, { p: chefe }) {
    const c = { ...await leConfig() }, cru = texto(x.endereco, 200), portal = cru ? enderecoPortal(cru) : ''; if (cru && !portal) return erro('portalendereco');
    let quantos = 0; if (portal) try { quantos = (await lePortal(portal)).repertorios.length; } catch (e) { console.warn(e); return e.fechado ? erro('portalfechado', 423) : erro('portalfora', 502); }
    c.portal = portal; await banco(['SET', 'config', JSON.stringify(c)], ...noRegistro(q, chefe, [['adm', portal ? 'Ligou o portal do ministério' : 'Desligou o portal do ministério']])); return responde({ config: c, quantos });
  },
  async abertura(q, x, { p: chefe }) {
    if (x.qual !== undefined && !ABERTURAS.includes(x.qual) || x.som !== undefined && typeof x.som !== 'boolean') return erro('pedido'); const c = { ...await leConfig() }; if (x.qual) c.abertura = x.qual; if (x.som !== undefined) c.somAbertura = x.som;
    await banco(['SET', 'config', JSON.stringify(c)], ...noRegistro(q, chefe, [['adm', `Abertura do app: ${aberturaDe(c).qual}, ${c.somAbertura === false ? 'sem som' : 'com som'}`]])); return responde({ config: c });
  },
  async ajusta(q, x, { p: chefe }) { const c = { ...await leConfig() }; for (const k of ['exige', 'link', 'restrito']) if (typeof x[k] === 'boolean') c[k] = x[k]; if (x.restrito) c.exige = true; if (x.exige === false) c.restrito = false; /* um depende do outro */ await banco(['SET', 'config', JSON.stringify(c)], ...noRegistro(q, chefe, [['adm', `Ajustes: senha para entrar ${c.exige ? 'ligada' : 'desligada'}, link sem senha ${c.link ? 'ligado' : 'desligado'}, só clientes ${c.restrito ? 'ligado' : 'desligado'}`]])); return responde({ config: c }); },
};

export async function POST(q) {
  const origem = q.headers.get('origin'); if (!origem || new URL(origem).host !== q.headers.get('host')) return erro('origem', 403);
  let x; try { const t = await q.text(); if (t.length > 2e4) return erro('grande', 413); x = JSON.parse(t); } catch { return erro('pedido'); }
  const a = x?.acao, tem = o => typeof a === 'string' && Object.hasOwn(o, a);
  try {
    if (a === 'estado') return await porta.estado(q); if (!ligado()) return erro('desligado', 503);
    if (tem(porta)) return await porta[a](q, x); if (!tem(dentro) && !tem(adm)) return erro('pedido');
    const e = await quem(q); if (e.motivo) return erro(e.motivo, 401); if (e.p.trocar && a !== 'senha' && a !== 'sai') return erro('trocar', 403);
    if (tem(dentro)) return await dentro[a](q, x, e); if (e.p.tipo !== 'adm') return erro('soadm', 403); return await adm[a](q, x, e);
  } catch (e) { console.error(e); return erro('banco', 502); }
}
