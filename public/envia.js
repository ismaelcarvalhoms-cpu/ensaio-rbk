// O link de uma música: sobe as trilhas uma vez, cria o link e, em quem recebe, baixa de volta.
const DIZ = { senha: 'Entre com a sua senha para usar o link.', desligado: 'O link ainda não está ligado neste app.', cheio: 'O espaço dos links está cheio. Ele se esvazia sozinho, porque cada link vale 7 dias.', grande: 'Esta música é grande demais para o link.', venceu: 'Este link venceu ou não existe mais. Peça para a pessoa enviar de novo.' };
export class SemLink extends Error {}
export const noPc = (ua = navigator.userAgent) => !/Android|iPhone|iPad|iPod/.test(ua) && (/Windows/.test(ua) || !!globalThis.matchMedia?.('(pointer:fine)').matches);
/* O endereço que abre o WhatsApp com a mensagem escrita. No computador ela vai sem símbolos: na passagem para o WhatsApp do Windows, cada emoji vira um losango com interrogação */
export const semSimbolos = t => t.replace(/(?:\p{Emoji_Presentation}|[\u{10000}-\u{10FFFF}])[\uFE0F\u200D]* ?/gu, '');
export const paraZap = (t, pc = noPc()) => `https://wa.me/?text=${encodeURIComponent(pc ? semSimbolos(t) : t)}`;
async function pede(x, signal) {
  let r; try { r = await fetch('/api/m', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(x), signal }); } catch (e) { if (e.name === 'AbortError') throw e; throw new SemLink('Sem internet para criar o link.'); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new SemLink(DIZ[r.status === 413 ? 'grande' : j.erro] || (r.status === 404 ? DIZ.desligado : 'Não consegui criar o link agora.')); return j;
}
// Abre a autorização e já devolve o código das trilhas, para o link ser criado enquanto elas sobem
export const autoriza = (tamanho, signal, sala = false) => pede({ tamanho, ...sala && { sala } }, signal);
/* Sobe as trilhas. Internet ruim cai no meio: tenta três vezes antes de desistir. O fetch não conta o andamento do envio, por isso o XMLHttpRequest */
export async function sobe(arquivo, { para, cabecalhos }, anda, signal) {
  const uma = () => new Promise((ok, nao) => {
    if (signal.aborted) return nao(new DOMException('', 'AbortError')); const q = new XMLHttpRequest(), corta = () => q.abort(); q.open('PUT', para); for (const k in cabecalhos) q.setRequestHeader(k, cabecalhos[k]);
    q.upload.onprogress = e => anda(e.loaded / e.total); q.onloadend = () => signal.removeEventListener('abort', corta); q.onabort = () => nao(new DOMException('', 'AbortError')); q.onerror = () => nao(new SemLink('A internet caiu no meio do envio.'));
    q.onload = () => { if (q.status < 300 || /already exists/i.test(q.responseText)) return ok(); console.warn(q.status, q.responseText); nao(Object.assign(new SemLink('Não consegui enviar as trilhas.'), { fim: q.status < 500 })); }; // já existe: a vez anterior chegou, só a resposta se perdeu
    signal.addEventListener('abort', corta); q.send(arquivo);
  });
  for (let vez = 1; ; vez++) try { return await uma(); } catch (e) { if (!(e instanceof SemLink) || e.fim || vez === 3) throw e; console.warn(e); await new Promise(ok => setTimeout(ok, 1500 * vez)); }
}
export const criaLink = async (x, signal) => `${location.origin}/api/m?c=${(await pede(x, signal)).codigo}`;

// Abre o link e a imagem dele uma vez, para os dois já estarem prontos na Vercel quando o WhatsApp for montar o card. Se falhar ou demorar, o envio segue
export const aquece = link => Promise.race([Promise.allSettled([link, '/marca/capa-pistas.jpg'].map(u => fetch(u, { cache: 'reload' }).then(r => r.arrayBuffer()))), new Promise(ok => setTimeout(ok, 5000))]);

export async function leLink(codigo) {
  let r; try { r = await fetch(`/api/m?dados=1&c=${encodeURIComponent(codigo)}`); } catch { throw new SemLink('Sem internet para abrir o link. Toque nele de novo.'); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new SemLink(DIZ[j.erro] || 'Não consegui abrir o link agora. Toque nele de novo.'); return j;
}
/* Baixa o pacote e entrega cada arquivo de dentro dele assim que chega: [nome, bytes, quanto já veio]. É o zip sem compressão do zip.js.
   fonte: o endereço, ou { corrente, tamanho } quando o pacote vem do aparelho ou do Drive */
export async function* noCaminho(fonte, parou) {
  const r = fonte.corrente ? new Response(fonte.corrente) : await fetch(fonte); if (r.status === 404 || r.status === 403) throw new SemLink(DIZ.venceu); if (!r.ok) throw new Error(`download ${r.status}`);
  const total = fonte.tamanho || +r.headers.get('content-length') || 0, l = r.body.getReader(); let resto = [], tem = 0, veio = 0;
  const junta = n => { const x = new Uint8Array(n); let k = 0; while (k < n) { const p = resto[0], q = Math.min(p.length, n - k); x.set(p.subarray(0, q), k); k += q; if (q === p.length) resto.shift(); else resto[0] = p.subarray(q); } tem -= n; return x; };
  const espera = async n => { while (tem < n) { if (parou()) return false; const { done, value } = await l.read(); if (done) throw new Error('download incompleto'); resto.push(value); tem += value.length; veio += value.length; } return !parou(); };
  try {
    for (;;) {
      if (!await espera(4)) return; const s = junta(4); if (s[0] !== 0x50 || s[1] !== 0x4b) throw new Error('download estragado'); if (s[2] !== 3) return; // acabaram os arquivos: começa o índice
      if (!await espera(26)) return; const v = new DataView(junta(26).buffer), tam = v.getUint32(14, true), n = v.getUint16(22, true) + v.getUint16(24, true); if (!await espera(n + tam)) return;
      const nome = new TextDecoder().decode(junta(n)); yield [nome, junta(tam), total ? veio / total : null];
    }
  } finally { l.cancel().catch(() => {}); }
}
// De quantas amostras este navegador atrasou o MP3. Na dúvida fica o atraso do pedaço anterior, que costuma ser o mesmo
export function achaDesvio(marca, [esq, dir], antes) {
  if (!marca) return antes ?? 0; const { em, som } = marca, nota = l => { let c = 0, q = 1e-9; for (let i = 0; i < som.length; i++) { const v = (esq[em + l + i] || 0) + (dir[em + l + i] || 0); c += v * som[i]; q += v * v; } return c / Math.sqrt(q); };
  let melhor = antes ?? 0, m = nota(melhor) * (antes == null ? 1 : 1.005); for (let l = -1300; l <= 2600; l++) { const c = nota(l); if (c > m) { m = c; melhor = l; } } return melhor;
}
