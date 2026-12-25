// O nome certo da música: tira o lixo do nome do arquivo, lê o que está gravado dentro dele e confere quem é o artista em catálogos abertos.
// Para fora do aparelho vai só o nome, nunca o som.
import { limpo } from './letra.js';
const semSinal = s => s.replace(/[\u200b-\u200f\ufeff\0]/g, '').replace(/\s+/g, ' ').trim();
const LIXO = /\b(ao vivo( em [^-–|]*)?|live|v[ií]deo ?clipe|(official|lyric|music) (music )?video|(clipe|v[ií]deo|[aá]udio) oficial|oficial|official|videoclipe|clipe|com letra|legendad[oa]|lyrics?|letra(?! e )|full hd|hd|hq|4k|\d{2,3} ?kbps|\d{3,4}p|remasteri?[sz]?(ed|ado)?( \d{4})?|playback)\b/gi;
const palavras = s => s.split(/\s+/).map(limpo).filter(Boolean);
const PEQUENAS = new Set(['a', 'as', 'o', 'os', 'e', 'de', 'da', 'das', 'do', 'dos', 'em', 'na', 'nas', 'no', 'nos', 'ao', 'aos', 'por', 'pra', 'para', 'com', 'que', 'um', 'uma']);
// Tudo em maiúsculas ou tudo em minúsculas vira nome de gente. O resto fica como a pessoa escreveu
export const bonito = s => !s || s !== s.toUpperCase() && s !== s.toLowerCase() ? s : s.toLowerCase().split(' ').map((p, i) => i && PEQUENAS.has(p) ? p : p.replace(/^(\P{L}*)(\p{L})/u, (_, a, b) => a + b.toUpperCase())).join(' ');

// Um código de gravador ou de site não diz que música é
const codigo = s => { const l = limpo(s); return !l || /^(img|vid|mov|dsc|pxl|rpreplay|whatsapp|screen(rec|shot)|gravacao(detela)?|audio|video|videoplayback|ptt|aud|record(ing)?|novagravacao|faixa|track|untitled|semtitulo)[a-z]{0,2}\d*$/.test(l) || /^(whatsapp|rpreplay|screenrec|gravacaodetela|ptt|aud\d|img\d|vid\d)/.test(l) || !/[\p{L}]{2}/u.test(s) || !/\s/.test(s) && (l.length > 9 && (l.match(/\d/g) || []).length > 2 || l.length > 22); };
export function limpaNome(s) {
  const video = t => t.replace(/[ -][\w-]{11}$/, c => /\d/.test(c) && /[A-Z]/.test(c) && /[a-z]/.test(c) ? '' : c); // código do YouTube no fim
  s = semSinal(video(s.replace(/\.(mp3|m4a|wav|flac|aac|ogg|opus|mp4|mov|webm|mkv)$/i, '')).replace(/%20|[_+]/g, ' ')).replace(/\s*-?\s*Ensaio RBK$/i, '');
  s = s.replace(/^\s*(\[[^\]]*\]|\S+\.(com|net|org|io|cc|is|to|app)\b\S*)\s*[-–]?\s*/i, '').replace(/[-–|]?\s*(www\.)?[a-z0-9]+\.(com|net|org|io|cc|is|to|app)(\.br)?\b/gi, ''); // endereço do site
  s = s.replace(/\[[^\]]*\]|\([^)]*\)|\{[^}]*\}/g, ' ').replace(/\s[(\[].*$/, '').replace(/\b(feat|ft|part)\.? .*?(?=\s[-–|]\s|$)/i, ' ').replace(LIXO, ' ').replace(/^\s*\d{1,3}\s*[.)-]\s*(?=\D)/, '').replace(/^0\d\s+/, '');
  return s.split(/\s+[-–—|]+\s+|\s+[|•]+\s*/).map(p => semSinal(p.replace(/^[\s.,|–-]+|[\s,|–-]+$/g, ''))).filter((p, i) => limpo(p) && !(i && /^(ep|dvd|cd|[aá]lbum|single)\b/i.test(p)));
}
/* { nome, artista, partes, sem }: o que dá para saber sem internet. Com dois pedaços, o costume é "artista - música" */
export function leNome(texto) {
  if (codigo(semSinal(texto.replace(/\.[a-z0-9]{2,4}$/i, '').replace(/[_]/g, ' ')))) return { nome: 'Sem nome', artista: '', partes: [], sem: true };
  const partes = limpaNome(texto); if (!partes.length || partes.every(codigo)) return { nome: 'Sem nome', artista: '', partes: [], sem: true };
  return partes.length > 1 ? { nome: bonito(partes[1]), artista: bonito(partes[0]), partes } : { nome: bonito(partes[0]), artista: '', partes };
}

