/* O sigilo das músicas da sala. Antes de sair do aparelho, o pacote é trancado (AES-GCM de 256 bits) com uma chave só dele. Na internet fica um arquivo que ninguém ouve sem a chave,
   e a chave só é entregue pelo servidor a quem está na sala. Formato: "RBK1", 8 bytes sorteados e pedaços de 1 MB, cada um com a sua prova de que não foi mexido.
   O último pedaço é marcado: um arquivo cortado no meio não abre */
const MARCA = [0x52, 0x42, 0x4b, 0x31], PEDACO = 1 << 20, PROVA = 16;
const b64 = b => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), de64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const novaChave = () => b64(crypto.getRandomValues(new Uint8Array(32)));
const abreChave = t => crypto.subtle.importKey('raw', de64(t), 'AES-GCM', false, ['encrypt', 'decrypt']);
const modo = (sorte, k, fim) => { const iv = new Uint8Array(12); iv.set(sorte); new DataView(iv.buffer).setUint32(8, k); return { name: 'AES-GCM', iv, additionalData: Uint8Array.of(+fim) }; };
export async function tranca(arquivo, chave) {
  const c = await abreChave(chave), sorte = crypto.getRandomValues(new Uint8Array(8)), partes = [Uint8Array.of(...MARCA, ...sorte)], vezes = Math.max(1, Math.ceil(arquivo.size / PEDACO));
  for (let k = 0; k < vezes; k++) partes.push(new Blob([await crypto.subtle.encrypt(modo(sorte, k, k === vezes - 1), c, await arquivo.slice(k * PEDACO, (k + 1) * PEDACO).arrayBuffer())])); // em Blob, o celular não segura tudo na memória
  return new Blob(partes, { type: 'application/zip' });
}
// Destranca enquanto baixa: a música já toca antes de o arquivo chegar inteiro
export function destranca(corrente, chave) {
  const l = corrente.getReader(); let c, sorte, k = 0, resto = [], tem = 0, acabou = false;
  const junta = n => { const x = new Uint8Array(n); let i = 0; while (i < n) { const p = resto[0], q = Math.min(p.length, n - i); x.set(p.subarray(0, q), i); i += q; if (q === p.length) resto.shift(); else resto[0] = p.subarray(q); } tem -= n; return x; };
  const enche = async n => { while (tem < n && !acabou) { const { done, value } = await l.read(); if (done) acabou = true; else if (value.length) { resto.push(value); tem += value.length; } } };
  return new ReadableStream({
    async pull(s) {
      if (!c) { c = await abreChave(chave); await enche(12); if (tem < 12) throw new Error('download incompleto'); const t = junta(12); if (MARCA.some((b, i) => t[i] !== b)) throw new Error('download estragado'); sorte = t.slice(4); }
      await enche(PEDACO + PROVA + 1); const fim = tem <= PEDACO + PROVA; if (tem < PROVA) throw new Error('download incompleto');
      s.enqueue(new Uint8Array(await crypto.subtle.decrypt(modo(sorte, k++, fim), c, junta(Math.min(tem, PEDACO + PROVA))))); if (fim) s.close();
    }, cancel: () => l.cancel(),
  }, { highWaterMark: 0 });
}
