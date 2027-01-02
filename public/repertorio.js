// Repertórios: traz uma lista de músicas (foto, PDF, texto ou o portal) e ajuda a tirar cada uma com o vídeo oficial do YouTube, a cifra e a letra.
// O vídeo toca no player do próprio YouTube, sem nada por cima e sem mexer no som: as regras dele não deixam baixar, separar nem alterar o áudio.
// Esta página fica fora do index.html porque a proteção que acelera a separação (COEP) bloqueia o player.
import { entraPistas, cria, pede, explica, campo, formulario, convidado, temPortal, registra, podeEntrar, entrar } from './acesso.js';
import { voltar } from './volta.js';
import { leLista, dosArquivos, idVideo, linkVideo } from './lista.js';
import { lerCifra, tomDaCifra, temMarcaDeTom } from './cifrada.js';
import { editaLetra } from './editaletra.js';
import { folhaDoTexto, espelha, soLetra, desliza } from './folhatexto.js';
import { junta, tirou } from './ligado.js';
import { metronomo, marcaUm, mede, grade } from './ritmo.js';
import { ouveMusica } from './sinca.js';
import { caminho, onde, quando, marcaAqui, gravacoes, escolheTempos } from './anda.js';
const $ = s => document.querySelector(s), CHAVE = 'ensaio-repertorios';
if (convidado()) location.replace('./');
const le = (k, v) => { try { return JSON.parse(localStorage.getItem(k)) ?? v; } catch { return v; } };
let reps = le(CHAVE, []); if (!Array.isArray(reps)) reps = [];
let aberto = null, musica = null; // o repertório e a música na tela
const guarda = () => { try { localStorage.setItem(CHAVE, JSON.stringify(reps)); return true; } catch { return false; } };
addEventListener('storage', e => { if (e.key === CHAVE) { reps = le(CHAVE, []); const i = aberto?.musicas.indexOf(musica) ?? -1; aberto = reps.find(r => r.id === aberto?.id) || null; if (musica) musica = aberto?.musicas.find(m => m.id ? m.id === musica.id : m.titulo === musica.titulo) || aberto?.musicas[i] || musica; pinta(); } });
const minutos = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, quantas = n => `${n} ${n === 1 ? 'música' : 'músicas'}`, dia = d => d ? new Date(`${d}T12:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : '';
const botao = (t, f, classe = 'bt') => { const b = cria('button', t, classe, { type: 'button' }); b.onclick = f; return b; };
const plano = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const separada = m => { const t = plano(m.titulo); return t.length > 2 && le('ensaio-musicas', []).find(x => plano(x.nome) === t && (!m.artista || !x.artista || plano(x.artista).includes(plano(m.artista)) || plano(m.artista).includes(plano(x.artista)))); };

const icone = d => { const s = cria('span'); s.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`; return s.firstChild; };
const GIRA = 'M19.500 12a7.500 7.500 0 1 1-2.200-5.300L19.500 9M19.500 4v5h-5', LAPIS = 'm5 19 .8-4L16.500 4.300a1.700 1.700 0 0 1 2.400 0l.8.8a1.700 1.700 0 0 1 0 2.400L9 18.200zM14.500 6.500l3 3', NOTA = 'M9 18V5l10-2v13M9 18a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0ZM19 16a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0Z';
let sumir = 0; const avisa = (t, acao = '', faz, tempo = 8000) => { const a = $('#avisa'), [diz, b] = a.children; diz.textContent = t; b.textContent = acao; b.hidden = !acao; b.onclick = () => { a.hidden = true; faz(); }; a.hidden = false; clearTimeout(sumir); sumir = setTimeout(() => { a.hidden = true; }, tempo); }; $('#avisa [aria-label]').onclick = () => { $('#avisa').hidden = true; };

/* A lista */
function pinta() {
  const e = $('#escolhe'), u = cria('ul', '', 'lista'), rola = e.scrollTop; if (!aberto) {
    e.replaceChildren(botao('Trazer repertório', folhaTrazer), ...reps.length ? [cria('h2', 'Seus repertórios'), u, cria('p', 'Ficam guardados neste aparelho.', 'nota')] : [Object.assign(entraPistas(), { className: 'entraPistas r-semLista' }), cria('h2', 'Sua lista vira ensaio'), cria('p', 'Traga as músicas em foto, PDF ou texto. Em cada uma, você toca o vídeo, repete o trecho difícil e acompanha a cifra.', 'nota')]);
    u.append(...reps.map(r => { const li = cria('li'), a = botao('', () => abreRep(r), 'abre r-rep'), x = cria('button', 'Apagar'), t = cria('span'), d = cria('span', '', 'r-dia'); if (r.data) d.append(r.data.slice(8), cria('em', new Date(`${r.data}T12:00`).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''))); else d.append(icone(NOTA));
      t.append(cria('b', r.nome), cria('small', [quantas(r.musicas.length), r.portal && !r.solto && 'Portal'].filter(Boolean).join(' · '))); a.append(d, t);
      let certo = 0; x.setAttribute('aria-label', `Apagar: ${r.nome}`); x.onclick = () => { if (!certo) { x.textContent = 'Apagar mesmo?'; certo = setTimeout(() => { certo = 0; x.textContent = 'Apagar'; }, 4000); return; } clearTimeout(certo); reps = reps.filter(y => y !== r); guarda(); pinta(); }; li.append(a, x); return li; })); return;
  }
  let bloco = ''; aberto.musicas.forEach((m, i) => {
    if (m.bloco && m.bloco !== bloco) u.append(cria('li', bloco = m.bloco, 'bloco'));
    const li = cria('li'), a = botao('', () => estuda(m), 'abre r-mus'), t = cria('span'), k = cria('span', m.tom, 'r-tom'); t.append(cria('b', m.titulo || 'Música sem nome'), cria('small', [!m.video && 'Falta o vídeo', separada(m) && 'Trilhas prontas', m.bpm && `${m.bpm} BPM`, m.artista].filter(Boolean).join(' · '))); a.append(cria('i', String(i + 1)), t, ...m.tom ? [k] : []); if (m.tom) k.setAttribute('aria-label', `Tom ${m.tom}`); if (m === musica) a.setAttribute('aria-current', 'true'); li.append(a); u.append(li);
  });
  const topo = cria('div', '', 'r-topo'), q = cria('div'), lapis = botao('', () => folhaConfere(aberto, aberto), 'r-icone'); lapis.title = 'Corrigir a lista'; lapis.setAttribute('aria-label', 'Corrigir a lista'); lapis.append(icone(LAPIS)); q.append(cria('h2', aberto.nome), cria('p', [dia(aberto.data), quantas(aberto.musicas.length)].filter(Boolean).join(' · '), 'nota')); topo.append(q, lapis);
  e.replaceChildren(botao('‹ Repertórios', () => { aberto = null; fechaMusica(); pinta(); }, 'voltaRep'), topo, ...aberto.portal ? [linhaPortal()] : [], u); e.scrollTop = rola;
}
function linhaPortal() {
  const r = aberto, b = botao('', () => atualiza(true), `r-ligado${r.solto || r.falhou ? ' solto' : ''}${lendo === r.id ? ' anda' : ''}`), h = r.em && new Date(r.em).toLocaleString('pt-BR', { ...Date.now() - r.em > 432e5 && { day: '2-digit', month: '2-digit' }, hour: '2-digit', minute: '2-digit' });
  b.append(cria('span', r.solto ? r.solto === 'sumiu' ? 'Saiu do portal. A cópia fica aqui.' : 'Sem acesso ao portal. A cópia fica aqui.' : lendo === r.id ? 'Lendo o portal' : r.falhou === 'fechado' ? explica({ codigo: 'portalfechado' }) : r.falhou ? `Portal sem resposta${h ? `. Lido: ${h}` : ''}` : h ? `Ligado ao portal · ${h}` : 'Ligado ao portal'), icone(GIRA)); b.title = 'Atualizar agora'; return b;
}
function abreRep(r) { aberto = r; pinta(); $('#escolhe').scrollTop = 0; scrollTo(0, 0); atualiza(); }

