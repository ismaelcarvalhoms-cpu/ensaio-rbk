// A entrada do app: confere quem está usando, pede a senha e conta ao ADM o que a pessoa fez. O app.js só começa depois que este arquivo libera.
// Sem o ADM ligado no servidor, tudo segue aberto. Quem chega por um link de música entra como convidado: abre só as músicas que recebeu.
import { rosto } from './pista.js';
const $ = s => document.querySelector(s), raiz = document.documentElement, DIA = 864e5;
const le = (k, v) => { try { return JSON.parse(localStorage.getItem('ensaio-' + k)) ?? v; } catch { return v; } };
const guarda = (k, v) => { try { v === null ? localStorage.removeItem('ensaio-' + k) : localStorage.setItem('ensaio-' + k, JSON.stringify(v)); } catch {} };
export const cria = (tag, texto, classe, mais) => Object.assign(document.createElement(tag), texto ? { textContent: texto } : {}, classe ? { className: classe } : {}, mais);
export const casa = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; // aberto pelo ícone da tela do celular
const DIZ = {
  senha: 'Login ou senha não conferem. Confira e tente de novo.', nome: 'Escreva o seu nome.', bloqueada: 'Este acesso foi encerrado. Fale com quem enviou a senha.', restrito: 'No momento, o app está aberto só para clientes. Fale com quem enviou a senha.', venceu: 'O prazo deste acesso terminou. Peça mais dias a quem enviou a senha.',
  muitas: 'Foram muitas tentativas. Espere 15 minutos e tente de novo.', curta: 'A senha precisa ter pelo menos 8 letras ou números.', igual: 'Escolha uma senha diferente da atual.', desligado: 'Este aparelho foi desconectado. Entre de novo.',
  chave: 'A chave do ADM não confere.', semchave: 'Falta criar a variável ADM_CHAVE na Vercel, com 8 letras ou mais, e publicar de novo.', existe: 'Já existe alguém com este login. Escolha outro.', login: 'Escreva o nome e um login com pelo menos 3 letras.',
  rede: 'Não consegui falar com o servidor. Confira a internet e tente de novo.', soadm: 'Este login não é de ADM.', voce: 'Não dá para fazer isso com o seu próprio acesso.', sumiu: 'Este acesso não existe mais.', semblob: 'O armazenamento das músicas não está ligado neste app.', semdemo: 'Esta música não está mais na internet. Escolha a demonstração de novo.', entrar: 'Entre de novo para continuar.',
  semportal: 'O seu acesso não traz repertórios do portal. Fale com quem enviou a senha.', portaldesligado: 'O portal ainda não está ligado. O ADM liga em Área de ADM, Ajustes.', portalfora: 'O portal não respondeu. Confira o endereço e tente de novo.', portalfechado: 'O portal não liberou este app. Fale com a liderança.', portalendereco: 'Escreva o endereço do portal, como nome-do-portal.pages.dev.', semrepertorio: 'Este repertório não está mais no portal.',
};
export const explica = e => e.codigo === 'aparelhos' ? `Esta senha já está em uso em ${e.max} ${e.max === 1 ? 'aparelho, que é o limite' : 'aparelhos, que é o limite'}. Peça a quem enviou para liberar mais um.` : DIZ[e.codigo] || 'Não consegui agora. Tente de novo.';
export async function pede(acao, x = {}) {
  let r; try { r = await fetch('/api/acesso', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...x, acao, casa }), signal: AbortSignal.timeout(20000) }); } catch (e) { throw Object.assign(new Error('rede'), { codigo: 'rede' }); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.erro || r.status), { codigo: j.erro || (r.status === 404 ? 'semapi' : 'rede'), max: j.max }); return j;
}
export const faltam = ate => { const d = Math.ceil((ate - Date.now()) / DIA); return d <= 0 ? 'terminou' : d === 1 ? 'último dia' : `faltam ${d} dias`; };
export const AVISO = 'Ao entrar, o ADM vê o seu nome, o aparelho, o endereço de internet (IP), a cidade aproximada e o que você faz aqui: músicas separadas, ouvidas, baixadas e enviadas. O som das músicas não é visto. Serve para controlar quem usa o app, e cada registro se apaga em 90 dias. Para ver ou apagar os seus dados, fale com quem enviou a senha.';

