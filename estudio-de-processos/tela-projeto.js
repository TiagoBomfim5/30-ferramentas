/* Etapas Projeto e Relatório, exemplo pronto, cópia de segurança. */
(function () {
  'use strict';
  const { el, $, recado } = Base, App = globalThis.App;
  const ETAPAS = [['levantar', 'Conversar com quem faz'], ['desenhar', 'Desenhar como é hoje'], ['medir', 'Medir tempos e volumes'], ['analisar', 'Simular e achar o gargalo'], ['propor', 'Desenhar como vai ser'], ['testar', 'Testar carga e cenários'], ['implantar', 'Treinar e implantar'], ['acompanhar', 'Acompanhar o resultado']];
  const SITUACAO = [['ideia', 'Ideia'], ['aprovada', 'Aprovada'], ['fazendo', 'Fazendo'], ['feita', 'Feita'], ['descartada', 'Descartada']];
  const doProjeto = (id) => App.processos.filter((p) => p.projeto === id).sort((a, b) => a.criado - b.criado);
  const quando = (t) => new Date(t).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  const falhou = () => recado('Não consegui salvar. Baixe o projeto para não perder.');

  async function novoProjeto() {
    const nome = prompt('Nome do projeto:', 'Melhorar o crediário');
    if (!nome || !nome.trim()) return;
    const p = App.novoProjeto(nome.trim().slice(0, 80)), q = App.novoProcesso(p.id, 'Como é hoje');
    App.projetos.push(p);
    App.processos.push(q);
    await App.salvarProjeto(p);
    await App.abrirProcesso(q.id);
    App.salvar();
    App.irPara('projeto');
  }
  async function novoProcesso(base) {
    const nome = prompt(base ? 'Nome da cópia. Use para desenhar como vai ser:' : 'Nome do processo:', base ? 'Como vai ser' : 'Novo processo');
    if (!nome || !nome.trim()) return;
    await App.salvarJa();
    const q = App.novoProcesso(App.P.projeto, nome.trim().slice(0, 80));
    if (base) {
      const c = structuredClone(base);
      Object.assign(q, { texto: c.texto.replace(/^([ \t]*processo\s*:).*$/im, (_, a) => `${a} ${q.nome}`), xml: c.xml, mexido: c.mexido, docs: c.docs, grafo: c.grafo, cenarios: c.cenarios.map((x) => ({ ...x, id: App.uid(), nome: x.nome === 'Como é hoje' ? 'Cenário base' : x.nome })) });
      q.ativo = q.cenarios[Math.max(0, base.cenarios.findIndex((x) => x.id === base.ativo))].id;
    }
    App.processos.push(q);
    await App.abrirProcesso(q.id);
    App.salvar();
    App.irPara('desenhar');
  }
  async function excluirProcesso(q) {
    await App.assentar();
    await App.salvarJa();
    if (!confirm(`Excluir o processo "${q.nome}" com ${q.cenarios.length} ${q.cenarios.length === 1 ? 'cenário' : 'cenários'}? Não dá para desfazer.`)) return;
    App.processos.splice(App.processos.indexOf(q), 1);
    await Banco.tirar('processos', q.id).catch(falhou);
    if (!doProjeto(q.projeto).length) App.processos.push(App.novoProcesso(q.projeto, 'Novo processo'));
    if (q === App.P) await App.abrirProcesso(doProjeto(q.projeto)[0].id); else App.pintar();
  }
  async function excluirProjeto(p) {
    await App.assentar();
    const l = doProjeto(p.id);
    if (!confirm(`Excluir o projeto "${p.nome}" e ${l.length} ${l.length === 1 ? 'processo' : 'processos'}? Não dá para desfazer. Se tiver dúvida, baixe o projeto antes.`)) return;
    await App.salvarJa();
    for (const q of l) { App.processos.splice(App.processos.indexOf(q), 1); await Banco.tirar('processos', q.id).catch(falhou); }
    App.projetos.splice(App.projetos.indexOf(p), 1);
    await Banco.tirar('projetos', p.id).catch(falhou);
    if (!App.projetos.length) { const n = App.novoProjeto('Meu primeiro projeto'); App.projetos.push(n); App.salvarProjeto(n); }
    const alvo = App.projetos[0];
    if (!doProjeto(alvo.id).length) App.processos.push(App.novoProcesso(alvo.id, 'Novo processo'));
    await App.abrirProcesso(doProjeto(alvo.id)[0].id);
  }

  App.desenhar.projeto = () => {
    const pr = App.projeto(), grava = () => App.salvarProjeto(pr), P = App.P;
    $('p-projeto').replaceChildren(el('div', { class: 'projetos' },
      el('section', { class: 'bloco' }, el('h2', {}, 'Projetos'), el('ul', { class: 'lista-projetos' }, App.projetos.map((p) => el('li', {}, el('button', { type: 'button', 'aria-current': String(p === pr), onclick: async () => { if (!doProjeto(p.id).length) App.processos.push(App.novoProcesso(p.id, 'Novo processo')); await App.abrirProcesso(doProjeto(p.id)[0].id); } }, p.nome)))), el('button', { type: 'button', onclick: novoProjeto }, 'Novo projeto')),
      el('div', { class: 'pilha' },
        el('section', { class: 'bloco' }, el('div', { class: 'campos' }, App.campo('Projeto', pr.nome, (s) => { if (!s) throw new Error('Dê um nome.'); pr.nome = s.slice(0, 80); grava(); App.redesenhar(App.pintar); }), App.campo('Responsável', pr.responsavel, (s) => { pr.responsavel = s.slice(0, 80); grava(); })),
          el('p', {}, ''), App.campo('O que precisa melhorar e como vamos saber', pr.objetivo, (s) => { pr.objetivo = s.slice(0, 3000); grava(); }, { area: true, extra: { placeholder: 'Exemplo: liberar a venda no mesmo dia em 9 de cada 10 casos' } }),
          el('h3', {}, 'Andamento'), el('ul', { class: 'etapas' }, ETAPAS.map(([k, t]) => el('li', {}, el('label', { class: 'marca' }, el('input', { type: 'checkbox', checked: !!pr.etapas[k], onchange: (e) => { pr.etapas[k] = e.target.checked; grava(); } }), t)))),
          el('p', { class: 'linha' }, el('button', { type: 'button', onclick: () => $('guardar-arquivo').click() }, 'Baixar projeto'), el('button', { type: 'button', class: 'perigo', onclick: () => excluirProjeto(pr) }, 'Excluir projeto'))),
        el('section', { class: 'bloco' }, el('h2', {}, 'Processos'), el('div', { class: 'rolagem' }, el('table', {}, el('thead', {}, el('tr', {}, ['Processo', 'Cenários', 'Mudou em', ''].map((t) => el('th', { scope: 'col' }, t)))), el('tbody', {}, doProjeto(pr.id).map((q) => el('tr', {}, el('th', { scope: 'row' }, q.nome), el('td', {}, q.cenarios.length), el('td', { class: 'junto' }, quando(q.atualizado)), el('td', {}, el('div', { class: 'linha fim' },
          el('button', { type: 'button', onclick: async () => { if (q !== App.P) await App.abrirProcesso(q.id); App.irPara('desenhar'); } }, 'Abrir'),
          el('button', { type: 'button', onclick: async () => { await App.assentar(); await App.salvarJa(); novoProcesso(q); } }, 'Copiar'),
          el('button', { type: 'button', onclick: () => { const n = prompt('Nome do processo:', q.nome); if (!n || !n.trim()) return; q.nome = n.trim().slice(0, 80); if (q === App.P) { $('texto').value = q.texto = q.texto.replace(/^([ \t]*processo\s*:).*$/im, (_, a) => `${a} ${q.nome}`); App.salvar(); } else App.gravarProcesso(q).catch(falhou); App.pintar(); } }, 'Renomear'),
          el('button', { type: 'button', class: 'perigo', onclick: () => excluirProcesso(q) }, 'Excluir')))))))),
          el('p', { class: 'linha' }, el('button', { type: 'button', onclick: () => novoProcesso() }, 'Novo processo'), el('span', { class: 'fraco' }, 'Copie "Como é hoje" para desenhar "Como vai ser" e compare os dois.'))),
        melhorias(pr, grava),
        el('section', { class: 'bloco' }, el('h2', {}, `Versões de "${P.nome}"`), el('p', { class: 'fraco' }, 'Guarde uma versão antes de mudar muito. Restaurar traz de volta o desenho, os dados e os cenários.'),
          P.versoes.length ? el('div', { class: 'rolagem' }, el('table', {}, el('tbody', {}, P.versoes.map((v, i) => el('tr', {}, el('th', { scope: 'row' }, v.nome), el('td', { class: 'junto' }, quando(v.quando)), el('td', {}, el('div', { class: 'linha fim' }, el('button', { type: 'button', onclick: () => restaurar(v) }, 'Restaurar'), el('button', { type: 'button', class: 'perigo', onclick: () => { if (confirm(`Excluir a versão "${v.nome}"?`)) { P.versoes.splice(i, 1); App.mudou(); } } }, 'Excluir')))))))) : '',
          el('p', {}, el('button', { type: 'button', onclick: async () => { const n = prompt('Nome da versão:', 'Antes da mudança'); if (n && n.trim()) { App.salvar(); await App.salvarJa(); guardarVersao(n.trim().slice(0, 80)); } } }, 'Guardar versão'))))));
  };
  const COPIA = ['nome', 'texto', 'xml', 'mexido', 'rascunho', 'cenarios', 'ativo', 'docs', 'grafo'];
  const MAX_VERSOES = 30;
  /** Devolve false se a pessoa não quis abrir mão da versão mais antiga. */
  function guardarVersao(nome) {
    const P = App.P, sai = P.versoes[MAX_VERSOES - 1];
    if (sai && !confirm(`Cabem ${MAX_VERSOES} versões. Para guardar "${nome}", a mais antiga, "${sai.nome}", será apagada. Continuar?`)) return false;
    P.versoes.unshift({ id: App.uid(), nome, quando: Date.now(), ...structuredClone(Object.fromEntries(COPIA.map((k) => [k, P[k]]))), nomeProcesso: P.nome, nome });
    P.versoes.splice(MAX_VERSOES);
    App.mudou();
    return true;
  }
  App.guardarVersao = guardarVersao;
  async function restaurar(v) {
    if (!confirm(`Voltar para "${v.nome}"? O estado atual fica guardado como versão.`)) return;
    App.salvar();
    await App.salvarJa();
    const c = structuredClone(v);
    if (!guardarVersao('Antes de restaurar')) return;
    await App.salvarJa();
    for (const k of COPIA) if (k !== 'nome') App.P[k] = c[k];
    App.P.nome = c.nomeProcesso;
    const p = App.P;
    await App.gravarProcesso(p).catch(falhou);
    await App.abrirProcesso(p.id);
    recado('Versão restaurada.');
  }
  function melhorias(pr, grava) {
    const nova = () => { pr.melhorias.push({ id: App.uid(), problema: '', acao: '', responsavel: '', prazo: '', situacao: 'ideia' }); grava(); App.pintar(); $('p-projeto').querySelector('[data-melhoria]:last-child textarea')?.focus(); };
    const c = (m, k, r, tag = 'textarea', extra = {}) => el('td', { class: tag === 'textarea' ? 'largo' : '' }, el(tag, { 'aria-label': r, rows: tag === 'textarea' ? 2 : null, value: m[k] || '', onchange: (e) => { m[k] = e.target.value.slice(0, 2000); grava(); }, ...extra }));
    return el('section', { class: 'bloco' }, el('h2', {}, 'Melhorias'), pr.melhorias.length ? el('div', { class: 'rolagem' }, el('table', { class: 'tabela-campos' }, el('thead', {}, el('tr', {}, ['Problema', 'O que fazer', 'Quem', 'Até quando', 'Situação', ''].map((t) => el('th', { scope: 'col' }, t)))), el('tbody', {}, pr.melhorias.map((m, i) => el('tr', { 'data-melhoria': m.id }, c(m, 'problema', `Problema ${i + 1}`), c(m, 'acao', `Ação ${i + 1}`), c(m, 'responsavel', `Responsável ${i + 1}`, 'input'), c(m, 'prazo', `Prazo ${i + 1}`, 'input', { type: 'date' }), el('td', {}, App.escolha(`Situação ${i + 1}`, SITUACAO, m.situacao, (v) => { m.situacao = v; grava(); }, true)), el('td', {}, el('button', { type: 'button', class: 'perigo', 'aria-label': `Excluir melhoria ${i + 1}`, onclick: () => { if ((m.problema || m.acao) && !confirm('Excluir esta melhoria?')) return; pr.melhorias.splice(i, 1); grava(); App.pintar(); } }, 'Excluir'))))))) : el('p', { class: 'fraco' }, 'Anote aqui os problemas que a simulação mostrar e o que será feito.'), el('p', {}, el('button', { type: 'button', onclick: nova }, 'Adicionar melhoria')));
  }

  // ---------- Cópia em arquivo ----------
  $('guardar-arquivo').addEventListener('click', async () => {
    await App.assentar();
    App.salvar();
    await App.salvarJa();
    const pr = App.projeto();
    Base.baixar(Base.nomeArquivo(pr.nome, 'projeto') + '.json', JSON.stringify({ formato: 'estudio-de-processos', versao: 1, projeto: pr, processos: doProjeto(pr.id) }), 'application/json');
  });
  App.importarProjeto = async (j) => {
    const nao = (t) => { throw Object.assign(new Error(t), { amigavel: t }); };
    if (!j || j.formato !== 'estudio-de-processos' || !j.projeto || !Array.isArray(j.processos)) nao('Este arquivo não é um projeto do estúdio.');
    if (j.versao !== 1) nao('Este projeto veio de uma versão mais nova do estúdio.');
    const t = (v, n = 80) => (typeof v === 'string' ? v.slice(0, n) : ''), data = (v) => (Number.isFinite(v) ? v : Date.now());
    // O que não couber é contado e avisado no fim: nada some calado.
    const fora = [], corta = (v, n, oque) => { const l = Array.isArray(v) ? v : []; if (l.length > n) fora.push(`${l.length - n} ${oque}`); return l.slice(0, n); };
    const xmlBom = (x) => { if (typeof x !== 'string' || !x) return null; if (x.length < 30e6 && /^\s*</.test(x) && !/<!DOCTYPE|<!ENTITY/i.test(x)) return x; fora.push('um desenho grande demais ou de tipo não aceito'); return null; };
    const textoBom = (x) => { if (typeof x === 'string' && x.length > 200000) fora.push('parte de um texto com mais de 200 mil letras'); return t(x, 200000); };
    const corpo = (q) => { const cs = corta(q.cenarios, 100, 'cenários').map((c) => ({ id: App.uid(), velho: c && c.id, nome: t(c && c.nome) || 'Cenário', dados: Extrair.sanear(c && c.dados) })); if (!cs.length) cs.push({ id: App.uid(), nome: 'Como é hoje', dados: Extrair.completar({ nos: [] }, {}) }); const a = cs.find((c) => c.velho === q.ativo) || cs[0]; for (const c of cs) delete c.velho; return { nome: t(q.nome) || 'Processo', texto: textoBom(q.texto), xml: xmlBom(q.xml), mexido: !!q.mexido, rascunho: !!q.rascunho, cenarios: cs, ativo: a.id, docs: App.sanearDocs(q.docs), grafo: Extrair.sanearGrafo(q.grafo) }; };
    const pj = j.projeto, pr = { ...App.novoProjeto(t(pj.nome) || 'Projeto'), objetivo: t(pj.objetivo, 3000), responsavel: t(pj.responsavel), etapas: Object.fromEntries(ETAPAS.map(([k]) => [k, !!(pj.etapas && pj.etapas[k] === true)])), melhorias: corta(pj.melhorias, 1000, 'melhorias').filter((m) => m && typeof m === 'object').map((m) => ({ id: App.uid(), problema: t(m.problema, 2000), acao: t(m.acao, 2000), responsavel: t(m.responsavel, 200), prazo: /^\d{4}-\d\d-\d\d$/.test(m.prazo) ? m.prazo : '', situacao: SITUACAO.some(([k]) => k === m.situacao) ? m.situacao : 'ideia' })) };
    if (App.projetos.some((p) => p.nome === pr.nome)) pr.nome = (pr.nome + ' (do arquivo)').slice(0, 80);
    const ps = corta(j.processos, 500, 'processos').filter((q) => q && typeof q === 'object').map((q) => ({ ...App.novoProcesso(pr.id, ''), ...corpo(q), criado: data(q.criado), atualizado: data(q.atualizado), versoes: corta(q.versoes, MAX_VERSOES, 'versões').filter((v) => v && typeof v === 'object').map((v) => ({ ...corpo(v), id: App.uid(), nomeProcesso: t(v.nomeProcesso) || 'Processo', quando: data(v.quando) })) }));
    if (!ps.length) ps.push(App.novoProcesso(pr.id, 'Novo processo'));
    // Primeiro guarda tudo; só depois aparece na tela. Sem espaço, não fica meio projeto.
    try { await Banco.varios([['projetos', pr], ...ps.map((q) => ['processos', q])]); } catch { nao('Este navegador está sem espaço para guardar o projeto. Nada foi aberto nem mudado.'); }
    App.projetos.push(pr);
    App.processos.push(...ps);
    App.salvarProjeto(pr);
    await App.abrirProcesso(ps[0].id);
    App.irPara('projeto');
    recado(`Projeto "${pr.nome}" aberto com ${ps.length} ${ps.length === 1 ? 'processo' : 'processos'}. Nada do que você já tinha foi trocado.`);
    if (fora.length) alert(`Nem tudo coube ao abrir este arquivo. Ficou de fora: ${[...new Set(fora)].slice(0, 10).join('; ')}. Guarde o arquivo original.`);
  };

  // ---------- Relatório ----------
  App.desenhar.relatorio = () => {
    const p = $('p-relatorio');
    if (!App.G.nos.length) return void p.replaceChildren(el('div', { class: 'vazio' }, 'Primeiro desenhe o processo.'));
    const g = App.guardado(), quadro = el('iframe', { class: 'previa', title: 'Prévia do relatório', sandbox: 'allow-same-origin allow-modals' });
    const falta = [!g && 'simule o cenário para incluir os resultados', g && !g.carga && 'rode o teste de carga para incluir o limite', !App.comparacaoValida() && App.P.cenarios.length > 1 && 'compare os cenários para incluir a comparação'].filter(Boolean);
    p.replaceChildren(el('section', { class: 'bloco' }, el('h2', {}, `Relatório: ${App.P.nome}, cenário "${App.cen().nome}"`), falta.length ? el('p', { class: 'nota' }, 'Dá para completar: ' + falta.join('; ') + '.') : '',
      el('p', { class: 'linha' }, el('button', { type: 'button', class: 'principal', onclick: () => quadro.contentWindow?.print() }, 'Imprimir ou salvar em PDF'), el('button', { type: 'button', onclick: async () => Base.baixar(Base.nomeArquivo('relatorio ' + App.P.nome) + '.html', await montar(), 'text/html;charset=utf-8') }, 'Baixar relatório'), g && el('button', { type: 'button', onclick: () => Base.baixar(Base.nomeArquivo(App.P.nome + ' ' + App.cen().nome) + '.csv', Relatorio.csv(g.r, App.G), 'text/csv;charset=utf-8') }, 'Baixar tabelas (CSV)'))), quadro);
    montar().then((h) => (quadro.srcdoc = h), () => recado('Não consegui montar o relatório.'));
  };
  async function montar() {
    const g = App.guardado(), pr = App.projeto();
    return Relatorio.montar({ nome: App.P.nome, projeto: pr.nome, objetivo: pr.objetivo, autor: pr.responsavel, data: new Date().toLocaleDateString('pt-BR'), cenario: App.cen().nome, svg: await App.svg(), grafo: App.G, dados: Extrair.limpar(App.G, App.dados()), docs: App.P.docs, revisao: App.revisao(), resultado: g && g.r, capacidade: g && g.cap, carga: g && g.carga, comparacao: App.comparacaoValida() ? App.comparacao.lista.map((x) => ({ nome: x.nome, resultado: x.r })) : undefined, melhorias: pr.melhorias.filter((m) => m.problema || m.acao).map((m) => ({ ...m, situacao: SITUACAO.find(([k]) => k === m.situacao)[1], prazo: m.prazo ? m.prazo.split('-').reverse().join('/') : '' })) });
  }
  App.montarRelatorio = montar;

  // ---------- Exemplo (fictício) ----------
  const EXEMPLO = `processo: Venda no crediário
início: Cliente escolhe o produto
Vendedor: Faz o pedido (10 min)
Vendedor: Pede os documentos (5 min)
Crediário: Analisa o cadastro (28 min)
Crediário: Falta documento?
  se Sim: volta para: Pede os documentos
Crediário: Crédito aprovado?
  se Não:
    Vendedor: Oferece pagar à vista (5 min)
    fim: Não aprovada
  se Sim:
    Vendedor: Fecha o contrato (15 min)
ao mesmo tempo:
  Estoque: Separa o produto (20 min)
  Vendedor: Agenda a entrega (5 min)
espera: 1 dia
Entrega: Entrega e monta (2 h)
fim: Cliente com o produto`;
  $('exemplo').addEventListener('click', async () => {
    await App.salvarJa();
    let pr = App.projetos.find((p) => p.nome === 'Exemplo: loja de móveis');
    if (pr) { const q = doProjeto(pr.id)[0]; if (q) { await App.abrirProcesso(q.id); return void App.irPara('desenhar'); } }
    if (!pr) { pr = App.novoProjeto('Exemplo: loja de móveis'); pr.objetivo = 'Exemplo fictício. Entregar em até 3 dias para 9 de cada 10 clientes, sem contratar no escuro.'; pr.melhorias = [{ id: App.uid(), problema: 'Cadastro volta por falta de documento', acao: 'Lista de documentos na mão do vendedor antes da análise', responsavel: 'Vendas', prazo: '', situacao: 'ideia' }]; App.projetos.push(pr); await App.salvarProjeto(pr); }
    const q = App.novoProcesso(pr.id, 'Venda no crediário');
    App.processos.push(q);
    await App.abrirProcesso(q.id);
    $('texto').value = EXEMPLO;
    await App.doTexto(true);
    const d = App.dados(), id = (n) => App.G.nos.find((x) => x.nome.startsWith(n)).id, rec = (n) => d.recursos.find((r) => r.nome === n);
    d.calendarios = [{ id: 'loja', nome: 'Loja, seg a sáb', faixas: [0, 1, 2, 3, 4].map((k) => [k * 1440 + 480, k * 1440 + 1080]).concat([[5 * 1440 + 480, 5 * 1440 + 780]]) }, { id: 'interno', nome: 'Interno, seg a sex', faixas: Extrair.COMERCIAL.faixas }];
    for (const [n, qtd, custo, cal] of [['Vendedor', 3, 14, 'loja'], ['Crediário', 1, 16, 'interno'], ['Estoque', 1, 12, 'interno'], ['Entrega', 3, 32, 'interno']]) Object.assign(rec(n), { qtd, custoHora: custo, calendario: cal });
    d.chegadas[App.G.nos.find((n) => n.tipo === 'inicio').id] = { intervalo: { tipo: 'exponencial', media: 3300 / 62 }, por: 'dia', calendario: 'loja' };
    for (const [n, sim] of [['Falta documento?', 20], ['Crédito aprovado?', 75]]) for (const f of App.G.fluxos.filter((x) => x.de === id(n))) d.fluxos[f.id] = { prob: f.nome === 'Sim' ? sim : 100 - sim };
    d.execucao = { meta: 3 * 1440 };
    App.P.docs[id('Analisa o cadastro')] = { descricao: 'Confere renda, consulta o cadastro e define o limite.', regra: 'Parcela de até 30% da renda informada.', sistema: 'Ficha de cadastro', risco: 'Aprovar com documento vencido.' };
    const outro = { id: App.uid(), nome: 'Mais um no crediário', dados: Motor.mudar(d, { recursos: { [rec('Crediário').id]: 2 } }) };
    App.P.cenarios.push(outro);
    App.mudou();
    await App.salvarJa();
    App.irPara('desenhar');
  });
})();
