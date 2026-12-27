// O editor da voz guia, em tela cheia: a música passa por baixo de uma linha parada no meio, e tocar no nome diz que a parte começa ali.
// A tesoura corta a faixa onde está a linha, e o pedaço novo recebe outro nome. Cada parte pode ser puxada, andar por tempo ou por compasso, trocar de nome e ser ouvida com a voz guia. Só a tela; as contas do lugar ficam em guia.js.
import { PARTES, MAIS, parteCom, noTempo, noCompasso, poeParte } from './guia.js';
export const TESOURA = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.1 15.9M14.5 14.5 20 20M8.1 8.1 12 12"/></svg>';
const ERROS = { semchave: 'A IA ainda não foi ligada. Falta a chave do Gemini na Vercel.', chaveruim: 'O Google recusou a chave do Gemini. Confira a chave na Vercel.', limite: 'O limite grátis de hoje acabou. Amanhã volta a funcionar.', rede: 'Sem internet agora. Tente de novo.', demorou: 'A IA demorou demais. Tente de novo.', ia: 'A IA não conseguiu agora. Tente daqui a alguns minutos.', banco: 'O site não respondeu agora. Tente de novo.', grande: 'Esta música é comprida demais para a IA.', visitante: 'A IA só funciona para quem tem acesso próprio.', entrar: 'Entre com a sua senha para usar a IA.' };
const VISTAS = [6, 12, 24, 48, 90], REGUA = 24, FAIXA = 54, FORCA = { intro: .2, verso: .34, pre: .48, refrao: .72, ponte: .42, solo: .2, instrumental: .2, final: .2 };

