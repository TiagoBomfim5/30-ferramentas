/* Telefone brasileiro, lista colada do Excel e mensagem com campos entre chaves. Sem DOM. */
(function () {
  'use strict';
  const Base = typeof require === 'function' ? require('./base/base.js') : globalThis.Base;

  const DDD = new Set('11 12 13 14 15 16 17 18 19 21 22 24 27 28 31 32 33 34 35 37 38 41 42 43 44 45 46 47 48 49 51 53 54 55 61 62 63 64 65 66 67 68 69 71 73 74 75 77 79 81 82 83 84 85 86 87 88 89 91 92 93 94 95 96 97 98 99'.split(' '));
  const chave = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

  /** Celular brasileiro. Devolve { numero: '5511900000000', bonito: '(11) 90000-0000' } ou { erro }. Não adivinha dígito que falta. */
  function telefone(texto) {
    const t = String(texto ?? '').trim();
    if (!t) return { erro: 'Falta o telefone.' };
    if (/^\d+[.,]?\d*e\+?\d+$/i.test(t)) return { erro: 'O Excel cortou este número. Formate a coluna como Texto e copie de novo.' };
    if (/[a-z]/i.test(t)) return { erro: 'O telefone tem letra no meio.' };
    let n = t.replace(/\D/g, '');
    // "(+34) 912..." e "0034 912..." têm 11 dígitos como um celular daqui: sem isto a mensagem iria para um desconhecido.
    const comPais = /^\D*\+/.test(t) || n.startsWith('00');
    n = n.replace(/^0+/, '');
    if (comPais && !n.startsWith('55')) return { erro: 'Só números do Brasil (+55).' };
    // 55 também é DDD (Santa Maria, RS): só é código do país quando sobra número depois dele.
    if (n.startsWith('55') && (n.length > 11 || comPais)) n = n.slice(2).replace(/^0/, '');
    if (n.length > 11) return { erro: 'Tem número demais. Deixe um telefone só, com DDD.' };
    if (n.length === 8 || n.length === 9) return { erro: 'Falta o DDD.' };
    if (n.length < 10) return { erro: 'Faltam números. O celular tem DDD mais 9 dígitos.' };
    const ddd = n.slice(0, 2), resto = n.slice(2);
    if (!DDD.has(ddd)) return { erro: `O DDD ${ddd} não existe.` };
    if (resto.length === 8) return { erro: /^[2-5]/.test(resto) ? 'Parece telefone fixo. Use o celular com 9 dígitos.' : 'Falta o 9 na frente do celular.' };
    if (resto[0] !== '9') return { erro: 'Celular com 9 dígitos começa com 9.' };
    return { numero: '55' + n, bonito: `(${ddd}) ${resto.slice(0, 5)}-${resto.slice(5)}` };
  }
  /** Número inventado do exemplo, (DD) 90000-xxxx: a tela não abre conversa com ele. */
  const ficticio = (numero) => /^55\d\d90000\d{4}$/.test(numero);

  const CAMPO = /\{([^{}\n]{1,120})\}/g;
  /** Campos usados no modelo, sem repetir, na forma em que foram escritos. */
  function campos(modelo) {
    const vistos = new Map();
    for (const [, c] of String(modelo).matchAll(CAMPO)) if (chave(c) && !vistos.has(chave(c))) vistos.set(chave(c), c.trim());
    return [...vistos.values()];
  }

  /** Lê a colagem do Excel. A primeira linha tem os nomes das colunas. */
  function lerLista(texto) {
    if (!String(texto ?? '').trim()) return { colunas: [], linhas: [], erro: '' };
    const [cabeca, ...corpo] = Base.lerCsv(texto);
    if (cabeca.some((c) => telefone(c).numero)) return { colunas: [], linhas: [], erro: 'A primeira linha precisa ter o nome das colunas, como: nome, telefone, produto.' };
    // Cabeçalho com quebra de linha dentro da célula é comum no Excel; no texto, o campo fica numa linha só.
    const colunas = cabeca.map((c) => c.trim().replace(/\s+/g, ' ')), chaves = colunas.map(chave);
    const repetida = chaves.findIndex((c, i) => c && chaves.indexOf(c) !== i);
    if (repetida >= 0) return { colunas, linhas: [], erro: `A coluna "${colunas[repetida]}" aparece duas vezes. Mude um dos nomes.` };
    const iTel = [/^(celular|whatsapp|whats|zap)$/, /^(telefone|fone)$/, /celular|whats|zap/, /telefone|fone/].map((r) => chaves.findIndex((c) => r.test(c))).find((i) => i >= 0);
    if (iTel === undefined) return { colunas, linhas: [], erro: 'Não achei a coluna do telefone. Dê a ela o nome "telefone" na primeira linha.' };
    if (!corpo.length) return { colunas, linhas: [], erro: 'Só veio a linha dos nomes. Copie também as linhas das pessoas.' };
    return { colunas, iTel, erro: '', linhas: corpo.map((cel, i) => ({ linha: cel.numero || i + 2, valores: Object.fromEntries(chaves.map((c, j) => [c, (cel[j] ?? '').trim()]).filter(([c]) => c)), tel: (cel[iTel] ?? '').trim() })) };
  }

  /** Troca os campos numa passada só: chave dentro do valor da planilha não é trocada de novo. */
  function preencher(modelo, valores) {
    const faltando = [];
    const texto = String(modelo).replace(CAMPO, (tudo, c) => {
      const k = chave(c);
      let v = valores[k];
      if (v === undefined && k === 'primeiro nome') v = (valores.nome || valores.cliente || '').split(/\s+/)[0];
      if (v) return v;
      if (!faltando.includes(c.trim())) faltando.push(c.trim());
      return tudo;
    });
    return { texto, faltando };
  }

  /** Lista + modelo = uma mensagem por pessoa. fixos vale para todas, como { loja: 'Loja Modelo' }. Item com problema vem sem link. */
  function montar(modelo, lista, fixos = {}) {
    const cols = new Set([...lista.colunas.map(chave), ...Object.keys(fixos)]);
    if (cols.has('nome') || cols.has('cliente')) cols.add('primeiro nome');
    const semColuna = campos(modelo).filter((c) => !cols.has(chave(c)));
    const primeira = new Map(), vezes = new Map();
    const itens = lista.linhas.map((l) => {
      const t = telefone(l.tel), { texto, faltando } = preencher(modelo, { ...fixos, ...l.valores }), problemas = [], avisos = [];
      if (t.erro) problemas.push(t.erro);
      const vazios = faltando.filter((c) => !semColuna.includes(c));
      if (vazios.length) problemas.push(`Está vazio: ${vazios.join(', ')}.`);
      if (semColuna.length) problemas.push(`A lista não tem a coluna: ${semColuna.join(', ')}.`);
      if (!texto.trim()) problemas.push('A mensagem está vazia.');
      if (t.numero) {
        if (primeira.has(t.numero)) avisos.push(`Mesmo telefone da linha ${primeira.get(t.numero)}.`);
        else primeira.set(t.numero, l.linha);
      }
      // A marca de "enviada" segue a pessoa e os dados dela, não a posição: ordenar a planilha não embaralha.
      const base = JSON.stringify([t.numero || l.tel, Object.entries(l.valores).sort()]);
      vezes.set(base, (vezes.get(base) || 0) + 1);
      return {
        id: base + '#' + vezes.get(base), linha: l.linha, nome: l.valores.nome || l.valores.cliente || t.bonito || 'Linha ' + l.linha, texto, problemas, avisos,
        numero: t.numero || '', bonito: t.bonito || l.tel, link: problemas.length ? '' : `https://wa.me/${t.numero}?text=${encodeURIComponent(texto.toWellFormed ? texto.toWellFormed() : texto)}`,
      };
    });
    return { itens, semColuna };
  }

  const MODELOS = [
    { nome: 'Pós-venda', texto: 'Oi, {primeiro nome}! Aqui é da {loja}.\n\nPassando para saber como ficou {produto} aí na sua casa. Chegou tudo certo?\n\nSe precisar de algum ajuste, é só responder por aqui.' },
    { nome: 'Entrega agendada', texto: 'Oi, {primeiro nome}! Aqui é da {loja}.\n\nA entrega de {produto} está marcada para *{data}*, no período da {período}.\n\nVai ter alguém para receber? Responda *sim* para confirmar ou me diga outro dia.' },
    { nome: 'Lembrete amigável', texto: 'Oi, {primeiro nome}, tudo bem?\n\nUm lembrete: a parcela de {produto}, no valor de {valor}, vence em {data}.\n\nSe já pagou, pode desconsiderar. Qualquer dúvida, é só me chamar.' },
    { nome: 'Aniversário', texto: 'Feliz aniversário, {primeiro nome}!\n\nA equipe da {loja} deseja um dia muito bom para você.' },
    { nome: 'Orçamento parado', texto: 'Oi, {primeiro nome}! Aqui é da {loja}.\n\nVocê pediu um orçamento de {produto}, no valor de {valor}. Ele vale até {data}.\n\nFicou alguma dúvida que eu possa resolver? Se não for mais o momento, me avise e eu encerro por aqui.' },
  ];

  const X = { DDD, chave, telefone, ficticio, campos, lerLista, preencher, montar, MODELOS };
  if (typeof module !== 'undefined' && module.exports) module.exports = X; else globalThis.Mensagens = X;
})();
