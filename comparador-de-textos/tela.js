(function () {
  'use strict';
  const { el, $, recado, copiar } = Base;
  const C = Comparador;
  let r = null, grupo = -1, modo = innerWidth <= 640 ? 'uma' : 'lado', abertos = new Set(), exemploPosto = null;
  const nomes = { antes: '', depois: '' };
  const plural = (n, um, varios) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;

  function erro(id, texto) {
    $(id).setAttribute('aria-invalid', String(!!texto));
    $('erro-' + id).hidden = !texto;
    $('erro-' + id).textContent = texto || '';
  }

  function comparar(rolar) {
    const a = $('antes').value, b = $('depois').value;
    erro('antes', a.trim() ? '' : 'Falta a versão antiga. Cole o texto ou abra um arquivo.');
    erro('depois', b.trim() ? '' : 'Falta a versão nova. Cole o texto ou abra um arquivo.');
    if (!a.trim() || !b.trim()) { $('resultado').hidden = true; r = null; return; }
    $('comparar').disabled = true;
    $('comparar').textContent = 'Comparando...';
    // Deixa o botão mudar antes de começar a conta, que pode levar um ou dois segundos num texto enorme.
    setTimeout(() => {
      try {
        r = C.comparar(a, b, { caixa: $('caixa').checked, juntar: $('juntar').checked });
        grupo = -1; abertos = new Set();
        mostrar();
        if (rolar) { $('entradas').open = false; $('t-peso').focus({ preventScroll: true }); scrollTo(0, 0); }
      } finally {
        $('comparar').disabled = false;
        $('comparar').textContent = 'Comparar';
      }
    }, 20);
  }

  function mostrar() {
    const c = r.conta;
    $('resultado').hidden = false;
    $('resumo-entradas').textContent = `Os dois textos: ${nomes.antes || 'antes'}, ${plural(r.linhasA, 'linha', 'linhas')}, e ${nomes.depois || 'depois'}, ${plural(r.linhasB, 'linha', 'linhas')}`;
    $('placar').textContent = r.grupos ? [c.mudou && plural(c.mudou, 'linha alterada', 'linhas alteradas'), c.entrou && plural(c.entrou, 'nova', 'novas'), c.saiu && plural(c.saiu, 'retirada', 'retiradas'), c.moveu && plural(c.moveu, 'mudou de lugar', 'mudaram de lugar')].filter(Boolean).join(', ') : 'Os dois textos são iguais.';
    const lista = r.importantes;
    $('sem-peso').hidden = lista.length > 0;
    $('sem-peso').textContent = r.grupos ? 'Não achei valor, data nem número diferente. As mudanças de palavra estão no texto abaixo: leia todas.' : 'Nenhuma palavra diferente entre os dois textos.';
    $('importantes').replaceChildren(...lista.slice(0, 200).map((x) => el('li', {},
      el('span', { class: 'que' }, x.nome),
      el('span', { class: 'troca' },
        x.de && x.para ? [el('span', { class: 'so-leitor' }, 'mudou de '), el('del', {}, x.de), el('span', { class: 'so-leitor' }, ' para '), el('ins', {}, x.para), x.diferenca && el('small', {}, x.diferenca)]
          : x.de ? [el('span', { class: 'palavra' }, 'saiu'), el('del', {}, x.de)] : [el('span', { class: 'palavra' }, 'entrou'), el('ins', {}, x.para)]),
      el('span', { class: 'onde' }, x.contexto.antes, el('b', {}, x.contexto.alvo), x.contexto.depois),
      el('button', { type: 'button', 'aria-label': `Ver no texto: ${x.para || x.de}`, onclick: () => ir(r.linhas[x.linha].grupo) }, 'Ver no texto'))));
    if (lista.length > 200) $('importantes').append(el('li', {}, el('span', {}), el('span', {}, `E mais ${(lista.length - 200).toLocaleString('pt-BR')}. Todos estão no texto abaixo e no resumo copiado.`)));
    desenhar();
    posicao();
  }

  const pedacos = (parte, lado) => {
    const texto = parte[lado], lista = lado === 'a' ? parte.pa : parte.pb;
    if (!texto) return [];
    if (parte.op === 'igual') return [texto];
    const zero = lista.length ? lista[0].ini - (texto.length - texto.trimStart().length) : 0, fim = texto.trimEnd().length, dentro = [];
    let i = 0;
    for (const p of lista) {
      if (!C.NUMERICO.has(p.tipo)) continue;
      dentro.push(texto.slice(i, p.ini - zero), el('b', {}, texto.slice(p.ini - zero, p.fim - zero)));
      i = p.fim - zero;
    }
    dentro.push(texto.slice(i, fim));
    return [el(lado === 'a' ? 'del' : 'ins', {}, dentro), texto.slice(fim)];
  };
  const num = (n) => el('span', n ? {} : { class: 'vago' }, n || '');

  function linha(l) {
    const dados = l.grupo == null ? { class: 'l' } : { class: 'l', 'data-g': l.grupo };
    if (l.tipo === 'igual') return el('div', dados, ...(modo === 'uma' ? [num(l.b), el('p', {}, l.tb)] : [num(l.a), el('p', {}, l.ta), el('span', { class: 'vago' }, l.b), el('p', { class: 'vago' }, l.tb)]));
    if (l.tipo === 'mudou') {
      if (modo === 'uma') return el('div', dados, num(l.b), el('p', {}, l.partes.map((p) => (p.op === 'igual' ? p.b : [pedacos(p, 'a'), p.a && !/\s$/.test(p.a) && p.b ? ' ' : '', pedacos(p, 'b')].flat())).flat()));
      return el('div', dados, num(l.a), el('p', {}, l.partes.flatMap((p) => pedacos(p, 'a'))), num(l.b), el('p', {}, l.partes.flatMap((p) => pedacos(p, 'b'))));
    }
    const saiu = l.tipo === 'saiu', texto = saiu ? l.ta : l.tb, n = saiu ? l.a : l.b;
    const p = el('p', { class: l.branco ? null : l.moveu ? 'moveu' : l.tipo }, l.moveu ? el('small', {}, saiu ? `Foi para a linha ${l.moveu}` : `Veio da linha ${l.moveu}`) : !l.branco && el('span', { class: 'so-leitor' }, saiu ? 'Saiu: ' : 'Entrou: '), texto);
    if (modo === 'uma') return el('div', dados, num(n), p);
    return el('div', dados, ...(saiu ? [num(n), p, num(), el('p', { class: 'nada' })] : [num(), el('p', { class: 'nada' }), num(n), p]));
  }

  const PERTO = 1;
  function desenhar() {
    $('aba-lado').setAttribute('aria-selected', String(modo === 'lado'));
    $('aba-uma').setAttribute('aria-selected', String(modo === 'uma'));
    $('aba-lado').tabIndex = modo === 'lado' ? 0 : -1;
    $('aba-uma').tabIndex = modo === 'uma' ? 0 : -1;
    const folha = $('folha'), L = r.linhas, saida = document.createDocumentFragment(), so = $('so-mudancas').checked;
    folha.classList.toggle('uma', modo === 'uma');
    for (let i = 0; i < L.length;) {
      if (!so || L[i].grupo != null) { saida.append(linha(L[i++])); continue; }
      let f = i;
      while (f < L.length && L[f].grupo == null) f++;
      const a = i === 0 ? i : i + PERTO, b = f === L.length ? f : f - PERTO, ini = i;
      if (b - a < 3 || abertos.has(ini)) while (i < f) saida.append(linha(L[i++]));
      else {
        while (i < a) saida.append(linha(L[i++]));
        saida.append(el('div', { class: 'pulo' }, el('button', { type: 'button', onclick: () => { abertos.add(ini); desenhar(); marcar(); } }, `Mostrar ${plural(b - a, 'linha igual', 'linhas iguais')}`)));
        i = b;
        while (i < f) saida.append(linha(L[i++]));
      }
    }
    folha.replaceChildren(saida);
  }

  function posicao() {
    const n = r.grupos;
    $('posicao').textContent = !n ? 'nada' : grupo < 0 ? plural(n, 'mudança', 'mudanças') : `${grupo + 1} de ${n}`;
    $('anterior').disabled = $('proxima').disabled = !n;
  }
  function marcar() {
    for (const x of document.querySelectorAll('.l.aqui')) x.classList.remove('aqui');
    const alvo = document.querySelectorAll(`.l[data-g="${grupo}"]`);
    for (const x of alvo) x.classList.add('aqui');
    return alvo[0];
  }
  function ir(g) {
    if (!r?.grupos) return;
    grupo = (g + r.grupos) % r.grupos;
    marcar()?.scrollIntoView({ block: 'center', behavior: 'auto' });
    posicao();
  }

  const mudarModo = (m) => { modo = m; if (r) { desenhar(); marcar(); } $(m === 'lado' ? 'aba-lado' : 'aba-uma').focus(); };
  $('aba-lado').addEventListener('click', () => mudarModo('lado'));
  $('aba-uma').addEventListener('click', () => mudarModo('uma'));
  document.querySelector('.abas').addEventListener('keydown', (e) => { if (/^Arrow(Left|Right)$/.test(e.key)) mudarModo(modo === 'lado' ? 'uma' : 'lado'); });
  $('so-mudancas').addEventListener('change', () => { abertos = new Set(); desenhar(); marcar(); });
  $('proxima').addEventListener('click', () => ir(grupo + 1));
  $('anterior').addEventListener('click', () => ir(grupo < 0 ? r.grupos - 1 : grupo - 1));
  $('copiar').addEventListener('click', () => copiar(C.resumo(r), 'Resumo copiado.'));
  $('comparar').addEventListener('click', () => comparar(true));
  for (const id of ['caixa', 'juntar']) $(id).addEventListener('change', () => r && comparar(false));

  let espera;
  for (const id of ['antes', 'depois']) $(id).addEventListener('input', () => {
    erro(id, '');
    if ($(id).value === '') nomes[id] = '';
    clearTimeout(espera);
    // Campo vazio com o resultado antigo embaixo engana: some junto.
    if (r && !$(id).value.trim()) { r = null; $('resultado').hidden = true; }
    if (r) espera = setTimeout(() => comparar(false), 600);
  });
  $('trocar').addEventListener('click', () => {
    [$('antes').value, $('depois').value] = [$('depois').value, $('antes').value];
    [nomes.antes, nomes.depois] = [nomes.depois, nomes.antes];
    if (r) comparar(false);
  });

  let alvoArquivo = 'antes';
  async function abrir(arquivo, id) {
    if (!arquivo) return;
    if (!/\.(txt|md|markdown)$/i.test(arquivo.name)) return erro(id, 'Só abro .txt e .md. No Word ou no PDF, selecione tudo com Ctrl+A, copie e cole aqui.');
    if (arquivo.size > 10e6) return erro(id, 'Arquivo com mais de 10 MB. Cole só a parte que interessa.');
    const bytes = await arquivo.arrayBuffer();
    let texto;
    try { texto = new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { texto = new TextDecoder('windows-1252').decode(bytes); }
    if (texto.includes('\0')) return erro(id, 'Este arquivo não é texto simples. Abra no programa dele, copie o texto e cole aqui.');
    $(id).value = texto;
    nomes[id] = arquivo.name;
    erro(id, '');
    recado(`Aberto: ${arquivo.name}`);
    if (r) comparar(false);
  }
  for (const b of document.querySelectorAll('[data-abrir]')) b.addEventListener('click', () => { alvoArquivo = b.dataset.abrir; $('arquivo').value = ''; $('arquivo').click(); });
  $('arquivo').addEventListener('change', () => abrir($('arquivo').files[0], alvoArquivo));
  for (const id of ['antes', 'depois']) {
    const lado = $(id).closest('.lado');
    lado.addEventListener('dragover', (e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); lado.classList.add('solta'); } });
    lado.addEventListener('dragleave', () => lado.classList.remove('solta'));
    lado.addEventListener('drop', (e) => { lado.classList.remove('solta'); if (e.dataTransfer.files.length) { e.preventDefault(); abrir(e.dataTransfer.files[0], id); } });
  }

  $('limpar').addEventListener('click', () => {
    if (($('antes').value || $('depois').value) && !confirm('Apagar os dois textos?')) return;
    $('antes').value = $('depois').value = nomes.antes = nomes.depois = '';
    erro('antes', ''); erro('depois', '');
    r = null; exemploPosto = null;
    $('resultado').hidden = true;
    $('resumo-entradas').textContent = 'Os dois textos';
    $('entradas').open = true;
    $('antes').focus();
  });

  const ANTES = `CONTRATO DE PRESTAÇÃO DE SERVIÇO (exemplo inventado)

Entre Estúdio Exemplo, contratado, e Loja Modelo, contratante.

1. O serviço é fotografar os produtos da loja uma vez por mês.
2. O contrato começa em 05/01/2027 e termina em 30/06/2027.
3. O valor mensal é de R$ 1.200,00, pago até o dia 10.
4. O atraso no pagamento gera multa de 2% e juros de 1% ao mês.
5. As fotos são entregues em arquivo digital, tratadas e prontas para uso.
6. O contratado não poderá usar as fotos em divulgação própria.
7. O cancelamento pede aviso de 30 (trinta) dias, por escrito.
8. Mudança de data é combinada por mensagem entre as partes.
9. As partes elegem o foro da cidade do contratante.`;
  const DEPOIS = `CONTRATO DE PRESTAÇÃO DE SERVIÇO (exemplo inventado)

Entre Estúdio Exemplo, contratado, e Loja Modelo, contratante.

1. O serviço é fotografar os produtos da loja uma vez por mês.
2. O contrato começa em 05/01/2027 e termina em 31/12/2027.
3. O valor mensal é de R$ 1.500,00, pago até o dia 10.
4. O atraso no pagamento gera multa de 10% e juros de 1% ao mês.
5. As fotos são entregues em arquivo digital, tratadas e prontas para uso.
6. O contratado poderá usar as fotos em divulgação própria.
7. O cancelamento pede aviso de 60 (sessenta) dias, por escrito.
8. Mudança de data é combinada por mensagem entre as partes.
9. O contrato se renova sozinho por mais 12 meses.
10. As partes elegem o foro da cidade do contratado.`;
  $('exemplo').addEventListener('click', () => {
    const a = $('antes').value, b = $('depois').value;
    if ((a || b) && !(exemploPosto && a === ANTES && b === DEPOIS) && !confirm('Trocar os seus textos pelo exemplo?')) return;
    $('antes').value = ANTES; $('depois').value = DEPOIS;
    nomes.antes = nomes.depois = ''; exemploPosto = true;
    comparar(true);
  });
})();
