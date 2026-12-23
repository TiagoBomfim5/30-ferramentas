/* Etapas Desenhar (revisão) e Dados: tempos, equipe, horários, chances e chegada. */
(function () {
  'use strict';
  const { el, $, recado, decimal } = Base, App = globalThis.App;
  const n2 = (v) => (v == null || !Number.isFinite(v) ? '' : String(Math.round(v * 100) / 100).replace('.', ','));
  const limpaVazio = (o, k, v) => { if (v == null || v === '') delete o[k]; else o[k] = v; };

  /** Campo com rótulo e erro embaixo. aoMudar recebe o texto e pode lançar Error com a explicação. */
  function campo(rotulo, valor, aoMudar, { dica, tipo = 'text', extra = {}, area } = {}) {
    const erro = el('small', { class: 'erro-campo', role: 'alert' }), e = el(area ? 'textarea' : 'input', { ...(area ? { rows: 2 } : { type: tipo, autocomplete: 'off' }), value: valor ?? '', ...extra });
    e.addEventListener('change', () => { try { erro.textContent = ''; e.removeAttribute('aria-invalid'); App.noCampo(aoMudar, e.value.trim(), e); } catch (x) { erro.textContent = x.message; e.setAttribute('aria-invalid', 'true'); } });
    return el('div', { class: 'campo' }, el('label', {}, rotulo, e), dica && el('small', {}, dica), erro);
  }
  const inteiro = (min, max, nome) => (s) => { const v = Base.numero(s); if (!Number.isInteger(v) || v < min || v > max) throw new Error(`${nome}: use um número inteiro de ${min} a ${max}.`); return v; };
  const naoNeg = (s) => { if (!s) return undefined; const v = Base.numero(s); if (!(v >= 0)) throw new Error('Use um número, como 25,50.'); return v; };
  function escolha(rotulo, opcoes, valor, aoMudar, semRotulo) {
    const s = el('select', semRotulo ? { 'aria-label': rotulo } : {}, opcoes.map(([v, t]) => el('option', { value: v }, t)));
    s.value = valor ?? '';
    s.addEventListener('change', () => App.noCampo(aoMudar, s.value));
    return semRotulo ? s : el('div', { class: 'campo' }, el('label', {}, rotulo, s));
  }
  App.campo = campo; App.escolha = escolha;
  const horarios = () => [['', '24 horas, todo dia'], ...(App.dados().calendarios || []).map((c) => [c.id, c.nome])];
  const elem = (id) => (App.dados().elementos[id] ??= {});
  const DICA = 'Exemplos: "12 min", "5 a 15 min, comum 8", "em média 10 min".';
  const refaz = () => { if (App.aba !== 'dados') return; App.desenhar.painel(); App.desenhar.dadosTabelas(); marcarFalta(); };
  const muda = () => { App.salvar(); App.redesenhar(refaz); };

  function campoTempo(rotulo, e, k = 'tempo') {
    const caixa = el('div', {}, campo(rotulo, Tempo.escrever(e[k]), (s, inp) => {
      if (e[k] && e[k].tipo === 'amostra' && s === Tempo.escrever(e[k])) return;
      limpaVazio(e, k, Tempo.ler(s) || undefined);
      inp.value = Tempo.escrever(e[k]);
      muda();
    }, { dica: DICA }));
    if (k !== 'tempo') return caixa;
    const area = el('textarea', { rows: 3, placeholder: '12, 15, 9 min\n00:14:30' }), saida = el('p', { class: 'fraco', role: 'status' });
    caixa.append(el('details', { class: 'mais campo' }, el('summary', {}, 'Usar tempos que você cronometrou'), el('label', {}, 'Medições, uma por linha ou separadas por espaço', area),
      el('button', { type: 'button', onclick: () => {
        try {
          const l = DadosReais.listarMedicoes(area.value), v = Array.isArray(l) ? l : l.valores;
          if (!v.length) throw new Error('Não achei nenhuma medição.');
          const a = DadosReais.ajustar(v);
          e[k] = a.sugestao;
          muda();
          recado(`${v.length} ${v.length === 1 ? 'medição usada' : 'medições usadas'}, média de ${Tempo.curto(v.reduce((s, x) => s + x, 0) / v.length)}.` + (v.length < 20 ? ' Com 20 ou mais, a estimativa fica melhor.' : ''));
        } catch (x) { saida.textContent = x.message; }
      } }, 'Usar estas medições'), saida));
    return caixa;
  }

  // ---------- Painel do elemento ----------
  App.desenhar.painel = () => {
    const p = $('painel'), n = App.no(App.sel), G = App.G;
    if (!n) { p.replaceChildren(el('h2', {}, 'Escolha um elemento'), el('p', { class: 'fraco' }, 'Clique em um passo, decisão, espera ou início no mapa para informar os dados dele. Ou preencha tudo pela tabela abaixo.'), ...faltas()); return; }
    const e = elem(n.id), d = App.dados(), f = [];
    if (n.tipo === 'tarefa') {
      if (G.mensagens.some((m) => m.para === n.id)) f.push(el('p', { class: 'nota' }, 'Este passo só começa quando a mensagem chega.'));
      f.push(campoTempo('Quanto demora', e), equipeDo(e));
      if (n.multi) f.push(campo('Quantas vezes repete', e.repeticoes ? Tempo.escrever({ ...e.repeticoes }).replace(/ (min|h|dias?|semanas?|s)\b/g, '') : '1', (s) => { const x = Tempo.ler(s); if (!x) throw new Error('Escreva um número ou "1 a 4".'); e.repeticoes = x; muda(); }, { dica: 'Um número ou uma faixa, como "1 a 4".' }));
      f.push(el('details', { class: 'mais campo', open: !!(e.custoFixo || e.lote || (e.prioridade ?? 1) !== 1) },
        el('summary', {}, 'Custo, prioridade e lote'),
        campo('Custo por vez, em R$', n2(e.custoFixo), (s) => { limpaVazio(e, 'custoFixo', naoNeg(s)); muda(); }, { dica: 'Material, taxa ou frete. A hora das pessoas já entra pela equipe.' }),
        escolha('Quando a equipe tem fila', [[0, 'Passa na frente'], [1, 'Normal'], [2, 'Fica por último']], e.prioridade ?? 1, (v) => { limpaVazio(e, 'prioridade', v === '1' ? null : Number(v)); muda(); }),
        campo('Junta quantos casos para fazer de uma vez', e.lote ? e.lote.tamanho : '', (s) => { if (!s || s === '1') delete e.lote; else e.lote = { ...(e.lote || {}), tamanho: inteiro(2, 10000, 'Lote')(s) }; muda(); }, { dica: 'Uma entrega com 5 clientes por viagem é um lote de 5.' }),
        e.lote && campo('Espera no máximo quanto para juntar', e.lote.esperaMax ? Tempo.exato(e.lote.esperaMax) : '', (s) => { const x = Tempo.ler(s); if (x && x.tipo !== 'constante') throw new Error('Use um tempo só, como "1 dia".'); limpaVazio(e.lote, 'esperaMax', x && x.valor); muda(); }, { dica: 'Vazio: espera completar o lote.' })));
      f.push(documentar(n));
    } else if (n.tipo === 'xor' || n.tipo === 'or') {
      const s = G.fluxos.filter((x) => x.de === n.id);
      if (s.length < 2) f.push(el('p', { class: 'fraco' }, 'Aqui os caminhos só se encontram. Não precisa de dados.'));
      else {
        const soma = s.reduce((a, x) => a + (d.fluxos[x.id]?.prob || 0), 0), tudo = s.every((x) => d.fluxos[x.id]?.prob >= 0);
        f.push(el('p', {}, n.tipo === 'xor' ? 'De cada 100 casos, quantos vão por aqui?' : 'Qual a chance de cada caminho? Mais de um pode acontecer.'));
        for (const x of s) f.push(campo(x.nome || 'Para ' + App.nome(App.no(x.para)), n2(d.fluxos[x.id]?.prob), (t) => {
          const v = naoNeg(t);
          if (v > 100) throw new Error('A chance vai de 0 a 100.');
          if (v == null) delete d.fluxos[x.id]; else d.fluxos[x.id] = { prob: v };
          const o = s.filter((y) => y !== x);
          if (n.tipo === 'xor' && o.length === 1 && v != null) d.fluxos[o[0].id] = { prob: Math.round((100 - v) * 100) / 100 };
          muda();
        }, { extra: { inputmode: 'decimal' } }));
        if (n.tipo === 'xor') f.push(el('p', { class: 'nota ' + (tudo && Math.abs(soma - 100) < 0.5 ? 'certo' : 'alerta') }, `Soma: ${n2(soma)}%` + (tudo && Math.abs(soma - 100) < 0.5 ? '' : '. Precisa dar 100%.')));
      }
      f.push(documentar(n));
    } else if (n.tipo === 'espera' || (n.tipo === 'borda' && n.gatilho === 'tempo')) {
      if (G.mensagens.some((m) => m.para === n.id)) f.push(el('p', {}, 'Espera a mensagem que vem do outro processo. Não precisa de tempo.'));
      else f.push(campoTempo(n.tipo === 'espera' ? 'Quanto tempo fica parado' : n.interrompe ? 'Prazo: depois disso, o passo é interrompido' : 'Prazo: depois disso, segue também por aqui', e), escolha('O tempo conta', horarios(), e.calendario, (v) => { limpaVazio(e, 'calendario', v); muda(); }));
    } else if (n.tipo === 'borda') f.push(campo('Chance de acontecer, de 0 a 100', n2(e.prob), (t) => { const v = naoNeg(t); if (v > 100) throw new Error('A chance vai de 0 a 100.'); limpaVazio(e, 'prob', v); muda(); }));
    else if (n.tipo === 'inicio' && !n.pai && !G.mensagens.some((m) => m.para === n.id)) f.push(chegada(n));
    else if (n.tipo === 'inicio') f.push(el('p', { class: 'fraco' }, n.pai ? 'Começa quando o caso entra no subprocesso.' : 'Começa quando a mensagem do outro processo chega.'));
    else if (subVazio(n)) f.push(el('p', { class: 'nota alerta' }, 'Este subprocesso não tem nenhum passo dentro, então conta como tempo zero. Em Desenhar, coloque os passos dentro dele e informe o tempo de cada um.'));
    else if (n.tipo === 'sub' && n.multi) f.push(campo('Quantas vezes repete', e.repeticoes ? n2(e.repeticoes.valor ?? e.repeticoes.max) : '1', (s) => { e.repeticoes = { tipo: 'constante', valor: inteiro(0, 1000, 'Repetições')(s) }; muda(); }));
    else f.push(el('p', { class: 'fraco' }, n.tipo === 'and' ? 'Abre ou junta caminhos simultâneos. Não precisa de dados.' : 'Este elemento não precisa de dados para simular.'));
    p.replaceChildren(el('h2', { class: 'painel-nome' }, App.nome(n)), el('p', { class: 'etapa' }, n.raia || ''), ...f);
  };
  function equipeDo(e) {
    const d = App.dados(), l = (e.recursos ??= []), op = d.recursos.map((r) => [r.id, r.nome]);
    const linhas = l.map((q, i) => el('div', { class: 'item-linha' }, escolha('Quem faz', op, q.id, (v) => { q.id = v; muda(); }, true),
      el('input', { type: 'number', min: 1, max: 1000, value: q.qtd || 1, 'aria-label': 'Quantas pessoas', onchange: (ev) => App.noCampo(() => { q.qtd = Math.max(1, Math.floor(Number(ev.target.value) || 1)); muda(); }) }),
      el('button', { type: 'button', 'aria-label': 'Tirar', onclick: () => { l.splice(i, 1); muda(); } }, 'Tirar')));
    const livre = d.recursos.find((r) => !l.some((q) => q.id === r.id));
    return el('div', { class: 'campo' }, el('strong', {}, 'Quem faz'), el('div', { class: 'itens' }, linhas.length ? linhas : el('span', { class: 'fraco' }, 'Ninguém. O passo não disputa pessoa, como um sistema automático.')),
      l.length > 1 && escolha('Precisa de', [['todos', 'todos juntos'], ['qualquer', 'qualquer um deles, o primeiro livre']], e.modo || 'todos', (v) => { limpaVazio(e, 'modo', v === 'todos' ? null : v); muda(); }),
      el('button', { type: 'button', disabled: !livre && d.recursos.length > 0, onclick: () => { if (livre) l.push({ id: livre.id, qtd: 1 }); else l.push({ id: novaEquipe('Equipe').id, qtd: 1 }); muda(); } }, 'Adicionar quem faz'));
  }
  function documentar(n) {
    const o = (App.P.docs[n.id] ??= {}), grava = (k) => (s) => { limpaVazio(o, k, s.slice(0, 5000)); App.salvar(); };
    return el('details', { class: 'mais campo' }, el('summary', {}, 'Documentar para o relatório'), ...[['descricao', 'Como se faz'], ['regra', 'Regra ou critério'], ['sistema', 'Sistema ou formulário'], ['entradas', 'O que precisa para começar'], ['saidas', 'O que entrega'], ['risco', 'O que pode dar errado']].map(([k, r]) => campo(r, o[k], grava(k), { area: true })));
  }
  const POR = [['60', 'por hora aberta'], ['dia', 'por dia aberto'], ['10080', 'por semana']];
  function chegada(n) {
    const d = App.dados(), c = (d.chegadas[n.id] ??= { calendario: d.calendarios[0]?.id }), cal = d.calendarios.find((x) => x.id === c.calendario), i = c.intervalo;
    const semana = cal ? cal.faixas.reduce((s, [a, b]) => s + b - a, 0) : Motor.SEMANA, dias = cal ? new Set(cal.faixas.map(([a]) => Math.floor(a / 1440))).size : 7;
    const base = { 60: 60, dia: semana / Math.max(1, dias), 10080: semana }, por = c.por && base[c.por] ? c.por : 'dia';
    const media = i ? Motor.mediaDe(i) : null, quantos = media ? base[por] / media : null, regular = i && i.tipo === 'constante';
    const troca = (q, u, r) => { c.por = u; if (q > 0) c.intervalo = r ? { tipo: 'constante', valor: base[u] / q } : { tipo: 'exponencial', media: base[u] / q }; else delete c.intervalo; muda(); };
    const outro = i && !['constante', 'exponencial'].includes(i.tipo);
    const horas = c.porHora || Array(24).fill(1);
    return el('div', {},
      outro ? el('p', { class: 'nota' }, `Intervalo entre chegadas: ${Tempo.escrever(i)}, ou seja, perto de ${n2(quantos)} por dia aberto.`) : null,
      campo('Quantos casos novos chegam', n2(quantos), (s) => troca(naoNeg(s), por, regular), { extra: { inputmode: 'decimal' } }),
      escolha('Contando', POR, por, (v) => { c.por = v; muda(); }),
      escolha('Eles chegam', [['acaso', 'ao acaso, como clientes'], ['certo', 'em intervalos iguais']], regular ? 'certo' : 'acaso', (v) => troca(quantos, por, v === 'certo')),
      escolha('Horário de chegada', horarios(), c.calendario, (v) => { const q = quantos; limpaVazio(c, 'calendario', v); if (q && !outro) { const k = d.calendarios.find((x) => x.id === v), s = k ? k.faixas.reduce((a, [x, y]) => a + y - x, 0) : Motor.SEMANA, g = k ? new Set(k.faixas.map(([a]) => Math.floor(a / 1440))).size : 7, b = { 60: 60, dia: s / Math.max(1, g), 10080: s }[por]; c.intervalo = regular ? { tipo: 'constante', valor: b / q } : { tipo: 'exponencial', media: b / q }; } muda(); }),
      campo('Quantos chegam juntos de cada vez', c.juntos || 1, (s) => { limpaVazio(c, 'juntos', inteiro(1, 1000, 'Juntos')(s) === 1 ? null : inteiro(1, 1000, 'Juntos')(s)); muda(); }),
      el('details', { class: 'mais campo', open: !!c.porHora }, el('summary', {}, 'Movimento por hora do dia'), el('p', { class: 'fraco' }, 'Suba as horas de mais movimento. O total do dia não muda.'),
        el('div', { class: 'horas' }, horas.map((v, h) => el('label', {}, el('input', { type: 'range', min: 0, max: 10, step: 0.5, value: Math.min(10, v), 'aria-label': `Movimento às ${h} horas`, onchange: (ev) => { const l = horas.slice(); l[h] = Number(ev.target.value); c.porHora = l; App.noCampo(muda); } }), h % 3 ? '\u00a0' : h))),
        c.porHora && el('button', { type: 'button', onclick: () => { delete c.porHora; muda(); } }, 'Voltar ao movimento igual')));
  }

  // ---------- O que falta ----------
  const subVazio = (n) => n.tipo === 'sub' && !App.G.nos.some((x) => x.pai === n.id && !['inicio', 'fim', 'fimTotal'].includes(x.tipo));
  function faltando() {
    const d = App.dados(), l = [], manda = (id) => App.G.mensagens.some((m) => m.para === id);
    for (const n of App.G.nos) {
      const e = d.elementos[n.id] || {};
      if (subVazio(n)) l.push([n, 'os passos de dentro']);
      if (n.tipo === 'inicio' && !n.pai && !manda(n.id) && !d.chegadas[n.id]?.intervalo) l.push([n, 'quantos casos chegam', true]);
      if ((n.tipo === 'tarefa' || n.tipo === 'espera' || (n.tipo === 'borda' && n.gatilho === 'tempo')) && !e.tempo && !manda(n.id)) l.push([n, n.tipo === 'borda' ? 'o prazo' : 'o tempo']);
      if (n.tipo === 'xor') { const s = App.G.fluxos.filter((f) => f.de === n.id); if (s.length > 1 && s.some((f) => !(d.fluxos[f.id]?.prob >= 0))) l.push([n, 'as chances']); }
    }
    return l;
  }
  App.faltando = faltando;
  function faltas() {
    const l = faltando();
    if (!App.G.nos.length) return [];
    if (!l.length) return [el('p', { class: 'nota certo' }, 'Dados completos.'), el('button', { type: 'button', class: 'principal', onclick: () => App.irPara('simular') }, 'Ir para a simulação')];
    return [el('h3', {}, `Falta informar (${l.length})`), el('div', { class: 'itens' }, l.slice(0, 12).map(([n, o]) => el('button', { type: 'button', class: 'achado nota alerta', onclick: () => { App.escolher(n.id); App.desenhar.painel(); } }, `${App.nome(n)}: ${o}`)))];
  }
  function marcarFalta() { const c = App.pega('canvas'), f = new Set(App.aba === 'dados' ? faltando().map(([n]) => n.id) : []); for (const n of App.G.nos) { if (!App.pega('elementRegistry').get(n.id)) continue; if (f.has(n.id)) c.addMarker(n.id, 'falta'); else c.removeMarker(n.id, 'falta'); } }
  App.marcarFalta = marcarFalta;

  // ---------- Tabelas ----------
  function novaEquipe(nome) { const d = App.dados(); let k = d.recursos.length + 1; while (d.recursos.some((r) => r.id === 'r' + k)) k++; const r = { id: 'r' + k, nome, qtd: 1, custoHora: 0, calendario: d.calendarios[0]?.id }; d.recursos.push(r); return r; }
  const entrada = (rotulo, valor, grava, extra = {}) => {
    const erro = el('span', { class: 'erro-linha', role: 'alert' }), e = el('input', { 'aria-label': rotulo, value: valor ?? '', autocomplete: 'off', ...extra });
    e.addEventListener('change', () => { try { App.noCampo(grava, e.value.trim(), e); erro.textContent = ''; e.removeAttribute('aria-invalid'); } catch (x) { erro.textContent = x.message; e.setAttribute('aria-invalid', 'true'); } });
    return [e, erro];
  };
  App.desenhar.dadosTabelas = () => {
    const d = App.dados(), alvo = $('p-dados'), foco = document.activeElement?.getAttribute?.('aria-label'), dentro = alvo.contains(document.activeElement);
    const tarefas = App.G.nos.filter((n) => n.tipo === 'tarefa'), usa = (id) => Object.values(d.elementos).filter((e) => (e.recursos || []).some((q) => q.id === id)).length;
    alvo.replaceChildren(
      el('section', { class: 'bloco' }, el('h2', {}, 'Equipe'), el('p', { class: 'fraco' }, 'Quem trabalha no processo, quantas pessoas e em que horário. Para turnos diferentes, crie uma equipe para cada turno e escolha "qualquer um deles" no passo.'),
        el('div', { class: 'rolagem' }, el('table', { class: 'tabela-campos' }, el('thead', {}, el('tr', {}, ['Equipe', 'Pessoas', 'Horário', 'R$ por hora', 'Passos', ''].map((t) => el('th', { scope: 'col' }, t)))), el('tbody', {}, d.recursos.map((r, i) => el('tr', {},
          el('td', { class: 'largo' }, entrada(`Nome da equipe ${i + 1}`, r.nome, (s) => { if (!s) throw new Error('Dê um nome.'); r.nome = s.slice(0, 80); muda(); })),
          el('td', {}, entrada(`Pessoas em ${r.nome}`, r.qtd, (s) => { r.qtd = inteiro(0, 10000, 'Pessoas')(s); muda(); }, { inputmode: 'numeric', size: 4 })),
          el('td', {}, escolha(`Horário de ${r.nome}`, horarios(), r.calendario, (v) => { limpaVazio(r, 'calendario', v); muda(); }, true)),
          el('td', {}, entrada(`Custo por hora de ${r.nome}`, r.custoHora ? n2(r.custoHora) : '', (s) => { r.custoHora = naoNeg(s) || 0; muda(); }, { inputmode: 'decimal', placeholder: '0,00', size: 6 })),
          el('td', { class: 'num' }, usa(r.id)),
          el('td', {}, el('button', { type: 'button', class: 'perigo', 'aria-label': `Excluir ${r.nome}`, onclick: () => { const q = usa(r.id); if (q && !confirm(`"${r.nome}" faz ${q} ${q === 1 ? 'passo' : 'passos'}. Excluir mesmo assim?`)) return; d.recursos.splice(i, 1); for (const e of Object.values(d.elementos)) if (e.recursos) e.recursos = e.recursos.filter((x) => x.id !== r.id); muda(); } }, 'Excluir'))))))),
        el('p', {}, el('button', { type: 'button', onclick: () => { novaEquipe('Nova equipe'); muda(); } }, 'Adicionar equipe'))),
      el('section', { class: 'bloco' }, el('h2', {}, 'Horários'), el('div', { class: 'pilha' }, d.calendarios.map((c, i) => el('details', { class: 'mais', open: App.calAberto === c.id, ontoggle: (ev) => { if (ev.target.open) App.calAberto = c.id; else if (App.calAberto === c.id) App.calAberto = null; } },
        el('summary', {}, c.nome, el('span', { class: 'fraco' }, `, ${n2(c.faixas.reduce((s, [a, b]) => s + b - a, 0) / 60)} h por semana`)),
        el('div', { class: 'campos' }, campo('Nome do horário', c.nome, (s) => { if (!s) throw new Error('Dê um nome.'); c.nome = s.slice(0, 80); muda(); }), Tempo.DIAS.map((dia, k) => campo(dia, Tempo.escreverDia(c.faixas, k), (s) => { const f = Tempo.lerDia(s, k); c.faixas = c.faixas.filter(([a]) => Math.floor(a / 1440) !== k).concat(f).sort((x, y) => x[0] - y[0]); muda(); }, { extra: { placeholder: 'fechado' } }))),
        el('p', { class: 'linha' }, el('button', { type: 'button', onclick: () => { const seg = c.faixas.filter(([a]) => a < 1440); c.faixas = [0, 1, 2, 3, 4].flatMap((k) => seg.map(([a, b]) => [a + k * 1440, b + k * 1440])).concat(c.faixas.filter(([a]) => a >= 7200)); muda(); } }, 'Repetir segunda até sexta'),
          el('button', { type: 'button', class: 'perigo', onclick: () => { const u = d.recursos.filter((r) => r.calendario === c.id).length + Object.values(d.chegadas).filter((x) => x.calendario === c.id).length + Object.values(d.elementos).filter((x) => x.calendario === c.id).length; if (u) return recado('Este horário está em uso. Troque antes nas equipes e na chegada.'); d.calendarios.splice(i, 1); muda(); } }, 'Excluir horário'))))),
        el('p', {}, el('button', { type: 'button', onclick: () => { const c = { id: App.uid(), nome: 'Novo horário', faixas: JSON.parse(JSON.stringify(Extrair.COMERCIAL.faixas)) }; d.calendarios.push(c); App.calAberto = c.id; muda(); } }, 'Adicionar horário'))),
      tarefas.length ? el('section', { class: 'bloco' }, el('h2', {}, 'Todos os passos'), el('p', { class: 'fraco' }, DICA + ' Tempo que veio do nome do passo recebe uma variação de 25% para menos a 50% para mais: confira.'),
        el('div', { class: 'rolagem' }, el('table', { class: 'tabela-campos' }, el('thead', {}, el('tr', {}, ['Passo', 'Quanto demora', 'Quem faz', 'R$ por vez'].map((t) => el('th', { scope: 'col' }, t)))), el('tbody', {}, tarefas.map((n) => { const e = elem(n.id); return el('tr', {},
          el('th', { scope: 'row' }, el('button', { type: 'button', class: 'achado', onclick: () => { App.escolher(n.id); App.desenhar.painel(); } }, App.nome(n))),
          el('td', { class: 'largo' }, entrada(`Tempo de ${App.nome(n)}`, Tempo.escrever(e.tempo), (s) => { if (e.tempo?.tipo === 'amostra' && s === Tempo.escrever(e.tempo)) return; limpaVazio(e, 'tempo', Tempo.ler(s) || undefined); muda(); }, { size: 28 })),
          el('td', {}, (e.recursos || []).length > 1 ? e.recursos.map((q) => (q.qtd > 1 ? q.qtd + ' ' : '') + (d.recursos.find((r) => r.id === q.id)?.nome || '')).join(e.modo === 'qualquer' ? ' ou ' : ' e ') : escolha(`Quem faz ${App.nome(n)}`, [['', 'Ninguém'], ...d.recursos.map((r) => [r.id, r.nome])], e.recursos?.[0]?.id, (v) => { e.recursos = v ? [{ id: v, qtd: 1 }] : []; muda(); }, true)),
          el('td', {}, entrada(`Custo de ${App.nome(n)}`, n2(e.custoFixo), (s) => { limpaVazio(e, 'custoFixo', naoNeg(s)); muda(); }, { inputmode: 'decimal', size: 6, placeholder: '0,00' }))); }))))) : '');
    if (dentro && foco) alvo.querySelector(`[aria-label="${CSS.escape(foco)}"]`)?.focus();
  };
  App.desenhar.dados = () => { App.desenhar.painel(); App.desenhar.dadosTabelas(); marcarFalta(); $('legenda-mapa').textContent = 'Clique em um elemento para informar os dados. O que está tracejado em vermelho ainda precisa de dados.'; };

  // ---------- Revisão do desenho ----------
  App.revisao = () => (App.G.nos.length ? Revisor.revisar(App.G, Extrair.limpar(App.G, App.dados())) : []);
  App.desenhar.revisao = () => {
    marcarFalta();
    const l = App.revisao().filter((x) => x.grupo === 'desenho'), alvo = $('p-revisao');
    if (!App.G.nos.length) return void alvo.replaceChildren(el('h2', {}, 'Revisão do desenho'), el('p', { class: 'fraco' }, 'Quando houver um mapa, os problemas de desenho aparecem aqui.'));
    const nota = { erro: 'erro', aviso: 'alerta', dica: '' }, conta = (k) => l.filter((x) => x.nivel === k).length, e = conta('erro'), a = conta('aviso');
    alvo.replaceChildren(el('div', { class: 'linha cabeca' }, el('h2', {}, 'Revisão do desenho'), el('button', { type: 'button', class: 'principal', onclick: () => App.irPara('dados') }, 'Informar os dados')),
      l.length ? el('div', { class: 'itens' }, l.slice(0, 20).map((x) => el('button', { type: 'button', class: 'achado nota ' + nota[x.nivel], onclick: () => x.id && App.escolher(x.id) }, el('span', {}, el('strong', {}, (App.no(x.id) ? App.nome(App.no(x.id)) + ': ' : '')), x.texto, x.comoResolver ? ' ' + x.comoResolver : '')))) : el('p', { class: 'nota certo' }, 'Nenhum problema de desenho encontrado.'),
      l.length > 20 ? el('p', { class: 'fraco' }, `E mais ${l.length - 20}.`) : '', e || a ? '' : el('p', { class: 'fraco' }, 'O desenho está pronto para receber os dados.'));
  };

  // ---------- Registros do sistema (CSV) ----------
  $('abrir-registros').addEventListener('click', () => $('arquivo-registros').click());
  $('arquivo-registros').addEventListener('change', async (ev) => {
    const f = ev.target.files[0];
    ev.target.value = '';
    if (!f) return;
    if (f.size > 60e6) return recado('Arquivo grande demais (limite de 60 MB).');
    try {
      let t = await f.text();
      if (t.includes('\ufffd')) t = new TextDecoder('windows-1252').decode(await f.arrayBuffer());
      const L = DadosReais.ler(t);
      if (!L.linhas.length) throw new Error('A planilha está vazia.');
      escolherColunas(L);
    } catch (x) { recado(x.message || 'Não consegui ler esta planilha.'); }
  });
  function escolherColunas(L) {
    const mapa = { ...L.sugestao }, op = [['', 'não tem'], ...L.colunas.map((c) => [c, c])], alvo = $('p-revisao'), saida = el('div', { role: 'status' });
    const analisa = () => { if (!mapa.caso || !mapa.atividade || !(mapa.inicio || mapa.fim)) throw new Error('Escolha as colunas de caso, atividade e pelo menos uma data.'); const a = DadosReais.analisar(L.linhas, mapa); if (!a.casos) throw new Error('Nenhum caso com data válida nessas colunas.'); return a; };
    const tenta = (fn) => async () => { try { await fn(analisa()); } catch (x) { saida.replaceChildren(el('p', { class: 'nota erro' }, x.message)); } };
    alvo.replaceChildren(el('h2', {}, `Registros: ${L.linhas.length.toLocaleString('pt-BR')} linhas`), el('p', { class: 'fraco' }, 'Confira o que é cada coluna.'),
      el('div', { class: 'campos' }, [['caso', 'Código do caso'], ['atividade', 'Atividade'], ['inicio', 'Data e hora de início'], ['fim', 'Data e hora de fim'], ['pessoa', 'Quem fez']].map(([k, r]) => escolha(r, op, mapa[k] || '', (v) => (mapa[k] = v || null)))),
      el('p', { class: 'linha' },
        el('button', { type: 'button', class: 'principal', onclick: tenta(async (a) => {
          if ($('texto').value.trim() && !confirm('O mapa descoberto vira um processo novo neste projeto. Continuar?')) return;
          const r = DadosReais.descobrir(a, { cobertura: 0.8 }), texto = typeof r === 'string' ? r : r.texto, p = App.novoProcesso(App.P.projeto, 'Processo descoberto');
          App.processos.push(p);
          await App.abrirProcesso(p.id);
          $('texto').value = texto;
          if (!(await App.doTexto(true))) throw new Error('Não consegui desenhar o caminho encontrado.');
          usar(a, r.avisos);
        }) }, 'Desenhar pelos registros'),
        App.G.nos.length ? el('button', { type: 'button', onclick: tenta(async (a) => usar(a)) }, 'Só preencher os tempos deste mapa') : '',
        el('button', { type: 'button', onclick: App.desenhar.revisao }, 'Cancelar')), saida);
    alvo.scrollIntoView({ block: 'nearest' });
  }
  function usar(a, avisos = []) {
    const r = DadosReais.aplicar(a, App.G, App.dados());
    App.cen().dados = Extrair.completar(App.G, r.dados);
    App.salvar();
    App.pintar();
    const sobra = [...(avisos || []), ...(r.avisos || []).map((x) => (typeof x === 'string' ? x : x.texto || '')), ...(a.problemas || []).map((x) => (typeof x === 'string' ? x : x.texto || ''))].filter(Boolean);
    $('p-revisao').prepend(el('div', { class: 'nota' }, el('strong', {}, `${a.casos} casos lidos, ${r.casados.length} ${r.casados.length === 1 ? 'passo preenchido' : 'passos preenchidos'}. `), `Metade termina em até ${Tempo.curto(a.ciclo.mediana)}. `, r.semPar.atividades.length ? `Sem passo no mapa: ${r.semPar.atividades.slice(0, 6).join(', ')}. ` : '', 'Confira os tempos em Dados: tempo de sistema costuma incluir espera.', sobra.length ? el('ul', {}, sobra.slice(0, 8).map((x) => el('li', {}, x))) : ''));
  }
})();
