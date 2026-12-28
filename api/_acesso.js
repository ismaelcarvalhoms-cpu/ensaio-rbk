// Quem pode entrar e o que cada pessoa fez. Não é uma página: o "_" no nome faz a Vercel não abrir este arquivo ao público. Usado por acesso.js e m.js.
// Tudo fica num banco Neon (Postgres) ligado à conta da Vercel, lido por HTTP e sem biblioteca, porque este projeto não tem montagem. Formato conferido no @neondatabase/serverless 1.2.2. Senhas só entram embaralhadas (scrypt).
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
export const DIA = 864e5, GUARDA = 90, SEG = GUARDA * 86400; // registros, IP e cidade se apagam em 90 dias
const endereco = () => { const k = Object.keys(process.env).find(k => /(^|_)DATABASE_URL$/.test(k) && process.env[k]); return k ? process.env[k] : ''; }; // a Vercel pode pôr um prefixo no nome
export const ligado = () => /^postgres(ql)?:\/\//.test(endereco());
const TABELAS = [`CREATE TABLE IF NOT EXISTS ensaio_dados (k text NOT NULL, f text NOT NULL DEFAULT '', v text NOT NULL, ate timestamptz, PRIMARY KEY (k, f))`, `CREATE TABLE IF NOT EXISTS ensaio_registro (id bigserial PRIMARY KEY, dia text NOT NULL, v text NOT NULL, quando timestamptz NOT NULL DEFAULT now())`, `CREATE INDEX IF NOT EXISTS ensaio_registro_dia ON ensaio_registro (dia, id DESC)`];
const VIVE = '(ate IS NULL OR ate > now())', POE = 'INSERT INTO ensaio_dados AS d (k, f, v, ate)', SEG_SQL = n => `now() + $${n}::int * interval '1 second'`;
const SOMA = `${POE} VALUES ($1, $2, $3, NULL) ON CONFLICT (k, f) DO UPDATE SET v = CASE WHEN d.ate <= now() THEN excluded.v ELSE (d.v::bigint + excluded.v::bigint)::text END, ate = CASE WHEN d.ate <= now() THEN NULL ELSE d.ate END RETURNING v`;
const um = l => l[0]?.[0] ?? null, numero = l => +um(l), quantos = l => l.length;
/* Guarda valores soltos (k) e fichas com campos (k, f), que podem ter prazo. Cada comando vira uma consulta: [sql, valores, como ler a resposta] */
const COMANDOS = {
  GET: k => [`SELECT v FROM ensaio_dados WHERE k = $1 AND f = '' AND ${VIVE}`, [k], um],
  SET: (k, v, ...o) => [`${POE} VALUES ($1, '', $2, ${SEG_SQL(3)}) ON CONFLICT (k, f) DO UPDATE SET v = excluded.v, ate = excluded.ate ${o.includes('NX') ? 'WHERE d.ate <= now()' : ''} RETURNING 1`, [k, v, o.includes('EX') ? o[o.indexOf('EX') + 1] : null], quantos],
  DEL: k => ['DELETE FROM ensaio_dados WHERE k = $1', [k], quantos],
  EXPIRE: (k, s) => [`UPDATE ensaio_dados SET ate = ${SEG_SQL(2)} WHERE k = $1`, [k, s], quantos],
  INCR: k => [SOMA, [k, '', '1'], numero], INCRBY: (k, n) => [SOMA, [k, '', n], numero], HINCRBY: (k, f, n) => [SOMA, [k, f, n], numero],
  HGET: (k, f) => [`SELECT v FROM ensaio_dados WHERE k = $1 AND f = $2 AND ${VIVE}`, [k, f], um],
  HEXISTS: (k, f) => [`SELECT 1 FROM ensaio_dados WHERE k = $1 AND f = $2 AND ${VIVE}`, [k, f], quantos],
  HGETALL: k => [`SELECT f, v FROM ensaio_dados WHERE k = $1 AND ${VIVE}`, [k], l => l.flat()],
  HSET: (k, ...c) => [`${POE} SELECT $1::text, key, value, NULL::timestamptz FROM json_each_text($2::json) ORDER BY key ON CONFLICT (k, f) DO UPDATE SET v = excluded.v, ate = CASE WHEN d.ate <= now() THEN NULL ELSE d.ate END`, [k, JSON.stringify(objeto(c))], quantos],
  HSETNX: (k, f, v) => [`${POE} VALUES ($1, $2, $3, NULL) ON CONFLICT (k, f) DO UPDATE SET v = excluded.v, ate = NULL WHERE d.ate <= now() RETURNING 1`, [k, f, v], quantos],
  HDEL: (k, ...f) => ['DELETE FROM ensaio_dados WHERE k = $1 AND f IN (SELECT json_array_elements_text($2::json))', [k, JSON.stringify(f)], quantos],
  ANOTA: (dia, ...v) => ['INSERT INTO ensaio_registro (dia, v) SELECT $1::text, value FROM json_array_elements_text($2::json) WITH ORDINALITY ORDER BY ordinality', [dia, JSON.stringify(v)], quantos],
  LE: (dia, n) => ['SELECT v FROM ensaio_registro WHERE dia = $1 ORDER BY id DESC LIMIT $2::int', [dia, n], l => l.map(r => r[0])],
  LIMPA: () => [`WITH r AS (DELETE FROM ensaio_registro WHERE quando < now() - interval '${GUARDA} days') DELETE FROM ensaio_dados WHERE ate < now()`, [], quantos],
};
async function consulta(queries) {
  const u = new URL(endereco()), r = await fetch(`https://${u.hostname.replace(/^[^.]+\./, 'api.')}/sql`, { method: 'POST', headers: { 'content-type': 'application/json', 'neon-connection-string': endereco(), 'neon-raw-text-output': 'true', 'neon-array-mode': 'true' }, body: JSON.stringify({ queries }), signal: AbortSignal.timeout(9000) });
  if (!r.ok) { const t = (await r.text()).slice(0, 400); let codigo; try { codigo = JSON.parse(t).code; } catch {} throw Object.assign(new Error(`Banco ${r.status}: ${t}`), { codigo }); }
  return (await r.json()).results.map(x => x.rows);
}
// Vários comandos em uma ida só, todos ou nenhum. Na primeira vez, cria as tabelas
export async function banco(...comandos) {
  const l = comandos.map(([c, ...r]) => COMANDOS[c](...r.map(String))), q = l.map(([query, params]) => ({ query, params }));
  for (let vez = 0; ; vez++) try { return (await consulta(q)).map((linhas, i) => l[i][2](linhas)); } catch (e) {
    if (vez > 1) throw e; if (e.codigo === '42P01') await consulta(TABELAS.map(query => ({ query, params: [] }))).catch(x => { if (!['23505', '42P07'].includes(x.codigo)) throw x; }); // outra pessoa criou ao mesmo tempo
    else if (!['40P01', '40001'].includes(e.codigo)) throw e;
  }
}
export const objeto = l => { const o = {}; if (Array.isArray(l)) for (let i = 0; i < l.length; i += 2) o[l[i]] = l[i + 1]; return o; };
export const lePessoa = async id => { const [t] = await banco(['HGET', 'pessoas', id]); return t ? JSON.parse(t) : null; };
export const gravaPessoa = p => banco(['HSET', 'pessoas', p.id, JSON.stringify(p)]);
export const leConfig = async () => { const [t] = await banco(['GET', 'config']); return t ? JSON.parse(t) : null; }; // nulo: ainda não existe ADM, e o app fica aberto

