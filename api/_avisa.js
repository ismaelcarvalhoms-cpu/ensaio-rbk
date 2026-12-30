// As notificações do celular (Web Push), sem biblioteca e sem serviço pago: quem entrega é o próprio navegador de cada pessoa (Apple, Google, Mozilla ou Microsoft). Não é uma página.
// O par de chaves que identifica o app nasce sozinho na primeira vez e fica no banco, fora do repositório e do chat. O texto vai cifrado (RFC 8291): só o aparelho da pessoa lê.
import { createCipheriv, createECDH, createHmac, generateKeyPairSync, createPrivateKey, randomBytes, sign } from 'node:crypto';
import { banco } from './_acesso.js';
const b64 = b => Buffer.from(b).toString('base64url'), de64 = t => Buffer.from(t, 'base64url'), hmac = (k, d) => createHmac('sha256', k).update(d).digest();
// Só os endereços dos navegadores: sem isso, alguém poderia mandar o servidor chamar qualquer site
const CORREIOS = /^(fcm\.googleapis\.com|([\w-]+\.)*push\.apple\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*notify\.windows\.com)$/;
export function inscricaoDe(x) {
  try {
    const u = new URL(x.endpoint), { p256dh, auth } = x.keys || {}; if (u.protocol !== 'https:' || u.port || u.username || !CORREIOS.test(u.hostname) || x.endpoint.length > 1200) return null;
    const p = de64(p256dh), a = de64(auth); return p.length === 65 && p[0] === 4 && a.length === 16 ? { endpoint: u.href, p256dh: b64(p), auth: b64(a) } : null;
  } catch { return null; }
}
export function cifra(texto, { p256dh, auth }, sal = randomBytes(16), minha) {
  const ec = createECDH('prime256v1'); if (minha) ec.setPrivateKey(minha); else ec.generateKeys(); const eu = ec.getPublicKey(), dela = de64(p256dh);
  const ikm = hmac(hmac(de64(auth), ec.computeSecret(dela)), Buffer.concat([Buffer.from('WebPush: info\0'), dela, eu, Buffer.from([1])])), prk = hmac(sal, ikm);
  const chave = hmac(prk, Buffer.from('Content-Encoding: aes128gcm\0\x01')).subarray(0, 16), nonce = hmac(prk, Buffer.from('Content-Encoding: nonce\0\x01')).subarray(0, 12), c = createCipheriv('aes-128-gcm', chave, nonce);
  return Buffer.concat([sal, Buffer.from([0, 0, 16, 0, 65]), eu, c.update(Buffer.concat([Buffer.from(texto), Buffer.from([2])])), c.final(), c.getAuthTag()]);
}
let guardada = null;
export async function chaves() {
  if (guardada) return guardada; let [t] = await banco(['HGET', 'avisos', 'chaves']);
  if (!t) { const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' }); await banco(['HSETNX', 'avisos', 'chaves', JSON.stringify(privateKey.export({ format: 'jwk' }))]); [t] = await banco(['HGET', 'avisos', 'chaves']); } // dois pedidos juntos: vale o primeiro
  const jwk = JSON.parse(t); return guardada = { publica: b64(Buffer.concat([Buffer.from([4]), de64(jwk.x), de64(jwk.y)])), privada: createPrivateKey({ key: jwk, format: 'jwk' }) };
}
export function cracha(endpoint, { publica, privada }, agora = Date.now()) {
  const corpo = [{ typ: 'JWT', alg: 'ES256' }, { aud: new URL(endpoint).origin, exp: Math.floor(agora / 1000) + 12 * 3600, sub: 'https://ensaio-rbk.vercel.app' }].map(o => b64(JSON.stringify(o))).join('.');
  return `vapid t=${corpo}.${b64(sign('sha256', Buffer.from(corpo), { key: privada, dsaEncoding: 'ieee-p1363' }))}, k=${publica}`;
}
// Manda para cada inscrição e devolve as que não existem mais. Uma que falha não atrapalha as outras
export async function avisa(inscricoes, aviso) {
  const k = await chaves(), texto = JSON.stringify(aviso), mortas = [];
  await Promise.all(inscricoes.map(async i => {
    try {
      const r = await fetch(i.endpoint, { method: 'POST', redirect: 'error', headers: { authorization: cracha(i.endpoint, k), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '3600', urgency: 'high' }, body: cifra(texto, i), signal: AbortSignal.timeout(5000) });
      if ([404, 410].includes(r.status)) mortas.push(i); else if (!r.ok) console.warn('aviso', new URL(i.endpoint).hostname, r.status, (await r.text()).slice(0, 200));
    } catch (e) { console.warn('aviso', e.message); }
  })); return mortas;
}
