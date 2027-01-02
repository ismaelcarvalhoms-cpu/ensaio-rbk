// A mesa de revisão do metrônomo: abre por cima da lista, logo acima do painel de tocar, sem empurrar as trilhas.
// Mostra o som de perto com cada batida em cima; a pessoa acerta uma batida, um trecho ou a música toda.
import * as R from './revisa.js';
const FAISCA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m11 3 2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 16v5M16.5 18.5h5"/></svg>';
const VISTAS = [3, 5, 8, 14, 25], ALTO = 132, TOPO = 22, PE = 26;

/* app: o que a mesa usa do app.js. pulso() e grava(pulso): as batidas da música aberta. ouve(trecho, anda): a inteligência ouve de novo. desenho(): o contorno do som */
export function mesa({ cria, botao, painel, app }) {
  let el = null, tela, vista, quanto, trecho, tudo, sel, volta, som, batendo, ocupada, inteira, fase, corta, diz, quadro, dono;
  const pulso = app.pulso, lista = () => pulso().lista, onde = () => tudo ? [app.comeca(), app.acaba()] : trecho, duvida = () => (pulso().duvida || []).filter(([a, z]) => z > app.comeca() && a < app.acaba());
  const passo = () => 60 / pulso().bpm, noFim = v => Math.max(app.comeca() - .3, Math.min(app.acaba() - vista + .3, v));
  const mostra = (a, z) => { quanto = noFim((a + z) / 2 - vista / 2); };
  function poe(l, frase = '', resto = {}) {
    const p = pulso(); if (JSON.stringify(l) === JSON.stringify(p.lista) && !resto.duvida) { sel = null; diz = frase || 'Já estava assim.'; return pinta(); }
    volta.push(p); if (volta.length > 40) volta.shift(); app.grava({ ...p, ...resto, lista: l, bpm: R.andamento(l), tempos: R.tempos(l), auto: resto.auto === undefined ? p.auto || p.lista : resto.auto || undefined }); sel = null; diz = frase; pinta();
  }
  // Leva a um trecho, com ele inteiro na tela
  function vaiAte(d) { trecho = [...d]; tudo = false; sel = null; vista = VISTAS.find(v => v > (d[1] - d[0]) * 1.2) || VISTAS.at(-1); mostra(...d); pinta(); }
  function confere(lado) { const l = duvida(); if (!l.length) return; const i = l.findIndex(d => d[0] === trecho[0]); vaiAte(l[i < 0 ? 0 : (i + lado + l.length) % l.length]); }
  function certo() { const p = pulso(), l = duvida(), i = l.findIndex(d => d[0] < trecho[1] && d[1] > trecho[0]); if (i < 0) return; const fica = l.filter((_, k) => k !== i); app.grava({ ...p, duvida: fica }); if (fica.length) vaiAte(fica[i % fica.length]); else { diz = 'Tudo conferido.'; pinta(); } }

  // Corrigir com IA: na música toda ou só no trecho. O que ela muda pode ser desfeito
  async function comIA(toda) {
    const t = toda ? null : [...trecho], eu = dono; ocupada = 0; fase = 'prepara'; inteira = toda; diz = ''; const para = corta = new AbortController(); pinta(); let r; try { r = await app.ouve(t, (f, qual) => { ocupada = f; fase = qual; if (eu === dono && el) contaOuvindo(); }, para.signal); } catch (e) { console.warn(e); } if (eu !== dono) return; ocupada = null;
    if (para.signal.aborted) { diz = 'Cancelado. Nada mudou.'; return pinta(); } if (!el) return;
    if (!r) { diz = 'Não consegui ouvir de novo. Confira a internet e tente outra vez.'; return pinta(); } const antes = lista(), nova = t ? R.emenda(antes, r.lista, t) : r.lista, n = R.mudancas(antes, nova), toca = ([a, z]) => t && a < t[1] && z > t[0], falta = t ? [...(pulso().duvida || []).filter(d => !toca(d)), ...r.duvida.filter(toca)].sort((a, b) => a[0] - b[0]) : r.duvida;
    poe(nova, !n ? 'A IA ouviu e achou as mesmas batidas. Se não está certo, toque em Bater junto.' : `A IA corrigiu ${t ? 'o trecho' : n === 1 ? '1 lugar' : `${n} lugares`}. Toque em Ouvir para conferir; Desfazer volta como estava.${falta.length ? ` ${falta.length === 1 ? 'Ficou 1 trecho' : `Ficaram ${falta.length} trechos`} em amarelo para você conferir.` : ''}`, t ? { duvida: falta } : { duvida: falta, v: r.v });
  }
  /* Bater junto: a música toca desde um pouco antes do trecho e cada toque vira uma batida */
  function comecaBater() { batendo = []; sel = null; diz = ''; app.cala(true); app.vaiPara(onde()[0] - 4 * passo()); app.toca(); pinta(); el.querySelector('.bate').focus({ preventScroll: true }); }
  function bateu() { batendo.push(app.ouvido()); const b = el.querySelector('.bate'); b.firstChild.textContent = batendo.length; b.classList.remove('foi'); void b.offsetWidth; b.classList.add('foi'); }
  function paraBater(vale) {
    const t = batendo.map(x => som ? R.encosta(x, som.tudo) : x); batendo = null; app.cala(false); app.pausa(); if (!vale) { diz = ''; return pinta(); }
    if (t.length < 2) { diz = 'Bata pelo menos duas vezes para eu marcar.'; return pinta(); } poe(R.batidas(lista(), t), `Marquei ${t.length} batidas. Toque em Ouvir para conferir.`); app.vaiPara(t[0] - 1);
  }
  const teclas = e => {
    if (!el || e.target.closest?.('input,textarea,dialog')) return; const para = () => { e.preventDefault(); e.stopPropagation(); };
    if (batendo) { if (e.key === ' ' || e.key === 'Enter') { if (e.target.closest?.('.para')) return; para(); if (!e.repeat) bateu(); } else if (e.key === 'Escape') { para(); paraBater(false); } return; }
    if (e.key === 'Escape') { para(); return sel === null ? fecha() : (sel = null, pinta()); } if (sel === null) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { para(); poe(R.apaga(lista(), sel)); } if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { para(); const i = sel; poe(R.move(lista(), i, lista()[i][0] + (e.key === 'ArrowLeft' ? -.01 : .01))); sel = i; pinta(); }
  };

  /* A tela */
  function pinta() {
    if (!el) return; const foco = el.contains(document.activeElement) && document.activeElement.dataset.f, l = lista(), d = duvida(), i = d.findIndex(x => x[0] === trecho[0]), topo = cria('div', '', 'topo'), acoes = cria('div', '', 'acoes'), frase = cria('p', '', 'diz'), pe = cria('div', '', 'pe'); pe.append(frase); el.classList.toggle('batendo', !!batendo);
    const b = (texto, faz, dica, classe = 'pil') => { const x = botao(texto, classe, faz); if (dica) x.title = dica; x.dataset.f = texto; x.disabled = ocupada !== null && !/pronto/.test(classe); return x; };
    topo.append(cria('strong', 'Revisar metrônomo')); if (d.length && !batendo) { const c = cria('div', '', 'confere'); c.append(b('‹', () => confere(-1), 'Trecho anterior', ''), cria('span', i < 0 ? `${d.length} para conferir` : `Conferir ${i + 1} de ${d.length}`), b('›', () => confere(1), 'Próximo trecho', '')); if (i >= 0) c.append(b('Está certo', certo, 'Este trecho não precisa de correção', 'texto')); topo.append(c); }
    const fim = cria('div', '', 'fim'), des = b('Desfazer', () => { const p = volta.pop(); app.grava(p); sel = null; diz = 'Desfeito.'; pinta(); }, '', 'texto'); des.disabled ||= !volta.length; fim.append(des, b('Pronto', fecha, '', 'pil pronto')); if (!batendo) topo.append(fim);
    if (batendo) {
      const bate = cria('button', '', 'bate'); bate.type = 'button'; bate.append(cria('b', '0'), cria('span', 'Toque aqui em cada tempo')); bate.onpointerdown = e => { e.preventDefault(); bateu(); }; acoes.append(bate, b('Pronto', () => paraBater(true), '', 'pil forte para'), b('Cancelar', () => paraBater(false), '', 'pil para')); frase.textContent = 'Bata junto com a música, aqui ou na barra de espaço. As suas batidas entram no lugar das que estavam.';
    } else if (sel !== null) {
      const x = l[sel], n = R.numeros(l)[sel]; acoes.append(b('‹', () => { sel = Math.max(0, sel - 1); segue(); pinta(); }, 'Batida anterior', 'pil seta'), cria('b', `Batida ${n}`, 'qual'), b('›', () => { sel = Math.min(l.length - 1, sel + 1); segue(); pinta(); }, 'Próxima batida', 'pil seta'),
        b('É o 1', () => poe(R.oUm(l, sel, tudo ? null : trecho), tudo ? 'Todos os tempos 1 andaram junto.' : 'Contei de novo daqui até o fim do trecho.'), 'O compasso começa nesta batida', 'pil forte'), b('Pôr outra depois', () => poe(R.poe(l, sel))), b('Apagar', () => poe(R.apaga(l, sel))), b('Voltar', () => { sel = null; pinta(); }, '', 'texto')); frase.textContent = `Em ${app.emSegundos(x[0])}. Arraste a batida para mudar de lugar.`;
    } else {
      const escolhe = cria('div', '', 'onde'), c = R.tempos(l, onde()), comp = cria('div', '', 'comp'); for (const [nome, v] of [['Este trecho', false], ['Música toda', true]]) { const x = b(nome, () => { tudo = v; pinta(); }, '', ''); x.setAttribute('aria-pressed', tudo === v); escolhe.append(x); }
      const muda = n => poe(R.compasso(l, onde(), n), `Compasso de ${n} tempos.`); comp.append(b('−', () => muda(Math.max(2, c - 1)), 'Um tempo a menos no compasso', ''), cria('span', `${c} tempos`), b('+', () => muda(Math.min(12, c + 1)), 'Um tempo a mais no compasso', ''));
      const ouvir = b(app.tocando() ? 'Parar' : 'Ouvir', () => { if (app.tocando()) app.pausa(); else { app.liga(); if (!tudo) app.vaiPara(trecho[0] - 1); app.toca(); } setTimeout(pinta); }, 'Ouvir com o metrônomo'); ouvir.dataset.f = 'ouvir'; const ia = b('Corrigir com IA', () => comIA(true), 'A IA ouve a música inteira e corrige as falhas', 'pil forte comIA'); ia.innerHTML = `${FAISCA}<span>Corrigir com IA</span>`;
      acoes.append(escolhe, ouvir, ia, ...tudo ? [] : [b('IA só neste trecho', () => comIA(false), 'A IA ouve e corrige só o trecho escolhido')], b('Bater junto', comecaBater, 'Você marca o tempo com a música tocando'), ...tudo ? [] : [b('Por igual', () => poe(R.igual(l, onde()), 'Batidas todas do mesmo tamanho.'), 'Batidas iguais, no andamento de antes e depois do trecho')], b('Dobro', () => poe(R.dobra(l, onde())), 'O dobro de batidas'), b('Metade', () => poe(R.metade(l, onde())), 'Metade das batidas'), comp);
      if (pulso().auto) pe.append(b('Voltar ao original', () => poe(pulso().auto, 'Voltei às batidas que o app achou.', { auto: null }), 'As batidas que o app achou, sem as suas correções', 'texto')); frase.textContent = diz || (tudo ? 'O que você tocar aqui vale para a música inteira.' : 'Arraste as alças para escolher o trecho. Toque em uma batida para acertar só ela.');
    }
    frase.setAttribute('role', 'status'); const zoom = cria('div', '', 'zoom'), k = VISTAS.indexOf(vista), z = n => { const m = app.tocando() ? app.agora() : quanto + vista / 2; vista = VISTAS[n]; mostra(m, m); pinta(); }, menos = b('−', () => z(k + 1), 'Ver de longe', ''), mais = b('+', () => z(k - 1), 'Ver de perto', ''); menos.disabled = k === VISTAS.length - 1; mais.disabled = !k; zoom.append(menos, mais); quadro.replaceChildren(tela, zoom);
    el.replaceChildren(topo, quadro, acoes, pe); if (ocupada !== null) { const c = b('Cancelar', () => corta.abort(), 'Parar a IA. Nada muda', 'pil'); c.disabled = false; acoes.querySelector('.comIA')?.after(c); contaOuvindo(); } if (foco) [...el.querySelectorAll('[data-f]')].find(x => x.dataset.f === foco && !x.disabled)?.focus({ preventScroll: true }); risca(); app.mostraTrecho(tudo ? null : trecho);
  }
  const FASES = { prepara: ['Preparando o som', 'Preparando'], abre: ['Abrindo a IA', 'Abrindo'], ouve: ['', 'Ouvindo'] }, contaOuvindo = () => { const [frase, breve] = FASES[fase] || FASES.ouve, n = `${Math.round(ocupada * 100)}%`, p = el.querySelector('.diz'), f = el.querySelector('.comIA span'); if (p) p.textContent = `${frase || `A IA está ouvindo ${inteira ? 'a música inteira' : 'o trecho'}`}: ${n}. Deixe esta tela aberta.`; if (f) f.textContent = `${breve}: ${n}`; };
  const segue = () => { const t = lista()[sel][0]; if (t < quanto + vista * .1 || t > quanto + vista * .9) mostra(t, t); };
  function risca() {
    if (!el) return; const W = tela.clientWidth, H = ALTO, q = devicePixelRatio || 1; if (!W) return; if (tela.width !== Math.round(W * q)) { tela.width = Math.round(W * q); tela.height = H * q; } const g = tela.getContext('2d'), css = getComputedStyle(tela), cor = n => css.getPropertyValue(n).trim(), x = t => (t - quanto) / vista * W, l = lista(), nums = R.numeros(l), meioY = TOPO + (H - TOPO - PE) / 2, A = (H - TOPO - PE) / 2 - 2; g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, W, H);
    g.fillStyle = cor('--caixa'); g.fillRect(0, TOPO, W, H - TOPO - PE); const [a, z] = onde(); if (!tudo) { g.fillStyle = cor('--brilho'); g.fillRect(x(a), TOPO, x(z) - x(a), H - TOPO - PE); }
    if (som) for (const [qual, c] of [['tudo', '--resto'], ['bateria', '--cor']]) { const f = som[qual], maior = som.maior; g.fillStyle = cor(c); g.globalAlpha = qual === 'tudo' ? .6 : .55; for (let p = 0; p < W; p += 2) { const i = Math.floor((quanto + p / W * vista) * 100), j = Math.max(i + 1, Math.floor((quanto + (p + 2) / W * vista) * 100)); let m = 0; for (let k = Math.max(0, i); k < j && k < f.length; k++) if (f[k] > m) m = f[k]; const h = Math.max(.5, (m / maior) ** .7 * A); g.fillRect(p, meioY - h, 1.4, 2 * h); } g.globalAlpha = 1; }
    g.textAlign = 'center'; g.textBaseline = 'middle'; const aperto = passo() / vista * W; l.forEach(([t, um], i) => {
      if (t < quanto - .2 || t > quanto + vista + .2) return; const p = x(t), meu = i === sel, fora = !tudo && (t < a - .01 || t > z + .01); g.globalAlpha = fora && !meu ? .45 : 1; g.fillStyle = meu ? cor('--forte') : um ? cor('--tinta') : cor('--cor'); const w = um || meu ? 2.5 : 1.5, alto = um || meu ? 0 : 12; g.fillRect(p - w / 2, TOPO + alto, w, H - TOPO - PE - 2 * alto);
      if (um || meu || aperto > 17) { const y = H - PE / 2 + 1; if (um || meu) { g.beginPath(); g.arc(p, y, 10, 0, 7); g.fill(); } g.fillStyle = um || meu ? cor('--fundo') : cor('--suave'); g.font = `${um || meu ? 700 : 600} 12.5px Pistas,sans-serif`; g.fillText(nums[i], p, y + .5); } g.globalAlpha = 1;
    });
    for (const t of batendo || []) { g.fillStyle = cor('--forte'); g.beginPath(); g.arc(x(t), meioY, 5, 0, 7); g.fill(); }
    if (!tudo && !batendo) for (const [t, s] of [[a, 1], [z, -1]]) { const p = x(t); g.fillStyle = cor('--forte'); g.fillRect(p - 1, 2, 2, H - PE - 2); g.beginPath(); g.roundRect(p - 13, 0, 26, 18, 6); g.fill(); g.strokeStyle = cor('--fundo'); g.lineWidth = 2; g.beginPath(); g.moveTo(p - 2 * s, 5); g.lineTo(p + 2 * s, 9); g.lineTo(p - 2 * s, 13); g.stroke(); }
    const n = x(app.agora()); g.fillStyle = cor('--tinta'); g.fillRect(n - 1, TOPO - 6, 2, H - TOPO - PE + 8); g.beginPath(); g.moveTo(n - 5, TOPO - 8); g.lineTo(n + 5, TOPO - 8); g.lineTo(n, TOPO - 1); g.fill();
  }
  function pega(e) {
    if (batendo || ocupada !== null) return; const q = tela.getBoundingClientRect(), W = q.width, em = v => quanto + (v.clientX - q.left) / W * vista, px = t => (t - quanto) / vista * W, x0 = e.clientX - q.left, y0 = e.clientY - q.top, l = lista(); let faz, andou = false; const alca = !tudo && y0 < TOPO + 10 ? [0, 1].filter(k => Math.abs(px(trecho[k]) - x0) < 22).sort((a, b) => Math.abs(px(trecho[a]) - x0) - Math.abs(px(trecho[b]) - x0))[0] : undefined, i = l.reduce((m, b, k) => Math.abs(px(b[0]) - x0) < Math.abs(px(l[m][0]) - x0) ? k : m, 0), perto = alca === undefined && Math.abs(px(l[i][0]) - x0) < 14, d0 = quanto, t0 = l[i][0]; let nova = null;
    e.preventDefault(); tela.setPointerCapture(e.pointerId); faz = alca !== undefined ? v => { sel = null; const t = Math.max(app.comeca(), Math.min(app.acaba(), em(v))); trecho[alca] = alca ? Math.max(trecho[0] + .3, t) : Math.min(trecho[1] - .3, t); app.mostraTrecho(trecho); } : perto ? v => { sel = i; nova = R.move(l, i, t0 + (v.clientX - e.clientX) / W * vista); } : v => { quanto = noFim(d0 - (v.clientX - e.clientX) / W * vista); };
    const p = pulso(); tela.onpointermove = v => { if (!andou && Math.abs(v.clientX - e.clientX) < 5) return; andou = true; faz(v); if (nova) p.lista = nova; risca(); };
    tela.onpointerup = tela.onpointercancel = v => { tela.onpointermove = tela.onpointerup = tela.onpointercancel = null; if (nova) { p.lista = l; const k = sel; poe(nova, ''); sel = k; return pinta(); } if (andou) return pinta(); if (v.type === 'pointercancel') return; if (perto) { sel = sel === i ? null : i; return pinta(); } if (sel !== null) { sel = null; pinta(); } app.vaiPara(em(v)); risca(); };
  }
  let tocava = false; function anda(eu) {
    if (!el || eu !== dono) return; if (app.tocando()) { const t = app.agora(); if (!tela.onpointermove && (t > quanto + vista * .92 || t < quanto)) quanto = noFim(t - vista * .1); if (batendo && !tudo && t > trecho[1] + 1.2 * passo()) paraBater(true); else risca(); } else if (batendo && tocava) paraBater(true); // a música acabou
    if (tocava !== app.tocando()) { tocava = app.tocando(); if (!batendo) pinta(); } requestAnimationFrame(() => anda(eu));
  }
  function abre() {
    dono = {}; el = cria('section', '', 'revisa'); el.dataset.id = 'metro'; el.setAttribute('aria-label', 'Revisar o metrônomo'); quadro = cria('div', '', 'quadro'); tela = cria('canvas'); tela.style.height = `${ALTO}px`; tela.setAttribute('role', 'img'); tela.setAttribute('aria-label', 'O som de perto, com as batidas numeradas'); tela.onpointerdown = pega; tela.onwheel = e => { e.preventDefault(); quanto = noFim(quanto + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) / 600 * vista); risca(); };
    volta = []; som = null; batendo = null; ocupada = null; sel = null; diz = ''; tudo = false; painel.append(el); const l = lista(), t = app.agora(), i = Math.max(0, l.findIndex(b => b[0] >= t - .05 && b[1])), c = pulso().tempos || 4, d = duvida(); if (!d.length) diz = 'Não achei trecho duvidoso. Se algum falha, leve as alças até ele.';
    vaiAte(d.find(x => x[1] > t) || d[0] || [l[i][0], (l[i + (painel.clientWidth < 600 ? 2 : 3) * c] || l.at(-1))[0]]); const eu = dono; tocava = app.tocando(); addEventListener('keydown', teclas, true); addEventListener('resize', risca);
    app.desenho().then(s => { if (eu !== dono || !s) return; s.maior = s.tudo.reduce((m, v) => Math.max(m, v), .02); som = s; risca(); }).catch(e => console.warn(e)); requestAnimationFrame(() => anda(eu));
  }
  function fecha() { if (!el) return; if (ocupada !== null) corta?.abort(); if (batendo) { batendo = null; app.cala(false); app.pausa(); } removeEventListener('keydown', teclas, true); removeEventListener('resize', risca); el.remove(); el = null; dono = null; app.mostraTrecho(null); app.fechou(); }
  return { abre, fecha, aberta: () => !!el, batendo: () => !!batendo, refaz() { if (el && !batendo && ocupada === null) { sel = null; pinta(); } } };
}
