(function () {
  'use strict';
  const { el, $, recado, baixar } = Base;
  const P = Planilha;
  const POR_PAGINA = 40;
  let leitura = null, tab = null, analise = [], res = null, escolhas = {}, info = {}, visiveis = [], pagina = 0, mudou = false, doExemplo = false;
  const mil = (n) => n.toLocaleString('pt-BR');
  const plural = (n, um, varios) => `${mil(n)} ${n === 1 ? um : varios}`;

  const RECUSA = {
    xlsx: 'Este arquivo é do Excel (.xlsx) e eu só leio CSV. Siga os passos abaixo para salvar em CSV.',
    xls: 'Este arquivo é do Excel antigo (.xls) e eu só leio CSV. Siga os passos abaixo para salvar em CSV.',
    binario: 'Este arquivo não é uma tabela em texto. Abra no programa dele e salve em CSV.',
  };
  function erro(texto, { xlsx = false, colado = false } = {}) {
    $('erro').hidden = !texto;
    $('erro').textContent = texto || '';
    $('colado').setAttribute('aria-invalid', String(colado));
    if (xlsx) $('xlsx').open = true;
  }

  async function abrir(arquivo) {
    if (!arquivo || !podeTrocar()) return;
    if (arquivo.size > 40e6) return erro('Arquivo com mais de 40 MB. Divida em partes menores.');
    let d;
    try { d = P.decodificar(await arquivo.arrayBuffer()); } catch (e) { return erro(RECUSA[e.message] || 'Não consegui ler este arquivo. Tente salvar de novo em CSV.', { xlsx: /^xls/.test(e.message) }); }
    carregar(d.texto, { nome: arquivo.name, codificacao: d.codificacao });
  }
  const podeTrocar = () => !mudou || confirm('Trocar a lista? As escolhas feitas nesta serão perdidas.');

  function carregar(texto, de) {
    const l = P.lerTabela(texto);
    if (!l.linhas.length) return erro('Não achei nenhuma linha. Copie a tabela com os títulos e cole aqui.', { colado: !de.codificacao });
    if (l.linhas.length > 200000) return erro('São mais de 200 mil linhas. Divida em partes menores.');
    if (l.linhas.length === 1 && P.pareceTitulo(l.linhas[0])) return erro('Só veio uma linha. Copie a tabela inteira, com os títulos e os dados.', { colado: !de.codificacao });
    erro('');
    leitura = l; info = de; escolhas = { colunas: {} }; pagina = 0; mudou = false; doExemplo = false;
    $('tem-titulo').checked = P.pareceTitulo(l.linhas[0]);
    $('so-mudam').checked = true;
    tab = P.montar(l, $('tem-titulo').checked);
    $('resultado').hidden = false;
    $('entrada').hidden = true;
    recalcular();
    scrollTo(0, 0);
  }

  function recalcular() {
    res = P.limpar(tab, escolhas);
    analise = P.analisar(tab, escolhas, (k) => res.tira && res.igualA[k] >= 0);
    desenharPlacar();
    desenharConsertos();
    filtrar();
  }

  function desenharPlacar() {
    let total = 0, feitos = 0;
    for (const c of analise) {
      for (const x of c.consertos) { total += x.quantos; if (x.marcado) feitos += x.quantos; }
      for (const a of c.avisos) { total += a.quantos; if (a.id === 'vazia' && coluna(c.c).marcados.vazio && coluna(c.c).preencher) feitos += a.quantos; }
    }
    total += res.repetidas + res.titulosTortos;
    if (escolhas.repetidas) feitos += res.repetidas;
    if (escolhas.titulos) feitos += res.titulosTortos;
    const n = tab.linhas.length, ficam = n - (escolhas.repetidas ? res.repetidas : 0);
    const item = (v, t, c) => el('p', { class: c }, el('b', {}, v), t);
    $('placar').replaceChildren(item(mil(total), total === 1 ? 'problema achado' : 'problemas achados'), item(mil(feitos), feitos === 1 ? 'resolvido' : 'resolvidos', 'feito'), item(mil(total - feitos), 'para você olhar', total - feitos ? 'falta' : null), item(ficam === n ? mil(n) : `${mil(n)} \u2192 ${mil(ficam)}`, n === 1 ? 'linha' : 'linhas'));
    const sep = { ';': 'ponto e vírgula', ',': 'vírgula', '\t': 'tabulação' }[leitura.separador] || leitura.separador;
    $('ficha').textContent = [info.nome, plural(tab.nomes.length, 'coluna', 'colunas'), info.codificacao && `acentos em ${info.codificacao}`, `separado por ${sep}`].filter(Boolean).join(', ') + '.';
    const avisos = [];
    if (leitura.aspaAberta) avisos.push(`Tem uma aspa aberta e nunca fechada na linha ${mil(leitura.aspaAberta)}: dali em diante tudo virou uma célula só. Corrija na planilha e abra de novo.`);
    if (leitura.brancas) avisos.push(`${plural(leitura.brancas, 'linha em branco ficou', 'linhas em branco ficaram')} de fora.`);
    if (tab.desiguais) avisos.push(`${plural(tab.desiguais, 'linha tem', 'linhas têm')} menos células que as outras. Completei com célula vazia.`);
    $('aviso-arquivo').hidden = !avisos.length;
    $('aviso-arquivo').textContent = avisos.join(' ');
  }

  const coluna = (c) => { const e = (escolhas.colunas[c] ||= {}); e.marcados ||= {}; return e; };
  const mudar = (f) => { f(); mudou = true; recalcular(); };
  /** Espaço sobrando não se vê: vira um ponto. */
  const comPontos = (v) => v.split(/(^[ \t\u00a0]+|[ \t\u00a0]+$|[ \t\u00a0]{2,}|\u00a0)/).filter(Boolean).map((p) => (/^[ \t\u00a0]+$/.test(p) ? el('span', { class: 'ponto', title: 'espaço' }, '\u00b7'.repeat(p.length)) : p));

  function caixa(id, titulo, quantos, marcado, aoMudar, amostra) {
    return el('label', { class: 'conserto', for: id }, el('input', { type: 'checkbox', id, checked: marcado, onchange: (e) => mudar(() => aoMudar(e.target.checked)) }), el('span', {}, titulo), el('b', {}, mil(quantos)),
      amostra && el('span', { class: 'amostra' }, el('del', {}, comPontos(amostra[0])), ' \u2192 ', amostra[1] === '' ? 'vazio' : el('ins', {}, amostra[1])));
  }
  function escolha(c, campo, rotulo, opcoes, pede) {
    const id = `e-${c}-${campo}`, valor = coluna(c)[campo] || '';
    return el('label', { class: 'escolha' + (pede && !valor ? ' pede' : ''), for: id }, rotulo, el('select', { id, onchange: (e) => mudar(() => { coluna(c)[campo] = e.target.value || undefined; if (e.target.value && ['ordem', 'seculo'].includes(campo)) coluna(c).marcados.data = true; if (e.target.value && campo === 'decimal') coluna(c).marcados.numero = true; }) },
      opcoes.map(([v, t]) => el('option', { value: v, selected: v === valor }, t))));
  }

  function desenharConsertos() {
    const foco = document.activeElement?.id;
    const geral = [];
    if (res.repetidas || escolhas.repetidas) geral.push(caixa('g-repetidas', 'Tirar linha repetida por inteiro (fica a primeira)', res.repetidas, !!escolhas.repetidas, (v) => { escolhas.repetidas = v; }));
    if (res.titulosTortos) geral.push(caixa('g-titulos', 'Tirar espaço sobrando dos títulos', res.titulosTortos, !!escolhas.titulos, (v) => { escolhas.titulos = v; }));
    $('geral').replaceChildren(...geral);

    const comProblema = [], limpas = [];
    for (const c of analise) {
      const tipo = el('select', { 'aria-label': `Tipo da coluna ${c.nome}`, id: `t-${c.c}`, onchange: (e) => mudar(() => { escolhas.colunas[c.c] = { tipo: e.target.value, marcados: {} }; }) }, Object.entries(P.TIPOS).map(([v, t]) => el('option', { value: v, selected: v === c.tipo }, t)));
      const topo = el('div', { class: 'coluna-topo' }, el('h3', {}, c.nome), tipo);
      if (!c.consertos.length && !c.avisos.length && !c.o.mostrarOrdem) { limpas.push(el('div', { class: 'coluna limpa' }, topo)); continue; }
      const e = coluna(c.c), partes = [topo];
      for (const x of c.consertos) {
        partes.push(caixa(`c-${c.c}-${x.id}`, x.titulo, x.quantos, x.marcado, (v) => { e.marcados[x.id] = v; }, x.amostras[0]));
        if (x.id === 'caixa' && c.tipo === 'nome' && x.marcado) partes.push(escolha(c.c, 'caixa', 'Escrever como', [['', 'Maria da Silva'], ['alta', 'MARIA DA SILVA'], ['baixa', 'maria da silva']]));
        if (x.id === 'data' && x.marcado) partes.push(escolha(c.c, 'formato', 'Escrever como', [['', '25/12/2026'], ['iso', '2026-12-25']]));
      }
      const avisar = (a) => {
        const onde = `${a.quantos === 1 ? 'Linha' : 'Linhas'} ${a.linhas.map(mil).join(', ')}${a.quantos > a.linhas.length ? ` e mais ${mil(a.quantos - a.linhas.length)}` : ''}`;
        partes.push(el('p', { class: 'aviso' }, `${a.texto}: `, el('b', {}, mil(a.quantos)), el('small', {}, onde + (a.exemplo ? `. Exemplo: ${a.exemplo.slice(0, 40)}` : ''))));
      };
      for (const [mostra, id, campo, rotulo, opcoes] of [
        [c.o.mostrarOrdem, 'ordem', 'ordem', '03/04 aqui é', [['', 'Escolha você'], ['dma', '3 de abril (dia/mês)'], ['mda', '4 de março (mês/dia)']]],
        [c.o.temSeculo, 'seculo', 'seculo', 'Ano 26 aqui é', [['', 'Escolha você'], ['20', '2026'], ['19', '1926']]],
        [c.o.perguntarDecimal, 'decimal', 'decimal', '1.500 aqui é', [['', 'Escolha você'], ['br', 'mil e quinhentos'], ['us', 'um e meio']]],
      ]) if (mostra) { const a = c.avisos.find((x) => x.id === id); if (a) avisar(a); partes.push(escolha(c.c, campo, rotulo, opcoes, true)); }
      for (const a of c.avisos) {
        if (['ordem', 'seculo', 'decimal'].includes(a.id)) continue;
        avisar(a);
        if (a.id === 'vazia') partes.push(el('label', { class: 'escolha', for: `v-${c.c}` }, 'Preencher com', el('input', { id: `v-${c.c}`, value: e.preencher || '', placeholder: 'deixar vazia', onchange: (ev) => mudar(() => { e.preencher = ev.target.value.trim() || undefined; e.marcados.vazio = !!e.preencher; }) })));
      }
      comProblema.push(el('section', { class: 'coluna' }, ...partes));
    }
    if (limpas.length) comProblema.push(el('details', { class: 'limpas', open: !!$('colunas').querySelector('.limpas')?.open }, el('summary', {}, plural(limpas.length, 'coluna sem problema', 'colunas sem problema')), ...limpas));
    $('colunas').replaceChildren(...comProblema);
    if (foco) $(foco)?.focus({ preventScroll: true });

    const ids = analise.flatMap((c) => c.consertos.map((x) => x.marcado)).concat(res.repetidas ? !!escolhas.repetidas : [], res.titulosTortos ? !!escolhas.titulos : []);
    $('todos').hidden = !ids.length;
    $('todos').textContent = ids.every(Boolean) ? 'Desmarcar todos' : 'Marcar todos';
  }

  function marcarTodos(v) {
    for (const c of analise) for (const x of c.consertos) coluna(c.c).marcados[x.id] = v;
    escolhas.repetidas = escolhas.titulos = v;
    mudou = true;
    recalcular();
    // Só depois de consertar as células dá para saber quais linhas ficaram iguais.
  }
  $('todos').addEventListener('click', () => marcarTodos($('todos').textContent === 'Marcar todos'));

  const avisoDa = (k, c) => P.avisar(tab.linhas[k][c], analise[c].tipo, analise[c].o);
  function filtrar() {
    const so = $('so-mudam').checked;
    visiveis = [];
    for (let k = 0; k < tab.linhas.length; k++) if (!so || (res.tira && res.igualA[k] >= 0) || tab.linhas[k].some((v, c) => v !== res.linhas[k][c] || avisoDa(k, c))) visiveis.push(k);
    pagina = Math.min(pagina, Math.max(0, Math.ceil(visiveis.length / POR_PAGINA) - 1));
    desenharTabela();
  }

  function desenharTabela() {
    const corte = visiveis.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA);
    $('tabela').replaceChildren(
      el('thead', {}, el('tr', {}, el('th', { class: 'n' }, 'Linha'), tab.nomes.map((n) => el('th', { scope: 'col' }, n)))),
      el('tbody', {}, corte.length ? corte.map((k) => {
        const fora = res.tira && res.igualA[k] >= 0;
        return el('tr', { class: fora ? 'fora' : null }, el('td', { class: 'n' }, mil(tab.origem[k]), fora && ` igual à ${mil(tab.origem[res.igualA[k]])}`),
          tab.linhas[k].map((v, c) => {
            const novo = res.linhas[k][c], classe = v.length <= 20 && novo.length <= 20 ? 'curto' : null;
            if (fora) return el('td', { class: classe }, novo);
            if (novo !== v) return el('td', { class: classe }, v === '' ? null : el('del', {}, comPontos(v)), el('ins', {}, novo === '' ? 'vazio' : novo));
            const a = avisoDa(k, c);
            return el('td', { class: classe }, a ? el('mark', { title: P.AVISO[a] }, v) : v);
          }));
      }) : el('tr', {}, el('td', { colspan: tab.nomes.length + 1 }, 'Nenhuma linha muda por enquanto. Marque um conserto ou desmarque o filtro para ver a lista inteira.'))));
    const total = Math.max(1, Math.ceil(visiveis.length / POR_PAGINA));
    $('volta').hidden = $('avanca').hidden = total === 1;
    $('pagina').textContent = visiveis.length ? `${mil(pagina * POR_PAGINA + 1)} a ${mil(pagina * POR_PAGINA + corte.length)} de ${plural(visiveis.length, 'linha', 'linhas')}` : '';
    $('volta').disabled = pagina === 0;
    $('avanca').disabled = pagina >= total - 1;
    const g = $('nota-baixar'), formulas = P.gerarCsv(tab, res, { excel: true }).apostrofos;
    g.textContent = 'O botão do Excel protege zero à esquerda e número comprido, que o Excel costuma estragar ao abrir.' + (formulas ? ` ${plural(formulas, 'célula começa', 'células começam')} com = + - ou @ e vai com um apóstrofo na frente, para não rodar como fórmula.` : '');
  }
  const virar = (n) => { pagina += n; desenharTabela(); $('rolagem').scrollTop = 0; };
  $('volta').addEventListener('click', () => virar(-1));
  $('avanca').addEventListener('click', () => virar(1));
  $('so-mudam').addEventListener('change', () => { pagina = 0; filtrar(); });
  $('tem-titulo').addEventListener('change', () => { tab = P.montar(leitura, $('tem-titulo').checked); escolhas = { colunas: {} }; pagina = 0; recalcular(); });

  function salvar(excel) {
    const r = P.gerarCsv(tab, res, { excel });
    const nome = P.nomeArquivo((info.nome || 'planilha').replace(/\.\w+$/, ''), 'planilha');
    baixar(`${nome}-limpa.csv`, r.texto, 'text/csv;charset=utf-8');
    mudou = false;
    recado(`Baixado com ${plural(r.linhas, 'linha', 'linhas')}. O original não foi alterado.`);
  }
  $('baixar').addEventListener('click', () => salvar(true));
  $('baixar-comum').addEventListener('click', () => salvar(false));

  $('abrir').addEventListener('click', () => { $('arquivo').value = ''; $('arquivo').click(); });
  $('arquivo').addEventListener('change', () => abrir($('arquivo').files[0]));
  $('usar').addEventListener('click', () => ($('colado').value.trim() ? carregar($('colado').value, { nome: 'Lista colada' }) : erro('Cole a tabela antes. No Excel, selecione as células e aperte Ctrl+C.', { colado: true })));
  addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); $('entrada').classList.add('solta'); } });
  addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('entrada').classList.remove('solta'); });
  addEventListener('drop', (e) => { $('entrada').classList.remove('solta'); if (e.dataTransfer.files.length) { e.preventDefault(); abrir(e.dataTransfer.files[0]); } });

  function zerar() {
    leitura = tab = res = null; analise = []; escolhas = {}; mudou = false; doExemplo = false;
    $('colado').value = '';
    erro('');
    $('resultado').hidden = true;
    $('entrada').hidden = false;
  }
  $('limpar').addEventListener('click', () => {
    if ((tab || $('colado').value) && !confirm('Tirar esta lista da tela? O arquivo original continua no seu aparelho.')) return;
    zerar();
    $('abrir').focus();
  });

  const EXEMPLO = `Código;Cliente ;CPF;Telefone;Cidade;Data da compra;Valor;E-mail
00101;MARINA EXEMPLO DA SILVA;12345678909;11900000001;são paulo;15/01/2026;R$ 1.299,90;MARINA@exemplo.com.br
00102; joão teste ;111.444.777-35;(11) 90000-0002;SÃO PAULO;2026-01-18;R$ 450,00;joao@exemplo.com.br
00103;Beatriz  Modelo;1234567890;+55 11 90000-0003;Campinas;03/02/2026;R$ 89,90;beatriz@exemplo.com.br
00103;Beatriz Modelo;1234567890;11 90000-0003;campinas;03/02/2026;R$ 89,90;Beatriz@exemplo.com.br
00104;carlos amostra;987.654.321-00;90000-0004;Santos;02/25/2026;R$ 2.150,00;carlos@exemplo.com.br
00105;ANA FICTÍCIA DOS SANTOS;123.456.789-00;1133330005;N/A;5/3/2026;R$ 720,00;ana@exemplo
00106;Loja Inventada ltda;;(11)90000-0006;sorocaba;31/02/2026;R$ 3.400,00;loja@exemplo.com.br
00107;Diego Exemplo;98765432100;011 90000-0007;Santos ;28 de março de 2026;R$ 615,50;diego@exemplo.com.br`;
  $('exemplo').addEventListener('click', () => {
    if (!doExemplo && ((tab && mudou) || $('colado').value) && !confirm('Trocar a sua lista pelo exemplo?')) return;
    carregar(EXEMPLO, { nome: 'clientes-exemplo.csv' });
    marcarTodos(true);
    mudou = false; doExemplo = true;
  });
  addEventListener('beforeunload', (e) => { if (mudou) e.preventDefault(); });
})();
