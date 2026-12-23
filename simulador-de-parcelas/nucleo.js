(function () {
  'use strict';
  // Dinheiro sempre em centavos inteiros. Juro sempre em fração ao mês (0,0299 = 2,99%).
  const LIMITE = { juro: 0.2, parcelas: 48, preco: 100000000000 };
  const JURO_ABSURDO = 10; // 1.000% ao mês: acima disso é erro de digitação

  const anual = (i) => Math.expm1(12 * Math.log1p(i));

  /** Quanto valem hoje n parcelas de 1, a primeira daqui a um mês. */
  const fator = (i, n) => (i === 0 ? n : -Math.expm1(-n * Math.log1p(i)) / i);

  /** Tabela Price. noAto: a primeira parcela é paga na compra. A última acerta os centavos. */
  function financiar(valor, i, n, noAto = false) {
    const erro = (campo, motivo) => ({ ok: false, campo, motivo });
    if (!Number.isSafeInteger(valor) || valor <= 0) return erro('entrada', 'Não sobra valor para parcelar. Confira o preço e a entrada.');
    if (!Number.isFinite(i) || i < 0 || i > LIMITE.juro) return erro('juro', 'Use um juro entre 0% e 20% ao mês.');
    if (!Number.isInteger(n) || n < 1 || n > LIMITE.parcelas) return erro('n', `Use de 1 a ${LIMITE.parcelas} parcelas, sem quebrado.`);
    const parcela = Math.round(valor / (noAto ? 1 + fator(i, n - 1) : fator(i, n)));
    if (parcela < 100) return erro('n', 'A parcela ficaria menor que R$ 1,00. Diminua o número de parcelas.');
    // Meio centavo arredondado todo mês cresce com o juro. Se puder pesar na última parcela, não mostra número.
    const desvio = i === 0 ? n / 2 : ((1 + i) ** n - 1) / i / 2;
    if (desvio > 100 && desvio > parcela / 10) return erro('n', 'Com esse juro por tanto tempo, o arredondamento dos centavos distorce a conta. Diminua o prazo ou o juro.');
    const linhas = [];
    let saldo = valor, total = 0;
    for (let k = 1; k <= n; k++) {
      const juros = noAto && k === 1 ? 0 : Math.round(saldo * i);
      const paga = k === n ? saldo + juros : parcela;
      saldo -= paga - juros;
      total += paga;
      linhas.push({ k, mes: noAto ? k - 1 : k, parcela: paga, juros, abate: paga - juros, saldo });
    }
    return { ok: true, valor, i, n, noAto, parcela, ultima: linhas[n - 1].parcela, total, juros: total - valor, anual: anual(i), linhas };
  }

  /** Compra completa: preço, entrada e parcelas. */
  function simular({ preco, entrada = 0, i, n, noAto = false }) {
    const ruim = conferirPreco(preco, entrada);
    if (ruim) return ruim;
    const f = financiar(preco - entrada, i, n, noAto);
    return f.ok ? { ...f, preco, entrada, pagoTudo: entrada + f.total, aMais: f.juros } : f;
  }

  const PRECO_ALTO = { ok: false, campo: 'preco', motivo: 'Esta conta vai até R$ 1 bilhão. Confira o preço.' };
  function conferirPreco(preco, entrada) {
    if (preco > LIMITE.preco) return PRECO_ALTO;
    if (!Number.isSafeInteger(preco) || preco <= 0) return { ok: false, campo: 'preco', motivo: 'Escreva o preço à vista, maior que zero.' };
    if (!Number.isSafeInteger(entrada) || entrada < 0) return { ok: false, campo: 'entrada', motivo: 'A entrada não pode ser negativa.' };
    if (entrada >= preco) return { ok: false, campo: 'entrada', motivo: 'A entrada já paga o preço todo. Não há o que parcelar.' };
    return null;
  }

  /** A mesma compra em 1, 2, 3... vezes. Prazo sem conta confiável fica de fora. */
  const prazos = (compra, ate = 24) => Array.from({ length: ate }, (_, k) => simular({ ...compra, n: k + 1 })).filter((s) => s.ok);

  /**
   * Caminho inverso: acha o juro que faz as parcelas valerem, hoje, o preço que faltava pagar.
   * O valor presente só cai quando o juro sobe, então dividir o intervalo ao meio sempre acha a única raiz.
   */
  function descobrirJuro({ preco, entrada = 0, parcela, n, noAto = false }) {
    const ruim = conferirPreco(preco, entrada);
    if (ruim) return ruim;
    if (!Number.isSafeInteger(parcela) || parcela <= 0) return { ok: false, campo: 'parcela', motivo: 'Escreva o valor da parcela, maior que zero.' };
    if (!Number.isInteger(n) || n < 1 || n > LIMITE.parcelas) return { ok: false, campo: 'n', motivo: `Use de 1 a ${LIMITE.parcelas} parcelas, sem quebrado.` };
    const falta = preco - entrada, total = parcela * n, pagoTudo = entrada + total, aMais = total - falta;
    const conta = { preco, entrada, parcela, n, noAto, total, pagoTudo, aMais };
    const achou = (i, tipo) => ({ ok: true, tipo, i, anual: anual(i), ...conta });
    // Dividir em n parcelas iguais arredonda até meio centavo em cada uma: isso não é juro.
    if (Math.abs(aMais) <= n / 2) return achou(0, 'sem-juro');
    if (aMais < 0) return { ok: false, tipo: 'desconto', campo: 'parcela', motivo: 'Entrada e parcelas somam menos que o preço à vista. Isso é desconto, não juro. Confira se o preço à vista está certo.', ...conta };
    const hoje = noAto ? falta - parcela : falta, k = noAto ? n - 1 : n;
    if (k === 0 || hoje <= 0) return { ok: false, tipo: 'sem-taxa', campo: 'parcela', motivo: 'O que você paga no ato já cobre o preço à vista. Não sobra dívida para calcular juro: o que passa é acréscimo no preço.', ...conta };
    if (parcela * fator(JURO_ABSURDO, k) > hoje) return { ok: false, tipo: 'absurdo', campo: 'parcela', motivo: 'O juro passaria de 1.000% ao mês. Confira se o valor da parcela não é o total da compra.', ...conta };
    let a = 0, b = JURO_ABSURDO;
    for (let v = 0; v < 200 && b - a > 1e-14; v++) {
      const m = (a + b) / 2;
      if (parcela * fator(m, k) > hoje) a = m; else b = m;
    }
    return achou((a + b) / 2, 'juro');
  }

  /** Duas ofertas para o mesmo produto. A vantagem é sempre em dinheiro do bolso; o juro vai ao lado. */
  function comparar(preco, a, b) {
    const custo = (o) => {
      const r = descobrirJuro({ ...o, preco });
      return r.pagoTudo == null ? { ok: false, campo: r.campo, motivo: r.motivo } : { ...r, ok: true, achouJuro: r.ok, aviso: r.ok ? '' : r.motivo };
    };
    const A = custo(a), B = custo(b);
    if (!A.ok || !B.ok) return { ok: false, a: A, b: B };
    const dif = Math.abs(A.pagoTudo - B.pagoTudo);
    const maisBarata = dif === 0 ? null : A.pagoTudo < B.pagoTudo ? 'a' : 'b';
    const menorParcela = A.parcela === B.parcela ? null : A.parcela < B.parcela ? 'a' : 'b';
    const menorJuro = !A.achouJuro || !B.achouJuro || Math.abs(A.i - B.i) < 5e-5 ? null : A.i < B.i ? 'a' : 'b';
    return { ok: true, a: A, b: B, dif, maisBarata, menorParcela, menorJuro };
  }

  /** Quantos meses guardando até o dinheiro alcançar o preço. Depósito no fim de cada mês. */
  function guardar({ preco, tem = 0, porMes, rende = 0 }) {
    if (preco > LIMITE.preco) return PRECO_ALTO;
    if (!Number.isSafeInteger(preco) || preco <= 0) return { ok: false, campo: 'preco', motivo: 'Escreva o preço à vista, maior que zero.' };
    if (!Number.isSafeInteger(tem) || tem < 0) return { ok: false, campo: 'tem', motivo: 'O que você já tem não pode ser negativo.' };
    if (!Number.isSafeInteger(porMes) || porMes < 0) return { ok: false, campo: 'porMes', motivo: 'Escreva quanto dá para guardar por mês.' };
    if (!Number.isFinite(rende) || rende < 0 || rende > 0.03) return { ok: false, campo: 'rende', motivo: 'Use um rendimento entre 0% e 3% ao mês. Se não souber, deixe 0.' };
    const saldos = [tem];
    let saldo = tem;
    while (saldo < preco) {
      if (saldos.length > 600) return { ok: false, campo: 'porMes', motivo: 'Guardando isso, passa de 50 anos. Aumente o valor por mês.' };
      saldo += Math.round(saldo * rende) + porMes;
      saldos.push(saldo);
    }
    const meses = saldos.length - 1;
    return { ok: true, preco, tem, porMes, meses, saldos, sobra: saldo - preco, rendeu: saldo - tem - porMes * meses };
  }

  const Parcelas = { LIMITE, anual, financiar, simular, prazos, descobrirJuro, comparar, guardar };
  if (typeof module !== 'undefined' && module.exports) module.exports = Parcelas; else globalThis.Parcelas = Parcelas;
})();
