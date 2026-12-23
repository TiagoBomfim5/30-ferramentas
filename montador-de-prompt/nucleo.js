(function () {
  'use strict';
  const Base = typeof require === 'function' ? require('./base/base.js') : globalThis.Base;

  // A ordem é a do texto final.
  const PARTES = [
    { id: 'papel', nome: 'Papel', titulo: 'Papel', ajuda: 'Quem a IA deve ser neste pedido. Diga a função, não elogio.' },
    { id: 'contexto', nome: 'Contexto', titulo: 'Contexto', ajuda: 'O que ela precisa saber e não tem como adivinhar.', essencial: true, minimo: 8, falta: 'Sem contexto, a resposta sai igual para qualquer pessoa.', curto: 'O contexto está curto. Conte a situação, para quem é e o que já existe.' },
    { id: 'tarefa', nome: 'Tarefa', titulo: 'Tarefa', ajuda: 'O que ela deve entregar. Comece com um verbo.', essencial: true, minimo: 5, falta: 'Sem tarefa não há pedido. Diga o que ela deve entregar.', curto: 'A tarefa está curta. Diga o que entregar e o que não pode faltar.' },
    { id: 'exemplos', nome: 'Exemplos', titulo: 'Exemplos', ajuda: 'Um trecho do jeito que você quer, ou do jeito que não quer.' },
    { id: 'formato', nome: 'Formato', titulo: 'Formato da resposta', ajuda: 'Lista, tabela ou texto? De que tamanho?', essencial: true, minimo: 3, falta: 'Sem formato, ela escolhe o tamanho e o jeito por você.', curto: 'Diga o formato e o tamanho da resposta.' },
    { id: 'limites', nome: 'Limites', titulo: 'Limites', ajuda: 'O que não fazer, e o que fazer quando não souber.', essencial: true, minimo: 4, falta: 'Sem limites, ela pode preencher com invenção o que você não contou.', curto: 'Diga também o que fazer quando faltar informação.' },
    { id: 'perguntas', nome: 'Perguntas', titulo: 'Antes de responder', ajuda: 'Peça para ela perguntar o que falta antes de escrever.' },
  ];
  const LIMITE = { nome: 80, etiqueta: 24, bloco: 20000, prompts: 500 };
  const blocosVazios = () => Object.fromEntries(PARTES.map((p) => [p.id, '']));

  const chave = (nome) => nome.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR');
  const VARIAVEL = /\{\{\s*([^{}\n]{1,60}?)\s*\}\}/g;
  /** Nomes entre {{chaves}}, na ordem do texto final e sem repetir. */
  function variaveis(blocos) {
    const vistas = new Map();
    for (const p of PARTES) for (const m of (blocos[p.id] || '').matchAll(VARIAVEL)) { const k = chave(m[1]); if (k && !vistas.has(k)) vistas.set(k, m[1].trim().replace(/\s+/g, ' ')); }
    return [...vistas].map(([k, nome]) => ({ chave: k, nome }));
  }
  const camposVazios = (blocos, valores) => variaveis(blocos).filter((v) => !String(Object.hasOwn(valores, v.chave) ? valores[v.chave] : '').trim());
  /** Quebra o texto em pedaços, já com os campos trocados. Valor preenchido não é lido de novo: {{x}} dentro dele fica como está. */
  function pedacos(texto, valores) {
    const saida = [];
    let fim = 0;
    for (const m of texto.matchAll(VARIAVEL)) {
      if (m.index > fim) saida.push({ tipo: 'texto', texto: texto.slice(fim, m.index) });
      const k = chave(m[1]), v = Object.hasOwn(valores, k) ? String(valores[k]).trim() : '';
      saida.push(v ? { tipo: 'campo', texto: v } : { tipo: 'falta', texto: '{{' + m[1].trim() + '}}' });
      fim = m.index + m[0].length;
    }
    if (fim < texto.length) saida.push({ tipo: 'texto', texto: texto.slice(fim) });
    return saida;
  }
  const secoes = (blocos, valores) => PARTES.filter((p) => (blocos[p.id] || '').trim()).map((p) => ({ ...p, pedacos: pedacos(blocos[p.id].trim(), valores) }));
  const montar = (blocos, valores) => secoes(blocos, valores).map((s) => '# ' + s.titulo + '\n' + s.pedacos.map((x) => x.texto).join('')).join('\n\n');

  /** Só estimativa: cada IA corta o texto do seu jeito. Em português, perto de 3,5 letras por token. */
  const tokens = (texto) => Math.ceil(texto.length / 3.5);
  const palavras = (t) => (t.match(/[\p{L}\d]+/gu) || []).length;

  const ABERTAS = /(?<![\p{L}])(bom|boa|bons|boas|legal|legais|bonit[oa]s?|melhor|melhores|incr[íi]vel|incr[íi]veis|interessantes?|criativ[oa]s?|profissional|top|caprichad[oa]s?|perfeit[oa]s?)(?![\p{L}])/giu;
  function cpfValido(s) {
    const d = s.replace(/\D/g, '');
    if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
    const dv = (n) => { let t = 0; for (let i = 0; i < n; i++) t += d[i] * (n + 1 - i); return ((t * 10) % 11) % 10; };
    return dv(9) === +d[9] && dv(10) === +d[10];
  }
  function dadosPessoais(t) {
    const achou = [];
    if ((t.match(/(?<!\d)\d{3}\.?\d{3}\.?\d{3}-?\d{2}(?!\d)/g) || []).some(cpfValido)) achou.push('CPF');
    if (/(?<!\d)(\+?55\s?)?(\(?0?\d{2}\)?\s?)?9\s?\d{4}[-\s]?\d{4}(?!\d)/.test(t)) achou.push('telefone');
    if (/[^\s@<>]+@[^\s@<>]+\.[a-z]{2,}/i.test(t)) achou.push('e-mail');
    return achou;
  }

  /** Confere se as partes existem e têm detalhe. Não entende o sentido, e a tela diz isso. */
  function avaliar(blocos, valores) {
    const partes = PARTES.map((p) => {
      const t = (blocos[p.id] || '').trim();
      if (!t) return { id: p.id, nome: p.nome, estado: p.essencial ? 'falta' : 'opcional', dica: p.falta || '' };
      if (p.minimo && palavras(t) < p.minimo) return { id: p.id, nome: p.nome, estado: 'curto', dica: p.curto };
      return { id: p.id, nome: p.nome, estado: 'ok', dica: '' };
    });
    const avisos = [], vazias = camposVazios(blocos, valores);
    if (vazias.length) avisos.push('Campo por preencher: ' + vazias.map((v) => v.nome).join(', ') + '.');
    const abertas = [...new Set([...((blocos.tarefa || '') + ' ' + (blocos.formato || '')).replace(VARIAVEL, ' ').matchAll(ABERTAS)].map((m) => m[0].toLowerCase()))];
    if (abertas.length) avisos.push(`Palavra aberta: "${abertas.slice(0, 3).join('", "')}". Cada um entende de um jeito; diga o que quer dizer aqui.`);
    const pessoais = dadosPessoais(montar(blocos, valores));
    if (pessoais.length) avisos.push('Parece haver ' + pessoais.join(' e ') + ' no texto. Tire dados de pessoas antes de colar em uma IA.');
    const faltam = partes.filter((p) => p.estado === 'falta' || p.estado === 'curto');
    const lista = (l) => l.map((p) => p.nome.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' e $1');
    const resumo = partes.every((p) => p.estado === 'falta' || p.estado === 'opcional') ? 'O pedido está em branco.'
      : partes.find((p) => p.id === 'tarefa').estado === 'falta' ? 'Ainda não é um pedido: falta a tarefa.'
      : faltam.length ? 'Dá para usar, mas falta detalhe em: ' + lista(faltam) + '.'
      : vazias.length ? 'As partes estão aí. Agora preencha os campos.' : 'As partes essenciais estão preenchidas.';
    return { partes, avisos, resumo, dicas: faltam.map((p) => p.dica) };
  }

  const semAcento = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function buscar(lista, termo, etiqueta) {
    const partes = semAcento(termo || '').split(/\s+/).filter(Boolean);
    return lista.filter((p) => {
      if (etiqueta && p.etiqueta !== etiqueta) return false;
      const tudo = semAcento([p.nome, p.etiqueta, ...Object.values(p.blocos)].join(' '));
      return partes.every((x) => tudo.includes(x));
    });
  }
  const etiquetas = (lista) => [...new Set(lista.map((p) => p.etiqueta).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));

  let conta = 0;
  const idNovo = () => 'p' + Date.now().toString(36) + (conta++).toString(36);
  const limparEtiqueta = (t) => String(t ?? '').trim().toLocaleLowerCase('pt-BR').slice(0, LIMITE.etiqueta);
  /** Devolve um prompt só com o que é conhecido, ou null se não servir. */
  function limpar(p) {
    if (!p || typeof p !== 'object' || typeof p.nome !== 'string' || !p.nome.trim() || !p.blocos || typeof p.blocos !== 'object') return null;
    const blocos = blocosVazios();
    for (const k of Object.keys(blocos)) if (typeof p.blocos[k] === 'string') blocos[k] = p.blocos[k].slice(0, LIMITE.bloco);
    if (!Object.values(blocos).some((b) => b.trim())) return null;
    return { id: typeof p.id === 'string' ? p.id.slice(0, 40) : idNovo(), nome: p.nome.trim().slice(0, LIMITE.nome), etiqueta: limparEtiqueta(typeof p.etiqueta === 'string' ? p.etiqueta : ''), blocos };
  }
  const exportar = (lista) => JSON.stringify({ tipo: 'montador-de-prompt', formato: 1, prompts: lista }, null, 1);
  /** Junta o arquivo à biblioteca. Igual é pulado; diferente entra como novo, sem passar por cima do que a pessoa já tem. */
  function importar(texto, lista) {
    const estranho = 'Este arquivo não é uma biblioteca salva por esta ferramenta.';
    let d;
    try { d = JSON.parse(texto); } catch { throw new Error(estranho); }
    if (d?.tipo !== 'montador-de-prompt' || !Array.isArray(d.prompts)) throw new Error(estranho);
    const cara = (p) => JSON.stringify([p.nome, p.etiqueta, PARTES.map((x) => p.blocos[x.id])]);
    const saida = [...lista], tem = new Set(lista.map(cara)), nomes = new Set(lista.map((p) => p.nome));
    let novos = 0, repetidos = 0, ruins = 0;
    for (const cru of d.prompts) {
      const p = limpar(cru);
      if (!p) { ruins++; continue; }
      if (tem.has(cara(p))) { repetidos++; continue; }
      if (saida.length >= LIMITE.prompts) throw new Error(`A biblioteca passaria de ${LIMITE.prompts} prompts. Nada foi importado.`);
      tem.add(cara(p));
      const nome = p.nome;
      for (let n = 2; nomes.has(p.nome); n++) p.nome = nome.slice(0, LIMITE.nome - 6) + ' (' + n + ')';
      nomes.add(p.nome);
      if (saida.some((x) => x.id === p.id)) p.id = idNovo();
      saida.push(p);
      novos++;
    }
    return { lista: saida, novos, repetidos, ruins };
  }

  const Prompt = { PARTES, LIMITE, blocosVazios, chave, variaveis, camposVazios, secoes, montar, tokens, avaliar, buscar, etiquetas, idNovo, limpar, limparEtiqueta, exportar, importar, nomeArquivo: Base.nomeArquivo };
  if (typeof module !== 'undefined' && module.exports) module.exports = Prompt;
  else globalThis.Prompt = Prompt;
})();