// A abertura do app, escolhida no ADM: { qual, som }. O desenho e o som de cada uma ficam em public/abertura.js
export const ABERTURAS = ['contagem', 'separacao', 'ligou'];
export const aberturaDe = c => ({ qual: ABERTURAS.includes(c?.abertura) ? c.abertura : ABERTURAS[0], som: c?.somAbertura !== false });

// A música de demonstração: { codigo, id, titulo, ate }. Quem entra vê enquanto ela estiver no prazo
export const leDemo = async () => { if (!ligado()) return null; const [t] = await banco(['GET', 'demo']), d = t && JSON.parse(t); return d && d.ate > Date.now() ? d : null; };

const enrola = promisify(scrypt), CUSTO = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
export const resumo = t => createHash('sha256').update(t).digest('hex');
export async function embaralha(senha, sal = randomBytes(16).toString('hex')) { return { sal, hash: (await enrola(senha.normalize('NFKC'), sal, 32, CUSTO)).toString('hex') }; }
export async function confere(senha, p) { const { hash } = await embaralha(senha, p?.sal || 'ninguem'); return !!p?.hash && timingSafeEqual(Buffer.from(hash), Buffer.from(p.hash)); } // sem pessoa, demora igual
export const mesmaChave = (a, b) => timingSafeEqual(Buffer.from(resumo(a)), Buffer.from(resumo(b)));
const LETRAS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // sem 0, O, 1, I e L, que se confundem
export function senhaNova() { let s = ''; while (s.length < 8) { const [n] = randomBytes(1); if (n < 248) s += LETRAS[n % 31]; } return `${s.slice(0, 4)}-${s.slice(4)}`; }
export const limpaSenha = s => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '');

