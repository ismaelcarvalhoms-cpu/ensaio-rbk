// As músicas da pessoa no Google Drive dela, iguais em todos os aparelhos em que ela entra. O som vai uma vez; depois, só os ajustes, que são pequenos.
// Na pasta "Ensaio RBK" do Drive, cada música tem um pacote de som (o do cofre.js), um por trilha autoral e um .json com os ajustes. O app só alcança os arquivos que ele criou.
// Cada aparelho lembra, no IndexedDB, a última versão que viu de cada música (a ficha): é por ela que se sabe quem mudou o quê (junta.js).
import { nomeDoArquivo, paraArquivo } from './nome.js';
import { campos, igual, junta, juntaRepertorios, poe } from './junta.js';
const API = 'https://www.googleapis.com/drive/v3/files', SOBE = 'https://www.googleapis.com/upload/drive/v3/files', PARTE = 4 * 1024 * 1024, QUER = 'id,name,size,md5Checksum,modifiedTime,appProperties';
const dorme = ms => new Promise(ok => setTimeout(ok, ms)), falha = (codigo, m = codigo) => Object.assign(new Error(m), { codigo });
const plano = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

/* O que este aparelho lembra */
const banco = () => new Promise((ok, nao) => { const r = indexedDB.open('ensaio-drive', 1); r.onupgradeneeded = () => r.result.createObjectStore('fichas'); r.onsuccess = () => ok(r.result); r.onerror = () => nao(r.error); });
let abertoDb = null; async function db(modo, faz) { const b = await (abertoDb ??= banco()); return new Promise((ok, nao) => { const t = b.transaction('fichas', modo), r = faz(t.objectStore('fichas')); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => nao(t.error); }); }
const lembra = (k, v) => db('readwrite', s => v === null ? s.delete(k) : s.put(v, k));
async function lembradas() { const b = await (abertoDb ??= banco()); return new Promise((ok, nao) => { const t = b.transaction('fichas'), s = t.objectStore('fichas'), k = s.getAllKeys(), v = s.getAll(); t.oncomplete = () => ok(new Map(k.result.map((x, i) => [x, v.result[i]]))); t.onerror = () => nao(t.error); }); }

