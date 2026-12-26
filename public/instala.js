// Instalar o app na tela do celular. No Android, o navegador entrega um convite e o botão o abre; sem o convite, o botão mostra o caminho pelo menu. O iPhone não tem convite, só o caminho
{
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1), android = /Android/.test(navigator.userAgent);
  const instalado = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const CAMINHO = ios
    ? 'Toque em Compartilhar (no Safari mais novo, fica dentro dos três pontinhos) e depois em Adicionar à Tela de Início. No iPhone, o app instalado começa sem músicas: antes, toque nos três pontos de cada música daqui e em Salvar e, no app, em Abrir pronta. Com o Google Drive ligado, elas aparecem sozinhas quando você entra.'
    : 'Abra o menu do navegador, nos três pontinhos, e toque em Instalar app ou Adicionar à tela inicial. Se não aparecer, abra este endereço no Chrome.';
  let convite = null; addEventListener('beforeinstallprompt', e => { if (!android) return; e.preventDefault(); convite = e; });
  document.addEventListener('DOMContentLoaded', () => {
    const b = document.querySelector('#instala'), diz = document.querySelector('#comoInstala'); if (instalado || !(ios || android)) return;
    b.textContent = `Baixar app para ${ios ? 'iPhone' : 'Android'}`; b.hidden = false;
    b.onclick = async () => {
      if (convite) { const c = convite; convite = null; try { await c.prompt(); return; } catch (e) { console.warn(e); } }
      diz.textContent = CAMINHO; diz.hidden = !diz.hidden;
    };
    addEventListener('appinstalled', () => { b.hidden = true; diz.textContent = 'Pronto. O Ensaio RBK está na tela do seu celular.'; diz.hidden = false; });
  });
}
