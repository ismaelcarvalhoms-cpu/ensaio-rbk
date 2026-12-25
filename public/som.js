// Guarda o som da música neste aparelho, sem perder nada: os números saem do jeito que o navegador abriu, um canal depois do outro.
// A separação lê daqui aos poucos. Assim o vídeo pode sair da memória, e dá para continuar se a página fechar.
import { pastaDe } from './faixa.js';
let s = null;
onmessage = async ({ data: d }) => {
  try {
    if (d.musica) { s = await (await (await pastaDe(d.musica, true)).getFileHandle('som.pcm', { create: true })).createSyncAccessHandle(); s.truncate(0); }
    if (d.som) { if (s.write(d.som, { at: d.em * 4 }) !== d.som.byteLength) throw new Error('quota'); }
    if (d.fim) { s.flush(); if (s.getSize() !== d.fim * 4) throw new Error('O som não foi guardado inteiro'); s.close(); }
    postMessage({});
  } catch (e) { try { s?.close(); } catch {} postMessage({ erro: `${e?.name === 'QuotaExceededError' ? 'quota ' : ''}${e?.message || e}` }); }
};
