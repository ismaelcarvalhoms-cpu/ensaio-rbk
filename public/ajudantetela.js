/* "Puxar do meu PC", na tela principal e na sala. Só o ADM carrega este arquivo (a última parte do app.js), e nada aparece sem a chave guardada e o Ajudante ligado. A conversa com ele fica em ajudante.js.
   O que muda aqui é só de onde vem o arquivo: a separação e a ida para a sala são as mesmas de quem escolhe um áudio à mão */
import { ajudanteLigado, podePuxar, puxa, explicaAjudante } from './ajudante.js';
const NA_SALA = 40, ANDA = 'Preparando o áudio no seu PC...'; // NA_SALA: quantas músicas enviadas cabem, igual a MUSICAS em api/_sala.js
const ESTILO = `#acoes #puxa{--c:#a8480b;grid-column:1/-1;display:flex;align-items:center;gap:11px;width:100%;min-height:56px;padding:8px 18px;border-radius:5px;background:color-mix(in srgb,var(--c) 14%,var(--fundo));color:var(--tinta);text-align:left;line-height:1.2;cursor:pointer}[data-tema=escuro] #acoes #puxa{--c:#ffa25e}#acoes #puxa[hidden]{display:none}#puxa :is(b,small){display:block}#puxa:active{transform:scale(.985)}
#puxando{margin-top:16px;background:var(--acao);animation:puxando 1.1s ease-in-out infinite alternate}#puxando::-webkit-progress-bar{background:none}@keyframes puxando{from{opacity:.2}}
.puxaLink{display:block;margin-top:6px;overflow-wrap:anywhere}.puxaSala{padding:2px 0 10px}.puxaSala .nota{margin:8px 0 0}.puxaSala .bt{margin-top:8px}
@media(min-width:960px){#acoes #puxa{background:color-mix(in srgb,var(--c) 15%,var(--lado))}#acoes #puxa b{font-size:14.500px}#acoes #puxa svg{width:21px}}@media(max-width:959px) and (max-height:500px){#acoes #puxa{order:1}}`;

