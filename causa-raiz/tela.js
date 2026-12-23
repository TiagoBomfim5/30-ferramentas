(function () {
  'use strict';
  const { $, el } = Base, C = CausaRaiz, medir = Desenho.medirNaTela, CHAVE = 'causa-raiz';
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const guardado = C.abrir(JSON.stringify(Base.ler(CHAVE)));
  let e = guardado.estado || C.novo(), modo = 'peixe', avisou = false;

  const vazio = () => !e.problema.trim() && !C.temEspinha(e) && !e.porques.some((p) => p.trim()) && C.SEIS_M.every(([n], i) => e.categorias[i].nome === n);
  const ehExemplo = () => JSON.stringify([e.problema, e.categorias, e.porques]) === JSON.stringify([C.EXEMPLO.problema, C.EXEMPLO.categorias, C.EXEMPLO.porques]);
  function guardar() {
    if (Base.guardar(CHAVE, { tipo: 'causa-raiz', ...e }) || avisou) return;
    avisou = true;
    Base.recado('O navegador não deixou guardar. Use "Salvar análise" antes de fechar.');
  }

  function desenhar() {
    const onde = $('desenho-' + modo), estilo = getComputedStyle(onde), largura = Math.floor(onde.clientWidth - parseFloat(estilo.paddingLeft) - parseFloat(estilo.paddingRight));
    if (largura > 0) onde.replaceChildren(Desenho.svg(C[modo === 'peixe' ? 'espinha' : 'escada'](e, { largura: Math.max(260, largura), medir })));
  }
  function conferir() {
    const v = C.conferir(e), { passos } = C.corrente(e);
    $('verificacao').hidden = v.tipo === 'vazio';
    $('parecer').textContent = v.texto;
    $('parecer').className = 'nota ' + ({ erro: 'erro', alerta: 'alerta', certo: 'certo' }[v.tipo] || '');
    $('problema').setAttribute('aria-invalid', String(v.tipo === 'erro' && v.campo === 0 && modo === 'porques'));
    document.querySelectorAll('#campos-porques textarea').forEach((t, i) => t.setAttribute('aria-invalid', String(v.tipo === 'erro' && v.campo === i + 1)));
    $('mais').disabled = e.porques.length >= C.MAX || passos.length < e.porques.length;
    $('mais').textContent = e.porques.length >= C.MAX ? 'Sete porquês é o limite' : 'Perguntar mais um porquê';
  }
  function montarElos() {
    const { passos } = C.corrente(e), frases = [e.problema.trim() || '(problema em branco)', ...passos];
    const itens = [];
    for (let i = passos.length; i > 0; i--) {
      const opcao = (valor, nome) => el('label', {}, el('input', { type: 'radio', name: 'elo' + i, value: valor, checked: e.elos[i - 1] === valor, onchange: () => { e.elos[i - 1] = valor; guardar(); conferir(); desenhar(); } }), nome);
      itens.push(el('li', {}, el('p', {}, frases[i].replace(/[.\s]+$/, '') + ', ', el('span', { class: 'portanto' }, 'portanto'), ' ' + frases[i - 1].replace(/^\p{Lu}(?=\p{Ll}|\s)/u, (c) => c.toLowerCase()).replace(/[.\s]+$/, '') + '.'),
        el('fieldset', {}, el('legend', { class: 'so-leitor' }, `O ${i}º porquê explica o passo anterior?`), opcao('sim', 'Faz sentido'), opcao('nao', 'Não convence'))));
    }
    $('elos').replaceChildren(...itens);
  }
  function mudou() { guardar(); conferir(); desenhar(); }

  function montarPorques() {
    $('campos-porques').replaceChildren(...e.porques.map((texto, i) => el('label', {}, `${i + 1}º por quê?`, el('textarea', {
      value: texto, maxlength: 240, rows: 2, placeholder: i ? '' : 'Por que o problema acontece?',
      oninput: (ev) => {
        e.porques[i] = ev.target.value;
        // Texto novo precisa ser relido: vale para o elo de cima e o de baixo.
        e.elos[i] = '';
        if (i + 1 < e.elos.length) e.elos[i + 1] = '';
        montarElos();
        mudou();
      },
    }))));
    montarElos();
  }
  function montarTudo() {
    $('problema').value = e.problema;
    $('grupos').replaceChildren(...e.categorias.map((c, i) => el('div', { class: 'grupo' },
      el('input', { value: c.nome, maxlength: 40, autocomplete: 'off', 'aria-label': `Nome do grupo ${i + 1}`, oninput: (ev) => { c.nome = ev.target.value; mudou(); } }),
      el('textarea', { value: c.causas, rows: 4, maxlength: C.MAX_CAUSAS, 'aria-label': 'Causas de ' + c.nome, placeholder: C.SEIS_M[i][1], oninput: (ev) => { c.causas = ev.target.value; mudou(); } }))));
    for (const g of document.querySelectorAll('.grupo')) g.firstChild.addEventListener('input', () => g.lastChild.setAttribute('aria-label', 'Causas de ' + g.firstChild.value));
    montarPorques();
    conferir();
    desenhar();
  }
  const trocar = (novo) => { e = novo; montarTudo(); guardar(); };

  $('problema').addEventListener('input', () => { e.problema = $('problema').value; e.elos[0] = ''; montarElos(); mudou(); });
  $('mais').addEventListener('click', () => {
    e.porques.push('');
    e.elos.push('');
    montarPorques();
    mudou();
    $('campos-porques').lastChild.querySelector('textarea').focus();
  });
  $('exemplo').addEventListener('click', () => {
    if (!vazio() && !ehExemplo() && !confirm('Trocar a sua análise pelo exemplo? O que você escreveu será apagado.')) return;
    trocar(clone(C.EXEMPLO));
  });
  $('limpar').addEventListener('click', () => {
    if (!vazio() && !confirm('Apagar o problema, a espinha de peixe e os porquês?')) return;
    trocar(C.novo());
    Base.esquecer(CHAVE);
    $('problema').focus();
  });

  const temAlgo = () => (modo === 'peixe' ? C.temEspinha(e) : C.corrente(e).passos.length > 0) || (Base.recado(modo === 'peixe' ? 'Escreva ao menos uma causa na espinha de peixe.' : 'Escreva ao menos o primeiro porquê.'), false);
  const paraArquivo = () => C.comMargem(C[modo === 'peixe' ? 'espinha' : 'escada'](e, { largura: 1200, medir }));
  const nome = () => Base.nomeArquivo((modo === 'peixe' ? 'espinha ' : '5 porques ') + e.problema, 'causa-raiz');
  $('png').addEventListener('click', async () => {
    if (!temAlgo()) return;
    try {
      Base.baixar(nome() + '.png', await Desenho.png(paraArquivo()));
    } catch {
      Base.recado('O desenho ficou grande demais para PNG. Baixe em SVG.');
    }
  });
  $('svg').addEventListener('click', () => temAlgo() && Base.baixar(nome() + '.svg', Desenho.arquivoSvg(paraArquivo()), 'image/svg+xml'));
  $('ia').addEventListener('click', () => {
    if (!C.temEspinha(e) && !C.corrente(e).passos.length) return Base.recado('Escreva ao menos uma causa ou um porquê antes de copiar.');
    Base.copiar(C.pedido(e), 'Pedido copiado. Cole na sua IA: ela vai questionar as causas.');
  });
  $('salvar').addEventListener('click', () => Base.baixar(Base.nomeArquivo('causa raiz ' + e.problema) + '.json', C.salvar(e), 'application/json'));
  $('abrir').addEventListener('click', () => $('arquivo').click());
  $('arquivo').addEventListener('change', async () => {
    const f = $('arquivo').files[0];
    $('arquivo').value = '';
    if (!f) return;
    const r = f.size > 1e6 ? { erro: 'Arquivo grande demais para ser uma análise salva aqui.' } : C.abrir(await f.text());
    if (r.erro) return Base.recado(r.erro);
    if (!vazio() && !confirm('Trocar a análise da tela pela do arquivo?')) return;
    trocar(r.estado);
    Base.recado('Análise aberta.');
  });

  const abrirAba = Base.abas(document.querySelector('.abas'), (id) => { modo = id; conferir(); desenhar(); });
  montarTudo();
  if (!C.temEspinha(e) && C.corrente(e).passos.length) abrirAba('porques');
  document.fonts.ready.then(desenhar);
  let antes = 0;
  new ResizeObserver(() => { const l = document.documentElement.clientWidth; if (l !== antes) { antes = l; desenhar(); } }).observe(document.body);
})();