/* A ligação com o portal: só de lá para cá. Lê ao abrir, ao voltar para a tela e a cada 3 minutos com ela à vista */
let lendo = '', leu = 0;
async function atualiza(pedida) {
  const id = aberto?.id; if (!aberto?.portal || !temPortal() || lendo || (!pedida && (aberto.solto || Date.now() - leu < 8000))) return; lendo = id; leu = Date.now(); pinta(); let r, avisos = [];
  try { const { repertorio: x } = await pede('portal', { id: aberto.portal, quieto: true }); r = reps.find(y => y.id === id); if (r) { avisos = junta(r, doPortal(x)); r.em = Date.now(); delete r.solto; delete r.falhou; } }
  catch (e) { r = reps.find(y => y.id === id); if (r) { if (e.codigo === 'semrepertorio') r.solto = 'sumiu'; else if (e.codigo === 'semportal' || e.codigo === 'portaldesligado') r.solto = 'acesso'; else { if (!e.codigo) console.warn(e); r.falhou = e.codigo === 'portalfechado' ? 'fechado' : 1; } } }
  lendo = ''; if (!r) return pinta(); if (!guarda() && avisos.length) avisa('Este aparelho está sem espaço para guardar a atualização.'); else if (avisos.length) avisa(`O portal mudou: ${avisos.slice(0, 2).join('; ')}${avisos.length > 2 ? ` e mais ${avisos.length - 2}` : ''}`); else if (pedida && !r.falhou && !r.solto) avisa('Está igual ao portal.');
  if (avisos.length && musica && aberto === r) { if (r.musicas.includes(musica)) refaz(); else fechaMusica(); } pinta();
}
const doPortal = x => ({ ...x, musicas: x.musicas.map(m => ({ ...m, video: idVideo(m.video) })) });
document.addEventListener('visibilitychange', () => { if (!document.hidden) atualiza(); }); addEventListener('focus', () => atualiza()); addEventListener('online', () => atualiza()); setInterval(() => { if (!document.hidden) atualiza(); }, 18e4);

/* Trazer um repertório */
function folha(...partes) { $('.folha')?.remove(); const j = cria('dialog', '', 'folha'); j.append(...partes); j.onclose = () => j.remove(); document.body.append(j); j.showModal(); return j; }
const fecha = (t = 'Fechar') => botao(t, e => e.currentTarget.closest('dialog').close(), 'bt claro');
function folhaTrazer() {
  const op = cria('div', '', 'trazer'), l = cria('label', 'Carregar foto, PDF ou arquivo', 'bt', { tabIndex: 0 }), i = cria('input', '', 'some', { type: 'file', multiple: true, accept: 'image/*,application/pdf,text/plain,.pdf,.txt' }), diz = cria('p', '', 'nota'), barra = cria('progress', '', '', { max: 1, hidden: true }); diz.setAttribute('role', 'status'); barra.setAttribute('aria-label', 'Leitura');
  l.append(i); l.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); i.click(); } };
  op.append(l, botao('Colar ou escrever a lista', folhaTexto, 'bt claro'), ...temPortal() ? [botao('Trazer direto do portal Ágape Music', folhaPortal, 'doPortal')] : podeEntrar() ? [cria('p', 'Tem login? Algumas opções só aparecem depois de entrar.', 'nota'), botao('Entrar com o meu login', entrar, 'bt claro')] : []);
  const j = folha(cria('h2', 'Trazer repertório'), op, diz, barra, fecha('Cancelar'));
  i.onchange = async () => {
    const fs = [...i.files]; if (!fs.length) return; op.hidden = true; barra.hidden = false;
    try { const r = await dosArquivos(fs, (t, v) => { diz.textContent = t; if (v == null) barra.removeAttribute('value'); else barra.value = v; }); if (!j.isConnected) return; if (!r.musicas.length) throw new Error('vazia'); folhaConfere(r); }
    catch (e) { console.warn(e); if (!j.isConnected) return; op.hidden = false; barra.hidden = true; i.value = ''; diz.textContent = e.message === 'vazia' ? 'Não achei nomes de músicas aqui. Tente uma imagem mais nítida ou cole a lista.' : navigator.onLine ? 'Não consegui ler este arquivo. Tente outra imagem ou cole a lista.' : 'A leitura precisa de internet.'; }
  };
}
function folhaTexto() {
  const l = cria('label', 'Uma música por linha'), t = cria('textarea', '', '', { required: true, placeholder: 'Nome da música - Cantor (G)\nhttps://youtu.be/...' }); l.append(t);
  folha(cria('h2', 'Colar a lista'), cria('p', 'O tom e o link do YouTube são opcionais.', 'nota'), formulario('Continuar', [l], async () => { const r = leLista(t.value.split('\n')); if (r.musicas.length) folhaConfere(r); else t.focus(); }), fecha('Cancelar')); t.focus();
}
async function folhaPortal() {
  const diz = cria('p', 'Buscando os repertórios', 'nota'), u = cria('ul', '', 'linhas'), j = folha(cria('h2', 'Portal Ágape Music'), diz, u, fecha('Cancelar')); diz.setAttribute('role', 'status');
  try {
    const { repertorios: l } = await pede('portal'); if (!j.isConnected) return; diz.textContent = l.length ? 'Vêm com tom, BPM, letra, cifra e vídeo. O que mudar no portal muda aqui.' : 'Não há repertórios no portal agora.';
    u.append(...l.map(r => { const li = cria('li'), ja = reps.find(x => x.portal === r.id), b = botao('', async () => {
      for (const x of u.querySelectorAll('button')) x.disabled = true; diz.textContent = `Trazendo ${r.nome}`;
      try { const { repertorio: x } = await pede('portal', { id: r.id }); if (!j.isConnected) return; const velho = reps.find(y => y.portal === x.id), y = doPortal(x), novo = velho ? structuredClone(velho) : { nome: '', data: '', portal: x.id, musicas: [] }; if (velho) delete novo.fora; junta(novo, y); if (!velho) novo.musicas = novo.musicas.map(m => ({ ...m })); novo.em = Date.now(); delete novo.solto; delete novo.falhou; poe(novo, velho); }
      catch (e) { diz.textContent = explica(e); for (const x of u.querySelectorAll('button')) x.disabled = false; }
    }, 'item'), s = cria('span'); s.append(cria('b', r.nome), cria('small', [dia(r.data), quantas(r.quantas), ja && 'já está aqui, toque para atualizar'].filter(Boolean).join(' · '))); b.append(s); li.append(b); return li; }));
  } catch (e) { diz.textContent = explica(e); }
}
// A conferência antes de guardar: a leitura de uma foto pode errar, e a pessoa corrige aqui
function folhaConfere(r, velho) {
  const [lN, nome] = campo('Nome do repertório', { value: r.nome || `Repertório de ${new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`, maxLength: 80, autocomplete: 'off' }), u = cria('ul', '', 'confere'), linhas = [];
  const poeLinha = m => { const li = cria('li'), i = (rotulo, v, n) => { const x = cria('input', '', '', { value: v || '', maxLength: n, placeholder: rotulo, autocomplete: 'off' }); x.setAttribute('aria-label', rotulo); return x; }, t = i('Nome da música', m.titulo, 90), a = i('Cantor ou ministério', m.artista, 90), k = i('Tom', m.tom, 8), v = i('Link do YouTube', linkVideo(m.video), 200), d = cria('div', '', 'doisC'), item = { m, t, a, k, v }; v.inputMode = 'url';
    v.oninput = () => v.setCustomValidity(v.value.trim() && !idVideo(v.value) ? 'Isso não é um link de vídeo do YouTube.' : ''); d.append(a, k); li.append(t, d, v, botao('Tirar da lista', () => { linhas.splice(linhas.indexOf(item), 1); li.remove(); }, 'tira')); linhas.push(item); u.append(li); return t; };
  r.musicas.forEach(poeLinha);
  const f = formulario('Guardar repertório', [lN, u, botao('Acrescentar música', () => poeLinha({}).focus(), 'bt claro')], async () => {
    const musicas = linhas.filter(x => x.t.value.trim() || idVideo(x.v.value)).map(x => ({ ...x.m, titulo: x.t.value.trim(), artista: x.a.value.trim(), tom: x.k.value.trim(), video: idVideo(x.v.value) })); if (musicas.length) poe({ ...velho, nome: nome.value.trim(), data: r.data || '', musicas: musicas.map(tomTrocado), ...velho?.portal && { fora: tirou(velho, linhas.map(x => x.m)) } }, velho);
  }); f.classList.add('cabRep'); folha(cria('h2', velho ? 'Corrigir a lista' : `Confira: ${quantas(r.musicas.length)}`), ...velho ? [] : [cria('p', 'Corrija o que não foi lido direito. O link pode ficar para depois.', 'nota')], ...velho?.portal && !velho.solto ? [cria('p', 'O que você corrigir vale só neste aparelho e não vai para o portal. Se o mesmo item mudar no portal, vale o de lá.', 'nota')] : [], f, fecha('Cancelar'));
}
const tomTrocado = m => { const v = aberto?.musicas.find(x => x.id && x.id === m.id); if (v && v.tom !== m.tom) delete m.sobe; if (v && v.video !== m.video) { delete m.laco; delete m.uns; } return m; };
function poe(r, velho) {
  const novo = { ...r, id: velho?.id || crypto.randomUUID() }, antes = reps; reps = velho ? reps.map(x => x === velho ? novo : x) : [novo, ...reps];
  if (!guarda()) { reps = antes; folha(cria('h2', 'Falta espaço'), cria('p', 'Apague um repertório antigo neste aparelho e tente de novo.', 'nota'), fecha()); return; }
  aberto = novo; fechaMusica(); $('.folha')?.close(); pinta(); scrollTo(0, 0);
}

