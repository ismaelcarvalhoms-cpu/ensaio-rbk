// Transforma uma lista de músicas (texto, PDF ou foto) em { nome, musicas: [{ titulo, artista, tom, video }] }. Tudo acontece neste aparelho.
const PDF = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/legacy/build/';
export const idVideo = u => /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|live\/|embed\/))([\w-]{11})(?![\w-])/i.exec(String(u || ''))?.[1] || '';
export const linkVideo = (id, segundos = 0) => id ? `https://youtu.be/${id}${segundos >= 1 ? `?t=${Math.floor(segundos)}` : ''}` : '';
const LINK = /(?:https?:\/\/)?(?:[\w-]+\.)*(?:youtu\.be|youtube\.com)\/\S+/gi, OUTRO = /https?:\/\/\S+/gi, TOM = '[A-G](?:#|b|♯|♭)?m?';
const tomLimpo = t => t.replace('♯', '#').replace('♭', 'b');
const CABECA = /^(repert[óo]rio|escala|setlist|culto|domingo|segunda|ter[çc]a|quarta|quinta|sexta|s[áa]bado|ensaio|data|hor[áa]rio)(?![\p{L}])/iu, PARTE = /^(oferta|ministra[çc][ãa]o( principal)?|abertura|p[óo]s|ceia|louvor|adora[çc][ãa]o|encerramento|final|m[úu]sicas|vocal|banda|v[íi]deo da oferta)\s*[:.-]*$/iu;
export function leLinha(crua) {
  const video = idVideo(crua); let t = crua.replace(LINK, ' ').replace(OUTRO, ' ').replace(/[*_~]/g, '').replace(/\s+/g, ' ').trim(), tom = '';
  t = t.replace(/^[^\p{L}\d("]+/u, '').replace(/^\d{1,2}\s*(?:[.)ºª°:]|[-–](?=\s))\s*/u, '').replace(/^[^\p{L}\d("]+/u, '');
  for (const r of [new RegExp(`[(\\[]\\s*(?:tom\\s*:?\\s*)?(${TOM})\\s*[)\\]]`, 'u'), new RegExp(`[-–|,]?\\s*\\btom\\s*:?\\s*(?:de\\s+)?(${TOM})(?=$|\\s|[-–|,.)])`, 'iu'), new RegExp(`\\s[-–|]\\s*(${TOM})$`, 'u')]) { const m = r.exec(t); if (m && /^[A-G]/.test(m[1])) { tom = tomLimpo(m[1]); t = t.replace(m[0], ' ').trim(); break; } }
  t = t.replace(/\s+/g, ' ').replace(/[\s\-–|:,;]+$/, '').trim(); const [titulo, ...resto] = t.split(/\s+[-–—|]\s+/); return { titulo: (titulo || '').slice(0, 90), artista: resto.join(' - ').slice(0, 90), tom, video };
}
export function leLista(linhas) {
  const musicas = []; let nome = '';
  for (const l of linhas) {
    const s = l.trim(); if (!s) continue; const m = leLinha(s), u = musicas.at(-1), letras = (m.titulo.match(/\p{L}/gu) || []).length;
    if (!m.video && (CABECA.test(s.replace(/^[^\p{L}]+/u, '')) || PARTE.test(m.titulo))) { if (!nome && !PARTE.test(m.titulo)) nome = s.replace(/[*_~]/g, '').replace(/^[^\p{L}\d]+/u, '').replace(/[\s:]+$/, '').slice(0, 80); continue; }
    if (letras < 2) { if (m.video) { if (u && !u.video) u.video = m.video; else if (!musicas.some(x => x.video === m.video)) musicas.push({ ...m, titulo: '' }); } else if (m.tom && u && !u.tom) u.tom = m.tom; continue; }
    if (m.video && musicas.some(x => x.video === m.video)) continue; musicas.push(m); if (musicas.length === 80) break;
  }
  return { nome, musicas };
}
const temVideo = id => new Promise(ok => { const i = new Image(), t = setTimeout(() => ok(false), 6000), fim = v => { clearTimeout(t); ok(v); }; i.onload = () => fim(i.naturalWidth > 120); i.onerror = () => fim(false); i.referrerPolicy = 'no-referrer'; i.src = `https://i.ytimg.com/vi/${id}/mqdefault.jpg`; });
async function dasFotos(fotos, diz) {
  const { le, tentativas } = await import('./leitor.js'), partes = [], falhas = [];
  await le(fotos, (i, v) => diz(`Lendo a imagem ${fotos.length > 1 ? `${i + 1} de ${fotos.length}` : ''}`.trim(), (i + v) / fotos.length), (i, r) => { if (r) partes.push(r); else falhas.push(i); });
  if (!partes.length) throw new Error('foto'); const saida = [], linhas = [];
  for (const r of partes) {
    if (!r.itens.some(x => x.leituras.length)) { linhas.push(...r.linhas); continue; } // sem link: vale o texto
    diz('Conferindo os vídeos', null);
    for (const x of r.itens) { const l = tentativas(x.leituras, 80); let id = ''; for (let k = 0; k < l.length && !id; k += 20) { const g = l.slice(k, k + 20), v = await Promise.all(g.map(temVideo)); id = g[v.indexOf(true)] || ''; } if (x.nome || id) saida.push(`${x.nome} ${linkVideo(id)}`); }
  }
  return [...linhas, ...saida];
}
// O texto do PDF, linha por linha. Página sem texto, como a de um PDF escaneado, vira imagem e passa pelo leitor de fotos
async function doPdf(arquivo, diz) {
  diz('Abrindo o PDF', null); const pdf = await import(PDF + 'pdf.min.mjs'); pdf.GlobalWorkerOptions.workerSrc = PDF + 'pdf.worker.min.mjs';
  const tarefa = pdf.getDocument({ data: new Uint8Array(await arquivo.arrayBuffer()), isEvalSupported: false }), doc = await tarefa.promise, linhas = [], fotos = [];
  try {
    for (let n = 1; n <= Math.min(doc.numPages, 12); n++) {
      const pg = await doc.getPage(n), { items } = await pg.getTextContent(), L = [];
      for (const i of items) { if (!i.str?.trim()) continue; const y = i.transform[5], x = i.transform[4], l = L.find(l => Math.abs(l.y - y) < 4); if (l) l.p.push([x, i.str]); else L.push({ y, p: [[x, i.str]] }); }
      for (const a of await pg.getAnnotations()) if (idVideo(a.url)) { const y = (a.rect[1] + a.rect[3]) / 2, l = [...L].sort((p, q) => Math.abs(p.y - y) - Math.abs(q.y - y))[0]; if (l && Math.abs(l.y - y) < 14 && !l.p.some(p => idVideo(p[1]))) l.p.push([1e6, a.url]); }
      if (L.length) linhas.push(...L.sort((a, b) => b.y - a.y).map(l => l.p.sort((a, b) => a[0] - b[0]).map(p => p[1]).join(' ')));
      else { const v = pg.getViewport({ scale: Math.min(3, 1500 / pg.getViewport({ scale: 1 }).width) }), c = document.createElement('canvas'); c.width = v.width; c.height = v.height; await pg.render({ canvasContext: c.getContext('2d'), canvas: c, viewport: v }).promise; fotos.push(await new Promise(ok => c.toBlob(ok, 'image/png'))); c.width = 0; }
    }
  } finally { tarefa.destroy(); }
  if (fotos.length) linhas.push(...await dasFotos(fotos, diz)); return linhas;
}
export async function dosArquivos(arquivos, diz) {
  const fotos = [], linhas = []; for (const f of arquivos) if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') linhas.push(...await doPdf(f, diz)); else if (/^text\//.test(f.type) || /\.(txt|csv)$/i.test(f.name)) linhas.push(...(await f.text()).split('\n')); else fotos.push(f);
  if (fotos.length) linhas.push(...await dasFotos(fotos, diz)); return leLista(linhas);
}
