// A edição da letra e da cifra na própria folha. Em Letra, tocar na frase abre a escrita ali mesmo; em Cifra, tocar na palavra põe um acorde e tocar no acorde troca.
// Tudo se guarda na hora, e a seta desfaz. Só a tela; as contas da hora de cada palavra e de cada acorde ficam em letra.js.
import { emTexto, trocaFrase, comCifra, insere, horaNaPalavra, horaDepois, moveAcorde, tiraAcorde, leAcorde, limpo } from './letra.js';
import { TIPOS } from './acordes.js';
const icone = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`, DESFAZ = icone('M8 5 4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11h-4'), LIXO = icone('M4.500 7h15M9.500 7V4.500h5V7M6.500 7l1 12.500h9l1-12.500M10 11v5M14 11v5'), MAIS = icone('M5 12h.01M12 12h.01M19 12h.01'), VAI = { '-1': icone('m14 6-6 6 6 6'), 1: icone('m10 6 6 6-6 6') };
const FEITIOS = ['', 'm', '7', 'm7', '7M', '4', '9', '°', 'm7(b5)'], tipoDe = a => typeof a[2] === 'string' ? a[2] : TIPOS[a[2]][0];

/* app: o que a edição usa do app.js. musica(): a que está aberta. guarda(campos, quieto): grava nela e, sem quieto, pinta a tela de novo. tudo(s): a tela com a letra inteira, a busca e a escuta com cuidado */
export function editaLetra({ cria, botao, app }) {
  let modo = '', frase = null, sel = null, volta = [], outro = false, erro = '', caixa = null, folha = null, painel = null, desfaz = null, espera = 0, primeira = 0;
  // frase: { i, nova, texto: como estava, campo, linha }. sel: { a: o acorde, era, eram } ou { t: a hora do que vai entrar, titulo }
  const linhas = () => app.musica().letra?.linhas || [], acordes = () => app.musica().acordes || [], nome = a => app.nomeAcorde(a), fim = () => app.musica().dura;
  const icon = (svg, diz, faz, classe = '') => { const b = botao('', classe, faz, diz); b.innerHTML = svg; b.title = diz; return b; };
  const segura = b => { b.onmousedown = e => e.preventDefault(); return b; }; // tocar aqui não fecha o teclado
  function grava(campos, quieto) {
    const { letra, acordes: ac, minhaCifra } = app.musica(); volta.push({ letra, ...'acordes' in campos && { acordes: ac, minhaCifra } }); if (volta.length > 60) volta.shift(); if (desfaz) desfaz.disabled = false; app.guarda(campos, quieto);
  }
  const gravaLinhas = (l, quieto) => grava({ letra: { ...app.musica().letra, linhas: l, fonte: 'sua' } }, quieto), gravaAcordes = l => grava({ acordes: l, minhaCifra: 1 });
  function apagouTudo() { const { letra } = app.musica(); modo = ''; volta = []; app.guarda({ letra: undefined }); app.avisa('A letra foi apagada', 'Desfazer', () => app.guarda({ letra }), 15000); }

  /* A escrita de uma frase */
  // Guarda o que está escrito, sem fechar. Devolve quantas linhas da letra ficaram no lugar desta
  function guardaFrase() {
    const { i, nova, campo } = frase, agora = campo.value; if (nova ? !agora.trim() : agora.trim() === emTexto(linhas()[i] || [])) return +!nova;
    const r = trocaFrase(linhas(), i, agora, nova, fim()); if (r.n) { gravaLinhas(r.linhas, true); frase.nova = false; } else if (r.linhas.length) gravaLinhas(r.linhas, true); else { frase = null; apagouTudo(); } return r.n;
  }
  function fechaFrase() {
    clearTimeout(espera); if (!frase) return 1; const { i, texto } = frase, n = guardaFrase(); if (!frase) return 0; const nova = frase.nova; frase = null; if (n !== 1 || nova || !texto) return n;
    const chave = l => limpo(emTexto(l)), era = limpo(texto), agora = emTexto(linhas()[i]); if (chave(linhas()[i]) === era && agora === texto) return n; const iguais = linhas().filter((l, k) => k !== i && chave(l) === era && emTexto(l) !== agora).length;
    if (iguais) app.avisa(iguais > 1 ? `Há mais ${iguais} frases iguais` : 'Há outra frase igual', 'Mudar também', () => { fechaFrase(); let l = linhas(); for (let k = 0; k < l.length; k++) if (chave(l[k]) === era) l = trocaFrase(l, k, agora, false, fim()).linhas; gravaLinhas(l); }, 12000);
    return n;
  }
  function abreFrase(i, em, nova = false) {
    if (modo !== 'letra') return; sel = null; const l = linhas()[i]; if (!nova && !l) return; const texto = nova ? '' : emTexto(l); frase = { i, nova, texto, campo: null }; repinta();
    const { campo, linha } = frase; app.segura(); caixa.scrollTo({ top: Math.max(0, linha.offsetTop - 70) }); campo.focus({ preventScroll: true }); const c = em ?? texto.length; campo.setSelectionRange(c, c); if (!nova && !app.tocando()) app.vaiPara(Math.max(0, l[0][0] - .3));
  }
  const cresce = c => { c.style.height = 'auto'; c.style.height = `${c.scrollHeight}px`; };
  // Enter, ou um texto colado com várias linhas: tudo menos o último pedaço vira frase pronta, e a escrita segue no último, com o teclado aberto
  function divide() {
    const { campo, linha } = frase, p = campo.value.split(/\r?\n/), resto = p.pop().trim(), prontas = p.map(x => x.trim()).filter(limpo); campo.value = resto; if (!prontas.length) return cresce(campo);
    const { i, nova } = frase, todas = [...prontas, ...limpo(resto) ? [resto] : []].join('\n'), r = trocaFrase(linhas(), i, todas, nova, fim()); if (r.n !== 1 || nova || todas !== emTexto(linhas()[i])) gravaLinhas(r.linhas, true);
    const k = limpo(resto) ? r.n - 1 : r.n; for (let q = 0; q < k; q++) linha.before(umaFrase(r.linhas[i + q])); Object.assign(frase, { i: i + k, nova: !limpo(resto), texto: '' }); if (!frase.nova) linha.dataset.t = r.linhas[i + k][0][0]; app.remarca(); campo.setSelectionRange(0, 0); cresce(campo); caixa.scrollTo({ top: Math.max(0, linha.offsetTop - 70) });
  }
  // Apagar no começo da frase junta com a de cima
  function junta() {
    const { i, campo, linha } = frase, antes = linha.previousElementSibling; if (!antes?.classList.contains('verso')) return; const n = guardaFrase(); if (!frase) return; const l = linhas(), onde = emTexto(l[i - 1]).length, meio = n && !frase.nova ? l[i] : [];
    if (meio.length) gravaLinhas([...l.slice(0, i - 1), [...l[i - 1], ...meio], ...l.slice(i + 1)], true); antes.remove(); Object.assign(frase, { i: i - 1, nova: false, texto: '' }); linha.dataset.t = l[i - 1][0][0]; app.remarca(); campo.value = emTexto(linhas()[i - 1]); const c = onde + !!meio.length; campo.setSelectionRange(c, c); cresce(campo);
  }
  function escrita(l) {
    const d = cria('div', '', 'verso escrita'), c = cria('textarea'), acoes = cria('div', '', 'faz'); d.dataset.t = l?.[0][0] ?? linhas()[frase.i - 1]?.at(-1)[0] ?? 0; c.rows = 1; c.value = frase.texto; c.setAttribute('aria-label', 'Escrever a frase'); c.placeholder = 'Escreva a frase'; c.autocapitalize = 'sentences'; c.enterKeyHint = 'enter';
    c.oninput = () => c.value.includes('\n') ? divide() : cresce(c);
    c.onkeydown = e => { if (e.key === 'Escape') { e.preventDefault(); fechaFrase(); repinta(); } else if (e.key === 'Backspace' && !c.selectionStart && !c.selectionEnd && frase.i) { e.preventDefault(); junta(); } };
    c.onblur = () => { clearTimeout(espera); espera = setTimeout(() => { if (frase?.campo !== c || document.activeElement === c) return; fechaFrase(); repinta(); }, 400); }; // trocar de aplicativo não fecha: dá para copiar de lá e colar aqui
    acoes.append(segura(botao('Frase nova abaixo', 'texto', () => { c.focus(); c.value += '\n'; divide(); })), segura(botao('Apagar', 'texto', () => { c.value = ''; fechaFrase(); repinta(); }, 'Apagar a frase')), segura(botao('Pronto', 'texto', () => { fechaFrase(); repinta(); }, 'Guardar a frase')));
    d.append(c, acoes); frase.campo = c; frase.linha = d; return d;
  }
  // Em qual letra o dedo tocou, para o cursor já nascer ali
  const letraEm = (e, d) => { const r = document.caretRangeFromPoint?.(e.clientX, e.clientY), p = r ? [r.startContainer, r.startOffset] : (q => q && [q.offsetNode, q.offset])(document.caretPositionFromPoint?.(e.clientX, e.clientY)); return p && p[0].nodeType === 3 && d.contains(p[0]) ? p[1] : undefined; };
  function umaFrase(l) {
    const d = cria('button', emTexto(l), 'verso'); d.type = 'button'; d.dataset.t = l[0][0];
    d.onclick = e => { const em = e.detail ? letraEm(e, d) : undefined, todas = [...caixa.querySelectorAll('.verso')], p = todas.indexOf(d), aberta = frase ? todas.indexOf(frase.linha) : -1, n = fechaFrase(); if (modo) abreFrase(primeira + p + (aberta >= 0 && p > aberta ? n - 1 : 0), em); }; return d;
  }

  /* Os acordes */
  function escolheAcorde(a) { const ac = acordes(); if (!ac[a]) return; outro = false; erro = ''; const era = nome(ac[a]); sel = { a, era }; olha(ac[a][0]); }
  function escolhePalavra(w, p) { const t = horaNaPalavra(linhas(), acordes(), w); outro = false; erro = ''; sel = { t: t ?? p.t, w, titulo: `Acorde em “${p.p}”` }; olha(p.t); }
  function olha(t) { app.segura(); if (!app.tocando()) app.vaiPara(Math.max(0, t - .3)); repinta(); caixa.querySelector('.marcado')?.scrollIntoView({ block: 'nearest' }); }
  function poe(valor) { // valor: [fundamental, tipo, baixo], no tom da gravação
    erro = ''; const ac = acordes(); if (sel.a === undefined) { const r = insere(ac, sel.t, valor); sel = { a: r.i, era: '' }; return gravaAcordes(r.acordes); }
    if (nome(ac[sel.a]) === nome([0, ...valor])) return repinta(); gravaAcordes(ac.map((a, k) => k === sel.a ? [a[0], ...valor] : a));
  }
  function anda(d) { const r = moveAcorde(linhas(), acordes(), sel.a, d, app.comeca(), app.acaba()); if (!r) return; sel.a = r.i; app.segura(); gravaAcordes(r.acordes); caixa.querySelector('.marcado')?.scrollIntoView({ block: 'nearest' }); }
  function fechaPainel() { sel = null; repinta(); }
  function pintaPainel() {
    painel.hidden = !sel; if (!sel) return painel.replaceChildren(); const rolagens = [...painel.querySelectorAll('.rola')].map(e => e.scrollLeft), ac = acordes(), este = sel.a === undefined ? null : ac[sel.a], topo = cria('div', '', 'topo');
    const ficha = (texto, valor, ligada, diz) => { const b = botao(texto, 'ficha', () => poe(valor), diz); b.setAttribute('aria-pressed', !!ligada); return b; };
    if (este) {
      const n = cria('input'); n.value = nome(este); n.setAttribute('aria-label', 'Nome do acorde. Dá para escrever'); n.autocapitalize = 'characters'; n.spellcheck = false; n.autocomplete = 'off'; n.enterKeyHint = 'done'; n.onfocus = () => n.select(); n.onkeydown = e => { if (e.key === 'Enter') n.blur(); };
      n.onchange = () => { const x = n.value.trim() && leAcorde(n.value); if (!x || x[0] < 0) { erro = 'Não entendi. Escreva como G, F#m7 ou C/E.'; return repinta(); } poe([app.semTom(x[0]), x[1], x[2] < 0 ? -1 : app.semTom(x[2])]); };
      topo.append(n, icon(VAI[-1], 'Levar para a palavra de antes', () => anda(-1)), icon(VAI[1], 'Levar para a palavra seguinte', () => anda(1)), icon(LIXO, 'Apagar o acorde', () => { const l = tiraAcorde(ac, sel.a); sel = null; gravaAcordes(l); }));
    } else topo.append(cria('b', sel.titulo));
    topo.append(botao('×', 'fecha', fechaPainel, 'Fechar'));
    const conta = new Map(); for (const a of ac) if (a[1] >= 0) { const k = nome(a), x = conta.get(k) || { a, n: 0 }; x.n++; conta.set(k, x); }
    const daMusica = cria('div', '', 'rola'); daMusica.append(...[...conta].sort((a, b) => b[1].n - a[1].n).slice(0, 14).map(([k, { a }]) => ficha(k, a.slice(1), este && nome(este) === k))); const mais = botao('Outro', 'ficha some1', () => { outro = !outro; repinta(); }); mais.setAttribute('aria-expanded', outro); daMusica.prepend(mais); if (!conta.size) mais.hidden = true;
    const partes = [topo, daMusica];
    if (outro || !conta.size) {
      const [f, t, b] = este ? [este[1], tipoDe(este), este[3]] : [-1, '', -1], notas = cria('div', '', 'notas'), tipos = cria('div', '', 'rola'), baixo = cria('select'), op = (v, texto) => { const o = cria('option', texto); o.value = v; baixo.append(o); };
      for (let k = 0; k < 12; k++) { const n = app.semTom(k); notas.append(ficha(app.nota(n), [n, t, b], f === n)); }
      op(-1, 'Baixo'); for (let k = 0; k < 12; k++) op(app.semTom(k), `/${app.nota(app.semTom(k))}`); baixo.value = b; baixo.setAttribute('aria-label', 'Baixo do acorde'); baixo.classList.toggle('vale', b >= 0); baixo.onchange = () => poe([f, t, +baixo.value]);
      tipos.append(...FEITIOS.map(x => ficha(x || 'maior', [f, x, b], este && t === x)), baixo); if (este) partes.push(notas, tipos); else partes.push(notas);
    }
    const pe = cria('div', '', 'pe'), agora = este && nome(este), iguais = este && sel.era && agora !== sel.era ? ac.filter(a => nome(a) === sel.era).length : 0;
    if (iguais) pe.append(botao(iguais > 1 ? `Trocar também os outros ${iguais} ${sel.era}` : `Trocar também o outro ${sel.era}`, 'pil forte', () => { const { era } = sel, v = este.slice(1); sel.era = agora; gravaAcordes(ac.map(a => nome(a) === era ? [a[0], ...v] : a)); }));
    if (este && horaDepois(linhas(), ac, sel.a) !== null) pe.append(botao('Mais um acorde aqui', 'texto', () => { sel = { t: horaDepois(linhas(), acordes(), sel.a), titulo: `Acorde depois do ${agora}` }; outro = false; repinta(); }));
    if (erro) { const p = cria('small', erro); p.setAttribute('role', 'alert'); pe.prepend(p); } if (pe.firstChild) partes.push(pe);
    painel.replaceChildren(...partes); painel.querySelectorAll('.rola').forEach((e, k) => { e.scrollLeft = rolagens[k] || 0; });
  }

  /* A folha */
  function pintaLetras() { const L = linhas(); let p = -1; L.forEach((l, i) => { if (frase && !frase.nova && frase.i === i) { p = p < 0 ? i : p; return caixa.append(escrita(l)); } if (frase?.nova && frase.i === i) caixa.append(escrita()); if (l[0][0] >= app.acaba() || (L[i + 1]?.[0][0] ?? fim()) <= app.comeca()) return; if (p < 0) p = i; caixa.append(umaFrase(l)); }); primeira = Math.max(0, p); if (frase?.nova && frase.i >= L.length) caixa.append(escrita()); }
  function pintaCifra() {
    const ac = acordes(), V = comCifra(linhas(), ac); let w = 0;
    const acorde = i => { const b = botao(nome(ac[i]), `ac${sel?.a === i ? ' marcado' : ''}`, e => { e.stopPropagation(); escolheAcorde(i); }, `Trocar o acorde ${nome(ac[i])}`); return b; };
    for (const [i, l] of V.entries()) {
      const fora = l.t >= app.acaba() || (V[i + 1]?.t ?? fim()) <= app.comeca(), d = cria('div', '', 'verso'); d.dataset.t = l.t;
      if (l.palavras) for (const p of l.palavras) { const eu = w++, s = cria('span', '', `pal${sel?.w === eu && sel.a === undefined ? ' marcado' : ''}`), c = cria('span', '', 'acs'); if (p.ac.length) c.append(...p.ac.map(acorde)); else c.append(cria('i', '+')); const b = botao(p.p, '', null, p.ac.length ? `${p.p}: trocar o acorde` : `${p.p}: pôr um acorde`); s.onclick = () => p.ac.length ? escolheAcorde(p.ac[0]) : escolhePalavra(eu, p); s.append(c, b); d.append(s, ' '); }
      else { d.classList.add('so'); d.append(...l.ac.map(acorde)); } if (!fora) caixa.append(d);
    }
  }
  function repinta() { if (folha && modo) pinta(folha, true); }
  function pinta(s, minha = false) {
    if (!minha && frase?.campo?.isConnected && s.contains(frase.campo)) return; // outra parte do app mudou: não tira a pessoa do meio da escrita
    const rolou = caixa?.isConnected ? caixa.scrollTop : null, topo = cria('div', '', 'edita'), abas = cria('div', '', 'abas'); folha = s; desfaz = icon(DESFAZ, 'Desfazer', () => { fechaFrase(); const x = volta.pop(); if (!x) return repinta(); sel = null; app.guarda(x); }, 'redondo'); desfaz.disabled = !volta.length; abas.setAttribute('role', 'group'); abas.setAttribute('aria-label', 'O que editar');
    for (const [m, t] of [['letra', 'Letra'], ['cifra', 'Cifra']]) { const b = botao(t, '', () => { fechaFrase(); if (modo && modo !== m) trocaModo(m); }); b.setAttribute('aria-pressed', modo === m); abas.append(b); }
    const mais = icon(MAIS, 'Letra inteira e busca na internet', () => { fechaFrase(); if (modo) { sel = null; modo = modo === 'tudo' ? 'letra' : 'tudo'; repinta(); } }, 'redondo mais'); mais.setAttribute('aria-pressed', modo === 'tudo'); topo.append(abas, desfaz, mais, botao('Pronto', 'pil forte', () => app.fecha(), 'Terminar a edição'));
    if (modo === 'tudo') { const t = cria('div', '', 'tudo'); caixa = painel = null; app.tudo(t, l => { modo = 'letra'; if (l.length) gravaLinhas(l); else apagouTudo(); }); return s.replaceChildren(topo, t); }
    caixa = cria('div', '', `linhas ${modo === 'letra' ? 'eLetra' : 'eCifra'}`); caixa.id = 'linhas'; app.rolagem(caixa); painel = cria('div', '', 'acorde'); painel.setAttribute('role', 'group'); painel.setAttribute('aria-label', 'Escolher o acorde');
    const pronta = modo === 'letra' || app.musica().acordes; caixa.append(cria('p', modo === 'letra' ? 'Toque na frase para corrigir.' : pronta ? 'Toque na palavra para pôr um acorde, ou no acorde para trocar.' : 'O app ainda está descobrindo os acordes. Eles aparecem aqui quando ficarem prontos.', 'nota'));
    if (modo === 'letra') { pintaLetras(); caixa.append(botao('+ Frase no fim', 'texto', () => { fechaFrase(); if (modo) abreFrase(linhas().length, 0, true); })); } else if (pronta) pintaCifra();
    pintaPainel(); s.replaceChildren(topo, caixa, painel); if (frase?.campo) cresce(frase.campo); if (rolou !== null) caixa.scrollTop = rolou; app.remarca();
  }
  // De Letra para Cifra, ou de volta, a folha fica na mesma frase
  function trocaModo(m) {
    const V = caixa ? [...caixa.querySelectorAll('.verso')] : [], k = V.findIndex(d => d.offsetTop + d.offsetHeight / 2 > caixa.scrollTop), t = k > 0 ? +V[k].dataset.t : -1; modo = m; sel = null; app.segura(); repinta();
    if (caixa) caixa.scrollTop = t < 0 ? 0 : [...caixa.querySelectorAll('.verso')].find(d => +d.dataset.t >= t)?.offsetTop || 0;
  }
  // Fecha tudo, com o que estava escrito guardado
  function sai() { if (!modo) return; fechaFrase(); modo = ''; frase = sel = folha = caixa = painel = desfaz = null; volta = []; }
  document.addEventListener('visibilitychange', () => { if (document.hidden && frase && frase.campo.value.trim()) guardaFrase(); }); addEventListener('pagehide', () => { if (frase && frase.campo.value.trim()) guardaFrase(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && sel && !document.querySelector('dialog[open]')) fechaPainel(); });
  return { pinta, sai, aberta: () => !!modo, ocupado: () => !!(frase || sel), abre(m = 'letra', a) { modo = m; volta = []; frase = sel = null; if (a !== undefined) { sel = { a, era: nome(acordes()[a]) }; outro = false; erro = ''; } } };
}
