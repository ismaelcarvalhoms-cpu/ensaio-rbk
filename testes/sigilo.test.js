import { test } from 'node:test';
import assert from 'node:assert/strict';
import { novaChave, tranca, destranca } from '../public/sigilo.js';
const abre = async (b, k) => new Uint8Array(await new Response(destranca(b.stream(), k)).arrayBuffer());
test('a música da sala sobe trancada e só abre inteira, com a chave certa', async () => {
  const MB = 1 << 20;
  for (const n of [0, 1, MB - 1, MB, MB + 1, 2 * MB + 77]) {
    const x = new Uint8Array(n).map((_, i) => i * 31 + (i >> 9)), k = novaChave(), t = await tranca(new Blob([x]), k); assert.match(k, /^[\w-]{43}$/); assert.deepEqual(await abre(t, k), x, n);
    if (n > 1000) assert.ok(!Buffer.from(await t.arrayBuffer()).includes(Buffer.from(x.slice(100, 130))));
    await assert.rejects(abre(t, novaChave())); await assert.rejects(abre(t.slice(0, t.size - 1), k));
  }
  const k = novaChave(), t = await tranca(new Blob([new Uint8Array(3 * MB)]), k); await assert.rejects(abre(t.slice(0, 12 + 2 * (MB + 16)), k)); // cortado bem na divisa
  const b = new Uint8Array(await t.arrayBuffer()); b[5000] ^= 1; await assert.rejects(abre(new Blob([b]), k));
});
