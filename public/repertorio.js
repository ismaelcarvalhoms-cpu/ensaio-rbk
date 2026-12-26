// Repertórios: traz uma lista de músicas (foto, PDF, texto ou o portal) e ajuda a tirar cada uma com o vídeo oficial do YouTube, a cifra e a letra.
// O vídeo toca no player do próprio YouTube, sem nada por cima e sem mexer no som: as regras dele não deixam baixar, separar nem alterar o áudio.
// Esta página fica fora do index.html porque a proteção que acelera a separação (COEP) bloqueia o player.
import { cria, pede, explica, campo, formulario, convidado, temPortal, registra } from './acesso.js';
import { leLista, dosArquivos, idVideo, linkVideo } from './lista.js';
import { lerCifra, tomDaCifra } from './cifrada.js';
import { junta, tirou } from './ligado.js';
import { metronomo, marcaUm } from './ritmo.js';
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
let sumir = 0; const avisa = t => { const a = $('#avisa'); a.children[0].textContent = t; a.hidden = false; clearTimeout(sumir); sumir = setTimeout(() => { a.hidden = true; }, 8000); }; $('#avisa button').onclick = () => { $('#avisa').hidden = true; };

/* A lista */
function pinta() {
  const e = $('#escolhe'), u = cria('ul', '', 'lista'), rola = e.scrollTop; if (!aberto) {
    e.replaceChildren(botao('Trazer repertório', folhaTrazer), ...reps.length ? [cria('h2', 'Seus repertórios'), u, cria('p', 'Ficam guardados neste aparelho.', 'nota')] : [cria('p', 'Traga a lista de músicas em foto, PDF ou texto. Em cada uma, você toca o vídeo, repete o trecho difícil e acompanha a cifra.', 'nota')]);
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
  op.append(l, botao('Colar ou escrever a lista', folhaTexto, 'bt claro'), ...temPortal() ? [botao('Trazer direto do portal Ágape Music', folhaPortal, 'doPortal')] : []);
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
    onReady() { clearTimeout(demora); if (!vale()) return; $('#diz').textContent = ''; temVideo(true); trocaRitmo(); if (!m.titulo) { m.titulo = String(player.getVideoData?.().title || '').slice(0, 90); if (m.titulo) { guarda(); cabeca(m); pinta(); } } laco = m.laco ? { ...m.laco } : {}; pintaLaco(); pintaVel(); pintaRola(); relogio = setInterval(anda, 100); },
    onStateChange(e) { if (!vale()) return; botaoToca(e.data === YT.PlayerState.PLAYING); if (e.data !== YT.PlayerState.PLAYING) ritmo.zera(); }, onPlaybackRateChange() { if (vale()) pintaVel(); },
    onError(e) { clearTimeout(demora); if (vale()) semPlayer([101, 150, 153].includes(e.data) ? 'O dono deste vídeo não deixa tocar fora do YouTube. ' : 'Este vídeo não abriu. Ele pode ter saído do ar. ', m); }
  } });
}
const agora = () => player?.getCurrentTime?.() || 0, vaiPara = s => { ritmo.zera(); player?.seekTo?.(Math.max(0, s), true); };
let arrasta = false; function poeTempo(t, d) { const e = $('#tempo'); e.max = d || 1; if (!arrasta) e.value = t; e.style.setProperty('--pos', `${d ? e.value / d * 100 : 0}%`); $('#hora').textContent = minutos(+e.value); $('#dura').textContent = minutos(d); }
function anda() {
  const t = agora(); poeTempo(t, player?.getDuration?.() || 0);
  if (laco.a != null && laco.b != null && t >= laco.b && player.getPlayerState() === YT.PlayerState.PLAYING) vaiPara(laco.a);
}
$('#tempo').oninput = e => { arrasta = true; $('#hora').textContent = minutos(+e.target.value); e.target.style.setProperty('--pos', `${e.target.value / e.target.max * 100}%`); }; $('#tempo').onchange = e => { arrasta = false; vaiPara(+e.target.value); };
const pintaVel = () => { const v = player?.getPlaybackRate?.() || 1; $('#vel').textContent = `${Math.round(v * 100)}%`; $('#normal').setAttribute('aria-pressed', v === 1); };
function pintaLaco() {
  const { a, b } = laco, tem = a != null, cheio = tem && b != null, e = $('#laco'), d = $('#lacoDiz'); e.children[1].textContent = cheio ? 'Parar' : tem ? 'Fim' : 'Repetir'; e.title = tem ? '' : 'Repetir um trecho: toque no começo e depois no fim'; e.setAttribute('aria-pressed', tem);
  d.hidden = !tem; d.textContent = cheio ? `Repetindo de ${minutos(a)} a ${minutos(b)}` : tem ? `Começa em ${minutos(a)}. Toque em Fim para repetir.` : '';
}
const guardaLaco = () => { pintaLaco(); if (!musica) return; if (laco.b != null) musica.laco = { ...laco }; else delete musica.laco; guarda(); };
$('#toca').onclick = () => { ritmo.ligado() && ritmo.acorda(); player?.getPlayerState?.() === 1 ? player.pauseVideo() : player?.playVideo?.(); };
$('#volta5').onclick = () => vaiPara(agora() - 5); $('#avanca5').onclick = () => vaiPara(agora() + 5);
$('#laco').onclick = () => { const t = agora(); if (laco.a == null) laco = { a: t }; else if (laco.b != null) laco = {}; else if (t - laco.a > 1) { laco.b = t; vaiPara(laco.a); } else laco = { a: t }; guardaLaco(); };
const passoVel = s => { const l = player?.getAvailablePlaybackRates?.() || [1], v = player?.getPlaybackRate?.() || 1, n = l[Math.max(0, Math.min(l.length - 1, l.indexOf(v) + s))]; player?.setPlaybackRate?.(n); };
$('#lento').onclick = () => passoVel(-1); $('#rapido').onclick = () => passoVel(1); $('#normal').onclick = () => player?.setPlaybackRate?.(1);
const recolhe = sim => { $('#ouve').classList.toggle('recolhido', sim); $(sim ? '#reabre' : '#recolhe').focus({ preventScroll: true }); }; // No celular em pé o painel começa fechado, só com o essencial, e este botão abre o resto
const empe = matchMedia('(max-width:959px) and (min-height:501px)'), diRecolhe = () => { const b = $('#recolhe'), t = !empe.matches ? 'Recolher os controles' : $('#ouve').classList.contains('aberto') ? 'Mostrar menos controles' : 'Mostrar mais controles'; b.title = t; b.setAttribute('aria-label', t); }; empe.onchange = () => { $('#ouve').classList.remove('recolhido'); diRecolhe(); }; diRecolhe();
$('#recolhe').onclick = () => { if (!empe.matches) return recolhe(true); $('#ouve').classList.toggle('aberto'); diRecolhe(); }; $('#reabre').onclick = () => recolhe(false);
$('[data-passos]').onclick = e => e.currentTarget.setAttribute('aria-expanded', $('#passos').classList.toggle('abre'));

