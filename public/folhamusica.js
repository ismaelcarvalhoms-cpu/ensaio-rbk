// A folha de uma música separada: a letra e os acordes têm hora, e mexer em um não tira o resto do lugar. É o que a edição (editaletra.js) usa para ler e gravar.
// app: musica(), guarda(campos), nomeAcorde(a), nota(n), semTom(n), comeca(), acaba(). Os nomes de acorde entram e saem no tom que está na tela.
import { emTexto, trocaFrase, comCifra, insere, horaNaPalavra, horaDepois, moveAcorde, levaAcorde, tiraAcorde, leAcorde } from './letra.js';
export function folhaDaMusica(app) {
  const linhas = () => app.musica().letra?.linhas || [], acordes = () => app.musica().acordes || [], fim = () => app.musica().dura, nome = id => app.nomeAcorde(acordes()[id]);
  const poeLinhas = l => app.guarda({ letra: { ...app.musica().letra, linhas: l, fonte: 'sua' } }), poeAcordes = l => app.guarda({ acordes: l, minhaCifra: 1 }), fora = (t, prox) => t >= app.acaba() || (prox ?? fim()) <= app.comeca();
  const valor = n => { const x = leAcorde(n); return x && x[0] >= 0 ? [app.semTom(x[0]), x[1], x[2] < 0 ? -1 : app.semTom(x[2])] : null; }, com = r => r && (poeAcordes(r.acordes), r.i);
  return {
    temLetra: () => linhas().length > 0, temCifra: () => !!app.musica().acordes, conta: () => linhas().length, texto: i => linhas()[i] ? emTexto(linhas()[i]) : '', hora: i => linhas()[i]?.[0][0],
    frases: () => linhas().map((l, i, L) => ({ i, o: l[0][0], texto: emTexto(l), fora: fora(l[0][0], L[i + 1]?.[0][0]) })),
    troca(i, texto, nova) { const r = trocaFrase(linhas(), i, texto, nova, fim()); if (!r.linhas.length) return -1; poeLinhas(r.linhas); return r.n; }, // -1: não sobrou nenhuma
    junta(j, i) { const l = linhas(); if (!l[j] || !l[i]) return false; poeLinhas([...l.slice(0, j), [...l[j], ...l[i]], ...l.slice(i + 1)]); return true; },
    cifra() {
      const ac = acordes(), um = id => ({ id, nome: nome(id) }), V = comCifra(linhas(), ac); let w = 0, i = -1;
      return V.flatMap((l, k) => {
        const longe = fora(l.t, V[k + 1]?.t); if (l.palavras) return [{ i: ++i, o: l.t, fora: longe, palavras: l.palavras.map(p => ({ p: p.p, alvo: String(w++), t: p.t, ac: p.ac.map(um) })) }];
        const sai = []; for (let q = 0; q < l.ac.length; q += l.ac.length > 6 ? 4 : 6) { const g = l.ac.slice(q, q + (l.ac.length > 6 ? 4 : 6)); sai.push({ i: i + .5, o: ac[g[0]][0], fora: fora(ac[g[0]][0], ac[g.at(-1) + 1]?.[0]), so: true, alvo: '-1', ac: g.map(um) }); } return sai; // sem letra, quatro acordes por linha
      });
    },
    acordes: () => acordes().flatMap((a, id) => a[1] >= 0 ? [{ id, nome: nome(id) }] : []), nome, horaDo: id => acordes()[id]?.[0], notas: () => Array.from({ length: 12 }, (_, k) => app.nota(app.semTom(k))), valida: s => { const v = valor(s); return v && app.nomeAcorde([0, ...v]); },
    // onde: { alvo: palavra }, { depois: id } ou { t: segundo }
    poe(onde, n) { const ac = acordes(), v = valor(n), t = onde.t ?? (onde.depois !== undefined ? horaDepois(linhas(), ac, onde.depois) : horaNaPalavra(linhas(), ac, +onde.alvo) ?? linhas().flat()[+onde.alvo][0]); return v && t !== null ? com(insere(ac.filter(a => a[0] !== t || a[1] >= 0), t, v)) : null; },
    trocaAcordes(ids, n) { const v = valor(n); if (v) poeAcordes(acordes().map((a, id) => ids.includes(id) ? [a[0], ...v] : a)); return !!v; },
    cabeDepois: id => horaDepois(linhas(), acordes(), id) !== null, tira: id => poeAcordes(tiraAcorde(acordes(), id)), anda: (id, d) => com(moveAcorde(linhas(), acordes(), id, d, app.comeca(), app.acaba())), leva: (id, alvo, junto, lado) => com(levaAcorde(linhas(), acordes(), id, +alvo, junto, lado)),
    estado: () => { const { letra, acordes: a, minhaCifra } = app.musica(); return { letra, acordes: a, minhaCifra }; }, volta: s => app.guarda(s), apaga: () => app.guarda({ letra: undefined }), todas: poeLinhas,
  };
}
