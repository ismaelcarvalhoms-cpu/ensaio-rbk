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
