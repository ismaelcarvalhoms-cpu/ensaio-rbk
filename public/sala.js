/* A sala de ensaio: várias pessoas com a mesma música aberta, vendo e ouvindo o mesmo ponto. O app.js entrega o tocador; aqui ficam a conversa com o servidor (api/sala.js), o relógio e a tela da sala.
   O som não viaja: cada aparelho tem as trilhas e toca as suas, com os seus volumes. O que viaja é o toque: em que ponto a música está, em que instante do relógio do servidor, a velocidade, o tom e a repetição */
import { paraZap, noPc } from './envia.js';
const le = (k, v) => { try { return JSON.parse(localStorage.getItem('ensaio-' + k)) ?? v; } catch { return v; } }, guarda = (k, v) => { try { v === null ? localStorage.removeItem('ensaio-' + k) : localStorage.setItem('ensaio-' + k, JSON.stringify(v)); } catch {} };
const DIZ = {
  rede: 'Sem internet. Confira a conexão e tente de novo.', entrar: 'Entre com o seu login para usar a sala.', nome: 'Escreva o seu nome.', semsala: 'Não achei esta sala. Confira o código.', cheia: 'A sala está cheia: cabem 30 pessoas.', demais: 'Você já tem 10 salas. Feche uma para criar outra.', muitas: 'Foram muitas tentativas. Espere 15 minutos.',
  fechou: 'Esta sala foi fechada.', saiu: 'Você não está mais nesta sala.', naomanda: 'Quem criou a sala não liberou isso para você.', semmusica: 'Esta música não está mais na internet. Coloque de novo na sala.', cheiademusica: 'Cabem 20 músicas na sala. Tire uma para colocar outra.', semlogin: 'Não achei ninguém com este login.', desligado: 'A sala precisa do cadastro de pessoas ligado no app.', semlink: 'O envio de músicas não está ligado neste app.', mudou: 'A sala mudou de música.',
};
/* Onde a música está, em segundos, no instante "agora" do servidor. É a mesma conta de api/_sala.js. null: acabou */
export function posicao(t, agora, dura) {
  if (!t.toca) return t.pos; let p = t.pos + Math.max(0, agora - t.em) / 1000 * t.vel; const [a, b] = t.laco || []; if (b && t.pos < b && p >= b) p = a + (p - a) % (b - a);
  return dura && p >= dura ? null : p;
}
// A diferença entre os relógios: vale a pergunta que foi e voltou mais depressa, porque é a que menos erra
export const acertaRelogio = l => { const [m] = [...l].sort((a, b) => (a.volta - a.foi) - (b.volta - b.foi)); return m.servidor - (m.foi + m.volta) / 2; };
export const limpaCodigo = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6), mostraCodigo = c => `${c.slice(0, 3)}-${c.slice(3)}`;
async function pede(acao, x = {}, signal) {
  let r; try { r = await fetch('/api/sala', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...x, acao }), signal: signal || AbortSignal.timeout(20000) }); } catch (e) { if (signal?.aborted) throw e; throw Object.assign(new Error('rede'), { codigo: 'rede' }); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.erro || r.status), { codigo: j.erro || 'rede' }); return j;
}
const explica = e => DIZ[e.codigo] || 'Não consegui agora. Tente de novo.', pausaDe = ms => new Promise(ok => setTimeout(ok, ms));

