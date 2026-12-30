// A área de ADM: quem entrou, de onde, o que fez, e os acessos de usuário e de visitante. O servidor confere o ADM em cada pedido; esta tela só mostra.
import { entraPistas, cria, pede, explica, campo, formulario, duasSenhas, faltam } from './acesso.js';
import { pinga, explicaAjudante, chaveGuardada, guardaChave } from './ajudante.js';
import { SemLink, paraZap } from './envia.js';
import { prepara, fazLink } from './remessa.js';
import { abreFaixas } from './cofre.js';
import { comIcone, icone, ladrilho, rosto } from './pista.js';
const $ = s => document.querySelector(s), SITE = location.origin;
let dados = null, linhas = [], dias = 7, aba = 'painel', busca = '', filtro = 'todos', quemFez = '', oQue = '', lidoEm = 0, diaVisto = null; const abertos = new Set(['quem']), vistos = new Set(); // abertos: os grupos de Ajustes; vistos: as atividades com os detalhes à mostra
const ABAS = { painel: 'Painel', pessoas: 'Pessoas', registro: 'Registro', ajustes: 'Ajustes' };
const DESENHO = { painel: 'painel', pessoas: 'pessoas', registro: 'registro', ajustes: 'ajustes' };
const TIPO = { adm: 'ADM', usuario: 'Usuário', visitante: 'Visitante' };
const FEZ = { entrou: 'Entrou', saiu: 'Saiu', recusado: 'Entrada recusada', abriu: 'Abriu o app', separou: 'Separou', ouviu: 'Ouviu', baixou: 'Baixou', letra: 'Gerou a letra', autoral: 'Pôs trilha autoral em', enviou: 'Enviou por link', link: 'Link aberto', demo: 'Abriu a demonstração', senha: 'Mudou a senha', adm: 'Mexeu no ADM', instalou: 'Instalou no celular', estudou: 'Estudou com o vídeo', trouxe: 'Trouxe do portal', sala: 'Sala de ensaio', drive: 'Google Drive' };
// O desenho e a cor de cada coisa que se faz no app
const COMO = { separou: ['painel', 'bateria'], ouviu: ['nota', 'piano'], estudou: ['tela', 'piano'], baixou: ['baixa', 'guitarra'], letra: ['texto', 'baixo'], autoral: ['voz', 'baixo'], enviou: ['manda', 'guitarra'], link: ['elo', 'guitarra'], demo: ['estrela', 'guitarra'], sala: ['sala', 'baixo'], trouxe: ['texto', 'piano'], drive: ['nuvem', 'piano'], recusado: ['barra', 'bateria'], senha: ['chave', 'outros'], adm: ['ajustes', 'outros'], instalou: ['baixa', 'voz'], abriu: ['porta', 'voz'], entrou: ['porta', 'voz'], saiu: ['porta', 'outros'] };
const hora = t => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), dia = t => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const hoje = t => new Date(t).toDateString() === new Date().toDateString(), quando = t => !t ? 'nunca entrou' : hoje(t) ? `hoje, ${hora(t)}` : `${dia(t)}, ${hora(t)}`;
const venceu = p => p.ate && p.ate < dados.agora, naHora = p => p.ultimo > dados.agora - 24e4 && !p.bloqueada && !venceu(p);
const fora = p => dados.config.restrito && p.tipo !== 'adm' && !p.cliente;
const estado = p => p.bloqueada ? ['Banido', 'nao'] : fora(p) ? ['Fora do modo clientes', 'nao'] : venceu(p) ? ['Venceu', 'nao'] : naHora(p) ? ['No app agora', 'ja'] : !p.ultimo ? ['Não entrou ainda', ''] : p.ate ? [faltam(p.ate), ''] : ['', ''];
const linha = (b, s, marca = ['', ''], faz) => { const li = cria('li'), l = cria(faz ? 'button' : 'div', '', 'item'), t = cria('span'); t.append(cria('b', b), cria('small', s)); l.append(t); if (marca[0]) l.append(cria('span', marca[0], `marca ${marca[1]}`)); if (faz) l.onclick = faz; li.append(l); return li; };
const lista = (itens, vazia) => { if (!itens.length) return cria('p', vazia, 'vazia'); const u = cria('ul', '', 'linhas'); u.append(...itens); return u; };
const quadro = (titulo, corpo) => { const s = cria('section'); s.append(cria('h2', titulo), corpo); return s; };
const inicioDoDia = t => new Date(t).setHours(0, 0, 0, 0), ha = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? 'agora' : m < 60 ? `há ${m} min` : m < 360 ? `há ${Math.round(m / 60)} h` : hoje(t) ? hora(t) : `${dia(t)}, ${hora(t)}`; };
const nomeDoDia = t => { const n = Math.round((inicioDoDia(Date.now()) - inicioDoDia(t)) / 864e5); return n === 0 ? 'Hoje' : n === 1 ? 'Ontem' : new Date(t).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' }).replace(/^./, c => c.toUpperCase()); };
// Uma atividade em uma linha: quem, o que fez e quando. O IP e o aparelho aparecem ao tocar
const fato = (l, noDia = false) => {
  const li = cria('li', '', l.a === 'recusado' ? 'fato alarme' : 'fato'), b = cria('button', '', 'item', { type: 'button' }), t = cria('span'), f = cria('b', l.n || 'Sem senha'), mais = cria('div', '', 'fatoMais'), chave = `${l.t} ${l.p} ${l.a}`, abreFecha = sim => { mais.hidden = !sim; b.setAttribute('aria-expanded', sim); }, p = dados.pessoas.find(p => p.id === l.p);
  f.append(cria('span', ` ${(FEZ[l.a] || l.a).replace(/^./, c => c.toLowerCase())}`)); t.append(f); if (l.x) t.append(cria('small', l.x)); b.append(ladrilho(...COMO[l.a] || ['nota', 'outros']), t, cria('span', noDia ? hora(l.t) : ha(l.t), 'hora'));
  mais.append(cria('small', [`${dia(l.t)}, ${hora(l.t)}`, l.c, l.ip && `IP ${l.ip}`, l.ap].filter(Boolean).join(', '))); if (p) { const v = cria('button', 'Ver a pessoa', 'pil', { type: 'button' }); v.onclick = () => abre(p.id); mais.append(v); }
  b.onclick = () => { const sim = mais.hidden; sim ? vistos.add(chave) : vistos.delete(chave); abreFecha(sim); }; abreFecha(vistos.has(chave)); li.append(b, mais); return li;
};
const umaPessoa = (p, sub, marca = estado(p)) => { const li = cria('li'), b = cria('button', '', 'item', { type: 'button' }), t = cria('span'); t.append(cria('b', p.nome), cria('small', sub)); b.append(rosto(p.nome, naHora(p)), t); if (marca[0]) b.append(cria('span', marca[0], `marca ${marca[1]}`)); b.onclick = () => abre(p.id); li.append(b); return li; };
const titulo = (nome, sub, ...fim) => { const d = cria('div', '', 'admTitulo'), t = cria('div'); t.append(cria('h2', nome), ...sub ? [cria('p', sub)] : []); d.append(t, ...fim); return d; }, criar = () => { const b = comIcone(cria('button', 'Criar acesso', 'bt'), 'mais'); b.onclick = novaPessoa; return b; };
const vai = (qual, faz) => { faz?.(); aba = qual; pinta(); scrollTo(0, 0); };
const falhou = e => { if (['entrar', 'bloqueada', 'desligado', 'venceu', 'soadm', 'trocar'].includes(e.codigo)) return porta(e.codigo); if (!e.codigo) console.warn(e); $('#admDiz').textContent = explica(e); };

async function atualiza() { try { const n = dias, [d, r] = await Promise.all([pede('painel'), pede('registro', { dias: n })]); dados = d; linhas = r.linhas; lidoEm = Date.now(); $('#admDiz').textContent = ''; pinta(); } catch (e) { falhou(e); } }
function pinta() {
  $('#admAbas').replaceChildren(...Object.entries(ABAS).map(([k, n]) => { const b = comIcone(cria('button'), DESENHO[k]); b.append(cria('span', n)); b.setAttribute('aria-pressed', aba === k); b.onclick = () => { if (k === 'painel' && dias < 7) { dias = 7; aba = k; return atualiza(); } vai(k); }; return b; }));
  const foco = document.activeElement?.id, onde = foco && document.activeElement.selectionStart; const lado = $('.fichas')?.scrollLeft || 0; $('#admTela').replaceChildren(...{ painel, pessoas, registro, ajustes }[aba]()); if ($('.fichas')) $('.fichas').scrollLeft = lado; if (foco) { const f = document.getElementById(foco); f?.focus(); if (onde != null) try { f.setSelectionRange(onde, onde); } catch {} }
}
function painel() {
  const ps = dados.pessoas, agora = ps.filter(naHora), n = cria('div', '', 'numeros'), eu = (() => { try { return JSON.parse(localStorage.getItem('ensaio-acesso'))?.nome || ''; } catch { return ''; } })(), h = new Date().getHours();
  const num = (v, t, desenho, cor, faz) => { const d = cria('button', '', '', { type: 'button' }), x = cria('span'); x.append(cria('b', String(v)), cria('span', t)); d.append(ladrilho(desenho, cor), x); d.onclick = faz; return d; }, soEles = f => () => vai('pessoas', () => { filtro = f; busca = ''; });
  n.append(num(agora.length, 'no app agora', 'toca', 'piano', soEles('agora')), num(ps.filter(p => hoje(p.ultimo)).length, 'usaram hoje', 'pessoas', 'voz', soEles('hoje')), num(ps.reduce((s, p) => s + p.separou, 0), 'músicas separadas', 'painel', 'bateria', () => vai('registro', () => { oQue = 'separou'; quemFez = ''; })), num(ps.filter(p => p.tipo === 'visitante' && p.inicio && !venceu(p) && !p.bloqueada).length, 'visitantes no prazo', 'chave', 'guitarra', soEles('visitante')));
  const d = dados.demo, acaba = d && d.ate - Date.now() < 5 * 864e5 ? [linha('Música de demonstração', d.ate > Date.now() ? `${d.titulo}: ${faltam(d.ate)}` : `${d.titulo}: o prazo terminou`, ['Renovar', 'nao'], () => vai('ajustes', () => abertos.add('demo')))] : [], olho = [...acaba, ...ps.filter(p => p.suspeita && !p.bloqueada).map(p => umaPessoa(p, p.suspeita, ['Conferir', 'nao']))];
  const le1 = cria('button', '', 'redondoAdm', { type: 'button', title: 'Atualizar agora' }); le1.setAttribute('aria-label', 'Atualizar agora'); le1.innerHTML = icone('registro'); le1.onclick = async () => { le1.disabled = true; await atualiza(); le1.disabled = false; };
  const q = cria('div', '', 'quadros'), lado = cria('div', '', 'pilha'), meio = cria('div', '', 'pilha'), doDia = diaVisto === null ? linhas : linhas.filter(l => inicioDoDia(l.t) === diaVisto), tudo = cria('button', 'Ver todas', 'texto', { type: 'button' }); tudo.onclick = () => vai('registro', () => { quemFez = oQue = ''; });
  const ult = quadro(diaVisto === null ? 'Últimas atividades' : nomeDoDia(diaVisto), lista(doDia.slice(0, 8).map(l => fato(l, diaVisto !== null)), diaVisto === null ? 'Ainda não há atividade.' : 'Ninguém usou o app neste dia.')); ult.firstChild.append(tudo);
  if (olho.length) lado.append(Object.assign(quadro('Precisa da sua atenção', lista(olho, '')), { className: 'atencao' })); lado.append(quadro('No app agora', lista(agora.map(p => umaPessoa(p, [p.faz || 'Com o app aberto', p.cidade].filter(Boolean).join(', '), ['', ''])), 'Ninguém neste momento.'))); meio.append(quadroSemana(), ult); q.append(lado, meio);
  return [titulo(`${h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}${eu ? `, ${eu.split(' ')[0]}` : ''}`, `Atualizado às ${hora(lidoEm)}`, le1, ...ps.length < 2 ? [criar()] : []), n, q];
}
/* A semana em pistas: uma para cada coisa que se faz no app, uma coluna por dia. Tocar em um dia mostra os números e as atividades dele */
const PISTAS = [['Abriram', 'voz', ['abriu', 'entrou']], ['Separaram', 'bateria', ['separou']], ['Ouviram', 'piano', ['ouviu', 'estudou']], ['Enviaram', 'guitarra', ['enviou']]];
function quadroSemana() {
  const inicio = inicioDoDia(Date.now()), ds = Array.from({ length: 7 }, (_, i) => { const d = new Date(inicio); d.setDate(d.getDate() - 6 + i); return d.getTime(); }), c = cria('div', '', 'semana'), grade = cria('div', '', 'semGrade'), conta = PISTAS.map(([, , quais]) => ds.map(d => linhas.filter(l => quais.includes(l.a) && inicioDoDia(l.t) === d).length)); if (diaVisto !== null && !ds.includes(diaVisto)) diaVisto = null; const k = ds.indexOf(diaVisto);
  PISTAS.forEach(([nome, cor], i) => { const l = cria('div', '', 'semPista'), maior = Math.max(1, ...conta[i]), v = k < 0 ? conta[i].reduce((a, b) => a + b, 0) : conta[i][k]; l.dataset.id = cor; l.append(cria('span', nome), ...conta[i].map((n, j) => { const x = cria('i', '', k < 0 || k === j ? '' : 'longe'); x.style.setProperty('--v', n / maior); x.classList.toggle('zero', !n); return x; }), cria('b', String(v))); grade.append(l); });
  const pe = cria('div', '', 'semPista semDias'); pe.append(cria('span'), ...ds.map((d, j) => { const b = cria('button', new Date(d).toLocaleDateString('pt-BR', { weekday: 'short' }).slice(0, 3), '', { type: 'button', title: PISTAS.map(([n], i) => `${n}: ${conta[i][j]}`).join('\n') }); b.setAttribute('aria-pressed', j === k); b.setAttribute('aria-label', `${nomeDoDia(d)}. ${PISTAS.map(([n], i) => `${n} ${conta[i][j]}`).join(', ')}`); b.onclick = () => { diaVisto = j === k ? null : d; pinta(); }; return b; }), cria('b')); grade.append(pe);
  c.append(grade); const s = quadro('A semana', c); s.firstChild.append(cria('small', k < 0 ? 'vezes em 7 dias' : nomeDoDia(diaVisto))); return s;
}
const FILTROS = [['todos', 'Todos', () => true], ['agora', 'No app agora', p => naHora(p)], ['hoje', 'Hoje', p => hoje(p.ultimo)], ['usuario', 'Usuários', p => p.tipo === 'usuario'], ['cliente', 'Clientes', p => p.cliente], ['visitante', 'Visitantes', p => p.tipo === 'visitante'], ['adm', 'ADM', p => p.tipo === 'adm'], ['parado', 'Banidos e vencidos', p => p.bloqueada || venceu(p)]];
function pessoas() {
  const b = cria('div', '', 'admBusca'), i = cria('input', '', '', { id: 'admAcha', type: 'search', placeholder: 'Procurar pelo nome', value: busca }), f = cria('div', '', 'fichas'); i.setAttribute('aria-label', 'Procurar pelo nome'); i.oninput = () => { busca = i.value; pinta(); }; f.setAttribute('role', 'group'); f.setAttribute('aria-label', 'Mostrar');
  for (const [v, t, serve] of FILTROS) { const n = dados.pessoas.filter(serve).length; if (!n && v !== filtro && v !== 'todos') continue; const x = cria('button', t, 'ficha', { type: 'button' }); x.append(cria('small', String(n))); x.setAttribute('aria-pressed', v === filtro); x.onclick = () => { filtro = v; pinta(); }; f.append(x); } b.append(i);
  const serve = FILTROS.find(x => x[0] === filtro)[2], l = dados.pessoas.filter(p => serve(p) && `${p.nome} ${p.login || ''} ${p.obs || ''}`.toLowerCase().includes(busca.toLowerCase())).sort((a, b) => b.ultimo - a.ultimo || b.criado - a.criado), u = lista(l.map(p => umaPessoa(p, [p.cliente ? 'Cliente' : TIPO[p.tipo], naHora(p) && p.faz ? p.faz : quando(p.ultimo), p.separou && `${p.separou} ${p.separou === 1 ? 'separada' : 'separadas'}`].filter(Boolean).join(', '))), busca ? 'Ninguém com este nome.' : 'Ninguém aqui.'); u.classList.add('emColunas');
  return [titulo('Pessoas', `${dados.pessoas.length} ${dados.pessoas.length === 1 ? 'acesso criado' : 'acessos criados'}`, criar()), b, f, u];
}
function registro() {
  const b = cria('div', '', 'admBusca'), s = cria('select', '', '', { id: 'admQuem' }), w = cria('select', '', '', { id: 'admOque' }), f = cria('div', '', 'fichas'), c = comIcone(cria('button', 'Planilha', 'bt claro', { title: 'Baixar em uma planilha o que está na tela' }), 'baixa'); s.setAttribute('aria-label', 'Pessoa'); w.setAttribute('aria-label', 'O que fez'); f.setAttribute('role', 'group'); f.setAttribute('aria-label', 'Período');
  s.append(new Option('Todas as pessoas', ''), ...dados.pessoas.map(p => new Option(p.nome, p.id, false, p.id === quemFez)), new Option('Quem abriu um link sem senha', 'link', false, quemFez === 'link')); w.append(new Option('Tudo o que fizeram', ''), ...Object.entries(FEZ).map(([k, t]) => new Option(t, k, false, k === oQue)));
  for (const [v, t] of [[1, 'Hoje'], [7, '7 dias'], [30, '30 dias'], [90, '90 dias']]) { const x = cria('button', t, 'ficha', { type: 'button' }); x.setAttribute('aria-pressed', v === dias); x.onclick = () => { dias = v; for (const y of f.children) y.setAttribute('aria-pressed', y === x); f.classList.add('lendo'); atualiza(); }; f.append(x); }
  s.onchange = () => { quemFez = s.value; pinta(); }; w.onchange = () => { oQue = w.value; pinta(); };
  const l = linhas.filter(x => (!quemFez || (quemFez === 'link' ? !x.p : x.p === quemFez)) && (!oQue || x.a === oQue)); c.disabled = !l.length; c.onclick = () => planilha(l); b.append(s, w);
  const u = cria('div', '', 'porDia'); let ate = 100; const mostra = () => {
    const mais = cria('button', 'Mostrar mais', 'bt claro'); mais.onclick = () => { ate += 200; mostra(); }; const grupos = new Map(); for (const x of l.slice(0, ate)) { const d = inicioDoDia(x.t); grupos.set(d, [...grupos.get(d) || [], x]); }
    u.replaceChildren(...l.length ? [...grupos].map(([d, xs]) => { const q = quadro(nomeDoDia(d), lista(xs.map(x => fato(x, true)), '')); q.firstChild.append(cria('small', String(l.filter(x => inicioDoDia(x.t) === d).length))); return q; }) : [cria('p', 'Nenhum registro neste período.', 'vazia')], ...l.length > ate ? [mais] : []);
  }; mostra(); return [titulo('Registro', `${l.length} ${l.length === 1 ? 'atividade' : 'atividades'}`, c), f, b, u];
}
function planilha(l) {
  const q = v => { v = String(v ?? ''); return `"${(/^[=+\-@\t]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`; }, t = [['Dia', 'Hora', 'Nome', 'O que fez', 'Detalhe', 'Cidade', 'IP', 'Aparelho'], ...l.map(x => [new Date(x.t).toLocaleDateString('pt-BR'), hora(x.t), x.n || 'Sem senha', FEZ[x.a] || x.a, x.x, x.c, x.ip, x.ap])].map(r => r.map(q).join(';')).join('\r\n');
  const a = cria('a', '', '', { href: URL.createObjectURL(new Blob(['\ufeff' + t], { type: 'text/csv' })), download: `Registro do Ensaio RBK ${dia(Date.now()).replace('/', '-')}.csv` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
/* A abertura do app: qual das três vale para todo mundo e se ela tem som. Ver mostra a abertura aqui mesmo */
function quadroAbertura() {
  const c = cria('div'), agora = aberturaRBK.escolhida({ qual: dados.config.abertura, som: dados.config.somAbertura }), manda = async (x, i) => { i.disabled = true; try { dados.config = (await pede('abertura', x)).config; try { localStorage.setItem('ensaio-abertura', JSON.stringify({ qual: dados.config.abertura, som: dados.config.somAbertura })); } catch {} } catch (e) { falhou(e); } pinta(); };
  c.append(cria('p', 'A que você marcar vale para todo mundo. Ela aparece quando o app ou um link de música abre do zero, não quando a pessoa só sai e volta.', 'nota'));
  const tres = cria('div', '', 'aberturas'); c.append(tres);
  for (const [id, a] of Object.entries(aberturaRBK.TODAS)) {
    const f = cria('div', '', 'umaAbertura'), l = cria('label'), i = cria('input', '', '', { type: 'radio', name: 'abertura', checked: agora.qual === id }), v = cria('button', '', '', { type: 'button' });
    i.setAttribute('aria-label', a.nome); v.setAttribute('aria-label', `Ver a abertura ${a.nome}`); v.append(cria('i', '', 'simbolo')); v.insertAdjacentHTML('beforeend', `<span>${icone('toca')}Ver</span>`); l.append(i, a.nome); i.onchange = () => manda({ qual: id }, i); v.onclick = () => aberturaRBK.mostra(id, agora.som); f.append(v, l); tres.append(f);
  }
  if (aberturaRBK.TODAS[agora.qual]) c.append(cria('p', `${aberturaRBK.TODAS[agora.qual].nome}: ${aberturaRBK.TODAS[agora.qual].diz}`, 'nota'));
  const l = cria('label', '', 'chaveia'), d = cria('span', 'Som na abertura'), i = cria('input', '', '', { type: 'checkbox', checked: agora.som }); d.append(cria('small', 'Onde o aparelho deixa, toca sozinho. Onde ele barra, como no iPhone, o E espera a pessoa tocar na tela. Desmarcado, passa só a animação, sem esperar.')); l.append(d, i); i.onchange = () => manda({ som: i.checked }, i); c.append(l);
  return c;
}
/* Os ajustes: cada assunto é uma linha que já diz como está, e abre ao tocar */
function ajustes() {
  const { config } = dados, chaveia = (k, t, x) => { const l = cria('label', '', 'chaveia'), d = cria('span', t), i = cria('input', '', '', { type: 'checkbox', checked: k === 'link' ? config.link !== false : !!config[k] }); d.append(cria('small', x)); l.append(d, i); i.onchange = async () => { i.disabled = true; try { dados.config = (await pede('ajusta', { [k]: i.checked })).config; pinta(); } catch (e) { i.checked = !i.checked; falhou(e); } i.disabled = false; }; return l; };
  const grupo = (id, desenho, cor, nome, resumo, ...corpo) => { const d = cria('details', '', 'ajuste1', { id: `adm-${id}`, open: abertos.has(id) }), s = cria('summary'), t = cria('span'), c = cria('div', '', 'ajusteCorpo'); t.append(cria('b', nome), cria('small', resumo)); s.append(ladrilho(desenho, cor), t); s.insertAdjacentHTML('beforeend', icone('seta')); c.append(...corpo); d.append(s, c); d.ontoggle = () => d.open ? abertos.add(id) : abertos.delete(id); return d; };
  const t = (...ps) => { const x = cria('div'); x.append(...ps.map(p => cria('p', p, 'nota'))); return x; };
  const comoFunciona = [quadro('O que o controle barra', t('Entrar no app sem senha, com senha errada, vencida ou de alguém banido.', 'Quem você baniu ou deixou fora do Só clientes: com o app aberto, sai em até 3 minutos. Sem internet, sai quando voltar a se conectar.', 'Usar a mesma senha em mais aparelhos do que você permitiu.', 'Criar links de música sem estar com um acesso válido.')), quadro('O que ele só mostra', t('A separação acontece no aparelho de cada pessoa. O registro conta o que o app informa, e as músicas que já estão no aparelho não são apagadas quando você bane.', 'Banir atinge também os aparelhos que a pessoa usou. Em outro aparelho, ou limpando o navegador, ela só volta se receber uma senha nova.', 'A cidade vem do endereço de internet e pode errar, principalmente no 4G e no 5G.', 'Senha repassada é uma suspeita, por nome, cidade ou aparelho diferente. Não é uma prova.', 'O código do app é público. Uma pessoa com conhecimento técnico consegue montar uma cópia fora deste endereço.'))];
  const agora = aberturaRBK.escolhida({ qual: config.abertura, som: config.somAbertura }), demo = dados.demo, u = cria('div', '', 'ajustes');
  const banidos = lista(dados.banidos.map(b => { const li = linha(b.nome, `${b.aparelho}, banido em ${dia(b.t)}`), x = cria('button', 'Liberar', 'pil'); x.onclick = async () => { x.disabled = true; try { await pede('perdoa', { aparelho: b.id }); await atualiza(); } catch (e) { falhou(e); } }; li.firstChild.append(x); return li; }), 'Nenhum aparelho banido.');
  u.append(
    grupo('quem', 'chave', 'voz', 'Quem entra', config.restrito ? 'Só clientes' : config.exige ? 'Só com senha' : 'Aberto, sem pedir senha', chaveia('exige', 'Pedir senha para entrar', 'Desligado, qualquer pessoa com o endereço usa o app, e ele só registra quem tiver entrado.'), chaveia('restrito', 'Só clientes', 'Ligado, entram apenas o ADM e os usuários marcados como cliente. Visitantes e os outros usuários ficam de fora até você desligar.'), chaveia('link', 'Link de música abre sem senha', 'Quem recebe abre só aquela música, e a abertura aparece no Registro. Vale também com o Só clientes ligado.')),
    grupo('abertura', 'toca', 'bateria', 'Abertura do app', `${aberturaRBK.TODAS[agora.qual]?.nome || 'Padrão'}, ${agora.som ? 'com som' : 'sem som'}`, quadroAbertura()),
    grupo('demo', 'estrela', 'guitarra', 'Música de demonstração', demo ? `${demo.titulo}, ${faltam(demo.ate)}` : 'Nenhuma escolhida', quadroDemo()),
    grupo('portal', 'texto', 'piano', 'Repertório do portal', config.portal ? `Ligado em ${config.portal}` : 'Desligado', quadroPortal()),
    grupo('ajudante', 'tela', 'baixo', 'Ajudante RBK', chaveGuardada() ? 'Chave guardada neste navegador' : 'Sem chave neste navegador', quadroAjudante()),
    grupo('banidos', 'barra', 'bateria', 'Aparelhos banidos', dados.banidos.length ? `${dados.banidos.length} ${dados.banidos.length === 1 ? 'aparelho' : 'aparelhos'}` : 'Nenhum', banidos),
    grupo('como', 'duvida', 'outros', 'Como o controle funciona', 'O que ele barra e o que só mostra', ...comoFunciona));
  return [titulo('Ajustes', 'Toque em um assunto para abrir'), u];
}

/* As janelas */
function folha(...partes) { document.querySelector('.folha')?.remove(); const j = cria('dialog', '', 'folha'); j.append(...partes); j.onclose = () => j.remove(); document.body.append(j); j.showModal(); return j; }
const fechar = (t = 'Fechar') => { const b = cria('button', t, 'bt claro', { type: 'button' }); b.onclick = () => b.closest('dialog').close(); return b; };
// A mensagem do acesso. som: { m, link, ate } quando ela já leva uma música; a senha vai depois do #, e a música abre assim que a pessoa entra
function convite(p, senha, som) {
  const visita = p.tipo === 'visitante', entra = visita ? `#visita=${senha}` : `#login=${encodeURIComponent(p.login)}`, limpo = t => String(t || '').replaceAll('*', '').trim();
  const oi = som ? `Oi, ${p.nome}! Preparei esta música para você no Ensaio RBK, com cada instrumento separado. Este link também é o seu acesso${visita ? ' de visitante' : ''} ao app.\n\n🎶 ${[`*${limpo(som.m.nome)}*`, limpo(som.m.artista)].filter(Boolean).join(' - ')}` : `Oi, ${p.nome}! Este é o seu acesso${visita ? ' de visitante' : ''} ao Ensaio RBK, para ouvir cada instrumento separado e estudar.`;
  const prazo = visita ? `Vale por ${p.dias} ${p.dias === 1 ? 'dia' : 'dias'}, contados da primeira entrada. A senha é só sua.` : 'Na primeira entrada, você cria a sua própria senha.';
  return `${oi}\n\nAbra: ${som ? som.link : `${SITE}/`}${entra}\n${visita ? `Senha: ${senha}` : `Login: ${p.login}\nSenha provisória: ${senha}`}\n\n${prazo}${!som && comDemo() ? ` Já deixei uma música lá para você experimentar: *${limpo(comDemo().titulo)}*.` : ''}${som ? ` A música abre assim que você entrar e fica disponível até ${dia(som.ate)}. Salve no seu celular!` : ''}`;
}
const guardadas = () => { try { return JSON.parse(localStorage.getItem('ensaio-musicas')) || []; } catch { return []; } };
const comDemo = () => dados?.demo?.ate > Date.now() ? dados.demo : null;
/* A escolha de uma música guardada neste aparelho e a subida das trilhas, que só começa em sobe(). mudou() avisa a janela a cada passo.
   Nas janelas: partes (o campo e o andamento), musica() a escolhida, som() o link dela quando pronto, andando(), larga() */
function escolheMusica(rotulo, vazio, mudou) {
  const musicas = guardadas().filter(m => !m.demo && (!m.veio || m.ficou || m.ate > Date.now())), l = cria('label', rotulo), s = cria('select'), diz = cria('p', '', 'nota'), barra = cria('progress', '', '', { max: 1 }), prontas = new Map(); let corta = null, preparo = null;
  s.append(new Option(vazio, ''), ...musicas.map((m, i) => new Option([m.nome, m.artista].filter(Boolean).join(' - '), i))); l.append(s); barra.setAttribute('aria-label', 'Andamento do envio'); diz.setAttribute('role', 'status');
  const partes = cria('div', '', 'entraForm'), musica = () => musicas[s.value], eu = { partes, musica, tem: musicas.length > 0, som: () => musica() && prontas.get(musica().id), andando: () => !!corta, fala: t => { diz.textContent = t; barra.hidden = !corta; } };
  if (eu.tem) partes.append(l, diz, barra); eu.larga = () => { corta?.abort(); corta = null; preparo?.larga(); preparo = null; }; s.onchange = () => { eu.larga(); mudou(); };
  eu.sobe = async () => { // devolve o link, ou nada se a pessoa desistiu ou deu errado
    const { id } = musica(), meu = corta = new AbortController(), agora = () => guardadas().find(m => m.id === id), minha = () => corta === meu; mudou(' ');
    try {
      const som = await fazLink({ signal: meu.signal, fim: '', musica: agora, trilhas: () => preparo = prepara(agora(), undefined, () => abreFaixas(agora())), passo: (t, feito) => { if (!minha()) return; diz.textContent = t; if (feito == null) barra.removeAttribute('value'); else barra.value = feito; }, subiu: nuvem => { const g = guardadas(), m = g.find(m => m.id === id); if (m) { m.nuvem = nuvem; localStorage.setItem('ensaio-musicas', JSON.stringify(g)); } } });
      if (!minha()) return; prontas.set(id, som); corta = null; mudou(); return som;
    } catch (e) { if (!minha()) return; if (e.name !== 'AbortError') console.warn(e); eu.larga(); mudou(e instanceof SemLink ? e.message : 'Não consegui preparar esta música. Tente de novo.', true); }
  };
  return eu;
}
function mostraSenha(p, senha) {
  const c = cria('div', '', 'senhaNova'), z = cria('a', 'Enviar pelo WhatsApp', 'bt', { target: '_blank', rel: 'noopener' }), k = cria('button', '', 'bt claro'), vai = cria('button', '', 'bt'); c.append(cria('small', p.login ? `Login ${p.login}, senha provisória` : 'Senha de visitante'), cria('b', senha)); let texto = '';
  const e = escolheMusica('Mandar já com uma música (opcional)', 'Só o acesso, sem música', mostra);
  function mostra(t = '', falhou) {
    const m = e.musica(), som = e.som(), falta = !!m && !som; texto = falta ? '' : convite(p, senha, som && { m, ...som }); z.hidden = k.hidden = falta; vai.hidden = !falta || e.andando(); vai.textContent = falhou ? 'Tentar de novo' : 'Preparar o envio'; k.textContent = 'Copiar a mensagem'; if (!falta) z.href = paraZap(texto);
    e.fala(t || (som ? 'Tudo pronto: uma mensagem só, com o acesso e a música.' : falta ? 'As trilhas ficam na internet por 7 dias, só para a entrega.' : comDemo() ? `No app, a pessoa já encontra a demonstração: ${comDemo().titulo}.` : ''));
  }
  vai.onclick = e.sobe; k.onclick = async () => { try { await navigator.clipboard.writeText(texto); k.textContent = 'Copiada'; } catch { k.textContent = 'Não consegui copiar. Use o WhatsApp'; } };
  if (!e.tem) e.partes.append(cria('p', 'Para mandar já com uma música, abra o ADM no aparelho em que ela está guardada.', 'nota')); mostra();
  folha(cria('h2', `Acesso de ${p.nome}`), c, cria('p', 'Esta senha só aparece agora. Se perder, gere outra.', 'nota'), e.partes, vai, z, k, fechar('Pronto')).addEventListener('close', e.larga);
}
/* A música de demonstração: fica no app de quem entra com senha, por 30 dias, e o ADM renova, troca ou tira */
function escolheDemo() {
  const vai = cria('button', '', 'bt'), e = escolheMusica('Música deste aparelho', 'Escolha uma música', mostra);
  function mostra(t = '', falhou) { vai.disabled = !e.musica() || e.andando(); vai.textContent = falhou ? 'Tentar de novo' : 'Usar como demonstração'; e.fala(t || 'As trilhas sobem para a internet e ficam por 30 dias.'); }
  vai.onclick = async () => { const som = e.som() || await e.sobe(); if (!som) return; vai.disabled = true; e.fala('Guardando a demonstração'); try { dados.demo = (await pede('demo', { codigo: new URL(som.link).searchParams.get('c') })).demo; vai.closest('dialog')?.close(); atualiza(); } catch (x) { mostra(explica(x), true); } };
  if (!e.tem) e.partes.append(cria('p', 'Não há música guardada neste aparelho. Abra o ADM no aparelho em que ela está.', 'nota')); else mostra(); vai.hidden = !e.tem;
  folha(cria('h2', 'Música de demonstração'), cria('p', 'Quem entra no app encontra esta música pronta para ouvir, mesmo que o acesso vá sem música.', 'nota'), e.partes, vai, fechar('Cancelar')).addEventListener('close', e.larga);
}
function quadroDemo() {
  const d = dados.demo, viva = comDemo(), c = cria('div'), diz = cria('p', '', 'entraErro'), botoes = cria('div', '', 'dupla'); diz.setAttribute('role', 'alert');
  const b = (t, f, classe = 'bt claro') => { const x = cria('button', t, classe); x.onclick = f; return x; }, faz = x => async e => { e.currentTarget.disabled = true; diz.textContent = ''; try { dados.demo = (await pede('demo', x)).demo; await atualiza(); } catch (y) { diz.textContent = explica(y); e.target.disabled = false; } };
  c.append(cria('p', 'Uma música sua que fica pronta para ouvir no app de quem entra com senha, visitante ou usuário. Ela fica 30 dias na internet, e você renova quando quiser.', 'nota'));
  if (d) c.append(lista([linha(d.titulo, viva ? `Até ${dia(d.ate)}` : `Terminou em ${dia(d.ate)}`, [faltam(d.ate), viva && d.ate - Date.now() > 5 * 864e5 ? 'ja' : 'nao'])], ''));
  if (viva) botoes.append(b('Renovar por 30 dias', faz({ renova: true })), b('Trocar a música', escolheDemo), b('Tirar', faz({}), 'bt claro perigo')); else botoes.append(b(d ? 'Escolher outra vez' : 'Escolher a música', escolheDemo, 'bt')); c.append(diz, botoes); return c;
}
// O portal do ministério, de onde vêm os repertórios. Quem não foi liberado nem fica sabendo que existe
function quadroPortal() {
  const c = cria('div'), ligado = dados.config.portal || '', [l, i] = campo('Endereço do portal', { value: ligado, required: false, inputMode: 'url', autocapitalize: 'none', autocomplete: 'off', placeholder: 'nome-do-portal.pages.dev', maxLength: 200 }), diz = cria('p', ligado ? 'Ligado. Em Repertórios, Trazer repertório mostra a opção do portal para você e para quem você liberar em Pessoas.' : 'Desligado. Com o endereço, você traz os repertórios com tom, BPM, letra, cifra e vídeo.', 'nota');
  c.append(diz, formulario(ligado ? 'Guardar' : 'Ligar o portal', [l], async () => { const r = await pede('ligaPortal', { endereco: i.value }); dados.config = r.config; pinta(); })); return c;
}
// O Ajudante RBK: a chave fica só neste navegador, sem passar pelo servidor
function quadroAjudante() {
  const c = cria('div'), [l, i] = campo('Chave do Ajudante RBK', { type: 'password', autocomplete: 'new-password', spellcheck: false, maxLength: 200 }), tem = cria('p', '', 'nota'), diz = cria('p', '', 'nota'), b = (t, f, classe = 'bt claro') => { const x = cria('button', t, classe, { type: 'button' }); x.onclick = f; return x; };
  const pintaChave = () => { const ha = !!chaveGuardada(); tem.textContent = ha ? 'Há uma chave guardada neste navegador. Com o Ajudante ligado, o botão Puxar do meu PC aparece na tela principal.' : 'Para quem tem o Ajudante RBK neste computador. A chave fica só neste navegador e não vai para a internet.'; i.placeholder = ha ? 'Cole outra para trocar' : ''; apaga.hidden = !ha; };
  const testa = b('Testar', async () => {
    const nova = i.value.trim(), chave = nova || chaveGuardada(); if (!chave) { diz.textContent = 'Cole a chave primeiro.'; return i.focus(); } testa.disabled = true; diz.textContent = 'Testando...'; const r = await pinga(chave); testa.disabled = false;
    diz.textContent = r === 'ligado' ? nova && nova !== chaveGuardada() ? 'Ajudante ligado. Falta tocar em Salvar.' : 'Ajudante ligado' : r === 'chave' ? 'O Ajudante está ligado, mas a chave não confere.' : ['licenca', 'talvez'].includes(r) ? explicaAjudante({ codigo: r }) : 'Ajudante não respondeu: confira se ele está ligado';
  }), apaga = b('Apagar chave', () => { guardaChave(''); i.value = ''; diz.textContent = 'Chave apagada deste navegador.'; pintaChave(); }, 'bt claro perigo'), dupla = cria('div', '', 'dupla');
  diz.setAttribute('role', 'status'); dupla.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px'; dupla.append(testa, apaga); pintaChave();
  c.append(tem, formulario('Salvar', [l], async () => { const nova = i.value.trim(); if (!nova) return; if (guardaChave(nova)) { i.value = ''; diz.textContent = 'Chave salva neste navegador.'; } else diz.textContent = 'Este navegador não deixou guardar a chave.'; pintaChave(); }), dupla, diz); return c;
}
const PRA_QUEM = {
  visitante: ['Para alguém testar o app inteiro por alguns dias.', 'Você manda um link e uma senha. A pessoa abre, escreve o nome e entra. Os dias contam da primeira entrada. Um iPhone pode contar como dois aparelhos.'],
  usuario: ['Para quem vai usar sempre, sem prazo.', 'Você manda um login e uma senha provisória. No primeiro acesso, a pessoa cria a própria senha.'],
  adm: ['Para quem vai cuidar do app com você.', 'Entra como usuário e também vê e muda tudo nesta área: pessoas, senhas e registro.']
};
function novaPessoa() {
  let tipo = 'visitante'; const ab = cria('div', '', 'abas entraAbas'), corpo = cria('div'); ab.style.marginTop = '14px';
  const pintaForm = () => {
    ab.replaceChildren(...['visitante', 'usuario', 'adm'].map(t => { const b = cria('button', TIPO[t], '', { type: 'button' }); b.style.padding = '0 8px'; b.setAttribute('aria-pressed', t === tipo); b.onclick = () => { tipo = t; pintaForm(); }; return b; }));
    const antes = corpo.querySelector('input')?.value || '', [l1, nome] = campo('Nome da pessoa', { maxLength: 40, value: antes, autocomplete: 'off' }), [l2, login] = campo('Login', { maxLength: 40, placeholder: 'Usa o nome', required: false, autocapitalize: 'none', autocomplete: 'off' }), [l3, prazo] = campo('Dias de acesso', { type: 'number', min: 1, max: 365, value: 3 }), [l4, max] = campo('Aparelhos', { type: 'number', min: 1, max: 99, value: tipo === 'visitante' ? 2 : 3 }), cl = cria('label', '', 'chaveia'), clI = cria('input', '', '', { type: 'checkbox' }), [l5, obs] = campo('Anotação só sua', { maxLength: 200, required: false, autocomplete: 'off' });
    const s = cria('span', 'É cliente'); s.append(cria('small', 'Continua entrando quando você ligar o Só clientes.')); cl.append(clI, s); const v = tipo === 'visitante', diz = cria('div', '', 'praQuem'), dupla = cria('div', '', 'dupla'); diz.append(cria('b', PRA_QUEM[tipo][0]), cria('p', PRA_QUEM[tipo][1])); dupla.append(...v ? [l3, l4] : [l2, l4]);
    corpo.replaceChildren(diz, formulario('Criar e ver a senha', [l1, dupla, l5, ...tipo === 'usuario' ? [cl] : []], async () => { const r = await pede('cria', { tipo, nome: nome.value, login: login.value, dias: prazo.value, max: max.value, obs: obs.value, cliente: clI.checked }); mostraSenha(r.pessoa, r.senha); atualiza(); }));
  }; pintaForm(); folha(cria('h2', 'Criar acesso'), cria('p', 'Para mandar só uma música, não precisa de acesso: abra a música e toque em Enviar. O link abre sem senha.', 'nota'), ab, corpo, fechar('Cancelar'));
}
async function abre(id) {
  const p = dados.pessoas.find(p => p.id === id); if (!p) return; const diz = cria('p', '', 'entraErro'), onde = cria('div'), acoes = cria('div', '', 'dupla'); diz.setAttribute('role', 'alert'); onde.append(cria('p', 'Buscando os aparelhos', 'vazia'));
  const faz = (acao, x, depois) => async e => { const b = e.currentTarget; b.disabled = true; diz.textContent = ''; try { const r = await pede(acao, { id, ...x }); await atualiza(); depois ? depois(r) : abre(id); } catch (x) { diz.textContent = explica(x); b.disabled = false; } };
  const botao = (t, f, classe = '') => { const b = cria('button', t, `bt claro ${classe}`); b.onclick = f; return b; }, certeza = (t, f, classe) => { let certo = 0; return botao(t, e => { const b = e.currentTarget; if (!certo) { b.textContent = 'Toque de novo para confirmar'; certo = setTimeout(() => { certo = 0; b.textContent = t; }, 4000); return; } clearTimeout(certo); certo = 0; f(e); }, classe); };
  acoes.append(certeza('Gerar senha nova', faz('redefine', {}, r => mostraSenha(r.pessoa, r.senha))), ...p.bloqueada ? [botao('Tirar o banimento', faz('muda', { bloqueada: false }))] : []);
  if (p.tipo === 'usuario') acoes.append(botao(p.cliente ? 'Deixar de ser cliente' : 'Marcar como cliente', faz('muda', { cliente: !p.cliente })));
  if (p.tipo === 'usuario' && (dados.config.portal || p.portal)) acoes.append(botao(p.portal ? 'Tirar o repertório do portal' : 'Liberar o repertório do portal', faz('muda', { portal: !p.portal })));
  if (p.tipo === 'visitante' || p.ate) acoes.append(botao('Dar mais 3 dias', faz('muda', { mais: 3 })), botao('Dar mais 30 dias', faz('muda', { mais: 30 }))); else if (p.tipo === 'usuario') acoes.append(botao('Dar prazo de 30 dias', faz('muda', { mais: 30 })));
  if (p.ate && p.tipo === 'usuario') acoes.append(botao('Tirar o prazo', faz('muda', { semPrazo: true }))); acoes.append(botao('Permitir mais 1 aparelho', faz('muda', { max: p.max + 1 })), certeza('Desconectar todos', faz('desliga')), botao('Ver o que fez', () => { document.querySelector('.folha').close(); quemFez = id; oQue = ''; aba = 'registro'; pinta(); scrollTo(0, 0); }));
  const fim = cria('div', '', 'dupla'); fim.append(...p.bloqueada ? [] : [certeza('Banir', faz('muda', { bloqueada: true }), 'perigo')], certeza('Apagar este acesso', faz('apaga', {}, () => document.querySelector('.folha')?.close()), 'perigo'));
  const [l, i] = campo('Nome', { maxLength: 40, value: p.nome }), [l2, o] = campo('Anotação só sua', { maxLength: 200, required: false, value: p.obs || '' }), edita = cria('details'); edita.append(cria('summary', 'Mudar o nome ou a anotação'), formulario('Guardar', [l, l2], async () => { await pede('muda', { id, nome: i.value, obs: o.value }); await atualiza(); abre(id); }));
  const aviso = p.suspeita ? cria('div', p.suspeita, 'alerta') : ''; if (aviso) { const b = cria('button', 'Já conferi', 'pil'); b.style.cssText = 'display:block;margin-top:10px'; b.onclick = faz('muda', { vista: true }); aviso.append(b); }
  const topo = cria('div', '', 'pessoaTopo'), quem = cria('div'), tres = cria('div', '', 'pessoaNumeros'); for (const [v, n] of [[p.acessos, p.acessos === 1 ? 'entrada' : 'entradas'], [p.separou, p.separou === 1 ? 'separada' : 'separadas']]) { const x = cria('span', n); x.prepend(cria('b', String(v))); tres.append(x); } { const x = cria('span', 'último uso'); x.prepend(cria('b', p.ultimo ? ha(p.ultimo) : 'nunca')); tres.append(x); }
  const j = folha(topo, cria('p', [p.cliente ? 'Cliente' : TIPO[p.tipo], p.login && `login ${p.login}`, estado(p)[0], p.ate && `até ${dia(p.ate)}, ${hora(p.ate)}`, !p.inicio && p.tipo === 'visitante' && `${p.dias} dias a partir da primeira entrada`, p.trocar && 'ainda com a senha provisória'].filter(Boolean).join(' · '), 'nota'), tres, ...p.obs ? [cria('p', p.obs, 'nota')] : [], ...aviso ? [aviso] : [], onde, diz, acoes, edita, fim, fechar());
  quem.append(cria('h2', p.nome)); topo.append(rosto(p.nome, naHora(p)), quem);
  try {
    const { aparelhos } = await pede('pessoa', { id }); if (!j.isConnected) return; const h = cria('h3', `Aparelhos: ${aparelhos.length}${p.max ? ` de ${p.max}` : ''}`);
    onde.replaceChildren(h, lista(aparelhos.map(a => { const li = linha([a.aparelho, a.casa && 'pelo ícone'].filter(Boolean).join(', '), [a.nome && a.nome !== p.nome && `entrou como ${a.nome}`, a.cidade, `IP ${a.ip}`, quando(a.ultimo)].filter(Boolean).join(' · ')), x = cria('button', 'Desconectar', 'pil'); x.onclick = faz('desliga', { aparelho: a.id }); li.firstChild.append(x); return li; }), 'Nenhum aparelho conectado.'));
  } catch (e) { onde.replaceChildren(cria('p', explica(e), 'vazia')); }
}

/* A entrada do ADM. Na primeira vez, e para quem esqueceu a senha, vale a chave guardada na Vercel */
const caixa = (...partes) => { $('#adm').hidden = true; $('#entrada')?.remove(); const s = cria('section', '', '', { id: 'entrada' }), c = cria('div', '', 'entraCaixa'), t = cria('div', '', 'entraTopo'); t.append(cria('i', '', 'simbolo'), cria('b', 'Ensaio RBK')); c.append(t, entraPistas(), ...partes, cria('a', 'Voltar ao app', 'entraAdm', { href: './' })); s.append(c); document.body.prepend(s); };
const lembra = p => { try { localStorage.setItem('ensaio-acesso', JSON.stringify({ ...p, conferido: Date.now() })); } catch {} };
const chegou = ({ pessoa: p }) => { lembra(p); if (p.trocar) return caixa(cria('h2', 'Crie a sua senha'), duasSenhas(async nova => chegou(await pede('senha', { nova })))); if (p.tipo !== 'adm') return porta('soadm'); entra(); };
function comChave(primeira) {
  const [l1, chave] = campo('Chave do ADM', { type: 'password', autocomplete: 'off' }), [l2, nome] = campo('Seu nome', { maxLength: 40, autocomplete: 'name' }), [l3, login] = campo('Login que você vai usar', { maxLength: 40, autocapitalize: 'none', autocomplete: 'username' });
  const volta = cria('button', 'Já tenho a senha', 'bt claro'); volta.onclick = () => porta(); caixa(cria('h2', primeira ? 'Primeiro acesso do ADM' : 'Nova senha do ADM'), cria('p', 'A chave é a que você escreveu na Vercel, em ADM_CHAVE.', 'entraFrase'), duasSenhas(async senha => chegou(await pede('chave', { chave: chave.value, nome: nome.value, login: login.value, senha })), 'Guardar e entrar', [l1, l2, l3]), ...primeira ? [] : [volta]);
}
function porta(motivo = '') {
  document.querySelector('.folha')?.remove(); const [l1, login] = campo('Login', { autocomplete: 'username', autocapitalize: 'none' }), [l2, senha] = campo('Senha', { type: 'password', autocomplete: 'current-password' }), f = formulario('Entrar', [l1, l2], async () => chegou(await pede('entra', { login: login.value, senha: senha.value }))), e = cria('button', 'Esqueci a senha', 'bt claro'); e.onclick = () => comChave(false);
  if (motivo && motivo !== 'entrar') f.querySelector('.entraErro').textContent = explica({ codigo: motivo }); caixa(cria('h2', 'Área de ADM'), f, e);
}
let relogio = 0, mexeu = Date.now(); for (const e of ['pointerdown', 'keydown', 'scroll']) addEventListener(e, () => { mexeu = Date.now(); }, { passive: true, capture: true });
function entra() { $('#entrada')?.remove(); $('#adm').hidden = false; clearInterval(relogio); relogio = setInterval(() => { if (!document.hidden && Date.now() - mexeu < 6e5 && !document.querySelector('.folha') && !$('#entrada') && !['INPUT', 'SELECT'].includes(document.activeElement?.tagName)) atualiza(); }, 6e4); return atualiza(); }
try {
  const e = await pede('estado');
  if (!e.ligado) caixa(cria('h2', 'Falta ligar o banco'), cria('p', 'A área de ADM guarda as senhas e os registros em um banco grátis da Vercel. Depois de criar e publicar de novo, volte aqui. Enquanto isso, o app funciona aberto.', 'entraFrase'));
  else if (!e.adm) e.chave ? comChave(true) : caixa(cria('h2', 'Falta a chave do ADM'), cria('p', explica({ codigo: 'semchave' }), 'entraFrase'));
  else if (e.pessoa?.trocar) chegou(e); else if (e.pessoa?.tipo === 'adm') { lembra(e.pessoa); await entra(); } else porta(e.pessoa ? 'soadm' : e.motivo);
} catch (e) { caixa(cria('h2', 'Sem conexão'), cria('p', explica({ codigo: 'rede' }), 'entraFrase')); }
document.documentElement.dataset.pronto = '1';
