(function () {
  'use strict';
  const { $, el } = Base, medir = Desenho.medirNaTela;
  const CHAVE = 'pareto';
  let r = null, espera;

  function guardar() {
    const ok = Base.guardar(CHAVE, { texto: $('lista').value, titulo: $('titulo').value, maximo: $('maximo').value });
    if (!ok) Base.recado('O navegador não deixou guardar a lista. Ela some ao fechar a página.');
  }
  function desenharNaTela() {
    if (!r?.total) return;
    const largura = Math.max(280, Math.floor($('grafico').clientWidth));
    $('grafico').replaceChildren(Desenho.svg(Pareto.desenhar(r, { largura, medir })));
  }
  function atualizar() {
    const lido = Pareto.ler($('lista').value), soma = lido.itens.reduce((s, x) => s + x.qtd, 0);
    const erros = lido.erros.slice(0, 5).map((e) => el('li', {}, e.texto));
    if (lido.erros.length > 5) erros.push(el('li', {}, `E mais ${lido.erros.length - 5} linhas com problema.`));
    $('erros').hidden = !erros.length;
    $('erros').replaceChildren(...(erros.length ? [el('ul', {}, erros)] : []));
    $('lista').setAttribute('aria-invalid', String(!!erros.length));
    r = erros.length ? null : Pareto.analisar(lido.itens, Number($('maximo').value));
    const plural = (n, um, varios) => `${Pareto.qtd(n)} ${n === 1 ? um : varios}`;
    $('leitura').textContent = erros.length || !lido.itens.length ? '' : lido.comQuantidade
      ? `${plural(lido.itens.length, 'motivo', 'motivos')}, soma ${Pareto.qtd(soma)}` + (lido.cabecalho ? ' (pulei o cabeçalho)' : '')
      : `${plural(lido.linhas, 'ocorrência', 'ocorrências')}, ${plural(lido.itens.length, 'motivo', 'motivos')}`;
    const tem = !!r?.total;
    $('saida').hidden = !tem;
    $('vazio').hidden = tem;
    if (!tem) {
      const texto = erros.length ? 'Corrija as linhas apontadas e o gráfico aparece aqui.' : lido.itens.length ? 'Todas as quantidades são zero. Coloque ao menos uma maior que zero para haver o que comparar.' : 'Cole sua lista e o gráfico aparece aqui, com o que resolver primeiro.';
      return $('vazio').replaceChildren(el('p', {}, texto));
    }
    const f = Pareto.frase(r);
    $('frase').replaceChildren(el('h2', {}, f.titulo), el('p', {}, f.detalhe));
    $('zerados').hidden = !r.zerados.length;
    $('zerados').textContent = `Com zero, fora do gráfico: ${r.zerados.join(', ')}.`;
    $('tabela').replaceChildren(el('table', {},
      el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Motivo'), ['Quantidade', '% do total', 'Acumulado'].map((t) => el('th', { scope: 'col', class: 'num' }, t)))),
      el('tbody', {}, r.todos.map((x) => el('tr', { class: x.prioridade ? 'foco' : 'depois' }, el('td', {}, x.motivo), [Pareto.qtd(x.qtd), Pareto.pct(x.parte), Pareto.pct(x.acumulado)].map((t) => el('td', { class: 'num' }, t)))))));
    desenharNaTela();
  }

  $('lista').addEventListener('input', () => { clearTimeout(espera); espera = setTimeout(() => { atualizar(); guardar(); }, 150); });
  $('maximo').addEventListener('change', () => { atualizar(); guardar(); });
  $('titulo').addEventListener('input', guardar);
  $('exemplo').addEventListener('click', () => {
    const atual = $('lista').value.trim();
    if (atual && atual !== Pareto.EXEMPLO.texto && !confirm('Trocar a sua lista pelo exemplo? A lista atual será apagada.')) return;
    $('lista').value = Pareto.EXEMPLO.texto;
    $('titulo').value = Pareto.EXEMPLO.titulo;
    atualizar();
    guardar();
    if (matchMedia('(max-width: 860px)').matches) $('saida').scrollIntoView({ block: 'start' });
  });
  $('limpar').addEventListener('click', () => {
    if (($('lista').value.trim() || $('titulo').value.trim()) && !confirm('Apagar a lista e o título?')) return;
    clearTimeout(espera);
    $('lista').value = $('titulo').value = '';
    $('maximo').value = '8';
    Base.esquecer(CHAVE);
    atualizar();
    $('lista').focus();
  });
  const nome = () => Base.nomeArquivo($('titulo').value ? 'pareto ' + $('titulo').value : 'pareto', 'pareto');
  $('png').addEventListener('click', async () => {
    try {
      Base.baixar(nome() + '.png', await Desenho.png(Pareto.desenhar(r, { largura: 1200, medir, titulo: $('titulo').value, completo: true })));
    } catch {
      Base.recado('Não consegui gerar a imagem. Diminua o número de barras e tente de novo.');
    }
  });
  $('csv').addEventListener('click', () => Base.baixar(nome() + '.csv', Pareto.csv(r), 'text/csv;charset=utf-8'));

  const salvo = Base.ler(CHAVE);
  if (salvo && typeof salvo.texto === 'string') {
    $('lista').value = salvo.texto;
    $('titulo').value = String(salvo.titulo ?? '');
    $('maximo').value = salvo.maximo;
    if ($('maximo').selectedIndex < 0) $('maximo').value = '8';
  }
  atualizar();
  document.fonts.ready.then(desenharNaTela);
  let larguraAntes = 0;
  new ResizeObserver(([e]) => { const l = Math.floor(e.contentRect.width); if (l && l !== larguraAntes) { larguraAntes = l; desenharNaTela(); } }).observe($('grafico'));
})();
