(function () {
  'use strict';
  const { el, $, recado } = Base, P = Prompt, { Modelos, PERGUNTE, NAO_INVENTE, exemploValores } = ModelosProntos;
  const RASCUNHO = 'montador-de-prompt:rascunho', LISTA = 'montador-de-prompt:biblioteca';
  const copia = (x) => JSON.parse(JSON.stringify(x));
  const vazio = () => ({ nome: '', etiqueta: '', blocos: P.blocosVazios(), valores: {}, origem: null, mexeu: false });
  const ESTADOS = { ok: 'preenchido', curto: 'curto', falta: 'falta', opcional: 'opcional' };
  const PRONTOS = { limites: ['Colocar "não invente"', NAO_INVENTE], perguntas: ['Colocar "pergunte antes"', PERGUNTE] };

  let lista = Base.ler(LISTA);
  lista = Array.isArray(lista) ? lista.map(P.limpar).filter(Boolean) : copia(Modelos);
  let r = Base.ler(RASCUNHO), filtro = '';
  r = r && r.blocos && r.valores ? { ...vazio(), ...r, blocos: { ...P.blocosVazios(), ...r.blocos } } : vazio();

  function gravar(chave, valor) {
    const ok = Base.guardar(chave, valor);
    $('aviso').hidden = ok;
    if (!ok) $('aviso').textContent = 'Não coube neste navegador. Copie o pedido e baixe a biblioteca antes de fechar esta página.';
    return ok;
  }
  const mexer = () => { r.mexeu = true; gravar(RASCUNHO, r); };
  const podeTrocar = () => !r.mexeu || confirm('Trocar o pedido que está na tela? O que você digitou nele será perdido.');

  /* ---- Montar ---- */
  function desenharBlocos() {
    $('blocos').replaceChildren(...P.PARTES.map((p) => {
      const area = el('textarea', { id: 'b-' + p.id, value: r.blocos[p.id], rows: 2, maxlength: P.LIMITE.bloco, 'aria-describedby': 'a-' + p.id, oninput: () => { r.blocos[p.id] = area.value; mexer(); desenharCampos(); atualizar(); } });
      const pronto = PRONTOS[p.id];
      return el('div', { class: 'parte' },
        el('div', { class: 'cabeca' }, el('label', { for: 'b-' + p.id }, p.nome), el('span', { class: 'estado', id: 'e-' + p.id })),
        el('small', { id: 'a-' + p.id }, p.ajuda), area,
        pronto && el('button', { type: 'button', class: 'pronto', id: 'pronto-' + p.id, onclick: () => { area.value = r.blocos[p.id] = (area.value.trim() ? area.value.trim() + '\n' : '') + pronto[1]; mexer(); atualizar(); area.focus(); } }, pronto[0]));
    }));
    $('nome').value = r.nome; $('etiqueta').value = r.etiqueta;
  }
  let camposNaTela = '';
  function desenharCampos() {
    const v = P.variaveis(r.blocos), cara = JSON.stringify(v);
    $('caixa-campos').hidden = !v.length;
    $('mesa').classList.toggle('sem-campos', !v.length);
    if (cara === camposNaTela) return; // redesenhar tiraria o foco de quem está digitando
    camposNaTela = cara;
    $('campos').replaceChildren(...v.map((x) => {
      const area = el('textarea', { value: Object.hasOwn(r.valores, x.chave) ? r.valores[x.chave] : '', rows: 1, maxlength: P.LIMITE.bloco, oninput: () => { r.valores[x.chave] = area.value; mexer(); atualizar(); } });
      return el('label', {}, x.nome, area);
    }));
  }
  function atualizar() {
    const a = P.avaliar(r.blocos, r.valores), texto = P.montar(r.blocos, r.valores), secoes = P.secoes(r.blocos, r.valores);
    $('medidor').replaceChildren(...a.partes.map((p) => el('li', { class: p.estado, 'aria-label': p.nome + ': ' + ESTADOS[p.estado], title: p.nome + ': ' + ESTADOS[p.estado] }, p.nome)));
    for (const p of a.partes) { const e = $('e-' + p.id); e.className = 'estado ' + p.estado; e.textContent = ESTADOS[p.estado]; }
    for (const [id, [, frase]] of Object.entries(PRONTOS)) $('pronto-' + id).hidden = r.blocos[id].includes(frase);
    if ($('resumo').textContent !== a.resumo) $('resumo').textContent = a.resumo;
    $('previa').replaceChildren(secoes.length
      ? el('div', { class: 'papel' }, secoes.map((s) => el('div', { class: 'secao' }, el('h3', {}, s.titulo), el('p', {}, s.pedacos.map((x) => (x.tipo === 'texto' ? x.texto : el('mark', { class: x.tipo }, x.texto)))))))
      : el('div', { class: 'vazio' }, 'O pedido aparece aqui enquanto você escreve. Comece pela tarefa, ou escolha um modelo na biblioteca.'));
    $('conta').textContent = texto ? `Cerca de ${Base.decimal(P.tokens(texto), 0)} tokens. É estimativa: token é o pedaço de texto que a IA lê e cobra, e cada uma corta de um jeito.` : '';
    const dicas = texto ? [...a.avisos, ...a.dicas] : [];
    $('dicas').hidden = !dicas.length;
    $('dicas').replaceChildren(...dicas.map((d) => el('li', {}, d)));
    $('copiar').disabled = $('baixar').disabled = !texto;
    $('atualizar').hidden = !lista.some((p) => p.id === r.origem);
    $('etiquetas').replaceChildren(...P.etiquetas(lista).map((x) => el('option', { value: x })));
  }
  // No celular, pedido que já chega pronto mostra o resultado antes das partes. Só muda ao abrir, para a tela não pular enquanto se digita.
  const ordenar = () => $('mesa').classList.toggle('lido', !!P.montar(r.blocos, r.valores));
  function carregar(novo) { r = novo; camposNaTela = ''; gravar(RASCUNHO, r); $('erro-guardar').hidden = true; $('nome').removeAttribute('aria-invalid'); desenharBlocos(); desenharCampos(); atualizar(); ordenar(); }
  const abrirPrompt = (p, valores = {}) => carregar({ ...vazio(), nome: p.nome, etiqueta: p.etiqueta, blocos: copia(p.blocos), valores: { ...valores }, origem: p.id });

  $('copiar').onclick = () => {
    const faltam = P.camposVazios(r.blocos, r.valores).length;
    Base.copiar(P.montar(r.blocos, r.valores), faltam ? `Copiado, mas ${faltam === 1 ? 'falta 1 campo' : 'faltam ' + faltam + ' campos'} por preencher.` : 'Pedido copiado. Cole na sua IA.');
  };
  $('baixar').onclick = () => Base.baixar(P.nomeArquivo(r.nome, 'pedido') + '.txt', P.montar(r.blocos, r.valores));
  $('novo').onclick = () => { if (podeTrocar()) { carregar(vazio()); $('b-tarefa').focus(); } };
  for (const k of ['nome', 'etiqueta']) $(k).oninput = () => { r[k] = $(k).value; mexer(); };

  function salvar(comoNovo) {
    const p = P.limpar({ id: comoNovo ? P.idNovo() : r.origem, nome: r.nome, etiqueta: r.etiqueta, blocos: r.blocos });
    const erro = !r.nome.trim() ? 'Dê um nome para achar depois.' : !p ? 'Escreva pelo menos uma parte do pedido.' : comoNovo && lista.some((x) => x.nome === p.nome) ? 'Já existe um prompt com esse nome. Mude o nome para salvar outro.' : comoNovo && lista.length >= P.LIMITE.prompts ? `A biblioteca chegou ao limite de ${P.LIMITE.prompts} prompts.` : '';
    $('erro-guardar').hidden = !erro; $('erro-guardar').textContent = erro;
    $('nome').setAttribute('aria-invalid', String(!!erro && !!p === !!r.nome.trim()));
    if (erro) return $('nome').focus();
    const nova = comoNovo ? [...lista, p] : lista.map((x) => (x.id === p.id ? p : x));
    if (!gravar(LISTA, nova)) return;
    lista = nova;
    Object.assign(r, { origem: p.id, etiqueta: p.etiqueta, mexeu: false });
    $('etiqueta').value = p.etiqueta;
    gravar(RASCUNHO, r); atualizar(); desenharLista();
    recado(comoNovo ? 'Salvo na biblioteca.' : 'Alterações salvas.');
  }
  $('guardar').onclick = () => salvar(true);
  $('atualizar').onclick = () => salvar(false);

  /* ---- Biblioteca ---- */
  function desenharLista() {
    const tags = P.etiquetas(lista);
    if (!tags.includes(filtro)) filtro = '';
    $('t-biblioteca').textContent = `Biblioteca (${lista.length})`;
    $('filtros').replaceChildren(...['', ...tags].map((t) => el('button', { type: 'button', 'aria-pressed': String(t === filtro), onclick: () => { filtro = t; desenharLista(); $('filtros').querySelector('[aria-pressed=true]').focus(); } }, t || 'Todas')));
    const achados = P.buscar(lista, $('busca').value, filtro);
    $('quantos').textContent = !lista.length ? 'A biblioteca está vazia. Crie um prompt ou recoloque os modelos prontos.' : !achados.length ? 'Nada encontrado. Tente outra palavra ou outra etiqueta.' : achados.length === 1 ? '1 prompt' : achados.length + ' prompts';
    $('lista').replaceChildren(...achados.map((p) => el('li', { class: 'item' },
      el('span', { class: 'rotulo' }, p.etiqueta || 'sem etiqueta'),
      el('div', {}, el('h3', {}, p.nome), el('p', {}, p.blocos.tarefa.trim() || p.blocos.contexto.trim() || 'Sem tarefa escrita.')),
      el('div', { class: 'linha' },
        el('button', { type: 'button', 'aria-label': 'Usar ' + p.nome, onclick: () => abrirDaLista(p, false) }, 'Usar'),
        el('button', { type: 'button', 'aria-label': 'Editar ' + p.nome, onclick: () => abrirDaLista(p, true) }, 'Editar'),
        el('button', { type: 'button', class: 'perigo', 'aria-label': 'Excluir ' + p.nome, onclick: () => excluir(p) }, 'Excluir')))));
    $('repor').hidden = Modelos.every((m) => lista.some((p) => p.id === m.id));
    $('exportar').disabled = !lista.length;
  }
  function abrirDaLista(p, editar) {
    if (!podeTrocar()) return;
    abrirPrompt(p);
    abrirAba('p-montar');
    const alvo = (!editar && $('campos').querySelector('textarea')) || $('b-tarefa');
    alvo.focus({ preventScroll: !editar });
    if (!editar) scrollTo(0, 0);
  }
  function excluir(p) {
    if (!confirm(`Excluir "${p.nome}" da biblioteca? Não dá para desfazer.`)) return;
    lista = lista.filter((x) => x !== p);
    gravar(LISTA, lista); desenharLista(); atualizar();
    $('busca').focus();
  }
  $('busca').oninput = desenharLista;
  $('criar').onclick = () => { if (podeTrocar()) { carregar(vazio()); abrirAba('p-montar'); $('b-tarefa').focus(); } };
  $('exportar').onclick = () => Base.baixar('meus-prompts.json', P.exportar(lista), 'application/json');
  $('importar').onclick = () => $('arquivo').click();
  $('arquivo').onchange = async () => {
    const f = $('arquivo').files[0];
    $('arquivo').value = '';
    if (!f) return;
    try {
      const x = P.importar(await f.text(), lista);
      if (!gravar(LISTA, x.lista)) return;
      lista = x.lista; desenharLista(); atualizar();
      recado(`${x.novos} ${x.novos === 1 ? 'prompt novo' : 'prompts novos'}` + (x.repetidos ? `, ${x.repetidos} já ${x.repetidos === 1 ? 'estava' : 'estavam'} aqui` : '') + (x.ruins ? `, ${x.ruins} sem condição de ler` : '') + '.');
    } catch (err) { recado(err.message); }
  };
  $('repor').onclick = () => { const antes = lista.length; lista = [...lista, ...copia(Modelos.filter((m) => !lista.some((p) => p.id === m.id)))]; gravar(LISTA, lista); desenharLista(); atualizar(); recado(`${lista.length - antes} modelos de volta. Os seus continuam aqui.`); };
  $('limpar').onclick = () => {
    if (!confirm('Apagar o pedido da tela e todos os prompts que você salvou? Ficam só os modelos prontos. Não dá para desfazer.')) return;
    lista = copia(Modelos); filtro = ''; $('busca').value = '';
    Base.esquecer(LISTA); carregar(vazio()); Base.esquecer(RASCUNHO); desenharLista();
  };

  /* ---- Geral ---- */
  const abrirAba = Base.abas(document.querySelector('.abas'), (id) => id === 'p-biblioteca' && desenharLista());
  $('exemplo').onclick = () => {
    if (!podeTrocar()) return;
    abrirPrompt(Modelos[0], exemploValores);
    // Se a pessoa mudou esse modelo, o exemplo não pode ser salvo por cima dele.
    if (JSON.stringify(lista.find((p) => p.id === Modelos[0].id)?.blocos) !== JSON.stringify(Modelos[0].blocos)) { r.origem = null; gravar(RASCUNHO, r); atualizar(); }
    abrirAba('p-montar');
  };
  desenharBlocos(); desenharCampos(); atualizar(); ordenar(); desenharLista(); abrirAba('p-montar');
})();
