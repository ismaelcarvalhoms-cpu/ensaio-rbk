// O link de uma música. GET /api/m?c=CODIGO mostra o nome certo no WhatsApp e leva ao app, com o que vier depois do # (a senha de um acesso novo); com &dados=1, devolve o que o app precisa para abrir.
// POST { tamanho } libera o envio das trilhas direto do aparelho; POST { id, titulo, dados, mix } cria o link. Serve só para a entrega: tudo se apaga sozinho em 7 dias.
// A música de demonstração, escolhida no ADM, é um destes links com o prazo esticado para 30 dias.
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { podeUsar, registra, leDemo, leConfig, ligado, aberturaDe } from './_acesso.js';
import { API, chave, loja, naLoja, pede } from './_blob.js';
const DIAS = 7, MAIOR = 90e6, CABE = 950e6; // o plano grátis dá 1 GB; passar dele trava o envio por um mês
const responde = (x, status = 200) => Response.json(x, { status, headers: { 'cache-control': 'no-store' } });
const html = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const ID = /^[0-9a-f-]{36}$/, CODIGO = /^[\w-]{12}$/;

// O cache é de uma hora: o padrão, de um mês, guardaria cópias depois de o arquivo ser apagado
// Uma autorização de 15 minutos que só serve para gravar este arquivo, deste tamanho para baixo
function autoriza(pathname, maximo) {
  const dados = Buffer.from(JSON.stringify({ pathname, maximumSizeInBytes: maximo, allowedContentTypes: ['application/zip'], addRandomSuffix: false, cacheControlMaxAge: 3600, ttlDays: DIAS, validUntil: Date.now() + 15 * 60000 })).toString('base64');
  return `vercel_blob_client_${loja()}_${Buffer.from(`${createHmac('sha256', chave()).update(dados).digest('hex')}.${dados}`).toString('base64')}`;
}

export async function POST(pedido) {
  if (!loja()) return responde({ erro: 'desligado' }, 503);
  const origem = pedido.headers.get('origin'); if (origem && new URL(origem).host !== pedido.headers.get('host')) return responde({ erro: 'origem' }, 403);
  let x; try { const t = await pedido.text(); if (t.length > 2e6) return responde({ erro: 'grande' }, 413); x = JSON.parse(t); } catch { return responde({ erro: 'pedido' }, 400); }
  let quemE; try { quemE = await podeUsar(pedido); } catch (e) { console.error(e); return responde({ erro: 'loja' }, 502); } if (!quemE.livre && !quemE.p) return responde({ erro: 'senha' }, 401); // com senha ligada, só envia quem entrou
  try {
    if (x?.tamanho) {
      if (!(x.tamanho > 0 && x.tamanho <= MAIOR)) return responde({ erro: 'grande' }, 413);
      const { blobs } = await pede('?limit=1000'); if (blobs.reduce((s, b) => s + b.size, 0) + x.tamanho > CABE) return responde({ erro: 'cheio' }, 507);
      const id = randomUUID(), pathname = `${x.sala === true ? 's' : 'm'}/${id}.zip`; // s: música de uma sala, que já chega trancada
      return responde({ id, para: `${API}/?${new URLSearchParams({ pathname })}`, cabecalhos: { authorization: `Bearer ${autoriza(pathname, Math.ceil(x.tamanho))}`, 'x-api-version': '13', 'x-vercel-blob-access': 'public', 'x-content-type': 'application/zip' } });
    }
    if (!ID.test(x?.id) || typeof x.titulo !== 'string' || !x.dados || typeof x.dados !== 'object') return responde({ erro: 'pedido' }, 400);
    const codigo = randomBytes(9).toString('base64url'), corpo = JSON.stringify({ id: x.id, titulo: x.titulo.slice(0, 260), dados: x.dados, mix: x.mix, fim: String(x.fim || '').slice(0, 80), subiu: +x.subiu || Date.now() });
    await pede(`/?${new URLSearchParams({ pathname: `e/${codigo}.json` })}`, { method: 'PUT', body: corpo, headers: { 'x-vercel-blob-access': 'public', 'x-content-type': 'application/json', 'x-add-random-suffix': '0', 'x-ttl-days': String(DIAS), 'x-cache-control-max-age': '3600' } });
    await registra(pedido, quemE.p, 'enviou', x.titulo); return responde({ codigo });
  } catch (e) { console.error(e); return responde({ erro: 'loja' }, 502); }
}

