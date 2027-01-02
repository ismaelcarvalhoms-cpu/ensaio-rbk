// Ensaio RBK: escolhe as músicas, separa uma após a outra neste aparelho, guarda, toca, muda o tom e baixa cada faixa.
import { TIPOS } from './acordes.js';
import { leFaixa, leNoTempo, pastaDe, cabecalhoWav } from './faixa.js';
import { SAFARI } from './motor.js';
import { tocaNoFundo } from './fundo.js';
import { ANDROID, voltar } from './volta.js';
import { audioDoVideo } from './video.js';
import { abreZip } from './zip.js';
import { primeiroNome, leNome, noCatalogo, etiquetas, etiqueta, nomeDoArquivo, paraArquivo } from './nome.js';
import { leLink, noCaminho, achaDesvio, SemLink, noPc, paraZap, aquece } from './envia.js';
import { destranca } from './sigilo.js';
import { PRAZO, PEDACO, ANTES, TODOS, durou, jaSubiu, paraFora, prepara, fazLink, fazPrivado } from './remessa.js';
import { sobeJunto } from './limpa.js';
import { matriz } from './lado.js';
import { PARTES, MAIS, CONTAS, parteCom, roteiro, noCompasso, noTempo, abreFala, abreFalas } from './guia.js';
import { editaGuia, TESOURA } from './editaguia.js';
import { mesa as mesaMetronomo } from './mesa.js';
import { daPessoa, andamento, tempos } from './revisa.js';
import { firma, VERSAO } from './compasso.js';
import { registra, fazendo, convidado, demonstracao, quemSou, podeEntrar, entrar, temPortal, pede as pedeAcesso, explica } from './acesso.js';
import { salaDeEnsaio, posicao } from './sala.js';
import { telaMusica, larguraDoAcorde, DESENHO } from './telamusica.js';
import { icone as desenhoPista } from './pista.js';
import { linhasDaFicha, desenhaLinha, meiosAteOSom, temposDaFicha, rotaDaFicha, andaTom } from './fichacifra.js';
import { onde as ondeNaFolha, quando as quandoNaFolha, gravacoes } from './anda.js';
import { soLetra } from './folhatexto.js';
import { tomDaCifra, semTom as numeroDaNota, raiz as notaDoTom } from './cifrada.js';
import { abreMicrofone } from './grava.js';
import { naInternet, escolhe as escolheLetra, soOuvida, corrige, comCifra, emTexto } from './letra.js';
import { editaLetra } from './editaletra.js';
import { folhaDaMusica } from './folhamusica.js';
import { decodifica, desembrulha, pacotesDe, temFaixas, pacote, aperta, solta as soltaFaixas, tiraPacote, abreFaixas, traz, temCofre, metades, esqueceMetades, paraDescidas } from './cofre.js';
import { nuvem as abreNuvem } from './nuvem.js';
import { igual as iguais, semLeitura } from './junta.js';
import { mede as medeDesenho, vale as valeDesenho, trilhas as trilhasGrandes, miniatura, exemplo } from './inicio.js';
const $ = s => document.querySelector(s);
const NOMES = { voz: 'Voz', bateria: 'Bateria', baixo: 'Baixo', guitarra: 'Guitar', piano: 'Piano', outros: 'Outros' };
const DIZ = { placa: 'placa de vídeo', nucleos: 'processador', simples: 'processador, modo econômico' };
const TAXA = 44100, MAXIMO = 12 * 60;
const minutos = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const le = (k, v) => { try { return JSON.parse(localStorage.getItem('ensaio-' + k)) ?? v; } catch { return v; } };
const guarda = (k, v) => { try { v === null ? localStorage.removeItem('ensaio-' + k) : localStorage.setItem('ensaio-' + k, JSON.stringify(v)); } catch {} };
const mostra = q => { for (const s of ['escolhe', 'ouve']) $('#' + s).hidden = s !== q; };
let noFundo = null; const botaoToca = t => { $('#toca').setAttribute('aria-label', t === 'Esperando' ? 'Esperando a separação. Toque para parar' : t); $('#toca').dataset.estado = t; pintaOuvir(); noFundo?.mudou(); };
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
  let placa = false; if (!SAFARI && !(ANDROID && !(navigator.deviceMemory >= 8))) try { placa = !!(await navigator.gpu?.requestAdapter()); } catch {} // no Safari e no Android com menos de 8 GB, o motor da placa gasta memória demais
  const falhou = le('modosRuins', {}); guarda('falhou', null);
  modos = [placa && 'placa', self.crossOriginIsolated && 'nucleos', 'simples'].filter(m => m && !(Date.now() - falhou[m] < (m === 'placa' && ANDROID ? 30 : 1) * DIA));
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
const anotaQuieto = m => { const l = musicas(), i = l.findIndex(x => x.id === m.id); if (i < 0) l.splice(l.findIndex(x => (x.quando || 0) < (m.quando || 0)) + 1 ? l.findIndex(x => (x.quando || 0) < (m.quando || 0)) : l.length, 0, m); else l[i] = m; guarda('musicas', l); };
// Quando cada música mudou neste aparelho: decide qual versão vale se ela também mudou em outro
const anota = m => { anotaQuieto(m); guarda('mexidas', { ...le('mexidas', {}), [m.id]: Date.now() }); drive?.aconteceu(); };
const anotaSozinho = m => { anotaQuieto(m); drive?.aconteceu(); }; // o que o app acha sozinho vai para o Drive, mas não conta como mudança da pessoa
let drive = null, sala = null, mixAtiva = false, mixN = '', mixBase = ''; // mixAtiva: as trilhas desta música são as da sala. mixN e mixBase: a última mistura que chegou, e como ela ficou aqui
const antiga = le('ultima', null); if (antiga) { anota({ ...antiga, id: '' }); guarda('ultima', null); } // de quando só a última ficava guardada
async function apaga(id) {
  if (preparo?.id === id) preparo.larga();
  poePendente(id, null);
  if (ult?.id === id && !$('#ouve').hidden && !separando) vaiParaLista(); // no computador, a lista fica ao lado da música aberta
  if (chegando?.id === id) chegando.para(); await paraDescidas(id); esqueceMetades(id); const tem = trilhas(busca(id)); guarda('musicas', musicas().filter(m => m.id !== id)); poeOnde(id, null); { const { [id]: _, ...m } = le('mexidas', {}); guarda('mexidas', m); }
  try { if (id) await (await (await pastaDe('')).getDirectoryHandle('musicas')).removeEntry(id, { recursive: true }); else for (const f of tem) await (await pastaDe('')).removeEntry(f + '.wav'); } catch (e) { console.warn(e); }
}
// Separação interrompida deixa uma pasta que não está na lista. Só limpa se nenhuma outra aba estiver separando
const sozinho = faz => navigator.locks ? navigator.locks.request('ensaio-fila', { ifAvailable: true }, t => t ? faz() : false) : faz();
// Lista vazia com pastas cheias é sinal de que o navegador perdeu a lista, e não as músicas: elas voltam pelo Drive
const semLinks = faz => navigator.locks ? navigator.locks.request('ensaio-link', { ifAvailable: true }, t => t && faz()) : faz(); // nenhuma aba está trazendo música de um link
const varre = () => sozinho(() => semLinks(async () => { if (!musicas().length) return; try { const d = await (await pastaDe('')).getDirectoryHandle('musicas'), tem = new Set([...musicas(), ...pendentes()].map(m => m.id)); const sobra = []; for await (const n of d.keys()) if (!tem.has(n)) sobra.push(n); for (const n of sobra) await d.removeEntry(n, { recursive: true }); } catch {} }));
const POR_SEGUNDO = TAXA * 4 * 6, ocupa = m => onde(m.id).longe ? 0 : onde(m.id).leve || inteira(m), inteira = m => m.dura * POR_SEGUNDO + Object.values(m.minhas || {}).reduce((s, t) => s + t.amostras * 4, 0), giga = b => b < 1e9 ? `${Math.max(1, Math.round(b / 1e6))} MB` : `${(b / 1e9).toFixed(1).replace('.', ',')} GB`;
/* Onde está o som de cada música: { leve: bytes }, só no cofre, sem as faixas inteiras; { longe: bytes }, só no Drive; ou nada, com as faixas inteiras aqui */
const onde = id => le('onde', {})[id] || {}, poeOnde = (id, x) => { const { [id]: antes, ...l } = le('onde', {}); if (x || antes) guarda('onde', x ? { ...l, [id]: x } : l); };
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

let preparo = null; // as trilhas do Enviar, sendo preparadas
/* A fila. Cada item: { id, nome, arquivo, estado: espera, anda ou erro, fase, feito, resta, erro } */
let fila = [], atual = null, obreiro = null, modoAberto = null, trava = null, abrindo = null, rodando = false, solta = null;
let baixando = null, vemDoLink = null; const naFila = id => [atual, baixando].find(i => i?.id === id); // baixando: a música de um link ou da sala. Ela já vem separada, e por isso não espera a separação de outra
class Cancelou extends Error {}
const larga = () => { obreiro?.terminate(); obreiro = modoAberto = null; guarda('andando', null); };
const acorda = async () => { try { if ((rodando || baixando || gravando?.fase === 'grava') && !document.hidden) trava = await navigator.wakeLock?.request('screen'); } catch {} };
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
// O mesmo, para um trabalho longo com a pessoa olhando: avisa a fase, dá para cancelar, e se o ajudante ficar 90 segundos sem dar sinal ele é fechado e o erro volta
const comVigia = (url, dados, anda, sinal) => new Promise(ok => {
  const w = new Worker(url, { type: 'module' }); let relogio; const fim = d => { clearTimeout(relogio); w.terminate(); ok(d); }, vivo = () => { clearTimeout(relogio); relogio = setTimeout(() => fim({ erro: 'O ajudante parou de responder' }), 90000); };
  w.onerror = e => fim({ erro: e.message || 'O ajudante não abriu' }); w.onmessage = ({ data: d }) => { if (d.feito === undefined) return fim(d); vivo(); anda(d.feito, d.fase); }; sinal.addEventListener('abort', () => fim({ erro: 'cancelado' })); vivo(); w.postMessage(dados);
});
async function importa(item, zip) {
  mudou(item, { estado: 'anda', fase: 'Abrindo a música pronta', feito: 0, resta: '' });
  const estragado = new Aviso('Este arquivo está incompleto. Baixe de novo e tente outra vez.'); let j; try { j = JSON.parse(new TextDecoder().decode(await zip['ensaio.json']())); } catch { throw estragado; }
  const { amostras, nomes, marca, app, versao, ...dados } = j; if (versao > 1) throw new Aviso('Este arquivo é de uma versão mais nova do app. Recarregue a página e tente de novo.');
  confia(dados, amostras); const ids = trilhas(dados); if (!(amostras > 0) || ids.some(id => !zip[`${nomes?.[id]}.mp3`])) throw estragado;
  const precisa = amostras * 4 * ids.length * 1.02, tem = await livre(); if (tem < precisa) throw new Aviso(`Falta espaço neste aparelho: esta música ocupa ${giga(precisa)} e há ${giga(Math.max(0, tem))} para o app.`);
  let desvio = 0, n = 0; for (const id of [...ids].sort((a, b) => (b === marca?.id) - (a === marca?.id))) { // a faixa da marca vai primeiro
    if (item.cancelado) throw new Cancelou(); let som; try { som = await decodifica(await zip[`${nomes[id]}.mp3`]()); } catch (e) { console.warn(e); throw estragado; }
    const esq = som.getChannelData(0).slice(), dir = som.numberOfChannels > 1 ? som.getChannelData(1).slice() : esq.slice();
    if (id === marca?.id) { let m = 0; for (let l = -1300; l <= 2600; l++) { let c = 0, q = 1e-9; for (let i = 0; i < marca.som.length; i++) { const v = (esq[marca.de + l + i] || 0) + (dir[marca.de + l + i] || 0); c += v * marca.som[i]; q += v * v; } c /= Math.sqrt(q); if (c > m) { m = c; desvio = l; } } }
    const r = await ajuda('pacote.js', { type: 'module' }, { musica: item.id, faixas: { [id]: [esq, dir] }, desvio, total: amostras }, null, [esq.buffer, dir.buffer]); if (r.erro) throw /quota/i.test(r.erro) ? new Aviso('Falta espaço livre neste aparelho. Apague alguma música da lista e tente de novo.') : new Error(r.erro);
    mudou(item, { feito: ++n / ids.length });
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
  Object.assign(item, { amostras: n, dura, arquivo: null }); poePendente(item.id, { nome: item.nome, artista: item.artista, arquivoNome: item.arquivoNome, nomeou: item.nomeou, ...item.folha && { folha: item.folha }, amostras: n, dura, feitas: 0, levou: 0 });
}
async function separa(item) {
  if (item.link) return chegaDoLink(item);
  if (item.arquivo) { const zip = await arquivoPronto(item.arquivo); if (zip) return importa(item, zip); guarda('andando', { modo: modos[0], id: item.id, abrindo: 1, fundo: document.hidden }); try { await guardaSom(item); } finally { guarda('andando', null); } }
  let erro; for (const modo of modos) {
    if (item.cancelado) throw new Cancelou(); mudou(item, { estado: 'anda', fase: 'Preparando', feito: null, resta: '' }); item.t = performance.now(); item.antes = pendentes().find(p => p.id === item.id)?.levou || 0;
    try {
      await roda(modo, item); guarda('andando', null); { const { placa } = le('modosRuins', {}); guarda('modosRuins', ANDROID && placa && modo !== 'placa' ? { placa } : null); } // a placa que fechou a página no Android não é tentada de novo na próxima música
      anota({ id: item.id, nome: item.nome, artista: item.artista, arquivo: item.arquivoNome, nomeou: item.nomeou, ...item.folha && { folha: item.folha }, dura: item.dura, modo, levou: Math.round(item.antes + (performance.now() - item.t) / 1000), quando: Date.now() }); poePendente(item.id, null); registra('separou', doisNomes(item));
      pastaDe(item.id).then(p => p.removeEntry('som.pcm')).catch(e => console.warn(e)); mudou(item, { fase: 'Achando os acordes e as batidas', feito: null, resta: '' }); return;
    } catch (e) {
      larga(); await abrindo; if (separando && ult.id === item.id) { pausa(); espera = separando = false; vaiParaLista(); }
      if (e instanceof Cancelou) throw e; console.warn(modo, e); erro = e; mudou(item, { ouve: null, fase: 'Tentando de outro jeito', feito: null, resta: '' }); if (/baixou|download|fetch|load failed|quota/i.test(e.message)) break; if (modo === 'placa' && ANDROID) { modos = modos.filter(m => m !== 'placa'); guarda('modosRuins', { ...le('modosRuins', {}), placa: Date.now() }); }
    }
  }
  throw new Aviso(/memory|alloc|range/i.test(erro.message) ? SEM_MEMORIA : /quota/i.test(erro.message) ? 'Falta espaço livre neste aparelho. Apague alguma música da lista e tente de novo.' : /fetch|baixou|download|load failed/i.test(erro.message) ? 'O download falhou. Confira a internet e tente de novo.' : `Não deu para separar neste aparelho. Detalhe: ${erro.message.slice(0, 160)}`);
}
// A trava da fila também avisa ao navegador que esta aba está trabalhando, para ele não a congelar em segundo plano
const paraSeparar = () => fila.find(i => i.estado === 'espera' && !i.link);
async function fazItem(item) {
  try { await separa(item); fila = fila.filter(i => i !== item); if (!item.link && !paraSeparar()) larga(); pintaLista(); await terminou(item); await descobre(item.id); await acha(item.id); enxugaDepois(); }
  catch (e) { if (e instanceof Cancelou) fila = fila.filter(i => i !== item); else { console.warn(e); mudou(item, { estado: 'erro', erro: e.message, arquivo: null }); } if (e instanceof Cancelou || !item.amostras) await apaga(item.id); }
  pintaLista();
}
async function andaLinks() {
  const faz = async () => { while ((baixando = fila.find(i => i.estado === 'espera' && i.link))) { titulo(); await fazItem(baixando); } };
  try { acorda(); await (navigator.locks ? navigator.locks.request('ensaio-link', { mode: 'shared' }, faz) : faz()); } finally { baixando = vemDoLink = null; if (!rodando) { trava?.release().catch(() => {}); trava = null; } titulo(); }
}
async function andaFila() {
  if (!vemDoLink && fila.some(i => i.estado === 'espera' && i.link)) vemDoLink = andaLinks().catch(e => console.warn(e)); if (rodando || !paraSeparar()) return; rodando = true; navigator.storage.persist?.().catch(() => {}); acorda();
  const foi = await sozinho(async () => {
    while (true) { if (LEVE) await vemDoLink; if (!(atual = paraSeparar())) break; titulo(); await fazItem(atual); } // no celular, começar a separar espera o que está baixando
    return true;
  });
  larga(); if ($('#alerta').textContent === CONTINUA) alerta(''); if (!baixando) { trava?.release().catch(() => {}); trava = null; } atual = null; rodando = false; titulo(); adianta();
  if (!foi) { fila = fila.filter(i => i.estado !== 'espera' || i.link); alerta('O Ensaio já está separando músicas em outra aba. Use aquela aba ou espere terminar.'); pintaLista(); }
}
function poeNaFila(arquivos) {
  if (convidado()) return alerta('Para separar músicas, entre com a sua senha.');
  alerta(''); fila = fila.filter(i => i.estado !== 'erro' || i.amostras); const so = arquivos.length === 1 && !fila.some(i => i.estado !== 'erro');
  for (const arquivo of arquivos) {
    const cru = arquivo.name.replace(/\.[^.]+$/, ''), zip = /\.zip$/i.test(arquivo.name), { nome, artista } = zip ? { nome: cru } : primeiroNome(cru), item = { id: crypto.randomUUID(), nome, artista, arquivoNome: cru, arquivo, estado: 'espera', abre: so }; fila.push(item);
    if (!zip) etiquetas(arquivo).catch(() => ({})).then(d => { const r = primeiroNome(cru, d); renomeia(item.id, { nome: r.nome, artista: r.artista }); if (r.sem || r.certo) renomeia(item.id, { nomeou: 'arquivo' }); else procuraNome(item.id, r.partes); });
  }
  pintaLista(); andaFila();
}
// O arquivo de uma música do repertório da sala: já entra com o nome, a letra e a cifra dela
function separaFicha(arquivo, ficha) {
  const cru = arquivo.name.replace(/\.[^.]+$/, ''), item = { id: crypto.randomUUID(), nome: ficha.titulo, artista: ficha.artista || '', nomeou: 'voce', folha: ficha, arquivoNome: cru, arquivo, estado: 'espera', abre: false }; alerta(''); fila = fila.filter(i => i.estado !== 'erro' || i.amostras); fila.push(item); pintaLista(); andaFila(); return item.id;
}
function tira(item) {
  if (!naFila(item.id) || item.estado !== 'anda') { fila = fila.filter(i => i !== item); if (item.amostras) apaga(item.id); return pintaLista(); }
  item.cancelado = true; if (item === atual) solta?.(new Cancelou());
}
const titulo = () => { const n = fila.filter(i => i.estado !== 'erro').length; document.title = n ? `(${n}) Separando - Ensaio RBK` : 'Ensaio RBK'; };
addEventListener('beforeunload', e => { if (rodando || baixando) e.preventDefault(); }); // fechar a aba perde a fila

/* A lista na tela */
const cria = (tag, texto, classe) => { const e = document.createElement(tag); if (texto) e.textContent = texto; if (classe) e.className = classe; return e; };
function pintaItem(li, i) {
  if (!li.firstChild) { const d = cria('div'); d.append(cria('b'), cria('small')); const o = cria('button', 'Ouvir'), x = cria('button', 'Cancelar'); o.onclick = () => { if (i.estado !== 'erro') return ouvir(i.ouve, i.pronto).catch(e => console.warn(e)); i.estado = 'espera'; pintaLista(); andaFila(); }; x.onclick = () => tira(i); li.append(d, o, x, cria('progress')); li.lastChild.max = 1; li.lastChild.setAttribute('aria-label', `Separação de ${i.nome}`); }
  const [d, o, x, barra] = li.children; d.firstChild.textContent = semNome(i) ? i.arquivoNome : doisNomes(i); d.lastChild.textContent = i.estado === 'erro' ? i.erro : i.estado === 'espera' ? 'Na fila' : `${i.fase}. ${i.resta || ''}`;
  const denovo = i.estado === 'erro' && i.amostras; o.hidden = !i.ouve && !denovo; o.textContent = denovo ? 'Continuar' : 'Ouvir'; x.textContent = i.estado === 'erro' ? denovo ? 'Desistir' : 'Fechar' : i.estado === 'espera' ? 'Tirar' : 'Cancelar'; x.setAttribute('aria-label', `${x.textContent}: ${i.nome}`); o.setAttribute('aria-label', `${o.textContent}: ${i.nome}`);
  barra.hidden = i.estado !== 'anda'; if (i.feito == null) barra.removeAttribute('value'); else barra.value = i.feito; li.className = i.estado;
}
// A música de demonstração, enquanto ela não está neste aparelho. Aberta, passa a ficar em Suas músicas
function pintaDemo() {
  const d = demonstracao(), tem = !d || musicas().some(m => m.veio === d.codigo || m.nuvem?.id === d.id) || fila.some(i => i.link?.codigo === d.codigo); $('#demo').hidden = tem; if (tem) return;
  const li = cria('li'), a = cria('button', '', 'abre'); a.append(cria('b', d.titulo), cria('small', 'Música de demonstração, já separada. Toque para ouvir.')); a.onclick = () => { a.disabled = true; recebe(d.codigo).finally(pintaDemo); }; li.append(a); $('#demo ul').replaceChildren(li);
}
document.addEventListener('demo', () => { const d = demonstracao(), m = d && musicas().find(m => m.demo && m.veio === d.codigo); if (m && m.ate !== d.ate) anota({ ...m, ate: d.ate }); pintaLista(); });
const detalhe = m => `${m.artista ? `${m.artista}, ` : semNome(m) && m.arquivo ? `${m.arquivo}, ` : ''}${minutos(durou(m))}${aindaAnda(m) ? `, ${noDrive(m)}` : onde(m.id).longe ? ', no Google Drive' : LEVE && drive?.tem(m.id) ? ', no celular' : ''}${m.veio && !m.ficou ? `, ${m.demo ? 'demonstração, ' : ''}sai do app em ${diasPara(m.ate)}` : ''}`;
const aindaAnda = m => dizendo.has(m.id) || drive?.subindo?.id === m.id, tomDe = m => { if (!m.tom) return ''; const antes = semitons; semitons = m.jeito?.semitons || 0; const t = nota(m.tom[0]) + (m.tom[1] ? 'm' : ''); semitons = antes; return t; }, bpmDe = m => m.pulso?.bpm ? Math.round(m.pulso.bpm * (m.jeito?.vel || 1)) : 0;
/* A vitrine: a última música aberta, com as seis trilhas dela. Sem música nenhuma, um exemplo. Os desenhos do som são medidos aos poucos, com o app parado, e ficam guardados */
const desenhos = () => le('desenhos', {}), desenhoDe = id => { const d = desenhos()[id]; return valeDesenho(d) ? d : ''; };
function pintaVitrine(l) {
  const m = l.find(m => m.id === le('recente', '')) || l[0], d = m && desenhoDe(m.id), chave = JSON.stringify(m ? [m.id, m.nome, m.artista, durou(m), tomDe(m), bpmDe(m), d] : 0); $('#vazio').classList.toggle('nova', !m);
  for (const v of document.querySelectorAll('.vitrine')) {
    if (v.dataset.chave === chave) continue; v.dataset.chave = chave; const topo = cria('div', '', 'vTopo'), quem = cria('div'), t = cria('div', '', 'vTrilhas'); t.innerHTML = trilhasGrandes(m ? d : exemplo());
    if (!m) { quem.append(cria('h2', 'Cada instrumento separado, para você estudar no seu ritmo.')); topo.append(quem); v.replaceChildren(topo, t); continue; }
    const b = botao('', 'vAbre', () => abreDaLista(m.id), `Abrir ${doisNomes(m)}`), dados = cria('p', '', 'vDados'); b.innerHTML = icone('M8 5.500v13l11-6.500z'); t.onclick = () => abreDaLista(m.id);
    dados.append(cria('span', [m.artista, minutos(durou(m))].filter(Boolean).join(', ')), ...tomDe(m) ? [cria('span', `Tom ${tomDe(m)}`)] : [], ...bpmDe(m) ? [cria('span', `${bpmDe(m)} BPM`)] : []); quem.append(cria('small', le('recente', '') === m.id ? 'Última que você abriu' : 'Sua música mais nova'), cria('h2', m.nome), dados); topo.append(quem, b); v.replaceChildren(topo, t);
  }
}
let medindo = false, esperaDesenho = 0; const semDesenho = new Set(), podeMedir = () => !rodando && !tocando && !gravando && !chegando && !document.hidden;
const desenhaDepois = (ms = 2500) => { clearTimeout(esperaDesenho); esperaDesenho = setTimeout(desenhaFaltam, ms); };
async function desenhaFaltam() {
  const falta = () => { const r = le('recente', ''), l = musicas().filter(m => m.id && !desenhoDe(m.id) && !semDesenho.has(m.id) && !onde(m.id).longe && !fila.some(i => i.id === m.id)); return l.find(m => m.id === r) || l[0]; }; let m = falta(); if (medindo || !m) return; if (!podeMedir()) return desenhaDepois(15000); medindo = true;
  try { for (; m && podeMedir(); m = falta()) { let d = null; try { d = await medeDesenho(m, () => !podeMedir()); } catch (e) { console.warn(e); } if (!d) { if (podeMedir()) semDesenho.add(m.id); continue; } const tem = new Set(musicas().map(x => x.id)); if (!tem.has(m.id)) continue; guarda('desenhos', { ...Object.fromEntries(Object.entries(desenhos()).filter(([id]) => tem.has(id))), [m.id]: d }); poeMiniatura(m.id, d); pintaVitrine(naTela()); } } finally { medindo = false; } if (falta()) desenhaDepois(15000);
}
const poeMiniatura = (id, d) => { const e = $('#musicas').querySelector(`li[data-id="${id}"] .mini`); if (e) e.innerHTML = miniatura(d); }, naTela = () => musicas().filter(m => !convidado() || m.veio);
const abreDaLista = id => { const m = busca(id); if (m) return ouvir(m).catch(async e => { console.warn(e); mostra('escolhe'); if (e instanceof Aviso) alerta(e.message); else if (e.name === 'NotFoundError') { await apaga(m.id); alerta(`"${m.nome}" não está mais neste aparelho. O navegador apagou os arquivos.`); } else alerta('Não consegui abrir esta música. Tente de novo.'); pintaLista(); }); };
// Os três pontos de cada música: o que ela ocupa, enviar, salvar e apagar. Quem só entrou por um link não envia, e a que ainda separa não tem o que enviar
function opcoesDaMusica(id) {
  const m = busca(id); if (!m) return; const { longe } = onde(id), diz = noDrive(m), daSala = !!m.privada, envia = !daSala && !convidado() && !(separando && ult?.id === id) && !fila.some(i => i.id === id);
  folha(m.nome, `${diz[0].toUpperCase()}${diz.slice(1)}. ${envia ? 'Enviar manda pelo WhatsApp um link que abre a música no app. ' : ''}${daSala ? 'Ela é da sala de ensaio e não pode ser enviada nem salva em arquivo.' : longe ? 'Baixe para ouvir sem internet.' : 'Salvar junta as faixas, a cifra, a letra e as mixagens em um arquivo, para guardar ou mandar para o grupo.'}`,
    ...envia ? [['Enviar', () => { const x = busca(id); if (x) enviaMusica(x, mixDaLista(x)); }, 'bt']] : [],
    ...longe ? [['Baixar para este aparelho', () => trazParaCa([id]), envia ? 'bt claro' : 'bt']] : daSala ? [] : [['Salvar em um arquivo', async () => { if (!semNome(m) || await pedeNome(id, 'Salvar em um arquivo', 'Ensaio RBK', false) !== null) salva(busca(id)); }, envia ? 'bt claro' : 'bt']],
    ['Apagar', () => drive?.tem(id) ? perguntaApaga(id) : folha(`Apagar "${m.nome}"?`, 'Ela sai deste aparelho, com os ajustes, e não dá para desfazer.', ['Apagar', async () => { await apaga(id); pintaLista(); }, 'bt claro perigo'], ['Cancelar']), 'bt claro perigo'], ['Fechar']);
}
// O andamento do Drive muda toda hora: troca só os textos, para não atrapalhar quem está tocando nos botões
function pintaLeve() { const l = musicas().filter(m => !convidado() || m.veio), li = [...$('#musicas').children]; if (li.length !== l.length || li.some((e, i) => e.dataset.id !== l[i].id)) return pintaLista(); li.forEach((e, i) => { const t = e.querySelector('small'), d = detalhe(l[i]); if (t.textContent !== d) t.textContent = d; }); pintaDrive(l); }
function pintaLista() {
  pintaDemo();   $('#filaQuadro').hidden = !fila.length; const soLink = fila.length > 0 && fila.every(i => i.link); $('#filaQuadro h2').textContent = soLink ? 'Abrindo a música' : 'Separando'; $('#filaQuadro .nota').hidden = soLink; $('#fila').replaceChildren(...fila.map(i => { const li = cria('li'); li.dataset.id = i.id; pintaItem(li, i); return li; }));
  const l = musicas().filter(m => !convidado() || m.veio); $('#guardadas').hidden = !l.length; titulo();
  pintaVitrine(l); $('#quantas').textContent = l.length > 1 ? l.length : ''; const feitos = desenhos();
  $('#musicas').replaceChildren(...l.map(m => {
    const li = cria('li'), a = cria('button', '', 'abre'), mini = cria('span', '', 'mini'), quem = cria('span', '', 'quem1'), dados = cria('span', '', 'dados'), x = botao('', 'mais', () => opcoesDaMusica(m.id), `Opções de ${m.nome}`), tom = tomDe(m), bpm = bpmDe(m); li.dataset.id = m.id; if (ult?.id === m.id && !$('#ouve').hidden) a.setAttribute('aria-current', 'true');
    mini.innerHTML = miniatura(valeDesenho(feitos[m.id]) ? feitos[m.id] : ''); mini.classList.toggle('longe', !!onde(m.id).longe); quem.append(cria('b', m.nome), cria('small', detalhe(m)), cria('small', escrevendo?.id === m.id ? escrevendo.diz : '', 'gera'));
    if (tom) { dados.append(cria('b', tom)); dados.lastChild.title = 'Tom'; } if (bpm) { dados.append(cria('small', bpm)); dados.lastChild.title = 'BPM'; } a.append(mini, quem, dados); a.onclick = () => abreDaLista(m.id);
    x.innerHTML = icone('M12 5.500h.01M12 12h.01M12 18.500h.01'); x.disabled = !!salvando || dizendo.has(m.id); li.append(a, x); return li;
  })); desenhaDepois();
  const faltam = l.filter(m => !m.salva && !drive?.tem(m.id)).length; $('#salvaTodas').hidden = faltam < 2; $('#salvaTodas').disabled = !!salvando; $('#salvaTodas').textContent = `Salvar as ${faltam} que faltam`;
  const semLetra = l.filter(m => !m.letra && !m.semVoz && !onde(m.id).longe).length; $('#todasLetras').hidden = semLetra < 2; $('#todasLetras').disabled = !!escrevendo; $('#todasLetras').textContent = escrevendo ? `Gerando a letra de "${escrevendo.nome}"` : `Gerar a letra das ${semLetra} que faltam`;
  pintaDrive(l); const usa = l.reduce((s, m) => s + ocupa(m), 0); const aqui = l.filter(m => !onde(m.id).longe).length; $('#espaco').textContent = aqui ? `${aqui} ${aqui === 1 ? 'música ocupa' : 'músicas ocupam'} ${giga(usa)} neste aparelho.` : '';
}
const baixaArquivo = (arquivo, nome) => { registra('baixou', nome); const a = cria('a'), u = URL.createObjectURL(arquivo); a.href = u; a.download = nome; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); };
/* Salvar a música pronta em um arquivo, para o Drive ou para o grupo */
let salvando = null;
// O que chega de fora é conferido antes de virar nome de arquivo ou posição na música
function confia(d, amostras) {
  const l = Object.entries(d.minhas && typeof d.minhas === 'object' ? d.minhas : {}).filter(([id]) => /^minha[a-z0-9]{1,12}$/.test(id)).slice(0, MAIS_MINHAS); if (l.length) d.minhas = Object.fromEntries(l.map(([id, t]) => [id, { nome: String(t?.nome || 'Autoral').slice(0, 24), desloc: 0, amostras }])); else delete d.minhas;
  const c = d.corte, dura = amostras / TAXA; if (!(Array.isArray(c) && c[0] >= 0 && c[1] <= dura + .1 && c[1] - c[0] >= 1)) delete d.corte;
  const f = Object.entries(d.falasMinhas && typeof d.falasMinhas === 'object' ? d.falasMinhas : {}).filter(([k, x]) => /^n[a-z0-9]{4,12}$/.test(k) && typeof x?.som === 'string' && x.som.length < 8e4 && /^[A-Za-z0-9+/=]+$/.test(x.som)).slice(0, 30); if (f.length) d.falasMinhas = Object.fromEntries(f.map(([k, x]) => [k, { nome: String(x.nome || 'Parte').slice(0, 40), som: x.som, forte: Math.max(0, Math.min(.4, +x.forte || 0)) }])); else delete d.falasMinhas;
  const p = (Array.isArray(d.partes) ? d.partes : []).filter(x => Array.isArray(x) && Number.isFinite(x[0]) && x[0] >= 0 && x[0] <= dura && (Object.hasOwn(PARTES, x[1]) || Object.hasOwn(MAIS, x[1]) || Object.hasOwn(d.falasMinhas || {}, x[1]))).slice(0, 60).map(([t, qual, duvida, conta]) => parteCom(t, qual, duvida, CONTAS.includes(conta) ? conta : undefined)); if (p.length) d.partes = p; else delete d.partes; return d;
}
async function montaPacote(id, anda) {
  await descobre(id); const { minhas } = busca(id), dados = paraFora(busca(id)), r = await ajuda('pacote.js', { type: 'module' }, { musica: id, dados, minhas, nomes: Object.fromEntries(trilhas(dados).map(x => [x, nomeDoArquivo(dados, `Trilha ${nomeDe(x, dados)}`)])) }, anda);
  if (r.erro) throw new Error(r.erro); return { dados, arquivo: r.arquivo };
}
async function salva(m) {
  if (salvando) return; salvando = m.id; const diz = t => { const e = $('#musicas').querySelector(`[data-id="${m.id}"] small`); if (e) e.textContent = t; }; pintaLista(); diz('Montando o arquivo');
  try {
    const { id } = m, { dados, arquivo } = await comFaixas(id, () => montaPacote(id, f => diz(`Montando o arquivo: ${Math.round(f * 100)}%`))), r = { arquivo };
    baixaArquivo(r.arquivo, `${nomeDoArquivo(dados, 'Ensaio RBK')}.zip`);
    if (busca(id)) anota({ ...busca(id), salva: r.arquivo.size, ficou: true }); return true;
  } catch (e) { console.warn(e); alerta(`Não consegui montar o arquivo de "${m.nome}". Tente de novo.`); } finally { salvando = null; pintaLista(); }
}
$('#salvaTodas').onclick = async () => { for (const m of musicas().filter(m => !m.salva && !drive?.tem(m.id))) if (!await salva(m)) break; };
function vaiParaLista() { if (corrigindo) fechaEdicao(); revisao.fecha(); pausa(); fechaGrava(); fechaAviso(); espera = false; mostra('escolhe'); noFundo?.mudou(); pintaLista(); enxugaDepois(); }