/* app: { $, cria, botao, folha, avisa, icone, ANTES_DO_SOM, quem(), podeEntrar(), entrar(), acordaSom(), estado(), musicas(), titulo(m), localDe(musica da sala), abre(musica da sala), sobe(id, passo), alinha(toque, trocou), trilhas(mix ou null, posso), para(), voltou() } */
export function salaDeEnsaio(app) {
  const { $, cria, botao, folha, avisa, icone } = app, raiz = $('#sala'), barra = $('#salaBarra');
  let S = null, passe = '', desvio = 0, solto = false, calada = false, travado = false, abriu = '', ultimoN = '', corta = null, vez = 0, mexeu = Date.now(), dormindo = false, semRede = false, subindo = null, cordao = Promise.resolve(), relogio = 0, listas = { salas: [], chamados: [] }, convite = limpaCodigo(new URLSearchParams(location.search).get('sala')), diz = '';
  const agora = () => performance.timeOrigin + performance.now() + desvio, atual = () => S?.toque && S.musicas.find(m => m.link === S.toque.musica) || null, desta = () => { const m = atual(); return !!m && app.estado().aberta && app.localDe(m) === app.estado().id; };
  const guardadas = () => le('salas', {}), poePasse = (c, x) => { const { [c]: _, ...l } = guardadas(); guarda('salas', x ? { ...l, [c]: x } : l); };
  // A tela mostra a sala, e a música aberta é a da sala: o tocador obedece ao toque de todos
  const segue = () => !!S && !solto && !app.estado().ocupado && desta();

  /* O relógio */
  async function acerta(n = 5) { const l = []; for (let i = 0; i < n; i++) try { const foi = performance.timeOrigin + performance.now(), { agora: servidor } = await pede('hora'); l.push({ foi, servidor, volta: performance.timeOrigin + performance.now() }); } catch {} if (l.length) desvio = acertaRelogio(l); }

  /* A conversa: uma pergunta que fica esperando a próxima mudança */
  async function escuta() {
    const eu = ++vez; let falhas = 0; corta?.abort();
    while (eu === vez && S && !dormindo) {
      const c = corta = new AbortController(), t0 = Date.now(), pronta = prontaAgora();
      try { const r = await pede('ouve', { codigo: S.codigo, passe, marca: S.marca, pronta, calmo: Date.now() - mexeu > 3e5 }, AbortSignal.any ? AbortSignal.any([c.signal, AbortSignal.timeout(20000)]) : c.signal); if (eu !== vez) return; falhas = 0; if (semRede) { semRede = false; pintaBarra(); } if (!r.igual) recebe(r); if (Date.now() - t0 < 300) await pausaDe(300); }
      catch (e) {
        if (eu !== vez) return; if (c.signal.aborted) continue; if (['fechou', 'saiu'].includes(e.codigo)) { poePasse(S.codigo, null); larga(explica(e)); return; }
        if (++falhas > 1 && !semRede) { semRede = true; pintaBarra(); } await pausaDe(Math.min(8000, 600 * 2 ** falhas));
      }
    }
  }
  const prontaAgora = () => { const m = atual(); return m && app.temInteira(m) ? m.link : ''; }; let disse = '';
  const conta = () => { const p = prontaAgora(); if (S && p !== disse) { disse = p; corta?.abort(); } };
  // Sala esquecida aberta não gasta o servidor grátis: fora da tela por 1 minuto, ou 30 minutos sem ninguém mexer, com a música parada
  function cuida() {
    if (!S) return; const { tocando } = app.estado(), quieta = Date.now() - mexeu; if (!dormindo && !tocando && !subindo && (quieta > 18e5 || document.hidden && quieta > 6e4)) { dormindo = true; vez++; corta?.abort(); pintaBarra(); }
    conta(); aplica();
  }
  const acorda = () => { mexeu = Date.now(); if (!S || !dormindo) return; dormindo = false; pintaBarra(); acerta(3); escuta(); };
  document.addEventListener('visibilitychange', () => { mexeu = Date.now(); if (!document.hidden) { acorda(); if (S) acerta(3).then(aplica); } }); for (const e of ['pointerdown', 'keydown']) addEventListener(e, acorda, { passive: true, capture: true });

  function recebe(r) {
    if (S && r.agora < S.agora) return; const antes = S; S = r; // uma resposta mais velha que a última não volta a sala atrás
    const novo = r.toque?.n || ''; if (JSON.stringify(antes?.toque) !== JSON.stringify(r.toque)) mexeu = Date.now();
    const m = atual(); if (m && abriu !== m.link) { // música nova na sala: abre em todos. Quem está em outra música, só dele, é avisado
      abriu = m.link; solto = false; const e = app.estado(), era = antes?.toque && antes.musicas.find(x => x.link === antes.toque.musica); if (e.aberta && app.localDe(m) !== e.id && !(era && app.localDe(era) === e.id)) avisa(`A sala abriu "${m.titulo}"`, 'Abrir', abreAtual); else abreAtual();
    }
    else if (m && r.toque.toca && novo !== ultimoN && !app.estado().aberta && !raiz.hidden) abreAtual(); // alguém deu play e a pessoa está na tela da sala
    conta(); aplica(); pinta();
  }
  function abreAtual() { const m = atual(); if (!m) return; solto = false; const e = app.estado(); if (e.ocupado) return avisa(`A sala abriu "${m.titulo}"`, 'Abrir', () => abreAtual()); app.abre(m).catch(x => console.warn(x)).finally(() => { conta(); aplica(); pintaBarra(); }); }
  // Deixa o tocador igual ao toque da sala
  function aplica() { app.trilhas(segue() && S.juntas ? S.mix : null, !!S?.pode.trilhas); if (!segue()) return pintaBarra(); const t = S.toque, trocou = t.n !== ultimoN; if (app.alinha(t, trocou) !== false) ultimoN = t.n; pintaBarra(); }

  /* Os pedidos vão um de cada vez, na ordem dos toques */
  function manda(acao, x = {}) {
    mexeu = Date.now(); const c = S?.codigo; if (!c) return Promise.resolve(); const precisa = { toque: 'toca', trilhas: 'trilhas', abre: 'musicas', musica: 'musicas', tira: 'musicas' }[acao]; if (precisa && !S.pode[precisa]) { avisa(DIZ.naomanda, 'Entendi', () => {}, 4000); return Promise.resolve(); }
    return cordao = cordao.then(async () => { try { const r = await pede(acao, { ...x, codigo: c, passe }); if (S?.codigo === c && r.marca) recebe(r); return r; } catch (e) { console.warn(e); if (e.codigo !== 'mudou') avisa(explica(e), 'Entendi', () => {}, 5000); return { erro: e.codigo }; } });
  }
  const toque = x => { const m = atual(); if (m) return manda('toque', { ...x, musica: m.link }); }, mandaTrilhas = mix => manda('trilhas', { mix, musica: S?.toque?.musica }); // o mesmo pedido, para as trilhas

  /* Entrar e sair */
  async function abreSala(faz) { // chamar de dentro de um toque: é ele que libera o som no iPhone
    app.acordaSom(); const r = await faz(); passe = r.passe; poePasse(r.codigo, { passe, nome: r.nome }); guarda('salaAtual', r.codigo); convite = ''; const u = new URL(location.href); if (u.searchParams.has('sala')) { u.searchParams.delete('sala'); history.replaceState(history.state, '', u); }
    // no mesmo lugar, vários celulares tocando atrapalham: só o de quem criou começa com som
    S = null; abriu = ultimoN = disse = ''; solto = travado = dormindo = semRede = false; calada = le('salaSom', {})[r.codigo] ?? !r.dono; app.cala(calada); mexeu = Date.now(); await acerta(); recebe(r); clearInterval(relogio); relogio = setInterval(cuida, 400); escuta(); acertaSempre(); return r;
  }
  let sempre = 0; const acertaSempre = () => { clearInterval(sempre); sempre = setInterval(() => { if (S && !dormindo) acerta(3); }, 3e5); };
  function larga(motivo = '') { const tinha = desta(); vez++; corta?.abort(); clearInterval(relogio); clearInterval(sempre); S = null; passe = ''; guarda('salaAtual', null); if (calada) app.cala(calada = false); if (tinha) app.para(); diz = motivo; pinta(); busca(); }
  const cria1 = nome => abreSala(() => pede('cria', { nome })), entra = (codigo, nome) => abreSala(() => pede('entra', { codigo, nome, passe: guardadas()[codigo]?.passe }));
  async function sai() { const c = S.codigo, p = passe; poePasse(c, null); larga(); try { await pede('sai', { codigo: c, passe: p }); } catch (e) { console.warn(e); } busca(); }
  async function busca() { if (!app.quem()) return; try { listas = await pede('minhas'); } catch (e) { console.warn(e); } pinta(); }

  /* A tela. Os campos de escrever não são refeitos enquanto a pessoa digita: cada parte só muda quando o que ela mostra muda */
  const partes = new Map(); function parte(chave, dados, faz) { const d = JSON.stringify(dados), p = partes.get(chave); if (p && p.d === d) return p.e; const e = faz(); if (p) p.e.replaceWith(e); partes.set(chave, { d, e }); return e; }
  const linha = (titulo, sub, ...fim) => { const li = cria('li'), d = cria('div'); d.append(cria('b', titulo)); if (sub) d.append(cria('small', sub)); li.append(d, ...fim); return li; }, grupo = (nome, ...x) => { const s = cria('div', '', 'salaGrupo'); if (nome) s.append(cria('h2', nome)); s.append(...x); return s; };
  const lista = l => { const u = cria('ul', '', 'lista'); u.append(...l); return u; }, tenta = (f, b, erro) => async () => { b.disabled = true; erro.textContent = ''; try { await f(); } catch (e) { console.warn(e); erro.textContent = explica(e); } finally { b.disabled = false; } };
  function formulario(rotulo, campos, faz, classe = 'bt') { const f = cria('form', '', 'salaForm'), erro = cria('p', '', 'salaErro'), b = cria('button', rotulo, classe); erro.setAttribute('role', 'alert'); f.append(...campos.map(([nome, i]) => { const l = cria('label', nome); l.append(i); return l; }), b, erro); f.onsubmit = e => { e.preventDefault(); document.activeElement?.blur?.(); tenta(faz, b, erro)(); }; return f; }
  const campo = x => Object.assign(cria('input'), { autocomplete: 'off', maxLength: 40, ...x });
  function fora() {
    const eu = app.quem(), semNome = !eu, volta = le('salaAtual', ''), minhas = [...listas.salas]; for (const [c, g] of Object.entries(guardadas())) if (!minhas.some(s => s.codigo === c) && !eu) minhas.push({ codigo: c, nome: g.nome }); minhas.sort((a, b) => (b.codigo === volta) - (a.codigo === volta));
    const entraEm = (c, erro, b) => tenta(() => entra(c, le('salaNome', '')), b, erro)(), erro = cria('p', diz, 'salaErro'); erro.setAttribute('role', 'alert'); const partesDaTela = [cria('p', 'Todos na mesma música, no mesmo ponto. Quando um dá play ou volta 5 segundos, a música anda igual para todos: o tempo, as trilhas e a cifra.', 'salaFrase'), erro];
    if (listas.chamados.length) partesDaTela.push(grupo('Chamaram você', lista(listas.chamados.map(s => { const b = botao('Entrar', 'forte', () => entraEm(s.codigo, erro, b), `Entrar na sala ${s.nome}`), n = botao('Recusar', '', async () => { listas.chamados = listas.chamados.filter(x => x !== s); pinta(); pede('recusa', { codigo: s.codigo }).catch(e => console.warn(e)); }, `Recusar a sala ${s.nome}`); return linha(s.nome, `Convite de ${s.de}`, n, b); }))));
    const cod = campo({ value: convite ? mostraCodigo(convite) : '', placeholder: 'ABC-DEF', maxLength: 9, autocapitalize: 'characters', spellcheck: false, enterKeyHint: 'go' }), nome = campo({ value: le('salaNome', ''), autocomplete: 'name', required: true }), comCodigo = () => formulario('Entrar na sala', [['Código da sala', cod], ...semNome ? [['Seu nome, para os outros verem', nome]] : []], async () => { if (semNome) guarda('salaNome', nome.value.trim()); await entra(limpaCodigo(cod.value), nome.value.trim()); }, convite ? 'bt' : 'bt claro');
    if (convite) partesDaTela.push(grupo('Você recebeu um convite', comCodigo()));
    if (eu) { const n = campo({ placeholder: `Ensaio de ${eu.nome}`.slice(0, 40) }); partesDaTela.push(grupo('Criar uma sala', formulario('Criar sala', [['Nome da sala', n]], () => cria1(n.value.trim()), convite ? 'bt claro' : 'bt'))); }
    else if (app.podeEntrar()) partesDaTela.push(grupo('Criar uma sala', cria('p', 'Para criar, entre com o seu login. Para participar, basta o código.', 'nota'), botao('Entrar com o meu login', 'bt claro', app.entrar)));
    if (!convite) partesDaTela.push(grupo('Entrar com um código', comCodigo()));
    if (minhas.length) partesDaTela.push(grupo('Suas salas', lista(minhas.map(s => { const b = botao('Entrar', '', () => entraEm(s.codigo, erro, b), `Entrar na sala ${s.nome}`); return linha(s.nome, `${s.minha ? 'Criada por você, código' : 'Código'} ${mostraCodigo(s.codigo)}`, b); }))));
    const d = cria('div'); d.append(...partesDaTela); return d;
  }
  // As pessoas da sala. Quem entrou com o mesmo login em dois aparelhos aparece uma vez só, com os dois aparelhos
  const gente = () => { const l = new Map(); for (const g of S.gente) l.set(g.pessoa, [...l.get(g.pessoa) || [], g]); return [...l.values()].map(gs => { const on = gs.filter(g => g.aqui), m = atual(); return { id: gs[0].id, nome: gs[0].nome, dono: gs[0].dono, pode: gs[0].pode, eu: gs.some(g => g.id === S.eu), aqui: !!on.length, pronta: !!m && !!on.length && on.every(g => g.pronta === m.link), ap: [...new Set((on.length ? on : gs).map(g => g.ap))].filter(Boolean) }; }).sort((a, b) => b.aqui - a.aqui || b.eu - a.eu || a.nome.localeCompare(b.nome)); };
  const aqui = () => gente().filter(g => g.aqui), prontos = () => aqui().filter(g => g.pronta).length, junta = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`;
  const ficha = g => { const li = linha(g.eu ? `${g.nome} (você)` : g.nome, [g.dono ? 'criou a sala' : oQuePode(g.pode), junta(g.ap), g.aqui && atual() ? g.pronta ? 'pronta para tocar' : 'carregando a música' : ''].filter(Boolean).join(', ')); li.classList.toggle('longe', !g.aqui); li.prepend(rosto(g)); if (S.dono && !g.dono) li.append(botao('Permissões', '', () => deCada(g.id), `Permissões de ${g.nome}`)); return li; };
  const quemEsta = () => { const on = aqui(), off = gente().filter(g => !g.aqui); return [grupo(`Online agora: ${on.length}`, lista(on.map(ficha))), ...off.length ? [grupo('Fora da sala agora', lista(off.map(ficha)))] : []]; };
  const rosto = g => { const i = cria('i', [...g.nome.trim()][0]?.toUpperCase() || '?', 'rosto'); i.classList.toggle('on', g.aqui); i.setAttribute('aria-hidden', 'true'); return i; }, rostos = n => { const l = aqui(), s = cria('span', '', 'rostos'); s.append(...l.slice(0, n).map(rosto)); if (l.length > n) s.append(cria('i', `+${l.length - n}`, 'rosto')); return s; };
  // A lista de quem está online, por cima da música. Muda sozinha enquanto está aberta
  let janela = null; const pintaJanela = () => { if (janela?.isConnected && S) janela.querySelector('.salaOnline').replaceChildren(...quemEsta()); };
  function mostraGente() { janela = folha(S.nome, '', ['Ver a sala', () => app.mostraSala()], ['Fechar']); janela.querySelector('.nota').remove(); janela.querySelector('.bt').before(cria('div', '', 'salaOnline')); pintaJanela(); }
  function dentro() {
    const d = cria('div'), m = atual(), topo = cria('div', '', 'salaTopo'), quem = cria('div'); quem.append(cria('h2', S.nome), cria('small', `Código ${mostraCodigo(S.codigo)}`)); topo.append(quem, botao('Convidar', 'pil forte', convida)); d.append(topo);
    const on = botao('', 'salaOn', mostraGente, 'Ver quem está online'), nomes = cria('span'); nomes.append(cria('b', `${aqui().length} online agora`), cria('small', junta(aqui().map(g => g.eu ? 'você' : g.nome)))); on.append(rostos(4), nomes); d.append(on);
    if (m) { const agoraVai = botao('', 'salaAgora', () => { app.acordaSom(); abreAtual(); }, `Abrir ${m.titulo}`), t = cria('span'); t.append(cria('small', S.toque.toca ? 'Tocando na sala' : 'Aberta na sala'), cria('b', m.titulo)); agoraVai.innerHTML = icone('M8 5.500v13l11-6.500z'); agoraVai.append(t); d.append(agoraVai); }
    const ms = S.musicas.map(x => { const a = botao('', 'abre', async () => { app.acordaSom(); if (S.toque?.musica === x.link) return abreAtual(); if (S.pode.musicas) await manda('abre', { link: x.link }); else avisa(DIZ.naomanda, 'Entendi', () => {}, 4000); }, `Abrir para todos: ${x.titulo}`); a.append(cria('b', x.titulo), cria('small', `Colocada por ${x.por}`)); const li = cria('li'); if (S.toque?.musica === x.link) a.setAttribute('aria-current', 'true'); li.append(a); if (S.pode.musicas) li.append(botao('Tirar', '', () => manda('tira', { link: x.link }), `Tirar da sala: ${x.titulo}`)); return li; });
    if (subindo) { const li = linha(subindo.titulo, subindo.diz); const p = cria('progress'); p.max = 1; if (subindo.feito != null) p.value = subindo.feito; p.setAttribute('aria-label', 'Colocando a música na sala'); li.append(p); li.id = 'salaSobe'; ms.push(li); }
    const poe = botao('Colocar uma música', ms.length ? 'bt claro' : 'bt', escolhe); poe.disabled = !!subindo; d.append(grupo('Músicas da sala', ...ms.length ? [lista(ms)] : [cria('p', 'Escolha uma das suas músicas já separadas. Ela abre no aparelho de todos.', 'nota')], ...S.pode.musicas && app.quem() ? [poe] : []));
    d.append(...quemEsta());
    if (S.dono) d.append(grupo('Regras da sala', chave('Trilhas iguais para todos', 'Isolar, volumes, metrônomo e voz guia mudam para a sala inteira. Desligado, cada um mexe só no seu.', S.juntas, sim => manda('juntas', { sim }))), grupo('Todos podem', ...PODER.map(([k, t, s]) => chave(t, s, S.regra[k], sim => manda('regra', { qual: k, sim }))), cria('p', 'Para decidir de uma pessoa só, toque em Permissões, ao lado do nome dela.', 'nota')));
    else d.append(cria('p', `${S.juntas ? 'As trilhas são iguais para todos.' : 'Cada um mexe nas próprias trilhas.'} Você ${podeEu()}.`, 'nota'));
    d.append(botao('Sair da sala', 'bt claro', sai)); if (S.dono) d.append(botao('Fechar a sala para todos', 'bt claro perigo', () => folha(`Fechar "${S.nome}"?`, 'A sala acaba para todos. As músicas continuam nos aparelhos em que já estão.', ['Fechar a sala', async () => { const c = S.codigo, r = await manda('fecha'); if (r?.ok) { poePasse(c, null); larga(); } }, 'bt claro perigo'], ['Cancelar']))); return d;
  }
  function pinta() {
    raiz.classList.toggle('dentro', !!S); const e = S ? parte('tela', [S.marca, subindo?.titulo], dentro) : parte('tela', [0, listas, diz, convite, !!app.quem(), app.podeEntrar(), Object.keys(guardadas())], fora); if (e.parentElement !== raiz) raiz.replaceChildren(e);
    $('#abaSala i').hidden = !S && !listas.chamados.length; pintaJanela(); pintaBarra();
  }
  // Uma linha só, no alto da música aberta: quem está junto, o som deste aparelho e a volta para a sala
  function pintaBarra() {
    barra.hidden = !S; if (!S) return; const m = atual(), n = aqui().length, p = prontos(), minha = desta();
    const [frase, bt, faz] = dormindo ? ['Sala em espera', 'Voltar', acorda] : semRede ? ['Sem internet. Tentando voltar para a sala', '', null] : !m ? ['Escolha uma música para a sala', '', null] : !minha ? [`A sala está em "${m.titulo}"`, 'Abrir', () => { app.acordaSom(); abreAtual(); }]
      : travado ? ['Toque para ouvir junto', 'Ouvir', () => { travado = false; app.acordaSom(); aplica(); }] : solto ? ['Você parou só neste aparelho', 'Voltar', () => { solto = false; app.acordaSom(); aplica(); }] : [`${n} online, ${p === n ? n === 1 ? 'pronta' : 'todas prontas' : `${p} ${p === 1 ? 'pronta' : 'prontas'}`}${S.toque.quem ? S.toque.toca ? `. Play de ${S.toque.quem}` : S.toque.pos ? `. Pausa de ${S.toque.quem}` : '' : ''}`, '', null];
    parte('barra', [S.nome, frase, bt, calada, minha, aqui().map(g => [g.id, g.nome])], () => { const e = cria('div'), ir = botao('', 'salaIr', () => app.mostraSala(), `Ver a sala ${S.nome}`), t = cria('span'); t.append(cria('b', S.nome), cria('small', frase)); ir.append(t); e.append(botao('', 'salaOn', mostraGente, `Ver quem está online: ${n}`), ir); e.firstChild.append(rostos(3)); if (bt) e.append(botao(bt, 'pil forte', faz)); if (minha) { const s = botao(calada ? 'Sem som' : 'Com som', 'pil', () => { app.cala(calada = !calada); guarda('salaSom', { [S.codigo]: calada }); pintaBarra(); }, calada ? 'Ligar o som neste aparelho' : 'Desligar o som só neste aparelho'); s.setAttribute('aria-pressed', !calada); e.append(s); } return e; });
    const { e } = partes.get('barra'); if (e.parentElement !== barra) barra.replaceChildren(e);
  }
  const PODER = [['toca', 'Dar play e pausa', 'Também voltar, avançar, repetir, tom e velocidade.'], ['trilhas', 'Mexer nas trilhas', 'Isolar e mudar volumes, e também o metrônomo e a voz guia.'], ['musicas', 'Trocar as músicas', 'Colocar, abrir e tirar músicas da sala.']];
  const chave = (titulo, sub, sim, faz) => { const l = cria('label', '', 'chaveia'), t = cria('span', titulo), i = Object.assign(cria('input'), { type: 'checkbox', checked: sim }); t.append(cria('small', sub)); i.onchange = () => faz(i.checked); l.append(t, i); return l; };
  const oQuePode = p => { const nao = [!p.toca && 'play', !p.trilhas && S.juntas && 'trilhas', !p.musicas && 'músicas'].filter(Boolean), quantos = S.juntas ? 3 : 2; return !nao.length ? '' : nao.length === quantos ? 'só acompanha' : `sem ${nao.join(' e ')}`; };
  const podeEu = () => { const p = S.pode, l = [p.toca && 'dá play e pausa', p.trilhas && S.juntas && 'mexe nas trilhas de todos', p.musicas && 'troca as músicas'].filter(Boolean); return !l.length ? 'só acompanha' : l.length < 2 ? l[0] : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`; };
  // O que uma pessoa só pode fazer. Ganha da regra de todos
  function deCada(id) {
    const g = S.gente.find(g => g.id === id); if (!g) return; const j = folha(`O que ${g.nome} pode fazer`, 'Vale na hora, só para esta pessoa.', ['Tirar da sala', () => folha(`Tirar ${g.nome} da sala?`, 'A pessoa só volta se você chamar pelo login, ou se entrar sem login com o código.', ['Tirar', () => manda('tiraGente', { quem: id }), 'bt claro perigo'], ['Cancelar']), 'bt claro perigo'], ['Pronto']);
    const caixa = cria('div'); caixa.append(...PODER.map(([k, t, s]) => chave(t, s, g.pode[k], sim => manda('pessoa', { quem: id, qual: k, sim })))); j.querySelector('.bt').before(caixa); if (!S.juntas) caixa.after(cria('p', 'Agora cada um mexe nas próprias trilhas, e este item não faz diferença.', 'nota'));
  }
  function convida() {
    const link = `${location.origin}/?sala=${S.codigo}`, texto = `🎶 Entre na minha sala de ensaio "${S.nome}" no Ensaio RBK. Vamos tocar a mesma música, ao mesmo tempo.\n\n${link}\n\nSe o app já está na sua tela, abra por ele, toque em Sala de ensaio e use o código ${mostraCodigo(S.codigo)}`;
    const j = folha('Convidar para a sala', 'Quem tem o link ou o código entra na sala.', ['Fechar']), zap = Object.assign(cria('a', 'Enviar pelo WhatsApp', 'bt'), { href: paraZap(texto), target: '_blank', rel: 'noopener' }), caixa = cria('div', '', 'senhaNova'), copia = botao('Copiar o link', 'bt claro', async () => { try { await navigator.clipboard.writeText(link); copia.textContent = 'Copiado'; } catch { copia.textContent = link; } });
    caixa.append(cria('small', 'Código da sala'), cria('b', mostraCodigo(S.codigo))); const fim = j.lastChild; fim.before(caixa, zap, copia);
    if (!noPc() && navigator.share) fim.before(botao('Enviar por outro app', 'bt claro', () => navigator.share({ text: texto }).catch(() => {})));
    if (app.quem()) { const i = campo({ autocapitalize: 'none', spellcheck: false, required: true }), f = formulario('Chamar', [['Ou chame pelo login de quem usa o app', i]], async () => { const r = await pede('chama', { codigo: S.codigo, passe, login: i.value }); if (r) { f.querySelector('.salaErro').textContent = 'Chamado. O convite aparece no app da pessoa, em Sala de ensaio.'; i.value = ''; } }, 'bt claro'); fim.before(f); }
  }
  function escolhe() {
    const l = app.musicas(); if (!l.length) return folha('Nenhuma música pronta', 'Separe uma música em Meu estudo. Depois ela aparece aqui para colocar na sala.', ['Entendi']);
    const j = folha('Colocar na sala', 'As trilhas sobem para a internet por 7 dias, para os outros aparelhos baixarem.', ['Cancelar']), u = lista(l.map(m => { const a = botao('', 'abre', () => { j.close(); poeMusica(m); }); a.append(cria('b', app.titulo(m))); const li = cria('li'); li.append(a); return li; })); u.classList.add('salaEscolhe'); j.lastChild.before(u);
  }
  async function poeMusica(m) {
    if (subindo || !S) return; const c = S.codigo; subindo = { titulo: app.titulo(m), diz: 'Preparando as trilhas', feito: null }; pinta();
    try {
      const { link, de, tom, vel, mix } = await app.sobe(m.id, (d, f) => { if (!subindo) return; subindo.diz = d; subindo.feito = f; const li = $('#salaSobe'); if (!li) return; li.querySelector('small').textContent = d; const p = li.querySelector('progress'); if (f == null) p.removeAttribute('value'); else p.value = f; });
      guarda('salaMinhas', Object.fromEntries([...Object.entries(le('salaMinhas', {})).slice(-60), [link, m.id]])); if (S?.codigo === c) await manda('musica', { link, de, tom, vel, mix });
    } catch (e) { console.warn(e); avisa(e.codigo ? explica(e) : e.message && e.name !== 'Error' && e.name !== 'TypeError' ? e.message : 'Não consegui colocar a música na sala. Tente de novo.', 'Entendi', () => {}); } finally { subindo = null; pinta(); }
  }
  pinta(); busca();
  return {
    segue, toque, mandaTrilhas, negado: () => avisa(DIZ.naomanda, 'Entendi', () => {}, 4000), agora, atual, busca, convite: () => convite, volta: () => le('salaAtual', ''), dentro: () => !!S, calada: () => calada,
    solta() { if (segue()) { solto = true; pintaBarra(); } }, junta() { if (solto) { solto = false; aplica(); return true; } return false; }, travou() { travado = true; pintaBarra(); }, travado: () => travado, destrava() { if (travado) { travado = false; pintaBarra(); } }, confere: () => { conta(); aplica(); },
  };
}
