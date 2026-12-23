(function () {
  'use strict';
  const { $, el, recado } = Base, O = Orcamento, CHAVE = 'orcamento-e-recibo';
  const hoje = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
  const NOME = { orcamento: 'Orçamento', recibo: 'Recibo' };
  const itemVazio = () => ({ descricao: '', qtd: '1', preco: '' });
  let contador = 0;
  const comId = (d) => ({ ...d, id: ++contador });
  function docNovo(tipo, numero, extra) {
    return comId({ tipo, numero: String(numero), data: hoje(), cliente: '', clienteDoc: '', clienteContato: '', validade: '10', itens: [itemVazio()], desconto: '', descontoTipo: 'R$', frete: '', condicoes: '', valor: '', referente: '', pagamento: '', cidade: '', assina: '', vias: true, ...extra });
  }
  const estadoNovo = () => { const d = docNovo('orcamento', 1); return { empresa: { nome: '', documento: '', telefone: '', endereco: '', cor: '#0a5c63', logo: '' }, docs: [d], ultimo: {}, aberto: d.id }; };
  /** Ninguém escreveu nada que valha guardar: pode ser trocado sem gastar número. */
  const emBranco = (d) => ![d.cliente, d.clienteDoc, d.clienteContato, d.desconto, d.frete, d.condicoes, d.valor, d.referente, ...d.itens.flatMap((i) => [i.descricao, i.preco])].some((t) => String(t).trim());

  let estado, meu = null, tocados = new Set(), conta = null;
  const doc = () => estado.docs.find((d) => d.id === estado.aberto);
  let avisouEspaco = false;
  function guardar() {
    if (meu) return;
    if (Base.guardar(CHAVE, estado) || avisouEspaco) return;
    avisouEspaco = true;
    recado('Não coube no navegador. Baixe uma cópia e exclua documentos antigos.');
  }

  // Formulário
  function campo(rotulo, chave, { tipo = 'text', classe = 'g3', alvo = doc(), extra = {}, opcoes, pre = '' } = {}) {
    const k = chave.split('.').pop(), id = 'c-' + pre + chave;
    const muda = (e) => { alvo[k] = e.target.value; tocados.add(pre + chave); mudou(); };
    const c = opcoes ? el('select', { id, oninput: muda, ...extra }, opcoes.map((o) => el('option', { value: o }, o))) : el(tipo === 'area' ? 'textarea' : 'input', { id, type: tipo === 'area' ? null : tipo, oninput: muda, ...extra });
    c.value = alvo[k];
    return el('label', { class: classe }, rotulo, c);
  }
  const opc = (t) => [t + ' ', el('small', {}, '(opcional)')];
  function montarFicha() {
    const d = doc(), din = { inputmode: 'decimal' };
    $('ficha').replaceChildren();
    const g = (...f) => el('div', { class: 'grupo' }, ...f);
    if (d.tipo === 'orcamento') {
      $('ficha').append(
        g(campo('Cliente', 'cliente', { classe: 'g6', extra: { maxlength: 90 } }), campo(opc('CPF ou CNPJ'), 'clienteDoc', { extra: { maxlength: 20 } }), campo(opc('Telefone ou endereço'), 'clienteContato', { extra: { maxlength: 120 } })),
        el('div', { class: 'itens' }, ...d.itens.map(montarItem), el('div', {}, el('button', { type: 'button', id: 'maisItem', onclick: () => { d.itens.push(itemVazio()); montarFicha(); mudou(); $('c-itens.' + (d.itens.length - 1) + '.descricao').focus(); } }, 'Incluir item'), el('span', { id: 'c-itens' }))),
        g(campo('Desconto', 'desconto', { classe: 'g2', extra: din }), campo('Em', 'descontoTipo', { classe: 'g2', opcoes: ['R$', '%'] }), campo('Frete (R$)', 'frete', { classe: 'g2', extra: din })),
        g(campo('Número', 'numero', { classe: 'g2', extra: { inputmode: 'numeric' } }), campo('Data', 'data', { classe: 'g2', tipo: 'date' }), campo('Vale por (dias)', 'validade', { classe: 'g2', extra: { inputmode: 'numeric' } }), campo('Condições', 'condicoes', { classe: 'g6', tipo: 'area', extra: { rows: 3, maxlength: 1200, placeholder: 'Forma de pagamento, prazo de entrega, garantia' } })));
    } else {
      $('ficha').append(
        g(campo('Valor recebido (R$)', 'valor', { extra: din }), campo('Forma de pagamento', 'pagamento', { extra: { maxlength: 60, placeholder: 'Pix, dinheiro, cartão' } }), campo('Quem pagou', 'cliente', { classe: 'g6', extra: { maxlength: 90 } }), campo(opc('CPF ou CNPJ de quem pagou'), 'clienteDoc', { classe: 'g6', extra: { maxlength: 20 } }), campo('Referente a', 'referente', { classe: 'g6', tipo: 'area', extra: { rows: 2, maxlength: 240 } })),
        g(campo('Número', 'numero', { classe: 'g2', extra: { inputmode: 'numeric' } }), campo('Data', 'data', { classe: 'g2', tipo: 'date' }), campo('Cidade', 'cidade', { classe: 'g2', extra: { maxlength: 50 } }), campo(opc('Quem assina'), 'assina', { classe: 'g6', extra: { maxlength: 70 } }),
          el('label', { class: 'marca g6' }, el('input', { type: 'checkbox', checked: d.vias, onchange: (e) => { d.vias = e.target.checked; mudou(); } }), 'Duas vias na mesma folha')));
    }
    for (const t of ['orcamento', 'recibo']) $(t === 'orcamento' ? 'novoOrcamento' : 'novoRecibo').setAttribute('aria-pressed', String(d.tipo === t));
  }
  function montarItem(it, i) {
    const d = doc(), n = i + 1;
    return el('div', { class: 'item', role: 'group', 'aria-label': 'Item ' + n },
      campo('Item ' + n, `itens.${i}.descricao`, { classe: 'larga', alvo: it, extra: { maxlength: 160 } }),
      campo('Qtd', `itens.${i}.qtd`, { classe: '', alvo: it, extra: { inputmode: 'decimal' } }),
      campo('Preço (R$)', `itens.${i}.preco`, { classe: '', alvo: it, extra: { inputmode: 'decimal' } }),
      el('output', { id: 'soma-' + i }),
      el('button', { type: 'button', 'aria-label': 'Tirar item ' + n, onclick: () => { d.itens.splice(i, 1); if (!d.itens.length) d.itens.push(itemVazio()); tocados.clear(); montarFicha(); mudou(); $('maisItem').focus(); } }, 'Tirar'));
  }
  function montarEmpresa() {
    const e = estado.empresa, o = (rot, k, classe, extra) => campo(rot, k, { classe, alvo: e, pre: 'empresa.', extra });
    $('empresa').replaceChildren(el('div', { class: 'grupo' }, o('Nome da empresa ou seu nome', 'nome', 'g6', { maxlength: 70 }), o(opc('CNPJ ou CPF'), 'documento', 'g3', { maxlength: 20 }), o(opc('Telefone'), 'telefone', 'g3', { maxlength: 40 }), o(opc('Endereço'), 'endereco', 'g6', { maxlength: 140 }),
      campo('Cor do documento', 'cor', { classe: 'g3', alvo: e, pre: 'empresa.', tipo: 'color' }),
      el('label', { class: 'g3' }, ...opc('Logo'), el('input', { type: 'file', id: 'c-logo', accept: 'image/*', onchange: lerLogo })),
      e.logo ? el('div', { class: 'g6' }, el('button', { type: 'button', onclick: () => { e.logo = ''; montarEmpresa(); mudou(); } }, 'Tirar o logo')) : null));
  }
  async function lerLogo(ev) {
    const arq = ev.target.files[0];
    if (!arq) return;
    const url = URL.createObjectURL(arq), img = new Image();
    try {
      await new Promise((ok, erro) => { img.onload = ok; img.onerror = erro; img.src = url; });
      const k = Math.min(1, 520 / Math.max(img.width, img.height)), t = el('canvas', { width: Math.max(1, Math.round(img.width * k)), height: Math.max(1, Math.round(img.height * k)) });
      t.getContext('2d').drawImage(img, 0, 0, t.width, t.height);
      estado.empresa.logo = t.toDataURL('image/png');
      montarEmpresa(); mudou();
    } catch { erroNoCampo('logo', 'Não consegui abrir esta imagem. Use JPG, PNG ou WebP.'); }
    finally { URL.revokeObjectURL(url); }
  }

  function erroNoCampo(chave, texto) {
    const c = $('c-' + chave), ident = 'erro-' + chave;
    $(ident)?.remove();
    if (!c) return;
    if (texto) { c.setAttribute('aria-invalid', 'true'); c.setAttribute('aria-describedby', ident); c.after(el('span', { class: 'erro-campo', id: ident }, texto)); }
    else { c.removeAttribute('aria-invalid'); c.removeAttribute('aria-describedby'); }
  }
  const valorDe = (chave) => String($('c-' + chave)?.value ?? '');

  // Folha
  const ou = (t, reserva) => (String(t ?? '').trim() ? String(t).trim() : el('span', { class: 'vago' }, reserva));
  function marcaEmpresa() {
    const e = estado.empresa, dc = O.documento(e.documento);
    return el('div', { class: 'marca-emp' }, e.logo ? el('img', { src: e.logo, alt: '' }) : null, el('h2', {}, ou(e.nome, 'Nome da sua empresa')),
      dc.bonito ? el('p', {}, (dc.bonito.length > 14 ? 'CNPJ ' : 'CPF ') + dc.bonito) : null, e.telefone.trim() ? el('p', {}, e.telefone.trim()) : null, e.endereco.trim() ? el('p', {}, e.endereco.trim()) : null);
  }
  function folhaOrcamento(d, r) {
    const c = r.conta, linha = (rot, v, classe) => el('div', { class: classe }, el('span', {}, rot), v), dc = O.documento(d.clienteDoc);
    const itens = d.itens.map((it, i) => ({ it, ok: c.itens.find((x) => x.i === i), ruim: ['descricao', 'qtd', 'preco'].some((k) => r.erros[`itens.${i}.${k}`]) }));
    return [
      el('div', { class: 'orc-topo' }, marcaEmpresa(), el('div', { class: 'lingueta' }, el('span', {}, 'Orçamento nº'), el('b', {}, r.erros.numero ? '----' : O.numeroBonito(d.numero)))),
      el('div', { class: 'orc-quem' }, el('div', {}, el('span', { class: 'rot' }, 'Para'), el('strong', {}, ou(d.cliente, 'Nome do cliente')), dc.bonito ? el('p', {}, (dc.bonito.length > 14 ? 'CNPJ ' : 'CPF ') + dc.bonito) : null, d.clienteContato.trim() ? el('p', {}, d.clienteContato.trim()) : null),
        el('div', {}, el('span', { class: 'rot' }, 'Data'), el('strong', {}, r.erros.data ? '-' : O.dataBr(d.data))), r.validade ? el('div', {}, el('span', { class: 'rot' }, 'Válido até'), el('strong', {}, O.dataBr(r.validade))) : null),
      el('table', { class: 'orc-itens' }, el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Item'), el('th', { scope: 'col', class: 'num' }, 'Qtd'), el('th', { scope: 'col', class: 'num' }, 'Preço'), el('th', { scope: 'col', class: 'num' }, 'Total'))),
        el('tbody', {}, itens.filter((x) => x.ok || itens.length === 1).map(({ ok, ruim }) => { const n = (v, f) => (ok && Number.isFinite(v) ? f(v) : '-'); return el('tr', {}, el('td', {}, ou(ok?.descricao, 'O que você está oferecendo')), el('td', { class: 'num' }, n(ok?.qtd, O.qtdBonita)), el('td', { class: 'num' }, n(ok?.preco, O.reais)), el('td', { class: 'num' }, ruim ? '-' : n(ok?.total, O.reais))); }))),
      el('div', { class: 'orc-soma' }, c.total != null && (c.desconto || c.frete) ? linha('Soma dos itens', O.reais(c.subtotal)) : null, c.desconto ? linha('Desconto' + (d.descontoTipo === '%' ? ` (${d.desconto.replace('%', '').trim()}%)` : ''), O.reais(-c.desconto)) : null, c.frete ? linha('Frete', O.reais(c.frete)) : null, linha('Total', el('b', {}, c.total == null ? '-' : O.reais(c.total)), 'total')),
      d.condicoes.trim() ? el('div', { class: 'orc-cond' }, el('h3', {}, 'Condições'), el('p', { class: 'quebra' }, d.condicoes.trim())) : null,
      el('div', { class: 'aceite' }, el('p', {}, 'De acordo, assinatura do cliente'), el('p', {}, 'Data')),
      el('p', { class: 'naonota' }, 'Este documento é um orçamento. Não é nota fiscal e não comprova pagamento.'),
    ];
  }
  function folhaRecibo(d, r) {
    const dc = O.documento(d.clienteDoc), e = estado.empresa, b = (t, v) => el('strong', {}, ou(t, v)), cheio = (d.cliente + d.referente + r.extenso).length > 230;
    const via = (nome) => el('section', { class: 'via' }, el('div', { class: 'tarja' }, el('span', {}, 'Recibo nº ' + (r.erros.numero ? '----' : O.numeroBonito(d.numero)))),
      el('div', { class: 'miolo' + (cheio ? ' cheio' : '') }, el('div', { class: 'rec-topo' }, marcaEmpresa(), el('div', { class: 'quantia' }, r.valor ? O.reais(r.valor) : 'R$ -')),
        el('p', { class: 'corpo' }, O.recebi(e) + ' de ', b(d.cliente, 'nome de quem pagou'), dc.bonito ? `, ${dc.bonito.length > 14 ? 'CNPJ' : 'CPF'} ${dc.bonito},` : '', ' a quantia de ', b(r.extenso, 'valor por extenso'), ', referente a ', b(d.referente, 'motivo do pagamento'), '.'),
        d.pagamento.trim() ? el('p', {}, 'Forma de pagamento: ' + d.pagamento.trim()) : null,
        el('div', { class: 'assinatura' }, el('p', {}, r.erros.data ? '-' : (d.cidade.trim() ? d.cidade.trim() + ', ' : '') + O.dataLonga(d.data)), el('p', { class: 'risco' }, ou(d.assina.trim() || e.nome, 'Assinatura'))),
        el('div', { class: 'rec-pe' }, el('span', {}, 'Este recibo não é nota fiscal.'), nome ? el('span', {}, nome) : null)));
    return d.vias ? [via('Via de quem pagou'), via('Via de quem recebeu')] : [via('')];
  }
  /** Clara demais para texto sobre papel? Mede a luz pela fórmula do contraste (WCAG). */
  function luz(hex) { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }

  /** Texto demais para meia folha: diminui a letra, para as duas vias caberem numa página só. */
  function apertar() { for (const m of $('folha').querySelectorAll('.miolo')) m.classList.toggle('lotado', m.getBoundingClientRect().height > m.parentElement.getBoundingClientRect().height + 1); }

  function desenhar() {
    const d = doc();
    conta = O.conferir(d, estado.empresa);
    if (!conta.erros.numero && estado.docs.some((x) => x !== d && x.tipo === d.tipo && Number(x.numero) === Number(d.numero))) { conta.erros.numero = `Já existe ${NOME[d.tipo].toLowerCase()} com este número.`; conta.pronto = false; }
    const f = $('folha'), l = luz(estado.empresa.cor);
    f.className = 'folha ' + (d.tipo === 'recibo' ? 'recibo' + (d.vias ? ' dupla' : '') : '') + (conta.pronto ? '' : ' incompleto');
    f.style.setProperty('--cor', estado.empresa.cor); f.style.setProperty('--sobre', l > 0.36 ? '#16202a' : '#fff'); f.style.setProperty('--forte', l > 0.3 ? '#16202a' : estado.empresa.cor);
    f.replaceChildren(el('p', { class: 'rascunho' }, 'Rascunho incompleto'), ...(d.tipo === 'recibo' ? folhaRecibo(d, conta) : folhaOrcamento(d, conta)).filter(Boolean));
    apertar();
    const chaves = [...document.querySelectorAll('#ficha [id^="c-"], #empresa [id^="c-"]')].map((c) => c.id.slice(2)).filter((k) => k !== 'logo');
    for (const k of chaves) { const v = conta.erros[k]; erroNoCampo(k, v && (k === 'itens' ? tocados.size > 2 : valorDe(k).trim() || tocados.has(k)) ? v : ''); }
    if (conta.conta) d.itens.forEach((it, i) => { const x = conta.conta.itens.find((y) => y.i === i); $('soma-' + i).textContent = x && Number.isFinite(x.total) ? O.reais(x.total) : ''; });
    const lista = Object.entries(conta.erros).map(([k, v]) => (/^itens\.(\d+)/.test(k) ? `Item ${Number(k.split('.')[1]) + 1}: ${v}` : v));
    $('falta').textContent = !lista.length ? '' : emBranco(d) && !meu ? 'Preencha ao lado. A folha se monta enquanto você escreve.' : 'Antes de imprimir: ' + lista.slice(0, 3).join(' ') + (lista.length > 3 ? ` E mais ${lista.length - 3}.` : '');
    $('imprimir').disabled = $('copiar').disabled = !conta.pronto;
    $('virarRecibo').hidden = d.tipo !== 'orcamento'; $('virarRecibo').disabled = !conta.pronto || !conta.conta?.total;
    listar();
  }
  function listar() {
    const cheios = estado.docs.filter((d) => !emBranco(d));
    $('caixaDocs').hidden = !cheios.length && !!meu;
    $('exportar').disabled = !cheios.length && !estado.empresa.nome.trim();
    $('docs').replaceChildren(...(cheios.length ? [...cheios].reverse().map((d) => {
      const r = O.conferir(d, estado.empresa), v = d.tipo === 'recibo' ? r.valor : r.conta.total, nome = `${NOME[d.tipo]} ${/^\d+$/.test(d.numero) ? O.numeroBonito(d.numero) : d.numero}`;
      return el('div', { class: 'doc' + (d.id === estado.aberto ? ' atual' : '') },
        el('button', { type: 'button', class: 'abre', 'aria-current': d.id === estado.aberto ? 'true' : null, onclick: () => abrir(d.id) }, el('b', {}, nome), ' ' + (d.cliente.trim() || 'sem nome'), el('small', {}, [r.erros.data ? '' : O.dataBr(d.data), v ? O.reais(v) : 'incompleto'].filter(Boolean).join(', '))),
        el('div', { class: 'linha' }, el('button', { type: 'button', 'aria-label': 'Duplicar ' + nome, onclick: () => duplicar(d) }, 'Duplicar'), el('button', { type: 'button', class: 'perigo', 'aria-label': 'Excluir ' + nome, onclick: () => excluir(d, nome) }, 'Excluir')));
    }) : [el('p', { class: 'fraco' }, 'O que você preencher aparece aqui, já guardado.')]));
  }
  let relogio;
  const mudou = () => { clearTimeout(relogio); relogio = setTimeout(() => { desenhar(); guardar(); }, 80); };
  function tudo() { clearTimeout(relogio); tocados.clear(); montarFicha(); montarEmpresa(); desenhar(); guardar(); }
  const mostrarFolha = () => { if (innerWidth <= 860) $('resultado').scrollIntoView(); };

  // Documentos
  function abrir(id) { estado.docs = estado.docs.filter((d) => d.id === id || !emBranco(d)); estado.aberto = id; tudo(); mostrarFolha(); }
  function criar(tipo, extra) {
    estado.docs = estado.docs.filter((d) => !emBranco(d)); // rascunho em branco não gasta número
    const d = docNovo(tipo, O.proximo(estado.docs, tipo, estado.ultimo[tipo]), extra);
    if (tipo === 'recibo') { const a = estado.docs.findLast((x) => x.tipo === 'recibo'); if (a) { d.cidade ||= a.cidade; d.assina ||= a.assina; } }
    else if (!extra) { const a = estado.docs.findLast((x) => x.tipo === 'orcamento'); if (a) d.validade = a.validade; }
    estado.docs.push(d); estado.aberto = d.id; tudo();
  }
  const duplicar = ({ id, numero, data, ...d }) => { criar(d.tipo, structuredClone(d)); recado('Cópia criada com número novo e a data de hoje.'); };
  function excluir(d, nome) {
    if (!confirm(`Excluir ${nome}${d.cliente.trim() ? ', de ' + d.cliente.trim() : ''}? Não dá para desfazer. O número não será usado de novo.`)) return;
    estado.ultimo[d.tipo] = Math.max(estado.ultimo[d.tipo] || 0, Number(d.numero) || 0);
    estado.docs = estado.docs.filter((x) => x !== d);
    if (estado.aberto !== d.id) return desenhar(), guardar();
    const outro = estado.docs.at(-1);
    if (outro) abrir(outro.id); else criar(d.tipo);
  }
  const novo = (tipo) => { criar(tipo); $(tipo === 'recibo' ? 'c-valor' : 'c-cliente').focus(); };
  $('novoOrcamento').onclick = () => novo('orcamento');
  $('novoRecibo').onclick = () => novo('recibo');
  $('virarRecibo').onclick = () => {
    const d = doc(), nomes = conta.conta.itens.map((i) => i.descricao).join('; ');
    criar('recibo', { cliente: d.cliente, clienteDoc: d.clienteDoc, valor: Base.decimal(conta.conta.total / 100), referente: `orçamento nº ${O.numeroBonito(d.numero)}` + (nomes.length <= 120 ? `: ${nomes}` : '') });
    recado('Recibo criado com o total do orçamento. Se recebeu só uma parte, mude o valor.');
  };
  $('copiar').onclick = () => Base.copiar(O.textoWhatsapp(doc(), estado.empresa), 'Texto copiado. Cole na conversa do WhatsApp.');
  const titulo = document.title; // o navegador usa o título como nome do PDF
  addEventListener('beforeprint', () => { const d = doc(); document.title = Base.nomeArquivo(`${d.tipo} ${O.numeroBonito(d.numero)} ${d.cliente}`, d.tipo); });
  addEventListener('afterprint', () => { document.title = titulo; });
  $('imprimir').onclick = () => print();
  for (const f of ['ficha', 'empresa']) $(f).addEventListener('submit', (e) => e.preventDefault());

  // Cópia em arquivo
  $('exportar').onclick = () => Base.baixar(`orcamentos-e-recibos-${hoje()}.json`, JSON.stringify({ ferramenta: CHAVE, empresa: estado.empresa, docs: estado.docs.filter((d) => !emBranco(d)), ultimo: estado.ultimo }, null, 1), 'application/json');
  $('importar').onclick = () => $('arquivoCopia').click();
  $('arquivoCopia').onchange = async (e) => {
    const arq = e.target.files[0];
    e.target.value = '';
    if (!arq) return;
    let c;
    try { c = O.lerCopia(await arq.text()); } catch (erro) { return recado(erro.message); }
    const atual = meu || estado, n = atual.docs.filter((d) => !emBranco(d)).length; // com o exemplo aberto, o que está em jogo é o trabalho da pessoa
    if ((n || atual.empresa.nome.trim()) && !confirm(`A cópia tem ${c.docs.length} documento(s) e ocupa o lugar do que está aqui (${n} documento(s) e os dados da empresa). Continuar?`)) return;
    meu = null; $('avisoExemplo').hidden = true;
    estado = { ...c, docs: c.docs.map(comId) };
    if (!estado.docs.length) estado.docs.push(docNovo('orcamento', O.proximo([], 'orcamento', estado.ultimo.orcamento)));
    estado.aberto = estado.docs.at(-1).id;
    tudo(); recado('Cópia aberta.');
  };

  // Exemplo: fica por cima, sem tocar no trabalho guardado
  $('exemplo').onclick = () => {
    clearTimeout(relogio);
    if (!meu) { guardar(); meu = estado; }
    const cidade = 'Vila Modelo', orc = docNovo('orcamento', 128, { cliente: 'Ana Exemplo', clienteContato: 'Rua Inventada, 100, Vila Modelo', validade: '10', desconto: '5', descontoTipo: '%', frete: '120,00', condicoes: 'Pagamento: 50% no pedido e 50% na entrega.\nEntrega em até 15 dias, com montagem incluída.\nGarantia de 12 meses contra defeito de fabricação.', itens: [{ descricao: 'Sofá Aurora de 3 lugares, linho cinza', qtd: '1', preco: '2.390,00' }, { descricao: 'Poltrona Aurora, veludo terracota', qtd: '2', preco: '1.490,00' }, { descricao: 'Tapete Ipê, por metro quadrado', qtd: '4,5', preco: '180,00' }] });
    const rec = docNovo('recibo', 57, { cliente: 'Ana Exemplo', valor: '2.995,75', referente: 'entrada de 50% do orçamento nº 0128', pagamento: 'Pix', cidade, assina: 'Bruno Teste' });
    estado = { empresa: { nome: 'Loja Modelo Móveis', documento: '', telefone: '(11) 90000-0000', endereco: 'Avenida de Exemplo, 28, Vila Modelo', cor: '#0a5c63', logo: '' }, docs: [rec, orc], ultimo: {}, aberto: orc.id };
    $('avisoExemplo').hidden = false; $('caixaEmpresa').open = false;
    tudo(); mostrarFolha();
  };
  $('voltar').onclick = () => { clearTimeout(relogio); estado = meu; meu = null; $('avisoExemplo').hidden = true; $('caixaEmpresa').open = !estado.empresa.nome.trim(); tudo(); };
  $('limpar').onclick = () => {
    if (meu) return $('voltar').click();
    const n = estado.docs.filter((d) => !emBranco(d)).length;
    if ((n || estado.empresa.nome.trim()) && !confirm(`Apagar os dados da empresa e ${n} documento(s) deste navegador? Não dá para desfazer.`)) return;
    clearTimeout(relogio); estado = estadoNovo(); $('caixaEmpresa').open = true; tudo(); Base.esquecer(CHAVE);
  };

  function guardado() {
    const g = Base.ler(CHAVE);
    try {
      const c = O.lerCopia(JSON.stringify({ ...g, ferramenta: CHAVE }));
      if (!c.docs.length) throw 0;
      const i = Math.max(0, g.docs.findIndex((d) => d.id === g.aberto)), docs = c.docs.map(comId);
      for (const d of docs) if (emBranco(d)) d.data = hoje(); // rascunho em branco de outro dia não leva a data velha
      return { ...c, docs, aberto: docs[i].id };
    } catch { return estadoNovo(); }
  }
  estado = guardado();
  // Aberta em duas abas: a outra gravou. Sem reler, a próxima gravação daqui apagaria o que foi feito lá.
  addEventListener('storage', (e) => {
    if (e.key !== null && e.key !== '30f:' + CHAVE) return;
    if (meu) { meu = guardado(); return; }
    clearTimeout(relogio); estado = guardado(); tocados.clear(); montarFicha(); montarEmpresa(); desenhar();
  });
  $('caixaEmpresa').open = !estado.empresa.nome.trim();
  new ResizeObserver(() => requestAnimationFrame(() => $('folha').style.setProperty('--z', Math.min(1, $('moldura').clientWidth / 794).toFixed(4)))).observe($('moldura'));
  tudo();
  document.fonts.ready.then(apertar);
})();
