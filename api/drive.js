// A ligação de cada pessoa com o próprio Google Drive. O servidor só guarda a autorização, embaralhada, e entrega chaves de 1 hora ao app;
// as músicas vão do aparelho direto para o Drive e não passam por aqui. A permissão drive.file só alcança os arquivos que o próprio app criou.
// Precisa do banco e das variáveis GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET. No Google, o endereço de volta é https://SITE/api/drive.
// Ligado à pessoa, e não ao aparelho: quem liga no computador já encontra ligado no celular.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { ligado, banco, resumo, quem, noRegistro } from './_acesso.js';
const PODE = 'https://www.googleapis.com/auth/drive.file', DAR = 'https://oauth2.googleapis.com/token', LARGAR = 'https://oauth2.googleapis.com/revoke';
const id = () => process.env.GOOGLE_CLIENT_ID || '', segredo = () => process.env.GOOGLE_CLIENT_SECRET || '', temGoogle = () => !!id() && !!segredo() && ligado();
const responde = (x, status = 200) => Response.json(x, { status, headers: { 'cache-control': 'no-store' } }), erro = (e, status = 400) => responde({ erro: e }, status);
const site = q => `${/^(localhost|127\.)/.test(q.headers.get('host')) ? 'http' : 'https'}://${q.headers.get('host')}`, volta = q => `${site(q)}/api/drive`;

const chave = () => createHash('sha256').update(`ensaio-drive:${segredo()}`).digest();
export function fecha(t) { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', chave(), iv), x = Buffer.concat([c.update(t, 'utf8'), c.final()]); return [iv, c.getAuthTag(), x].map(b => b.toString('base64url')).join('.'); }
export function abre(t) { try { const [iv, selo, x] = t.split('.').map(p => Buffer.from(p, 'base64url')), d = createDecipheriv('aes-256-gcm', chave(), iv, { authTagLength: 16 }); d.setAuthTag(selo); return d.update(x, undefined, 'utf8') + d.final('utf8'); } catch { return null; } } // o segredo mudou: precisa ligar de novo

async function google(url, dados) {
  const r = await fetch(url, { method: 'POST', body: new URLSearchParams(dados), signal: AbortSignal.timeout(9000) }), j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(`Google ${r.status}: ${j.error || ''} ${j.error_description || ''}`), { codigo: j.error }); return j;
}
const guardada = async p => { const [t] = await banco(['HGET', 'drive', p.id]); return t ? abre(t) : null; };
/* Tira a autorização daqui e avisa o Google. Também quando o ADM apaga a pessoa */
export async function larga(pessoa) { const t = await guardada({ id: pessoa }); await banco(['HDEL', 'drive', pessoa]); if (t && temGoogle()) await google(LARGAR, { token: t }).catch(e => console.warn(e.message)); }

const faz = {
  // O endereço do Google para pedir a permissão. O pedido vale 10 minutos e só para a sessão que o fez
  async liga(q, x, { p, sessao }) {
    const estado = randomBytes(24).toString('base64url'); await banco(['SET', `g:${resumo(estado)}`, JSON.stringify({ p: p.id, s: resumo(sessao) }), 'EX', 600]);
    return responde({ para: `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ client_id: id(), redirect_uri: volta(q), response_type: 'code', scope: PODE, access_type: 'offline', prompt: 'consent select_account', state: estado })}` });
  },
  async chave(q, x, { p }) {
    const t = await guardada(p); if (!t) return erro('solto', 409);
    try { const r = await google(DAR, { client_id: id(), client_secret: segredo(), refresh_token: t, grant_type: 'refresh_token' }); return responde({ chave: r.access_token, ate: Date.now() + (r.expires_in - 120) * 1000 }); }
    catch (e) { console.warn(e.message); if (e.codigo !== 'invalid_grant') return erro('google', 502); await banco(['HDEL', 'drive', p.id]); return erro('solto', 409); } // a pessoa tirou a permissão na conta Google
  },
  async desliga(q, x, { p }) { await larga(p.id); await banco(...noRegistro(q, p, [['drive', 'Desligou o Google Drive']])); return responde({ ok: true }); },
};

export async function POST(q) {
  const origem = q.headers.get('origin'); if (!origem || new URL(origem).host !== q.headers.get('host')) return erro('origem', 403);
  let x; try { x = JSON.parse((await q.text()).slice(0, 2000)); } catch { return erro('pedido'); }
  if (!temGoogle()) return erro('desligado', 503); if (typeof x?.acao !== 'string' || !Object.hasOwn(faz, x.acao)) return erro('pedido');
  try { const e = await quem(q); if (e.motivo) return erro(e.motivo, 401); if (e.p.trocar || e.p.tipo === 'visitante') return erro('visitante', 403); return await faz[x.acao](q, x, e); }
  catch (e) { console.error(e); return erro('banco', 502); }
}

// A volta do Google, com a permissão dada ou recusada
export async function GET(q) {
  const u = new URL(q.url, site(q)), vai = r => new Response(null, { status: 302, headers: { location: `/?drive=${r}`, 'cache-control': 'no-store' } });
  const estado = u.searchParams.get('state') || '', codigo = u.searchParams.get('code'); if (!temGoogle() || !/^[\w-]{32}$/.test(estado)) return vai('falhou');
  try {
    const k = `g:${resumo(estado)}`, [t] = await banco(['GET', k], ['DEL', k]), eu = await quem(q), x = t && JSON.parse(t);
    if (!x || eu.motivo || eu.p.id !== x.p || resumo(eu.sessao) !== x.s) return vai('falhou'); // outra pessoa ou outro aparelho: não liga a conta de um no acesso do outro
    if (!codigo) return vai('recusou');
    const r = await google(DAR, { client_id: id(), client_secret: segredo(), code: codigo, grant_type: 'authorization_code', redirect_uri: volta(q) });
    if (!r.refresh_token || !(r.scope || '').split(' ').includes(PODE)) return vai('recusou');
    await banco(['HSET', 'drive', x.p, fecha(r.refresh_token)], ...noRegistro(q, eu.p, [['drive', 'Ligou o Google Drive']])); return vai('ligou');
  } catch (e) { console.error(e.message); return vai('falhou'); }
}
