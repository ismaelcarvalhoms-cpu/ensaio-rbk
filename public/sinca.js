// Ouve a música que está tocando em volta, pelo microfone, por alguns segundos, só para achar o tempo dela. É o mesmo que um afinador faz:
// o som fica na memória até a conta acabar, não é gravado nem sai do aparelho. O áudio do YouTube não é captado.
import { abreMicrofone } from './grava.js';
const SEGUNDOS = 14, TAXA = 44100, espera = ms => new Promise(ok => setTimeout(ok, ms)), falha = m => Object.assign(new Error(m), { explica: true });

// Com o microfone aberto, o iPhone baixa a música. Trocar a sessão logo depois traz o volume de volta (aprendido no Metrônomo RBK)
const devolveVolume = () => { const s = navigator.audioSession; if (!s) return; s.type = 'ambient'; setTimeout(() => { s.type = 'auto'; }, 400); };
const analisa = (som, bpm, anda, vivo) => new Promise((ok, nao) => {
  const w = new Worker('marca.js', { type: 'module' }), fim = f => { clearInterval(olha); w.terminate(); f(); }, olha = setInterval(() => { if (!vivo()) fim(() => ok(null)); }, 200);
  w.onerror = e => fim(() => nao(new Error(e.message || 'marca'))); w.onmessage = ({ data: d }) => d.feito !== undefined ? anda(d.feito) : fim(() => d.erro ? nao(new Error(d.erro)) : ok(d.pulso)); w.postMessage({ som, jeito: { bpm } }, [som.buffer]);
});
/* relogio: o metrônomo, ligado e mudo. pronto: espera a música tocar. diz: o que mostrar. vivo: false quando a pessoa desiste.
   Devolve { lista: [[hora, 1 no tempo 1]], tempos }, na hora do vídeo ou do metrônomo sozinho, ou null se a pessoa desistiu */
export async function ouveMusica({ relogio, pronto, bpm, diz, vivo }) {
  let mic; diz('Abrindo o microfone');
  try { mic = await abreMicrofone(relogio.som()); } catch (e) { console.warn(e); throw falha(/NotAllowed|Security/.test(e.name) ? 'O microfone está bloqueado. Libere nas permissões do site.' : e.name === 'NotFoundError' ? 'Não achei microfone neste aparelho.' : 'Não consegui abrir o microfone.'); }
  let som, zero, alto = 0; try {
    if (!vivo()) return null; if (!await pronto()) { if (!vivo()) return null; throw falha('O vídeo não está tocando. Dê play e toque em Ouvir de novo.'); }
    zero = relogio.naHora(0); mic.comeca(); for (let s = SEGUNDOS; s > 0; s--) { diz(`Ouvindo: ${s}. Deixe o som alto, sem fone.`); for (let k = 0; k < 10; k++) { await espera(100); if (!vivo()) return null; alto = Math.max(alto, mic.nivel()); } }
    som = mic.para(); const fim = relogio.naHora(0); if (!som || fim === null || Math.abs(fim - zero) > .15) throw falha('A música parou ou pulou. Deixe tocar e toque em Ouvir de novo.'); zero = fim;
  } finally { mic.fecha(); devolveVolume(); }
  const mudo = 'Não ouvi a música. Aumente o som, tire o fone e tente de novo.'; if (alto < .004) throw falha(mudo);
  diz('Achando o tempo'); const { de } = som, y = som.canais[0].slice(), ganho = .7 / Math.max(.01, y.reduce((m, v) => Math.max(m, Math.abs(v)), 0)); for (let i = 0; i < y.length; i++) y[i] *= ganho; som = null; // volta ao volume de uma música
  const p = await analisa(y, bpm, f => diz(f < .3 ? `Preparando: ${Math.round(f / .3 * 100)}%` : 'Achando o tempo'), vivo).catch(e => { console.warn(e); throw falha('Não consegui ouvir agora. Confira a internet ou use Bater na tela.'); }); if (!vivo()) return null;
  if (!p || p.lista.length < 12) throw falha('Não achei o tempo desta parte. Tente em outra ou use Bater na tela.');
  const vel = relogio.vel(); return { tempos: p.tempos, lista: p.lista.map(([t, um]) => [zero + (de + t - mic.atraso) * vel, um]) };
}