/* Ouvir. As faixas são lidas do arquivo aos poucos e tocam juntas no mesmo relógio */
let ctx, mesa, tambor, estalo, tomNo = null,  ganhos = {}, arqs = {}, ult, tocando = false, pos = 0, base = 0, prox = 0, lote = 0, ligadas = {}, semitons = 0, urls = [], relogio, soltos = new Set(), botoes = {}, isoladas = [];
const BLOCO = 2;
// As trilhas da música: as seis separadas e as autorais, que a pessoa acrescentou. corte: [começo, fim] em segundos, quando a música foi encurtada
const MAIS_MINHAS = 6, trilhas = (m = ult) => [...Object.keys(NOMES), ...Object.keys(m?.minhas || {})], nomeDe = (id, m = ult) => NOMES[id] || m?.minhas?.[id]?.nome || 'Autoral';
const comeca = () => ult?.corte?.[0] || 0, acaba = () => ult?.corte?.[1] ?? ult?.dura ?? 0, noRelogio = t => minutos(Math.max(0, t - comeca()));
let pronto = 0, separando = false, espera = false; // pronto: até que amostra dá para tocar. espera: a música alcançou a separação
async function ouvir(musica, ate = 0) { // ate: só quando a separação ainda está andando
  guardaNome(); if (corrigindo) fechaEdicao(); musica = busca(musica.id) || musica; if (!ate && musica.id && !await temFaixas(musica) && (onde(musica.id).longe || drive?.tem(musica.id) || await pacote(musica, 'som'))) return abreGuardada(musica);
  if (chegando && chegando.id !== musica.id) chegando.para(); await leFaixa(musica.id, 'voz', 0, 1); registra('ouviu', doisNomes(musica)); if (busca(musica.id)) { guarda('recente', musica.id); usou(musica.id); } // some se o navegador limpou os arquivos
  revisao.fecha(); pausa(); botaoToca('Tocar'); largaLimpo(); // no computador, dá para trocar de música com outra tocando
  const viva = naFila(musica.id)?.pronto || (chegando?.id === musica.id && chegando.pronto); // andou mais um pouco enquanto abria
  ult = musica; separando = !!ate; pronto = ate ? viva || ate : Math.round(ult.dura * TAXA); espera = false;
  pos = comeca(); isoladas = []; cortando = null; saindo = false; fechaAjuste(); enderecos = {}; falhouMinha = ''; { const j = musica.jeito || {}, alvo = j.semitons || 0; if (semitons !== alvo) tom(alvo - semitons); else mostraTom(); velocidade(j.vel || 1); clique = j.clique ?? clique; guia = j.guia ?? guia; limpeza = j.limpeza ?? limpeza; }
  mixN = ''; extras = { ...busca(musica.id)?.extras }; niveis = { ...busca(musica.id)?.volumes }; destaque = busca(musica.id)?.destaque || null; if (destaque) destaque.muda = false;
  for (const id in ganhos) if (!NOMES[id]) { ganhos[id].disconnect(); delete ganhos[id]; } ligadas = { metro: true, guia: true }; for (const id of trilhas()) ligadas[id] = true; for (const id of musica.jeito?.fora || []) if (id in ligadas) ligadas[id] = false; jeitoAberto = jeitoAgora(); fazLinhas(); if (guia) falasProntas();
  $('#formNome').hidden = true; salvouAgora = null; pintaPrazo(); pintaOutra(); pintaNome(); medidasDoTempo(); poeAgulha(pos); comecaOndas();
  faxina?.terminate(); esperas.clear(); reforcos = {}; faxina = new Worker('limpa.js', { type: 'module' }); 
  faxina.onmessage = ({ data: d }) => { esperas.get(d.vez)?.(d); esperas.delete(d.vez); }; faxina.onerror = () => { for (const f of esperas.values()) f({ erro: 'A limpeza não abriu' }); esperas.clear(); faxina = null; };
  corrigindo = nomeando = false; fechaAviso(); $('#nomeMix').hidden = true; laco = null; contaLaco(); if ($('#ouve').hidden) scrollTo(0, 0); mostra('ouve'); isola([]); pintaLista(); pintaLetra();
  $('#separando').hidden = !separando || !!ult.veio || chegando?.id === ult.id; $('#restaOuve').textContent = separando && naFila(ult.id)?.resta || ''; $('#barraOuve').value = separando && naFila(ult.id)?.feito || 0; $('#resultado').textContent = $('#nome').title = '';
  if (!separando) return completa();
  if (ult.acordes) { desenhaCifra(); mostraTom(); contaPulso(); return pintaLetra(); } // veio por um link: só falta o som
  $('#acordes').hidden = true; $('#tomOriginal').textContent = 'Os acordes aparecem quando a separação terminar.'; contaPulso();
}
/* No celular, a música fica no cofre (cofre.js) e as faixas inteiras só existem enquanto ela está em uso. No computador, elas ficam, a não ser que a pessoa libere o espaço */
const LEVE = matchMedia('(pointer:coarse)').matches, usos = new Map(), vezes = new Map(), dizendo = new Map(); let chegando = null, enxugando = false, esperaEnxuga = 0; // chegando: a música que está sendo aberta do cofre ou do Drive
const naVez = (id, faz) => { const v = (vezes.get(id) || Promise.resolve()).then(faz); vezes.set(id, v.catch(() => {})); return v; }; // uma mudança por vez nos arquivos de cada música
const dizNaLista = (id, t) => { if (t) dizendo.set(id, t); else dizendo.delete(id); const e = $('#musicas').querySelector(`[data-id="${id}"] small`); if (e && t) e.textContent = t; else pintaLista(); };
const semSom = e => e instanceof Aviso ? e : new Aviso(e.codigo === 'rede' ? 'Esta música está no seu Google Drive. Ligue a internet para baixar.' : e.codigo === 'semsom' || e.codigo === 'solto' || e.codigo === 'entrar' ? 'O som desta música não está neste aparelho, e o Google Drive não está ligado aqui.' : e.codigo === 'sumiu' ? 'O som desta música não está mais no seu Google Drive.' : /quota/i.test(e.message) ? 'Falta espaço livre neste aparelho. Apague alguma música da lista e tente de novo.' : 'Não consegui abrir esta música agora. Confira a internet e tente de novo.');
async function abreAsFaixas(id, opcoes = {}) { // chamar sempre dentro de naVez
  const m = busca(id), precisa = inteira(m) * 1.02, tem = await livre(); if (tem < precisa) throw new Aviso(`Para abrir, esta música precisa de ${giga(precisa)} livres por enquanto, e há ${giga(Math.max(0, tem))} para o app.`);
  const veio = await abreFaixas(m, { ...opcoes, guarda: LEVE, doDrive: drive ? (nome, ...x) => drive.doDrive(id, nome, ...x) : null }); if (veio) { poeOnde(id, null); if (!LEVE && drive?.tem(id)) for (const [nome] of pacotesDe(m)) await tiraPacote(id, nome); } return veio;
}
const garante = id => naVez(id, async () => { const m = busca(id); if (!m || !id || await temFaixas(m) || !(onde(id).longe || drive?.tem(id) || await pacote(m, 'som'))) return; await abreAsFaixas(id); });
// Para tudo o que lê as faixas inteiras de uma música que pode não estar aberta
async function comFaixas(id, faz) { usos.set(id, (usos.get(id) || 0) + 1); try { await garante(id); return await faz(); } finally { usos.set(id, usos.get(id) - 1); enxugaDepois(); } }
/* Abre a música do cofre ou do Drive. O primeiro pedaço já toca; o resto chega enquanto ela toca */
async function abreGuardada(m) {
  if (chegando?.id === m.id) { if (chegando.pronto) return ouvir(m, chegando.pronto); return chegando.aberta; } chegando?.para();
  paraDescidas(m.id, true); // a que a pessoa quer ouvir passa na frente; as outras continuam depois
  const corta = new AbortController(), eu = chegando = { id: m.id, pronto: 0, para() { corta.abort(); if (chegando === eu) chegando = null; } }, longe = onde(m.id).longe; dizNaLista(m.id, longe ? 'Baixando do Google Drive' : 'Abrindo'); let abriu = false;
  return eu.aberta = new Promise((ok, nao) => {
    naVez(m.id, () => abreAsFaixas(m.id, { sinal: corta.signal, parou: () => corta.signal.aborted, async pedaco(ate) {
      if (chegando !== eu) return; eu.pronto = ate; if (!abriu) { abriu = true; dizNaLista(m.id, ''); await ouvir(m, ate).then(ok, nao); } else if (separando && ult.id === m.id) chegou(ate);
    } })).then(async veio => { if (!veio) return; if (chegando === eu) chegando = null; await terminou({ id: m.id }); pintaLista(); }).catch(e => {
      const meu = chegando === eu; if (meu) chegando = null; if (corta.signal.aborted) return; console.warn(e); if (abriu && separando && ult.id === m.id) { pausa(); espera = separando = false; vaiParaLista(); alerta(semSom(e).message); } nao(semSom(e));
    }).finally(() => { if (dizendo.has(m.id)) dizNaLista(m.id, ''); ok(); enxugaDepois(); completaDescidas(); });
  });
}
/* Depois de usar, o celular troca as faixas inteiras pelo cofre. Nunca enquanto a música toca, separa ou está em uso, e as faixas só saem com o cofre conferido */
const enxugaDepois = (ms = 8000) => { if (!LEVE) return; clearTimeout(esperaEnxuga); esperaEnxuga = setTimeout(enxuga, ms); };
const ocupada = id => usos.get(id) > 0 || chegando?.id === id || (ult?.id === id && (!$('#ouve').hidden || trazendo || gravando || montando)) || preparo?.id === id || envio?.id === id || fila.some(i => i.id === id) || descobrindo.has(id);
async function enxuga() {
  if (enxugando) return; if (rodando || tocando || gravando || document.hidden) return enxugaDepois(20000); enxugando = true; let falta = false;
  try {
    for (const { id } of musicas()) {
      if (!id || onde(id).leve || onde(id).longe) continue; if (ocupada(id)) { falta = true; continue; } if (tocando || rodando) { falta = true; break; }
      const m = busca(id); if (!await temFaixas(m) && !await pacote(m, 'som')) continue; // de um jeito que não dá para trocar: fica como está
      try { usos.set(id, 1); await naVez(id, async () => { if (await temFaixas(m)) await aperta(m); }); } catch (e) { console.warn(e); continue; } finally { usos.set(id, usos.get(id) - 1); }
      await naVez(id, async () => { const n = busca(id); if (!n || ocupada(id) || !iguais(Object.keys(n.minhas || {}), Object.keys(m.minhas || {}))) { falta = true; return; } const leve = await soltaFaixas(n); if (leve) poeOnde(id, { leve }); }); pintaLista();
    }
  } finally { enxugando = false; if (falta) enxugaDepois(20000); }
}
/* No celular, a música fica 7 dias depois da última vez em que foi aberta ou baixada. Depois, se o som está mesmo no Drive, sai daqui e baixa de novo ao abrir.
   Vale o dia inteiro: quem ouviu num sábado ainda a tem no sábado seguinte. Sem o Drive conferido na hora, nada sai */
const DIAS = 7, usou = id => guarda('usadas', { ...le('usadas', {}), [id]: Date.now() }), sai = id => { const t = le('usadas', {})[id]; return t ? new Date(t).setHours(24 * (DIAS + 1), 0, 0, 0) : Infinity; };
async function venceUso() {
  if (!LEVE) return; const u = le('usadas', {}), l = musicas(), novas = {}; for (const m of l) if (m.id) novas[m.id] = u[m.id] || Date.now(); guarda('usadas', novas);
  for (const { id } of l) if (id && !ocupada(id) && onde(id).leve && sai(id) < Date.now()) await naVez(id, async () => { const m = busca(id); if (m && !ocupada(id) && drive.tem(id) && drive.temSom(m)) await tiraSom(id); });
  pintaLeve();
}
const tiraSom = async id => { poeOnde(id, { longe: drive.bytes(id) }); try { await (await (await pastaDe('')).getDirectoryHandle('musicas')).removeEntry(id, { recursive: true }); } catch (e) { console.warn(e); } };
// O que vale é o que está no disco: a música que desceu inteira e ficou marcada como do Drive volta a ser daqui, e a que o aparelho apagou por conta própria aparece como do Drive
const guardou = id => naVez(id, async () => { const m = busca(id); if (!m || ocupada(id) || !onde(id).longe || !await temCofre(m)) return; const leve = LEVE ? await soltaFaixas(m) : await temCofre(m); if (leve) { poeOnde(id, { leve }); pintaLeve(); } });
async function confereSom() { for (const { id } of musicas()) { if (!id || ocupada(id)) continue; if (onde(id).longe) await guardou(id); else if (drive?.tem(id)) await naVez(id, async () => { const m = busca(id); if (m && !ocupada(id) && !await temCofre(m) && !await temFaixas(m)) { poeOnde(id, { longe: drive.bytes(id) }); pintaLeve(); } }); } }
// Termina, uma por vez, o que parou no meio porque a pessoa abriu outra música ou fechou o app
let completando = false;
async function completaDescidas() {
  if (!LEVE || !drive || completando || chegando) return; completando = true;
  try { for (const id of metades()) { const m = busca(id); if (!m) { esqueceMetades(id); continue; } if (chegando) break; await traz(m, (nome, ...x) => drive.doDrive(id, nome, ...x)); await guardou(id); } for (const { id } of musicas()) if (id && onde(id).longe && !ocupada(id)) await guardou(id); } catch (e) { if (e.name !== 'AbortError') console.warn(e); } finally { completando = false; }
}

