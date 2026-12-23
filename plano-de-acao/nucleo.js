/* Plano de ação: nota GUT, ordem, prazo, custo em centavos, CSV e JSON. Sem DOM. */
(function () {
  'use strict';
  const Base = typeof require === 'function' ? require('./base/base.js') : globalThis.Base;

  const GUT = {
    g: ['Gravidade', 'Se nada for feito, o estrago é:', ['nenhum ou quase nada', 'pequeno', 'sério', 'muito sério', 'gravíssimo']],
    u: ['Urgência', 'Dá para esperar?', ['pode esperar', 'esperar um pouco', 'resolver assim que der', 'resolver logo', 'tem de ser agora']],
    t: ['Tendência', 'Se ninguém mexer, o problema:', ['fica como está', 'piora em muitos meses', 'piora em alguns meses', 'piora em poucas semanas', 'piora já']],
  };
  const SITUACAO = { 'a-fazer': 'A fazer', fazendo: 'Fazendo', feito: 'Feito' };
  const TEXTOS = { problema: ['Problema', 200], oque: ['O quê', 300], porque: ['Por quê', 300], onde: ['Onde', 120], quem: ['Quem', 120], como: ['Como', 1000] };
  const MAXIMO = 500, TETO = 1e11;

  const pontos = (x) => x.g * x.u * x.t;
  /** Data local em AAAA-MM-DD. toISOString daria o dia de Londres: à noite, no Brasil, já seria amanhã. */
  const hoje = (d = new Date()) => [String(d.getFullYear()).padStart(4, '0'), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  function dataValida(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) return false;
    const d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3]));
    return +m[1] >= 1900 && d.getUTCMonth() === m[2] - 1 && d.getUTCDate() === +m[3];
  }
  const dias = (de, ate) => Math.round((Date.parse(ate + 'T00:00:00Z') - Date.parse(de + 'T00:00:00Z')) / 864e5);
  const somarDias = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const dataBr = (s) => (s ? s.split('-').reverse().join('/') : '');

  /** "1.200,50" -> 120050. Vazio -> null (não definido). Errado -> NaN. */
  function centavos(texto) {
    if (!String(texto ?? '').trim()) return null;
    const n = Base.numero(texto), c = Math.round(n * 100);
    return n >= 0 && c <= TETO && Math.abs(n * 100 - c) < 1e-4 ? c : NaN;
  }
  const dinheiro = (c) => Base.moeda(c / 100);

  function prazo(x, dia) {
    if (x.situacao === 'feito') return { tipo: 'feito', texto: x.quando ? 'prazo era ' + dataBr(x.quando) : 'concluído' };
    if (!x.quando) return { tipo: 'sem', texto: 'sem data' };
    const n = dias(dia, x.quando);
    if (n < 0) return { tipo: 'atrasado', texto: n === -1 ? 'atrasado 1 dia' : `atrasado ${-n} dias` };
    return n === 0 ? { tipo: 'hoje', texto: 'vence hoje' } : { tipo: 'no-prazo', texto: n === 1 ? 'vence amanhã' : `faltam ${n} dias` };
  }

  /** Feito vai para o fim. Depois: maior nota, maior gravidade, maior urgência, prazo mais perto, quem entrou antes. */
  function ordenar(itens) {
    return itens.map((x, i) => [x, i]).sort(([a, i], [b, j]) =>
      (a.situacao === 'feito') - (b.situacao === 'feito') || pontos(b) - pontos(a) || b.g - a.g || b.u - a.u || (a.quando || '9999').localeCompare(b.quando || '9999') || i - j).map(([x]) => x);
  }

  function resumo(itens, dia) {
    const abertos = itens.filter((x) => x.situacao !== 'feito'), somar = (l) => l.reduce((s, x) => s + (x.quanto ?? 0), 0);
    return { total: itens.length, abertos: abertos.length, feitos: itens.length - abertos.length, atrasados: abertos.filter((x) => prazo(x, dia).tipo === 'atrasado').length, custo: somar(itens), custoAberto: somar(abertos), semCusto: itens.filter((x) => x.quanto === null).length };
  }

  /** Confere o que veio do formulário (textos). Devolve { item, erros: {campo: texto} }. */
  function validar(f) {
    const erros = {}, item = {};
    for (const [k, [nome, max]] of Object.entries(TEXTOS)) {
      item[k] = String(f[k] ?? '').trim();
      if (item[k].length > max) erros[k] = `${nome} passou de ${max} letras. Encurte o texto.`;
    }
    if (!item.problema) erros.problema = 'Escreva o problema.';
    for (const k of ['g', 'u', 't']) {
      item[k] = Number(f[k]);
      if (!Number.isInteger(item[k]) || item[k] < 1 || item[k] > 5) erros[k] = `Escolha uma nota de 1 a 5 para ${GUT[k][0].toLowerCase()}.`;
    }
    item.quando = String(f.quando ?? '');
    if (item.quando && !dataValida(item.quando)) erros.quando = 'Data incompleta ou que não existe. Confira dia, mês e ano.';
    item.quanto = centavos(f.quanto);
    if (Number.isNaN(item.quanto)) erros.quanto = 'Valor não entendido. Escreva como 1.200,50, ou deixe vazio.';
    item.situacao = Object.hasOwn(SITUACAO, f.situacao) ? f.situacao : 'a-fazer';
    return { item, erros };
  }

  const COLUNAS = ['Ordem', 'Problema', 'Gravidade', 'Urgência', 'Tendência', 'GUT', 'O quê', 'Por quê', 'Onde', 'Quem', 'Quando', 'Como', 'Quanto (R$)', 'Situação', 'Prazo'];
  const csv = (itens, dia) => Base.escreverCsv([COLUNAS, ...ordenar(itens).map((x, i) => [i + 1, x.problema, x.g, x.u, x.t, pontos(x), x.oque, x.porque, x.onde, x.quem, dataBr(x.quando), x.como, x.quanto === null ? '' : (x.quanto / 100).toFixed(2).replace('.', ','), SITUACAO[x.situacao], prazo(x, dia).texto])]);

  const salvar = (p) => JSON.stringify({ tipo: 'plano-de-acao', versao: 1, titulo: p.titulo, itens: p.itens.map(({ id, ...x }) => x) }, null, 2);
  /** Lê um arquivo salvo e confere item por item. Devolve {plano} ou {erro}. */
  function abrir(texto) {
    let o;
    try { o = JSON.parse(texto); } catch { return { erro: 'Não consegui ler: este arquivo não é um plano salvo aqui.' }; }
    if (!o || o.tipo !== 'plano-de-acao' || !Array.isArray(o.itens)) return { erro: 'Este arquivo não é um plano salvo aqui.' };
    if (o.itens.length > MAXIMO) return { erro: `O arquivo tem ${o.itens.length} problemas. O limite é ${MAXIMO}.` };
    const itens = [];
    for (const [i, x] of o.itens.entries()) {
      const bom = x && typeof x === 'object' && [...Object.keys(TEXTOS), 'quando'].every((k) => typeof x[k] === 'string') && ['g', 'u', 't'].every((k) => typeof x[k] === 'number') && Object.hasOwn(SITUACAO, x.situacao) && (x.quanto === null || (Number.isInteger(x.quanto) && x.quanto >= 0 && x.quanto <= TETO));
      const { item, erros } = bom ? validar({ ...x, quanto: '' }) : { erros: { arquivo: 'faltam dados ou há valor estranho.' } };
      const e = Object.values(erros)[0];
      if (e) return { erro: `Problema ${i + 1} do arquivo: ${e} Nada foi trocado.` };
      itens.push({ ...item, quanto: x.quanto, id: i + 1 });
    }
    return { plano: { titulo: typeof o.titulo === 'string' ? o.titulo.slice(0, 120) : '', itens } };
  }

  /** Datas em volta de hoje, para o exemplo sempre ter um atrasado. */
  function exemplo(dia) {
    const i = (problema, g, u, t, oque, porque, onde, quem, prazoDias, como, quanto, situacao) => ({ problema, g, u, t, oque, porque, onde, quem, quando: prazoDias === null ? '' : somarDias(dia, prazoDias), como, quanto, situacao });
    return { titulo: 'Entregas da loja fictícia Casa Modelo', itens: [
      i('Clientes recebem a entrega fora do prazo', 4, 4, 3, 'Fechar a rota na véspera', 'A rota muda no dia e atrasa todo mundo', 'Expedição', 'Líder da expedição', 3, 'Reunião de 10 minutos às 16h com a lista do dia seguinte', 0, 'a-fazer'),
      i('Móvel chega riscado na casa do cliente', 5, 5, 4, 'Repor as cintas e incluir na conferência do caminhão', 'Carga solta bate na lateral', 'Caminhão e doca', 'Encarregado da frota', -2, 'Comprar 12 cintas, pôr o item na folha de saída e treinar a equipe', 68000, 'fazendo'),
      i('Peça faltando descoberta só na montagem', 4, 3, 3, 'Contar as ferragens antes de carregar', 'O montador perde a viagem', 'Depósito', 'Conferente', 8, 'Folha de contagem colada em cada caixa', 15000, 'a-fazer'),
      i('Pouca luz na doca', 3, 2, 2, 'Trocar as lâmpadas', 'Não dá para ver o risco na hora de carregar', 'Doca 1', 'Manutenção', 15, 'Orçar com dois fornecedores e trocar num sábado', 42050, 'a-fazer'),
      i('Telefone do cliente anotado errado', 3, 4, 2, 'Confirmar o número na venda', 'A equipe chega e não acha ninguém', 'Balcão', 'Equipe de vendas', -6, 'Ligar para o número na frente do cliente', 0, 'feito'),
    ].map((x, n) => ({ ...x, id: n + 1 })) };
  }

  const Plano = { GUT, SITUACAO, TEXTOS, MAXIMO, pontos, hoje, dataValida, somarDias, dataBr, centavos, dinheiro, prazo, ordenar, resumo, validar, csv, salvar, abrir, exemplo };
  if (typeof module !== 'undefined' && module.exports) module.exports = Plano;
  else globalThis.Plano = Plano;
})();
