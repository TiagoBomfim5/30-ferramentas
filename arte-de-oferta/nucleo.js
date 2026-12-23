/* Regra da oferta: confere os preços, calcula total e juros e monta os textos da arte. Sem DOM. */
(function () {
  'use strict';
  const Base = typeof require === 'function' ? require('./base/base.js') : globalThis.Base;

  /** Texto em reais para centavos inteiros. NaN se não for dinheiro (letra, negativo, três casas). */
  function centavos(texto) {
    const n = Base.numero(texto), c = Math.round(n * 100);
    return n >= 0 && n < 1e9 && Math.abs(n * 100 - c) < 1e-3 ? c : NaN;
  }
  const reais = (c) => Base.moeda(c / 100);
  const vazio = (t) => String(t ?? '').trim() === '';

  function dataValida(iso) {
    const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso);
    if (!m) return false;
    const d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3]));
    return d.getUTCMonth() === m[2] - 1 && d.getUTCDate() === +m[3];
  }
  const dataBr = (iso) => iso.split('-').reverse().join('/');

  /** Juro mensal embutido, primeira parcela em 30 dias. Procura a taxa que traz as parcelas ao valor financiado. */
  function taxaMensal(financiado, parcelas, valor) {
    if (parcelas * valor <= financiado) return 0;
    const presente = (i) => (valor * (1 - Math.pow(1 + i, -parcelas))) / i;
    let baixo = 1e-9, alto = 1;
    while (presente(alto) > financiado && alto < 1e9) alto *= 2;
    for (let k = 0; k < 100; k++) {
      const meio = (baixo + alto) / 2;
      if (presente(meio) > financiado) baixo = meio; else alto = meio;
    }
    return (baixo + alto) / 2;
  }

  /** Confere o que foi digitado. Devolve { erros: {campo: texto}, avisos: [texto], oferta }, com oferta null se houver erro. */
  function conferir(d, hoje) {
    const erros = {}, avisos = [];
    const dinheiro = (campo, rotulo) => {
      if (vazio(d[campo])) return null;
      const c = centavos(d[campo]);
      if (Number.isNaN(c)) erros[campo] = `${rotulo}: escreva só o valor, como 1.299,90.`;
      else if (c === 0) erros[campo] = `${rotulo}: o valor precisa ser maior que zero.`;
      else return c;
      return null;
    };
    if (vazio(d.nome)) erros.nome = 'Escreva o nome do produto.';
    const preco = dinheiro('preco', 'Preço à vista'), de = dinheiro('de', 'Preço "de"');
    if (vazio(d.preco)) erros.preco = 'Escreva o preço à vista.';
    if (de != null && preco != null && preco >= de) erros.de = `O "de" precisa ser maior que o preço à vista (${reais(preco)}).`;

    const valorParcela = dinheiro('valorParcela', 'Valor da parcela'), entrada = dinheiro('entrada', 'Entrada');
    let parcelas = null;
    if (!vazio(d.parcelas)) {
      parcelas = /^\s*\d{1,2}\s*x?\s*$/i.test(d.parcelas) ? parseInt(d.parcelas, 10) : NaN;
      if (!(parcelas >= 1)) { erros.parcelas = 'Use um número inteiro de 1 a 99.'; parcelas = null; }
    }
    if (parcelas && vazio(d.valorParcela)) erros.valorParcela = 'Escreva o valor de cada parcela.';
    if (!vazio(d.valorParcela) && vazio(d.parcelas)) erros.parcelas = 'Escreva em quantas vezes.';
    if (entrada != null && vazio(d.parcelas) && vazio(d.valorParcela)) erros.entrada = 'Entrada só aparece junto com as parcelas. Preencha as parcelas ou apague a entrada.';
    if (entrada != null && preco != null && entrada >= preco) erros.entrada = `A entrada precisa ser menor que o preço à vista (${reais(preco)}).`;

    let prazo = null;
    if (parcelas && valorParcela && preco && !erros.entrada) {
      const total = (entrada || 0) + parcelas * valorParcela, diferenca = total - preco;
      // 3x de 333,33 soma 999,99: menos de um centavo por parcela é arredondamento, não juro nem erro.
      const redondo = Math.abs(diferenca) < parcelas;
      if (diferenca < 0 && !redondo) erros.valorParcela = `Assim o total a prazo dá ${reais(total)}, menos que o preço à vista. Confira a parcela.`;
      else {
        const mes = redondo ? 0 : taxaMensal(preco - (entrada || 0), parcelas, valorParcela);
        prazo = { parcelas, valor: valorParcela, entrada: entrada || 0, total, semJuros: redondo, acrescimo: redondo ? 0 : diferenca, mes, ano: Math.pow(1 + mes, 12) - 1 };
        if (mes > 0.15) avisos.push(`O juro embutido passa de ${Base.decimal(Math.floor(mes * 100), 0)}% ao mês. Confira o valor da parcela.`);
      }
    }
    if (vazio(d.validade)) avisos.push('Sem data de validade, a oferta vale enquanto a arte estiver circulando. Coloque uma data.');
    else if (!dataValida(d.validade)) erros.validade = 'Data inválida. Use dia, mês e ano.';
    else if (hoje && d.validade < hoje) erros.validade = 'Esta data já passou.';

    if (Object.keys(erros).length) return { erros, avisos, oferta: null };
    // Desconto sempre para baixo: 19,9% não pode virar 20% na arte.
    const desconto = de ? Math.floor(((de - preco) * 100) / de) : 0;
    const limpo = (t) => String(t ?? '').trim().replace(/\s+/g, ' ');
    return { erros, avisos, oferta: { nome: limpo(d.nome), detalhe: limpo(d.detalhe), chamada: limpo(d.chamada), loja: limpo(d.loja), obs: limpo(d.obs), forma: limpo(d.forma) || 'à vista', preco, de, desconto, prazo, validade: d.validade || '' } };
  }

  /** Os textos que vão na arte, já no formato brasileiro. */
  function textos(o) {
    const [inteiro, cent] = Base.decimal(o.preco / 100).split(',');
    // Taxa minúscula não pode sair como 0,00%: pareceria sem juros.
    const p = o.prazo, pct = (n) => (n < 0.00005 ? 'menos de 0,01%' : Base.decimal(n * 100, 2) + '%');
    return {
      nome: o.nome, detalhe: o.detalhe, chamada: o.chamada || 'Oferta', loja: o.loja, obs: o.obs, forma: o.forma, inteiro, cent,
      de: o.de ? 'De ' + reais(o.de) : '',
      desconto: o.desconto >= 1 ? o.desconto + '%' : '',
      entrada: p && p.entrada ? `Entrada de ${reais(p.entrada)} mais` : '',
      parcelas: p ? `${p.entrada ? '' : 'ou '}${p.parcelas}x de ${reais(p.valor)}` : '',
      total: p ? `Total a prazo: ${reais(p.total)}` : '',
      juros: !p ? '' : p.semJuros ? 'Sem juros' : `Juros de ${pct(p.mes)} ao mês (${pct(p.ano)} ao ano)`,
      validade: o.validade ? 'Oferta válida até ' + dataBr(o.validade) : '',
    };
  }

  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  function luz(hex) {
    const [r, g, b] = rgb(hex).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const contraste = (a, b) => { const x = luz(a), y = luz(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const sobre = (fundo) => (contraste(fundo, '#ffffff') >= contraste(fundo, '#14181c') ? '#ffffff' : '#14181c');
  /** Usa a cor pedida se der para ler sobre o fundo; senão, preto ou branco. */
  const legivel = (cor, fundo, minimo = 3) => (contraste(cor, fundo) >= minimo ? cor : sobre(fundo));
  const misturar = (a, b, parte) => '#' + rgb(a).map((v, i) => Math.round(v * (1 - parte) + rgb(b)[i] * parte).toString(16).padStart(2, '0')).join('');

  const X = { centavos, reais, dataValida, taxaMensal, conferir, textos, contraste, sobre, legivel, misturar };
  if (typeof module !== 'undefined' && module.exports) module.exports = X; else globalThis.Oferta = X;
})();
