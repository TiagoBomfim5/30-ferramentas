(function () {
  'use strict';
  const { el, $, moeda, numero, decimal } = Base, N = Mercado;
  const CHAVE = 'mercado', ENTRADA = 'mercado:entrada', ESTRAGADO = 'mercado:estragado', NA_WEB = /^https?:$/.test(location.protocol);
  const real = (c) => moeda(c / 100), plural = (n, um, varios) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;
  const hoje = () => N.isoLocal();
  const dataCurta = (iso) => { const [a, m, d] = iso.split('-'); return a === hoje().slice(0, 4) ? `${d}/${m}` : `${d}/${m}/${a.slice(2)}`; };
  const quandoFoi = (iso) => { const n = N.dias(hoje()) - N.dias(iso); return n === 0 ? 'hoje' : n === 1 ? 'ontem' : dataCurta(iso); };

  let estado, mem, exemplo = null, semDisco = false, estragou = null, aba = 'p-lista', busca = '', verTodos = false, trava = null, pedindo = false, telaAcesa = null;

  // ---- guardar ----
  /** Lê do aparelho. O que não dá para entender vai para uma cópia à parte, nunca para o lixo. */
  function carregar() {
    let bruto;
    try { bruto = localStorage.getItem('30f:' + CHAVE); } catch { semDisco = true; return estado || N.vazio(); }
    if (bruto === null) return N.vazio();
    let v = null;
    try { v = N.validar(JSON.parse(bruto)); } catch { /* cai no caso de baixo */ }
    if (!v || v.perdidos) {
      estragou = { bruto, perdidos: v ? v.perdidos : 0 };
      try { localStorage.setItem('30f:' + ESTRAGADO, bruto); } catch { /* sem espaço: o botão do aviso ainda baixa */ }
      if (v) Base.guardar(CHAVE, v.estado); else Base.esquecer(CHAVE);
    }
    return v ? v.estado : N.vazio();
  }
  /** recado: texto, ou função chamada depois da mudança (aparece mesmo se nada mudou). Toda mudança parte do que está no aparelho agora, para duas abas abertas não se atropelarem. */
  function mudar(fn, recado, extra) {
    const antes = exemplo || semDisco ? estado : carregar(), depois = fn(antes) || antes;
    estado = depois;
    if (depois !== antes) {
      if (exemplo) exemplo.estado = depois; else semDisco = !Base.guardar(CHAVE, depois);
    }
    desenhar();
    const texto = typeof recado === 'function' ? recado() : depois !== antes && recado;
    if (texto) avisar(texto, depois === antes ? [] : [...(extra || []), ['Desfazer', () => mudar((e) => N.desfazer(e, antes, depois))]]);
    return depois !== antes;
  }
  const mudarItem = (id, fn, recado, extra) => {
    const foi = mudar((e) => (e.lista.some((i) => i.id === id) ? { ...e, lista: e.lista.map((i) => (i.id === id ? { ...i, ...fn(i) } : i)) } : e), recado, extra);
    if (!foi && !estado.lista.some((i) => i.id === id)) avisar('Esse item saiu da lista em outra janela.');
    return foi;
  };

  let relogio;
  function avisar(texto, acoes = []) {
    clearTimeout(relogio);
    document.querySelector('.aviso')?.remove();
    const caixa = el('div', { class: 'aviso', role: 'status' }, el('span', null, texto), acoes.map(([t, f]) => el('button', { type: 'button', onclick: () => { caixa.remove(); f(); } }, t)));
    document.body.append(caixa);
    relogio = setTimeout(() => caixa.remove(), acoes.length ? 8000 : 4500);
  }

  // ---- folhas (dialog) ----
  function folha(titulo, conteudo, { trancada, aoFechar } = {}) {
    const d = el('dialog', { 'aria-label': titulo });
    const fechar = () => { d.close(); };
    d.append(el('div', { class: 'folha' }, el('div', { class: 'folha-topo' }, el('h2', null, titulo), el('button', { type: 'button', class: 'solto', onclick: fechar }, 'Fechar')), conteudo));
    if (!trancada) d.addEventListener('pointerdown', (e) => { if (e.target !== d) return; const r = d.getBoundingClientRect(); if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) fechar(); });
    d.addEventListener('close', () => { d.remove(); aoFechar?.(); });
    document.body.append(d);
    d.showModal();
    return fechar;
  }
  const botao = (texto, onclick, classe, mais) => el('button', { type: 'button', class: classe, onclick, ...mais }, texto);
  function perguntar(titulo, texto, sim, fazer) {
    const fechar = folha(titulo, [el('p', null, texto), el('div', { class: 'pe-folha' }, botao(sim, () => { fechar(); fazer(); }, 'perigo'), botao('Deixar como está', () => fechar()))]);
  }
  const erroEm = (campo, no, texto) => {
    no.textContent = texto || ''; no.hidden = !texto;
    if (texto) { campo.setAttribute('aria-invalid', 'true'); campo.setAttribute('aria-describedby', no.id); campo.focus(); } else { campo.removeAttribute('aria-invalid'); campo.removeAttribute('aria-describedby'); }
  };
  /** Dinheiro digitado em centavos. null se vazio, NaN se não der para entender. */
  function centavos(texto) {
    if (!texto.trim()) return null;
    const v = numero(texto), c = Math.round(v * 100);
    return v > 0 && Math.abs(v * 100 - c) < 1e-6 && c <= N.LIMITES.preco ? c : NaN;
  }
  const deCentavos = (c) => decimal(c / 100);

  // ---- montar a lista ----
  const novo = $('novo');
  function reclamarNovo(texto) { erroEm(novo, $('novo-erro'), texto); }
  function juntarItens(itens, sobrou = 0, copia = false) {
    let r;
    mudar((e) => { r = N.juntar(e.lista, itens, copia); return r.novos.length || r.somados.length ? { ...e, lista: r.lista } : e; }, () => {
      const partes = [], um = (l, texto) => l.length === 1 && texto(l[0]);
      if (r.novos.length) partes.push(um(r.novos, (i) => `${i.nome} entrou na lista.`) || `${r.novos.length} itens entraram na lista.`);
      if (r.somados.length) partes.push(um(r.somados, (i) => `${i.nome} já estava: agora é ${N.quantidadeTexto(i)}.`) || `${r.somados.length} já estavam e a quantidade aumentou.`);
      if (r.repetidos.length) partes.push(um(r.repetidos, (i) => `${i.nome} já estava na lista.`) || `${r.repetidos.length} já estavam na lista.`);
      if (r.fora + sobrou) partes.push(`${r.fora + sobrou} não couberam.`);
      return partes.join(' ');
    });
    return r;
  }
  const conhecidos = () => [...mem.values()].map((e) => e.nome).concat(estado.lista.map((i) => i.nome));
  $('juntar').addEventListener('submit', (e) => {
    e.preventDefault();
    const { itens, sobrou } = N.lerTexto(novo.value, conhecidos());
    if (!itens.length) return reclamarNovo(novo.value.trim() ? 'Escreva o nome do produto, como "2 leite".' : 'Escreva o que falta. Separe com vírgula: arroz, feijão e 2 leite.');
    juntarItens(itens, sobrou);
    novo.value = ''; reclamarNovo(''); completar(); novo.focus();
  });
  // Lista colada de outro lugar vem com uma coisa por linha, e o campo juntaria tudo numa palavra só.
  novo.addEventListener('paste', (e) => {
    const t = e.clipboardData?.getData('text') || '';
    if (!/\n/.test(t.trim())) return;
    e.preventDefault();
    novo.setRangeText(t.trim().split(/[\r\n]+/).map((l) => l.trim()).filter(Boolean).join(', '), novo.selectionStart, novo.selectionEnd, 'end');
    completar();
  });
  const ultimoPedaco = () => { const m = /^(.*(?:[,;]|\se\s))?\s*(.*)$/is.exec(novo.value); return [m[1] || '', m[2]]; };
  function completar() {
    const [antes, trecho] = ultimoPedaco();
    $('completa').replaceChildren(...N.completar(trecho, mem, estado.lista).map((s) => {
      const q = N.quantidadeTexto(s);
      return botao(q ? `${s.nome} (${q})` : s.nome, () => {
        const r = N.lerTexto(antes, conhecidos());
        juntarItens([...r.itens, { ...s, nome: s.nome }], r.sobrou);
        novo.value = ''; completar(); novo.focus();
      }, 'ficha');
    }));
  }
  novo.addEventListener('input', () => { if (novo.hasAttribute('aria-invalid')) reclamarNovo(''); completar(); });

  // ---- está na hora ----
  const aprender = (s) => (s.aprendendo.length ? `Ainda aprendendo: ${s.aprendendo.slice(0, 2).map((x) => `${x.nome} (${x.n} de 3 compras)`).join(', ')}${s.aprendendo.length > 2 ? ` e mais ${s.aprendendo.length - 2}` : ''}.` : '');
  const paraLista = (x) => ({ nome: x.nome, q: x.q, u: x.u, t: x.t });
  function desenharHora() {
    const s = N.sugestoes(estado, hoje(), mem), caixa = $('hora'), nos = [], abertos = new Set([...caixa.querySelectorAll('details[open]')].map((d) => d.dataset.f));
    if (estado.comprando) return caixa.replaceChildren();
    const linha = (x) => el('li', null,
      el('button', { type: 'button', class: 'poe', 'data-f': 'poe-' + x.k, onclick: () => juntarItens([paraLista(x)]) }, el('span', null, el('b', null, x.nome), N.quantidadeTexto(x) && ` (${N.quantidadeTexto(x)})`, el('small', null, `a cada ${plural(x.cada, 'dia', 'dias')} mais ou menos, faz ${x.faz}`))),
      botao('Hoje não', () => mudar((e) => ({ ...e, adiados: { ...e.adiados, [x.k]: N.adiarAte(hoje(), x.cada) } }), `${x.nome} volta a aparecer em ${dataCurta(N.adiarAte(hoje(), x.cada))}.`), 'solto', { 'aria-label': `Hoje não: ${x.nome}` }));
    const cabem = estado.lista.length ? 2 : 4; // com lista feita, ela não pode sumir para baixo
    if (s.hora.length) {
      nos.push(el('div', { class: 'titulo-linha' }, el('h2', null, 'Está na hora de comprar'), s.hora.length > 1 && botao(`Juntar os ${s.hora.length}`, () => juntarItens(s.hora.map(paraLista)), 'solto')));
      nos.push(el('ul', { class: 'na-hora' }, s.hora.slice(0, cabem).map(linha)));
      if (s.hora.length > cabem) nos.push(el('details', { 'data-f': 'mais', open: abertos.has('mais') }, el('summary', null, `Mais ${s.hora.length - cabem} na hora`), el('ul', { class: 'na-hora' }, s.hora.slice(cabem).map(linha))));
    } else if (estado.compras.length && !s.aprendendo.length) nos.push(el('p', { class: 'quieto' }, 'Pelo seu ritmo, nada mais está na hora hoje.'));
    if (s.costume.length) nos.push(el('details', { 'data-f': 'costume', open: abertos.has('costume') || (!s.hora.length && !estado.lista.length) }, el('summary', null, 'O que você costuma comprar'),
      el('div', { class: 'fichas' }, s.costume.slice(0, 24).map((x) => botao(x.nome, () => juntarItens([paraLista(x)]), 'ficha', { 'data-f': 'cos-' + x.k })))));
    if (s.aprendendo.length) nos.push(el('p', { class: 'quieto' }, aprender(s)));
    caixa.replaceChildren(...nos);
  }
  const BASICO = ['Arroz', 'Feijão', 'Leite', 'Pão', 'Ovos', 'Café', 'Óleo', 'Açúcar', 'Banana', 'Tomate', 'Cebola', 'Detergente', 'Papel higiênico', 'Sabão em pó'];

  // ---- lista ----
  function sobreItem(it) {
    const c = N.conta(it), p = N.precoLembrado(mem.get(N.chave(it.nome)), N.baseDe(it)), nos = [];
    if (c) {
      if (N.fatorDe(it) !== 1) nos.push(N.precoTexto(c.cada, c.base) + (c.base === 'un' ? ' cada' : ''));
      if (p) nos.push(...mudanca(c.cada, p.ultimo.cada, 'que na última vez'));
    } else if (p) {
      // "Arroz 5 kg" se lembra pelo preço do pacote, que é o que está na prateleira.
      nos.push('último ' + (p.ultimo.m === 'total' && p.ultimo.fator === N.fatorDe(it) ? real(p.ultimo.total) : N.precoTexto(p.ultimo.cada, p.ultimo.base)));
      if (p.variacao) nos.push(el('span', { class: p.variacao > 0 ? 'subiu' : 'baixou' }, `${p.variacao > 0 ? 'subiu' : 'baixou'} ${Math.abs(p.variacao)}%`));
    }
    if (it.de) nos.push((/^(Manda pra cá|Casa e carro em dia|O que tem pra jantar\??)$/i.test(it.de) ? 'veio de ' : /^Acabou /.test(it.de) ? '' : 'para ') + it.de);
    return nos.length ? el('small', { class: 'fraco' }, nos.flatMap((n, i) => (i ? [' · ', n] : [n]))) : null;
  }
  function mudanca(agora, antes, fim) {
    const v = N.variacao(agora, antes);
    return v ? [el('span', { class: v > 0 ? 'subiu' : 'baixou' }, `${Math.abs(v)}% ${v > 0 ? 'mais caro' : 'mais barato'} ${fim}`)] : ['mesmo preço da última vez'];
  }
  function linhaItem(it) {
    const q = N.quantidadeTexto(it), c = N.conta(it), nomeTodo = it.nome + (q ? ', ' + q : '');
    const corpo = [el('span', null, el('span', { class: 'nome' }, it.nome), sobreItem(it)), q && el('span', { class: 'qtd' }, q)];
    const marca = (inteiro) => el('button', { type: 'button', role: 'checkbox', 'aria-checked': String(it.ok), 'aria-label': nomeTodo, class: 'marca-item' + (inteiro ? ' inteiro' : ''), 'data-f': 'm-' + it.id, onclick: () => marcar(it) }, el('span', { class: 'quadro' }), inteiro && el('span', { class: 'corpo' }, corpo));
    return el('li', { class: 'item' + (it.ok ? ' ok' : '') },
      marca(estado.comprando),
      !estado.comprando && el('button', { type: 'button', class: 'corpo', 'aria-label': `Mudar ${nomeTodo}`, 'data-f': 'c-' + it.id, onclick: () => abrirItem(it) }, corpo),
      (estado.comprando || it.ok || c) && el('button', { type: 'button', class: 'valor-item' + (c ? ' tem' : ''), 'aria-label': c ? `Preço de ${it.nome}: ${real(c.total)}. Mudar` : `Pôr preço em ${it.nome}`, 'data-f': 'v-' + it.id, onclick: () => abrirItem(it, 'preco') }, c ? real(c.total) : 'R$'));
  }
  function marcar(it) {
    const vai = !it.ok;
    mudarItem(it.id, () => ({ ok: vai }), vai ? `${it.nome} no carrinho.` : `${it.nome} voltou para a lista.`, vai && !it.preco ? [['Pôr preço', () => { const agora = estado.lista.find((i) => i.id === it.id); if (agora) abrirItem(agora, 'preco'); }]] : []);
  }
  function desenharLista() {
    const falta = estado.lista.filter((i) => !i.ok), pego = estado.lista.filter((i) => i.ok), nos = [];
    const grupo = (nome, itens) => el('section', { class: 'setor' }, el('h3', null, nome, el('span', null, itens.length)), el('ul', null, itens.map(linhaItem)));
    if (!estado.lista.length) {
      nos.push(el('div', { class: 'comeco' }, estado.compras.length
        ? el('p', null, 'Lista vazia. Escreva o que falta ou toque no que está na hora de comprar.')
        : [el('p', null, el('strong', null, 'Comece tocando no que falta em casa:')), el('div', { class: 'fichas' }, BASICO.map((n) => botao(n, () => juntarItens([{ nome: n, q: null, u: 'un', t: null }]), 'ficha'))), el('p', { class: 'fraco' }, 'A cada compra que você fechar, ela aprende o seu ritmo e os preços.')]));
    } else {
      if (!estado.comprando && !estado.compras.length) {
        const fora = new Set(estado.lista.map((i) => N.chave(i.nome))), resto = BASICO.filter((n) => !fora.has(N.chave(n)));
        if (resto.length) nos.push(el('div', { class: 'fichas', style: 'margin-bottom:16px' }, resto.slice(0, 8).map((n) => botao(n, () => juntarItens([{ nome: n, q: null, u: 'un', t: null }]), 'ficha'))));
      }
      if (estado.comprando && !falta.length) nos.push(el('p', { class: 'nota certo' }, 'Tudo no carrinho. Quando passar no caixa, feche a compra aqui embaixo.'));
      for (const g of N.agrupar(falta, estado.setores, estado.ordem)) nos.push(grupo(g.nome, g.itens));
      if (pego.length) nos.push(grupo('No carrinho', pego));
      nos.push(el('div', { class: 'linha acoes-lista' }, !estado.comprando && botao('Mandar a lista', mandar), !estado.comprando && botao('Esvaziar', () => mudar((e) => ({ ...e, lista: [] }), 'Lista esvaziada.'), 'solto')));
    }
    $('itens').replaceChildren(...nos);
  }
  function desenharBarra() {
    const barra = $('barra'), soma = N.somaCarrinho(estado.lista);
    barra.hidden = !estado.lista.length || aba !== 'p-lista';
    barra.className = 'barra-pe';
    if (barra.hidden) return;
    if (!estado.comprando && !soma.itens) {
      const e = N.estimar(estado.lista, mem);
      return barra.replaceChildren(el('div', { class: 'quanto' }, e.com ? [el('strong', null, real(e.total)), el('span', null, e.sem ? `estimativa, ${e.sem} sem preço` : 'estimativa pelos últimos preços')] : [el('strong', null, plural(estado.lista.length, 'item', 'itens')), el('span', null, 'anote preços e ela estima')]), botao('Ir às compras', comecar, 'principal'));
    }
    const lim = estado.limite, sobra = lim ? lim - soma.total : 0;
    barra.classList.toggle('estourou', !!lim && sobra < 0);
    const situacao = lim ? (sobra < 0 ? `passou ${real(-sobra)} do limite` : `ainda cabem ${real(sobra)}`) : 'pôr um limite de gasto';
    barra.replaceChildren(
      el('div', { class: 'quanto' }, el('button', { type: 'button', onclick: porLimite, 'aria-label': `Carrinho: ${real(soma.total)}. ${situacao}` }, el('strong', null, real(soma.total)), el('span', null, situacao + (soma.semPreco ? `, ${soma.semPreco} sem preço` : '')), lim ? el('span', { class: 'trilho' }, el('i', { style: `width:${Math.min(100, (soma.total / lim) * 100)}%` })) : null)),
      soma.itens ? botao('Fechar compra', fechar, 'principal') : botao('Fechar compra', fechar, 'principal', { disabled: true }));
  }
  function porLimite() {
    const campo = el('input', { id: 'f-limite', type: 'text', inputmode: 'decimal', autocomplete: 'off', class: 'dinheiro', value: estado.limite ? deCentavos(estado.limite) : '', placeholder: '250,00' }), erro = el('p', { class: 'erro-campo', id: 'f-limite-erro', hidden: true });
    const fecharFolha = folha('Limite de gasto', el('form', { class: 'pilha', novalidate: true, onsubmit: (e) => {
      e.preventDefault();
      const c = centavos(campo.value);
      if (Number.isNaN(c)) return erroEm(campo, erro, 'Escreva como 250 ou 250,00.');
      fecharFolha(); mudar((s) => ({ ...s, limite: c }));
    } }, el('label', { for: 'f-limite' }, 'Quanto você quer gastar, em R$', campo), erro, el('p', { class: 'fraco' }, 'Fica valendo para as próximas compras. Deixe vazio para tirar.'), el('div', { class: 'pe-folha' }, el('button', { class: 'principal' }, 'Guardar limite'))));
    campo.select();
  }

  // ---- no mercado ----
  function comecar() { mudar((e) => ({ ...e, comprando: true })); scrollTo(0, 0); }
  function sair() { mudar((e) => ({ ...e, comprando: false })); scrollTo(0, 0); }
  async function segurarTela() {
    const quer = estado.comprando && document.visibilityState === 'visible';
    if (!quer) { trava?.release().catch(() => {}); trava = null; return; }
    if (pedindo || (trava && !trava.released)) return;
    pedindo = true;
    try {
      if (!navigator.wakeLock) throw 0;
      const nova = await navigator.wakeLock.request('screen');
      if (!estado.comprando) return void nova.release().catch(() => {});
      trava = nova;
      telaAcesa = true;
    } catch { telaAcesa = false; } finally { pedindo = false; }
    desenharPasso();
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { receberEntrada(); desenhar(); } segurarTela(); });
  function desenharPasso() {
    const p = $('passo-compra');
    const noCarrinho = estado.lista.filter((i) => i.ok).length;
    p.hidden = !estado.comprando && !noCarrinho;
    document.querySelector('label[for=novo]').textContent = estado.comprando ? 'Lembrou de mais alguma coisa?' : 'O que está faltando?';
    if (p.hidden) return p.replaceChildren();
    // Quem saiu sem querer precisa de um caminho de volta: a barra já virou "Fechar compra".
    if (!estado.comprando) return p.replaceChildren(el('div', { class: 'passo' }, el('div', null, el('strong', null, 'Compra aberta'), el('span', null, `${plural(noCarrinho, 'item', 'itens')} no carrinho.`)), botao('Voltar às compras', comecar, 'principal')));
    const falta = estado.lista.filter((i) => !i.ok).length;
    p.replaceChildren(el('div', { class: 'passo' }, el('div', null, el('strong', null, falta ? `Falta${falta > 1 ? 'm' : ''} ${falta}` : 'Pegou tudo'), el('span', null, telaAcesa === false ? 'Este navegador não segura a tela acesa: ela pode apagar.' : 'Toque no item quando pegar. R$ põe o preço.')), botao('Sair das compras', sair)));
  }
  function fechar() {
    const soma = N.somaCarrinho(estado.lista), resto = estado.lista.length - soma.itens;
    const locais = [...new Set([...estado.compras].sort((a, b) => (a.data < b.data ? 1 : -1)).map((c) => c.local).filter(Boolean))].slice(0, 4);
    const local = el('input', { id: 'f-local', type: 'text', maxlength: 40, autocomplete: 'off', placeholder: 'nome do mercado' }), data = el('input', { id: 'f-data', type: 'date', value: hoje(), max: hoje(), min: '2000-01-01' }), erro = el('p', { class: 'erro-campo', id: 'f-data-erro', hidden: true });
    const fecharFolha = folha('Fechar a compra', el('form', { class: 'pilha', novalidate: true, onsubmit: (e) => {
      e.preventDefault();
      if (!N.dataValida(data.value) || data.value > hoje()) return erroEm(data, erro, 'Escolha uma data que existe, até hoje.');
      fecharFolha();
      let total = 0;
      mudar((s) => { const f = N.fecharCompra(s, { data: data.value, local: local.value }); if (f) total = N.totalCompra(f.compra); return f ? f.estado : s; }, () => (total ? `Compra guardada: ${real(total)}.` : 'Compra guardada.'));
      scrollTo(0, 0);
      if (NA_WEB && !exemplo) navigator.storage?.persist?.().catch(() => {}); // pede ao navegador para não apagar sozinho
    } }, el('p', { class: 'numerao' }, real(soma.total)), el('p', null, plural(soma.itens, 'item no carrinho', 'itens no carrinho') + (soma.semPreco ? `, ${soma.semPreco} sem preço` : '') + '. ' + (resto ? `${plural(resto, 'item fica', 'itens ficam')} na lista para a próxima.` : 'A lista fica limpa.')),
    el('label', { for: 'f-local' }, 'Onde foi? ', el('small', null, '(opcional)'), local), locais.length > 0 && el('div', { class: 'fichas' }, locais.map((l) => botao(l, () => { local.value = l; }))),
    el('details', null, el('summary', null, 'Foi em outro dia'), el('label', { for: 'f-data' }, 'Data da compra', data)), erro,
    el('div', { class: 'pe-folha' }, el('button', { class: 'principal' }, 'Guardar compra'))));
  }

  // ---- folha do item: serve para a lista e para uma compra guardada ----
  /** alvo.guardar recebe {nome, q, u, t, preco, setor}. */
  function editarItem(it, { titulo, foco, guardar, tirar, comSetor }) {
    const setorAntes = N.setorDe(it.nome, estado.setores), p0 = N.precoLembrado(mem.get(N.chave(it.nome)));
    const qtd = el('input', { id: 'f-qtd', type: 'text', autocomplete: 'off', maxlength: 40, value: N.quantidadeTexto(it), placeholder: '1' });
    const preco = el('input', { id: 'f-preco', type: 'text', inputmode: 'decimal', autocomplete: 'off', class: 'dinheiro', value: it.preco ? deCentavos(it.preco.v) : '', placeholder: '0,00' });
    const nome = el('input', { id: 'f-nome', type: 'text', autocomplete: 'off', maxlength: N.LIMITES.nome, value: it.nome });
    const setor = el('select', { id: 'f-setor' }, N.CODIGOS.map((c) => el('option', { value: c }, N.NOME_SETOR.get(c))));
    setor.value = setorAntes;
    const erroP = el('p', { class: 'erro-campo', id: 'f-preco-erro', hidden: true }), erroN = el('p', { class: 'erro-campo', id: 'f-nome-erro', hidden: true });
    const modos = el('div'), vivo = el('p', { class: 'fraco', 'aria-live': 'polite' });
    let modo = it.preco?.m || null;
    const agora = () => { const q = N.lerQuantidade(qtd.value), base = { nome: it.nome, ...q }; return { ...base, m: modo || N.modoPadrao(base, setor.value, p0 && p0.ultimo) }; };
    function atualizar() {
      const a = agora(), varios = N.fatorDe(a) !== 1, base = N.baseDe(a);
      if (preco.hasAttribute('aria-invalid')) { preco.removeAttribute('aria-invalid'); erroP.hidden = true; }
      const opcao = (m, texto) => el('button', { type: 'button', 'aria-pressed': String(a.m === m), onclick: () => { modo = m; atualizar(); modos.querySelector('[aria-pressed=true]')?.focus(); } }, texto);
      modos.replaceChildren(varios ? el('div', { class: 'escolha', role: 'group', 'aria-label': 'Esse preço é de quê' }, opcao('cada', { kg: 'por kg', l: 'por litro', un: 'de cada um' }[base] || 'de cada ' + N.UNIDADES[base][0]), opcao('total', 'de tudo')) : '');
      const c = centavos(preco.value), nos = [];
      if (c && !Number.isNaN(c)) {
        const k = N.conta({ ...a, preco: { v: c, m: a.m } }), lembra = N.precoLembrado(mem.get(N.chave(it.nome)), k.base);
        if (varios) nos.push(a.m === 'cada' ? `${N.quantidadeTexto(a)} x ${N.precoTexto(k.cada, k.base)} = ${real(k.total)}` : `Sai a ${N.precoTexto(k.cada, k.base)}${k.base === 'un' ? ' cada' : ''}`);
        if (lembra) {
          const vezes = k.cada / lembra.ultimo.cada;
          nos.push(el('span', null, vezes > 4 || vezes < 0.25 ? [el('span', { class: 'subiu' }, `Confira: da última vez foi ${N.precoTexto(lembra.ultimo.cada, k.base)}`)] : mudanca(k.cada, lembra.ultimo.cada, 'que na última vez')));
        }
      }
      vivo.replaceChildren(...nos.flatMap((n, i) => (i ? [' · ', n] : [n])));
      vivo.hidden = !nos.length;
    }
    const passo = (d) => { const a = N.lerQuantidade(qtd.value), q = a.t ? null : (a.q ?? 1), salto = { g: 100, ml: 100, kg: 0.5, l: 0.5 }[a.u] || 1; if (q === null) return qtd.focus(); const n = Math.round((q + d * salto) * 1000) / 1000; if (n > 0) { qtd.value = N.quantidadeTexto({ q: n, u: a.u }); atualizar(); } };
    for (const c of [qtd, preco]) c.addEventListener('input', atualizar);
    setor.addEventListener('change', atualizar);
    const doPacote = (p) => (p.m === 'total' && p.fator !== 1 ? `${real(p.total)} (${N.precoTexto(p.cada, p.base)})` : N.precoTexto(p.cada, p.base));
    const lembra = p0 && el('div', { class: 'lembra' }, el('p', null, 'Último: ', el('strong', null, doPacote(p0.ultimo)), `, ${quandoFoi(p0.ultimo.data)}${p0.ultimo.local ? ' em ' + p0.ultimo.local : ''}`), p0.vezes > 1 && el('p', null, 'Menor: ', el('strong', null, doPacote(p0.menor)), `, ${quandoFoi(p0.menor.data)}${p0.menor.local ? ' em ' + p0.menor.local : ''}`));
    const blocoQ = el('div', null, el('label', { for: 'f-qtd' }, 'Quantidade ', el('small', null, 'como 2, 500 g ou 1,5 kg')), el('div', { class: 'passos' }, botao('-', () => passo(-1), '', { 'aria-label': 'Diminuir' }), qtd, botao('+', () => passo(1), '', { 'aria-label': 'Aumentar' })));
    const blocoP = el('div', { class: 'pilha', style: 'gap:8px' }, el('label', { for: 'f-preco' }, 'Preço, em R$', preco), erroP, modos, vivo);
    const fecharFolha = folha(titulo, el('form', { class: 'pilha', novalidate: true, onsubmit: (e) => {
      e.preventDefault();
      const c = centavos(preco.value), n = N.limpo(nome.value), a = agora();
      if (Number.isNaN(c)) return erroEm(preco, erroP, 'Escreva como 5,49. Deixe vazio se não souber.');
      if (!n) { erroEm(nome, erroN, 'Escreva o nome do produto.'); return; }
      fecharFolha();
      guardar({ nome: n, q: a.q, u: a.u, t: a.t, preco: c ? { v: c, m: a.m } : null, setor: setor.value !== setorAntes ? setor.value : null });
    } }, foco === 'preco' ? [blocoP, lembra, blocoQ] : [blocoQ, lembra, blocoP],
    el('details', { open: !!comSetor && foco !== 'preco' }, el('summary', null, comSetor ? 'Setor e nome' : 'Nome'), el('div', { class: 'pilha' }, comSetor && el('label', { for: 'f-setor' }, 'Setor ', el('small', null, 'ela lembra da próxima vez'), setor), el('label', { for: 'f-nome' }, 'Nome', nome), erroN)),
    el('div', { class: 'pe-folha' }, el('button', { class: 'principal' }, 'Guardar'), botao('Tirar', () => { fecharFolha(); tirar(); }, 'perigo'))));
    atualizar();
    if (foco === 'preco') { preco.focus(); preco.select(); } else if (!matchMedia('(pointer: coarse)').matches) { qtd.focus(); qtd.select(); }
  }
  function abrirItem(it, foco) {
    editarItem(it, { titulo: it.nome, foco, comSetor: true,
      guardar: ({ setor, ...novoItem }) => {
        const marcou = estado.comprando && novoItem.preco && !it.ok;
        if (setor) mudar((e) => ({ ...e, setores: { ...e.setores, [N.chave(novoItem.nome)]: setor } }));
        mudarItem(it.id, () => ({ ...novoItem, ok: it.ok || !!marcou }), marcou ? `${novoItem.nome} no carrinho.` : null);
      },
      tirar: () => mudar((e) => ({ ...e, lista: e.lista.filter((i) => i.id !== it.id) }), `${it.nome} saiu da lista.`) });
  }

  // ---- mandar e receber ----
  function mandar() {
    const falta = estado.lista.filter((i) => !i.ok), lista = falta.length ? falta : estado.lista, h = NA_WEB ? N.paraHash(lista) : null;
    const link = h && location.origin + location.pathname + h, com = el('input', { type: 'checkbox', id: 'f-link', checked: !!link, onchange: () => atualizar() });
    const previa = el('pre', { class: 'previa', tabindex: 0, 'aria-label': 'Como a mensagem vai' }), zap = el('a', { class: 'botao principal', target: '_blank', rel: 'noopener noreferrer' }, 'Abrir o WhatsApp');
    let texto = '';
    const atualizar = () => { texto = N.paraTexto(lista, estado.setores, estado.ordem, com.checked && link); previa.textContent = texto; const url = 'https://wa.me/?text=' + encodeURIComponent(texto); zap.hidden = url.length > 12000; zap.href = url; };
    atualizar();
    const fecharFolha = folha('Mandar a lista', [previa,
      link ? [el('label', { class: 'marca' }, com, 'Pôr junto o link que abre a lista'), el('p', { class: 'fraco' }, 'Quem tiver o link vê estes itens. Preço e histórico não vão. É uma cópia: o que um riscar não aparece no outro.')]
        : el('p', { class: 'nota alerta' }, NA_WEB ? 'A lista é grande demais para caber num link. Mande só o texto.' : 'O link que abre a lista só funciona na versão da internet. Por aqui vai o texto.'),
      el('div', { class: 'pe-folha' }, zap, botao('Copiar texto', () => { fecharFolha(); Base.copiar(texto, 'Lista copiada.'); }), link && botao('Copiar só o link', () => { fecharFolha(); Base.copiar(link, 'Link copiado. Quem tiver o link vê a lista.'); }),
        navigator.share && botao('Outro aplicativo', () => navigator.share({ text: texto }).then(() => fecharFolha(), () => {})))]);
  }
  const limparEndereco = () => { try { history.replaceState(null, '', location.pathname + location.search); } catch { location.hash = ''; } };
  function receberLink() {
    const r = N.deHash(location.hash);
    if (!r) return;
    limparEndereco();
    if (!r.ok) return avisar(r.motivo);
    if (exemplo) sairDoExemplo();
    abrir('p-lista');
    const tem = estado.lista.length;
    const fecharFolha = folha('Chegou uma lista', [el('p', null, `${plural(r.itens.length, 'item', 'itens')}. ` + (tem ? `Você já tem ${plural(tem, 'item', 'itens')} na sua, e nada some sem você mandar.` : 'Nada entra sem você mandar.')),
      el('pre', { class: 'previa', tabindex: 0, 'aria-label': 'Itens que chegaram' }, r.itens.map((i) => i.nome + (N.quantidadeTexto(i) ? ` (${N.quantidadeTexto(i)})` : '')).join('\n')),
      el('div', { class: 'pe-folha' }, botao(tem ? 'Juntar à minha' : 'Pôr na minha lista', () => { fecharFolha(); juntarItens(r.itens, 0, true); }, 'principal'),
        tem > 0 && botao('Trocar a minha por esta', () => { fecharFolha(); mudar((e) => ({ ...e, lista: N.juntar([], r.itens).lista }), 'Lista trocada.'); }, 'perigo'), botao('Não quero', () => fecharFolha()))]);
  }
  /** Itens que outra ferramenta deixou. Com a trava, duas janelas abertas não pegam os mesmos. */
  async function receberEntrada() {
    if (exemplo || semDisco) return;
    const pegar = () => {
      const bruto = Base.ler(ENTRADA, []), itens = N.lerEntrada(bruto);
      if (!itens.length) { if (Array.isArray(bruto) && bruto.length) Base.guardar(ENTRADA, []); return; }
      const de = [...new Set(itens.map((i) => i.de).filter(Boolean))];
      let r;
      mudar((e) => { r = N.juntar(e.lista, itens); return { ...e, lista: r.lista }; }, () => `${plural(itens.length, 'item chegou', 'itens chegaram')}${de.length ? ' de ' + (de.length > 2 ? de.slice(0, 2).join(', ') + ' e outros' : de.join(' e ')) : ''}.${r.fora ? ` ${r.fora} não couberam.` : ''}`);
      // Só esvazia depois de guardar: se faltou espaço, os itens continuam lá.
      if (!semDisco) Base.guardar(ENTRADA, []);
    };
    if (navigator.locks) try { return await navigator.locks.request('30f-mercado-entrada', pegar); } catch { /* sem trava, segue */ }
    pegar();
  }

  // ---- qual compensa ----
  const MEDIDAS = [['g', 'g'], ['kg', 'kg'], ['ml', 'ml'], ['l', 'L'], ['un', 'unidade'], ['m', 'metro']], opcaoVazia = (u = 'g') => ({ preco: '', tam: '', u, promo: 'sem', leve: '3', pague: '2', pct: '50' });
  let opcoes = [opcaoVazia(), opcaoVazia()];
  const letra = (i) => 'ABCDE'[i];
  function desenharOpcoes(foco) {
    $('opcoes').replaceChildren(...opcoes.map((o, i) => {
      const liga = (campo, attrs) => el('input', { id: `${campo}-${i}`, type: 'text', autocomplete: 'off', value: o[campo], 'data-campo': campo, 'data-i': i, oninput: (e) => { o[campo] = e.target.value; calcular(); }, ...attrs });
      const medida = el('select', { id: 'u-' + i, onchange: (e) => { o.u = e.target.value; opcoes.slice(i + 1).forEach((x, k) => { if (!x.tam) { x.u = o.u; $('u-' + (i + 1 + k)).value = o.u; } }); calcular(); } }, MEDIDAS.map(([v, t]) => el('option', { value: v }, t)));
      medida.value = o.u;
      const promo = el('select', { 'aria-label': `Promoção da embalagem ${letra(i)}`, id: 'promo-' + i, onchange: (e) => { o.promo = e.target.value; desenharOpcoes('promo-' + i); } }, el('option', { value: 'sem' }, 'Sem promoção'), el('option', { value: 'leve' }, 'Leve e pague'), el('option', { value: 'segunda' }, 'Desconto na 2ª unidade'));
      promo.value = o.promo;
      return el('fieldset', { class: 'embalagem' }, el('legend', { 'aria-label': 'Embalagem ' + letra(i) }, letra(i)),
        el('div', { class: 'campos-e' }, el('label', { for: 'preco-' + i }, 'Preço, R$', liga('preco', { inputmode: 'decimal', placeholder: i ? '22,90' : '12,90', enterkeyhint: 'next' })), el('label', { for: 'tam-' + i }, 'Quanto vem', liga('tam', { placeholder: i ? '1000' : '500', enterkeyhint: 'next' })), el('label', { for: 'u-' + i }, 'Medida', medida)),
        el('div', { class: 'extra' }, promo, o.promo === 'leve' && [el('label', null, 'Leve', liga('leve', { inputmode: 'numeric' })), el('label', null, 'pague', liga('pague', { inputmode: 'numeric' }))], o.promo === 'segunda' && el('label', null, liga('pct', { inputmode: 'numeric' }), '% na segunda'),
          opcoes.length > 2 && botao('Tirar', () => { opcoes.splice(i, 1); desenharOpcoes(); }, 'solto', { 'aria-label': 'Tirar a embalagem ' + letra(i) })), el('p', { class: 'erro-campo', id: 'erro-' + i, hidden: true }));
    }));
    $('mais-opcoes').replaceChildren(el('div', { class: 'linha' }, opcoes.length < 5 && botao('Juntar embalagem', () => { opcoes.push(opcaoVazia(opcoes.at(-1).u)); desenharOpcoes('preco-' + (opcoes.length - 1)); }), botao('Limpar', () => { opcoes = [opcaoVazia(), opcaoVazia()]; desenharOpcoes('preco-0'); }, 'solto')), el('p', { class: 'dica' }, 'Pacote com vários? Em "Quanto vem", escreva 12x30.'));
    if (foco) $(foco)?.focus();
    calcular();
  }
  // Enter pula para o próximo campo, como no teclado do celular.
  $('opcoes').addEventListener('submit', (e) => e.preventDefault());
  $('opcoes').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
    e.preventDefault();
    const l = [...$('opcoes').querySelectorAll('.campos-e input')], k = l.indexOf(e.target);
    if (l[k + 1]) { l[k + 1].focus(); l[k + 1].select(); } else e.target.blur();
  });
  const inteiroAte = (t, min, max) => (/^\d{1,3}$/.test(t.trim()) && t >= min && Number(t) <= max ? Number(t) : NaN);
  function lerOpcao(o, i) {
    const cobrar = (campo, texto) => { const c = $(`${campo}-${i}`); c.setAttribute('aria-invalid', 'true'); c.setAttribute('aria-describedby', 'erro-' + i); $('erro-' + i).textContent = texto; $('erro-' + i).hidden = false; return 'ruim'; };
    $('erro-' + i).hidden = true;
    for (const c of ['preco', 'tam', 'leve', 'pague', 'pct']) { $(`${c}-${i}`)?.removeAttribute('aria-invalid'); $(`${c}-${i}`)?.removeAttribute('aria-describedby'); }
    const vazios = !o.preco.trim() + !o.tam.trim(), preco = centavos(o.preco), t = N.lerTamanho(o.tam, o.u);
    if (Number.isNaN(preco)) return cobrar('preco', 'Escreva o preço como 12,90.');
    // "12x" ou "5" ainda pode ser digitação em andamento, mas não vira conta.
    if (o.tam.trim() && !t) return cobrar('tam', 'Escreva quanto vem, como 500, 1,5 kg ou 12x30.');
    if (vazios) return null;
    if (o.promo === 'leve') {
      const leve = inteiroAte(o.leve, 2, 99), pague = inteiroAte(o.pague, 1, 98);
      if (!leve) return cobrar('leve', 'Escreva quantos você leva, de 2 a 99.');
      if (!pague || pague >= leve) return cobrar('pague', 'O número que você paga tem de ser menor que o que leva.');
      return { preco, ...t, promo: { tipo: 'leve', leve, pague } };
    }
    if (o.promo === 'segunda') {
      const pct = inteiroAte(o.pct, 1, 100);
      if (!pct) return cobrar('pct', 'Escreva o desconto de 1 a 100.');
      return { preco, ...t, promo: { tipo: 'segunda', pct } };
    }
    return { preco, ...t };
  }
  const DA_MEDIDA = { kg: 'por kg', L: 'por litro', unidade: 'por unidade', metro: 'por metro' };
  function calcular() {
    const caixa = $('r-compensa'), lidas = opcoes.map(lerOpcao), quais = lidas.map((o, i) => (o && o !== 'ruim' ? i : -1)).filter((i) => i >= 0), vazio = (t) => caixa.replaceChildren(el('div', { class: 'vazio' }, t));
    if (lidas.includes('ruim')) return vazio('Corrija o campo marcado para ver qual compensa.');
    if (quais.length < 2) return vazio(quais.length ? 'Agora preencha a outra embalagem.' : 'Preencha duas embalagens e veja na hora qual sai mais barata.');
    const l = quais.map((i) => lidas[i]), r = N.comparar(l);
    if (!r.ok) {
      const i = quais[r.incompativel];
      $('erro-' + i).textContent = r.motivo; $('erro-' + i).hidden = false; $('tam-' + i).setAttribute('aria-invalid', 'true'); $('tam-' + i).setAttribute('aria-describedby', 'erro-' + i);
      return vazio(r.motivo);
    }
    // Metro e unidade custam centavos: mostra casas até os preços deixarem de parecer iguais.
    const menor = r.linhas[0].por; let casas = menor < 100 ? 3 : 2;
    const porTexto = (c) => 'R$ ' + decimal(c / 100, casas);
    while (casas < 4 && !r.empate && new Set(r.linhas.map((x) => porTexto(x.por))).size < r.linhas.length) casas++;
    const unid = DA_MEDIDA[r.medida], melhor = r.linhas[0], daLinha = (x) => l[x.i], nome = (x) => letra(quais[x.i]), pior = r.linhas.at(-1).por;
    const levar = (x) => { const p = daLinha(x).promo; return p ? `levando ${x.levar}, ${real(x.gasto)} no caixa` : `${real(x.gasto)} no caixa`; };
    const conteudo = r.medida === 'unidade' || r.medida === 'metro' ? plural(Math.round(r.levando * 100) / 100, r.medida, r.medida + 's') : `${decimal(r.levando, r.levando % 1 ? (r.levando * 10) % 1 > 1e-9 ? 2 : 1 : 0)} ${r.medida}`;
    const b = r.linhas[1];
    caixa.replaceChildren(el('div', { class: 'resultado' },
      el('p', { class: 'leve' }, r.empate ? ['Dá na mesma: ', el('span', { class: 'letra' }, nome(melhor)), ' e ', el('span', { class: 'letra' }, nome(b))] : ['Compensa a ', el('span', { class: 'letra' }, nome(melhor)), ` de ${N.tamanhoTexto(daLinha(melhor))}`]),
      el('p', { class: 'dif' }, r.empate ? 'O preço por medida é igual. Leve a que você usa antes de estragar.' : [el('strong', null, `${porTexto(r.difPor)} a menos ${unid}`), ` que a ${nome(b)}.`, r.economia > 0 && Math.abs(r.levando - 1) > 1e-9 ? ` Em ${conteudo}, são ${real(r.economia)}.` : '', daLinha(melhor).promo ? ` Só vale levando ${melhor.levar}.` : '']),
      el('ul', { class: 'barras' }, r.linhas.map((x) => el('li', { class: x === melhor || (r.empate && x.por / melhor.por < 1.0005) ? 'melhor' : null },
        el('div', { class: 'rotulo' }, el('span', null, el('strong', null, nome(x)), ' ' + N.tamanhoTexto(daLinha(x))), el('span', { class: 'por' }, `${porTexto(x.por)} `, el('small', { style: 'display:inline' }, unid))),
        el('i', { style: `width:${Math.max(2, (x.por / pior) * 100)}%` }), el('small', { class: 'fraco' }, levar(x) + (x.aMais ? `, ${x.aMais}% mais cara` : '')))))));
  }

  // ---- preços e compras ----
  function desenharPrecos() {
    const caixa = $('precos'), temFoco = document.activeElement?.id === 'busca', l = [...mem.values()].map((e) => ({ e, p: N.precoLembrado(e) })).filter((x) => x.p);
    if (!l.length) return caixa.replaceChildren(el('div', { class: 'vazio' }, estado.compras.length ? 'Nenhum preço anotado ainda. No mercado, toque em R$ ao lado do item.' : 'Feche a primeira compra e os preços ficam guardados aqui: o último, o menor e onde foi.'));
    const campo = el('input', { id: 'busca', type: 'search', autocomplete: 'off', value: busca, placeholder: 'café', oninput: (e) => { busca = e.target.value; listar(); } }), lista = el('div'), subiram = l.filter((x) => x.p.variacao > 0).length, baixaram = l.filter((x) => x.p.variacao < 0).length;
    function listar() {
      const alvo = N.chave(busca), achados = l.filter((x) => !busca.trim() || x.e.k.includes(alvo) || N.semAcento(x.e.nome).includes(N.semAcento(busca.trim()))).sort((a, b) => (a.p.ultimo.data === b.p.ultimo.data ? (a.e.k < b.e.k ? -1 : 1) : a.p.ultimo.data < b.p.ultimo.data ? 1 : -1)), mostra = verTodos || busca.trim() ? achados : achados.slice(0, 15);
      lista.replaceChildren(...(achados.length ? mostra.map(({ e, p }) => el('details', { class: 'produto-p' }, el('summary', null,
        el('span', { class: 'meio' }, el('strong', null, e.nome), el('small', { class: 'fraco' }, `menor ${N.precoTexto(p.menor.cada, p.menor.base)}${p.menor.local ? ' em ' + p.menor.local : ''}, ${quandoFoi(p.menor.data)}`)),
        el('span', { class: 'num' }, N.precoTexto(p.ultimo.cada, p.ultimo.base), p.variacao ? el('small', { class: p.variacao > 0 ? 'subiu' : 'baixou' }, `${p.variacao > 0 ? 'subiu' : 'baixou'} ${Math.abs(p.variacao)}%`) : el('small', { class: 'fraco' }, p.variacao === 0 ? 'igual' : quandoFoi(p.ultimo.data)))),
      el('div', { class: 'rolagem' }, el('table', null, el('thead', null, el('tr', null, ['Data', 'Onde', 'Preço'].map((t, i) => el('th', { scope: 'col', class: i === 2 && 'num' }, t)))), el('tbody', null, [...e.precos].reverse().slice(0, 30).map((x) => el('tr', null, el('td', null, dataCurta(x.data)), el('td', null, x.local || 'não anotado'), el('td', { class: 'num' }, N.precoTexto(x.cada, x.base))))))))) : [el('p', { class: 'fraco' }, `Nada com "${busca.trim()}".`)]),
      mostra.length < achados.length ? botao(`Ver os ${achados.length}`, () => { verTodos = true; listar(); }) : '');
    }
    listar();
    const partes = [subiram && `${plural(subiram, 'subiu', 'subiram')}`, baixaram && `${plural(baixaram, 'baixou', 'baixaram')}`].filter(Boolean);
    caixa.replaceChildren(el('section', { class: 'bloco' }, el('h2', null, 'Preços que ela lembra'), partes.length > 0 && el('p', { class: 'fraco' }, `Da compra anterior para a última, ${partes.join(' e ')}.`), el('label', { for: 'busca' }, 'Procurar produto', campo), el('div', { style: 'margin-top:8px' }, lista)));
    if (temFoco) { campo.focus(); campo.setSelectionRange(campo.value.length, campo.value.length); }
  }
  let verCompras = false;
  function desenharCompras() {
    const l = [...estado.compras].sort((a, b) => (a.data === b.data ? 0 : a.data < b.data ? 1 : -1)), mostra = verCompras ? l : l.slice(0, 8);
    const mes = hoje().slice(0, 7), doMes = l.filter((c) => c.data.startsWith(mes));
    $('compras').replaceChildren(el('section', { class: 'bloco' }, el('h2', null, 'Compras guardadas'),
      doMes.length > 0 && el('p', { class: 'fraco' }, `Neste mês: ${plural(doMes.length, 'compra', 'compras')}, ${real(doMes.reduce((s, c) => s + N.totalCompra(c), 0))} anotados.`),
      l.length ? el('ul', { class: 'linhas' }, mostra.map((c) => el('li', null, el('button', { type: 'button', class: 'abre', 'data-f': 'compra-' + c.id, 'aria-label': `Abrir a compra de ${dataCurta(c.data)}${c.local ? ', ' + c.local : ''}`, onclick: () => abrirCompra(c) }, el('span', null, el('b', null, dataCurta(c.data) + (c.local ? ', ' + c.local : '')), el('small', { class: 'fraco' }, plural(c.itens.length, 'item', 'itens'))), el('span', { class: 'num' }, N.totalCompra(c) ? real(N.totalCompra(c)) : 'sem preço'))))) : el('p', { class: 'fraco' }, 'Nenhuma ainda.'),
      el('div', { class: 'linha', style: 'margin-top:12px' }, mostra.length < l.length && botao(`Ver as ${l.length}`, () => { verCompras = true; desenharCompras(); }), botao('Anotar compra que já fiz', () => abrirCompra(null)))));
  }
  /** Edita numa cópia: nada muda no histórico até "Guardar". */
  function abrirCompra(c) {
    let itens = c ? c.itens.map((i) => ({ ...i })) : [], mexeu = false;
    const data = el('input', { id: 'c-data', type: 'date', max: hoje(), min: '2000-01-01', value: c ? c.data : hoje(), onchange: () => (mexeu = true) }), local = el('input', { id: 'c-local', type: 'text', maxlength: 40, autocomplete: 'off', value: c ? c.local : '', oninput: () => (mexeu = true) });
    const mais = el('input', { id: 'c-mais', type: 'text', autocomplete: 'off', maxlength: 2000, placeholder: 'arroz, 2 leite' }), lista = el('ul', { class: 'linhas' }), total = el('p'), erro = el('p', { class: 'erro-campo', id: 'c-erro', hidden: true });
    const desenha = () => {
      const t = N.totalCompra({ itens });
      total.replaceChildren('Total anotado: ', el('strong', null, real(t)));
      lista.replaceChildren(...itens.map((i, k) => { const v = N.conta(i), q = N.quantidadeTexto(i); return el('li', null, el('button', { type: 'button', class: 'abre', 'aria-label': `Mudar ${i.nome}`, onclick: () => editarItem(i, { titulo: i.nome, foco: 'preco', guardar: ({ setor, ...n }) => { itens[k] = n; mexeu = true; desenha(); }, tirar: () => { itens.splice(k, 1); mexeu = true; desenha(); } }) }, el('span', null, el('b', null, i.nome), q && ` (${q})`), el('span', { class: 'num' }, v ? real(v.total) : 'pôr preço'))); }));
    };
    const juntarMais = () => {
      const r = N.lerTexto(mais.value);
      if (!r.itens.length) return false;
      itens.push(...r.itens.map((i) => ({ ...i, preco: null }))); itens = itens.slice(0, N.LIMITES.itensCompra); mais.value = ''; mexeu = true; desenha(); return true;
    };
    desenha();
    const fecharFolha = folha(c ? 'Compra guardada' : 'Anotar compra', el('form', { class: 'pilha', novalidate: true, onsubmit: (e) => {
      e.preventDefault();
      if (document.activeElement === mais && juntarMais()) return;
      juntarMais();
      if (!N.dataValida(data.value) || data.value > hoje()) return erroEm(data, erro, 'Escolha uma data que existe, até hoje.');
      if (!itens.length) return erroEm(mais, erro, 'Escreva pelo menos um item, ou apague a compra.');
      const nova = { id: c ? c.id : N.novoId(), data: data.value, local: N.limpo(local.value, 40), itens };
      mexeu = false; fecharFolha();
      mudar((s) => ({ ...s, compras: c ? (s.compras.some((x) => x.id === c.id) ? s.compras.map((x) => (x.id === c.id ? nova : x)) : [...s.compras, nova]) : [...s.compras, nova] }), 'Compra guardada.');
    } }, el('div', { class: 'campos' }, el('label', { for: 'c-data' }, 'Data', data), el('label', { for: 'c-local' }, 'Onde', local)), lista, el('div', null, el('label', { for: 'c-mais' }, 'Juntar item'), el('div', { class: 'entrada' }, mais, botao('Juntar', () => { juntarMais(); mais.focus(); }))), total, erro,
    el('div', { class: 'pe-folha' }, el('button', { class: 'principal' }, 'Guardar'), c && botao('Repetir na lista', () => { fecharFolha(); juntarItens(itens.map(paraLista)); abrir('p-lista'); }), c && botao('Apagar compra', () => { mexeu = false; fecharFolha(); mudar((s) => ({ ...s, compras: s.compras.filter((x) => x.id !== c.id) }), 'Compra apagada.'); }, 'perigo'))),
    { trancada: true, aoFechar: () => { if (mexeu) avisar('A mudança na compra não foi guardada.', [['Voltar a ela', () => abrirCompraCom(c, { itens, data: data.value, local: local.value })]]); } });
  }
  const abrirCompraCom = (c, r) => abrirCompra({ id: c ? c.id : N.novoId(), data: r.data || hoje(), local: r.local, itens: r.itens });

  // ---- cópia e ajustes ----
  function baixarCopia() {
    if (exemplo) return avisar('Você está no exemplo. Volte para a sua lista e baixe a cópia.');
    const em = hoje();
    Base.baixar(`lista-do-mercado-${em}.json`, N.paraArquivo(estado, em), 'application/json');
    mudar((e) => ({ ...e, copiaEm: em }), () => 'Cópia baixada. Guarde fora deste aparelho.');
  }
  async function trazerCopia(arquivo) {
    if (!arquivo) return;
    if (exemplo) sairDoExemplo();
    let texto = '';
    try { if (arquivo.size > 8e6) throw 0; texto = await arquivo.text(); } catch { return avisar('Não deu para ler esse arquivo. Escolha a cópia que você baixou aqui.'); }
    const r = N.deArquivo(texto);
    if (!r.ok) return avisar(r.motivo);
    const c = r.estado, meu = estado.lista.length || estado.compras.length;
    const juntar = () => { let j; fecharFolha(); mudar((e) => { j = N.juntarCopia(e, c); return j.estado; }, () => `Entraram ${plural(j.compras, 'compra', 'compras')} e ${plural(j.itens, 'item', 'itens')}. O que já havia ficou.`); };
    const trocar = () => { fecharFolha(); perguntar('Trocar tudo?', `Sai o que está aqui (${plural(estado.compras.length, 'compra', 'compras')} e ${plural(estado.lista.length, 'item', 'itens')} na lista) e fica só o que veio na cópia.`, 'Trocar tudo', () => mudar(() => ({ ...c, comprando: false }), 'Tudo trocado pela cópia.')); };
    const fecharFolha = folha('Trazer cópia', [el('p', null, `A cópia${r.em ? ` de ${dataCurta(r.em)}` : ''} tem ${plural(c.compras.length, 'compra', 'compras')} e ${plural(c.lista.length, 'item', 'itens')} na lista.`), r.perdidos > 0 && el('p', { class: 'nota alerta' }, `${plural(r.perdidos, 'registro veio estragado e fica', 'registros vieram estragados e ficam')} de fora.`),
      el('div', { class: 'pe-folha' }, botao(meu ? 'Juntar com o que tenho' : 'Trazer', juntar, 'principal'), meu > 0 && botao('Trocar tudo pela cópia', trocar, 'perigo'))]);
  }
  function desenharAjustes() {
    const caixa = $('ajustes'), abertos = new Set([...caixa.querySelectorAll('details[open]')].map((d) => d.dataset.f));
    const arquivo = el('input', { type: 'file', id: 'f-arquivo', accept: '.json,application/json', hidden: true, 'aria-label': 'Arquivo da cópia', onchange: (e) => { const f = e.target.files[0]; e.target.value = ''; trazerCopia(f); } });
    const mover = (i, d) => mudar((e) => { const o = [...e.ordem], [x] = o.splice(i, 1); o.splice(i + d, 0, x); return { ...e, ordem: o }; });
    caixa.replaceChildren(el('section', { class: 'bloco' }, el('h2', null, 'Cópia e ajustes'),
      el('p', { class: 'fraco' }, 'Suas compras moram só neste navegador. ' + (estado.copiaEm ? `Última cópia: ${quandoFoi(estado.copiaEm)}.` : 'Você ainda não baixou uma cópia.')),
      el('div', { class: 'linha' }, botao('Baixar cópia', baixarCopia), botao('Trazer cópia', () => $('f-arquivo').click()), arquivo),
      el('details', { 'data-f': 'ordem', open: abertos.has('ordem') }, el('summary', null, 'Ordem dos setores no seu mercado'), el('ol', { class: 'ordem' }, estado.ordem.map((s, i) => el('li', null, el('span', null, N.NOME_SETOR.get(s)), botao('Subir', () => mover(i, -1), '', { disabled: i === 0, 'aria-label': 'Subir ' + N.NOME_SETOR.get(s), 'data-f': 'sobe-' + s }), botao('Descer', () => mover(i, 1), '', { disabled: i === estado.ordem.length - 1, 'aria-label': 'Descer ' + N.NOME_SETOR.get(s), 'data-f': 'desce-' + s }))))),
      el('div', { class: 'linha', style: 'margin-top:8px' }, botao('Limpar tudo', () => exemplo ? avisar('Você está no exemplo. Saia dele para mexer no que é seu.') : perguntar('Limpar tudo?', `Apaga a lista, ${plural(estado.compras.length, 'compra', 'compras')}, os preços e o que ela aprendeu. Só volta se você tiver baixado uma cópia.`, 'Apagar tudo', () => { mudar(() => N.vazio()); Base.esquecer(ESTRAGADO); estragou = null; desenhar(); avisar('Tudo limpo.'); }), 'perigo'))));
  }
  /** Lembra da cópia depois de 30 dias, e só se entrou compra nova desde a última. */
  function precisaDeCopia() {
    if (exemplo || estado.compras.length < 3) return null;
    const desde = estado.copiaEm || estado.compras.map((c) => c.data).sort()[0], faz = N.dias(hoje()) - N.dias(desde);
    return faz >= 30 && (!estado.copiaEm || estado.compras.some((c) => c.data > estado.copiaEm)) ? faz : null;
  }
  function desenharAvisos() {
    const nos = [], faz = precisaDeCopia();
    if (exemplo) nos.push(el('div', { class: 'nota linha do-exemplo' }, el('span', null, 'Exemplo inventado. A sua lista está guardada.'), botao('Sair do exemplo', sairDoExemplo)));
    if (semDisco && !exemplo) nos.push(el('div', { class: 'nota erro linha' }, el('span', null, 'Este navegador não deixou guardar (sem espaço ou janela anônima). Se fechar, o que você fez agora se perde.'), botao('Baixar cópia', baixarCopia)));
    if (estragou && !exemplo) nos.push(el('div', { class: 'nota alerta linha' }, el('span', null, estragou.perdidos ? `${plural(estragou.perdidos, 'registro guardado estava estragado e saiu', 'registros guardados estavam estragados e saíram')} da lista. O resto está aqui.` : 'O que estava guardado veio estragado e não abriu. Se você tem uma cópia, traga em Preços.'), el('span', { class: 'linha' }, botao('Baixar o que havia', () => Base.baixar('mercado-estragado.txt', estragou.bruto)), botao('Entendi', () => { estragou = null; desenharAvisos(); }))));
    $('avisos').replaceChildren(...nos);
    $('lembrete').replaceChildren(faz && !estado.comprando ? el('p', { class: 'quieto' }, estado.copiaEm ? `Faz ${faz} dias que você não baixa uma cópia das suas compras. ` : 'Suas compras moram só neste navegador. ', botao('Baixar cópia', baixarCopia, 'solto')) : '');
  }

  // ---- exemplo ----
  function dadosDoExemplo() {
    const e = N.vazio(), h = N.dias(hoje()), un = (nome, q, v) => ({ nome, q, u: 'un', t: null, preco: { v, m: 'cada' } }), com = (nome, q, u, v, m) => ({ nome, q, u, t: null, preco: { v, m } });
    const compra = (atras, local, itens) => e.compras.push({ id: N.novoId(), data: N.deDias(h - atras), local, itens });
    const A = 'Mercado Exemplo', B = 'Atacado Exemplo';
    compra(43, B, [un('Leite', 6, 489), com('Arroz', 5, 'kg', 2690, 'total'), com('Café', 500, 'g', 1690, 'total'), com('Papel higiênico', 12, 'rolo', 1890, 'total'), un('Detergente', 3, 229), com('Banana', 1.2, 'kg', 499, 'cada')]);
    compra(36, A, [un('Leite', 6, 529), com('Banana', 1, 'kg', 549, 'cada'), com('Ovos', 1, 'duzia', 1190, 'cada'), com('Tomate', 1, 'kg', 799, 'cada')]);
    compra(29, A, [un('Leite', 6, 519), com('Café', 500, 'g', 1790, 'total'), com('Banana', 1.1, 'kg', 599, 'cada'), com('Tomate', 0.8, 'kg', 899, 'cada'), com('Queijo', 300, 'g', 1470, 'total')]);
    compra(22, B, [un('Leite', 6, 495), com('Arroz', 5, 'kg', 2790, 'total'), com('Ovos', 1, 'duzia', 1090, 'cada'), com('Papel higiênico', 12, 'rolo', 1990, 'total'), com('Banana', 1, 'kg', 479, 'cada')]);
    compra(15, A, [un('Leite', 6, 539), com('Café', 500, 'g', 1890, 'total'), com('Banana', 1.3, 'kg', 569, 'cada'), com('Tomate', 1, 'kg', 1099, 'cada'), un('Detergente', 2, 249)]);
    compra(8, A, [un('Leite', 6, 549), com('Ovos', 1, 'duzia', 1290, 'cada'), com('Banana', 1, 'kg', 599, 'cada'), com('Queijo', 300, 'g', 1590, 'total')]);
    e.lista = N.juntar([], N.lerTexto('1 kg de tomate, alface, 1 kg de frango, 300 g de queijo, 5 kg de arroz, 2 molho de tomate, 3 detergente, papel higiênico 12 rolos').itens).lista;
    e.limite = 25000;
    return e;
  }
  const OPCOES_EXEMPLO = () => [{ ...opcaoVazia(), preco: '18,90', tam: '500' }, { ...opcaoVazia(), preco: '10,90', tam: '250', promo: 'leve' }];
  let opcoesMinhas = null, minha = null;
  function verExemplo() {
    if (!exemplo) { exemplo = {}; opcoesMinhas = opcoes; minha = estado; }
    estado = exemplo.estado = dadosDoExemplo();
    opcoes = OPCOES_EXEMPLO(); desenharOpcoes();
    desenhar(); scrollTo(0, 0);
  }
  function sairDoExemplo() {
    if (!exemplo) return;
    exemplo = null; opcoes = opcoesMinhas; desenharOpcoes();
    estado = semDisco ? minha : carregar();
    desenhar(); scrollTo(0, 0); receberEntrada();
  }
  $('exemplo').addEventListener('click', verExemplo);

  // ---- tela inteira ----
  function desenhar() {
    // Quem usa teclado não perde o lugar quando a lista se refaz.
    const f = document.activeElement?.dataset?.f;
    mem = N.memoria(estado.compras);
    document.body.classList.toggle('comprando', estado.comprando && aba === 'p-lista');
    document.body.classList.toggle('usado', !!(estado.lista.length || estado.compras.length));
    desenharAvisos(); desenharPasso(); desenharHora(); desenharLista(); desenharBarra(); completar();
    if (aba === 'p-precos') { desenharPrecos(); desenharCompras(); desenharAjustes(); }
    segurarTela();
    if (f && document.activeElement?.dataset?.f !== f) document.querySelector(`[data-f="${CSS.escape(f)}"]`)?.focus({ preventScroll: true });
  }
  const abrir = Base.abas(document.querySelector('.abas'), (id) => { if (aba !== id) scrollTo(0, 0); aba = id; desenhar(); });

  addEventListener('storage', (e) => {
    if (e.key === '30f:' + ENTRADA) return void receberEntrada();
    if (exemplo || semDisco || (e.key !== null && e.key !== '30f:' + CHAVE)) return;
    estado = carregar(); desenhar();
  });
  addEventListener('hashchange', receberLink);
  addEventListener('pageshow', (e) => { if (e.persisted) { if (!exemplo && !semDisco) estado = carregar(); desenhar(); receberEntrada(); } });

  estado = carregar();
  desenharOpcoes(); desenhar();
  receberEntrada().then(receberLink);

  // Na internet: guarda a ferramenta no aparelho para abrir sem sinal, e deixa pôr o ícone na tela inicial.
  if (NA_WEB) {
    document.head.append(el('link', { rel: 'manifest', href: 'manifesto.webmanifest' }));
    navigator.serviceWorker?.register('sw.js').catch(() => {});
  }
})();
