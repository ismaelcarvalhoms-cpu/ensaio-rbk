// O armazenamento das músicas na internet (Vercel Blob), usado por m.js e acesso.js. Sem biblioteca, porque este projeto não tem montagem. Formato conferido no @vercel/blob 3.0.1.
export const API = 'https://vercel.com/api/blob';
const DIA = 864e5;
export const chave = () => process.env.BLOB_READ_WRITE_TOKEN || '', loja = () => chave().split('_')[3] || '';
export const naLoja = caminho => `https://${loja().toLowerCase()}.public.blob.vercel-storage.com/${caminho}`;
export const pede = async (caminho, opcoes = {}) => { const r = await fetch(API + caminho, { ...opcoes, headers: { authorization: `Bearer ${chave()}`, 'x-api-version': '13', ...opcoes.headers } }); if (!r.ok) throw Object.assign(new Error(`Blob ${r.status}: ${(await r.text()).slice(0, 200)}`), { status: r.status }); return r.json(); };
// As músicas da sala ficam em s/, trancadas (public/sigilo.js), e saem da internet junto com a sala. As do Enviar ficam em m/ e nunca são apagadas por aqui
export const daSala = id => naLoja(`s/${id}.zip`);
export async function apagaDaSala(ids) { if (ids.length && loja()) try { await fetch(`${API}/delete`, { method: 'POST', headers: { authorization: `Bearer ${chave()}`, 'x-api-version': '13', 'content-type': 'application/json' }, body: JSON.stringify({ urls: ids.map(daSala) }), signal: AbortSignal.timeout(5000) }).then(async r => { if (!r.ok) console.warn('apagar', r.status, (await r.text()).slice(0, 200)); }); } catch (e) { console.warn(e); } } // se falhar, o prazo de 7 dias apaga
/* Muda até quando um arquivo fica na internet. A Vercel conta os dias desde que ele subiu, e não a partir de agora: por isso a data de subida é consultada antes.
   minimo: nunca menos que estes dias desde a subida, porque outro link pode usar as mesmas trilhas. O limite da Vercel é de 730 dias */
export async function ficaAte(caminho, ate, minimo = 1) {
  const url = naLoja(caminho), { uploadedAt } = await pede(`/?${new URLSearchParams({ url })}`), dias = Math.max(minimo, Math.ceil((ate - new Date(uploadedAt)) / DIA));
  if (dias > 730) throw Object.assign(new Error('Passou de 730 dias'), { status: 410 }); await pede('/set-ttl', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url, ttlDays: dias }) });
}
