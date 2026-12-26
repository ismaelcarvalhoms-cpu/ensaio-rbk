// O metrônomo que acompanha o vídeo. O BPM vem do portal ou da pessoa; o som do YouTube não é ouvido nem mexido, só a posição do vídeo é lida.
// uns: as horas do vídeo em que a pessoa marcou o tempo 1. Cada marca acerta a contagem dali em diante e, com duas bem distantes, também o andamento exato.
export function grade(uns, bpm, comp = 4) {
  const P = 60 / bpm, U = [...uns].sort((a, b) => a - b), passo = (a, b) => { for (const c of [comp, 1]) { const n = Math.round((b - a) / P / c) * c, x = (b - a) / n; if (n && Math.abs(x / P - 1) < .03) return [x, n]; } return [P, 0]; }; // de um 1 a outro cabem compassos inteiros
  const [geral, n] = U.length > 1 ? passo(U[0], U.at(-1)) : [P, 0], fora = n >= 64 ? geral : P; // marcas próximas têm erro de dedo demais para medir o andamento
  return (de, ate) => {
    const l = []; for (let i = 0; i < U.length; i++) {
      const p = i + 1 < U.length ? passo(U[i], U[i + 1])[0] : fora, fim = i + 1 < U.length ? Math.min(ate, U[i + 1] - p / 2) : ate; let k = Math.ceil((de - U[i]) / p - 1e-6); if (i) k = Math.max(0, k); else if (de < U[0] && U.length > 1) { for (let j = Math.ceil((de - U[0]) / fora - 1e-6); j < 0 && U[0] + j * fora < ate; j++) l.push([U[0] + j * fora, ((j % comp) + comp) % comp === 0]); k = Math.max(0, k); }
      for (; U[i] + k * p < fim; k++) l.push([U[i] + k * p, ((k % comp) + comp) % comp === 0]);
    } return l;
  };
}
// Uma marca nova troca a que estiver a menos de 8 tempos dela
export const marcaUm = (uns, t, bpm) => [...(uns || []).filter(u => Math.abs(u - t) > 8 * 60 / bpm), Math.round(t * 1000) / 1000].sort((a, b) => a - b).slice(-40);
// O relógio do vídeo chega aos saltos; daqui sai uma reta entre ele e o relógio do som. Cada amostra é a diferença entre os dois
export function reta() {
  let l = [], ref = null, longe = 0; return {
    zera() { l = []; ref = null; longe = 0; }, ref: () => ref,
    poe(d) { // devolve true quando a contagem precisa recomeçar
      if (l.length > 4 && Math.abs(d - [...l].sort((a, b) => a - b)[l.length * .75 | 0]) > .35) { if (++longe < 3) return false; l = []; ref = null; } longe = 0; l.push(d); if (l.length > 24) l.shift(); if (l.length < 5) return false;
      const x = [...l].sort((a, b) => a - b)[l.length * .75 | 0]; if (ref === null || Math.abs(x - ref) > .045) { ref = x; return true; } ref += (x - ref) * .08; return false;
    } };
}
/* video: { tocando(), hora(), vel() } ou null, para tocar sozinho */
export function metronomo(video, bateu = () => {}) {
  let ctx = null, saida = null, sons = [], ligado = false, solto = false, uns = [], provisorio = null, bpm = 0, comp = 4, forca = 1, relogio = 0, ult = -1e9, vel = 1, parada = 0, horaVelha = -1, T0 = 0, fila = new Set(); const r = reta();
  const cala = () => { for (const s of fila) { try { s.stop(); } catch {} } fila.clear(); }, zera = () => { cala(); r.zera(); ult = -1e9; horaVelha = -1; };
  const atraso = () => ctx.outputLatency || ctx.baseLatency || 0, agora = () => solto ? ctx.currentTime - T0 : r.ref() === null ? null : r.ref() + ctx.currentTime * vel;
  function anda() {
    if (!ligado || !(bpm > 0)) return; const T = ctx.currentTime;
    if (solto) vel = 1; else {
      if (!video.tocando()) { if (r.ref() !== null || fila.size) zera(); return; } const v = video.hora(), w = video.vel(); if (w !== vel) { zera(); vel = w; }
      if (v !== horaVelha) { horaVelha = v; parada = T; } else if (T - parada > .8) { cala(); r.zera(); ult = -1e9; return; } // anúncio ou carregando
      if (r.poe(v - T * vel)) { cala(); ult = r.ref() + T * vel; } if (r.ref() === null) return;
    }
    const t = agora(); if (!uns.length && provisorio === null) provisorio = t + .1; const de = Math.max(ult + .3 * 60 / bpm, t), frente = document.hidden ? 1.4 : .3;
    for (const [h, um] of grade(uns.length ? uns : [provisorio], bpm, comp)(de, t + (frente + atraso()) * vel)) {
      const q = T + (h - t) / vel - atraso(); ult = h; if (q < T) continue; const s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = um ? .75 : .5; s.buffer = sons[+um]; s.connect(g); g.connect(saida); s.start(q); fila.add(s); s.onended = () => { fila.delete(s); s.disconnect(); g.disconnect(); }; setTimeout(() => fila.has(s) && bateu(um), (q - T) * 1000);
    }
  }
  return {
    liga(sozinho) {
      if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); saida = ctx.createGain(); saida.gain.value = forca; saida.connect(ctx.destination); const X = ctx.sampleRate; sons = [1100, 1650].map(f => { const b = ctx.createBuffer(1, X * .05 | 0, X), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.sin(2 * Math.PI * f * i / X) * Math.exp(-i / X * 126) * Math.min(1, i / X * 2200); return b; }); }
      ctx.resume(); ligado = true; solto = !!sozinho; T0 = ctx.currentTime; provisorio = solto ? .15 : null; zera(); clearInterval(relogio); relogio = setInterval(anda, 40);
    },
    desliga() { ligado = false; clearInterval(relogio); zera(); }, acorda: () => ctx?.resume(), ligado: () => ligado, solto: () => solto, zera, agora: () => ligado && ctx ? agora() : null,
    ajusta(x) { if (solto && x.bpm && x.bpm !== bpm && ctx) { T0 = ctx.currentTime; provisorio = .1; } if ('bpm' in x) bpm = +x.bpm || 0; if ('comp' in x) comp = x.comp; if ('uns' in x) uns = solto ? [] : x.uns || []; if ('forca' in x) { forca = x.forca; if (saida) saida.gain.setTargetAtTime(forca, ctx.currentTime, .015); } cala(); ult = -1e9; },
    empurra(s) { if (provisorio !== null) provisorio += s; cala(); ult = -1e9; }, acerta1() { if (!solto || !ctx) return; provisorio = ctx.currentTime - T0; cala(); ult = provisorio; },
  };
}