let pessoa = null, temAdm = false, soLink = false, fila = [], espera = 0, oQueFaz = () => '';
export const convidado = () => soLink, temPortal = () => !!pessoa?.portal;
// Com a senha desligada no ADM, o app abre sem perguntar quem é. Quem tem login entra por aqui; sem isso, o portal e o Drive somem sem explicação
export const quemSou = () => pessoa;
export const podeEntrar = () => temAdm && !pessoa && !soLink, entrar = () => { location.hash = 'entrar'; location.reload(); };
// A música de demonstração que o ADM escolheu. Quem abre só o link de uma música não a vê. No aparelho: false quer dizer que não há nenhuma
let demo = le('demo', false); export const demonstracao = () => !soLink && demo && demo.ate > Date.now() ? demo : null;
const anotaDemo = e => { if (e.abertura) guarda('abertura', e.abertura); /* a abertura que o ADM escolheu, para a próxima vez */ if (e.demo === undefined || !(e.pessoa || !e.exige)) return; demo = e.demo || false; guarda('demo', demo); document.dispatchEvent(new Event('demo')); };
export const fazendo = f => { oQueFaz = f; };
export function registra(a, x = '') { if (!pessoa) return; fila.push([a, x]); clearTimeout(espera); espera = setTimeout(conta, 2500); }
const anota = p => { pessoa = p; guarda('acesso', p && { ...p, conferido: Date.now() }); };

