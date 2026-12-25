// Zip sem compressão (o MP3 já é comprimido), só com o que o Ensaio precisa: juntar as faixas num arquivo e abrir de volta.
const TABELA = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n; });
const crc = x => { let c = -1; for (let i = 0; i < x.length; i++) c = TABELA[(c ^ x[i]) & 255] ^ c >>> 8; return ~c >>> 0; };

export function fazZip(arquivos) { // [[nome, Uint8Array], ...]
  const partes = [], indice = []; let em = 0, tam = 0;
  for (const [nome, x] of arquivos) {
    const n = new TextEncoder().encode(nome), soma = crc(x), comum = new DataView(new ArrayBuffer(26)), fim = new DataView(new ArrayBuffer(14)), u = v => new Uint8Array(new Uint32Array([v]).buffer);
    [[0, 20, 2], [2, 0x800, 2], [4, 0, 2], [6, 0, 2], [8, 0x21, 2], [10, soma, 4], [14, x.length, 4], [18, x.length, 4], [22, n.length, 2]].forEach(([p, q, t]) => t === 2 ? comum.setUint16(p, q, true) : comum.setUint32(p, q, true)); fim.setUint32(10, em, true); // comentário, disco e atributos ficam zerados
    partes.push(u(0x04034b50), comum, n, x); indice.push(u(0x02014b50), new Uint8Array([20, 0]), comum, fim, n);
    em += 30 + n.length + x.length; tam += 46 + n.length;
  }
  const f = new DataView(new ArrayBuffer(22)); f.setUint32(0, 0x06054b50, true); f.setUint16(8, arquivos.length, true); f.setUint16(10, arquivos.length, true); f.setUint32(12, tam, true); f.setUint32(16, em, true);
  return new Blob([...partes, ...indice, f.buffer], { type: 'application/zip' });
}

// Devolve { nome: função que lê }. O nome vem sem pasta, porque quem compacta de novo às vezes põe tudo dentro de uma
export async function abreZip(arquivo) {
  const base = Math.max(0, arquivo.size - 65557), v = new DataView(await arquivo.slice(base).arrayBuffer()); let p = v.byteLength - 22; while (p >= 0 && v.getUint32(p, true) !== 0x06054b50) p--; if (p < 0) return null;
  const tam = v.getUint32(p + 12, true), em = v.getUint32(p + 16, true), i = new DataView(await arquivo.slice(em, em + tam).arrayBuffer()), sai = {};
  for (let q = 0; q + 46 <= i.byteLength && i.getUint32(q, true) === 0x02014b50;) {
    const modo = i.getUint16(q + 10, true), cheio = i.getUint32(q + 20, true), n = i.getUint16(q + 28, true), aqui = i.getUint32(q + 42, true), nome = new TextDecoder().decode(new Uint8Array(i.buffer, q + 46, n));
    sai[nome.split('/').pop()] ??= async () => {
      const h = new DataView(await arquivo.slice(aqui, aqui + 30).arrayBuffer()), de = aqui + 30 + h.getUint16(26, true) + h.getUint16(28, true), b = arquivo.slice(de, de + cheio);
      return modo ? new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer() : b.arrayBuffer();
    };
    q += 46 + n + i.getUint16(q + 30, true) + i.getUint16(q + 32, true);
  }
  return sai;
}
