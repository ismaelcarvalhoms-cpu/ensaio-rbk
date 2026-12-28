import test from 'node:test'; import assert from 'node:assert/strict';
import { voltar } from '../public/volta.js';
// Um histórico de mentira, que volta na hora seguinte, como o do navegador
function mundo() {
  const f = {}, l = [null]; let i = 0; const j = { navigator: { userActivation: { hasBeenActive: true } }, addEventListener: (n, x) => { f[n] = x; }, history: { get state() { return l[i]; }, pushState(s) { l.length = ++i; l.push(s); }, go(d) { i += d; setTimeout(() => f.popstate()); } } };
  return { j, lugar: () => i, volta: () => { if (!i) return 'saiu'; i--; f.popstate(); } };
}
const espera = () => new Promise(ok => setTimeout(ok, 90));
test('voltar no Android fecha uma tela por vez, de cima para baixo, e só depois sai do app', async () => {
  const m = mundo(), t = { musica: false, letra: false }, camada = k => ({ aberta: () => t[k], fecha: () => { t[k] = false; } }), confere = voltar([camada('musica'), camada('letra')], { janela: m.j, liga: true });
  t.musica = true; confere(); t.letra = true; confere(); assert.equal(m.lugar(), 2); m.volta(); assert.deepEqual(t, { musica: true, letra: false }); await espera(); m.volta(); assert.deepEqual(t, { musica: false, letra: false }); await espera(); assert.equal(m.volta(), 'saiu');
});
test('fechar pela tela não deixa um voltar sobrando', async () => {
  const m = mundo(), t = { a: true }, confere = voltar([{ aberta: () => t.a, fecha: () => { t.a = false; } }], { janela: m.j, liga: true }); assert.equal(m.lugar(), 1); t.a = false; confere(); await espera(); assert.equal(m.lugar(), 0); t.a = true; confere(); await espera(); assert.equal(m.lugar(), 1);
});
test('fora do Android nada entra no histórico', () => { const m = mundo(); voltar([{ aberta: () => true }], { janela: m.j, liga: false })(); assert.equal(m.lugar(), 0); });
