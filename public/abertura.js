/* As aberturas do app: o E se monta e a música começa junto. O ADM escolhe qual vale para todo mundo e se ela tem som; a escolha fica anotada no aparelho (ensaio-abertura), porque a
   abertura não pode esperar a internet. Quem chega por um link recebe a escolha da página do link (api/m.js).
   Os sons são gerados aqui, por conta, sem gravação de ninguém. Tudo se monta em 1,8 segundo */
const VERSAO = 56; // a versão do app, mostrada ao tocar no ícone do canto. Sobe junto com cada entrega
const aberturaRBK = (() => {
  const COR = ['#fff', '#fff', '#ffd23f', '#8fd3ff'], CONTA = [.05, .33, .61, .89], ENTRA = 1.17, DURA = 1.8; let calmo = false;

  /* ---------- o som ---------- */
  const partida = (ctx, saida, seg, brilho, sala) => { // tudo passa por aqui: o som direto e o eco de uma sala
    const tudo = ctx.createGain(), eco = ctx.createConvolver(), molhado = ctx.createGain(), n = Math.round(ctx.sampleRate * seg), b = ctx.createBuffer(2, n, ctx.sampleRate); let s = 11; tudo.sorte = () => (s = s * 16807 % 2147483647) / 1073741824 - 1;
    for (const c of [0, 1]) { const d = b.getChannelData(c); let antes = 0; for (let i = 0; i < n; i++) { antes += (tudo.sorte() - antes) * brilho; d[i] = antes * (1 - i / n) ** 3; } }
    eco.buffer = b; molhado.gain.value = sala; tudo.connect(saida); tudo.connect(eco); eco.connect(molhado); molhado.connect(saida); return tudo;
  };
  const doLado = (ctx, lado, vai) => { const l = ctx.createStereoPanner(); l.pan.value = lado; l.connect(vai); return l; };
  // Uma nota batida: sobe na hora e morre aos poucos. partes: [vezes a frequência, força]; as mais agudas morrem antes
  const nota = (ctx, vai, hz, t, forca, dura, lado, partes = [[1, 1]], tipo = 'sine') => {
    const g = ctx.createGain(); g.connect(doLado(ctx, lado, vai)); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(forca, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + dura);
    for (const [m, f] of partes) { const o = ctx.createOscillator(), v = ctx.createGain(); o.type = tipo; o.frequency.value = hz * m; v.gain.setValueAtTime(f, t); v.gain.exponentialRampToValueAtTime(f * (m > 1 ? .01 : .9), t + dura * (m > 1 ? .35 : 1)); o.connect(v); v.connect(g); o.start(t); o.stop(t + dura); }
  };
  const bumbo = (ctx, vai, t, forca) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(46, t + .12); g.gain.setValueAtTime(forca, t); g.gain.exponentialRampToValueAtTime(.0001, t + .35); o.connect(g); g.connect(vai); o.start(t); o.stop(t + .4); };
  const baqueta = (ctx, vai, t, forca, hz) => {
    const b = ctx.createBuffer(1, Math.round(ctx.sampleRate * .05), ctx.sampleRate), d = b.getChannelData(0), x = ctx.createBufferSource(), q = ctx.createBiquadFilter(), g = ctx.createGain(); for (let i = 0; i < d.length; i++) d[i] = vai.sorte() * Math.exp(-i / ctx.sampleRate * 170);
    q.type = 'bandpass'; q.frequency.value = hz; q.Q.value = 4; g.gain.value = forca * 3; x.buffer = b; x.connect(q); q.connect(g); g.connect(vai); x.start(t); nota(ctx, vai, hz / 2, t, forca * .35, .07, 0);
  };

  /* ---------- o desenho, em uma tela de 540 de largura; a altura do E fica em 270 ---------- */
  const K = 3.6, X0 = 270 - 28 * K, Y0 = 270, MEIO = Y0 + 28 * K, PECAS = [[0, 0, 14, 56], [20, 0, 36, 14], [20, 21, 22, 14], [20, 42, 36, 14]].map(([a, b, w, h]) => [X0 + a * K, Y0 + b * K, w * K, h * K]);
  const prende = u => Math.max(0, Math.min(1, u)), chega = u => 1 - (1 - prende(u)) ** 3, mola = (u, s) => { u = prende(u); return u >= 1 ? 1 : 1 + (s + 1) * (u - 1) ** 3 + s * (u - 1) ** 2; }, entre = (a, b, u) => a + (b - a) * u;
  const caixa = (x, a, b, w, h, cor) => { if (w <= 0 || h <= 0) return; x.fillStyle = cor; x.beginPath(); x.roundRect(a, b, w, h, Math.min(3 * K, w / 2, h / 2)); x.fill(); };
  const anel = (x, r, forca, largura) => { if (forca <= 0 || calmo) return; x.strokeStyle = '#fff'; x.globalAlpha = forca; x.lineWidth = largura; x.beginPath(); x.arc(270, MEIO, r, 0, 7); x.stroke(); x.globalAlpha = 1; };
  const cresce = (x, g) => { if (calmo) return; x.translate(270, MEIO); x.scale(g, g); x.translate(-270, -MEIO); };
  const nome = (x, u, letra) => { u = chega(u); x.globalAlpha = u; x.fillStyle = '#fff'; x.textAlign = 'left'; const f = p => { x.font = `${p} 60px ${letra}`; }; f(700); const a = x.measureText('Ensaio ').width; f(450); const i = 270 - (a + x.measureText('RBK').width) / 2, y = 566 + (1 - u) * 16; f(700); x.fillText('Ensaio ', i, y); f(450); x.fillText('RBK', i + a, y); x.globalAlpha = 1; };

  const TODAS = {
    contagem: { nome: 'Contagem', diz: '1, 2, 3, 4 nas baquetas, e a banda entra.',
      toca(ctx, saida, t0) {
        const m = ctx.createGain(); m.gain.value = .62; m.connect(saida); const o = partida(ctx, m, 1.8, .4, .4), t = t0 + ENTRA; CONTA.forEach((em, i) => baqueta(ctx, o, t0 + em, i ? .95 : 1.25, i ? 1900 : 2500));
        bumbo(ctx, o, t, .8); for (const [hz, f, l] of [[82.41, .3, 0], [164.81, .2, -.3], [246.94, .17, .3], [329.63, .17, -.15], [415.3, .17, .15], [493.88, .13, -.4], [739.99, .09, .4]]) nota(ctx, o, hz, t, f, 5, l, [[1, 1], [2, .45], [3, .22], [4, .12], [5, .06]]);
      },
      desenha(x, t, letra) {
        const u = (t - ENTRA) / .6; if (u >= 0) anel(x, 90 + chega(u) * 330, .55 * (1 - prende(u)), 6 * (1 - prende(u)) + .1);
        x.save(); cresce(x, u >= 0 ? 1 + .09 * Math.exp((ENTRA - t) * 7) : 1); PECAS.forEach((p, i) => { x.globalAlpha = .16; caixa(x, ...p, '#fff'); x.globalAlpha = 1; if (t < CONTA[i]) return; const m = 1 + .35 * Math.exp((CONTA[i] - t) * 11), w = p[2] * m, h = p[3] * m; caixa(x, p[0] + (p[2] - w) / 2, p[1] + (p[3] - h) / 2, w, h, COR[i]); }); x.restore();
        const n = CONTA.filter(c => t >= c).length; if (n && u < 0) { x.fillStyle = '#fff'; x.textAlign = 'center'; x.globalAlpha = 1 - .5 * prende((t - CONTA[n - 1]) / .28); x.font = `700 74px ${letra}`; x.fillText(n, 270, 572); x.globalAlpha = 1; } nome(x, u * 2, letra);
      } },
    separacao: { nome: 'Separação', diz: 'Uma onda se divide em pistas, e o som se abre em acorde.',
      toca(ctx, saida, t0) {
        const m = ctx.createGain(); m.gain.value = 1.6; m.connect(saida); const o = partida(ctx, m, 2.4, .25, .7), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.Q.value = 2; f.frequency.setValueAtTime(180, t0); f.frequency.exponentialRampToValueAtTime(420, t0 + .65); f.frequency.exponentialRampToValueAtTime(3200, t0 + 1.2); f.frequency.exponentialRampToValueAtTime(500, t0 + 3.5);
        g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.8, t0 + .9); g.gain.setValueAtTime(.8, t0 + 1.45); g.gain.linearRampToValueAtTime(0, t0 + 3.7); f.connect(g); g.connect(o);
        for (const [hz, l, q] of [[110, 0, .13], [164.81, -.6, .09], [246.94, .6, .08], [277.18, -.3, .07], [415.3, .3, .06], [493.88, 0, .05]]) for (const z of [-1, 1]) { const s = ctx.createOscillator(), v = ctx.createGain(); s.type = 'sawtooth'; s.detune.value = z * 7; s.frequency.setValueAtTime(110, t0); s.frequency.setValueAtTime(110, t0 + .65); s.frequency.exponentialRampToValueAtTime(hz, t0 + 1); v.gain.value = q; s.connect(v); v.connect(doLado(ctx, l + z * .15, f)); s.start(t0); s.stop(t0 + 3.8); }
        [[1318.5, 1.15, .4], [1661.2, 1.27, -.4], [1975.5, 1.39, .1]].forEach(([hz, em, l]) => nota(ctx, o, hz, t0 + em, .05, 1.8, l, [[1, 1], [2.76, .3]]));
      },
      desenha(x, t, letra, larga) {
        const s = chega((t - .65) / .45), j = mola((t - 1.07) / .45, 1.1), n = Math.min(80, Math.floor(larga / 11)), borda = 270 - larga / 2;
        if (t < 1.15) for (let l = 0; l < 3; l++) { if (!s && l) break; const y = entre(MEIO, PECAS[l + 1][1] + PECAS[l + 1][3] / 2, s); x.globalAlpha = prende(1 - (t - .95) / .2); x.fillStyle = s ? COR[l + 1] : '#fff'; for (let i = 0; i < n; i++) { const c = prende(t * 2.4 - Math.abs(i - n / 2) / n * 1.2), h = (12 + entre(150, 60, s) * Math.abs(Math.sin(i * .9 + l * 2 * s) * Math.cos(i * .31 + l * s))) * (.55 + .45 * Math.sin(t * 13 + i * .8)) * c * (.4 + .6 * Math.sin(Math.PI * i / n)); if (h <= 0) continue; x.beginPath(); x.roundRect(270 + (i - n / 2) * 11, y - h / 2, 6, h, 3); x.fill(); } }
        x.globalAlpha = chega((t - .8) / .3); for (let i = 1; i < 4; i++) { const p = PECAS[i]; caixa(x, ...[borda, p[1], larga, p[3]].map((v, k) => entre(v, p[k], j)), COR[i]); } x.globalAlpha = 1;
        const p = PECAS[0], q = mola((t - 1.15) / .4, 1.3); caixa(x, p[0], p[1] + p[3] * (1 - q) / 2, p[2], p[3] * q, '#fff'); nome(x, (t - 1.2) / .35, letra);
      } },
    ligou: { nome: 'Ligou', diz: 'Curta, como ligar uma caixinha de som.',
      toca(ctx, saida, t0) {
        const o = partida(ctx, saida, 1.1, .45, .35), g = ctx.createGain(), s = ctx.createOscillator(); s.type = 'triangle'; s.frequency.setValueAtTime(41.2, t0 + .05); s.frequency.exponentialRampToValueAtTime(164.81, t0 + .3); g.gain.setValueAtTime(0, t0 + .05); g.gain.linearRampToValueAtTime(.32, t0 + .2); g.gain.exponentialRampToValueAtTime(.0001, t0 + 1.3); s.connect(g); g.connect(o); s.start(t0 + .05); s.stop(t0 + 1.35); bumbo(ctx, o, t0 + .05, .25);
        for (const [hz, em, l, d] of [[329.63, .2, -.5, .7], [493.88, .31, .5, .7], [415.3, .42, -.25, .7], [659.26, .56, 0, 3.4]]) { nota(ctx, o, hz, t0 + em, .3, d, l, [[1, 1], [2, .3], [3, .12]], 'triangle'); nota(ctx, o, hz * 1.004, t0 + em, .14, d, -l); }
        for (const [hz, l] of [[164.81, 0], [246.94, -.3], [415.3, .3]]) nota(ctx, o, hz, t0 + .56, .18, 3.6, l, [[1, 1], [2, .2]], 'triangle');
      },
      desenha(x, t, letra) {
        const E = .56; for (const a of [0, .13, .26]) { const u = (t - E - a) / .7; if (u > 0 && u < 1) anel(x, 110 + chega(u) * 300, .5 * (1 - u), 7 * (1 - u) + 1); }
        x.save(); cresce(x, t >= E ? 1 + .13 * Math.exp((E - t) * 6) * Math.cos((t - E) * 26) : 1); const p = PECAS[0], q = mola((t - .05) / .25, 1.3); caixa(x, p[0], p[1] + p[3] * (1 - q), p[2], p[3] * q, '#fff'); [.2, .31, .42].forEach((b, i) => { const r = PECAS[i + 1]; if (t >= b) caixa(x, r[0], r[1], r[2] * mola((t - b) / .22, 2.2), r[3], COR[i + 1]); }); x.restore(); nome(x, (t - E) / .25, letra);
      } }
  };

  /* Desenha em uma tela que cobre a caixa toda. O tempo só anda quando um quadro é desenhado, e no máximo 1/20 de segundo por quadro: se o celular engasgar, a animação atrasa, mas passa inteira.
     deNovo(ctx) recomeça e espera o som começar de verdade, por até meio segundo; pronto() mostra o E montado; acabou é chamado uma vez, no fim. Com Reduzir Movimento, o E se monta do mesmo
     jeito, sem os anéis nem o tranco */
  function anima(tela, qual, acabou) {
    const x = tela.getContext('2d'), letra = 'Pistas, system-ui, sans-serif'; calmo = matchMedia('(prefers-reduced-motion:reduce)').matches; let t = 0, antes = performance.now(), vez = 0, som = null, desde = 0, parado = false, avisou = false;
    const quadro = () => {
      const w = tela.clientWidth, h = tela.clientHeight, d = Math.min(3, devicePixelRatio || 1), s = Math.min(w / 540, h / 760, 1.15), agora = performance.now(); if (tela.width !== Math.round(w * d) || tela.height !== Math.round(h * d)) { tela.width = Math.round(w * d); tela.height = Math.round(h * d); }
      if (som && (som.currentTime > .03 || agora - desde > 500)) som = null; if (!som && !parado) t += Math.min(.05, (agora - antes) / 1000); antes = agora;
      x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, tela.width, tela.height); x.setTransform(d * s, 0, 0, d * s, d * (w / 2 - 270 * s), d * (h * .43 - 425 * s)); if (s > 0) TODAS[qual].desenha(x, parado ? 9 : t, letra, w / s);
      if (t >= DURA && !parado && !avisou) { avisou = true; acabou?.(); } vez = requestAnimationFrame(quadro);
    };
    quadro(); return { deNovo: (ctx = null) => { t = 0; som = ctx; antes = desde = performance.now(); parado = avisou = false; }, pronto: () => { parado = true; }, para: () => cancelAnimationFrame(vez) };
  }
  function ligaSom() { if (navigator.audioSession) navigator.audioSession.type = 'playback'; return new AudioContext(); } // no iPhone, soa mesmo no modo silencioso
  const soa = (ctx, qual) => { TODAS[qual].toca(ctx, ctx.destination, ctx.currentTime + .03); setTimeout(() => ctx.close().catch(() => {}), 7000); };
  const escolhida = c => ({ qual: Object.hasOwn(TODAS, c?.qual ?? '') ? c.qual : 'contagem', som: c?.som !== false });

  const salva = () => { try { return escolhida(JSON.parse(localStorage.getItem('ensaio-abertura'))); } catch { return escolhida(); } };
  /* A abertura outra vez, na tela toda. Tocar nela fecha. Na área de ADM é a prévia e sai sozinha; pelo ícone do app (fica), termina parada, com a versão, até a pessoa tocar */
  function mostra(qual, som, fica = false) {
    document.querySelector('.previa')?.remove(); const f = document.createElement('div'), tela = document.createElement('canvas'), antes = document.activeElement; f.className = 'telaAbre previa'; f.append(tela); let ctx = null, sai = null;
    const pe = document.createElement('div'), dev = document.createElement('div'); pe.className = 'pe'; dev.className = 'dev'; dev.innerHTML = '<small>Desenvolvedor</small><p><i class="mascote"></i><b class="imc"><i>i</i>Moisés-Conecta</b></p>'; pe.append(dev); f.append(pe); // o mesmo crédito da abertura do index.html
    if (fica) { const p = document.createElement('p'), v = document.createElement('b'), d = document.createElement('small'); p.className = 'versao'; v.textContent = `Versão ${VERSAO}`; d.textContent = 'Toque para voltar ao app'; p.append(v, d); pe.append(p); f.tabIndex = -1; f.setAttribute('role', 'dialog'); f.setAttribute('aria-label', `Ensaio RBK, versão ${VERSAO}. Desenvolvedor: iMoisés-Conecta. Toque para voltar ao app`); }
    document.body.append(f); const a = anima(tela, qual), relogio = fica ? 0 : setTimeout(() => fecha(), 3600);
    const fecha = () => { clearTimeout(relogio); a.para(); f.remove(); if (fica) antes?.focus?.({ preventScroll: true }); if (ctx) { const c = ctx; sai.gain.setTargetAtTime(0, c.currentTime, .04); setTimeout(() => c.close().catch(() => {}), 250); ctx = null; } };
    f.onclick = fecha; f.onkeydown = e => { if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); fecha(); } }; if (fica) f.focus({ preventScroll: true });
    // Dentro do toque, sem esperar resposta: é assim que o iPhone deixa soar
    if (som) try { ctx = ligaSom(); ctx.resume().catch(() => {}); sai = ctx.createGain(); sai.connect(ctx.destination); a.deNovo(ctx); TODAS[qual].toca(ctx, sai, ctx.currentTime + .03); } catch (e) { console.warn(e); }
  }
  return { TODAS, anima, ligaSom, soa, escolhida, salva, mostra };
})();

