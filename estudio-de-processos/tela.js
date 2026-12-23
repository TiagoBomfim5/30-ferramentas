/* Núcleo da tela: projeto aberto, editor, gravação e troca de etapas. */
(function () {
  'use strict';
  const { el, $, recado } = Base;
  const uid = () => crypto.randomUUID();
  const App = (globalThis.App = { projetos: [], processos: [], P: null, G: { nos: [], fluxos: [], mensagens: [], raias: [], avisos: [] }, sel: null, aba: 'desenhar', temMapa: false, resultados: new Map(), desenhar: {}, uid });
  App.cen = () => App.P.cenarios.find((c) => c.id === App.P.ativo) || App.P.cenarios[0];
  App.dados = () => App.cen().dados;
  App.no = (id) => App.G.nos.find((n) => n.id === id);
  App.nome = (n) => (n ? Extrair.semTempo(n.nome) || { inicio: 'Início', fim: 'Fim', fimTotal: 'Fim', xor: 'Decisão', and: 'Ao mesmo tempo', or: 'Um ou mais caminhos', espera: 'Espera', borda: 'Prazo', sub: 'Subprocesso', tarefa: 'Passo sem nome', passa: 'Evento' }[n.tipo] : '');
  App.novoProcesso = (projeto, nome) => { const c = { id: uid(), nome: 'Como é hoje', dados: Extrair.completar({ nos: [] }, {}) }; return { id: uid(), projeto, nome, texto: '', xml: null, mexido: false, cenarios: [c], ativo: c.id, docs: {}, versoes: [], grafo: null, criado: Date.now(), atualizado: Date.now() }; };
  App.novoProjeto = (nome) => ({ id: uid(), nome, objetivo: '', responsavel: '', etapas: {}, melhorias: [], criado: Date.now() });

  // ---------- Editor ----------
  const PT = {
    'Activate hand tool': 'Mover o quadro', 'Activate lasso tool': 'Selecionar vários', 'Activate create/remove space tool': 'Abrir ou fechar espaço', 'Activate global connect tool': 'Ligar com seta',
    'Create start event': 'Início', 'Create intermediate/boundary event': 'Evento no meio', 'Create end event': 'Fim', 'Create gateway': 'Decisão', 'Create task': 'Passo', 'Create expanded sub-process': 'Subprocesso',
    'Create data object reference': 'Documento', 'Create data store reference': 'Sistema ou arquivo', 'Create pool/participant': 'Quadro do processo', 'Create group': 'Grupo',
    'Append task': 'Novo passo', 'Append end event': 'Terminar aqui', 'Append gateway': 'Nova decisão', 'Append intermediate/boundary event': 'Novo evento', 'Add text annotation': 'Anotação',
    'Change element': 'Trocar o tipo', 'Connect to other element': 'Ligar a outro', Delete: 'Apagar', 'Add lane above': 'Raia acima', 'Add lane below': 'Raia abaixo', 'Divide into two lanes': 'Dividir em duas raias', 'Divide into three lanes': 'Dividir em três raias',
    'Align elements': 'Alinhar', 'Distribute elements horizontally': 'Distribuir na horizontal', 'Distribute elements vertically': 'Distribuir na vertical', 'Search in diagram': 'Procurar no mapa', 'Search diagram': 'Procurar no mapa',
    Task: 'Passo', 'User task': 'Passo em sistema', 'Manual task': 'Passo manual', 'Send task': 'Envio', 'Receive task': 'Recebimento', 'Service task': 'Passo automático', 'Script task': 'Script', 'Business rule task': 'Regra de negócio', 'Call activity': 'Outro processo', 'Sub-process (collapsed)': 'Subprocesso fechado', 'Sub-process (expanded)': 'Subprocesso aberto', 'Ad-hoc sub-process (collapsed)': 'Subprocesso livre, fechado', 'Ad-hoc sub-process (expanded)': 'Subprocesso livre, aberto',
    'Exclusive gateway': 'Decisão (um caminho)', 'Parallel gateway': 'Ao mesmo tempo', 'Inclusive gateway': 'Um ou mais caminhos', 'Complex gateway': 'Decisão complexa', 'Event-based gateway': 'O que acontecer primeiro',
    'Start event': 'Início', 'End event': 'Fim', 'Timer start event': 'Início por relógio', 'Message start event': 'Início por mensagem', 'Conditional start event': 'Início por condição', 'Signal start event': 'Início por sinal', 'Terminate end event': 'Encerra tudo', 'Message end event': 'Fim com mensagem', 'Error end event': 'Fim com erro', 'Escalation end event': 'Fim com alerta', 'Compensation end event': 'Fim com compensação', 'Signal end event': 'Fim com sinal',
    'Intermediate throw event': 'Evento de passagem', 'Timer intermediate catch event': 'Espera por tempo', 'Message intermediate catch event': 'Espera mensagem', 'Message intermediate throw event': 'Envia mensagem', 'Timer boundary event': 'Prazo que interrompe', 'Timer boundary event (non-interrupting)': 'Prazo que só avisa', 'Error boundary event': 'Erro', 'Message boundary event': 'Mensagem que interrompe', 'Message boundary event (non-interrupting)': 'Mensagem que só avisa',
    'Boundary event': 'Evento preso ao passo', 'Error start event': 'Início por erro', 'Escalation start event': 'Início por alerta', 'Compensation start event': 'Início por compensação', 'Escalation boundary event': 'Alerta que interrompe', 'Escalation boundary event (non-interrupting)': 'Alerta que só avisa', 'Conditional boundary event': 'Condição que interrompe', 'Conditional boundary event (non-interrupting)': 'Condição que só avisa', 'Signal boundary event': 'Sinal que interrompe', 'Signal boundary event (non-interrupting)': 'Sinal que só avisa', 'Compensation boundary event': 'Compensação', 'Cancel boundary event': 'Cancelamento', 'Cancel end event': 'Fim com cancelamento',
    'Conditional intermediate catch event': 'Espera uma condição', 'Signal intermediate catch event': 'Espera um sinal', 'Signal intermediate throw event': 'Envia um sinal', 'Escalation intermediate throw event': 'Envia um alerta', 'Compensation intermediate throw event': 'Pede compensação', 'Link intermediate catch event': 'Continua aqui', 'Link intermediate throw event': 'Continua em outro ponto',
    'Timer start event (non-interrupting)': 'Início por relógio, sem interromper', 'Message start event (non-interrupting)': 'Início por mensagem, sem interromper', 'Conditional start event (non-interrupting)': 'Início por condição, sem interromper', 'Signal start event (non-interrupting)': 'Início por sinal, sem interromper', 'Escalation start event (non-interrupting)': 'Início por alerta, sem interromper',
    'Sequence flow': 'Seta comum', 'Default flow': 'Caminho padrão', 'Conditional flow': 'Seta com condição', 'Data object reference': 'Documento', 'Data store reference': 'Sistema ou arquivo', 'Sub-process': 'Subprocesso', 'Ad-hoc sub-process': 'Subprocesso livre', 'Event sub-process': 'Subprocesso por evento', Transaction: 'Transação', Collection: 'Vários documentos', 'Toggle non-interrupting': 'Interrompe ou só avisa',
    'Append receive task': 'Novo recebimento', 'Append message intermediate catch event': 'Esperar mensagem', 'Append timer intermediate catch event': 'Esperar um tempo', 'Append conditional intermediate catch event': 'Esperar uma condição', 'Append signal intermediate catch event': 'Esperar um sinal', 'Append compensation activity': 'Passo de compensação', 'Connect using association': 'Ligar com linha pontilhada', 'Connect using data input association': 'Ligar documento', Close: 'Fechar', 'No Entries': 'Nada encontrado', 'No matching entries found.': 'Nada encontrado',
    'Parallel multi-instance': 'Repete ao mesmo tempo', 'Sequential multi-instance': 'Repete em sequência', Loop: 'Repete', 'Participant multiplicity': 'Vários participantes', 'Expanded pool/participant': 'Quadro aberto', 'Empty pool/participant': 'Quadro fechado', 'Empty pool/participant (removes content)': 'Quadro fechado (apaga o que está dentro)',
  };
  const traduz = (t, v = {}) => (PT[t] || PT[t.trim()] || t).replace(/\{([^}]+)\}/g, (_, k) => v[k] ?? `{${k}}`);
  const { Modeler, Simulacao } = EditorBpmn;
  const editor = (App.editor = new Modeler({ container: $('quadro'), textRenderer: { defaultStyle: { fontSize: 14 }, externalStyle: { fontSize: 13 } }, additionalModules: [Simulacao, { translate: ['value', traduz], neutralElementColors: ['value', {}] }] }));
  const pega = (App.pega = (n) => editor.get(n));
  let montando = false, fila = Promise.resolve();
  /** Enquadra o mapa. Com as ferramentas abertas, deixa livre o canto que elas ocupam. */
  App.ajustar = (inteiro) => {
    if (!App.temMapa || !$('quadro').offsetWidth) return;
    const c = pega('canvas');
    c.resized();
    const v = c.viewbox(), i = v.inner, m = 24;
    if (!i.width || !v.outer.width) return;
    const lado = $('mapa').classList.contains('com-paleta') ? (document.querySelector('.djs-palette')?.offsetWidth || 0) + 12 : 0, larg = v.outer.width - lado;
    const cabe = Math.min((larg - 2 * m) / i.width, (v.outer.height - 2 * m) / i.height, 1.4), e = v.outer.width < 600 && inteiro !== true ? Math.max(cabe, 0.55) : Math.max(cabe, 0.05), w = larg / e, h = v.outer.height / e;
    c.viewbox({ x: (w > i.width ? i.x - (w - i.width) / 2 : i.x - m / e) - lado / e, y: h > i.height ? i.y - (h - i.height) / 2 : i.y - m / e, width: v.outer.width / e, height: h });
  };
  const voltas = () => { const c = pega('commandStack'); $('desfazer').disabled = !App.temMapa || !c.canUndo(); $('refazer').disabled = !App.temMapa || !c.canRedo(); };
  const botoes = () => { voltas(); for (const b of ['animar', 'afastar', 'aproximar', 'ajustar', 'cheia', 'baixar']) $(b).disabled = !App.temMapa; $('vazio').hidden = App.temMapa; };
  const amigavel = (t) => Object.assign(new Error(t), { amigavel: t });
  // Confere o arquivo depois de lido e antes de desenhar. Cor com url() faria o mapa, ou a imagem baixada, buscar endereço de fora.
  const COR = /^(#[\da-f]{3,8}|[a-z]{3,30}|(rgb|hsl)a?\([\d\s.,%/]{1,60}\))$/i, MAX_NOME = 3000;
  editor.on('import.parse.complete', ({ definitions: d, elementsById }) => {
    for (const [id, e] of Object.entries(elementsById || {})) {
      if (Extrair.reservado(id)) throw amigavel('Este arquivo usa um número de identificação que não é aceito aqui.');
      if ([e.name, e.text].some((s) => typeof s === 'string' && s.length > MAX_NOME)) throw amigavel(`Este arquivo tem um nome com mais de ${MAX_NOME} letras. Encurte e abra de novo.`);
    }
    for (const g of (d && d.diagrams) || []) for (const x of (g.plane && g.plane.planeElement) || []) for (const e of [x, x.label]) if (e) {
      for (const k of ['bioc:stroke', 'bioc:fill', 'color:border-color', 'color:background-color', 'color:color']) { const v = e.get(k); if (v != null && !COR.test(v)) e.set(k, undefined); }
    }
  });
  function importar(xml) {
    fila = fila.catch(() => {}).then(async () => {
      montando = true;
      try {
        App.pararAnimacao();
        App.sel = null;
        if (xml) await editor.importXML(xml); else editor.clear();
        App.temMapa = !!xml;
        App.G = xml ? Extrair.grafo(editor.getDefinitions()) : { nos: [], fluxos: [], mensagens: [], raias: [], avisos: [] };
        App.ajustar();
      } finally { montando = false; botoes(); }
    });
    return fila;
  }
  App.importar = importar;
  const espalha = () => { for (const c of App.P.cenarios) c.dados = Extrair.completar(App.G, c.dados); };

  // ---------- Gravação ----------
  // sujos: processos com mudança ainda não gravada. As gravações andam em fila, uma de cada vez.
  let relogio, gravando = 0, mexeuAlgo = false, corrente = Promise.resolve(), correnteP = Promise.resolve();
  const sujos = new Set(), NAO_DEU = 'Não consegui salvar: baixe o projeto';
  const diz = (t) => ($('salvo').textContent = t);
  App.salvar = () => { mexeuAlgo = true; sujos.add(App.P); diz('Salvando...'); clearTimeout(relogio); relogio = setTimeout(App.salvarJa, 500); };
  App.salvarJa = () => {
    clearTimeout(relogio);
    if (!sujos.size) return corrente;
    const lista = [...sujos], P = App.P, G = App.G, foto = sujos.has(P) && App.temMapa && !montando ? editor.saveXML({ format: false }) : null;
    foto?.catch(() => {});
    sujos.clear();
    gravando++;
    corrente = corrente.then(async () => {
      let falhou = false;
      for (const p of lista) if (App.processos.includes(p)) try { // excluído enquanto esperava: não volta
        if (p === P && foto) { p.xml = (await foto).xml; p.grafo = G; }
        p.atualizado = Date.now();
        await App.gravarProcesso(p);
      } catch { falhou = true; sujos.add(p); } // continua devendo: tenta na próxima e avisa ao fechar
      diz(falhou ? NAO_DEU : Banco.preso ? 'Não ficou guardado: baixe o projeto' : 'Salvo');
    }).finally(() => gravando--);
    return corrente;
  };
  /** Grava um processo. Se outra aba gravou o mesmo depois que esta abriu, os dois ficam: o daqui vira uma cópia. */
  App.gravarProcesso = async (p) => {
    const outro = await Banco.por('processos', p);
    if (!outro) return;
    const i = App.processos.indexOf(p), ids = new Map(p.cenarios.map((c) => [c.id, uid()]));
    p.id = uid();
    p.rev = 0;
    p.criado = Date.now();
    p.nome = p.nome.slice(0, 66) + ' (desta aba)';
    for (const c of p.cenarios) c.id = ids.get(c.id);
    p.ativo = ids.get(p.ativo) || p.cenarios[0].id;
    if (i >= 0) App.processos.splice(i, 0, outro);
    await Banco.por('processos', p);
    if (p === App.P) { Base.guardar('estudio-ultimo', p.id); App.pintar(); }
    alert(`Este processo também foi mudado em outra aba. Para nada se perder, o que está aqui ficou guardado como "${p.nome}", e o da outra aba continua em Projeto.`);
  };
  /** Algo mudou: grava e redesenha a etapa aberta. */
  App.mudou = (redesenha = true) => { App.salvar(); if (redesenha) App.redesenhar(App.pintar); };
  // Quem sai de um campo já está indo para outro, ou apertando um botão. Redesenhar nessa hora troca o alvo embaixo do dedo:
  // o clique se perde e o teclado volta para o começo da página. Por isso a tela espera o clique acabar e devolve o foco.
  const espera = new Set();
  let apertado = false;
  const nomeDe = (e) => e.getAttribute('aria-label') || (e.labels && e.labels[0] ? [...e.labels[0].childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join('') : '') || e.textContent;
  const iguais = (e) => [...$('area').querySelectorAll(e.tagName)].filter((x) => x.offsetParent && nomeDe(x) === nomeDe(e));
  function redesenhaJa() {
    if (apertado || !espera.size) return;
    const l = [...espera], a = document.activeElement, tem = a && a !== document.body && $('area').contains(a) && !a.closest('#quadro, #lado-texto'), nome = tem && nomeDe(a), vez = tem ? iguais(a).indexOf(a) : -1, marca = tem && a.type === 'text' ? [a.selectionStart, a.selectionEnd] : null;
    espera.clear();
    for (const f of l) f();
    if (!tem || a.isConnected) return;
    const n = [...$('area').querySelectorAll(a.tagName)].filter((x) => x.offsetParent && nomeDe(x) === nome)[Math.max(0, vez)];
    if (!n) return;
    n.focus({ preventScroll: true });
    if (marca && n.type === 'text') n.setSelectionRange(...marca);
  }
  addEventListener('pointerdown', () => { apertado = true; }, true);
  for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, (e) => { if (t === 'blur' && e.target !== window) return; setTimeout(() => { apertado = false; redesenhaJa(); }, 30); }, true);
  /** Dentro de um campo que acabou de mudar, deixa o redesenho para depois. Fora disso, redesenha na hora. */
  App.redesenhar = (f) => { if (!App.emCampo) return f(); espera.add(f); setTimeout(redesenhaJa, 0); };
  /** Roda a função de um campo avisando que o foco está saindo dele. */
  App.noCampo = (f, ...a) => { App.emCampo = true; try { return f(...a); } finally { App.emCampo = false; } };
  App.projeto = () => App.projetos.find((p) => p.id === App.P.projeto);
  // Projeto mudado em duas abas: vale o campo que mudou aqui; o resto vem de lá.
  let projetoDevendo = false;
  const vistos = new Map(), foto = (p) => JSON.parse(JSON.stringify(p));
  function juntarProjeto(p, la, antes) {
    const J = JSON.stringify, por = (l) => new Map((l || []).map((m) => [m.id, m])), A = por(antes.melhorias), M = por(p.melhorias), L = por(la.melhorias), mudei = (m) => J(m) !== J(A.get(m.id));
    for (const k of ['nome', 'objetivo', 'responsavel']) if (p[k] === antes[k]) p[k] = la[k];
    for (const k of Object.keys(la.etapas || {})) if (!!p.etapas[k] === !!(antes.etapas || {})[k]) p.etapas[k] = la.etapas[k];
    p.melhorias = [...la.melhorias.filter((m) => M.has(m.id) || !A.has(m.id)).map((m) => (M.has(m.id) && mudei(M.get(m.id)) ? M.get(m.id) : m)), ...p.melhorias.filter((m) => !L.has(m.id) && mudei(m))];
    p.rev = la.rev;
  }
  App.salvarProjeto = (p = App.projeto()) => (correnteP = correnteP.then(async () => {
    try {
      let agora = foto(p), la = await Banco.por('projetos', p);
      if (la) {
        juntarProjeto(p, la, vistos.get(p.id) || {});
        agora = foto(p);
        if (await Banco.por('projetos', p)) throw new Error('outra aba gravou ao mesmo tempo');
        if (App.aba === 'projeto') App.pintar();
      }
      vistos.set(p.id, agora);
      projetoDevendo = false;
    } catch { projetoDevendo = true; diz(NAO_DEU); }
  }));

  App.abrirProcesso = async (id) => {
    await App.assentar();
    await App.salvarJa();
    App.pararTrabalho?.();
    const p = App.processos.find((x) => x.id === id);
    if (!p) return;
    App.P = p;
    $('texto').value = p.texto || '';
    let abriu = true;
    Base.guardar('estudio-abrindo', { id, quando: Date.now() }); // se a página travar aqui, o próximo começo não insiste neste
    try { await importar(p.xml); espalha(); } catch { abriu = false; await importar(null); recado('O desenho deste processo não abriu. Os dados continuam guardados.'); } // sem limpar, a próxima gravação poria aqui o desenho anterior
    Base.guardar('estudio-ultimo', id);
    const g = lerTexto($('texto').value);
    mostrarErros(g);
    // Texto digitado e ainda não desenhado quando a página fechou.
    if (abriu && p.rascunho && !p.mexido && g.nos.length && !g.erros.length) await App.doTexto(); else App.pintar();
    Base.esquecer('estudio-abrindo');
  };

  // ---------- Texto que desenha ----------
  const MAX_LINHAS = 3000, MAX_LETRAS = 200000, MAX_LINHA = 1000;
  /** Lê o texto sem deixar a página presa: texto enorme fica guardado, mas não vira desenho. */
  function lerTexto(t) {
    const nao = (n, texto) => ({ nos: [], erros: [{ n, texto }] });
    if (t.length > MAX_LETRAS) return nao(1, 'O texto é grande demais para desenhar. Divida em processos menores.');
    const l = t.split('\n'), i = l.findIndex((x) => x.length > MAX_LINHA);
    if (l.length > MAX_LINHAS) return nao(MAX_LINHAS + 1, `O texto passa de ${MAX_LINHAS} linhas. Divida em processos menores.`);
    if (i >= 0) return nao(i + 1, 'Esta linha é comprida demais. Use até 60 letras por passo.');
    try { return Mapa.ler(t); } catch { return nao(1, 'O texto tem níveis demais, um dentro do outro. Divida em processos menores.'); }
  }
  function mostrarErros(g) {
    const ruins = new Set(g.erros.map((e) => e.n)), n = $('texto').value.split('\n').length;
    const partes = [''];
    for (let i = 1; i <= n; i++) if (ruins.has(i)) partes.push(el('b', {}, i), '\n'); else if (typeof partes[partes.length - 1] === 'string') partes[partes.length - 1] += i + '\n'; else partes.push(i + '\n');
    $('numeros').replaceChildren(...partes);
    $('texto').setAttribute('aria-invalid', String(ruins.size > 0));
    $('erros').replaceChildren(...g.erros.slice(0, 6).map((e) => el('button', { type: 'button', class: 'nota erro', onclick: () => irPara(e.n) }, el('span', {}, el('strong', {}, `Linha ${e.n}: `), e.texto))));
    $('numeros').scrollTop = $('texto').scrollTop;
  }
  function irPara(n) { const t = $('texto'), l = t.value.split('\n'), i = l.slice(0, n - 1).join('\n').length + (n > 1 ? 1 : 0); t.focus(); t.setSelectionRange(i, i + l[n - 1].length); }
  // O que saiu do texto fica guardado enquanto a página está aberta: recortar e colar uma linha, ou desfazer, não perde os dados do passo.
  const sobras = new Map();
  let vezSobra = 0;
  const assina = (n) => n.tipo + '|' + Extrair.semTempo(n.nome).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const semPar = (a, b) => { const c = {}; for (const n of b) c[assina(n)] = (c[assina(n)] || 0) + 1; return a.filter((n) => !(c[assina(n)]-- > 0)); };
  /** Um só passo mudou de nome no mesmo lugar: é o mesmo passo. Devolve pares [velho, novo]. */
  function renomeados(antigo, novo, guardados) {
    const saiu = semPar(antigo.nos, novo.nos), entrou = semPar(novo.nos, antigo.nos), lista = (g, t) => g.nos.filter((n) => n.tipo === t);
    return [...new Set(saiu.map((n) => n.tipo))].flatMap((t) => {
      const a = saiu.filter((n) => n.tipo === t), b = entrou.filter((n) => n.tipo === t), x = lista(antigo, t), y = lista(novo, t);
      return a.length === 1 && b.length === 1 && x.length === y.length && x.indexOf(a[0]) === y.indexOf(b[0]) && !guardados.some((n) => assina(n) === assina(b[0])) ? [[a[0], b[0]]] : [];
    });
  }
  const noNome = (n) => JSON.stringify(Extrair.completar({ nos: [{ ...n, raia: '' }], fluxos: [] }, {}).elementos[n.id]?.tempo);
  function levarDados(P, antigo, novo, cens, docs) {
    const S = sobras.get(P.id) || { nos: [], fluxos: [], cen: {}, docs: {} }, pares = renomeados(antigo, novo, S.nos), troca = new Map(pares.map(([a, b]) => [a.id, b]));
    const base = { ...antigo, nos: [...antigo.nos.map((n) => (troca.has(n.id) ? { ...n, nome: troca.get(n.id).nome } : n)), ...S.nos], fluxos: [...antigo.fluxos, ...S.fluxos] };
    const juntos = P.cenarios.map((c, i) => {
      const d = JSON.parse(JSON.stringify(cens[i])), s = S.cen[c.id] || {};
      for (const [a, b] of pares) { const e = d.elementos[a.id], v = noNome(a), n = noNome(b); if (e && e.tempo && (JSON.stringify(e.tempo) === v || (n && n !== v))) delete e.tempo; }
      for (const k of ['elementos', 'fluxos', 'chegadas']) d[k] = { ...d[k], ...s[k] };
      return d;
    }), todosDocs = { ...docs, ...S.docs };
    const r = juntos.map((d) => Extrair.remapear(base, novo, d, todosDocs));
    // Guarda de novo o que ficou sem lugar, com número próprio para não bater com o do desenho.
    const fora = semPar(base.nos, novo.nos).slice(-300), id = new Map(fora.map((n) => [n.id, 'sobra' + ++vezSobra])), fl = base.fluxos.filter((f) => id.has(f.de)), idF = new Map(fl.map((f) => [f.id, 'sobra' + ++vezSobra])), pega1 = (o, m) => Object.fromEntries(Object.entries(o || {}).filter(([k]) => m.has(k)).map(([k, v]) => [m.get(k), v]));
    sobras.set(P.id, { nos: fora.map((n) => ({ ...n, id: id.get(n.id) })), fluxos: fl.map((f) => ({ ...f, id: idF.get(f.id), de: id.get(f.de), para: id.get(f.para) || f.para })), docs: pega1(todosDocs, id), cen: Object.fromEntries(P.cenarios.map((c, i) => [c.id, { elementos: pega1(juntos[i].elementos, id), fluxos: pega1(juntos[i].fluxos, idF), chegadas: pega1(juntos[i].chegadas, id) }])) });
    P.cenarios.forEach((c, i) => { c.dados = Extrair.completar(novo, r[i].dados); });
    if (r[0]) P.docs = r[0].docs;
  }
  /** Redesenha pelo texto e leva tempos, equipes e chances para os passos de mesmo nome. */
  App.doTexto = async (forcar) => {
    const P = App.P, texto = $('texto').value, g = lerTexto(texto);
    mostrarErros(g);
    if (!g.nos.length || g.erros.length) return false;
    if (P.mexido && !forcar && !confirm('Você mudou o desenho com o mouse, e o texto não sabe dessas mudanças. Redesenhar pelo texto tira do mapa os passos, nomes e ligações feitos com o mouse. O mapa atual fica guardado em Projeto, Versões. Redesenhar?')) return false;
    if (P.mexido && !forcar) { await App.salvarJa(); if (App.guardarVersao?.('Antes de redesenhar pelo texto') === false) return false; }
    else if (P.xml && !App.temMapa && App.guardarVersao?.('Desenho que não abriu') === false) return false;
    const antigo = App.G, cens = P.cenarios.map((c) => c.dados), docs = P.docs;
    try { await importar(Mapa.xml(Mapa.desenhar(g))); } catch { recado('Não consegui desenhar este processo. Confira o texto.'); return false; }
    if (App.P !== P) return false;
    levarDados(P, antigo, App.G, cens, docs);
    P.texto = texto;
    P.rascunho = false;
    P.mexido = false;
    if (/^[ \t]*processo\s*:/im.test(texto)) P.nome = g.nome;
    App.mudou();
    return true;
  };
  let digitando = 0;
  $('texto').addEventListener('input', () => {
    clearTimeout(digitando);
    mostrarErros({ erros: [] });
    // O texto é guardado mesmo com erro ou antes de virar desenho.
    App.P.texto = $('texto').value;
    App.P.rascunho = true;
    App.salvar();
    digitando = setTimeout(() => { digitando = 0; App.doTexto(); }, 800);
  });
  $('texto').addEventListener('scroll', () => ($('numeros').scrollTop = $('texto').scrollTop));
  $('texto').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing) return;
    const t = e.target, linha = t.value.slice(0, t.selectionStart).split('\n').pop(), recuo = /^ */.exec(linha)[0] + (/^\s*(se\s.*|sen[aã]o|ao mesmo tempo):\s*$|\?\s*$/i.test(linha) ? '  ' : '');
    if (!recuo) return;
    e.preventDefault();
    if (!document.execCommand('insertText', false, '\n' + recuo)) { t.setRangeText('\n' + recuo, t.selectionStart, t.selectionEnd, 'end'); t.dispatchEvent(new Event('input')); }
  });
  $('ajuda-texto').addEventListener('click', (e) => { const r = $('regras'); r.hidden = !r.hidden; e.currentTarget.setAttribute('aria-expanded', String(!r.hidden)); });
  $('copiar').addEventListener('click', () => { const r = $('relato').value.trim(); if (!r) { $('relato').focus(); return recado('Conte primeiro como o processo funciona, mesmo que bagunçado.'); } Base.copiar(Mapa.PEDIDO + r, 'Pedido copiado. Cole na sua IA e traga a resposta para o quadro de texto.'); });

  // ---------- Mudança feita no desenho ----------
  let mexeu = 0;
  const leDesenho = () => { mexeu = 0; App.temMapa = true; App.G = Extrair.grafo(editor.getDefinitions()); espalha(); App.mudou(); };
  /** Termina o que está no meio, texto ou desenho, antes de trocar de processo ou gerar arquivo. */
  App.assentar = async () => {
    if (mexeu) { clearTimeout(mexeu); leDesenho(); }
    if (digitando) { clearTimeout(digitando); digitando = 0; await App.doTexto(); }
  };
  editor.on('commandStack.changed', () => {
    if (montando || !App.P) return;
    App.P.mexido = true;
    clearTimeout(mexeu);
    mexeu = setTimeout(leDesenho, 250);
  });
  editor.on('selection.changed', ({ newSelection: s }) => {
    let e = s.length === 1 ? s[0] : null;
    if (e && e.type === 'label') e = e.labelTarget || pega('elementRegistry').get(e.id.replace(/_label$/, ''));
    const f = e && App.G.fluxos.find((x) => x.id === e.id);
    App.sel = e ? (f ? f.de : e.id) : null;
    if (App.aba === 'dados') App.desenhar.painel?.();
  });
  App.escolher = (id) => { const e = pega('elementRegistry').get(id); if (!e) return; pega('selection').select(e); pega('canvas').scrollToElement(e, 60); App.sel = id; };

  // ---------- Animação ----------
  let andando = false, pulso;
  App.pararAnimacao = () => {
    if (!andando) return;
    andando = false;
    clearInterval(pulso);
    pega('toggleMode').toggleMode(false);
    $('animar').textContent = 'Animar';
    $('animar').setAttribute('aria-pressed', 'false');
    $('ritmo-caixa').hidden = true;
  };
  function largar() { const s = pega('simulator'); for (const x of s.findSubscriptions({})) if (x.element?.type === 'bpmn:StartEvent') s.trigger({ event: x.event, scope: x.scope }); pega('pauseSimulation').unpause(); }
  function animar() {
    App.limparCalor?.();
    andando = true;
    pega('toggleMode').toggleMode(true);
    $('animar').textContent = 'Parar animação';
    $('animar').setAttribute('aria-pressed', 'true');
    $('ritmo-caixa').hidden = false;
    pega('animation').setAnimationSpeed(Number($('ritmo').value));
    let parado = 0;
    largar();
    pulso = setInterval(() => {
      const s = pega('simulator'), vivos = s.findScopes({}).filter((x) => !x.destroyed && !/Participant|Process$/.test(x.element?.type || ''));
      for (const x of s.findSubscriptions({})) if (/IntermediateCatchEvent|ReceiveTask/.test(x.element?.type || '')) s.trigger({ event: x.event, scope: x.scope });
      parado = vivos.length ? 0 : parado + 1;
      if (parado > 2) { parado = 0; largar(); }
    }, 700);
  }
  const saidas = (e) => (e.outgoing || []).filter((o) => o.type === 'bpmn:SequenceFlow');
  pega('simulator').on('trace', (e) => {
    if (!andando || e.action !== 'exit' || e.element?.type !== 'bpmn:ExclusiveGateway' || saidas(e.element).length < 2) return;
    // Sorteia o próximo caminho com as chances informadas; sem elas, alterna.
    setTimeout(() => {
      if (!andando) return;
      const cfg = pega('exclusiveGatewaySettings'), s = saidas(e.element), fl = App.dados().fluxos || {}, p = s.map((o) => fl[o.id]?.prob), sim = pega('simulator');
      let alvo = null;
      if (p.every((v) => v >= 0)) { let r = Math.random() * p.reduce((a, b) => a + b, 0); alvo = s.find((_, i) => (r -= p[i]) < 0) || s[0]; }
      for (let i = 0; i < s.length; i++) { cfg.setSequenceFlow(e.element); if (!alvo || sim.getConfig(e.element).activeOutgoing === alvo) break; }
    });
  });
  $('animar').addEventListener('click', () => (andando ? App.pararAnimacao() : animar()));
  $('ritmo').addEventListener('input', () => andando && pega('animation').setAnimationSpeed(Number($('ritmo').value)));

  // ---------- Barra do mapa ----------
  $('desenhar').addEventListener('click', async () => {
    App.pararAnimacao();
    if (!App.temMapa) { $('texto').value = `processo: ${App.P.nome}\nEquipe: Primeiro passo`; await App.doTexto(true); }
    $('desenhar').setAttribute('aria-pressed', String($('mapa').classList.toggle('com-paleta')));
    for (const b of document.querySelectorAll('.djs-palette .entry')) b.title = b.getAttribute('aria-label') || '';
    App.ajustar();
  });
  const pilha = pega('commandStack');
  editor.on('commandStack.changed', voltas);
  $('desfazer').addEventListener('click', () => { App.pararAnimacao(); if (pilha.canUndo()) pilha.undo(); });
  $('refazer').addEventListener('click', () => { App.pararAnimacao(); if (pilha.canRedo()) pilha.redo(); });
  $('ajustar').addEventListener('click', () => App.ajustar(true));
  for (const [b, k] of [['aproximar', 1.35], ['afastar', 1 / 1.35]]) $(b).addEventListener('click', () => { const c = pega('canvas'); c.zoom(Math.min(4, Math.max(0.1, c.zoom() * k)), 'auto'); });
  $('cheia').addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : $('mapa').requestFullscreen?.()?.catch(() => recado('Este navegador não abre em tela cheia.')) ?? recado('Este navegador não abre em tela cheia.')));
  document.addEventListener('fullscreenchange', () => { $('cheia').textContent = document.fullscreenElement ? 'Sair da tela cheia' : 'Tela cheia'; setTimeout(App.ajustar, 120); });
  const NSD = 'http://estudio-de-processos/1';
  App.svg = async () => {
    App.pararAnimacao();
    await fila;
    // Com o mapa escondido, como na etapa Relatório, o navegador mede tudo como zero e o desenho sai em branco.
    const m = $('mapa'), escondido = !m.offsetWidth;
    if (escondido) m.classList.add('medindo');
    try { return (await editor.saveSVG()).svg; } finally { if (escondido) m.classList.remove('medindo'); }
  };
  App.xmlComDados = async () => {
    await fila;
    const m = pega('moddle'), proc = (editor.getDefinitions().rootElements || []).find((r) => r.$type === 'bpmn:Process'), antes = proc.extensionElements;
    const caixa = m.createAny('estudio:dados', NSD, { $body: JSON.stringify({ dados: Extrair.limpar(App.G, App.dados()), docs: App.P.docs }) });
    proc.extensionElements = m.create('bpmn:ExtensionElements', { values: [...((antes && antes.values) || []), caixa] });
    try { return (await editor.saveXML({ format: true })).xml; } finally { proc.extensionElements = antes; }
  };
  $('baixar').addEventListener('change', async (e) => {
    const t = e.target.value, nome = Base.nomeArquivo(App.P.nome, 'processo');
    e.target.value = '';
    try {
      await App.assentar();
      if (t === 'svg') Base.baixar(nome + '.svg', await App.svg(), 'image/svg+xml');
      if (t === 'bpmn') { App.pararAnimacao(); Base.baixar(nome + '.bpmn', await App.xmlComDados(), 'application/xml'); }
      if (t !== 'png') return;
      const url = URL.createObjectURL(new Blob([await App.svg()], { type: 'image/svg+xml' }));
      try {
        const img = new Image();
        await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
        const k = Math.min(2, 8000 / img.width, 8000 / img.height), c = el('canvas', { width: Math.round(img.width * k + 48), height: Math.round(img.height * k + 48) }), x = c.getContext('2d');
        x.fillStyle = '#fff';
        x.fillRect(0, 0, c.width, c.height);
        x.drawImage(img, 24, 24, img.width * k, img.height * k);
        Base.baixar(nome + '.png', await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error())), 'image/png')));
      } finally { URL.revokeObjectURL(url); }
    } catch { recado('Não deu para gerar o arquivo. Tente de novo.'); }
  });

  // ---------- Abrir arquivo ----------
  $('abrir').addEventListener('click', () => $('arquivo').click());
  $('arquivo').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    const limite = /\.json$/i.test(f.name) ? 200 : 30; // a cópia do projeto leva as versões guardadas e passa fácil de 30 MB
    if (f.size > limite * 1e6) return recado(`Arquivo grande demais (limite de ${limite} MB).`);
    const t = (await f.text()).replace(/^\ufeff/, ''), nome = f.name.replace(/\.[^.]+$/, '').slice(0, 80);
    if (!t.trim()) return recado('Este arquivo está vazio.');
    try {
      await App.assentar();
      await App.salvarJa();
      if (/^\s*\{/.test(t)) return await App.importarProjeto(JSON.parse(t));
      const p = App.novoProcesso(App.P.projeto, nome);
      if (/^\s*</.test(t)) {
        if (/<!DOCTYPE|<!ENTITY/i.test(t)) return recado('Este arquivo tem um tipo de conteúdo que não é aceito aqui.');
        const volta = App.P;
        App.P = p;
        try { await importar(t); } catch (x) { App.P = volta; await importar(volta.xml); throw x; }
        const proc = (editor.getDefinitions().rootElements || []).filter((r) => r.$type === 'bpmn:Process');
        for (const r of proc) {
          const v = r.extensionElements && r.extensionElements.values, c = v && v.find((x) => x.$type === 'estudio:dados');
          if (!c) continue;
          r.extensionElements.values = v.filter((x) => x !== c);
          if (!r.extensionElements.values.length) delete r.extensionElements;
          try { const j = JSON.parse(c.$body); p.cenarios[0].dados = Extrair.sanear(j.dados); p.docs = App.sanearDocs(j.docs); } catch { /* sem dados aproveitáveis */ }
        }
        p.mexido = true;
        espalha();
      } else { if (t.length > MAX_LETRAS) return recado('Texto grande demais (limite de 200 mil letras).'); App.P = p; p.texto = t; $('texto').value = t; App.processos.push(p); await importar(null); await App.doTexto(true); App.irPara('desenhar'); return; }
      App.processos.push(p);
      $('texto').value = '';
      mostrarErros({ erros: [] });
      App.mudou();
      App.irPara('desenhar');
      recado('Mapa aberto como um processo novo deste projeto.');
    } catch (x) { recado(x.amigavel || 'Não consegui ler este arquivo.'); }
  });
  App.sanearDocs = (d) => { const r = {}; if (d && typeof d === 'object') for (const k of Object.keys(d).slice(0, 5000)) if (!Extrair.reservado(k) && d[k] && typeof d[k] === 'object') r[k] = Object.fromEntries(['descricao', 'sistema', 'entradas', 'saidas', 'regra', 'risco'].filter((c) => typeof d[k][c] === 'string').map((c) => [c, d[k][c].slice(0, 5000)])); return r; };

  // ---------- Etapas ----------
  const abas = [...document.querySelectorAll('#abas [role=tab]')];
  App.irPara = (a) => {
    App.aba = a;
    document.body.dataset.aba = a;
    for (const b of abas) { b.setAttribute('aria-selected', String(b.dataset.aba === a)); b.tabIndex = b.dataset.aba === a ? 0 : -1; }
    if (a !== 'desenhar') { $('mapa').classList.remove('com-paleta'); $('desenhar').setAttribute('aria-pressed', 'false'); }
    App.pintar();
    requestAnimationFrame(App.ajustar);
  };
  for (const b of abas) b.addEventListener('click', () => App.irPara(b.dataset.aba));
  $('abas').addEventListener('keydown', (e) => { const p = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!p) return; const n = abas[(abas.indexOf(document.activeElement) + p + abas.length) % abas.length]; n.focus(); App.irPara(n.dataset.aba); });
  App.pintar = () => {
    espera.delete(App.pintar);
    if (!App.P) return;
    const pr = App.projeto();
    $('onde').textContent = $('onde').title = (pr ? pr.nome + ' / ' : '') + App.P.nome;
    $('cenario').replaceChildren(...App.P.cenarios.map((c) => el('option', { value: c.id }, c.nome)));
    $('cenario').value = App.cen().id;
    $('cenario-caixa').hidden = $('cenario-novo').hidden = !['dados', 'simular', 'carga', 'relatorio'].includes(App.aba);
    App.limparCalor?.();
    ({ projeto: 'projeto', desenhar: 'revisao', dados: 'dados', simular: 'simular', carga: 'carga', comparar: 'comparar', relatorio: 'relatorio' }[App.aba] && App.desenhar[{ desenhar: 'revisao' }[App.aba] || App.aba])?.();
    if (App.aba === 'desenhar') $('legenda-mapa').textContent = matchMedia('(pointer: coarse)').matches ? 'Arraste para mover e use + e - para aproximar. Toque duas vezes em uma caixa para mudar o nome.' : 'Arraste para mover, Ctrl + roda do mouse para aproximar, dois cliques em uma caixa para mudar o nome.';
  };
  $('cenario').addEventListener('change', (e) => { App.P.ativo = e.target.value; App.mudou(); });
  $('cenario-novo').addEventListener('click', () => {
    const nome = prompt('Nome do novo cenário. Ele começa igual ao atual:', 'Com mais uma pessoa');
    if (!nome || !nome.trim()) return;
    const c = { id: uid(), nome: nome.trim().slice(0, 60), dados: JSON.parse(JSON.stringify(App.dados())) };
    App.P.cenarios.push(c);
    App.P.ativo = c.id;
    App.irPara('dados');
    App.mudou();
    recado('Cenário criado. Mude a equipe, os tempos ou a chegada e simule de novo.');
  });

  // ---------- Trabalho pesado fora da tela ----------
  let worker = null, urlW;
  App.pararTrabalho = () => { if (worker) { worker.terminate(); worker.recusa(Object.assign(new Error('parado'), { parado: true })); worker = null; } };
  /** Roda uma função do Motor em segundo plano. Uma por vez. */
  App.rodar = (f, args, anda) => {
    App.pararTrabalho();
    return new Promise((ok, no) => {
      const falha = (l) => no(Object.assign(new Error(l[0]), { lista: l }));
      urlW ??= URL.createObjectURL(new Blob([Motor.fonte, `onmessage=(e)=>{const{f,a}=e.data;try{postMessage({r:Motor[f](...a,(p)=>postMessage({p}))})}catch(x){postMessage({erro:x.lista||[String(x.message)]})}}`], { type: 'text/javascript' }));
      const w = (worker = new Worker(urlW));
      w.recusa = no;
      const solta = () => { w.terminate(); if (worker === w) worker = null; };
      w.onmessage = ({ data }) => { if ('p' in data) return anda?.(data.p); solta(); if (data.erro) falha(data.erro); else ok(data.r); };
      w.onerror = () => { solta(); falha(['A simulação parou por um erro inesperado.']); };
      w.postMessage({ f, a: args });
    });
  };
  /** Mostra progresso com botão de parar enquanto roda. Devolve null se parou ou falhou. */
  App.comProgresso = async (caixa, texto, f, args) => {
    const b = el('progress', { max: 1, value: 0, 'aria-label': texto });
    caixa.replaceChildren(el('div', { class: 'bloco andamento', role: 'status' }, texto, b, el('button', { type: 'button', onclick: App.pararTrabalho }, 'Parar')));
    try { const r = await App.rodar(f, args, (p) => (b.value = p)); caixa.replaceChildren(); return r; } catch (e) {
      caixa.replaceChildren(...(e.parado ? [el('p', { class: 'nota', role: 'status' }, 'Parou antes de terminar, sem resultado. Só uma conta roda por vez: comece de novo quando quiser.')] : [el('div', { class: 'nota erro', role: 'alert' }, el('strong', {}, 'Ainda não dá para simular'), el('ul', {}, (e.lista || [e.message]).slice(0, 8).map((x) => el('li', {}, x))), el('button', { type: 'button', onclick: () => App.irPara('dados') }, 'Completar os dados'))]));
      return null;
    }
  };

  let larg = 0;
  new ResizeObserver(([e]) => { const w = Math.round(e.contentRect.width); if (w && w !== larg) { larg = w; App.ajustar(); } }).observe($('quadro'));
  addEventListener('beforeunload', (e) => { if (projetoDevendo) App.salvarProjeto(); if (sujos.size || gravando || mexeu || digitando || projetoDevendo || (Banco.preso && mexeuAlgo)) { App.salvarJa(); e.preventDefault(); } });
  document.addEventListener('visibilitychange', () => document.hidden && App.salvarJa());

  // ---------- Começo ----------
  addEventListener('DOMContentLoaded', async () => {
    await Banco.abrir();
    try { App.projetos = await Banco.todos('projetos'); App.processos = await Banco.todos('processos'); } catch { Banco.preso = true; }
    for (const x of App.projetos) vistos.set(x.id, foto(x));
    if (!App.projetos.length) { const p = App.novoProjeto('Meu primeiro projeto'); App.projetos.push(p); App.salvarProjeto(p).catch?.(() => {}); }
    let p = App.processos.find((x) => x.id === Base.ler('estudio-ultimo')) || App.processos.sort((a, b) => b.atualizado - a.atualizado)[0];
    if (!p) App.processos.push((p = App.novoProcesso(App.projetos[0].id, 'Novo processo')));
    // Processo cujo projeto foi excluído em outra aba: aparece em um projeto próprio, em vez de sumir.
    const soltos = App.processos.filter((q) => !App.projetos.some((x) => x.id === q.projeto));
    if (soltos.length) { const r = App.novoProjeto('Recuperados'); App.projetos.push(r); await App.salvarProjeto(r); for (const q of soltos) { q.projeto = r.id; await Banco.por('processos', q).catch(() => {}); } }
    const travou = Base.ler('estudio-abrindo');
    if (travou && travou.id === p.id && Date.now() - travou.quando > 15000) {
      recado(`"${p.nome}" não terminou de abrir da última vez. Comecei por outro; ele continua em Projeto.`);
      App.processos.push((p = App.novoProcesso(p.projeto, 'Novo processo')));
    }
    await App.abrirProcesso(p.id);
    App.irPara('desenhar');
    if (Banco.preso) recado('Este navegador não deixa guardar projetos. Baixe o projeto antes de fechar.');
    document.body.dataset.pronto = '1';
  });
})();
