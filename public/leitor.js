// Lê fotos e prints de repertório neste aparelho: acha os links do YouTube e o nome acima de cada um, ou devolve as linhas do texto. A imagem não é enviada.
// Nasceu dos leitores do portal Ágape Music. Da internet vem só o leitor de texto (Tesseract, licença Apache 2.0, baixado do jsDelivr).
const CDN = "https://cdn.jsdelivr.net/npm/";
const SIMD = (() => { try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); } catch { return false; } })();
let motor = null;
const carrega = simples => motor ||= (async () => {
  if (!window.Tesseract) await new Promise((ok, erro) => { const s = document.createElement("script"); s.src = CDN + "tesseract.js@7.0.0/dist/tesseract.min.js"; s.crossOrigin = "anonymous"; s.onload = ok; s.onerror = () => erro(new Error("rede")); document.head.append(s); });
  return window.Tesseract.createWorker("por", 1, { workerPath: CDN + "tesseract.js@7.0.0/dist/worker.min.js", corePath: `${CDN}tesseract.js-core@7.0.0/tesseract-core-${SIMD && !simples ? "simd-" : ""}lstm.wasm.js`, langPath: CDN + "@tesseract.js-data/por@1.0.0/4.0.0_best_int" });
})().catch(e => { motor = null; throw e; });
const fecha = async () => { const m = motor; motor = null; try { await (await m)?.terminate(); } catch {} };
  const LINK = /y?[o0]u?tu[.,\s]*be|youtube|[a-z]\.be\//i;
  // Texto escuro em fundo claro, na largura em que o leitor acerta mais
  async function prepara(arquivo) {
    const im = await createImageBitmap(arquivo), k = Math.max(.5, Math.min(3, (im.width < im.height * 1.2 ? 900 : 1600) / im.width)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
    const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height);
    const D = x.getImageData(0, 0, c.width, c.height), d = D.data; let soma = 0, n = 0; for (let i = 0; i < d.length; i += 4 * 53) { soma += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; n++; } const escuro = soma / n < 118;
    for (let i = 0; i < d.length; i += 4) { let v = escuro ? 255 - Math.max(d[i], d[i + 1], d[i + 2]) : Math.min(d[i], d[i + 1], d[i + 2]) * .6 + (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) * .4; if (d[i] > d[i + 1] + 80 && d[i] > d[i + 2] + 80) v = 225; // bolinha e coração vermelhos viravam a letra O
      if (!escuro && Math.abs(d[i] - d[i + 1]) < 18 && d[i + 2] > d[i] + 12 && d[i + 2] < d[i] + 70) v = 255; // a nota musical, azulada, virava letras no começo do nome
      v = Math.max(0, Math.min(255, (v - 128) * 1.35 + 128)); d[i] = d[i + 1] = d[i + 2] = v; }
    x.putImageData(D, 0, 0); im.close(); return c;
  }
  // Um pedaço ampliado, sem o sublinhado do link, que se mistura com q, g, y e j
  function ampliado(c, [x0, y0, x1, y1], k, tira) {
    const m = 6, a = Math.max(0, x0 - m), b = Math.max(0, y0 - m), lw = Math.min(c.width, x1 + m) - a, lh = Math.min(c.height, y1 + m) - b, r = document.createElement('canvas'); r.width = lw; r.height = lh; const x = r.getContext('2d', { willReadFrequently: true }); x.drawImage(c, a, b, lw, lh, 0, 0, lw, lh);
    const D = x.getImageData(0, 0, lw, lh), d = D.data, v = (X, Y) => Y < 0 || Y >= lh ? 255 : d[(Y * lw + X) * 4]; let fundo = 0; for (let X = 0; X < lw; X++) fundo = Math.max(fundo, v(X, 0), v(X, lh - 1)); const corte = fundo * .68, risca = [];
    for (let Y = lh >> 1; Y < lh; Y++) { let n = 0; for (let X = m; X < lw - m; X++) if (v(X, Y) < corte) n++; if (n > (lw - m * 2) * .62) risca.push(Y); }
    if (tira && risca.length && risca.length < lh * .2) { const p = risca[0] - 1, q = risca.at(-1) + 1; for (let X = 0; X < lw; X++) { if (v(X, p - 1) < corte || v(X, p - 2) < corte && v(X, q + 1) < corte) continue; for (let Y = p; Y <= q; Y++) { const i = (Y * lw + X) * 4; d[i] = d[i + 1] = d[i + 2] = fundo; } } x.putImageData(D, 0, 0); }
    const g = document.createElement('canvas'); g.width = Math.round(lw * k) + 40; g.height = Math.round(lh * k) + 40; const y = g.getContext('2d'); y.fillStyle = `rgb(${fundo},${fundo},${fundo})`; y.fillRect(0, 0, g.width, g.height); y.imageSmoothingQuality = 'high'; y.drawImage(r, 20, 20, g.width - 40, g.height - 40); r.width = 0; return g;
  }
  // O WhatsApp quebra o link onde a tela acaba: antes da barra, no meio do código ou depois dele. Junta as linhas até o código ficar inteiro
  const semEspaco = t => t.replace(/\s+/g, ''), tamanho = t => (/(?:[bh6]e\/|v=|shorts\/|live\/|embed\/)([\w|!()\[\]-]*)/i.exec(semEspaco(t)) || ['', ''])[1].length, acaba = t => /(?:[bh6]e\/|v=|shorts\/|live\/|embed\/)[\w|!()\[\]-]{10,}[?&#=]/i.test(semEspaco(t));
  const emenda = (a, b) => /[bh6]e$/i.test(a) ? a + '/' + b.replace(/^[/|\\]+/, '') : a + b;
  function pedacos(L, i, passo) {
    const P = [L[i]]; let t = semEspaco(L[i].t); for (let j = i + 1; j < L.length && P.length < 3 && !acaba(t) && tamanho(t) < 11; j++) {
      const l = L[j]; if (l.link || l.y0 - P.at(-1).y0 > passo * 1.45 || Math.abs(l.x0 - L[i].x0) > passo || /\s\S{3,}\s/.test(l.t)) break; P.push(l); l.parte = true; t = emenda(t, semEspaco(l.t));
    }
    return P;
  }
  const doLink = t => { const s = t.replace(/\s+/g, ''), m = /(?:[bh6]e\/|v=|shorts\/|live\/|embed\/)([\w|!()\[\]-]{9,14}?)(?:[?&#/]|is=|si=|$)/i.exec(s); return m ? m[1].replace(/[|!\[\]()]/g, 'l') : ''; };
  const semNota = t => t.replace(/^(?:\p{Ll}{1,2}\s+)+(?=\p{Lu}{2}|\p{Lu}\s|\d)/u, '').replace(/\s+TODOS$/, ''); // sobra da nota musical antes do nome, e o "-TODOS" depois
  const limpaNome = t => semNota(t.replace(/https?:.*$/i, '').replace(/^[^\p{L}\d(]+/u, '').replace(/^(?:[\p{L}\d]{1,2}[^\p{L}\d\s(]+\s*)+/u, '').replace(/^[^\p{L}\d(]+/u, '').replace(/[^\p{L}\d)!?]+$/u, '').replace(/\s+/g, ' ').trim());
  const CABECA = /^(repert[óo]rio|escala|oferta|cantata\b|ministra|p[óo]s|domingo|quarta|s[áa]bado|editada|voc[êe]|v[íi]deo da oferta|https?)/i;
  // O nome fica logo acima do link. No meio podem vir os marcados com @ e, entre parênteses, o cantor ou um pedaço da letra
  function nomeAcima(L, i, passo) {
    const G = []; for (let j = i - 1; j >= 0 && G.length < 6; j--) { const l = L[j]; if (l.link || l.parte || L[j + 1].y0 - l.y0 > passo * 1.45) break; if (/^\W{0,3}[@©Q]\s?\p{L}/u.test(l.t) && !/^Q[uU]/.test(l.t.replace(/^\W+/, ''))) continue; G.unshift(l.t); }
    const maius = q => { const l = q.replace(/\(.*$/, '').match(/\p{L}/gu) || []; return l.length > 2 && l.filter(z => z !== z.toLowerCase()).length > l.length * .75; }, titulo = G.find(q => maius(limpaNome(q)) && !CABECA.test(limpaNome(q)));
    let t = (titulo ? G.filter((q, k) => k >= G.indexOf(titulo) && (maius(q) || /[()]/.test(q) || G.slice(0, k).some(z => /\([^)]*$/.test(z)))) : G).filter(q => !/youtu|https?:/i.test(q)).map(limpaNome).filter(q => /\p{L}{2}/u.test(q)); while (t.length > 1 && CABECA.test(t[0])) t.shift(); t = t.join(' '); const p = /\(([^)]{3,60})\)?/.exec(t); return { nome: t.replace(/\(.*$/, '').trim().slice(0, 90), nota: p ? p[1].trim() : '' };
  }
  // cru: o leitor abre o próprio arquivo, sem passar pelo desenho da página, que alguns navegadores alteram para proteger a privacidade
  const solta = async (c, f) => { try { return await f(c); } finally { if (c.getContext) c.width = 0; } }; // devolve a memória do desenho: com muitos prints, o iPhone ficaria sem
  async function lePrint(c, W, anda, cru) {
    const le = async (g, modo, so, onde) => { await W.setParameters({ tessedit_pageseg_mode: modo, tessedit_char_whitelist: so }); return (await W.recognize(g, onde ? { rectangle: onde } : {}, { blocks: true, text: false })).data; };
    const L = ((await le(c, '6', '')).blocks || []).flatMap(b => b.paragraphs).flatMap(p => p.lines).map(l => { const w = l.words || [], h = w.findIndex((q, i) => i && /^\d{1,2}:\d\d/.test(q.text)), t = h > 0 ? w.slice(0, h) : null; return { t: (t ? t.map(q => q.text).join(' ') : l.text).trim(), x0: l.bbox.x0, y0: l.bbox.y0, x1: t ? t.at(-1).bbox.x1 : l.bbox.x1, y1: l.bbox.y1 }; }).filter(l => l.t).sort((a, b) => a.y0 - b.y0);
    L.forEach(l => { l.link = LINK.test(l.t); }); const altos = L.map(l => l.y1 - l.y0).sort((a, b) => a - b), alt = altos[altos.length >> 1] || 30, passos = L.slice(1).map((l, i) => l.y0 - L[i].y0).filter(v => v > alt * .7).sort((a, b) => a - b), passo = passos[passos.length >> 2] || alt * 1.5, R = [], alvos = L.filter(l => l.link); let feito = 0; anda?.(.3);
    const so = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-/.:?=&';
    for (const l of alvos) {
      const i = L.indexOf(l), P = pedacos(L, i, passo), leituras = [], junta = T => T.reduce((a, b) => a ? emenda(a, b) : b, '');
      for (const [k, tira] of cru ? [[1, 0]] : [[3, 1], [3, 0], [2, 0], [4, 1]]) { const T = []; for (const q of P) T.push(semEspaco(((cru ? await le(c, '7', so, { left: Math.max(0, q.x0 - 6), top: Math.max(0, q.y0 - 5), width: q.x1 - q.x0 + 12, height: q.y1 - q.y0 + 10 }) : await solta(ampliado(c, [q.x0, q.y0, q.x1, q.y1], k * 34 / alt, tira), g => le(g, '7', so))).blocks || []).flatMap(b => b.paragraphs).flatMap(p => p.lines).map(z => z.text).join(''))); const id = doLink(junta(T)); if (id) leituras.push(id); }
      const id = doLink(junta(P.map(q => semEspaco(q.t)))); if (id) leituras.push(id); R.push({ ...nomeAcima(L, i, passo), leituras }); anda?.(.3 + .7 * ++feito / alvos.length);
    }
    return { itens: R.filter(r => r.leituras.length || r.nome), linhas: L.map(l => l.t) };
  }

  // Letras que se confundem na tela, com o quanto cada troca é provável (menor, mais provável)
  const PARES = { 1: ['Il1', '0Oo', 'aq', 'ag'], 2: ['gq9', '5Ss', '2Zz', '8B', 'vV', 'wW', 'xX', 'cC', 'uU', 'kK', 'pP', 'yY', 'jJ', '-_', '3S', '5b', '5B', '6S', 'bB', 'ce', 'iJ'], 3: ['6G', 'S6', '56', 'B6', '38', 'vy', 'VY', 'rn', 'nh', 'ij', 'tf', 'DO', 'QO', 'UV', 'EF', 'ae', 'li', 'mn', 'T7', 'RB', 'bh', '1i', 'JI'] }, TROCA = {};
  for (const [v, l] of Object.entries(PARES)) for (const g of l) for (const a of g) for (const b of g) if (a !== b) { const t = TROCA[a] ||= {}; t[b] = Math.min(t[b] ?? 9, +v); }
  function tentativas(leituras, max = 900) {
    const visto = new Map(), fila = [], poe = (t, c) => { if (!((visto.get(t) ?? 99) <= c)) { visto.set(t, c); (fila[c] ||= []).push(t); } }, saida = new Map();
    const conta = {}; for (const r of leituras) conta[r] = (conta[r] || 0) + 1; for (const [r, n] of Object.entries(conta)) poe(r, n > 1 ? 0 : 1);
    for (let c = 0; c < 9 && saida.size < max; c++) for (const t of fila[c] || []) {
      if (visto.get(t) !== c) continue; if (saida.size >= max) break;
      if (t.length === 11 && /^[\w-]+$/.test(t) && !saida.has(t)) saida.set(t, c);
      if (t.length > 11) [...t].forEach((q, i) => poe(t.slice(0, i) + t.slice(i + 1), c + (TROCA[q]?.[t[i + 1]] || TROCA[q]?.[t[i - 1]] || q === t[i + 1] ? 0 : 1))); // sinal a mais: na dúvida, o leitor escreve as duas formas, uma ao lado da outra
      if (t.length === 10) [...t].forEach((q, i) => { for (const z of '_-Il1') poe(t.slice(0, i) + z + t.slice(i), c + (z === '_' ? 1 : 2)); });
      if (t.length === 11) [...t].forEach((q, i) => { for (const [z, v] of Object.entries(TROCA[q] || {})) poe(t.slice(0, i) + z + t.slice(i + 1), c + v); });
    }
    return [...saida.keys()];
  }
  // Um print de cada vez, sem limite de quantidade: `pronto` recebe o resultado de cada um na hora, ou null se ele não abriu, e devolve false para parar.
  // Enquanto nenhum link aparece, tenta de outro jeito: primeiro pelo arquivo original, depois com o motor mais simples
  async function le(arquivos, anda, pronto) {
    const motor = carrega; let jeito = 0, achou = false, tentou = 0, simples = false, W; const troca = async s => { await fecha(); simples = s; W = await motor(s); };
    try {
      try { W = await motor(); } catch { jeito = 2; await troca(true); }
      for (let i = 0; i < arquivos.length; i++) {
        const certo = achou || tentou > 1; let r = null;
        for (const q of certo ? [jeito, jeito] : [0, 1, 2].filter(v => v >= jeito)) {
          if ((q === 2) !== simples) await troca(q === 2); let n;
          try { n = await solta(q ? arquivos[i] : await prepara(arquivos[i]), c => lePrint(c, W, v => anda?.(i, v), q > 0)); } catch { await troca(simples); continue; }
          const link = n.itens.some(x => x.leituras.length); if (!r || link || n.linhas.length > r.linhas.length) r = n;
          if (link) { achou = true; jeito = q; } if (link || certo) break;
        }
        if (!achou) tentou++; if (await pronto(i, r) === false) return;
      }
    } finally { fecha(); }
  }
export { le, tentativas };
