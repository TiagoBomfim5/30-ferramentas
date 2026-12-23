(function () {
  'use strict';
  const { el, $, moeda } = Base, L = Leitor, A = Assinaturas;
  const CHAVE = 'assinaturas', PDF_JS = 'vendor/pdfjs-6.5.438.js', LIMITE = 25e6;
  const real = (c) => moeda(c / 100).replace(' ', '\u00a0');
  const hoje = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const dm = (i) => `${i.slice(8)}/${i.slice(5, 7)}` + (i.slice(0, 4) === hoje().slice(0, 4) ? '' : `/${i.slice(0, 4)}`);
  const mesAno = (i) => `${MES[+i.slice(5, 7) - 1]}/${i.slice(0, 4)}`;
  const conta = (n, um, muitos) => `${n} ${n === 1 ? um : muitos}`;
  const POR = { mes: 'por mês', ano: 'por ano', semana: 'por semana' };
  const botao = (texto, onclick, attrs) => el('button', { type: 'button', onclick, ...attrs }, texto);

  // ---- guardar e ler ----
  let estado = A.estadoVazio(), memoria = false, aviso = null, exemplo = false;
  let arquivos = [], base = null, proximo = 1, R = null, ocupado = 0;
  function lerGuardado() {
    let bruto;
    try { bruto = localStorage.getItem('30f:' + CHAVE); } catch { memoria = true; return null; }
    if (bruto === null) return A.estadoVazio();
    let v = null;
    try { v = A.validar(JSON.parse(bruto)); } catch { /* cai no aviso */ }
    if (v) return v;
    // Não apaga o que não entendeu: guarda ao lado.
    try { localStorage.setItem('30f:' + CHAVE + ':estragado', bruto); localStorage.removeItem('30f:' + CHAVE); } catch { memoria = true; }
    aviso = 'O que estava guardado aqui veio estragado e não deu para ler. Separei uma cópia do que sobrou neste navegador e comecei de novo. Se você tem uma cópia baixada, use "Trazer cópia".';
    return A.estadoVazio();
  }
  function gravar(novo) {
    estado = novo;
    if (!exemplo) memoria = !Base.guardar(CHAVE, novo);
  }
  /** Outra aba pode ter mudado: toda mudança parte do que está guardado agora. */
  const atual = () => (exemplo || memoria ? estado : lerGuardado() || estado);
  const SO_DECISAO = ['decisao', 'canceladaEm', 'apelido', 'cicloManual', 'forcada', 'aindaPago', 'mexido'];
  /** Refaz a conta a partir do que havia antes dos arquivos desta visita: tirar ou corrigir um arquivo não deixa resto. */
  function recalcular() {
    const agora = atual();
    if (arquivos.length || base) {
      if (!base) base = agora;
      const lidos = arquivos.filter((a) => a.lido && !a.lido.precisaMapa).map((a) => a.lido);
      let novo = lidos.length ? A.atualizar(base, A.analisar(lidos, base, hoje()), hoje()) : base;
      novo = { ...novo, itens: { ...novo.itens }, copiaEm: agora.copiaEm };
      for (const i of Object.values(agora.itens)) {
        if ((i.mexido || 0) <= (base.itens[i.id]?.mexido || 0)) continue;
        if (novo.itens[i.id]) novo.itens[i.id] = { ...novo.itens[i.id], ...Object.fromEntries(SO_DECISAO.map((k) => [k, i[k]])) };
        else if (i.forcada && lidos.length) novo.itens[i.id] = i;
      }
      gravar(novo);
      if (!arquivos.length) base = null;
      R = A.analisar(lidos, estado, hoje());
    } else { estado = agora; R = A.analisar([], estado, hoje()); }
    desenhar();
  }
  function mudar(a, mudanca, recado) {
    gravar(A.decidir(atual(), a, mudanca, Date.now()));
    recalcular();
    if (recado) Base.recado(recado);
  }

  // ---- arquivos ----
  let pdfPronto = null;
  const carregarPdf = () => (pdfPronto = pdfPronto || new Promise((ok, ruim) => {
    if (globalThis.LeitorPdf) return ok();
    document.head.append(el('script', { src: PDF_JS, onload: () => (globalThis.LeitorPdf ? ok() : ruim(new Error('pdf'))), onerror: () => ruim(new Error('pdf')) }));
  }).catch((e) => { pdfPronto = null; throw e; }));
  const interpretar = (f) => { f.lido = L.ler(f.texto, { hoje: hoje(), pdf: f.pdf, mapa: f.mapa, saida: f.saida }); f.erro = f.lido.precisaMapa ? '' : f.lido.lancamentos.length ? '' : f.pdf ? 'O PDF abriu, mas não achei linha com data, nome e valor. Tente o CSV ou o OFX do mesmo banco.' : 'Não achei lançamento aqui. Cada linha precisa de data, nome e valor.'; };
  async function abrirArquivo(f) {
    f.erro = ''; f.pedeSenha = '';
    const tipo = L.tipoDoArquivo(f.bytes);
    const RECUSA = { xlsx: 'É uma planilha do Excel. Abra e salve como CSV, ou baixe do banco em CSV, OFX ou PDF.', xls: 'É uma planilha antiga do Excel. Abra e salve como CSV, ou baixe do banco em CSV, OFX ou PDF.', imagem: 'É uma foto. Aqui só entra arquivo com texto: PDF, CSV ou OFX do banco.', outro: 'Não reconheci este arquivo. Use PDF, CSV ou OFX do banco.' };
    if (RECUSA[tipo]) { f.erro = RECUSA[tipo]; return; }
    if (tipo === 'texto') { f.texto = L.decodificar(f.bytes); interpretar(f); return; }
    f.pdf = true;
    try { await carregarPdf(); } catch { f.erro = 'O leitor de PDF não carregou. Confira se a pasta "vendor" está junto da ferramenta e tente de novo.'; return; }
    let p;
    try { p = await LeitorPdf.ler(f.bytes.slice(), f.senha); } catch { f.erro = 'Este PDF está danificado ou é de um tipo que não consigo abrir. Tente baixar de novo, ou use CSV ou OFX.'; return; }
    f.senha = '';
    if (p.senha) { f.pedeSenha = p.senha; return; }
    f.texto = L.linhasDoPdf(p.paginas);
    if (f.texto.replace(/\s/g, '').length < 20) { f.texto = ''; f.erro = 'Este PDF é só imagem, como um papel escaneado, e não tem texto para ler. Baixe a fatura pelo aplicativo do banco, em PDF, CSV ou OFX.'; return; }
    if (p.total > p.paginas.length) f.aviso = `Li as primeiras ${p.paginas.length} páginas de ${p.total}.`;
    interpretar(f);
  }
  async function receber(lista) {
    if (!lista.length) return;
    if (exemplo) sairDoExemplo(false);
    ocupado++;
    for (const x of lista) {
      $('fala').textContent = `Lendo ${x.name}`;
      const f = { id: proximo++, nome: x.name || 'arquivo', texto: '' };
      arquivos.push(f);
      if (x.size > LIMITE) { f.erro = 'O arquivo passa de 25 MB. Fatura costuma ser bem menor: confira se é o arquivo certo.'; continue; }
      if (!x.size) { f.erro = 'O arquivo está vazio.'; continue; }
      try { f.bytes = new Uint8Array(await x.arrayBuffer()); } catch { f.erro = 'Não consegui abrir o arquivo. Se ele está na nuvem, baixe primeiro para o aparelho.'; continue; }
      await abrirArquivo(f);
      if (arquivos.some((o) => o !== f && o.texto && o.texto === f.texto)) { arquivos.splice(arquivos.indexOf(f), 1); Base.recado(`${f.nome} já estava aqui.`); }
    }
    ocupado--;
    terminou();
  }
  function terminou() {
    recalcular();
    const s = A.somar([...R.assinaturas, ...R.confirmar]), bons = arquivos.filter((f) => f.lido?.lancamentos.length).length;
    $('fala').textContent = bons ? (s.n ? `Pronto. Você paga ${real(s.mes)} por mês em ${conta(s.n, 'assinatura', 'assinaturas')}.` : 'Pronto. Não achei assinatura.') : 'Não deu para ler. Veja o motivo na tela.';
    const alvo = document.querySelector('#fila .ficha-arquivo') || document.querySelector('.conta');
    alvo?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  function tirar(f) { arquivos = arquivos.filter((x) => x !== f); recalcular(); }

  // ---- caixa de pergunta ----
  function perguntar(titulo, corpo, acoes) {
    const volta = document.activeElement, d = el('dialog', { 'aria-labelledby': 'dlg-t' }, el('h2', { id: 'dlg-t' }, titulo), corpo, el('div', { class: 'linha' }, acoes.map(([t, f, cls]) => botao(t, () => { d.close(); f?.(); }, { class: cls })), botao('Voltar', () => d.close())));
    d.addEventListener('close', () => { d.remove(); if (volta?.isConnected) volta.focus(); });
    document.body.append(d); d.showModal();
  }

  // ---- peças ----
  const lista = () => [...R.assinaturas, ...R.confirmar];
  const nomeDe = (a) => a.apelido || a.nome;
  function barras(a) {
    if (a.cobrancas.length < 2 || a.ciclo !== 'mes' || new Set(a.cobrancas.map((c) => c[1])).size < 2) return null; // valor igual todo mês não precisa de desenho
    const fim = a.ultima, n = Math.min(12, (+fim.slice(0, 4) - +a.desde.slice(0, 4)) * 12 + +fim.slice(5, 7) - +a.desde.slice(5, 7) + 1);
    if (n < 2) return null;
    const maior = Math.max(...a.cobrancas.map((c) => c[1])), meses = [];
    for (let k = n - 1; k >= 0; k--) meses.push(A.somaMeses(fim.slice(0, 7) + '-01', -k).slice(0, 7));
    let desdeAumento = a.aumento?.data.slice(0, 7);
    return el('p', { class: 'meses', 'aria-hidden': 'true' }, meses.map((m) => { const c = a.cobrancas.filter((x) => x[0].startsWith(m)).pop(); return el('i', { class: !c ? 'falta' : desdeAumento && m >= desdeAumento ? 'subiu' : null, style: c ? `height:${Math.max(4, Math.round((c[1] / maior) * 26))}px` : null }); }), el('span', null, `${mesAno(meses[0] + '-01')} a ${mesAno(fim)}`));
  }
  function marcas(a) {
    const m = [];
    if (a.cobrouDepois.length) m.push(['grave', `Cobrou depois de cancelar: ${a.cobrouDepois.map((c) => `${real(c.valor)} em ${dm(c.data)}`).join(', ')}`]);
    if (a.aumento) m.push(['alto', `Subiu de ${real(a.aumento.de)} para ${real(a.aumento.para)} em ${dm(a.aumento.data)}`]);
    for (const d of a.dobro) m.push(['grave', `Cobrou ${d.qtd} vezes em ${dm(d.data)}`]);
    if (a.irmas > 1) m.push(['alto', `${a.irmas} cobranças deste serviço por ciclo`]);
    if (a.nova && !a.aumento) m.push(['', `Começou em ${mesAno(a.desde)}`]);
    if (a.certeza === 'um-mes') m.push(['', a.cobrancas.length === 1 ? 'Vi uma vez só' : '']);
    if (a.palpite) m.push(['alto', 'Contei como cobrança por ano. Se é todo mês, ajuste abaixo']);
    if (a.certeza === 'provavel' && !a.decisao) m.push(['', 'Parece assinatura']);
    if (a.faltou && !a.sumiu) m.push(['', 'Não veio na última fatura']);
    if (a.dolar) m.push(['', 'Valor muda com o dólar']);
    for (const e of a.estornoSolto) m.push(['', `Estorno de ${real(e[1])} em ${dm(e[0])}`]);
    const uteis = m.filter((x) => x[1]);
    return uteis.length ? el('ul', { class: 'marcas' }, uteis.map(([c, t]) => el('li', { class: c || null }, t))) : null;
  }
  const quando = (a) => (a.ciclo === 'mes' ? `Todo mês, dia ${+a.ultima.slice(8)}` : a.ciclo === 'ano' ? `Uma vez por ano, em ${MES[+a.ultima.slice(5, 7) - 1]}` : 'Toda semana');
  const escolher = (a, d) => {
    const antes = a.decisao;
    mudar(a, { decisao: antes === d ? null : d, canceladaEm: null }, antes === d ? 'Decisão desfeita.' : null);
  };
  function escolha(a) {
    return el('div', { class: 'escolha', role: 'group', 'aria-label': `O que fazer com ${nomeDe(a)}` }, [['uso', 'Uso'], ['nao-uso', 'Não uso'], ['nao-e', 'Não é assinatura']].map(([d, t]) => botao(t, () => escolher(a, d), { 'aria-pressed': String(a.decisao === d), 'data-foco': `${d}|${a.id}` })));
  }
  function mais(a) {
    const nome = el('input', { type: 'text', value: a.apelido, maxlength: 60, placeholder: a.nome, autocomplete: 'off', onchange: (e) => mudar(a, { apelido: e.target.value.trim() }) });
    const ciclo = el('select', { onchange: (e) => mudar(a, { cicloManual: e.target.value }) }, [['mes', 'Todo mês'], ['ano', 'Uma vez por ano'], ['semana', 'Toda semana']].map(([v, t]) => el('option', { value: v, selected: a.ciclo === v }, t)));
    return el('details', { class: 'mais', 'data-k': 'mais|' + a.id }, a.decisao === 'uso' ? [el('summary', { 'data-foco': 'mudar|' + a.id }, 'Você usa. Ver e mudar'), escolha(a)] : el('summary', null, 'Ver cobranças e ajustar'),
      el('div', { class: 'campos' }, el('label', null, 'Seu nome para ela', nome), el('label', null, 'De quanto em quanto tempo', ciclo)),
      el('ul', null, [...a.cobrancas].reverse().map(([d, v, q]) => el('li', null, el('span', null, dm(d) + (q > 1 ? ` (${q} vezes)` : '')), el('span', null, real(v))))));
  }
  function painelCortar(a) {
    const dia = el('input', { type: 'date', value: A.diaDoLembrete(a, hoje()), min: hoje(), 'data-dia': a.id });
    return el('div', { class: 'cortar' }, el('p', { class: 'poupa' }, 'Cancelando, você economiza ', el('strong', null, real(a.anual)), ' por ano.'),
      el('ol', null, A.comoCancelar(a.tipo).map((t) => el('li', null, t))),
      el('div', { class: 'lembrete' }, el('label', null, 'Lembrar no dia', dia), botao('Pôr na agenda', () => lembrar(a, dia))),
      a.proxima ? el('p', { class: 'fraco' }, `Pelo ritmo, a próxima cobrança cai perto de ${dm(a.proxima)}.`) : null,
      el('div', { class: 'linha' }, botao('Já cancelei', () => mudar(a, { decisao: 'cancelada', canceladaEm: hoje() }, 'Anotado. Se ela cobrar de novo, eu aviso na próxima fatura.'), { class: 'principal', 'data-foco': 'cancelei|' + a.id })));
  }
  function lembrar(a, campo) {
    if (!A.ehIso(campo.value) || campo.value < hoje()) { campo.setAttribute('aria-invalid', 'true'); campo.focus(); return Base.recado('Escolha uma data de hoje em diante.'); }
    campo.removeAttribute('aria-invalid');
    const t = A.ics({ id: a.id, titulo: `Cancelar ${nomeDe(a)}`, texto: `${real(a.valor)} ${POR[a.ciclo]}. Cancelando, sobram ${real(a.anual)} por ano.\n${A.comoCancelar(a.tipo).join('\n')}`.replace(/\u00a0/g, ' '), data: campo.value }, Date.now());
    Base.baixar(`cancelar-${Base.nomeArquivo(nomeDe(a), 'assinatura')}.ics`, t, 'text/calendar;charset=utf-8');
    Base.recado('Abra o arquivo baixado para pôr o lembrete na agenda.');
  }
  function cartao(a) {
    const cab = el('div', { class: 'cabeca' }, el('h3', { class: 'nome' }, el('span', null, nomeDe(a))), el('span', { class: 'preco' }, real(a.valor)),
      el('p', { class: 'quando' }, a.ultima ? quando(a) : ''), el('span', { class: 'ano' }, a.ciclo === 'ano' ? 'por ano' : `${real(a.anual)} por ano`));
    if (a.decisao === 'uso') return el('li', { class: 'assina uso' }, cab, marcas(a), mais(a));
    return el('li', { class: 'assina' + (a.decisao === 'nao-uso' ? ' fora' : '') }, cab, barras(a), marcas(a), escolha(a), a.decisao === 'nao-uso' ? painelCortar(a) : null, mais(a));
  }
  const gaveta = (k, titulo, soma, ...corpo) => el('details', { class: 'gaveta', 'data-k': k }, el('summary', null, titulo, soma ? el('span', { class: 'soma' }, soma) : null), corpo);

  function repare(vivas) {
    const l = [], conhecidos = new Set();
    for (const a of R.assinaturas) if (a.cobrouDepois.length) l.push(['grave', `${nomeDe(a)} cobrou ${real(a.cobrouDepois[a.cobrouDepois.length - 1].valor)} em ${dm(a.cobrouDepois[a.cobrouDepois.length - 1].data)}, depois de você cancelar em ${dm(a.canceladaEm)}. Fale com a empresa.`]);
    for (const a of vivas) for (const d of a.dobro) { conhecidos.add(a.grupo + d.data + d.valor); l.push(['grave', `${nomeDe(a)} cobrou ${real(d.valor)} ${d.qtd} vezes no dia ${dm(d.data)}.`]); }
    for (const d of R.dobros.filter((x) => !conhecidos.has(x.grupo + x.data + x.valor)).slice(0, 5)) l.push(['', `${d.nome}: ${real(d.valor)} aparece ${d.qtd} vezes em ${dm(d.data)}. Pode ser compra repetida ou engano.`]);
    const subiu = vivas.filter((a) => a.aumento);
    for (const a of subiu.slice(0, 5)) l.push(['', `${nomeDe(a)} subiu ${real(a.aumento.dif)} em ${dm(a.aumento.data)}: ${real(A.porAno(a.aumento.dif, a.ciclo))} a mais por ano.`]);
    return l.length ? el('div', { class: 'repare' }, el('h2', null, 'Repare nisto'), el('ul', null, l.map(([c, t]) => el('li', { class: c || null }, t)))) : null;
  }
  function vem(vivas) {
    const h = hoje(), ate = A.somaDias(h, 7), l = vivas.filter((a) => a.proxima && a.proxima >= h && a.proxima <= ate).sort((x, y) => (x.proxima < y.proxima ? -1 : 1));
    return l.length ? el('p', { class: 'vem' }, el('strong', null, `Nos próximos 7 dias, ${real(l.reduce((s, a) => s + a.valor, 0))}: `), l.map((a) => `${nomeDe(a)} (${dm(a.proxima)})`).join(', ') + '.') : null;
  }
  function desenharResultado() {
    const todas = lista(), vivas = todas.filter(A.dentro), s = A.somar(todas), confirmar = R.confirmar.filter((a) => !a.decisao), lidos = arquivos.filter((f) => f.lido?.lancamentos.length);
    const caixa = $('resultado');
    if (!todas.length && !lidos.length) return caixa.replaceChildren();
    const partes = [];
    const nota = [];
    if (s.vistasUmaVez) nota.push(s.n === 1 ? 'Vi a cobrança uma vez só.' : s.vistasUmaVez === 1 ? 'Uma delas eu vi uma vez só.' : s.vistasUmaVez === s.n ? 'Vi cada uma só uma vez.' : `${s.vistasUmaVez} delas eu vi uma vez só.`);
    if (s.parecem) nota.push(s.n === 1 ? 'Só parece assinatura: confira.' : `${s.parecem === 1 ? 'Uma delas só parece' : s.parecem + ' delas só parecem'} assinatura: confira.`);
    if (R.inicio) nota.push(`Período lido: ${dm(R.inicio)} a ${dm(R.fim)}.`);
    const cobertos = R.periodos.reduce((n, p) => n + A.dias(p[0], p[1]) + 1, 0), poucos = cobertos < 45;
    if (s.n) partes.push(el('div', { class: 'heroi' }, el('p', { class: 'paga' }, 'Você paga'), el('p', { class: 'valor' }, el('small', null, 'R$'), Base.decimal(s.mes / 100)),
      el('p', { class: 'resto' }, `por mês em ${conta(s.n, 'assinatura', 'assinaturas')}. `, el('strong', null, real(s.ano)), ' por ano.'),
      s.cortar ? el('p', { class: 'corte' }, s.nCortar === 1 ? 'Cortando a que você não usa, sobram ' : `Cortando as ${s.nCortar} que você não usa, sobram `, el('strong', null, real(s.cortar)), ' por ano.') : null,
      s.cortado ? el('p', { class: 'corte' }, 'O que você já cancelou custava ', el('strong', null, real(s.cortado)), ' por ano.') : null,
      el('p', { class: 'miudo' }, nota.join(' '))));
    else partes.push(el('div', { class: 'sem' }, el('h2', null, confirmar.length ? 'Nada certo ainda. Confira a lista de baixo.' : todas.length ? 'Nenhuma assinatura ativa na sua lista.' : `Não achei assinatura em ${conta(R.total, 'lançamento', 'lançamentos')}.`),
      s.cortado ? el('p', null, 'O que você já cancelou custava ', el('strong', null, real(s.cortado)), ' por ano.') : null, nota.length ? el('p', { class: 'fraco' }, nota.join(' ')) : null));
    if (poucos && lidos.length) partes.push(el('p', { class: 'vem' }, 'Com um mês só, reconheço apenas serviços conhecidos. Junte mais 2 ou 3 faturas para achar academia, clube e aumento de preço.'));
    partes.push(repare(vivas), vem(vivas), s.n ? el('ul', { class: 'lista' }, vivas.map(cartao)) : null);
    const pes = [];
    if (confirmar.length) { const g = gaveta('confirmar', `Você assina? (${confirmar.length})`, '', el('p', { class: 'fraco' }, 'Apareceram uma vez, ou o mesmo nome também cobra compra avulsa. Não entram na soma até você marcar.'), el('ul', { class: 'lista' }, confirmar.map(cartao))); g.open = true; pes.push(g); }
    const canceladas = todas.filter((a) => a.decisao === 'cancelada'), sumidas = todas.filter((a) => a.sumiu && !A.dentro(a) && !['cancelada', 'nao-e'].includes(a.decisao)), negadas = todas.filter((a) => a.decisao === 'nao-e');
    if (canceladas.length) pes.push(gaveta('canceladas', `Canceladas (${canceladas.length})`, '', el('ul', { class: 'linhas' }, canceladas.map((a) => el('li', null, el('b', null, nomeDe(a)), el('span', { class: 'num' }, real(a.valor)), el('small', { class: 'fraco' }, `Cancelada em ${dm(a.canceladaEm || hoje())}`), botao('Voltei a pagar', () => mudar(a, { decisao: 'uso', canceladaEm: null }), { 'data-foco': 'volta|' + a.id }))))));
    if (sumidas.length) pes.push(gaveta('sumidas', `Pararam de aparecer (${sumidas.length})`, '', el('p', { class: 'fraco' }, 'Faz mais de um ciclo que não vejo cobrança. Pode ter acabado, ou estar em outro cartão.'), el('ul', { class: 'linhas' }, sumidas.map((a) => el('li', null, el('b', null, nomeDe(a)), el('span', { class: 'num' }, real(a.valor)), el('small', { class: 'fraco' }, `Última cobrança em ${dm(a.ultima)}`), botao('Ainda pago', () => mudar(a, { aindaPago: true, decisao: 'uso' }), { 'data-foco': 'ainda|' + a.id }))))));
    const promover = (c) => botao('É assinatura', () => mudar({ id: c.grupo, grupo: c.grupo, nome: c.nome, tipo: c.tipo === 'casa' ? 'outro' : c.tipo, valor: c.valor, ciclo: c.ciclo, cobrancas: c.cobrancas }, { decisao: 'uso', forcada: true }, 'Entrou na soma.'), { class: 'quieto', 'aria-label': `${c.nome} é assinatura` });
    if (R.casa.length) pes.push(gaveta('casa', `Contas da casa (${R.casa.length})`, '', el('p', { class: 'fraco' }, 'Voltam todo mês, mas não são assinatura. Ficam fora da soma e não são guardadas.'), el('ul', { class: 'linhas' }, R.casa.map((c) => el('li', null, el('b', null, c.nome), el('span', { class: 'num' }, real(c.valor)), el('small', { class: 'fraco' }, c.min === c.max ? `Última em ${dm(c.ultima)}` : `De ${real(c.min)} a ${real(c.max)}`), promover(c))))));
    if (R.parcelas.some((p) => p.faltam)) { const l = R.parcelas.filter((p) => p.faltam); pes.push(gaveta('parcelas', `Parcelas em andamento (${l.length})`, '', el('p', { class: 'fraco' }, `Têm fim, então não são assinatura. Ainda faltam ${real(l.reduce((t, p) => t + p.resta, 0))}, contando da última parcela que vi.`), el('ul', { class: 'linhas' }, l.map((p) => el('li', null, el('b', null, p.nome), el('span', { class: 'num' }, real(p.valor)), el('small', { class: 'fraco' }, `Parcela ${p.n} de ${p.de}`), el('small', { class: 'fraco num' }, `faltam ${p.faltam}`)))))); }
    if (R.repetidas.length) pes.push(gaveta('repetidas', `Compras que se repetem (${R.repetidas.length})`, '', el('p', { class: 'fraco' }, 'Mercado, posto, aplicativo: você volta porque quer. Se alguma for assinatura, marque.'), el('ul', { class: 'linhas' }, R.repetidas.slice(0, 40).map((c) => el('li', null, el('b', null, c.nome), el('span', { class: 'num' }, real(c.soma)), el('small', { class: 'fraco' }, `${conta(c.vezes, 'vez', 'vezes')} no período`), promover(c))))));
    if (negadas.length) pes.push(gaveta('negadas', `Você disse que não é (${negadas.length})`, '', el('ul', { class: 'linhas' }, negadas.map((a) => el('li', null, el('b', null, nomeDe(a)), botao('Desfazer', () => mudar(a, { decisao: null, forcada: false }), { 'data-foco': 'nao-e|' + a.id }))))));
    if (arquivos.some((f) => f.lido?.lancamentos.length)) pes.push(gaveta('lidos', `Arquivos lidos (${lidos.length})`, conta(R.total, 'lançamento', 'lançamentos'), el('p', { class: 'fraco' }, 'O mesmo lançamento em dois arquivos conta uma vez.'), el('ul', { class: 'linhas' }, lidos.map(linhaDoArquivo))));
    if (!exemplo) pes.push(gavetaDados());
    if (s.n) pes.push(el('div', { class: 'linha' }, botao('Copiar resumo', () => Base.copiar(resumo(vivas, s), 'Resumo copiado.'))));
    caixa.replaceChildren(el('section', { class: 'conta', 'aria-label': 'Suas assinaturas' }, partes.filter(Boolean)), el('div', { class: 'pes' }, pes));
  }
  function resumo(vivas, s) {
    return [`Pago ${real(s.mes)} por mês em ${conta(s.n, 'assinatura', 'assinaturas')}. ${real(s.ano)} por ano.`, '', ...vivas.map((a) => `${nomeDe(a)}: ${real(a.valor)} ${POR[a.ciclo]}${a.decisao === 'nao-uso' ? ' (não uso)' : ''}`), ...(s.cortar ? ['', `Cortando o que não uso: ${real(s.cortar)} por ano a menos.`] : [])].join('\n').replace(/\u00a0/g, ' ');
  }
  function linhaDoArquivo(f) {
    const g = f.lido.lancamentos.filter((l) => l.bruto * f.lido.saida > 0);
    const sel = el('select', { 'aria-label': `Em ${f.nome}, o gasto aparece como`, 'data-foco': 'sinal|' + f.id, onchange: (e) => { f.saida = +e.target.value; interpretar(f); recalcular(); } }, [[1, 'Gasto é o número positivo'], [-1, 'Gasto é o número negativo']].map(([v, t]) => el('option', { value: v, selected: f.lido.saida === v }, t)));
    return el('li', null, el('b', null, f.nome), el('span', { class: 'num' }, real(g.reduce((s, l) => s + Math.abs(l.bruto), 0))), el('small', { class: 'fraco' }, `${f.lido.formato === 'planilha' ? 'CSV' : f.lido.formato}, ${conta(g.length, 'gasto', 'gastos')} de ${conta(f.lido.lancamentos.length, 'lançamento', 'lançamentos')}${f.lido.descartadas ? `, ${conta(f.lido.descartadas, 'linha pulada', 'linhas puladas')}` : ''}${f.aviso ? '. ' + f.aviso : ''}`),
      el('div', { class: 'linha' }, sel, f.lido.colunas ? botao('Trocar colunas', () => { f.editarMapa = true; desenhar(); $('mapa-' + f.id)?.focus(); }) : null, botao('Tirar', () => tirar(f), { 'aria-label': 'Tirar ' + f.nome })));
  }
  function gavetaDados() {
    return gaveta('dados', 'Cópia e dados guardados', '', el('p', { class: 'fraco' }, `Guardo neste navegador só as decisões e o resumo de ${conta(Object.keys(estado.itens).length, 'nome', 'nomes')}. ${estado.copiaEm ? `Última cópia em ${dm(estado.copiaEm)}.` : 'Você ainda não baixou cópia.'}`),
      el('div', { class: 'linha' }, botao('Baixar cópia', baixarCopia, { 'data-foco': 'baixar' }), botao('Trazer cópia', () => $('trazer-arquivo').click(), { 'data-foco': 'trazer' }), botao('Limpar tudo', limparTudo, { class: 'perigo', 'data-foco': 'limpar' })));
  }

  // ---- pendências de arquivo ----
  function fichaArquivo(f) {
    const tira = botao('Tirar este arquivo', () => tirar(f), { 'aria-label': 'Tirar ' + f.nome });
    if (f.pedeSenha) {
      const campo = el('input', { type: 'password', autocomplete: 'off', id: 'senha-' + f.id, 'aria-invalid': f.pedeSenha === 'errada' ? 'true' : null, 'aria-describedby': 'senha-dica-' + f.id });
      return el('section', { class: 'bloco ficha-arquivo' }, el('h2', null, f.nome), el('p', { id: 'senha-dica-' + f.id, class: f.pedeSenha === 'errada' ? 'erro-campo' : null }, f.pedeSenha === 'errada' ? 'A senha não abriu o PDF. Confira no e-mail ou no aplicativo do banco como ela é formada.' : 'Este PDF tem senha. O e-mail ou o aplicativo do banco explica qual é. Uso só para abrir e não guardo.'),
        el('form', { onsubmit: async (e) => { e.preventDefault(); if (!campo.value) return campo.focus(); f.senha = campo.value; e.target.querySelector('button').disabled = true; await abrirArquivo(f); terminou(); $('senha-' + f.id)?.focus(); } }, el('label', null, 'Senha do PDF', campo), el('button', { class: 'principal' }, 'Abrir'), tira));
    }
    if (f.lido?.colunas && (f.lido.precisaMapa || f.editarMapa)) return fichaMapa(f, tira);
    if (f.erro) return el('section', { class: 'bloco ficha-arquivo' }, el('h2', null, f.nome), el('p', { class: 'erro-campo' }, f.erro), el('div', { class: 'linha' }, tira));
    return null;
  }
  function fichaMapa(f, tira) {
    const c = f.lido.colunas, m = c.mapa, nome = (i) => (c.cabecalho?.[i] || '').trim() || `Coluna ${i + 1}`;
    const sel = (v, nada) => el('select', null, nada ? el('option', { value: -1 }, nada) : null, [...Array(c.nCols).keys()].map((i) => el('option', { value: i, selected: v === i }, nome(i))));
    const data = sel(m.data, 'Escolha'), desc = sel(m.desc[0] ?? -1, 'Escolha'), valor = sel(m.valor >= 0 ? m.valor : m.debito, 'Escolha'), erro = el('p', { class: 'erro-campo', role: 'alert' });
    data.id = 'mapa-' + f.id;
    return el('section', { class: 'bloco ficha-arquivo' }, el('h2', null, f.nome), el('p', null, f.lido.precisaMapa ? 'Não descobri as colunas deste arquivo. Diga qual é qual.' : 'Diga qual coluna é qual.'),
      el('div', { class: 'rolagem', tabindex: '0', role: 'region', 'aria-label': 'Primeiras linhas do arquivo' }, el('table', null, el('thead', null, el('tr', null, [...Array(c.nCols).keys()].map((i) => el('th', null, nome(i))))), el('tbody', null, c.amostra.map((l) => el('tr', null, [...Array(c.nCols).keys()].map((i) => el('td', null, l[i] || ''))))))),
      el('form', { onsubmit: (e) => {
        e.preventDefault();
        const d = +data.value, n = +desc.value, v = +valor.value;
        if (d < 0 || n < 0 || v < 0) return (erro.textContent = 'Escolha as três colunas.');
        if (new Set([d, n, v]).size < 3) return (erro.textContent = 'Cada uma tem de ser uma coluna diferente.');
        const teste = L.ler(f.texto, { hoje: hoje(), saida: f.saida, mapa: { data: d, desc: [n], valor: v, credito: -1, debito: -1, parcela: m.parcela, tipo: m.tipo } });
        if (!teste.lancamentos.length) return (erro.textContent = 'Com essas colunas não achei nenhuma linha com data e valor. Confira a escolha.');
        f.mapa = teste.colunas.mapa; f.editarMapa = false; interpretar(f); terminou();
      } }, el('label', null, 'Data', data), el('label', null, 'Nome da loja', desc), el('label', null, 'Valor', valor), el('button', { class: 'principal' }, 'Usar estas colunas'), f.lido.precisaMapa ? tira : botao('Voltar', () => { f.editarMapa = false; desenhar(); })), erro);
  }

  // ---- cópia ----
  function baixarCopia() {
    const e = { ...atual(), copiaEm: hoje(), mudancas: 0 };
    Base.baixar(`assinaturas-${hoje()}.json`, JSON.stringify({ ferramenta: CHAVE, ...e }), 'application/json');
    gravar(e); if (base) base = { ...base, copiaEm: e.copiaEm }; desenhar();
  }
  async function trazerCopia(a) {
    let v = null;
    try { if (a.size < 5e6) { const d = JSON.parse(await a.text()); if (d?.ferramenta === CHAVE) v = A.validar(d); } } catch { /* responde abaixo */ }
    if (!v) return perguntar('Esta não é uma cópia daqui', el('p', null, 'Escolha o arquivo que você baixou em "Baixar cópia", com nome que começa em assinaturas e termina em .json. Nada mudou.'), []);
    const n = Object.keys(v.itens).length, tenho = Object.keys(atual().itens).length;
    const usar = (e, t) => { arquivos = []; base = null; exemplo = false; gravar(e); recalcular(); Base.recado(t); };
    if (!tenho) return usar({ ...v, mudancas: 0 }, 'Cópia trazida.');
    perguntar('Trazer cópia', el('p', null, `A cópia tem ${conta(n, 'nome', 'nomes')} e aqui há ${tenho}. Juntar não apaga nada: no que existe dos dois lados, vale a decisão mais nova.`), [['Juntar', () => usar(A.juntar(atual(), v), 'Cópia juntada.'), 'principal'], ['Trocar tudo pela cópia', () => usar({ ...v, mudancas: 0 }, 'Trocado pela cópia.'), 'perigo']]);
  }
  function limparTudo() {
    perguntar('Limpar tudo?', el('p', null, 'Apaga as decisões e o resumo das assinaturas deste navegador. Não dá para desfazer.'), [['Limpar tudo', () => { arquivos = []; base = null; Base.esquecer(CHAVE); Base.esquecer(CHAVE + ':estragado'); estado = A.estadoVazio(); aviso = null; recalcular(); Base.recado('Tudo limpo.'); }, 'perigo']]);
  }

  // ---- tela ----
  function desenharAvisos() {
    const r = [], n = (cls, texto, ...b) => el('div', { class: 'nota ' + cls }, el('p', null, texto), b);
    if (exemplo) r.push(n('', 'Exemplo com valores inventados. Nada daqui foi guardado.', botao('Sair do exemplo', () => sairDoExemplo(true), { 'data-foco': 'sair' })));
    if (aviso) r.push(n('erro', aviso, botao('Entendi', () => { aviso = null; desenhar(); })));
    if (memoria && !exemplo) r.push(n('alerta', 'Este navegador não está guardando: pode estar sem espaço ou em aba anônima. Suas decisões somem ao fechar a página. Baixe uma cópia antes.', Object.keys(estado.itens).length ? botao('Baixar cópia', baixarCopia) : null));
    const falta = !exemplo && !memoria && A.faltaCopia(estado, hoje());
    if (falta && !arquivos.length) r.push(n('', falta.nunca ? 'Suas decisões só existem neste navegador.' : `Faz ${falta.dias} dias que você não baixa uma cópia.`, botao('Baixar cópia', baixarCopia)));
    $('avisos').replaceChildren(...r);
  }
  function desenharPorta() {
    const tem = lista().length > 0 || arquivos.length > 0, fim = R.fim, velho = fim && A.dias(fim, hoje()) > 25;
    $('porta').classList.toggle('pequena', tem);
    $('rotulo-arquivos').textContent = tem ? 'Juntar fatura' : 'Escolher faturas';
    $('convite').textContent = !tem ? 'Escolha as faturas dos últimos 3 ou 4 meses, todas de uma vez.' : exemplo ? 'Agora com a sua: escolha as faturas dos últimos 3 ou 4 meses.' : velho ? `Vi até ${dm(fim)}. Traga a fatura nova: eu comparo com o que já sei.` : fim ? `Vi até ${dm(fim)}. Tem outra fatura ou outro cartão?` : 'Escolha a fatura ou o extrato.';
  }
  function desenhar() {
    const foco = document.activeElement?.dataset?.foco, abertos = new Map([...document.querySelectorAll('details[data-k]')].map((d) => [d.dataset.k, d.open])), dias = new Map([...document.querySelectorAll('[data-dia]')].map((d) => [d.dataset.dia, d.value]));
    desenharAvisos(); desenharPorta();
    $('fila').replaceChildren(...arquivos.map(fichaArquivo).filter(Boolean));
    desenharResultado();
    for (const d of document.querySelectorAll('details[data-k]')) if (abertos.has(d.dataset.k)) d.open = abertos.get(d.dataset.k);
    for (const d of document.querySelectorAll('[data-dia]')) if (dias.has(d.dataset.dia)) d.value = dias.get(d.dataset.dia);
    if (foco) { const id = foco.split('|')[1], alvo = [...document.querySelectorAll('[data-foco]')], visto = (x) => x.offsetParent && (x.tagName === 'SUMMARY' || !x.closest('details:not([open])')), a = alvo.find((x) => x.dataset.foco === foco && visto(x)) || (id && alvo.find((x) => x.dataset.foco.endsWith('|' + id) && visto(x))); if (a) a.focus({ preventScroll: true }); else { $('resultado').tabIndex = -1; $('resultado').focus({ preventScroll: true }); } }
  }
  function sairDoExemplo(redesenha) { exemplo = false; arquivos = []; base = null; estado = lerGuardado() || A.estadoVazio(); if (redesenha) recalcular(); }

  // ---- ligações ----
  $('arquivos').addEventListener('change', (e) => { const l = [...e.target.files]; e.target.value = ''; receber(l); });
  $('abrir-colar').addEventListener('click', (e) => { const c = $('colar'); c.hidden = !c.hidden; e.target.setAttribute('aria-expanded', String(!c.hidden)); if (!c.hidden) $('texto').focus(); });
  $('ler-texto').addEventListener('click', () => {
    const t = $('texto').value, f = { nome: 'Texto colado', texto: t };
    $('texto-erro').textContent = '';
    const ruim = (m) => { $('texto-erro').textContent = m; $('texto').setAttribute('aria-invalid', 'true'); $('texto').focus(); };
    if (!t.trim()) return ruim('Cole os lançamentos primeiro.');
    if (arquivos.some((o) => o.texto === t)) return ruim('Este texto já foi lido.');
    interpretar(f);
    if (f.erro) return ruim(f.erro);
    $('texto').removeAttribute('aria-invalid');
    if (exemplo) sairDoExemplo(false);
    f.id = proximo++; f.nome += arquivos.some((o) => o.nome === f.nome) ? ` ${f.id}` : ''; arquivos.push(f);
    $('texto').value = ''; $('colar').hidden = true; $('abrir-colar').setAttribute('aria-expanded', 'false');
    terminou();
  });
  $('exemplo').addEventListener('click', () => {
    if (ocupado) return Base.recado('Espere terminar de ler os arquivos.');
    const abrir = () => { exemplo = true; estado = A.estadoVazio(); base = null; arquivos = exemploDeFaturas(hoje()).map((f) => ({ id: proximo++, ...f })); arquivos.forEach(interpretar); terminou(); };
    if (!exemplo && arquivos.length) return perguntar('Abrir o exemplo?', el('p', null, 'Os arquivos que você abriu saem da tela. O resumo das suas assinaturas continua guardado e volta quando você sair do exemplo.'), [['Abrir exemplo', abrir, 'principal']]);
    abrir();
  });
  $('trazer').addEventListener('click', () => $('trazer-arquivo').click());
  $('trazer-arquivo').addEventListener('change', (e) => { const a = e.target.files[0]; e.target.value = ''; if (a) trazerCopia(a); });
  const porta = $('porta');
  for (const e of ['dragenter', 'dragover']) document.addEventListener(e, (x) => { if ([...(x.dataTransfer?.types || [])].includes('Files')) { x.preventDefault(); porta.classList.add('sobre'); } });
  document.addEventListener('dragleave', (x) => { if (!x.relatedTarget) porta.classList.remove('sobre'); });
  document.addEventListener('drop', (x) => { porta.classList.remove('sobre'); if (x.dataTransfer?.files.length) { x.preventDefault(); receber([...x.dataTransfer.files]); } });
  addEventListener('storage', (e) => {
    if (exemplo || (e.key !== null && e.key !== '30f:' + CHAVE)) return;
    if (base) base = null; // a outra aba guardou por cima: parte do que está lá agora
    recalcular();
  });
  estado = lerGuardado() || A.estadoVazio();
  if (!memoria && !Base.guardar(CHAVE + ':teste', 1)) memoria = true; else Base.esquecer(CHAVE + ':teste');
  recalcular();
})();
