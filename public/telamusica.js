/* A tela da música aberta: a barra do tempo com as partes da música, a pista dos acordes e as folhas dos três pontinhos. O som e os dados ficam no app.js; aqui é só o que se vê e se toca.
   As folhas pegam emprestados os controles da própria linha (ganho, lado, destaque, baixar) e devolvem ao fechar: é sempre o mesmo botão, com o mesmo estado */
import { icone } from './pista.js';
const cria = (tag, texto, classe) => Object.assign(document.createElement(tag), texto ? { textContent: texto } : {}, classe ? { className: classe } : {});
const NOMES = { intro: 'Intro', verso: 'Verso', pre: 'Pré-refrão', refrao: 'Refrão', ponte: 'Ponte', solo: 'Solo', instrumental: 'Instrumental', final: 'Final' }, CURTOS = { finaliza: 'Fim', intro: 'Int', verso: 'Ver', pre: 'Pré', refrao: 'Ref', ponte: 'Pon', solo: 'Solo', instrumental: 'Inst', final: 'Fim' };
/* Os trechos da barra: [começo, fim, nome, código], do começo ao fim da música, sem buraco. partes: [[hora, código], ...] */
export function trechos(partes, ini, fim, nome = k => NOMES[k] || k) {
  const l = partes.filter((p, i) => p[0] < fim && (partes[i + 1]?.[0] ?? fim) > ini); if (!l.length) return [[ini, fim, '', '']];
  const t = l.map(([h, k], i) => [Math.max(ini, h), Math.min(fim, l[i + 1]?.[0] ?? fim), nome(k), k]); if (t[0][0] - ini < 1) t[0][0] = ini; else t.unshift([ini, t[0][0], '', '']); return t;
}
export const cabe = (px, nome, codigo) => { const largo = t => t.length * 6.4 + 8, breve = CURTOS[codigo] || nome.slice(0, 4); return px >= largo(nome) ? nome : px >= largo(breve) ? breve : ''; };
/* A largura de cada acorde na pista segue a duração dele, sem ficar estreito demais para ler nem empurrar o próximo para fora */
export const larguraDoAcorde = (seg, largo) => Math.round(Math.max(largo ? 74 : 56, Math.min(largo ? 220 : 150, seg * (largo ? 46 : 34))));

