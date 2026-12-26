// Repertórios: traz uma lista de músicas (foto, PDF, texto ou o portal) e ajuda a tirar cada uma com o vídeo oficial do YouTube, a cifra e a letra.
// O vídeo toca no player do próprio YouTube, sem nada por cima e sem mexer no som: as regras dele não deixam baixar, separar nem alterar o áudio.
// Esta página fica fora do index.html porque a proteção que acelera a separação (COEP) bloqueia o player.
import { cria, pede, explica, campo, formulario, convidado, temPortal, registra } from './acesso.js';
import { leLista, dosArquivos, idVideo, linkVideo } from './lista.js';
import { lerCifra, tomDaCifra } from './cifrada.js';
const $ = s => document.querySelector(s), CHAVE = 'ensaio-repertorios';
if (convidado()) location.replace('./');
const le = (k, v) => { try { return JSON.parse(localStorage.getItem(k)) ?? v; } catch { return v; } };
let reps = le(CHAVE, []); if (!Array.isArray(reps)) reps = [];
let aberto = null, musica = null; // o repertório e a música na tela
const guarda = () => { try { localStorage.setItem(CHAVE, JSON.stringify(reps)); return true; } catch { return false; } };
addEventListener('storage', e => { if (e.key === CHAVE) { reps = le(CHAVE, []); aberto = reps.find(r => r.id === aberto?.id) || null; pinta(); } });
const minutos = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`, quantas = n => `${n} ${n === 1 ? 'música' : 'músicas'}`, dia = d => d ? new Date(`${d}T12:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : '';
const botao = (t, f, classe = 'bt') => { const b = cria('button', t, classe, { type: 'button' }); b.onclick = f; return b; };
const plano = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const separada = m => { const t = plano(m.titulo); return t.length > 2 && le('ensaio-musicas', []).find(x => plano(x.nome) === t && (!m.artista || !x.artista || plano(x.artista).includes(plano(m.artista)) || plano(m.artista).includes(plano(x.artista)))); };