/* O player do YouTube */
let player = null, relogio = 0, laco = {}, pedido = 0, api = null;
const chamaApi = () => api ||= new Promise((ok, nao) => {
  if (window.YT?.Player) return ok(); const s = cria('script', '', '', { src: 'https://www.youtube.com/iframe_api' }), t = setTimeout(() => nao(new Error('youtube')), 12000); window.onYouTubeIframeAPIReady = () => { clearTimeout(t); ok(); }; s.onerror = () => { clearTimeout(t); nao(new Error('youtube')); }; document.head.append(s);
}).catch(e => { api = null; throw e; });
function largaVideo() { pedido++; clearInterval(relogio); try { player?.destroy(); } catch {} player = null; laco = {}; $('#quadro').replaceChildren(); $('#diz').replaceChildren(); temVideo(false); botaoToca(false); poeTempo(0, 0); }
const temVideo = sim => { $('#ouve').classList.toggle('semVideo', !sim); if (!sim) $('#ouve').classList.remove('recolhido'); }, botaoToca = sim => { const t = sim ? 'Pausar' : 'Tocar', b = $('#toca'); b.dataset.estado = t; b.setAttribute('aria-label', t); };
function semPlayer(texto, m) { $('#quadro').replaceChildren(); temVideo(false); try { player?.destroy(); } catch {} player = null; clearInterval(relogio); trocaRitmo(); const a = cria('a', m.video ? 'Abrir no YouTube' : 'Procurar no YouTube', 'bt claro', { href: m.video ? linkVideo(m.video) : `https://www.youtube.com/results?search_query=${encodeURIComponent([m.titulo, m.artista].filter(Boolean).join(' '))}`, target: '_blank', rel: 'noopener' }); $('#diz').replaceChildren(texto, a); }
async function abreVideo(m) {
  largaVideo(); videoNaTela = m.video; const meu = pedido, vale = () => meu === pedido;
  if (!m.video) {
    semPlayer('Esta música está sem vídeo. Procure no YouTube, copie o link e cole aqui.', m); const [l, i] = campo('Link do YouTube', { inputMode: 'url', autocomplete: 'off' });
    $('#diz').append(formulario('Usar este vídeo', [l], async () => { const id = idVideo(i.value); if (!id) { i.setCustomValidity('Isso não é um link de vídeo do YouTube.'); i.reportValidity(); i.oninput = () => i.setCustomValidity(''); return; } m.video = id; guarda(); pinta(); abreVideo(m); })); return;
  }
  $('#quadro').replaceChildren(cria('div')); if (largo.matches) $('#diz').textContent = 'Abrindo o vídeo'; try { await chamaApi(); } catch { if (vale()) semPlayer('O player do YouTube não abriu aqui. ', m); return; } if (!vale()) return;
  const alvo = cria('div'); $('#quadro').replaceChildren(alvo); const demora = setTimeout(() => { if (vale() && $('#ouve').classList.contains('semVideo')) semPlayer('O player do YouTube não abriu aqui. ', m); }, 15000);
  player = new YT.Player(alvo, { width: '100%', height: '100%', videoId: m.video, playerVars: { playsinline: 1, rel: 0, origin: location.origin }, events: {
    onReady() { clearTimeout(demora); if (!vale()) return; $('#noYoutube').href = linkVideo(m.video); $('#diz').textContent = ''; temVideo(true); trocaRitmo(); if (!m.titulo) { m.titulo = String(player.getVideoData?.().title || '').slice(0, 90); if (m.titulo) { guarda(); cabeca(m); pinta(); } } laco = m.laco ? { ...m.laco } : {}; pintaLaco(); pintaVel(); pintaRola(); relogio = setInterval(anda, 100); },
    onStateChange(e) { if (!vale()) return; botaoToca(e.data === YT.PlayerState.PLAYING); if (e.data === YT.PlayerState.PLAYING) entraNoVideo(); else if (!ritmo.solto()) ritmo.zera(); pintaRitmo(); }, onPlaybackRateChange() { if (vale()) pintaVel(); },
    onError(e) { clearTimeout(demora); if (vale()) semPlayer([101, 150, 153].includes(e.data) ? 'O dono deste vídeo não deixa tocar fora do YouTube. ' : 'Este vídeo não abriu. Ele pode ter saído do ar. ', m); }
  } });
}
const agora = () => player?.getCurrentTime?.() || 0, vaiPara = s => { if (!ritmo.solto()) ritmo.zera(); player?.seekTo?.(Math.max(0, s), true); };
let arrasta = false; function poeTempo(t, d) { const e = $('#tempo'); e.max = d || 1; if (!arrasta) e.value = t; e.style.setProperty('--n', d ? e.value / d : 0); $('#hora').textContent = minutos(+e.value); $('#dura').textContent = minutos(d); }
function anda() {
  const t = agora(), d = player?.getDuration?.() || 0; poeTempo(t, d); if (d > 30) procuraTempos(d);
  if (laco.a != null && laco.b != null && t >= laco.b && player.getPlayerState() === YT.PlayerState.PLAYING) vaiPara(laco.a);
}
$('#tempo').oninput = e => { arrasta = true; $('#hora').textContent = minutos(+e.target.value); e.target.style.setProperty('--n', e.target.value / e.target.max); }; $('#tempo').onchange = e => { arrasta = false; vaiPara(+e.target.value); };
// Os botões dos lados mostram para onde o toque leva: o valor de antes e o de depois
const vizinho = (b, valor, diz) => { b.textContent = valor ?? ''; b.disabled = valor == null; b.setAttribute('aria-label', diz); };
const pintaVel = () => { const v = player?.getPlaybackRate?.() || 1, l = player?.getAvailablePlaybackRates?.() || [1], i = l.indexOf(v), pct = x => x == null ? null : Math.round(x * 100); $('#vel').textContent = `${pct(v)}%`; $('#normal').setAttribute('aria-pressed', v === 1); vizinho($('#lento'), pct(l[i - 1]), `Mais devagar: ${pct(l[i - 1])}%`); vizinho($('#rapido'), pct(l[i + 1]), `Mais rápido: ${pct(l[i + 1])}%`); };
function pintaLaco() {
  const { a, b } = laco, tem = a != null, cheio = tem && b != null, e = $('#laco'), d = $('#lacoDiz'); e.children[1].textContent = cheio ? 'Parar' : tem ? 'Fim' : 'Repetir'; e.title = tem ? '' : 'Repetir um trecho: toque no começo e depois no fim'; e.setAttribute('aria-pressed', tem);
  d.hidden = !tem; d.textContent = cheio ? `Repetindo de ${minutos(a)} a ${minutos(b)}` : tem ? `Começa em ${minutos(a)}. Toque em Fim para repetir.` : '';
}
const guardaLaco = () => { pintaLaco(); if (!musica) return; if (laco.b != null) musica.laco = { ...laco }; else delete musica.laco; guarda(); };
$('#toca').onclick = () => { ritmo.ligado() && ritmo.acorda(); player?.getPlayerState?.() === 1 ? player.pauseVideo() : player?.playVideo?.(); };
// O link é refeito a cada toque, com o segundo em que a música está; o vídeo daqui para, para não soarem os dois
{ const b = $('#noYoutube'), poe = () => { b.href = linkVideo(musica?.video, agora()); }; b.onpointerdown = b.onfocus = b.oncontextmenu = poe; b.onclick = () => { poe(); player?.pauseVideo?.(); }; }
$('#volta5').onclick = () => vaiPara(agora() - 5); $('#avanca5').onclick = () => vaiPara(agora() + 5);
$('#laco').onclick = () => { const t = agora(); if (laco.a == null) laco = { a: t }; else if (laco.b != null) laco = {}; else if (t - laco.a > 1) { laco.b = t; vaiPara(laco.a); } else laco = { a: t }; guardaLaco(); };
const passoVel = s => { const l = player?.getAvailablePlaybackRates?.() || [1], v = player?.getPlaybackRate?.() || 1, n = l[Math.max(0, Math.min(l.length - 1, l.indexOf(v) + s))]; player?.setPlaybackRate?.(n); };
$('#lento').onclick = () => passoVel(-1); $('#rapido').onclick = () => passoVel(1); $('#normal').onclick = () => player?.setPlaybackRate?.(1);
const recolhe = sim => { $('#ouve').classList.toggle('recolhido', sim); $(sim ? '#reabre' : '#recolhe').focus({ preventScroll: true }); }; // No celular em pé o painel começa fechado, só com o essencial, e este botão abre o resto
const empe = matchMedia('(max-width:959px) and (min-height:501px)'), diRecolhe = () => { const b = $('#recolhe'), t = !empe.matches ? 'Recolher os controles' : $('#ouve').classList.contains('aberto') ? 'Mostrar menos controles' : 'Mostrar mais controles'; b.title = t; b.setAttribute('aria-label', t); }; empe.onchange = () => { $('#ouve').classList.remove('recolhido'); diRecolhe(); if (musica) pintaRitmo(); }; diRecolhe();
$('#recolhe').onclick = () => { if (!empe.matches) return recolhe(true); $('#ouve').classList.toggle('aberto'); diRecolhe(); }; $('#reabre').onclick = () => recolhe(false);
$('[data-passos]').onclick = e => e.currentTarget.setAttribute('aria-expanded', $('#passos').classList.toggle('abre'));

