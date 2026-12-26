// O editor da voz guia, em tela cheia: a música passa por baixo de uma linha parada no meio, e tocar no nome diz que a parte começa ali.
// Cada parte pode ser puxada, andar por tempo ou por compasso, trocar de nome e ser ouvida com a voz guia. Só a tela; as contas do lugar ficam em guia.js.
import { PARTES, noTempo, poeParte } from './guia.js';
const VISTAS = [6, 12, 24, 48, 90], REGUA = 24, FAIXA = 54, FORCA = { intro: .2, verso: .34, pre: .48, refrao: .72, ponte: .42, solo: .2, instrumental: .2, final: .2 };

/* app: o que o editor usa do app.js. partes(): [[hora, código, 1 se em dúvida]]. grava(partes). lista(): as batidas. desenho(): o contorno do som */
export function editaGuia({ cria, botao, app }) {
  let el = null, tela, mexe, topo, hora, tocador, vista = 12, centro = 0, sel = -1, volta = [], som = null, puxada = null, arrasta = false, dono = null, tocava = false, diz = '';
  const partes = () => puxada || app.partes(), dentro = t => Math.max(app.comeca(), Math.min(app.acaba() - .05, t)), uns = () => app.lista().filter(b => b[1]).map(b => b[0]);
  const vai = t => { centro = dentro(t); app.vaiPara(centro); };
  function poe(l, k = sel, frase = '') { volta.push(app.partes()); if (volta.length > 40) volta.shift(); app.grava(l); sel = Math.min(k, l.length - 1); diz = frase; pinta(); }
  // A parte começa onde a música está agora
  function aqui(qual) { const t = noTempo(app.lista(), app.tocando() ? app.ouvido() : centro), [l, k] = poeParte(app.partes(), t, qual, app.lista()); poe(l, -1, `${PARTES[qual]} em ${app.emSegundos(l[k][0])}.`); if (!app.tocando()) centro = dentro(t); }
  function anda(d, compasso) { const l = [...app.partes()], p = l[sel], onde = compasso ? uns() : app.lista().map(b => b[0]), t = d < 0 ? onde.findLast(x => x < p[0] - .02) : onde.find(x => x > p[0] + .02); if (t === undefined || !cabe(l, sel, t)) return; l[sel] = [t, p[1]]; poe(l); if (!app.tocando()) vai(t); }
  const cabe = (l, k, t) => t >= app.comeca() - .3 && t < app.acaba() && (!k || t > l[k - 1][0] + .02) && (k + 1 >= l.length || t < l[k + 1][0] - .02);
  const escolhe = (k, leva = true) => { sel = k; diz = ''; if (k > -1 && leva && !app.tocando()) vai(partes()[k][0]); pinta(); };
  const ouve = () => { const p = app.partes()[sel]; app.vaiPara(dentro(p[0] - Math.max(4, app.compasso() * 1.6))); if (!app.tocando()) app.toca(); };

  function pinta() {
    if (!el) return; const foco = el.contains(document.activeElement) && document.activeElement.dataset.f, l = app.partes(), p = l[sel], b = (texto, f, faz, classe = 'pil', dica) => { const x = botao(texto, classe, faz, dica); x.dataset.f = f; return x; }, linha = (classe, ...x) => { const q = cria('div', '', classe); q.append(...x); return q; }, faltam = l.flatMap((x, k) => x[2] ? [k] : []);
    const des = b('Desfazer', 'des', () => { app.grava(volta.pop()); sel = -1; diz = 'Desfeito.'; pinta(); }, 'texto'); des.hidden = !volta.length; topo.replaceChildren(cria('strong', 'Voz guia'), des, b('Pronto', 'pronto', fecha, 'pil pronto'));
    const nomes = linha('nomes', ...Object.entries(PARTES).map(([qual, nome]) => { const x = b(nome, qual, () => { if (!p) return aqui(qual); const n = [...l]; n[sel] = [p[0], qual]; poe(n); }, 'pil'); x.style.setProperty('--f', `${FORCA[qual] * 100}%`); if (p) x.setAttribute('aria-pressed', p[1] === qual); return x; })), frase = cria('p', '', 'diz'); frase.setAttribute('role', 'status');
    if (p) {
      const viz = (d, dica) => { const x = b(d < 0 ? '‹' : '›', d < 0 ? 'antes' : 'depois', () => escolhe(sel + d), 'seta', dica); x.disabled = !l[sel + d]; return x; }, passo = (texto, f, d, comp) => b(texto, f, () => anda(d, comp), 'pil', `Começar um ${comp ? 'compasso' : 'tempo'} ${d < 0 ? 'antes' : 'depois'}`);
      const qual = cria('div', '', 'qual'); qual.append(cria('b', PARTES[p[1]]), cria('span', `começa em ${app.emSegundos(p[0])}`)); const rep = app.repete(sel);
      mexe.replaceChildren(linha('esta', viz(-1, 'Parte anterior'), qual, viz(1, 'Próxima parte')), ...p[2] ? [linha('avisa', cria('span', 'O app ficou em dúvida, e a voz não avisa esta.'), b('Está certa', 'certa', () => { const n = [...l]; n[sel] = [p[0], p[1]]; poe(n, faltam.find(k => k > sel) ?? faltam.find(k => k !== sel) ?? -1, 'Confirmada.'); if (sel > -1 && !app.tocando()) vai(app.partes()[sel][0]); }, 'pil forte'))] : [],
        linha('passos', passo('‹‹ Compasso', 'c-', -1, true), passo('‹ Tempo', 't-', -1), passo('Tempo ›', 't+', 1), passo('Compasso ››', 'c+', 1, true)), linha('faz', b('Ouvir', 'ouve', ouve, 'pil forte', 'Ouvir a entrada desta parte com a voz guia'), b(rep ? 'Parar de repetir' : 'Repetir', 'rep', () => { app.repetir(rep ? -1 : sel); pinta(); }), b('Apagar', 'apaga', () => poe(l.filter((_, k) => k !== sel), -1, 'Apagada.'))), cria('p', 'O nome desta parte:', 'nota'), nomes, linha('pe', b('Voltar', 'volta', () => escolhe(-1), 'texto')));
    } else {
      frase.textContent = app.achando() ? 'Achando as partes da música. Leva alguns segundos.' : diz || (l.length ? 'Tocou no nome, a parte começa na linha do meio. Para acertar uma, toque nela no desenho.' : 'Toque a música e, quando a parte começar, toque no nome dela.');
      const pe = linha('pe'); if (faltam.length) pe.append(b(`Conferir ${faltam.length} em dúvida`, 'conf', () => escolhe(faltam[0]), 'pil forte')); if (faltam.length > 1) pe.append(b('Confirmar todas', 'todas', () => poe(l.map(([t, q]) => [t, q]), -1, 'Todas confirmadas.'), 'texto')); if (!app.achando()) pe.append(b(l.length ? 'Achar de novo' : 'Achar sozinho', 'acha', () => { if (l.length) volta.push(l); app.acha(); pinta(); }, 'texto'));
      mexe.replaceChildren(cria('p', 'Começa aqui:', 'titulo'), nomes, frase, pe);
    }
    if (foco) el.querySelector(`[data-f="${foco}"]:not(:disabled)`)?.focus({ preventScroll: true }); contaToca(); risca();
  }
  const contaToca = () => { tocador.children[1].textContent = app.tocando() ? 'Pausar' : 'Tocar'; };
  function risca() {
    if (!el) return; const W = tela.clientWidth, H = tela.clientHeight, q = devicePixelRatio || 1; if (!W) return; if (tela.width !== Math.round(W * q) || tela.height !== Math.round(H * q)) { tela.width = Math.round(W * q); tela.height = Math.round(H * q); }
    const g = tela.getContext('2d'), css = getComputedStyle(tela), cor = n => css.getPropertyValue(n).trim(), de = centro - vista / 2, x = t => (t - de) / vista * W, fundo = H - FAIXA, A = (fundo - REGUA) / 2 - 3, meio = REGUA + A + 3, l = partes(), px = W / vista; g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, W, H);
    const a = Math.max(0, x(app.comeca())), z = Math.min(W, x(app.acaba())); g.fillStyle = cor('--caixa'); g.fillRect(a, REGUA, z - a, fundo - REGUA);
    if (som) for (const [f, c, alfa] of [[som.tudo, '--trilho', .9], [som.voz, '--acao', .8]]) { if (!f) continue; g.fillStyle = cor(c); g.globalAlpha = alfa; for (let p = Math.floor(a); p < z; p += 3) { const i = Math.floor((de + p / px) * 100), j = Math.max(i + 1, Math.floor((de + (p + 3) / px) * 100)); let m = 0; for (let k = Math.max(0, i); k < j && k < f.length; k++) if (f[k] > m) m = f[k]; const h = Math.max(.6, (m / som.maior) ** .75 * A); g.fillRect(p, meio - h, 2, 2 * h); } g.globalAlpha = 1; }
    g.textBaseline = 'middle'; const compasso = app.compasso() * px, cada = [1, 2, 4, 8, 16].find(n => n * compasso > 44) || 32; let n = 0; g.font = '600 12px Pistas,sans-serif'; for (const [t, um] of app.lista()) { if (um) n++; const p = x(t); if (p < -40 || p > W + 40) continue; if (um) { g.fillStyle = cor('--suave'); if ((n - 1) % cada === 0) { g.textAlign = 'center'; g.fillText(n, p, REGUA / 2); } if (compasso > 9) { g.globalAlpha = .5; g.fillRect(p - .75, REGUA, 1.5, fundo - REGUA); g.globalAlpha = 1; } } else if (compasso > 90) { g.fillStyle = cor('--suave'); g.globalAlpha = .25; g.fillRect(p - .5, REGUA + 14, 1, fundo - REGUA - 28); g.globalAlpha = 1; } }
    l.forEach(([t, qual, duvida], k) => {
      const p = Math.max(a, x(t)), f = k + 1 < l.length ? x(l[k + 1][0]) : x(app.acaba()); if (f < 0 || p > W) return; const larga = Math.min(W, f) - p; g.save(); g.beginPath(); g.roundRect(p + 1, fundo + 4, Math.max(2, f - p - 2), FAIXA - 6, 9); g.fillStyle = cor('--cor'); g.globalAlpha = FORCA[qual]; g.fill(); g.globalAlpha = 1; if (k === sel) { g.strokeStyle = cor('--tinta'); g.lineWidth = 2.5; g.stroke(); } g.clip();
      g.fillStyle = cor('--tinta'); g.font = '650 14.5px Pistas,sans-serif'; g.textAlign = 'left'; g.fillText((duvida ? '? ' : '') + PARTES[qual], Math.max(p, 0) + 15, fundo + FAIXA / 2 + 1); g.restore(); if (larga < 0) return;
      g.fillStyle = cor('--cor'); g.fillRect(p - 1, REGUA, 2, fundo - REGUA + 4); if (p > a) { g.beginPath(); g.roundRect(p + 5, fundo + 16, 4, FAIXA - 30, 2); g.fill(); }
    });
    g.fillStyle = cor('--forte'); g.fillRect(W / 2 - 1.25, 10, 2.5, H - 10); g.beginPath(); g.moveTo(W / 2 - 7, 2); g.lineTo(W / 2 + 7, 2); g.lineTo(W / 2, 12); g.fill(); hora.textContent = `${app.relogio(centro)} de ${app.relogio(app.acaba())}`;
  }
  // Arrastar o desenho anda na música; arrastar o começo de uma parte muda ela de lugar; tocar em uma parte abre ela
  function pega(e) {
    const q = tela.getBoundingClientRect(), W = q.width, px = W / vista, x0 = e.clientX - q.left, y0 = e.clientY - q.top, em = v => centro + (v.clientX - q.left - W / 2) / px, l = app.partes(), naFaixa = y0 > q.height - FAIXA, c0 = centro; let andou = false; e.preventDefault(); tela.setPointerCapture(e.pointerId);
    const bordas = naFaixa ? l.map(([t], k) => [Math.abs((t - centro) * px + W / 2 + 6 - x0), k]).filter(([d, k]) => d < 20 && l[k][0] > app.comeca() + .05).sort((a, b) => a[0] - b[0]) : [], k = bordas[0]?.[1], t0 = em(e);
    tela.onpointermove = v => {
      if (!andou && Math.abs(v.clientX - e.clientX) < 6) return; andou = true; arrasta = true;
      if (k !== undefined) { const n = [...l], t = noTempo(app.lista(), l[k][0] + (v.clientX - e.clientX) / px); if (cabe(l, k, t)) { n[k] = [t, l[k][1]]; puxada = n; sel = k; } } else centro = dentro(c0 - (v.clientX - e.clientX) / px); risca();
    };
    tela.onpointerup = tela.onpointercancel = v => {
      tela.onpointermove = tela.onpointerup = tela.onpointercancel = null; arrasta = false; const foi = puxada; puxada = null; if (foi) return poe(foi, k); if (andou) return k === undefined ? vai(centro) : risca(); if (v.type === 'pointercancel') return;
      if (naFaixa) { const i = l.findLastIndex(p => p[0] <= t0); escolhe(i === sel ? -1 : i); } else { if (sel > -1) escolhe(-1); vai(t0); risca(); }
    };
  }
  function segue(eu) { if (!el || eu !== dono) return; if (app.tocando() && !arrasta) { centro = app.agora(); risca(); } if (tocava !== app.tocando()) { tocava = app.tocando(); if (!tocava && !arrasta) centro = dentro(app.agora()); contaToca(); risca(); } requestAnimationFrame(() => segue(eu)); }
  const teclas = e => { if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); tocador.children[1].click(); } if (sel > -1 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); anda(e.key === 'ArrowLeft' ? -1 : 1, e.shiftKey); } };
  function abre(k = -1) {
    if (el) return; dono = {}; volta = []; som = null; diz = ''; el = cria('dialog', '', 'editaguia'); el.dataset.id = 'guia'; el.setAttribute('aria-label', 'Editar a voz guia'); topo = cria('div', '', 'topo'); mexe = cria('div', '', 'mexe'); hora = cria('span', '', 'hora'); tela = cria('canvas'); tela.setAttribute('role', 'img'); tela.setAttribute('aria-label', 'A música e as partes. Arraste para andar.'); tela.onpointerdown = pega; tela.onwheel = e => { e.preventDefault(); centro = dentro(centro + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / 900 * vista); clearTimeout(tela.para); tela.para = setTimeout(() => el && vai(centro), 200); risca(); };
    const zoom = d => { vista = VISTAS[Math.max(0, Math.min(VISTAS.length - 1, VISTAS.indexOf(vista) + d))]; risca(); }, z = cria('div', '', 'zoom'); z.append(botao('−', '', () => zoom(1), 'Ver de longe'), botao('+', '', () => zoom(-1), 'Ver de perto')); tocador = cria('div', '', 'tocador'); tocador.append(hora, botao('Tocar', 'pil toca2', () => app.tocando() ? app.pausa() : app.toca()), z);
    el.append(topo, tela, tocador, mexe); el.onkeydown = teclas; el.oncancel = e => { e.preventDefault(); if (sel > -1) escolhe(-1); else fecha(); }; el.onclose = () => fecha(); document.body.append(el); el.showModal(); centro = dentro(app.agora()); sel = -1; tocava = app.tocando(); addEventListener('resize', risca); if (k > -1) escolhe(k); else pinta(); const eu = dono; requestAnimationFrame(() => segue(eu));
    app.desenho().then(s => { if (eu !== dono || !s) return; s.maior = s.tudo.reduce((m, v) => Math.max(m, v), .02); som = s; risca(); }).catch(e => console.warn(e));
  }
  function fecha() { if (!el) return; const e = el; el = null; dono = null; puxada = null; removeEventListener('resize', risca); if (e.open) e.close(); e.remove(); app.fechou(); }
  return { abre, fecha, aberta: () => !!el, refaz() { if (el && !puxada) { if (sel >= app.partes().length) sel = -1; pinta(); } } };
}
