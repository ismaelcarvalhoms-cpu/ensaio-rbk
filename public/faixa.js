// Lê um pedaço de uma faixa gravada neste aparelho. Durante a separação o arquivo ainda está crescendo, e o navegador
// recusa a leitura se ele mudar no meio dela: aí é só abrir de novo. O que já foi gravado nunca muda.
let pasta;
export async function leFaixa(id, de, ate) {
  for (let vez = 0; ; vez++) {
    try {
      pasta ??= await (await navigator.storage.getDirectory()).getDirectoryHandle('ensaio-rbk');
      const b = await (await (await pasta.getFileHandle(id + '.wav')).getFile()).slice(44 + de * 4, 44 + ate * 4).arrayBuffer();
      if (b.byteLength !== (ate - de) * 4) throw new Error('A faixa está incompleta'); return new Int16Array(b);
    } catch (e) { if (vez > 8) throw e; await new Promise(ok => setTimeout(ok, 25 * (vez + 1))); }
  }
}
