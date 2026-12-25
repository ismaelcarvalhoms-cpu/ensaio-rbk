// Ensaio RBK: escolhe as músicas, separa uma após a outra neste aparelho, guarda, toca, muda o tom e baixa cada faixa.
import { TIPOS } from './acordes.js';
import { leFaixa, pastaDe } from './faixa.js';
import { SAFARI } from './motor.js';
import { audioDoVideo } from './video.js';
import { abreZip } from './zip.js';
import { primeiroNome, leNome, noCatalogo, etiquetas, etiqueta, nomeDoArquivo, paraArquivo } from './nome.js';
import { sobe, criaLink, leLink, noCaminho, achaDesvio, SemLink } from './envia.js';
import { naInternet, soOuvida, corrige, comCifra, leAcorde } from './letra.js';
const $ = s => document.querySelector(s);
const NOMES = { voz: 'Voz', bateria: 'Bateria', baixo: 'Baixo', guitarra: 'Guitar', piano: 'Piano', outros: 'Outros' };
const DIZ = { placa: 'placa de vídeo', nucleos: 'processador', simples: 'processador, modo econômico' };
const TAXA = 44100, MAXIMO = 12 * 60;
const minutos = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const le = (k, v) => { try { return JSON.parse(localStorage.getItem('ensaio-' + k)) ?? v; } catch { return v; } };
const guarda = (k, v) => { try { v === null ? localStorage.removeItem('ensaio-' + k) : localStorage.setItem('ensaio-' + k, JSON.stringify(v)); } catch {} };
const mostra = q => { for (const s of ['escolhe', 'ouve']) $('#' + s).hidden = s !== q; };
const botaoToca = t => { $('#toca').setAttribute('aria-label', t === 'Esperando' ? 'Esperando a separação. Toque para parar' : t); $('#toca').dataset.estado = t; };
const icone = (d, classe = '') => `<svg class="${classe}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
// O aviso que aparece por cima da tela, com um botão que leva ao que ficou pronto
let someAviso = 0; const fechaAviso = () => { clearTimeout(someAviso); $('#avisa').hidden = true; };
function avisa(texto, botao, faz, tempo = 0) { const [t, b, x] = $('#avisa').children; fechaAviso(); t.textContent = texto; b.textContent = botao; b.onclick = () => { fechaAviso(); faz(); }; x.onclick = fechaAviso; $('#avisa').hidden = false; if (tempo) someAviso = setTimeout(fechaAviso, tempo); }
const alerta = t => { $('#alerta').textContent = t; $('#alerta').hidden = !t; };

/* Memória. O Safari não conta quanta memória o iPhone tem, e fecha a página sem avisar quando falta.
   Por isso a separação deixa uma marca antes de começar: se a página reabrir com a marca e sem ter avançado, aquele modo não serve por um dia.
   O som da música fica guardado no aparelho, então a separação continua da parte em que estava. */
const SEM_MEMORIA = 'Memória insuficiente neste aparelho. Separe esta música pelo computador, no Chrome ou no Edge.';
const CONTINUA = 'A separação tinha parado. Estou continuando de onde ela estava. Deixe esta tela aberta até terminar.';
const DIA = 864e5, pendentes = () => le('pendentes', []), poePendente = (id, x) => guarda('pendentes', [...pendentes().filter(p => p.id !== id), ...(x ? [{ ...pendentes().find(p => p.id === id), ...x, id }] : [])]);
let modos = [];
async function mede() {
  let placa = false; if (!SAFARI) try { placa = !!(await navigator.gpu?.requestAdapter()); } catch {} // no Safari, o motor da placa gasta memória demais
  const falhou = le('modosRuins', {}); guarda('falhou', null);
  modos = [placa && 'placa', self.crossOriginIsolated && 'nucleos', 'simples'].filter(m => m && !(Date.now() - falhou[m] < DIA));
}
// Outra aba separando: a marca é dela
const ocupado = !!(await navigator.locks?.query().catch(() => null))?.held?.some(t => t.name === 'ensaio-fila');
const marca = ocupado ? null : le('andando', null), caiu = marca && !marca.fundo && !marca.abrindo && !((pendentes().find(p => p.id === marca.id)?.feitas || 0) > (marca.feitas || 0));
if (marca) { guarda('andando', null); if (caiu) guarda('modosRuins', { ...le('modosRuins', {}), [marca.modo]: Date.now() }); }
await mede(); const semModo = !modos.length;
if (marca?.abrindo) alerta('A página fechou antes de terminar de guardar o som da música. Escolha o arquivo de novo e deixe esta tela aberta até a separação começar.');
else if (semModo && !pendentes().length) alerta(SEM_MEMORIA);
else if (!semModo && navigator.deviceMemory && navigator.deviceMemory < 4) alerta(`Este aparelho tem pouca memória (cerca de ${navigator.deviceMemory} GB). A separação pode não terminar. Se falhar, use o computador.`);
if (semModo) modos = ['simples']; // quem quiser insistir, pode
document.addEventListener('visibilitychange', () => { const m = le('andando', null); if (m) guarda('andando', { ...m, fundo: document.hidden }); });
addEventListener('pagehide', () => guarda('andando', null)); // fechou por vontade própria

/* Separar */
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
  return som;
}

/* As músicas guardadas. A lista fica no navegador e as faixas em pastas, uma por música */
const musicas = () => le('musicas', []), busca = id => musicas().find(m => m.id === id);
const anota = m => { const l = musicas(), i = l.findIndex(x => x.id === m.id); if (i < 0) l.unshift(m); else l[i] = m; guarda('musicas', l); };
const antiga = le('ultima', null); if (antiga) { anota({ ...antiga, id: '' }); guarda('ultima', null); } // de quando só a última ficava guardada
async function apaga(id) {
  poePendente(id, null);
  if (ult?.id === id && !$('#ouve').hidden && !separando) vaiParaLista(); // no computador, a lista fica ao lado da música aberta
  guarda('musicas', musicas().filter(m => m.id !== id));
  try { if (id) await (await (await pastaDe('')).getDirectoryHandle('musicas')).removeEntry(id, { recursive: true }); else for (const f in NOMES) await (await pastaDe('')).removeEntry(f + '.wav'); } catch (e) { console.warn(e); }
}
// Separação interrompida deixa uma pasta que não está na lista. Só limpa se nenhuma outra aba estiver separando
const sozinho = faz => navigator.locks ? navigator.locks.request('ensaio-fila', { ifAvailable: true }, t => t ? faz() : false) : faz();
const varre = () => sozinho(async () => { try { const d = await (await pastaDe('')).getDirectoryHandle('musicas'), tem = new Set([...musicas(), ...pendentes()].map(m => m.id)); const sobra = []; for await (const n of d.keys()) if (!tem.has(n)) sobra.push(n); for (const n of sobra) await d.removeEntry(n, { recursive: true }); } catch {} });
const POR_SEGUNDO = TAXA * 4 * 6, giga = b => b < 1e9 ? `${Math.max(1, Math.round(b / 1e6))} MB` : `${(b / 1e9).toFixed(1).replace('.', ',')} GB`;
const livre = async () => { try { const { quota, usage } = await navigator.storage.estimate(); return quota - usage; } catch { return Infinity; } };

/* O nome da música. Sai do arquivo na hora e melhora sozinho quando um catálogo confirma; o que a pessoa escreveu ninguém troca.
   Na música: nome, artista, arquivo (o nome original), nomeou: 'voce' ou 'catalogo' */
const doisNomes = m => [m.nome, m.artista].filter(Boolean).join(' - '), semNome = m => m.nome === 'Sem nome';
function renomeia(id, x) {
  const i = fila.find(f => f.id === id), m = busca(id); if ((m || i)?.nomeou === 'voce' && x.nomeou !== 'voce') return; if (i) { Object.assign(i, x); if (i.ouve) Object.assign(i.ouve, x); }
  if (m) anota({ ...m, ...x }); if (pendentes().some(p => p.id === id)) poePendente(id, x); if (ult?.id === id) { ult = m ? busca(id) : { ...ult, ...x }; pintaNome(); contaMix(); } pintaLista();
}
let vezNome = Promise.resolve();
const procuraNome = (id, partes) => vezNome = vezNome.then(async () => { try { const r = await noCatalogo(partes); renomeia(id, r ? { ...r, nomeou: 'catalogo' } : { nomeou: 'arquivo' }); } catch (e) { console.warn(e); } await new Promise(ok => setTimeout(ok, 1100)); }); // o MusicBrainz pede no máximo uma pergunta por segundo
function arrumaNomes() { // músicas separadas antes de existir o artista
  for (const m of musicas()) { if (m.nomeou) continue; const r = leNome(m.arquivo || m.nome); if (!m.arquivo) { const L = m.letra?.fonte === 'internet' ? m.letra : null; if (L?.titulo && L.artista) { const { nome } = leNome(L.titulo); renomeia(m.id, { nome, artista: L.artista, arquivo: m.nome, nomeou: 'letra' }); continue; } renomeia(m.id, { nome: r.nome, artista: r.artista, arquivo: m.nome }); } if (r.sem) renomeia(m.id, { nomeou: 'arquivo' }); else procuraNome(m.id, r.partes); }
}
function pintaNome() { $('#nome').textContent = ult.nome; $('#artista').textContent = ult.artista || (semNome(ult) ? ult.arquivo || '' : ''); $('#mudaNome').textContent = !$('#formNome').hidden ? 'Fechar' : semNome(ult) ? 'Dar nome' : 'Editar nome'; }
// O nome entra enquanto a pessoa escreve: não depende de tocar em nenhum botão para ficar guardado
const camposNome = $('#formNome').querySelectorAll('input'); let digitando = null; // { id, espera }
function guardaNome() {
  if (!digitando) return; const { id, espera } = digitando, [n, a] = [...camposNome].map(x => x.value.trim()), m = busca(id) || (ult?.id === id ? ult : null); clearTimeout(espera); digitando = null;
  if (m && (n || a) && (n !== m.nome || a !== (m.artista || ''))) renomeia(id, { nome: n || m.nome, artista: a, nomeou: 'voce', salva: 0 });
}
function fechaFormNome() { guardaNome(); $('#formNome').hidden = true; if (ult) pintaNome(); }
const escreveuNome = () => { clearTimeout(digitando?.espera); digitando = { id: ult.id, espera: setTimeout(guardaNome, 400) }; };
$('#formNome').oninput = escreveuNome; addEventListener('pagehide', guardaNome);
$('#mudaNome').onclick = () => { if (!$('#formNome').hidden) return fechaFormNome(); const [n, a] = camposNome; n.value = semNome(ult) ? '' : ult.nome; a.value = ult.artista || ''; $('#formNome').hidden = false; $('#mudaNome').textContent = 'Fechar'; n.focus(); };
$('#formNome').onsubmit = e => { e.preventDefault(); fechaFormNome(); };
/* A janela do nome, antes de baixar. A pessoa confere música e artista e escreve o final, como "Evidência do baixo".
   Devolve o final escolhido, ou null se ela desistiu. Sem "fim" para mudar, só pergunta que música é */
function pedeNome(id, titulo, fim, muda = true, botao = 'Baixar') {
  guardaNome(); $('#formNome').hidden = true; const m = busca(id), j = $('#janela'), [n, a, f] = j.querySelectorAll('input'), mostraFim = () => { $('#janelaVe').textContent = nomeDoArquivo({ nome: n.value.trim() || 'Sem nome', artista: a.value.trim() }, f.value.trim()); };
  $('#janelaTitulo').textContent = titulo; $('#janelaForm .bt').textContent = botao; n.value = semNome(m) ? '' : m.nome; a.value = m.artista || ''; f.value = fim; f.parentElement.hidden = !muda; j.oninput = mostraFim; mostraFim(); if (ult?.id === id) pintaNome();
  return new Promise(ok => {
    $('#janelaSai').onclick = () => j.close(); $('#janelaForm').onsubmit = e => { e.preventDefault(); j.returnValue = 'sim'; j.close('sim'); };
    j.onclose = () => { if (j.returnValue !== 'sim') return ok(null); const nome = n.value.trim(), artista = a.value.trim(); if ((nome || artista) && (nome !== m.nome || artista !== (m.artista || ''))) renomeia(id, { nome: nome || m.nome, artista, nomeou: 'voce', salva: 0 }); ok(f.value.trim() || fim); };
    j.returnValue = ''; j.showModal(); const foco = n.value && muda ? f : n; foco.focus(); foco.select();
  });
}

/* A fila. Cada item: { id, nome, arquivo, estado: espera, anda ou erro, fase, feito, resta, erro } */
let fila = [], atual = null, obreiro = null, modoAberto = null, trava = null, abrindo = null, rodando = false, solta = null;
class Cancelou extends Error {}
const larga = () => { obreiro?.terminate(); obreiro = modoAberto = null; guarda('andando', null); };
const acorda = async () => { try { if (rodando && !document.hidden) trava = await navigator.wakeLock?.request('screen'); } catch {} };
document.addEventListener('visibilitychange', acorda); // o navegador solta a tela acesa quando a aba sai da frente
function mudou(item, x) {
  Object.assign(item, x); const li = $('#fila').querySelector(`[data-id="${item.id}"]`); if (li) pintaItem(li, item);
  if (ult?.id === item.id && separando) { if (item.link) pintaPrazo(); $('#restaOuve').textContent = item.resta || ''; $('#barraOuve').value = item.feito || 0; }
}
function roda(modo, item) {
  return new Promise((ok, nao) => {
    if (modoAberto !== modo) { larga(); obreiro = new Worker('separa.js', { type: 'module' }); modoAberto = modo; }
    let t0 = 0, vigia, de = 0; solta = nao; const { dura } = item;
    // Em alguns aparelhos a placa de vídeo trava sem dar erro. Sem avanço por um minuto e meio, passa para o processador
    const avancou = () => { clearTimeout(vigia); if (modo === 'placa') vigia = setTimeout(() => nao(new Error('A placa de vídeo parou de responder')), 90000); };
    obreiro.onerror = e => { clearTimeout(vigia); nao(new Error(e.message || 'O motor não abriu')); };
    obreiro.onmessage = ({ data: d }) => {
      if (d.tipo === 'baixa') mudou(item, { fase: 'Baixando a inteligência', feito: d.feito, resta: `${Math.round(d.feito * 100)}%. Só na primeira vez.` });
      if (d.tipo === 'prepara') mudou(item, { fase: 'Preparando', feito: null, resta: 'Pode levar um minuto.' });
      if (d.tipo === 'parte') {
        if (!t0) { t0 = performance.now(); de = Math.max(0, d.feito - 1); } else poePendente(item.id, { feitas: d.feito, levou: Math.round(item.antes + (performance.now() - item.t) / 1000) }); // ao continuar, uma parte é refeita
        const andou = performance.now() - t0 > 100 && d.feito > de, falta = andou ? (performance.now() - t0) / (d.feito - de) * (d.total - d.feito) / 1000 : 0;
        mudou(item, { fase: 'Separando', feito: d.feito / d.total, resta: andou ? `Parte ${d.feito} de ${d.total}. Faltam cerca de ${falta > 90 ? Math.round(falta / 60) + ' minutos' : Math.ceil(falta) + ' segundos'}.` : `Parte ${d.feito} de ${d.total}`, ouve: d.feito ? { id: item.id, nome: item.nome, artista: item.artista, arquivo: item.arquivoNome, dura, modo } : null, pronto: d.pronto });
        // Uma música só: o player abre assim que dá para ouvir. Numa fila, a lista continua na tela
        if (d.feito === 1 && item.abre && !$('#escolhe').hidden) abrindo = ouvir(item.ouve, d.pronto).catch(e => { separando = false; console.warn(e); });
        else if (d.feito && separando && ult.id === item.id) chegou(d.pronto);
      }
      if (d.tipo === 'pronto' || d.tipo === 'erro') clearTimeout(vigia); else avancou();
      if (d.tipo === 'pronto') ok();
      if (d.tipo === 'erro') nao(new Error(d.texto));
    };
    const feitas = pendentes().find(p => p.id === item.id)?.feitas || 0; guarda('andando', { modo, id: item.id, feitas, fundo: document.hidden }); avancou();
    obreiro.postMessage({ modo, musica: item.id, amostras: item.amostras, feitas });
  });
}
const arquivoPronto = async f => { if (new DataView(await f.slice(0, 4).arrayBuffer().then(b => b.byteLength < 4 ? new ArrayBuffer(4) : b)).getUint32(0) !== 0x504b0304) return null; const z = await abreZip(f); if (!z?.['ensaio.json']) throw new Aviso('Este arquivo não é uma música do Ensaio RBK ou veio incompleto.'); return z; };
// Um ajudante que responde uma vez e fecha
const ajuda = (url, opcoes, dados, anda, passa = []) => new Promise(ok => { const w = new Worker(url, opcoes), fim = d => { w.terminate(); ok(d); }; w.onerror = e => fim({ erro: e.message || 'O ajudante não abriu' }); w.onmessage = ({ data: d }) => d.feito === undefined ? fim(d) : anda?.(d.feito); w.postMessage(dados, passa); });
async function importa(item, zip) {
  mudou(item, { estado: 'anda', fase: 'Abrindo a música pronta', feito: 0, resta: '' });
  const estragado = new Aviso('Este arquivo está incompleto. Baixe de novo e tente outra vez.'); let j; try { j = JSON.parse(new TextDecoder().decode(await zip['ensaio.json']())); } catch { throw estragado; }
  const { amostras, nomes, marca, app, versao, ...dados } = j; if (versao > 1) throw new Aviso('Este arquivo é de uma versão mais nova do app. Recarregue a página e tente de novo.');
  if (!(amostras > 0) || Object.keys(NOMES).some(id => !zip[`${nomes?.[id]}.mp3`])) throw estragado;
  const precisa = amostras * 24 * 1.02, tem = await livre(); if (tem < precisa) throw new Aviso(`Falta espaço neste aparelho: esta música ocupa ${giga(precisa)} e há ${giga(Math.max(0, tem))} para o app.`);
  let desvio = 0, n = 0; for (const id of [...Object.keys(NOMES)].sort((a, b) => (b === marca?.id) - (a === marca?.id))) { // a faixa da marca vai primeiro
    if (item.cancelado) throw new Cancelou(); let som; try { som = await decodifica(await zip[`${nomes[id]}.mp3`]()); } catch (e) { console.warn(e); throw estragado; }
    const esq = som.getChannelData(0).slice(), dir = som.numberOfChannels > 1 ? som.getChannelData(1).slice() : esq.slice();
    if (id === marca?.id) { let m = 0; for (let l = -1300; l <= 2600; l++) { let c = 0, q = 1e-9; for (let i = 0; i < marca.som.length; i++) { const v = (esq[marca.de + l + i] || 0) + (dir[marca.de + l + i] || 0); c += v * marca.som[i]; q += v * v; } c /= Math.sqrt(q); if (c > m) { m = c; desvio = l; } } }
    const r = await ajuda('pacote.js', { type: 'module' }, { musica: item.id, faixas: { [id]: [esq, dir] }, desvio, total: amostras }, null, [esq.buffer, dir.buffer]); if (r.erro) throw /quota/i.test(r.erro) ? new Aviso('Falta espaço livre neste aparelho. Apague alguma música da lista e tente de novo.') : new Error(r.erro);
    mudou(item, { feito: ++n / 6 });
  }
  if (item.cancelado) throw new Cancelou();
  anota({ ...dados, nome: String(dados.nome || item.nome), dura: amostras / TAXA, id: item.id, quando: Date.now(), pronta: true }); if (!busca(item.id).nomeou) arrumaNomes(); if (item.abre && !$('#escolhe').hidden) await ouvir(busca(item.id));
}
// Abre o arquivo escolhido, guarda só o som neste aparelho e solta o arquivo: dali em diante, um vídeo de 1 GB não pesa mais
async function guardaSom(item) {
  mudou(item, { estado: 'anda', fase: 'Tirando o som do arquivo', feito: null, resta: '' });
  let som; try { som = await abre(item.arquivo); } catch (e) { throw e instanceof Aviso ? e : new Aviso('Não consegui abrir o áudio deste arquivo. Tente MP3, M4A, WAV, MP4 ou MOV.'); }
  if (item.cancelado) throw new Cancelou(); const n = som.length, dura = n / TAXA, precisa = dura * (POR_SEGUNDO + TAXA * 8) * 1.02, tem = await livre();
  if (tem < precisa) throw new Aviso(`Falta espaço neste aparelho: esta música precisa de ${giga(precisa)} para separar e há ${giga(Math.max(0, tem))} para o app. Apague alguma da lista e tente de novo.`);
  const w = new Worker('som.js', { type: 'module' }), manda = (d, passa = []) => new Promise((ok, nao) => { w.onerror = e => nao(new Error(e.message || 'O ajudante não abriu')); w.onmessage = ({ data: r }) => r.erro ? nao(new Error(r.erro)) : ok(); w.postMessage(d, passa); });
  try {
    await manda({ musica: item.id }); const B = TAXA * 20;
    for (const c of [0, 1]) for (let i = 0; i < n; i += B) { if (item.cancelado) throw new Cancelou(); const x = som.getChannelData(Math.min(c, som.numberOfChannels - 1)).slice(i, i + B); await manda({ som: x, em: c * n + i }, [x.buffer]); mudou(item, { feito: (c * n + i) / n / 2 }); }
    await manda({ fim: 2 * n });
  } catch (e) { throw /quota/i.test(e.message) ? new Aviso('Falta espaço livre neste aparelho. Apague alguma música da lista e tente de novo.') : e; } finally { w.terminate(); }
  Object.assign(item, { amostras: n, dura, arquivo: null }); poePendente(item.id, { nome: item.nome, artista: item.artista, arquivoNome: item.arquivoNome, nomeou: item.nomeou, amostras: n, dura, feitas: 0, levou: 0 });
}
async function separa(item) {
  if (item.link) return chegaDoLink(item);
  if (item.arquivo) { const zip = await arquivoPronto(item.arquivo); if (zip) return importa(item, zip); guarda('andando', { modo: modos[0], id: item.id, abrindo: 1, fundo: document.hidden }); try { await guardaSom(item); } finally { guarda('andando', null); } }
  let erro; for (const modo of modos) {
    if (item.cancelado) throw new Cancelou(); mudou(item, { estado: 'anda', fase: 'Preparando', feito: null, resta: '' }); item.t = performance.now(); item.antes = pendentes().find(p => p.id === item.id)?.levou || 0;
    try {
      await roda(modo, item); guarda('andando', null); guarda('modosRuins', null);
      anota({ id: item.id, nome: item.nome, artista: item.artista, arquivo: item.arquivoNome, nomeou: item.nomeou, dura: item.dura, modo, levou: Math.round(item.antes + (performance.now() - item.t) / 1000), quando: Date.now() }); poePendente(item.id, null);
      pastaDe(item.id).then(p => p.removeEntry('som.pcm')).catch(e => console.warn(e)); mudou(item, { fase: 'Achando os acordes e as batidas', feito: null, resta: '' }); return;
    } catch (e) {
      larga(); await abrindo; if (separando && ult.id === item.id) { pausa(); espera = separando = false; vaiParaLista(); }
      if (e instanceof Cancelou) throw e; console.warn(modo, e); erro = e; mudou(item, { ouve: null, fase: 'Tentando de outro jeito', feito: null, resta: '' }); if (/baixou|download|fetch|load failed|quota/i.test(e.message)) break;
    }
  }
  throw new Aviso(/memory|alloc|range/i.test(erro.message) ? SEM_MEMORIA : /quota/i.test(erro.message) ? 'Falta espaço livre neste aparelho. Apague alguma música da lista e tente de novo.' : /fetch|baixou|download|load failed/i.test(erro.message) ? 'O download falhou. Confira a internet e tente de novo.' : `Não deu para separar neste aparelho. Detalhe: ${erro.message.slice(0, 160)}`);
}
// A trava da fila também avisa ao navegador que esta aba está trabalhando, para ele não a congelar em segundo plano
async function andaFila() {
  if (rodando) return; rodando = true; navigator.storage.persist?.().catch(() => {}); acorda();
  const foi = await sozinho(async () => {
    while ((atual = fila.find(i => i.estado === 'espera'))) {
      const item = atual; titulo();
      try { await separa(item); fila = fila.filter(i => i !== item); if (!fila.some(i => i.estado === 'espera')) larga(); pintaLista(); await terminou(item); await descobre(item.id); }
      catch (e) { if (e instanceof Cancelou) fila = fila.filter(i => i !== item); else { console.warn(e); mudou(item, { estado: 'erro', erro: e.message, arquivo: null }); } if (e instanceof Cancelou || !item.amostras) await apaga(item.id); }
      pintaLista();
    }
    return true;
  });
  larga(); if ($('#alerta').textContent === CONTINUA) alerta(''); trava?.release().catch(() => {}); trava = atual = null; rodando = false; titulo();
  if (!foi) { fila = fila.filter(i => i.estado !== 'espera'); alerta('O Ensaio já está separando músicas em outra aba. Use aquela aba ou espere terminar.'); pintaLista(); }
}
function poeNaFila(arquivos) {
  alerta(''); fila = fila.filter(i => i.estado !== 'erro' || i.amostras); const so = arquivos.length === 1 && !fila.some(i => i.estado !== 'erro');
  for (const arquivo of arquivos) {
    const cru = arquivo.name.replace(/\.[^.]+$/, ''), zip = /\.zip$/i.test(arquivo.name), { nome, artista } = zip ? { nome: cru } : primeiroNome(cru), item = { id: crypto.randomUUID(), nome, artista, arquivoNome: cru, arquivo, estado: 'espera', abre: so }; fila.push(item);
    if (!zip) etiquetas(arquivo).catch(() => ({})).then(d => { const r = primeiroNome(cru, d); renomeia(item.id, { nome: r.nome, artista: r.artista }); if (r.sem || r.certo) renomeia(item.id, { nomeou: 'arquivo' }); else procuraNome(item.id, r.partes); });
  }
  pintaLista(); andaFila();
}
function tira(item) {
  if (item !== atual || item.estado !== 'anda') { fila = fila.filter(i => i !== item); if (item.amostras) apaga(item.id); return pintaLista(); }
  item.cancelado = true; solta?.(new Cancelou());
}
const titulo = () => { const n = fila.filter(i => i.estado !== 'erro').length; document.title = n ? `(${n}) Separando - Ensaio RBK` : 'Ensaio RBK'; };
addEventListener('beforeunload', e => { if (rodando) e.preventDefault(); }); // fechar a aba perde a fila

/* A lista na tela */
const cria = (tag, texto, classe) => { const e = document.createElement(tag); if (texto) e.textContent = texto; if (classe) e.className = classe; return e; };
function pintaItem(li, i) {
  if (!li.firstChild) { const d = cria('div'); d.append(cria('b'), cria('small')); const o = cria('button', 'Ouvir'), x = cria('button', 'Cancelar'); o.onclick = () => { if (i.estado !== 'erro') return ouvir(i.ouve, i.pronto).catch(e => console.warn(e)); i.estado = 'espera'; pintaLista(); andaFila(); }; x.onclick = () => tira(i); li.append(d, o, x, cria('progress')); li.lastChild.max = 1; li.lastChild.setAttribute('aria-label', `Separação de ${i.nome}`); }
  const [d, o, x, barra] = li.children; d.firstChild.textContent = semNome(i) ? i.arquivoNome : doisNomes(i); d.lastChild.textContent = i.estado === 'erro' ? i.erro : i.estado === 'espera' ? 'Na fila' : `${i.fase}. ${i.resta || ''}`;
  const denovo = i.estado === 'erro' && i.amostras; o.hidden = !i.ouve && !denovo; o.textContent = denovo ? 'Continuar' : 'Ouvir'; x.textContent = i.estado === 'erro' ? denovo ? 'Desistir' : 'Fechar' : i.estado === 'espera' ? 'Tirar' : 'Cancelar'; x.setAttribute('aria-label', `${x.textContent}: ${i.nome}`); o.setAttribute('aria-label', `${o.textContent}: ${i.nome}`);
  barra.hidden = i.estado !== 'anda'; if (i.feito == null) barra.removeAttribute('value'); else barra.value = i.feito; li.className = i.estado;
}
function pintaLista() {
  $('#filaQuadro').hidden = !fila.length; const soLink = fila.length > 0 && fila.every(i => i.link); $('#filaQuadro h2').textContent = soLink ? 'Abrindo a música' : 'Separando'; $('#filaQuadro .nota').hidden = soLink; $('#fila').replaceChildren(...fila.map(i => { const li = cria('li'); li.dataset.id = i.id; pintaItem(li, i); return li; }));
  const l = musicas(); $('#guardadas').hidden = !l.length; titulo();
  $('#musicas').replaceChildren(...l.map(m => {
    const li = cria('li'), gera = cria('small', escrevendo?.id === m.id ? escrevendo.diz : '', 'gera'), a = cria('button', '', 'abre'), g = cria('button', 'Salvar'), x = cria('button', 'Apagar'); li.dataset.id = m.id; if (ult?.id === m.id && !$('#ouve').hidden) a.setAttribute('aria-current', 'true'); a.append(cria('b', m.nome), cria('small', `${m.artista ? `${m.artista}, ` : semNome(m) && m.arquivo ? `${m.arquivo}, ` : ''}${minutos(m.dura)}, ${m.salva ? `arquivo salvo (${giga(m.salva)})` : `ocupa ${giga(m.dura * POR_SEGUNDO)}`}${m.veio && !m.ficou ? `, sai do app em ${diasPara(m.ate)}` : ''}`), gera);
    g.disabled = x.disabled = !!salvando; g.setAttribute('aria-label', `Salvar em um arquivo: ${m.nome}`); g.onclick = async () => { if (!semNome(m) || await pedeNome(m.id, 'Salvar em um arquivo', 'Ensaio RBK', false) !== null) salva(busca(m.id)); };
    a.onclick = () => ouvir(m).catch(async e => { console.warn(e); mostra('escolhe'); if (e.name === 'NotFoundError') { await apaga(m.id); alerta(`"${m.nome}" não está mais neste aparelho. O navegador apagou os arquivos.`); } else alerta('Não consegui abrir esta música. Tente de novo.'); pintaLista(); });
    let certo = 0; x.setAttribute('aria-label', `Apagar: ${m.nome}`); x.onclick = async () => { if (!certo) { x.textContent = 'Apagar mesmo?'; certo = setTimeout(() => { certo = 0; x.textContent = 'Apagar'; }, 4000); return; } clearTimeout(certo); await apaga(m.id); pintaLista(); };
    li.append(a, g, x); return li;
  }));
  const faltam = l.filter(m => !m.salva).length; $('#salvaTodas').hidden = faltam < 2; $('#salvaTodas').disabled = !!salvando; $('#salvaTodas').textContent = `Salvar as ${faltam} que faltam`;
  const semLetra = l.filter(m => !m.letra && !m.semVoz).length; $('#todasLetras').hidden = semLetra < 2; $('#todasLetras').disabled = !!escrevendo; $('#todasLetras').textContent = escrevendo ? `Gerando a letra de "${escrevendo.nome}"` : `Gerar a letra das ${semLetra} que faltam`;
  const usa = l.reduce((s, m) => s + m.dura * POR_SEGUNDO, 0); $('#espaco').textContent = l.length ? `${l.length} ${l.length === 1 ? 'música ocupa' : 'músicas ocupam'} ${giga(usa)} neste aparelho.` : '';
}
const baixaArquivo = (arquivo, nome) => { const a = cria('a'), u = URL.createObjectURL(arquivo); a.href = u; a.download = nome; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); };
/* Salvar a música pronta em um arquivo, para o Drive ou para o grupo */
let salvando = null;
// O que vai junto com a música. Fica de fora o que só vale neste aparelho
const paraFora = m => { const { id, quando, pronta, salva, volumes, destaque, nuvem, veio, ate, ficou, ...dados } = m; return dados; };
async function montaPacote(id, anda, link) {
  await descobre(id); const dados = paraFora(busca(id)), r = await ajuda('pacote.js', { type: 'module' }, { musica: id, dados, link, ids: Object.keys(NOMES), nomes: Object.fromEntries(Object.keys(NOMES).map(x => [x, nomeDoArquivo(dados, `Trilha ${NOMES[x]}`)])) }, anda);
  if (r.erro) throw new Error(r.erro); return { dados, arquivo: r.arquivo };
}
async function salva(m) {
  if (salvando) return; salvando = m.id; const diz = t => { const e = $('#musicas').querySelector(`[data-id="${m.id}"] small`); if (e) e.textContent = t; }; pintaLista(); diz('Montando o arquivo');
  try {
    const { id } = m, { dados, arquivo } = await montaPacote(id, f => diz(`Montando o arquivo: ${Math.round(f * 100)}%`)), r = { arquivo };
    baixaArquivo(r.arquivo, `${nomeDoArquivo(dados, 'Ensaio RBK')}.zip`);
    if (busca(id)) anota({ ...busca(id), salva: r.arquivo.size, ficou: true }); return true;
  } catch (e) { console.warn(e); alerta(`Não consegui montar o arquivo de "${m.nome}". Tente de novo.`); } finally { salvando = null; pintaLista(); }
}
$('#salvaTodas').onclick = async () => { for (const m of musicas().filter(m => !m.salva)) if (!await salva(m)) break; };
function vaiParaLista() { pausa(); fechaAviso(); espera = false; mostra('escolhe'); pintaLista(); }

/* Ouvir. As faixas são lidas do arquivo aos poucos e tocam juntas no mesmo relógio */
let ctx, mesa, tambor, estalo, tomNo = null,  ganhos = {}, arqs = {}, ult, tocando = false, pos = 0, base = 0, prox = 0, lote = 0, ligadas = {}, semitons = 0, urls = [], relogio, soltos = new Set(), botoes = {}, isolada = null;
const BLOCO = 2;
let pronto = 0, separando = false, espera = false; // pronto: até que amostra dá para tocar. espera: a música alcançou a separação
async function ouvir(musica, ate = 0) { // ate: só quando a separação ainda está andando
  guardaNome(); musica = busca(musica.id) || musica; await leFaixa(musica.id, 'voz', 0, 1); // some se o navegador limpou os arquivos
  pausa(); botaoToca('Tocar'); largaLimpo(); // no computador, dá para trocar de música com outra tocando
  const viva = atual?.id === musica.id && atual.pronto; // andou mais um pouco enquanto abria
  ult = musica; separando = !!ate; pronto = ate ? viva || ate : Math.round(ult.dura * TAXA); espera = false;
  pos = 0; isolada = null; if (semitons) tom(-semitons); mostraTom(); velocidade(1);
  niveis = { ...busca(musica.id)?.volumes }; destaque = busca(musica.id)?.destaque || null; if (destaque) destaque.muda = false; $('#faixas').replaceChildren();
  for (const [id, nome] of Object.entries(NOMES)) {
    ligadas[id] = true;
    const li = document.createElement('li'), onda = document.createElement('div'), b = document.createElement('b'), so = document.createElement('button'), liga = document.createElement('button'), baixa = document.createElement('a');
    b.textContent = nome; liga.className = 'som'; liga.title = 'Ligar ou desligar'; liga.innerHTML = icone('M4 9.5v5h3.5l4.5 4v-13l-4.5 4zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11', 'sim') + icone('M4 9.5v5h3.5l4.5 4v-13l-4.5 4zM16 9.5l5 5M21 9.5l-5 5', 'nao'); liga.setAttribute('aria-pressed', 'true'); liga.setAttribute('aria-label', `Som: ${nome}`);
    so.className = 'isola'; so.innerHTML = icone('M4 14v-2a8 8 0 0 1 16 0v2M5 14h.5a2 2 0 0 1 2 2v2.5a2 2 0 0 1-4 0V16A2 2 0 0 1 5 14ZM18.5 14h.5a2 2 0 0 1 1.5 2v2.5a2 2 0 0 1-4 0V16a2 2 0 0 1 2-2Z') + 'Isolar'; so.setAttribute('aria-label', `Isolar: ${nome}`); so.onclick = () => isola(isolada === id ? null : id);
    liga.onclick = () => { if (isolada) { for (const x in NOMES) ligadas[x] = x === isolada; isolada = null; } ligadas[id] = !ligadas[id]; isola(null); };
    const vol = document.createElement('input'); vol.type = 'range'; vol.className = 'volume'; vol.max = 100; vol.value = niveis[id] ?? 100; vol.setAttribute('aria-label', `Volume: ${nome}`); vol.title = 'Volume'; vol.style.setProperty('--pos', `${vol.value}%`);
    vol.oninput = () => { niveis[id] = +vol.value; if (destaque) destaque.antes[id] = id === destaque.id ? niveis[id] : Math.min(100, niveis[id] * 2); vol.style.setProperty('--pos', `${vol.value}%`); volumes(); if (limpo && isolada === id) { limpo.no.gain.cancelScheduledValues(ctx.currentTime); limpo.no.gain.setTargetAtTime(limpo.ganho * nivel(id) ** 2, ctx.currentTime, .015); } };
    vol.onchange = () => { anotaVolumes(); contaMix(); };
    const realca = document.createElement('button'); realca.className = 'realca'; realca.innerHTML = icone('m12 3.5 2.6 5.4 5.9.8-4.300 4.100 1 5.9-5.200-2.8-5.200 2.8 1-5.9-4.300-4.100 5.9-.8z'); realca.onclick = () => destaca(destaque?.id === id ? null : id);
    botoes[id] = { li, so, liga, baixa, onda, vol, realca }; li.dataset.id = id; onda.className = 'onda'; onda.onclick = e => { const q = onda.getBoundingClientRect(); vaiPara(Math.max(0, Math.min(.999, (e.clientX - q.left) / q.width)) * ult.dura); };
    baixa.className = 'baixa'; baixa.title = 'Baixar'; baixa.onclick = e => baixaFaixa(e, id); baixa.setAttribute('aria-label', `Baixar: ${nome}`); baixa.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0-5-5m5 5 5-5M5 20h14"/></svg>';
    li.append(b, realca, onda, liga, vol, so, baixa); $('#faixas').append(li);
  }
  $('#formNome').hidden = true; salvouAgora = null; pintaPrazo(); pintaNome(); $('#tempo').max = ult.dura; $('#tempo').value = 0; $('#hora').textContent = minutos(0); $('#dura').textContent = minutos(ult.dura); poeAgulha(0); comecaOndas();
  faxina?.terminate(); esperas.clear(); reforcos = {}; faxina = new Worker('limpa.js', { type: 'module' }); 
  faxina.onmessage = ({ data: d }) => { esperas.get(d.vez)?.(d); esperas.delete(d.vez); }; faxina.onerror = () => { for (const f of esperas.values()) f({ erro: 'A limpeza não abriu' }); esperas.clear(); faxina = null; };
  corrigindo = nomeando = false; fechaAviso(); $('#nomeMix').hidden = true; laco = null; contaLaco(); if ($('#ouve').hidden) scrollTo(0, 0); mostra('ouve'); isola(null); pintaLista(); pintaLetra();
  $('#separando').hidden = !separando || !!ult.veio; $('#restaOuve').textContent = separando && atual?.resta || ''; $('#barraOuve').value = separando && atual?.feito || 0; $('#resultado').textContent = $('#nome').title = '';
  if (!separando) return completa();
  if (ult.acordes) { desenhaCifra(); mostraTom(); contaPulso(); return pintaLetra(); } // veio por um link: só falta o som
  $('#acordes').hidden = true; $('#tomOriginal').textContent = 'Os acordes aparecem quando a separação terminar.'; contaPulso();
}
// Com a separação inteira: libera os arquivos para baixar, os acordes e o metrônomo
async function completa() {
  const pasta = await pastaDe(ult.id); urls.forEach(u => URL.revokeObjectURL(u)); urls = [];
  for (const id in NOMES) { arqs[id] = await (await pasta.getFileHandle(id + '.wav')).getFile(); const u = URL.createObjectURL(new Blob([arqs[id]], { type: 'audio/wav' })); urls.push(u); botoes[id].baixa.href = u; }
  $('#nome').title = ult.pronta ? '' : `Separada em ${minutos(ult.levou)}, pelo ${DIZ[ult.modo]}.`.replace('pelo placa', 'pela placa');
  cifra(); pintaLetra(); contaMix();
}
async function terminou(item) {
  await abrindo; abrindo = null; if (!separando || ult.id !== item.id) return;
  ult = musicas().find(m => m.id === item.id); separando = false; reforcos = {}; $('#separando').hidden = true; pintaPrazo(); chegou(Math.round(ult.dura * TAXA)); return completa();
}
function chegou(ate) { pronto = ate; medeOndas(); if (espera && (!separando || pronto / TAXA - pos > (ult.veio ? 3 : 10))) toca(); }

/* O desenho do som em cada faixa. Clicar nele pula para aquele ponto */
const COLUNAS = 240; let ondas = null, forcas = {}, medidas = 0;
const poeAgulha = t => $('#ouve').style.setProperty('--p', `${ult?.dura ? Math.min(100, t / ult.dura * 100) : 0}%`);
function comecaOndas() {
  ondas?.terminate(); forcas = {}; medidas = 0; const w = ondas = new Worker('ondas.js', { type: 'module' });
  for (const id in NOMES) forcas[id] = new Float32Array(COLUNAS);
  w.onmessage = ({ data: d }) => { if (w !== ondas) return; if (d.erro) return console.warn(d.erro); for (const id in d.forcas) forcas[id].set(d.forcas[id], d.de); pintaOndas(); };
  w.onerror = e => console.warn(e.message); medeOndas();
}
function medeOndas() { // enquanto separa, mede só o pedaço que chegou
  if (!ondas) return; const ate = Math.min(COLUNAS, Math.floor(pronto / TAXA / ult.dura * COLUNAS + .01)); if (ate <= medidas) return;
  ondas.postMessage({ musica: ult.id, ids: Object.keys(NOMES), dura: ult.dura, colunas: COLUNAS, de: medidas, ate }); medidas = ate;
}
function pintaOndas() {
  const maior = Math.max(.02, ...Object.values(forcas).map(f => Math.max(...f)));
  for (const id in NOMES) {
    let d = ''; forcas[id].forEach((v, i) => { const a = Math.max(1.5, (v / maior) ** .75 * 48); d += `M${i * 3} ${(50 - a).toFixed(1)}h2v${(2 * a).toFixed(1)}h-2z`; });
    const svg = `<svg viewBox="0 0 ${COLUNAS * 3} 100" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/></svg>`; botoes[id].onda.innerHTML = svg + svg;
  }
}

/* Cifra: os acordes saem das faixas separadas, ficam guardados e acompanham a música e o tom */
const SUS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], BEM = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
let naHora = -1, atraso = 0, vel = 1; // vel: 1 é a velocidade da gravação
// Fá, si bemol, mi bemol, lá bemol e ré bemol (e as relativas menores) se escrevem com bemol
const escala = () => { const t = ult?.tom; if (!t) return SUS; const maior = (t[0] + (t[1] ? 3 : 0) + semitons + 24) % 12; return [5, 10, 3, 8, 1].includes(maior) ? BEM : SUS; };
const nota = n => escala()[(n + semitons + 24) % 12];
const nomeAcorde = ([, f, t, b]) => f < 0 ? '–' : nota(f) + (typeof t === 'string' ? t : TIPOS[t][0]) + (b >= 0 ? '/' + nota(b) : '');
// Acordes e batidas de uma música guardada. Roda uma vez só por música, também para a que não está aberta
const descobrindo = new Map();
async function descobre(id, avisa) {
  await descobrindo.get(id);
  const vai = (async () => {
    const poe = x => { const m = busca(id); if (!m) return null; anota({ ...m, ...x }); avisa?.(busca(id)); return m; }; let m = busca(id);
    if (m && !m.acordes) { const d = await ajuda('cifra.js', { type: 'module' }, id); if (d.erro) console.warn(d.erro); m = poe({ acordes: d.lista || [], tom: d.tom || null }) && busca(id); }
    if (m && !m.pulso && !m.semPulso) {
      const arqs = {}, pasta = await pastaDe(id); for (const f in NOMES) arqs[f] = await (await pasta.getFileHandle(f + '.wav')).getFile();
      const d = await ajuda('batida.js', {}, { arqs, acordes: m.acordes }); if (d.erro) console.warn(d.erro); poe({ pulso: d.pulso || null, semPulso: !d.pulso });
    }
  })().catch(e => console.warn(e)); descobrindo.set(id, vai); await vai; if (descobrindo.get(id) === vai) descobrindo.delete(id);
  avisa?.(busca(id));
}
function cifra() {
  const id = ult.id; naHora = -1; $('#acordes').hidden = true; $('#tomOriginal').textContent = 'Descobrindo os acordes'; contaPulso(); if (ult.acordes) desenhaCifra();
  descobre(id, m => { if (!m || ult.id !== id || separando) return; const antes = ult; ult = m; if (m.acordes && !antes.acordes) desenhaCifra(); contaPulso(); if (m.pulso && !antes.pulso) zeraClique(); });
}
function desenhaCifra() {
  const tem = ult.acordes.some(a => a[1] >= 0); $('#acordes').hidden = !tem;
  $('#tomOriginal').textContent = !tem || !ult.tom ? 'Não encontrei acordes nesta música.' : ''; mostraTom();
  $('#acordes').replaceChildren(...ult.acordes.map(a => { const b = document.createElement('button'); b.textContent = nomeAcorde(a); b.setAttribute('aria-label', `${b.textContent}, em ${minutos(a[0])}`); b.onclick = () => vaiPara(a[0]); return b; }));
  naHora = -1; pintaLetra(); segueCifra(agora());
}
function segueCifra(t) {
  t -= atraso * vel; segueLetra(t);
  if (!ult?.acordes || $('#acordes').hidden) return;
  let k = 0; while (k + 1 < ult.acordes.length && ult.acordes[k + 1][0] <= t + .05) k++;
  if (k === naHora) return; const L = $('#acordes').children; $('#acordes .on')?.classList.remove('on'); L[k].classList.add('on'); naHora = k;
  $('#acordes').scrollTo({ left: L[k].offsetLeft - parseFloat(getComputedStyle($('#acordes')).paddingLeft), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}
/* Mixagem: o jeito que a tela está agora. Dá para baixar num áudio só ou guardar com um nome, quantas a pessoa quiser em cada música */
const finais = new Map(); // o final que a pessoa já deu a cada mixagem nesta visita
let montando = null, falhouMix = '', nomeando = false; // montando: { diz, larga }
const mixAgora = () => ({ volumes: Object.fromEntries(Object.keys(NOMES).map(id => [id, niveis[id] ?? 100])), fora: Object.keys(NOMES).filter(id => !ligadas[id]), isolada, semitons, vel });
const chaveMix = x => JSON.stringify([Object.keys(NOMES).map(id => x.isolada ? id === x.isolada ? x.volumes[id] ?? 100 : 0 : x.fora.includes(id) ? 0 : x.volumes[id] ?? 100), x.isolada || '', x.semitons, x.vel]);
const curto = id => NOMES[id].toLowerCase();
function resumoMix(x) {
  const t = []; if (x.isolada) t.push(`só ${curto(x.isolada)}`); else for (const id in NOMES) if (x.fora.includes(id) || !x.volumes[id]) t.push(`sem ${curto(id)}`); else if (x.volumes[id] < 100) t.push(`${curto(id)} ${x.volumes[id]}%`);
  if (x.semitons) t.push(`tom ${x.semitons > 0 ? '+' : '−'}${Math.abs(x.semitons)}`); if (x.vel !== 1) t.push(`velocidade ${Math.round(x.vel * 100)}%`); if (clique && comCompasso()) t.push('com metrônomo'); const r = t.join(', '); return r ? r[0].toUpperCase() + r.slice(1) : 'Igual à gravação';
}
function nomeMix(x) {
  if (x.isolada) return `Só ${curto(x.isolada)}`; const v = Object.keys(NOMES).map(id => [x.fora.includes(id) ? 0 : x.volumes[id], id]).sort((a, b) => b[0] - a[0]), mudas = v.filter(a => !a[0]);
  if (v[0][0] > v[1][0]) return v[1][0] ? `${NOMES[v[0][1]]} em destaque` : `Só ${curto(v[0][1])}`; if (mudas.length === 1) return `Sem ${curto(mudas[0][1])}`; return `Mixagem ${(ult.mixes?.length || 0) + 1}`;
}
const guardaMixes = mixes => { anota({ ...busca(ult.id), mixes, salva: 0 }); ult = busca(ult.id); pintaLista(); contaMix(); };
function contaMix() {
  if (!ult || !botoes.voz) return; const x = mixAgora(), k = chaveMix(x), l = ult.mixes || [], atualMix = l.find(m => chaveMix(m) === k);
  const vazia = !x.isolada && x.fora.length === Object.keys(NOMES).length; $('#mixDiz').textContent = montando ? montando.diz : separando ? ult.veio ? '' : 'Dá para baixar quando a separação terminar' : falhouMix;
  $('#baixaMix').lastChild.textContent = montando ? 'Cancelar' : 'Baixar'; $('#baixaMix').setAttribute('aria-label', montando ? 'Cancelar' : 'Baixar a mixagem'); $('#baixaMix').classList.toggle('para', !!montando); $('#baixaMix').title = resumoMix(x); $('#baixaMix').disabled = !montando && (separando || vazia); $('#mandaMix').disabled = !!montando || separando || vazia; $('#guardaMix').disabled = separando; $('#guardaMix').hidden = nomeando;
  const c = $('#mixes'), crua = !x.isolada && !x.fora.length && Object.values(x.volumes).every(v => v === 100), pinta = JSON.stringify([ult.id, l.map(m => m.nome), atualMix?.nome, crua, separando]); if (c.dataset.pinta === pinta) return; c.dataset.pinta = pinta; // não refaz os botões enquanto o volume corre
  const original = cria('button', 'Original', 'ficha'); original.title = 'Todas as trilhas no volume da gravação'; original.setAttribute('aria-pressed', crua && !atualMix); original.onclick = () => poeMix({ volumes: {}, fora: [], isolada: null, semitons, vel });
  c.replaceChildren(original, ...separando ? [] : l.map(m => { const b = cria('button', m.nome, 'ficha'); b.setAttribute('aria-pressed', m === atualMix); b.title = resumoMix(m); b.onclick = () => poeMix(m); return b; }));
  if (atualMix && !separando) { let certo = 0; const a = cria('button', 'Apagar', 'ficha some1'); a.setAttribute('aria-label', `Apagar a mixagem ${atualMix.nome}`); a.onclick = () => { if (!certo) { a.textContent = 'Apagar mesmo?'; certo = setTimeout(() => { certo = 0; a.textContent = 'Apagar'; }, 4000); return; } clearTimeout(certo); guardaMixes(l.filter(m => m !== atualMix)); }; c.append(a); }
}
const anotaVolumes = () => { const m = busca(ult.id); if (m) anota({ ...m, volumes: { ...niveis }, destaque }); };
const poeVolume = (id, v) => { niveis[id] = v; const c = botoes[id].vol; c.value = v; c.style.setProperty('--pos', `${v}%`); };
const contaDestaque = () => { for (const id in botoes) { const b = botoes[id].realca, meu = destaque?.id === id; b.setAttribute('aria-pressed', meu); b.setAttribute('aria-label', `Destacar: ${NOMES[id]}`); b.title = meu ? 'Tirar o destaque e devolver os volumes' : 'Destacar: abaixa as outras pela metade'; } };
/* Destaque: uma trilha vai para a frente e as outras caem para a metade. Outro toque devolve os volumes de antes.
   destaque: { id, antes: volumes sem o destaque, muda: true se a trilha estava desligada } */
function destaca(id) {
  const antes = destaque?.antes || Object.fromEntries(Object.keys(NOMES).map(x => [x, niveis[x] ?? 100])); if (destaque?.muda) ligadas[destaque.id] = false;
  destaque = id && { id, antes, muda: !ligadas[id] }; if (id) ligadas[id] = true;
  for (const x in NOMES) poeVolume(x, !id ? antes[x] : x === id ? 100 : Math.round(antes[x] / 2)); anotaVolumes(); isola(null);
}
function poeMix(m) {
  destaque = null;
  for (const id in NOMES) { poeVolume(id, m.volumes[id] ?? 100); ligadas[id] = !m.fora.includes(id); }
  anotaVolumes(); if (m.semitons !== semitons) tom(m.semitons - semitons); velocidade(m.vel); isola(NOMES[m.isolada] ? m.isolada : null);
}
function fechaNome() { nomeando = false; $('#nomeMix').hidden = true; contaMix(); }
$('#guardaMix').onclick = () => { const x = mixAgora(), n = $('#nomeMix input'); nomeando = true; $('#nomeMix').hidden = false; n.value = (ult.mixes || []).find(m => chaveMix(m) === chaveMix(x))?.nome || nomeMix(x); contaMix(); n.focus(); n.select(); };
$('#nomeMix').onsubmit = e => { e.preventDefault(); const x = mixAgora(), nome = $('#nomeMix input').value.trim() || nomeMix(x), l = [...ult.mixes || []], i = l.findIndex(m => m.nome.toLowerCase() === nome.toLowerCase()); if (i < 0) l.push({ nome, ...x }); else l[i] = { nome, ...x }; fechaNome(); guardaMixes(l); }; // o mesmo nome troca a que estava guardada
$('#nomeMix [type=button]').onclick = fechaNome;
async function montaAudio(pede, m) {
  const w = new Worker('mix.js', { type: 'module' }), diz = pede.wav ? `Preparando ${NOMES[pede.so]}` : 'Montando o áudio'; falhouMix = ''; montando = { diz }; contaMix();
  const r = await new Promise(ok => { montando.larga = () => ok({}); w.onerror = e => ok({ erro: e.message || 'O ajudante não abriu' }); w.onmessage = ({ data: d }) => { if (d.feito === undefined) return ok(d); montando.diz = `${diz}: ${Math.round(d.feito * 100)}%`; contaMix(); }; w.postMessage({ musica: m.id, ids: Object.keys(NOMES), total: Math.round(m.dura * TAXA), limpeza, semitons: pede.so === 'bateria' ? 0 : semitons, vel, cliques: [], ...pede }); });
  w.terminate(); montando = null; return r;
}
const falhouAudio = r => { if (r.erro) { console.warn(r.erro); falhouMix = 'Não consegui montar o áudio. Tente de novo.'; } contaMix(); };
// Uma faixa só: sem limpeza e no tom original é o próprio arquivo guardado, na hora. Senão, sai como se ouve no app
async function baixaFaixa(e, id) {
  e.preventDefault(); const b = botoes[id].baixa, som = arqs[id], musica = ult.id, crua = !limpeza && !semitons && vel === 1; if (montando || !b.href) return;
  const pede = { faixas: { [id]: 1 }, so: id, cru: true, wav: true, limpeza, semitons: id === 'bateria' ? 0 : semitons, vel }, tom = semitons;
  if (semNome(ult) && await pedeNome(musica, `Baixar ${curto(id)}`, `Trilha ${NOMES[id]}`, false) === null) return; const m = busca(musica);
  if (crua) return baixaArquivo(new Blob([som], { type: 'audio/wav' }), `${nomeDoArquivo(m, `Trilha ${NOMES[id]}`)}.wav`);
  b.classList.add('anda');
  const partes = [`Trilha ${NOMES[id]}`, pede.semitons ? `tom ${tom > 0 ? '+' : ''}${tom}` : '', pede.vel !== 1 ? `${Math.round(pede.vel * 100)}%` : ''].filter(Boolean), r = await montaAudio(pede, m); b.classList.remove('anda'); if (r.arquivo) baixaArquivo(r.arquivo, `${nomeDoArquivo(m, ...partes)}.wav`); falhouAudio(r);
}
// O nome vai no arquivo e também dentro dele, para aparecer em quem toca o áudio
const comNome = (som, m, fim) => new File([etiqueta(semNome(m) ? '' : m.nome, m.artista, fim), som], `${nomeDoArquivo(m, fim)}.mp3`, { type: 'audio/mpeg' });
const igual = x => resumoMix(x) === 'Igual à gravação';
// Confere o nome da mixagem que está na tela. Devolve null se a pessoa desistiu
async function nomeiaMix(titulo, botao) {
  const mix = mixAgora(), id = ult.id, chave = chaveMix(mix), fim = await pedeNome(id, titulo, finais.get(id + chave) ?? (busca(id).mixes || []).find(q => chaveMix(q) === chave)?.nome ?? (igual(mix) ? '' : nomeMix(mix)), true, botao);
  if (fim === null) return null; finais.set(id + chave, fim); return { id, mix, fim };
}
// Monta a mixagem como está na tela e baixa em MP3
$('#baixaMix').onclick = async () => {
  if (montando) return montando.larga();
  const x = mixAgora(), limpa = limpeza, cliques = clique && comCompasso() ? ult.pulso.lista : [], jeito = { semitons: x.isolada === 'bateria' ? 0 : semitons, vel };
  const faixas = {}; if (x.isolada) faixas[x.isolada] = nivel(x.isolada) ** 2; else for (const id in NOMES) if (ligadas[id] && nivel(id)) faixas[id] = nivel(id) ** 2;
  const n = await nomeiaMix('Baixar mixagem', 'Baixar'); if (!n || montando) return;
  const r = await montaAudio({ faixas, so: x.isolada, limpeza: limpa, ...jeito, cliques }, busca(n.id)); if (r.arquivo) { const f = comNome(r.arquivo, busca(n.id), n.fim); baixaArquivo(f, f.name); } falhouAudio(r);
};
/* Enviar. Vai uma mensagem só, com o nome da música e o link, que abre no app as trilhas e a mixagem. O áudio não vai junto porque o
   WhatsApp do iPhone perde o texto ou o arquivo quando os dois saem no mesmo envio; quem recebe baixa pelo app.
   As trilhas ficam na internet por 7 dias, só para a entrega; no mesmo dia, outro link da música usa as que já subiram */
const PRAZO = 7 * DIA; let envio = null; // { id, mix, fim, corta, feito, falhou, link, ate }
const diasPara = t => { const d = Math.max(1, Math.ceil((t - Date.now()) / DIA)); return d === 1 ? '1 dia' : `${d} dias`; }, diaMes = t => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
function pintaEnvio(diz = '') {
  const { link, falhou, feito, ate } = envio; $('#enviaTitulo').textContent = link ? 'Tudo pronto' : falhou ? 'Não deu para enviar' : 'Preparando o envio';
  $('#enviaDiz').textContent = diz || (link ? `Quem tiver o link ouve a música até ${diaMes(ate)}.` : falhou ? `${falhou} Se quiser mandar só o áudio, use Baixar.` : 'Preparando as trilhas');
  $('#enviaVai').hidden = !link && !falhou; $('#enviaVai').textContent = link ? 'Enviar' : 'Tentar de novo'; $('#enviaSai').textContent = link || falhou ? 'Fechar' : 'Cancelar';
  $('#enviaAnda').hidden = !!link || !!falhou; if (feito == null) $('#enviaAnda').removeAttribute('value'); else $('#enviaAnda').value = feito;
}
async function preparaLink(e) {
  const { id, mix, fim } = e, passo = (diz, feito) => { e.feito = feito; if (envio === e) pintaEnvio(diz); }; e.falhou = ''; passo('Preparando as trilhas', null);
  try {
    let { nuvem } = busca(id); if (!nuvem || Date.now() - nuvem.quando > DIA) {
      const { arquivo } = await montaPacote(id, f => passo(`Preparando as trilhas: ${Math.round(f * 100)}%`, f / 2), true); e.corta.signal.throwIfAborted();
      nuvem = await sobe(arquivo, f => passo(`Enviando as trilhas: ${Math.round(f * 100)}%`, .5 + f / 2), e.corta.signal); if (busca(id)) anota({ ...busca(id), nuvem }); if (ult?.id === id) ult = busca(id) || ult;
    }
    const m = busca(id); passo('Criando o link', null); e.link = await criaLink({ id: nuvem.id, subiu: nuvem.quando, titulo: nomeDoArquivo(m, fim), dados: paraFora(m), mix, fim }, e.corta.signal); e.ate = nuvem.quando + PRAZO;
  } catch (x) { if (x.name === 'AbortError') return; console.warn(x); e.falhou = x instanceof SemLink ? x.message : 'Não consegui preparar as trilhas.'; }
  if (envio !== e) return; pintaEnvio(); if (e.link && navigator.userActivation?.isActive) mandaLink(true);
}
// O navegador só abre a janela de enviar logo depois de um toque. Se as trilhas já estavam na internet, vai direto; se demorou, pede mais um
function mandaLink(sozinho) {
  const e = envio, texto = `${nomeDoArquivo(busca(e.id), e.fim)}\nAbra no Ensaio RBK e ouça cada trilha separada:\n${e.link}\nO link vale até ${diaMes(e.ate)}.`, foi = () => { if (envio === e) $('#envia').close(); };
  if (!navigator.share) { if (!sozinho) { open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank', 'noopener'); foi(); } return; }
  navigator.share({ text: texto }).then(foi, x => { if (x.name === 'AbortError' || sozinho) return; console.warn(x); if (envio === e) pintaEnvio('Não consegui abrir o envio. Toque de novo.'); });
}
$('#enviaVai').onclick = () => envio.link ? mandaLink() : preparaLink(envio);
$('#enviaSai').onclick = () => $('#envia').close(); $('#envia').onclose = () => { envio?.corta.abort(); envio = null; };
$('#mandaMix').onclick = async () => {
  const n = await nomeiaMix('Enviar a música', 'Enviar'); if (!n || envio || !busca(n.id)) return;
  envio = { ...n, corta: new AbortController() }; $('#enviaNome').textContent = nomeDoArquivo(busca(n.id), n.fim); pintaEnvio(); $('#envia').showModal(); preparaLink(envio);
};

/* O aviso de quem recebeu: até quando a música fica e o botão para ficar com ela. Sem salvar, ela sai do aparelho quando o link vence */
const APARELHO = matchMedia('(pointer:coarse)').matches ? 'celular' : 'computador'; let salvouAgora = null;
function pintaPrazo() {
  const m = ult?.veio && (busca(ult.id) || ult), q = $('#prazo'), [p, b] = q.children, feito = m && salvouAgora === m.id; q.hidden = !m || m.ficou && !feito; if (q.hidden) return;
  b.hidden = feito; b.disabled = separando; b.textContent = separando ? `Carregando${atual?.feito ? `: ${Math.round(atual.feito * 100)}%` : ''}` : `Salvar no ${APARELHO}`;
  p.textContent = feito ? 'Salva. Ela fica em Suas músicas, mesmo depois que o link vencer.' : m.ate > Date.now() ? `Esta música fica só por mais ${diasPara(m.ate)}. Salve para não perder.` : 'O link desta música venceu. Salve para não perder.';
}
$('#prazo button').onclick = () => { navigator.storage.persist?.().catch(() => {}); anota({ ...busca(ult.id), ficou: true }); ult = busca(ult.id); salvouAgora = ult.id; pintaPrazo(); pintaLista(); };
const venceu = async () => { for (const m of musicas()) if (m.veio && !m.ficou && m.ate < Date.now()) await apaga(m.id); };

/* Receber. O link abre a música que já está no aparelho ou vai buscar as trilhas, já separadas. Elas chegam em pedaços e o primeiro já toca */
const semCodigo = () => history.replaceState(null, '', location.pathname);
const mixDoLink = (m = {}) => { const n = (v, a, b, padrao) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : padrao; return { volumes: Object.fromEntries(Object.keys(NOMES).map(id => [id, n(m?.volumes?.[id], 0, 100, 100)])), fora: Object.keys(NOMES).filter(id => Array.isArray(m?.fora) && m.fora.includes(id)), isolada: Object.hasOwn(NOMES, m?.isolada) ? m.isolada : null, semitons: Math.round(n(m?.semitons, -12, 12, 0)), vel: n(m?.vel, .5, 1.5, 1) }; };
const PEDACO = TAXA * 10, ANTES = 4608; // os mesmos do pacote.js
async function chegaDoLink(item) {
  mudou(item, { estado: 'anda', fase: 'Carregando as trilhas', feito: null, resta: '' }); const { codigo, zip, dados, mix, nuvem } = item.link, ids = Object.keys(NOMES), extra = { veio: codigo, nuvem, ate: nuvem.quando + PRAZO }, w = new Worker('pacote.js', { type: 'module' });
  const grava = (d, passa) => new Promise((ok, nao) => { w.onerror = e => nao(new Error(e.message || 'O ajudante não abriu')); w.onmessage = ({ data: r }) => r.erro ? nao(new Error(r.erro)) : ok(); w.postMessage(d, passa); });
  let total = 0, k = 0, marca, desvio = null, faixas = {};
  try {
    for await (const [nome, bytes, veio] of noCaminho(zip, () => item.cancelado)) {
      if (nome === 'ensaio.json') {
        total = JSON.parse(new TextDecoder().decode(bytes)).amostras; if (!(total > 0 && total <= MAXIMO * TAXA * 1.01)) throw new Error('download estragado');
        const precisa = total * 24 * 1.02, tem = await livre(); if (tem < precisa) throw new Aviso(`Falta espaço neste aparelho: esta música ocupa ${giga(precisa)} e há ${giga(Math.max(0, tem))} para o app.`); continue;
      }
      const id = nome.split('-')[1]; if (id === 'marca') { marca = JSON.parse(new TextDecoder().decode(bytes)); continue; } if (!Object.hasOwn(NOMES, id)) continue;
      const som = await decodifica(bytes.buffer), esq = som.getChannelData(0).slice(); faixas[id] = [esq, som.numberOfChannels > 1 ? som.getChannelData(1).slice() : esq.slice()]; if (Object.keys(faixas).length < ids.length) continue;
      desvio = achaDesvio(marca, faixas[marca?.id] || faixas.voz, desvio); const em = k++ * PEDACO, n = Math.min(PEDACO, total - em); await grava({ musica: item.id, faixas, desvio: desvio + ANTES, total, em, n }, Object.values(faixas).flat().map(x => x.buffer)); faixas = {};
      mudou(item, { feito: veio, ouve: { ...dados, ...extra, id: item.id, nome: item.nome, dura: total / TAXA, pronta: true }, pronto: em + n });
      if (k === 1 && item.abre && !$('#escolhe').hidden) abrindo = ouvir(item.ouve, item.pronto).then(() => poeMix(mix)).catch(e => { separando = false; console.warn(e); });
      else if (separando && ult.id === item.id) { await abrindo; chegou(item.pronto); }
    }
    if (item.cancelado) throw new Cancelou(); if (!total || k * PEDACO < total) throw new Error('download incompleto');
    await abrindo; anota({ ...item.ouve, nome: item.nome, artista: item.artista, nomeou: item.nomeou, quando: Date.now(), ...(ult?.id === item.id && { volumes: { ...niveis }, destaque }) }); semCodigo();
  } catch (e) {
    await abrindo; if (separando && ult.id === item.id) { pausa(); espera = separando = false; vaiParaLista(); }
    if ([Cancelou, Aviso, SemLink].some(c => e instanceof c)) throw e; console.warn(e); throw new Aviso(/quota/i.test(e.message) ? 'Falta espaço livre neste aparelho. Apague alguma música da lista e tente de novo.' : 'A internet falhou no meio do caminho. Toque no link de novo.');
  } finally { w.terminate(); }
}
async function recebe(codigo) {
  alerta('Abrindo a música do link'); let j; try { j = await leLink(codigo); } catch (e) { console.warn(e); return alerta(e.message); }
  const mix = mixDoLink(j.mix), dados = paraFora(j.dados), tem = musicas().find(m => m.veio === codigo || m.nuvem?.id === j.id); alerta('');
  if (tem) try { await ouvir(tem); poeMix(mix); return semCodigo(); } catch (e) { console.warn(e); await apaga(tem.id); }
  if (j.fim && !igual(mix) && !(dados.mixes || []).some(m => m.nome === j.fim)) dados.mixes = [...dados.mixes || [], { nome: j.fim, ...mix }];
  fila.unshift({ id: crypto.randomUUID(), nome: String(dados.nome || 'Música'), artista: String(dados.artista || ''), nomeou: dados.nomeou, estado: 'espera', abre: true, link: { codigo, zip: j.zip, dados, mix, nuvem: { id: j.id, quando: j.subiu } } }); pintaLista(); andaFila();
}

/* Repetir um trecho: um toque marca o começo, outro marca o fim e já repete, o terceiro desliga */
let laco = null;
function contaLaco() { const b = $('#laco'); b.children[1].textContent = !laco ? 'Repetir' : laco.length < 2 ? 'Fim' : 'Parar'; b.title = laco ? '' : 'Repetir um trecho: toque no começo e depois no fim'; b.setAttribute('aria-pressed', !!laco); $('#lacoDiz').hidden = !laco; $('#lacoDiz').textContent = !laco ? '' : laco.length < 2 ? `Começa em ${minutos(laco[0])}. Toque em Fim para repetir.` : `Repetindo de ${minutos(laco[0])} a ${minutos(laco[1])}`; }
$('#laco').onclick = () => { const t = agora(); if (!laco) laco = [t]; else if (laco.length === 2) laco = null; else if (t - laco[0] > 1) laco.push(t); else laco = [t]; contaLaco(); if (laco?.length === 2 && tocando) vaiPara(laco[0]); };

/* Letra com cifra. A IA ouve a voz separada, a internet confere as palavras e os acordes entram em cima delas */
let escrevendo = null, corrigindo = false, aviso = '', linhaAgora = -1, mexeu = 0; // escrevendo: { id, nome, diz, etapa, feito, larga }
let aba = 'trilhas';
const poeLetra = (id, x) => { const m = busca(id); if (!m) return; anota({ ...m, ...x, salva: 0 }); if (ult?.id === id) { ult = busca(id); pintaLetra(); } };
function ouveVoz(id, modelo) {
  const m = busca(id); return new Promise((ok, nao) => {
    const w = new Worker('transcreve.js', { type: 'module' }); escrevendo.larga = () => { w.terminate(); nao(new Cancelou()); }; w.onerror = e => { w.terminate(); nao(new Error(e.message || 'O ajudante não abriu')); };
    w.onmessage = ({ data: d }) => { if (d.fase) { if (escrevendo) { escrevendo.etapa = d.fase === 'baixa' ? 0 : 1; escrevendo.feito = d.feito; escrevendo.diz = d.fase === 'baixa' ? `Baixando a inteligência da letra: ${Math.round(d.feito * 100)}%. Só na primeira vez.` : `Ouvindo a voz: ${Math.round(d.feito * 100)}%`; } return contaLetra(); } w.terminate(); d.erro ? nao(new Error(d.erro)) : ok(d.palavras); };
    w.postMessage({ musica: id, total: Math.round(m.dura * TAXA), modelo });
  });
}
async function confere(id, ouvidas, nome) { // sem internet ou sem versão parecida, fica o que o app ouviu
  let r = null, semRede = false; try { r = await naInternet(nome, ouvidas); } catch (e) { console.warn(e); semRede = true; }
  return r ? { ...r, fonte: 'internet', ouvidas } : { linhas: soOuvida(ouvidas), fonte: 'ouvida', semRede, ouvidas };
}
async function fazLetra(id, { modelo = 'leve', nome, denovo } = {}) {
  if (escrevendo) return false; const m = busca(id); if (!m) return false; escrevendo = { id, nome: m.nome, diz: 'Abrindo a voz', etapa: denovo ? 2 : 0, feito: null, cuidado: modelo === 'cuidado' }; aviso = ''; if (ult?.id === id) pintaLetra(); pintaLista(); let deu = false;
  try {
    const palavras = denovo ? m.letra.ouvidas : await ouveVoz(id, modelo);
    if (!palavras.length) { poeLetra(id, { semVoz: true }); return true; }
    Object.assign(escrevendo, { diz: 'Conferindo a letra na internet', etapa: 2, feito: null, larga: null }); contaLetra(); const letra = await confere(id, palavras, nome || (semNome(m) ? '' : doisNomes(m))); if (modelo === 'cuidado' || (denovo && m.letra.cuidado)) letra.cuidado = true; poeLetra(id, { letra, semVoz: false }); deu = true;
    if (letra.fonte === 'internet' && letra.artista) { const agoraM = busca(id); if (semNome(agoraM)) renomeia(id, { nome: leNome(letra.titulo).nome, artista: letra.artista, nomeou: 'letra' }); else if (!agoraM.artista) renomeia(id, { artista: letra.artista }); } // a letra confirmada também diz que música é
    return true;
  } catch (e) { if (!(e instanceof Cancelou)) { console.warn(e); aviso = /fetch|network|load|50\d|429/i.test(e.message) ? 'O download falhou. Confira a internet e tente de novo.' : /memory|alloc/i.test(e.message) ? 'Faltou memória neste aparelho. Gere a letra pelo computador.' : 'Não consegui gerar a letra. Tente de novo.'; } return false; } finally { escrevendo = null; pintaLista(); if (ult) pintaLetra(); if (deu && !(aba === 'letra' && ult?.id === id && !$('#ouve').hidden)) avisa(ult?.id === id ? 'A letra ficou pronta' : `A letra de "${busca(id)?.nome}" ficou pronta`, 'Ver a letra', async () => { const m = busca(id); if (!m) return; try { if (ult?.id !== id || $('#ouve').hidden) await ouvir(m); poeAba('letra'); } catch (e) { console.warn(e); } }, 15000); }
}
// A letra é gerada, mostra quanto falta e aparece pronta no mesmo lugar: a aba Letra e cifra
function poeAba(a) { aba = a; if (a === 'trilhas') corrigindo = false; pintaLetra(); naHora = -1; if (ult) segueCifra(agora()); if (a === 'letra') scrollTo(0, 0); } // a fileira de acordes não rola enquanto está escondida
$('#abaTrilhas').onclick = () => poeAba('trilhas'); $('#abaLetra').onclick = () => poeAba('letra');
const ETAPAS = ['Baixar a inteligência da letra', 'Ouvir a voz separada', 'Conferir a letra na internet'];
function contaLetra() {
  const e = escrevendo, meu = e && e.id === ult?.id, pct = e?.feito == null ? '' : `${Math.round(e.feito * 100)}%`, linha = e && $('#musicas').querySelector(`[data-id="${e.id}"] .gera`); if (linha) linha.textContent = e.diz;
  $('#selo').textContent = meu ? pct || '...' : ''; $('#selo').style.setProperty('--g', pct || '0%');
  if (meu) [...$('#letra').querySelectorAll('.etapas>div')].forEach((d, i) => { // muda só o que andou, para o Cancelar continuar no lugar
    const [n, , q, barra] = d.children, foi = i < e.etapa, vai = i === e.etapa; d.className = foi ? 'foi' : vai ? 'vai' : ''; n.textContent = foi ? '✓' : i + 1; q.textContent = foi ? 'Pronto' : vai ? pct : ''; if (vai && pct) barra.value = e.feito; else barra.removeAttribute('value');
  });
}
$('#corrige').onclick = () => { corrigindo = !corrigindo; pintaLetra(); };
function pintaEspera(s) { // ainda sem letra: o que vai acontecer aqui, ou quanto falta
  const e = escrevendo, meu = e?.id === ult.id, c = cria('div', '', 'conta'), botao = cria('button', '', 'bt');
  if (meu) {
    const etapas = cria('div', '', 'etapas'); etapas.append(...ETAPAS.map(t => { const d = cria('div'), b = cria('progress'); b.max = 1; b.setAttribute('aria-label', t); d.append(cria('i'), cria('span', t), cria('span'), b); return d; }));
    botao.textContent = 'Cancelar'; botao.className = 'bt claro'; botao.onclick = () => escrevendo?.larga?.();
    c.append(cria('h2', 'Gerando a letra com cifra'), cria('p', 'Pode tocar a música ou voltar às trilhas. O app avisa quando ficar pronta, e ela aparece aqui.'), etapas, botao);
  } else {
    botao.textContent = ult.semVoz ? 'Tentar de novo' : 'Gerar letra com cifra'; botao.disabled = separando || !!e; botao.onclick = () => fazLetra(ult.id);
    c.append(cria('h2', ult.semVoz ? 'Não ouvi ninguém cantando' : 'A letra com cifra aparece aqui'), cria('p', 'O app ouve a voz, confere a letra na internet e põe cada acorde em cima da palavra certa. Você pode tocar a música enquanto isso.'));
    if (aviso) { const p = cria('p', aviso, 'falhou'); p.setAttribute('role', 'alert'); c.append(p); }
    c.append(botao, cria('p', separando ? 'Dá para gerar quando a separação terminar.' : e ? `Gerando agora a de "${e.nome}". Depois dela, dá para gerar esta.` : 'Na primeira vez, baixa 250 MB. Use o Wi-Fi.', 'nota'));
  }
  s.replaceChildren(c); contaLetra();
}
$('#todasLetras').onclick = async () => { for (const m of musicas().filter(m => !m.letra && !m.semVoz)) if (!await fazLetra(m.id)) break; };
const comoFoi = l => l.fonte === 'sua' ? 'Letra corrigida por você.' : l.fonte === 'internet' ? l.votos > 1 ? `Letra confirmada: ${l.votos} versões na internet iguais e parecidas com o que o app ouviu.` : `Só uma versão na internet se parece com a gravação${l.artista ? `, de ${l.artista}` : ''}. Confira de ouvido.` : l.semRede ? 'Não consegui consultar a internet. Esta é a letra que o app ouviu e pode ter erros.' : 'Não achei esta letra na internet. Esta é a que o app ouviu e pode ter erros.';
function pintaLetra() {
  if (!ult) return; const L = ult.letra, s = $('#letra'), pronta = !!L && (!separando || !!ult.veio) && escrevendo?.id !== ult.id, ve = aba === 'letra'; linhaAgora = -1; if (!pronta) corrigindo = false; contaLetra();
  $('#ouve').classList.toggle('vendo', ve); $('#ouve').classList.toggle('lendo', ve && pronta); $('#abaTrilhas').setAttribute('aria-pressed', !ve); $('#abaLetra').setAttribute('aria-pressed', ve);
  $('#corrige').hidden = !ve || !pronta; $('#corrige').setAttribute('aria-pressed', corrigindo); $('#corrige').lastChild.textContent = corrigindo ? 'Fechar' : 'Corrigir'; $('#corrige').setAttribute('aria-label', corrigindo ? 'Fechar a correção' : 'Corrigir a letra'); s.classList.toggle('escreve', corrigindo);
  if (!ve) return s.replaceChildren(); if (!pronta) return pintaEspera(s); if (corrigindo) return pintaCorrecao(s, L);
  const caixa = cria('div', '', 'linhas'), ac = ult.acordes || []; caixa.id = 'linhas'; for (const e of ['wheel', 'touchmove']) caixa.addEventListener(e, () => { mexeu = Date.now(); }, { passive: true });
  const acorde = i => { const b = cria('button', nomeAcorde(ac[i]), 'ac'); b.setAttribute('aria-label', `Corrigir acorde ${b.textContent}`); b.onclick = e => { e.stopPropagation(); corrigeAcorde(i, b.closest('.verso')); }; return b; };
  for (const l of comCifra(L.linhas, ac)) {
    const d = cria('div', '', 'verso'); d.dataset.t = l.t; d.onclick = e => { if (!e.target.closest('form')) vaiPara(Math.max(0, l.t - .3)); };
    if (l.palavras) for (const w of l.palavras) { const p = cria('span', '', 'pal'), c = cria('span', '', 'acs'); c.append(...w.ac.map(acorde)); p.append(c, cria('span', w.p)); d.append(p, ' '); } else { d.classList.add('so'); d.append(...l.ac.map(acorde)); }
    caixa.append(d);
  }
  caixa.append(cria('p', `${comoFoi(L)} Toque em uma frase para ir até ela, ou em um acorde para corrigir.`, 'nota')); s.replaceChildren(caixa); segueLetra(agora());
}
function segueLetra(t) {
  const c = $('#linhas'); if (!c) return; const V = c.querySelectorAll('.verso'); let k = -1; while (k + 1 < V.length && +V[k + 1].dataset.t <= t + .15) k++;
  if (k === linhaAgora) return; V[linhaAgora]?.classList.remove('on'); V[k]?.classList.add('on'); linhaAgora = k;
  if (Date.now() - mexeu > 4000 && !c.querySelector('form')) c.scrollTo({ top: k < 0 ? 0 : V[k].offsetTop - (V[k - 1]?.offsetHeight || 0) - (V[k - 2]?.offsetHeight || 0) - 2, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}
function corrigeAcorde(i, verso) {
  $('#linhas form')?.remove(); const eu = nomeAcorde(ult.acordes[i]), igual = ult.acordes.filter(a => nomeAcorde(a) === eu).length, f = cria('form', '', 'troca'), n = cria('input'), so = cria('button', igual > 1 ? 'Trocar só este' : 'Trocar'), todos = cria('button', `Trocar os ${igual} iguais`), sai = cria('button', 'Fechar'), diz = cria('small');
  n.value = eu; n.setAttribute('aria-label', 'Acorde certo'); n.autocapitalize = 'characters'; n.spellcheck = false; todos.type = sai.type = 'button'; todos.hidden = igual < 2; sai.onclick = () => f.remove();
  const troca = todas => { const x = leAcorde(n.value); if (!x) { diz.textContent = 'Não entendi. Escreva como G, F#m7 ou C/E.'; return; } const v = [x[0] < 0 ? -1 : (x[0] - semitons + 24) % 12, x[1], x[2] < 0 ? -1 : (x[2] - semitons + 24) % 12]; const acordes = ult.acordes.map((a, k) => k === i || (todas && nomeAcorde(a) === eu) ? [a[0], ...v] : a); anota({ ...busca(ult.id), acordes, salva: 0 }); ult = busca(ult.id); desenhaCifra(); };
  f.onsubmit = e => { e.preventDefault(); troca(false); }; todos.onclick = () => troca(true); f.append(n, so, todos, sai, diz); verso.after(f); n.focus(); n.select();
}
function pintaCorrecao(s, L) {
  const id = ult.id, t = cria('textarea'), nome = cria('input'), acha = cria('button', 'Buscar de novo'), bem = cria('button', 'Ouvir com mais cuidado'), ok = cria('button', 'Salvar a letra', 'bt'), r1 = cria('label', 'Uma frase por linha'), r2 = cria('label', 'Nome da música, para buscar na internet'), linha = cria('div', '', 'busca');
  t.value = L.linhas.map(l => l.map(p => p[1]).join(' ')).join('\n'); nome.value = L.titulo || (semNome(ult) ? '' : doisNomes(ult)); r1.append(t); r2.append(nome); linha.append(r2, acha);
  ok.onclick = () => { const linhas = corrige(t.value, L.linhas); corrigindo = false; if (!linhas.length) return poeLetra(id, { letra: undefined }); poeLetra(id, { letra: { ...L, linhas, fonte: t.value.trim() === L.linhas.map(l => l.map(p => p[1]).join(' ')).join('\n') ? L.fonte : 'sua' } }); };
  acha.onclick = () => { corrigindo = false; fazLetra(id, { denovo: true, nome: nome.value }); }; bem.onclick = () => { corrigindo = false; fazLetra(id, { modelo: 'cuidado', nome: nome.value }); };
  s.replaceChildren(r1, ok, ...(L.ouvidas ? [linha] : []), ...(L.cuidado ? [] : [bem, cria('p', 'Usa uma inteligência maior, que erra menos e demora mais. Baixa 760 MB na primeira vez; use o computador.', 'nota')]));
}
function vaiPara(v) { const ia = tocando || espera; pausa(); espera = false; if (separando) v = Math.min(v, Math.max(0, pronto / TAXA - 3)); pos = v; // só dá para pular até onde já separou
  $('#tempo').value = v; $('#hora').textContent = minutos(v); poeAgulha(v); segueCifra(v); if (ia) toca(); }
const saida = id => id === 'bateria' ? tambor : mesa;
function ligaSom() {
  if (ctx) return;
  if (navigator.audioSession) navigator.audioSession.type = 'playback'; // no iPhone, toca mesmo no modo silencioso
  ctx = new AudioContext({ sampleRate: TAXA });
  // Três caminhos: os instrumentos, a bateria (que não muda de tom, só de velocidade) e o metrônomo. No fim de cada um, uma espera para os três saírem juntos
  [mesa, tambor, estalo] = [0, 1, 2].map(() => { const g = ctx.createGain(), espera = ctx.createDelay(1); g.espera = espera; g.connect(espera); espera.connect(ctx.destination); return g; });
  for (const id in NOMES) { ganhos[id] = ctx.createGain(); ganhos[id].gain.value = volume(id); ganhos[id].connect(saida(id)); }
}
async function carrega(meu) { // deixa sempre alguns segundos prontos à frente
  while (tocando && meu === lote && prox - ctx.currentTime < 5) {
    const seg = pos + (prox - base) * vel; if (seg >= pronto / TAXA - .01) break;
    const ini = Math.round(seg * TAXA), fim = Math.min(ini + BLOCO * TAXA, pronto), quando = prox, n = fim - ini; if (n <= 0) break;
    prox += n / TAXA / vel;
    const pcm = await Promise.all(Object.keys(NOMES).map(async id => [id, await leFaixa(ult.id, id, ini, fim)]));
    if (meu !== lote) return;
    for (const [id, x] of pcm) {
      const b = ctx.createBuffer(2, n, TAXA), e = b.getChannelData(0), d = b.getChannelData(1);
      for (let i = 0; i < n; i++) { e[i] = x[2 * i] / 32768; d[i] = x[2 * i + 1] / 32768; }
      const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = vel; s.connect(ganhos[id]); s.start(quando); soltos.add(s); s.onended = () => { soltos.delete(s); s.disconnect(); };
    }
  }
}

/* Isolar: fica só um instrumento, com limpeza ao vivo e volume reforçado. O som cru entra na hora; o limpo assume assim que fica pronto */
let limpeza = true, faxina = null, vez = 0, reforcos = {}, limpo = null; const esperas = new Map();
const pede = x => new Promise(ok => { if (!faxina) return ok({ erro: 'sem limpeza' }); esperas.set(++vez, ok); faxina.postMessage({ ...x, vez, ids: Object.keys(NOMES), total: pronto, musica: ult.id }); });
let niveis = {}, destaque = null; const nivel = id => (niveis[id] ?? 100) / 100; // o volume que a pessoa escolheu para cada faixa, guardado com a música
const volume = id => (isolada ? id === isolada && !limpo ? reforcos[id]?.ganho || 1 : 0 : ligadas[id] ? 1 : 0) * nivel(id) ** 2;
function volumes(quando = ctx?.currentTime) { for (const id in ganhos) { ganhos[id].gain.cancelScheduledValues(quando); ganhos[id].gain.setTargetAtTime(volume(id), quando, .015); } }
function largaLimpo() { if (!limpo) return; const l = limpo; limpo = null; l.no.gain.cancelScheduledValues(ctx.currentTime); l.no.gain.setTargetAtTime(0, ctx.currentTime, .015); setTimeout(() => { for (const s of l.sons) { try { s.stop(); } catch {} } l.no.disconnect(); }, 150); }
function isola(id) {
  largaLimpo(); isolada = id;
  for (const x in botoes) { const { li, so, liga } = botoes[x], soa = id ? x === id : ligadas[x]; so.setAttribute('aria-pressed', x === id); liga.setAttribute('aria-pressed', soa); li.classList.toggle('muda', !soa); } contaDestaque();
  $('#limpeza').setAttribute('aria-pressed', limpeza);
  volumes(); contaMix(); if (id && tocando) comecaLimpo(lote);
}
async function comecaLimpo(meu) {
  const id = isolada, atual = () => tocando && meu === lote && isolada === id && limpeza; if (!id) return;
  if (!reforcos[id] || pronto > 2 * reforcos[id].ate) { const ate = pronto, r = await pede({ reforco: 1, id }); if (r.erro) return console.warn(r.erro); reforcos[id] = { ...r, ate }; if (isolada === id) volumes(); }
  if (!atual() || limpo) return;
  const l = { no: ctx.createGain(), sons: new Set(), ganho: reforcos[id].ganho, falhas: 0 }, eu = () => atual() && (limpo === l || !comecou); let comecou = false;
  l.no.gain.value = 0; l.no.connect(saida(id));
  let ini = Math.round((agora() + .5) * TAXA); // o primeiro pedaço é curto, para o som limpo entrar logo
  for (;;) {
    const n = Math.min((comecou ? BLOCO : 1) * TAXA, Math.round(ult.dura * TAXA) - ini); if (n <= 0) return;
    while (separando && ini + n + TAXA / 2 > pronto) { await new Promise(ok => setTimeout(ok, 200)); if (!eu()) { if (!comecou) l.no.disconnect(); return; } }
    const r = await pede({ id, ini, n, forte: reforcos[id].forte }); if (!eu()) { if (!comecou) l.no.disconnect(); return; } if (r.erro) { console.warn(r.erro); largaLimpo(); return volumes(); }
    const quando = base + (ini / TAXA - pos) / vel; // no mesmo relógio das outras faixas
    if (quando < ctx.currentTime + .03) { if (comecou) { largaLimpo(); return volumes(); } ini = Math.round((agora() + 1) * TAXA); if (++l.falhas > 3) return l.no.disconnect(); continue; } // aparelho lento: segue com o som cru
    const b = ctx.createBuffer(2, n, TAXA); b.copyToChannel(r.som[0], 0); b.copyToChannel(r.som[1], 1);
    const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = vel; s.connect(l.no); s.start(quando); l.sons.add(s); soltos.add(s); s.onended = () => { l.sons.delete(s); soltos.delete(s); s.disconnect(); };
    if (!comecou) { comecou = true; limpo = l; l.no.gain.setTargetAtTime(l.ganho * nivel(id) ** 2, quando, .015); volumes(quando); }
    ini += n; while (eu() && base + (ini / TAXA - pos) / vel - ctx.currentTime > 4) await new Promise(ok => setTimeout(ok, 200));
    if (!eu()) return;
  }
}

/* Metrônomo: toca em cima das batidas achadas na música, não num BPM fixo */
let clique = false, estalos = new Set(), sonsClique = null, proxima = 0;
const comCompasso = () => ult?.pulso?.lista?.length;
function contaPulso() { const p = ult?.pulso || (ult?.semPulso ? null : undefined); const diz = p === undefined ? separando ? 'Liga quando a separação terminar' : 'Achando a pulsação' : p ? `${Math.round(p.bpm)} BPM` : 'Sem pulsação clara', b = $('#metro'); $('#bpm').textContent = p ? Math.round(p.bpm) : ''; b.title = diz; b.setAttribute('aria-label', `Metrônomo. ${diz}`); b.disabled = !p; b.setAttribute('aria-pressed', clique && !!p); }
function zeraClique() { for (const s of estalos) { try { s.stop(); } catch {} } estalos.clear(); const t = agora() + .02; proxima = comCompasso() ? ult.pulso.lista.findIndex(b => b[0] >= t) : -1; }
function marcaTempo() {
  if (!clique || proxima < 0 || !comCompasso()) return;
  sonsClique ??= [1100, 1650].map(f => { const b = ctx.createBuffer(1, 2205, TAXA), x = b.getChannelData(0); for (let i = 0; i < 2205; i++) x[i] = Math.sin(2 * Math.PI * f * i / TAXA) * Math.exp(-i / 350) * Math.min(1, i / 20); return b; });
  for (; proxima < ult.pulso.lista.length; proxima++) { // com folga, porque fora da tela o relógio da página anda devagar
    const [h, um] = ult.pulso.lista[proxima], quando = base + (h - pos) / vel; if (quando > ctx.currentTime + 2.5) break; if (quando < ctx.currentTime) continue;
    const s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = um ? .75 : .5; s.buffer = sonsClique[um]; s.connect(g); g.connect(estalo); s.start(quando); estalos.add(s); s.onended = () => { estalos.delete(s); s.disconnect(); g.disconnect(); };
  }
}
const agora = () => tocando ? Math.max(pos, Math.min(separando ? pronto / TAXA : ult.dura, pos + (ctx.currentTime - base) * vel)) : pos;
async function toca() {
  ligaSom(); ctx.resume(); espera = false; tocando = true; botaoToca('Pausar'); if (pos >= ult.dura - .1) pos = 0;
  base = prox = ctx.currentTime + .25; const meu = ++lote; carrega(meu); zeraClique(); marcaTempo(); volumes(); comecaLimpo(meu);
  clearInterval(relogio); relogio = setInterval(() => {
    carrega(meu); marcaTempo(); const t = agora(); if (document.activeElement !== $('#tempo') || !arrasta) $('#tempo').value = t; $('#hora').textContent = minutos(t); poeAgulha(t); segueCifra(t);
    if (laco?.length === 2 && t >= laco[1]) return vaiPara(laco[0]);
    if (t >= ult.dura) { pausa(); pos = 0; } else if (separando && t >= pronto / TAXA - .05) { pausa(); espera = true; botaoToca('Esperando'); }
  }, 60);
}
function pausa() { if (!tocando) return; pos = agora(); tocando = false; lote++; largaLimpo(); zeraClique(); clearInterval(relogio); for (const s of soltos) { try { s.stop(); } catch {} } soltos.clear(); botaoToca('Tocar'); }
const mostraTom = () => {
  const conta = semitons ? `${semitons > 0 ? '+' : '−'}${Math.abs(semitons)}` : '', t = ult?.tom, nome = t && nota(t[0]) + (t[1] ? 'm' : ''), antes = semitons; let orig = '';
  if (t) { semitons = 0; orig = nota(t[0]) + (t[1] ? 'm' : ''); semitons = antes; }
  $('#semi').textContent = nome || conta || 'Tom'; $('#tomDiz').textContent = t ? conta ? `${conta}, original ${orig}` : 'Tom original' : conta ? Math.abs(semitons) === 1 ? 'semitom' : 'semitons' : 'original';
  $('#original').setAttribute('aria-pressed', !semitons); contaMix();
};
async function tom(d) {
  semitons = Math.max(-12, Math.min(12, semitons + d)); mostraTom(); if (ult?.acordes) desenhaCifra(); ligaSom(); ctx.resume(); await acerta(); }
// Tocar mais devagar abaixa o tom. A mesma peça que muda o tom devolve o que a velocidade tirou
const abreTom = () => ctx.audioWorklet.addModule('tom.js').then(() => Promise.all([mesa, tambor].map(g => new Promise((ok, nao) => {
  const no = new AudioWorkletNode(ctx, 'ensaio-tom', { outputChannelCount: [2] }); no.onprocessorerror = () => nao(new Error('A peça do tom parou')); no.port.onmessage = () => ok([g, no]);
}))));
async function acerta() {
  const quanto = () => [2 ** (semitons / 12) / vel, 1 / vel];
  try {
    if (quanto().every(s => s === 1) && !tomNo) return;
    const nos = await (tomNo ??= abreTom()), esperas = await Promise.all(nos.map(([, no], i) => quanto()[i] === 1 ? 0 : new Promise(ok => { no.port.onmessage = ({ data }) => ok(data); no.port.postMessage(quanto()[i]); })));
    atraso = Math.max(...esperas); nos.forEach(([g, no], i) => { g.disconnect(); no.disconnect(); if (quanto()[i] === 1) g.connect(g.espera); else { g.connect(no); no.connect(g.espera); } g.espera.delayTime.value = atraso - esperas[i]; }); estalo.espera.delayTime.value = atraso;
  } catch (e) { console.warn(e); tomNo = null; semitons = 0; mostraTom(); for (const g of [mesa, tambor, estalo]) { g.disconnect(); g.connect(g.espera); g.espera.delayTime.value = 0; } atraso = 0; if (vel !== 1) velocidade(1); if (ult?.acordes) desenhaCifra(); $('#resultado').textContent = 'A mudança de tom e velocidade não abriu neste aparelho.'; }
}
function velocidade(v) {
  v = Math.round(Math.max(.5, Math.min(1.5, v)) * 20) / 20; const mudou = v !== vel, ia = tocando; if (ia && mudou) pausa(); vel = v;
  $('#vel').textContent = `${Math.round(v * 100)}%`; $('#normal').setAttribute('aria-pressed', v === 1); contaMix(); if (!mudou) return;
  ligaSom(); acerta(); if (ia) toca();
}

let arrasta = false;
$('#arquivo').onchange = $('#pronta').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) poeNaFila(f); };
$('#toca').onclick = () => { if (espera) { espera = false; botaoToca('Tocar'); } else tocando ? pausa() : toca(); };
$('#paraOuve').onclick = () => { if (atual?.id === ult.id) tira(atual); };
$('#tempo').onpointerdown = () => { arrasta = true; };
$('#tempo').onchange = e => { arrasta = false; vaiPara(+e.target.value); };
$('#desce').onclick = () => tom(-1); $('#sobe').onclick = () => tom(1); $('#original').onclick = () => { if (semitons) tom(-semitons); };
$('#lento').onclick = () => velocidade(vel - .05); $('#rapido').onclick = () => velocidade(vel + .05); $('#normal').onclick = () => velocidade(1);
$('#limpeza').onclick = () => { limpeza = !limpeza; isola(isolada); };
$('#metro').onclick = () => { clique = !clique; ligaSom(); contaPulso(); zeraClique(); contaMix(); if (tocando) marcaTempo(); };
$('#volta').onclick = vaiParaLista;
// O painel de tocar recolhe para um ponto e reabre com um toque embaixo. Só some quando a pessoa pede
const recolhe = sim => { $('#ouve').classList.toggle('recolhido', sim); $(sim ? '#reabre' : '#recolhe').focus({ preventScroll: true }); }; $('#recolhe').onclick = () => recolhe(true); $('#reabre').onclick = () => recolhe(false);
const pula = s => vaiPara(Math.max(0, Math.min(ult.dura - .1, agora() + s))); $('#volta5').onclick = () => pula(-5); $('#avanca5').onclick = () => pula(5);
for (const b of document.querySelectorAll('[data-passos]')) b.onclick = () => { const abre = $('#passos').classList.toggle('abre'); for (const x of document.querySelectorAll('[data-passos]')) x.setAttribute('aria-expanded', abre); }; // no celular, Tom e Velocidade abrem ao toque
// No computador: soltar arquivos na janela, espaço para tocar e setas para voltar ou avançar 5 segundos
addEventListener('resize', () => { naHora = -1; if (ult) segueCifra(agora()); }); // o acorde da hora volta para o começo da linha
const temArquivo = e => [...e.dataTransfer?.types || []].includes('Files');
addEventListener('dragover', e => { if (temArquivo(e)) { e.preventDefault(); document.body.classList.add('solta'); } });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('solta'); });
addEventListener('drop', e => { if (!temArquivo(e)) return; e.preventDefault(); document.body.classList.remove('solta'); const f = [...e.dataTransfer.files]; if (f.length) poeNaFila(f); });
addEventListener('keydown', e => {
  if ($('#ouve').hidden || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('button,a,input,label,summary,textarea')) return;
  if (e.key === ' ') { e.preventDefault(); if (!e.repeat) $('#toca').click(); }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); pula(e.key === 'ArrowLeft' ? -5 : 5); }
});
await varre(); await venceu();
// O que ficou pela metade continua sozinho, da parte em que parou. Se nenhum modo coube na memória, espera a pessoa pedir
if (!ocupado) for (const { feitas, levou, ...p } of pendentes()) fila.push({ ...p, estado: semModo ? 'erro' : 'espera', erro: SEM_MEMORIA, abre: false });
const codigoDoLink = new URLSearchParams(location.search).get('m'), continua = () => { if (!rodando && !semModo && fila.some(i => i.amostras)) { alerta(CONTINUA); setTimeout(andaFila, 1500); } };
pintaLista(); arrumaNomes(); if (codigoDoLink) recebe(codigoDoLink).finally(continua); else continua(); // a música do link passa na frente
document.documentElement.dataset.pronto = '1';
