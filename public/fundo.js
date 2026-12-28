/* Tocar em segundo plano: com a tela bloqueada ou com outro app na frente, a música continua, e a tela de bloqueio mostra o nome dela e os botões.
   No iPhone, quem deixa o som seguir é o audioSession 'playback', que o app.js liga. O áudio mudo daqui existe por dois motivos: é ele que faz o celular
   mostrar os botões, e é por ele que o Android avisa que uma ligação ou outro app de música entrou. O vídeo do YouTube, em Repertórios, não passa por aqui.
   Para deixar isto só em alguns planos, basta não ligar: app.pode() devolve false e a música para quando o app sai da tela */
const PULO = 5, TAXA = 44100, DURA = 10; // com menos de 5 segundos, o Chrome não mostra os botões

export function mudo() { // um WAV de 8 bits em silêncio, feito aqui
  const n = TAXA * DURA, b = new Uint8Array(44 + n).fill(128), v = new DataView(b.buffer), diz = (em, s) => { for (let i = 0; i < s.length; i++) b[em + i] = s.charCodeAt(i); };
  diz(0, 'RIFF'); v.setUint32(4, 36 + n, true); diz(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, TAXA, true); v.setUint32(28, TAXA, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); diz(36, 'data'); v.setUint32(40, n, true); return b;
}

/* app: estado() devolve { aberta, tocando, grava, nome, artista, em, dura, vel }, com em e dura contados do corte. toca, pausa, vaiPara(segundos) e passo(), que cuida da música fora da tela */
export function tocaNoFundo(app, { sessao = navigator.mediaSession, novoAudio = () => new Audio(URL.createObjectURL(new Blob([mudo()], { type: 'audio/wav' }))), novoTique = () => new Worker('tique.js'), doc = document, safari = false } = {}) {
  let som = null, quer = false, parouSo = false, tique = null, escrito = '', marcado = false;
  const pode = () => app.pode?.() !== false;
  function abre() {
    som = novoAudio(); som.loop = true; som.disableRemotePlayback = true;
    // Uma ligação, um fone que saiu ou outro app de música: o Android pausa só este áudio, e a música para junto. No iPhone, o próprio som da música é interrompido
    som.addEventListener('pause', () => { if (!quer || !som.paused || safari) return; parouSo = true; app.pausa(); });
    som.addEventListener('play', () => { if (quer || !parouSo || som.paused) return; parouSo = false; if (app.estado().aberta) app.toca(); });
  }
  const soa = () => { if (som.error) som.load(); som.play()?.catch?.(e => { if (e.name !== 'AbortError') console.warn(e); }); };
  const conta = () => { const liga = quer && doc.hidden; if (liga) { if (!tique) { tique = novoTique(); tique.onmessage = () => { if (quer && doc.hidden) app.passo(); }; } tique.postMessage(100); } else tique?.postMessage(0); };
  doc.addEventListener('visibilitychange', () => { if (doc.hidden && !pode() && app.estado().tocando) return app.pausa(); if (quer && !doc.hidden && som?.paused) soa(); conta(); if (quer && doc.hidden) app.passo(); });
  const botoes = { play: () => { if (app.estado().aberta && !app.estado().tocando) app.toca(); }, pause: () => { parouSo = false; app.pausa(); }, stop: () => { parouSo = false; app.pausa(); }, seekbackward: d => anda(-(d?.seekOffset || PULO)), seekforward: d => anda(d?.seekOffset || PULO), seekto: d => { if (Number.isFinite(d?.seekTime)) vai(d.seekTime); } };
  const vai = t => { const { aberta, grava, dura } = app.estado(); if (aberta && !grava) { app.vaiPara(Math.max(0, Math.min(dura - .1, t))); } }, anda = s => vai(app.estado().em + s);
  if (sessao) for (const k in botoes) try { sessao.setActionHandler(k, botoes[k]); } catch {} // um botão que este navegador não conhece
  function mostra() {
    if (!sessao) return; const e = app.estado();
    if (!e.aberta || !pode()) { if (escrito) { escrito = ''; sessao.metadata = null; sessao.playbackState = 'none'; } return; }
    const novo = JSON.stringify([e.nome, e.artista]); if (novo !== escrito) { escrito = novo; sessao.metadata = new MediaMetadata({ title: e.nome, artist: e.artista || 'Ensaio RBK', album: 'Ensaio RBK', artwork: [192, 512].map(n => ({ src: `marca/${n}.png`, sizes: `${n}x${n}`, type: 'image/png' })) }); }
    sessao.playbackState = e.tocando ? 'playing' : 'paused';
    if (e.dura > 0) try { sessao.setPositionState?.({ duration: e.dura, position: Math.max(0, Math.min(e.dura, e.em)), playbackRate: e.vel }); } catch (x) { console.warn(x); }
  }
  return {
    // Chamado sempre que a música toca, para, pula ou troca de nome. Ao tocar, tem de ser dentro do toque da pessoa
    mudou() {
      const { tocando, grava } = app.estado(), liga = tocando && !grava && pode(); // gravando, o microfone manda no som
      if (liga) { quer = true; parouSo = false; if (!som) abre(); if (som.paused) soa(); } else quer = false; conta();
      if (marcado) return; marcado = true; queueMicrotask(() => { marcado = false; if (!quer && som && !som.paused) som.pause(); mostra(); }); // pular é parar e tocar de novo: só vale o que ficou no fim
    }
  };
}
