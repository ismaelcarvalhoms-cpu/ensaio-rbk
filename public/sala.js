/* A sala de ensaio: várias pessoas com a mesma música aberta, vendo e ouvindo o mesmo ponto. O app.js entrega o tocador; aqui ficam a conversa com o servidor (api/sala.js), o relógio e a tela da sala.
   O som não viaja: cada aparelho tem as trilhas e toca as suas, com os seus volumes. O que viaja é o toque: em que ponto a música está, em que instante do relógio do servidor, a velocidade, o tom e a repetição */
import { paraZap, noPc } from './envia.js';
const le = (k, v) => { try { return JSON.parse(localStorage.getItem('ensaio-' + k)) ?? v; } catch { return v; } }, guarda = (k, v) => { try { v === null ? localStorage.removeItem('ensaio-' + k) : localStorage.setItem('ensaio-' + k, JSON.stringify(v)); } catch {} };
const DIZ = {
  rede: 'Sem internet. Confira a conexão e tente de novo.', entrar: 'Entre com o seu login para usar a sala.', nome: 'Escreva o seu nome.', semsala: 'Não achei esta sala. Confira o código.', cheia: 'A sala está cheia: cabem 30 pessoas.', demais: 'Você já tem 10 salas. Feche uma para criar outra.', muitas: 'Foram muitas tentativas. Espere 15 minutos.',
  fechou: 'Esta sala foi fechada.', saiu: 'Você não está mais nesta sala.', naomanda: 'Nesta sala, só quem criou comanda a música.', semmusica: 'Esta música não está mais na internet. Coloque de novo na sala.', cheiademusica: 'Cabem 20 músicas na sala. Tire uma para colocar outra.', semlogin: 'Não achei ninguém com este login.', desligado: 'A sala precisa do cadastro de pessoas ligado no app.', semlink: 'O envio de músicas não está ligado neste app.', mudou: 'A sala mudou de música.',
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

/* app: { $, cria, botao, folha, avisa, icone, ANTES_DO_SOM, quem(), podeEntrar(), entrar(), acordaSom(), estado(), musicas(), titulo(m), localDe(musica da sala), abre(musica da sala), sobe(id, passo), alinha(toque, trocou), para(), voltou() } */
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
  function aplica() { if (!segue()) return pintaBarra(); const t = S.toque, trocou = t.n !== ultimoN; if (app.alinha(t, trocou) !== false) ultimoN = t.n; pintaBarra(); }

  /* Os pedidos vão um de cada vez, na ordem dos toques */
  function manda(acao, x = {}) {
    mexeu = Date.now(); const c = S?.codigo; if (!c) return Promise.resolve(); if (acao !== 'chama' && !S.manda) { avisa(DIZ.naomanda, 'Entendi', () => {}, 4000); return Promise.resolve(); }
    return cordao = cordao.then(async () => { try { const r = await pede(acao, { ...x, codigo: c, passe }); if (S?.codigo === c && r.marca) recebe(r); return r; } catch (e) { console.warn(e); if (e.codigo !== 'mudou') avisa(explica(e), 'Entendi', () => {}, 5000); return { erro: e.codigo }; } });
  }
  const toque = x => { const m = atual(); if (m) return manda('toque', { ...x, musica: m.link }); };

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
  const aqui = () => S.gente.filter(g => g.aqui), prontos = () => { const m = atual(); return m ? aqui().filter(g => g.pronta === m.link).length : 0; }, pessoas = n => `${n} ${n === 1 ? 'pessoa' : 'pessoas'}`;
  function dentro() {
    const d = cria('div'), m = atual(), topo = cria('div', '', 'salaTopo'), quem = cria('div'); quem.append(cria('h2', S.nome), cria('small', `Código ${mostraCodigo(S.codigo)}, ${pessoas(aqui().length)} agora`)); topo.append(quem, botao('Convidar', 'pil forte', convida)); d.append(topo);
    if (m) { const agoraVai = botao('', 'salaAgora', () => { app.acordaSom(); abreAtual(); }, `Abrir ${m.titulo}`), t = cria('span'); t.append(cria('small', S.toque.toca ? 'Tocando na sala' : 'Aberta na sala'), cria('b', m.titulo)); agoraVai.innerHTML = icone('M8 5.500v13l11-6.500z'); agoraVai.append(t); d.append(agoraVai); }
    const ms = S.musicas.map(x => { const a = botao('', 'abre', async () => { app.acordaSom(); if (S.toque?.musica === x.link) return abreAtual(); if (S.manda) await manda('abre', { link: x.link }); else avisa(DIZ.naomanda, 'Entendi', () => {}, 4000); }, `Abrir para todos: ${x.titulo}`); a.append(cria('b', x.titulo), cria('small', `Colocada por ${x.por}`)); const li = cria('li'); if (S.toque?.musica === x.link) a.setAttribute('aria-current', 'true'); li.append(a); if (S.manda) li.append(botao('Tirar', '', () => manda('tira', { link: x.link }), `Tirar da sala: ${x.titulo}`)); return li; });
    if (subindo) { const li = linha(subindo.titulo, subindo.diz); const p = cria('progress'); p.max = 1; if (subindo.feito != null) p.value = subindo.feito; p.setAttribute('aria-label', 'Colocando a música na sala'); li.append(p); li.id = 'salaSobe'; ms.push(li); }
    const poe = botao('Colocar uma música', ms.length ? 'bt claro' : 'bt', escolhe); poe.disabled = !!subindo; d.append(grupo('Músicas da sala', ...ms.length ? [lista(ms)] : [cria('p', 'Escolha uma das suas músicas já separadas. Ela abre no aparelho de todos.', 'nota')], ...S.manda && app.quem() ? [poe] : []));
    d.append(grupo('Pessoas', lista(S.gente.map(g => { const li = linha(g.id === S.eu ? `${g.nome} (você)` : g.nome, [g.dono && 'criou a sala', g.ap, !g.aqui ? 'saiu da tela' : m ? g.pronta === m.link ? 'pronta para tocar' : 'carregando a música' : ''].filter(Boolean).join(', ')); li.classList.toggle('longe', !g.aqui); const i = cria('i', '', 'ponto'); li.prepend(i); if (S.dono && g.id !== S.eu) li.append(botao('Tirar', '', () => folha(`Tirar ${g.nome} da sala?`, 'A pessoa só volta se você chamar pelo login, ou se entrar sem login com o código.', ['Tirar', () => manda('tiraGente', { quem: g.id }), 'bt claro perigo'], ['Cancelar']), `Tirar ${g.nome}`)); return li; }))));
    if (S.dono) { const l = cria('label', '', 'chaveia'), t = cria('span', 'Todos comandam a música'), i = Object.assign(cria('input'), { type: 'checkbox', checked: S.todos }); t.append(cria('small', 'Desligado, só você dá play, pausa e troca a música.')); i.onchange = () => manda('todos', { todos: i.checked }); l.append(t, i); d.append(l); }
    else if (!S.todos) d.append(cria('p', 'Nesta sala, só quem criou comanda a música.', 'nota'));
    d.append(botao('Sair da sala', 'bt claro', sai)); if (S.dono) d.append(botao('Fechar a sala para todos', 'bt claro perigo', () => folha(`Fechar "${S.nome}"?`, 'A sala acaba para todos. As músicas continuam nos aparelhos em que já estão.', ['Fechar a sala', async () => { const c = S.codigo, r = await manda('fecha'); if (r?.ok) { poePasse(c, null); larga(); } }, 'bt claro perigo'], ['Cancelar']))); return d;
  }
  function pinta() {
    raiz.classList.toggle('dentro', !!S); const e = S ? parte('tela', [S.marca, subindo?.titulo], dentro) : parte('tela', [0, listas, diz, convite, !!app.quem(), app.podeEntrar(), Object.keys(guardadas())], fora); if (e.parentElement !== raiz) raiz.replaceChildren(e);
    $('#abaSala i').hidden = !S && !listas.chamados.length; pintaBarra();
  }
  // Uma linha só, no alto da música aberta: quem está junto, o som deste aparelho e a volta para a sala
  function pintaBarra() {
    barra.hidden = !S; if (!S) return; const m = atual(), n = aqui().length, p = prontos(), minha = desta();
    const [frase, bt, faz] = dormindo ? ['Sala em espera', 'Voltar', acorda] : semRede ? ['Sem internet. Tentando voltar para a sala', '', null] : !m ? ['Escolha uma música para a sala', '', null] : !minha ? [`A sala está em "${m.titulo}"`, 'Abrir', () => { app.acordaSom(); abreAtual(); }]
      : travado ? ['Toque para ouvir junto', 'Ouvir', () => { travado = false; app.acordaSom(); aplica(); }] : solto ? ['Você parou só neste aparelho', 'Voltar', () => { solto = false; app.acordaSom(); aplica(); }] : [`${pessoas(n)}, ${p === n ? 'todas prontas' : `${p} ${p === 1 ? 'pronta' : 'prontas'}`}${S.toque.quem ? S.toque.toca ? `. Play de ${S.toque.quem}` : S.toque.pos ? `. Pausa de ${S.toque.quem}` : '' : ''}`, '', null];
    parte('barra', [S.nome, frase, bt, calada, minha], () => { const e = cria('div'), ir = botao('', 'salaIr', () => app.mostraSala(), `Ver a sala ${S.nome}`), t = cria('span'); t.append(cria('b', S.nome), cria('small', frase)); ir.innerHTML = icone(PESSOAS); ir.append(t); e.append(ir); if (bt) e.append(botao(bt, 'pil forte', faz)); if (minha) { const s = botao(calada ? 'Som desligado' : 'Som ligado', 'pil', () => { app.cala(calada = !calada); guarda('salaSom', { [S.codigo]: calada }); pintaBarra(); }, calada ? 'Ligar o som neste aparelho' : 'Desligar o som só neste aparelho'); s.setAttribute('aria-pressed', !calada); e.append(s); } return e; });
    const { e } = partes.get('barra'); if (e.parentElement !== barra) barra.replaceChildren(e);
  }
  const PESSOAS = 'M9 11.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM2.500 19.500c.500-3.500 3-5.500 6.500-5.500s6 2 6.500 5.500M16 11.500a3 3 0 0 0 0-6M18 14.300c2 .700 3.200 2.500 3.500 5.200';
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
      const { link, de, tom, vel } = await app.sobe(m.id, (d, f) => { if (!subindo) return; subindo.diz = d; subindo.feito = f; const li = $('#salaSobe'); if (!li) return; li.querySelector('small').textContent = d; const p = li.querySelector('progress'); if (f == null) p.removeAttribute('value'); else p.value = f; });
      guarda('salaMinhas', Object.fromEntries([...Object.entries(le('salaMinhas', {})).slice(-60), [link, m.id]])); if (S?.codigo === c) await manda('musica', { link, de, tom, vel });
    } catch (e) { console.warn(e); avisa(e.codigo ? explica(e) : e.message && e.name !== 'Error' && e.name !== 'TypeError' ? e.message : 'Não consegui colocar a música na sala. Tente de novo.', 'Entendi', () => {}); } finally { subindo = null; pinta(); }
  }
  pinta(); busca();
  return {
    segue, toque, agora, atual, busca, convite: () => convite, volta: () => le('salaAtual', ''), dentro: () => !!S, calada: () => calada,
    solta() { if (segue()) { solto = true; pintaBarra(); } }, junta() { if (solto) { solto = false; aplica(); return true; } return false; }, travou() { travado = true; pintaBarra(); }, travado: () => travado, destrava() { if (travado) { travado = false; pintaBarra(); } }, confere: () => { conta(); aplica(); },
  };
}