/* O metrônomo: toca no BPM do repertório. Com o vídeo tocando, para e volta junto com ele e segue a velocidade; com o vídeo parado, toca sozinho */
let tempo = -1, forca = le('ensaio-forca-metro', 80); const COMP = [2, 3, 4, 6, 8], tocaVideo = () => comVideo() && player?.getPlayerState?.() === 1, soa = () => ritmo.ligado() && (ritmo.solto() || tocaVideo()), ritmo = metronomo({ tocando: () => player?.getPlayerState?.() === 1, hora: agora, vel: () => player?.getPlaybackRate?.() || 1 }, um => { tempo = um ? 0 : tempo + 1; pintaBatidas(); });
const pintaBatidas = () => { const e = $('#batidas'), n = musica?.comp || 4; if (e.childElementCount !== n) e.replaceChildren(...Array.from({ length: n }, () => cria('i'))); [...e.children].forEach((x, i) => x.classList.toggle('on', soa() && i === tempo)); };
const bpmDe = m => { const n = parseFloat(String(m?.bpm || '').replace(',', '.')); return n >= 30 && n <= 300 ? n : 0; }, comVideo = () => !$('#ouve').classList.contains('semVideo'), poeRitmo = () => ritmo.ajusta({ bpm: bpmDe(musica) || 80, comp: musica.comp || 4, uns: musica.uns, forca: 1.6 * (forca / 100) ** 2 });
function pintaRitmo(diz) {
  const m = musica, on = ritmo.ligado(), n = bpmDe(m), b = $('#metro'), solto = on ? ritmo.solto() : !tocaVideo(); if (!m) return; b.setAttribute('aria-pressed', soa()); $('#bpm').textContent = n ? Math.round(n) : ''; b.title = n ? `${n} BPM` : 'Sem BPM no repertório'; b.setAttribute('aria-label', `Metrônomo. ${b.title}`);
  if (!soa()) tempo = -1; pintaBatidas(); $('#acertos').disabled = !on; if (!on) $('#ritmo').hidden = true; else if (empe.matches) $('#ritmo').hidden = false; $('#acertos').setAttribute('aria-expanded', !$('#ritmo').hidden);
  const N = n || 80, cheio = Math.round(N); $('#bpmVal').textContent = String(N).replace('.', ','); for (const [id, nome, v] of [['#metade', 'Metade', N / 2], ['#dobro', 'Dobro', N * 2]]) { const e = $(id); e.replaceChildren(cria('small', nome), cria('b', String(Math.round(v * 10) / 10).replace('.', ','))); e.disabled = v < 30 || v > 300; }
  if (!$('#compasso').childElementCount) $('#compasso').append(...COMP.map(c => { const e = botao(String(c), () => { musica.comp = c; guarda(); poeRitmo(); pintaRitmo(); }); e.setAttribute('aria-label', `${c} tempos`); return e; })); [...$('#compasso').children].forEach((e, i) => e.setAttribute('aria-pressed', COMP[i] === (m.comp || 4))); vizinho($('#bpmMenos'), cheio > 30 ? cheio - 1 : null, `Baixar para ${cheio - 1} BPM`); vizinho($('#bpmMais'), cheio < 300 ? cheio + 1 : null, `Subir para ${cheio + 1} BPM`); const doPortal = m.p?.bpm; $('#bpmMeio').setAttribute('aria-pressed', !doPortal || doPortal === m.bpm); $('#bpmDiz').textContent = doPortal && doPortal !== m.bpm ? `Portal: ${doPortal}` : 'BPM';
  $('#acerta').textContent = 'Acertar o 1'; $('#forca').value = forca; $('#forca').style.setProperty('--n', forca / 100);
  $('#ritmoDiz').textContent = diz || (solto ? comVideo() ? 'Tocando sozinho. Quando o vídeo tocar, ele entra junto.' : 'Sem o vídeo, o metrônomo toca sozinho.' : !tocaVideo() ? 'Parou com a música. Toque em Metrônomo para ouvir só ele.' : m.uns?.length ? 'Contagem errada? Toque em Acertar o 1 no tempo 1.' : 'Com o vídeo tocando, use Bater na tela ou Ouvir a música para sincar.');
}
function trocaRitmo() { if (!musica) return; if (ritmo.ligado() && !ritmo.solto() && !comVideo()) ligaRitmo(true); pintaRitmo(); }
function ligaRitmo(sozinho) { poeRitmo(); ritmo.liga(sozinho); poeRitmo(); }
function entraNoVideo() { if (ritmo.ligado() && ritmo.solto() && !ouvindo) { ligaRitmo(false); if (!$('#pad').hidden) { toques = []; ritmo.cala(true); } } } // o vídeo começou: os dois andam juntos
// Tocar no metrônomo liga e abre as opções. No celular em pé, abre também o painel, e desligar devolve o espaço para a letra
let abriu = false; function opcoes(sim) { $('#ritmo').hidden = !sim; const o = $('#ouve').classList; o.remove('recolhido'); if (empe.matches) { if (sim && !o.contains('aberto')) { abriu = true; o.add('aberto'); } else if (!sim && abriu) { abriu = false; o.remove('aberto'); } diRecolhe(); } }
const mudaBpm = v => { musica.bpm = String(v); guarda(); poeRitmo(); pintaRitmo(); cabeca(musica); pinta(); };
$('#metro').onclick = () => { largaSinca(); if (soa()) { ritmo.desliga(); opcoes(false); } else { ligaRitmo(!tocaVideo()); opcoes(true); } pintaRitmo(); };
$('#acertos').onclick = () => { $('#ritmo').hidden = !$('#ritmo').hidden; pintaRitmo(); };
// Depois de sincar, a batida já está certa: o toque só escolhe qual delas é o tempo 1, porque a mão atrasa e a conta não. Quem insiste no mesmo lugar, longe da batida, manda
let teimou = null; function escolheUm(t) {
  if (!musica.sincado || !musica.uns?.length) return null; const P = 60 / (bpmDe(musica) || 80), l = grade(musica.uns, bpmDe(musica) || 80, 1)(t - P, t + P), h = l.map(x => x[0]).sort((a, b) => Math.abs(a - t + .03) - Math.abs(b - t + .03))[0], e = t - h; if (h === undefined) return null;
  const longe = Math.abs(e) > .04 && teimou && t - teimou[0] < 12 && t > teimou[0] && Math.abs(e - teimou[1]) < .045; teimou = [t, e]; if (longe) { delete musica.sincado; return null; } return Math.round(h * 1000) / 1000;
}
const acerta = () => { const b = $('#acerta'); b.classList.remove('foi'); void b.offsetWidth; b.classList.add('foi'); if (ritmo.solto()) return ritmo.acerta1(); const t = ritmo.agora(); if (t == null) return pintaRitmo('Dê play no vídeo e toque aqui bem no tempo 1.'); const h = escolheUm(t); musica.uns = h === null ? marcaUm(musica.uns, t, bpmDe(musica) || 80) : [h]; guarda(); poeRitmo(); pintaRitmo('Pronto. Guardado para esta música.'); };
let dedo = 0; $('#acerta').onpointerdown = e => { if (e.button) return; dedo = Date.now(); acerta(); }; $('#acerta').onclick = () => { if (Date.now() - dedo > 700) acerta(); }; // no toque vale a hora em que o dedo encosta
const empurra = s => { if (musica.uns?.length && !ritmo.solto()) { musica.uns = musica.uns.map(u => Math.round((u + s) * 1000) / 1000); guarda(); poeRitmo(); } else ritmo.empurra(s); }; $('#antes').onclick = () => empurra(-.02); $('#depois').onclick = () => empurra(.02);
$('#bpmMenos').onclick = () => mudaBpm(Math.max(30, Math.round(bpmDe(musica) || 80) - 1)); $('#bpmMais').onclick = () => mudaBpm(Math.min(300, Math.round(bpmDe(musica) || 80) + 1)); $('#bpmMeio').onclick = () => { if (musica.p?.bpm) mudaBpm(musica.p.bpm); };
for (const [id, f] of [['#metade', .5], ['#dobro', 2]]) $(id).onclick = () => mudaBpm(Math.round((bpmDe(musica) || 80) * f * 100) / 100);

