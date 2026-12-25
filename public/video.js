// Tira só o áudio de um vídeo MP4 ou MOV. Lê o índice do arquivo e depois só os pedaços de som: a imagem nunca vai para a memória,
// o que importa no celular, onde um vídeo de poucos minutos passa de 500 MB.
const nome = (v, p) => String.fromCharCode(v.getUint8(p), v.getUint8(p + 1), v.getUint8(p + 2), v.getUint8(p + 3));
const le = async (arquivo, de, ate) => new DataView(await arquivo.slice(de, ate).arrayBuffer());

function* caixas(v, p, fim) { // [nome, começo do conteúdo, fim]
  while (p + 8 <= fim) {
    let t = v.getUint32(p), c = p + 8; const n = nome(v, p + 4); if (t === 1) { t = Number(v.getBigUint64(p + 8)); c = p + 16; } else if (!t) t = fim - p;
    if (t < c - p || p + t > fim) return; yield [n, c, p + t]; p += t;
  }
}
const acha = (v, de, ate, ...caminho) => { for (const c of caminho) { const x = [...caixas(v, de, ate)].find(k => k[0] === c); if (!x) return null; [, de, ate] = x; } return [de, ate]; };

async function indice(arquivo) {
  for (let p = 0; p + 8 <= arquivo.size;) {
    const v = await le(arquivo, p, p + 16); let t = v.getUint32(0); const n = nome(v, 4); if (t === 1) t = Number(v.getBigUint64(8)); else if (!t) t = arquivo.size - p;
    if (t < 8 || (!p && !['ftyp', 'wide', 'mdat', 'moov', 'free', 'skip'].includes(n))) return null;
    if (n === 'moov') return le(arquivo, p + 8, p + t); p += t;
  }
  return null;
}

// Como o som foi guardado: procura a descrição do AAC, que o MP4 e o MOV põem em lugares diferentes
function formato(v, de, ate) {
  if (nome(v, de + 12) !== 'mp4a') return null; let p = de + 16; while (p < ate - 4 && nome(v, p) !== 'esds') p++; if (p >= ate - 4) return null; p += 8;
  const abre = () => { const t = v.getUint8(p++); let n = 0, b; do { b = v.getUint8(p++); n = n << 7 | b & 127; } while (b & 128); return [t, n]; };
  if (abre()[0] !== 3) return null; const f = v.getUint8(p + 2); p += 3; if (f & 128) p += 2; if (f & 64) p += 1 + v.getUint8(p); if (f & 32) p += 2;
  if (abre()[0] !== 4 || v.getUint8(p) !== 0x40) return null; p += 13; if (abre()[0] !== 5) return null;
  const x = v.getUint16(p), tipo = x >> 11, taxa = x >> 7 & 15, canais = x >> 3 & 15; return [2, 5, 29].includes(tipo) && taxa < 13 && canais > 0 && canais < 8 ? { taxa, canais } : null;
}

function trilha(v, [de, ate]) {
  const mdia = acha(v, de, ate, 'mdia'), h = mdia && acha(v, ...mdia, 'hdlr'); if (!h || nome(v, h[0] + 8) !== 'soun') return null;
  const m = acha(v, ...mdia, 'mdhd'), longo = v.getUint8(m[0]) === 1, dura = longo ? Number(v.getBigUint64(m[0] + 24)) / v.getUint32(m[0] + 20) : v.getUint32(m[0] + 16) / v.getUint32(m[0] + 12);
  const s = acha(v, ...mdia, 'minf', 'stbl'), q = n => acha(v, ...s, n)?.[0], stsd = acha(v, ...s, 'stsd'), f = formato(v, ...stsd), stsz = q('stsz'), stsc = q('stsc'), co = q('stco'), co64 = q('co64');
  if (!f || !stsz || !stsc || !(co || co64)) return { dura, f: null };
  const fixo = v.getUint32(stsz + 4), total = v.getUint32(stsz + 8), nc = v.getUint32((co || co64) + 4), regras = v.getUint32(stsc + 4), blocos = [];
  for (let c = 0, r = 0, a = 0; c < nc && a < total; c++) {
    while (r + 1 < regras && v.getUint32(stsc + 8 + (r + 1) * 12) <= c + 1) r++;
    const tams = []; for (let k = v.getUint32(stsc + 12 + r * 12); k-- && a < total; a++) tams.push(fixo || v.getUint32(stsz + 12 + a * 4));
    blocos.push({ de: co ? v.getUint32(co + 8 + c * 4) : Number(v.getBigUint64(co64 + 8 + c * 8)), tams });
  }
  return { dura, f, blocos: total ? blocos : [], total };
}

// Cada pedaço ganha um cabeçalho ADTS e vira um arquivo de áudio comum, que qualquer navegador abre
async function junta(arquivo, { f, blocos }) {
  let n = 0; for (const b of blocos) { b.em = n; b.soma = 0; for (const t of b.tams) { n += t + 7; b.soma += t; } }
  const sai = new Uint8Array(n); let k = 0;
  await Promise.all(Array.from({ length: 12 }, async () => {
    while (k < blocos.length) {
      const b = blocos[k++], x = new Uint8Array(await arquivo.slice(b.de, b.de + b.soma).arrayBuffer()); let p = b.em, q = 0;
      for (const t of b.tams) { const L = t + 7; sai.set([0xff, 0xf1, 0x40 | f.taxa << 2 | f.canais >> 2, (f.canais & 3) << 6 | L >> 11, L >> 3 & 255, (L & 7) << 5 | 31, 0xfc], p); sai.set(x.subarray(q, q + t), p + 7); p += L; q += t; }
    }
  }));
  return sai.buffer;
}

// Devolve null quando não é um MP4 que dá para ler assim. Senão: { trilhas: [{ dura, abre }] }, vazio se o vídeo não tem som
export async function audioDoVideo(arquivo) {
  const v = await indice(arquivo); if (!v) return null; const fim = v.byteLength; if (acha(v, 0, fim, 'mvex')) return null; // gravado aos pedaços
  const sons = [...caixas(v, 0, fim)].filter(c => c[0] === 'trak').map(c => trilha(v, [c[1], c[2]])).filter(Boolean), boas = sons.filter(t => t.f && t.blocos.length);
  if (sons.some(t => !t.f) && !boas.length) return null;
  return { trilhas: boas.map(t => ({ dura: t.dura, abre: () => junta(arquivo, t) })) };
}