// "Estrada Fria" inteiro já é o nome de uma música: não é "Estrada", do artista "Fria"
const soTitulo = (W, achados) => achados.some(x => palavras(limpaNome(x.nome)[0] || '').join() === W.join());
/* Dos catálogos, vale o registro em que a música e o artista estão os dois no nome do arquivo, sem sobrar quase nada */
export function confereNome(partes, achados) {
  const W = palavras(partes.join(' ')), tem = new Set(W); const votos = new Map(); if (W.length < 2 || partes.length < 2 && soTitulo(W, achados)) return null;
  for (const { nome, artista } of achados) {
    const t = limpaNome(nome)[0], a = semSinal((artista || '').split(/\s*[;,]\s*|\s+(?:feat|ft)\.? /i)[0]); if (!t || !a) continue; const x = palavras(t), y = palavras(a); if (!x.length || !y.length || ![...x, ...y].every(p => tem.has(p)) || x.join() === y.join()) continue;
    const usa = [...W]; if (![...x, ...y].every(p => { const i = usa.indexOf(p); if (i < 0) return false; usa.splice(i, 1); return true; })) continue; // "Liberdade - Liberdade" não serve para um só
    const nota = 1 - usa.length / W.length + (partes.length > 1 && [x, y].every(l => partes.some(p => palavras(p).join() === l.join())) ? .2 : 0); if (nota < .7) continue; const c = `${x}|${y}`, v = votos.get(c) || { nome: bonito(t), artista: bonito(a), nota, quantos: 0 }; v.quantos++; votos.set(c, v);
  }
  return [...votos.values()].sort((a, b) => b.nota - a.nota || b.quantos - a.quantos)[0] || null;
}
const LUCENE = /[+\-!(){}[\]^"~*?:\\/&|]/g;
// Nenhum registro tem a música: ainda dá para saber qual pedaço é o artista, porque o catálogo tem outras músicas dele
async function achaArtista(partes, busca) {
  const W = partes.length === 1 ? partes[0].split(' ') : null, pares = W ? [2, 3].filter(n => n < W.length).flatMap(n => [[W.slice(0, n), W.slice(n)], [W.slice(-n), W.slice(0, -n)]]).map(p => p.map(x => x.join(' '))) : partes.length === 2 ? [partes, [...partes].reverse()] : []; let melhor = null;
  for (const [a, resto] of pares) { const y = palavras(a).join(), l = (await busca(a)).map(x => semSinal((x.artista || '').split(/\s*[;,]\s*/)[0])).filter(n => palavras(n).join() === y); if (l.length >= 3 && l.length > (melhor?.n || 0)) melhor = { n: l.length, nome: bonito(resto), artista: bonito(l[0]) }; }
  return melhor && { nome: melhor.nome, artista: melhor.artista };
}
/* Devolve { nome, artista } ou null se nenhum catálogo confirma. Só dá erro se nenhum respondeu */
export async function noCatalogo(partes, pega = u => fetch(u)) {
  const q = partes.join(' '); if (palavras(q).length < 2) return null; const w = q.replace(LUCENE, ' ').split(/\s+/).filter(p => limpo(p).length > 1).join(' '); let respondeu = 0, erro; const achados = [];
  const lrc = q => [`https://lrclib.net/api/search?q=${encodeURIComponent(q)}`, j => j.map(x => ({ nome: x.trackName || '', artista: x.artistName }))];
  const pergunta = async ([u, le]) => { for (let vez = 0; ; vez++) { const r = await pega(u); if (r.ok) return le(await r.json()); if (r.status !== 503 || vez > 1) throw new Error(`O catálogo respondeu ${r.status}`); await new Promise(ok => setTimeout(ok, 1500 * (vez + 1))); } }; // o MusicBrainz às vezes está cheio e pede para voltar já
  const fontes = [
    lrc(q),
    [`https://musicbrainz.org/ws/2/recording?fmt=json&limit=40&query=${encodeURIComponent(`recording:(${w}) AND artist:(${w})`)}`, j => (j.recordings || []).map(x => ({ nome: x.title || '', artista: x['artist-credit']?.[0]?.name }))],
  ];
  for (const f of fontes) { try { achados.push(...await pergunta(f)); respondeu++; const m = confereNome(partes, achados); if (m) return { nome: m.nome, artista: m.artista }; } catch (e) { erro = e; } }
  if (!respondeu) throw erro; if (partes.length < 2 && soTitulo(palavras(q), achados)) return null; try { return await achaArtista(partes, a => pergunta(lrc(a))); } catch { return null; }
}

/* O que quem gravou o arquivo escreveu dentro dele: MP3 (ID3), M4A e MP4 (ilst) e FLAC */
export async function etiquetas(arquivo) {
  const le = async (de, n) => new Uint8Array(await arquivo.slice(de, de + n).arrayBuffer()), txt = (b, t = 'utf-8') => semSinal(new TextDecoder(t).decode(b).split('\0')[0]), sai = {};
  const c = await le(0, 12); if (c.length < 12) return sai; const id = String.fromCharCode(...c);
  if (id.startsWith('ID3')) {
    const sete = (b, i) => b[i] << 21 | b[i + 1] << 14 | b[i + 2] << 7 | b[i + 3], b = await le(10, Math.min(sete(c, 6), 4 << 20)), v = c[3], L = v < 3 ? 3 : 4; let p = v > 2 && c[5] & 64 ? v === 4 ? sete(b, 0) : 4 + (b[0] << 24 | b[1] << 16 | b[2] << 8 | b[3]) : 0;
    while (p + 10 < b.length && b[p]) {
      const nome = String.fromCharCode(...b.subarray(p, p + L)), n = v < 3 ? b[p + 3] << 16 | b[p + 4] << 8 | b[p + 5] : v === 4 ? sete(b, p + 4) : (b[p + 4] << 24 | b[p + 5] << 16 | b[p + 6] << 8 | b[p + 7]) >>> 0; p += v < 3 ? 6 : 10; if (n < 1 || p + n > b.length) break;
      const campo = { TIT2: 'nome', TT2: 'nome', TPE1: 'artista', TP1: 'artista' }[nome]; if (campo) { const d = b.subarray(p + 1, p + n), e = b[p]; sai[campo] = e === 1 || e === 2 ? semSinal(new TextDecoder(d[0] === 254 || e === 2 ? 'utf-16be' : 'utf-16le').decode(d).split('\0').find(Boolean) || '') : txt(d, e ? 'utf-8' : 'windows-1252'); } p += n;
    }
  } else if (id.startsWith('fLaC')) {
    for (let p = 4; p < arquivo.size;) { const h = await le(p, 4), n = h[1] << 16 | h[2] << 8 | h[3]; if (h.length < 4) break; if ((h[0] & 127) === 4) { const b = await le(p + 4, Math.min(n, 1 << 20)), v = new DataView(b.buffer); let q = 4 + v.getUint32(0, true), k = v.getUint32(q, true); q += 4; while (k-- > 0 && q + 4 <= b.length) { const m = v.getUint32(q, true), [a, ...r] = new TextDecoder().decode(b.subarray(q + 4, q + 4 + m)).split('='); if (/^title$/i.test(a)) sai.nome = semSinal(r.join('=')); if (/^artist$/i.test(a)) sai.artista ??= semSinal(r.join('=')); q += 4 + m; } break; } if (h[0] & 128) break; p += 4 + n; }
  } else if (id.slice(4, 8) === 'ftyp') {
    const caixas = async (de, ate, faz) => { for (let p = de; p + 8 <= ate;) { const h = await le(p, 16), v = new DataView(h.buffer); let n = v.getUint32(0), t = 8; if (n === 1 && h.length === 16) { n = Number(v.getBigUint64(8)); t = 16; } if (!n) n = ate - p; if (n < 8) break; await faz(String.fromCharCode(...h.subarray(4, 8)), p + t, Math.min(ate, p + n)); p += n; } };
    const desce = async (nome, a, z) => { if (nome === 'moov' || nome === 'udta' || nome === 'ilst') await caixas(a, z, desce); else if (nome === 'meta') await caixas(a + 4, z, desce); else if (nome === '\xa9nam' || nome === '\xa9ART') { const b = await le(a, Math.min(z - a, 2048)); sai[nome === '\xa9nam' ? 'nome' : 'artista'] = txt(b.subarray(16)); } };
    await caixas(0, arquivo.size, desce);
  }
  return sai;
}

// Do que está gravado no arquivo e do nome dele, o que vale. O artista do YouTube costuma ser o canal: se o título já traz os dois, vale o título
export function primeiroNome(arquivo, dentro = {}) {
  const f = leNome(arquivo); if (!dentro.nome || leNome(dentro.nome).sem) return f; const d = leNome(dentro.nome), canal = semSinal((dentro.artista || '').replace(/\s*[-–]\s*topic$|vevo$/i, '').split(/\s*[;\/]\s*/)[0]);
  if (d.partes.length > 1) return d; if (!canal || codigo(canal)) return f.partes.length > 1 && f.partes.some(p => limpo(p) === limpo(d.nome)) ? f : d; return { nome: d.nome, artista: bonito(canal), partes: [canal, d.nome], certo: true };
}

export const paraArquivo = s => s.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^\.+/, '');
// O padrão dos arquivos: Música - Artista - Trilha Baixo
export const nomeDoArquivo = (m, ...fim) => paraArquivo([m.nome, m.artista, ...fim].filter(Boolean).join(' - ')) || 'Música';
// O nome gravado dentro do MP3 (ID3), para aparecer em quem toca o áudio. O final vai entre parênteses, que a leitura do nome sabe tirar
export function etiqueta(nome, artista, fim) {
  const quadro = (id, t) => { const b = [1, 255, 254]; for (let i = 0; i < t.length; i++) b.push(t.charCodeAt(i) & 255, t.charCodeAt(i) >> 8); return [...id].map(c => c.charCodeAt(0)).concat([b.length >>> 24, b.length >> 16 & 255, b.length >> 8 & 255, b.length & 255, 0, 0], b); };
  const q = [...nome ? quadro('TIT2', fim ? `${nome} (${fim})` : nome) : [], ...artista ? quadro('TPE1', artista) : []], n = q.length; return new Uint8Array(n ? [73, 68, 51, 3, 0, 0, n >> 21 & 127, n >> 14 & 127, n >> 7 & 127, n & 127, ...q] : []);
}