/* As linhas da tela: a música inteira (que dá para cortar), cada trilha, as autorais com o ajuste no tempo, o metrônomo e o botão de adicionar */
const ICONE_SOM = icone('M4 9.5v5h3.5l4.5 4v-13l-4.5 4zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11', 'sim') + icone('M4 9.5v5h3.5l4.5 4v-13l-4.5 4zM16 9.5l5 5M21 9.5l-5 5', 'nao');
let enderecos = {}; // de onde cada trilha é baixada
const rotulo = id => MARCAS[id]?.nome || (id === 'guitarra' ? 'Guitarra' : nomeDe(id)), ladrilhoSom = id => desenhoPista(DESENHO[id] || 'voz'), PONTOS = icone('M12 5.500h.01M12 12h.01M12 18.500h.01');
const maisDaTrilha = id => { const b = botao('', 'mais3', () => tela.trilha(id), `Mais opções: ${rotulo(id)}`); b.innerHTML = PONTOS; b.title = 'Ganho, lado, destaque e baixar'; b.setAttribute('aria-haspopup', 'dialog'); return b; };
const tela = telaMusica({ $, vaiPara: t => vaiPara(t), mostraHora: t => mostraHora(t), arrasta: sim => { arrasta = sim; }, comeca: () => comeca(), acaba: () => acaba(), agora: () => agora(), partes: () => comCompasso() ? partesAgora() : [], nomeParte: k => nomeParte(k), vazia: () => !ult?.dura, linha: id => botoes[id]?.li || marcas[id], geral: () => geral, nomeDe: id => rotulo(id),
  fechou: qual => { if (saindo) { saindo = false; pintaSaida(); } if (qual === 'folhaMix' && nomeando) fechaNome(); },
  acoes: () => [!separando && !gravando && [ult.corte ? 'Mudar o corte' : 'Cortar a música', icone('M7 4l10 14M17 4 7 18M8 19.500a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM20 19.500a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z'), () => { poeAba('trilhas'); abreCorte(true); geral.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 'Tirar o começo ou o fim'], podeEditar() && !corrigindo && [ult.letra ? 'Editar a letra e a cifra' : 'Editar a cifra', $('#corrige svg').outerHTML, () => $('#editaCifra').click()], [semNome(ult) ? 'Dar nome' : 'Editar nome', desenhoPista('texto'), () => { if ($('#formNome').hidden) $('#mudaNome').click(); }], !ult.privada && !$('#baixaMix').disabled && !montando && ['Baixar a mixagem', desenhoPista('baixa'), () => $('#baixaMix').click(), 'Um áudio só, do jeito que está agora'], matchMedia('(max-width:959px)').matches && [document.documentElement.dataset.tema === 'escuro' ? 'Tema claro' : 'Tema escuro', $(document.documentElement.dataset.tema === 'escuro' ? '#tema .sol' : '#tema .lua').outerHTML, () => $('#tema').click()]].filter(Boolean) });
function fazLinhas() {
  botoes = {}; marcas = {}; const l = [linhaGeral()]; for (const id of trilhas()) { l.push(fazLinha(id)); if (!NOMES[id]) l.push(linhaAjuste(id)); }
  $('#faixas').classList.toggle('separando', separando); if (gravando && gravando.id !== ult.id) fechaGrava(); $('#faixas').replaceChildren(...l, linhaAdiciona(), ...gravando ? [linhaGrava()] : []); linhasMarca(); pintaRevisa(); pintaSaida(); tela.refaz();
}
function refazLinhas() { fazLinhas(); pintaOndas(); isola(isoladas); pintaAjuste(); }
/* O ganho de cada trilha e da música inteira, em dB: soma ao volume, para destacar um instrumento ou acertar uma gravação baixa ou alta. O botão abre ali mesmo com o menos e o mais; tocar no número volta a zero */
const emDb = v => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)} dB`, GANHO = 12;
function botaoGanho(id) {
  const nome = id === 'geral' ? 'Música' : MARCAS[id]?.nome || nomeDe(id), g = cria('div', '', 'ganho'); let fecha = 0, segura = 0, mudou = false;
  const abre = sim => { clearTimeout(fecha); g.classList.toggle('abre', sim); if (sim) fecha = setTimeout(() => abre(false), 6000); pinta(); };
  const guardaGanho = () => { if (!mudou) return; mudou = false; contaMix(); const m = busca(ult.id); if (m && !(mixAtiva && id !== 'geral')) { const novo = mixAtiva ? { ...m.extras, geral: extras.geral } : { ...extras }; if (!novo.geral) delete novo.geral; anota({ ...m, extras: Object.keys(novo).length ? novo : undefined }); ult = busca(ult.id); } };
  const poe = v => { v = Math.max(-GANHO, Math.min(GANHO, v)); if (v === (extras[id] || 0)) return; if (v) extras[id] = v; else delete extras[id]; mudou = true; abre(true); if (ctx) volumes(); };
  const passo = (texto, d, diz) => { const b = botao(texto, '', e => { if (!e.detail) { poe((extras[id] || 0) + d); guardaGanho(); } }, `${diz} 1 decibel: ${nome}`), solta = () => { clearTimeout(segura); segura = 0; guardaGanho(); }; // segurar repete
    b.onpointerdown = e => { if (e.button) return; solta(); const vai = espera => { poe((extras[id] || 0) + d); segura = setTimeout(() => vai(110), espera); }; vai(450); }; b.onpointerup = b.onpointerleave = b.onpointercancel = solta; b.oncontextmenu = e => e.preventDefault(); return b; };
  const valor = botao('', 'valor', () => { if (!g.classList.contains('abre')) return abre(true); poe(0); guardaGanho(); }), menos = passo('−', -1, 'Diminuir'), mais = passo('+', 1, 'Aumentar');
  const pinta = () => { const v = extras[id] || 0, aberto = g.classList.contains('abre'); valor.textContent = emDb(v); g.classList.toggle('vale', !!v); valor.setAttribute('aria-expanded', aberto); valor.setAttribute('aria-label', `Ganho: ${nome}, ${v ? `${Math.abs(v)} decibéis ${v > 0 ? 'a mais' : 'a menos'}` : 'zero'}`); valor.title = aberto ? 'Voltar a zero' : id === 'geral' ? 'Aumentar ou diminuir a música inteira' : 'Aumentar ou diminuir esta trilha'; menos.disabled = v <= -GANHO; mais.disabled = v >= GANHO; };
  g.append(menos, valor, mais); pinta(); return g;
}
// Com ganho para cima, um limitador no fim segura só os picos que passariam do máximo, para o som não rasgar (limite.js). Para baixo, nada entra no caminho
let limite = null, pecaLimite = null; async function protege() {
  const quer = () => gravando?.fase !== 'grava' && Object.values(extras).some(v => v > 0); if (!geralNo || gravando?.fase === 'grava' || quer() === !!limite) return;
  if (!quer()) { limite.disconnect(); limite = null; geralNo.disconnect(); geralNo.connect(ctx.destination); return; } if (!await (pecaLimite ||= ctx.audioWorklet.addModule('limite.js').then(() => true, e => { console.warn(e); return false; })) || limite || !quer()) return;
  limite = new AudioWorkletNode(ctx, 'limite', { outputChannelCount: [2] }); geralNo.disconnect(); geralNo.connect(limite); limite.connect(ctx.destination);
}
function fazLinha(id) {
  const nome = nomeDe(id); const li = document.createElement('li'), onda = document.createElement('div'), b = document.createElement('b'), so = document.createElement('button'), liga = document.createElement('button'), baixa = document.createElement('a');
  b.textContent = rotulo(id); liga.className = 'som'; liga.title = 'Ligar ou desligar'; liga.innerHTML = ladrilhoSom(id); liga.setAttribute('aria-pressed', 'true'); liga.setAttribute('aria-label', `Som: ${nome}`);
  so.className = 'isola fone'; so.title = 'Isolar'; so.innerHTML = icone('M4 14v-2a8 8 0 0 1 16 0v2M5 14h.5a2 2 0 0 1 2 2v2.5a2 2 0 0 1-4 0V16A2 2 0 0 1 5 14ZM18.5 14h.5a2 2 0 0 1 1.5 2v2.5a2 2 0 0 1-4 0V16a2 2 0 0 1 2-2Z'); so.setAttribute('aria-label', `Isolar: ${nome}`); so.onclick = () => isola(isoladas.includes(id) ? isoladas.filter(x => x !== id) : [...isoladas, id]);
  liga.onclick = () => { if (isoladas.length) for (const x of trilhas()) ligadas[x] = isoladas.includes(x); ligadas[id] = !ligadas[id]; isola([]); };
  const vol = document.createElement('input'); vol.type = 'range'; vol.className = 'volume'; vol.max = 100; vol.value = niveis[id] ?? 100; vol.setAttribute('aria-label', `Volume: ${nome}`); vol.title = 'Volume'; vol.style.setProperty('--pos', `${vol.value}%`);
  vol.oninput = () => { niveis[id] = +vol.value; if (destaque) destaque.antes[id] = id === destaque.id ? niveis[id] : Math.min(100, niveis[id] * 2); vol.style.setProperty('--pos', `${vol.value}%`); volumes(); };
  vol.onchange = () => { anotaVolumes(); contaMix(); };
  const realca = document.createElement('button'); realca.className = 'realca'; realca.innerHTML = icone('m12 3.5 2.6 5.4 5.9.8-4.300 4.100 1 5.9-5.200-2.8-5.200 2.8 1-5.9-4.300-4.100 5.9-.8z'); realca.onclick = () => destaca(destaque?.id === id ? null : id);
  botoes[id] = { li, so, liga, baixa, onda, vol, realca }; li.dataset.id = id; onda.className = 'onda'; onda.onclick = e => { const q = onda.getBoundingClientRect(); vaiPara(Math.max(0, Math.min(.999, (e.clientX - q.left) / q.width)) * (mostraAte() - mostraDe()) + mostraDe()); };
  baixa.className = 'baixa'; baixa.title = 'Baixar'; baixa.onclick = e => baixaFaixa(e, id); baixa.setAttribute('aria-label', `Baixar: ${nome}`); baixa.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0-5-5m5 5 5-5M5 20h14"/></svg>';
  if (enderecos[id]) baixa.href = enderecos[id]; li.append(b, realca, onda, liga, vol, botaoLado(id), botaoGanho(id), so, baixa, maisDaTrilha(id)); return li;
}
function medidasDoTempo() { const t = $('#tempo'); t.max = ult.dura; t.min = comeca(); t.max = acaba(); t.value = pos; $('#hora').textContent = noRelogio(pos); $('#dura').textContent = noRelogio(acaba()); tela.pintaPartes(); }
// Uma mudança que altera o som da música: a cópia salva e a que já subiu para um link deixam de valer
const mexe = (id, x) => { const m = busca(id); if (!m) return; anota({ ...m, ...x, salva: 0, nuvem: null }); if (ult?.id === id) { ult = busca(id); adianta(); } };
const emSegundos = t => `${t < 0 ? '−' : ''}${Math.floor(Math.abs(t) / 60)}:${(Math.floor(Math.abs(t) * 100 + .5) / 100 % 60).toFixed(2).padStart(5, '0').replace('.', ',')}`;
const botao = (texto, classe, faz, diz) => { const b = cria('button', texto, classe); b.type = 'button'; b.onclick = faz; if (diz) b.setAttribute('aria-label', diz); return b; };
const comCerteza = (b, faz) => { const antes = b.textContent; let certo = 0; b.onclick = () => { if (certo) { clearTimeout(certo); return faz(); } b.textContent = 'Apagar mesmo?'; certo = setTimeout(() => { certo = 0; b.textContent = antes; }, 4000); }; return b; };

/* O metrônomo e a voz guia são trilhas enquanto estão ligados: têm volume, som e saída próprios, e não entram no destaque nem nas mixagens guardadas */
let marcas = {}, guia = false, falas = null; // falas: os sons da voz guia, abertos na primeira vez
const MARCAS = { metro: { nome: 'Metrônomo', padrao: 80, liga: () => clique }, guia: { nome: 'Voz guia', padrao: 100, liga: () => guia } }, forcaMarca = (id, cheio) => ligadas[id] === false ? 0 : cheio * ((niveis[id] ?? MARCAS[id].padrao) / 100) ** 2 * extra(id);
const forcaMetro = () => mudoClique ? 0 : forcaMarca('metro', 1.6), forcaGuia = () => forcaMarca('guia', 1.1), roteiroAgora = () => roteiro(ult.pulso.lista, partesAgora().filter(p => !p[2]), comeca(), acaba(), k => falas?.[k] ? falas[k].length / TAXA - falas[k].forte : .5);
function linhasMarca() {
  for (const id in MARCAS) {
    if (!MARCAS[id].liga() || !comCompasso() || (separando && chegando?.id !== ult.id)) { marcas[id]?.remove(); delete marcas[id]; continue; } if (marcas[id]) continue;
    const { nome, padrao } = MARCAS[id], onda = cria('div', '', 'onda'), liga = cria('button', '', 'som'), vol = cria('input', '', 'volume'), li = marcas[id] = cria('li', '', 'metro'); li.dataset.id = id; liga.innerHTML = ladrilhoSom(id); liga.title = 'Ligar ou desligar'; liga.setAttribute('aria-label', `Som: ${nome}`);
    const pinta = () => { liga.setAttribute('aria-pressed', ligadas[id]); li.classList.toggle('muda', !ligadas[id]); vol.style.setProperty('--pos', `${vol.value}%`); if (ctx) volumes(); contaMix(); };
    Object.assign(vol, { type: 'range', max: 100, value: niveis[id] ?? padrao, title: 'Volume' }); vol.setAttribute('aria-label', `Volume: ${nome}`); vol.oninput = () => { niveis[id] = +vol.value; pinta(); }; vol.onchange = anotaVolumes; liga.onclick = () => { ligadas[id] = !ligadas[id]; pinta(); };
    onda.onclick = e => { if (id === 'guia') return editor.abre(); const q = onda.getBoundingClientRect(); vaiPara((e.clientX - q.left) / q.width * (mostraAte() - mostraDe()) + mostraDe()); };
    li.append(cria('b', nome), onda, liga, vol, botaoLado(id)); if (id !== 'guia') li.append(botaoGanho(id)); li.append(maisDaTrilha(id)); if (id === 'guia') { onda.classList.add('regua'); const t = botao('', 'realca tesoura', () => { if (tocando) pausa(); editor.abre(-1, true); }, 'Cortar a voz guia aqui, onde a música está'); t.innerHTML = TESOURA; li.append(t); li.append(botao('', 'isola', () => editor.abre())); largura.disconnect(); largura.observe(onda); }
    $('#faixas .adiciona').before(li); pinta();
  }
  pintaMarcas();
}
const noDesenho = t => (t - mostraDe()) / (mostraAte() - mostraDe());
function pintaMarcas() {
  if (marcas.metro) {
    const L = COLUNAS * 3, d = ult.pulso.lista.filter(b => b[0] >= mostraDe() && b[0] < mostraAte()).map(([t, um]) => { const x = (noDesenho(t) * L).toFixed(1), a = um ? 40 : 18; return `M${x} ${50 - a}h1.4v${2 * a}h-1.4z`; }).join('');
    const svg = `<svg viewBox="0 0 ${L} 100" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/></svg>`; marcas.metro.children[1].innerHTML = svg + svg;
  }
  pintaPartes();
}
/* As partes da música aparecem na trilha da voz guia. O app acha sozinho (acha, mais abaixo); tocar na trilha abre o editor em tela cheia (editaguia.js).
   Cada uma é [hora, código, 1 se o app ficou em dúvida, e aí a voz não fala até alguém confirmar]. Na tela e na fala vale o começo de compasso mais perto ou, se a pessoa já acertou, a batida mais perto:
   assim elas andam junto quando o metrônomo é corrigido */
const CURTO = { finaliza: 'Fim', intro: 'Intro', verso: 'Ver', pre: 'Pré', refrao: 'Ref', ponte: 'Pon', solo: 'Solo', instrumental: 'Inst', final: 'Fim' };
let partesFeitas = {}; // o editor pede as partes a cada quadro: a conta só é refeita quando a música, as partes ou as batidas mudam
const partesAgora = () => { const f = partesFeitas, { partes, minhasPartes, pulso: { lista } } = ult; if (f.partes === partes && f.lista === lista && f.minhas === minhasPartes && f.l) return f.l;
  const l = [], onde = minhasPartes ? noTempo : noCompasso; for (const [t, qual, duvida, conta] of partes || []) { const h = onde(lista, t); if (l.at(-1)?.[0] === h) l.pop(); l.push(parteCom(h, qual, duvida, conta)); } partesFeitas = { partes, lista, minhas: minhasPartes, l }; return l; };
const nomeParte = c => PARTES[c] || MAIS[c] || ult?.falasMinhas?.[c]?.nome || 'Parte';
const largura = new ResizeObserver(() => { if (marcas.guia) pintaPartes(); });
function poePartes(l) { const m = busca(ult.id); if (!m) return; anota({ ...m, partes: l.length ? l : undefined, minhasPartes: 1, semPartes: undefined, salva: 0 }); ult = busca(ult.id); if (!editor.aberta()) { pintaPartes(); pintaLista(); } if (guia) falasProntas(); if (tocando) { zeraClique(); marcaTempo(); } }
function pintaPartes() {
  tela.pintaPartes();
  if (!marcas.guia) return; const [, regua] = marcas.guia.children, l = partesAgora(), larga = regua.clientWidth, b = marcas.guia.querySelector('.isola'), faltam = l.filter(p => p[2]).length, acha = !l.length && achando.has(ult.id);
  b.textContent = faltam ? `Conferir ${faltam}` : l.length ? 'Ajustar' : 'Marcar'; b.setAttribute('aria-label', faltam ? `Editar a voz guia. Partes em dúvida: ${faltam}` : 'Editar a voz guia');
  if (!l.length) regua.replaceChildren(cria('span', acha ? 'Achando as partes da música' : ult.semPartes ? 'Não consegui achar as partes desta. Toque para marcar.' : 'Conta a entrada. Toque para marcar as partes.', acha ? 'dica anda' : 'dica'));
  else regua.replaceChildren(...l.flatMap(([t, qual, duvida], k) => {
    const a = Math.max(0, noDesenho(t)), z = Math.min(1, k + 1 < l.length ? noDesenho(l[k + 1][0]) : 1); if (z <= a) return [];
    const nome = nomeParte(qual), breve = CURTO[qual] || nome.slice(0, 5), px = (z - a) * larga - (duvida ? 26 : 12), q = botao('', 'parte', e => { e.stopPropagation(); editor.abre(k); }, `${nome}, em ${noRelogio(t)}${duvida ? ', confira' : ''}`);
    q.append(cria('span', px > nome.length * 7.3 ? nome : px > breve.length * 7.3 ? breve : px > 8 ? breve[0] : '')); if (duvida && px > -8) q.append(cria('i', '?')); q.classList.toggle('duvida', !!duvida); q.dataset.tipo = qual; q.dataset.k = k; q.title = `${nome}, em ${noRelogio(t)}`; q.style.left = `${a * 100}%`; q.style.width = `${(z - a) * 100}%`; return [q];
  }));
  editor.refaz();
}
const trechoDe = k => { const l = partesAgora(); return [l[k][0], Math.min(acaba(), l[k + 1]?.[0] ?? Infinity)]; };
/* O app ouve as faixas e acha as partes, uma vez por música. O que a pessoa marcou ou corrigiu nunca é trocado sem ela pedir */
const achando = new Set(), CONTA = 2; // CONTA: sobe quando o jeito de achar muda; aí, e quando o metrônomo é ouvido de novo, as que ninguém mexeu são achadas outra vez
async function acha(id, pediu) {
  const m = busca(id), de = `${CONTA}.${m?.pulso?.v || 0}`; if (!m?.pulso || achando.has(id) || !pediu && (m.minhasPartes || m.partesDe === de)) return; achando.add(id); if (ult?.id === id) pintaPartes();
  const d = await comFaixas(id, () => ajuda('ouvepartes.js', { type: 'module' }, { musica: id, lista: m.pulso.lista })).catch(e => ({ erro: e.message })); achando.delete(id); if (d.erro) console.warn(d.erro); const n = busca(id); if (!n) return;
  if (d.partes?.length && (pediu || !n.minhasPartes)) (pediu ? anota : anotaSozinho)({ ...n, partes: d.partes, partesDe: de, minhasPartes: undefined, semPartes: undefined, salva: 0 }); else if (d.partes) anotaSozinho({ ...n, partesDe: de, semPartes: n.partes ? undefined : 1 });
  if (ult?.id !== id) return; ult = busca(id); if (marcas.guia) { pintaPartes(); if (tocando) zeraClique(); }
}
// Só procura, sem guardar: para o Reencaixar e para acertar o que a IA disse
async function procura(id) { const { pulso } = busca(id), d = await comFaixas(id, () => ajuda('ouvepartes.js', { type: 'module' }, { musica: id, lista: pulso.lista })); if (d.erro) throw new Error(d.erro); return d.partes || []; }
/* Um nome escrito pela pessoa vira fala, na mesma voz (diz.js). Fica guardado com a música e vai no link e no Drive. Devolve o código dele */
async function falaNome(nome, anda) {
  const id = ult.id, igual = Object.entries(ult.falasMinhas || {}).find(([, f]) => f.nome.toLowerCase() === nome.toLowerCase()); if (igual) return igual[0]; for (const [k, v] of Object.entries({ ...PARTES, ...MAIS })) if (v.toLowerCase() === nome.toLowerCase()) return k;
  const d = await new Promise(ok => { const w = new Worker('diz.js', { type: 'module' }), fim = x => { w.terminate(); ok(x); }; w.onerror = e => fim({ erro: e.message || 'A voz não abriu' }); w.onmessage = ({ data: x }) => x.feito === undefined ? fim(x) : anda(x); w.postMessage({ nome }); }); if (d.erro) throw new Error(d.erro);
  const m = busca(id), k = `n${Math.random().toString(36).slice(2, 10).padEnd(5, '0')}`; if (!m) throw new Error('A música saiu da lista'); anota({ ...m, falasMinhas: { ...m.falasMinhas, [k]: { nome, ...d.fala } }, salva: 0 }); if (ult?.id === id) ult = busca(id); return k;
}
/* Melhorar com IA: a música inteira vai, em MP3 leve, para o api/partes.js. Devolve [[hora, código]] */
async function pedeIA() {
  const id = ult.id, m = busca(id), d = await comFaixas(id, async () => ajuda('marca.js', { type: 'module' }, { arqs: await arquivos(id), mp3: true })); if (d.erro) throw new Error(d.erro);
  let r; try { r = await fetch(`/api/partes?dura=${m.dura}`, { method: 'POST', headers: { 'content-type': 'audio/mpeg' }, body: d.mp3, signal: AbortSignal.timeout(130000) }); } catch (e) { const codigo = e?.name === 'TimeoutError' ? 'demorou' : 'rede'; throw Object.assign(new Error(codigo), { codigo }); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.erro || r.status), { codigo: j.erro || (r.status === 404 ? 'semchave' : r.status === 504 ? 'demorou' : 'ia') }); return j.partes;
}
async function falasProntas() { try {
  falas ??= await abreFalas(decodifica); const usa = (ult?.partes || []).map(p => p[1]).filter(k => !falas[k]); if (usa.some(k => MAIS[k])) Object.assign(falas, await abreFalas(decodifica, true));
  for (const k of usa) { const f = ult?.falasMinhas?.[k]; if (f && !falas[k]) falas[k] = await abreFala(decodifica, f.som, f.forte); } if (tocando && guia) { zeraClique(); marcaTempo(); } } catch (e) { console.warn(e); $('#resultado').textContent = 'A voz guia não abriu. Confira a internet e ligue de novo.'; guia = false; if (mixAtiva) mixBase = JSON.stringify(mixDaqui()); contaPulso(); } }

/* A saída de cada trilha: só no L, só no R ou nos dois. É a ligação dos cabos desta pessoa: vale para todas as músicas neste aparelho e não vai nos links.
   lados: { código: de -100 (L) a 100 (R), resto: o das trilhas sem escolha própria } */
let lados = le('lados', {}), saindo = false; // saindo: a janela Saída, da linha Música, está aberta
const lado = id => Math.max(-1, Math.min(1, (lados[id] ?? (MARCAS[id] ? 0 : lados.resto) ?? 0) / 100)) || 0, dizLado = p => !p ? 'L e R' : Math.abs(p) === 1 ? `Só ${p < 0 ? 'L' : 'R'}` : `${Math.round(Math.abs(p) * 100)}% ${p < 0 ? 'L' : 'R'}`;
// O controle da trilha: um toque no L ou no R manda tudo para aquele lado, e outro toque no mesmo lado, ou no meio, volta para os dois. Arrastando, fica num ponto entre eles
function botaoLado(id) {
  const c = cria('div', '', 'lado'), nome = MARCAS[id]?.nome || nomeDe(id), muda = x => poeLados({ ...lados, [id]: x }), mostra = () => { c.classList.add('diz'); clearTimeout(c.some); c.some = setTimeout(() => c.classList.remove('diz'), 1100); }; let x0 = null, andou = false;
  c.dataset.lado = id; c.tabIndex = 0; c.setAttribute('role', 'slider'); c.setAttribute('aria-label', `Saída: ${nome}`); c.setAttribute('aria-valuemin', -100); c.setAttribute('aria-valuemax', 100); c.append(cria('i', 'L'), cria('span'), cria('i', 'R'));
  const onde = e => { const q = c.children[1].getBoundingClientRect(), v = Math.round(Math.max(-1, Math.min(1, ((e.clientX - q.left) / q.width - .5) * 2)) * 20) * 5; return Math.abs(v) < 15 ? 0 : Math.abs(v) > 90 ? Math.sign(v) * 100 : v; };
  c.onpointerdown = e => { if (e.button) return; x0 = e.clientX; andou = false; c.setPointerCapture(e.pointerId); }; c.onpointercancel = () => { x0 = null; };
  c.onpointermove = e => { if (x0 === null || !andou && Math.abs(e.clientX - x0) < 6) return; andou = true; muda(onde(e)); mostra(); };
  c.onpointerup = e => { if (x0 === null) return; x0 = null; if (!andou) { const q = c.getBoundingClientRect(), f = (e.clientX - q.left) / q.width, x = f < .38 ? -100 : f > .62 ? 100 : 0; muda(x === Math.round(lado(id) * 100) ? 0 : x); } mostra(); };
  c.onkeydown = e => { const p = Math.round(lado(id) * 100), v = { ArrowLeft: p - 10, ArrowDown: p - 10, ArrowRight: p + 10, ArrowUp: p + 10, Home: -100, End: 100 }[e.key]; if (v === undefined) return; e.preventDefault(); e.stopPropagation(); muda(Math.max(-100, Math.min(100, v))); mostra(); };
  pintaLado(c); return c;
}
function pintaLado(c) {
  const id = c.dataset.lado; if (id === 'geral') { c.classList.toggle('mexido', [...trilhas(), 'metro', 'guia'].some(lado)); c.setAttribute('aria-expanded', saindo); return; }
  const p = lado(id); c.style.setProperty('--l', `${(p + 1) * 50}%`); c.children[0].style.opacity = p > 0 ? Math.max(.3, 1 - p) : 1; c.children[2].style.opacity = p < 0 ? Math.max(.3, 1 + p) : 1; c.classList.toggle('mexido', !!p); c.dataset.diz = dizLado(p); c.title = `Saída: ${dizLado(p)}`; c.setAttribute('aria-valuenow', Math.round(p * 100)); c.setAttribute('aria-valuetext', dizLado(p));
}
// Na linha Música, a janela com os jeitos prontos e o teste dos cabos. Abre por cima da lista, sem empurrar as trilhas
function botaoSaida() { const b = botao('Saída', 'lado', () => { saindo = !saindo; pintaSaida(); }); b.dataset.lado = 'geral'; b.title = 'Saída de som, L e R'; b.setAttribute('aria-haspopup', 'dialog'); pintaLado(b); return b; }
addEventListener('pointerdown', e => { if (saindo && !e.target.closest('.saida,[data-lado=geral]')) { saindo = false; pintaSaida(); } });
addEventListener('keydown', e => { if (saindo && e.key === 'Escape') { saindo = false; pintaSaida(); $('#ouve [data-lado=geral]')?.focus(); } });
function poeLados(x) { lados = x; guarda('lados', lados); for (const id in ganhos) ganhos[id].lado.quatro.forEach((g, i) => g.gain.setTargetAtTime(matriz(lado(id))[i], ctx.currentTime, .015)); for (const b of document.querySelectorAll('#ouve .lado')) pintaLado(b); }
// Uma voz diz o lado, para a pessoa descobrir qual cabo é qual
async function testaLado(p) { ligaSom(); ctx.resume(); await falasProntas(); if (!falas) return; const s = ctx.createBufferSource(), x = falas[p < 0 ? 'esq' : 'dir'], b = ctx.createBuffer(1, x.length, TAXA), no = fazLado(p, ctx.destination); b.copyToChannel(x, 0); s.buffer = b; s.connect(no); s.start(); s.onended = () => no.disconnect(); }
function pintaSaida() {
  $('#ouve .saida')?.remove(); for (const b of document.querySelectorAll('#ouve .lado')) pintaLado(b); if (!saindo || !geral) return;
  const q = cria('div', '', 'saida'), testa = cria('div', '', 'linha'), jeitos = [['Tudo nos dois lados', {}], ['Guias no L, música no R', { metro: -100, guia: -100, resto: 100 }], ['Guias no R, música no L', { metro: 100, guia: 100, resto: -100 }]], igualA = x => [...trilhas(), 'metro', 'guia'].every(t => lado(t) === (x[t] ?? (MARCAS[t] ? 0 : x.resto) ?? 0) / 100);
  q.setAttribute('role', 'dialog'); q.setAttribute('aria-label', 'Saída de som'); q.append(...jeitos.map(([nome, x]) => { const b = botao(nome, 'jeito', () => { poeLados(x); pintaSaida(); }); b.setAttribute('aria-pressed', igualA(x)); return b; }));
  testa.append(cria('span', 'Testar os cabos'), botao('L', 'pil', () => testaLado(-1), 'Testar o lado L'), botao('R', 'pil', () => testaLado(1), 'Testar o lado R'));
  q.append(testa, cria('p', 'Guias são o metrônomo e a voz guia. Vale para todas as músicas neste aparelho e para o que você baixar.', 'nota'), cria('p', ANDROID ? 'Só com fio ou interface estéreo. No Android, deixe Áudio mono desligado em Configurações, Acessibilidade.' : 'Só com fio ou interface estéreo. No iPhone e no iPad, deixe Áudio Mono desligado em Ajustes, Acessibilidade.', 'nota')); const onde = $('#ouve [data-lado=geral]')?.closest('.fItem'); if (onde) onde.after(q); else geral.append(q);
}

/* Cortar a música: as duas pontas correm sobre o som inteiro. Nada é apagado, então dá para puxar de volta quando quiser */
let geral = null, cortando = null; // cortando: [começo, fim] enquanto o corte está aberto
function abreCorte(sim) {
  if (!!cortando === sim) return; const d0 = mostraDe(), a0 = mostraAte(); cortando = sim ? [comeca(), acaba()] : null; geral.replaceWith(linhaGeral()); poeAgulha(agora()); pintaMarcas(); pintaRevisa(); if (ult.corte) {
    // mudou a escala: estica o desenho que já existe e mede de novo
    const d1 = mostraDe(), passo = (mostraAte() - d1) / COLUNAS; for (const id in forcas) { const f = forcas[id]; forcas[id] = f.map((_, i) => f[Math.floor((d1 + (i + .5) * passo - d0) / (a0 - d0) * COLUNAS)] || 0); } comecaOndas();
  }
  pintaOndas();
}
// O volume geral é só de quem ouve: vale para todas as músicas neste aparelho e não muda o que se baixa ou envia
let alto = +(localStorage.getItem('ensaio-volume') ?? 100), calado = false, geralNo = null; let mudoSala = false; const forcaGeral = () => calado || mudoSala ? 0 : (alto / 100) ** 2 * extra('geral');
function volumeGeral() {
  const liga = cria('button', '', 'som'), vol = cria('input', '', 'volume'), pinta = () => { liga.setAttribute('aria-pressed', !calado); geral.classList.toggle('muda', calado); $('#maisMusica').classList.toggle('mexido', calado || alto < 100 || !!extras.geral); liga.classList.toggle('calado', calado); vol.style.setProperty('--pos', `${alto}%`); geralNo?.gain.setTargetAtTime(forcaGeral(), ctx.currentTime, .015); };
  liga.type = 'button'; liga.innerHTML = ICONE_SOM; liga.title = 'Ligar ou desligar'; liga.setAttribute('aria-label', 'Som: Música'); liga.onclick = () => { calado = !calado; pinta(); };
  Object.assign(vol, { type: 'range', max: 100, value: alto, title: 'Volume geral' }); vol.setAttribute('aria-label', 'Volume geral'); vol.oninput = () => { alto = +vol.value; calado = false; pinta(); }; vol.onchange = () => { try { localStorage.setItem('ensaio-volume', alto); } catch {} }; geral.append(liga, vol); pinta();
}
function linhaGeral() {
  geral = cria('li', '', 'geral'); const onda = cria('div', '', 'onda'), abre = botao('Cortar', 'isola corta', () => abreCorte(!cortando)); geral.dataset.id = 'geral'; abre.setAttribute('aria-expanded', !!cortando); if (cortando) abre.textContent = 'Pronto';
  onda.onclick = e => { if (e.target.closest('.alca')) return; const q = onda.getBoundingClientRect(), f = (e.clientX - q.left) / q.width; vaiPara(f * (mostraAte() - mostraDe()) + mostraDe()); };
  geral.append(cria('b', 'Música'), onda); volumeGeral(); geral.append(botaoSaida(), botaoGanho('geral'), abre); if (!cortando) return geral; geral.classList.add('aberta');
  const quadro = cria('div', '', 'pontas'); [['Começo', 0], ['Fim', 1]].forEach(([nome, k]) => {
    const alca = cria('div', '', 'alca'); alca.tabIndex = 0; alca.dataset.k = k; alca.setAttribute('role', 'slider'); alca.setAttribute('aria-label', nome); alca.setAttribute('aria-valuemin', 0); alca.setAttribute('aria-valuemax', Math.round(ult.dura));
    alca.onpointerdown = e => { e.preventDefault(); alca.setPointerCapture(e.pointerId); alca.onpointermove = m => { const q = onda.getBoundingClientRect(); ponta(k, (m.clientX - q.left) / q.width * ult.dura, false); }; alca.onpointerup = alca.onpointercancel = () => { alca.onpointermove = alca.onpointerup = alca.onpointercancel = null; poeCorte(k); }; };
    alca.onkeydown = e => { const d = { ArrowLeft: -.1, ArrowRight: .1, ArrowDown: -1, ArrowUp: 1 }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); ponta(k, cortando[k] + d); } }; onda.append(alca);
    const g = cria('div', '', 'fino'); g.append(cria('span', nome), botao('−', '', () => ponta(k, cortando[k] - .1), `${nome}: um décimo antes`), cria('output'), botao('+', '', () => ponta(k, cortando[k] + .1), `${nome}: um décimo depois`), botao('Aqui', 'pil', () => ponta(k, agora()), `${nome}: usar o ponto em que a música está`)); quadro.append(g);
  });
  quadro.append(botao('Voltar ao tamanho original', 'pil inteira', () => { cortando = [0, ult.dura]; poeCorte(0, true); }), cria('p', 'Arraste as pontas, ou toque em Aqui para usar o ponto em que a música está. Nada é apagado: dá para puxar de volta quando quiser.', 'nota')); geral.append(quadro); return geral;
}
function pintaGeral() {
  if (!geral || !forcas.voz) return; const f = soma(Object.keys(NOMES).map(id => forcas[id])), onda = geral.children[1], alcas = [...onda.querySelectorAll('.alca')]; if (f) { desenhaOnda(onda, f, Math.max(.02, ...f)); onda.append(...alcas); } pintaPontas();
}
function pintaPontas() {
  $('#faixas').classList.toggle('cortando', !!cortando); if (!cortando || !geral) return; const [a, b] = cortando, o = geral.querySelectorAll('.pontas output'), h = geral.querySelectorAll('.alca'); const F = $('#faixas'); F.style.setProperty('--a', `${a / ult.dura * 100}%`); F.style.setProperty('--b', `${b / ult.dura * 100}%`);
  [a, b].forEach((t, k) => { o[k].textContent = emSegundos(t); h[k]?.setAttribute('aria-valuenow', Math.round(t)); h[k]?.setAttribute('aria-valuetext', emSegundos(t)); }); geral.querySelector('.inteira').disabled = a < .01 && b > ult.dura - .01;
}
function ponta(k, t, grava = true) { t = Math.round(t * 100) / 100; if (k) cortando[1] = Math.min(ult.dura, Math.max(cortando[0] + 1, t)); else cortando[0] = Math.max(0, Math.min(cortando[1] - 1, t)); pintaPontas(); if (grava) poeCorte(k); }
// Vale na hora, no app todo. Tocando, volta para a ponta que mudou, para a pessoa ouvir como ficou
function poeCorte(k, tudo) {
  const [a, b] = cortando, antes = JSON.stringify(ult.corte), corte = a < .01 && b > ult.dura - .01 ? undefined : [a, b]; if (JSON.stringify(corte) === antes) return; const ia = tocando; if (ia) pausa(); mexe(ult.id, { corte });
  if (laco && laco.some(t => t < comeca() || t > acaba())) { laco = null; contaLaco(); } if (!tudo && ia) pos = k ? Math.max(a, b - 3) : a; pos = Math.max(comeca(), Math.min(acaba(), pos)); medidasDoTempo(); poeAgulha(pos);
  if (ult.acordes) desenhaCifra(); pintaLetra(); pintaLista(); pintaPontas(); pintaAjuste(); if (ia) toca();
}

/* Trilha autoral: a gravação da própria pessoa, que entra como mais um instrumento */
let trazendo = null, gravando = null, ajustando = null, falhouMinha = ''; // trazendo: { id, diz }. ajustando: { id, perto, diz, larga }
// Uma trilha vazia no fim da lista, à espera da gravação da pessoa. Continua ali depois de cada uma que entra
function linhaAdiciona() {
  const li = cria('li', '', 'adiciona'), r = cria('div', '', 'nova'), pega = cria('label'), arq = cria('input', '', 'some'), diz = trazendo?.diz || falhouMinha, p = cria('span', diz), nome = cria('b', 'Trilha autoral'), mic = botao('', '', abreGrava, 'Gravar a trilha autoral pelo microfone');
  pega.innerHTML = icone('M12 5v14M5 12h14'); mic.innerHTML = icone('M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21'); if (!diz) { pega.append('Arquivo'); mic.append('Gravar'); } pega.htmlFor = arq.id = 'minhaTrilha'; pega.title = 'Adicionar uma gravação pronta'; mic.title = 'Gravar agora, com a música tocando'; nome.onclick = () => arq.click(); arq.setAttribute('aria-label', 'Adicionar trilha autoral, de um arquivo');
  mic.hidden = !navigator.mediaDevices?.getUserMedia || !!trazendo; pega.hidden = !!trazendo; arq.type = 'file'; arq.accept = $('#arquivo').accept; arq.disabled = !!trazendo; r.classList.toggle('anda', !!trazendo); r.style.setProperty('--v', `${(trazendo?.feito || 0) * 100}%`); arq.onchange = () => { const f = arq.files[0]; arq.value = ''; if (f) trazMinha(f); }; p.setAttribute('role', 'status'); r.append(p, pega, arq, mic); li.append(nome, r); if (gravando || Object.keys(ult.minhas || {}).length >= MAIS_MINHAS) li.hidden = true; return li;
}

/* Gravar pelo microfone com a música tocando. gravando: { id, mic, fase: abre, pronta, conta, grava ou guarda }.
   O que a pessoa ouve sai um pouco atrasado, e o que ela toca entra com mais um atraso: descontando os dois, a gravação cai no tempo */
const poeGrava = x => { Object.assign(gravando, x); if (ult?.id === gravando.id) refazLinhas(); };
async function abreGrava() {
  if (trazendo || gravando || separando || convidado()) return; const eu = gravando = { id: ult.id, fase: 'abre' }; falhouMinha = ''; pausa(); fechaAjuste(); ligaSom(); ctx.resume(); refazLinhas(); $('#faixas .gravador').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  try { const mic = await abreMicrofone(ctx); if (gravando !== eu) return mic.fecha(); eu.mic = mic; mic.aoCair(() => { if (gravando !== eu) return; if (eu.fase === 'grava') pausa(); else if (eu.fase !== 'guarda') fechaGrava('O microfone foi desligado.'); }); eu.relogio = setInterval(pintaGrava, 80); poeGrava({ fase: 'pronta' }); $('#faixas .gravador')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
  catch (e) { console.warn(e); if (gravando === eu) fechaGrava(/NotAllowed|Security/.test(e.name) ? 'O microfone está bloqueado. Libere nas permissões do site e tente de novo.' : e.name === 'NotFoundError' ? 'Não achei microfone neste aparelho.' : 'Não consegui abrir o microfone. Feche outros programas que o usam e tente de novo.'); }
}
function fechaGrava(diz = '') { const g = gravando; if (!g || g.fase === 'guarda') return; gravando = null; clearInterval(g.relogio); g.mic?.fecha(); if (g.fase === 'grava') pausa(); falhouMinha = diz; if (ult && !separando) refazLinhas(); }
async function comecaGrava(doComeco) {
  const eu = gravando; if (eu?.fase !== 'pronta') return; pausa(); ctx.resume(); if (doComeco) vaiPara(comeca()); velocidade(1); if (semitons) await tom(-semitons); // no tom e na velocidade da gravação, para a trilha servir sempre
  for (let n = 3; n; n--) { if (gravando !== eu) return; poeGrava({ fase: 'conta', conta: n }); await new Promise(ok => setTimeout(ok, 750)); } if (gravando !== eu || ult?.id !== eu.id) return;
  pausa(); eu.mic.comeca(); eu.fase = 'grava'; toca(); Object.assign(eu, { pos, base }); poeGrava({}); acorda();
}
// Parou a música, por qualquer motivo: a gravação termina e vai para o lugar dela
async function terminaGrava() {
  const { id, mic, pos: de, base: hora, relogio: r, fora } = gravando, saiu = (ctx.outputLatency || 0) + (ctx.baseLatency || 0), aprendido = le('microfone', {})[mic.nome] || 0, eu = gravando; clearInterval(r); if (!rodando) trava?.release?.().catch(() => {});
  poeGrava({ fase: 'guarda' }); if (!fora) await new Promise(ok => setTimeout(ok, 500)); const som = mic.para(); mic.fecha(); if (gravando === eu) gravando = null; const volta = t => { falhouMinha = t; if (ult?.id === id) refazLinhas(); }; if (fora || !som) return volta('');
  const zero = de + som.de - hora - saiu - mic.atraso - atraso, m = busca(id), fim = m?.corte?.[1] ?? m?.dura, a = Math.max(0, Math.round((de - .5 - zero) * TAXA)), z = Math.min(som.canais[0].length, Math.round((fim - zero) * TAXA)); if (!m || z - a < TAXA) return volta('A gravação ficou curta demais. Grave pelo menos um segundo.');
  const canais = som.canais.map(c => c.subarray(a, z)); if (!canais.some(c => c.some(v => Math.abs(v) > .002))) return volta('O microfone não captou som. Confira se ele está ligado e tente de novo.');
  const medido = zero + a / TAXA; await guardaMinha(id, canais, { nome: 'Gravação', desloc: Math.round((medido + aprendido) * TAXA), mic: { nome: mic.nome, medido, incerto: !ctx.outputLatency } });
}
function linhaGrava() {
  const g = gravando, li = cria('li', '', 'gravador painel'), topo = cria('div', '', 'linha topo'), acoes = cria('div', '', 'linha acoes'), diz = cria('p', '', 'nota'), { fase } = g, noMeio = pos > comeca() + 1; li.dataset.id = 'minhaVoz'; li.dataset.fase = fase; diz.setAttribute('role', 'status');
  topo.append(cria('strong', { abre: 'Abrindo o microfone', pronta: 'Gravar pelo microfone', conta: 'Prepare-se', grava: 'Gravando', guarda: 'Guardando a gravação' }[fase])); if (fase !== 'guarda') topo.append(botao(fase === 'grava' ? 'Descartar' : 'Cancelar', 'texto', () => { g.fora = true; if (g.fase === 'grava') pausa(); else fechaGrava(); }));
  diz.textContent = { abre: 'Se o navegador perguntar, permita o uso do microfone.', pronta: 'Use fone de ouvido, para a música não entrar na gravação. A música toca e você grava por cima, no tom e na velocidade originais.', conta: 'A música já vai começar.', grava: 'Toque ou cante junto com a música.', guarda: '' }[fase]; li.append(topo, diz);
  if (fase === 'conta') li.append(cria('output', String(g.conta), 'conta321')); if (fase === 'pronta' || fase === 'grava') { const n = cria('div', '', 'entra'); n.append(cria('i')); n.setAttribute('role', 'img'); n.setAttribute('aria-label', 'Volume que entra pelo microfone'); li.append(n); }
  if (fase === 'pronta') { acoes.append(botao(noMeio ? `Gravar a partir de ${noRelogio(pos)}` : 'Começar a gravar', 'pil forte', () => comecaGrava(false))); if (noMeio) acoes.append(botao('Gravar do começo', 'pil', () => comecaGrava(true))); li.append(acoes); }
  if (fase === 'grava') { acoes.append(botao('Parar e guardar', 'pil forte', pausa), cria('output')); li.append(acoes); } return li;
}
function pintaGrava() {
  const li = $('#faixas .gravador'), g = gravando; if (!li || !g?.mic) return; const n = li.querySelector('.entra'), v = g.mic.nivel(); if (n) { n.style.setProperty('--n', `${Math.max(0, Math.min(100, 100 + 20 * Math.log10(v + 1e-6) * 2)).toFixed(0)}%`); n.classList.toggle('alto', v > .98); }
  if (g.fase === 'grava') li.querySelector('output').textContent = minutos(Math.max(0, agora() - g.pos)); else if (g.fase === 'pronta' && Math.abs((g.visto ?? pos) - pos) > .5 && !tocando) refazLinhas(); g.visto = pos;
}
// O nome sai do arquivo, menos quando é um daqueles que o celular inventa: "Gravação 12", "PTT-2026", "IMG_0031"
function nomeDoSom(arquivo) {
  const n = (arquivo.name || '').replace(/\.\w{2,5}$/, '').replace(/[_\s]+/g, ' ').trim();
  return !/\p{L}{3}/u.test(n) || /\d{4}/.test(n) || /^(nov[ao] |new )?(grava|record|[aá]udio|voice|voz \d|memo\b|ptt|aud|whatsapp|img|vid|mov|untitled|sem t|track|faixa|screen|tela|captura|document)/i.test(n) ? 'Autoral' : n.slice(0, 24).trim();
}
function nomeLivre(base, outros) { outros = outros.map(n => n.toLowerCase()); let n = base, k = 1; while (outros.includes(n.toLowerCase())) n = `${base.slice(0, 21)} ${++k}`; return n; }
async function trazMinha(arquivo) {
  if (trazendo || gravando || separando || convidado()) return; const id = ult.id; falhouMinha = ''; dizMinha(id, 'Abrindo a sua gravação');
  try { const som = await abre(arquivo); await guardaMinha(id, [0, 1].map(c => som.getChannelData(Math.min(c, som.numberOfChannels - 1))), { nome: nomeDoSom(arquivo), desloc: 0 }); }
  catch (e) { console.warn(e); trazendo = null; falhouMinha = e instanceof Aviso ? e.message : 'Não consegui abrir esta gravação. Tente MP3, M4A, WAV, MP4 ou MOV.'; $('#faixas .adiciona')?.replaceWith(linhaAdiciona()); }
}
const dizMinha = (id, t, feito) => { trazendo = { id, diz: t, feito }; $('#faixas .adiciona')?.replaceWith(linhaAdiciona()); };
// Guarda a gravação, do arquivo ou do microfone, como mais uma trilha da música, e abre o ajuste
async function guardaMinha(id, L, { nome: base, desloc, mic }) {
  const nova = `minha${Date.now().toString(36)}`, diz = (t, feito) => dizMinha(id, t, feito); falhouMinha = ''; diz('Guardando'); let w;
  try {
    const n = L[0].length, precisa = n * 4 * 1.02, tem = await livre(); if (tem < precisa) throw new Aviso(`Falta espaço neste aparelho: a gravação ocupa ${giga(precisa)}.`);
    let pico = 0; for (const c of L) for (const v of c) pico = Math.max(pico, Math.abs(v)); const ganho = Math.min(8, .7 / pico); // gravação de celular costuma vir baixa
    w = new Worker('pacote.js', { type: 'module' }); for (let i = 0; i < n; i += PEDACO) {
      const q = Math.min(PEDACO, n - i), p = L.map(c => c.slice(i, i + q).map(v => v * ganho)); await new Promise((ok, nao) => { w.onerror = e => nao(new Error(e.message || 'O ajudante não abriu')); w.onmessage = ({ data: r }) => r.erro ? nao(new Error(r.erro)) : ok(); w.postMessage({ musica: id, faixas: { [nova]: p }, desvio: 0, total: n, em: i, n: q }, p.map(x => x.buffer)); }); diz(`Guardando: ${Math.round((i + q) / n * 100)}%`, (i + q) / n);
    }
    const m = busca(id); if (!m) return; const nome = nomeLivre(base, [...Object.values(NOMES), ...Object.values(m.minhas || {}).map(t => t.nome)]);
    mexe(id, { minhas: { ...m.minhas, [nova]: { nome, desloc, amostras: n, ...(mic && { mic: +mic.medido.toFixed(4) }) } } }); registra('autoral', doisNomes(m)); trazendo = null; if (ult?.id !== id) return;
    const a = await (await (await pastaDe(id)).getFileHandle(`${nova}.wav`)).getFile(); if (ult?.id !== id) return; arqs[nova] = a; ligadas[nova] = true; forcas[nova] = new Float32Array(COLUNAS); if (destaque) destaque.antes[nova] = 100; refazLinhas(); poeArquivo(nova); medeUma(nova); abreAjuste(nova, !mic || mic.incerto, mic);
  } catch (e) { console.warn(e); falhouMinha = e instanceof Aviso ? e.message : /quota/i.test(e.message) ? 'Falta espaço livre neste aparelho. Apague alguma música da lista e tente de novo.' : 'Não consegui guardar a gravação neste aparelho.'; } finally { w?.terminate(); trazendo = null; if (ult && $('#faixas .adiciona')) $('#faixas .adiciona').replaceWith(linhaAdiciona()); }
}
const poeArquivo = id => { const u = URL.createObjectURL(new Blob([arqs[id]], { type: 'audio/wav' })); urls.push(u); botoes[id].baixa.href = enderecos[id] = u; };
async function tiraMinha(id) {
  const musica = ult.id, ia = tocando; if (ia) pausa(); const { [id]: _, ...minhas } = ult.minhas; mexe(musica, { minhas: Object.keys(minhas).length ? minhas : undefined }); isoladas = isoladas.filter(x => x !== id); if (destaque?.id === id) destaca(null); if (ajustando?.id === id) fechaAjuste();
  ganhos[id]?.disconnect(); if (id in lados) { delete lados[id]; guarda('lados', lados); } for (const x of [ganhos, forcas, arqs, niveis, extras, ligadas]) delete x[id]; anotaVolumes(); refazLinhas(); pintaLista(); if (ia) toca(); try { await (await pastaDe(musica)).removeEntry(`${id}.wav`); } catch (e) { console.warn(e); }
}

/* O ajuste no tempo. Em cima fica a música, embaixo a trilha: arrastando, ela anda. O automático compara as duas e propõe o lugar */
const deslocS = id => ult.minhas[id].desloc / TAXA, VISTAS = [6, 40], SONS = ['Minha guitarra', 'Meu violão', 'Minha voz', 'Meu teclado', 'Meu baixo'];
const pintaOuvir = () => { const b = $('#faixas .ajuste .forte span'), para = $('#toca').dataset.estado; if (b) b.textContent = !para || para === 'Tocar' ? 'Ouvir junto com a música' : 'Parar'; };
function linhaAjuste(id) {
  const li = cria('li', '', 'ajuste'), eu = ajustando?.id === id ? ajustando : null, topo = cria('div', '', 'linha topo'), nome = cria('form', '', 'linha'), fecha = () => { const { mic } = ajustando; if (mic) { const d = deslocS(id) - mic.medido; if (Math.abs(d) < .6) guarda('microfone', { ...le('microfone', {}), [mic.nome]: +d.toFixed(3) }); } fechaAjuste(); refazLinhas(); }; // o acerto da pessoa vale para as próximas gravações deste microfone
  li.dataset.id = id; li.classList.toggle('painel', !!eu);
  const batiza = n => { mexe(ult.id, { minhas: { ...ult.minhas, [id]: { ...ult.minhas[id], nome: nomeLivre(n, trilhas().filter(x => x !== id).map(nomeDe)) } } }); refazLinhas(); };
  nome.hidden = true; const campo = cria('input'); campo.maxLength = 24; campo.value = nomeDe(id); campo.setAttribute('aria-label', 'Nome da trilha'); campo.enterKeyHint = 'done'; const ok = cria('button', 'Guardar', 'pil'); nome.append(campo, ok); nome.onsubmit = e => { e.preventDefault(); batiza(campo.value.trim() || nomeDe(id)); };
  topo.append(eu ? cria('strong', nomeDe(id)) : botao('Ajustar no tempo', 'pil', () => abreAjuste(id)), botao('Mudar nome', 'texto', () => { nome.hidden = !nome.hidden; if (!nome.hidden) { campo.focus(); campo.select(); } }), comCerteza(botao('Apagar', 'texto', null, `Apagar a trilha ${nomeDe(id)}`), () => tiraMinha(id))); li.append(topo, nome); if (!eu) return li;
  if (/^(Autoral|Gravação)( \d+)?$/.test(nomeDe(id))) { const s = cria('div', '', 'linha sons'); s.append(cria('span', 'Que som é este?'), ...SONS.map(n => botao(n, 'ficha', () => batiza(n)))); li.append(s); }
  const achado = cria('div', '', 'achado'), diz = cria('p', '', 'nota'), palco = cria('div', '', 'palco'), tela = cria('canvas'), acoes = cria('div', '', 'linha acoes'), mao = cria('details'), fino = cria('div', '', 'fino'), mais = cria('div', '', 'linha');
  achado.innerHTML = '<div class="grau"><i></i><i></i><i></i><span></span></div><strong></strong>'; diz.setAttribute('role', 'status'); achado.append(diz, cria('progress'), cria('div', '', 'linha lugares'));
  tela.setAttribute('role', 'img'); tela.setAttribute('aria-label', 'A música em cima e a sua trilha embaixo. Arraste para mover a trilha'); palco.append(tela, cria('span', 'Música'), cria('span', nomeDe(id)));
  tela.onpointerdown = e => { tela.setPointerCapture(e.pointerId); const x0 = e.clientX, d0 = deslocS(id), c = agora(), V = VISTAS[+!ajustando.perto], L = tela.clientWidth; tela.onpointermove = m => { ajustando.arrasta = { c, desloc: limita(id, d0 + (m.clientX - x0) / L * V) }; pintaAjuste(); }; tela.onpointerup = tela.onpointercancel = () => { tela.onpointermove = tela.onpointerup = tela.onpointercancel = null; const a = ajustando?.arrasta; if (!a) return; ajustando.arrasta = null; poeDesloc(id, a.desloc); }; };
  const ouvir = botao('', 'pil forte', () => { if (tocando || espera) { espera = false; pausa(); return botaoToca('Tocar'); } if (isoladas.length) isola([]); vaiPara(deslocS(id) - 2); toca(); }); ouvir.innerHTML = `${icone('M4 14v-2a8 8 0 0 1 16 0v2M4 14h4v6H4zM16 14h4v6h-4z')}<span></span>`; acoes.append(ouvir, botao('Está no lugar', 'pil', fecha));
  const passo = (t, s, d) => botao(t, '', () => poeDesloc(id, deslocS(id) + s), d); fino.append(passo('−0,1', -.1, 'Um décimo de segundo antes'), passo('−0,01', -.01, 'Um centésimo de segundo antes'), cria('output'), passo('+0,01', .01, 'Um centésimo de segundo depois'), passo('+0,1', .1, 'Um décimo de segundo depois'));
  const zoom = botao(eu.perto ? 'Ver de longe' : 'Ver de perto', 'pil', () => { eu.perto = !eu.perto; zoom.textContent = eu.perto ? 'Ver de longe' : 'Ver de perto'; pintaAjuste(); }); mais.append(botao('Ajustar automaticamente', 'pil denovo', () => encaixa(id, true)), botao('Começar aqui', 'pil', () => poeDesloc(id, agora()), 'A trilha começa no ponto em que a música está'), zoom);
  mao.open = eu.mao; mao.ontoggle = () => { eu.mao = mao.open; }; mao.append(cria('summary', 'Acertar à mão'), fino, mais); li.append(achado, palco, acoes, mao); return li;
}
const limita = (id, s) => Math.max(1 - ult.minhas[id].amostras / TAXA, Math.min(ult.dura - 1, s));
let voltaTocar = 0;
function poeDesloc(id, s, achou = null) {
  mexe(ult.id, { minhas: { ...ult.minhas, [id]: { ...ult.minhas[id], desloc: Math.round(limita(id, s) * TAXA) } } }); if (ajustando?.id === id) Object.assign(ajustando, { achou, diz: '' }); medeUma(id); pintaAjuste(); pintaLista();
  clearTimeout(voltaTocar); voltaTocar = setTimeout(() => { if (tocando) vaiPara(agora()); }, 250); // o som que já estava na fila sai no lugar antigo; recomeça no novo
}
function fechaAjuste() { ajustando?.larga(); ajustando = null; }
function abreAjuste(id, procura, mic) { fechaAjuste(); abreCorte(false); const w = new Worker('encaixa.js'); ajustando = { id, w, perto: true, mic, mao: !procura && !mic, diz: '', larga: () => w.terminate() }; refazLinhas(); $(`#faixas .ajuste[data-id="${id}"]`).scrollIntoView({ block: 'nearest', behavior: 'smooth' }); encaixa(id, procura); }
async function encaixa(id, procura, perto = ult.minhas[id].mic ?? deslocS(id)) {
  const folga = ult.minhas[id].mic == null ? 0 : .35, eu = ajustando, musica = ult.id; if (!eu || eu.vai) return; const diz = (t, feito = 0) => { eu.diz = t; eu.feito = feito; pintaAjuste(); }, abreMao = () => { eu.mao = true; const d = $(`#faixas .ajuste[data-id="${id}"] details`); if (d) d.open = true; }; Object.assign(eu, { vai: true, achou: null, procura }); diz('');
  const d = await new Promise(ok => { eu.w.onerror = e => ok({ erro: e.message || 'O ajudante não abriu' }); eu.w.onmessage = ({ data }) => data.feito === undefined ? ok(data) : diz('', data.feito); eu.w.postMessage({ id, arqs: Object.fromEntries(Object.keys(NOMES).map(x => [x, arqs[x]])), arquivo: arqs[id], procura, perto, folga, desenho: !eu.musica }); });
  if (ajustando !== eu || ult.id !== musica) return; eu.vai = false; if (d.erro) { console.warn(d.erro); abreMao(); return diz('Não consegui comparar os sons neste aparelho. Arraste a trilha até o lugar certo.'); } if (d.musica) { eu.musica = d.musica; eu.minha = d.minha; }
  if (!procura) return diz(eu.mic ? GRAVEI : ''); if (eu.mic && !(d.achou?.grau === 3)) return diz(GRAVEI); if (!d.achou) { eu.achou = { grau: 0, lugares: [] }; abreMao(); return diz(''); }
  poeDesloc(id, d.achou.em, d.achou); if (d.achou.grau < 2) abreMao(); if (!tocando) vaiPara(deslocS(id) - 2); // para ouvir a entrada
}
const GRAVEI = 'Ouça junto. Se ela soar adiantada ou atrasada, acerte à mão: o app aprende e já desconta nas próximas.';
// O que o app achou: o quanto confia, o que fazer agora e, quando a parte se repete, os outros lugares para experimentar
const ACHADO = [['Não achei onde ela entra', 'Arraste a trilha até o lugar certo.'], ['Este é o lugar mais parecido', 'Não tenho certeza. Ouça junto e, se precisar, arraste a trilha.'], ['Esta parte se repete na música', 'Escolhi um dos lugares. Ouça junto e, se não for este, toque em outro.'], ['Encaixei a trilha', 'Ouça junto para confirmar.']];
function pintaAchado(li, eu, desloc) {
  const { achou, vai, id } = eu, q = li.querySelector('.achado'), g = achou?.grau, mesma = g === 2 && achou.lugares.length < 2, hora = emSegundos(desloc - comeca()), [a, b] = vai ? [eu.procura ? 'Procurando o lugar certo' : 'Desenhando o som', eu.procura ? 'Comparo as batidas e as notas da sua trilha com as da música.' : ''] : achou ? [ACHADO[mesma ? 1 : g][0], mesma ? 'Pode estar uma batida adiantada ou atrasada. Ouça junto.' : ACHADO[g][1]] : [eu.diz === GRAVEI ? 'Gravada no tempo da música' : 'A posição da trilha', eu.diz || 'Arraste a trilha no desenho ou use os botões.'];
  const poe = (s, t) => { const e = q.querySelector(s); if (e.textContent !== t) e.textContent = t; }; poe('strong', !vai && g ? `${a}, em ${hora}` : a); poe('.nota', b); const m = q.querySelector('.grau'), p = q.querySelector('progress'), l = q.querySelector('.lugares'), nivel = mesma ? 1 : g; m.hidden = vai || g == null; m.dataset.grau = nivel; poe('.grau span', `Certeza ${['nenhuma', 'baixa', 'média', 'alta'][nivel] || ''}`); p.hidden = !vai; p.value = eu.feito || 0;
  const chave = g === 2 && !mesma && !vai ? achou.lugares.join() : ''; l.hidden = !chave; if (l.dataset.chave !== chave) { l.dataset.chave = chave; l.replaceChildren(...(chave ? achou.lugares : []).map(s => { const t = minutos(Math.max(0, Math.round(s - comeca()))), f = botao(t, 'ficha', () => encaixa(id, true, s), `Experimentar em ${t}`); f.setAttribute('aria-pressed', Math.abs(s - achou.em) < .5); return f; })); }
}
function pintaAjuste() {
  pintaPontas(); const eu = ajustando, li = eu && $(`#faixas .ajuste[data-id="${eu.id}"]`), tela = li?.querySelector('canvas'); if (!tela) return; const id = eu.id, desloc = eu.arrasta?.desloc ?? deslocS(id);
  li.querySelector('output').textContent = emSegundos(desloc - comeca()); pintaAchado(li, eu, desloc); pintaOuvir(); for (const b of li.querySelectorAll('.forte,.denovo')) b.disabled = !!eu.vai;
  const L = tela.clientWidth, A = tela.clientHeight, z = Math.min(2, devicePixelRatio || 1); if (!L) return; if (tela.width !== Math.round(L * z)) { tela.width = Math.round(L * z); tela.height = Math.round(A * z); }
  const g = tela.getContext('2d'), V = VISTAS[+!eu.perto], t0 = (eu.arrasta?.c ?? agora()) - V * .3, cor = getComputedStyle(li), meio = A / 2, x = t => (t - t0) / V * L; g.setTransform(z, 0, 0, z, 0, 0); g.clearRect(0, 0, L, A);
  g.fillStyle = cor.getPropertyValue('--risco'); if (eu.perto) for (const [t, um] of ult.pulso?.lista || []) if (t > t0 && t < t0 + V) g.fillRect(x(t), 0, um ? 2 : 1, A);
  const onda = (d, em, y, alto, tinta) => { if (!d) return; g.fillStyle = tinta; let maior = eu[`m${y}`] ??= d.reduce((m, v) => Math.max(m, v), .01); for (let p = 0; p < L; p++) { const a = Math.floor((t0 + p / L * V - em) * 200.4545), b = Math.max(a + 1, Math.floor((t0 + (p + 1) / L * V - em) * 200.4545)); let v = 0; for (let i = Math.max(0, a); i < b && i < d.length; i++) v = Math.max(v, d[i]); if (b > 0 && a < d.length) { const h = Math.max(1, v / maior * alto); g.fillRect(p, y - h / 2, 1.2, h); } } };
  onda(eu.musica, 0, meio / 2, meio - 10, cor.getPropertyValue('--suave')); onda(eu.minha, desloc, meio * 1.5, meio - 10, cor.getPropertyValue('--cor')); g.fillStyle = cor.getPropertyValue('--tinta'); g.fillRect(x(eu.arrasta?.c ?? agora()) - 1, 0, 2, A);
}