/* A lista */
function pinta() {
  const e = $('#escolhe'), u = cria('ul', '', 'lista'); if (!aberto) {
    e.replaceChildren(botao('Trazer repertório', folhaTrazer), ...reps.length ? [cria('h2', 'Seus repertórios'), u, cria('p', 'Ficam guardados neste aparelho.', 'nota')] : [cria('p', 'Traga a lista de músicas em foto, PDF ou texto. Em cada uma, você toca o vídeo, repete o trecho difícil e acompanha a cifra.', 'nota')]);
    u.append(...reps.map(r => { const li = cria('li'), a = botao('', () => { aberto = r; pinta(); }, 'abre'), x = cria('button', 'Apagar'); a.append(cria('b', r.nome), cria('small', [dia(r.data), quantas(r.musicas.length)].filter(Boolean).join(' · ')));
      let certo = 0; x.setAttribute('aria-label', `Apagar: ${r.nome}`); x.onclick = () => { if (!certo) { x.textContent = 'Apagar mesmo?'; certo = setTimeout(() => { certo = 0; x.textContent = 'Apagar'; }, 4000); return; } clearTimeout(certo); reps = reps.filter(y => y !== r); guarda(); pinta(); }; li.append(a, x); return li; })); return;
  }
  let bloco = ''; for (const m of aberto.musicas) {
    if (m.bloco && m.bloco !== bloco) u.append(cria('li', bloco = m.bloco, 'bloco'));
    const li = cria('li'), a = botao('', () => estuda(m), 'abre'); a.append(cria('b', m.titulo || 'Música sem nome'), cria('small', [m.artista, m.tom && `Tom ${m.tom}`, m.bpm && `${m.bpm} BPM`, !m.video && 'Falta o vídeo', separada(m) && 'Trilhas prontas'].filter(Boolean).join(' · '))); if (m === musica) a.setAttribute('aria-current', 'true'); li.append(a); u.append(li);
  }
  e.replaceChildren(botao('‹ Todos os repertórios', () => { aberto = null; fechaMusica(); pinta(); }, 'voltaRep'), cria('h2', aberto.nome), cria('p', [dia(aberto.data), quantas(aberto.musicas.length)].filter(Boolean).join(' · '), 'nota'), u, botao('Corrigir a lista', () => folhaConfere(aberto, aberto), 'bt claro'));
}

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
    const { repertorios: l } = await pede('portal'); if (!j.isConnected) return; diz.textContent = l.length ? 'Vêm com tom, BPM, letra, cifra e vídeo.' : 'Não há repertórios no portal agora.';
    u.append(...l.map(r => { const li = cria('li'), ja = reps.find(x => x.portal === r.id), b = botao('', async () => {
      for (const x of u.querySelectorAll('button')) x.disabled = true; diz.textContent = `Trazendo ${r.nome}`;
      try { const { repertorio: x } = await pede('portal', { id: r.id }); if (!j.isConnected) return; poe({ nome: x.nome, data: x.data, portal: x.id, musicas: x.musicas.map(m => ({ ...m, video: idVideo(m.video) })) }, reps.find(y => y.portal === x.id)); }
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
    const musicas = linhas.filter(x => x.t.value.trim() || idVideo(x.v.value)).map(x => ({ ...x.m, titulo: x.t.value.trim(), artista: x.a.value.trim(), tom: x.k.value.trim(), video: idVideo(x.v.value) })); if (musicas.length) poe({ nome: nome.value.trim(), data: r.data || '', musicas, ...velho?.portal && { portal: velho.portal } }, velho);
  }); f.classList.add('cabRep'); folha(cria('h2', velho ? 'Corrigir a lista' : `Confira: ${quantas(r.musicas.length)}`), ...velho ? [] : [cria('p', 'Corrija o que não foi lido direito. O link pode ficar para depois.', 'nota')], f, fecha('Cancelar'));
}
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
function largaVideo() { pedido++; clearInterval(relogio); try { player?.destroy(); } catch {} player = null; laco = {}; $('#quadro').replaceChildren(); $('#controles').hidden = true; $('#diz').replaceChildren(); $('#play').textContent = 'Tocar'; }
function semPlayer(texto, m) { $('#quadro').replaceChildren(); $('#controles').hidden = true; const a = cria('a', m.video ? 'Abrir no YouTube' : 'Procurar no YouTube', 'bt claro', { href: m.video ? linkVideo(m.video) : `https://www.youtube.com/results?search_query=${encodeURIComponent([m.titulo, m.artista].filter(Boolean).join(' '))}`, target: '_blank', rel: 'noopener' }); $('#diz').replaceChildren(texto, a); }
async function abreVideo(m) {
  largaVideo(); const meu = pedido, vale = () => meu === pedido;
  if (!m.video) {
    semPlayer('Esta música está sem vídeo. Procure no YouTube, copie o link e cole aqui.', m); const [l, i] = campo('Link do YouTube', { inputMode: 'url', autocomplete: 'off' });
    $('#diz').append(formulario('Usar este vídeo', [l], async () => { const id = idVideo(i.value); if (!id) { i.setCustomValidity('Isso não é um link de vídeo do YouTube.'); i.reportValidity(); i.oninput = () => i.setCustomValidity(''); return; } m.video = id; guarda(); pinta(); abreVideo(m); })); return;
  }
  $('#diz').textContent = 'Abrindo o vídeo'; try { await chamaApi(); } catch { if (vale()) semPlayer('O player do YouTube não abriu aqui. ', m); return; } if (!vale()) return;
  const alvo = cria('div'); $('#quadro').replaceChildren(alvo); const demora = setTimeout(() => { if (vale() && $('#controles').hidden) semPlayer('O player do YouTube não abriu aqui. ', m); }, 15000);
  player = new YT.Player(alvo, { width: '100%', height: '100%', videoId: m.video, playerVars: { playsinline: 1, rel: 0, origin: location.origin }, events: {
    onReady() { clearTimeout(demora); if (!vale()) return; $('#diz').textContent = ''; $('#controles').hidden = false; if (!m.titulo) { m.titulo = String(player.getVideoData?.().title || '').slice(0, 90); if (m.titulo) { guarda(); cabeca(m); pinta(); } } laco = m.laco ? { ...m.laco } : {}; pintaLaco(); pintaVel(); relogio = setInterval(anda, 100); },
    onStateChange(e) { if (vale()) $('#play').textContent = e.data === YT.PlayerState.PLAYING ? 'Pausar' : 'Tocar'; }, onPlaybackRateChange() { if (vale()) pintaVel(); },
    onError(e) { clearTimeout(demora); if (vale()) semPlayer([101, 150, 153].includes(e.data) ? 'O dono deste vídeo não deixa tocar fora do YouTube. ' : 'Este vídeo não abriu. Ele pode ter saído do ar. ', m); }
  } });
}
const agora = () => player?.getCurrentTime?.() || 0, vaiPara = s => player?.seekTo?.(Math.max(0, s), true);
function anda() {
  const t = agora(), d = player?.getDuration?.() || 0; $('#hora').textContent = d ? `${minutos(t)} / ${minutos(d)}` : '';
  if (laco.a != null && laco.b != null && t >= laco.b && player.getPlayerState() === YT.PlayerState.PLAYING) vaiPara(laco.a);
}
const pintaVel = () => { $('#vel').textContent = `${Math.round((player?.getPlaybackRate?.() || 1) * 100)}%`; };
function pintaLaco() {
  const { a, b } = laco, cheio = a != null && b != null; $('#laco').textContent = cheio ? `Repetindo de ${minutos(a)} a ${minutos(b)}` : a != null ? `Começa em ${minutos(a)}. Toque em Termina aqui no fim do trecho.` : ''; $('#semLaco').hidden = a == null; $('#deA').classList.toggle('ligada', a != null); $('#ateB').classList.toggle('ligada', b != null); $('#ateB').disabled = a == null;
}
const guardaLaco = () => { pintaLaco(); if (!musica) return; if (laco.b != null) musica.laco = { ...laco }; else delete musica.laco; guarda(); };
$('#play').onclick = () => player?.getPlayerState?.() === 1 ? player.pauseVideo() : player?.playVideo?.();
$('#menos5').onclick = () => vaiPara(agora() - 5); $('#mais5').onclick = () => vaiPara(agora() + 5);
$('#deA').onclick = () => { laco = { a: agora() }; guardaLaco(); };
$('#ateB').onclick = () => { const t = agora(); if (t - laco.a < 1) { $('#laco').textContent = 'O fim precisa vir depois do começo. Deixe tocar até o fim do trecho.'; return; } laco.b = t; guardaLaco(); vaiPara(laco.a); };
$('#semLaco').onclick = () => { laco = {}; guardaLaco(); };
const passoVel = s => { const l = player?.getAvailablePlaybackRates?.() || [1], v = player?.getPlaybackRate?.() || 1, n = l[Math.max(0, Math.min(l.length - 1, l.indexOf(v) + s))]; player?.setPlaybackRate?.(n); };
$('#lento').onclick = () => passoVel(-1); $('#rapido').onclick = () => passoVel(1);

/* A cifra e a letra */
const NOTAS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']; let qual = 'cifra', meios = 0, inicio = 0; // meios: quanto a cifra andou desde o que está escrito; inicio: o quanto ela já abre andada
const meioTom = t => { const m = /^([A-G])([#b]?)/.exec(t || ''); return m ? ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? 11 : 0)) % 12 : -1; };
const menor = t => /^[A-G][#b]?m(?!aj)/.test(t || ''), tomEm = (t, n) => NOTAS[(meioTom(t) + n + 120) % 12] + (menor(t) ? 'm' : '');
function pintaTexto() {
  const m = musica, temC = !!m.cifra, temL = !!m.letra; if (!temC) qual = 'letra'; else if (!temL) qual = 'cifra';
  $('#qual').hidden = !(temC && temL); $('#verCifra').setAttribute('aria-pressed', qual === 'cifra'); $('#verLetra').setAttribute('aria-pressed', qual === 'letra'); const f = $('#folha'), vendo = temC && qual === 'cifra'; $('#tons').hidden = !vendo;
  if (!temC && !temL) { f.replaceChildren(cria('p', 'Esta música veio sem cifra e sem letra.', 'nota')); return; }
  if (!vendo) { f.replaceChildren(...m.letra.split('\n').map(l => cria('div', l.trim(), l.trim() ? '' : 'r-vazio'))); return; }
  const de = tomDaCifra(m.cifra), para = de ? tomEm(de, meios) : ''; $('#tom').textContent = meioTom(m.tom) >= 0 ? tomEm(m.tom, meios - inicio) : para || 'Original';
  f.replaceChildren(...lerCifra(m.cifra, de, meios ? para : de).map(l => {
    if (l.k === 'vazio') return cria('div', '', 'r-vazio'); if (l.k === 'parte') return cria('div', l.t, 'r-parte'); if (l.k !== 'par') return cria('div', l.t, l.k === 'acordes' ? 'r-soAc r-ac' : l.k === 'tab' ? 'r-tab' : '');
    const d = cria('div', '', 'r-par'); d.append(...l.p.map(p => { const s = cria('span'); s.append(...p.map(([a, t]) => { const x = cria('span'); x.append(cria('i', a, 'r-ac'), t || ' '); return x; })); return s; })); return d;
  }));
}
$('#verCifra').onclick = () => { qual = 'cifra'; pintaTexto(); }; $('#verLetra').onclick = () => { qual = 'letra'; pintaTexto(); };
$('#desce').onclick = () => { meios--; pintaTexto(); }; $('#sobe').onclick = () => { meios++; pintaTexto(); };

/* Uma música em estudo */
function cabeca(m) { $('#titulo').textContent = m.titulo || 'Música sem nome'; $('#ficha').textContent = [m.artista, m.tom && `Tom ${m.tom}`, m.bpm && `${m.bpm} BPM`].filter(Boolean).join(' · '); }
function pintaTrilhas(m) {
  const s = separada(m), e = $('#trilhas'); e.replaceChildren(cria('b', s ? 'Os instrumentos desta música já estão separados' : 'Quer ouvir cada instrumento?'), cria('p', s ? 'Abra para abaixar a voz, isolar um instrumento e mudar o tom do som.' : 'Abaixar a voz ou isolar um instrumento só funciona com o arquivo da música, em MP3 ou outro formato. O YouTube não permite fazer isso com o vídeo.', 'nota'), cria('a', s ? 'Abrir as trilhas' : 'Separar com o meu arquivo', 'bt claro', { href: s ? `./#abre=${encodeURIComponent(s.id)}` : './' }));
}
function estuda(m) {
  musica = m; const de = m.cifra ? tomDaCifra(m.cifra) : ''; meios = inicio = m.tom && de && meioTom(m.tom) >= 0 ? ((meioTom(m.tom) + (menor(m.tom) ? 3 : 0) - meioTom(de) - (menor(de) ? 3 : 0) + 18) % 12) - 6 : 0; // a cifra já abre no tom do repertório
  qual = 'cifra'; $('#estuda').hidden = false; cabeca(m); pintaTexto(); pintaTrilhas(m); pinta(); scrollTo(0, 0); $('#estuda').scrollTop = 0; $('#titulo').focus({ preventScroll: true }); registra('estudou', [m.titulo, m.artista].filter(Boolean).join(' - ')); abreVideo(m);
}
function fechaMusica() { largaVideo(); musica = null; $('#estuda').hidden = true; }
$('#voltar').onclick = () => { fechaMusica(); pinta(); };
addEventListener('keydown', e => { if (!musica || !player || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('button,a,input,label,textarea,summary,dialog')) return; if (e.key === ' ') { e.preventDefault(); $('#play').click(); } if (e.key === 'ArrowLeft') vaiPara(agora() - 5); if (e.key === 'ArrowRight') vaiPara(agora() + 5); });
pinta(); document.documentElement.dataset.pronto = '1';
