/* O botão e o gesto de voltar do Android. Sem isto, voltar com uma música aberta fecha o app. Aqui, cada tela aberta por cima da lista ganha um lugar no histórico, e voltar fecha só a de cima.
   As janelas (dialog) ficam de fora: o Android já fecha cada uma sozinho. O iPhone não tem esse botão e segue como estava.
   camadas: de baixo para cima, [{ aberta(), fecha() }] */
export const ANDROID = /Android/.test(globalThis.navigator?.userAgent || '');
export function voltar(camadas, { janela = globalThis, liga = ANDROID } = {}) {
  if (!liga) return () => {}; const { history } = janela, quantas = () => camadas.filter(c => c.aberta()).length;
  let n = history.state?.camada || 0, indo = false; // n: quantos lugares já estão no histórico. indo: o app mesmo está voltando, porque a pessoa fechou pela tela
  function confere() {
    if (indo) return; const quer = quantas(); if (quer < n) { indo = true; history.go(quer - n); return; }
    if (quer > n && janela.navigator.userActivation?.hasBeenActive === false) return; // sem um toque antes, o Chrome pula este lugar
    while (n < quer) history.pushState({ camada: ++n }, '');
  }
  janela.addEventListener('popstate', () => {
    n = history.state?.camada || 0; if (indo) { indo = false; return confere(); }
    for (let k = camadas.length - 1, tem = quantas(); k >= 0 && tem > n; k--) if (camadas[k].aberta()) { camadas[k].fecha(); tem--; }
    setTimeout(confere, 60);
  });
  janela.addEventListener('click', () => setTimeout(confere, 0)); confere(); return confere;
}