// Com a separação inteira: libera os arquivos para baixar, os acordes e o metrônomo
async function completa() {
  const pasta = await pastaDe(ult.id); urls.forEach(u => URL.revokeObjectURL(u)); urls = [];
  for (const id of trilhas()) { arqs[id] = await (await pasta.getFileHandle(id + '.wav')).getFile(); poeArquivo(id); }
  $('#nome').title = ult.pronta ? '' : `Separada em ${minutos(ult.levou)}, pelo ${DIZ[ult.modo]}.`.replace('pelo placa', 'pela placa');
  $('#faixas').classList.remove('separando'); cifra(); pintaLetra(); contaMix(); adianta();
}
async function terminou(item) {
  const a = abrindo; await a; if (abrindo === a) abrindo = null; if (!separando || ult.id !== item.id) return;
  ult = musicas().find(m => m.id === item.id); separando = false; reforcos = {}; $('#separando').hidden = true; pintaPrazo(); chegou(Math.round(ult.dura * TAXA)); return completa();
}
function chegou(ate) { pronto = ate; medeOndas(); if (espera && (!separando || pronto / TAXA - pos > (ult.veio ? 3 : 10))) toca(); }

/* O desenho do som em cada faixa. Clicar nele pula para aquele ponto */
const COLUNAS = 240; let ondas = null, forcas = {}, medidas = 0;
// O pedaço que as linhas mostram. Com o corte aberto é a música inteira, para todas ficarem na mesma escala das pontas
const mostraDe = () => cortando ? 0 : comeca(), mostraAte = () => cortando ? ult.dura : acaba();
const poeAgulha = t => { const em = (a, b) => `${ult?.dura ? Math.max(0, Math.min(100, (t - a) / (b - a) * 100)) : 0}%`; $('#ouve').style.setProperty('--p', em(comeca(), acaba())); $('#faixas').style.setProperty('--p', em(mostraDe(), mostraAte())); };
function comecaOndas() {
  ondas?.terminate(); const antes = forcas; forcas = {}; medidas = 0; const w = ondas = new Worker('ondas.js', { type: 'module' });
  for (const id of trilhas()) forcas[id] = antes.de === ult.id && antes[id] || new Float32Array(COLUNAS); Object.defineProperty(forcas, 'de', { value: ult.id });
  w.onmessage = ({ data: d }) => { if (w !== ondas) return; if (d.erro) return console.warn(d.erro); for (const id in d.forcas) forcas[id]?.set(d.forcas[id], d.de); pintaOndas(); };
  w.onerror = e => console.warn(e.message); medeOndas();
}
function medeOndas() { // enquanto separa, mede só o pedaço que chegou
  if (!ondas) return; const ate = Math.min(COLUNAS, Math.floor((pronto / TAXA - mostraDe()) / (mostraAte() - mostraDe()) * COLUNAS + .01)); if (ate <= medidas) return;
  ondas.postMessage({ musica: ult.id, minhas: ult.minhas, ids: trilhas(), ini: mostraDe(), dura: mostraAte() - mostraDe(), colunas: COLUNAS, de: medidas, ate }); medidas = ate;
}
const medeUma = id => ondas?.postMessage({ musica: ult.id, minhas: ult.minhas, ids: [id], ini: mostraDe(), dura: mostraAte() - mostraDe(), colunas: COLUNAS, de: 0, ate: COLUNAS });
const soma = l => l[0].map((_, i) => Math.hypot(...l.map(f => f[i])));
function desenhaOnda(onda, f, maior) {
  let d = ''; f.forEach((v, i) => { const a = Math.max(1.5, Math.min(1, v / maior) ** .75 * 48); d += `M${i * 3} ${(50 - a).toFixed(1)}h2v${(2 * a).toFixed(1)}h-2z`; });
  const svg = `<svg viewBox="0 0 ${COLUNAS * 3} 100" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/></svg>`; onda.innerHTML = svg + svg;
}
function pintaOndas() {
  const maior = Math.max(.02, ...Object.values(forcas).map(f => Math.max(...f)));
  for (const id of trilhas()) if (forcas[id] && botoes[id]) desenhaOnda(botoes[id].onda, forcas[id], maior); pintaGeral();
}