// O WhatsApp desiste do card se a página demorar: o nome da música espera no máximo 2,5 segundos, e a cópia pronta da Vercel responde na hora enquanto outra é feita
// A página do link fica só na cor da abertura, sem piscar nada antes do app; o botão aparece se o app demorar 5 segundos
export async function GET(pedido) {
  const u = new URL(pedido.url, 'https://ensaio-rbk.vercel.app'), c = u.searchParams.get('c') || ''; let m = null, falhou = false, quemE = null, abertura = null;
  const escolha = !u.searchParams.has('dados') && ligado() ? Promise.race([leConfig(), new Promise(ok => setTimeout(ok, 1500))]).catch(e => { console.error(e); }) : null; // o card do WhatsApp não pode esperar muito
  if (u.searchParams.has('dados')) { try { quemE = await podeUsar(pedido); } catch (e) { console.error(e); } if (quemE && !quemE.linkLivre && !quemE.p) return responde({ erro: 'senha' }, 401); }
  if (CODIGO.test(c) && loja()) try { const r = await fetch(naLoja(`e/${c}.json`), u.searchParams.has('dados') ? {} : { signal: AbortSignal.timeout(2500) }); if (r.ok) m = await r.json(); else falhou = r.status >= 500; } catch (e) { console.error(e); falhou = true; }
  let demo = null; if (m && u.searchParams.has('dados')) { try { demo = await leDemo(); } catch (e) { console.error(e); } if (demo?.codigo !== c) demo = null; await registra(pedido, quemE?.p, demo ? 'demo' : 'link', m.titulo); }
  if (u.searchParams.has('dados')) return m ? responde({ ...m, ...demo && { ate: demo.ate }, zip: naLoja(`m/${m.id}.zip`) }) : responde({ erro: falhou ? 'loja' : 'venceu' }, falhou ? 502 : 404);
  const c0 = await escolha; if (c0) abertura = JSON.stringify(aberturaDe(c0));
  const site = `https://${pedido.headers.get('host') || u.host}`, titulo = html(m?.titulo || 'Ensaio RBK'), diz = m ? 'Toque para abrir no Ensaio RBK e ouvir cada trilha separada.' : 'Cada instrumento separado, para estudar.', vai = `/?m=${encodeURIComponent(c)}`;
  return new Response(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${titulo}</title><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="${diz}"><meta property="og:type" content="website"><meta property="og:site_name" content="Ensaio RBK"><meta property="og:title" content="${titulo}"><meta property="og:description" content="${diz}"><meta property="og:url" content="${site}/api/m?c=${encodeURIComponent(c)}"><meta property="og:locale" content="pt_BR"><meta property="og:image" content="${site}/marca/capa-pistas.jpg"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image"><noscript><meta http-equiv="refresh" content="0;url=${vai}"></noscript><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#1d45f5}a{color:#fff;font:600 18px system-ui,sans-serif;visibility:hidden;animation:demorou 0s 5s forwards}@keyframes demorou{to{visibility:visible}}</style><noscript><style>a{visibility:visible}</style></noscript></head><body><a href="${vai}">Abrir no Ensaio RBK</a><script>try{if(localStorage.getItem('ensaio-claro-escuro')==='escuro')document.body.style.background='#000'}catch(e){}${abertura ? `try{localStorage.setItem('ensaio-abertura','${abertura}')}catch(e){}` : ''}location.replace(${JSON.stringify(vai)}+location.hash)</script></body></html>`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': m ? 'public, max-age=300, s-maxage=300, stale-while-revalidate=86400' : 'no-store' } });
}
