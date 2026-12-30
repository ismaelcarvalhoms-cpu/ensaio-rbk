// As contas da sala de ensaio, sem banco nem rede. O "_" no nome faz a Vercel não abrir este arquivo ao público. Usado por sala.js.
// O toque é o que a sala está ouvindo: { musica, toca, pos, em, vel, tom, laco, n, quem }. "pos" é o ponto da música, em segundos, no instante "em" do relógio do servidor.
// Com isso, cada aparelho calcula sozinho onde a música está, e ninguém precisa receber o som dos outros. A conta posicao() é igual à de public/sala.js.
export const ANTES = 1800, CABEM = 30, MUSICAS = 20, VIVO = 25000, DIAS = 30, LINK = 7 * 864e5; // ANTES: o play vale daqui a 1,8 segundo, para dar tempo de o aviso chegar a todos
const entre = (v, a, b) => Math.min(b, Math.max(a, v)), n3 = v => Math.round(v * 1000) / 1000;
export function posicao(t, agora, dura) {
  if (!t.toca) return t.pos; let p = t.pos + Math.max(0, agora - t.em) / 1000 * t.vel; const [a, b] = t.laco || []; if (b && t.pos < b && p >= b) p = a + (p - a) % (b - a);
  return dura && p >= dura ? null : p; // null: a música acabou
}
export const abre = (musica, agora, n) => ({ musica: musica.link, toca: false, pos: 0, em: agora, vel: musica.vel || 1, tom: musica.tom || 0, laco: null, n, quem: '' });
/* Um pedido da pessoa sobre o toque: { toca, pos, vel, tom, laco, conta }. conta: milésimos da contagem da voz guia antes do começo. Devolve o toque novo, ou null se o pedido não serve */
export function aplica(t, x, agora, dura, n) {
  const bom = v => typeof v === 'number' && Number.isFinite(v), novo = { ...t }; let ancora = false, quer = t.toca && posicao(t, agora, dura) !== null; if (t.toca && !quer) Object.assign(novo, { toca: false, pos: 0, em: agora });
  if (x.tom !== undefined) { if (!bom(x.tom)) return null; novo.tom = entre(Math.round(x.tom), -12, 12); }
  if (x.laco !== undefined) { const l = x.laco; if (l !== null && !(Array.isArray(l) && l.length === 2 && l.every(bom) && l[0] >= 0 && l[1] - l[0] >= 1 && l[1] <= dura + .5)) return null; ancora = true; novo.laco = l && l.map(n3); }
  if (x.vel !== undefined) { if (!bom(x.vel)) return null; const v = entre(Math.round(x.vel * 20) / 20, .5, 1.5); if (v !== t.vel) { ancora = true; novo.vel = v; } }
  if (x.pos !== undefined) { if (!bom(x.pos)) return null; ancora = true; }
  if (x.toca !== undefined) { if (typeof x.toca !== 'boolean') return null; if (x.toca !== quer) ancora = true; quer = x.toca; }
  if (!ancora) return novo;
  const em = quer ? agora + ANTES + (bom(x.conta) ? entre(x.conta, 0, 15000) : 0) : agora, tocava = novo.toca;
  novo.pos = n3(entre(x.pos ?? (novo.laco && !t.laco ? novo.laco[0] : posicao(t, tocava && quer ? em : agora, dura) ?? 0), 0, Math.max(0, dura - .1))); if (quer && novo.laco && novo.pos >= novo.laco[1]) novo.pos = novo.laco[0];
  return Object.assign(novo, { toca: quer, em, n });
}
