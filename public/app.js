// Página de teste do Ensaio RBK: escolhe a música, separa neste aparelho, toca, muda o tom e baixa cada faixa.
import { TIPOS } from './acordes.js';
import { leFaixa } from './faixa.js';
import { audioDoVideo } from './video.js';
const $ = s => document.querySelector(s);
const NOMES = { voz: 'Voz', bateria: 'Bateria', baixo: 'Baixo', guitarra: 'Guitarra e violão', piano: 'Piano', outros: 'Outros' };
const DIZ = { placa: 'placa de vídeo', nucleos: 'processador', simples: 'processador, modo econômico' };
const TAXA = 44100, MAXIMO = 12 * 60;
const minutos = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const le = (k, v) => { try { return JSON.parse(localStorage.getItem('ensaio-' + k)) ?? v; } catch { return v; } };
const guarda = (k, v) => { try { v === null ? localStorage.removeItem('ensaio-' + k) : localStorage.setItem('ensaio-' + k, JSON.stringify(v)); } catch {} };
const mostra = q => { for (const s of ['escolhe', 'anda', 'ouve']) $('#' + s).hidden = s !== q; };
const alerta = t => { $('#alerta').textContent = t; $('#alerta').hidden = !t; };

/* Memória. O Safari não conta quanta memória o iPhone tem, e fecha a página sem avisar quando falta.
   Por isso a separação deixa uma marca antes de começar: se a página reabrir com a marca, foi a memória que acabou. */
const SEM_MEMORIA = 'Memória insuficiente neste aparelho. Separe esta música pelo computador, no Chrome ou no Edge.';
let modos = [];
async function mede() {
  let placa = false; try { placa = !!(await navigator.gpu?.requestAdapter()); } catch {}
  const falhou = le('falhou', []);
  modos = [placa && 'placa', self.crossOriginIsolated && 'nucleos', 'simples'].filter(m => m && !falhou.includes(m));
}
const marca = le('andando', null);
if (marca) {
  guarda('andando', null);
  if (marca.fundo) alerta('A separação parou porque o app saiu da tela. Tente de novo e deixe esta tela aberta até terminar.');
  else guarda('falhou', [...new Set([...le('falhou', []), marca.modo])]);
}
await mede();
if (marca && !marca.fundo) alerta(modos.length ? 'Faltou memória na última tentativa. Escolha a música de novo: agora o app vai usar um modo mais econômico.' : SEM_MEMORIA);
else if (!modos.length) alerta(SEM_MEMORIA);
else if (navigator.deviceMemory && navigator.deviceMemory < 4) alerta(`Este aparelho tem pouca memória (cerca de ${navigator.deviceMemory} GB). A separação pode não terminar. Se falhar, use o computador.`);
if (!modos.length) modos = ['simples']; // quem quiser insistir, pode
document.addEventListener('visibilitychange', () => { const m = le('andando', null); if (m) guarda('andando', { ...m, fundo: document.hidden }); });
addEventListener('pagehide', () => guarda('andando', null)); // fechou por vontade própria

