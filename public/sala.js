/* A sala de ensaio: várias pessoas com a mesma música aberta, vendo e ouvindo o mesmo ponto. O app.js entrega o tocador; aqui ficam a conversa com o servidor (api/sala.js), o relógio e a tela da sala.
   O som não viaja: cada aparelho tem as trilhas e toca as suas, com os seus volumes. O que viaja é o toque: em que ponto a música está, em que instante do relógio do servidor, a velocidade, o tom e a repetição */
import { paraZap, noPc } from './envia.js';
import { banda, comIcone, icone as desenho, ladrilho, rosto as rostoDe, selo } from './pista.js';
const le = (k, v) => { try { return JSON.parse(localStorage.getItem('ensaio-' + k)) ?? v; } catch { return v; } }, guarda = (k, v) => { try { v === null ? localStorage.removeItem('ensaio-' + k) : localStorage.setItem('ensaio-' + k, JSON.stringify(v)); } catch {} };
const DIZ = {
  rede: 'Sem internet. Confira a conexão e tente de novo.', entrar: 'Entre com o seu login para usar a sala.', nome: 'Escreva o seu nome.', nomesala: 'Escreva o nome da sala.', curto: 'O código tem 6 letras ou números.', semsala: 'Não achei esta sala. Confira o código.', cheia: 'A sala está cheia: cabem 30 pessoas.', demais: 'Você já tem 10 salas. Feche uma para criar outra.', muitas: 'Foram muitas tentativas. Espere 15 minutos.',
  velha: 'O app deste aparelho está antigo. Feche, abra de novo e coloque a música outra vez.', donosemportal: 'Quem criou a sala está sem acesso ao Ágape Music.', fechou: 'Esta sala foi fechada.', saiu: 'Você não está mais nesta sala.', naomanda: 'Quem criou a sala não liberou isso para você.', semmusica: 'Esta música não está mais na internet. Coloque de novo na sala.', cheiaderep: 'Cabem 10 repertórios na sala. Tire um para trazer outro.', semficha: 'Esta música não está mais nos repertórios da sala.', calma: 'Muitas mensagens seguidas. Espere alguns segundos.', cheiademusica: 'Cabem 40 músicas enviadas na sala. Tire uma para colocar outra.', semlogin: 'Não achei ninguém com este login.', desligado: 'A sala precisa do cadastro de pessoas ligado no app.', semlink: 'O envio de músicas não está ligado neste app.', mudou: 'A sala mudou de música.',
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
  const j = await r.json().catch(() => null); if (!r.ok || !j) throw Object.assign(new Error(j?.erro || r.status), { codigo: j?.erro || 'rede' }); return j; // uma resposta cortada no caminho não é um sim
}
const PORTAL = ['semportal', 'portaldesligado', 'portalfora', 'portalfechado', 'semrepertorio']; let dizPortal = null; const explica = e => DIZ[e.codigo] || PORTAL.includes(e.codigo) && dizPortal?.(e) || 'Não consegui agora. Tente de novo.', pausaDe = ms => new Promise(ok => setTimeout(ok, ms));

