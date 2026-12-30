/* O Ajudante RBK: um programa que roda só no computador do dono, fora deste repositório. Recebe um link e devolve o áudio em WAV, que entra na fila como um arquivo escolhido à mão.
   Sem a chave guardada neste navegador, nada aqui conversa com ninguém. A chave não vai para o servidor, e o som vem do próprio computador */
const ONDE = 'http://localhost:47821', GUARDA = 'rbk-ajudante-chave'; // tem que ser "localhost": o Ajudante não atende por 127.0.0.1
export const chaveGuardada = () => { try { return localStorage.getItem(GUARDA) || ''; } catch { return ''; } };
export const guardaChave = c => { try { c ? localStorage.setItem(GUARDA, c) : localStorage.removeItem(GUARDA); return chaveGuardada() === c; } catch { return false; } };
// O Chrome pede licença para um site falar com programas deste computador. Só este nome: perguntar pelo antigo, local-network-access, derruba a página em versões antigas do Chrome
const licenca = async () => { try { return (await navigator.permissions.query({ name: 'loopback-network' })).state; } catch { return ''; } };
const chama = (caminho, chave, mais = {}) => fetch(ONDE + caminho, { cache: 'no-store', credentials: 'omit', ...mais, headers: { ...mais.headers, 'X-RBK-Chave': chave } });

// Sem resposta: o navegador barrou, o Ajudante está desligado ou, se a licença ainda não foi dada, pode ser qualquer um dos dois
const semResposta = async () => ({ denied: 'licenca', prompt: 'talvez' })[await licenca()] || 'fora';
// ligado, chave (não confere), licenca, talvez, fora ou sem (não há chave)
export async function pinga(chave = chaveGuardada()) {
  if (!chave) return 'sem'; const corta = new AbortController(), relogio = setTimeout(() => corta.abort(), await licenca() === 'prompt' ? 60000 : 1500); // com a pergunta do navegador na tela, espera a pessoa responder
  try { const r = await chama('/ping', chave, { signal: corta.signal }); if (r.status === 401) return 'chave'; return r.ok && (await r.json()).ok === true ? 'ligado' : 'fora'; }
  catch { return semResposta(); } finally { clearTimeout(relogio); }
}
export const ajudanteLigado = async () => andando > 0 || await pinga() === 'ligado'; // ocupado com um áudio, ele pode não responder: está ligado
// Só o ADM, e só no navegador em que a chave foi guardada
export const podePuxar = pessoa => pessoa?.tipo === 'adm' && !!chaveGuardada();

const DIZ = {
  link: 'Esse link não foi aceito. Confira e cole de novo.', download: 'Não deu para preparar esse áudio. Tente outro link ou tente de novo em instantes.', chave: 'A chave do Ajudante mudou. Cole a nova nos Ajustes do ADM.',
  fora: 'O Ajudante não respondeu. Confira se ele está ligado no seu PC.', licenca: 'Permita o acesso ao Ajudante quando o navegador perguntar.',
  talvez: 'O Ajudante não respondeu. Confira se ele está ligado no seu PC e, se o navegador perguntar, permita o acesso.',
};
export const explicaAjudante = e => DIZ[e.codigo] || DIZ.download;
const erro = codigo => Object.assign(new Error(codigo), { codigo });
// O Ajudante atende um pedido por vez: os outros esperam aqui
let vez = Promise.resolve(), andando = 0;
// Pede o áudio do link e devolve o arquivo. sinal: para a pessoa poder cancelar, mesmo na espera
export function puxa(link, { sinal } = {}) {
  andando++; const pedido = vez.then(() => baixa(link, sinal)).finally(() => { andando--; }); vez = pedido.catch(() => {});
  return new Promise((ok, nao) => { sinal?.addEventListener('abort', () => nao(erro('cancelado')), { once: true }); pedido.then(ok, nao); });
}
async function baixa(link, sinal) {
  if (sinal?.aborted) throw erro('cancelado');
  const chave = chaveGuardada(); if (!chave) throw erro('chave');
  try {
    const r = await chama('/baixar', chave, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ link }), signal: sinal });
    if (!r.ok) throw erro((await r.json().catch(() => ({}))).erro || 'interno');
    let nome = 'audio'; try { nome = decodeURIComponent(r.headers.get('X-RBK-Nome') || '') || nome; } catch {}
    return new File([await r.blob()], `${nome}.wav`, { type: 'audio/wav' });
  } catch (e) { if (e.codigo) throw e; if (sinal?.aborted) throw erro('cancelado'); throw erro(await semResposta()); }
}
