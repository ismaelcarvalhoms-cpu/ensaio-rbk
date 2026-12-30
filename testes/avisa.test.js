import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createECDH, createPublicKey, generateKeyPairSync, verify } from 'node:crypto';
import { cifra, cracha, inscricaoDe } from '../api/_avisa.js';
const b = t => Buffer.from(t, 'base64url');
test('a notificação sai cifrada igual ao exemplo da RFC 8291', () => {
  const c = cifra('When I grow up, I want to be a watermelon', { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' }, b('DGv6ra1nlYgDCS1FRnbzlw'), b('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw'));
  assert.equal(c.toString('base64url'), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});
test('o crachá do app é assinado para o serviço certo, e só os serviços dos navegadores entram', () => {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' }), t = cracha('https://web.push.apple.com/abc', { publica: 'P', privada: privateKey }, 0), [, h, c, s] = /^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=P$/.exec(t);
  assert.ok(verify('sha256', Buffer.from(`${h}.${c}`), { key: createPublicKey(publicKey.export({ type: 'spki', format: 'pem' })), dsaEncoding: 'ieee-p1363' }, b(s))); assert.equal(JSON.parse(b(c)).aud, 'https://web.push.apple.com');
  const ec = createECDH('prime256v1'); ec.generateKeys(); const keys = { p256dh: ec.getPublicKey().toString('base64url'), auth: Buffer.alloc(16, 1).toString('base64url') }, vale = endpoint => !!inscricaoDe({ endpoint, keys });
  for (const e of ['https://web.push.apple.com/x', 'https://fcm.googleapis.com/fcm/send/x', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://wns2-par02p.notify.windows.com/w/?token=x']) assert.ok(vale(e), e);
  for (const e of ['http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.mau.com/x', 'https://mau.com/fcm.googleapis.com', 'https://localhost/x', 'https://fcm.googleapis.com:8080/x', 'https://maupush.apple.com/x']) assert.ok(!vale(e), e);
  assert.equal(inscricaoDe({ endpoint: 'https://fcm.googleapis.com/x', keys: { ...keys, auth: 'AA' } }), null); assert.equal(inscricaoDe(null), null);
});
