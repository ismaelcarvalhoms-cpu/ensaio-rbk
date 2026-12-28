// O repertório que veio do portal continua ligado a ele, em mão única: o que muda lá muda aqui, e nada daqui vai para lá.
// Cada música guarda em p o que o portal dizia. O acerto feito aqui vale até o portal mudar aquele mesmo item.
const ITENS = ['titulo', 'artista', 'tom', 'bpm', 'video'], tira = (o, l) => { for (const k of l) delete o[k]; };
const chaves = l => { const n = {}; return l.map(m => m.id ? `${m.id}#${n[m.id] = (n[m.id] || 0) + 1}` : ''); };
const base = (o, l) => Object.fromEntries(l.map(k => [k, o[k] || '']));
// Muda rep no lugar, para a música aberta continuar sendo a mesma. Devolve os avisos do que mudou
export function junta(rep, novo) {
  const antes = rep.musicas, primeira = !antes.some(m => m.id), avisos = [], sobra = new Set(antes), kA = chaves(antes), acha = (m, k) => primeira ? antes.find(x => sobra.has(x) && x.titulo === m.titulo) : antes[kA.indexOf(k)];
  for (const k of ['nome', 'data']) if (!rep.p || novo[k] !== rep.p[k]) rep[k] = novo[k]; rep.p = base(novo, ['nome', 'data']);
  const kN = chaves(novo.musicas), fora = new Set(rep.fora || []); if (rep.fora) { rep.fora = rep.fora.filter(k => kN.includes(k)); if (!rep.fora.length) delete rep.fora; }
  const musicas = novo.musicas.flatMap((n, i) => {
    if (fora.has(kN[i])) return []; const m = acha(n, kN[i]); if (!m) { avisos.push(`entrou ${n.titulo}`); return [{ ...n, p: base(n, ITENS) }]; } sobra.delete(m);
    const era = { ...m }; for (const k of ITENS) if (m.p ? (n[k] || '') !== (m.p[k] || '') : n[k]) m[k] = n[k]; m.p = base(n, ITENS); m.id = n.id; m.cifra = n.cifra; m.letra = n.letra; if (n.bloco) m.bloco = n.bloco; else delete m.bloco;
    // quem editou a cifra ou a letra aqui continua com a sua, e pode voltar à do portal
    const l = []; if (m.tom !== era.tom) { delete m.sobe; l.push(m.tom ? `tom ${m.tom}` : 'sem tom'); } if (m.bpm !== era.bpm) l.push(m.bpm ? `${m.bpm} BPM` : 'sem BPM'); if (m.video !== era.video) { tira(m, ['laco', 'uns', 'sincado', 'marcas', 'tempos', 'adianta']); l.push('vídeo novo'); }
    for (const [k, minha] of [['cifra', 'minhaCifra'], ['letra', 'minhaLetra']]) if ((m[k] || '') !== (era[k] || '')) { if (m[minha] !== undefined) l.push(`${k} (aqui fica a sua edição)`); else { l.push(k); tira(m, ['marcas', 'tempos', 'adianta']); } } if (l.length) avisos.push(`${m.titulo}: ${l.join(', ')}`); return [m];
  });
  for (const m of sobra) if (m.id) avisos.push(`saiu ${m.titulo}`); else if (!primeira) musicas.push(m); // a música que a pessoa acrescentou aqui fica no fim
  rep.musicas = musicas; return primeira ? [] : avisos;
}
// A pessoa tirou músicas da lista: elas não voltam na próxima leitura do portal
export function tirou(rep, musicas) { const k = chaves(rep.musicas), saiu = rep.musicas.map((m, i) => m.id && !musicas.some(x => x === m) ? k[i] : '').filter(Boolean); return saiu.length || rep.fora ? [...new Set([...rep.fora || [], ...saiu])] : undefined; }
