// A edição da letra e da cifra juntas, na própria folha, com a cara que ela já tem. Tocar na frase toca aquele trecho e mostra onde dá para mexer; tocar de novo abre a escrita ali mesmo.
// Tocar em um acorde troca, segurar e arrastar leva para outro lugar, e o + em cima da palavra põe um novo.
// Tudo se guarda na hora, e as setas desfazem e refazem. Aqui fica só a tela. Quem lê e grava é a folha: folhamusica.js nas músicas separadas, folhatexto.js nas do repertório.
import { leAcorde, limpo } from './letra.js';
const icone = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`, DESFAZ = icone('M8 5 4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11h-4'), REFAZ = icone('m16 5 4 4-4 4M20 9H10a5.500 5.500 0 0 0 0 11h4'), DENOVO = icone('M4.500 12a7.500 7.500 0 1 0 2.200-5.300L4.500 9M4.500 4v5h5'), LIXO = icone('M4.500 7h15M9.500 7V4.500h5V7M6.500 7l1 12.500h9l1-12.500M10 11v5M14 11v5'), MAIS = icone('M5 12h.01M12 12h.01M19 12h.01'), VAI = { '-1': icone('m14 6-6 6 6 6'), 1: icone('m10 6 6 6-6 6') };
const FEITIOS = ['', 'm', '7', 'm7', '7M', '4', '9', '°', 'm7(b5)'];

/* app: o que a edição usa da página. pinta(): pinta a tela de novo. tudo(s, pronto): a tela com o texto inteiro; pronto(mudança) grava e volta para a folha. dizTudo: o nome dela.
   horaDe(i): o segundo da linha, onde a folha não sabe. tocaDe(t): toca dali. mudo(): não há o que tocar. nota(): a frase do alto. agora(): o segundo da música, ou null onde a cifra não tem hora */
export function editaLetra({ cria, botao, app }) {
  let M = null, modo = '', frase = null, sel = null, volta = [], frente = [], outro = false, erro = '', caixa = null, folha = null, painel = null, viva = -1, setas = [], espera = 0, leva = null, soltou = 0;
  // viva: a linha tocada por último, a única com os + e os botões. frase: { i, nova, titulo, texto: como estava, campo, linha }. sel: { id: o acorde, era } ou { onde: { alvo }, { depois } ou { t }, titulo }
  const icon = (svg, diz, faz, classe = '') => { const b = botao('', classe, faz, diz); b.innerHTML = svg; b.title = diz; return b; };
  const segura = b => { b.onmousedown = e => e.preventDefault(); return b; }; // tocar aqui não fecha o teclado
  const pintaSetas = () => { if (setas[0]) { setas[0].disabled = !volta.length; setas[1].disabled = !frente.length; } };
  // Uma mudança que dá para desfazer. A folha devolve null ou false quando nada muda
  function faz(op) { const s = M.estado(), r = op(); if (r === null || r === false) return r; volta.push(s); if (volta.length > 60) volta.shift(); frente = []; pintaSetas(); return r; }
  function anda1(de, para) { fechaFrase(); const s = de.pop(); if (!s) return repinta(); para.push(M.estado()); sel = null; M.volta(s); app.pinta(); }
  function apagouTudo() { const s = M.estado(), f = M; frase = null; faz(() => M.apaga()); app.avisa('A letra foi apagada', 'Desfazer', () => { f.volta(s); app.pinta(); }, 15000); app.pinta(); }

  /* A escrita de uma frase */
  const escrito = () => { const t = frase.campo.value.trim(); return frase.titulo && t ? `[${t.replace(/[[\]]/g, '')}]` : t; };
  // Guarda o que está escrito, sem fechar. Devolve quantas linhas ficaram no lugar desta
  function guardaFrase() {
    const { i, nova, campo } = frase; if (nova ? !campo.value.trim() : campo.value.trim() === M.texto(i)) return +!nova; let n = 0;
    faz(() => { n = M.troca(i, escrito(), nova); return n >= 0 && null !== n; }); if (n < 0) { apagouTudo(); return 0; } if (n) frase.nova = frase.titulo = false; return n;
  }
  function fechaFrase() {
    clearTimeout(espera); if (!frase) return 1; const { i, texto } = frase, n = guardaFrase(); if (!frase) return 0; const nova = frase.nova; frase = null; if (n !== 1 || nova || !texto) return n;
    const era = limpo(texto), agora = M.texto(i); if (agora === texto) return n; const iguais = () => M.frases().filter(f => !f.tipo && f.i !== i && limpo(f.texto) === era && f.texto !== agora), q = iguais().length;
    if (q) app.avisa(q > 1 ? `Há mais ${q} frases iguais` : 'Há outra frase igual', 'Mudar também', () => { if (!modo) return; fechaFrase(); faz(() => { for (const f of iguais()) M.troca(f.i, agora); }); repinta(); }, 12000);
    return n;
  }
  function abreFrase(i, em, nova = false, titulo = false) {
    if (modo !== 'folha') return; sel = null; viva = i; const texto = nova ? '' : M.texto(i); if (!nova && !texto) return repinta(); frase = { i, nova, titulo, texto, campo: null }; repinta();
    const { campo } = frase; app.segura(); mostraFrase(); campo.focus({ preventScroll: true }); const c = em ?? texto.length; campo.setSelectionRange(c, c); const t = nova ? undefined : M.hora(i); if (t !== undefined && !app.tocando()) app.vaiPara(Math.max(0, t - .3));
  }
  const cresce = c => { c.style.height = 'auto'; c.style.height = `${c.scrollHeight}px`; }, mostraFrase = () => caixa.scrollTo({ top: Math.max(0, frase.linha.offsetTop - 70) });
  // Enter, ou um texto colado com várias linhas: tudo menos o último pedaço vira frase pronta, e a escrita segue no último, com o teclado aberto
  function divide() {
    const { campo, i, nova, titulo } = frase, p = campo.value.split(/\r?\n/), resto = p.pop().trim(), prontas = p.map(x => x.trim()).filter(limpo), segue = !!limpo(resto); campo.value = resto; if (!prontas.length) return cresce(campo);
    if (titulo) prontas[0] = `[${prontas[0].replace(/[[\]]/g, '')}]`; const todas = [...prontas, ...segue ? [resto] : []].join('\n'); let n = 1; if (nova || todas !== M.texto(i)) faz(() => { n = M.troca(i, todas, nova); });
    viva = -1; Object.assign(frase, { i: i + (segue ? n - 1 : n), nova: !segue, titulo: false, texto: '' }); renova(0);
  }
  // Apagar no começo da frase, ou o botão, junta com a de cima
  const deCima = () => { const a = M.frases().filter(f => f.i < frase.i && f.tipo !== 'vazio').at(-1); return a && !a.tipo && !a.fora ? a.i : -1; };
  function junta() {
    const j = deCima(); if (j < 0) return; const n = guardaFrase(); if (!frase) return; const onde = M.texto(j).length, meio = n && !frase.nova; if (meio) faz(() => M.junta(j, frase.i)); Object.assign(frase, { i: j, nova: false, titulo: false, texto: '' }); frase.campo.value = M.texto(j); renova(onde + +meio);
  }
  // Refaz a folha em volta da escrita, que fica no lugar para o teclado não fechar
  function renova(em) { const { linha, campo } = frase, l = fazFolha(true), k = l.indexOf(linha); for (const e of [...caixa.children]) if (e !== linha) e.remove(); linha.before(...l.slice(0, k)); linha.after(...l.slice(k + 1)); pintaAcoes(); app.remarca(); campo.focus({ preventScroll: true }); campo.setSelectionRange(em, em); cresce(campo); mostraFrase(); }
  function escrita() {
    const d = cria('div', '', 'verso escrita'), c = cria('textarea'); c.rows = 1; c.value = frase.texto; c.setAttribute('aria-label', frase.titulo ? 'Escrever o título da parte' : 'Escrever a frase'); c.placeholder = frase.titulo ? 'Refrão' : 'Escreva a frase'; c.autocapitalize = 'sentences'; c.enterKeyHint = 'enter';
    c.oninput = () => c.value.includes('\n') ? divide() : cresce(c);
    c.onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); fechaFrase(); repinta(); } else if (e.key === 'Backspace' && !c.selectionStart && !c.selectionEnd && deCima() >= 0) { e.preventDefault(); junta(); } };
    const fecha = () => { clearTimeout(espera); espera = setTimeout(() => { if (frase?.campo !== c || document.activeElement === c) return; fechaFrase(); repinta(); }, 400); }; c.onblur = fecha; // trocar de aplicativo não fecha: dá para copiar de lá e colar aqui
    frase.campo = c; frase.linha = d; d.append(cria('div', '', 'rola acima'), c, cria('div', '', 'faz'), cria('div', '', 'rola faz2')); pintaAcoes(); return d;
  }
  function pintaAcoes() {
    const { linha, campo: c, i, nova } = frase, [acima, , acoes, mais] = linha.children, t = M.hora(nova ? i - 1 : i); if (t !== undefined) linha.dataset.t = t; const ac = nova ? [] : M.cifra().find(l => l.i === i)?.palavras?.flatMap(p => p.ac.filter(a => a.id !== undefined)) || [];
    acima.replaceChildren(...ac.map(a => segura(botao(a.nome, 'ac', () => comFechada(() => escolheAcorde(a.id)), `Trocar o acorde ${a.nome}`)))); acima.hidden = !ac.length;
    const texto = (nome, f, diz) => segura(botao(nome, 'texto', f, diz)), titulo = M.titulos && M.frases().find(f => f.i === i)?.tipo === 'parte';
    acoes.replaceChildren(...!app.mudo?.() ? [segura(icon(app.desenho5, 'Voltar 5 segundos', app.volta5, 'redondo')), segura(icon('<i></i>', 'Tocar ou pausar', app.tocar, 'redondo tocaAqui'))] : [], // o painel de tocar some com o teclado aberto
      ...titulo || frase.titulo ? [] : [texto('Pôr acorde', () => { const k = c.value.slice(0, c.selectionStart).trimStart().split(/\s+/).length - 1, antes = frase.i; comFechada(() => escolhePalavra(antes, k)); }, 'Pôr um acorde na palavra do cursor')], texto('Pronto', () => { fechaFrase(); repinta(); }, 'Guardar a frase'));
    mais.replaceChildren(texto('Dividir aqui', () => { const p = c.selectionStart; c.value = `${c.value.slice(0, p)}\n${c.value.slice(p)}`; divide(); }, 'Dividir a frase no cursor'), ...deCima() >= 0 ? [texto('Juntar com a de cima', junta)] : [], texto('Nova abaixo', () => { c.value += '\n'; divide(); }), ...M.titulos && !nova && !titulo ? [texto('Título acima', () => { const k = frase.i, n = fechaFrase(); if (modo) n ? abreFrase(k, 0, true, true) : repinta(); }, 'Pôr um título de parte acima, como Refrão')] : [], texto('Apagar', () => { c.value = ''; fechaFrase(); repinta(); }, 'Apagar a frase'));
  }
  // Guarda a escrita aberta antes de mexer em outra coisa. k: a linha ou o acorde de que o toque fala, que pode ter mudado de número
  function comFechada(f) { fechaFrase(); if (modo === 'folha') f(); }
  function depoisDe(i) { if (!frase) return i; const antes = frase.i, nova = frase.nova, n = fechaFrase(); return i > antes || nova && i >= antes ? i + n - +!nova : i; }
  // Em qual letra o dedo tocou, para o cursor já nascer ali
  const letraEm = (e, d) => { const r = document.caretRangeFromPoint?.(e.clientX, e.clientY), p = r ? [r.startContainer, r.startOffset] : (q => q && [q.offsetNode, q.offset])(document.caretPositionFromPoint?.(e.clientX, e.clientY)); return p && p[0].nodeType === 3 && d.contains(p[0]) ? p[1] : undefined; };

  /* Os acordes */
  const linhaDo = id => M.cifra().find(l => (l.palavras?.flatMap(p => p.ac) || l.ac || []).some(a => a.id === id))?.i ?? -1;
  function escolheAcorde(id) { if (M.nome(id) === undefined) return repinta(); viva = linhaDo(id); outro = false; erro = ''; sel = { id, era: M.nome(id) }; olha(M.horaDo(id)); }
  function escolhePalavra(i, k) { const p = M.cifra().find(l => l.i === i)?.palavras?.[k]; if (!p) return repinta(); const a = p.ac.find(a => a.id !== undefined); if (a) return escolheAcorde(a.id); viva = i; escolheOnde({ alvo: p.alvo }, `Acorde em “${p.p}”`, p.t); }
  function escolheOnde(onde, titulo, t) { outro = false; erro = ''; sel = { onde, titulo }; olha(t); }
  function olha(t) { app.segura(); if (t !== undefined && !app.tocando()) app.vaiPara(Math.max(0, t - .3)); repinta(); caixa?.querySelector('.marcado')?.scrollIntoView({ block: 'nearest' }); }
  function poe(nome) {
    erro = ''; if (sel.id === undefined) { const id = faz(() => M.poe(sel.onde, nome)); if (id === null) erro = 'Não cabe outro acorde neste lugar.'; else sel = { id, era: '' }; } else if (M.nome(sel.id) !== nome) faz(() => M.trocaAcordes([sel.id], nome)); repinta();
  }
  function anda(d) { const id = faz(() => M.anda(sel.id, d)); if (id === null) return; sel.id = id; app.segura(); repinta(); caixa.querySelector('.marcado')?.scrollIntoView({ block: 'nearest' }); }
  /* Segurar e arrastar um acorde. O dedo parado um instante, ou andando de lado, pega o acorde; andando para cima ou para baixo, rola a folha.
     leva: { i: o acorde, chip, id: o dedo, x, y, dedo, pegou, alvos, alvo, fantasma } */
  function pega(e, i, chip) {
    if (e.button || leva || frase) return; const l = leva = { i, chip, id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, dedo: e.pointerType !== 'mouse', rola: false }; try { chip.setPointerCapture(l.id); } catch {}
    if (l.dedo) l.relogio = setTimeout(() => leva === l && !l.rola && ergue(), 220); chip.onpointermove = e => e.pointerId === l.id && mexe(e); chip.onpointerup = e => e.pointerId === l.id && solta(true); chip.onpointercancel = e => e.pointerId === l.id && solta(false);
  }
  function ergue() {
    const l = leva; clearTimeout(l.relogio); l.pegou = true; const c = caixa.getBoundingClientRect(); // os lugares não mudam enquanto arrasta: mede uma vez, contando da folha
    l.alvos = [...caixa.querySelectorAll('[data-alvo]')].map(el => { const r = el.getBoundingClientRect(), acs = [...el.querySelectorAll('.ac')].filter(a => a !== l.chip).map(a => { const q = a.getBoundingClientRect(); return { i: +a.dataset.i, x: q.left + q.width / 2, cima: q.top - c.top + caixa.scrollTop, baixo: q.bottom - c.top + caixa.scrollTop }; }); return { el, w: el.dataset.alvo, a: r.left, z: r.right, cima: r.top - c.top + caixa.scrollTop, baixo: r.bottom - c.top + caixa.scrollTop, acs }; });
    l.fantasma = cria('div', l.chip.textContent, 'arrasta'); document.body.append(l.fantasma); l.chip.classList.add('saiu'); caixa.classList.add('levando'); navigator.vibrate?.(12); onde(); const passo = () => { if (leva !== l) return; const c = caixa.getBoundingClientRect(), v = l.y < c.top + 50 ? l.y - c.top - 50 : l.y > c.bottom - 50 ? l.y - c.bottom + 50 : 0; if (v) { caixa.scrollTop += Math.max(-12, Math.min(12, v / 4)); onde(); } requestAnimationFrame(passo); }; requestAnimationFrame(passo);
  }
  function onde() {
    const l = leva, y = l.y - caixa.getBoundingClientRect().top + caixa.scrollTop, longe = (v, a, z) => Math.max(0, a - v, v - z); let perto = null, menor = 1e9; l.fantasma.style.transform = `translate(${l.x}px,${l.y - (l.dedo ? 62 : 30)}px) translateX(-50%)`; app.segura();
    for (const a of l.alvos) { const d = longe(y, a.cima, a.baixo) * 4 + longe(l.x, a.a, a.z); if (d < menor) { menor = d; perto = a; } } if (menor > 400) perto = null;
    const ac = perto && [...perto.acs].sort((a, b) => dist(a) - dist(b))[0]; function dist(a) { return longe(y, a.cima, a.baixo) * 4 + Math.abs(a.x - l.x); } if (l.alvo && l.alvo.el !== perto?.el) l.alvo.el.classList.remove('alvo', 'antes', 'depois');
    l.alvo = perto && { el: perto.el, w: perto.w, junto: ac ? ac.i : -1, lado: ac && l.x < ac.x ? -1 : 1 }; if (perto) { perto.el.classList.add('alvo'); perto.el.classList.toggle('antes', !!ac && l.alvo.lado < 0); perto.el.classList.toggle('depois', !!ac && l.alvo.lado > 0); }
  }
  function mexe(e) {
    const l = leva, dy = e.clientY - l.y; l.x = e.clientX; l.y = e.clientY; if (l.pegou) { e.preventDefault(); return onde(); } const lado = Math.abs(l.x - l.x0), alto = Math.abs(l.y - l.y0);
    if (l.rola) { app.segura(); caixa.scrollTop -= dy; } else if (lado > 6 && (lado > alto || !l.dedo) || alto > 6 && !l.dedo) ergue(); else if (alto > 8) { l.rola = true; clearTimeout(l.relogio); caixa.scrollTop -= l.y - l.y0; }
  }
  function solta(vale) {
    const l = leva; if (!l) return; clearTimeout(l.relogio); leva = null; l.chip.onpointermove = l.chip.onpointerup = l.chip.onpointercancel = null; if (l.pegou || l.rola) soltou = Date.now(); if (!l.pegou) return; l.fantasma.remove();
    const id = vale && l.alvo && M.nome(l.i) !== undefined ? faz(() => M.leva(l.i, l.alvo.w, l.alvo.junto, l.alvo.lado)) : null; if (id !== null && sel) { sel = { id, era: M.nome(id) }; outro = false; } repinta();
  }
  function fechaPainel() { sel = null; repinta(); }
  function pintaPainel() {
    painel.hidden = !sel; if (!sel) return painel.replaceChildren(); const rolagens = [...painel.querySelectorAll('.rola')].map(e => e.scrollLeft), ac = M.acordes(), { id } = sel, este = id === undefined ? '' : M.nome(id), topo = cria('div', '', 'topo');
    const ficha = (texto, nome, ligada) => { const b = botao(texto, 'ficha', () => poe(nome)); b.setAttribute('aria-pressed', !!ligada); return b; };
    if (este) {
      const n = cria('input'); n.value = este; n.setAttribute('aria-label', 'Nome do acorde. Dá para escrever'); n.autocapitalize = 'characters'; n.spellcheck = false; n.autocomplete = 'off'; n.enterKeyHint = 'done'; n.onfocus = () => n.select(); n.onkeydown = e => { if (e.key === 'Enter') n.blur(); };
      n.onchange = () => { const x = M.valida(n.value); if (!x) { erro = 'Não entendi. Escreva como G, F#m7 ou C/E.'; return repinta(); } poe(x); };
      const mover = cria('div', '', 'mover'); mover.append(icon(VAI[-1], 'Levar para a palavra de antes', () => anda(-1)), cria('span', 'Mover'), icon(VAI[1], 'Levar para a palavra seguinte', () => anda(1)));
      topo.append(n, mover, icon(LIXO, 'Apagar o acorde', () => { sel = null; faz(() => M.tira(id)); repinta(); }));
    } else topo.append(cria('b', sel.titulo));
    topo.append(botao('×', 'fecha', fechaPainel, 'Fechar'));
    const conta = new Map(); for (const { nome } of ac) conta.set(nome, (conta.get(nome) || 0) + 1);
    const daMusica = cria('div', '', 'rola'); daMusica.append(...[...conta].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k]) => ficha(k, k, este === k))); const mais = botao('Outro', 'ficha some1', () => { outro = !outro; repinta(); }); mais.setAttribute('aria-expanded', outro); daMusica.prepend(mais); if (!conta.size) mais.hidden = true;
    const partes = [topo, daMusica];
    if (outro || !conta.size) {
      const N = M.notas(), [f, t, b] = (este && leAcorde(este)) || [-1, '', -1], junto = (f, t, b) => `${N[f]}${t}${b >= 0 ? `/${N[b]}` : ''}`, notas = cria('div', '', 'notas'), tipos = cria('div', '', 'rola'), baixo = cria('select'), op = (v, texto) => { const o = cria('option', texto); o.value = v; baixo.append(o); };
      notas.append(...N.map((n, k) => ficha(n, junto(k, t, b), f === k))); op(-1, 'Baixo'); N.forEach((n, k) => op(k, `/${n}`)); baixo.value = b; baixo.setAttribute('aria-label', 'Baixo do acorde'); baixo.classList.toggle('vale', b >= 0); baixo.onchange = () => poe(junto(f, t, +baixo.value));
      if (f >= 0) tipos.append(...FEITIOS.map(x => ficha(x || 'maior', junto(f, x, b), t === x)), baixo); partes.push(notas, ...f >= 0 ? [tipos] : []);
    }
    const pe = cria('div', '', 'pe'), iguais = este && sel.era && este !== sel.era ? ac.filter(a => a.nome === sel.era).map(a => a.id) : [], q = iguais.length;
    if (q) pe.append(botao(q > 1 ? `Trocar também os outros ${q} ${sel.era}` : `Trocar também o outro ${sel.era}`, 'pil forte', () => { sel.era = este; faz(() => M.trocaAcordes(iguais, este)); repinta(); }));
    if (este && M.cabeDepois(id)) pe.append(botao('Mais um acorde aqui', 'texto', () => { sel = { onde: { depois: id }, titulo: `Acorde depois do ${este}` }; outro = false; repinta(); }));
    if (erro) { const p = cria('small', erro); p.setAttribute('role', 'alert'); pe.prepend(p); } if (pe.firstChild) partes.push(pe);
    painel.replaceChildren(...partes); painel.querySelectorAll('.rola').forEach((e, k) => { e.scrollLeft = rolagens[k] || 0; });
  }

  /* A folha */
  const mal = () => Date.now() - soltou < 350, noAcorde = (id, i) => { const antes = frase ? M.acordes().length : 0, d = frase && i > frase.i; if (frase) { fechaFrase(); if (d && id >= 0) id += M.acordes().length - antes; } if (modo) escolheAcorde(id); };
  function umaLinha(l) {
    const chip = a => { if (a.id === undefined) return cria('span', a.texto, 'fixo'); const b = botao(a.nome, `ac${sel?.id === a.id ? ' marcado' : ''}`, e => { e.stopPropagation(); if (!mal()) noAcorde(a.id, l.i); }, `Trocar o acorde ${a.nome}`); b.dataset.i = a.id; b.onpointerdown = e => pega(e, a.id, b); b.oncontextmenu = e => e.preventDefault(); return b; };
    if (l.tipo === 'parte') return botao(l.texto, 'verso parte', () => { if (!mal()) { const i = depoisDe(l.i); if (modo) abreFrase(i); } }, `Mudar o título ${l.texto}`); const d = cria('div', '', 'verso'); if (typeof l.o === 'number') d.dataset.t = l.o; if (l.tipo) { d.classList.add(l.tipo); d.textContent = l.texto || ''; return d; }
    if (l.so) { d.classList.add('so'); d.dataset.alvo = l.alvo; if (l.pre) d.append(cria('span', l.pre, 'parte'), cria('i', '', 'quebra')); d.append(...l.ac.map(chip)); d.onclick = () => { if (mal()) return; fechaFrase(); if (!modo) return; const t = M.horaDo(l.ac.find(a => a.id !== undefined)?.id); if (t !== undefined) { app.segura(); app.tocaDe(Math.max(0, t - .3)); } else toca(l.i); repinta(); }; return d; }
    const eu = viva === l.i, toque = (e, em) => { e.stopPropagation(); if (mal()) return; const i = depoisDe(l.i); if (!modo) return; if (eu) return abreFrase(i, em); viva = i; sel = null; toca(i); repinta(); }; let c = 0; if (eu) d.classList.add('viva');
    l.palavras.forEach((p, k) => {
      const s = cria('span', '', `pal${sel?.onde?.alvo === p.alvo ? ' marcado' : ''}`), acs = cria('span', '', 'acs'), de = c; c += p.p.length + 1; s.dataset.alvo = p.alvo; acs.append(...p.ac.map(chip));
      if (eu && !p.ac.length) acs.append(botao('+', 'poe', e => { e.stopPropagation(); if (!mal()) escolhePalavra(l.i, k); }, `Pôr um acorde em ${p.p}`)); const b = botao(p.p, '', e => toque(e, de + (e.detail ? letraEm(e, b) ?? p.p.length : 0)), eu ? `${p.p}: mudar a letra` : `${p.p}: tocar este trecho`); s.append(acs, b); d.append(s, ' ');
    }); d.onclick = e => toque(e);
    if (eu) { const f = cria('div', '', 'faz'); f.onclick = e => e.stopPropagation(); f.append(...app.mudo?.() ? [] : [icon('<i></i>', 'Tocar ou pausar', app.tocar, 'redondo tocaAqui'), icon(DENOVO, 'Tocar esta frase de novo', () => toca(l.i), 'redondo')], botao('Mudar a letra', 'texto', () => abreFrase(l.i)), botao('Nova abaixo', 'texto', () => abreFrase(l.i + 1, 0, true))); d.append(f); }
    return d;
  }
  // Toca o trecho da linha
  function toca(i) { const t = M.hora(i) ?? app.horaDe?.(i); if (t !== undefined && t !== null) { app.segura(); app.tocaDe(Math.max(0, t - .3)); } }
  // viva: a escrita que já está na tela fica
  function fazFolha(viva) {
    const sai = [cria('p', app.nota(), 'nota')], a = frase && (viva ? frase.linha : escrita()); let pos = !!a; for (const l of M.cifra()) { if (pos && frase.nova && l.i > frase.i - 1) { sai.push(a); pos = false; } if (pos && !frase.nova && l.i === frase.i) { sai.push(a); pos = false; } else if (!l.fora) sai.push(umaLinha(l)); } if (pos) sai.push(a);
    const pe = cria('div', '', 'peFolha'), t = app.agora(); if (M.temLetra() || M.titulos) pe.append(botao('+ Frase no fim', 'texto', () => comFechada(() => abreFrase(M.conta(), 0, true)))); if (M.titulos) pe.append(botao('+ Título no fim', 'texto', () => comFechada(() => abreFrase(M.conta(), 0, true, true)), 'Pôr um título de parte no fim, como Refrão')); if (t !== null && M.temCifra()) pe.append(botao('+ Acorde onde a música está', 'texto', () => comFechada(() => escolheOnde({ t: app.agora() }, 'Acorde onde a música está')))); sai.push(pe); return sai;
  }
  function repinta() { if (folha && modo) pinta(folha, true); }
  function pinta(s, minha = false) {
    if (leva?.pegou) return; // ao soltar o acorde, pinta de novo
    if (!minha && frase?.campo?.isConnected && s.contains(frase.campo)) return; // outra parte do app mudou: não tira a pessoa do meio da escrita
    const rolou = caixa?.isConnected ? caixa.scrollTop : null, topo = cria('div', '', 'edita'); folha = s; setas = [icon(DESFAZ, 'Desfazer', () => anda1(volta, frente), 'redondo'), icon(REFAZ, 'Refazer', () => anda1(frente, volta), 'redondo')]; pintaSetas();
    const mais = icon(MAIS, app.dizTudo, () => { fechaFrase(); if (modo) { sel = null; modo = modo === 'tudo' ? 'folha' : 'tudo'; repinta(); } }, 'redondo mais'); mais.setAttribute('aria-pressed', modo === 'tudo'); mais.hidden = !M.titulos && !M.temLetra(); topo.append(cria('b', 'Letra e cifra'), ...setas, mais, botao('Pronto', 'pil forte', () => app.fecha(), 'Terminar a edição'));
    if (modo === 'tudo') { const t = cria('div', '', 'tudo'); caixa = painel = null; app.tudo(t, op => { modo = 'folha'; if (op) faz(op); app.pinta(); }); return s.replaceChildren(topo, t); }
    caixa = cria('div', '', 'linhas eFolha'); caixa.id = 'linhas'; app.rolagem(caixa); painel = cria('div', '', 'acorde'); painel.setAttribute('role', 'group'); painel.setAttribute('aria-label', 'Escolher o acorde');
    caixa.append(...fazFolha()); pintaPainel(); s.replaceChildren(topo, caixa, painel); if (frase?.campo) cresce(frase.campo); if (rolou !== null) caixa.scrollTop = rolou; app.remarca();
  }
  // Fecha tudo, com o que estava escrito guardado
  function sai() { if (!modo) return; solta(false); fechaFrase(); modo = ''; frase = sel = folha = caixa = painel = M = null; setas = []; volta = []; frente = []; }
  const guardaJa = () => { if (frase?.campo.value.trim()) guardaFrase(); }; document.addEventListener('visibilitychange', () => { if (document.hidden) guardaJa(); }); addEventListener('pagehide', guardaJa);
  addEventListener('keydown', e => { if (e.key === 'Escape' && sel && !document.querySelector('dialog[open]')) fechaPainel(); });
  return { pinta, sai, aberta: () => !!modo, ocupado: () => !!(frase || sel), abre(f, { id, tudo } = {}) { M = f; modo = tudo ? 'tudo' : 'folha'; viva = -1; volta = []; frente = []; frase = sel = null; if (id !== undefined) { sel = { id, era: M.nome(id) }; viva = linhaDo(id); outro = false; erro = ''; } } };
}
