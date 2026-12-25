/* Sincronizar automático: ouve a música que está tocando e acha o BPM, a hora de cada batida e o tempo 1. Usado pelo portal e pelo Metrônomo RBK.
   Um site não pode ler o som de outro aplicativo, então ele ouve pelo microfone, ou lê um arquivo de áudio do aparelho.
   Tudo é calculado aqui mesmo: o som não é gravado nem enviado, e só as contas dos últimos segundos ficam na memória. */
const Escuta = (() => {
  const FFT = 512, BANDAS = 26;
  let seno = null, janela = null, ordem = null;
  function prepara() {
    seno = Float32Array.from({ length: FFT }, (_, i) => Math.sin(2 * Math.PI * i / FFT)); janela = Float32Array.from({ length: FFT }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / FFT));
    ordem = Uint16Array.from({ length: FFT }, (_, i) => { let r = 0; for (let b = 1; b < FFT; b <<= 1) { r = r << 1 | (i & b ? 1 : 0); } return r; });
  }
  function espectro(x, de, re, im) {
    for (let i = 0; i < FFT; i++) { re[ordem[i]] = x[de + i] * janela[i]; } im.fill(0);
    for (let n = 2; n <= FFT; n <<= 1) { const m = n >> 1, p = FFT / n; for (let i = 0; i < FFT; i += n) for (let j = 0, k = 0; j < m; j++, k += p) { const c = seno[(k + FFT / 4) % FFT], s = -seno[k], a = i + j, b = a + m, r = re[b] * c - im[b] * s, q = re[b] * s + im[b] * c; re[b] = re[a] - r; im[b] = im[a] - q; re[a] += r; im[a] += q; } }
  }
  /* Primeira parte: a cada 10 milésimos, quanto o som cresceu (o ataque das notas), quanto cresceu no grave e a cor do som. Recebe o som aos pedaços */
  function ouvinte(taxa) {
    if (!seno) prepara(); const fator = Math.max(1, Math.round(taxa / 11025)), sr = taxa / fator, passo = Math.round(sr / 100), fps = sr / passo, re = new Float32Array(FFT), im = new Float32Array(FFT);
    const lim = Array.from({ length: BANDAS + 1 }, (_, i) => Math.max(1, Math.round((60 * (Math.min(5000, sr / 2) / 60) ** (i / BANDAS)) * FFT / sr))); for (let i = 1; i <= BANDAS; i++) lim[i] = Math.max(lim[i], lim[i - 1] + 1);
    const faixas = lim.slice(0, -1).map((a, i) => [a, Math.min(lim[i + 1], FFT / 2)]).filter(([a, b]) => b > a), graves = faixas.filter(([a]) => a * sr / FFT < 190).length;
    const o = { fps, ataque: [], grave: [], cor: [], forca: [] }; let resto = new Float32Array(0), soma = 0, ns = 0, ant = null;
    o.poe = x => {
      const y = new Float32Array(resto.length + Math.floor((x.length + ns) / fator)); y.set(resto); let k = resto.length; for (let i = 0; i < x.length; i++) { soma += x[i]; if (++ns === fator) { y[k++] = soma / fator; soma = 0; ns = 0; } }
      let p = 0; for (; p + FFT <= k; p += passo) {
        espectro(y, p, re, im); let e = 0; for (let i = p; i < p + passo; i++) e += y[i] * y[i]; const c = new Float32Array(faixas.length); let f = 0, g = 0;
        faixas.forEach(([a, b], j) => { let s = 0; for (let i = a; i < b; i++) s += re[i] * re[i] + im[i] * im[i]; c[j] = Math.log(1e-5 + s / (b - a)); if (ant) { const d = Math.max(0, c[j] - ant[j]); f += d; if (j < graves) g += d; } });
        o.ataque.push(f / faixas.length); o.grave.push(g / Math.max(1, graves)); o.cor.push(c); o.forca.push(Math.sqrt(e / passo)); ant = c;
      }
      resto = y.slice(p, k);
    };
    // A hora, em segundos desde o começo, de cada ponto: o ataque aparece quando entra na metade final da janela
    o.hora = i => (i * passo + FFT * .62) / sr; return o;
  }
  // Tira a média em volta e põe tudo na mesma altura, para um trecho forte não mandar mais que um trecho fraco
  function limpa(x, fps) {
    const n = x.length, r = Math.round(fps * .5), a = new Float64Array(n + 1), q = new Float64Array(n + 1), s = new Float32Array(n); for (let i = 0; i < n; i++) { a[i + 1] = a[i] + x[i]; q[i + 1] = q[i] + x[i] * x[i]; }
    const geral = Math.sqrt(q[n] / n) || 1; for (let i = 0; i < n; i++) { const d = Math.max(0, i - r), f = Math.min(n, i + r + 1), m = (a[f] - a[d]) / (f - d), v = Math.sqrt(Math.max(0, (q[f] - q[d]) / (f - d) - m * m)); s[i] = Math.max(0, x[i] - m) / (v + geral * .25); } return s;
  }
  const em = (x, i) => { const k = Math.floor(i), f = i - k; return k < 0 || k + 1 >= x.length ? 0 : x[k] * (1 - f) + x[k + 1] * f; };
  const perto = (x, i) => Math.max(em(x, i), em(x, i - 1), em(x, i + 1), .8 * em(x, i - 2), .8 * em(x, i + 2));
  /* Segunda parte: o BPM que melhor explica os ataques, a hora das batidas e em qual delas cai o tempo 1.
     certeza vai de 0 a 1. tempos: quantos tempos tem o compasso */
  function analisa(o, tempos = 4) {
    const { fps } = o, n = o.ataque.length; if (n < fps * 5) return null; const x = limpa(o.ataque, fps), media = x.reduce((s, v) => s + v, 0) / n || 1;
    const maxL = Math.min(n >> 1, Math.round(fps * 4.9)), ac = new Float32Array(maxL + 2); let v0 = 0; for (let i = 0; i < n; i++) v0 += (x[i] - media) ** 2; v0 /= n;
    for (let l = Math.round(fps * .12); l <= maxL; l++) { let s = 0; for (let i = l; i < n; i++) s += (x[i] - media) * (x[i - l] - media); ac[l] = s / (n - l) / v0; }
    const liso = i => (em(ac, i - 1) + 2 * em(ac, i) + em(ac, i + 1)) / 4, notas = [];
    for (let b = 48; b <= 190; b += .5) { const L = fps * 60 / b; let s = 0, w = 0; for (const [k, p] of [[1, 1], [2, 1], [3, .5], [4, .9]]) if (L * k < maxL) { s += p * liso(L * k); w += p; } notas.push([b, s / w + .22 * liso(L / 2), Math.exp(-.5 * (Math.log2(b / 98) / .75) ** 2)]); }
    let melhor = notas[0], valor = -9; for (const q of notas) { const v = q[1] > 0 ? q[1] * q[2] : q[1]; if (v > valor) { valor = v; melhor = q; } }
    // Afina: a mesma batida tem de servir do começo ao fim do trecho
    let fino = [0, 0, 0]; const batidas = L => { let m = [-9, 0]; for (let f = 0; f < L; f += .5) { let s = 0, k = 0; for (let i = f; i < n; i += L) { s += em(x, i) + .5 * (em(x, i - 1) + em(x, i + 1)); k++; } if (s / k > m[0]) m = [s / k, f]; } return m; };
    for (let b = melhor[0] * .965; b <= melhor[0] * 1.035; b += melhor[0] * .0012 * Math.min(1, 12 * fps / n)) { const [s, f] = batidas(fps * 60 / b); if (s > fino[0]) fino = [s, b, f]; }
    if (!fino[1]) return null; let [, bpm, fase] = fino, L = fps * 60 / bpm;
    // No meio das batidas o som ataca com a mesma força? Então achei só a metade: bumbo e caixa contam cada um o seu tempo
    let b0 = 0, b1 = 0; for (let i = fase; i + L < n; i += L) { b0 += perto(o.ataque, i); b1 += perto(o.ataque, i + L / 2); } if (b1 > .8 * b0 && bpm * 2 <= 170) { bpm *= 2; L /= 2; fase %= L; }
    // Certeza: a força nas batidas contra a força fora delas, em cada pedaço do trecho, e o quanto o desenho se repete
    let acerta = 0, conta = 0, forte = 0; for (let i = fase; i < n; i += L) { forte += perto(o.ataque, i); const a = perto(x, i), b = perto(x, i + L * .37), c = perto(x, i + L * .63); if (a > .6 && a > b * 1.15 && a > c * 1.15) acerta++; conta++; }
    forte /= conta; const repete = Math.max(liso(L), liso(L * 2), L * 4 < maxL ? liso(L * 4) : 0), certeza = Math.max(0, Math.min(1, (acerta / conta - .4) / .4)) * Math.max(0, Math.min(1, (repete - .1) / .25)) * Math.min(1, forte / .15); // forte: num som parado, sem ataque nenhum, não há o que contar
    // Tempo 1: onde o grave ataca mais e a harmonia muda
    const g = limpa(o.grave, fps), pontos = Array(tempos).fill(0), N = Array(tempos).fill(0), B = []; for (let i = fase; i + L < n; i += L) { const c = new Float32Array(o.cor[0].length); let k = 0; for (let j = Math.ceil(i + L * .2); j < i + L * .95; j++, k++) o.cor[j].forEach((v, z) => { c[z] += v; }); B.push([i, c.map(v => v / k)]); }
    const muda = B.map(([, c], k) => k ? c.reduce((s, v, z) => s + Math.abs(v - B[k - 1][1][z]), 0) / c.length : 0), mm = muda.reduce((s, v) => s + v, 0) / (muda.length || 1) || 1, gm = B.reduce((s, [i]) => s + perto(g, i), 0) / (B.length || 1) || 1;
    B.forEach(([i], k) => { if (!k) return; pontos[k % tempos] += perto(g, i) / gm + 1.2 * muda[k] / mm; N[k % tempos]++; }); const P = pontos.map((p, i) => p / (N[i] || 1)), um = P.indexOf(Math.max(...P)), ord = [...P].sort((a, b) => b - a);
    return { bpm, certeza, um: o.hora(fase + um * L), certo1: tempos > 1 && ord[0] - ord[1] > .22 * ord[0] && B.length >= tempos * 3 };
  }
  // Um arquivo inteiro: vale um minuto, a partir de um quarto da música
  function arquivo(som, tempos) {
    const sr = som.sampleRate, dur = Math.min(60, som.duration), de = Math.max(0, Math.min(som.duration * .25, som.duration - dur)), a = Math.floor(de * sr), z = Math.min(som.length, Math.floor((de + dur) * sr)), x = new Float32Array(z - a); for (let c = 0; c < som.numberOfChannels; c++) { const y = som.getChannelData(c); for (let i = a; i < z; i++) x[i - a] += y[i] / som.numberOfChannels; }
    const o = ouvinte(sr); o.poe(x); const r = analisa(o, tempos); return r && { ...r, um: r.um + de };
  }
  /* O microfone. diz recebe cada passo: { fase, titulo, texto, r }. fase: pede, ouve, silencio, achou, incerto ou erro.
     Em achou, r.um é a hora do tempo 1 no relógio da página (performance.now) */
  let vez = 0, mic = null, som = null;
  function para() { vez++; mic?.getTracks().forEach(t => t.stop()); mic = null; som?.close().catch(() => {}); som = null; }
  const ESPERA = { fase: 'silencio', titulo: 'Reproduza a música no seu dispositivo', texto: 'Ainda não ouvi nada. Aumente o volume ou chegue perto da caixa.' };
  async function ouve(tempos, diz) {
    para(); const eu = vez, fim = x => { para(); diz(x); }; diz({ fase: 'pede', titulo: 'Abrindo o microfone', texto: 'Se o celular perguntar, toque em Permitir. O som não é gravado nem enviado.' });
    let m; try { m = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); } catch (e) {
      if (eu === vez) fim({ fase: 'erro', titulo: e?.name === 'NotAllowedError' ? 'O microfone não foi liberado' : 'Não consegui abrir o microfone', texto: e?.name === 'NotAllowedError' ? 'Libere o microfone para este site nos ajustes do navegador, ou marque com o Toque.' : 'Outro aplicativo pode estar usando. Feche e tente de novo, ou marque com o Toque.' }); return;
    }
    if (eu !== vez) { m.getTracks().forEach(t => t.stop()); return; } mic = m;
    try {
      const c = som = new (window.AudioContext || window.webkitAudioContext)(), u = URL.createObjectURL(new Blob(["registerProcessor('escuta',class extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(2048);this.n=0}process(e){const x=e[0][0];if(!x)return true;if(!this.n)this.t=currentTime;this.b.set(x,this.n);this.n+=x.length;if(this.n>=2048){this.port.postMessage([this.t,this.b]);this.n=0}return true}})"], { type: 'text/javascript' }));
      await c.audioWorklet.addModule(u); URL.revokeObjectURL(u); await c.resume(); if (eu !== vez) return; const no = new AudioWorkletNode(c, 'escuta', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' }); c.createMediaStreamSource(m).connect(no);
      const demora = m.getAudioTracks()[0]?.getSettings?.().latency ?? .02; let o = null, ini = 0, quieto = 0, ult = 0, antes = null, abriu = 0;
      no.port.onmessage = ({ data: [t, x] }) => {
        if (eu !== vez) return; const agora = performance.now(), dur = x.length / c.sampleRate; abriu ||= agora; let e = 0; for (const v of x) e += v * v; e = Math.sqrt(e / x.length); quieto = e < .0012 ? quieto + dur : 0;
        // A música ainda não começou, ou parou: a conta recomeça quando o som voltar
        if (quieto > 1.5 || !o && quieto) { o = antes = null; if (agora - abriu > 45000) { fim({ fase: 'incerto', titulo: 'Não ouvi a música', texto: ESPERA.texto + ' Você também pode marcar com o Toque.' }); return; } if (agora - ult > 400) { ult = agora; diz(agora - abriu > 1200 ? ESPERA : { fase: 'ouve', titulo: 'Ouvindo a música', texto: 'Deixe o celular perto do som.' }); } return; }
        if (!o) { o = ouvinte(c.sampleRate); ini = t; ult = agora; } o.poe(x); const s = t + dur - ini; if (agora - ult < 900) return; ult = agora;
        const r = s > 6.5 ? analisa(o, tempos) : null, firme = r && antes && Math.abs(r.bpm / antes.bpm - 1) < .015; antes = r;
        if (r && firme && r.certeza >= (s < 12 ? .55 : .35) && (r.certo1 || s > 13)) { // espera um pouco mais quando ainda falta certeza do tempo 1
          const p = performance.now() - (c.currentTime - ini + demora) * 1000 + r.um * 1000; fim({ fase: 'achou', titulo: `${Math.round(r.bpm)} BPM`, texto: r.certo1 ? 'Achei a batida e o tempo 1. Confira ouvindo.' : 'Achei a batida, mas confira o tempo 1. Se cair no lugar errado, toque em Tempo 1 no um da música.', r: { ...r, um: p } }); return; }
        if (s > 26) { fim({ fase: 'incerto', titulo: 'Não tive certeza do BPM', texto: 'O som chegou, mas sem uma batida clara. Tente num trecho com bateria ou violão, mais alto, ou marque com o Toque.' }); return; }
        diz({ fase: 'ouve', titulo: 'Ouvindo a música', texto: s < 7 ? 'Deixe o celular perto do som.' : 'Quase lá. Continue tocando.', parte: Math.min(1, s / 14) });
      };
    } catch { if (eu === vez) fim({ fase: 'erro', titulo: 'Este navegador não consegue ouvir', texto: 'Atualize o celular ou marque com o Toque.' }); }
  }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) para(); });
  // O BPM quebrado que veio da conta. Perto de um número inteiro vale o inteiro, porque quase toda gravação é feita assim
  const fino = b => Math.abs(b - Math.round(b)) < .2 ? Math.round(b) : b;
  // O tempo 1 mais perto de agora, contando compassos a partir do que foi ouvido
  const umAgora = (s, tempos) => { const c = 60000 / s.bpm * tempos; return s.um + Math.floor((performance.now() - s.um) / c) * c; };
  const quadro = x => `<b>${x.titulo}</b><small>${x.texto}</small>${x.fase === 'ouve' || x.fase === 'silencio' || x.fase === 'pede' ? `<i class="nivel"><i style="width:${Math.round((x.parte || 0) * 100)}%"></i></i>` : ''}`, ligado = x => ['pede', 'ouve', 'silencio'].includes(x?.fase);
  return { ouvinte, analisa, arquivo, ouve, para, fino, umAgora, quadro, ligado };
})();
if (typeof module !== 'undefined') module.exports = Escuta;