/* Separar */
let obreiro = null, trava = null, abrindo = null;
class Aviso extends Error {} // mensagem que já está pronta para a pessoa ler
const decodifica = bytes => new OfflineAudioContext(2, 1, TAXA).decodeAudioData(bytes); // já sai em 44,1 kHz
const mudo = som => { for (let c = 0; c < som.numberOfChannels; c++) for (const v of som.getChannelData(c)) if (Math.abs(v) > .002) return false; return true; };
const longa = () => new Aviso(`A gravação tem mais de ${MAXIMO / 60} minutos. Escolha uma menor.`);
async function abre(arquivo) {
  const video = /^video\//.test(arquivo.type) || /\.(mp4|mov|m4v|webm|mkv|3gp)$/i.test(arquivo.name);
  let som = null, partes = null; if (video) try { partes = await audioDoVideo(arquivo); } catch (e) { console.warn(e); }
  if (partes) {
    if (!partes.trilhas.length) throw new Aviso('Este vídeo não tem áudio. Escolha outro ou grave a tela de novo com o som ligado.');
    if (partes.trilhas.every(t => t.dura > MAXIMO)) throw longa();
    for (const t of partes.trilhas) { try { som = await decodifica(await t.abre()); } catch (e) { console.warn(e); } if (som && !mudo(som)) break; } // às vezes há uma trilha do microfone e outra do som
  }
  if (!som) {
    if (video && arquivo.size > 500e6) throw new Aviso('Este vídeo é grande demais para abrir neste formato. Use um MP4 ou MOV, ou um trecho menor.');
    som = await decodifica(await arquivo.arrayBuffer());
  }
  if (som.duration > MAXIMO) throw longa();
  if (mudo(som)) throw new Aviso(video ? 'O áudio deste vídeo está em silêncio. Alguns aplicativos não deixam gravar o som na gravação de tela.' : 'Este áudio está em silêncio.');
  const esq = som.getChannelData(0).slice();
  return { esq, dir: som.numberOfChannels > 1 ? som.getChannelData(1).slice() : esq.slice(), dura: som.duration };
}
function roda(modo, som, nome) {
  return new Promise((ok, nao) => {
    obreiro = new Worker('separa.js', { type: 'module' });
    let t0 = 0, vigia;
    // Em alguns aparelhos a placa de vídeo trava sem dar erro. Sem avanço por um minuto e meio, passa para o processador
    const avancou = () => { clearTimeout(vigia); if (modo === 'placa') vigia = setTimeout(() => nao(new Error('A placa de vídeo parou de responder')), 90000); };
    obreiro.onerror = e => nao(new Error(e.message || 'O motor não abriu'));
    obreiro.onmessage = ({ data: d }) => {
      if (d.tipo === 'baixa') { $('#fase').textContent = 'Baixando a inteligência'; $('#barra').value = d.feito; $('#resta').textContent = `${Math.round(d.feito * 100)}%. Só na primeira vez.`; }
      if (d.tipo === 'prepara') { $('#fase').textContent = 'Preparando'; $('#barra').removeAttribute('value'); $('#resta').textContent = 'Pode levar um minuto.'; guarda('andando', { modo, fundo: document.hidden }); }
      if (d.tipo === 'parte') {
        $('#fase').textContent = 'Separando os instrumentos'; $('#barra').value = d.feito / d.total;
        if (!d.feito) t0 = performance.now();
        const falta = d.feito ? (performance.now() - t0) / d.feito * (d.total - d.feito) / 1000 : 0;
        $('#resta').textContent = $('#restaOuve').textContent = d.feito ? `Parte ${d.feito} de ${d.total}. Faltam cerca de ${falta > 90 ? Math.round(falta / 60) + ' minutos' : Math.ceil(falta) + ' segundos'}.` : `Parte 0 de ${d.total}`; $('#barraOuve').value = d.feito / d.total;
        if (d.feito === 1) abrindo = ouvir({ nome, dura: som.esq.length / TAXA, modo }, d.pronto).catch(e => { separando = false; console.warn(e); }); else if (d.feito) chegou(d.pronto);
      }
      if (d.tipo === 'pronto' || d.tipo === 'erro') clearTimeout(vigia); else avancou();
      if (d.tipo === 'pronto') ok();
      if (d.tipo === 'erro') nao(new Error(d.texto));
    };
    obreiro.postMessage({ ...som, modo }); // vai uma cópia, para poder tentar outro modo
  });
}
const encerra = () => { obreiro?.terminate(); obreiro = null; guarda('andando', null); trava?.release().catch(() => {}); trava = null; };
async function separa(arquivo) {
  pausa(); alerta(''); mostra('anda'); $('#fase').textContent = 'Abrindo o áudio'; $('#barra').removeAttribute('value'); $('#resta').textContent = '';
  try { trava = await navigator.wakeLock?.request('screen'); } catch {}
  navigator.storage.persist?.().catch(() => {});
  try {
    let som; try { som = await abre(arquivo); } catch (e) { throw e instanceof Aviso ? e : new Error('Não consegui abrir o áudio deste arquivo. Tente MP3, M4A, WAV, MP4 ou MOV.'); }
    guarda('ultima', null); const nome = arquivo.name.replace(/\.[^.]+$/, '');
    let erro;
    for (const modo of modos) {
      const t = performance.now();
      try {
        await roda(modo, som, nome); encerra();
        guarda('ultima', { nome, dura: som.esq.length / TAXA, modo, levou: Math.round((performance.now() - t) / 1000) });
        return terminou();
      } catch (e) { console.warn(modo, e); erro = e; obreiro?.terminate(); guarda('andando', null); pausa(); espera = false; mostra('anda'); if (/baixou|download|fetch|quota/i.test(e.message)) break; }
    }
    throw /memory|alloc|range/i.test(erro.message) ? new Error(SEM_MEMORIA) : /quota/i.test(erro.message) ? new Error('Falta espaço livre no aparelho. Libere cerca de 1 GB e tente de novo.') : /fetch|baixou|download/i.test(erro.message) ? new Error('O download falhou. Confira a internet e tente de novo.') : new Error(`Não deu para separar neste aparelho. Detalhe: ${erro.message.slice(0, 160)}`);
  } catch (e) { encerra(); pausa(); espera = false; mostra('escolhe'); alerta(e.message); }
}

