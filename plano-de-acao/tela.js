(function () {
  'use strict';
  const { $, el } = Base, P = Plano, CHAVE = 'plano-de-acao';
  let plano = P.abrir(JSON.stringify(Base.ler(CHAVE))).plano || { titulo: '', itens: [] };
  let proximo = plano.itens.length + 1, avisou = false, editando = null, sujo = false, eExemplo = false;

  function guardar() {
    if (Base.guardar(CHAVE, JSON.parse(P.salvar(plano))) || avisou) return;
    avisou = true;
    Base.recado('O navegador não deixou guardar. Use "Salvar plano" antes de fechar.');
  }
  const temTrabalho = () => !eExemplo && !!(plano.itens.length || plano.titulo.trim());
  const mudou = () => { eExemplo = false; guardar(); mostrar(); };

  // ---------- Lista ----------
  function campo(nome, valor, classe) {
    return el('div', { class: classe }, el('dt', {}, nome), el('dd', { class: valor ? null : 'falta' }, valor || 'definir'));
  }
  function linha(x, i, dia) {
    const p = P.prazo(x, dia), feito = x.situacao === 'feito', idTitulo = 'p' + x.id;
    return el('li', { class: `item ${feito ? 'feito' : i === 0 ? 'primeiro' : ''}` },
      el('div', { class: 'placar' }, el('div', { class: 'ordem' }, feito ? 'Feito' : i === 0 ? 'Comece aqui' : `${i + 1}º`), el('div', { class: 'total', 'aria-label': `Nota GUT ${P.pontos(x)}` }, P.pontos(x)),
        ['g', 'u', 't'].map((k) => el('div', { class: 'nota-gut', role: 'img', 'aria-label': `${P.GUT[k][0]} ${x[k]} de 5: ${P.GUT[k][2][x[k] - 1]}`, title: `${P.GUT[k][0]} ${x[k]}: ${P.GUT[k][2][x[k] - 1]}` }, k.toUpperCase(), [1, 2, 3, 4, 5].map((n) => el('i', { class: n <= x[k] ? 'cheio' : null }))))),
      el('div', { class: 'corpo' },
        el('div', { class: 'cima' }, el('h2', { id: idTitulo }, x.problema),
          el('div', { class: 'linha' },
            el('select', { 'aria-label': 'Situação de ' + x.problema, 'data-id': x.id, onchange: (e) => { x.situacao = e.target.value; mudou(); document.querySelector(`select[data-id="${x.id}"]`).focus(); } }, Object.entries(P.SITUACAO).map(([v, t]) => el('option', { value: v, selected: v === x.situacao }, t))),
            el('button', { type: 'button', 'aria-describedby': idTitulo, onclick: () => abrirFicha(x) }, 'Editar'),
            el('button', { type: 'button', class: 'perigo', 'aria-describedby': idTitulo, onclick: () => excluir(x) }, 'Excluir'))),
        el('dl', { class: 'w' },
          campo('O quê', x.oque, 'acao'), campo('Quem', x.quem),
          el('div', {}, el('dt', {}, 'Quando'), el('dd', { class: x.quando ? null : 'falta' }, x.quando ? [P.dataBr(x.quando), ' '] : 'definir', !x.quando || feito ? null : el('span', { class: 'selo ' + p.tipo }, p.texto))),
          campo('Quanto', x.quanto === null ? '' : x.quanto === 0 ? 'Sem custo' : P.dinheiro(x.quanto)), campo('Por quê', x.porque, 'acao'), campo('Onde', x.onde),
          campo('Como', x.como, 'como'))));
  }
  function mostrar() {
    const dia = P.hoje(), r = P.resumo(plano.itens, dia), ordem = P.ordenar(plano.itens);
    if ($('titulo').value !== plano.titulo) $('titulo').value = plano.titulo;
    $('titulo-impresso').textContent = plano.titulo || 'Plano de ação';
    $('data-impressa').textContent = 'Impresso em ' + P.dataBr(dia);
    $('vazio').hidden = r.total > 0;
    $('resumo').hidden = !r.total;
    const dado = (nome, valor, extra, classe) => el('div', { class: classe }, el('dt', {}, nome), el('dd', { class: 'numerao' }, valor, extra && el('small', {}, ' ' + extra)));
    $('resumo').replaceChildren(dado('Em aberto', r.abertos), dado('Atrasados', r.atrasados, '', r.atrasados ? 'atraso' : null), dado('Feitos', r.feitos),
      dado('Custo total', P.dinheiro(r.custo), [r.feitos && r.custoAberto !== r.custo ? `${P.dinheiro(r.custoAberto)} ainda em aberto` : '', r.semCusto ? `${r.semCusto} sem valor definido` : ''].filter(Boolean).join(', ')));
    $('lista').replaceChildren(...ordem.map((x, i) => linha(x, i, dia)));
    for (const b of ['imprimir', 'csv', 'salvar']) $(b).disabled = !r.total;
  }

  // ---------- Desfazer ----------
  function oferecerDesfazer(texto, voltar) {
    $('desfazer').replaceChildren(el('span', {}, texto),
      el('button', { type: 'button', onclick: () => { voltar(); fecharDesfazer(); mudou(); $('novo').focus(); Base.recado('Pronto, voltou como estava.'); } }, 'Desfazer'),
      el('button', { type: 'button', onclick: fecharDesfazer }, 'Fechar'));
    $('desfazer').hidden = false;
  }
  function fecharDesfazer() { $('desfazer').hidden = true; }
  function excluir(x) {
    const i = plano.itens.indexOf(x), curto = x.problema.length > 50 ? x.problema.slice(0, 48).trimEnd() + '…' : x.problema;
    plano.itens.splice(i, 1);
    mudou();
    oferecerDesfazer(`"${curto}" foi excluído.`, () => plano.itens.splice(i, 0, x)); // só o excluído volta: o que mudou depois fica
    $('desfazer').querySelector('button').focus();
  }
  function trocar(novo, recado) {
    const antes = temTrabalho() ? plano : null;
    plano = novo;
    proximo = Math.max(proximo, ...novo.itens.map((x) => x.id + 1)); // o plano antigo pode voltar: número não se repete
    mudou();
    if (antes) oferecerDesfazer(recado, () => { plano = antes; });
    else fecharDesfazer();
  }

  // ---------- Ficha ----------
  function abrirFicha(x) {
    editando = x;
    sujo = false;
    const v = x || { situacao: 'a-fazer', quanto: null };
    const erro = (k) => el('span', { class: 'msg-erro', id: 'erro-' + k });
    const texto = (k, dica, classe, tag = 'input') => el('label', { class: classe }, P.TEXTOS[k][0], ' ', el('small', {}, dica), el(tag, { name: k, value: v[k] || '', maxlength: P.TEXTOS[k][1], autocomplete: 'off', 'aria-describedby': 'erro-' + k, rows: tag === 'textarea' ? 2 : null }), erro(k));
    const nota = (k) => {
      const [nome, pergunta, sentidos] = P.GUT[k];
      return el('fieldset', { 'data-nota': k, 'aria-describedby': 'sentido-' + k },
        el('legend', {}, nome, el('small', {}, pergunta)),
        el('div', { class: 'escala' }, sentidos.map((s, i) => el('label', { title: s }, el('input', { type: 'radio', name: k, value: String(i + 1), checked: v[k] === i + 1, 'aria-label': `${i + 1}: ${s}` }), i + 1))),
        el('p', { class: 'sentido', id: 'sentido-' + k }), erro(k));
    };
    $('ficha').replaceChildren(
      el('h2', { id: 'titulo-janela' }, x ? 'Editar problema' : 'Novo problema'),
      texto('problema', 'o que está errado'),
      el('div', { class: 'notas' }, ['g', 'u', 't'].map(nota)),
      el('div', { class: 'cinco' },
        texto('oque', 'a ação', 'larga', 'textarea'), texto('porque', 'o motivo', 'larga', 'textarea'),
        texto('onde', 'lugar ou setor'), texto('quem', 'uma pessoa só'),
        el('label', {}, 'Quando ', el('small', {}, 'data limite'), el('input', { type: 'date', name: 'quando', value: v.quando || '', min: '1900-01-01', max: '9999-12-31', 'aria-describedby': 'erro-quando' }), erro('quando')),
        texto('como', 'o passo a passo', 'toda', 'textarea'),
        el('label', { class: 'larga' }, 'Quanto custa ', el('small', {}, 'em reais; 0 se não custa'), el('input', { name: 'quanto', inputmode: 'decimal', autocomplete: 'off', value: v.quanto === null ? '' : Base.decimal(v.quanto / 100), 'aria-describedby': 'erro-quanto' }), erro('quanto')),
        el('label', { class: 'larga' }, 'Situação', el('select', { name: 'situacao' }, Object.entries(P.SITUACAO).map(([a, b]) => el('option', { value: a, selected: a === v.situacao }, b))))),
      el('div', { class: 'pe' }, el('output', { id: 'conta' }), el('button', { type: 'button', onclick: fecharFicha }, 'Cancelar'), el('button', { type: 'submit', class: 'principal' }, x ? 'Guardar mudanças' : 'Colocar no plano')));
    atualizarNotas();
    $('janela').showModal();
    $('janela').scrollTop = 0;
    $('ficha').elements.problema.focus();
  }
  function atualizarNotas() {
    const notas = ['g', 'u', 't'].map((k) => {
      const n = Number($('ficha').elements[k].value);
      $('sentido-' + k).textContent = n ? P.GUT[k][2][n - 1] : 'toque numa nota';
      return n;
    });
    $('conta').textContent = notas.every(Boolean) ? `${notas.join(' × ')} = ${notas[0] * notas[1] * notas[2]}` : 'Faltam notas';
  }
  function fecharFicha() {
    if (sujo && !confirm('Fechar sem guardar o que você escreveu?')) return;
    $('janela').close();
  }
  $('janela').addEventListener('cancel', (e) => { e.preventDefault(); fecharFicha(); });
  function limparErro(k) {
    (document.querySelector(`[data-nota="${k}"]`) || $('ficha').elements[k]).setAttribute('aria-invalid', 'false');
    if ($('erro-' + k)) $('erro-' + k).textContent = '';
  }
  $('ficha').addEventListener('input', (e) => { sujo = true; limparErro(e.target.name); atualizarNotas(); });
  $('ficha').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = $('ficha').elements, dados = Object.fromEntries(['problema', 'g', 'u', 't', 'oque', 'porque', 'onde', 'quem', 'quando', 'como', 'quanto', 'situacao'].map((k) => [k, f[k].value]));
    const { item, erros } = P.validar(dados);
    // Data digitada pela metade chega vazia: só o navegador sabe que ela existe.
    if (f.quando.validity.badInput || f.quando.validity.rangeUnderflow || f.quando.validity.rangeOverflow) erros.quando = 'Data incompleta ou que não existe. Confira dia, mês e ano.';
    let primeiro = null;
    for (const k of Object.keys(dados)) {
      const grupo = document.querySelector(`[data-nota="${k}"]`), alvo = grupo || f[k];
      alvo.setAttribute('aria-invalid', String(!!erros[k]));
      if ($('erro-' + k)) $('erro-' + k).textContent = erros[k] || '';
      if (erros[k]) primeiro ??= grupo ? grupo.querySelector('input') : f[k];
    }
    if (primeiro) return primeiro.focus();
    if (!editando && plano.itens.length >= P.MAXIMO) return Base.recado(`O plano chegou ao limite de ${P.MAXIMO} problemas.`);
    const id = editando ? editando.id : proximo++;
    if (editando) Object.assign(editando, item);
    else plano.itens.push({ ...item, id });
    // Desfazer uma exclusão antiga apagaria esta mudança.
    fecharDesfazer();
    $('janela').close();
    mudou();
    const s = document.querySelector(`select[data-id="${id}"]`);
    s.focus({ preventScroll: true });
    s.closest('.item').scrollIntoView({ block: 'nearest' });
    Base.recado(editando ? 'Mudanças guardadas.' : `Entrou em ${P.ordenar(plano.itens).findIndex((y) => y.id === id) + 1}º lugar.`);
  });

  // ---------- Botões ----------
  $('novo').addEventListener('click', () => abrirFicha(null));
  $('titulo').addEventListener('input', () => { plano.titulo = $('titulo').value; eExemplo = false; guardar(); $('titulo-impresso').textContent = plano.titulo || 'Plano de ação'; });
  $('exemplo').addEventListener('click', () => {
    if (temTrabalho() && !confirm('Trocar o seu plano pelo exemplo?')) return;
    trocar(P.exemplo(P.hoje()), 'Seu plano saiu para dar lugar ao exemplo.');
    eExemplo = true;
  });
  $('limpar').addEventListener('click', () => {
    if ((plano.itens.length || plano.titulo) && !confirm(`Apagar o plano inteiro (${plano.itens.length} ${plano.itens.length === 1 ? 'problema' : 'problemas'})?`)) return;
    trocar({ titulo: '', itens: [] }, 'O plano foi apagado.');
    Base.esquecer(CHAVE);
  });
  const nome = () => Base.nomeArquivo('plano ' + plano.titulo, 'plano-de-acao');
  $('imprimir').addEventListener('click', () => print());
  $('csv').addEventListener('click', () => Base.baixar(nome() + '.csv', P.csv(plano.itens, P.hoje()), 'text/csv;charset=utf-8'));
  $('salvar').addEventListener('click', () => Base.baixar(nome() + '.json', P.salvar(plano), 'application/json'));
  $('abrir').addEventListener('click', () => $('arquivo').click());
  $('arquivo').addEventListener('change', async () => {
    const f = $('arquivo').files[0];
    $('arquivo').value = '';
    if (!f) return;
    const r = f.size > 5e6 ? { erro: 'Arquivo grande demais para ser um plano salvo aqui.' } : P.abrir(await f.text());
    if (r.erro) return Base.recado(r.erro);
    if (temTrabalho() && !confirm('Trocar o plano da tela pelo do arquivo?')) return;
    trocar(r.plano, 'O plano anterior saiu da tela.');
  });
  $('regua').append(el('table', {}, el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Nota'), Object.values(P.GUT).map(([n]) => el('th', { scope: 'col' }, n)))),
    el('tbody', {}, [5, 4, 3, 2, 1].map((n) => el('tr', {}, el('th', { scope: 'row' }, n), Object.values(P.GUT).map(([, , s]) => el('td', {}, s[n - 1])))))));

  // Virou o dia com a página aberta, ou o plano mudou em outra aba.
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('janela').open) mostrar(); });
  addEventListener('beforeprint', mostrar);
  addEventListener('storage', (e) => {
    if (e.key !== '30f:' + CHAVE || $('janela').open) return;
    plano = P.abrir(JSON.stringify(Base.ler(CHAVE))).plano || { titulo: '', itens: [] };
    proximo = plano.itens.length + 1;
    fecharDesfazer();
    mostrar();
  });
  mostrar();
})();
