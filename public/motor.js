// O motor das inteligências (separação e letra), em duas montagens do mesmo programa.
// A pesada, que está em pecas/, fala com a placa de vídeo. No Safari ela passa de 9 GB de memória só para abrir, e o iPhone fecha a página (bugs.webkit.org 304810).
// A leve só usa o processador, faz a mesma conta e fica em 1 GB. Ela vem do endereço oficial do programa uma vez e fica guardada neste aparelho.
import { pastaDe } from './faixa.js';

export const SAFARI = /AppleWebKit/.test(navigator.userAgent) && !/Chrome\//.test(navigator.userAgent); // no iPhone, todos os navegadores são Safari por dentro
const LEVE = { arquivo: 'motor.bin', nome: 'O motor', url: 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/ort-wasm-simd-threaded.wasm', tamanho: 14848852, sha: '4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d' };

export async function abreGz(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`O motor não baixou (${r.status})`);
  const b = await r.arrayBuffer(), v = new Uint8Array(b); if (v[0] !== 0x1f || v[1] !== 0x8b) return b; // o servidor já abriu
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

// Baixa uma vez, direto para o arquivo, e confere se chegou inteiro. de: começo do pedaço, quando só interessa uma parte do arquivo de lá
export async function guardado({ arquivo, nome, url, de, tamanho, sha }, anda) {
  const pasta = await pastaDe('', true), arq = await pasta.getFileHandle(arquivo, { create: true });
  if ((await arq.getFile()).size !== tamanho) {
    // Internet que para no meio não segura o app para sempre: 30 segundos sem chegar nada, e desiste
    const para = new AbortController(); let relogio; const vivo = () => { clearTimeout(relogio); relogio = setTimeout(() => para.abort(new Error(`${nome} parou de baixar`)), 30000); };
    try {
    let r; for (let vez = 1; ; vez++) { // com muita gente baixando, o servidor pede para esperar
      vivo(); r = await fetch(url, { signal: para.signal, ...de === undefined ? {} : { headers: { Range: `bytes=${de}-${de + tamanho - 1}` } } }); if ((r.status !== 429 && r.status < 500) || vez > 4) break; await new Promise(ok => setTimeout(ok, vez * 5000));
    }
    if (r.status !== (de === undefined ? 200 : 206)) throw new Error(`${nome} não baixou (${r.status})`);
    const s = await arq.createSyncAccessHandle();
    try {
      s.truncate(0); let n = 0; const le = r.body.getReader();
      for (;;) { const { done, value } = await le.read(); if (done) break; vivo(); s.write(value, { at: n }); n += value.length; anda?.(Math.min(1, n / tamanho)); }
      if (n !== tamanho) { s.truncate(0); throw new Error('O download parou no meio'); }
      s.flush();
    } finally { s.close(); }
    } finally { clearTimeout(relogio); }
  }
  const b = await (await arq.getFile()).arrayBuffer();
  const soma = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('');
  if (soma !== sha) { await pasta.removeEntry(arquivo); throw new Error('O download veio com defeito'); }
  return b;
}

export async function ligaMotor(wasm, placa, anda) {
  let leve = null; if (!placa) try { leve = await guardado(LEVE, anda); } catch (e) { if (SAFARI) throw e; console.warn(e); } // fora do Safari a pesada também serve
  wasm.wasmPaths = { mjs: new URL(leve ? './pecas/ort-leve.mjs' : './pecas/ort-wasm.mjs', import.meta.url).href };
  wasm.wasmBinary = leve || await abreGz('./pecas/ort.wasm.gz');
}

// Devolve a memória na hora, sem esperar o navegador lembrar de limpar: no Safari ela crescia 180 MB a cada parte
export const solta = t => { const b = t?.data?.buffer; if (!b?.byteLength) return; try { b.transfer ? b.transfer(0) : structuredClone(b, { transfer: [b] }); } catch {} };