/* A conversa com o Google. A chave vale 1 hora e fica só na memória */
let chave = null;
export async function servidor(acao) {
  let r; try { r = await fetch('/api/drive', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ acao }), signal: AbortSignal.timeout(20000) }); } catch { throw falha('rede'); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw falha(j.erro || (r.status === 404 ? 'desligado' : 'rede')); return j;
}
const temChave = async nova => { if (nova || !chave || chave.ate < Date.now()) chave = await servidor('chave'); return chave.chave; };
async function google(url, opcoes = {}) {
  for (let vez = 0, nova = false; ; vez++) {
    let r; const k = await temChave(nova); nova = false; try { r = await fetch(url, { ...opcoes, headers: { ...opcoes.headers, authorization: `Bearer ${k}` } }); } catch (e) { if (e.name === 'AbortError') throw e; if (vez > 2) throw falha('rede'); await dorme(800 * 2 ** vez); continue; }
    if (r.ok) return r; const t = r.status === 416 ? '' : await r.text().catch(() => ''); if (r.status === 404) throw falha('sumiu'); if (/storageQuotaExceeded/.test(t)) throw falha('cheio');
    if (r.status === 401 && vez < 2) { nova = true; continue; } if (vez > 3 || !(r.status === 429 || r.status >= 500 || /rateLimitExceeded/i.test(t))) throw falha('google', `Drive ${r.status}: ${t.slice(0, 200)}`); await dorme(1000 * 2 ** vez + Math.random() * 500);
  }
}
const leJson = async id => (await google(`${API}/${id}?alt=media`)).json();
async function lista() { // tudo o que o app tem no Drive
  const l = []; let pageToken = ''; do { const r = await (await google(`${API}?${new URLSearchParams({ q: "appProperties has { key='ensaio' and value='1' } and trashed=false", fields: `nextPageToken,files(${QUER})`, pageSize: 1000, ...pageToken && { pageToken } })}`)).json(); l.push(...r.files); pageToken = r.nextPageToken; } while (pageToken); return l;
}
const existe = async id => { try { return !(await (await google(`${API}/${id}?fields=trashed`)).json()).trashed; } catch (e) { if (e.codigo === 'sumiu') return false; throw e; } };
const joga = async id => { try { await google(`${API}/${id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: '{"trashed":true}' }); } catch (e) { if (e.codigo !== 'sumiu') throw e; } }; // vai para a lixeira do Drive, que guarda 30 dias
async function gravaJson(id, meta, dados) {
  const lim = `ensaio${crypto.randomUUID()}`, corpo = [`--${lim}\r\ncontent-type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}`, `--${lim}\r\ncontent-type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(dados)}`, `--${lim}--`].join('\r\n');
  return (await google(`${SOBE}${id ? `/${id}` : ''}?uploadType=multipart&fields=${QUER}`, { method: id ? 'PATCH' : 'POST', headers: { 'content-type': `multipart/related; boundary=${lim}` }, body: corpo })).json();
}
/* Baixa um arquivo. Se a internet cair no meio, continua de onde parou */
async function baixa(id, tamanho, sinal, em = 0) {
  let l = null, quedas = 0; const abre = async () => { const r = await google(`${API}/${id}?alt=media`, { signal: sinal, ...em && { headers: { range: `bytes=${em}-` } } }); if (em && r.status !== 206) throw falha('google', 'O Drive não continuou o download'); l = r.body.getReader(); }; await abre();
  return { tamanho, corrente: new ReadableStream({
    async pull(c) { for (;;) try { if (!l) await abre(); const { done, value } = await l.read(); if (!done) { em += value.length; quedas = 0; return c.enqueue(value); } if (em < tamanho) throw new TypeError('caiu'); return c.close(); } catch (e) { l = null; if (sinal?.aborted || e.codigo || ++quedas > 5) return c.error(e.codigo || sinal?.aborted ? e : falha('rede')); await dorme(1000 * quedas); } },
    cancel: r => l?.cancel(r) }) };
}
/* Sobe um arquivo em partes. guarda(endereço do envio): para continuar depois, mesmo que a página feche */
async function sobe(arquivo, meta, { envio, guarda, anda, sinal }) {
  const put = (url, faixa, corpo, em) => new Promise((ok, nao) => { const q = new XMLHttpRequest(), corta = () => q.abort(); q.open('PUT', url); q.setRequestHeader('content-range', faixa); q.upload.onprogress = e => anda?.((em + e.loaded) / arquivo.size); q.onload = () => ok(q); q.onerror = () => nao(falha('rede')); q.onabort = () => nao(sinal.reason); q.onloadend = () => sinal?.removeEventListener('abort', corta); sinal?.addEventListener('abort', corta); q.send(corpo); });
  const parado = q => { const m = /bytes=0-(\d+)/.exec(q.getResponseHeader('range') || ''); return m ? +m[1] + 1 : 0; }, tipo = 'application/zip'; let em = 0, url = envio?.bytes === arquivo.size ? envio.url : '', quedas = 0, confere = !!url;
  for (;;) try {
    sinal?.throwIfAborted();
    if (!url) { const r = await google(`${SOBE}?uploadType=resumable&fields=${QUER}`, { method: 'POST', headers: { 'content-type': 'application/json; charset=UTF-8', 'x-upload-content-type': tipo, 'x-upload-content-length': arquivo.size }, body: JSON.stringify(meta) }); url = r.headers.get('location'); if (!url) throw falha('google', 'O Drive não abriu o envio'); em = 0; await guarda({ url, bytes: arquivo.size }); }
    const ate = Math.min(arquivo.size, em + PARTE), q = confere ? await put(url, `bytes */${arquivo.size}`, null, em) : await put(url, `bytes ${em}-${ate - 1}/${arquivo.size}`, arquivo.slice(em, ate), em);
    if (q.status === 200 || q.status === 201) { await guarda(null); return JSON.parse(q.responseText); } if (q.status === 308) { em = parado(q); confere = false; quedas = 0; anda?.(em / arquivo.size); continue; }
    if (/storageQuotaExceeded/.test(q.responseText)) throw falha('cheio'); if (q.status === 404 || q.status === 410 || q.status === 400) { url = ''; confere = false; if (++quedas > 3) throw falha('google', `Drive ${q.status}`); continue; } throw falha('rede'); // o envio guardado venceu: começa outro
  } catch (e) { if (e.codigo !== 'rede' || ++quedas > 5) throw e; confere = !!url; await dorme(1000 * 2 ** Math.min(quedas, 4)); }
}

/* A sincronia. app: { musicas, busca, anota(música), tira(id), serve(música), comPacote(id, nome, faz(arquivo)), mexida(id), mudou(id, foi aberta agora), pinta(), geral(), poeGeral(x), conferiu() a cada volta que deu certo, aparelho } */
export function nuvem(app) {
  const eu = { estado: 'vendo', diz: '', quando: 0, conta: '', subindo: null }; // estado: vendo, desligado (falta o Google no servidor), solto (falta a pessoa ligar), ligado, semrede
  let fichas = new Map(), pasta = '', andando = null, denovo = false, espera = 0, corta = null, erros = 0;
  const pinta = x => { Object.assign(eu, x); app.pinta(); }, props = x => ({ appProperties: { ensaio: '1', ...x } });
  const grava = async (id, f) => { if (f) fichas.set(id, f); else fichas.delete(id); await lembra(id, f); };
  const nomeDe = m => nomeDoArquivo(m, 'Ensaio RBK');
  const pacote = (id, nome) => fichas.get(id)?.faixas?.[nome];

  // A pasta e a conta. Trocou de conta Google: as fichas da outra não servem
  async function prepara(arquivos) {
    const [{ user }, antes] = await Promise.all([google('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress,permissionId)').then(r => r.json()), db('readonly', s => s.get('/conta'))]); eu.conta = user.emailAddress || '';
    if (antes && antes !== user.permissionId) { for (const [id, f] of fichas) { const m = app.busca(id); if (m && app.longe(id)) await app.tira(id); if (id !== '/conta') await lembra(id, null); } fichas = new Map(); } await lembra('/conta', user.permissionId);
    pasta = arquivos.find(a => a.appProperties.tipo === 'pasta')?.id || (await (await google(`${API}?fields=id`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Ensaio RBK', mimeType: 'application/vnd.google-apps.folder', description: 'As músicas do app Ensaio RBK. Não mude nem apague os arquivos por aqui: use o app.', ...props({ tipo: 'pasta' }) }) })).json()).id;
  }
  const enviaAjustes = async (m, f) => {
    const dados = campos(m), a = await gravaJson(f.aj?.id, { name: `${paraArquivo(nomeDe(m))}.json`, ...f.aj ? {} : { parents: [pasta], ...props({ tipo: 'ajustes', m: f.chave }) } }, { app: 'ensaio-rbk', versao: 1, musica: dados, mexida: Math.max(app.mexida(m.id) || 0, f.mexida || 0) || Date.now(), aparelho: app.aparelho });
    await grava(m.id, { ...f, aj: { id: a.id, md5: a.md5Checksum }, base: dados });
  };
  // Sobe o som que falta no Drive e tira o das trilhas autorais que a pessoa apagou
  async function enviaSom(m) {
    const nomes = ['som', ...Object.keys(m.minhas || {})]; for (const nome of nomes) {
      let f = fichas.get(m.id); if (f.faixas[nome]) continue; pinta({ subindo: { id: m.id, feito: null } });
      await app.comPacote(m.id, nome, async arquivo => {
        const a = await sobe(arquivo, { name: `${paraArquivo(nomeDe(m))}${nome === 'som' ? '' : ` (${m.minhas[nome].nome.replace(/[\\/]/g, ' ')})`}.zip`, parents: [pasta], ...props({ tipo: 'som', m: f.chave, f: nome }) }, { envio: f.envios?.[nome], sinal: corta.signal, anda: v => pinta({ subindo: { id: m.id, feito: v } }),
          guarda: async e => { f = fichas.get(m.id); await grava(m.id, { ...f, envios: { ...f.envios, [nome]: e || undefined } }); } });
        f = fichas.get(m.id); await grava(m.id, { ...f, faixas: { ...f.faixas, [nome]: { id: a.id, bytes: +a.size } } });
      }, corta.signal);
    }
    const f = fichas.get(m.id); for (const nome of Object.keys(f.faixas)) if (!nomes.includes(nome)) { await joga(f.faixas[nome].id); const { [nome]: _, ...faixas } = fichas.get(m.id).faixas; await grava(m.id, { ...fichas.get(m.id), faixas }); }
  }

  /* Uma volta: vê o que mudou no Drive e aqui. Devolve true se ainda há música para subir */
  async function volta() {
    fichas = await lembradas(); fichas.delete('/conta'); const arquivos = await lista(); if (!pasta || !arquivos.some(a => a.id === pasta)) await prepara(arquivos);
    const la = new Map(), novo = (a, b) => !b || a.modifiedTime > b.modifiedTime; let geral = null;
    for (const a of arquivos) { const { tipo, m, f } = a.appProperties; if (tipo === 'geral') { if (novo(a, geral)) geral = a; continue; } if (!m) continue; const x = la.get(m) || { faixas: {} }; la.set(m, x); if (tipo === 'ajustes') { if (novo(a, x.aj)) x.aj = a; } else if (tipo === 'som' && f && novo(a, x.velhas?.[f])) { (x.velhas ??= {})[f] = a; x.faixas[f] = { id: a.id, bytes: +a.size }; } }
    // Apagadas neste aparelho
    for (const [id, f] of fichas) if (f.apagar) { const x = la.get(f.chave); for (const a of arquivos) if (a.appProperties.m === f.chave) await joga(a.id); la.delete(f.chave); await grava(id, null); if (x) continue; }
    // As que já estão nos dois lados
    const vistas = new Set(); for (const [id, f] of fichas) {
      if (id[0] === '/') continue; const m = app.busca(id); if (!m) { await grava(id, null); continue; } vistas.add(f.chave); const x = la.get(f.chave); if (f.fora) continue;
      if (!x?.aj) { if (!f.aj || await existe(f.aj.id)) continue; if (app.longe(id)) { await app.tira(id); await grava(id, null); } else await grava(id, { chave: f.chave, fora: true, faixas: {} }); continue; } // apagada em outro aparelho: o som que está aqui não se perde
      for (const n in f.faixas) if (!x.faixas[n] && await existe(f.faixas[n].id)) x.faixas[n] = f.faixas[n]; // a lista do Drive às vezes demora a mostrar o que acabou de subir
      if (!igual(f.faixas, x.faixas)) await grava(id, { ...f, faixas: x.faixas }); if (x.aj.md5Checksum !== f.aj?.md5 || x.aj.id !== f.aj?.id) await recebe(m, x);
    }
    // As que só estão no Drive
    for (const [chave, x] of la) { if (vistas.has(chave) || !x.aj || !x.faixas.som) continue; const j = await leJson(x.aj.id); if (j.versao > 1 || !j.musica?.dura) continue; const d = j.musica;
      const gemea = app.musicas().find(m => app.serve(m) && !fichas.has(m.id) && plano(m.nome) === plano(d.nome) && plano(m.artista) === plano(d.artista) && Math.abs(m.dura - d.dura) < .12);
      if (gemea) { await grava(gemea.id, { chave, faixas: x.faixas }); await recebe(gemea, x, j); continue; }
      const id = app.busca(chave) ? crypto.randomUUID() : chave; if (!app.chegou({ ...app.confia(campos(d)), id, pronta: true }, x.faixas)) throw falha('lotado'); await grava(id, { chave, mexida: j.mexida, aj: { id: x.aj.id, md5: x.aj.md5Checksum }, base: campos(app.busca(id)), faixas: x.faixas }); app.pinta(); }
    await oGeral(geral);
    // O que mudou aqui
    for (const [id, f] of fichas) { const m = app.busca(id); if (!m || f.fora || !f.aj || !app.serve(m)) continue; const falta = !app.longe(id) && ['som', ...Object.keys(m.minhas || {})].some(n => !f.faixas[n]); if (!falta && igual(campos(m), f.base)) continue; await enviaSom(m); await enviaAjustes(app.busca(id), fichas.get(id)); }
    const m = app.musicas().filter(m => app.serve(m) && !fichas.get(m.id)?.fora && !fichas.get(m.id)?.aj); pinta({ faltam: m.length, subindo: null, estado: 'ligado', diz: '' }); if (!m.length) return false;
    if (!fichas.has(m[0].id)) await grava(m[0].id, { chave: m[0].id, faixas: {} }); await enviaSom(m[0]); const agora = app.busca(m[0].id); if (agora) await enviaAjustes(agora, fichas.get(agora.id)); return m.length > 1;
  }
  async function recebe(m, x, j) {
    j ??= await leJson(x.aj.id); if (j.versao > 1 || !j.musica) return; const f = fichas.get(m.id), meu = campos(app.busca(m.id)), deles = campos(app.confia(j.musica)), meuVale = (app.mexida(m.id) || 0) > (j.mexida || 0), { fica, perdeu } = junta(f.base, meu, deles, meuVale);
    if (perdeu) fica.outra = { quando: meuVale ? j.mexida || 0 : app.mexida(m.id) || 0, de: meuVale ? j.aparelho || 'outro aparelho' : app.aparelho, ficou: meuVale ? app.aparelho : j.aparelho || 'outro aparelho', campos: perdeu };
    const mudou = !igual(fica, meu); if (mudou) app.anota(poe(app.busca(m.id), fica)); await grava(m.id, { ...fichas.get(m.id), mexida: j.mexida, aj: { id: x.aj.id, md5: x.aj.md5Checksum }, base: deles, faixas: x.faixas }); if (mudou) app.mudou(m.id);
  }
  // A saída L e R e os repertórios, que não são de uma música só
  async function oGeral(a) {
    const f = fichas.get('/geral') || {}, meu = app.geral(); let agora = meu, deles = f.base, aj = f.aj;
    if (a && (a.md5Checksum !== aj?.md5 || a.id !== aj?.id)) { const j = await leJson(a.id); deles = { lados: j.lados || {}, repertorios: j.repertorios || [] }; const b = f.base || { lados: {}, repertorios: [] }; agora = { lados: igual(meu.lados, b.lados) ? deles.lados : meu.lados, repertorios: juntaRepertorios(b.repertorios, meu.repertorios, deles.repertorios) }; aj = { id: a.id, md5: a.md5Checksum }; if (igual(agora.repertorios, deles.repertorios)) agora.repertorios = deles.repertorios; if (!igual(agora, meu)) app.poeGeral(agora); await grava('/geral', { aj, base: deles }); }
    if (igual(agora, deles || { lados: {}, repertorios: [] })) return; const r = await gravaJson(aj?.id, { name: 'Ensaio RBK, repertórios e saídas.json', ...aj ? {} : { parents: [pasta], ...props({ tipo: 'geral' }) } }, { app: 'ensaio-rbk', versao: 1, ...agora }); await grava('/geral', { aj: { id: r.id, md5: r.md5Checksum }, base: agora });
  }

  const DIZ = { cheio: 'O seu Google Drive está cheio. Libere espaço nele para guardar as músicas.', rede: 'Sem internet. As mudanças sobem quando ela voltar.', lotado: 'Este aparelho não consegue listar mais músicas. Apague algumas.' };
  // Uma sincronia por vez, também entre abas
  function vai() {
    clearTimeout(espera); if (eu.estado === 'desligado' || eu.estado === 'solto') return Promise.resolve(); if (andando) { denovo = true; return andando; } corta = new AbortController(); const meu = corta;
    const tranca = faz => navigator.locks ? navigator.locks.request('ensaio-drive', { ifAvailable: true }, faz) : faz(true); return andando = tranca(async t => {
      if (!t) return; pinta({ mexendo: true }); do { denovo = false; eu.sujo = false; while (await volta()) if (meu.signal.aborted) return; } while (denovo); erros = 0; pinta({ quando: Date.now(), estado: 'ligado', diz: '' }); app.conferiu();
    }).catch(e => { if (e.name === 'AbortError') return; console.warn(e); if (['desligado', 'solto', 'visitante', 'entrar'].includes(e.codigo)) return pinta({ estado: e.codigo === 'solto' ? 'solto' : 'desligado', diz: '' }); erros++; pinta({ estado: eu.estado === 'vendo' ? 'semrede' : eu.estado, diz: DIZ[e.codigo] || 'Não consegui falar com o Drive agora. Tento de novo sozinho.' }); })
      .finally(() => { andando = null; pinta({ subindo: null, mexendo: false }); if (eu.estado !== 'desligado' && eu.estado !== 'solto') espera = setTimeout(vai, denovo ? 3000 : Math.min(9e5, 6e4 * 2 ** erros)); denovo = false; });
  }
  const cedo = (ms = 4000) => { if (andando) denovo = true; else { clearTimeout(espera); espera = setTimeout(vai, ms); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (eu.sujo) vai(); } else if (Date.now() - eu.quando > 15000) vai(); }); addEventListener('online', () => vai());
  return Object.assign(eu, {
    vai, async comeca() { fichas = await lembradas().catch(() => new Map()); return vai(); }, aconteceu() { eu.sujo = true; if (eu.estado === 'ligado' || eu.estado === 'semrede') cedo(); },
    temSom: m => ['som', ...Object.keys(m.minhas || {})].every(n => pacote(m.id, n)),
    tem: id => { const f = fichas.get(id); return !!f?.aj && !f.fora && !f.apagar; }, bytes: id => Object.values(fichas.get(id)?.faixas || {}).reduce((s, x) => s + x.bytes, 0),
    // antes: { arq, tem }, o pedaço que já está no aparelho e de qual arquivo do Drive ele veio. Devolve também de, onde a corrente começa
    async doDrive(id, nome, sinal, antes) { if (!fichas.size) fichas = await lembradas(); const f = pacote(id, nome); if (!f) return null; const de = antes?.arq === f.id && antes.tem < f.bytes ? antes.tem : 0; return { ...await baixa(f.id, f.bytes, sinal, de), de, arq: f.id }; },
    async apaga(id) { const f = fichas.get(id); if (f && !f.fora) { await grava(id, { ...f, apagar: true }); cedo(200); } else if (f) await grava(id, null); }, // app.busca(id) já não existe: a ficha com apagar é que lembra
    async liga() { const { para } = await servidor('liga'); location.href = para; },
    async desliga() { corta?.abort(); await andando; await servidor('desliga'); chave = null; pasta = ''; for (const id of [...fichas.keys(), '/conta', '/geral']) await lembra(id, null); fichas = new Map(); pinta({ estado: 'solto', conta: '', diz: '', quando: 0 }); },
  });
}
