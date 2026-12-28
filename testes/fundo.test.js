import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mudo, tocaNoFundo } from '../public/fundo.js';

globalThis.MediaMetadata ??= class { constructor(x) { Object.assign(this, x); } };
const vez = () => new Promise(ok => setTimeout(ok, 0));
function monta({ safari = false, pode } = {}) {
  const botoes = {}, chamou = [], e = { aberta: true, tocando: false, grava: false, nome: 'Teste', artista: 'Banda', em: 20, dura: 100, vel: 1 }, doc = Object.assign(new EventTarget(), { hidden: false }), tiques = [];
  const som = Object.assign(new EventTarget(), { paused: true, vezes: 0, play() { this.paused = false; this.vezes++; this.dispatchEvent(new Event('play')); return Promise.resolve(); }, pause() { this.paused = true; this.dispatchEvent(new Event('pause')); } });
  const sessao = { setActionHandler(k, f) { if (k === 'stop') throw new TypeError('não conheço'); botoes[k] = f; }, setPositionState(x) { this.lugar = x; } };
  let f; const muda = tocando => { e.tocando = tocando; f.mudou(); }, app = { pode, estado: () => e, toca: () => { chamou.push('toca'); muda(true); }, pausa: () => { chamou.push('pausa'); muda(false); }, passo: () => chamou.push('passo'), vaiPara: t => { chamou.push(t); e.em = t; const ia = e.tocando; muda(false); if (ia) muda(true); } };
  f = tocaNoFundo(app, { sessao, doc, safari, novoAudio: () => som, novoTique: () => { const t = { postMessage: x => tiques.push(x) }; monta.tique = t; return t; } });
  return { app, botoes, chamou, e, doc, som, sessao, tiques, some: h => { doc.hidden = h; doc.dispatchEvent(new Event('visibilitychange')); } };
}

test('o áudio mudo é um WAV certo e passa de 5 segundos', () => {
  const b = mudo(), v = new DataView(b.buffer); assert.equal(String.fromCharCode(...b.slice(0, 4)), 'RIFF'); assert.equal(v.getUint32(4, true), b.length - 8); assert.equal(v.getUint32(40, true), b.length - 44); assert.ok(v.getUint32(40, true) / v.getUint32(24, true) > 5); assert.ok(b.slice(44).every(x => x === 128));
});

test('fora da tela a música segue, e os botões da tela de bloqueio funcionam', async () => {
  const m = monta(); m.app.toca(); await vez(); assert.equal(m.som.paused, false); assert.equal(m.sessao.playbackState, 'playing'); assert.equal(m.sessao.metadata.title, 'Teste'); assert.deepEqual(m.sessao.lugar, { duration: 100, position: 20, playbackRate: 1 });
  m.some(true); assert.deepEqual(m.chamou, ['toca', 'passo']); assert.equal(m.tiques.at(-1), 100); monta.tique.onmessage(); assert.equal(m.chamou.at(-1), 'passo');
  m.botoes.seekforward({}); await vez(); assert.equal(m.sessao.lugar.position, 25); assert.equal(m.som.vezes, 1, 'pular não para o áudio mudo'); assert.equal(m.tiques.at(-1), 100);
  m.botoes.seekto({ seekTime: 500 }); assert.equal(m.e.em, 99.9); m.botoes.pause(); await vez(); assert.equal(m.som.paused, true); assert.equal(m.sessao.playbackState, 'paused'); assert.equal(m.tiques.at(-1), 0);
  m.botoes.play(); await vez(); assert.equal(m.e.tocando, true); assert.equal(m.som.paused, false); assert.equal(m.tiques.at(-1), 100); m.some(false); assert.equal(m.tiques.at(-1), 0);
  m.e.aberta = false; m.app.pausa(); await vez(); assert.equal(m.sessao.metadata, null); m.botoes.play(); assert.equal(m.e.tocando, false, 'com a música fechada, o botão não toca nada');
});

test('ligação no Android: a música para junto e volta depois. No iPhone, o áudio mudo não manda na música', async () => {
  const m = monta(); m.app.toca(); await vez(); m.som.pause(); assert.equal(m.e.tocando, false); await vez(); m.som.play(); assert.equal(m.e.tocando, true);
  m.app.pausa(); await vez(); m.som.play(); assert.equal(m.e.tocando, false, 'parada pela pessoa, não volta sozinha');
  const i = monta({ safari: true }); i.app.toca(); await vez(); i.som.pause(); assert.equal(i.e.tocando, true); i.some(true); i.some(false); assert.equal(i.som.paused, false);
});

test('gravando, o áudio mudo fica de fora; e, sem o plano, a música para ao sair da tela', async () => {
  const m = monta(); m.e.grava = true; m.app.toca(); await vez(); assert.equal(m.som.vezes, 0);
  const p = monta({ pode: () => false }); p.app.toca(); await vez(); assert.equal(p.som.vezes, 0); p.some(true); assert.equal(p.e.tocando, false);
});