{
  const abre = document.querySelector('#abre'), tela = abre?.querySelector('canvas');
  /* Só aparece quando o app abre do zero. Ir para outro app ou outra aba e voltar, recarregar, ou passar pelo ADM e pelos Repertórios, não conta: a anotação desta aba continua lá, até
     quando o celular descarta a página e a carrega de novo. No app da tela de início do iPhone a anotação some junto com o app, e não há como saber se foi a pessoa que fechou. Outro link de música conta como abertura nova */
  const link = new URLSearchParams(location.search).get('m') || ''; let vista = null; try { vista = sessionStorage.getItem('ensaio-abriu-aqui'); sessionStorage.setItem('ensaio-abriu-aqui', link || vista || '-'); } catch {}
  if (tela && vista !== null && (!link || link === vista)) abre.remove();
  else if (tela) {
    const { qual, som } = aberturaRBK.salva(), a = aberturaRBK.anima(tela, qual, () => { setTimeout(() => { abre.dataset.fase = 'sai'; }, tocou ? 0 : 900); }); let fase = 'toca', tocou = false; abre.dataset.fase = 'toca'; // no fim, a tela some pelo estilo.css, e o tema.js a tira. Quando passa sozinha, como no Android, fica mais um pouco, para dar tempo de ler quem fez; no iPhone, a espera pelo toque já deu esse tempo
    new MutationObserver((_, o) => { if (!abre.isConnected) { a.para(); removeEventListener('keydown', tecla, true); o.disconnect(); } }).observe(abre.parentNode, { childList: true });
    /* Com som, a abertura pergunta ao aparelho se pode soar já. Pode: desenho e som começam juntos. Não pode, como no iPhone: o E fica parado até a pessoa tocar, e aí começam os dois.
       O som do toque nasce em um AudioContext novo, dentro do toque, porque o que foi barrado ao abrir pode nunca responder */
    const comeca = c => { fase = 'toca'; delete abre.dataset.espera; abre.removeAttribute('role'); abre.setAttribute('aria-hidden', 'true'); a.deNovo(c); if (c) aberturaRBK.soa(c, qual); };
    const toque = () => { if (fase === 'toca') return; tocou = true; let c = null; try { c = aberturaRBK.ligaSom(); c.resume().catch(() => {}); } catch (e) { console.warn(e); } comeca(c); };
    const tecla = e => { if (fase !== 'espera' || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); e.stopPropagation(); toque(); };
    abre.addEventListener('click', toque); addEventListener('keydown', tecla, true);
    if (som) try {
      const c = aberturaRBK.ligaSom(); fase = 'pergunta'; abre.dataset.espera = 'pergunta';
      c.resume().then(() => { if (fase !== 'toca' && abre.isConnected && c.state === 'running') comeca(c); }).catch(() => {});
      setTimeout(() => { if (fase !== 'pergunta') return; fase = 'espera'; a.pronto(); abre.dataset.espera = 'toque'; abre.removeAttribute('aria-hidden'); abre.setAttribute('role', 'button'); abre.setAttribute('aria-label', 'Ensaio RBK. Toque para entrar'); }, 300);
    } catch (e) { console.warn(e); comeca(null); }
  }
  // O ícone do canto. A música que estiver tocando para antes; com o microfone aberto, a abertura passa muda para não entrar na gravação
  document.addEventListener('DOMContentLoaded', () => {
    const b = document.querySelector('#verAbertura'); if (b) b.onclick = () => { const t = document.querySelector('#toca'), { qual, som } = aberturaRBK.salva(), mic = !!document.querySelector('.gravador'); if (!mic && t?.dataset.estado === 'Pausar') t.click(); aberturaRBK.mostra(qual, som && !mic, true); };
  });
}
