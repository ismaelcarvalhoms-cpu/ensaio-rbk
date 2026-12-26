// As contas da revisão do metrônomo. lista: [[hora, 1 no tempo forte]]. trecho: [começo, fim] em segundos. Cada uma devolve uma lista nova, sem mexer na que recebeu.
const meio = l => { const s = [...l].sort((a, b) => a - b); return s[s.length >> 1]; }, dentro = (t, [a, b]) => t >= a - .01 && t <= b + .01;
const arruma = l => l.sort((a, b) => a[0] - b[0]).filter((x, i, y) => !i || x[0] - y[i - 1][0] > .1).map(([t, um]) => [+t.toFixed(3), +!!um]);
export const andamento = l => { const b = 60 / meio(l.slice(1).map((x, i) => x[0] - l[i][0])); return Math.abs(b - Math.round(b)) < .2 ? Math.round(b) : +b.toFixed(1); };
// Quantos tempos tem o compasso que mais aparece
export function tempos(l, trecho = [-Infinity, Infinity]) {
  const conta = {}; let antes = -1; l.forEach(([t, um], i) => { if (!um) return; if (antes >= 0 && dentro(l[antes][0], trecho)) conta[i - antes] = (conta[i - antes] || 0) + 1; antes = i; });
  return +(Object.entries(conta).sort((a, b) => b[1] - a[1])[0]?.[0] || 4);
}
// O número de cada batida dentro do compasso dela, para mostrar 1, 2, 3, 4
export function numeros(l) { let k = l.slice(0, 8).findIndex(x => x[1]), n = k > 0 ? tempos(l) - k : 0; return l.map(x => { n = x[1] ? 1 : n + 1; return n; }); }
const faixa = (l, trecho) => { const a = l.findIndex(x => dentro(x[0], trecho)); if (a < 0) return [0, 0]; let z = a; while (z < l.length && dentro(l[z][0], trecho)) z++; return [a, z]; };
// Conta de c em c a partir da batida i, até a batida z
const conta = (l, i, z, c) => l.map(([t, um], k) => [t, k >= i && k < z ? +((k - i) % c === 0) : um]);