/* Os campos e os botões da entrada */
export function campo(rotulo, mais) {
  const l = cria('label', rotulo), i = cria('input', '', '', { required: true, maxLength: 100, ...mais }); if (mais.type !== 'password') { l.append(i); return [l, i]; }
  const caixa = cria('span', '', 'olho'), b = cria('button', 'Ver', '', { type: 'button' }); b.setAttribute('aria-label', `Mostrar: ${rotulo}`); b.onclick = () => { const v = i.type === 'password'; i.type = v ? 'text' : 'password'; b.textContent = v ? 'Ocultar' : 'Ver'; }; caixa.append(i, b); l.append(caixa); return [l, i];
}
export function formulario(botao, partes, faz) {
  const f = cria('form', '', 'entraForm'), diz = cria('p', '', 'entraErro'), b = cria('button', botao, 'bt'); diz.setAttribute('role', 'alert'); f.append(...partes, diz, b);
  f.onsubmit = async e => { e.preventDefault(); b.disabled = true; diz.textContent = ''; try { await faz(); } catch (x) { if (!x.codigo) console.warn(x); diz.textContent = explica(x); } finally { b.disabled = false; } }; return f;
}
export function duasSenhas(faz, botao = 'Guardar e entrar', antes = []) {
  const [l1, s1] = campo('Nova senha', { type: 'password', autocomplete: 'new-password', minLength: 8 }), [l2, s2] = campo('Repita a nova senha', { type: 'password', autocomplete: 'new-password' });
  s2.oninput = s1.oninput = () => s2.setCustomValidity(s2.value && s1.value !== s2.value ? 'As duas senhas estão diferentes.' : ''); return formulario(botao, [...antes, l1, cria('p', 'Pelo menos 8 letras ou números.', 'nota'), l2], () => faz(s1.value));
}
// As pistas da entrada: onde o som começa, para e volta em cada uma
export const entraPistas = () => { const d = cria('div', '', 'entraPistas'); d.setAttribute('aria-hidden', 'true'); for (const [id, a, b, c] of [['voz', 34, 42, 88], ['bateria', 62, 68, 100], ['baixo', 48, 56, 81], ['guitarra', 22, 37, 94], ['piano', 71, 79, 100]]) { const i = cria('i'); i.dataset.id = id; i.style.cssText = `--a:${a}%;--b:${b}%;--c:${c}%`; d.append(i); } return d; };
const tela = (...partes) => {
  let s = $('#entrada'); if (!s) { s = cria('section', '', '', { id: 'entrada' }); s.setAttribute('aria-label', 'Entrada'); document.body.prepend(s); }
  const topo = cria('div', '', 'entraTopo'), dev = cria('p', '', 'entraDev'), m = cria('b', '', 'imc'); topo.append(cria('i', '', 'simbolo'), cria('b', 'Ensaio RBK')); m.append(cria('i', 'i'), 'Moisés-Conecta'); dev.append('Ferramenta da ', cria('i', '', 'mascote'), m);
  const c = cria('div', '', 'entraCaixa'); c.append(topo, entraPistas(), ...partes, dev); s.replaceChildren(c); return s;
};
export const privacidade = (texto = 'O que o ADM vê') => { const d = cria('details', '', 'nota'); d.append(cria('summary', texto), cria('p', AVISO)); return d; };
const trocaSenha = ok => tela(cria('h2', 'Crie a sua senha'), cria('p', `Olá, ${pessoa.nome}. A senha que você recebeu só serve para a primeira entrada.`, 'entraFrase'), duasSenhas(async nova => { const { pessoa: p } = await pede('senha', { nova }); anota(p); ok(); }));
const recebidas = () => le('musicas', []).some(m => m.veio && (!m.demo || m.ficou) && (m.ficou || m.ate > Date.now()));
// O acesso criado no ADM pode vir com uma música no mesmo link: ?m= é a música, e a senha vem depois do #, que não chega ao servidor
const doConvite = () => new URLSearchParams(location.hash.slice(1)), daMusica = () => new URLSearchParams(location.search).get('m');
function pedeEntrada(motivo, desiste = false) {
  return new Promise(ok => {
    const convite = doConvite(); let visita = convite.has('visita') || (!convite.has('login') && le('entrouComo', '') === 'visitante');
    const entrou = ({ pessoa: p }) => { anota(p); guarda('entrouComo', p.tipo); pede('estado').then(anotaDemo).catch(e => console.warn(e)); if (location.hash) history.replaceState(null, '', location.pathname + location.search); if (p.trocar) trocaSenha(ok); else ok(); };
    const pinta = () => {
      const abas = cria('div', '', 'abas entraAbas'), a = cria('button', 'Tenho login', '', { type: 'button' }), b = cria('button', 'Sou visitante', '', { type: 'button' }); a.setAttribute('aria-pressed', !visita); b.setAttribute('aria-pressed', visita); a.onclick = () => { visita = false; motivo = ''; pinta(); }; b.onclick = () => { visita = true; motivo = ''; pinta(); }; abas.append(a, b);
      const [l1, i1] = visita ? campo('Seu nome', { autocomplete: 'name', maxLength: 40 }) : campo('Login', { autocomplete: 'username', autocapitalize: 'none', spellcheck: false, value: convite.get('login') || '' });
      const [l2, i2] = visita ? campo('Senha de visitante', { autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, value: convite.get('visita') || '' }) : campo('Senha', { type: 'password', autocomplete: 'current-password' });
      const f = formulario('Entrar', [l1, l2], async () => entrou(await pede(visita ? 'visita' : 'entra', visita ? { nome: i1.value, senha: i2.value } : { login: i1.value, senha: i2.value }))); if (motivo && motivo !== 'entrar') f.querySelector('.entraErro').textContent = explica({ codigo: motivo });
      const mais = []; if (motivo !== 'bloqueada' && recebidas()) { const r = cria('button', 'Ouvir as músicas que recebi por link', 'bt claro', { type: 'button' }); r.onclick = () => { soLink = true; try { sessionStorage.setItem('ensaio-convidado', '1'); } catch {} ok(); }; mais.push(r); }
      if (desiste) { const n = cria('button', 'Agora não', 'bt claro', { type: 'button' }); n.onclick = () => { history.replaceState(null, '', location.pathname + location.search); ok(); }; mais.push(n); }
      const g = cria('a', 'Área de ADM', 'entraAdm', { href: 'adm.html' }); tela(cria('h2', 'Entre para estudar'), ...daMusica() ? [cria('p', 'A música que você recebeu abre logo depois.', 'entraFrase')] : [], abas, f, ...mais, cria('p', visita ? 'Use a senha que você recebeu pelo WhatsApp.' : 'Esqueceu a senha? Peça uma nova a quem enviou o seu acesso.', 'nota'), privacidade('O ADM vê quem entra e o que faz. Saiba mais'), g);
      if (matchMedia('(pointer:fine)').matches) (i1.value ? i2 : i1).focus();
    }; pinta();
  });
}
const esperaRede = () => new Promise(ok => { const b = cria('button', 'Tentar de novo', 'bt'); b.onclick = ok; tela(cria('h2', 'Sem conexão'), cria('p', DIZ.rede, 'entraFrase'), b); });
const abreApp = () => { $('#entrada')?.remove(); raiz.dataset.dentro = '1'; document.body.classList.toggle('convidado', soLink); };