/* Cifra: os acordes saem das faixas separadas, ficam guardados e acompanham a música e o tom */
const SUS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], BEM = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
let naHora = -1, atraso = 0, vel = 1; // vel: 1 é a velocidade da gravação
// Fá, si bemol, mi bemol, lá bemol e ré bemol (e as relativas menores) se escrevem com bemol
const escala = () => { const t = ult?.tom; if (!t) return SUS; const maior = (t[0] + (t[1] ? 3 : 0) + semitons + 24) % 12; return [5, 10, 3, 8, 1].includes(maior) ? BEM : SUS; };
const nota = n => escala()[(n + semitons + 24) % 12];
const nomeAcorde = ([, f, t, b]) => f < 0 ? '–' : nota(f) + (typeof t === 'string' ? t : TIPOS[t][0]) + (b >= 0 ? '/' + nota(b) : '');
// Acordes e batidas de uma música guardada. Roda uma vez só por música, também para a que não está aberta
const descobrindo = new Map(), jaOuviu = new Set(), acertando = new Set(); // jaOuviu: tentou e não deu, só tenta de novo quando a música abrir
// Falta ouvir as batidas, ou elas são de uma conta antiga. O que a pessoa corrigiu à mão ninguém troca, nem aqui nem em quem recebeu o link
const precisaPulso = m => m.pulso ? (m.pulso.v || 0) < VERSAO && !(m.veio ? m.pulso.mao : daPessoa(m.pulso)) && !jaOuviu.has(m.id) : m.semPulso !== 2 && !jaOuviu.has(m.id);
const liso = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
// O BPM desta música em Repertórios, se ela estiver lá
function bpmDoRepertorio(m) { const dela = parseFloat(String(m.folha?.bpm || '').replace(',', '.')); if (dela) return dela; const t = liso(m.nome), a = liso(m.artista), r = t.length > 2 && leReps().flatMap(r => r.musicas || []).find(x => { const b = liso(x.artista); return x.bpm && liso(x.titulo) === t && (!a || !b || a.includes(b) || b.includes(a)); }); return r ? parseFloat(String(r.bpm).replace(',', '.')) || 0 : 0; }
async function descobre(id, avisa) {
  await descobrindo.get(id);
  const vai = (busca(id) && busca(id).acordes && !precisaPulso(busca(id)) ? Promise.resolve() : comFaixas(id, async () => {
    const poe = x => { const m = busca(id); if (!m) return null; anotaSozinho({ ...m, ...x }); avisa?.(busca(id)); return m; }; let m = busca(id);
    if (m && !m.acordes) { const d = await ajuda('cifra.js', { type: 'module' }, id); if (d.erro) console.warn(d.erro); m = poe({ acordes: d.lista || [], tom: d.tom || null }) && busca(id); }
    if (m && precisaPulso(m)) {
      const arqs = {}, pasta = await pastaDe(id); for (const f in NOMES) arqs[f] = await (await pasta.getFileHandle(f + '.wav')).getFile();
      const bpm = bpmDoRepertorio(m); if (m.pulso && !m.pulso.firme) { const { mao, auto, ...p } = m.pulso; poe({ pulso: { ...firma(p, m.dura, bpm), firme: 1, ...mao && { auto: p.lista } } }); } // já toca na mesma pulsação até o fim enquanto a inteligência ouve de novo
      const antes = busca(id)?.pulso; acertando.add(id); avisa?.(busca(id)); let d;
      try { d = await ajuda('marca.js', { type: 'module' }, { arqs, jeito: { bpm } }); if (d.erro) { console.warn(d.erro); d = await ajuda('marca.js', { type: 'module' }, { arqs, jeito: { bpm }, simples: true }); } } finally { acertando.delete(id); } const agora = busca(id)?.pulso; // com pouca memória, um núcleo só ainda pode dar conta
      if (!agora || JSON.stringify(agora.lista) === JSON.stringify(antes?.lista)) { // a pessoa não mexeu enquanto isso
        if (!d.erro) poe({ pulso: d.pulso ? { ...d.pulso, ...antes?.auto && { auto: antes.auto } } : antes ? { ...antes, v: VERSAO } : null, semPulso: d.pulso || antes ? false : 2 }); // sem internet para buscar a inteligência, vale a conta antiga até a próxima vez
        else { jaOuviu.add(id); console.warn(d.erro); if (!m.pulso && !m.semPulso) { d = await ajuda('batida.js', {}, { arqs, acordes: m.acordes }); if (d.erro) console.warn(d.erro); poe({ pulso: d.pulso ? { ...firma(d.pulso, m.dura, bpm), firme: 1 } : null, semPulso: !d.pulso }); } }
      }
    }
  })).catch(e => console.warn(e)); descobrindo.set(id, vai); await vai; if (descobrindo.get(id) === vai) descobrindo.delete(id);
  avisa?.(busca(id));
}
function cifra() {
  const id = ult.id; jaOuviu.delete(id); naHora = -1; $('#acordes').hidden = true; $('#tomOriginal').textContent = 'Descobrindo os acordes'; contaPulso(); if (ult.acordes) desenhaCifra();
  descobre(id, m => { if (!m || ult.id !== id || separando) return; const antes = ult; ult = m; if (m.acordes && !antes.acordes) desenhaCifra(); contaPulso(); if (m.pulso && m.pulso !== antes.pulso && JSON.stringify(m.pulso) !== JSON.stringify(antes.pulso)) { zeraClique(); if (tocando) marcaTempo(); revisao.refaz(); } }).then(() => acha(id));
}
function desenhaCifra() {
  const tem = ult.acordes.some(a => a[1] >= 0); $('#acordes').hidden = !tem;
  $('#tomOriginal').textContent = !tem || !ult.tom ? 'Não encontrei acordes nesta música.' : ''; mostraTom();
  $('#acordes').replaceChildren(...ult.acordes.map((a, i) => { const b = document.createElement('button'); b.textContent = nomeAcorde(a); b.setAttribute('aria-label', `${b.textContent}, em ${noRelogio(a[0])}`); b.hidden = a[0] >= acaba() || (ult.acordes[i + 1]?.[0] ?? ult.dura) <= comeca(); b.onclick = () => vaiPara(a[0]); b.style.setProperty('--w', `${larguraDoAcorde(((ult.acordes[i + 1]?.[0] ?? ult.dura) - a[0]) / vel, LARGO.matches)}px`); return b; }));
  naHora = -1; pintaLetra(); segueCifra(agora());
}
const LARGO = matchMedia('(min-width:960px)');
function segueCifra(t) {
  t -= atraso * vel; segueLetra(t); tela.anda(t);
  if (!ult?.acordes || $('#acordes').hidden) return;
  let k = 0; while (k + 1 < ult.acordes.length && ult.acordes[k + 1][0] <= t + .05) k++;
  const L = $('#acordes').children, de = ult.acordes[k][0], ate = ult.acordes[k + 1]?.[0] ?? ult.dura; L[k].style.setProperty('--q', `${(Math.max(0, Math.min(1, (t - de) / (ate - de))) * 100).toFixed(1)}%`);
  if (k === naHora) return; $('#acordes .on')?.classList.remove('on'); L[k].classList.add('on'); naHora = k; [...L].forEach((b, i) => b.classList.toggle('ja', i < k));
  $('#acordes').scrollTo({ left: L[k].offsetLeft - parseFloat(getComputedStyle($('#acordes')).paddingLeft), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}
/* Mixagem: o jeito que a tela está agora. Dá para baixar num áudio só ou guardar com um nome, quantas a pessoa quiser em cada música */
const finais = new Map(); // o final que a pessoa já deu a cada mixagem nesta visita
let montando = null, falhouMix = '', nomeando = false; // montando: { diz, larga }
const mixAgora = () => ({ volumes: Object.fromEntries(trilhas().map(id => [id, niveis[id] ?? 100])), fora: trilhas().filter(id => !ligadas[id]), isoladas: trilhas().filter(id => isoladas.includes(id)), semitons, vel, extras: { ...extras } });
// As mixagens guardadas antes de dar para isolar mais de uma têm só o campo isolada
const soEssas = x => x.isoladas || (x.isolada ? [x.isolada] : []);
const chaveMix = (x, m = ult) => { const so = trilhas(m).filter(id => soEssas(x).includes(id)); return JSON.stringify([trilhas(m).map(id => (so.length ? !so.includes(id) : x.fora.includes(id)) ? 0 : x.volumes[id] ?? 100), so, x.semitons, x.vel]); };
const emLista = l => l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`;
const curto = (id, m = ult) => NOMES[id]?.toLowerCase() || nomeDe(id, m), comClique = () => clique && forcaMetro() > 0 && comCompasso(), comGuia = () => guia && forcaGuia() > 0 && comCompasso();
function resumoMix(x, m = ult) {
  const t = [], so = soEssas(x); if (so.length) t.push(`só ${emLista(so.map(curto))}`); else for (const id in NOMES) if (x.fora.includes(id) || !x.volumes[id]) t.push(`sem ${curto(id)}`); else if (x.volumes[id] < 100) t.push(`${curto(id)} ${x.volumes[id]}%`);
  if (!so.length) for (const id in m.minhas || {}) { const v = x.volumes[id] ?? 100; if (v && !x.fora.includes(id)) t.push(`com ${nomeDe(id, m)}${v < 100 ? ` ${v}%` : ''}`); }
  if (x.extras) for (const id in x.extras) if (NOMES[id] || m.minhas?.[id]) t.push(`${curto(id)} ${emDb(x.extras[id])}`); if (x.semitons) t.push(`tom ${x.semitons > 0 ? '+' : '−'}${Math.abs(x.semitons)}`); if (x.vel !== 1) t.push(`velocidade ${Math.round(x.vel * 100)}%`); if (m.id === ult?.id) { if (comClique()) t.push('com metrônomo'); if (comGuia()) t.push('com voz guia'); } const r = t.join(', '); return r ? r[0].toUpperCase() + r.slice(1) : 'Igual à gravação';
}
function nomeMix(x, m = ult) {
  const so = soEssas(x); if (so.length > 3) return `Mixagem ${(m.mixes?.length || 0) + 1}`; if (so.length) return `Só ${emLista(so.map(id => curto(id, m)))}`; const v = trilhas(m).map(id => [x.fora.includes(id) ? 0 : x.volumes[id] ?? 100, id]).sort((a, b) => b[0] - a[0]), mudas = v.filter(a => !a[0] && NOMES[a[1]]), com = v.filter(a => a[0] && !NOMES[a[1]]);
  if (v[0][0] > v[1][0]) return v[1][0] ? `${nomeDe(v[0][1], m)} em destaque` : `Só ${curto(v[0][1], m)}`; if (mudas.length === 1) return `Sem ${curto(mudas[0][1], m)}`; if (com.length === 1 && !mudas.length) return `Com ${curto(com[0][1], m)}`; return `Mixagem ${(m.mixes?.length || 0) + 1}`;
}
const guardaMixes = mixes => { anota({ ...busca(ult.id), mixes, salva: 0 }); ult = busca(ult.id); pintaLista(); contaMix(); };
function contaMix() {
  if (!ult || !botoes.voz) return; const x = mixAgora(), k = chaveMix(x), l = ult.mixes || [], atualMix = l.find(m => chaveMix(m) === k);
  const vazia = !x.isoladas.length && x.fora.length === trilhas().length; $('#mixDiz').textContent = montando ? montando.diz : separando ? ult.veio || chegando?.id === ult.id ? '' : 'Dá para baixar quando a separação terminar' : falhouMix;
  for (const b of ['#baixaMix', '#mandaMix']) $(b).hidden = !!ult.privada; // a música que veio de uma sala não sai daqui
  $('#baixaMix').lastChild.textContent = montando ? 'Cancelar' : 'Baixar'; $('#baixaMix').setAttribute('aria-label', montando ? 'Cancelar' : 'Baixar a mixagem'); $('#baixaMix').classList.toggle('para', !!montando); $('#baixaMix').title = resumoMix(x); $('#baixaMix').disabled = !montando && (separando || vazia); $('#mandaMix').disabled = !!montando || separando || vazia; $('#guardaMix').disabled = separando; $('#guardaMix').hidden = nomeando;
  const comNome = $('#mudaNome'); comNome.classList.toggle('falta', semNome(ult)); $('#maisMusica').classList.toggle('mexido', calado || alto < 100 || !!extras.geral);
  const c = $('#mixes'), minhas = Object.keys(ult.minhas || {}), crua = !x.isoladas.length && Object.keys(NOMES).every(id => ligadas[id] && x.volumes[id] === 100) && minhas.every(id => !ligadas[id]), pinta = JSON.stringify([ult.id, l.map(m => m.nome), atualMix?.nome, crua, separando]); if (c.dataset.pinta === pinta) return; $('#mix span').textContent = atualMix?.nome || (crua ? 'Original' : 'Alterada'); c.dataset.pinta = pinta; // não refaz os botões enquanto o volume corre
  const original = cria('button', 'Original', 'ficha'); original.title = 'Todas as trilhas no volume da gravação'; original.setAttribute('aria-pressed', crua && !atualMix); original.onclick = () => poeMix({ volumes: {}, fora: minhas, isoladas: [], semitons, vel }, true);
  c.replaceChildren(original, ...separando ? [] : l.map(m => { const b = cria('button', m.nome, 'ficha'); b.setAttribute('aria-pressed', m === atualMix); b.title = resumoMix(m); b.onclick = () => poeMix(m, true); return b; }));
  if (atualMix && !separando) { let certo = 0; const a = cria('button', 'Apagar', 'ficha some1'); a.setAttribute('aria-label', `Apagar a mixagem ${atualMix.nome}`); a.onclick = () => { if (!certo) { a.textContent = 'Apagar mesmo?'; certo = setTimeout(() => { certo = 0; a.textContent = 'Apagar'; }, 4000); return; } clearTimeout(certo); guardaMixes(l.filter(m => m !== atualMix)); }; c.append(a); }
}
const anotaVolumes = () => { const m = busca(ult.id); if (m && !mixAtiva) anota({ ...m, volumes: { ...niveis }, destaque }); };
const poeVolume = (id, v) => { niveis[id] = v; const c = botoes[id].vol; c.value = v; c.style.setProperty('--pos', `${v}%`); };
const contaDestaque = () => { for (const id in botoes) { const b = botoes[id].realca, meu = destaque?.id === id; b.setAttribute('aria-pressed', meu); b.setAttribute('aria-label', `Destacar: ${nomeDe(id)}`); b.title = meu ? 'Tirar o destaque e devolver os volumes' : 'Destacar: abaixa as outras pela metade'; } };
/* Destaque: uma trilha vai para a frente e as outras caem para a metade. Outro toque devolve os volumes de antes.
   destaque: { id, antes: volumes sem o destaque, muda: true se a trilha estava desligada } */
function destaca(id) {
  const antes = destaque?.antes || Object.fromEntries(trilhas().map(x => [x, niveis[x] ?? 100])); if (destaque?.muda) ligadas[destaque.id] = false;
  destaque = id && { id, antes, muda: !ligadas[id] }; if (id) ligadas[id] = true;
  for (const x of trilhas()) poeVolume(x, !id ? antes[x] ?? 100 : x === id ? 100 : Math.round((antes[x] ?? 100) / 2)); anotaVolumes(); isola([]);
}
function poeMix(m, meu) { // meu: a pessoa tocou em uma mixagem guardada, e na sala isso vale para todos
  destaque = null; if (!meu) mixN = '';
  for (const id of trilhas()) { poeVolume(id, m.volumes[id] ?? 100); ligadas[id] = !m.fora.includes(id); }
  anotaVolumes(); if (meu && naSala()) { if (m.semitons !== semitons || m.vel !== vel) sala.toque({ tom: m.semitons, vel: m.vel }); } else { if (m.semitons !== semitons) tom(m.semitons - semitons); velocidade(m.vel); } isola(trilhas().filter(id => soEssas(m).includes(id)));
}
/* O jeito em que a música ficou: tom, velocidade, trilhas desligadas, metrônomo, voz guia e limpeza. Fica com ela e volta ao abrir, aqui ou em outro aparelho */
const jeitoAgora = () => ({ semitons, vel, fora: Object.keys(ligadas).filter(id => ligadas[id] === false), clique, guia, limpeza }); let jeitoAberto = null;
function anotaJeito() { const m = ult && busca(ult.id); if (!m || separando || gravando || $('#ouve').hidden) return; const j = jeitoAgora(); if (naSala()) { j.semitons = m.jeito?.semitons || 0; j.vel = m.jeito?.vel || 1; if (mixAtiva) { const { fora = [], clique: c = j.clique, guia: g = j.guia } = m.jeito || jeitoAberto || {}; Object.assign(j, { fora, clique: c, guia: g }); } } // o tom e a velocidade da sala não mudam a música da pessoa
  if (iguais(j, m.jeito || jeitoAberto)) return; anota({ ...m, jeito: j }); ult = busca(ult.id); }
let esperaJeito = 0; $('#ouve').addEventListener('click', () => { clearTimeout(esperaJeito); esperaJeito = setTimeout(anotaJeito, 400); });
function fechaNome() { nomeando = false; $('#nomeMix').hidden = true; contaMix(); }
$('#guardaMix').onclick = () => { const x = mixAgora(), n = $('#nomeMix input'); nomeando = true; $('#nomeMix').hidden = false; n.value = (ult.mixes || []).find(m => chaveMix(m) === chaveMix(x))?.nome || nomeMix(x); contaMix(); n.focus(); n.select(); };
$('#nomeMix').onsubmit = e => { e.preventDefault(); const { extras: _, ...x } = mixAgora(), nome = $('#nomeMix input').value.trim() || nomeMix(x), l = [...ult.mixes || []], i = l.findIndex(m => m.nome.toLowerCase() === nome.toLowerCase()); if (i < 0) l.push({ nome, ...x }); else l[i] = { nome, ...x }; fechaNome(); guardaMixes(l); }; // o mesmo nome troca a que estava guardada
$('#nomeMix [type=button]').onclick = fechaNome;
async function montaAudio(pede, m) {
  const w = new Worker('mix.js', { type: 'module' }), diz = pede.wav ? `Preparando ${nomeDe(pede.so[0])}` : 'Montando o áudio'; falhouMix = ''; montando = { diz }; contaMix();
  const r = await new Promise(ok => { montando.larga = () => ok({}); w.onerror = e => ok({ erro: e.message || 'O ajudante não abriu' }); w.onmessage = ({ data: d }) => { if (d.feito === undefined) return ok(d); montando.diz = `${diz}: ${Math.round(d.feito * 100)}%`; contaMix(); }; w.postMessage({ musica: m.id, ids: Object.keys(NOMES), minhas: m.minhas, ini: Math.round((m.corte?.[0] || 0) * TAXA), total: Math.round(durou(m) * TAXA), pontas: !!m.corte, limpeza, semitons, vel, cliques: [], ...pede }); });
  w.terminate(); montando = null; return r;
}
const falhouAudio = r => { if (r.erro) { console.warn(r.erro); falhouMix = 'Não consegui montar o áudio. Tente de novo.'; } contaMix(); };
// Uma faixa só: sem limpeza e no tom original é o próprio arquivo guardado, na hora. Senão, sai como se ouve no app
async function baixaFaixa(e, id) {
  e.preventDefault(); const b = botoes[id].baixa, som = arqs[id], musica = ult.id, crua = NOMES[id] && !limpeza && !semitons && vel === 1; if (montando || !b.href) return;
  const pede = { faixas: { [id]: 1 }, so: [id], cru: true, wav: true, limpeza, semitons: id === 'bateria' ? 0 : semitons, vel }, tom = semitons;
  if (semNome(ult) && await pedeNome(musica, `Baixar ${curto(id)}`, `Trilha ${nomeDe(id)}`, false) === null) return; const m = busca(musica), nome = nomeDe(id, m);
  if (crua) { const [a, z] = (m.corte || [0, m.dura]).map(t => Math.round(t * TAXA)); return baixaArquivo(new Blob(m.corte ? [cabecalhoWav(z - a), som.slice(44 + a * 4, 44 + z * 4)] : [som], { type: 'audio/wav' }), `${nomeDoArquivo(m, `Trilha ${nome}`)}.wav`); }
  b.classList.add('anda');
  const partes = [`Trilha ${nome}`, pede.semitons ? `tom ${tom > 0 ? '+' : ''}${tom}` : '', pede.vel !== 1 ? `${Math.round(pede.vel * 100)}%` : ''].filter(Boolean), r = await montaAudio(pede, m); b.classList.remove('anda'); if (r.arquivo) baixaArquivo(r.arquivo, `${nomeDoArquivo(m, ...partes)}.wav`); falhouAudio(r);
}
// O nome vai no arquivo e também dentro dele, para aparecer em quem toca o áudio
const comNome = (som, m, fim) => new File([etiqueta(semNome(m) ? '' : m.nome, m.artista, fim), som], `${nomeDoArquivo(m, fim)}.mp3`, { type: 'audio/mpeg' });
const igual = (x, m) => resumoMix(x, m) === 'Igual à gravação';
// O som de uma música da lista: o da tela, se ela está aberta; senão, os volumes, o tom e a velocidade em que ficou
function mixDaLista(m) {
  if (ult?.id === m.id && !$('#ouve').hidden) return mixAgora(); const l = trilhas(m), j = m.jeito || {}, fora = l.filter(id => j.fora?.includes(id));
  return { volumes: Object.fromEntries(l.map(id => [id, m.volumes?.[id] ?? 100])), fora: fora.length < l.length ? fora : [], isoladas: [], semitons: j.semitons || 0, vel: j.vel || 1 };
}
// Confere o nome da mixagem: a que está na tela ou a de uma música da lista. Devolve null se a pessoa desistiu
async function nomeiaMix(titulo, botao, m = ult, mix = mixAgora()) {
  const { id } = m, chave = chaveMix(mix, m), fim = await pedeNome(id, titulo, finais.get(id + chave) ?? (busca(id).mixes || []).find(q => chaveMix(q, m) === chave)?.nome ?? (igual(mix, m) ? '' : nomeMix(mix, m)), true, botao);
  if (fim === null) return null; finais.set(id + chave, fim); delete mix.extras; return { id, mix, fim }; // o ganho é da música neste aparelho, não da mixagem
}
// Monta a mixagem como está na tela e baixa em MP3
$('#baixaMix').onclick = async () => {
  if (montando) return montando.larga();
  const x = mixAgora(), limpa = limpeza, cliques = comClique() ? ult.pulso.lista.filter(b => b[0] >= comeca() && b[0] < acaba()).map(([h, um]) => [h - comeca(), um]) : [], clica = forcaMetro(), jeito = { semitons: x.isoladas.join() === 'bateria' ? 0 : semitons, vel, lados: Object.fromEntries([...trilhas(), 'metro', 'guia'].map(id => [id, lado(id)])) };
  const r0 = comGuia() && falas && roteiroAgora(), tem = r0 ? r0.falas.filter(f => falas[f[1]]) : [], voz = r0 && { sons: Object.fromEntries(tem.map(([, k]) => [k, falas[k]])), forte: Object.fromEntries(tem.map(([, k]) => [k, falas[k].forte])), ganho: forcaGuia(), antes: r0.antes, falas: tem.map(([h, k]) => [h - comeca(), k]) };
  const faixas = {}; for (const id of trilhas()) if ((x.isoladas.length ? x.isoladas.includes(id) : ligadas[id]) && nivel(id)) faixas[id] = nivel(id) ** 2 * extra(id);
  const n = await nomeiaMix('Baixar mixagem', 'Baixar'); if (!n || montando) return;
  const r = await montaAudio({ faixas, so: x.isoladas, limpeza: limpa, ...jeito, cliques, clica, guia: voz }, busca(n.id)); if (r.arquivo) { const f = comNome(r.arquivo, busca(n.id), n.fim); baixaArquivo(f, f.name); } falhouAudio(r);
};
/* Enviar. Vai uma mensagem só, com o nome da música e o link, que abre no app as trilhas e a mixagem. O áudio não vai junto porque o
   WhatsApp do iPhone perde o texto ou o arquivo quando os dois saem no mesmo envio; quem recebe baixa pelo app.
   As trilhas ficam na internet por 7 dias, só para a entrega; no mesmo dia, outro link da música usa as que já subiram */
let envio = null; // { id, mix, fim, corta, feito, falhou, link, ate }
const diasPara = t => { const d = Math.max(1, Math.ceil((t - Date.now()) / DIA)); return d === 1 ? '1 dia' : `${d} dias`; }, diaMes = t => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
function pintaEnvio(diz = '') {
  const { link, falhou, feito, ate } = envio; $('#enviaTitulo').textContent = link ? 'Tudo pronto' : falhou ? 'Não deu para enviar' : 'Preparando o envio';
  const comGif = !!link && !!cardGif && !envio.recusou;
  $('#enviaDiz').textContent = diz || (comGif ? `Vão juntos o card animado, a mensagem e o link, que vale até ${diaMes(ate)}.` : link ? `No WhatsApp, espere este card aparecer em cima do texto e só então envie.${podeCopiar() ? ' Se ele não aparecer, volte aqui, copie o card e cole na conversa com Ctrl+V.' : ''} O link vale até ${diaMes(ate)}.` : falhou ? `${falhou}${ult?.id === envio.id && !$('#ouve').hidden ? ' Se quiser mandar só o áudio, use Baixar.' : ''}` : 'Preparando as trilhas');
  $('#enviaCard').hidden = !link; $('#enviaZap').hidden = !link || comGif; $('#enviaSobre').hidden = !!link;
  if (link) { $('#enviaZap').href = paraZap(convite(envio)); $('#enviaCard b').textContent = nomeDoArquivo(busca(envio.id), envio.fim); const img = $('#enviaCard img'), src = comGif ? cardGif.url : 'marca/capa-pistas.jpg'; if (img.getAttribute('src') !== src) img.src = src; }
  $('#enviaVai').hidden = link ? !podeCopiar() && (!navigator.share || noPc()) : !falhou; $('#enviaVai').classList.toggle('claro', !!link && !comGif); $('#enviaVai').textContent = comGif ? 'Enviar' : link && podeCopiar() ? 'Copiar o card' : link ? 'Enviar por outro app' : 'Tentar de novo'; $('#enviaSai').textContent = link || falhou ? 'Fechar' : 'Cancelar';
  $('#enviaAnda').hidden = !!link || !!falhou; if (feito == null) $('#enviaAnda').removeAttribute('value'); else $('#enviaAnda').value = feito;
}
/* As trilhas são preparadas em silêncio, com poucos ajudantes, assim que a música abre. No toque em Enviar, se ainda faltar, entram todos e a letra espera.
   Nada sai do aparelho antes de a pessoa confirmar. preparo: o que prepara() devolve, mais o id da música */
let espreita = 0;
const seguraLetra = sim => { const p = escrevendo?.pausa; if (p) { Atomics.store(p, 0, +sim); Atomics.notify(p, 0); } };
function adianta() {
  clearTimeout(espreita); if (!ult || separando || ult.veio) return; const { id } = ult;
  espreita = setTimeout(() => { if (ult?.id === id && busca(id) && !separando && !rodando && !envio) preparaTrilhas(id, true); }, 3000);
}
function preparaTrilhas(id, quieto = false, sempre = false) { // sempre: mesmo que elas já tenham subido por um link
  const m = busca(id), com = p => { if (!quieto) { p.usa(TODOS); seguraLetra(true); p.pronto.catch(() => {}).then(() => seguraLetra(false)); } return p; }; if (preparo?.serve(m)) return com(preparo); preparo?.larga(); if (!sempre && jaSubiu(m.nuvem)) return null;
  const eu = preparo = Object.assign(prepara(m, quieto ? Math.max(1, Math.min(2, TODOS - 1)) : TODOS, () => garante(id)), { id }), { larga } = eu, sai = () => { if (preparo === eu) preparo = null; }; eu.larga = () => { larga(); sai(); };
  eu.pronto.then(() => eu.guardou).then(certo => certo && sai(), sai); return com(eu); // guardado no aparelho, não precisa ficar na memória
}
// Desistiu de enviar: o que falta continua sem pressa, e o próximo Enviar já encontra pronto
const semPressa = () => { preparo?.usa(1); seguraLetra(false); };
async function preparaLink(e) {
  const { id, mix, fim } = e; e.falhou = ''; const gif = pegaGif().catch(x => console.warn(x)); // vem junto com as trilhas, para o botão já nascer certo
  try {
    Object.assign(e, await fazLink({ mix, fim, signal: e.corta.signal, musica: () => busca(id), trilhas: () => preparaTrilhas(id), antes: () => descobre(id),
      subiu: nuvem => { if (busca(id)) anota({ ...busca(id), nuvem }); if (ult?.id === id) ult = busca(id) || ult; }, passo: (diz, feito) => { const vem = feito === 0 && onde(id).longe; e.feito = vem ? null : feito; if (envio === e) pintaEnvio(vem ? 'Baixando a música do seu Google Drive' : diz); } }));
  } catch (x) { if (x.name === 'AbortError') return; console.warn(x); e.falhou = x instanceof SemLink || x instanceof Aviso ? x.message : onde(id).longe ? semSom(x).message : 'Não consegui preparar as trilhas.'; }
  if (e.link) await Promise.all([aquece(e.link), Promise.race([gif, new Promise(ok => setTimeout(ok, 6000))])]); if (envio === e) pintaEnvio();
}
// A mensagem que a pessoa recebe. O símbolo acompanha o instrumento que está na frente; o asterisco é o negrito do WhatsApp
const SIMBOLO = { voz: '🎤', bateria: '🥁', baixo: '🎸', guitarra: '🎸', piano: '🎹' };
function convite({ id, mix, fim, link, ate }) {
  const m = busca(id), [a, b] = Object.keys(NOMES).map(x => [mix.fora.includes(x) ? 0 : mix.volumes[x], x]).sort((x, y) => y[0] - x[0]), so = soEssas(mix), frente = so.length ? so.length < 2 && so[0] : (a[0] > b[0] ? a[1] : ''), nome = m.nome.replaceAll('*', '').trim();
  const som = [semNome(m) || !nome ? '' : `*${nome}*`, m.artista].filter(Boolean).join(' - ') + (fim ? ` (${fim})` : '');
  return `${SIMBOLO[frente] || '🎵'} Curta esse som que eu preparei para você no app Ensaio RBK!\n\n${som.trim() ? `🎶 ${som.trim()}\n\n` : ''}🎧 Toque para ouvir cada instrumento separado:\n${link}\n\n⏳ Disponível até ${diaMes(ate)}. Salve no seu celular!`;
}
/* No celular, o envio leva sempre o card em GIF, mudo e em repetição, com a mensagem de legenda. O arquivo precisa estar pronto antes do toque, senão o navegador recusa.
   No computador, o WhatsApp do Windows parte o envio em duas mensagens e mostra o GIF parado; por isso, ali e onde não dá para mandar arquivo, vai só o link. Aí quem monta o card é o WhatsApp de quem envia, enquanto a mensagem está aberta para escrever; pela janela de compartilhar
   do iPhone o texto sai sem passar por ali e chega sem card, e por isso o WhatsApp tem o seu próprio botão, que abre a conversa com a mensagem já escrita */
let cardGif = null;
async function pegaGif() {
  if (cardGif || !navigator.canShare || noPc()) return; const { GIF } = await import('./cardgif.js'), f = new File([Uint8Array.from(atob(GIF), c => c.charCodeAt(0))], 'Ensaio RBK.gif', { type: 'image/gif' }); if (!cardGif && navigator.canShare({ files: [f], text: 'x' })) cardGif = Object.assign(f, { url: URL.createObjectURL(f) });
}
function manda() {
  const e = envio, comGif = !!cardGif && !e.recusou;
  navigator.share({ ...comGif && { files: [cardGif] }, text: convite(e) }).then(() => { if (envio === e) $('#envia').close(); }, x => { if (x.name === 'AbortError') return; console.warn(x); if (envio !== e) return; if (comGif) e.recusou = true; pintaEnvio(comGif ? 'Este aparelho não deixou mandar o card animado. Envie só com o link.' : 'Não consegui abrir o envio. Toque de novo.'); });
}
/* No computador, a saída para quando o WhatsApp não monta o card: a imagem vai para a área de transferência. O navegador só copia imagem parada, em PNG */
const podeCopiar = () => noPc() && !!navigator.clipboard?.write && !!globalThis.ClipboardItem;
const cardPng = async () => { const i = new Image(); i.src = 'marca/capa-pistas.jpg'; await i.decode(); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0); return new Promise((ok, nao) => c.toBlob(b => b ? ok(b) : nao(new Error('sem imagem')), 'image/png')); };
function copiaCard() {
  const e = envio, diz = t => { if (envio === e) pintaEnvio(t); };
  navigator.clipboard.write([new ClipboardItem({ 'image/png': cardPng() })]).then(() => diz('Card copiado. Na conversa do WhatsApp, cole com Ctrl+V e envie.'), x => { console.warn(x); diz('Não consegui copiar o card. Toque de novo.'); });
}
$('#enviaVai').onclick = () => !envio.link ? preparaLink(envio) : podeCopiar() ? copiaCard() : manda();
$('#enviaSai').onclick = () => $('#envia').close(); $('#envia').onclose = () => { envio?.corta.abort(); envio = null; semPressa(); };
async function enviaMusica(m, mix) {
  const n = await nomeiaMix('Enviar a música', 'Enviar', m, mix); if (!n || envio || !busca(n.id)) return semPressa();
  envio = { ...n, corta: new AbortController() }; $('#enviaNome').textContent = nomeDoArquivo(busca(n.id), n.fim); pintaEnvio(); $('#envia').showModal(); preparaLink(envio);
}
$('#mandaMix').onclick = () => { preparaTrilhas(ult.id); enviaMusica(ult, mixAgora()); };

/* O aviso de quem recebeu: até quando a música fica e o botão para ficar com ela. Sem salvar, ela sai do aparelho quando o link vence */
const APARELHO = matchMedia('(pointer:coarse)').matches ? 'celular' : 'computador'; let salvouAgora = null;
function pintaPrazo() {
  const m = ult?.veio && (busca(ult.id) || ult), q = $('#prazo'), [p, b] = q.children, feito = m && salvouAgora === m.id; q.hidden = !m || m.ficou && !feito; if (q.hidden) return;
  b.hidden = feito; b.disabled = separando; b.textContent = separando ? `Carregando${naFila(m?.id)?.feito ? `: ${Math.round(naFila(m.id).feito * 100)}%` : ''}` : `Salvar no ${APARELHO}`;
  p.textContent = feito ? 'Salva. Ela fica em Suas músicas, mesmo depois que o link vencer.' : m.ate > Date.now() ? `${m.demo ? 'Música de demonstração: fica' : 'Esta música fica só'} por mais ${diasPara(m.ate)}. Salve para não perder.` : 'O link desta música venceu. Salve para não perder.';
}
$('#prazo button').onclick = () => { navigator.storage.persist?.().catch(() => {}); anota({ ...busca(ult.id), ficou: true }); ult = busca(ult.id); salvouAgora = ult.id; pintaPrazo(); pintaLista(); };
// A demonstração que o ADM trocou ou tirou também sai, se a pessoa não salvou
const venceu = async () => { const d = le('demo', null); for (const m of musicas()) if (m.veio && !m.ficou && (m.ate < Date.now() || (m.demo && d !== null && m.veio !== d.codigo))) await apaga(m.id); };

/* Receber. O link abre a música que já está no aparelho ou vai buscar as trilhas, já separadas. Elas chegam em pedaços e o primeiro já toca */
let codigoUsado = false; const semCodigo = () => { codigoUsado = true; history.replaceState(history.state, '', location.pathname); }; addEventListener('popstate', () => { if (codigoUsado && location.search) semCodigo(); });
const mixDoLink = (m, dados) => { const ids = trilhas(dados); const n = (v, a, b, padrao) => Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : padrao; return { volumes: Object.fromEntries(ids.map(id => [id, n(m?.volumes?.[id], 0, 100, 100)])), fora: ids.filter(id => Array.isArray(m?.fora) && m.fora.includes(id)), isoladas: ids.filter(id => [m?.isolada, ...Array.isArray(m?.isoladas) ? m.isoladas : []].includes(id)), semitons: Math.round(n(m?.semitons, -12, 12, 0)), vel: n(m?.vel, .5, 1.5, 1) }; };
async function chegaDoLink(item) {
  mudou(item, { estado: 'anda', fase: 'Carregando as trilhas', feito: null, resta: '' }); const { codigo, zip, dados, mix, nuvem, chave } = item.link, ids = trilhas(dados), extra = { veio: codigo, ...chave ? { privada: !item.link.livre } : { nuvem }, ate: item.link.ate || nuvem.quando + PRAZO, ...item.link.ate && { demo: true } }; let total = 0, primeiro = true;
  try {
    await desembrulha({ musica: item.id, fonte: chave ? await trancada(zip, chave) : zip, ids, parou: () => item.cancelado, async comeca(n) {
      total = n; if (!(total > 0 && total <= MAXIMO * TAXA * 1.01)) throw new Error('download estragado');
      confia(dados, total); const precisa = total * 4 * ids.length * 1.02, tem = await livre(); if (tem < precisa) throw new Aviso(`Falta espaço neste aparelho: esta música ocupa ${giga(precisa)} e há ${giga(Math.max(0, tem))} para o app.`);
    }, async pedaco(ate, veio) {
      mudou(item, { feito: veio, ouve: { ...dados, ...extra, id: item.id, nome: item.nome, dura: total / TAXA, pronta: true }, pronto: ate });
      if (primeiro && item.abre && !$('#escolhe').hidden) abrindo = ouvir(item.ouve, item.pronto).then(() => poeMix(mix)).catch(e => { separando = false; console.warn(e); });
      else if (separando && ult.id === item.id) { await abrindo; chegou(item.pronto); } primeiro = false;
    } });
    if (item.cancelado) throw new Cancelou();
    await abrindo; anota({ ...item.ouve, nome: item.nome, artista: item.artista, nomeou: item.nomeou, quando: Date.now(), ...(ult?.id === item.id && !mixAtiva && { volumes: { ...niveis }, destaque }) }); semCodigo();
  } catch (e) {
    await abrindo; if (separando && ult.id === item.id) { pausa(); espera = separando = false; vaiParaLista(); }
    if ([Cancelou, Aviso, SemLink].some(c => e instanceof c)) throw e; console.warn(e); throw new Aviso(/quota/i.test(e.message) ? 'Falta espaço livre neste aparelho. Apague alguma música da lista e tente de novo.' : 'A internet falhou no meio do caminho. Toque no link de novo.');
  }
}
// Um arquivo da sala, já destrancando enquanto baixa
async function trancada(url, chave) { const r = await fetch(url); if ([403, 404].includes(r.status)) throw new SemLink('Esta música não está mais na sala. Peça para colocar de novo.'); if (!r.ok) throw new Error(`download ${r.status}`); return { corrente: destranca(r.body, chave), tamanho: +r.headers.get('content-length') || 0 }; }
// sala: { onde está, chave } de uma música da sala, que não tem link
async function recebe(codigo, daSala) {
  alerta(daSala ? 'Abrindo a música da sala' : 'Abrindo a música do link'); let j; try { j = daSala ? { ...daSala, ...await new Response((await trancada(daSala.dados, daSala.chave)).corrente).json() } : await leLink(codigo); } catch (e) { console.warn(e); return alerta(e.message); }
  const dados = confia(paraFora(j.dados), Math.round(j.dados.dura * TAXA) || 1), mix = mixDoLink(j.mix, dados), tem = musicas().find(m => m.veio === codigo || m.nuvem?.id === j.id); alerta('');
  if (tem) try { await ouvir(tem); poeMix(mix); return semCodigo(); } catch (e) { console.warn(e); await apaga(tem.id); }
  if (j.fim && !igual(mix, dados) && !(dados.mixes || []).some(m => m.nome === j.fim)) dados.mixes = [...dados.mixes || [], { nome: j.fim, ...mix }];
  fila.unshift({ id: crypto.randomUUID(), nome: String(dados.nome || 'Música'), artista: String(dados.artista || ''), nomeou: dados.nomeou, estado: 'espera', abre: true, link: { codigo, zip: j.zip, dados, mix, nuvem: { id: j.id, quando: j.subiu }, ate: j.ate, chave: j.chave, livre: j.livre } }); pintaLista(); andaFila();
}

/* Repetir um trecho: um toque marca o começo, outro marca o fim e já repete, o terceiro desliga */
let laco = null;
function contaLaco() { const b = $('#laco'); b.children[1].textContent = !laco ? 'Repetir' : laco.length < 2 ? 'Fim' : 'Parar'; b.title = laco ? '' : 'Repetir um trecho: toque no começo e depois no fim'; b.setAttribute('aria-pressed', !!laco); $('#lacoDiz').hidden = !laco; tela.poeLaco(laco); $('#lacoDiz').textContent = !laco ? '' : laco.length < 2 ? `Começa em ${noRelogio(laco[0])}. Toque em Fim para repetir.` : `Repetindo de ${noRelogio(laco[0])} a ${noRelogio(laco[1])}`; }
$('#laco').onclick = () => { const t = agora(); if (!laco) laco = [t]; else if (laco.length === 2) laco = null; else if (t - laco[0] > 1) laco.push(t); else laco = [t]; if (naSala()) { if (laco?.length === 2) { const [a, b] = laco.map(v => v - deSala()); laco = null; contaLaco(); return sala.toque({ laco: [a, b] }); } if (!laco) { laco = lacoDaSala; contaLaco(); return sala.toque({ laco: null }); } } contaLaco(); if (laco?.length === 2 && tocando) vaiPara(laco[0]); };

/* Letra com cifra. A IA ouve a voz separada, a internet confere as palavras e os acordes entram em cima delas */
let escrevendo = null, corrigindo = false, aviso = '', linhaAgora = -1, mexeu = 0; // escrevendo: { id, nome, diz, etapa, feito, larga }
let aba = 'trilhas';
const poeLetra = (id, x) => { const m = busca(id); if (!m) return; anota({ ...m, ...x, salva: 0 }); if (ult?.id === id) { ult = busca(id); pintaLetra(); } };
function ouveVoz(id, modelo) {
  const m = busca(id); return new Promise((ok, nao) => {
    const w = new Worker('transcreve.js', { type: 'module' }); escrevendo.larga = () => { w.terminate(); nao(new Cancelou()); }; w.onerror = e => { w.terminate(); nao(new Error(e.message || 'O ajudante não abriu')); };
    w.onmessage = ({ data: d }) => { if (d.fase) { if (escrevendo) { escrevendo.etapa = d.fase === 'baixa' ? 0 : 1; escrevendo.feito = d.feito; escrevendo.diz = d.fase === 'baixa' ? `Baixando a inteligência da letra: ${Math.round(d.feito * 100)}%. Só na primeira vez.` : `Ouvindo a voz: ${Math.round(d.feito * 100)}%`; } return contaLetra(); } w.terminate(); d.erro ? nao(new Error(d.erro)) : ok(d.palavras); };
    if (self.crossOriginIsolated) escrevendo.pausa = new Int32Array(new SharedArrayBuffer(4)); w.postMessage({ musica: id, total: Math.round(m.dura * TAXA), modelo, pausa: escrevendo.pausa });
  });
}
async function confere(id, ouvidas, nome) { // sem internet ou sem versão parecida, fica o que o app ouviu
  const f = busca(id)?.folha, dela = f && escolheLetra(ouvidas, [{ texto: soLetra(f.cifra || f.letra), titulo: f.titulo, artista: f.artista || '', dura: 0 }]); if (dela) return { ...dela, fonte: 'portal', ouvidas }; // a letra que a igreja canta vale mais que a da internet
  let r = null, semRede = false; try { r = await naInternet(nome, ouvidas); } catch (e) { console.warn(e); semRede = true; }
  return r ? { ...r, fonte: 'internet', ouvidas } : { linhas: soOuvida(ouvidas), fonte: 'ouvida', semRede, ouvidas };
}
async function fazLetra(id, { modelo = 'leve', nome, denovo } = {}) {
  if (escrevendo) return false; const m = busca(id); if (!m) return false; escrevendo = { id, nome: m.nome, diz: 'Abrindo a voz', etapa: denovo ? 2 : 0, feito: null, cuidado: modelo === 'cuidado' }; aviso = ''; if (ult?.id === id) pintaLetra(); pintaLista(); let deu = false;
  try {
    const palavras = denovo ? m.letra.ouvidas : await comFaixas(id, () => ouveVoz(id, modelo));
    if (!palavras.length) { poeLetra(id, { semVoz: true }); return true; }
    Object.assign(escrevendo, { diz: 'Conferindo a letra na internet', etapa: 2, feito: null, larga: null }); contaLetra(); const letra = await confere(id, palavras, nome || (semNome(m) ? '' : doisNomes(m))); if (modelo === 'cuidado' || (denovo && m.letra.cuidado)) letra.cuidado = true; poeLetra(id, { letra, semVoz: false }); deu = true; temposDaFolha(id, true); registra('letra', doisNomes(m));
    if (letra.fonte === 'internet' && letra.artista) { const agoraM = busca(id); if (semNome(agoraM)) renomeia(id, { nome: leNome(letra.titulo).nome, artista: letra.artista, nomeou: 'letra' }); else if (!agoraM.artista) renomeia(id, { artista: letra.artista }); } // a letra confirmada também diz que música é
    return true;
  } catch (e) { if (!(e instanceof Cancelou)) { console.warn(e); aviso = /fetch|network|load|50\d|429/i.test(e.message) ? 'O download falhou. Confira a internet e tente de novo.' : /memory|alloc/i.test(e.message) ? 'Faltou memória neste aparelho. Gere a letra pelo computador.' : 'Não consegui gerar a letra. Tente de novo.'; } return false; } finally { escrevendo = null; pintaLista(); if (ult) pintaLetra(); if (deu && !(aba === 'letra' && ult?.id === id && !$('#ouve').hidden)) avisa(ult?.id === id ? 'A letra ficou pronta' : `A letra de "${busca(id)?.nome}" ficou pronta`, 'Ver a letra', async () => { const m = busca(id); if (!m) return; try { if (ult?.id !== id || $('#ouve').hidden) await ouvir(m); poeAba('letra'); } catch (e) { console.warn(e); } }, 15000); }
}
// A letra é gerada, mostra quanto falta e aparece pronta no mesmo lugar: a aba Letra e cifra
function poeAba(a) { aba = a; if (a === 'letra') revisao.fecha(); if (a === 'trilhas' && corrigindo) { folhaViva.sai(); corrigindo = false; } pintaLetra(); naHora = -1; if (ult) segueCifra(agora()); if (a === 'letra') scrollTo(0, 0); } // a fileira de acordes não rola enquanto está escondida
$('#abaTrilhas').onclick = () => poeAba('trilhas'); $('#abaLetra').onclick = () => poeAba('letra');
const ETAPAS = ['Baixar a inteligência da letra', 'Ouvir a voz separada', 'Conferir a letra na internet'];
function contaLetra() {
  const e = escrevendo, meu = e && e.id === ult?.id, pct = e?.feito == null ? '' : `${Math.round(e.feito * 100)}%`, linha = e && $('#musicas').querySelector(`[data-id="${e.id}"] .gera`); if (linha) linha.textContent = e.diz;
  $('#selo').textContent = meu ? pct || '...' : ''; $('#selo').style.setProperty('--g', pct || '0%');
  if (meu) [...$('#letra').querySelectorAll('.etapas>div')].forEach((d, i) => { // muda só o que andou, para o Cancelar continuar no lugar
    const [n, , q, barra] = d.children, foi = i < e.etapa, vai = i === e.etapa; d.className = foi ? 'foi' : vai ? 'vai' : ''; n.textContent = foi ? '✓' : i + 1; q.textContent = foi ? 'Pronto' : vai ? pct : ''; if (vai && pct) barra.value = e.feito; else barra.removeAttribute('value');
  });
}
$('#corrige').onclick = () => abreEdicao();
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
    if (temAcorde() && !separando) c.append(botaoEditar('bt claro'));
    c.append(botao, cria('p', separando ? 'Dá para gerar quando a separação terminar.' : e ? `Gerando agora a de "${e.nome}". Depois dela, dá para gerar esta.` : 'Na primeira vez, baixa 250 MB. Use o Wi-Fi.', 'nota'));
  }
  s.replaceChildren(c); contaLetra();
}
$('#todasLetras').onclick = async () => { for (const m of musicas().filter(m => !m.letra && !m.semVoz)) if (!await fazLetra(m.id)) break; };
const comoFoi = l => l.fonte === 'sua' ? 'Letra corrigida por você.' : l.fonte === 'portal' ? 'Letra do Ágape Music, no tempo que o app ouviu nesta gravação.' : l.fonte === 'internet' ? l.votos > 1 ? `Letra confirmada: ${l.votos} versões na internet iguais e parecidas com o que o app ouviu.` : `Só uma versão na internet se parece com a gravação${l.artista ? `, de ${l.artista}` : ''}. Confira de ouvido.` : l.semRede ? 'Não consegui consultar a internet. Esta é a letra que o app ouviu e pode ter erros.' : 'Não achei esta letra na internet. Esta é a que o app ouviu e pode ter erros.';
/* A cifra que veio do portal com a música da sala. Ela aparece mesmo sem gerar a letra, no tom do som, e anda no tempo da música */
const FOLHA = 1, vendoFolha = () => !!(ult?.folha && (ult.folha.cifra || ult.folha.letra)) && !corrigindo && escrevendo?.id !== ult.id && (!ult.letra || le('folhaPortal', true)); let rotaFolha = null; const buscandoTempos = new Map();
// Os segundos de cada linha: da letra que o app ouviu ou do LRCLIB. Uma vez por música, e de novo quando a letra fica pronta
async function temposDaFolha(id, denovo) {
  const m = busca(id); if (!m?.folha || !(m.folha.cifra || m.folha.letra) || (m.folha.tempos && m.folha.v === FOLHA && !denovo)) return; if (buscandoTempos.has(id) && !denovo) return buscandoTempos.get(id);
  const vai = (async () => {
    const ouvida = m.letra?.ouvidas ? m.letra.linhas : null; let tempos = ouvida ? temposDaFicha(m.folha, { ouvida, dura: m.dura }) : []; if (!tempos.length) try { tempos = temposDaFicha(m.folha, { ouvida, dura: m.dura, achados: await gravacoes({ titulo: m.folha.titulo, artista: m.folha.artista }) }); } catch (e) { console.warn(e); return; } // sem internet: tenta na próxima vez
    const n = busca(id); if (!n?.folha) return; anotaSozinho({ ...n, folha: { ...n.folha, tempos, v: FOLHA } }); if (ult?.id === id) { ult = { ...ult, folha: busca(id).folha }; if (aba === 'letra' && vendoFolha()) pintaLetra(); }
  })().finally(() => buscandoTempos.delete(id)); buscandoTempos.set(id, vai); return vai;
}
function pintaFolha(s) {
  const f = ult.folha, caixa = cria('div', '', 'linhas'), escrito = tomDaCifra(f.cifra || ''), doSom = escrito ? meiosAteOSom(f.cifra, ult.acordes, ult.dura) : 0, linhas = linhasDaFicha(f, doSom + semitons), rota = rotaDaFicha(linhas, ult.dura, f.tempos); caixa.id = 'linhas'; caixa.dataset.folha = '1'; rolagem(caixa); rotaFolha = rota;
  // O tom em que a igreja canta, a um toque de distância
  const quer = numeroDaNota(notaDoTom(f.tom)), falta = escrito && quer >= 0 && ult.acordes ? ((quer - numeroDaNota(notaDoTom(andaTom(escrito, doSom + semitons))) + (/m(?!aj)/.test(escrito) && !/^[A-G][#b]?m/.test(f.tom) ? -3 : 0)) % 12 + 18) % 12 - 6 : 0, barra = cria('div', '', 'fBarra');
  if (falta && Math.abs(semitons + falta) <= 12) barra.append(botao(`Tocar no tom do repertório: ${f.tom}`, 'pil', () => mudaTom(falta))); if (ult.letra) barra.append(botao('Ver a letra do app', 'pil', () => { guarda('folhaPortal', false); pintaLetra(); })); const sobre = sala?.sobreCifra(f.id); if (sobre) barra.append(botao(sobre, 'pil fAssina', () => sala.abreFicha(f.id))); if (barra.firstChild) caixa.append(barra);
  linhas.forEach((l, i) => { const d = desenhaLinha(l, cria); if (rota.certa && !['parte', 'vazio'].includes(l.k)) d.onclick = () => vaiPara(Math.max(0, quandoNaFolha(rota, i) - .3)); caixa.append(d); });
  caixa.append(cria('p', `${f.cifra ? 'Cifra' : 'Letra'} do Ágape Music. ${rota.certa ? 'Toque em uma frase para ir até ela.' : f.tempos ? 'Não achei o tempo de cada frase, e ela anda dividida por igual pela música.' : 'Procurando o tempo de cada frase.'}`, 'nota')); if (!ult.letra && !separando) { const b = botao('Gerar a letra no tempo certo', 'pil', () => fazLetra(ult.id)); b.disabled = !!escrevendo; caixa.append(b); }
  s.replaceChildren(caixa); linhaAgora = -1; segueFolha(caixa, agora()); if (!f.tempos || f.v !== FOLHA) temposDaFolha(ult.id);
}
function segueFolha(c, t) {
  if (!rotaFolha?.pontos) return; const V = c.querySelectorAll('.verso'), n = Math.floor(ondeNaFolha(rotaFolha, t) + .001); let k = Math.min(V.length - 1, n); while (k >= 0 && /vazio|fParte/.test(V[k].className)) k--; if (k === linhaAgora) return;
  V[linhaAgora]?.classList.remove('on'); if (rotaFolha.certa) V[k]?.classList.add('on'); linhaAgora = k; if (Date.now() - mexeu > 4000) c.scrollTo({ top: k < 1 ? 0 : V[k].offsetTop - c.clientHeight * .28, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}
function pintaLetra() {
  if (!ult) return; const L = ult.letra, s = $('#letra'), pronta = !!L && (!separando || !!ult.veio) && escrevendo?.id !== ult.id, ve = aba === 'letra', folha = vendoFolha(); linhaAgora = -1; if (!podeEditar() && corrigindo) { corrigindo = false; folhaViva.sai(); } contaLetra(); $('#ouve').classList.toggle('editando', ve && corrigindo);
  $('#ouve').classList.toggle('vendo', ve); $('#ouve').classList.toggle('lendo', ve && (pronta || folha)); $('#abaTrilhas').setAttribute('aria-pressed', !ve); $('#abaLetra').setAttribute('aria-pressed', ve);
  $('#corrige').hidden = !ve || !podeEditar() || corrigindo || folha; $('#editaCifra').hidden = !podeEditar(); $('#editaCifra').textContent = L ? 'Editar a letra e a cifra' : 'Editar a cifra'; tela.painel();
  if (!ve) return s.replaceChildren(); if (corrigindo) return folhaViva.pinta(s); if (folha) return pintaFolha(s); if (!pronta) return pintaEspera(s);
  const caixa = cria('div', '', 'linhas'), ac = ult.acordes || []; caixa.id = 'linhas'; rolagem(caixa);
  const acorde = i => { const b = cria('button', nomeAcorde(ac[i]), 'ac'); b.setAttribute('aria-label', `Trocar o acorde ${b.textContent}`); b.onclick = e => { e.stopPropagation(); mexeu = Date.now(); abreEdicao(i); }; return b; };
  if (ult.folha?.cifra || ult.folha?.letra) { const b = cria('div', '', 'fBarra'); b.append(botao('Ver a cifra do Ágape Music', 'pil', () => { guarda('folhaPortal', true); pintaLetra(); })); caixa.append(b); }
  const versos = comCifra(L.linhas, ac); for (const [i, l] of versos.entries()) {
    if (l.t >= acaba() || (versos[i + 1]?.t ?? ult.dura) <= comeca()) continue; // ficou fora do corte
    const d = cria('div', '', 'verso'); d.dataset.t = l.t; d.onclick = () => vaiPara(Math.max(0, l.t - .3));
    if (l.palavras) for (const w of l.palavras) { const p = cria('span', '', 'pal'), c = cria('span', '', 'acs'); c.append(...w.ac.map(acorde)); p.append(c, cria('span', w.p)); d.append(p, ' '); } else { d.classList.add('so'); d.append(...l.ac.map(acorde)); }
    caixa.append(d);
  }
  caixa.append(cria('p', `${comoFoi(L)} Toque em uma frase para ir até ela, ou em um acorde para trocar. O lápis edita a letra e a cifra juntas.`, 'nota')); s.replaceChildren(caixa); segueLetra(agora());
}
function segueLetra(t) {
  const c = $('#linhas'); if (!c) return; if (c.dataset.folha) return segueFolha(c, t); const V = c.querySelectorAll('.verso'); let k = -1; while (k + 1 < V.length && +V[k + 1].dataset.t <= t + .15) k++;
  if (k === linhaAgora) return; V[linhaAgora]?.classList.remove('on'); V[k]?.classList.add('on'); linhaAgora = k;
  if (Date.now() - mexeu > 4000 && !folhaViva.ocupado()) c.scrollTo({ top: k < 0 ? 0 : V[k].offsetTop - (V[k - 1]?.offsetHeight || 0) - (V[k - 2]?.offsetHeight || 0) - 2, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}
/* A edição na própria folha fica em editaletra.js */
const rolagem = caixa => { for (const e of ['wheel', 'touchmove']) caixa.addEventListener(e, () => { mexeu = Date.now(); }, { passive: true }); };
const temAcorde = () => !!ult?.acordes?.some(a => a[1] >= 0), podeEditar = () => (!!ult.letra || temAcorde()) && (!separando || !!ult.veio) && escrevendo?.id !== ult.id; // sem letra, dá para editar só a cifra
const botaoEditar = classe => botao('Editar a cifra', classe, () => { poeAba('letra'); abreEdicao(); });
const folhaViva = editaLetra({ cria, botao, app: {
  agora: () => agora(), tocando: () => tocando, tocar: () => $('#toca').click(), tocaDe: t => { vaiPara(t); if (!tocando && !espera) $('#toca').click(); }, volta5: () => pula(-5), desenho5: $('#volta5').innerHTML, vaiPara: t => vaiPara(t), segura: () => { mexeu = Date.now(); }, rolagem, avisa, fecha: () => fechaEdicao(), tudo: pintaTudo, dizTudo: 'Letra inteira e busca na internet', pinta: () => pintaLetra(),
  nota: () => !ult.letra ? 'Toque em um acorde para trocar, ou segure e arraste. Para ter a letra junto, toque em Pronto e gere a letra com cifra.' : 'Toque na frase para ouvir. Toque de novo para mudar a letra. Segure o acorde para arrastar.',
  remarca: () => { linhaAgora = -1; for (const e of document.querySelectorAll('#linhas .on')) e.classList.remove('on'); segueLetra(agora()); } } });
const minhaFolha = () => folhaDaMusica({ musica: () => ult, nomeAcorde, nota, semTom: n => (n - semitons + 24) % 12, comeca, acaba, guarda(campos) { const m = busca(ult.id); if (!m) return; anota({ ...m, ...campos, salva: 0 }); ult = busca(ult.id); } });
function abreEdicao(acorde) { fechaAviso(); corrigindo = true; folhaViva.abre(minhaFolha(), { id: acorde }); pintaLetra(); }
function fechaEdicao() { folhaViva.sai(); corrigindo = false; if (ult.acordes) desenhaCifra(); else pintaLetra(); }
$('#editaCifra').onclick = () => { poeAba('letra'); abreEdicao(); };
// A letra inteira em um texto só, para colar de outro lugar, e as outras formas de achar a letra
function pintaTudo(s, pronto) {
  const id = ult.id, L = ult.letra, t = cria('textarea'), nome = cria('input'), acha = cria('button', 'Buscar'), bem = cria('button', 'Ouvir com mais cuidado', 'pil'), ok = cria('button', 'Salvar a letra', 'bt'), r1 = cria('label', 'A letra inteira, uma frase por linha'), r2 = cria('label', 'Buscar de novo na internet, pelo nome'), linha = cria('div', '', 'busca'), antes = L.linhas.map(emTexto).join('\n');
  t.value = antes; nome.value = L.titulo || (semNome(ult) ? '' : doisNomes(ult)); r1.append(t); r2.append(nome); linha.append(r2, acha);
  ok.onclick = () => { const M = minhaFolha(), linhas = t.value.trim() === antes ? null : corrige(t.value, L.linhas, 0, ult.dura); pronto(linhas && (() => linhas.length ? M.todas(linhas) : M.apaga())); };
  acha.onclick = () => { fechaEdicao(); fazLetra(id, { denovo: true, nome: nome.value }); }; bem.onclick = () => { fechaEdicao(); fazLetra(id, { modelo: 'cuidado', nome: nome.value }); };
  s.append(r1, ok, ...(L.ouvidas ? [linha] : []), ...(L.cuidado ? [] : [bem, cria('p', 'Usa uma inteligência maior, que erra menos e demora mais. Baixa 760 MB na primeira vez; use o computador.', 'nota')]));
}
const vaiPara = v => naSala() ? void sala.toque({ pos: Math.max(0, Math.min(acaba() - .1, Math.max(comeca(), v)) - deSala()) }) : poeEm(v); // na sala, o ponto muda para todos
function poeEm(v) { const ia = tocando || espera; pausa(); espera = false; if (separando) v = Math.min(v, Math.max(0, pronto / TAXA - 3)); v = pos = Math.max(comeca(), Math.min(acaba(), v)); // só dá para pular até onde já separou
  if (!editor.aberta()) { $('#tempo').value = v; $('#hora').textContent = noRelogio(v); poeAgulha(v); segueCifra(v); pintaAjuste(); } if (ia) toca(); else noFundo?.mudou(); }
const saida = id => MARCAS[id] ? estalo : id === 'bateria' ? tambor : mesa;
function ligaSom() {
  if (ctx) return;
  if (navigator.audioSession) navigator.audioSession.type = 'playback'; // no iPhone, toca mesmo no modo silencioso
  ctx = new AudioContext({ sampleRate: TAXA, ...LEVE && { latencyHint: .06 } }); // no Android, um pouco mais de folga para o som não engasgar; o iPhone não deixa escolher
  // Três caminhos: os instrumentos, a bateria (que não muda de tom, só de velocidade) e o metrônomo. No fim de cada um, uma espera para os três saírem juntos
  geralNo = ctx.createGain(); geralNo.gain.value = forcaGeral(); geralNo.connect(ctx.destination);
  vivoNo = ctx.createGain(); prontoNo = ctx.createGain(); prontoNo.gain.value = 0; vivoNo.connect(geralNo); prontoNo.connect(geralNo); [mesa, tambor, estalo] = [0, 1, 2].map(i => { const g = ctx.createGain(), espera = ctx.createDelay(1); g.espera = espera; g.connect(espera); espera.connect(i < 2 ? vivoNo : geralNo); return g; });
  for (const id of trilhas()) ganhoDe(id);
}
function ganhoDe(id) { if (!ganhos[id]) { ganhos[id] = ctx.createGain(); ganhos[id].gain.value = volume(id); ganhos[id].lado = fazLado(lado(id), saida(id)); ganhos[id].connect(ganhos[id].lado); } return ganhos[id]; }
// O caminho de uma trilha até o L e o R. Quatro ganhos cruzam os dois canais, como no lado.js
function fazLado(p, destino) {
  const entra = ctx.createGain(), abre = ctx.createChannelSplitter(2), fecha = ctx.createChannelMerger(2); Object.assign(entra, { channelCount: 2, channelCountMode: 'explicit' }); entra.connect(abre); fecha.connect(destino);
  entra.quatro = matriz(p).map((v, i) => { const g = ctx.createGain(); g.gain.value = v; abre.connect(g, i >> 1); g.connect(fecha, 0, i & 1); return g; }); return entra;
}
/* No iPhone, o som às vezes não volta depois que o app sai da frente: o aparelho diz que está tocando, mas o relógio do som fica parado. Por isso, no
   primeiro toque depois de voltar, o som é montado de novo; e, se o relógio parar com a música tocando, o app tenta retomar e monta outro */
let saiuDaFrente = false, vigia = { t: 0, em: 0, vezes: 0 }; document.addEventListener('visibilitychange', () => { if (document.hidden) saiuDaFrente = true; else { vigia.em = performance.now(); if (ult && !tocando && !$('#ouve').hidden) mostraHora(agora()); } }); // parou lá fora: a tela mostra onde
function renovaSom() { const velho = ctx; ctx = tomNo = limpo = limite = pecaLimite = null; ganhos = {}; atraso = 0; soltos.clear(); estalos.clear(); velho.close().catch(() => {}); ligaSom(); return semitons || vel !== 1 ? acerta() : null; }
function somParou() { // devolve true se o relógio está parado e já cuidou disso
  if (ctx.currentTime !== vigia.t) { vigia = { t: ctx.currentTime, em: performance.now(), vezes: 0 }; return false; } if (document.hidden || gravando || performance.now() - vigia.em < 1200) return false;
  console.warn('O som parou:', ctx.state); vigia.em = performance.now(); if (++vigia.vezes === 1) { ctx.suspend().catch(() => {}); ctx.resume().catch(() => {}); return true; } const { vezes } = vigia; pausa(); saiuDaFrente = true;
  if (vezes === 2) toca().then(() => { vigia.vezes = vezes; }); else avisa('O som do aparelho não respondeu', 'Tocar de novo', () => toca()); return true;
}
/* Fora da tela, a música vem do leve.js, já misturada, e as trilhas ao vivo param: o celular passa a cuidar de um som só. A troca é no mesmo relógio, sem pulo, na ida e na volta.
   leve: { vez, fase, prox, fim }. fase: abre (o ao vivo ainda toca), pronta (os dois tocam juntos, e o pronto ainda mudo), toca, ou volta (o ao vivo já entrou de novo). Se o ajudante falhar ou atrasar, segue ao vivo */
let vivoNo = null, prontoNo = null, leve = null, levesSons = new Set(), ajudaLeve = null, vezLeve = 0, semLeve = -1;
const FOLGA_LEVE = 20, passa = (no, v, em) => { no.gain.cancelScheduledValues(em); no.gain.setValueAtTime(1 - v, em); no.gain.linearRampToValueAtTime(v, em + .02); }, pecaDorme = sim => tomNo?.then(nos => nos.forEach(([, no]) => no.port.postMessage(sim ? 'dorme' : 'acorda'))).catch(() => {});
function largaLeve() {
  if (!leve) return; const era = leve.fase; leve = null; for (const s of levesSons) { try { s.stop(); } catch {} } levesSons.clear(); if (era === 'abre' || era === 'pronta') return;
  for (const [no, v] of [[vivoNo, 1], [prontoNo, 0]]) { no.gain.cancelScheduledValues(0); no.gain.value = v; } pecaDorme(false);
}
function entraLeve(espera = 1.5) {
  if (!ajudaLeve) { ajudaLeve = new Worker('leve.js', { type: 'module' }); ajudaLeve.onmessage = ({ data }) => chegouLeve(data); ajudaLeve.onerror = e => { console.warn(e.message); ajudaLeve = null; chegouLeve({ vez: leve?.vez, erro: 'O ajudante não abriu' }); }; }
  const ini = Math.round((pos + (ctx.currentTime + espera - base) * vel) * TAXA), ate = Math.min(pronto, Math.round(acaba() * TAXA)); if (ate - ini < 3 * TAXA) return;
  const faixas = trilhas().map(id => { const limpa = !!limpo?.nos[id]; return { id, g: limpa ? reforcoAgora() * nivel(id) ** 2 * extra(id) : volume(id), lado: lado(id), limpa, forte: reforcos[id]?.forte }; });
  leve = { vez: ++vezLeve, fase: 'abre', espera, pedindo: true, prox: base + (ini / TAXA - pos) / vel + atraso }; leve.fim = leve.prox + (ate - ini) / TAXA / vel;
  ajudaLeve.postMessage({ vez: leve.vez, comeca: { musica: ult.id, minhas: ult.minhas, ids: Object.keys(NOMES), faixas, semitons, vel, ini, ate, total: pronto } });
}
function chegouLeve({ vez, som, erro }) {
  if (!leve || vez !== leve.vez || leve.fase === 'volta') return; leve.pedindo = false; if (erro) { console.warn(erro); semLeve = lote; return leve.fase === 'toca' ? voltaLeve() : largaLeve(); }
  if (!som) { leve.acabou = true; return; }
  if (leve.fase === 'abre') {
    if (leve.prox < ctx.currentTime + .05) { const { espera } = leve; largaLeve(); if (espera > 4) semLeve = lote; else entraLeve(espera * 2); return; } // aparelho lento: tenta com mais folga
    leve.fase = 'pronta'; leve.em = leve.prox;
  }
  const b = ctx.createBuffer(2, som[0].length, TAXA), s = ctx.createBufferSource(); som.forEach((x, c) => b.copyToChannel(x, c)); s.buffer = b; s.connect(prontoNo); s.start(leve.prox); leve.prox += b.length / TAXA; levesSons.add(s); s.onended = () => { levesSons.delete(s); s.disconnect(); }; maisLeve();
}
function trocaLeve() { // daqui em diante só o som pronto
  leve.fase = 'toca'; const em = leve.em = Math.max(leve.em, ctx.currentTime + .05); passa(prontoNo, 1, em); passa(vivoNo, 0, em); prox = Infinity; for (const s of soltos) { try { s.stop(em + .1); } catch {} }
}
function maisLeve() { if (!leve.pedindo && !leve.acabou && leve.prox - ctx.currentTime < FOLGA_LEVE) { leve.pedindo = true; ajudaLeve.postMessage({ vez: leve.vez }); } }
function voltaLeve() { // as trilhas ao vivo entram no ponto em que a música vai estar daqui a pouco
  leve.fase = 'volta'; pecaDorme(false); prox = Math.max(ctx.currentTime, leve.em + .12, Math.min(ctx.currentTime + .6, leve.prox - atraso - .05)); const em = prox + atraso; leve.ate = em + .1; volumes(); passa(vivoNo, 1, em); passa(prontoNo, 0, em); for (const s of levesSons) { try { s.stop(em + .05); } catch {} }
}
function cuidaLeve() {
  const agoraNo = ctx.currentTime; if (!leve) { if (document.hidden && !separando && !gravando && semLeve !== lote && agoraNo >= base) entraLeve(); return; }
  if (leve.fase === 'volta') { if (agoraNo > leve.ate) { leve = null; levesSons.clear(); if (isoladas.length) comecaLimpo(lote); } return; }
  if (leve.fase === 'abre' || leve.fase === 'pronta') { if (!document.hidden) return largaLeve(); if (leve.fase === 'abre') return; if (agoraNo + .1 > leve.em) trocaLeve(); return maisLeve(); }
  if (!document.hidden) return voltaLeve(); if (!leve.dorme && agoraNo > leve.em + .2) { leve.dorme = true; largaLimpo(); pecaDorme(true); } if (!leve.acabou && leve.prox - agoraNo < 1.5 && leve.prox < leve.fim - .1) { semLeve = lote; return voltaLeve(); } maisLeve();
}
async function carrega(meu) { // deixa sempre alguns segundos prontos à frente
  while (tocando && meu === lote && prox - ctx.currentTime < (document.hidden && (separando || semLeve === lote) ? 12 : 5)) {
    const seg = pos + (prox - base) * vel, ate = Math.min(pronto, Math.round(acaba() * TAXA)); if (seg >= ate / TAXA - .01) break;
    const ini = Math.round(seg * TAXA), fim = Math.min(ini + BLOCO * TAXA, ate), quando = prox, n = fim - ini; if (n <= 0) break;
    prox += n / TAXA / vel;
    const pcm = await Promise.all(trilhas().map(async id => [id, await leNoTempo(ult.id, id, ult.minhas, ini, fim)]));
    if (meu !== lote || prox === Infinity) return; const tarde = Math.max(0, ctx.currentTime + .005 - quando); if (tarde * vel >= n / TAXA) continue; // chegou tarde: entra já no ponto certo, junto com as outras
    for (const [id, x] of pcm) {
      const b = ctx.createBuffer(2, n, TAXA), e = b.getChannelData(0), d = b.getChannelData(1);
      for (let i = 0; i < n; i++) { e[i] = x[2 * i] / 32768; d[i] = x[2 * i + 1] / 32768; }
      const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = vel; s.connect(ganhoDe(id)); s.start(quando + tarde, tarde * vel); soltos.add(s); s.onended = () => { soltos.delete(s); s.disconnect(); };
    }
  }
}

/* Isolar: ficam só os instrumentos escolhidos, um ou mais, com limpeza ao vivo e volume reforçado. O som cru entra na hora; o limpo assume assim que fica pronto */
let limpeza = true, faxina = null, vez = 0, reforcos = {}, limpo = null; const esperas = new Map();
const pede = x => new Promise(ok => { if (!faxina) return ok({ erro: 'sem limpeza' }); esperas.set(++vez, ok); faxina.postMessage({ ...x, vez, ids: Object.keys(NOMES), total: pronto, musica: ult.id }); });
let niveis = {}, destaque = null; let extras = {}; const extra = id => 10 ** ((extras[id] || 0) / 20), nivel = id => (niveis[id] ?? 100) / 100; // o volume que a pessoa escolheu para cada faixa, guardado com a música
const reforcoAgora = () => isoladas.every(id => NOMES[id] && reforcos[id]) ? sobeJunto(isoladas.map(id => reforcos[id])) : 1;
const volume = id => id === 'metro' ? forcaMetro() : id === 'guia' ? forcaGuia() : (isoladas.length ? isoladas.includes(id) && !limpo?.nos[id] ? reforcoAgora() : 0 : ligadas[id] ? 1 : 0) * nivel(id) ** 2 * extra(id);
function volumes(quando = ctx?.currentTime) { const poe = (g, v) => { g.gain.cancelScheduledValues(quando); g.gain.setTargetAtTime(v, quando, .015); }; for (const id in ganhos) poe(ganhos[id], volume(id)); for (const id in limpo?.nos) poe(limpo.nos[id], reforcoAgora() * nivel(id) ** 2 * extra(id)); if (geralNo) poe(geralNo, forcaGeral()); protege(); }
function largaLimpo() { if (!limpo) return; const l = limpo; limpo = null; for (const no of Object.values(l.nos)) { no.gain.cancelScheduledValues(ctx.currentTime); no.gain.setTargetAtTime(0, ctx.currentTime, .015); } setTimeout(() => { for (const s of l.sons) { try { s.stop(); } catch {} } l.solta(); }, 150); }
function isola(ids) {
  largaLimpo(); isoladas = [...ids]; // sempre uma lista nova: é por ela que a limpeza sabe se ainda vale
  for (const x in botoes) { const { li, so, liga } = botoes[x], sozinha = isoladas.includes(x), soa = isoladas.length ? sozinha : ligadas[x]; so.setAttribute('aria-pressed', sozinha); liga.setAttribute('aria-pressed', soa); li.classList.toggle('muda', !soa); } contaDestaque();
  $('#limpeza').setAttribute('aria-pressed', limpeza);
  volumes(); contaMix(); if (tocando) comecaLimpo(lote);
}
async function comecaLimpo(meu) {
  const quais = isoladas, ids = quais.filter(id => NOMES[id]), atual = () => tocando && meu === lote && isoladas === quais && limpeza && (!leve || leve.fase === 'abre' || leve.fase === 'pronta'); if (!ids.length) return; // a trilha autoral já é limpa
  for (const id of ids) if (!reforcos[id] || pronto > 2 * reforcos[id].ate) { const ate = pronto, r = await pede({ reforco: 1, id }); if (r.erro) return console.warn(r.erro); reforcos[id] = { ...r, ate }; if (isoladas !== quais) return; }
  volumes(); if (!atual() || limpo || ids.length === Object.keys(NOMES).length) return; // com todas isoladas é a própria gravação: limpar só tiraria som
  const l = { nos: {}, sons: new Set(), falhas: 0, solta: () => { for (const no of Object.values(l.nos)) no.disconnect(); } }, eu = () => atual() && (limpo === l || !comecou); let comecou = false;
  for (const id of ids) { const no = l.nos[id] = ctx.createGain(); no.gain.value = 0; no.connect(ganhoDe(id).lado); }
  let ini = Math.round((agora() + .5) * TAXA); // o primeiro pedaço é curto, para o som limpo entrar logo
  for (;;) {
    const n = Math.min((comecou ? BLOCO : 1) * TAXA, Math.round(acaba() * TAXA) - ini); if (n <= 0) return;
    while (separando && ini + n + TAXA / 2 > pronto) { await new Promise(ok => setTimeout(ok, 200)); if (!eu()) { if (!comecou) l.solta(); return; } }
    const r = await pede({ quais: ids.map(id => ({ id, forte: reforcos[id].forte })), ini, n }); if (!eu()) { if (!comecou) l.solta(); return; } if (r.erro) { console.warn(r.erro); largaLimpo(); return volumes(); }
    const quando = base + (ini / TAXA - pos) / vel; // no mesmo relógio das outras faixas
    if (quando < ctx.currentTime + .03) { if (comecou) { largaLimpo(); return volumes(); } ini = Math.round((agora() + 1) * TAXA); if (++l.falhas > 3) return l.solta(); continue; } // aparelho lento: segue com o som cru
    ids.forEach((id, k) => {
      const b = ctx.createBuffer(2, n, TAXA); r.sons[k].forEach((x, c) => b.copyToChannel(x, c));
      const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = vel; s.connect(l.nos[id]); s.start(quando); l.sons.add(s); soltos.add(s); s.onended = () => { l.sons.delete(s); soltos.delete(s); s.disconnect(); };
    });
    if (!comecou) { comecou = true; limpo = l; volumes(quando); }
    ini += n; while (eu() && base + (ini / TAXA - pos) / vel - ctx.currentTime > (document.hidden ? 10 : 4)) await new Promise(ok => setTimeout(ok, 200));
    if (!eu()) return;
  }
}

/* Metrônomo: toca em cima das batidas achadas na música, não num BPM fixo */
let mudoClique = false, clique = false, estalos = new Set(), sonsClique = null, proxima = 0, dizer = [], contando = false; // dizer: as falas que faltam. contando: a música vai começar, e a contagem vem antes dela
const comCompasso = () => ult?.pulso?.lista?.length;
/* A revisão do metrônomo, na mesa.js. Na linha dele ficam o botão e, em amarelo, os trechos que o app não ouviu bem */
let olhando = null; const arquivos = async id => { const pasta = await pastaDe(id), a = {}; for (const f in NOMES) a[f] = await (await pasta.getFileHandle(f + '.wav')).getFile(); return a; };
const desenhoAgora = async () => (await ajuda('marca.js', { type: 'module' }, { arqs: await arquivos(ult.id), desenho: true })).desenho;
const editor = editaGuia({ cria, botao, app: {
  partes: () => partesAgora(), grava: l => poePartes(l), lista: () => ult.pulso.lista, compasso: () => 60 / ult.pulso.bpm * (ult.pulso.tempos || 4), passo: () => 60 / ult.pulso.bpm, agora: () => agora(), ouvido: () => agora() - (ctx?.outputLatency || 0) * vel, tocando: () => tocando, toca: () => { ligadas.guia = true; if (naSala()) tocaOuPausa(true); else toca(); }, pausa: () => { if (naSala()) return tocaOuPausa(false); espera = false; pausa(); }, vaiPara: t => vaiPara(t), comeca, acaba,
  relogio: noRelogio, emSegundos: t => emSegundos(Math.max(0, t - comeca())), nome: nomeParte, minhas: () => !!ult.minhasPartes, meusNomes: () => Object.entries(ult.falasMinhas || {}).map(([k, f]) => [k, f.nome]), procura: () => procura(ult.id), falaNome, pedeIA, achando: () => achando.has(ult.id), acha: () => acha(ult.id, true), desenho: desenhoAgora, fechou: () => { const t = agora(); mostraHora(t); naHora = -1; segueCifra(t); pintaAjuste(); pintaPartes(); pintaLista(); marcas.guia?.querySelector('.isola')?.focus({ preventScroll: true }); },
  repete: k => { const [a, z] = trechoDe(k); return laco?.length === 2 && Math.abs(laco[0] - a) < .05 && Math.abs(laco[1] - z) < .05; }, repetir: k => { laco = k < 0 ? null : trechoDe(k); contaLaco(); if (laco) { vaiPara(laco[0]); if (!tocando) toca(); } } } });
const revisao = mesaMetronomo({ cria, botao, painel: $('.toca'), app: {
  pulso: () => ult.pulso, agora: () => agora(), ouvido: () => agora() - (ctx?.outputLatency || 0) * vel, tocando: () => tocando, toca: () => toca(), pausa: () => pausa(), vaiPara: t => vaiPara(t), comeca, acaba, emSegundos: t => emSegundos(t - comeca()), cala: sim => { mudoClique = sim; if (ctx) volumes(); }, liga: () => { ligadas.metro = true; },
  grava: pulso => { const m = busca(ult.id); if (!m) return; anota({ ...m, pulso: { ...pulso, mao: !!pulso.auto }, salva: 0 }); ult = busca(ult.id); contaPulso(); pintaLista(); contaMix(); if (tocando) { zeraClique(); marcaTempo(); } },
  ouve: async (trecho, anda, sinal) => { const arqs = await arquivos(ult.id), roda = simples => comVigia('marca.js', { arqs, trecho, fundo: ult.pulso.lista, simples, jeito: { tempos: tempos(ult.pulso.lista), ...!trecho && !daPessoa(ult.pulso) && bpmDoRepertorio(ult) ? { bpm: bpmDoRepertorio(ult) } : { passo: 60 / andamento(ult.pulso.lista) } } }, anda, sinal); let d = await roda(false); if (d.erro && !sinal.aborted) { console.warn(d.erro); d = await roda(true); } if (d.erro) console.warn(d.erro); return d.pulso; },
  desenho: desenhoAgora, mostraTrecho: t => { olhando = t && [...t]; pintaRevisa(); }, fechou: () => { pintaRevisa(); marcas.metro?.querySelector('.isola')?.focus({ preventScroll: true }); } } });
function pintaRevisa() {
  if (!marcas.metro) return revisao.fecha(); const li = marcas.metro, onda = li.children[1], d = ult.pulso.duvida || [], aberta = revisao.aberta(), em = t => `${(Math.max(0, Math.min(1, noDesenho(t))) * 100).toFixed(2)}%`, pinta = (cor, [a, z]) => `linear-gradient(90deg,#0000 ${em(a)},${cor} 0 calc(${em(z)} + 2px),#0000 0)`;
  let b = li.querySelector('.isola'); if (!b) { b = botao('Revisar', 'isola', () => revisao.aberta() ? revisao.fecha() : revisao.abre()); li.append(b); } b.setAttribute('aria-expanded', aberta); b.classList.toggle('falta', !!d.length); b.title = d.length ? `Corrigir as batidas. ${d.length === 1 ? 'Um trecho' : `${d.length} trechos`} para conferir` : 'Corrigir as batidas'; b.setAttribute('aria-label', `Revisar o metrônomo${d.length ? `. ${d.length} para conferir` : ''}`);
  onda.style.backgroundImage = [...aberta && olhando ? [pinta('var(--olha)', olhando)] : [], ...d.map(x => pinta('var(--duvida)', x))].join(',');
}
const ACERTA = 'Acertando o metrônomo', NAO_ACERTOU = 'Não consegui acertar o metrônomo agora. Com internet, abra a música de novo.';
function contaPulso() { const p = ult?.pulso || (ult?.semPulso ? null : undefined); const diz = p === undefined ? separando ? 'Liga quando a separação terminar' : 'Achando a pulsação' : p ? `${Math.round(p.bpm)} BPM` : 'Sem pulsação clara', b = $('#metro'); $('#bpm').textContent = p ? Math.round(p.bpm) : ''; b.title = diz; b.setAttribute('aria-label', `Metrônomo. ${diz}`); b.disabled = !p; b.setAttribute('aria-pressed', clique && !!p); const g = $('#guia'); g.disabled = !p; g.title = p ? 'Conta a entrada e avisa as partes da música' : diz; g.setAttribute('aria-pressed', guia && !!p); linhasMarca(); pintaRevisa();
  const q = $('#tomOriginal'), aviso = p && acertando.has(ult.id) ? ACERTA : p && jaOuviu.has(ult.id) && precisaPulso({ ...ult, id: '' }) ? NAO_ACERTOU : ''; if (!q.textContent || [ACERTA, NAO_ACERTOU].includes(q.textContent)) q.textContent = aviso; }
function zeraClique() { for (const s of estalos) { try { s.stop(); } catch {} } estalos.clear(); const t = agora() + .02; proxima = comCompasso() ? ult.pulso.lista.findIndex(b => b[0] >= t) : -1; dizer = guia && comCompasso() ? roteiroAgora().falas.filter(f => contando || f[0] >= t) : []; contando = false; }
const folga = () => document.hidden ? 12 : 2.5;
function marcaTempo() {
  while (guia && falas && dizer.length) {
    const [h, k] = dizer[0]; if (!falas[k]) { dizer.shift(); continue; } const quando = base + (h - pos) / vel - (falas[k].forte || 0); if (quando > ctx.currentTime + folga()) break; dizer.shift(); if (quando < ctx.currentTime) continue;
    const s = ctx.createBufferSource(), b = ctx.createBuffer(1, falas[k].length, TAXA); b.copyToChannel(falas[k], 0); s.buffer = b; s.connect(ganhoDe('guia')); s.start(quando); estalos.add(s); s.onended = () => { estalos.delete(s); s.disconnect(); };
  }
  if (!clique || proxima < 0 || !comCompasso()) return;
  sonsClique ??= [1100, 1650].map(f => { const b = ctx.createBuffer(1, 2205, TAXA), x = b.getChannelData(0); for (let i = 0; i < 2205; i++) x[i] = Math.sin(2 * Math.PI * f * i / TAXA) * Math.exp(-i / 350) * Math.min(1, i / 20); return b; });
  for (; proxima < ult.pulso.lista.length; proxima++) { // com folga, porque fora da tela o relógio da página anda devagar
    const [h, um] = ult.pulso.lista[proxima], quando = base + (h - pos) / vel; if (quando > ctx.currentTime + folga() || h >= acaba()) break; if (quando < ctx.currentTime) continue;
    const s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = um ? .75 : .5; s.buffer = sonsClique[um]; s.connect(g); g.connect(ganhoDe('metro')); s.start(quando); estalos.add(s); s.onended = () => { estalos.delete(s); s.disconnect(); g.disconnect(); };
  }
}
const agora = () => tocando ? Math.max(pos, Math.min(separando ? pronto / TAXA : acaba(), pos + (ctx.currentTime - base) * vel)) : pos;
async function toca() {
  // Pelos botões da tela de bloqueio, o som que já existe continua valendo: um novo só pode nascer com o app na frente
  const junto = naSala(), fala = () => roteiroAgora().antes / vel; if (junto && !horaDaSala()) return; // na sala, quem manda é o toque de todos
  if (saiuDaFrente && ctx && LEVE && !gravando && !document.hidden && !(junto && ctx.state === 'running' && vigia.vezes < 2)) { const espera = renovaSom(); ctx.resume(); if (espera) { const eu = ++lote; await espera; if (eu !== lote || tocando) return; } } saiuDaFrente = document.hidden;
  ligaSom(); ctx.resume();
  if (junto && ctx.state !== 'running') { const eu = ++lote; await Promise.race([ctx.resume().catch(() => {}), new Promise(ok => setTimeout(ok, 900))]); if (eu !== lote || tocando || !naSala()) return; if (ctx.state !== 'running') return sala.travou(); } // sem um toque da pessoa, o iPhone não solta o som
  const h = junto ? horaDaSala() : null; if (junto) { if (!h) return; pos = h.pos; sala.destrava(); }
  vigia = { t: -1, em: performance.now(), vezes: 0 }; espera = false; tocando = true; botaoToca('Pausar'); if (pos >= acaba() - .1 || pos < comeca()) pos = comeca();
  contando = guia && !!falas && !!comCompasso() && pos <= comeca() + .05 && (!h || h.falta > fala() - .2); base = prox = ctx.currentTime + (h ? h.falta : (gravando ? .7 : .25) + (contando ? fala() : 0)); const meu = ++lote; carrega(meu); zeraClique(); marcaTempo(); volumes(); comecaLimpo(meu);
  clearInterval(relogio); relogio = setInterval(passo, 60);
}
// A música andando. Fora da tela, quem chama é o fundo.js, e nada é desenhado
function passo() {
  if (!tocando) return;
  if (somParou()) return; cuidaLeve(); carrega(lote); marcaTempo(); const t = agora(), ve = naSala() ? Math.max(comeca(), t - demora() * vel) : t; /* na sala, a tela mostra o que se ouve agora, e fica igual em aparelhos de som mais lento */ if (!document.hidden && !editor.aberta()) { if (!arrasta) { $('#tempo').value = ve; $('#hora').textContent = noRelogio(ve); poeAgulha(ve); } segueCifra(ve); pintaAjuste(); } // com o dedo na barra ou na trilha, a agulha é da pessoa. Com o editor da voz guia aberto, a tela de trás fica parada: desenhar as duas engasgava o celular
  if (laco?.length === 2 && t >= laco[1]) return poeEm(laco[0]);
  if (t >= acaba() - .005) { pausa(); pos = comeca(); noFundo.mudou(); } else if (separando && t >= pronto / TAXA - .05) { pausa(); espera = true; botaoToca('Esperando'); }
}
noFundo = tocaNoFundo({ toca: () => { if (sala?.junta()) return; if (naSala()) return tocaOuPausa(true); toca(); }, pausa: () => { sala?.solta(); espera = false; pausa(); botaoToca('Tocar'); }, passo, vaiPara: t => vaiPara(comeca() + t), // uma ligação ou a tela de bloqueio param só este aparelho, e não a sala
  estado: () => ult ? { aberta: !$('#ouve').hidden, tocando, grava: !!gravando, nome: ult.nome, artista: ult.artista, em: agora() - comeca(), dura: acaba() - comeca(), vel } : { aberta: false } }, { safari: SAFARI });
function pausa() { if (!tocando) return; pos = agora(); tocando = false; lote++; largaLimpo(); largaLeve(); zeraClique(); clearInterval(relogio); for (const s of soltos) { try { s.stop(); } catch {} } soltos.clear(); botaoToca('Tocar'); if (gravando?.fase === 'grava') terminaGrava(); }
const mostraTom = () => {
  const conta = semitons ? `${semitons > 0 ? '+' : '−'}${Math.abs(semitons)}` : '', t = ult?.tom, nome = t && nota(t[0]) + (t[1] ? 'm' : ''), antes = semitons; let orig = '';
  if (t) { semitons = 0; orig = nota(t[0]) + (t[1] ? 'm' : ''); semitons = antes; }
  $('#semi').textContent = nome || conta || 'Tom'; $('#tomDiz').textContent = t ? conta ? `${conta}, original ${orig}` : 'Tom original' : conta ? Math.abs(semitons) === 1 ? 'semitom' : 'semitons' : 'original';
  $('#tomVale').textContent = nome || conta || 'Original'; $('#tomVale').parentElement.classList.toggle('mudou', !!semitons); $('#original').setAttribute('aria-pressed', !semitons); contaMix();
};
async function tom(d) {
  if (gravando?.fase === 'grava') return;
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
  if (gravando?.fase === 'grava') return;
  v = Math.round(Math.max(.5, Math.min(1.5, v)) * 20) / 20; const mudou = v !== vel, ia = tocando; if (ia && mudou) pausa(); vel = v;
  $('#vel').textContent = $('#velVale').textContent = `${Math.round(v * 100)}%`; $('#velVale').parentElement.classList.toggle('mudou', v !== 1); $('#normal').setAttribute('aria-pressed', v === 1); contaMix(); if (!mudou) return;
  ligaSom(); acerta(); if (ia) toca();
}

let arrasta = false;
$('#arquivo').onchange = $('#pronta').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) poeNaFila(f); };
$('#toca').onclick = () => { if (sala?.junta()) return; if (naSala()) return tocaOuPausa(); if (espera) { espera = false; botaoToca('Tocar'); } else tocando ? pausa() : toca(); };
$('#paraOuve').onclick = () => { const i = naFila(ult.id); if (i) tira(i); };
// O iPhone não dá foco à barra, e às vezes cancela o toque antes de ela acabar de andar: quem diz que acabou é o change
const mostraHora = t => { $('#hora').textContent = noRelogio(t); $('#tempo').value = t; poeAgulha(t); }; let soltaBarra;
$('#tempo').onpointerdown = () => { clearTimeout(soltaBarra); arrasta = true; };
$('#tempo').oninput = e => { clearTimeout(soltaBarra); arrasta = true; mostraHora(+e.target.value); };
$('#tempo').onpointerup = $('#tempo').onpointercancel = () => { clearTimeout(soltaBarra); soltaBarra = setTimeout(() => { arrasta = false; }, 400); };
$('#tempo').onchange = e => { clearTimeout(soltaBarra); arrasta = false; vaiPara(+e.target.value); };
// Arrastar de lado em cima de uma trilha também leva a música; para cima e para baixo, a página rola
$('#faixas').addEventListener('pointerdown', e => {
  const onda = e.target.closest('.onda'); if (!onda || e.button || !e.isPrimary || e.target.closest('.alca,canvas')) return; const x0 = e.clientX; let t = null;
  const em = m => { const q = onda.getBoundingClientRect(); return Math.max(comeca(), Math.min(acaba() - .05, (m.clientX - q.left) / q.width * (mostraAte() - mostraDe()) + mostraDe())); };
  const anda = m => { if (m.pointerId !== e.pointerId || t === null && Math.abs(m.clientX - x0) < 8) return; if (t === null) onda.setPointerCapture(e.pointerId); arrasta = true; t = em(m); mostraHora(t); };
  const solta = m => { if (m.pointerId !== e.pointerId) return; for (const [n, f] of [['pointermove', anda], ['pointerup', solta], ['pointercancel', solta]]) removeEventListener(n, f); if (t === null) return; arrasta = false; if (m.type === 'pointercancel') return mostraHora(agora()); vaiPara(t); const cala = c => { c.stopPropagation(); c.preventDefault(); }; addEventListener('click', cala, { capture: true, once: true }); setTimeout(() => removeEventListener('click', cala, true), 60); };
  addEventListener('pointermove', anda); addEventListener('pointerup', solta); addEventListener('pointercancel', solta);
});
const mudaTom = d => naSala() ? sala.toque({ tom: semitons + d }) : tom(d), mudaVel = v => naSala() ? sala.toque({ vel: v }) : velocidade(v);
$('#desce').onclick = () => mudaTom(-1); $('#sobe').onclick = () => mudaTom(1); $('#original').onclick = () => { if (semitons) mudaTom(-semitons); };
$('#lento').onclick = () => mudaVel(vel - .05); $('#rapido').onclick = () => mudaVel(vel + .05); $('#normal').onclick = () => mudaVel(1);
$('#limpeza').onclick = () => { limpeza = !limpeza; isola(isoladas); };
$('#guia').onclick = () => { guia = !guia; ligadas.guia = true; ligaSom(); contaPulso(); zeraClique(); contaMix(); if (tocando) marcaTempo(); if (guia) falasProntas(); };
$('#metro').onclick = () => { clique = !clique; ligadas.metro = true; ligaSom(); contaPulso(); zeraClique(); contaMix(); if (tocando) marcaTempo(); };
$('#volta').onclick = vaiParaLista;
// O voltar do Android, de baixo para cima: a fila separando pede confirmação, a música volta para a lista, e o que estiver aberto nela fecha primeiro. No computador, a lista já fica ao lado
let vaiSair = false; addEventListener('click', () => { vaiSair = false; }, true);
const conferaVoltar = voltar([
  { aberta: () => rodando && !vaiSair, fecha() { vaiSair = true; avisa('Se sair, a separação para', 'Continuar aqui', () => {}, 8000); } },
  { aberta: () => !$('#ouve').hidden && matchMedia('(max-width:959px)').matches, fecha: vaiParaLista },
  { aberta: () => corrigindo, fecha: () => fechaEdicao() }, { aberta: () => revisao.aberta(), fecha: () => revisao.fecha() },
  { aberta: () => saindo, fecha() { saindo = false; pintaSaida(); } }, { aberta: () => !!document.querySelector('.telaAbre.previa'), fecha: () => document.querySelector('.telaAbre.previa')?.click() },
]); new MutationObserver(() => conferaVoltar()).observe($('#ouve'), { attributeFilter: ['hidden', 'class'] });
// O painel de tocar recolhe para um ponto e reabre com um toque embaixo. Só some quando a pessoa pede
const recolhe = sim => { $('#ouve').classList.toggle('recolhido', sim); $(sim ? '#reabre' : '#recolhe').focus({ preventScroll: true }); }; $('#recolhe').onclick = () => recolhe(true); $('#reabre').onclick = () => recolhe(false);
const pula = s => vaiPara(Math.min(acaba() - .1, agora() + s)); $('#volta5').onclick = () => pula(-5); $('#avanca5').onclick = () => pula(5);
for (const b of document.querySelectorAll('[data-passos]')) b.onclick = () => { const abre = $('#passos').classList.toggle('abre'); for (const x of document.querySelectorAll('[data-passos]')) x.setAttribute('aria-expanded', abre); }; // no celular, Tom e Velocidade abrem ao toque
// No computador: soltar arquivos na janela, espaço para tocar e setas para voltar ou avançar 5 segundos
addEventListener('resize', () => { naHora = -1; if (ult) segueCifra(agora()); }); // o acorde da hora volta para o começo da linha
const temArquivo = e => [...e.dataTransfer?.types || []].includes('Files');
addEventListener('dragover', e => { if (temArquivo(e)) { e.preventDefault(); document.body.classList.add('solta'); $('#faixas .nova')?.classList.toggle('mira', !!e.target.closest?.('.adiciona')); } });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('solta'); });
addEventListener('drop', e => { if (!temArquivo(e)) return; e.preventDefault(); document.body.classList.remove('solta'); const f = [...e.dataTransfer.files], minha = e.target.closest?.('.adiciona'); if (minha) { minha.querySelector('.nova').classList.remove('mira'); if (f.length) trazMinha(f[0]); } else if (f.length) poeNaFila(f); }); // em cima da trilha vazia, vira trilha autoral
addEventListener('keydown', e => {
  if ($('#ouve').hidden || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('button,a,input,label,summary,textarea')) return;
  if (e.key === ' ') { e.preventDefault(); if (!e.repeat) $('#toca').click(); }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); pula(e.key === 'ArrowLeft' ? -5 : 5); }
});
/* O Google Drive da pessoa. A conversa com ele fica em nuvem.js; aqui, o que aparece na tela e o que ele pode mexer */
const noDrive = m => {
  if (dizendo.has(m.id)) return dizendo.get(m.id); const { longe } = onde(m.id), sobe = drive?.subindo?.id === m.id ? drive.subindo : null; if (longe) return `no Google Drive, ${giga(longe)}`;
  return `${m.salva && !drive?.tem(m.id) ? `arquivo salvo (${giga(m.salva)})` : `ocupa ${giga(ocupa(m))}`}${sobe ? `, guardando no Drive${sobe.feito == null ? '' : `: ${Math.round(sobe.feito * 100)}%`}` : drive?.tem(m.id) ? LEVE && onde(m.id).leve && sai(m.id) < Infinity ? `, toca sem internet e fica até ${new Date(sai(m.id) - 1).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}` : ', no Drive' : ''}`;
};
function pintaDrive(l) {
  const q = $('#drive'), { estado, diz, conta, mexendo, faltam, quando } = drive || {}; q.hidden = !drive || convidado() || !['solto', 'ligado', 'semrede'].includes(estado) || (estado === 'semrede' && !l.some(m => drive.tem(m.id))); const longe = l.filter(m => onde(m.id).longe && !dizendo.has(m.id));
  $('#trazTodas').hidden = longe.length < 2 || !!trazendoTodas; $('#trazTodas').textContent = `Baixar as ${longe.length} do Drive para ouvir sem internet (${giga(longe.reduce((s, m) => s + onde(m.id).longe, 0))})`; if (q.hidden) return;
  const solto = estado === 'solto', frase = solto ? 'Ligue o seu Google Drive: as músicas e os ajustes aparecem prontos no celular e no computador.' : diz || (mexendo ? faltam ? `Guardando no Drive. ${faltam === 1 ? 'Falta 1 música' : `Faltam ${faltam} músicas`}.` : 'Conferindo o Drive' : quando ? `Tudo igual nos seus aparelhos, às ${new Date(quando).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.` : 'Conferindo o Drive');
  q.dataset.estado = estado; $('#driveDiz').textContent = frase; $('#driveBt').textContent = solto ? 'Ligar o Google Drive' : 'Opções'; $('#driveBt').className = solto ? 'bt claro' : 'pil'; $('#driveTitulo').hidden = solto; $('#driveBt').setAttribute('aria-label', solto ? 'Ligar o Google Drive' : 'Opções do Google Drive'); $('#driveTitulo').title = conta || '';
}
function folha(titulo, frase, ...botoes) { const j = cria('dialog', '', 'folha'), h = cria('h2', titulo); j.append(h, cria('p', frase, 'nota'), ...botoes.map(([t, f, classe = 'bt claro']) => botao(t, classe, () => { j.close(); f?.(); }))); j.onclose = () => j.remove(); document.body.append(j); j.showModal(); return j; }
$('#driveBt').onclick = () => {
  if (drive.estado !== 'solto') return folha('Google Drive', `${drive.conta ? `Conta ${drive.conta}. ` : ''}As músicas ficam na pasta Ensaio RBK do seu Drive. O app só vê os arquivos que ele mesmo criou.`, ['Conferir agora', () => drive.vai(), 'bt'], ['Desligar do Drive', () => folha('Desligar do Drive?', 'Vale para todos os seus aparelhos. As músicas continuam no seu Drive e nos aparelhos em que já foram baixadas, mas os ajustes deixam de passar de um para o outro. As que estão só no Drive saem desta lista.', ['Desligar', desligaDrive], ['Cancelar'])], ['Fechar']);
  folha('Ligar o Google Drive', 'O Google vai pedir a sua conta e a sua permissão. O app só enxerga os arquivos que ele mesmo criar, e nada mais do seu Drive. Cada música usa uns 30 MB. Ligue uma vez: vale para todos os aparelhos em que você entra com o mesmo login.', ['Continuar no Google', () => drive.liga().catch(e => alerta(e.codigo === 'rede' ? 'Sem internet. Tente de novo.' : 'Não consegui abrir o Google agora. Tente de novo.')), 'bt'], ['Cancelar']);
};
async function desligaDrive() { try { const so = musicas().filter(m => onde(m.id).longe).map(m => m.id); await drive.desliga(); for (const id of so) await apaga(id); } catch (e) { console.warn(e); alerta('Não consegui desligar agora. Confira a internet e tente de novo.'); } pintaLista(); }
function perguntaApaga(id) {
  const m = busca(id), { longe } = onde(id), tudo = ['Apagar daqui e do Drive', async () => { await apaga(id); await drive.apaga(id); pintaLista(); }, 'bt claro perigo']; folha(`Apagar "${m.nome}"?`, longe ? 'Ela sai daqui e vai para a lixeira do Google Drive, que guarda por 30 dias. Um aparelho seu que tenha o som guardado fica com a cópia dele.' : 'Liberar espaço tira o som só deste aparelho: a música continua na lista, com os ajustes, e baixa de novo quando você abrir. Apagar tira daqui e do Drive, que guarda por 30 dias na lixeira. Um aparelho seu que tenha o som guardado fica com a cópia dele.', ...longe ? [] : [['Liberar espaço neste aparelho', () => liberaEspaco(id), 'bt']], tudo, ['Cancelar']);
}
async function liberaEspaco(id) {
  if (ult?.id === id && !$('#ouve').hidden) vaiParaLista(); const m = busca(id), tudo = m && drive.temSom(m); if (!tudo || ocupada(id)) return alerta(tudo ? 'Esta música está em uso. Tente de novo daqui a pouco.' : 'O som desta música ainda está subindo para o Drive. Espere terminar.'); if (preparo?.id === id) preparo.larga();
  await naVez(id, () => tiraSom(id)); pintaLista();
}
// Deixa as músicas prontas para ouvir sem internet
let trazendoTodas = false;
async function trazParaCa(ids) {
  for (const id of ids) { const m = busca(id); if (!m || !onde(id).longe) continue; dizNaLista(id, 'Baixando do Google Drive'); try { const tem = await livre(); if (tem < onde(id).longe * 1.1) throw new Error('quota'); usou(id); await traz(m, (nome, ...x) => drive.doDrive(id, nome, ...x), f => { if (chegando?.id !== id && dizendo.has(id)) dizNaLista(id, `Baixando do Google Drive: ${Math.round(f * 100)}%`); }); await guardou(id); } catch (e) { if (e.name === 'AbortError') break; console.warn(e); alerta(semSom(e).message); break; } finally { dizNaLista(id, ''); } }
}
$('#trazTodas').onclick = async () => { trazendoTodas = true; navigator.storage.persist?.().catch(() => {}); try { await trazParaCa(musicas().filter(m => onde(m.id).longe).map(m => m.id)); } finally { trazendoTodas = false; pintaLista(); } };
// Mudada em dois aparelhos ao mesmo tempo: fica a mais nova, e a outra espera aqui
const CAMPO = { volumes: 'volumes', destaque: 'destaque', jeito: 'tom, velocidade e trilhas ligadas', partes: 'partes', falasMinhas: 'nomes da voz guia', extras: 'ganho extra', letra: 'letra', acordes: 'cifra', pulso: 'metrônomo', corte: 'corte', nome: 'nome', artista: 'artista', mixes: 'mixagens', minhas: 'trilhas autorais' };
function pintaOutra() {
  const m = ult && busca(ult.id), o = m?.outra, q = $('#outra'); q.hidden = !o?.campos; if (q.hidden) return; const [p, usa, fecha] = q.children, quais = [...new Set(Object.keys(o.campos).map(k => CAMPO[k]).filter(Boolean))], de = x => ({ celular: 'do celular', computador: 'do computador' })[x] || 'do outro aparelho';
  p.textContent = `Você mudou esta música em dois aparelhos (${emLista(quais) || 'ajustes'}). ${o.de === o.ficou ? 'Ficou a versão mais nova' : `Ficou a ${de(o.ficou)}`}.`; usa.onclick = () => { const n = busca(m.id), campos = {}, x = { ...n }; for (const k in o.campos) { campos[k] = n[k] ?? null; if (o.campos[k] === null) delete x[k]; else x[k] = o.campos[k]; } anota({ ...x, outra: { ...o, de: o.ficou, ficou: o.de, campos } }); ouvir(busca(m.id)).catch(e => console.warn(e)); };
  fecha.onclick = () => { const { outra, ...n } = busca(m.id); anota(n); ult = busca(m.id); q.hidden = true; };
}
const REPS = 'ensaio-repertorios', leReps = () => { try { return JSON.parse(localStorage.getItem(REPS)) || []; } catch { return []; } };
if (!convidado() && self.indexedDB) {
  drive = abreNuvem({
    musicas, busca, aparelho: APARELHO, serve: m => !!m.id && (!m.veio || !!m.ficou) && !fila.some(i => i.id === m.id), longe: id => !!onde(id).longe, mexida: id => le('mexidas', {})[id], anota: anotaQuieto, pinta: pintaLeve, tira: id => apaga(id),
    confia(d) { const cru = d.minhas || {}, x = confia({ ...d }, Math.round(d.dura * TAXA) || 1); for (const id in x.minhas) { const { desloc, amostras, mic } = cru[id] || {}; x.minhas[id] = { nome: x.minhas[id].nome, desloc: Math.round(+desloc) || 0, amostras: Math.max(1, Math.round(+amostras) || 1), ...Number.isFinite(mic) && { mic } }; } return x; },
    chegou(m, faixas) { anotaQuieto(m); if (!busca(m.id)) return false; poeOnde(m.id, { longe: Object.values(faixas).reduce((s, f) => s + f.bytes, 0) }); return true; },
    async comPacote(id, nome, faz, sinal) { let f = await pacote(busca(id), nome); if (!f) { await comFaixas(id, () => naVez(id, () => aperta(busca(id), { quantos: LEVE ? 1 : Math.max(1, Math.min(2, TODOS)), sinal }))); f = await pacote(busca(id), nome); } if (!f) throw new Error('O pacote do som não ficou pronto'); await faz(f); if (!LEVE) await tiraPacote(id, nome); },
    // Veio de outro aparelho com a música aberta aqui: não troca nada no meio do ensaio sem a pessoa pedir
    mudou(id) { const m = busca(id); if (!onde(id).longe && Object.keys(m.minhas || {}).length) completaCofre(id); if (ult?.id !== id || $('#ouve').hidden) return; if (!tocando && !gravando && !revisao.aberta() && !cortando && pos === comeca() && !separando) return void ouvir(m).catch(e => console.warn(e)); avisa('Esta música mudou em outro aparelho', 'Atualizar', () => ouvir(busca(id)).catch(e => console.warn(e))); },
    async conferiu() { await confereSom(); await venceUso(); completaDescidas(); },
    geral: () => ({ lados: le('lados', {}), repertorios: semLeitura(leReps()) }),
    poeGeral(x) { if (!iguais(x.lados, lados)) { poeLados(x.lados); } const velhos = leReps(), l = x.repertorios.map(r => { const { em, falhou, solto } = velhos.find(v => v.id === r.id) || {}; return { ...r, ...em && { em }, ...falhou && { falhou }, ...solto && { solto } }; }); try { localStorage.setItem(REPS, JSON.stringify(l)); } catch (e) { console.warn(e); } },
  });
}
// Uma trilha autoral feita em outro aparelho: baixa logo, para a música abrir completa mesmo sem internet
const completaCofre = id => naVez(id, async () => { const m = busca(id); if (!m || await temFaixas(m)) return; if (onde(id).leve) { await traz(m, (nome, ...x) => drive.doDrive(id, nome, ...x)); poeOnde(id, { leve: drive.bytes(id) }); } else await abreAsFaixas(id); }).catch(e => console.warn(e));
const voltou = new URLSearchParams(location.search).get('drive'); if (voltou) { semCodigo(); alerta({ ligou: 'Google Drive ligado. As suas músicas vão sendo guardadas nele enquanto o app fica aberto.', recusou: 'O Google Drive não foi ligado. Para ligar, aceite a permissão na tela do Google.' }[voltou] || 'Não consegui ligar o Google Drive. Tente de novo ou ligue pelo computador: vale para o celular também.'); }