export function telaMusica({ $, vaiPara, mostraHora, arrasta, comeca, acaba, agora, partes, nomeParte, vazia, fechou, linha, geral, nomeDe, acoes }) {
  /* ---------- a barra do tempo ---------- */
  const barra = $('#partes'), fundo = cria('div'), cheio = cria('div', '', 'cheio'), volta = cria('i', '', 'voltaLaco'), agulha = cria('i', '', 'agulha'); let T = [], era = '', aqui = -1; barra.append(fundo, cheio, volta, agulha); volta.hidden = true;
  function pintaPartes(sempre) {
    if (vazia()) return; const ini = comeca(), fim = acaba(), px = barra.clientWidth, l = trechos(partes(), ini, fim, k => NOMES[k] || nomeParte(k)), chave = JSON.stringify([l, px]); if (chave === era && !sempre) return; era = chave; T = l; aqui = -1;
    for (const c of [fundo, cheio]) c.replaceChildren(...l.map(([a, z, nome, k]) => { const s = cria('span', cabe((z - a) / (fim - ini) * px - 3, nome, k)); s.style.left = `${(a - ini) / (fim - ini) * 100}%`; s.style.width = `calc(${(z - a) / (fim - ini) * 100}% - 3px)`; return s; })); fundo.setAttribute('aria-hidden', 'true'); cheio.setAttribute('aria-hidden', 'true'); anda(agora());
  }
  function anda(t) { let k = T.length - 1; while (k > 0 && T[k][0] > t + .02) k--; if (k === aqui) return; aqui = k; for (const c of [fundo, cheio]) [...c.children].forEach((s, i) => s.classList.toggle('aqui', i === k && T.length > 1)); }
  function poeLaco(l) { volta.hidden = !l; if (!l) return; const ini = comeca(), d = acaba() - ini, p = t => Math.max(0, Math.min(100, (t - ini) / d * 100)); volta.style.left = `${p(l[0])}%`; volta.style.width = `${Math.max(.6, p(l[1] ?? l[0]) - p(l[0]))}%`; }
  // Um toque em uma parte vai para o começo dela; arrastar leva a agulha para qualquer ponto
  barra.onpointerdown = e => {
    if (e.button || !e.isPrimary || vazia()) return; const x0 = e.clientX, q = barra.getBoundingClientRect(), em = x => Math.max(comeca(), Math.min(acaba() - .05, comeca() + (x - q.left) / q.width * (acaba() - comeca()))); let t = null; barra.setPointerCapture(e.pointerId);
    barra.onpointermove = m => { if (t === null && Math.abs(m.clientX - x0) < 6) return; arrasta(true); t = em(m.clientX); mostraHora(t); anda(t); };
    const fim = m => { barra.onpointermove = barra.onpointerup = barra.onpointercancel = null; arrasta(false); if (m.type === 'pointercancel') { if (t !== null) mostraHora(agora()); return; } if (t !== null) return vaiPara(t); const p = em(x0), k = T.findLastIndex(x => x[0] <= p); vaiPara(T.length > 1 && T[k]?.[2] ? T[k][0] : p); };
    barra.onpointerup = barra.onpointercancel = fim;
  };
  new ResizeObserver(() => pintaPartes()).observe(barra);

  /* ---------- o painel de tocar no celular: menor na letra e com o aparelho deitado, e um toque abre o resto ---------- */
  const celular = matchMedia('(max-width:959px)'), deitado = matchMedia('(max-width:959px) and (max-height:500px)'), ouve = $('#ouve'), mais = $('#maisPainel'); let aberto = false;
  function painel() {
    const curto = celular.matches && (ouve.classList.contains('vendo') || deitado.matches), mini = curto && (!aberto || ouve.classList.contains('editando')); ouve.classList.toggle('painelCurto', mini); mais.hidden = !curto || ouve.classList.contains('editando');
    mais.setAttribute('aria-expanded', !mini); const diz = mini ? 'Mostrar tom, velocidade e metrônomo' : 'Mostrar menos controles'; mais.title = diz; mais.setAttribute('aria-label', diz);
  }
  mais.onclick = () => { aberto = !aberto; painel(); }; celular.onchange = deitado.onchange = painel;

  /* ---------- as folhas ---------- */
  let emprestado = [], daLinha = null;
  const devolve = () => { for (const [e, lugar, li] of emprestado) { e.classList.remove('abre'); if (li.isConnected && lugar.parentNode) lugar.replaceWith(e); else e.remove(); } emprestado = []; };
  const pega = (li, qual, para) => { const e = li?.querySelector(`:scope>${qual}`); if (!e) return false; const lugar = document.createComment(''); e.replaceWith(lugar); emprestado.push([e, lugar, li]); para.append(e); return true; };
  function abre(f) { if (!f.open) f.showModal(); }
  for (const f of ouve.querySelectorAll('dialog')) { f.addEventListener('click', e => { if (e.target === f) { const q = f.getBoundingClientRect(); if (e.clientY < q.top || e.clientY > q.bottom || e.clientX < q.left || e.clientX > q.right) f.close(); } }); f.addEventListener('close', () => { devolve(); daLinha = null; fechou(f.id); }); f.querySelector('.fecha').onclick = () => f.close(); }
  const item = (titulo, sub) => { const d = cria('div', '', 'fItem'), t = cria('span', titulo); if (sub) t.append(cria('small', sub)); d.append(t); return d; };
  function enche(id) {
    const f = $('#folhaTrilha'), li = linha(id), corpo = f.querySelector('.corpo'); if (!li) return f.close(); devolve(); daLinha = id; f.dataset.id = id; f.querySelector('h2').textContent = nomeDe(id); f.querySelector('.ladrilho').innerHTML = icone(DESENHO[id] || 'voz'); corpo.replaceChildren();
    for (const [qual, titulo, sub] of [['.ganho', 'Ganho', 'Para uma gravação baixa ou alta'], ['.lado', 'Lado do fone', 'Só no L, só no R ou nos dois'], ['.realca:not(.tesoura)', 'Destacar', 'Abaixa as outras pela metade'], ['.baixa', 'Baixar esta trilha', '']]) { const d = item(titulo, sub); if (pega(li, qual, d)) corpo.append(d); }
  }
  const trilha = id => { enche(id); abre($('#folhaTrilha')); };
  $('#maisMusica').onclick = () => {
    const f = $('#folhaMusica'), corpo = f.querySelector('.corpo'), li = geral(), volume = item('Volume geral', 'Só neste aparelho'), ganho = item('Ganho da música'), saida = item('Saída de som', 'Guias em um lado, música no outro'); corpo.replaceChildren(); devolve();
    volume.classList.add('comVolume'); volume.dataset.id = 'geral'; if (li && !li.classList.contains('aberta')) { pega(li, '.som', volume); pega(li, '.volume', volume); pega(li, '.lado', saida); corpo.append(volume); if (!li.closest('.separando') && pega(li, '.ganho', ganho)) corpo.append(ganho); corpo.append(saida); }
    for (const [nome, desenho, faz, sub] of acoes()) { const b = cria('button', '', 'fItem'); b.type = 'button'; const t = cria('span', nome); if (sub) t.append(cria('small', sub)); b.innerHTML = desenho; b.append(t); b.onclick = () => { f.close(); faz(); }; corpo.append(b); } abre(f);
  };
  $('#mix').onclick = () => abre($('#folhaMix'));
  return { pintaPartes, anda, poeLaco, painel, trilha, refaz() { if (daLinha) enche(daLinha); }, fecha() { for (const f of ouve.querySelectorAll('dialog[open]')) f.close(); } };
}
export const DESENHO = { voz: 'voz', bateria: 'bateria', baixo: 'baixo', guitarra: 'guitarra', piano: 'piano', outros: 'outros', metro: 'metro', guia: 'fala' };