/* Sincar: a pessoa bate na tela, ou o app ouve a música pelo microfone. Dos dois sai o BPM e o lugar do tempo 1; a pulsação é uma só, do começo ao fim */
let ouvindo = 0, toques = [], calma = 0;
function largaSinca() { ouvindo = 0; clearTimeout(calma); toques = []; $('#pad').hidden = true; $('#bate').setAttribute('aria-pressed', false); $('#ouve1').textContent = 'Ouvir a música'; $('#ouve1').setAttribute('aria-pressed', false); if (ritmo.ligado()) ritmo.cala(false); }
function sincou({ bpm, um }, comp) {
  const mudou = Math.abs(bpm - (bpmDe(musica) || 0)) > .01; if (mudou) musica.bpm = String(bpm); if (comp) musica.comp = comp; if (ritmo.solto()) { guarda(); ritmo.entra(bpm, um); poeRitmo(); } else { musica.uns = marcaUm(mudou ? [] : musica.uns, um, bpm); musica.sincado = true; teimou = null; guarda(); poeRitmo(); }
  cabeca(musica); pinta(); pintaRitmo(`Pronto: ${String(bpm).replace('.', ',')} BPM. Guardado para esta música.`);
}
$('#bate').onclick = () => { const abre = $('#pad').hidden; largaSinca(); if (!abre) return pintaRitmo(); if (!soa()) ligaRitmo(!tocaVideo()); ritmo.cala(true); $('#pad').hidden = false; $('#padDiz').textContent = 'Bata aqui no tempo da música'; $('#bate').setAttribute('aria-pressed', true); pintaRitmo('Bata pelo menos 4 vezes.'); $('#pad').focus({ preventScroll: true }); };
function toque() {
  const t = ritmo.agora(), p = $('#pad'); if (t === null) { $('#padDiz').textContent = tocaVideo() ? 'Espere um instante' : 'Dê play no vídeo'; return; } if (toques.length && t < toques.at(-1)) toques = []; toques.push(t); p.classList.remove('foi'); void p.offsetWidth; p.classList.add('foi'); $('#padDiz').textContent = toques.length < 4 ? `Continue: ${toques.length}` : String(toques.length);
  clearTimeout(calma); calma = setTimeout(() => { const poucos = toques.length < 4, r = mede(toques, 0, bpmDe(musica)); if (!r) { toques = []; $('#padDiz').textContent = poucos ? 'Bata pelo menos 4 vezes' : 'Bata de novo, bem no tempo'; return; } largaSinca(); sincou(r); }, 2300);
}
$('#pad').onpointerdown = e => { if (!e.button) toque(); }; $('#pad').onkeydown = e => { if (e.key === 'Escape') { largaSinca(); pintaRitmo(); $('#bate').focus(); } if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); toque(); } };
$('#ouve1').onclick = async () => {
  const parar = !!ouvindo; largaSinca(); if (parar) return pintaRitmo(); const eu = ouvindo = Date.now(), m = musica, vivo = () => ouvindo === eu && musica === m; const sozinho = !comVideo(); ligaRitmo(sozinho); ritmo.cala(true); $('#ouve1').textContent = 'Parar de ouvir'; $('#ouve1').setAttribute('aria-pressed', true);
  try {
    const r = await ouveMusica({ relogio: ritmo, bpm: bpmDe(m), vivo, diz: t => { if (vivo()) pintaRitmo(t); }, async pronto() { if (sozinho) return true; for (let i = 0; i < 60 && vivo(); i++) { if (!tocaVideo() && i % 20 === 0) player?.playVideo?.(); if (tocaVideo() && ritmo.naHora(0) !== null && i > 9) return true; await new Promise(ok => setTimeout(ok, 100)); } return false; } }); if (!r || !vivo()) return;
    const uns = r.lista.flatMap(([, um], i) => um ? [i] : []), achou = mede(r.lista.map(x => x[0]), uns[uns.length >> 1] || 0, bpmDe(m), .0025); if (!achou) throw Object.assign(new Error('solto'), { explica: true, message: 'Não achei um tempo firme nesta parte. Tente em outra ou use Bater na tela.' });
    largaSinca(); sincou(achou, !m.comp && COMP.includes(r.tempos) ? r.tempos : 0);
  } catch (e) { if (!vivo()) return; if (!e.explica) console.warn(e); largaSinca(); pintaRitmo(e.explica ? e.message : 'Não consegui ouvir agora. Use Bater na tela.'); }
};
$('#forca').oninput = e => { forca = +e.target.value; e.target.style.setProperty('--n', forca / 100); ritmo.ajusta({ forca: 1.6 * (forca / 100) ** 2 }); }; $('#forca').onchange = () => { try { localStorage.setItem('ensaio-forca-metro', forca); } catch {} };

