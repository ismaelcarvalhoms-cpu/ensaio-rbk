// Lê os repertórios do portal do ministério. Não é uma página: só o acesso.js usa, e só para quem o ADM liberou.
// O endereço do portal fica no banco. Daqui saem as músicas e os seus atributos; nome de pessoa, escala e foto nunca saem.
const curto = (s, n) => typeof s === 'string' ? s.trim().slice(0, n) : '';
export function enderecoPortal(s) { // só um site público com https; devolve a origem, sem caminho
  let u; try { u = new URL(/^https?:/i.test(s) ? s : `https://${s}`); } catch { return ''; }
  return u.protocol === 'https:' && !u.port && !u.username && /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(u.hostname) && !/\.(local|internal|localhost)$/i.test(u.hostname) ? u.origin : '';
}
export async function lePortal(origem, id = '') {
  const r = await fetch(`${origem}/api/dados`, { redirect: 'error', signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error(`Portal ${r.status}`);
  const c = (await r.json())?.caixas, M = c?.musicas, L = c?.letras || {}, reps = Object.values(c?.repertorios || {}).filter(x => x && !x.apagada && !x.exemplo && Array.isArray(x.blocos)); if (!M) throw new Error('Portal sem músicas');
  const itens = b => (Array.isArray(b?.itens) ? b.itens : []).filter(i => i?.m && i.m !== 'video-da-oferta'), quantas = x => x.blocos.reduce((s, b) => s + itens(b).length, 0);
  const cabeca = x => ({ id: String(x.id), nome: curto(x.nome, 80) || curto(x.tema, 80) || 'Repertório', data: /^\d{4}-\d\d-\d\d$/.test(x.data) ? x.data : '' });
  if (!id) return { repertorios: reps.map(x => ({ ...cabeca(x), quantas: quantas(x) })).filter(x => x.quantas).sort((a, b) => b.data.localeCompare(a.data)).slice(0, 60) };
  const x = reps.find(x => x.id === id); if (!x) return { repertorio: null };
  const varios = x.blocos.filter(b => itens(b).length).length > 1;
  return { repertorio: { ...cabeca(x), musicas: x.blocos.flatMap(b => itens(b).map(i => {
    const m = M[i.m] || {}, l = L[i.m]; return { titulo: curto(m.titulo, 90) || 'Música sem nome', artista: curto(m.artista, 90), tom: curto(i.tom, 8) || curto(m.tom, 8), bpm: curto(m.bpm, 6), video: curto(m.video, 200), cifra: curto(m.cifra, 30000), letra: curto(l && !l.apagada ? l.texto : '', 20000) || curto(m.letra, 20000), ...varios && { bloco: curto(b.nome, 40) } };
  })).slice(0, 80) } };
}
