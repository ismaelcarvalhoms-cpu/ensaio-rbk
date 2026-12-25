import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIA, ligado, embaralha, confere, senhaNova, limpaSenha, prazo, foraDoRestrito, podeUsar, diaDe } from '../api/_acesso.js';
import { POST } from '../api/acesso.js';

test('a senha fica embaralhada, e só a certa confere', async () => {
  const p = await embaralha('minha senha'); assert.ok(!JSON.stringify(p).includes('minha')); assert.ok(await confere('minha senha', p)); assert.ok(!await confere('outra', p)); assert.ok(!await confere('x', null));
  const s = senhaNova(); assert.match(s, /^[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/); assert.equal(limpaSenha(` ${s.toLowerCase()} `), s.replace('-', ''));
});
test('o prazo do visitante conta da primeira entrada, e o modo só clientes deixa o ADM entrar', () => {
  assert.equal(prazo({ dias: 3 }, 0), 0); assert.equal(prazo({ dias: 3 }, 1000), 1000 + 3 * DIA); assert.equal(prazo({ dias: 3, ate: 5 }, 1000), 5);
  const c = { restrito: true }; assert.deepEqual([{ tipo: 'adm' }, { tipo: 'usuario', cliente: true }, { tipo: 'usuario' }, { tipo: 'visitante', cliente: true }].map(p => foraDoRestrito(c, p)), [false, false, true, true]); assert.equal(foraDoRestrito(null, {}), false);
  assert.equal(diaDe(Date.UTC(2026, 11, 26, 2)), '2026-12-25');
});
test('sem o banco ligado, o app continua aberto', async () => {
  assert.equal(ligado(), false); assert.deepEqual(await podeUsar(new Request('http://x/')), { livre: true, linkLivre: true });
  const pede = (x, o = 'http://x') => POST(new Request('http://x/api/acesso', { method: 'POST', headers: { host: 'x', origin: o }, body: JSON.stringify(x) }));
  assert.equal((await (await pede({ acao: 'estado' })).json()).exige, false); assert.equal((await pede({ acao: 'painel' })).status, 503); assert.equal((await pede({ acao: 'estado' }, 'http://mau')).status, 403);
});