/* O metrônomo: toca no BPM do repertório, para e volta junto com o vídeo e segue a velocidade dele */
let bateu = 0, forca = le('ensaio-forca-metro', 80); const COMP = [4, 3, 6, 2], ritmo = metronomo({ tocando: () => player?.getPlayerState?.() === 1, hora: agora, vel: () => player?.getPlaybackRate?.() || 1 }, () => { const b = $('#metro'); b.classList.add('bate'); clearTimeout(bateu); bateu = setTimeout(() => b.classList.remove('bate'), 90); });
const bpmDe = m => { const n = parseFloat(String(m?.bpm || '').replace(',', '.')); return n >= 30 && n <= 300 ? n : 0; }, comVideo = () => !$('#ouve').classList.contains('semVideo'), poeRitmo = () => ritmo.ajusta({ bpm: bpmDe(musica) || 80, comp: musica.comp || 4, uns: musica.uns, forca: 1.6 * (forca / 100) ** 2 });
function pintaRitmo(diz) {
  const m = musica, on = ritmo.ligado(), n = bpmDe(m), b = $('#metro'), solto = !comVideo(); if (!m) return; b.setAttribute('aria-pressed', on); $('#bpm').textContent = n || ''; b.title = n ? `${n} BPM` : 'Sem BPM no repertório'; b.setAttribute('aria-label', `Metrônomo. ${b.title}`);
  $('#acertos').disabled = !on; if (!on) { $('#ritmo').hidden = true; } $('#acertos').setAttribute('aria-expanded', !$('#ritmo').hidden);
  $('#bpmVal').textContent = n || 80; $('#compasso').textContent = m.comp === 6 ? '6/8' : `${m.comp || 4}/4`; const doPortal = m.p?.bpm; $('#bpmMeio').setAttribute('aria-pressed', !doPortal || doPortal === m.bpm); $('#bpmDiz').textContent = doPortal && doPortal !== m.bpm ? `Portal: ${doPortal}` : 'BPM';
  $('#acerta').textContent = m.uns?.length && !solto ? 'Acertar o 1 de novo' : 'Acertar o 1'; $('#forca').value = forca; $('#forca').style.setProperty('--pos', `${forca}%`);
  $('#ritmoDiz').textContent = diz || (solto ? 'Sem o vídeo, o metrônomo toca sozinho.' : m.uns?.length ? 'Se sair do tempo mais adiante, toque de novo no 1.' : 'Com o vídeo tocando, toque no botão bem no tempo 1.');
}
function trocaRitmo() { if (!musica) return; if (ritmo.ligado() && ritmo.solto() === comVideo()) { poeRitmo(); ritmo.liga(!comVideo()); poeRitmo(); } pintaRitmo(); }
const mudaBpm = v => { musica.bpm = String(v); guarda(); poeRitmo(); pintaRitmo(); cabeca(musica); pinta(); };
$('#metro').onclick = () => { if (ritmo.ligado()) ritmo.desliga(); else { poeRitmo(); ritmo.liga(!comVideo()); poeRitmo(); $('#ritmo').hidden = !!musica.uns?.length || (!largo.matches && !empe.matches); } pintaRitmo(); };
$('#acertos').onclick = () => { $('#ritmo').hidden = !$('#ritmo').hidden; pintaRitmo(); };
const acerta = () => { const b = $('#acerta'); b.classList.remove('foi'); void b.offsetWidth; b.classList.add('foi'); if (ritmo.solto()) return ritmo.acerta1(); const t = ritmo.agora(); if (t == null) return pintaRitmo('Dê play no vídeo e toque aqui bem no tempo 1.'); musica.uns = marcaUm(musica.uns, t, bpmDe(musica) || 80); guarda(); poeRitmo(); pintaRitmo('Pronto. Guardado para esta música.'); };
let dedo = 0; $('#acerta').onpointerdown = e => { if (e.button) return; dedo = Date.now(); acerta(); }; $('#acerta').onclick = () => { if (Date.now() - dedo > 700) acerta(); }; // no toque vale a hora em que o dedo encosta
const empurra = s => { if (musica.uns?.length && !ritmo.solto()) { musica.uns = musica.uns.map(u => Math.round((u + s) * 1000) / 1000); guarda(); poeRitmo(); } else ritmo.empurra(s); }; $('#antes').onclick = () => empurra(-.02); $('#depois').onclick = () => empurra(.02);
$('#bpmMenos').onclick = () => mudaBpm(Math.max(30, (bpmDe(musica) || 80) - 1)); $('#bpmMais').onclick = () => mudaBpm(Math.min(300, (bpmDe(musica) || 80) + 1)); $('#bpmMeio').onclick = () => { if (musica.p?.bpm) mudaBpm(musica.p.bpm); };
$('#compasso').onclick = () => { musica.comp = COMP[(COMP.indexOf(musica.comp || 4) + 1) % 4]; guarda(); poeRitmo(); pintaRitmo(); };
$('#forca').oninput = e => { forca = +e.target.value; e.target.style.setProperty('--pos', `${forca}%`); ritmo.ajusta({ forca: 1.6 * (forca / 100) ** 2 }); }; $('#forca').onchange = () => { try { localStorage.setItem('ensaio-forca-metro', forca); } catch {} };

