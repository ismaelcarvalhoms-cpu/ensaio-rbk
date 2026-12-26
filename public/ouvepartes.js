// Lê as faixas já gravadas neste aparelho e acha as partes da música, fora da tela para ela não travar.
import { pastaDe } from './faixa.js';
import { ouvinte } from './acordes.js';
import { ouve, partes } from './partes.js';
import { REDES } from './pesospartes.js';
const BLOCO = 44100 * 4;
onmessage = async ({ data: { musica, lista } }) => {
  try {
    const pasta = await pastaDe(musica), sons = {};
    for (const [k, nomes] of Object.entries({ voz: ['voz'], bateria: ['bateria'], baixo: ['baixo'], harmonia: ['guitarra', 'piano', 'outros'] })) {
      const fs = await Promise.all(nomes.map(async n => (await pasta.getFileHandle(n + '.wav')).getFile())), n = (fs[0].size - 44) / 4, o = ouvinte(n); sons[k] = o.som;
      for (const f of fs) for (let i = 0; i < n; i += BLOCO) o.poe(new Int16Array(await f.slice(44 + i * 4, 44 + Math.min(n, i + BLOCO) * 4).arrayBuffer()), i);
    }
    const C = ouve(sons, lista); postMessage({ partes: C ? partes(C, REDES) : [] });
  } catch (e) { postMessage({ erro: String(e?.message || e) }); }
};
