// Tema claro ou escuro. Roda antes de a tela aparecer, para ela não piscar na cor errada. A escolha fica neste aparelho.
{
  const raiz = document.documentElement, CORES = { claro: '#ffffff', escuro: '#1c1c1f' };
  const poe = t => {
    raiz.dataset.tema = t; document.querySelector('[name=theme-color]').content = CORES[t];
    const b = document.querySelector('#tema'); if (b) { b.title = t === 'claro' ? 'Usar o tema escuro' : 'Usar o tema claro'; b.setAttribute('aria-label', b.title); }
  };
  let salvo; try { salvo = localStorage.getItem('ensaio-tema'); } catch {}
  poe(salvo === 'claro' ? 'claro' : 'escuro');
  document.addEventListener('DOMContentLoaded', () => {
    poe(raiz.dataset.tema);
    document.querySelector('#tema').onclick = () => { const t = raiz.dataset.tema === 'claro' ? 'escuro' : 'claro'; poe(t); try { localStorage.setItem('ensaio-tema', t); } catch {} };
  });
  addEventListener('storage', e => { if (e.key === 'ensaio-tema' && CORES[e.newValue]) poe(e.newValue); }); // outra aba trocou
}