const biscoitos = q => Object.fromEntries((q.headers.get('cookie') || '').split(/; */).map(c => { const i = c.indexOf('='); return [c.slice(0, i), c.slice(i + 1)]; }));
export const biscoito = (nome, valor, segundos) => `${nome}=${valor}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${segundos}`;
export const aparelhoDe = q => { const a = biscoitos(q).ensaio_aparelho; return /^[\w-]{22}$/.test(a || '') ? a : null; };
export const sessaoDe = q => { const s = biscoitos(q).ensaio_sessao; return /^[\w-]{43}$/.test(s || '') ? s : null; };
export function deOnde(q) {
  const h = n => { const v = q.headers.get(n) || ''; try { return decodeURIComponent(v); } catch { return v; } }, u = h('user-agent');
  const sistema = /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Macintosh/.test(u) ? 'Mac' : /Linux|CrOS/.test(u) ? 'Linux' : 'Outro';
  const leitor = /WhatsApp/.test(u) ? 'WhatsApp' : /Instagram/.test(u) ? 'Instagram' : /Edg/.test(u) ? 'Edge' : /SamsungBrowser/.test(u) ? 'Samsung' : /OPR|Opera/.test(u) ? 'Opera' : /Firefox|FxiOS/.test(u) ? 'Firefox' : /Chrome|CriOS/.test(u) ? 'Chrome' : /Safari/.test(u) ? 'Safari' : 'app';
  return { ip: (h('x-forwarded-for').split(',')[0] || h('x-real-ip')).trim().slice(0, 45), cidade: [h('x-vercel-ip-city'), h('x-vercel-ip-country-region'), h('x-vercel-ip-country')].filter(Boolean).join(', ').slice(0, 80), aparelho: `${sistema}, ${leitor}` };
}

// Até quando a pessoa pode usar. O prazo do visitante começa na primeira entrada; o ADM pode esticar
export const prazo = (p, inicio) => p.ate || (p.dias && inicio ? +inicio + p.dias * DIA : 0);
// Modo restrito: só o ADM e os usuários marcados como clientes
export const foraDoRestrito = (c, p) => !!c?.restrito && p.tipo !== 'adm' && !(p.tipo === 'usuario' && p.cliente);
/* Quem está pedindo: { p, aparelho, sessao, ate }, ou { motivo } quando não pode */
export async function quem(q) {
  const s = sessaoDe(q), ap = aparelhoDe(q); if (!s && !ap) return { motivo: 'entrar' };
  const [t, banido] = await banco(['GET', `s:${s ? resumo(s) : '-'}`], ['HEXISTS', 'banidos', ap || '-']); if (banido) return { motivo: 'bloqueada' }; if (!t) return { motivo: 'entrar' };
  const x = JSON.parse(t), [cru, esta, inicio, c] = await banco(['HGET', 'pessoas', x.p], ['HGET', `a:${x.p}`, x.a], ['HGET', 'uso', `${x.p}:inicio`], ['GET', 'config']);
  if (!cru) return { motivo: 'entrar' }; const p = JSON.parse(cru);
  if (p.bloqueada) return { motivo: 'bloqueada' }; if (p.v !== x.v) return { motivo: 'entrar' }; if (!esta) return { motivo: 'desligado' };
  const ate = prazo(p, inicio); if (ate && ate < Date.now()) return { motivo: 'venceu', p }; if (foraDoRestrito(JSON.parse(c), p)) return { motivo: 'restrito', p };
  return { p, aparelho: x.a, dados: JSON.parse(esta), sessao: s, desde: x.t, ate };
}

/* O registro, por dia (o de Fortaleza). A cada anotação nova, o que passou de 90 dias é apagado */
export const diaDe = t => new Date(t - 3 * 36e5).toISOString().slice(0, 10);
export const noRegistro = (q, p, linhas) => { const o = deOnde(q); return [['ANOTA', diaDe(Date.now()), ...linhas.map(([a, x]) => JSON.stringify({ t: Date.now(), p: p?.id, n: p?.nome, a, x: String(x || '').slice(0, 200), ip: o.ip, c: o.cidade, ap: o.aparelho }))], ['LIMPA']]; };
/* Para o m.js: anota sem nunca atrapalhar a música */
export async function registra(q, p, a, x) { if (ligado()) try { if (await leConfig()) await banco(...noRegistro(q, p, [[a, x]])); } catch (e) { console.error(e); } }
export async function podeUsar(q) { // { livre } enquanto não há ADM ou a exigência está desligada
  if (!ligado()) return { livre: true, linkLivre: true }; const [c, eu] = await Promise.all([leConfig(), quem(q)]);
  const fora = eu.motivo === 'bloqueada'; return { livre: !fora && !c?.exige, linkLivre: !fora && (!c?.exige || c.link !== false), p: eu.p && !eu.motivo && !eu.p.trocar ? eu.p : null };
}
