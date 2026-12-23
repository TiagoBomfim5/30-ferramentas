(function () {
  'use strict';
  const { el, $, recado, copiar } = Base;
  const P = Protetor;
  // Nada daqui vai para o navegador guardar: o mapa entre marca e dado vive só nesta aba.
  let ignorados = new Set(), manuais = [], cofre = P.novoCofre(), atual = null, selecao = null, exemploPosto = '';
  const entrada = $('entrada'), resposta = $('resposta');

  $('saida').dataset.vazio = 'O texto com os dados escondidos aparece aqui.';
  $('pronto').dataset.vazio = 'A resposta com os dados no lugar aparece aqui.';

  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

  function atualizar() {
    const texto = entrada.value;
    const itens = P.achar(texto, { valores: $('valores').checked, ignorados, manuais });
    atual = { itens, ...P.proteger(texto, itens, cofre) };

    const fundo = [];
    let i = 0;
    for (const a of itens) {
      fundo.push(texto.slice(i, a.ini), el('mark', { class: a.ativo ? a.estado : 'vista' }, a.texto));
      i = a.fim;
    }
    // A quebra no fim mantém a altura quando o texto termina numa linha vazia.
    $('fundo').replaceChildren(...fundo, texto.slice(i) + '\n');
    $('saida').replaceChildren(...atual.partes.map((p) => (p.marca ? el('span', { class: 'tarja ' + p.item.estado }, p.marca) : p.texto)));

    const grupos = agrupar(itens), ativos = grupos.filter((g) => g.a.ativo), duvidas = ativos.filter((g) => g.a.estado === 'parece').length;
    $('resumo').replaceChildren(...(texto.trim() ? [el('strong', {}, plural(ativos.length, 'dado escondido', 'dados escondidos')), duvidas ? `, ${duvidas} em dúvida` : ''] : []));
    $('copiar').disabled = !texto.trim();
    $('conferencia').hidden = !texto.trim();
    listar(grupos);
    listarSobras(texto, itens);
    devolver();
  }

  function agrupar(itens) {
    const m = new Map();
    for (const a of itens) {
      const g = m.get(a.chave);
      if (g) { g.vezes++; if (a.estado === 'certo') g.a = a; } else m.set(a.chave, { a, vezes: 1 });
    }
    const ordem = (g) => (!g.a.ativo ? 2 : g.a.estado === 'parece' ? 0 : 1);
    return [...m.values()].sort((x, y) => ordem(x) - ordem(y));
  }

  function listar(grupos) {
    $('achados').replaceChildren(...(grupos.length ? grupos.slice(0, 300).map(({ a, vezes }) => el('tr', { class: a.ativo ? null : 'solto' },
      el('td', {}, a.ativo ? el('span', { class: 'tarja ' + a.estado }, atual.cofre.chaves.get(a.chave)) : 'à vista'),
      el('td', {}, a.texto.replace(/\s+/g, ' '), a.estado === 'parece' && a.ativo && el('small', {}, a.porque + '. Escondi por garantia.')),
      el('td', { class: 'num' }, vezes),
      el('td', { class: 'num' }, el('button', { type: 'button', 'aria-label': `${a.ativo ? 'Deixar à vista' : 'Esconder'}: ${a.texto}`, onclick: () => alternar(a) }, a.ativo ? 'Deixar à vista' : 'Esconder')),
    )) : [el('tr', {}, el('td', { colspan: 4 }, 'Não achei nenhum dado por regra. Isso não garante que não tenha: leia o texto.'))]));
    if (grupos.length > 300) $('achados').append(el('tr', {}, el('td', { colspan: 4 }, `E mais ${grupos.length - 300}. Todos estão escondidos no texto da direita.`)));
  }

  function alternar(a) {
    if (a.manual) manuais = manuais.filter((m) => m.texto !== a.manual);
    else if (ignorados.has(a.chave)) ignorados.delete(a.chave);
    else ignorados.add(a.chave);
    atualizar();
    recado(a.ativo ? 'Este dado vai aparecer para a IA.' : 'Escondido de novo.');
  }

  function listarSobras(texto, itens) {
    const s = P.sobras(texto, itens.filter((a) => a.ativo || ignorados.has(a.chave)));
    $('sobras-aviso').textContent = (s.length ? 'Números e palavras com maiúscula que eu não escondi. Clique no que for dado de alguém.' : 'Não vi número comprido nem palavra com maiúscula no meio da frase.')
      + (s.length > 60 ? ` Mostro 60 de ${s.length}.` : '') + ' Nome em minúscula ou no começo da frase não entra aqui: leia o texto.';
    $('sobras').replaceChildren(...s.slice(0, 60).map((x) => el('button', { type: 'button', 'aria-label': `Esconder ${x.texto}`, onclick: () => esconder(x.texto, x.tipo === 'numero' ? 'NUMERO' : $('tipo-manual').value) }, x.texto)));
  }

  function esconder(trecho, tipo, inteira = true) {
    if (!P.ocorrencias(entrada.value, trecho, inteira).length) inteira = false;
    const vezes = P.ocorrencias(entrada.value, trecho, inteira).length;
    if (!vezes) return recado('Não achei esse trecho igual no seu texto. Selecione no quadro da esquerda.');
    manuais = manuais.filter((m) => m.texto !== trecho).concat({ texto: trecho, tipo, inteira });
    selecao = null;
    mostrarSelecao();
    atualizar();
    recado(vezes === 1 ? 'Escondido.' : `Escondido nas ${vezes} vezes em que aparece.`);
  }

  function lerSelecao() {
    if (document.activeElement === entrada) {
      const { selectionStart: i, selectionEnd: f, value: t } = entrada;
      const trecho = t.slice(i, f).trim();
      const a = i + (t.slice(i, f).length - t.slice(i, f).trimStart().length), b = a + trecho.length;
      const letra = /[\p{L}\d]/u;
      const cortada = trecho && ((letra.test(t[a - 1] || ' ') && letra.test(t[a])) || (letra.test(t[b] || ' ') && letra.test(t[b - 1])));
      selecao = trecho ? { trecho, inteira: !cortada } : null;
    } else {
      const s = getSelection();
      if (s.rangeCount && !s.isCollapsed && $('saida').contains(s.anchorNode) && $('saida').contains(s.focusNode)) selecao = { trecho: s.toString().trim(), inteira: true };
      else if (document.activeElement === document.body || $('papel-saida').contains(document.activeElement)) selecao = null;
    }
    if (selecao && !selecao.trecho) selecao = null;
    mostrarSelecao();
  }
  function mostrarSelecao() {
    const t = selecao?.trecho.replace(/\s+/g, ' ');
    $('esconder').disabled = !t;
    $('esconder').textContent = t ? `Esconder "${t.length > 28 ? t.slice(0, 27) + '\u2026' : t}"` : 'Esconder o trecho selecionado';
  }
  document.addEventListener('selectionchange', lerSelecao);
  // Sem isto o clique no botão desfaz a seleção feita no quadro da direita.
  $('esconder').addEventListener('mousedown', (e) => e.preventDefault());
  $('esconder').addEventListener('click', () => {
    if (!selecao) return;
    if (P.temMarca(selecao.trecho)) return recado('A seleção pegou uma marca junto. Selecione só o trecho que falta esconder.');
    esconder(selecao.trecho, $('tipo-manual').value, selecao.inteira);
  });

  function devolver() {
    const r = P.devolver(resposta.value, atual.cofre);
    $('pronto').replaceChildren(...r.partes.map((p) => (p.marca ? el('mark', { class: 'devolvido' }, p.texto) : p.texto)));
    $('copiar-pronto').disabled = !resposta.value.trim();
    const aviso = !resposta.value.trim() ? '' : r.desconhecidas.length ? `Não conheço ${r.desconhecidas.join(', ')}. A IA pode ter inventado, ou o texto original mudou. Ficou como estava.`
      : r.usadas.length ? '' : 'Não achei nenhuma marca nesta resposta. Peça para a IA manter as marcas entre colchetes.';
    $('aviso-volta').hidden = !aviso;
    $('aviso-volta').textContent = aviso;
  }

  // Quem copiou já vai mandar para a IA: daqui em diante estas marcas não mudam de dono.
  const confirmar = () => { cofre = atual.cofre; };
  $('copiar').addEventListener('click', async () => {
    confirmar();
    const duvidas = agrupar(atual.itens).filter((g) => g.a.ativo && g.a.estado === 'parece').length;
    await copiar(atual.texto, duvidas ? `Copiado. Confira antes de colar: ${plural(duvidas, 'item', 'itens')} em dúvida.` : 'Copiado. Leia uma vez antes de colar na IA.');
  });
  $('saida').addEventListener('copy', confirmar);
  $('copiar-pronto').addEventListener('click', () => copiar($('pronto').textContent, 'Resposta copiada com os dados de volta.'));

  let espera;
  entrada.addEventListener('input', () => {
    clearTimeout(espera);
    if (entrada.value.length < 20000) return atualizar();
    // Texto grande: a altura acompanha na hora, a busca vem quando a pessoa para de digitar.
    $('fundo').replaceChildren(entrada.value + '\n');
    $('copiar').disabled = true;
    espera = setTimeout(atualizar, 350);
  });
  resposta.addEventListener('input', devolver);
  $('valores').addEventListener('change', atualizar);

  let rolando = null;
  const juntas = (de, para) => de.addEventListener('scroll', () => {
    if (rolando === de) { rolando = null; return; }
    const alvo = Math.round((de.scrollTop / Math.max(1, de.scrollHeight - de.clientHeight)) * (para.scrollHeight - para.clientHeight));
    if (Math.abs(para.scrollTop - alvo) > 1) { rolando = para; para.scrollTop = alvo; }
  });
  juntas($('papel-entrada'), $('papel-saida'));
  juntas($('papel-saida'), $('papel-entrada'));

  function zerar() {
    entrada.value = resposta.value = '';
    $('valores').checked = false;
    $('tipo-manual').value = 'DADO';
    ignorados = new Set(); manuais = []; cofre = P.novoCofre(); selecao = null; exemploPosto = '';
    mostrarSelecao();
    atualizar();
  }
  $('limpar').addEventListener('click', () => {
    if ((entrada.value || resposta.value) && !confirm('Apagar os textos e a lista de marcas? Sem ela não dá para devolver os dados na resposta da IA.')) return;
    zerar();
    entrada.focus();
  });

  const EXEMPLO = `Me ajude a responder esta cliente com educação.

Cliente: Marina Exemplo da Silva
CPF: 123.456.789-09
WhatsApp: (11) 90000-0000
E-mail: marina@exemplo.com.br
Entrega: Rua dos Exemplos, 123, apto 45, CEP 01000-000
Cartão: 4111 1111 1111 1111

O guarda-roupa chegou riscado e a Marina pediu a troca até 30/12/2026. O Caio combinou a retirada com o marido dela, CPF 111.444.777-00, no carro de placa ABC1D23. A Loja Modelo já separou outra peça.`;
  $('exemplo').addEventListener('click', () => {
    const mexeu = (entrada.value && entrada.value !== exemploPosto) || (resposta.value && !exemploPosto);
    if (mexeu && !confirm('Trocar o que você colou pelo exemplo?')) return;
    zerar();
    entrada.value = exemploPosto = EXEMPLO;
    atualizar();
    const marca = (chave) => atual.cofre.chaves.get(chave);
    resposta.value = `Olá, ${marca('NOME|marina')}! Sentimos muito pelo guarda-roupa que chegou riscado. A troca sai até 30/12/2026, no mesmo endereço: ${marca('ENDERECO|rua dos exemplos, 123, apto 45')}. O ${marca('NOME|caio')} confirma o horário pelo ${marca('TELEFONE|11900000000')}. Obrigado pela paciência!`;
    devolver();
    $('papel-entrada').scrollTop = 0;
  });

  addEventListener('beforeunload', (e) => { if (cofre.marcas.size) e.preventDefault(); });
  atualizar();
})();
