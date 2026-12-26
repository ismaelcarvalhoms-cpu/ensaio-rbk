// O microfone. Grava no mesmo relógio da música que está tocando: cada pedaço chega com a hora em que passou, e é ela que põe a gravação no lugar.
// Este arquivo roda dos dois lados: na tela, abre e fecha o microfone; dentro do aparelho de som do navegador, recolhe o que entra.
const TAXA = 44100, LOTE = 2048;

export async function abreMicrofone(ctx) {
  // Sem os filtros de chamada: eles cortam instrumento e atrasam o som
  const pedido = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 2 }, latency: { ideal: 0 } }, sessao = navigator.audioSession; let fluxo, fonte, no;
  const fecha = () => { fonte?.disconnect(); no?.disconnect(); for (const t of fluxo?.getTracks() || []) t.stop(); if (sessao) sessao.type = 'playback'; };
  try {
    if (sessao) sessao.type = 'play-and-record'; // no iPhone, sem isto o microfone fica mudo
    fluxo = await navigator.mediaDevices.getUserMedia({ audio: pedido }); await ctx.resume(); await ctx.audioWorklet.addModule('grava.js');
    fonte = ctx.createMediaStreamSource(fluxo); no = new AudioWorkletNode(ctx, 'ensaio-grava', { channelCount: 2, channelCountMode: 'max', outputChannelCount: [1] }); fonte.connect(no); no.connect(ctx.destination); // a saída é muda: só mantém o recolhimento vivo
  } catch (e) { fecha(); throw e; }
  const [trilha] = fluxo.getAudioTracks(); let partes = null, nivel = 0;
  no.port.onmessage = ({ data }) => { nivel = Math.max(data.pico, nivel * .8); if (partes) partes.push(data); };
  return {
    fecha, nome: trilha.label || 'microfone', nivel: () => nivel, atraso: trilha.getSettings?.().latency || 0, aoCair: f => { trilha.onended = f; }, comeca() { partes = []; },
    // Junta tudo: os dois canais e a hora, no relógio do som, da primeira amostra
    para() {
      const p = partes || []; partes = null; if (!p.length) return null; const de = p[0].em, n = p.at(-1).em + LOTE - de, dois = p.some(x => x.d), e = new Float32Array(n), d = dois ? new Float32Array(n) : e; let pe = 0, pd = 0;
      for (const x of p) { e.set(x.e, x.em - de); if (dois) d.set(x.d || x.e, x.em - de); } if (!dois) return { de: de / TAXA, canais: [e, e] };
      for (let i = 0; i < n; i++) { pe = Math.max(pe, Math.abs(e[i])); pd = Math.max(pd, Math.abs(d[i])); } return { de: de / TAXA, canais: pd < pe * .05 ? [e, e] : pe < pd * .05 ? [d, d] : [e, d] }; // placa de som com um cabo só: o som vai para os dois lados
    }
  };
}

if (typeof AudioWorkletProcessor === 'function') registerProcessor('ensaio-grava', class extends AudioWorkletProcessor {
  constructor() { super(); this.zera(); }
  zera() { this.n = 0; this.e = new Float32Array(LOTE); this.d = new Float32Array(LOTE); this.dois = false; }
  process([entra]) {
    if (!this.n) this.em = currentFrame; const [e, d] = entra; if (e) { this.e.set(e, this.n); this.d.set(d || e, this.n); this.dois ||= !!d; } this.n += 128;
    if (this.n === LOTE) { let pico = 0, iguais = true; for (let i = 0; i < LOTE; i++) { pico = Math.max(pico, Math.abs(this.e[i]), Math.abs(this.d[i])); if (this.e[i] !== this.d[i]) iguais = false; } this.port.postMessage({ em: this.em, pico, e: this.e, d: this.dois && !iguais ? this.d : null }); this.zera(); }
    return true;
  }
});