/* A cifra e a letra */
const NOTAS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']; let qual = 'cifra', meios = 0, inicio = 0; // meios: quanto a cifra andou desde o que está escrito; inicio: o quanto ela já abre andada
const meioTom = t => { const m = /^([A-G])([#b]?)/.exec(t || ''); return m ? ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? 11 : 0)) % 12 : -1; };
const menor = t => /^[A-G][#b]?m(?!aj)/.test(t || ''), tomEm = (t, n) => NOTAS[(meioTom(t) + n + 120) % 12] + (menor(t) ? 'm' : '');
const linhasDaCifra = (texto, de, para) => lerCifra(texto, de, para).flatMap(l => { const c = l.k === 'acordes' && /^\s*\[([^\]]+)\]\s*(\S.*)$/.exec(l.t); return c ? [{ k: 'parte', t: c[1] }, { k: 'acordes', t: c[2] }] : [l]; });
function pintaTexto() { rota = null; desenhaTexto(); poeFim(); }
// A edição da pessoa fica em minhaCifra e minhaLetra, só no Ensaio RBK. O que veio do portal continua guardado como veio
const cifraDe = m => m.minhaCifra ?? m.cifra ?? '', letraDe = m => m.minhaLetra ?? m.letra ?? '';
function desenhaTexto() {
  const m = musica, cifra = cifraDe(m), letra = letraDe(m), temC = !!cifra, temL = !!letra; if (!temC) qual = 'letra'; else if (!temL) qual = 'cifra';
  $('#qual').hidden = !(temC && temL); $('#verCifra').setAttribute('aria-pressed', qual === 'cifra'); $('#verLetra').setAttribute('aria-pressed', qual === 'letra'); const f = $('#folha'), vendo = temC && qual === 'cifra'; $('#tons').hidden = !vendo; $('#rolagem').hidden = $('#tamanho').hidden = !temC && !temL; if (!temC && !temL) paraRola();
  if (!temC && !temL) { f.replaceChildren(cria('p', 'Esta música veio sem cifra e sem letra.', 'nota'), botao('Escrever ou colar a cifra', () => abreEdicao(), 'bt claro')); return; }
  if (!vendo) { f.replaceChildren(...letra.split('\n').map(l => cria('div', l.trim(), l.trim() ? '' : 'r-vazio'))); return; }
  const de = tomDaCifra(cifra), para = de ? tomEm(de, meios) : ''; const anda = meios - inicio; $('#tom').textContent = meioTom(m.tom) >= 0 ? tomEm(m.tom, anda) : para || 'Original'; $('#tomDiz').textContent = anda ? `Tom ${anda > 0 ? '+' : '−'}${Math.abs(anda)}` : 'Tom'; $('#original').setAttribute('aria-pressed', !anda); const dito = meioTom(m.tom) >= 0 ? tomEm(m.tom, anda) : para, lado = n => Math.abs(anda + n) > 11 ? null : dito ? tomEm(dito, n) : n < 0 ? '−' : '+'; vizinho($('#desce'), lado(-1), `Descer meio tom${dito ? `, para ${lado(-1)}` : ''}`); vizinho($('#sobe'), lado(1), `Subir meio tom${dito ? `, para ${lado(1)}` : ''}`);
  f.replaceChildren(...linhasDaCifra(cifra, de, meios ? para : de).map(l => {
    if (l.k === 'vazio') return cria('div', '', 'r-vazio'); if (l.k === 'parte') return cria('div', l.t, 'r-parte'); if (l.k !== 'par') return cria('div', l.t, l.k === 'acordes' ? 'r-soAc r-ac' : l.k === 'tab' ? 'r-tab' : '');
    const d = cria('div', '', 'r-par'); d.append(...l.p.map(p => { const s = cria('span'); s.append(...p.map(([a, t]) => { const x = cria('span'); x.append(cria('i', a, 'r-ac'), t || ' '); return x; })); return s; })); return d;
  }));
}
const mostra = q => { qual = q; pintaTexto(); $('#folha').scrollTop = 0; altura = null; }; $('#verCifra').onclick = () => mostra('cifra'); $('#verLetra').onclick = () => mostra('letra');
const sobe = n => { const a = Math.max(-11, Math.min(11, n)); meios = inicio + a; if (a) musica.sobe = a; else delete musica.sobe; guarda(); pintaTexto(); }; $('#desce').onclick = () => sobe(meios - inicio - 1); $('#sobe').onclick = () => sobe(meios - inicio + 1); $('#original').onclick = () => sobe(0);
const TAMANHOS = [15, 18, 21, 25]; let tamanho = le('ensaio-letra-repertorio', 1); const poeTamanho = () => $('#letra').style.setProperty('--letra', `${TAMANHOS[tamanho] || 18}px`); poeTamanho();
$('#tamanho').onclick = () => { const f = $('#folha'), parte = f.scrollTop / f.scrollHeight; tamanho = (tamanho + 1) % 4; poeTamanho(); f.scrollTop = parte * f.scrollHeight; altura = null; try { localStorage.setItem('ensaio-letra-repertorio', tamanho); } catch {} };
// No computador, o quadro das trilhas fica embaixo do vídeo; no celular, no fim do texto
const largo = matchMedia('(min-width:960px)'), quadroFim = $('#fim'), poeFim = () => (largo.matches ? $('#video') : $('#folha')).append(quadroFim); largo.onchange = poeFim;

/* A cifra anda no tempo da música: a linha na tela depende do ponto do vídeo, então ela para, volta e muda de velocidade junto com ele (anda.js).
   Sem o vídeo tocando, anda pelo BPM. Quem mexe no texto tem um tempo para olhar, e ela volta sozinha para o ponto da música. O acerto é pelo toque na linha cantada ou pelos botões de alinhar */
let rolando = 0, luz = null, rota = null, altura = null, junto = false, livre = 0, mexeu = 0, dedoNoTexto = false; // altura: onde a rolagem deixou o texto; junto: seguindo o vídeo; livre: o relógio de quem está sem vídeo
const ANDA = 1, LINHA = .3, ESPERA = 6000, velRola = () => musica?.anda || ANDA, vista = () => cifraDe(musica) && qual === 'cifra' ? 'c' : 'l'; // LINHA: a altura da tela em que a leitura fica
const linhasDaFolha = () => [...$('#folha').children].filter(x => x !== quadroFim), temTexto = x => !/r-(parte|vazio|soAc|tab)/.test(x.className);
function pegaRota() {
  if (rota) return rota; const l = linhasDaFolha(), d = player?.getDuration?.() || 0, cheias = l.map(x => /r-(parte|vazio)/.test(x.className) ? '' : 'x'), tempos = d ? musica.tempos?.[vista()] : null;
  return rota = { l, d, certa: !!tempos, ...caminho(cheias, d || cheias.filter(Boolean).length * 8 * 60 / (bpmDe(musica) || 80), tempos) };
}
const topoDa = n => { const { l } = pegaRota(), i = Math.max(0, Math.min(l.length - 1, Math.floor(n))), a = l[i].offsetTop, b = l[i + 1]?.offsetTop ?? a + l[i].offsetHeight; return a + (b - a) * Math.max(0, Math.min(1, n - i)); };
function linhaNaTela() { const { l } = pegaRota(), f = $('#folha'), y = f.scrollTop + f.clientHeight * LINHA; let i = l.findLastIndex(x => x.offsetTop <= y); i = Math.max(0, i); const a = l[i].offsetTop, b = l[i + 1]?.offsetTop ?? a + l[i].offsetHeight; return i + Math.max(0, Math.min(.99, (y - a) / (b - a || 1))); }
// Os tempos da letra desta gravação, uma vez por música. Se não achar, as linhas dividem a música por igual
const ESCOLHA = 2; /* muda quando a escolha da gravação melhora, e as músicas procuram de novo */ let procurando = null; async function procuraTempos(d) {
  const m = musica; if (!m || procurando === m || m.tempos?.v === ESCOLHA || !m.titulo || !(cifraDe(m) || letraDe(m))) return; procurando = m; rota = null;
  try { const todas = await gravacoes(m), cifra = cifraDe(m), letra = letraDe(m), texto = l => l.map(x => x.k === 'par' ? x.p.map(p => p.map(q => q[1]).join('')).join('') : x.k === 'letra' ? x.t : ''), acha = l => escolheTempos(l, todas, d) || undefined; if (!reps.some(r => r.musicas.includes(m))) return; if (cifra !== cifraDe(m) || letra !== letraDe(m)) { procurando = null; return; } const c = cifra ? acha(texto(linhasDaCifra(cifra))) : undefined, l = letra ? acha(letra.split('\n').map(x => x.trim())) : undefined; m.tempos = { v: ESCOLHA, ...c && { c }, ...l && { l } }; guarda(); if (m === musica) rota = null; } catch (e) { console.warn(e); } // sem internet: tenta na próxima vez
}
const numero = v => `${String(Math.round(v * 100) / 100).replace('.', ',')}×`;
function pintaRola() {
  const v = velRola(); $('#rolaNome').textContent = rolando ? 'Parar' : 'Rolar'; $('#rolaVel').textContent = numero(v); $('#rolagem').classList.toggle('anda', !!rolando); $('#rolagem').style.setProperty('--v', v - .5); const e = $('#rolaForca'); e.value = v; e.setAttribute('aria-valuetext', `${numero(v)}${v === 1 ? ', no tempo da música' : ''}`);
  $('#rola').title = 'Toque para a cifra andar com a música. Arraste para o lado para regular a velocidade';
}
function paraRola() { cancelAnimationFrame(rolando); rolando = 0; mexeu = 0; luz?.release?.().catch(() => {}); luz = null; $('.r-agora')?.classList.remove('r-agora'); pintaRola(); pintaAlinha(); }
const comVideoAndando = () => comVideo() && player?.getPlayerState?.() === 1;
function rola() {
  const f = $('#folha'); let antes = performance.now(); if (!pegaRota().pontos) return; junto = comVideoAndando(); mexeu = 0; altura = null; if (f.scrollTop >= f.scrollHeight - f.clientHeight - 2) f.scrollTop = 0; livre = f.scrollTop < 5 ? 0 : quando(pegaRota(), linhaNaTela());
  navigator.wakeLock?.request('screen').then(l => { if (rolando) luz = l; else l.release(); }).catch(() => {});
  if (!le('ensaio-viu-rolar', 0)) { try { localStorage.setItem('ensaio-viu-rolar', 1); } catch {} avisa('A cifra anda junto com a música. Para regular a velocidade, arraste o botão Rolar para o lado.'); }
  const passo = agoraMs => {
    const dt = Math.max(0, Math.min(.1, (agoraMs - antes) / 1000)), fim = f.scrollHeight - f.clientHeight, r = pegaRota(); antes = agoraMs; rolando = requestAnimationFrame(passo); if (!r.pontos) return paraRola(); if (!junto && comVideoAndando()) junto = true; if (!comVideo()) junto = false; pintaAlinha();
    if (altura !== null && Math.abs(f.scrollTop - altura) > 3) { mexeu = Date.now(); altura = f.scrollTop; if (!junto) livre = quando(r, linhaNaTela()); }
    if (dedoNoTexto || (junto && Date.now() - mexeu < ESPERA)) return;
    if (!junto) livre += dt * velRola(); const n = junto ? onde(r, naMusica(), musica.marcas?.[vista()], velRola()) : onde(r, livre), alvo = Math.max(0, Math.min(fim, topoDa(n) - f.clientHeight * LINHA)); if (altura === null) altura = f.scrollTop;
    altura += (alvo - altura) * (1 - Math.exp(-dt * 3)); if (Math.abs(alvo - altura) < .3) altura = alvo; f.scrollTop = altura;
    const marca = junto && (r.certa || musica.marcas?.[vista()]) ? r.l.slice(0, Math.max(0, Math.floor(n)) + 1).findLast(temTexto) : null, era = $('.r-agora'); if (marca !== era) { era?.classList.remove('r-agora'); marca?.classList.add('r-agora'); }
    if (!junto && livre > r.pontos.at(-1)[0] + 2) paraRola();
  }; rolando = requestAnimationFrame(passo); pintaRola();
}
{ const f = $('#folha'), solta = () => { dedoNoTexto = false; }; f.addEventListener('touchstart', () => { dedoNoTexto = true; }, { passive: true }); f.addEventListener('touchend', solta); f.addEventListener('touchcancel', solta); }
const naMusica = () => agora() + (musica.adianta || 0);
const marcaLinha = (linha, antes = 0) => { const v = vista(); lembra(); musica.marcas = { ...musica.marcas, [v]: marcaAqui(musica.marcas?.[v], Math.max(0, naMusica() - antes), linha) }; guarda(); mexeu = 0; altura = null; };
// Alinhar: o toque na linha que está sendo cantada, ou meio segundo para lá e para cá na música toda
let passos = [], cala = 0; const REACAO = .3; // o dedo chega um pouco depois da voz
const lembra = () => passos.push([musica.marcas, musica.adianta]), acertada = () => !!(musica?.adianta || Object.values(musica?.marcas || {}).some(x => x.length));
function dizAlinha(t = '') { clearTimeout(cala); $('#alinhaDiz').textContent = t || 'Saiu do ponto? Toque na linha cantada'; $('#desfaz').hidden = !acertada(); if (t) cala = setTimeout(dizAlinha, 3500); }
const pintaAlinha = () => { const on = !!rolando && junto; if ($('#alinha').hidden !== on) return; $('#alinha').hidden = !on; $('#folha').classList.toggle('acerta', on); dizAlinha(); };
const desloca = s => { lembra(); const v = Math.round(((musica.adianta || 0) + s) * 10) / 10; if (v) musica.adianta = v; else delete musica.adianta; guarda(); mexeu = 0; altura = null; dizAlinha(v ? `Marcação ${String(Math.abs(v)).replace('.', ',')} s ${v > 0 ? 'adiantada' : 'atrasada'}` : 'Marcação no tempo original'); }; $('#atrasa').onclick = () => desloca(-.5); $('#adianta').onclick = () => desloca(.5);
$('#desfaz').onclick = () => { const [m, a] = passos.pop() || []; if (m) musica.marcas = m; else delete musica.marcas; if (a) musica.adianta = a; else delete musica.adianta; guarda(); mexeu = 0; altura = null; dizAlinha(acertada() ? 'Último acerto desfeito' : 'Voltou ao original'); };
$('#folha').addEventListener('click', e => { if (!rolando || !junto || String(getSelection())) return; const i = linhasDaFolha().findIndex(x => x.contains(e.target)); if (i < 0) return; if (!temTexto(linhasDaFolha()[i])) return dizAlinha('Toque em uma linha com letra'); marcaLinha(i, comVideoAndando() ? REACAO : 0); dizAlinha('Pronto. Guardado para esta música.'); });
const poeVel = v => { musica.anda = Math.round(Math.max(.5, Math.min(1.5, v)) * 20) / 20; if (musica.anda === ANDA) delete musica.anda; pintaRola(); };
$('#rolaForca').oninput = e => poeVel(+e.target.value); $('#rolaForca').onchange = () => guarda();
// O botão é a própria régua: um toque liga e desliga, e arrastar para o lado regula a velocidade
{ const b = $('#rola'); let x0 = null, v0 = 1, puxou = false; b.onpointerdown = e => { if (e.button) return; x0 = e.clientX; v0 = velRola(); puxou = false; }; b.onpointermove = e => { if (x0 === null) return; const d = e.clientX - x0; if (!puxou && Math.abs(d) < 8) return; if (!puxou) b.setPointerCapture(e.pointerId); puxou = true; poeVel(v0 + d / b.clientWidth); }; b.onpointerup = b.onpointercancel = () => { x0 = null; if (puxou) guarda(); };
  b.onclick = () => { if (puxou) { puxou = false; return; } if (rolando) paraRola(); else rola(); }; }

/* A edição da letra e da cifra juntas, na mesma visão em que a música aparece (editaletra.js). Vale só no Ensaio RBK: nada vai para o portal.
   Mexe na cifra e leva a mudança para a letra. A mesma música em outro repertório, com o mesmo texto do portal, fica igual */
const CAMPOS = ['minhaCifra', 'minhaLetra', 'marcas', 'tempos'], poeCampos = (m, x) => { for (const k of CAMPOS) if (k in x) { if (x[k] === undefined) delete m[k]; else m[k] = x[k]; } };
const outrasDela = m => m.id ? reps.flatMap(r => r.musicas).filter(x => x !== m && x.id === m.id && (x.cifra || '') === (m.cifra || '') && (x.letra || '') === (m.letra || '')) : [], editada = m => m.minhaCifra !== undefined || m.minhaLetra !== undefined;
function herda(m) { if (editada(m)) return; const x = outrasDela(m).find(editada); if (!x) return; const { minhaCifra, minhaLetra } = x; mudaTexto(m, { minhaCifra, minhaLetra }); guarda(); }
const linhasDe = m => ({ c: cifraDe(m) ? linhasDaCifra(cifraDe(m)).map(l => JSON.stringify(l)) : [], l: letraDe(m).split('\n').map(x => x.trim()) });
// Troca o texto. O que estava marcado linha por linha anda junto quando entram ou saem linhas
function mudaTexto(m, x) {
  const antes = linhasDe(m); poeCampos(m, x); const depois = linhasDe(m); for (const k of ['c', 'l']) { const anda = desliza(antes[k], depois[k]); if (m.marcas?.[k]) m.marcas = { ...m.marcas, [k]: anda(m.marcas[k]) }; if (m.tempos?.[k]) m.tempos = { ...m.tempos, [k]: anda(m.tempos[k]) }; } rota = null;
}
let folhaAberta = null, tinhaCifra = false; const editando = () => editor.aberta(), noVideo = () => comVideo() && [1, 2].includes(player?.getPlayerState?.());
function folhaDela() {
  const m = musica, temC = !!cifraDe(m); let texto = cifraDe(m) || letraDe(m); const tom = tomDaCifra(texto) || (meioTom(m.tom) >= 0 ? /^[A-G][#b]?m?/.exec(m.tom)[0] : ''); if (tom && !temMarcaDeTom(texto)) texto = `[Tom ${tom}]\n${texto}`; // sem a marca, o tom sairia do primeiro acorde, que pode mudar
  const inteiro = texto, igual = temC && soLetra(texto).toLowerCase() === soLetra(letraDe(m)).toLowerCase(), comParte = /^\s*\[/m.test(letraDe(m)), semMarca = t => t.replace(/^\[Tom [^\]]*\]\n/, '');
  let avisou = false; const grava = x => { mudaTexto(m, x); for (const o of outrasDela(m)) mudaTexto(o, { minhaCifra: m.minhaCifra, minhaLetra: m.minhaLetra }); if (!guarda() && !avisou) { avisou = true; avisa('Este aparelho está sem espaço. A edição pode se perder ao fechar.'); } };
  const temAcordes = t => lerCifra(semMarca(t)).some(l => l.k === 'par' || l.k === 'acordes'), F = folhaDoTexto({
    texto: () => texto, tons() { const de = tomDaCifra(texto); return { de, para: de && meios ? tomEm(de, meios) : de }; },
    guarda(t) {
      texto = t; const volta = t === inteiro, vazia = !semMarca(t).trim(); if (vazia) return grava({ minhaCifra: m.cifra ? '' : undefined, minhaLetra: m.letra ? '' : undefined });
      if (!temC && !temAcordes(t)) return grava({ minhaCifra: undefined, minhaLetra: volta || semMarca(t) === m.letra ? undefined : semMarca(t) });
      grava({ minhaCifra: semMarca(t) === m.cifra || t === m.cifra ? undefined : t, ...(igual && letraDe(m) || !temC) && { minhaLetra: volta && !m.minhaLetra ? undefined : soLetra(t, !temC || comParte) } });
    },
    trocou(antes, depois) { if (temC && !igual && letraDe(m)) { const l = espelha(letraDe(m), antes, depois); if (l !== letraDe(m)) grava({ minhaLetra: l }); } },
    estado: () => ({ texto, ...Object.fromEntries(CAMPOS.map(k => [k, m[k]])) }), volta(s) { texto = s.texto; poeCampos(m, s); for (const o of outrasDela(m)) mudaTexto(o, { minhaCifra: s.minhaCifra, minhaLetra: s.minhaLetra }); rota = null; guarda(); },
  }); return F;
}
// Em que segundo do vídeo a linha i da folha é cantada: o contrário de anda.js, já com os acertos da pessoa
function horaDaLinha(i) {
  const d = player?.getDuration?.() || 0, v = cifraDe(musica) ? 'c' : 'l'; if (!d) return null; let n = 0; const cheias = []; let alvo = 0;
  for (const l of folhaAberta.cifra()) { if (l.i === i) alvo = n + (l.so && l.pre ? 1 : 0); if (l.so && l.pre) cheias.push(''); cheias.push(l.palavras || l.so || l.tipo === 'tab' ? 'x' : ''); n = cheias.length; }
  const r = caminho(cheias, d, musica.tempos?.[v]); if (!r) return null; let t = 0; while (t < d && onde(r, t, musica.marcas?.[v]) < alvo - .01) t += .25; return Math.max(0, t - (musica.adianta || 0));
}
const sabeTempo = () => { const v = cifraDe(musica) ? 'c' : 'l'; return !!(musica.tempos?.[v] || musica.marcas?.[v]?.length); };
const editor = editaLetra({ cria, botao: (t, classe, f, diz) => { const b = cria('button', t, classe, { type: 'button' }); b.onclick = f; if (diz) b.setAttribute('aria-label', diz); return b; }, app: {
  agora: () => null, mudo: () => !comVideo(), tocando: () => player?.getPlayerState?.() === 1, tocar: () => $('#toca').click(), volta5: () => $('#volta5').click(), desenho5: $('#volta5').innerHTML, segura() {}, rolagem() {}, remarca() {}, avisa, horaDe: horaDaLinha,
  vaiPara: t => { if (noVideo()) vaiPara(t); }, tocaDe(t) { if (!comVideo()) return; vaiPara(t); if (player?.getPlayerState?.() !== 1) player?.playVideo?.(); },
  nota: () => `${!comVideo() ? 'Toque na frase para mudar a letra e os acordes.' : `Toque na frase para ouvir${sabeTempo() ? '' : ' perto daquele trecho'}. Toque de novo para mudar a letra.`} Segure o acorde para arrastar. Muda só aqui, não no portal.`,
  pinta: () => editor.pinta($('#edicao')), fecha: () => fechaEdicao(true), tudo: textoInteiro, dizTudo: 'O texto inteiro' } });
function abreEdicao() {
  if (!musica || editando()) return; paraRola(); largaSinca(); tinhaCifra = !!cifraDe(musica); folhaAberta = folhaDela(); $('#ouve').classList.add('editaRep'); $('#edicao').hidden = false; $('#avisa').hidden = true; editor.abre(folhaAberta, { tudo: !cifraDe(musica) && !letraDe(musica) }); editor.pinta($('#edicao'));
}
function fechaEdicao(pedida) {
  if (!editando()) return; editor.sai(); folhaAberta = null; $('#ouve').classList.remove('editaRep'); $('#edicao').hidden = true; $('#edicao').replaceChildren(); if (!tinhaCifra) qual = 'cifra'; acertaTom(musica); pintaTexto(); altura = null; if (pedida) $('#corrige').focus({ preventScroll: true });
}
$('#corrige').onclick = () => abreEdicao();
// O texto inteiro de uma vez, para colar de outro lugar, e a volta ao que veio do portal
function textoInteiro(s, pronto) {
  const F = folhaAberta, m = musica, l = cria('label', 'Os acordes ficam na linha de cima da letra'), t = cria('textarea', '', '', { value: F.bruto(), spellcheck: false, wrap: 'off', placeholder: 'G        D\nEscreva ou cole aqui' }), antes = t.value; l.append(t);
  s.append(l, botao('Salvar', () => pronto(t.value === antes ? null : () => F.todo(t.value.replace(/\s+$/, '')))));
  if (editada(m)) s.append(botao(m.id ? 'Voltar ao que está no portal' : 'Voltar ao original', () => { const F0 = folhaAberta, e = F0.estado(); mudaTexto(m, { minhaCifra: undefined, minhaLetra: undefined }); for (const o of outrasDela(m)) mudaTexto(o, { minhaCifra: undefined, minhaLetra: undefined }); guarda(); fechaEdicao(true); avisa('A sua edição saiu', 'Desfazer', () => { if (editando()) fechaEdicao(); F0.volta(e); if (musica === m) { acertaTom(m); pintaTexto(); } }, 15000); }, 'pil'));
  if (!cifraDe(m) && !letraDe(m)) t.focus();
}

/* Uma música em estudo */
function cabeca(m) { $('#nome').textContent = m.titulo || 'Música sem nome'; $('#ficha').replaceChildren(...m.artista ? [cria('span', m.artista)] : [], ...m.tom ? [cria('i', `Tom ${m.tom}`)] : [], ...m.bpm ? [cria('i', `${String(m.bpm).replace('.', ',')} BPM`)] : []); }
function pintaTrilhas(m) {
  const s = separada(m), e = $('#trilhas'); e.replaceChildren(cria('b', s ? 'Os instrumentos desta música já estão separados' : 'Quer ouvir cada instrumento?'), cria('p', s ? 'Abra para abaixar a voz, isolar um instrumento e mudar o tom do som.' : 'Abaixar a voz ou isolar um instrumento só funciona com o arquivo da música, em MP3 ou outro formato. O YouTube não permite fazer isso com o vídeo.', 'nota'), cria('a', s ? 'Abrir as trilhas' : 'Separar com o meu arquivo', 'bt claro', { href: s ? `./#abre=${encodeURIComponent(s.id)}` : './' }));
}
const acertaTom = m => { const cifra = cifraDe(m), de = cifra ? tomDaCifra(cifra) : ''; inicio = m.tom && de && meioTom(m.tom) >= 0 ? ((meioTom(m.tom) + (menor(m.tom) ? 3 : 0) - meioTom(de) - (menor(de) ? 3 : 0) + 18) % 12) - 6 : 0; meios = inicio + (m.sobe || 0); }; // a cifra já abre no tom do repertório
function estuda(m) {
  fechaEdicao(); herda(m); paraRola(); largaSinca(); ritmo.desliga(); opcoes(false); musica = m; passos = []; if (Object.values(m.marcas || {}).flat().some(x => !Number.isInteger(x[1]))) { delete m.marcas; guarda(); } /* sobra do antigo "Seguir daqui", que marcava sem a pessoa querer */ acertaTom(m); qual = 'cifra'; $('#ouve').hidden = false; $('#folha').scrollTop = 0; cabeca(m); pintaTexto(); pintaTrilhas(m); pinta(); scrollTo(0, 0); $('#video').scrollTop = 0; $('#nome').focus({ preventScroll: true }); registra('estudou', [m.titulo, m.artista].filter(Boolean).join(' - ')); abreVideo(m); pintaRitmo(); pintaRola();
  if ((cifraDe(m) || letraDe(m)) && !le('ensaio-viu-lapis', 0)) { try { localStorage.setItem('ensaio-viu-lapis', 1); } catch {} avisa('Novo: o lápis ao lado do nome edita a letra e a cifra.'); }
}
// O portal mudou a música que está aberta. O vídeo só troca se nada estiver tocando
let videoNaTela = ''; function refaz() { if (editando()) return cabeca(musica); const m = musica, y = $('#folha').scrollTop; acertaTom(m); cabeca(m); pintaTexto(); $('#folha').scrollTop = y; poeRitmo(); pintaRitmo(); if (m.video !== videoNaTela && player?.getPlayerState?.() !== 1) abreVideo(m); }
function fechaMusica() { fechaEdicao(); paraRola(); largaSinca(); ritmo.desliga(); largaVideo(); musica = null; $('#ouve').hidden = true; }
$('#volta').onclick = () => { fechaMusica(); pinta(); };
// O voltar do Android fecha a edição, depois a música, depois o repertório; só então sai desta tela
const conferaVoltar = voltar([{ aberta: () => !!aberto, fecha() { aberto = null; fechaMusica(); pinta(); } }, { aberta: () => !$('#ouve').hidden, fecha: () => $('#volta').click() }, { aberta: () => editando(), fecha: () => fechaEdicao(true) }]);
new MutationObserver(() => conferaVoltar()).observe($('#ouve'), { attributeFilter: ['hidden', 'class'] });
addEventListener('keydown', e => { if (!musica || !player || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('button,a,input,label,textarea,summary,dialog,#folha')) return; if (e.key === ' ') { e.preventDefault(); $('#toca').click(); } if (e.key === 'ArrowLeft') vaiPara(agora() - 5); if (e.key === 'ArrowRight') vaiPara(agora() + 5); });
pinta(); document.documentElement.dataset.pronto = '1';