/* A sala de ensaio (sala.js). Aqui ela se liga ao tocador: os botões viram pedidos para a sala, e o toque que chega dela vale igual em todos os aparelhos.
   A posição da sala conta a partir do som que subiu. Quem colocou uma música cortada tem o som inteiro, e deSala() é a diferença */
const localDaSala = r => { const l = musicas(), meu = le('salaMinhas', {})[r.link]; return (l.find(m => m.id === meu) || l.find(m => m.veio === r.link) || l.find(m => m.nuvem?.id === r.id))?.id || (ult?.veio === r.link ? ult.id : fila.find(i => i.link?.codigo === r.link)?.id) || ''; };
const deSala = () => { const r = sala?.atual(); return r && !busca(ult?.id)?.veio && !ult?.veio ? r.de : 0; }, naSala = () => !!sala?.segue(); let lacoDaSala = null, chamando = false, torto = 0, acertouEm = 0;
const demora = () => atraso + (ctx?.outputLatency || 0); // quanto o som leva para sair deste aparelho
// Em que ponto entrar, e daqui a quantos segundos, para o som sair junto com o dos outros. null: a sala está parada
function horaDaSala(folga = .25) {
  const r = sala.atual(), t = r && salaToque; if (!t?.toca) return null; const falta = (t.em - sala.agora()) / 1000 - demora(); if (falta >= folga) return { pos: t.pos + deSala(), falta };
  const p = posicao(t, sala.agora() + (folga + demora()) * 1000, r.dura); return p === null ? null : { pos: p + deSala(), falta: folga };
}
let salaToque = null, tomPedido = '', atrasoVisto = 0;
function tocaOuPausa(toque = !(salaToque?.toca && horaDaSala())) {
  if (!toque) return sala.toque({ toca: false }); const p = (salaToque?.toca ? 0 : salaToque?.pos || 0), conta = guia && !!falas && !!comCompasso() && p <= .05 ? roteiroAgora().antes / vel * 1000 : 0; sala.toque({ toca: true, conta });
}
// Deixa este aparelho igual à sala. trocou: alguém mexeu no ponto, na velocidade ou no play
function alinhaSala(t, trocou) {
  salaToque = t; if (chamando) return false; const chave = [ult.id, t.tom, lote].join(); if (semitons !== t.tom && chave !== tomPedido) { tomPedido = chave; tom(t.tom - semitons); } // se a peça do tom não abrir neste aparelho, não insiste
  if (vel !== t.vel) velocidade(t.vel); const l = t.laco && t.laco.map(v => v + deSala()); if (JSON.stringify(l) !== JSON.stringify(lacoDaSala)) { lacoDaSala = l; laco = l; contaLaco(); }
  const h = horaDaSala(); if (!h) { if (tocando || espera) { espera = false; pausa(); botaoToca('Tocar'); } const alvo = (t.toca ? 0 : t.pos) + deSala(); if (!arrasta && Math.max(Math.abs(pos - alvo), Math.abs($('#tempo').value - alvo)) > .11) poeEm(alvo); return; }
  if (separando && h.pos > pronto / TAXA - 3) { if (tocando) pausa(); espera = false; botaoToca('Esperando'); return; } // as trilhas ainda não chegaram a este ponto
  if (atraso !== atrasoVisto) { atrasoVisto = atraso; acertouEm = 0; torto = 2; } // a peça do tom acabou de entrar, e o som daqui passou a sair mais tarde
  if (tocando && !trocou) { // de tempos em tempos, confere se o som daqui não saiu do lugar
    if (document.hidden || leve || ctx.currentTime < base + .3 || performance.now() - acertouEm < 4000) return; const devia = posicao(t, sala.agora(), acaba() - deSala()), esta = pos + (ctx.currentTime - demora() - base) * vel - deSala(); if (devia === null) return;
    torto = Math.abs(devia - esta) > .07 && !(t.laco && Math.abs(devia - esta) > (t.laco[1] - t.laco[0]) / 2) ? torto + 1 : 0; if (torto < 3) return;
  }
  if (sala.travado()) return; torto = 0; acertouEm = performance.now(); chamando = true; if (tocando) pausa(); toca().catch(e => console.warn(e)).finally(() => { chamando = false; });
}
/* As trilhas iguais para todos. O que chega da sala entra na tela, e o que a pessoa muda aqui vai para a sala, se ela puder. Nada disso fica guardado na música dela */
let arrastaVol = false, mandandoMix = false; const mixDaqui = () => { const { volumes: v, fora, isoladas: iso, extras: { geral, ...ganho } } = mixAgora(); return { v, fora, iso, ganho: Object.fromEntries(Object.entries(ganho).filter(([id, g]) => g && (id in v || id in MARCAS)).sort()), marca: marcaDaqui() }; };
const marcaDaqui = (ls = ligadas, ns = niveis, ligada = id => MARCAS[id].liga()) => Object.fromEntries(Object.keys(MARCAS).map(id => [id, { liga: !!ligada(id), soa: ls[id] !== false, vol: ns[id] ?? MARCAS[id].padrao }]));
function poeMixDaSala(m) {
  const todas = [...trilhas(), ...Object.keys(MARCAS)]; destaque = null; const antes = JSON.stringify([isoladas, trilhas().map(id => !!ligadas[id])]), ganho = Object.fromEntries(todas.filter(id => m.ganho?.[id]).map(id => [id, m.ganho[id]])), mudouGanho = todas.some(id => (ganho[id] || 0) !== (extras[id] || 0)); extras = { ...extras.geral && { geral: extras.geral }, ...ganho };
  for (const id of trilhas()) { ligadas[id] = !m.fora.includes(id); niveis[id] = m.v[id] ?? 100; } if (m.marca && JSON.stringify(m.marca) !== JSON.stringify(marcaDaqui())) poeMarca(m.marca); if (mudouGanho) refazLinhas(); for (const id of trilhas()) poeVolume(id, niveis[id]); const iso = trilhas().filter(id => m.iso.includes(id));
  if (JSON.stringify([iso, trilhas().map(id => !!ligadas[id])]) !== antes || mudouGanho) isola(iso); else { contaDestaque(); volumes(); contaMix(); }
}
function poeMarca(x) {
  const falava = guia; clique = x.metro.liga; guia = x.guia.liga; for (const id in MARCAS) { ligadas[id] = x[id].soa; niveis[id] = x[id].vol; marcas[id]?.remove(); delete marcas[id]; }
  if (clique || guia) ligaSom(); contaPulso(); if (ctx) volumes(); zeraClique(); if (tocando) marcaTempo(); if (guia && !falava) falasProntas();
}
function devolveMix() { // saiu da sala, ou cada um voltou a mexer no seu: a música volta ao jeito da pessoa
  mixAtiva = false; mixN = mixBase = ''; const m = ult && busca(ult.id); if (!m) return; const fora = (m.jeito || jeitoAberto)?.fora || []; poeMixDaSala({ v: m.volumes || {}, fora, iso: [], ganho: m.extras, marca: marcaDaqui(Object.fromEntries(fora.map(id => [id, false])), m.volumes || {}, id => (m.jeito || jeitoAberto)?.[id === 'metro' ? 'clique' : 'guia']) }); destaque = m.destaque || null; contaDestaque();
}
function trilhasDaSala(m, posso) {
  if (!m || !ult) { if (mixAtiva && !gravando && !cortando && !corrigindo && !revisao.aberta()) devolveMix(); return; } if (arrastaVol || mandandoMix) return; mixAtiva = true; const daqui = JSON.stringify(mixDaqui()), mexi = !!mixN && daqui !== mixBase;
  if (mexi && !posso) { sala.negado(); mixN = ''; } if (m.n !== mixN && !(mexi && posso)) { poeMixDaSala(m); mixBase = JSON.stringify(mixDaqui()); mixN = m.n; return; }
  if (mexi && posso) { mixN = m.n; mixBase = daqui; mandandoMix = true; Promise.resolve(sala.mandaTrilhas(JSON.parse(daqui))).then(r => { if (r?.erro) mixN = ''; }).finally(() => { mandandoMix = false; sala.confere(); }); }
}
{ const conta = () => { if (mixAtiva) setTimeout(() => sala.confere(), 30); }; $('#ouve').addEventListener('click', conta); $('#ouve').addEventListener('pointerdown', e => { if (e.target.closest('.volume,.ganho')) arrastaVol = true; }); for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => { if (arrastaVol) { arrastaVol = false; conta(); } }); $('#ouve').addEventListener('change', () => { arrastaVol = false; conta(); }); }
const mostraArea = (qual, vai = true) => { const s = qual === 'sala'; $('#escolhe').classList.toggle('naSala', s); $('#sala').hidden = !s; $('#abaSala').setAttribute('aria-pressed', s); $('#abaEstudo').setAttribute('aria-pressed', !s); sala?.veste(); if (vai && !$('#ouve').hidden && matchMedia('(max-width:959px)').matches) vaiParaLista(); };
if (convidado()) $('#areas').hidden = true; else {
  sala = salaDeEnsaio({
    $, cria, botao, folha, avisa, icone, quem: quemSou, podeEntrar, entrar, localDe: localDaSala, titulo: doisNomes, alinha: alinhaSala, trilhas: trilhasDaSala, musicas: () => musicas().filter(m => m.id && !fila.some(i => i.id === m.id)), temInteira: r => { const m = busca(localDaSala(r)); return !!m && !onde(m.id).longe && !(separando && ult.id === m.id); },
    estado: () => ({ aberta: !!ult && !$('#ouve').hidden, id: ult?.id, tocando, ocupado: !!gravando || !!cortando || revisao.aberta() || corrigindo }), acordaSom() { ligaSom(); ctx.resume().catch(() => {}); }, cala(sim) { mudoSala = sim; geralNo?.gain.setTargetAtTime(forcaGeral(), ctx.currentTime, .015); }, para() { espera = false; pausa(); botaoToca('Tocar'); laco = lacoDaSala = null; tomPedido = ''; contaLaco(); }, mostraSala: () => mostraArea('sala'),
    async abre(r) { const id = localDaSala(r); if (id && ult?.id === id && !$('#ouve').hidden) return; aba = 'letra'; /* no ensaio, todos acompanham a cifra */ if (id && busca(id)) return abreDaLista(id); const vem = fila.find(i => i.link?.codigo === r.link && i.estado !== 'erro'); if (vem) { if (vem.ouve) return ouvir(vem.ouve, vem.pronto).catch(e => console.warn(e)); vem.abre = true; if (!$('#ouve').hidden) vaiParaLista(); return; } fila = fila.filter(i => i.link?.codigo !== r.link); if (!$('#ouve').hidden) vaiParaLista(); let da; if (r.privada) try { da = await sala.baixa(r.link); } catch (e) { console.warn(e); return alerta('Não consegui abrir a música da sala agora. Tente de novo.'); } await recebe(r.link, da?.chave ? da : null); },
    temPortal, portal: () => pedeAcesso('portal'), dizPortal: explica, separa: separaFicha, desenhaFicha: (f, tom) => { const de = tomDaCifra(f.cifra || ''), n = de && numeroDaNota(notaDoTom(tom)) >= 0 ? numeroDaNota(notaDoTom(tom)) - numeroDaNota(notaDoTom(de)) + (/m(?!aj)/.test(de) && !/^[A-G][#b]?m/.test(tom) ? -3 : 0) : 0; return linhasDaFicha(f, n).map(l => desenhaLinha(l, cria)); },
    // Em que pé está a música que saiu de uma ficha: na fila, separando, com erro ou pronta
    andamento(id) { const i = fila.find(f => f.id === id); return !i ? busca(id) ? 'pronta' : '' : i.estado === 'erro' ? 'erro' : i.estado === 'espera' ? 'Na fila para separar' : `${i.fase || 'Separando'}${i.feito == null ? '' : `: ${Math.round(i.feito * 100)}%`}`; },
    comFicha: f => { const t = liso(f.titulo), a = liso(f.artista); return musicas().find(m => !fila.some(i => i.id === m.id) && (m.folha?.id === f.id || t.length > 2 && liso(m.nome) === t && (!a || !liso(m.artista) || a.includes(liso(m.artista)) || liso(m.artista).includes(a))) && !m.privada); },
    poeFicha(id, f) { const m = busca(id); if (m && !(m.folha?.id === f.id && m.folha.cifra === f.cifra && m.folha.letra === f.letra)) { anota({ ...m, folha: f, salva: 0 }); if (ult?.id === id) { ult = busca(id); pintaLetra(); } return true; } },
    dizCifra(frase) { if (aba === 'letra' && vendoFolha() && ($('#linhas .fAssina')?.textContent || '') !== frase) pintaLetra(); },
    async sobe(id, passo) {
      await temposDaFolha(id).catch(e => console.warn(e));
      const m = busca(id), mix = mixDaLista(m), posta = await fazPrivado({ mix, signal: new AbortController().signal, musica: () => busca(id), trilhas: () => preparaTrilhas(id, false, true), antes: () => descobre(id), passo });
      return { ...posta, de: m.corte?.[0] || 0, tom: mix.semitons, vel: mix.vel, mix: { v: mix.volumes, fora: mix.fora, iso: mix.isoladas, ganho: mix.extras || m.extras || {}, marca: ult?.id === id ? marcaDaqui() : marcaDaqui(Object.fromEntries((m.jeito?.fora || []).map(x => [x, false])), m.volumes || {}, x => m.jeito?.[x === 'metro' ? 'clique' : 'guia']) } };
    },
  });
  $('#abaEstudo').onclick = () => mostraArea('estudo', false); $('#abaSala').onclick = () => { mostraArea('sala', false); if (!sala.dentro()) sala.busca(); }; if (sala.convite()) mostraArea('sala');
}

fazendo(() => rodando && atual && !atual.link ? `Separando ${doisNomes(atual)}` : tocando ? `${naSala() ? 'Na sala de ensaio, ouvindo' : 'Ouvindo'} ${doisNomes(ult)}` : '');
await varre(); await venceu();
// O que ficou pela metade continua sozinho, da parte em que parou. Se nenhum modo coube na memória, espera a pessoa pedir
if (!ocupado && !convidado()) for (const { feitas, levou, ...p } of pendentes()) fila.push({ ...p, estado: semModo ? 'erro' : 'espera', erro: SEM_MEMORIA, abre: false });
const codigoDoLink = new URLSearchParams(location.search).get('m'), continua = () => { if (!rodando && !semModo && fila.some(i => i.amostras)) { alerta(CONTINUA); setTimeout(andaFila, 1500); } };
pintaLista(); arrumaNomes(); if (codigoDoLink) recebe(codigoDoLink).finally(continua); else continua(); // a música do link passa na frente
const pedida = /^#abre=([\w-]+)$/.exec(location.hash)?.[1]; // veio da tela Repertórios, para abrir uma música já separada
if (pedida) { history.replaceState(history.state, '', location.pathname + location.search); $('#musicas').querySelector(`[data-id="${pedida}"] .abre`)?.click(); }
document.documentElement.dataset.pronto = '1'; if (LEVE) navigator.storage?.persist?.().catch(() => {}); confereSom().catch(e => console.warn(e)); drive?.comeca(); enxugaDepois(5000);
if (quemSou()?.tipo === 'adm') import('./ajudantetela.js').then(a => a.comeca({ cria, botao, folha, avisa, quem: quemSou, poeNaFila, separa: separaFicha, sala })).catch(e => console.warn(e)); // Puxar do meu PC: só o ADM carrega. Sem esta linha, a função inteira some do app
navigator.serviceWorker?.register('sw.js').catch(e => console.warn(e)); // abre o app sem internet