/* Ouvir. As faixas são lidas do arquivo aos poucos e tocam juntas no mesmo relógio */
let ctx, mesa, seco, retardo, tomNo = null, ganhos = {}, arqs = {}, ult, tocando = false, pos = 0, base = 0, prox = 0, lote = 0, ligadas = {}, semitons = 0, urls = [], relogio, soltos = new Set(), botoes = {}, isolada = null;
const BLOCO = 2;
let pronto = 0, separando = false, espera = false; // pronto: até que amostra dá para tocar. espera: a música alcançou a separação
async function ouvir(parcial = null, ate = 0) {
  ult = parcial || le('ultima', null); if (!ult) return;
  separando = !!parcial; pronto = parcial ? ate : Math.round(ult.dura * TAXA); espera = false;
  await leFaixa('voz', 0, 1); // some se o navegador limpou os arquivos
  pos = 0; isolada = null; if (semitons) tom(-semitons); mostraTom();
  $('#faixas').replaceChildren();
  for (const [id, nome] of Object.entries(NOMES)) {
    ligadas[id] = true;
    const li = document.createElement('li'), b = document.createElement('b'), so = document.createElement('button'), liga = document.createElement('button'), baixa = document.createElement('a');
    b.textContent = nome; liga.textContent = 'Som'; liga.setAttribute('aria-pressed', 'true'); liga.setAttribute('aria-label', `Som: ${nome}`);
    so.textContent = 'Isolar'; so.setAttribute('aria-label', `Isolar: ${nome}`); so.onclick = () => isola(isolada === id ? null : id);
    liga.onclick = () => { if (isolada) { for (const x in NOMES) ligadas[x] = x === isolada; isolada = null; } ligadas[id] = !ligadas[id]; isola(null); };
    botoes[id] = { li, so, liga, baixa };
    baixa.download = `${ult.nome} - ${nome}.wav`; baixa.title = 'Baixar'; baixa.setAttribute('aria-label', `Baixar: ${nome}`); baixa.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0-5-5m5 5 5-5M5 20h14"/></svg>';
    li.append(b, so, liga, baixa); $('#faixas').append(li);
  }
  $('#nome').textContent = ult.nome; $('#tempo').max = ult.dura; $('#tempo').value = 0; $('#hora').textContent = minutos(0);
  faxina?.terminate(); esperas.clear(); reforcos = {}; faxina = new Worker('limpa.js', { type: 'module' }); 
  faxina.onmessage = ({ data: d }) => { esperas.get(d.vez)?.(d); esperas.delete(d.vez); }; faxina.onerror = () => { for (const f of esperas.values()) f({ erro: 'A limpeza não abriu' }); esperas.clear(); faxina = null; };
  mostra('ouve'); isola(null);
  $('#separando').hidden = !separando; $('#outra').hidden = separando; $('#resultado').textContent = '';
  if (!separando) return completa();
  ajudante?.terminate(); leitor?.terminate(); $('#acordes').hidden = true; $('#tomOriginal').textContent = 'Os acordes aparecem quando a separação terminar.'; contaPulso();
}
// Com a separação inteira: libera os arquivos para baixar, os acordes e o metrônomo
async function completa() {
  const pasta = await (await navigator.storage.getDirectory()).getDirectoryHandle('ensaio-rbk'); urls.forEach(u => URL.revokeObjectURL(u)); urls = [];
  for (const id in NOMES) { arqs[id] = await (await pasta.getFileHandle(id + '.wav')).getFile(); const u = URL.createObjectURL(new Blob([arqs[id]], { type: 'audio/wav' })); urls.push(u); botoes[id].baixa.href = u; }
  $('#resultado').textContent = `Resultado do teste: ${minutos(ult.dura)} de música separados em ${minutos(ult.levou)}, pelo ${DIZ[ult.modo]}.`.replace('pelo placa', 'pela placa');
  cifra();
}
async function terminou() {
  await abrindo; if (!separando) return ouvir(); // o começo não abriu durante a separação
  ult = le('ultima', ult); separando = false; reforcos = {}; $('#separando').hidden = true; $('#outra').hidden = false; chegou(Math.round(ult.dura * TAXA)); return completa();
}
function chegou(ate) { pronto = ate; if (espera && (!separando || pronto / TAXA - pos > 10)) toca(); }

