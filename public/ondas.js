// Desenho do som de cada faixa, no pedaço de "dura" segundos que começa em "ini": mede a força em pontos espalhados pela música, fora da tela para ela não travar.
import { leNoTempo } from './faixa.js';
const TAXA = 44100, LE = 16384, PASSO = 1024;
onmessage = async ({ data: { vez, musica, minhas, ids, ini: em = 0, dura, colunas, de, ate } }) => {
  try {
    const cada = dura * TAXA / colunas, forcas = {};
    for (const id of ids) {
      const f = forcas[id] = new Float32Array(ate - de);
      for (let c = de; c < ate; c++) {
        const ini = Math.floor(em * TAXA + c * cada), x = await leNoTempo(musica, id, minhas, ini, Math.floor(ini + Math.min(LE, cada)));
        for (let p = 0; p < x.length; p += PASSO * 2) { let s = 0, n = 0; for (let i = p; i < p + PASSO * 2 && i < x.length; i += 2, n++) s += x[i] * x[i]; f[c - de] = Math.max(f[c - de], Math.sqrt(s / Math.max(1, n)) / 32768); }
      }
    }
    postMessage({ vez, de, forcas });
  } catch (e) { postMessage({ vez, erro: String(e?.message || e) }); }
};
