/* Lê o BPMN aberto no editor e devolve o grafo que o motor simula; monta os primeiros dados a partir das raias e dos tempos escritos. */
(function () {
  'use strict';
  const curto = (e) => (e && e.$type ? e.$type.replace(/^bpmn:/, '') : '');
  const tem = (e, tipo) => (e.eventDefinitions || []).some((d) => curto(d) === tipo);
  /** Números de elemento que se confundem com partes do próprio JavaScript ("__proto__", "constructor"). Nenhum editor cria; arquivo malicioso sim. */
  const reservado = (id) => typeof id !== 'string' || id in {};
  const LETRAS = 500; // nome maior que isto não ajuda ninguém e deixa lenta a leitura do tempo
  const TAREFA = /^(Task|UserTask|ManualTask|ServiceTask|SendTask|ReceiveTask|ScriptTask|BusinessRuleTask|CallActivity)$/, SUB = /^(SubProcess|AdHocSubProcess|Transaction)$/;

  function grafo(definicoes) {
    const nos = [], fluxos = [], mensagens = [], avisos = [], raias = [];
    const raizes = (definicoes && definicoes.rootElements) || [];
    const dono = Object.create(null); // processo -> nome da piscina
    for (const c of raizes) if (curto(c) === 'Collaboration') {
      for (const p of c.participants || []) if (p.processRef) dono[p.processRef.id] = p.name || '';
      for (const m of c.messageFlows || []) if (m.sourceRef && m.targetRef && curto(m.sourceRef) !== 'Participant' && curto(m.targetRef) !== 'Participant') mensagens.push({ id: m.id, de: m.sourceRef.id, para: m.targetRef.id });
    }
    const raiaDe = Object.create(null);
    const lerRaias = (conjuntos) => { for (const s of conjuntos || []) for (const l of s.lanes || []) { if (l.childLaneSet) lerRaias([l.childLaneSet]); if (l.name && !raias.includes(l.name)) raias.push(l.name); for (const n of l.flowNodeRef || []) if (!raiaDe[n.id] || !l.childLaneSet) raiaDe[n.id] = l.name || ''; } };
    function bloco(cont, pai, processo) {
      const saltos = [], alvos = Object.create(null);
      for (const e of cont.flowElements || []) {
        if (reservado(e.id)) { avisos.push({ id: null, texto: 'Um elemento com número de identificação não aceito ficou de fora.' }); continue; }
        const t = curto(e), n = { id: e.id, nome: (e.name || '').slice(0, LETRAS).trim(), bpmn: t, raia: raiaDe[e.id] ?? (pai ? raiaDe[pai] : undefined) ?? dono[processo.id] ?? '' };
        if (pai) n.pai = pai;
        if (t === 'SequenceFlow') { if (e.sourceRef && e.targetRef) fluxos.push({ id: e.id, nome: (e.name || '').slice(0, LETRAS).trim(), de: e.sourceRef.id, para: e.targetRef.id }); continue; }
        if (t === 'StartEvent') n.tipo = 'inicio';
        else if (t === 'EndEvent') n.tipo = tem(e, 'TerminateEventDefinition') ? 'fimTotal' : 'fim';
        else if (TAREFA.test(t)) n.tipo = 'tarefa';
        else if (SUB.test(t)) {
          if (e.triggeredByEvent) { avisos.push({ id: e.id, texto: 'Subprocesso disparado por evento não entra na simulação.' }); continue; }
          n.tipo = (e.flowElements || []).some((x) => curto(x) !== 'SequenceFlow') ? 'sub' : 'tarefa';
        } else if (t === 'ExclusiveGateway' || t === 'EventBasedGateway' || t === 'ComplexGateway') {
          n.tipo = 'xor';
          if (t !== 'ExclusiveGateway') avisos.push({ id: e.id, texto: 'Na simulação, esta decisão escolhe um caminho pela chance informada.' });
        } else if (t === 'ParallelGateway') n.tipo = 'and';
        else if (t === 'InclusiveGateway') n.tipo = 'or';
        else if (t === 'IntermediateCatchEvent') { n.tipo = 'espera'; if (tem(e, 'LinkEventDefinition')) { n.tipo = 'passa'; alvos[n.nome] = e.id; } }
        else if (t === 'IntermediateThrowEvent') { n.tipo = 'passa'; if (tem(e, 'LinkEventDefinition')) saltos.push(n); }
        else if (t === 'BoundaryEvent') { n.tipo = 'borda'; n.anexadoA = e.attachedToRef && e.attachedToRef.id; n.interrompe = e.cancelActivity !== false; n.gatilho = tem(e, 'TimerEventDefinition') ? 'tempo' : 'chance'; }
        else continue; // dados, anotações
        const l = e.loopCharacteristics;
        if (l) n.multi = curto(l) === 'MultiInstanceLoopCharacteristics' && !l.isSequential ? 'paralelo' : 'sequencial';
        nos.push(n);
        if (n.tipo === 'sub') bloco(e, e.id, processo);
      }
      for (const s of saltos) if (alvos[s.nome]) fluxos.push({ id: 'salto_' + s.id, nome: '', de: s.id, para: alvos[s.nome] });
    }
    for (const p of raizes) if (curto(p) === 'Process') { lerRaias(p.laneSets); bloco(p, null, p); }
    return { nos, fluxos, mensagens, raias, avisos };
  }
  const TIPOS = new Set(['inicio', 'fim', 'fimTotal', 'tarefa', 'sub', 'xor', 'and', 'or', 'espera', 'passa', 'borda']);
  /** Grafo vindo de arquivo: só os campos conhecidos, com o tipo certo. Devolve null quando não serve. */
  function sanearGrafo(g) {
    const l = (v) => (Array.isArray(v) ? v.slice(0, 20000) : []).filter((x) => x && typeof x === 'object'), t = (v) => (typeof v === 'string' ? v.slice(0, LETRAS) : ''), nos = [], por = new Map();
    for (const x of l(g && g.nos)) {
      if (reservado(x.id) || por.has(x.id) || !TIPOS.has(x.tipo)) continue;
      const n = { id: x.id, nome: t(x.nome), bpmn: t(x.bpmn), raia: t(x.raia), tipo: x.tipo };
      if (typeof x.pai === 'string') n.pai = x.pai;
      if (x.multi === 'paralelo' || x.multi === 'sequencial') n.multi = x.multi;
      if (x.tipo === 'borda') Object.assign(n, { anexadoA: t(x.anexadoA), interrompe: x.interrompe !== false, gatilho: x.gatilho === 'tempo' ? 'tempo' : 'chance' });
      nos.push(n); por.set(n.id, n);
    }
    for (const n of nos) { const v = new Set([n.id]); for (let p = n.pai; p !== undefined; p = por.get(p).pai) { if (!por.has(p) || v.has(p)) { delete n.pai; break; } v.add(p); } }
    const liga = (x) => !reservado(x.id) && por.has(x.de) && por.has(x.para);
    return nos.length ? { nos, fluxos: l(g.fluxos).filter(liga).map((f) => ({ id: f.id, nome: t(f.nome), de: f.de, para: f.para })), mensagens: l(g.mensagens).filter(liga).map((m) => ({ id: m.id, de: m.de, para: m.para })), raias: [], avisos: [] } : null;
  }

  const TEMPO = /\(\s*(\d+(?:[.,]\d+)?)\s*(segundos?|seg|s|minutos?|min|horas?|h|dias?|semanas?)\s*\)\s*$/i, SOLTO = /(\d+(?:[.,]\d+)?)\s*(segundos?|seg|s|minutos?|min|horas?|h|dias?|semanas?)\b/i;
  const VALE = (u) => (/^s(eg|$)/i.test(u) ? 1 / 60 : /^m/i.test(u) ? 1 : /^h/i.test(u) ? 60 : /^d/i.test(u) ? 1440 : 10080);
  const tempoNoNome = (s, solto) => { const m = (solto ? SOLTO : TEMPO).exec(s || ''); return m ? Number(m[1].replace(',', '.')) * VALE(m[2]) : null; };
  const semTempo = (s) => (s || '').replace(TEMPO, '').replace(/\s+/g, ' ').trim();
  const COMERCIAL = { id: 'comercial', nome: 'Comercial, seg a sex', faixas: [0, 1, 2, 3, 4].flatMap((d) => [[d * 1440 + 480, d * 1440 + 720], [d * 1440 + 780, d * 1440 + 1080]]) };

  /** Completa os dados com o que o desenho já diz, sem trocar nada que a pessoa informou. Tempo tirado do nome vira triangular de -25% a +50%. */
  function completar(g, dados) {
    const d = JSON.parse(JSON.stringify(dados || {}));
    d.calendarios ??= [JSON.parse(JSON.stringify(COMERCIAL))];
    d.recursos ??= []; d.elementos ??= {}; d.fluxos ??= {}; d.chegadas ??= {};
    const chave = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const recurso = (nome) => {
      let r = d.recursos.find((x) => chave(x.nome) === chave(nome));
      if (!r) { let k = d.recursos.length + 1; while (d.recursos.some((x) => x.id === 'r' + k)) k++; d.recursos.push((r = { id: 'r' + k, nome, qtd: 1, custoHora: 0, calendario: d.calendarios[0] && d.calendarios[0].id })); }
      return r;
    };
    for (const n of g.nos) {
      if (reservado(n.id)) continue;
      if (n.tipo === 'tarefa' || n.tipo === 'espera' || (n.tipo === 'borda' && n.gatilho === 'tempo')) {
        const novo = !d.elementos[n.id], e = (d.elementos[n.id] ??= {});
        if (!e.tempo) { const m = tempoNoNome(n.nome, n.tipo !== 'tarefa'); if (m != null) e.tempo = n.tipo === 'tarefa' && m > 0 ? { tipo: 'triangular', min: m * 0.75, moda: m, max: m * 1.5 } : { tipo: 'constante', valor: m }; }
        if (n.tipo === 'tarefa' && novo && n.raia && !e.recursos) e.recursos = [{ id: recurso(n.raia).id, qtd: 1 }];
      }
    }
    return d;
  }
  /** Tira dos dados o que aponta para algo que saiu do desenho. */
  function limpar(g, dados) {
    const d = JSON.parse(JSON.stringify(dados)), ids = new Set(g.nos.map((n) => n.id)), fl = new Set(g.fluxos.map((f) => f.id)), rs = new Set((d.recursos || []).map((r) => r.id));
    for (const k in d.elementos || {}) if (!ids.has(k)) delete d.elementos[k]; else if (d.elementos[k].recursos) d.elementos[k].recursos = d.elementos[k].recursos.filter((q) => rs.has(q.id));
    for (const k in d.fluxos || {}) if (!fl.has(k)) delete d.fluxos[k];
    for (const k in d.chegadas || {}) if (!ids.has(k)) delete d.chegadas[k];
    return d;
  }
  const chaveDe = (n) => [n.tipo, semTempo(n.nome).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()].join('|');
  /** O texto redesenha tudo com números novos. Leva os dados e a documentação para o passo de mesmo nome. */
  function remapear(antigo, novo, dados, docs) {
    const vez = {}, alvo = {}, de = Object.create(null), conta = (g, f) => { const c = {}; for (const n of g.nos) { const k = chaveDe(n); c[k] = (c[k] || 0) + 1; f(k + '#' + c[k], n); } };
    conta(novo, (k, n) => (alvo[k] = n));
    conta(antigo, (k, n) => { if (alvo[k]) de[n.id] = alvo[k]; });
    const d = JSON.parse(JSON.stringify(dados)), troca = (o, limpa) => { const r = {}; for (const k in o || {}) if (de[k]) r[de[k].id] = limpa ? limpa(o[k], k) : o[k]; return r; };
    const auto = (n) => { const x = completar({ nos: [{ ...n, raia: '' }], fluxos: [] }, {}).elementos[n.id]; return x && x.tempo ? JSON.stringify(x.tempo) : null; };
    const velhos = Object.fromEntries(antigo.nos.map((n) => [n.id, n]));
    d.elementos = troca(d.elementos, (e, k) => {
      const x = { ...e };
      if (x.tempo && JSON.stringify(x.tempo) === auto(velhos[k])) delete x.tempo; // veio do nome: relê do nome novo
      if (velhos[k].raia !== de[k].raia) delete x.recursos;
      return x;
    });
    for (const n of novo.nos) if (d.elementos[n.id] && !d.elementos[n.id].recursos && n.tipo === 'tarefa' && !('tempo' in d.elementos[n.id]) && !Object.keys(d.elementos[n.id]).length) delete d.elementos[n.id];
    d.chegadas = troca(d.chegadas);
    // Início que mudou de nome: se só há um de cada lado, é o mesmo.
    const ia = antigo.nos.filter((n) => n.tipo === 'inicio' && !n.pai), ib = novo.nos.filter((n) => n.tipo === 'inicio' && !n.pai);
    if (ia.length === 1 && ib.length === 1 && dados.chegadas && dados.chegadas[ia[0].id]) d.chegadas = { [ib[0].id]: JSON.parse(JSON.stringify(dados.chegadas[ia[0].id])) };
    d.fluxos = {};
    const livres = new Set(novo.fluxos);
    for (const f of antigo.fluxos) if ((dados.fluxos || {})[f.id] && de[f.de]) {
      const c = [...livres].filter((x) => x.de === de[f.de].id), x = c.find((y) => y.nome === f.nome && y.para === (de[f.para] || {}).id) || c.find((y) => y.nome && y.nome === f.nome) || c.find((y) => y.para === (de[f.para] || {}).id);
      if (x) { livres.delete(x); d.fluxos[x.id] = { ...dados.fluxos[f.id] }; }
    }
    return { dados: d, docs: troca(docs) };
  }
  /** Dados vindos de arquivo: reconstrói só o que o estúdio conhece, com tipo e limite certos. */
  function sanear(x) {
    const o = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), l = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []), t = (v, n = 200) => (typeof v === 'string' ? v.slice(0, n) : ''), q = (v, a = 0, b = 1e9) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : undefined);
    const chaves = (v) => Object.keys(o(v)).filter((k) => !reservado(k) && k.length < 200).slice(0, 5000);
    const semVazio = (r) => { for (const k in r) if (r[k] === undefined) delete r[k]; return r; };
    const dist = (d) => {
      d = o(d);
      const campos = { constante: ['valor'], uniforme: ['min', 'max'], triangular: ['min', 'moda', 'max'], exponencial: ['media'], normal: ['media', 'desvio'], lognormal: ['media', 'desvio'] }[Object.hasOwn({ constante: 1, uniforme: 1, triangular: 1, exponencial: 1, normal: 1, lognormal: 1 }, d.tipo) ? d.tipo : ''];
      if (d.tipo === 'amostra') { const v = l(d.valores, 20000).filter((y) => q(y) === y); return v.length ? { tipo: 'amostra', valores: v } : undefined; }
      if (!campos || campos.some((c) => q(d[c]) === undefined)) return undefined;
      return Object.fromEntries([['tipo', d.tipo], ...campos.map((c) => [c, q(d[c])])]);
    };
    const mapa = (v, f) => { const r = {}; for (const k of chaves(v)) r[k] = semVazio(f(o(v[k]))); return r; };
    x = o(x);
    const e = o(x.execucao), POR = ['60', 'dia', '10080'];
    return {
      calendarios: l(x.calendarios, 100).map((c) => ({ id: t(o(c).id), nome: t(o(c).nome), faixas: l(o(c).faixas, 200).filter((f) => Array.isArray(f) && q(f[0], 0, 10080) === f[0] && q(f[1], 0, 10080) === f[1] && f[1] > f[0]).map((f) => [f[0], f[1]]) })).filter((c) => c.id && !reservado(c.id)),
      recursos: l(x.recursos, 300).map((r) => semVazio({ id: t(o(r).id), nome: t(o(r).nome), qtd: Math.floor(q(o(r).qtd, 0, 10000) ?? 1), custoHora: q(o(r).custoHora) ?? 0, custoUso: q(o(r).custoUso), calendario: t(o(r).calendario) || undefined })).filter((r) => r.id && !reservado(r.id)),
      elementos: mapa(x.elementos, (y) => ({ tempo: dist(y.tempo), recursos: Array.isArray(y.recursos) ? l(y.recursos, 20).map((z) => ({ id: t(o(z).id), qtd: Math.max(1, Math.floor(q(o(z).qtd, 1, 1000) ?? 1)) })) : undefined, modo: y.modo === 'qualquer' ? 'qualquer' : undefined, prioridade: [0, 1, 2].includes(y.prioridade) ? y.prioridade : undefined, custoFixo: q(y.custoFixo), calendario: t(y.calendario) || undefined, lote: q(o(y.lote).tamanho, 1, 10000) > 1 ? semVazio({ tamanho: Math.floor(q(y.lote.tamanho, 1, 10000)), esperaMax: q(y.lote.esperaMax) }) : undefined, repeticoes: dist(y.repeticoes), prob: q(y.prob, 0, 100) })),
      fluxos: mapa(x.fluxos, (y) => ({ prob: q(y.prob, 0, 100) })),
      chegadas: mapa(x.chegadas, (y) => ({ intervalo: dist(y.intervalo), por: POR.includes(y.por) ? y.por : undefined, calendario: t(y.calendario) || undefined, porHora: Array.isArray(y.porHora) && y.porHora.length === 24 ? y.porHora.map((z) => q(z, 0, 1e6) ?? 0) : undefined, juntos: q(y.juntos, 1, 1000) })),
      execucao: semVazio({ duracao: q(e.duracao, 60, 10080 * 260), aquecimento: q(e.aquecimento, 0, 10080 * 104), rodadas: q(e.rodadas, 1, 200), semente: q(e.semente), meta: q(e.meta), fimDoTurno: e.fimDoTurno === 'termina' ? 'termina' : undefined }),
    };
  }
  const Extrair = { grafo, sanearGrafo, reservado, completar, limpar, remapear, sanear, tempoNoNome, semTempo, COMERCIAL };
  if (typeof module !== 'undefined' && module.exports) module.exports = Extrair;
  else globalThis.Extrair = Extrair;
})();