/* Cifra: os acordes saem das faixas separadas, ficam guardados e acompanham a música e o tom */
const SUS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], BEM = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
let naHora = -1, atraso = 0, leitor = null;
// Fá, si bemol, mi bemol, lá bemol e ré bemol (e as relativas menores) se escrevem com bemol
const escala = () => { const t = ult?.tom; if (!t) return SUS; const maior = (t[0] + (t[1] ? 3 : 0) + semitons + 24) % 12; return [5, 10, 3, 8, 1].includes(maior) ? BEM : SUS; };
const nota = n => escala()[(n + semitons + 24) % 12];
const nomeAcorde = ([, f, t, b]) => f < 0 ? '–' : nota(f) + TIPOS[t][0] + (b >= 0 ? '/' + nota(b) : '');
function cifra() {
  naHora = -1; leitor?.terminate(); $('#acordes').hidden = true; $('#tomOriginal').textContent = 'Descobrindo os acordes';
  contaPulso(); if (ult.acordes) { desenhaCifra(); return achaPulso(); }
  const w = leitor = new Worker('cifra.js', { type: 'module' });
  w.onerror = () => { $('#tomOriginal').textContent = 'Não consegui descobrir os acordes desta música.'; };
  w.onmessage = ({ data: d }) => { w.terminate(); if (w !== leitor) return; if (d.erro) { console.warn(d.erro); w.onerror(); return achaPulso(); } ult = { ...ult, acordes: d.lista, tom: d.tom }; guarda('ultima', ult); desenhaCifra(); achaPulso(); };
  w.postMessage(1);
}
function desenhaCifra() {
  const tem = ult.acordes.some(a => a[1] >= 0); $('#acordes').hidden = !tem;
  $('#tomOriginal').textContent = !tem || !ult.tom ? 'Não encontrei acordes nesta música.' : 'Acordes descobertos pelo app. Confira de ouvido.'; mostraTom();
  $('#acordes').replaceChildren(...ult.acordes.map(a => { const b = document.createElement('button'); b.textContent = nomeAcorde(a); b.setAttribute('aria-label', `${b.textContent}, em ${minutos(a[0])}`); b.onclick = () => vaiPara(a[0]); return b; }));
  naHora = -1; segueCifra(agora());
}
function segueCifra(t) {
  if (!ult?.acordes || $('#acordes').hidden) return; t -= semitons ? atraso : 0;
  let k = 0; while (k + 1 < ult.acordes.length && ult.acordes[k + 1][0] <= t + .05) k++;
  if (k === naHora) return; const L = $('#acordes').children; L[naHora]?.classList.remove('on'); L[k].classList.add('on'); naHora = k;
  $('#acordes').scrollTo({ left: L[k].offsetLeft - 18, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}
function vaiPara(v) { const ia = tocando || espera; pausa(); espera = false; if (separando) v = Math.min(v, Math.max(0, pronto / TAXA - 3)); pos = v; // só dá para pular até onde já separou
  $('#tempo').value = v; $('#hora').textContent = minutos(v); segueCifra(v); if (ia) toca(); }
function ligaSom() {
  if (ctx) return;
  if (navigator.audioSession) navigator.audioSession.type = 'playback'; // no iPhone, toca mesmo no modo silencioso
  ctx = new AudioContext({ sampleRate: TAXA }); mesa = ctx.createGain(); mesa.connect(ctx.destination);
  // Bateria e metrônomo não passam pela mudança de tom, que borra as batidas: vão direto, só esperando o mesmo tempo
  seco = ctx.createGain(); retardo = ctx.createDelay(1); seco.connect(retardo); retardo.connect(ctx.destination);
  for (const id in NOMES) { ganhos[id] = ctx.createGain(); ganhos[id].gain.value = volume(id); ganhos[id].connect(id === 'bateria' ? seco : mesa); }
}
async function carrega(meu) { // deixa sempre alguns segundos prontos à frente
  while (tocando && meu === lote && prox - ctx.currentTime < 5) {
    const seg = pos + (prox - base); if (seg >= pronto / TAXA - .01) break;
    const ini = Math.round(seg * TAXA), fim = Math.min(ini + BLOCO * TAXA, pronto), quando = prox, n = fim - ini; if (n <= 0) break;
    prox += n / TAXA;
    const pcm = await Promise.all(Object.keys(NOMES).map(async id => [id, await leFaixa(id, ini, fim)]));
    if (meu !== lote) return;
    for (const [id, x] of pcm) {
      const b = ctx.createBuffer(2, n, TAXA), e = b.getChannelData(0), d = b.getChannelData(1);
      for (let i = 0; i < n; i++) { e[i] = x[2 * i] / 32768; d[i] = x[2 * i + 1] / 32768; }
      const s = ctx.createBufferSource(); s.buffer = b; s.connect(ganhos[id]); s.start(quando); soltos.add(s); s.onended = () => { soltos.delete(s); s.disconnect(); };
    }
  }
}

/* Isolar: fica só um instrumento, com limpeza ao vivo e volume reforçado. O som cru entra na hora; o limpo assume assim que fica pronto */
let limpeza = true, faxina = null, vez = 0, reforcos = {}, limpo = null; const esperas = new Map();
const pede = x => new Promise(ok => { if (!faxina) return ok({ erro: 'sem limpeza' }); esperas.set(++vez, ok); faxina.postMessage({ ...x, vez, ids: Object.keys(NOMES), total: pronto }); });
const volume = id => isolada ? id === isolada && !limpo ? reforcos[id]?.ganho || 1 : 0 : ligadas[id] ? 1 : 0;
function volumes(quando = ctx?.currentTime) { for (const id in ganhos) { ganhos[id].gain.cancelScheduledValues(quando); ganhos[id].gain.setTargetAtTime(volume(id), quando, .015); } }
function largaLimpo() { if (!limpo) return; const l = limpo; limpo = null; l.no.gain.cancelScheduledValues(ctx.currentTime); l.no.gain.setTargetAtTime(0, ctx.currentTime, .015); setTimeout(() => { for (const s of l.sons) { try { s.stop(); } catch {} } l.no.disconnect(); }, 150); }
function isola(id) {
  largaLimpo(); isolada = id;
  for (const x in botoes) { const { li, so, liga } = botoes[x], soa = id ? x === id : ligadas[x]; so.setAttribute('aria-pressed', x === id); liga.setAttribute('aria-pressed', soa); li.classList.toggle('muda', !soa); }
  $('#limpeza').setAttribute('aria-pressed', limpeza); $('#limpeza').textContent = limpeza ? 'Ligada' : 'Desligada';
  volumes(); if (id && tocando) comecaLimpo(lote);
}
async function comecaLimpo(meu) {
  const id = isolada, atual = () => tocando && meu === lote && isolada === id && limpeza; if (!id) return;
  if (!reforcos[id] || pronto > 2 * reforcos[id].ate) { const ate = pronto, r = await pede({ reforco: 1, id }); if (r.erro) return console.warn(r.erro); reforcos[id] = { ...r, ate }; if (isolada === id) volumes(); }
  if (!atual() || limpo) return;
  const l = { no: ctx.createGain(), sons: new Set(), ganho: reforcos[id].ganho, falhas: 0 }, eu = () => atual() && (limpo === l || !comecou); let comecou = false;
  l.no.gain.value = 0; l.no.connect(id === 'bateria' ? seco : mesa);
  let ini = Math.round((agora() + .5) * TAXA); // o primeiro pedaço é curto, para o som limpo entrar logo
  for (;;) {
    const n = Math.min((comecou ? BLOCO : 1) * TAXA, Math.round(ult.dura * TAXA) - ini); if (n <= 0) return;
    while (separando && ini + n + TAXA / 2 > pronto) { await new Promise(ok => setTimeout(ok, 200)); if (!eu()) { if (!comecou) l.no.disconnect(); return; } }
    const r = await pede({ id, ini, n, forte: reforcos[id].forte }); if (!eu()) { if (!comecou) l.no.disconnect(); return; } if (r.erro) { console.warn(r.erro); largaLimpo(); return volumes(); }
    const quando = base + ini / TAXA - pos; // no mesmo relógio das outras faixas
    if (quando < ctx.currentTime + .03) { if (comecou) { largaLimpo(); return volumes(); } ini = Math.round((agora() + 1) * TAXA); if (++l.falhas > 3) return l.no.disconnect(); continue; } // aparelho lento: segue com o som cru
    const b = ctx.createBuffer(2, n, TAXA); b.copyToChannel(r.som[0], 0); b.copyToChannel(r.som[1], 1);
    const s = ctx.createBufferSource(); s.buffer = b; s.connect(l.no); s.start(quando); l.sons.add(s); soltos.add(s); s.onended = () => { l.sons.delete(s); soltos.delete(s); s.disconnect(); };
    if (!comecou) { comecou = true; limpo = l; l.no.gain.setTargetAtTime(l.ganho, quando, .015); volumes(quando); }
    ini += n; while (eu() && base + ini / TAXA - pos - ctx.currentTime > 4) await new Promise(ok => setTimeout(ok, 200));
    if (!eu()) return;
  }
}

/* Metrônomo: toca em cima das batidas achadas na música, não num BPM fixo */
let clique = false, estalos = new Set(), sonsClique = null, proxima = 0, ajudante = null;
const comCompasso = () => ult?.pulso?.lista?.length;
function contaPulso() { const p = ult?.pulso; $('#bpm').textContent = p === undefined ? separando ? 'Liga quando a separação terminar' : 'Achando a pulsação' : p ? `${Math.round(p.bpm)} BPM` : 'Sem pulsação clara'; $('#metro').disabled = !p; $('#metro').setAttribute('aria-pressed', clique && !!p); $('#metro').textContent = clique && p ? 'Ligado' : 'Desligado'; }
function achaPulso() {
  ajudante?.terminate(); if (ult.pulso !== undefined) return contaPulso(); const w = ajudante = new Worker('batida.js');
  const fim = p => { w.terminate(); if (w !== ajudante) return; ult = { ...ult, pulso: p }; guarda('ultima', ult); contaPulso(); zeraClique(); };
  w.onerror = () => fim(null); w.onmessage = ({ data: d }) => { if (d.erro) console.warn(d.erro); fim(d.pulso || null); }; w.postMessage({ arqs, acordes: ult.acordes });
}
function zeraClique() { for (const s of estalos) { try { s.stop(); } catch {} } estalos.clear(); const t = agora() + .02; proxima = comCompasso() ? ult.pulso.lista.findIndex(b => b[0] >= t) : -1; }
function marcaTempo() {
  if (!clique || proxima < 0 || !comCompasso()) return;
  sonsClique ??= [1100, 1650].map(f => { const b = ctx.createBuffer(1, 2205, TAXA), x = b.getChannelData(0); for (let i = 0; i < 2205; i++) x[i] = Math.sin(2 * Math.PI * f * i / TAXA) * Math.exp(-i / 350) * Math.min(1, i / 20); return b; });
  for (; proxima < ult.pulso.lista.length; proxima++) { // com folga, porque fora da tela o relógio da página anda devagar
    const [h, um] = ult.pulso.lista[proxima], quando = base + h - pos; if (quando > ctx.currentTime + 2.5) break; if (quando < ctx.currentTime) continue;
    const s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = um ? .75 : .5; s.buffer = sonsClique[um]; s.connect(g); g.connect(seco); s.start(quando); estalos.add(s); s.onended = () => { estalos.delete(s); s.disconnect(); g.disconnect(); };
  }
}
const agora = () => tocando ? Math.max(pos, Math.min(separando ? pronto / TAXA : ult.dura, pos + ctx.currentTime - base)) : pos;
async function toca() {
  ligaSom(); ctx.resume(); espera = false; tocando = true; $('#toca').textContent = 'Pausar'; if (pos >= ult.dura - .1) pos = 0;
  base = prox = ctx.currentTime + .25; const meu = ++lote; carrega(meu); zeraClique(); marcaTempo(); volumes(); comecaLimpo(meu);
  clearInterval(relogio); relogio = setInterval(() => {
    carrega(meu); marcaTempo(); const t = agora(); if (document.activeElement !== $('#tempo') || !arrasta) $('#tempo').value = t; $('#hora').textContent = minutos(t); segueCifra(t);
    if (t >= ult.dura) { pausa(); pos = 0; } else if (separando && t >= pronto / TAXA - .05) { pausa(); espera = true; $('#toca').textContent = 'Esperando'; }
  }, 60);
}
function pausa() { if (!tocando) return; pos = agora(); tocando = false; lote++; largaLimpo(); zeraClique(); clearInterval(relogio); for (const s of soltos) { try { s.stop(); } catch {} } soltos.clear(); $('#toca').textContent = 'Tocar'; }
const mostraTom = () => {
  const conta = semitons ? `${semitons > 0 ? '+' : '−'}${Math.abs(semitons)}` : '', t = ult?.tom, nome = t && nota(t[0]) + (t[1] ? 'm' : ''), antes = semitons; let orig = '';
  if (t) { semitons = 0; orig = nota(t[0]) + (t[1] ? 'm' : ''); semitons = antes; }
  $('#semi').textContent = t ? `${nome} ${conta}`.trim() : conta ? `${conta} ${Math.abs(semitons) === 1 ? 'semitom' : 'semitons'}` : 'original';
  $('#original').innerHTML = `Tom original${orig ? ` <b>${orig}</b>` : ''}`; $('#original').setAttribute('aria-pressed', !semitons);
};
async function tom(d) {
  semitons = Math.max(-12, Math.min(12, semitons + d)); mostraTom(); if (ult?.acordes) desenhaCifra(); ligaSom(); ctx.resume();
  try {
    if (semitons && !tomNo) { tomNo = import('./pecas/tom.mjs').then(m => m.default(ctx, { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] })); }
    if (!tomNo) return;
    const no = await tomNo; atraso = await no.latency?.() || 0; mesa.disconnect(); retardo.delayTime.value = semitons ? atraso : 0;
    if (semitons) { await no.schedule({ active: true, semitones: semitons }); mesa.disconnect(); mesa.connect(no); no.connect(ctx.destination); } else { no.disconnect(); mesa.connect(ctx.destination); }
  } catch (e) { console.warn(e); tomNo = null; semitons = 0; mostraTom(); retardo.delayTime.value = 0; mesa.disconnect(); mesa.connect(ctx.destination); $('#resultado').textContent = 'A mudança de tom não abriu neste aparelho.'; }
}

let arrasta = false;
$('#arquivo').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) separa(f); };
$('#para').onclick = () => { encerra(); location.reload(); };
$('#toca').onclick = () => { if (espera) { espera = false; $('#toca').textContent = 'Tocar'; } else tocando ? pausa() : toca(); };
$('#paraOuve').onclick = () => $('#para').click();
$('#tempo').onpointerdown = () => { arrasta = true; };
$('#tempo').onchange = e => { arrasta = false; vaiPara(+e.target.value); };
$('#desce').onclick = () => tom(-1); $('#sobe').onclick = () => tom(1); $('#original').onclick = () => { if (semitons) tom(-semitons); };
$('#limpeza').onclick = () => { limpeza = !limpeza; isola(isolada); };
$('#metro').onclick = () => { clique = !clique; ligaSom(); contaPulso(); zeraClique(); if (tocando) marcaTempo(); };
$('#outra').onclick = () => { pausa(); leitor?.terminate(); ajudante?.terminate(); mostra('escolhe'); $('#ultima').hidden = !le('ultima', null); };
$('#ultima').onclick = () => ouvir().catch(() => alerta('A última separação não está mais neste aparelho.'));
$('#ultima').hidden = !le('ultima', null);
document.documentElement.dataset.pronto = '1';