/* app: o que o editor usa do app.js. partes(): [[hora, código, 1 se em dúvida]]. grava(partes). lista(): as batidas. desenho(): o contorno do som */
export function editaGuia({ cria, botao, app }) {
  let el = null, tela, mexe, topo, hora, tocador, vista = 12, centro = 0, sel = -1, volta = [], som = null, puxada = null, arrasta = false, dono = null, tocava = false, diz = '', modo = '', ocupado = '', retoma = false, solto = 0, corta, noCursor, quadro, dedos = new Map();
  const partes = () => puxada || app.partes(), dentro = t => Math.max(app.comeca(), Math.min(app.acaba() - .05, t)), uns = () => app.lista().filter(b => b[1]).map(b => b[0]);
  const vai = t => { centro = dentro(t); app.vaiPara(centro); };
  function poe(l, k = sel, frase = '') { volta.push(app.partes()); if (volta.length > 40) volta.shift(); app.grava(l); sel = Math.min(k, l.length - 1); diz = frase; pinta(); }
  // A parte começa onde a música está agora
  function aqui(qual) { const t = noTempo(app.lista(), app.tocando() ? app.ouvido() : centro), [l, k] = poeParte(app.partes(), t, qual, app.lista()); poe(l, -1, `${app.nome(qual)} em ${app.emSegundos(l[k][0])}.`); if (!app.tocando()) centro = dentro(t); }
  // Corta a faixa das partes na linha do meio, nunca o som. O pedaço novo fica com o nome do que foi cortado e com ?, e a voz só avisa depois que a pessoa disser o que ele é
  function divide() {
    if (ocupado) return; modo = ''; larga(); const lista = app.lista(), t = noTempo(lista, app.tocando() ? app.ouvido() : centro), l = app.partes(), ja = l.findIndex(p => Math.abs(p[0] - t) < .05); if (app.tocando()) app.pausa(); arrasta = retoma = false; vai(t);
    if (ja > -1) { sel = ja; diz = ''; return pinta(); } const k = l.findLastIndex(p => p[0] < t); poe([...l.slice(0, k + 1), parteCom(t, l[k]?.[1] || 'intro', 1, l[k]?.[3]), ...l.slice(k + 1)], k + 1);
  }
  // A escolha do nome fora dos oito e do que a voz conta antes desta parte
  function escolhas(p) {
    const c = app.lista().reduce(([n, m], b) => b[1] ? [1, Math.max(m, n)] : [n + 1, m], [1, 1])[1], t = Math.min(6, Math.max(2, Math.round(app.compasso() / app.passo()) || c)), ate = Array.from({ length: t }, (_, i) => i + 1), q = linha('escolhas'), nomes = cria('select'), conta = cria('select'), op = (s, valor, texto) => { const o = cria('option', texto); o.value = valor; s.append(o); }, l = app.partes();
    nomes.setAttribute('aria-label', 'Mais nomes'); op(nomes, '', 'Mais nomes'); op(nomes, '+', '+ Escrever um nome'); for (const [k, v] of [...app.meusNomes(), ...Object.entries(MAIS)]) op(nomes, k, v); nomes.value = PARTES[p[1]] ? '' : p[1]; nomes.classList.toggle('vale', !PARTES[p[1]]);
    nomes.onchange = () => { if (nomes.value === '+') { modo = 'nome'; return pinta(); } if (!nomes.value) return pinta(); const n = [...l]; n[sel] = parteCom(p[0], nomes.value, 0, p[3]); poe(n); };
    conta.setAttribute('aria-label', 'O que a voz fala antes desta parte'); op(conta, '', `Nome, ${ate.join(', ')}`); if (t > 2) { op(conta, 2, 'Nome, 1, 2'); op(conta, -2, `Nome, ${t - 1}, ${t}`); } op(conta, 0, 'Só o nome'); op(conta, -1, 'Não falar'); if (l.length > 1) op(conta, 'todas', 'Usar esta contagem em todas'); conta.value = p[3] ?? '';
    conta.onchange = () => { if (conta.value === 'todas') return poe(l.map(([h, n, d]) => parteCom(h, n, d, p[3])), sel, ''); const n = [...l]; n[sel] = parteCom(p[0], p[1], p[2], conta.value === '' ? undefined : +conta.value); poe(n); }; q.append(nomes, conta); return q;
  }
  // Uma tarefa demorada, uma por vez. frase aparece enquanto ela roda
  async function trabalha(frase, faz) { if (ocupado) return; const eu = dono; ocupado = frase; modo = ''; pinta(); try { const r = await faz(x => { if (eu === dono) { ocupado = x; const e = mexe.querySelector('.diz'); if (e) e.textContent = x; } }); ocupado = ''; if (eu === dono) pinta(); return r; } catch (e) { console.warn(e); ocupado = ''; if (eu === dono) { diz = ERROS[e.codigo] || e.message; pinta(); } } }
  // Reencaixar: ouve a música de novo e leva cada parte para a virada mais perto, sem mudar nome nem contagem. Se ninguém mexeu, acha tudo outra vez
  const reencaixa = () => trabalha('Ouvindo a música de novo para reencaixar as partes.', async () => {
    const antes = app.partes(), d = await app.procura(); if (!el) return; if (!d.length) { diz = 'Não consegui achar as viradas desta música.'; return pinta(); } if (!app.minhas() || !antes.length) return poe(d.map(([t, q, x]) => parteCom(noCompasso(app.lista(), t), q, x)), -1, 'Partes achadas de novo.');
    const viradas = d.map(p => noCompasso(app.lista(), p[0])), perto = 2.2 * app.compasso(), usadas = new Set(); let n = 0; const l = antes.map(p => { const v = viradas.filter(t => !usadas.has(t) && Math.abs(t - p[0]) <= perto).sort((a, b) => Math.abs(a - p[0]) - Math.abs(b - p[0]))[0]; if (v === undefined) return p; usadas.add(v); if (Math.abs(v - p[0]) > .05) n++; return parteCom(v, p[1], p[2], p[3]); });
    const ordem = l.every((p, i) => !i || p[0] > l[i - 1][0] + .1); if (!n || !ordem) { diz = 'As partes já estavam encaixadas. Nada mudou.'; return pinta(); } poe(l, -1, n === 1 ? 'Uma parte mudou de lugar.' : `${n} partes mudaram de lugar.`);
  });
  // Melhorar com IA: ela ouve a música toda e diz as partes; o app põe cada uma na virada mais perto que ele mesmo ouviu
  const comIA = () => trabalha('A IA está ouvindo a música inteira. Pode levar até dois minutos.', async () => {
    const [ia, d] = await Promise.all([app.pedeIA(), app.procura().catch(() => [])]); if (!el) return; const viradas = d.map(p => noCompasso(app.lista(), p[0])), l = [];
    for (const [t, qual] of ia) { if (t >= app.acaba() - 1 || t < app.comeca() - 2) continue; const v = viradas.filter(x => Math.abs(x - t) <= 2.5).sort((a, b) => Math.abs(a - t) - Math.abs(b - t))[0], h = v ?? noCompasso(app.lista(), t); if (l.length && h <= l.at(-1)[0] + .1) continue; l.push(parteCom(h, qual, v === undefined && viradas.length && l.length)); }
    if (!l.length) { diz = 'A IA não achou as partes desta música. Nada mudou.'; return pinta(); } poe(l, -1, `A IA montou ${l.length} partes. Toque a música e confira; Desfazer volta como estava.`);
  });
  function telaIA() { const l = linha('faz'); l.append(b2('Enviar', 'enviaia', () => { try { localStorage.setItem('ensaio-ia', '1'); } catch {} comIA(); }, 'pil forte'), b2('Cancelar', 'volta', () => { modo = ''; pinta(); })); return [cria('p', 'Enviar esta música para a IA?', 'titulo'), cria('p', 'Ela vai para o Gemini, do Google. No plano grátis, o Google pode usar o áudio para melhorar os produtos dele, e pessoas podem ouvir.', 'diz'), l]; }
  function telaNome() {
    const f = cria('form', '', 'escreve'), i = cria('input'); Object.assign(i, { type: 'text', maxLength: 40, placeholder: 'Ex.: meio da música', autocomplete: 'off' }); i.setAttribute('aria-label', 'O que a voz deve falar'); i.dataset.f = 'escreve'; const k = sel, ok = b2('Gerar a fala', 'gera', () => {}, 'pil forte'); ok.type = 'submit'; f.append(i, ok, b2('Cancelar', 'volta', () => { modo = ''; pinta(); }));
    f.onsubmit = e => { e.preventDefault(); const nome = i.value.replace(/\s+/g, ' ').trim(); if (!nome) return; trabalha('Preparando a voz.', async anda => { const c = await app.falaNome(nome, ({ fase, feito }) => anda(fase === 'baixa' ? `Baixando a voz, só na primeira vez: ${Math.round(feito * 100)}%` : `Gerando a fala: ${Math.round(feito * 100)}%`)); if (!el) return; const n = [...app.partes()]; if (!n[k]) return pinta(); n[k] = parteCom(n[k][0], c, 0, n[k][3]); poe(n, k); }); };
    setTimeout(() => i.focus(), 0); return [cria('p', 'O que a voz deve falar?', 'titulo'), f, cria('p', 'A voz é a mesma. Na primeira vez, baixa 400 MB; use o Wi-Fi. Cada nome fica guardado e não precisa gerar de novo.', 'diz')];
  }
  const b2 = (texto, f, faz, classe = 'pil') => { const x = botao(texto, classe, faz); x.dataset.f = f; return x; }, linha = (classe, ...x) => { const q = cria('div', '', classe); q.append(...x); return q; };
  function anda(d, compasso) { const l = [...app.partes()], p = l[sel], onde = compasso ? uns() : app.lista().map(b => b[0]), t = d < 0 ? onde.findLast(x => x < p[0] - .02) : onde.find(x => x > p[0] + .02); if (t === undefined || !cabe(l, sel, t)) return; l[sel] = parteCom(t, p[1], 0, p[3]); poe(l); if (!app.tocando()) vai(t); }
  const cabe = (l, k, t) => t >= app.comeca() - .3 && t < app.acaba() && (!k || t > l[k - 1][0] + .02) && (k + 1 >= l.length || t < l[k + 1][0] - .02);
  const escolhe = (k, leva = true) => { sel = k; modo = ''; diz = ''; if (k > -1 && leva && !app.tocando()) vai(partes()[k][0]); pinta(); };
  const ouve = () => { const p = app.partes()[sel]; app.vaiPara(dentro(p[0] - Math.max(4, app.compasso() * 1.6))); if (!app.tocando()) app.toca(); };

  function pinta() {
    if (!el) return; const foco = el.contains(document.activeElement) && document.activeElement.dataset.f, l = app.partes(), p = l[sel], b = (texto, f, faz, classe = 'pil', dica) => { const x = botao(texto, classe, faz, dica); x.dataset.f = f; return x; }, faltam = l.flatMap((x, k) => x[2] ? [k] : []);
    const des = b('Desfazer', 'des', () => { app.grava(volta.pop()); sel = -1; diz = 'Desfeito.'; pinta(); }, 'texto'); des.hidden = !volta.length; topo.replaceChildren(cria('strong', 'Voz guia'), des, b('Pronto', 'pronto', fecha, 'pil pronto'));
    const nomes = linha('nomes', ...Object.entries(PARTES).map(([qual, nome]) => { const x = b(nome, qual, () => { if (!p) return aqui(qual); const n = [...l]; n[sel] = parteCom(p[0], qual, 0, p[3]); poe(n); }, 'pil'); x.style.setProperty('--f', `${FORCA[qual] * 100}%`); if (p) x.setAttribute('aria-pressed', p[1] === qual); return x; })), frase = cria('p', '', 'diz'); frase.setAttribute('role', 'status');
    if (ocupado) mexe.replaceChildren(cria('p', ocupado, 'diz anda')); else if (modo === 'ia') mexe.replaceChildren(...telaIA()); else if (modo === 'nome' && p) mexe.replaceChildren(...telaNome());
    else if (p) {
      const viz = (d, dica) => { const x = b(d < 0 ? '‹' : '›', d < 0 ? 'antes' : 'depois', () => escolhe(sel + d), 'seta', dica); x.disabled = !l[sel + d]; return x; }, passo = (texto, f, d, comp) => b(texto, f, () => anda(d, comp), 'pil', `Começar um ${comp ? 'compasso' : 'tempo'} ${d < 0 ? 'antes' : 'depois'}`);
      const qual = cria('div', '', 'qual'); qual.append(cria('b', app.nome(p[1])), cria('span', `começa em ${app.emSegundos(p[0])}`)); const rep = app.repete(sel);
      mexe.replaceChildren(linha('esta', viz(-1, 'Parte anterior'), qual, viz(1, 'Próxima parte')), ...p[2] ? [linha('avisa', cria('span', 'Confira o nome. Até lá, a voz não avisa esta.'), b('Está certo', 'certa', () => { const n = [...l]; n[sel] = parteCom(p[0], p[1], 0, p[3]); poe(n, faltam.find(k => k > sel) ?? faltam.find(k => k !== sel) ?? -1, 'Confirmada.'); if (sel > -1 && !app.tocando()) vai(app.partes()[sel][0]); }, 'pil forte'))] : [],
        linha('passos', passo('‹‹ Compasso', 'c-', -1, true), passo('‹ Tempo', 't-', -1), passo('Tempo ›', 't+', 1), passo('Compasso ››', 'c+', 1, true)), linha('faz', b('Ouvir', 'ouve', ouve, 'pil forte', 'Ouvir a entrada desta parte com a voz guia'), b(rep ? 'Parar' : 'Repetir', 'rep', () => { app.repetir(rep ? -1 : sel); pinta(); }), b('Apagar', 'apaga', () => poe(l.filter((_, k) => k !== sel), -1, 'Apagada.')), b('Voltar', 'volta', () => escolhe(-1))), cria('p', 'O nome desta parte:', 'nota'), nomes, escolhas(p));
    } else {
      frase.textContent = app.achando() ? 'Achando as partes da música. Leva alguns segundos.' : diz || (l.length ? 'Tocou no nome, a parte começa na linha do meio. Para acertar uma, toque nela no desenho.' : 'Toque a música e, quando a parte começar, toque no nome dela.');
      const pe = linha('pe'); if (faltam.length) pe.append(b(`Conferir ${faltam.length} em dúvida`, 'conf', () => escolhe(faltam[0]), 'pil forte')); if (faltam.length > 1) pe.append(b('Confirmar todas', 'todas', () => poe(l.map(([t, q, , c]) => parteCom(t, q, 0, c)), -1, 'Todas confirmadas.'), 'texto')); if (!app.achando()) pe.append(b('Reencaixar', 'reenc', reencaixa, 'pil', 'Ouvir a música de novo e acertar o lugar das partes'), b('Melhorar com IA', 'ia', () => { let ja = ''; try { ja = localStorage.getItem('ensaio-ia'); } catch {} if (ja) return comIA(); modo = 'ia'; pinta(); }, 'pil'));
      mexe.replaceChildren(cria('p', 'Começa aqui:', 'titulo'), nomes, frase, pe);
    }
    if (foco) el.querySelector(`[data-f="${foco}"]:not(:disabled)`)?.focus({ preventScroll: true }); contaToca(); risca();
  }
  const contaToca = () => { tocador.children[1].textContent = app.tocando() || retoma ? 'Pausar' : 'Tocar'; };
  function risca() {
    if (!el) return; const W = tela.clientWidth, H = tela.clientHeight, q = devicePixelRatio || 1; if (!W) return; if (tela.width !== Math.round(W * q) || tela.height !== Math.round(H * q)) { tela.width = Math.round(W * q); tela.height = Math.round(H * q); }
    const g = tela.getContext('2d'), css = getComputedStyle(tela), cor = n => css.getPropertyValue(n).trim(), de = centro - vista / 2, x = t => (t - de) / vista * W, fundo = H - FAIXA, A = (fundo - REGUA) / 2 - 3, meio = REGUA + A + 3, l = partes(), px = W / vista; g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, W, H);
    const a = Math.max(0, x(app.comeca())), z = Math.min(W, x(app.acaba())); g.fillStyle = cor('--caixa'); g.fillRect(a, REGUA, z - a, fundo - REGUA);
    if (som) for (const [f, c, alfa] of [[som.tudo, '--trilho', .9], [som.voz, '--acao', .8]]) { if (!f) continue; g.fillStyle = cor(c); g.globalAlpha = alfa; for (let p = Math.floor(a); p < z; p += 3) { const i = Math.floor((de + p / px) * 100), j = Math.max(i + 1, Math.floor((de + (p + 3) / px) * 100)); let m = 0; for (let k = Math.max(0, i); k < j && k < f.length; k++) if (f[k] > m) m = f[k]; const h = Math.max(.6, (m / som.maior) ** .75 * A); g.fillRect(p, meio - h, 2, 2 * h); } g.globalAlpha = 1; }
    g.textBaseline = 'middle'; const compasso = app.compasso() * px, cada = [1, 2, 4, 8, 16].find(n => n * compasso > 44) || 32; let n = 0; g.font = '600 12px Pistas,sans-serif'; for (const [t, um] of app.lista()) { if (um) n++; const p = x(t); if (p < -40 || p > W + 40) continue; if (um) { g.fillStyle = cor('--suave'); if ((n - 1) % cada === 0) { g.textAlign = 'center'; g.fillText(n, p, REGUA / 2); } if (compasso > 9) { g.globalAlpha = .5; g.fillRect(p - .75, REGUA, 1.5, fundo - REGUA); g.globalAlpha = 1; } } else if (compasso > 90) { g.fillStyle = cor('--suave'); g.globalAlpha = .25; g.fillRect(p - .5, REGUA + 14, 1, fundo - REGUA - 28); g.globalAlpha = 1; } }
    l.forEach(([t, qual, duvida], k) => {
      const p = Math.max(a, x(t)), f = k + 1 < l.length ? x(l[k + 1][0]) : x(app.acaba()); if (f < 0 || p > W) return; const larga = Math.min(W, f) - p; g.save(); g.beginPath(); g.roundRect(p + 1, fundo + 4, Math.max(2, f - p - 2), FAIXA - 6, 9); g.fillStyle = cor('--cor'); g.globalAlpha = FORCA[qual] || .28; g.fill(); g.globalAlpha = 1; if (k === sel) { g.strokeStyle = cor('--tinta'); g.lineWidth = 2.5; g.stroke(); } g.clip();
      g.fillStyle = cor('--tinta'); g.font = '650 14.5px Pistas,sans-serif'; g.textAlign = 'left'; g.fillText((duvida ? '? ' : '') + app.nome(qual), Math.max(p, 0) + 15, fundo + FAIXA / 2 + 1); g.restore(); if (larga < 0) return;
      g.fillStyle = cor('--cor'); g.fillRect(p - 1, REGUA, 2, fundo - REGUA + 4); if (k === sel && p > a) { g.fillStyle = cor('--tinta'); g.beginPath(); g.roundRect(p - 9, fundo + 9, 18, FAIXA - 16, 7); g.fill(); g.fillStyle = cor('--fundo'); g.fillRect(p - 4, fundo + 20, 2, FAIXA - 38); g.fillRect(p + 2, fundo + 20, 2, FAIXA - 38); } // a alça: só a parte escolhida é puxada
    });
    g.fillStyle = cor('--forte'); g.fillRect(W / 2 - 1.25, 10, 2.5, H - 10); g.beginPath(); g.moveTo(W / 2 - 7, 2); g.lineTo(W / 2 + 7, 2); g.lineTo(W / 2, 12); g.fill(); hora.textContent = `${app.relogio(centro)} de ${app.relogio(app.acaba())}`;
  }
  // Arrastar o desenho anda na música, com a música parada enquanto o dedo está na tela; puxar a alça da parte escolhida muda ela de lugar; tocar em uma parte abre ela; dois dedos aproximam
  const larga = () => { cancelAnimationFrame(solto); solto = 0; }, volta1 = () => { if (retoma) { retoma = false; app.toca(); } contaToca(); };
  function desliza(v) { // v: segundos de música por milissegundo, com o embalo do dedo
    let antes = performance.now(); const eu = dono, passo = t => { if (eu !== dono) return; const d = Math.min(40, t - antes); antes = t; centro = dentro(centro + v * d); v *= .994 ** d; risca(); if (Math.abs(v) * tela.clientWidth / vista > .03 && centro > app.comeca() && centro < app.acaba() - .05) solto = requestAnimationFrame(passo); else { solto = 0; arrasta = false; vai(centro); } }; arrasta = true; solto = requestAnimationFrame(passo);
  }
  function pega(e) {
    if (e.button) return; e.preventDefault(); const andava = !!solto; larga(); tela.setPointerCapture(e.pointerId); dedos.set(e.pointerId, e.clientX); if (dedos.size > 1) return;
    const q = tela.getBoundingClientRect(), W = q.width, x0 = e.clientX - q.left, l = app.partes(), naFaixa = e.clientY - q.top > q.height - FAIXA, k = sel, t0 = centro + (x0 - W / 2) / W * vista; let andou = andava, x = e.clientX, quando = e.timeStamp, v = 0, abre = 0;
    const alca = naFaixa && k > -1 && l[k][0] > app.comeca() + .05 && Math.abs((l[k][0] - centro) / vista * W + W / 2 - x0) < 26; arrasta = true;
    tela.onpointermove = m => {
      if (!dedos.has(m.pointerId)) return; dedos.set(m.pointerId, m.clientX);
      if (dedos.size > 1) { const [a, b] = dedos.values(), d = Math.max(30, Math.abs(a - b)); if (abre && !alca) { vista = Math.max(VISTAS[0], Math.min(VISTAS.at(-1), vista * abre / d)); risca(); } abre = d; andou = true; x = null; v = 0; return; }
      if (x === null) { x = m.clientX; quando = m.timeStamp; return; } if (!andou && Math.abs(m.clientX - e.clientX) < 6) return;
      if (alca) { andou = true; const n = [...l], t = noTempo(app.lista(), l[k][0] + (m.clientX - e.clientX) / W * vista); if (cabe(l, k, t)) { n[k] = parteCom(t, l[k][1], 0, l[k][3]); puxada = n; } return risca(); }
      if (!andou) { andou = true; x = m.clientX; } if (app.tocando()) { retoma = true; app.pausa(); }
      const d = -(m.clientX - x) / W * vista, ms = Math.max(1, m.timeStamp - quando); centro = dentro(centro + d); v = v * .6 + d / ms * .4; x = m.clientX; quando = m.timeStamp; risca();
    };
    tela.onpointerup = tela.onpointercancel = m => {
      if (!dedos.delete(m.pointerId)) return; if (dedos.size) { x = null; abre = 0; return; }
      tela.onpointermove = tela.onpointerup = tela.onpointercancel = null; arrasta = false; const foi = puxada; puxada = null; if (foi) return poe(foi, k); if (alca && andou) return risca();
      if (andou) { if (!retoma && m.type === 'pointerup' && m.timeStamp - quando < 60 && Math.abs(v) * W / vista > .15) return desliza(v); if (app.tocando()) return risca(); vai(centro); volta1(); return risca(); } if (m.type === 'pointercancel') return;
      if (naFaixa) { const i = l.findLastIndex(p => p[0] <= t0); escolhe(i === sel ? -1 : i); } else { vai(t0); if (sel > -1) escolhe(-1); risca(); }
    };
  }
  function segue(eu) { if (!el || eu !== dono) return; if (app.tocando() && !arrasta) { centro = app.agora(); risca(); } if (tocava !== app.tocando()) { tocava = app.tocando(); if (!tocava && !arrasta) centro = dentro(app.agora()); contaToca(); risca(); } requestAnimationFrame(() => segue(eu)); }
  const teclas = e => { if (e.target.closest('input,select')) return; if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); tocador.children[1].click(); } if (sel > -1 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); anda(e.key === 'ArrowLeft' ? -1 : 1, e.shiftKey); } };
  function abre(k = -1, cortar = false) { // cortar: já corta onde a música está
    if (el) return; dono = {}; volta = []; retoma = arrasta = false; dedos.clear(); som = null; diz = ''; el = cria('dialog', '', 'editaguia'); el.dataset.id = 'guia'; el.setAttribute('aria-label', 'Editar a voz guia'); topo = cria('div', '', 'topo'); mexe = cria('div', '', 'mexe'); hora = cria('span', '', 'hora'); tela = cria('canvas'); tela.setAttribute('role', 'img'); tela.setAttribute('aria-label', 'A música e as partes. Arraste para andar.'); tela.onpointerdown = pega; tela.onwheel = e => { e.preventDefault(); larga(); arrasta = true; if (app.tocando()) { retoma = true; app.pausa(); } centro = dentro(centro + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / 900 * vista); clearTimeout(tela.para); tela.para = setTimeout(() => { arrasta = false; if (el) { vai(centro); volta1(); } }, 200); risca(); };
    const zoom = d => { vista = (d > 0 ? VISTAS.find(v => v > vista * 1.05) : VISTAS.findLast(v => v < vista * .95)) || vista; risca(); }, z = cria('div', '', 'zoom'); z.append(botao('−', '', () => zoom(1), 'Ver de longe'), botao('+', '', () => zoom(-1), 'Ver de perto')); tocador = cria('div', '', 'tocador'); tocador.append(hora, botao('Tocar', 'pil toca2', () => { larga(); arrasta = false; app.tocando() ? app.pausa() : app.toca(); }), corta = botao('', 'pil insere', divide, 'Cortar a faixa na linha do meio e inserir uma parte'), z);
    corta.innerHTML = `${TESOURA}<span>Cortar e inserir aqui</span>`; noCursor = botao('', 'nocursor', divide, 'Cortar aqui'); noCursor.innerHTML = TESOURA; quadro = cria('div', '', 'faixa'); quadro.append(tela, noCursor); el.append(topo, quadro, tocador, mexe); el.onkeydown = teclas; el.oncancel = e => { e.preventDefault(); if (modo) { modo = ''; pinta(); } else if (sel > -1) escolhe(-1); else fecha(); }; el.onclose = () => fecha(); document.body.append(el); el.showModal(); centro = dentro(app.agora()); sel = -1; tocava = app.tocando(); addEventListener('resize', risca); if (cortar) divide(); else if (k > -1) escolhe(k); else pinta(); const eu = dono; requestAnimationFrame(() => segue(eu));
    app.desenho().then(s => { if (eu !== dono || !s) return; s.maior = s.tudo.reduce((m, v) => Math.max(m, v), .02); som = s; risca(); }).catch(e => console.warn(e));
  }
  function fecha() { if (!el) return; const e = el; ocupado = modo = ''; larga(); clearTimeout(tela.para); el = null; dono = null; puxada = null; retoma = false; removeEventListener('resize', risca); if (e.open) e.close(); e.remove(); app.fechou(); }
  return { abre, fecha, aberta: () => !!el, refaz() { if (el && !puxada) { if (sel >= app.partes().length) sel = -1; pinta(); } } };
}