/* O perfil, no alto da tela, e o ADM, junto do desenvolvedor */
function pintaPerfil() {
  $('#perfil')?.remove(); $('#entrar')?.remove(); $('#folhaPerfil')?.remove(); if (podeEntrar()) { const e = cria('button', 'Entrar', '', { id: 'entrar', title: 'Entrar com o seu login' }); e.onclick = entrar; $('#tema').before(e); } if (!pessoa) return;
  const b = cria('button', [...pessoa.nome][0].toUpperCase(), '', { id: 'perfil', title: `Seu perfil: ${pessoa.nome}` }); b.setAttribute('aria-label', b.title); $('#tema').before(b);
  const j = cria('dialog', '', 'folha', { id: 'folhaPerfil' }), { nome, login, tipo, ate } = pessoa, sai = cria('button', 'Sair deste aparelho', 'bt claro'), fecha = cria('button', 'Fechar', 'bt claro'), cabeca = cria('div', '', 'pessoaTopo'), quem = cria('div'), partes = [cabeca]; cabeca.append(rosto(nome), quem); quem.append(cria('h2', nome), cria('p', [tipo === 'visitante' ? 'Visitante' : tipo === 'adm' ? `ADM, login ${login}` : `Login ${login}`, ate ? `acesso até ${new Date(ate).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}, ${faltam(ate)}` : ''].filter(Boolean).join(', '), 'nota'));
  if (tipo === 'adm') partes.push(cria('a', 'Abrir a área de ADM', 'bt', { href: 'adm.html' }));
  if (tipo !== 'visitante') { const d = cria('details'), [l, i] = campo('Senha atual', { type: 'password', autocomplete: 'current-password' }), f = duasSenhas(async nova => { const { pessoa: p } = await pede('senha', { atual: i.value, nova }); anota(p); f.replaceWith(cria('p', 'Senha trocada. Nos outros aparelhos, entre com a nova.', 'nota')); }, 'Trocar a senha', [l]); d.append(cria('summary', 'Trocar a minha senha'), f); partes.push(d); }
  sai.onclick = async () => { sai.disabled = true; try { await pede('sai'); } catch (e) { if (e.codigo === 'rede') { sai.disabled = false; sai.textContent = 'Sem internet. Tente de novo'; return; } } anota(null); location.reload(); };
  fecha.onclick = () => j.close(); j.append(...partes, privacidade(), cria('p', 'As músicas ficam neste aparelho mesmo depois de sair.', 'nota'), sai, fecha); document.body.append(j); b.onclick = () => j.showModal();
}
function poeRodape() {
  if ($('#irAdm')) return; const p = cria('p'); p.append(cria('a', 'Área de ADM', '', { id: 'irAdm', href: 'adm.html' })); $('footer .feito').after(p);
  if (soLink && !le('avisoLink', 0)) { const n = cria('p', '', 'nota', { id: 'avisoLink' }), b = cria('button', 'Entendi', 'pil'); n.append(cria('span', 'Quem cuida do app vê que este link foi aberto, com o IP, a cidade aproximada e o aparelho. O registro se apaga em 90 dias.'), b); b.onclick = () => { guarda('avisoLink', 1); n.remove(); }; $('main > header').after(n); }
}