/* app: { $, cria, botao, folha, avisa, icone, ANTES_DO_SOM, quem(), podeEntrar(), entrar(), acordaSom(), estado(), musicas(), titulo(m), localDe(musica da sala), abre(musica da sala), sobe(id, passo), alinha(toque, trocou), trilhas(mix ou null, posso), para(), voltou() } */
export function salaDeEnsaio(app) {
  dizPortal = app.dizPortal; const { $, cria, botao, folha, avisa, icone } = app, raiz = $('#sala'), barra = $('#salaBarra');
  let S = null, passe = '', desvio = 0, solto = false, fone = false, // fone: a pessoa continua na sala, com o repertório e o chat, mas toca só no aparelho dela e mexe no que quiser
     calada = false, travado = false, abriu = '', ultimoN = '', corta = null, vez = 0, mexeu = Date.now(), dormindo = false, semRede = false, subindo = null, cordao = Promise.resolve(), relogio = 0, listas = { salas: [], chamados: [] }, convite = limpaCodigo(new URLSearchParams(location.search).get('sala')), diz = '', vista = 'musicas';
  const agora = () => performance.timeOrigin + performance.now() + desvio, atual = () => S?.toque && S.musicas.find(m => m.link === S.toque.musica) || null, desta = () => { const m = atual(); return !!m && app.estado().aberta && app.localDe(m) === app.estado().id; };
  const guardadas = () => le('salas', {}), poePasse = (c, x) => { const { [c]: _, ...l } = guardadas(); guarda('salas', x ? { ...l, [c]: x } : l); };
  // A tela mostra a sala, e a música aberta é a da sala: o tocador obedece ao toque de todos
  const segue = () => !!S && !solto && !fone && !app.estado().ocupado && desta();

  /* O relógio */
  async function acerta(n = 5) { const l = []; for (let i = 0; i < n; i++) try { const foi = performance.timeOrigin + performance.now(), { agora: servidor } = await pede('hora'); l.push({ foi, servidor, volta: performance.timeOrigin + performance.now() }); } catch {} if (l.length) desvio = acertaRelogio(l); }

  /* A conversa: uma pergunta que fica esperando a próxima mudança */
  async function escuta() {
    const eu = ++vez; let falhas = 0; corta?.abort();
    while (eu === vez && S && !dormindo) {
      const c = corta = new AbortController(), t0 = Date.now(), pronta = prontaAgora();
      try { const r = await pede('ouve', { codigo: S.codigo, passe, marca: S.marca, pronta, fone, fora: document.hidden, calmo: Date.now() - mexeu > 3e5 }, AbortSignal.any ? AbortSignal.any([c.signal, AbortSignal.timeout(20000)]) : c.signal); if (eu !== vez) return; falhas = 0; if (semRede) { semRede = false; pintaBarra(); } if (!r.igual) recebe(r); if (Date.now() - t0 < 300) await pausaDe(300); }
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
    if (!S) return; const { tocando } = app.estado(), quieta = Date.now() - mexeu; if (!dormindo && !tocando && !subindo && (quieta > 18e5 || document.hidden && quieta > 6e4 && !(noPc() && bipa()))) { dormindo = true; vez++; corta?.abort(); pintaBarra(); }
    conta(); aplica(); cuidaFichas(); cuidaCifra(); veste();
  }
  const acorda = () => { mexeu = Date.now(); if (!S || !dormindo) return; dormindo = false; pintaBarra(); acerta(3); escuta(); };
  document.addEventListener('visibilitychange', () => { mexeu = Date.now(); if (S && document.hidden) fetch('/api/sala', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ acao: 'longe', codigo: S.codigo, passe }) }).catch(() => {}); if (!document.hidden) { corta?.abort(); acorda(); if (S) acerta(3).then(aplica); } }); for (const e of ['pointerdown', 'keydown']) addEventListener(e, acorda, { passive: true, capture: true });

  function recebe(r) {
    if (S?.codigo === r.codigo && (r.ordem < S.ordem || r.ordem === S.ordem && r.agora < S.agora)) return; const antes = S; S = r; // uma resposta mais velha que a última não volta a sala atrás
    const meu = guardadas()[r.codigo]; if (meu && meu.nome !== r.nome) poePasse(r.codigo, { ...meu, nome: r.nome }); // a sala mudou de nome: a lista de salas deste aparelho também muda
    const novo = r.toque?.n || ''; if (JSON.stringify(antes?.toque) !== JSON.stringify(r.toque)) mexeu = Date.now();
    const m = atual(); if (fone) { if (m && abriu !== m.link) { if (antes) avisa(`A sala abriu "${m.titulo}"`, 'Voltar para a sala', soNoFone, 8000); abriu = m.link; } }
    else if (m && abriu !== m.link) { // música nova na sala: abre em todos. Quem está em outra música, só dele, é avisado
      abriu = m.link; solto = false; const e = app.estado(), era = antes?.toque && antes.musicas.find(x => x.link === antes.toque.musica); if (quis !== m.link && e.aberta && app.localDe(m) !== e.id && !(era && app.localDe(era) === e.id)) avisa(`A sala abriu "${m.titulo}"`, 'Abrir', abreAtual); else abreAtual();
    }
    else if (m && r.toque.toca && novo !== ultimoN && !app.estado().aberta && !raiz.hidden) abreAtual(); // alguém deu play e a pessoa está na tela da sala
    if (antes?.codigo === r.codigo) { chegouFala(antes, r); chegouMusica(antes, r); } try { conta(); aplica(); } catch (e) { console.warn(e); } pinta(); // o tocador com problema não deixa a tela da sala parada
  }
  function abreAtual() { const m = atual(); if (!m) return; solto = false; const e = app.estado(); if (e.ocupado) return avisa(`A sala abriu "${m.titulo}"`, 'Abrir', () => abreAtual()); app.abre(m).catch(x => console.warn(x)).finally(() => { conta(); aplica(); pintaBarra(); }); }
  // Ouvir só no meu fone, e a volta. Na ida, a música segue de onde está; na volta, o tocador fica outra vez igual ao da sala
  function soNoFone() {
    if (!S) return; app.acordaSom(); fone = !fone; solto = travado = false; app.cala(!fone && calada); corta?.abort(); ultimoN = '';
    if (!fone) { app.para(); if (desta()) aplica(); else if (atual()) { abriu = atual().link; abreAtual(); } } else { aplica(); avisa('Agora só o seu aparelho toca o que você mexer', 'Certo', () => {}, 5000); } pinta();
  }
  // Tocar em uma música da lista: abre para todos, ou só aqui quando a pessoa está no fone
  let quis = ''; // a música que esta pessoa acabou de escolher: aqui ela abre na hora, mesmo que a tela esteja em outra, como a que ainda está separando
  function abreDaSala(m) {
    app.acordaSom(); if (fone) return void app.abre(m).catch(e => console.warn(e)).finally(pintaBarra); if (S.toque?.musica === m.link) return abreAtual();
    if (S.pode.musicas) { quis = m.link; return manda('abre', { link: m.link }).finally(() => { if (quis === m.link) quis = ''; }); } avisa('Quem criou a sala não liberou trocar a música de todos.', 'Ouvir só no meu fone', () => { soNoFone(); abreDaSala(m); }, 8000);
  }
  // Deixa o tocador igual ao toque da sala
  function aplica() { app.trilhas(segue() && S.juntas ? S.mix : null, !!S?.pode.trilhas); if (!segue()) return pintaBarra(); const t = S.toque, trocou = t.n !== ultimoN; if (app.alinha(t, trocou) !== false) ultimoN = t.n; pintaBarra(); }

  /* Os pedidos vão um de cada vez, na ordem dos toques */
  function manda(acao, x = {}) {
    mexeu = Date.now(); const c = S?.codigo; if (!c) return Promise.resolve(); const precisa = { toque: 'toca', trilhas: 'trilhas', abre: 'musicas', musica: 'poe', tira: 'musicas', repertorio: 'traz', nomeia: 'traz', fala: 'fala' }[acao]; if (precisa && !S.pode[precisa]) { avisa(DIZ.naomanda, 'Entendi', () => {}, 4000); return Promise.resolve(); }
    return cordao = cordao.then(async () => { try { const r = await pede(acao, { ...x, codigo: c, passe }); if (S?.codigo === c && r.marca) recebe(r); return r; } catch (e) { console.warn(e); if (e.codigo !== 'mudou') avisa(e.codigo ? explica(e) : `A tela da sala não atualizou. Feche e abra o app. Detalhe: ${String(e.message).slice(0, 120)}`, 'Entendi', () => {}, e.codigo ? 5000 : 0); return { erro: e.codigo || 'interno' }; } });
  }
  const toque = x => { const m = atual(); if (m) return manda('toque', { ...x, musica: m.link }); }, mandaTrilhas = mix => manda('trilhas', { mix, musica: S?.toque?.musica }); // o mesmo pedido, para as trilhas

  /* Entrar e sair */
  async function abreSala(faz) { // chamar de dentro de um toque: é ele que libera o som no iPhone
    app.acordaSom(); if (noPc()) try { (bipe ??= new AudioContext()).resume(); } catch (e) { console.warn(e); } const r = await faz(); passe = r.passe; poePasse(r.codigo, { passe, nome: r.nome }); guarda('salaAtual', r.codigo); convite = ''; const u = new URL(location.href); if (u.searchParams.has('sala')) { u.searchParams.delete('sala'); history.replaceState(history.state, '', u); }
    // no mesmo lugar, vários celulares tocando atrapalham: só o de quem criou começa com som
    S = null; vista = 'musicas'; abriu = ultimoN = disse = ''; solto = fone = travado = dormindo = semRede = false; fichas.clear(); calada = le('salaSom', {})[r.codigo] ?? !r.dono; app.cala(calada); mexeu = Date.now(); await acerta(); recebe(r); chega(); religaAvisos(); if (lido() === undefined) marcaLido(); clearInterval(relogio); relogio = setInterval(cuida, 400); escuta(); acertaSempre(); return r;
  }
  let sempre = 0; const acertaSempre = () => { clearInterval(sempre); sempre = setInterval(() => { if (S && !dormindo) acerta(3); }, 3e5); };
  function larga(motivo = '') { ajuda?.larga(); const tinha = desta() && !fone, mudo = calada || fone; vez++; fone = false; corta?.abort(); clearInterval(relogio); clearInterval(sempre); S = null; passe = ''; guarda('salaAtual', null); if (mudo) app.cala(calada = false); if (tinha) app.para(); diz = motivo; pinta(); busca(); }
  const cria1 = nome => abreSala(() => pede('cria', { nome })), entra = (codigo, nome) => abreSala(() => pede('entra', { codigo, nome, passe: guardadas()[codigo]?.passe }));
  async function sai() { const c = S.codigo, p = passe; poePasse(c, null); larga(); try { await pede('sai', { codigo: c, passe: p }); } catch (e) { console.warn(e); } busca(); }
  async function busca() { if (!app.quem()) return; try { listas = await pede('minhas'); } catch (e) { console.warn(e); } pinta(); }

  /* A tela. Os campos de escrever não são refeitos enquanto a pessoa digita: cada parte só muda quando o que ela mostra muda */
  const partes = new Map(); function parte(chave, dados, faz) { const d = JSON.stringify(dados), p = partes.get(chave); if (p && p.d === d) return p.e; const e = faz(); if (p) p.e.replaceWith(e); partes.set(chave, { d, e }); return e; }
  const linha = (titulo, sub, ...fim) => { const li = cria('li'), d = cria('div'); d.append(cria('b', titulo)); if (sub) d.append(cria('small', sub)); li.append(d, ...fim); return li; }, grupo = (nome, ...x) => { const s = cria('div', '', 'salaGrupo'); if (nome) s.append(cria('h2', nome)); s.append(...x); return s; };
  const lista = l => { const u = cria('ul', '', 'lista'); u.append(...l); return u; }, tenta = (f, b, erro) => async () => { b.disabled = true; erro.textContent = ''; try { await f(); } catch (e) { console.warn(e); erro.textContent = explica(e); } finally { b.disabled = false; } };
  function formulario(rotulo, campos, faz, classe = 'bt') { const f = cria('form', '', 'salaForm'), erro = cria('p', '', 'salaErro'), b = cria('button', rotulo, classe); erro.setAttribute('role', 'alert'); f.append(...campos.map(([nome, i]) => { const l = cria('label', nome); l.append(i); return l; }), b, erro); f.onsubmit = e => { e.preventDefault(); document.activeElement?.blur?.(); tenta(faz, b, erro)(); }; return f; }
  const campo = x => Object.assign(cria('input'), { autocomplete: 'off', maxLength: 40, ...x });
  // A banda junta, com uma agulha só: uma no celular, dentro da tela da sala, e outra no espaço grande do computador, que mostra quem está na sala
  const daTela = banda(), doPalco = banda(), palco = cria('div', '', 'salaPalco'), palcoTexto = cria('div'); palco.append(palcoTexto, doPalco.e); $('#vazio')?.append(palco);
  function pintaPalco() {
    const on = S && gente().filter(g => g.aqui), d = S ? [S.codigo, S.nome, on.map(g => g.nome), atual()?.titulo] : [0]; if (palco.dataset.d === JSON.stringify(d)) return; palco.dataset.d = JSON.stringify(d);
    palcoTexto.replaceChildren(...S ? [cria('small', `Código ${mostraCodigo(S.codigo)}`), cria('h2', S.nome), cria('p', atual() ? `A sala está em "${atual().titulo}". Abra na coluna ao lado.` : 'Escolha uma música na coluna ao lado, e ela abre para todos.')] : [cria('small', 'Sala de ensaio'), cria('h2', 'A banda inteira no mesmo ponto'), cria('p', 'Um dá play ou volta 5 segundos, e todos vão junto. Arraste uma pista para ver.')]);
    doPalco.mostra(S ? on.slice(0, 7).map(g => ({ nome: g.nome })) : undefined); doPalco.recomeca();
  }
  // O código em seis casas. O campo é um só, por cima delas: colar o código ou o link inteiro também funciona
  function campoDoCodigo(valor) {
    const e = cria('div', '', 'casas'), i = campo({ value: valor, maxLength: 200, autocapitalize: 'characters', spellcheck: false, enterKeyHint: 'go' }), casas = Array.from({ length: 6 }, () => cria('i')); i.setAttribute('aria-label', 'Código da sala, 6 letras ou números');
    const pintaCasas = () => { const v = i.value, foco = document.activeElement === i; casas.forEach((c, k) => { c.textContent = v[k] || ''; c.classList.toggle('vez', foco && k === Math.min(5, v.length)); }); e.classList.toggle('cheio', v.length === 6); };
    i.oninput = () => { const link = /[?&]sala=([a-z0-9]{6})/i.exec(i.value); i.value = link ? link[1].toUpperCase() : limpaCodigo(i.value); pintaCasas(); }; i.onfocus = i.onblur = () => { i.setSelectionRange?.(i.value.length, i.value.length); pintaCasas(); }; e.append(...casas, i); pintaCasas(); return { e, i };
  }
  const NOMES = () => [`Ensaio de ${new Date().toLocaleDateString('pt-BR', { weekday: 'long' }).replace('-feira', '')}`, 'Culto de domingo', 'Passagem de som', 'Ensaio das vozes'];
  function novaSala() {
    const eu = app.quem(), n = campo({ placeholder: `Ensaio de ${eu.nome}`.slice(0, 40), enterKeyHint: 'done' }), j = folha('Criar uma sala', 'É este nome que a banda vê no convite.', ['Cancelar']), f = formulario('Criar sala', [['Nome da sala', n]], async () => { await cria1(n.value.trim()); j.close(); }), dicas = cria('div', '', 'salaDicas');
    dicas.append(...NOMES().map(t => botao(t, 'ficha', () => { n.value = t; for (const b of dicas.children) b.setAttribute('aria-pressed', b.textContent === t); }))); f.querySelector('.bt').before(dicas); j.lastChild.before(f); if (matchMedia('(pointer:fine)').matches) n.focus();
  }
  function fora() {
    const eu = app.quem(), semNome = !eu, volta = le('salaAtual', ''), minhas = [...listas.salas]; for (const [c, g] of Object.entries(guardadas())) if (!minhas.some(s => s.codigo === c) && !eu) minhas.push({ codigo: c, nome: g.nome }); minhas.sort((a, b) => (b.codigo === volta) - (a.codigo === volta));
    const erro = cria('p', diz, 'salaErro'), entraEm = async (c, b) => { await tenta(() => entra(c, le('salaNome', '')), b, erro)(); if (erro.textContent) erro.scrollIntoView({ block: 'center' }); }; erro.setAttribute('role', 'alert');
    const umaSala = (s, sub, ...fim) => { const li = cria('li', '', 'salaCartao'), b = botao('', 'abre', () => entraEm(s.codigo, b), `Entrar na sala ${s.nome}`), t = cria('span'); t.append(cria('b', s.nome), cria('small', sub)); b.append(selo(s.codigo), t); b.insertAdjacentHTML('beforeend', desenho('seta')); li.append(b, ...fim); return li; };
    const cod = campoDoCodigo(convite), nome = campo({ value: le('salaNome', ''), autocomplete: 'name', required: true }), comCodigo = () => {
      const f = formulario('Entrar', semNome ? [['Seu nome, para os outros verem', nome]] : [], async () => { const c = limpaCodigo(cod.i.value); if (c.length < 6) { cod.i.focus(); throw Object.assign(new Error('codigo'), { codigo: 'curto' }); } if (semNome) guarda('salaNome', nome.value.trim()); await entra(c, nome.value.trim()); }), l = cria('div', '', 'salaCodigo'); f.querySelector('.bt').before(l); l.append(cod.e, f.querySelector('.bt')); return f;
    };
    const cabeca = cria('div', '', 'salaCabeca'), d = cria('div', '', 'salaFora'), acao = (icone, titulo, sub, faz) => { const b = botao('', 'salaAcao', faz), t = cria('span'); t.append(cria('b', titulo), cria('small', sub)); b.append(t); return comIcone(b, icone); };
    const criar = eu ? acao('mais', 'Criar uma sala', 'Dê um nome e chame a banda', novaSala) : app.podeEntrar() ? acao('mais', 'Criar uma sala', 'Entre com o seu login para criar', app.entrar) : ''; cabeca.append(cria('h2', convite ? 'Você recebeu um convite' : 'A banda inteira no mesmo ponto'), cria('p', convite ? 'Entre, e a música, o tempo e a cifra andam igual para todos.' : 'Um dá play ou volta 5 segundos, e todos vão junto.', 'salaFrase'));
    d.append(cabeca, daTela.e, erro, ...listas.chamados.length ? [grupo('Chamaram você', lista(listas.chamados.map(s => umaSala(s, `Convite de ${s.de}`, botao('Recusar', 'recusa', () => { listas.chamados = listas.chamados.filter(x => x !== s); pinta(); pede('recusa', { codigo: s.codigo }).catch(e => console.warn(e)); }, `Recusar a sala ${s.nome}`)))))] : []);
    const porCodigo = grupo(convite ? 'Código da sala' : 'Tenho um código', comCodigo()); if (convite && criar) criar.classList.add('calma'); d.append(...convite ? [porCodigo, criar] : [criar, porCodigo]); if (minhas.length) d.append(grupo('Suas salas', lista(minhas.map(s => umaSala(s, `${mostraCodigo(s.codigo)}${s.minha ? ', criada por você' : ''}`)))));
    return d;
  }
  // As pessoas da sala. Quem entrou com o mesmo login em dois aparelhos aparece uma vez só, com os dois aparelhos
  const gente = () => { const l = new Map(); for (const g of S.gente) l.set(g.pessoa, [...l.get(g.pessoa) || [], g]); return [...l.values()].map(gs => { const on = gs.filter(g => g.aqui), m = atual(); return { id: gs[0].id, nome: gs[0].nome, dono: gs[0].dono, pode: gs[0].pode, eu: gs.some(g => g.id === S.eu), aqui: !!on.length, pronta: !!m && !!on.length && on.every(g => g.pronta === m.link), fone: !!on.length && on.every(g => g.fone), ap: [...new Set((on.length ? on : gs).map(g => g.ap))].filter(Boolean) }; }).sort((a, b) => b.aqui - a.aqui || b.eu - a.eu || a.nome.localeCompare(b.nome)); };
  const aqui = () => gente().filter(g => g.aqui), juntos = () => aqui().filter(g => !g.fone), prontos = () => juntos().filter(g => g.pronta).length, junta = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`;
  const ficha = g => { const li = linha(g.eu ? `${g.nome} (você)` : g.nome, [g.dono ? 'criou a sala' : g.adm ? 'ADM' : oQuePode(g.pode), junta(g.ap), g.fone ? 'ouvindo só no fone' : g.aqui && atual() ? g.pronta ? 'pronta para tocar' : 'carregando a música' : ''].filter(Boolean).join(', ')); li.classList.toggle('longe', !g.aqui); li.prepend(rosto(g)); if (S.manda && !g.dono && !g.adm) li.append(botao('Permissões', '', () => deCada(g.id), `Permissões de ${g.nome}`)); return li; };
  const quemEsta = () => { const on = aqui(), off = gente().filter(g => !g.aqui); return [grupo(`Online agora: ${on.length}`, lista(on.map(ficha))), ...off.length ? [grupo('Fora da sala agora', lista(off.map(ficha)))] : []]; };
  const rosto = g => rostoDe(g.nome, g.aqui), rostos = n => { const l = aqui(), s = cria('span', '', 'rostos'); s.append(...l.slice(0, n).map(rosto)); if (l.length > n) s.append(cria('i', `+${l.length - n}`, 'rosto')); return s; };
  // A lista de quem está online, por cima da música. Muda sozinha enquanto está aberta
  let janela = null; const pintaJanela = () => { if (janela?.isConnected && S) janela.querySelector('.salaOnline').replaceChildren(...quemEsta()); };
  function mostraGente() { janela = folha(S.nome, '', ['Ver a sala', () => app.mostraSala()], ['Fechar']); janela.querySelector('.nota').remove(); janela.querySelector('.bt').before(cria('div', '', 'salaOnline')); pintaJanela(); }
  function dentro() {
    const d = cria('div'), m = atual(), topo = cria('div', '', 'salaTopo'), quem = cria('div'); quem.append(cria('h2', S.nome), cria('small', `Código ${mostraCodigo(S.codigo)}`)); topo.append(quem, botao('Convidar', 'pil forte', convida));
    const on = botao('', 'salaOn', mostraGente, 'Ver quem está online'), nomes = cria('span'); nomes.append(cria('b', `${aqui().length} online agora`), cria('small', junta(aqui().map(g => g.eu ? 'você' : g.nome)))); on.append(rostos(4), nomes); const capa = cria('div', '', 'salaCapa'); capa.append(topo, on, linhaChat()); d.append(capa);
    if (m) { const agoraVai = botao('', 'salaAgora', () => { if (fone) return soNoFone(); app.acordaSom(); abreAtual(); }, `Abrir ${m.titulo}`), t = cria('span'); t.append(cria('small', S.toque.toca ? 'Tocando na sala' : 'Aberta na sala'), cria('b', m.titulo)); agoraVai.innerHTML = icone('M8 5.500v13l11-6.500z'); agoraVai.append(t); d.append(agoraVai); }
    // Três partes: o que se toca, quem está e como a sala funciona
    const abas = cria('div', '', 'abas salaAbas'), corpo = cria('div', '', 'salaCorpo'); abas.setAttribute('role', 'group'); abas.setAttribute('aria-label', 'Partes da sala'); for (const [k, n, i] of [['musicas', 'Músicas', 'nota'], ['pessoas', 'Pessoas', 'pessoas'], ['ajustes', 'Ajustes', 'ajustes']]) { const b = comIcone(botao(n, '', () => { vista = k; pinta(); }), i); b.setAttribute('aria-pressed', vista === k); abas.append(b); }
    d.append(abas, corpo); ({ musicas: poeMusicas, pessoas: poePessoas, ajustes: poeAjustes })[vista](corpo); return d;
  }
  function poeMusicas(d) {
    if (S.musicas.length) { const f = botaoFone('bt claro'); if (fone) d.append(cria('p', 'Você está ouvindo só no seu fone. Abra qualquer música da sala e mexa à vontade: ninguém mais ouve.', 'nota salaNoFone')); d.append(f); }
    const soltas = S.musicas.filter(x => !x.ficha || !S.reps.some(r => r.musicas.some(f => f.id === x.ficha))), ms = soltas.map(x => { const vale = S.toque?.musica === x.link, a = botao('', 'abre', () => abreDaSala(x), `${fone ? 'Abrir só aqui' : 'Abrir para todos'}: ${x.titulo}`); const t = cria('span'); t.append(cria('b', x.titulo), cria('small', `Colocada por ${x.por}`)); a.append(t); const li = cria('li'); if (vale) a.setAttribute('aria-current', 'true'); a.prepend(ladrilho('toca')); li.append(a); if (S.pode.musicas) li.append(botao('Tirar', '', () => manda('tira', { link: x.link }), `Tirar da sala: ${x.titulo}`)); return li; });
    if (subindo && !subindo.ficha) { const li = linha(subindo.titulo, subindo.diz); const p = cria('progress'); p.max = 1; if (subindo.feito != null) p.value = subindo.feito; p.setAttribute('aria-label', 'Colocando a música na sala'); li.append(p); li.id = 'salaSobe'; ms.push(li); }
    const poe = botao('Colocar uma música', ms.length || S.reps.length ? 'bt claro' : 'bt', () => escolhe()); poe.disabled = !!subindo; if (S.reps.length || podeTrazer()) d.append(grupo('Repertórios', ...S.reps.map(umRepertorio), ...podeTrazer() ? [botao('Trazer repertório do Ágape Music', S.reps.length ? 'bt claro' : 'bt', trazRepertorio)] : []));
    if (ms.length || !S.reps.length || S.pode.poe && app.quem()) d.append(grupo(S.reps.length ? 'Outras músicas' : 'Músicas da sala', ...ms.length ? [lista(ms)] : [cria('p', 'Escolha uma das suas músicas já separadas. Ela abre no aparelho de todos.', 'nota')], ...S.pode.poe && app.quem() ? [poe] : []));
  }
  function poePessoas(d) { d.append(...quemEsta()); if (aqui().length < 2) d.append(cria('p', 'Por enquanto, só você está aqui.', 'nota')); d.append(comIcone(botao('Chamar mais gente', 'bt claro', convida), 'mais')); }
  // Quem criou a sala e o ADM trocam o nome. Nos outros aparelhos ele muda na hora; o código e o link continuam os mesmos
  function renomeia() {
    const era = S.nome, n = campo({ value: era, enterKeyHint: 'done' }), j = folha('Renomear a sala', 'O nome muda para todos que estão na sala. O código e o convite continuam os mesmos.', ['Cancelar']), f = formulario('Salvar', [['Nome da sala', n]], async () => {
      const nome = n.value.trim(); if (nome && nome === era) return j.close(); const r = nome ? await manda('renomeia', { nome }) : { erro: 'nomesala' }; if (!r || r.erro) throw Object.assign(new Error('nome'), { codigo: r?.erro }); j.close(); avisa(`A sala agora se chama "${r.nome}"`, 'Certo', () => {}, 4000);
    }); j.lastChild.before(f); n.focus(); n.select();
  }
  function nomeDaSala() { const li = cria('li', '', 'salaCartao'), b = botao('', 'abre', renomeia, `Renomear a sala ${S.nome}`), t = cria('span'); t.append(cria('b', S.nome), cria('small', 'Toque para renomear')); b.append(selo(S.codigo), t); b.insertAdjacentHTML('beforeend', desenho('lapis')); li.append(b); return grupo('Nome da sala', lista([li])); }
  function poeAjustes(d) {
    if (S.manda) d.append(nomeDaSala(), grupo('Regras da sala', chave('Trilhas iguais para todos', 'Isolar, volumes, metrônomo e voz guia mudam para a sala inteira. Desligado, cada um mexe só no seu.', S.juntas, sim => manda('juntas', { sim }))), grupo('Todos podem', ...poderes().map(([k, t, s]) => chave(t, s, S.regra[k], sim => manda('regra', { qual: k, sim }))), cria('p', 'Para decidir de uma pessoa só, toque em Permissões, ao lado do nome dela.', 'nota')));
    else d.append(cria('p', `${S.juntas ? 'As trilhas são iguais para todos.' : 'Cada um mexe nas próprias trilhas.'} Você ${podeEu()}.`, 'nota'));
    d.append(cores(), quadroAvisos(), botao('Sair da sala', 'bt claro', sai)); if (S.manda) d.append(botao('Fechar a sala para todos', 'bt claro perigo', () => folha(`Fechar "${S.nome}"?`, 'A sala acaba para todos. As músicas continuam nos aparelhos em que já estão.', ['Fechar a sala', async () => { const c = S.codigo, r = await manda('fecha'); if (r?.ok) { poePasse(c, null); larga(); } }, 'bt claro perigo'], ['Cancelar'])));
  }
  function pinta() {
    raiz.classList.toggle('dentro', !!S); const e = S ? parte('tela', [{ ...S, chat: S.chat.at(-1), agora: 0, marca: 0, ordem: 0, lido: 0, mix: 0, toque: S.toque && [S.toque.musica, S.toque.toca] }, novas(), fone, subindo?.titulo, espera, avisando(), bipa(), minhaCor(), ajuda?.estado(), vista], dentro) : parte('tela', [0, listas, diz, convite, !!app.quem(), app.podeEntrar(), Object.keys(guardadas())], fora); if (e.parentElement !== raiz) raiz.replaceChildren(e);
    $('#abaSala i').hidden = !S && !listas.chamados.length; pintaJanela(); pintaChat(); fichaViva?.(); pintaBarra(); veste(); pintaPalco();
  }
  // Uma linha só, no alto da música aberta: quem está junto, o som deste aparelho e a volta para a sala
  function pintaBarra() {
    barra.hidden = !S; if (!S) return; const m = atual(), n = aqui().length, p = prontos(), j = juntos().length, minha = desta();
    const [frase, bt, faz] = dormindo ? ['Sala em espera', 'Voltar', acorda] : semRede ? ['Sem internet. Tentando voltar para a sala', '', null] : fone ? ['Ouvindo só no seu fone', '', null] : !m ? ['Escolha uma música para a sala', '', null] : !minha ? [`A sala está em "${m.titulo}"`, 'Abrir', () => { app.acordaSom(); abreAtual(); }]
      : travado ? ['Toque para ouvir junto', 'Ouvir', () => { travado = false; app.acordaSom(); aplica(); }] : solto ? ['Você parou só neste aparelho', 'Voltar', () => { solto = false; app.acordaSom(); aplica(); }] : [`${n} online, ${p === j ? j === 1 ? 'pronta' : 'todas prontas' : `${p} ${p === 1 ? 'pronta' : 'prontas'}`}${S.toque.quem ? S.toque.toca ? `. Play de ${S.toque.quem}` : S.toque.pos ? `. Pausa de ${S.toque.quem}` : '' : ''}`, '', null];
    parte('barra', [S.nome, frase, bt, calada, fone, minha, aqui().map(g => [g.id, g.nome]), novas()], () => { const e = cria('div'), ir = botao('', 'salaIr', () => app.mostraSala(), `Ver a sala ${S.nome}`), t = cria('span'); t.append(cria('b', S.nome), cria('small', frase)); ir.append(t); e.append(botao('', 'salaOn', mostraGente, `Ver quem está online: ${n}`), ir, botaoChat()); e.firstChild.append(rostos(3)); if (bt) e.append(botao(bt, 'pil forte', faz)); if (minha || fone) { const f = cria('div', '', 'salaSom'); f.append(botaoFone(`pil${fone ? ' forte' : ''}`)); e.append(f); if (!fone) { const s = botao(calada ? 'Sem som' : 'Com som', 'pil', () => { app.cala(calada = !calada); guarda('salaSom', { [S.codigo]: calada }); pintaBarra(); }, calada ? 'Ligar o som neste aparelho' : 'Desligar o som só neste aparelho'); s.setAttribute('aria-pressed', !calada); f.append(s); } } return e; });
    const { e } = partes.get('barra'); if (e.parentElement !== barra) barra.replaceChildren(e);
  }
  const PODER = [['toca', 'Dar play e pausa', 'Também voltar, avançar, repetir, tom e velocidade.'], ['trilhas', 'Mexer nas trilhas', 'Isolar e mudar volumes, e também o metrônomo e a voz guia.'], ['musicas', 'Trocar de música', 'Escolher qual música abre para todos, e tirar músicas da sala.'], ['poe', 'Colocar músicas novas', 'Enviar o áudio de uma música para a sala. Precisa entrar com login.'], ['traz', 'Trazer repertórios do Ágape Music', 'Ver a lista de repertórios do portal, trazer para a sala e atualizar.'], ['fala', 'Escrever no chat', 'Desligado, a pessoa só lê.']];
  // A cor da sala entra só em detalhes (sala.css): o fundo é sempre branco ou preto, e os acordes têm sempre a mesma cor
  const TEMAS = [['bege', 'Bege'], ['manteiga', 'Manteiga'], ['pessego', 'Pêssego'], ['coral', 'Coral'], ['rosa', 'Rosa'], ['lilas', 'Lilás'], ['lavanda', 'Lavanda'], ['ceu', 'Céu'], ['agua', 'Água'], ['menta', 'Menta'], ['salvia', 'Sálvia'], ['nevoa', 'Névoa']], pagina = document.documentElement, nomeCor = t => TEMAS.find(x => x[0] === t)?.[1], minhaCor = () => { const t = le('salaCor', ''); return nomeCor(t) ? t : ''; }, corAqui = () => minhaCor() || S.tema; let vestida = ''; // cada pessoa pode ter a sua cor, só no aparelho dela; quem não escolheu vê a da sala
  function veste() {
    const e = app.estado(), sim = !!S && (!raiz.hidden || e.aberta && S.musicas.some(m => app.localDe(m) === e.id)), t = sim ? corAqui() : ''; if (t === vestida) return; vestida = t; if (t) pagina.dataset.sala = t; else delete pagina.dataset.sala;
  }
  function cores() {
    const minha = minhaCor(), poe = t => { guarda('salaCor', t || null); pinta(); }, d = cria('div', '', 'salaCores'), l = [cria('p', minha ? `Só neste aparelho. A cor da sala é ${nomeCor(S.tema)}.` : 'Você está com a cor da sala. Escolha outra e só o seu aparelho muda.', 'nota'), d]; d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Sua cor');
    d.append(...TEMAS.map(([t, nome]) => { const b = botao('', '', () => poe(t), `Cor ${nome}`), i = cria('i'); i.dataset.cor = t; b.setAttribute('aria-pressed', corAqui() === t); b.append(i, cria('span', nome)); return b; }));
    if (S.manda && minha && minha !== S.tema) l.push(botao(`Pôr ${nomeCor(minha)} como a cor da sala`, 'bt claro', async () => { const r = await manda('tema', { tema: minha }); if (!r || r.erro) return; poe(''); avisa(`A cor da sala agora é ${nomeCor(minha)}. Quem escolheu a própria cor continua com ela.`, 'Certo', () => {}, 6000); }));
    if (minha) l.push(botao('Usar a cor da sala', 'bt claro', () => poe('')));
    return grupo('Sua cor', ...l);
  }
  // A chegada: a cor da sala abre em círculo e cobre a tela, com o nome dela, e a pessoa já sai do outro lado
  function chega() {
    document.querySelector('.salaChega')?.remove(); const d = cria('div', '', 'salaChega'), t = cria('div'); d.setAttribute('role', 'status'); t.append(cria('small', 'Você entrou na sala'), cria('b', S.nome)); d.append(t); document.body.append(d); setTimeout(() => d.remove(), 1700);
  }
  const podeTrazer = () => S.manda ? app.temPortal() : S.pode.traz, poderes = () => PODER.filter(([k]) => k !== 'traz' || app.temPortal()); // só quem tem o portal pode liberar o portal
  const chave = (titulo, sub, sim, faz) => { const l = cria('label', '', 'chaveia'), t = cria('span', titulo), i = Object.assign(cria('input'), { type: 'checkbox', checked: sim }); t.append(cria('small', sub)); i.onchange = () => faz(i.checked); l.append(t, i); return l; };
  const oQuePode = p => { const nao = [!p.toca && 'play', !p.trilhas && S.juntas && 'trilhas', !p.musicas && 'trocar de música', !p.poe && 'colocar músicas', !p.fala && 'chat'].filter(Boolean), quantos = S.juntas ? 5 : 4; return [nao.length && (nao.length === quantos ? p.traz ? '' : 'só acompanha' : `sem ${junta(nao)}`), p.traz && 'traz repertórios'].filter(Boolean).join(', '); };
  const podeEu = () => { const p = S.pode, l = [p.toca && 'dá play e pausa', p.trilhas && S.juntas && 'mexe nas trilhas de todos', p.musicas && 'troca de música', p.poe && 'coloca músicas novas', p.traz && 'traz repertórios do Ágape', p.fala && 'escreve no chat'].filter(Boolean); return junta(l) || 'só acompanha'; };
  // O que uma pessoa só pode fazer. Ganha da regra de todos
  function deCada(id) {
    const g = S.gente.find(g => g.id === id); if (!g) return; const j = folha(`O que ${g.nome} pode fazer`, 'Vale na hora, só para esta pessoa.', ['Tirar da sala', () => folha(`Tirar ${g.nome} da sala?`, 'A pessoa só volta se você chamar pelo login, ou se entrar sem login com o código.', ['Tirar', () => manda('tiraGente', { quem: id }), 'bt claro perigo'], ['Cancelar']), 'bt claro perigo'], ['Pronto']);
    const caixa = cria('div'); caixa.append(...poderes().map(([k, t, s]) => chave(t, s, g.pode[k], sim => manda('pessoa', { quem: id, qual: k, sim })))); j.querySelector('.bt').before(caixa); if (!S.juntas) caixa.after(cria('p', 'Agora cada um mexe nas próprias trilhas, e este item não faz diferença.', 'nota'));
  }
  const FONE = 'M4.500 14v-2a7.500 7.500 0 0 1 15 0v2M4.500 14h3v6h-1.500a1.500 1.500 0 0 1-1.500-1.500zM19.500 14h-3v6h1.500a1.500 1.500 0 0 0 1.500-1.500z', botaoFone = classe => { const b = botao(fone ? 'Voltar para a sala' : 'Ouvir só no meu fone', `${classe} salaFone`, soNoFone); if (!fone) b.insertAdjacentHTML('afterbegin', icone(FONE)); return b; };
  /* O chat da sala */
  let conversa = null; const BALAO = 'M4 5.500h16v10.500h-9L6.500 20v-4H4z', lido = () => le('salaLido', {})[S.codigo], novas = () => { const l = lido(); return l === undefined ? 0 : S.chat.filter(m => !m.minha && m.t > l).length; };
  const marcaLido = () => { const t = S.chat.at(-1)?.t || S.agora; if (lido() !== t) guarda('salaLido', { ...Object.fromEntries(Object.entries(le('salaLido', {})).slice(-20)), [S.codigo]: t }); }, conversaAberta = () => !!conversa?.isConnected, umaLinha = m => `${m.minha ? 'Você' : m.nome}: ${m.texto.replace(/\s+/g, ' ')}`;
  const botaoChat = () => { const n = novas(), b = botao('', 'salaBalao', mostraChat, n ? `Chat da sala, ${n} ${n === 1 ? 'mensagem nova' : 'mensagens novas'}` : 'Chat da sala'); b.innerHTML = icone(BALAO); if (n) b.append(cria('i', n > 9 ? '9+' : String(n), 'salaNovas')); return b; };
  function linhaChat() { const b = botaoChat(), t = cria('span'), u = S.chat.at(-1); b.className = 'salaChat'; t.append(cria('b', 'Chat da sala'), cria('small', u ? umaLinha(u) : 'Ninguém escreveu ainda. Diga um oi.')); b.firstElementChild.after(t); return b; }
  /* Avisos. No computador, um bipe curto, mesmo com a aba atrás de outra. Com o app fechado ou fora da tela, a notificação do aparelho, para quem ligou */
  let bipe = null; const bipa = () => le('salaBipe', true), PODE_AVISAR = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window, avisando = () => PODE_AVISAR && Notification.permission === 'granted' && le('salaAvisos', false);
  function toca2(forca = false) {
    if (!bipe || !forca && (!bipa() || document.hidden && avisando())) return; bipe.resume().catch(() => {}); const t = bipe.currentTime + .02; // com a aba escondida, a notificação já tem o som dela
    for (const [i, hz] of [880, 1318.5].entries()) { const o = bipe.createOscillator(), g = bipe.createGain(), a = t + i * .11; o.frequency.value = hz; g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(.16, a + .008); g.gain.exponentialRampToValueAtTime(.0005, a + .2); o.connect(g).connect(bipe.destination); o.start(a); o.stop(a + .22); }
  }
  function chegouMusica(antes, r) {
    const meus = le('salaMinhas', {}), l = r.musicas.filter(m => !antes.musicas.some(x => x.link === m.link) && !meus[m.link]); if (!l.length) return; const m = l.at(-1); toca2(); if (r.toque?.musica !== m.link && !document.querySelector('dialog[open]')) avisa(`${m.por} colocou "${m.titulo}"`, 'Ver a sala', () => app.mostraSala(), 6000);
  }
  async function inscreve() {
    const c = S.codigo, { chave } = await pede('avisos', { codigo: c, passe }), reg = await navigator.serviceWorker.ready, opcoes = { userVisibleOnly: true, applicationServerKey: chave }; let i = await reg.pushManager.getSubscription(); if (!i) i = await reg.pushManager.subscribe(opcoes);
    await pede('avisos', { codigo: c, passe, inscricao: i.toJSON() });
  }
  const religaAvisos = () => { if (avisando()) inscreve().catch(e => console.warn(e)); }; // cada sala guarda os aparelhos dela
  async function ligaAvisos(sim) {
    if (!sim) { guarda('salaAvisos', false); await pede('avisos', { codigo: S.codigo, passe, inscricao: null }).catch(e => console.warn(e)); return (await navigator.serviceWorker.ready).pushManager.getSubscription().then(i => i?.unsubscribe()).catch(e => console.warn(e)); }
    const p = await Notification.requestPermission(); // logo no toque: o iPhone exige
    if (p !== 'granted') { avisa('As notificações estão bloqueadas para este app. Libere nos ajustes do aparelho, em Notificações, e tente de novo.', 'Entendi', () => {}, 9000); return; }
    try { await inscreve(); guarda('salaAvisos', true); avisa('Notificações ligadas neste aparelho', 'Certo', () => {}, 4000); } catch (e) { console.warn(e); avisa('Não consegui ligar as notificações agora. Tente de novo.', 'Entendi', () => {}, 6000); }
  }
  function quadroAvisos() {
    const l = [], ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1, muda = f => async sim => { await f(sim); pinta(); };
    if (noPc()) l.push(chave('Bipe', 'Um som curto quando chega mensagem ou música nova.', bipa(), muda(sim => { guarda('salaBipe', sim); if (sim) toca2(true); })));
    if (PODE_AVISAR) l.push(chave('Notificações', 'Mensagem do chat e música nova, mesmo com o app fechado.', avisando(), muda(ligaAvisos)));
    else l.push(cria('p', ios ? 'Para receber notificações no iPhone, instale o app: no Safari, toque em Compartilhar e em Adicionar à Tela de Início. Abra por lá, entre na sala e ligue aqui. Precisa do iOS 16.4 ou mais novo.' : 'Este navegador não recebe notificações. Use o Chrome, ou instale o app.', 'nota'));
    return grupo('Avisos neste aparelho', ...l);
  }
  // Tocou na notificação com o app aberto
  navigator.serviceWorker?.addEventListener('message', e => { const { aviso } = e.data || {}; if (!aviso) return; if (S?.codigo === aviso.sala) { if (aviso.tipo === 'fala') mostraChat(); else app.mostraSala(); } else if (!S && /^[A-Z0-9]{6}$/.test(aviso.sala || '')) { convite = aviso.sala; pinta(); app.mostraSala(); } });
  function chegouFala(antes, r) { const l = r.chat.filter(m => !m.minha && !antes.chat.some(x => x.id === m.id) && m.t > (antes.chat.at(-1)?.t || 0)); if (l.length) toca2(); if (l.length && !conversaAberta() && !document.querySelector('dialog[open]')) avisa(umaLinha(l.at(-1)).slice(0, 90), 'Responder', mostraChat, 6000); }
  const horaDe = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  function pintaChat() {
    if (!S || !conversaAberta()) return; const u = conversa.querySelector('.conversa'), noFim = u.scrollHeight - u.scrollTop - u.clientHeight < 60, chave = JSON.stringify([S.chat.map(m => m.id), S.pode.fala]); marcaLido(); if (u.dataset.chave === chave) return; u.dataset.chave = chave;
    u.replaceChildren(...S.chat.length ? S.chat.map((m, i) => { const li = cria('li', '', m.minha ? 'minha' : ''), a = S.chat[i - 1]; if (!m.minha && !(a && a.nome === m.nome && !a.minha && m.t - a.t < 3e5)) { const q = cria('b'); q.append(rostoDe(m.nome), m.nome); li.append(q); } const p = cria('p', m.texto); p.append(cria('small', horaDe(m.t))); li.append(p); if (m.minha || S.manda) p.onclick = () => { if (String(getSelection())) return; const x = li.querySelector('.apagaFala'); if (x) x.remove(); else li.append(botao('Apagar', 'apagaFala', () => manda('apaga', { id: m.id }), 'Apagar esta mensagem para todos')); }; return li; }) : [cria('li', 'Ninguém escreveu ainda.', 'nota')]);
    conversa.querySelector('form').hidden = !S.pode.fala; conversa.querySelector('.semFala').hidden = S.pode.fala; if (noFim || S.chat.at(-1)?.minha) u.scrollTop = u.scrollHeight;
  }
  function mostraChat() {
    if (!S || conversaAberta()) return; conversa = folha('Chat da sala', `${S.nome}. Quem está na sala lê e escreve aqui.`, ['Fechar']); conversa.classList.add('salaConversa'); const u = cria('ul', '', 'conversa'), f = cria('form', '', 'falaForm'), i = cria('textarea'), b = cria('button', 'Enviar', 'pil forte'), c = conversa; u.setAttribute('aria-live', 'polite'); Object.assign(i, { rows: 1, maxLength: 500, placeholder: 'Mensagem', enterKeyHint: 'send', value: rascunho }); i.setAttribute('aria-label', 'Mensagem');
    const cresce = () => { rascunho = i.value; i.style.height = 'auto'; i.style.height = `${Math.min(120, i.scrollHeight + 2)}px`; }; i.oninput = cresce; i.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); f.requestSubmit(); } }; b.onpointerdown = e => e.preventDefault(); // o teclado do celular continua aberto depois de enviar
    f.onsubmit = async e => { e.preventDefault(); const texto = i.value.trim(); if (!texto) return; i.value = ''; cresce(); const r = await manda('fala', { texto }); if (!r || r.erro) { if (!i.value) { i.value = texto; cresce(); } erro.textContent = r?.erro ? DIZ[r.erro] || 'Não enviou. Tente de novo.' : ''; } else erro.textContent = ''; };
    const erro = cria('p', '', 'salaErro'); erro.setAttribute('role', 'alert'); f.append(i, b); c.lastChild.before(u, cria('p', 'Quem criou a sala deixou o chat só para leitura.', 'nota semFala'), f, erro); c.addEventListener('close', () => { pinta(); }); pintaChat(); u.scrollTop = u.scrollHeight; pinta(); cresce(); if (matchMedia('(hover:hover)').matches && S.pode.fala) i.focus();
  }
  let rascunho = '';
  /* Os repertórios do portal. Cada música é uma ficha com letra e cifra; quando alguém envia o áudio dela, vira uma música da sala */
  const fichas = new Map(), fechados = new Set(); let espera = le('salaEspera', {}); const poeEspera = (id, x) => { const { [id]: _, ...l } = espera; guarda('salaEspera', espera = x ? { ...l, [id]: x } : l); }, daqui = f => Object.entries(espera).find(([, x]) => x.c === S.codigo && x.ficha.id === f)?.[0];
  let ajuda = null; // o que o ADM ganha com o Ajudante dele (ajudantetela.js). Para os outros, fica vazio
  const estadoDaFicha = f => { if (f.link) return ''; const puxando = ajuda?.diz(f.id); if (puxando) return puxando; if (subindo?.ficha === f.id) return `${subindo.diz}${subindo.feito == null ? '' : `: ${Math.round(subindo.feito * 100)}%`}`; const id = daqui(f.id), a = id && app.andamento(id); return a && !['pronta', 'erro'].includes(a) ? a : a === 'erro' ? 'A separação parou. Veja acima.' : f.venceu ? 'Saiu da internet. Envie a música de novo' : 'Upload de música pendente'; };
  const dizFichas = () => { if (S) for (const e of raiz.querySelectorAll('[data-ficha]')) { const f = S.reps.flatMap(r => r.musicas).find(m => m.id === e.dataset.ficha), t = f && estadoDaFicha(f); if (t && e.textContent !== t) e.textContent = t; } };
  // A música que saiu de uma ficha ficou pronta: vai sozinha para a sala
  function cuidaFichas() { dizFichas(); if (subindo || !S) return; for (const [id, x] of Object.entries(espera)) { if (x.c !== S.codigo) continue; const a = app.andamento(id); if (!a) poeEspera(id, null); else if (a === 'pronta') { poeEspera(id, null); poeMusica(app.musicas().find(m => m.id === id), x.ficha); return; } } }
  // Só diz que atualizou quando a leitura é de agora, e conta o que veio de diferente
  const oQueMudou = ({ em, mudaram = [], sairam = [], semNome = 0 }) => {
    const hora = horaDe(em), diz = l => l.length > 3 ? `${l.slice(0, 2).join(', ')} e mais ${l.length - 2}` : junta(l), f = [mudaram.length && `Mudou: ${diz(mudaram)}.`, sairam.length && `Saiu: ${diz(sairam)}.`, semNome && `${semNome === 1 ? '1 música veio' : `${semNome} músicas vieram`} sem nome: toque nela para escrever.`].filter(Boolean);
    return [f.length ? `Ágape lido às ${hora}. ${f.join(' ')}` : `Ágape lido às ${hora}. Nenhuma música deste repertório mudou lá.`, 'Certo', () => {}, 9000];
  };
  function umRepertorio(r) {
    const d = cria('details', '', 'salaRep'), s = cria('summary'), t = cria('span'), faltam = r.musicas.filter(m => !m.link).length, dia = r.data ? new Date(`${r.data}T12:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : ''; d.open = !fechados.has(r.id); d.ontoggle = () => { d.open ? fechados.delete(r.id) : fechados.add(r.id); };
    t.append(cria('b', r.nome), cria('small', [dia, `${r.musicas.length} ${r.musicas.length === 1 ? 'música' : 'músicas'}`, faltam ? `${faltam} sem áudio` : 'todas prontas'].filter(Boolean).join(', '))); s.append(t); let bloco = ''; const daAjuda = ajuda?.repertorio(r);
    const u = lista(r.musicas.flatMap(m => {
      const a = botao('', 'abre', () => { m.link ? abreDaSala(S.musicas.find(x => x.link === m.link)) : abreFicha(m); }, m.link ? `${fone ? 'Abrir só aqui' : 'Abrir para todos'}: ${m.titulo}` : `Ver a ficha: ${m.titulo}`), sub = cria('small', m.link ? [m.artista, 'pronta para tocar'].filter(Boolean).join(', ') : estadoDaFicha(m)), li = cria('li');
      if (!m.link) { sub.className = 'pendente'; sub.dataset.ficha = m.id; } if (S.toque?.musica === m.link && m.link) a.setAttribute('aria-current', 'true'); const oTom = cria('i', m.tom || '', `ladrilho tom${m.link ? '' : ' falta'}`); if (!m.tom) oTom.innerHTML = desenho('nota'); else { oTom.setAttribute('role', 'img'); oTom.setAttribute('aria-label', `Tom ${m.tom}`); } const t = cria('span'); t.append(cria('b', m.titulo), sub); a.append(oTom, t); const quem = m.versoes && [assinada(versaoDe(m, m.vale)), m.versoes.length > 1 && `${m.versoes.length} cifras para escolher`].filter(Boolean).join('. '); if (quem) t.append(cria('small', quem)); li.append(a); li.append(botao(m.link || !(S.pode.poe && app.quem()) ? 'Cifra' : 'Enviar', '', () => abreFicha(m), m.link ? `Ver a letra e a cifra de ${m.titulo}` : `Enviar a música ${m.titulo}`));
      const b = m.bloco && m.bloco !== bloco ? [cria('li', bloco = m.bloco, 'salaBloco')] : []; return [...b, li];
    })); d.append(s, ...daAjuda ? [daAjuda] : [], u);
    if (S.manda || podeTrazer()) { const pe = cria('div', '', 'salaPe'), quando = new Date(r.em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); pe.append(cria('small', `Lido do Ágape em ${quando}`)); if (podeTrazer()) { const b = botao('Atualizar', '', async () => { b.disabled = true; b.textContent = 'Lendo'; const x = await manda('repertorio', { id: r.id }); b.disabled = false; b.textContent = 'Atualizar'; if (x?.lido) { fichas.clear(); avisa(...oQueMudou(x.lido)); } else if (!x?.erro) avisa('Não consegui ler o Ágape Music agora. Tente de novo.', 'Entendi', () => {}, 6000); }, `Atualizar ${r.nome}`); pe.append(b); } if (S.manda) pe.append(botao('Tirar', '', () => folha(`Tirar "${r.nome}" da sala?`, 'As fichas saem para todos. As músicas já enviadas continuam em Outras músicas. No Ágape Music nada muda.', ['Tirar', () => manda('tiraRep', { id: r.id }), 'bt claro perigo'], ['Cancelar']), `Tirar ${r.nome}`)); d.append(pe); }
    return d;
  }
  async function trazRepertorio() {
    const j = folha('Trazer do Ágape Music', 'Buscando os repertórios', ['Cancelar']), diz = j.querySelector('.nota'); diz.setAttribute('role', 'status');
    try {
      const { repertorios: l } = await pede('portal', { codigo: S.codigo, passe }); if (!j.isConnected || !S) return; diz.textContent = l.length ? 'As músicas entram na sala com tom, letra e cifra. Depois é só enviar o áudio de cada uma.' : 'Não há repertórios no portal agora.';
      const u = lista(l.map(r => { const a = botao('', 'abre', async () => { for (const b of u.querySelectorAll('button')) b.disabled = true; diz.textContent = `Trazendo ${r.nome}`; const x = await manda('repertorio', { id: r.id }); if (x && !x.erro) { fichas.clear(); fechados.delete(r.id); return j.close(); } diz.textContent = explica({ codigo: x?.erro }); for (const b of u.querySelectorAll('button')) b.disabled = false; }), dia = r.data ? new Date(`${r.data}T12:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : ''; a.append(cria('b', r.nome), cria('small', [dia, `${r.quantas} ${r.quantas === 1 ? 'música' : 'músicas'}`, S.reps.some(y => y.id === r.id) && 'já está na sala, toque para atualizar'].filter(Boolean).join(', '))); const li = cria('li'); li.append(a); return li; })); u.classList.add('salaEscolhe'); j.lastChild.before(u);
    } catch (e) { console.warn(e); diz.textContent = explica(e); }
  }
  async function abreFicha(m) {
    const j = folha(m.titulo, [m.artista, m.tom && `Tom ${m.tom}`, m.bpm && `${m.bpm} BPM`].filter(Boolean).join(', ') || 'Ágape Music', ['Fechar']), corpo = cria('div', '', 'salaFicha'), fim = j.lastChild, texto = cria('div', '', 'fTexto'), quais = cria('div', '', 'fQuais'); j.classList.add('fichaAberta'); texto.append(cria('p', 'Abrindo a letra e a cifra', 'nota')); corpo.append(quais, texto); fim.before(corpo);
    let f; try { f = await pegaFicha(m.id); } catch (e) { console.warn(e); texto.replaceChildren(cria('p', explica(e), 'salaErro')); return; } if (!j.isConnected || !S) return;
    fichaViva = asCifras(m.id, f, texto, quais);
    const { video } = f, levar = () => queVale(f, umaFicha(m.id)), acoes = cria('div', '', 'fAcoes'), ocupada = subindo?.ficha === m.id || !!daqui(m.id); if (linkDoVideo(video)) acoes.append(Object.assign(cria('a', 'Abrir no YouTube', 'fLink'), { href: linkDoVideo(video), target: '_blank', rel: 'noopener' }));
    if (!m.link && ocupada) acoes.prepend(cria('p', 'Esta música está sendo preparada neste aparelho. Ela entra na sala sozinha.', 'nota'));
    else if (!m.link && S.pode.poe && app.quem()) {
      const tem = app.comFicha(f), l = cria('label', 'Enviar a música (MP3 ou MP4)', tem ? 'bt claro' : 'bt'), i = Object.assign(cria('input', '', 'some'), { type: 'file', accept: 'audio/*,video/*,.mp3,.m4a,.wav,.flac,.aac,.mp4,.mov' }); l.append(i); l.tabIndex = 0; l.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); i.click(); } };
      i.onchange = () => { const a = i.files[0]; if (!a) return; ajuda?.desiste(m.id); const leva = levar(); j.close(); poeEspera(app.separa(a, leva), { c: S.codigo, ficha: leva }); pinta(); avisa(`Separando "${m.titulo}". Ela entra na sala sozinha.`, 'Certo', () => {}, 6000); };
      acoes.prepend(cria('p', m.venceu ? 'O áudio ficou 7 dias na internet e saiu. Envie de novo.' : 'Falta o áudio. O app separa as trilhas neste aparelho e coloca na sala sozinho. Deixe o app aberto até terminar.', 'nota'), ...tem ? [botao('Usar a que já separei', 'bt', () => { j.close(); poeMusica(tem, levar()); })] : [], l, botao('Escolher outra já separada', 'fLink', () => { j.close(); escolhe(levar()); })); const daAjuda = ajuda?.ficha(m, f, levar, j); if (daAjuda) l.after(daAjuda);
    } else if (!m.link) acoes.prepend(cria('p', S.pode.poe ? 'Falta o áudio desta música. Para enviar, entre com o seu login.' : 'Falta o áudio desta música. Quem pode colocar músicas na sala envia.', 'nota'));
    corpo.prepend(acoes); if (m.falta && podeTrazer()) corpo.prepend(daNome(m, j));
  }
  // O Ágape mandou a música sem nome. Quem pode trazer repertórios escreve aqui, e o app procura no Ágape a que tem esse nome
  const FALTA = { cadastro: 'O Ágape não mandou o cadastro desta música, só o código dela.', apagada: 'O cadastro desta música está apagado no Ágape.', titulo: 'O cadastro desta música está sem título no Ágape.', outra: 'No Ágape, o repertório aponta para um cadastro que não existe mais. Usei a música de lá com o mesmo nome.' };
  function daNome(m, j) {
    const d = cria('div', '', 'fNome'), i = campo({ value: m.titulo === 'Música sem nome' ? '' : m.titulo, maxLength: 90, required: true, placeholder: 'Como ela se chama no Ágape' });
    d.append(cria('p', `${FALTA[m.falta] || ''} Código: ${m.id}`, 'nota'), ...m.pista ? [cria('small', `Detalhe: ${m.pista}`, 'nota')] : [], formulario(m.falta === 'outra' ? 'Trocar o nome' : 'Salvar o nome', [['Nome da música', i]], async () => {
      const x = await manda('nomeia', { ficha: m.id, nome: i.value.trim() }); if (!x?.lido) throw Object.assign(new Error('nome'), { codigo: x?.erro }); fichas.clear(); j.close(); const n = umaFicha(m.id);
      avisa(n?.falta === 'outra' ? `Achei "${n.titulo}" no Ágape${n.texto ? ', com a letra ou a cifra' : ', sem letra e sem cifra'}.` : `Nome salvo. Não achei "${n?.titulo || i.value}" no Ágape com letra e cifra.`, 'Certo', () => {}, 9000);
    }, 'bt claro')); return d;
  }
  /* A cifra que vale na sala. O portal pode mandar mais de uma por música, com quem assinou cada uma; a mais votada vale para todos */
  const umaFicha = id => S?.reps.flatMap(r => r.musicas).find(m => m.id === id), lidaEm = id => Math.max(0, ...S.reps.filter(r => r.musicas.some(m => m.id === id)).map(r => r.em));
  async function pegaFicha(id) { const em = lidaEm(id), g = fichas.get(id); if (g?.em === em) return g.f; const { ficha: f } = await pede('ficha', { codigo: S.codigo, passe, id }); fichas.set(id, { em, f }); return f; }
  const textoDa = (f, v) => f.versoes?.find(x => x.id === v)?.cifra || f.cifra, queVale = ({ versoes, video, ...f }, m) => ({ ...f, cifra: textoDa({ versoes, ...f }, m?.vale) }), versaoDe = (m, id) => m?.versoes?.find(v => v.id === id);
  const nomes = l => l.length > 3 ? `${l.slice(0, 2).join(', ')} e mais ${l.length - 2}` : junta(l), assinada = v => v?.assinou.length ? `Assinada por ${nomes(v.assinou)}` : '', nomeDa = (m, v) => v.autor ? `Cifra de ${v.autor}` : `Cifra ${m.versoes.indexOf(v) + 1}`;
  const sobreCifra = id => { const m = umaFicha(id); return m?.versoes ? m.versoes.length > 1 ? `Escolher a cifra (${m.versoes.length})` : assinada(versaoDe(m, m.vale)) : ''; };
  // A música aberta mostra sempre a cifra que vale na sala, mesmo quando ela muda no meio do ensaio
  let posta = '', lendo = false, denovo = 0;
  async function cuidaCifra() {
    const e = app.estado(), x = e.aberta && !e.ocupado && S.musicas.find(x => x.ficha && app.localDe(x) === e.id), m = x && umaFicha(x.ficha); if (!m || lendo || Date.now() < denovo) return;
    const chave = [e.id, m.id, lidaEm(m.id), m.vale].join(' '); if (chave === posta) return app.dizCifra(sobreCifra(m.id)); lendo = true;
    try { const f = await pegaFicha(m.id); if (!S || app.estado().id !== e.id || app.estado().ocupado) return; const mudou = app.poeFicha(e.id, queVale(f, m)); if (mudou && posta.startsWith(`${e.id} `)) { const v = versaoDe(m, m.vale); avisa(v && m.versoes.length > 1 ? `Na sala, agora vale a c${nomeDa(m, v).slice(1)}` : 'A cifra desta música foi atualizada', 'Certo', () => {}, 5000); } posta = chave; }
    catch (e) { console.warn(e); denovo = Date.now() + 1e4; } finally { lendo = false; }
  }
  // As cifras de uma ficha: tocar mostra o texto, Votar escolhe. Muda sozinha enquanto está aberta
  let fichaViva = null;
  function asCifras(id, f, texto, caixa) {
    let ve = umaFicha(id)?.vale, tocou = false, era = '', eraTexto = null;
    const pintaTexto = m => { const t = m.versoes ? textoDa(f, ve) : f.cifra; if (t === eraTexto) return; eraTexto = t; const g = { ...f, cifra: t }; texto.replaceChildren(...t || f.letra ? app.desenhaFicha(g, f.tom) : [cria('p', 'Esta música está sem letra e sem cifra no Ágape Music.', 'nota')]); };
    const pintaTudo = () => {
      const m = umaFicha(id); if (!m) return; if (!tocou || !versaoDe(m, ve)) ve = m.vale; pintaTexto(m); if (!m.versoes) return caixa.replaceChildren(); const d = JSON.stringify([m.versoes, m.votos, m.vale, m.meu, ve]); if (d === era) return; era = d;
      if (m.versoes.length < 2) return caixa.replaceChildren(cria('p', assinada(m.versoes[0]) || 'Ninguém assinou esta cifra no Ágape Music.', 'nota'));
      caixa.replaceChildren(cria('h3', 'Qual cifra vale na sala?'), cria('p', 'A mais votada vale para todos. No empate, fica a que vale no Ágape Music.', 'nota'), lista(m.versoes.map(v => {
        const n = m.votos[v.id], meu = m.meu === v.id, a = botao('', 'abre', () => { ve = v.id; tocou = true; pintaTudo(); }, `Ver a ${nomeDa(m, v)}`), li = cria('li'), dia = v.em ? new Date(v.em).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : ''; a.setAttribute('aria-pressed', ve === v.id);
        a.append(cria('b', nomeDa(m, v)), cria('small', [dia, assinada(v) || 'Sem assinatura'].filter(Boolean).join('. ')), cria('small', [v.id === m.vale && 'Vale na sala', n && `${n} ${n === 1 ? 'voto' : 'votos'}`].filter(Boolean).join(', '), 'vale')); const b = botao(meu ? 'Meu voto' : 'Votar', meu ? 'meu' : '', async () => { ve = v.id; tocou = true; b.disabled = true; await manda('vota', { ficha: id, versao: meu ? '' : v.id }); b.disabled = false; pintaTudo(); }, meu ? `Tirar o meu voto da ${nomeDa(m, v)}` : `Votar na ${nomeDa(m, v)}`); b.setAttribute('aria-pressed', meu); li.append(a, b); return li;
      })));
    }; pintaTudo(); return () => { if (!caixa.isConnected) fichaViva = null; else pintaTudo(); };
  }
  const idDoVideo = v => /(?:v=|youtu\.be\/|embed\/|shorts\/|live\/)([\w-]{11})/.exec(v || '')?.[1] || (/^[\w-]{11}$/.test(v || '') ? v : '');
  const linkDoVideo = v => /^[\w-]{11}$/.test(idDoVideo(v)) ? `https://www.youtube.com/watch?v=${idDoVideo(v)}` : '';
  function convida() {
    const link = `${location.origin}/?sala=${S.codigo}`, texto = `🎶 Entre na minha sala de ensaio "${S.nome}" no Ensaio RBK. Vamos tocar a mesma música, ao mesmo tempo.\n\n${link}\n\nSe o app já está na sua tela, abra por ele, toque em Sala de ensaio e use o código ${mostraCodigo(S.codigo)}`;
    const j = folha('Convidar para a sala', 'Quem tem o link ou o código entra na sala.', ['Fechar']), zap = Object.assign(cria('a', 'Enviar pelo WhatsApp', 'bt'), { href: paraZap(texto), target: '_blank', rel: 'noopener' }), caixa = cria('div', '', 'senhaNova'), copia = botao('Copiar o link', 'bt claro', async () => { try { await navigator.clipboard.writeText(link); copia.textContent = 'Copiado'; } catch { copia.textContent = link; } });
    caixa.append(cria('small', 'Código da sala'), cria('b', mostraCodigo(S.codigo))); const fim = j.lastChild; fim.before(caixa, zap, copia);
    if (!noPc() && navigator.share) fim.before(botao('Enviar por outro app', 'bt claro', () => navigator.share({ text: texto }).catch(() => {})));
    if (app.quem()) { const i = campo({ autocapitalize: 'none', spellcheck: false, required: true }), f = formulario('Chamar', [['Ou chame pelo login de quem usa o app', i]], async () => { const r = await pede('chama', { codigo: S.codigo, passe, login: i.value }); if (r) { f.querySelector('.salaErro').textContent = 'Chamado. O convite aparece no app da pessoa, em Sala de ensaio.'; i.value = ''; } }, 'bt claro'); fim.before(f); }
  }
  function escolhe(ficha) {
    const l = app.musicas().filter(m => !m.privada); if (!l.length) return folha('Nenhuma música pronta', 'Separe uma música em Meu estudo. Depois ela aparece aqui para colocar na sala.', ['Entendi']);
    const j = folha('Colocar na sala', 'Só quem está na sala consegue abrir. As trilhas ficam 7 dias na internet, trancadas, e saem antes se você tirar a música da sala.', ['Cancelar']), u = lista(l.map(m => { const a = botao('', 'abre', () => { j.close(); poeMusica(m, ficha); }); a.append(cria('b', app.titulo(m))); const li = cria('li'); li.append(a); return li; })); u.classList.add('salaEscolhe'); j.lastChild.before(u);
  }
  async function poeMusica(m, ficha) {
    if (subindo || !S) return; const c = S.codigo; subindo = { titulo: app.titulo(m), ficha: ficha?.id, diz: 'Preparando as trilhas', feito: null }; pinta();
    try {
      if (ficha) app.poeFicha(m.id, ficha); const { link, ...posta } = await app.sobe(m.id, (d, f) => { if (!subindo) return; subindo.diz = d; subindo.feito = f; dizFichas(); const li = $('#salaSobe'); if (!li) return; li.querySelector('small').textContent = d; const p = li.querySelector('progress'); if (f == null) p.removeAttribute('value'); else p.value = f; });
      guarda('salaMinhas', Object.fromEntries([...Object.entries(le('salaMinhas', {})).slice(-60), [link, m.id]])); if (S?.codigo === c) await manda('musica', { link, ...posta, ...ficha && { ficha: ficha.id } });
    } catch (e) { console.warn(e); avisa(e.codigo ? explica(e) : e.message && e.name !== 'Error' && e.name !== 'TypeError' ? e.message : 'Não consegui colocar a música na sala. Tente de novo.', 'Entendi', () => {}); } finally { subindo = null; pinta(); }
  }
  pinta(); busca();
  return {
    poeAjuda(faz) { ajuda = faz({ sala: () => S, pinta, dizFichas, pegaFicha, umaFicha, poeEspera, queVale, linkDoVideo, prontas: app.musicas, podeEnviar: () => S.pode.poe && !!app.quem(), noCaminho: id => subindo?.ficha === id || !!daqui(id) }); pinta(); },
    mudouAjuda: () => ajuda?.mudou(),
    baixa: async link => ({ ...await pede('baixa', { codigo: S.codigo, passe, link }), livre: S.manda }), veste, sobreCifra, abreFicha: id => { const m = umaFicha(id); if (m) abreFicha(m); },
    segue, toque, mandaTrilhas, negado: () => avisa(DIZ.naomanda, 'Entendi', () => {}, 4000), agora, atual, busca, convite: () => convite, volta: () => le('salaAtual', ''), dentro: () => !!S, calada: () => calada,
    solta() { if (segue()) { solto = true; pintaBarra(); } }, junta() { if (solto) { solto = false; aplica(); return true; } return false; }, travou() { travado = true; pintaBarra(); }, travado: () => travado, destrava() { if (travado) { travado = false; pintaBarra(); } }, confere: () => { conta(); aplica(); },
  };
}