export function comeca({ cria, botao, folha, avisa, quem, poeNaFila, separa, sala }) {
  const posso = () => podePuxar(quem()); if (!posso()) return; document.head.append(cria('style', ESTILO));
  let ligado = false, vendo = null, naSala = null; const vale = () => ligado && posso();
  const confere = () => vendo ??= (posso() ? ajudanteLigado() : Promise.resolve(false)).then(sim => { ligado = sim; pintaPuxa(); naSala?.mudou(); }).finally(() => { vendo = null; });

  /* A tela principal */
  const b = botao('', '', () => janelaDoLink(), ''); b.id = 'puxa'; b.hidden = true; b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.500 5h17v11h-17zM8.500 20h7M12 7.500v5.500M9.800 11l2.200 2.200 2.200-2.200"/></svg><span><b>Puxar do meu PC</b><small>Cole um link</small></span>';
  document.querySelector('#arquivo').after(b); const pintaPuxa = () => { b.hidden = !vale(); };
  new MutationObserver(() => { pintaPuxa(); naSala?.mudou(); }).observe(document.documentElement, { attributeFilter: ['data-dentro'] }); // trocou de pessoa sem recarregar

  // O campo de colar. Na sala, entrega só o link a "depois"; na tela principal, espera o áudio aqui mesmo e põe na fila
  function janelaDoLink(depois) {
    const j = cria('dialog', '', 'folha'), f = cria('form', '', 'entraForm'), l = cria('label', 'Cole o link aqui'), i = cria('input'), anda = cria('progress'), diz = cria('p', '', 'nota'), erro = cria('p', '', 'entraErro'), vai = cria('button', 'Puxar', 'bt'), sai = botao('Cancelar', 'bt claro', () => j.close()), h = cria('h2', 'Puxar do meu PC'); let corta = null;
    h.id = 'puxaTitulo'; j.setAttribute('aria-labelledby', h.id); Object.assign(i, { type: 'text', inputMode: 'url', autocomplete: 'off', spellcheck: false, required: true, maxLength: 2000 }); sai.style.marginTop = '10px'; anda.id = 'puxando'; anda.setAttribute('aria-label', 'Preparando o áudio'); diz.setAttribute('role', 'status'); erro.setAttribute('role', 'alert');
    const ocupado = sim => { vai.disabled = i.readOnly = sim; anda.hidden = diz.hidden = !sim; diz.textContent = sim ? `${ANDA} Pode levar de 20 segundos a 2 minutos.` : ''; }; ocupado(false);
    f.onsubmit = async e => {
      e.preventDefault(); const link = i.value.trim(); if (corta || !link) return; if (depois) { j.close(); return depois(link); } const meu = corta = new AbortController(); erro.textContent = ''; ocupado(true);
      try { const arquivo = await puxa(link, { sinal: meu.signal }); if (meu.signal.aborted) return; corta = null; j.close(); poeNaFila([arquivo]); }
      catch (x) { corta = null; if (meu.signal.aborted) return; ocupado(false); erro.textContent = explicaAjudante(x); i.focus(); i.select(); }
    };
    j.oncancel = e => { if (corta) e.preventDefault(); }; j.onclose = () => { corta?.abort(); j.remove(); }; // o Esc não joga fora o que está andando: para isso há o Cancelar
    l.append(i); f.append(l, anda, diz, erro, vai, sai); j.append(h, f); document.body.append(j); j.showModal(); i.focus();
  }

  /* A sala. puxadas: o que está sendo pedido ao Ajudante; lote: o repertório inteiro, uma música de cada vez */
  sala?.poeAjuda(s => {
    const puxadas = new Map(), falhas = new Map(); let lote = null, quadro = null, lendo = false, denovo = 0; const videos = new Map(); // videos: o que já se sabe de cada ficha
    const mudou = () => { s.pinta(); s.dizFichas(); quadro?.(); }, faltaAudio = id => { const m = s.umaFicha(id); return !!m && !m.link && !s.noCaminho(id); };
    async function puxaUma({ id, link, leva }) {
      const c = s.sala()?.codigo; if (!c || puxadas.has(id)) return 'cancelado'; const corta = new AbortController(); let fim = 'ok'; puxadas.set(id, corta); falhas.delete(id); mudou();
      try { const a = await puxa(link, { sinal: corta.signal }); if (corta.signal.aborted) fim = 'cancelado'; else if (faltaAudio(id)) s.poeEspera(separa(a, leva), { c, ficha: leva }); }
      catch (e) { if (!e.codigo) console.warn(e); fim = e.codigo || 'interno'; }
      puxadas.delete(id); if (!['ok', 'cancelado'].includes(fim)) falhas.set(id, fim); mudou(); return fim;
    }

    // As músicas sem áudio de um repertório. O link fica na ficha, que é lida uma vez e guardada
    const pendentes = r => [...new Map(r.musicas.filter(m => faltaAudio(m.id) && !puxadas.has(m.id)).map(m => [m.id, m])).values()], chaveDe = (r, m) => `${m.id} ${r.em}`;
    async function leFichas() {
      if (lendo || Date.now() < denovo) return; lendo = true; const c = s.sala()?.codigo;
      try { for (const r of s.sala()?.reps || []) for (const m of pendentes(r)) { if (s.sala()?.codigo !== c || !vale()) return; if (!videos.has(chaveDe(r, m))) videos.set(chaveDe(r, m), s.linkDoVideo((await s.pegaFicha(m.id)).video)); } }
      catch (e) { console.warn(e); denovo = Date.now() + 3e4; setTimeout(() => { if (s.sala()) s.pinta(); }, 31e3); } finally { lendo = false; if (s.sala()) s.pinta(); }
    }
    function pergunta(r, ms) {
      const cabem = Math.max(0, NA_SALA - s.sala().musicas.length), vao = ms.slice(0, cabem), sem = pendentes(r).filter(m => !videos.get(chaveDe(r, m))).length; if (!vao.length) return folha('A sala está cheia', `Cabem ${NA_SALA} músicas enviadas na sala. Tire uma para colocar outra.`, ['Entendi']);
      folha(`Puxar ${vao.length} ${vao.length === 1 ? 'música' : 'músicas'} do meu PC?`, ['O Ajudante prepara uma de cada vez, pelo link que ela já tem. Cada uma é separada neste aparelho e entra na sala sozinha. Deixe o app aberto até terminar.', vao.length < ms.length && `Na sala só cabem mais ${cabem}: ${ms.length - vao.length} ficam de fora.`, sem && `${sem} sem link ${sem === 1 ? 'fica' : 'ficam'} de fora.`].filter(Boolean).join(' '), ['Puxar', () => puxaTodas(r, vao), 'bt'], ['Cancelar']);
    }
    async function puxaTodas(r, ms) {
      if (lote || !s.sala()) return; const meu = lote = { rep: r.id, total: ms.length, n: 0, titulo: '', id: '', parou: false, esperam: new Set(ms.map(m => m.id)) }, c = s.sala().codigo, erros = []; let foram = 0; for (const m of ms) falhas.delete(m.id);
      for (const m of ms) {
        if (meu.parou || s.sala()?.codigo !== c) break; meu.n++; meu.esperam.delete(m.id); if (!faltaAudio(m.id)) continue; Object.assign(meu, { titulo: m.titulo, id: m.id }); mudou(); let fim;
        try { const f = await s.pegaFicha(m.id); if (meu.parou) break; const leva = s.queVale(f, s.umaFicha(m.id)), tem = s.prontas().find(x => x.folha?.id === m.id); if (tem) { s.poeEspera(tem.id, { c, ficha: leva }); fim = 'ok'; /* já foi separada neste aparelho: vai direto para a sala */ } else fim = await puxaUma({ id: m.id, link: s.linkDoVideo(f.video), leva }); }
        catch (e) { console.warn(e); fim = 'interno'; falhas.set(m.id, fim); }
        if (fim === 'ok') foram++; else if (fim !== 'cancelado') erros.push(m.titulo);
      }
      lote = null; if (s.sala()?.codigo !== c) return; mudou(); avisa(`${foram} de ${meu.total} ${foram === 1 ? 'foi' : 'foram'} para a fila de separação${erros.length ? `. ${erros.length === 1 ? 'Não deu certo' : 'Não deram certo'}: ${erros.join(', ')}` : ''}`, 'Certo', () => {}, erros.length ? 0 : 8000);
    }
    const paraTudo = () => { if (!lote) return; lote.parou = true; puxadas.get(lote.id)?.abort(); mudou(); };

    return {
      estado: () => [vale(), videos.size, [...puxadas.keys()], [...falhas], lote && [lote.rep, lote.n, lote.titulo, lote.parou]], mudou,
      diz: id => puxadas.has(id) ? ANDA : lote?.esperam.has(id) && !lote.parou && faltaAudio(id) ? 'Na vez para puxar do seu PC' : '',
      desiste: id => puxadas.get(id)?.abort(), larga() { if (lote) lote.parou = true; for (const c of puxadas.values()) c.abort(); falhas.clear(); },
      // No alto do repertório aberto
      repertorio(r) {
        const d = cria('div', '', 'puxaSala'); if (lote?.rep === r.id) { const p = cria('p', lote.parou ? 'Cancelando' : `Puxando ${lote.n} de ${lote.total}: ${lote.titulo}`, 'nota'); p.setAttribute('role', 'status'); d.append(p, ...lote.parou ? [] : [botao('Cancelar', 'bt claro', paraTudo, 'Cancelar as que faltam puxar')]); return d; }
        if (!vale() || lote || !s.podeEnviar()) return null; const l = pendentes(r); if (!l.length) return null; if (l.some(m => !videos.has(chaveDe(r, m)))) { queueMicrotask(leFichas); return null; }
        const com = l.filter(m => videos.get(chaveDe(r, m))), ruins = l.filter(m => falhas.has(m.id)), refaz = ruins.filter(m => com.includes(m)), sem = l.length - com.length; if (com.length > refaz.length) d.append(botao(`Puxar ${com.length} ${com.length === 1 ? 'pendente' : 'pendentes'} do meu PC`, 'bt claro', () => pergunta(r, com)));
        if (ruins.length) d.append(cria('p', `${ruins.length === 1 ? 'Não deu certo' : 'Não deram certo'}: ${ruins.map(m => m.titulo).join(', ')}. ${[...new Set(ruins.map(m => explicaAjudante({ codigo: falhas.get(m.id) })))].join(' ')}`, 'nota')); if (refaz.length) d.append(botao(refaz.length === 1 ? 'Puxar de novo só essa' : `Puxar de novo só essas ${refaz.length}`, 'bt claro', () => pergunta(r, refaz)));
        if (sem) d.append(cria('p', `${sem} ${sem === 1 ? 'está' : 'estão'} sem link: abra a música para colar um.`, 'nota')); return d;
      },
      // No quadro de uma música sem áudio, logo abaixo do Enviar
      ficha(m, f, levar, j) {
        if (!posso()) return null; const d = cria('div'), link = s.linkDoVideo(f.video), outro = () => janelaDoLink(vai);
        async function vai(x) { const fim = await puxaUma({ id: m.id, link: x, leva: levar() }); if (fim === 'ok') { if (j.isConnected) j.close(); avisa(`Separando "${m.titulo}". Ela entra na sala sozinha.`, 'Certo', () => {}, 6000); } else if (fim !== 'cancelado' && !j.isConnected && s.sala()) avisa(`${m.titulo}: ${explicaAjudante({ codigo: fim })}`, 'Entendi', () => {}); }
        const pinta = quadro = () => {
          if (!j.isConnected) { if (quadro === pinta) quadro = null; return; } if (!vale() && !puxadas.has(m.id)) return d.replaceChildren();
          if (puxadas.has(m.id)) { const p = botao(ANDA, 'bt claro', () => {}); p.disabled = true; return d.replaceChildren(p, cria('p', 'Pode levar de 20 segundos a 2 minutos. Se fechar este quadro, continua do mesmo jeito.', 'nota'), botao('Cancelar', 'fLink', () => puxadas.get(m.id)?.abort(), `Cancelar: ${m.titulo}`)); }
          const e = cria('p', falhas.has(m.id) ? explicaAjudante({ codigo: falhas.get(m.id) }) : '', 'salaErro'); e.setAttribute('role', 'alert'); d.replaceChildren(botao('Puxar do meu PC', 'bt claro', () => link ? vai(link) : outro()), ...link ? [cria('small', link, 'puxaLink'), botao('Usar outro link', 'fLink', outro)] : [], e);
        }; pinta(); confere(); return d;
      },
    };
  });
  // O que a sala mostra muda junto com o Ajudante
  naSala = sala && { mudou: () => sala.mudouAjuda() }; confere(); document.addEventListener('visibilitychange', () => { if (!document.hidden) confere(); });
}
