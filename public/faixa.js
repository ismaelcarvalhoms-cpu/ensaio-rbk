// Onde ficam as músicas separadas: uma pasta para cada uma, com um WAV por instrumento. Código vazio é a música guardada antes de existir a lista.
export const pastaDe = async (musica, cria = false) => {
  const raiz = await (await navigator.storage.getDirectory()).getDirectoryHandle('ensaio-rbk', { create: cria });
  return musica ? (await raiz.getDirectoryHandle('musicas', { create: cria })).getDirectoryHandle(musica, { create: cria }) : raiz;
};
// Lê um pedaço de uma faixa. Durante a separação o arquivo ainda está crescendo, e o navegador
// recusa a leitura se ele mudar no meio dela: aí é só abrir de novo. O que já foi gravado nunca muda.
export async function leFaixa(musica, id, de, ate) {
  for (let vez = 0; ; vez++) {
    try {
      const b = await (await (await (await pastaDe(musica)).getFileHandle(id + '.wav')).getFile()).slice(44 + de * 4, 44 + ate * 4).arrayBuffer();
      if (b.byteLength !== (ate - de) * 4) throw new Error('A faixa está incompleta'); return new Int16Array(b);
    } catch (e) { if (vez > 8 || e.name === 'NotFoundError') throw e; await new Promise(ok => setTimeout(ok, 25 * (vez + 1))); }
  }
}

// O mesmo, contando também a trilha autoral, que pode entrar depois do começo ou sobrar no fim: fora dela, silêncio.
// minhas: { código: { nome, desloc, amostras } }. desloc é a amostra da música em que ela entra, e pode ser negativa
export async function leNoTempo(musica, id, minhas, de, ate) {
  const t = minhas?.[id]; if (!t) return leFaixa(musica, id, de, ate);
  const x = new Int16Array((ate - de) * 2), a = Math.max(de, t.desloc), z = Math.min(ate, t.desloc + t.amostras); if (z > a) x.set(await leFaixa(musica, id, a - t.desloc, z - t.desloc), (a - de) * 2); return x;
}

export function cabecalhoWav(amostras) {
  const v = new DataView(new ArrayBuffer(44)), t = (p, s) => [...s].forEach((c, i) => v.setUint8(p + i, c.charCodeAt(0))), n = amostras * 4;
  t(0, 'RIFF'); v.setUint32(4, 36 + n, true); t(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
  v.setUint32(24, 44100, true); v.setUint32(28, 44100 * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); t(36, 'data'); v.setUint32(40, n, true);
  return v;
}
