/* A abertura e o acorde do app. Quem chega por um link de música encontra o E esperando: o toque solta o acorde, cada nota entra junto com uma pista, e a música já vem
   carregando por trás. O toque também é o que o celular exige para deixar a página fazer som. Nas outras vezes a abertura passa sozinha, sem som.
   O acorde é gerado aqui, por conta, sem gravação de ninguém: mi maior com sétima e nona, mi de Ensaio. Os tempos das notas são os das pistas, no estilo.css */
const PISTAS = [0, .16, .3, .44];
function acordeRBK(ctx, saida, t0 = ctx.currentTime) {
  const nota = (hz, em, forca, lado, dura) => {
    const t = t0 + em, g = ctx.createGain(), l = ctx.createStereoPanner(); l.pan.value = lado; g.connect(l); l.connect(tudo); l.connect(sala);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(forca, t + .012); g.gain.exponentialRampToValueAtTime(forca * .32, t + .7); g.gain.exponentialRampToValueAtTime(.0001, t + dura);
    // Piano elétrico: uma onda pura, com outra mexendo nela no começo, que é o brilho do toque. A segunda, quase igual, dá largura
    for (const [solta, f] of [[1, .7], [1.0025, .3]]) {
      const o = ctx.createOscillator(), brilho = ctx.createOscillator(), quanto = ctx.createGain(), v = ctx.createGain(); o.frequency.value = hz * solta; brilho.frequency.value = hz * 2 * solta; v.gain.value = f;
      quanto.gain.setValueAtTime(hz * 1.5, t); quanto.gain.exponentialRampToValueAtTime(hz * .08, t + .5); brilho.connect(quanto); quanto.connect(o.frequency); o.connect(v); v.connect(g); for (const x of [o, brilho]) { x.start(t); x.stop(t + dura); }
    }
  };
  const tudo = ctx.createGain(), sala = ctx.createConvolver(), molhado = ctx.createGain(), n = Math.round(ctx.sampleRate * 1.9), eco = ctx.createBuffer(2, n, ctx.sampleRate); let s = 7;
  for (const c of [0, 1]) { const d = eco.getChannelData(c); let antes = 0; for (let i = 0; i < n; i++) { s = s * 16807 % 2147483647; antes += ((s / 1073741824 - 1) - antes) * .35; d[i] = antes * (1 - i / n) ** 3; } }
  sala.buffer = eco; tudo.gain.value = .8; molhado.gain.value = .5; sala.connect(molhado); tudo.connect(saida); molhado.connect(saida);
  nota(82.41, PISTAS[0], .3, 0, 3); nota(123.47, PISTAS[0], .15, 0, 2.8); // a barra: mi e si, graves
  nota(207.65, PISTAS[1], .17, -.45, 2.8); nota(311.13, PISTAS[2], .14, .45, 2.7); nota(369.99, PISTAS[3], .13, -.15, 2.6); // as pistas: sol sustenido, ré sustenido, fá sustenido
  nota(659.26, PISTAS[3] + .14, .07, .3, 2.4); // e um mi lá em cima, para fechar
}

{
  const abre = document.querySelector('#abre');
  if (abre && new URLSearchParams(location.search).get('m')) {
    abre.dataset.espera = '1'; abre.removeAttribute('aria-hidden'); const b = abre.querySelector('.toque'); b.hidden = false;
    const vai = () => {
      if (!abre.dataset.espera) return abre.remove(); delete abre.dataset.espera; abre.setAttribute('aria-hidden', 'true'); b.blur();
      try {
        if (navigator.audioSession) navigator.audioSession.type = 'playback'; // no iPhone, soa mesmo no modo silencioso
        const ctx = new AudioContext(); ctx.resume().then(() => acordeRBK(ctx, ctx.destination, ctx.currentTime + .03)).catch(e => console.warn(e)); setTimeout(() => ctx.close().catch(() => {}), 5000);
      } catch (e) { console.warn(e); } // sem som, a abertura segue
    };
    abre.addEventListener('click', vai);
  } else abre?.addEventListener('click', () => abre.remove());
}