/* A cifra e a letra */
const NOTAS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']; let qual = 'cifra', meios = 0, inicio = 0; // meios: quanto a cifra andou desde o que está escrito; inicio: o quanto ela já abre andada
const meioTom = t => { const m = /^([A-G])([#b]?)/.exec(t || ''); return m ? ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? 11 : 0)) % 12 : -1; };
const menor = t => /^[A-G][#b]?m(?!aj)/.test(t || ''), tomEm = (t, n) => NOTAS[(meioTom(t) + n + 120) % 12] + (menor(t) ? 'm' : '');
function pintaTexto() { desenhaTexto(); poeFim(); }
function desenhaTexto() {
  const m = musica, temC = !!m.cifra, temL = !!m.letra; if (!temC) qual = 'letra'; else if (!temL) qual = 'cifra';
  $('#qual').hidden = !(temC && temL); $('#verCifra').setAttribute('aria-pressed', qual === 'cifra'); $('#verLetra').setAttribute('aria-pressed', qual === 'letra'); const f = $('#folha'), vendo = temC && qual === 'cifra'; $('#tons').hidden = !vendo; $('#rolagem').hidden = $('#tamanho').hidden = !temC && !temL; if (!temC && !temL) paraRola();
  if (!temC && !temL) { f.replaceChildren(cria('p', 'Esta música veio sem cifra e sem letra.', 'nota')); return; }
  if (!vendo) { f.replaceChildren(...m.letra.split('\n').map(l => cria('div', l.trim(), l.trim() ? '' : 'r-vazio'))); return; }
  const de = tomDaCifra(m.cifra), para = de ? tomEm(de, meios) : ''; const anda = meios - inicio; $('#tom').textContent = meioTom(m.tom) >= 0 ? tomEm(m.tom, anda) : para || 'Original'; $('#tomDiz').textContent = anda ? `Tom ${anda > 0 ? '+' : '−'}${Math.abs(anda)}` : 'Tom'; $('#original').setAttribute('aria-pressed', !anda);
  f.replaceChildren(...lerCifra(m.cifra, de, meios ? para : de).flatMap(l => { const c = l.k === 'acordes' && /^\s*\[([^\]]+)\]\s*(\S.*)$/.exec(l.t); return c ? [{ k: 'parte', t: c[1] }, { k: 'acordes', t: c[2] }] : [l]; }).map(l => {
    if (l.k === 'vazio') return cria('div', '', 'r-vazio'); if (l.k === 'parte') return cria('div', l.t, 'r-parte'); if (l.k !== 'par') return cria('div', l.t, l.k === 'acordes' ? 'r-soAc r-ac' : l.k === 'tab' ? 'r-tab' : '');
    const d = cria('div', '', 'r-par'); d.append(...l.p.map(p => { const s = cria('span'); s.append(...p.map(([a, t]) => { const x = cria('span'); x.append(cria('i', a, 'r-ac'), t || ' '); return x; })); return s; })); return d;
  }));
}
const mostra = q => { qual = q; paraRola(); pintaTexto(); $('#folha').scrollTop = 0; }; $('#verCifra').onclick = () => mostra('cifra'); $('#verLetra').onclick = () => mostra('letra');
const sobe = n => { const a = Math.max(-11, Math.min(11, n)); meios = inicio + a; if (a) musica.sobe = a; else delete musica.sobe; guarda(); pintaTexto(); }; $('#desce').onclick = () => sobe(meios - inicio - 1); $('#sobe').onclick = () => sobe(meios - inicio + 1); $('#original').onclick = () => sobe(0);
const TAMANHOS = [15, 18, 21, 25]; let tamanho = le('ensaio-letra-repertorio', 1); const poeTamanho = () => $('#folha').style.setProperty('--letra', `${TAMANHOS[tamanho] || 18}px`); poeTamanho();
$('#tamanho').onclick = () => { const f = $('#folha'), onde = f.scrollTop / f.scrollHeight; tamanho = (tamanho + 1) % 4; poeTamanho(); f.scrollTop = onde * f.scrollHeight; try { localStorage.setItem('ensaio-letra-repertorio', tamanho); } catch {} };
// No computador, o quadro das trilhas fica embaixo do vídeo; no celular, no fim do texto
const largo = matchMedia('(min-width:960px)'), quadroFim = $('#fim'), poeFim = () => (largo.matches ? $('#video') : $('#folha')).append(quadroFim); largo.onchange = poeFim;

/* A rolagem sozinha, com a velocidade guardada em cada música. Quem mexe no texto manda, e ela continua de onde a pessoa deixou */
let rolando = 0, solta = 0, luz = null; const velRola = () => musica?.rola || velBoa();
function velBoa() { const f = $('#folha'), d = player?.getDuration?.() || 0, h = f.scrollHeight - f.clientHeight; return d > 30 && h > 0 ? Math.max(1, Math.min(12, Math.round((h / d - 4) / 5))) : 3; } // chega ao fim da cifra perto do fim do vídeo
const pintaRola = () => { $('#rolaNome').textContent = rolando ? 'Parar' : 'Rolar'; $('#rolaVel').textContent = `Velocidade ${velRola()}`; $('#rolagem').classList.toggle('anda', !!rolando); };
function paraRola() { cancelAnimationFrame(rolando); rolando = 0; luz?.release?.().catch(() => {}); luz = null; pintaRola(); }
function rola() {
  const f = $('#folha'); if (f.scrollTop >= f.scrollHeight - f.clientHeight - 2) f.scrollTop = 0; let y = f.scrollTop, antes = performance.now(); if (!musica.rola) musica.rola = velBoa(); navigator.wakeLock?.request('screen').then(l => { if (rolando) luz = l; else l.release(); }).catch(() => {});
  const passo = t => { const fim = f.scrollHeight - f.clientHeight; if (Date.now() < solta || Math.abs(f.scrollTop - y) > 3) y = f.scrollTop; else { y += Math.min(100, t - antes) / 1000 * (4 + velRola() * 5); f.scrollTop = y; } antes = t; if (y >= fim - 1) return paraRola(); rolando = requestAnimationFrame(passo); }; rolando = requestAnimationFrame(passo); pintaRola();
}
for (const e of ['touchmove', 'wheel', 'touchstart']) $('#folha').addEventListener(e, () => { solta = Date.now() + 500; }, { passive: true });
$('#rola').onclick = () => rolando ? paraRola() : rola(); const mudaRola = n => { musica.rola = Math.max(1, Math.min(12, velRola() + n)); guarda(); pintaRola(); }; $('#rolaMenos').onclick = () => mudaRola(-1); $('#rolaMais').onclick = () => mudaRola(1);

/* Uma música em estudo */
function cabeca(m) { $('#nome').textContent = m.titulo || 'Música sem nome'; $('#ficha').replaceChildren(...m.artista ? [cria('span', m.artista)] : [], ...m.tom ? [cria('i', `Tom ${m.tom}`)] : [], ...m.bpm ? [cria('i', `${m.bpm} BPM`)] : []); }
function pintaTrilhas(m) {
  const s = separada(m), e = $('#trilhas'); e.replaceChildren(cria('b', s ? 'Os instrumentos desta música já estão separados' : 'Quer ouvir cada instrumento?'), cria('p', s ? 'Abra para abaixar a voz, isolar um instrumento e mudar o tom do som.' : 'Abaixar a voz ou isolar um instrumento só funciona com o arquivo da música, em MP3 ou outro formato. O YouTube não permite fazer isso com o vídeo.', 'nota'), cria('a', s ? 'Abrir as trilhas' : 'Separar com o meu arquivo', 'bt claro', { href: s ? `./#abre=${encodeURIComponent(s.id)}` : './' }));
}
const acertaTom = m => { const de = m.cifra ? tomDaCifra(m.cifra) : ''; inicio = m.tom && de && meioTom(m.tom) >= 0 ? ((meioTom(m.tom) + (menor(m.tom) ? 3 : 0) - meioTom(de) - (menor(de) ? 3 : 0) + 18) % 12) - 6 : 0; meios = inicio + (m.sobe || 0); }; // a cifra já abre no tom do repertório
function estuda(m) {
  paraRola(); ritmo.desliga(); musica = m; acertaTom(m); qual = 'cifra'; $('#ouve').hidden = false; $('#folha').scrollTop = 0; cabeca(m); pintaTexto(); pintaTrilhas(m); pinta(); scrollTo(0, 0); $('#video').scrollTop = 0; $('#nome').focus({ preventScroll: true }); registra('estudou', [m.titulo, m.artista].filter(Boolean).join(' - ')); abreVideo(m); pintaRitmo(); pintaRola();
}
// O portal mudou a música que está aberta. O vídeo só troca se nada estiver tocando
let videoNaTela = ''; function refaz() { const m = musica, y = $('#folha').scrollTop; acertaTom(m); cabeca(m); pintaTexto(); $('#folha').scrollTop = y; poeRitmo(); pintaRitmo(); if (m.video !== videoNaTela && player?.getPlayerState?.() !== 1) abreVideo(m); }
function fechaMusica() { paraRola(); ritmo.desliga(); largaVideo(); musica = null; $('#ouve').hidden = true; }
$('#volta').onclick = () => { fechaMusica(); pinta(); };
addEventListener('keydown', e => { if (!musica || !player || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('button,a,input,label,textarea,summary,dialog,#folha')) return; if (e.key === ' ') { e.preventDefault(); $('#toca').click(); } if (e.key === 'ArrowLeft') vaiPara(agora() - 5); if (e.key === 'ArrowRight') vaiPara(agora() + 5); });
pinta(); document.documentElement.dataset.pronto = '1';
