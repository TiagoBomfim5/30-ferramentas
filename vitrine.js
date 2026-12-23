(function () {
  'use strict';
  const { $ } = Base, itens = [...document.querySelectorAll('.quadro li')], botoes = [...document.querySelectorAll('[data-tema]')];
  const simples = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  let tema = '';
  const filtrar = () => {
    const termos = simples($('busca').value).split(/\s+/).filter(Boolean);
    let n = 0;
    for (const i of itens) {
      const t = simples(i.textContent), ok = (!tema || i.dataset.temaItem === tema) && termos.every((x) => t.includes(x));
      i.hidden = !ok;
      n += ok;
    }
    for (const g of document.querySelectorAll('.grupo')) g.hidden = !g.querySelector('li:not([hidden])');
    $('nada').hidden = n > 0;
    $('conta').textContent = n === itens.length ? '' : n === 1 ? '1 ferramenta' : `${n} ferramentas`;
  };
  $('busca').addEventListener('input', filtrar);
  for (const b of botoes) b.addEventListener('click', () => {
    tema = b.dataset.tema;
    for (const x of botoes) x.setAttribute('aria-pressed', String(x === b));
    filtrar();
  });
})();
