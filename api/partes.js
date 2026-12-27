// "Melhorar com IA": manda a música para o Gemini, do Google, e devolve onde começa cada parte. POST com o MP3 no corpo; GET diz se está ligado.
// Precisa da variável GEMINI_CHAVE, que fica só no servidor. No plano grátis o Google pode usar o áudio enviado para melhorar os produtos dele: o app avisa a pessoa antes de enviar.
import { ligado, banco, quem, noRegistro } from './_acesso.js';
export const maxDuration = 120;
const MODELOS = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite'], CASA = 'https://generativelanguage.googleapis.com/v1beta/models/', MAIOR = 4.4e6, POR_DIA = 20; // do melhor para o mais leve
const chave = () => process.env.GEMINI_CHAVE || '', responde = (x, status = 200) => Response.json(x, { status, headers: { 'cache-control': 'no-store' } }), erro = (e, status = 400) => responde({ erro: e }, status);
export const NOMES = ['intro', 'verso', 'pre', 'refrao', 'ponte', 'solo', 'instrumental', 'interludio', 'ministra', 'final'];
const PEDIDO = dura => `Você é músico e arranjador. Ouça a gravação inteira, que tem ${Math.floor(dura / 60)}:${String(Math.floor(dura % 60)).padStart(2, '0')}, e divida a música nas partes que um grupo usaria no ensaio.
Para cada parte, diga quando ela começa, em MM:SS.d, no primeiro tempo do compasso em que o arranjo entra nela (não na anacruse da voz).
Nomes: intro (antes do primeiro canto), verso, pre (pré-refrão: trecho curto que prepara o refrão), refrao (o trecho que se repete com a mesma letra e mais força), ponte (trecho cantado novo, depois do segundo refrão, comum em louvor e muitas vezes repetido), solo (um instrumento na frente), instrumental (sem voz, no meio), interludio (passagem curta), ministra (fala ou oração por cima da música), final (o encerramento).
Marque cada repetição como uma parte nova só quando o nome muda ou quando um verso novo começa. A primeira parte começa em 00:00.0. Vá até o fim da gravação e não invente partes que não ouviu.`;
const FORMA = { type: 'OBJECT', properties: { partes: { type: 'ARRAY', items: { type: 'OBJECT', properties: { inicio: { type: 'STRING' }, nome: { type: 'STRING', enum: NOMES } }, required: ['inicio', 'nome'] } } }, required: ['partes'] };

// "01:23.5" vira 83.5. O que vem da IA é conferido: nome da lista, hora dentro da música, em ordem
export function leResposta(texto, dura) {
  let l; try { l = JSON.parse(texto)?.partes; } catch { return null; } if (!Array.isArray(l)) return null; const sai = [];
  for (const p of l.slice(0, 60)) { const m = /^(?:(\d+):)?(\d{1,3}):(\d{1,2}(?:\.\d+)?)$/.exec(String(p?.inicio).trim()); if (!m || !NOMES.includes(p.nome)) continue; const t = (+m[1] || 0) * 3600 + m[2] * 60 + +m[3]; if (t < dura - 1) sai.push([t, p.nome]); }
  sai.sort((a, b) => a[0] - b[0]); return sai.filter((p, i) => !i || p[0] - sai[i - 1][0] > 1);
}
async function pergunta(modelo, audio, dura, sinal) {
  const r = await fetch(`${CASA}${modelo}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': chave() }, signal: sinal,
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ inline_data: { mime_type: 'audio/mp3', data: audio } }, { text: PEDIDO(dura) }] }], generationConfig: { responseMimeType: 'application/json', responseSchema: FORMA, thinkingConfig: { thinkingLevel: 'low' } } }) }); // pensar pouco: o padrão do Gemini é médio e demora mais
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(`Gemini ${modelo} ${r.status}: ${String(j.error?.message || '').slice(0, 200)}`), { status: r.status, motivo: JSON.stringify(j.error?.details || '') });
  return leResposta((j.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join(''), dura);
}
/* No plano grátis o Gemini às vezes demora ou recusa por estar cheio. Se um modelo não respondeu em "espera", o seguinte entra junto; se falhou, entra na hora. Vale a primeira resposta boa.
   Quem falhou por estar cheio (5xx) ganha mais uma chance no fim da fila. Devolve { partes, modelo } ou { erro } */
export function corre(audio, dura, { espera = 25000, total = 110000, pausa = 3000 } = {}) {
  return new Promise(ok => {
    const fila = MODELOS.map(m => [m, false]), para = new AbortController(), relogios = []; let abertos = 0, semCota = 0, acabou = false;
    const daqui = (ms, faz) => relogios.push(setTimeout(faz, ms)), fim = x => { if (acabou) return; acabou = true; relogios.forEach(clearTimeout); para.abort(); ok(x); };
    const proximo = async () => {
      if (acabou) return; if (!fila.length) { if (!abertos) fim({ erro: semCota === MODELOS.length ? 'limite' : 'ia' }); return; }
      const [modelo, segunda] = fila.shift(); let chamou = false; const chama = () => { if (!chamou) { chamou = true; proximo(); } }; abertos++;
      if (segunda) await new Promise(vai => daqui(pausa, vai)); const t0 = Date.now(); daqui(espera, chama);
      try { const partes = await pergunta(modelo, audio, dura, para.signal); if (partes?.length) { if (!acabou) console.log(`Gemini ${modelo}: respondeu em ${Date.now() - t0} ms`); return fim({ partes, modelo }); } }
      catch (e) {
        if (acabou) return; console.warn(e.message, `${Date.now() - t0} ms`); if ([401, 403].includes(e.status) || /API_KEY_INVALID/.test(e.motivo)) return fim({ erro: 'chaveruim' });
        if (e.status === 429) semCota++; if (e.status >= 500 && !segunda) fila.push([modelo, true]);
      }
      abertos--; if (abertos) chama(); else { chamou = true; proximo(); }
    };
    daqui(total, () => { console.warn('Gemini: ninguém respondeu a tempo'); fim({ erro: 'demorou' }); }); proximo();
  });
}
const STATUS = { limite: 429, demorou: 504 };
export const GET = () => responde({ ligado: chave().length > 20 });
export async function POST(q) {
  const origem = q.headers.get('origin'); if (!origem || new URL(origem).host !== q.headers.get('host')) return erro('origem', 403);
  if (chave().length <= 20) return erro('semchave', 503); const dura = +new URL(q.url, 'http://x').searchParams.get('dura'); if (!(dura > 10 && dura < 1300)) return erro('pedido');
  try {
    if (ligado()) { const eu = await quem(q); if (eu.motivo) return erro(eu.motivo, 401); if (eu.p.trocar || eu.p.tipo === 'visitante') return erro('visitante', 403); const k = `ia:${eu.p.id}:${new Date().toISOString().slice(0, 10)}`, [n] = await banco(['INCR', k], ['EXPIRE', k, 86400]); if (n > POR_DIA) return erro('limite', 429); await banco(...noRegistro(q, eu.p, [['ia', 'Melhorou as partes com IA']])); }
    const som = Buffer.from(await q.arrayBuffer()); if (som.length < 5000) return erro('pedido'); if (som.length > MAIOR) return erro('grande', 413); const r = await corre(som.toString('base64'), dura); return r.erro ? erro(r.erro, STATUS[r.erro] || 502) : responde(r);
  } catch (e) { console.error(e); return erro('banco', 502); }
}