export function compasso(l, trecho, c) { const [a, z] = faixa(l, trecho); if (a === z) return l; const k = l.slice(a, z).findIndex(x => x[1]); return conta(l.map((x, i) => i >= a && i < z ? [x[0], 0] : x), a + Math.max(0, k), z, c); }
// Uma batida nova no meio de cada duas, ou uma sim e outra não. O compasso continua com os mesmos tempos
export function dobra(l, trecho) { const [a, z] = faixa(l, trecho), c = tempos(l, trecho), y = []; l.forEach((x, i) => { y.push(x); if (i >= a && i < z && i + 1 < l.length) y.push([(x[0] + l[i + 1][0]) / 2, 0]); }); return compasso(arruma(y), trecho, c); }
export function metade(l, trecho) { const [a, z] = faixa(l, trecho), c = tempos(l, trecho), k = Math.max(0, l.slice(a, z).findIndex(x => x[1])); const y = l.filter((_, i) => i < a || i >= z || (i - a - k) % 2 === 0); return compasso(y, trecho, c); }
/* Batidas todas do mesmo tamanho dentro do trecho, no andamento do que vem antes e depois dele. Encaixa entre a última batida de antes e a primeira de depois */
export function igual(l, trecho) {
  const [a, z] = faixa(l, trecho), perto = [...l.slice(Math.max(0, a - 13), a), null, ...l.slice(z, z + 13)], d = []; perto.forEach((x, i) => { if (i && x && perto[i - 1]) d.push(x[0] - perto[i - 1][0]); });
  const passo = d.length > 3 ? meio(d) : z - a > 1 ? (l[z - 1][0] - l[a][0]) / (z - a - 1) : 0; if (!passo) return l; const c = tempos(l), ini = a ? l[a - 1][0] : l[0][0], fim = z < l.length ? l[z][0] : l.at(-1)[0], n = Math.max(1, Math.round((fim - ini) / passo));
  const novas = Array.from({ length: n - 1 }, (_, i) => [ini + (fim - ini) * (i + 1) / n, 0]), y = [...l.slice(0, a || 1), ...novas, ...l.slice(z < l.length ? z : -1)], de = (a || 1); return continua(y, de, de + novas.length, c);
}
// As batidas de a até z seguem a contagem do compasso que já vinha
function continua(l, a, z, c) { let k = a - 1; while (k >= 0 && !l[k][1]) k--; const falta = k < 0 ? 0 : (c - (a - k) % c) % c; return arruma(conta(l.map((x, i) => i >= a && i < z ? [x[0], 0] : x), a + falta, z, c)); }
// A pessoa bateu junto: as batidas dela tomam o lugar das que havia entre a primeira e a última
export function batidas(l, toques) {
  if (toques.length < 2) return l; const t = [...toques].sort((a, b) => a - b), passo = meio(t.slice(1).map((x, i) => x - t[i])), antes = l.filter(x => x[0] < t[0] - passo / 2), depois = l.filter(x => x[0] > t.at(-1) + passo / 2);
  return continua([...antes, ...t.map(x => [x, 0]), ...depois], antes.length, antes.length + t.length, tempos(l));
}
/* O dedo chega um pouco antes ou depois: a batida vai para onde o som ataca, se houver um ataque claro ali perto. som: um valor a cada centésimo de segundo */
export function encosta(t, som, raio = 7) {
  const i = Math.round(t * 100), sobe = k => Math.max(0, (som[k + 1] || 0) - Math.max(som[k - 1] || 0, som[k - 2] || 0)); let m = -1, v = 0, s = 0, n = 0; for (let k = i - raio * 3; k <= i + raio * 3; k++) { const x = sobe(k); s += x; n++; if (Math.abs(k - i) <= raio && x > v) { v = x; m = k; } }
  return m >= 0 && v > 3 * s / n ? m / 100 + .005 : t;
}
// "É o 1". Num trecho, conta de novo dali até o fim dele. Na música toda, todos os tempos 1 andam juntos, e um compasso diferente no meio continua lá
export function oUm(l, i, trecho) {
  if (trecho && l[i][0] <= trecho[1] + .01) { const c = tempos(l), z = faixa(l, trecho)[1], y = i && c > 2 && l[i - 1][1] ? l.map((x, k) => k === i - 1 ? [x[0], 0] : x) : l; return conta(y, i, Math.max(z, i + 1), c); } // o 1 estava uma batida antes: sai de lá
  let d = null; l.forEach((x, k) => { if (x[1] && (d === null || Math.abs(i - k) < Math.abs(d))) d = i - k; }); return d === null ? conta(l, i % 4, l.length, 4) : l.map((x, k) => [x[0], +(k === i || (l[k - d] ? !!l[k - d][1] : false))]);
}
export const apaga = (l, i) => { const y = l.filter((_, k) => k !== i); if (l[i][1] && y[i]) y[i] = [y[i][0], 1]; return y; };
export const poe = (l, i) => arruma([...l, [l[i + 1] ? (l[i][0] + l[i + 1][0]) / 2 : 2 * l[i][0] - l[i - 1][0], 0]]);
export const move = (l, i, t) => l.map((x, k) => k === i ? [+Math.max((l[i - 1]?.[0] ?? -1) + .1, Math.min((l[i + 1]?.[0] ?? Infinity) - .1, t)).toFixed(3), x[1]] : x);
// O que foi ouvido de novo entra só no trecho; o resto fica como estava
export const emenda = (l, nova, trecho) => arruma([...l.filter(x => !dentro(x[0], trecho)), ...nova.filter(x => dentro(x[0], trecho))]);
// A pessoa mexeu nas batidas? A revisão automática das primeiras versões também se dizia corrigida à mão: ela é da inteligência antiga (v: 2) e não tem um original para voltar
export const daPessoa = p => !!p?.mao && !(p.v === 2 && !p.auto);
// Quantos trechos mudaram de uma lista para a outra
export function mudancas(a, b) { const falta = (x, y) => x.filter(p => !y.some(q => Math.abs(q[0] - p[0]) < .04 && q[1] === p[1])).map(p => p[0]), l = [...falta(a, b), ...falta(b, a)].sort((x, y) => x - y); return l.filter((t, i) => !i || t - l[i - 1] > 3).length; }
