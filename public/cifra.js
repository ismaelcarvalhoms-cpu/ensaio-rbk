// Lê as faixas já gravadas neste aparelho e descobre os acordes, fora da tela para ela não travar.
import { ouvinte, acordes, tomDe } from './acordes.js';
const BLOCO = 44100 * 4;
onmessage = async () => {
  try {
    const pasta = await (await navigator.storage.getDirectory()).getDirectoryHandle('ensaio-rbk'), abre = async n => (await pasta.getFileHandle(n + '.wav')).getFile();
    const som = async nomes => {
      const fs = await Promise.all(nomes.map(abre)), n = (fs[0].size - 44) / 4, o = ouvinte(n);
      for (const f of fs) for (let i = 0; i < n; i += BLOCO) o.poe(new Int16Array(await f.slice(44 + i * 4, 44 + Math.min(n, i + BLOCO) * 4).arrayBuffer()), i);
      return { som: o.som, dura: n / 44100 };
    };
    const h = await som(['guitarra', 'piano', 'outros']), b = await som(['baixo']), lista = acordes(h.som, b.som);
    postMessage({ lista, tom: tomDe(lista, h.dura) });
  } catch (e) { postMessage({ erro: String(e?.message || e) }); }
};