/* Conta ao ADM o que foi feito e confere se o acesso continua valendo */
let barrando = false;
async function barra(motivo) {
  if (barrando) return; barrando = true; anota(null); for (const d of document.querySelectorAll('dialog[open]')) d.close(); const t = $('#toca'); if (t && t.dataset.estado && t.dataset.estado !== 'Tocar') t.click();
  delete raiz.dataset.dentro; await pedeEntrada(motivo); barrando = false; abreApp(); pintaPerfil(); if (soLink) location.reload();
}
async function conta() {
  clearTimeout(espera); if (!pessoa || barrando) return; const lista = fila.splice(0, 20);
  try { const { pessoa: p } = await pede('fez', { lista, faz: oQueFaz() }); const mudou = p.ate !== pessoa.ate || p.nome !== pessoa.nome; anota(p); if (mudou) pintaPerfil(); if (fila.length) espera = setTimeout(conta, 2500); }
  catch (e) { if (['entrar', 'bloqueada', 'desligado', 'venceu', 'restrito'].includes(e.codigo)) return barra(e.codigo); fila.unshift(...lista); fila.length = Math.min(fila.length, 60); }
}
addEventListener('pagehide', () => { if (pessoa && fila.length) navigator.sendBeacon?.('/api/acesso', new Blob([JSON.stringify({ acao: 'fez', lista: fila.splice(0, 20), faz: '', casa })], { type: 'application/json' })); });
addEventListener('appinstalled', () => registra('instalou'));

/* A ordem na abertura. Quem entrou há menos de 7 dias não espera o servidor: ele confere enquanto o app abre. Sem internet, abre do mesmo jeito, como as músicas guardadas no celular */
async function comeca() {
  const link = daMusica(), convite = doConvite(), comSenha = convite.has('visita') || convite.has('login'), velho = le('acesso', null), vale = h => velho && !velho.trocar && (!velho.ate || velho.ate > Date.now()) && Date.now() - velho.conferido < h * 36e5;
  const decide = async e => {
    if (e.pessoa) { anota(e.pessoa); if (e.pessoa.trocar) await new Promise(trocaSenha); return; } if (velho) anota(null); if (!e.exige) return convite.has('entrar') && e.adm ? pedeEntrada('', true) : undefined;
    let ja = false; try { ja = sessionStorage.getItem('ensaio-convidado') === '1' && recebidas(); } catch {}
    if (e.motivo !== 'bloqueada' && !comSenha && ((link && e.link) || ja)) { soLink = true; try { sessionStorage.setItem('ensaio-convidado', '1'); } catch {} return; } await pedeEntrada(e.motivo);
  };
  if (vale(7 * 24)) { pessoa = velho; pede('estado').then(async e => { poeRodape(); anotaDemo(e); temAdm = !!e.adm; if (e.pessoa && !e.pessoa.trocar) { anota(e.pessoa); pintaPerfil(); } else if (e.exige) barra(e.motivo); else { anota(null); pintaPerfil(); } }).catch(e => console.warn(e)); return abreApp(); }
  for (;;) {
    let e; try { e = await pede('estado'); } catch (x) { if (x.codigo === 'semapi') return abreApp(); await esperaRede(); $('#entrada')?.remove(); continue; }
    anotaDemo(e); temAdm = !!e.adm; await decide(e); abreApp(); return poeRodape();
  }
}
if (!raiz.dataset.adm) {
  // Tocar no link do acesso com o app já aberto só troca o que vem depois do #, e a página não recarrega sozinha
  addEventListener('hashchange', () => { const c = doConvite(); if (!c.has('visita') && !c.has('login')) return; if (pessoa) history.replaceState(null, '', location.pathname + location.search); else location.reload(); });
  await comeca(); pintaPerfil(); if (pessoa && Date.now() - le('abriu', 0) > 18e5) { guarda('abriu', Date.now()); registra('abriu', casa ? 'Pelo ícone da tela do celular' : ''); }
  let mexeu = Date.now(); for (const e of ['pointerdown', 'keydown', 'scroll']) addEventListener(e, () => { mexeu = Date.now(); }, { passive: true, capture: true });
  // App esquecido aberto não gasta o banco grátis
  setInterval(() => { if (pessoa && (oQueFaz() || (!document.hidden && Date.now() - mexeu < 6e5))) conta(); }, 18e4);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && pessoa && Date.now() - (le('acesso', {}).conferido || 0) > 18e4) conta(); });
}
