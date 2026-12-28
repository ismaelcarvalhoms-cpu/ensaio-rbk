// O relógio da música com o app fora da tela. O navegador atrasa os relógios de uma página escondida, mas não os de um ajudante.
let t = 0; onmessage = ({ data }) => { clearInterval(t); if (data) t = setInterval(() => postMessage(0), data); };
