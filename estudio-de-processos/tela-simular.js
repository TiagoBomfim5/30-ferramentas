/* Etapas Simular, Teste de carga e Comparar. */
(function () {
  'use strict';
  const { el, $, recado, decimal, moeda: real } = Base, App = globalThis.App, S = Motor.SEMANA;
  // Sem caso medido do começo ao fim (fila estourada ou período curto), custo por caso e divisão do tempo não têm medida.
  const moeda = (v) => (Number.isFinite(v) ? real(v) : 'sem dado');
  const pct = (v, c = 0) => (Number.isFinite(v) ? decimal(v * 100, c) + '%' : 'sem dado'), T = Tempo.curto;
  const qtd = (v) => (Number.isFinite(v) ? decimal(v, Math.abs(v) < 10 && !Number.isInteger(v) ? 1 : 0) : 'sem dado');
  const marca = (v) => decimal(v, Number.isInteger(v) ? 0 : 1);
  const margem = (m, f) => (Number.isFinite(m.margem) && m.margem > 0 ? `margem de ${f(m.margem)}` : '');
  const porId = (l) => (l || []).slice().sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const chave = (d, G = App.G) => JSON.stringify([porId(G.nos), porId(G.fluxos), porId(G.mensagens), d]);
  const exec = () => (App.dados().execucao ??= {});
  const limpos = (c = App.cen()) => Extrair.limpar(App.G, c.dados);
  const opcoes = (e = exec()) => ({ aquecimento: e.aquecimento ?? S, duracao: e.duracao ?? 5 * S, rodadas: e.rodadas ?? 10, semente: e.semente ?? 1, meta: e.meta || 0, fimDoTurno: e.fimDoTurno || 'pausa' });
  const guardado = (c = App.cen()) => { const x = App.resultados.get(c.id); return x && x.chave === chave(c.dados) ? x : null; };
  App.guardado = guardado; App.opcoes = opcoes;
  const tabela = (cab, linhas, classe = '') => el('div', { class: 'rolagem' }, el('table', { class: classe }, el('thead', {}, el('tr', {}, cab.map((c, i) => el('th', { scope: 'col', class: i ? 'num' : '' }, c)))), el('tbody', {}, linhas.map((l) => el('tr', {}, l.map((c, i) => (i ? el('td', { class: 'num' }, c) : el('th', { scope: 'row' }, c))))))));
  const uso = (v) => el('div', { class: 'uso' }, el('i', { style: `--v:${Math.min(100, Math.max(0, v * 100)) || 0}%;--c:var(${v > 0.95 ? '--erro' : v > 0.85 ? '--espera' : '--serie'})` }), el('span', {}, pct(v)));
  const vazioMapa = () => el('div', { class: 'vazio' }, el('p', {}, 'Primeiro desenhe o processo.'), el('button', { type: 'button', onclick: () => App.irPara('desenhar') }, 'Desenhar'));

  // ---------- Simular ----------
  App.desenhar.simular = () => {
    const p = $('p-simular');
    if (!App.G.nos.length) return void p.replaceChildren(el('div', { id: 'corrida' }, vazioMapa()));
    const e = exec(), o = opcoes(), sem = (v) => Base.decimal(v / S, 0), n = (r, min, max) => (s) => { const v = Base.numero(s); if (!Number.isInteger(v) || v < min || v > max) throw new Error(`De ${min} a ${max}.`); return v; };
    const muda = () => App.mudou();
    const corrida = el('section', { id: 'corrida', class: 'bloco' },
      el('div', { class: 'campos' },
        App.campo('Medir quantas semanas', sem(o.duracao - o.aquecimento), (s) => { e.duracao = n('', 1, 104)(s) * S + o.aquecimento; muda(); }, { extra: { inputmode: 'numeric' } }),
        App.campo('Semanas de aquecimento', sem(o.aquecimento), (s) => { const a = n('', 0, 52)(s) * S; e.duracao = o.duracao - o.aquecimento + a; e.aquecimento = a; muda(); }, { extra: { inputmode: 'numeric' } }),
        App.campo('Repetições', o.rodadas, (s) => { e.rodadas = n('', 1, 100)(s); muda(); }, { extra: { inputmode: 'numeric' } }),
        App.campo('Prazo prometido', o.meta ? Tempo.exato(o.meta) : '', (s) => { const x = Tempo.ler(s); if (x && x.tipo !== 'constante') throw new Error('Use um tempo só, como "2 dias".'); if (x) e.meta = x.valor; else delete e.meta; muda(); }, { extra: { placeholder: '2 dias' } }),
        App.escolha('No fim do expediente', [['pausa', 'continua no outro dia'], ['termina', 'termina o que começou']], o.fimDoTurno, (v) => { e.fimDoTurno = v; muda(); }),
        el('div', { class: 'campo' }, el('button', { type: 'button', class: 'principal', id: 'simular', onclick: rodar }, 'Simular'))),
      el('small', {}, 'O aquecimento enche o processo antes de começar a medir. Cada repetição sorteia uma sorte diferente, e a margem mostra quanto o resultado varia. O tempo médio só conta quem terminou no período: se os casos demoram dias, meça mais semanas para ele não sair menor que o real.'));
    const g = guardado();
    p.replaceChildren(corrida, el('div', { id: 'conclusoes', class: 'pilha' }), el('div', { id: 'detalhes', class: 'pilha' }));
    $('legenda-mapa').textContent = g ? '' : 'Simule para ver onde a fila se forma.';
    if (g) resultado(g); else if (App.resultados.has(App.cen().id)) $('conclusoes').append(el('p', { class: 'nota alerta' }, 'O desenho ou os dados mudaram. Simule de novo.'));
  };
  const SEM_MEDIDA = 'Chega muito mais do que a equipe dá conta: a fila passou de 50 mil casos antes de dar para medir. Ponha mais gente ou diminua o movimento.';
  const NOMES = { folga: 'Com folga', apertado: 'Apertado', saturado: 'Não dá conta' };
  async function rodar() {
    const erros = App.revisao().filter((x) => x.nivel === 'erro' && x.grupo === 'desenho');
    if (erros.length && !confirm(`O desenho tem ${erros.length} ${erros.length === 1 ? 'problema' : 'problemas'}. O primeiro: ${erros[0].texto}\n\nSimular mesmo assim? O resultado pode não valer.`)) return;
    const c = App.cen(), d = limpos(c), k = chave(c.dados), o = opcoes(), G = App.G;
    const x = await App.comProgresso($('conclusoes'), 'Simulando...', 'avaliar', [G, d, o]);
    if (!x) return;
    if (!x.r) return void $('conclusoes').replaceChildren(el('p', { class: 'nota alerta' }, SEM_MEDIDA));
    App.resultados.set(c.id, { chave: k, r: x.r, cap: x.cap, o });
    if (App.cen() === c && App.aba === 'simular') App.pintar();
  }
  App.simular = rodar;
  App.frases = (g) => Relatorio.frases(g.r, g.cap, App.G);
  const ROTULO = { gargalo: 'Gargalo', espera: 'Espera', folga: 'Folga', custo: 'Custo', alerta: 'Atenção' };

  // O sorteio nunca traz exatamente a média informada: diz as duas quando o número mostrado muda.
  const chegando = (r, cap) => { const a = qtd(r.chegam.media), b = cap && Number.isFinite(cap.chegam) ? qtd(cap.chegam) : a; return a === b ? `chegam ${a}` : `chegaram ${a} no sorteio, para ${b} informados`; };
  /** Marcas do eixo em semanas. O nome fica no começo de cada semana, igual à dica do gráfico. */
  const semanas = (dur) => ({ marcasX: Graficos.passos(dur / S, 5).filter((k) => Number.isInteger(k) && k * S < dur * 0.999).map((k) => k * S), fx: (v) => 'semana ' + (v / S + 1) });
  function resultado({ r, cap, o }) {
    const medida = (t, v, nota) => el('div', {}, el('dt', {}, t), el('dd', {}, el('span', { class: 'numerao' }, v), nota && el('small', {}, nota)));
    const fr = App.frases({ r, cap });
    $('conclusoes').replaceChildren(
      el('ul', { class: 'frases' }, fr.map((f) => el('li', { class: f.tipo }, el('b', {}, ROTULO[f.tipo] || 'Nota'), el('span', {}, f.texto)))),
      el('dl', { class: 'medidas' },
        medida('Tempo médio do começo ao fim', T(r.ciclo.media), margem(r.ciclo, T)),
        medida('9 em cada 10 terminam em até', T(r.p90.media), `metade em até ${T(r.mediana.media)}`),
        medida('Terminam por semana', qtd(r.terminam.media), chegando(r, cap)),
        medida('Em andamento ao mesmo tempo', qtd(r.wip.media), `pico de ${qtd(r.wipMax)}`),
        r.noPrazo ? medida('Dentro do prazo', pct(r.noPrazo.media), Number.isFinite(r.noPrazo.media) ? `prazo de ${T(o.meta)}` : `o prazo de ${T(o.meta)} é longo para o período: meça mais semanas`) : '',
        medida('Custo por caso', moeda(r.custoCaso.media), r.custoSemana.pago.media > 0 ? `equipe parada custa ${moeda(Math.max(0, r.custoSemana.pago.media - r.recursos.reduce((s, x) => s + x.custoUsado.media, 0)))} por semana` : 'informe o custo por hora da equipe')));
    calor(r);
    const maxH = r.histograma.length ? Math.max(...r.histograma.map((h) => h.q)) : 0, ultimo = r.histograma.length ? r.histograma[r.histograma.length - 1].ate : 0;
    const tar = App.G.nos.filter((n) => n.tipo === 'tarefa' && r.elementos[n.id]).map((n) => [n, r.elementos[n.id]]).sort((a, b) => b[1].fila.media - a[1].fila.media || b[1].servico.media - a[1].servico.media);
    const maxS = Math.max(...r.serie.map((x) => x[1]), 1);
    $('detalhes').replaceChildren(
      el('section', { class: 'bloco' }, el('h2', {}, 'Para onde vai o tempo de um caso'), Graficos.partes([['Trabalho', 'trabalho', '--trabalho'], ['Fila por pessoa ocupada', 'fila', '--fila'], ['Fora do expediente', 'fora', '--fora'], ['Espera combinada', 'espera', '--espera'], ['Esperando juntar caminhos', 'sinc', '--sinc']].map(([nome, k, cor]) => ({ nome, v: r.partes[k].media, cor, texto: T(r.partes[k].media) }))),
        el('p', { class: 'fraco' }, Number.isFinite(r.eficiencia) ? `De cada 100 minutos, ${decimal(r.eficiencia * 100, 0)} ${Math.round(r.eficiencia * 100) === 1 ? 'é' : 'são'} de trabalho. Quando há passos ao mesmo tempo, a soma das partes passa do tempo total.` : 'Nenhum caso que chegou no período medido terminou, então não dá para dividir o tempo. Ou chega mais do que a equipe aguenta, ou o período é curto para este processo: meça mais semanas.')),
      el('section', { class: 'bloco' }, el('h2', {}, 'Equipe'), tabela(['Equipe', 'Pessoas', 'Tempo ocupado', 'Fila média', 'Maior fila', 'Parte da fila total', 'Aguenta por semana', 'Custo por semana'], r.recursos.slice().sort((a, b) => b.uso.media - a.uso.media).map((x) => { const c = cap && cap.recursos.find((y) => y.id === x.id); return [x.nome, x.qtd, uso(x.uso.media), qtd(x.naFila.media), qtd(x.naFilaMax), pct(x.parteDaFila), c && Number.isFinite(c.porSemana) ? qtd(c.porSemana) + ' casos' : c && Number.isFinite(c.atendeTodos) ? `atende todos até ${qtd(c.atendeTodos)}` : 'não limita', moeda(x.custoPago.media)]; })), el('p', { class: 'fraco' }, 'A fila média conta o dia inteiro, com o expediente fechado também. A parte da fila total conta só a espera com a equipe trabalhando.'),
        el('p', { class: 'linha' }, el('button', { type: 'button', onclick: alavancas }, 'O que mais ajuda a acelerar?'), el('button', { type: 'button', onclick: dimensionar }, 'Quantas pessoas eu preciso?')), el('div', { id: 'perguntas', class: 'pilha' })),
      el('section', { class: 'bloco' }, el('h2', {}, 'Passos'), tabela(['Passo', 'Vezes por semana', 'Trabalho', 'Espera na fila', 'Pior espera', 'Fora do expediente', 'Na fila', 'Custo por semana'], tar.map(([n, x]) => [App.nome(n), qtd(x.vezes.media), T(x.servico.media), T(x.fila.media), T(x.filaMax), T(x.fora.media), qtd(x.naFila.media), moeda(x.custo.media)]))),
      el('div', { class: 'lado-a-lado' },
        el('section', { class: 'bloco' }, el('h2', {}, 'Quanto demora, caso a caso'), r.histograma.length ? Graficos.colunas({ titulo: 'Distribuição do tempo do começo ao fim', dados: r.histograma.map((h, i) => ({ ...h, dica: [`${decimal(h.q * 100, 1)}% dos casos`, i === r.histograma.length - 1 ? `mais de ${T(h.de)}` : `de ${T(h.de)} a ${T(h.ate)}`] })), marcasX: Graficos.passosTempo(ultimo, 5).filter((x) => x <= ultimo), fx: T, marcasY: Graficos.passos(maxH * 100, 3).map((x) => x / 100), fy: (v) => decimal(v * 100, 0) + '%', refs: o.meta ? [{ x: o.meta, texto: `prazo ${T(o.meta)}` }] : [{ x: r.p90.media, texto: `9 em cada 10: ${T(r.p90.media)}` }] }) : el('p', { class: 'fraco' }, 'Nenhum caso medido do começo ao fim.')),
        el('section', { class: 'bloco' }, el('h2', {}, 'Casos em andamento ao longo do tempo'), Graficos.linha({ titulo: 'Casos em andamento', pontos: r.serie.map(([t, v]) => [t, v, [`${qtd(v)} casos`, `semana ${Math.floor(t / S) + 1}, ${Tempo.DIAS[Math.floor((t % S) / 1440)].toLowerCase()}`]]), ...semanas(o.duracao), marcasY: Graficos.passos(maxS), fy: qtd, sombra: o.aquecimento ? { de: 0, ate: o.aquecimento, texto: 'aquecimento' } : null }))),
      Object.keys(r.fins).length > 1 ? el('section', { class: 'bloco' }, el('h2', {}, 'Como os casos terminam'), tabela(['Fim', 'Parte dos casos'], Object.entries(r.fins).map(([k, v]) => [Extrair.semTempo(k), pct(v, 1)]))) : '',
      r.avisos.length ? el('div', { class: 'nota alerta' }, el('strong', {}, 'O que a simulação assumiu'), el('ul', {}, r.avisos.slice(0, 12).map((a) => el('li', {}, a)))) : '',
      el('p', { class: 'linha' }, el('button', { type: 'button', onclick: () => App.irPara('carga') }, 'Fazer o teste de carga'), el('button', { type: 'button', onclick: () => Base.baixar(Base.nomeArquivo(App.P.nome + ' ' + App.cen().nome) + '.csv', Relatorio.csv(r, App.G), 'text/csv;charset=utf-8') }, 'Baixar tabelas (CSV)')));
  }
  // Pinta o próprio mapa: quanto mais laranja, mais da fila total está ali.
  const etiquetas = [], grossos = [];
  App.limparCalor = () => {
    if (!App.temMapa) return;
    const c = App.pega('canvas'), R = App.pega('elementRegistry');
    for (const i of etiquetas.splice(0)) try { App.pega('overlays').remove(i); } catch { /* já saiu com o desenho */ }
    for (const n of App.G.nos) if (R.get(n.id)) { for (let k = 0; k < 5; k++) c.removeMarker(n.id, 'calor-' + k); c.removeMarker(n.id, 'falta'); }
    for (const id of grossos.splice(0)) { const g = R.getGraphics(id); const p = g && g.querySelector('.djs-visual path'); if (p) p.style.strokeWidth = ''; }
  };
  function calor(r) {
    App.limparCalor();
    const c = App.pega('canvas'), R = App.pega('elementRegistry'), O = App.pega('overlays'), tarefas = App.G.nos.filter((n) => n.tipo === 'tarefa' && r.elementos[n.id] && R.get(n.id)), filaDe = (x) => (Number.isFinite(x.fila.media) ? x.fila.media : x.naFila.media >= 0.5 ? Infinity : 0), espera = Math.max(...tarefas.map((n) => filaDe(r.elementos[n.id])), 0), pior = espera < 0.5 ? 0 : Math.max(...tarefas.map((n) => r.elementos[n.id].parteDaFila || 0), 0);
    for (const n of tarefas) {
      const f = r.elementos[n.id].fila.media, q = r.elementos[n.id].parteDaFila || 0, k = !pior || q < pior * 0.02 ? 0 : Math.min(4, Math.max(1, Math.ceil((q / pior) * 4))), e = R.get(n.id);
      c.addMarker(n.id, 'calor-' + k);
      if (k) etiquetas.push(O.add(n.id, { position: { bottom: 4, left: e.width / 2 }, show: { minZoom: 0.35 }, html: el('div', { class: 'etiqueta' }, Number.isFinite(f) ? 'fila ' + T(f) : 'fila de ' + qtd(r.elementos[n.id].naFila.media) + ' casos') }));
    }
    const max = Math.max(...Object.values(r.fluxos).map((x) => x.media), 0);
    for (const f of App.G.fluxos) { const g = R.get(f.id) && R.getGraphics(f.id), p = g && g.querySelector('.djs-visual path'); if (p && max) { p.style.strokeWidth = (1.2 + 5 * (r.fluxos[f.id].media / max)).toFixed(1) + 'px'; grossos.push(f.id); } }
    $('legenda-mapa').textContent = !pior ? 'Quase não há fila neste cenário. A grossura da seta mostra quantos casos passam por ela.' : 'Quanto mais laranja, maior a parte da fila total que se forma naquele passo. A grossura da seta mostra quantos casos passam por ela.';
  }
  async function alavancas() {
    const x = await App.comProgresso($('perguntas'), 'Testando cada mudança...', 'alavancas', [App.G, limpos(), { ...opcoes(), rodadas: Math.min(10, opcoes().rodadas) }]);
    if (!x || !$('perguntas')) return;
    const uteis = x.lista.filter((l) => l.claro && l.ganho > 0);
    const cheio = x.estado === 'saturado', nome = (l) => (l.tipo === 'pessoa' ? `Mais uma pessoa em ${l.nome}` : `${Extrair.semTempo(l.nome)} 20% mais rápido`), custo = (l) => (l.tipo === 'pessoa' ? moeda(l.custoSemana) : 'depende da mudança'), criar = (l) => el('button', { type: 'button', onclick: () => cenarioCom(l) }, 'Criar cenário'), us = uteis.slice(0, 8);
    $('perguntas').replaceChildren(el('h3', {}, 'Uma mudança de cada vez'),
      cheio ? el('p', { class: 'nota alerta' }, `Hoje chega mais do que cabe: ${qtd(x.chegam)} por semana, e o processo aguenta ${qtd(x.limite)}. Enquanto a fila cresce, o tempo por caso engana. O que vale é quanto ele passa a aguentar.`) : '',
      !us.length ? el('p', { class: 'nota' }, cheio ? 'Nenhuma mudança sozinha aumenta o que o processo aguenta: há mais de uma equipe no limite. Mude duas coisas ao mesmo tempo em um cenário novo.' : x.estado === 'apertado' ? 'Nenhuma mudança isolada faz diferença clara no tempo, mas o processo já está apertado. Teste duas mudanças juntas em um cenário novo.' : 'Nenhuma mudança isolada faz diferença clara. O processo não está preso em uma equipe nem em um passo só.')
        : cheio ? tabela(['Mudança', 'Passa a aguentar por semana', 'Dá conta de hoje?', 'Custo a mais por semana', ''], us.map((l) => [nome(l), Number.isFinite(l.limite) ? qtd(l.limite) : 'sem limite', l.resolve ? 'Sim' : 'Ainda não', custo(l), criar(l)]))
          : tabela(['Mudança', 'O caso fica mais rápido em', 'Margem', 'Custo a mais por semana', ''], us.map((l) => [nome(l), T(l.ganho), T(l.margem), custo(l), criar(l)])),
      x.deFora ? el('p', { class: 'fraco' }, `Testei os 8 passos que mais pesam. ${x.deFora} ${x.deFora === 1 ? 'ficou' : 'ficaram'} de fora.`) : '');
  }
  function cenarioCom(l) {
    const d = Motor.mudar(App.dados(), l.tipo === 'pessoa' ? { recursos: { [l.id]: App.dados().recursos.find((r) => r.id === l.id).qtd + 1 } } : { tempos: { [l.id]: 0.8 } });
    novoCenario((l.tipo === 'pessoa' ? 'Mais um em ' + l.nome : Extrair.semTempo(l.nome) + ' mais rápido').slice(0, 60), d);
  }
  function novoCenario(nome, dados) { const c = { id: App.uid(), nome, dados }; App.P.cenarios.push(c); App.P.ativo = c.id; App.mudou(); recado(`Cenário "${nome}" criado. Simule para ver o resultado.`); }
  function dimensionar() {
    const o = opcoes();
    let parte = 90, prazo = o.meta || null;
    const saida = el('div', { class: 'pilha' });
    $('perguntas').replaceChildren(el('h3', {}, 'Equipe enxuta que cumpre o prazo'), el('div', { class: 'campos' },
      App.campo('Prazo', prazo ? Tempo.exato(prazo) : '', (s) => { const x = Tempo.ler(s); if (!x || x.tipo !== 'constante') throw new Error('Use um tempo, como "2 dias".'); prazo = x.valor; }, { extra: { placeholder: '2 dias' } }),
      App.campo('De cada 100 casos, quantos dentro do prazo', parte, (s) => { const v = Base.numero(s); if (!(v > 0 && v <= 100)) throw new Error('De 1 a 100.'); parte = v; }),
      el('div', { class: 'campo' }, el('button', { type: 'button', class: 'principal', onclick: async () => {
        if (!prazo) return recado('Informe o prazo.');
        const x = await App.comProgresso(saida, 'Procurando a equipe...', 'dimensionar', [App.G, limpos(), { ...o, rodadas: Math.min(5, o.rodadas), alvo: { minutos: prazo, parte: parte / 100 } }]);
        if (!x) return;
        if (x.possivel === false && !Number.isFinite(x.teto)) return void saida.replaceChildren(el('p', { class: 'nota alerta' }, 'Nenhum caso medido no período, então não dá para concluir. Meça mais semanas ou confira o movimento.'));
        if (x.possivel === false) return void saida.replaceChildren(el('p', { class: 'nota alerta' }, `Nem com gente sobrando: mesmo sem nenhuma fila, só ${pct(x.teto)} terminam em ${T(prazo)}. É preciso encurtar passos, esperas ou horários.`));
        if (x.possivel === null) return void saida.replaceChildren(el('p', { class: 'nota alerta' }, 'Não achei uma equipe com até 60 pessoas que cumpra. Confira os horários e os tempos.'));
        const hoje = Object.fromEntries(App.dados().recursos.map((r) => [r.id, r]));
        saida.replaceChildren(tabela(['Equipe', 'Hoje', 'Precisa'], Object.entries(x.equipe).map(([k, v]) => [hoje[k].nome, hoje[k].qtd, el('strong', { class: v > hoje[k].qtd ? 'pior' : v < hoje[k].qtd ? 'melhor' : '' }, v)])), el('p', {}, `Com essa equipe, ${pct(x.final.noPrazo.media)} terminam no prazo, e o custo da equipe fica em ${moeda(x.final.custoPago.media)} por semana. É uma equipe enxuta que cumpre; pode haver outra combinação parecida ou mais barata. Não prevê falta nem férias.`), ...x.desistem.map((k) => el('p', { class: 'nota alerta' }, `Em "${App.nome(App.G.nos.find((n) => n.id === k.id))}", ${pct(k.parte)} dos casos estouram o prazo e saem antes de terminar. Eles também contam como terminados no prazo.`)), el('p', {}, el('button', { type: 'button', onclick: () => { const d = Motor.mudar(App.dados(), { recursos: x.equipe }); d.execucao = { ...d.execucao, meta: prazo }; novoCenario(`Equipe para ${Tempo.exato(prazo)}`, d); } }, 'Criar cenário com esta equipe')));
      } }, 'Calcular'))), saida);
  }

  // ---------- Teste de carga ----------
  App.desenhar.carga = () => {
    const p = $('p-carga');
    if (!App.G.nos.length) return void p.replaceChildren(vazioMapa());
    const saida = el('div', { id: 'saida-carga', class: 'pilha' }), pico = { dia: 0, hora: 9, horas: 4, fator: 3 }, sp = el('div', { class: 'pilha' }), sf = el('div', { class: 'pilha' }), num = (min, max) => (s) => { const v = Base.numero(s); if (!(v >= min && v <= max)) throw new Error(`De ${String(min).replace('.', ',')} a ${max}.`); return v; };
    p.replaceChildren(
      el('section', { class: 'bloco' }, el('h2', {}, 'Até onde o processo aguenta'), el('p', { class: 'fraco' }, 'Aumenta a chegada de casos em degraus, até passar do limite, e mostra quando a fila dispara e quem trava primeiro.'), el('button', { type: 'button', class: 'principal', id: 'testar-carga', onclick: () => cargaRodar(saida) }, 'Testar a carga')), saida,
      el('section', { class: 'bloco' }, el('h2', {}, 'Dia de pico'), el('p', { class: 'fraco' }, 'Uma promoção ou véspera de feriado: quanto a fila cresce e quanto demora para voltar ao normal.'),
        el('div', { class: 'campos' }, App.escolha('Dia', Tempo.DIAS.map((d, i) => [i, d]), 0, (v) => (pico.dia = Number(v))), App.campo('Começa às', 9, (s) => (pico.hora = num(0, 23)(s))), App.campo('Dura quantas horas', 4, (s) => (pico.horas = num(1, 72)(s))), App.campo('Movimento vezes', 3, (s) => (pico.fator = num(1.1, 50)(s))), el('div', { class: 'campo' }, el('button', { type: 'button', onclick: () => picoRodar(sp, pico) }, 'Testar o pico'))), sp),
      el('section', { class: 'bloco' }, el('h2', {}, 'E se faltar alguém'), el('p', { class: 'fraco' }, 'Tira uma pessoa de cada equipe, uma equipe por vez, durante todo o período.'), el('button', { type: 'button', onclick: () => faltaRodar(sf) }, 'Testar as faltas'), sf));
    const g = guardado();
    if (g && g.carga) cargaMostrar(saida, g.carga);
  };
  async function cargaRodar(saida) {
    const c = App.cen(), d = limpos(c), k = chave(c.dados), o = { ...opcoes(), rodadas: Math.min(8, opcoes().rodadas) }, G = App.G;
    const x = await App.comProgresso(saida, 'Aumentando a carga...', 'carga', [G, d, o]);
    if (!x) return;
    const g = guardado(c) || (await (async () => { const v = await App.comProgresso(saida, 'Fechando a conta...', 'avaliar', [G, d, opcoes()]); if (!v || !v.r) return null; const n = { chave: k, r: v.r, cap: v.cap, o: opcoes() }; App.resultados.set(c.id, n); return n; })());
    if (g) g.carga = x;
    if (App.aba === 'carga' && App.cen() === c) cargaMostrar(saida, x);
  }
  const vezes = (f) => (Math.abs(f - 1) < 0.005 ? 'hoje' : f < 1 ? `${decimal((1 - f) * 100, 0)}% a menos` : `${decimal((f - 1) * 100, 0)}% a mais`);
  function cargaMostrar(saida, x) {
    const L = x.fatorLimite, K = x.capacidade, atual = x.pontos.find((p) => Math.abs(p.fator - 1) < 0.005), estoura = atual ? atual.estado === 'saturado' : L < 1, g = x.capacidade.recursos[0], hoje = K.chegam;
    // Com desistência, a fila aguenta mais do que a equipe atende: o número que importa é até onde ela atende todo mundo.
    const atende = K.semPerda < 1e9 ? `A equipe só atende todo mundo até cerca de ${qtd(K.semPerda)} casos por semana; acima disso, mais gente vai embora.` : 'Quanto mais movimento, mais gente vai embora: veja quantos desistem em cada passo, em Simular.';
    const perdeAntes = Number.isFinite(L) && L >= 1 && !estoura && K.desiste && !(K.semPerda >= 0.95 * L * hoje);
    const xs = x.pontos.map((p) => p.fator * hoje), refs = Number.isFinite(L) ? [{ x: L * hoje, texto: `limite: ${qtd(L * hoje)} por semana` }] : [], eixo = { marcasX: Graficos.passos(Math.max(...xs), 6).filter((v) => v <= Math.max(...xs) * 1.001), fx: marca, bolas: true, refs };
    const linha = (titulo, f, marcas, fy, dica) => Graficos.linha({ titulo, ...eixo, marcasY: marcas(Math.max(...x.pontos.map(f).filter(Number.isFinite), 1)), fy, pontos: x.pontos.filter((p) => Number.isFinite(f(p))).map((p) => [p.fator * hoje, f(p), [dica(p), `${qtd(p.fator * hoje)} chegam por semana (${vezes(p.fator)})`, NOMES[p.estado]], p.estado]) });
    saida.replaceChildren(
      el('ul', { class: 'frases' }, Number.isFinite(L) ? el('li', { class: estoura ? 'alerta' : 'gargalo' }, el('b', {}, estoura ? 'Atenção' : 'Limite'), el('span', {},
          estoura ? `Hoje já chega mais do que cabe: entram ${qtd(hoje)} por semana e ${g.nome} dá conta de ${qtd(g.porSemana)}. A fila só cresce.`
            : L < 1 ? `Hoje a fila não cresce sem parar só porque muita gente desiste antes de chegar a ${g.nome}. ${atende}`
            : perdeAntes ? `A fila só cresce sem parar acima de ${qtd(L * hoje)} casos por semana, mas porque quem espera demais desiste. ${atende}`
            : `O processo aguenta até ${qtd(g.porSemana)} casos por semana, ${decimal((L - 1) * 100, 0)}% a mais que hoje${K.extra ? ', contando a hora extra de quem termina o que começou' : ''}. Quem trava primeiro é ${g.nome}.`)) : el('li', {}, el('b', {}, 'Limite'), el('span', {}, K.desiste && !(K.semPerda >= 1e9) ? `A fila não cresce sem parar, porque quem espera demais desiste. ${atende}` : 'Nenhuma equipe limita este processo. Informe quem faz cada passo para achar o limite.')),
        Number.isFinite(L) && L > 1 && !estoura && !perdeAntes ? el('li', {}, el('b', {}, 'Na prática'), el('span', {}, `Perto do limite a fila dispara antes de travar. Para manter folga, planeje até ${qtd(g.porSemana * 0.85)} por semana, 85% do limite.${hoje > g.porSemana * 0.85 ? ` Hoje já chegam ${qtd(hoje)}: a folga acabou.` : ''}`)) : ''),
      el('div', { class: 'lado-a-lado' }, el('section', { class: 'bloco' }, el('h2', {}, '9 em cada 10 terminam em até'), linha('Tempo por demanda', (p) => p.p90.media, (m) => Graficos.passosTempo(m), T, (p) => T(p.p90.media)), el('p', { class: 'fraco' }, 'Chegada por semana')), el('section', { class: 'bloco' }, el('h2', {}, 'Casos em andamento'), linha('Casos em andamento por demanda', (p) => p.wip.media, (m) => Graficos.passos(m), marca, (p) => `${qtd(p.wip.media)} casos`), el('p', { class: 'fraco' }, 'Chegada por semana'))),
      el('section', { class: 'bloco' }, tabela(['Chegam por semana', 'Comparado a hoje', 'Situação', 'Terminam por semana', '9 em cada 10 em até', 'Em andamento', 'Mais ocupado'], x.pontos.map((p) => [qtd(p.fator * hoje), vezes(p.fator), el('span', { class: 'estado ' + p.estado }, NOMES[p.estado]), qtd(p.terminam.media), p.estado === 'saturado' ? 'cresce sem parar' : T(p.p90.media), qtd(p.wip.media), p.gargalo ? `${p.gargalo} (${pct(p.usoMax)})` : 'ninguém'])), el('p', { class: 'fraco' }, (x.pontos.some((p) => p.estado === 'saturado') ? 'Acima do limite, os tempos do gráfico dependem de quantas semanas foram medidas: a fila continuaria crescendo. ' : '') + 'O teste usa até 8 repetições por linha, então a linha de hoje pode variar um pouco do resultado em Simular.')),
      el('section', { class: 'bloco' }, el('h2', {}, 'Quanto cada equipe aguenta'), tabela(['Equipe', 'Pessoas', 'Trabalho por caso', 'Aguenta por semana', 'Já usa'], x.capacidade.recursos.map((r) => [r.nome, r.qtd, T(r.minutosPorCaso), Number.isFinite(r.porSemana) ? qtd(r.porSemana) : Number.isFinite(r.atendeTodos) ? `atende todos até ${qtd(r.atendeTodos)}` : 'não limita', uso(r.cargaTodos ?? r.carga)])), x.capacidade.recursos.some((r) => r.junto?.length) ? el('p', { class: 'fraco' }, 'Quando um passo pede gente junta, vale só o horário em que todos estão: ' + x.capacidade.recursos.filter((r) => r.junto?.length).map((r) => r.nome).join(', ') + '.') : ''));
  }
  /** Marcas do eixo em dias, no começo de cada dia. */
  const diasEixo = (c) => { const a = Math.ceil(c[0][0] / 1440 - 1e-9), b = Math.floor(c[c.length - 1][0] / 1440), pula = Math.max(1, Math.ceil((b - a + 1) / 8)); return { marcasX: Array.from({ length: Math.floor((b - a) / pula) + 1 }, (_, i) => (a + i * pula) * 1440), fx: (v) => { const d = Math.round(v / 1440); return pula === 1 ? ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'][d % 7] : 'dia ' + (d + 1); } }; };
  async function picoRodar(saida, pc) {
    const o = opcoes(), ini = o.aquecimento + pc.dia * 1440 + pc.hora * 60, duracao = Math.max(o.duracao, ini + 2 * S);
    const x = await App.comProgresso(saida, 'Simulando o pico...', 'pico', [App.G, limpos(), { ...o, duracao, rodadas: Math.max(20, o.rodadas), pico: { ini, fim: ini + pc.horas * 60, fator: pc.fator } }]);
    if (!x) return;
    saida.replaceChildren(el('dl', { class: 'medidas' }, [['A mais em andamento, no auge', `${qtd(x.topo)} casos`], ['Volta ao normal', !x.sentiu ? 'o pico quase não se sente' : x.volta == null ? 'não volta no período' : x.volta < 60 ? 'na mesma hora' : `${T(x.volta)} depois`], ['9 em cada 10 no período', T(x.com.p90.media), `sem o pico: ${T(x.base.p90.media)}`]].map(([t, v, n]) => el('div', {}, el('dt', {}, t), el('dd', {}, el('span', { class: 'numerao' }, v), n && el('small', {}, n))))),
      Graficos.linha({ titulo: 'Casos em andamento com o pico', pontos: x.curva.map(([t, v, b]) => [t, v, [`${qtd(v)} casos com o pico`, `${qtd(b)} sem o pico`]]), ...diasEixo(x.curva), marcasY: Graficos.passos(Math.max(...x.curva.map((k) => k[1]), 1)), fy: qtd, refs: [{ x: ini, texto: 'pico' }] }));
  }
  async function faltaRodar(saida) {
    const d = limpos(), o = opcoes(), us = d.recursos.filter((r) => Object.values(d.elementos).some((e) => (e.recursos || []).some((q) => q.id === r.id))), linhas = [];
    if (!us.length) return void saida.replaceChildren(el('p', { class: 'nota' }, 'Informe antes quem faz cada passo.'));
    const base = guardado()?.r || (await App.comProgresso(saida, 'Simulando a equipe completa...', 'simular', [App.G, d, o]));
    if (!base) return;
    for (const [i, r] of us.entries()) {
      const novo = Motor.mudar(d, { recursos: { [r.id]: r.qtd - 1 } });
      try { Motor.preparar(App.G, novo); } catch { linhas.push([r.nome, `${r.qtd} para ${r.qtd - 1}`, el('strong', { class: 'pior' }, 'O processo para'), '', '']); continue; }
      const x = await App.comProgresso(saida, `Tirando uma pessoa de ${r.nome} (${i + 1} de ${us.length})...`, 'avaliar', [App.G, novo, o]);
      if (!x) return;
      const cheia = x.r ? x.r.recursos.find((y) => y.id === r.id).uso.media : 1, vaza = x.estado === 'saturado';
      linhas.push([r.nome, `${r.qtd} para ${r.qtd - 1}`, el('span', { class: 'estado ' + x.estado }, NOMES[x.estado]), vaza ? 'cresce sem parar' : `${T(x.r.p90.media)} (era ${T(base.p90.media)})`, pct(cheia)]);
    }
    saida.replaceChildren(tabela(['Falta uma pessoa em', 'Pessoas', 'Situação', '9 em cada 10 em até', 'Ocupação de quem ficou'], linhas));
  }

  // ---------- Comparar ----------
  const marcados = new Set();
  App.desenhar.comparar = () => {
    const p = $('p-comparar'), todos = App.processos.filter((x) => x.projeto === App.P.projeto).flatMap((q) => q.cenarios.map((c) => ({ p: q, c, G: q === App.P ? App.G : q.grafo }))).filter((x) => x.G && x.G.nos.length);
    if (!todos.length) return void p.replaceChildren(vazioMapa());
    for (const id of marcados) if (!todos.some((x) => x.c.id === id)) marcados.delete(id);
    if (!marcados.size) for (const x of todos.filter((y) => y.p === App.P).slice(0, 4)) marcados.add(x.c.id);
    const saida = el('div', { id: 'saida-comparar', class: 'pilha' });
    p.replaceChildren(el('section', { class: 'bloco' }, el('h2', {}, 'Cenários deste projeto'), el('p', { class: 'fraco' }, 'O primeiro marcado é a referência. Cenários do mesmo mapa enfrentam os mesmos clientes e a mesma sorte, então a diferença vem da mudança.'),
      el('div', { class: 'rolagem' }, el('table', {}, el('tbody', {}, todos.map(({ p: q, c }) => el('tr', {}, el('td', {}, el('label', { class: 'marca' }, el('input', { type: 'checkbox', checked: marcados.has(c.id), onchange: (e) => (e.target.checked ? marcados.add(c.id) : marcados.delete(c.id)) }), `${q.nome}: ${c.nome}`)), el('td', {}, el('div', { class: 'linha fim' },
        el('button', { type: 'button', onclick: async () => { if (q !== App.P) await App.abrirProcesso(q.id); App.P.ativo = c.id; App.irPara('dados'); } }, 'Editar'),
        el('button', { type: 'button', onclick: () => { const n = prompt('Nome do cenário:', c.nome); if (n && n.trim()) { c.nome = n.trim().slice(0, 60); gravar(q); } } }, 'Renomear'),
        el('button', { type: 'button', class: 'perigo', disabled: q.cenarios.length < 2, onclick: () => { if (!confirm(`Excluir o cenário "${c.nome}"?`)) return; q.cenarios.splice(q.cenarios.indexOf(c), 1); if (q.ativo === c.id) q.ativo = q.cenarios[0].id; marcados.delete(c.id); gravar(q); } }, 'Excluir')))))))),
      el('p', {}, el('button', { type: 'button', class: 'principal', id: 'comparar-agora', onclick: () => compararRodar(saida, todos.filter((x) => marcados.has(x.c.id))) }, 'Comparar os marcados'))), saida);
    if (App.comparacaoValida()) compararMostrar(saida, App.comparacao.lista);
    else if (App.comparacao && App.comparacao.projeto === App.P.projeto) saida.append(el('p', { class: 'nota alerta' }, 'O desenho ou os dados mudaram depois da última comparação. Compare de novo.'));
  };
  /** A comparação guardada só vale enquanto nenhum dos cenários dela mudar. */
  App.comparacaoValida = () => { const x = App.comparacao; return !!x && x.projeto === App.P.projeto && x.marcas.every(([id, k]) => App.processos.some((q) => q.cenarios.some((c) => c.id === id && (q === App.P ? App.G : q.grafo) && chave(c.dados, q === App.P ? App.G : q.grafo) === k))); };
  const gravar = (q) => { if (q === App.P) App.salvar(); else App.gravarProcesso(q).catch(() => recado('Não consegui salvar.')); App.comparacao = null; App.pintar(); };
  async function compararRodar(saida, l) {
    if (l.length < 2) return recado('Marque pelo menos dois cenários.');
    if (l.length > 8) return recado('Compare até oito cenários por vez.');
    const o = opcoes(Extrair.sanear(l[0].c.dados).execucao), feitos = [], projeto = App.P.projeto, marcas = l.map((x) => [x.c.id, chave(x.c.dados, x.G)]);
    for (const [i, x] of l.entries()) {
      const r = await App.comProgresso(saida, `Simulando ${x.c.nome} (${i + 1} de ${l.length})...`, 'avaliar', [x.G, Extrair.limpar(x.G, x.c.dados), o]);
      if (!r) return;
      if (!r.r) return void saida.replaceChildren(el('p', { class: 'nota alerta' }, `Em "${x.c.nome}" chega muito mais do que a equipe dá conta, e não dá para medir. Ajuste esse cenário antes de comparar.`));
      feitos.push({ nome: x.p === l[0].p ? x.c.nome : `${x.p.nome}: ${x.c.nome}`, r: r.r, estado: r.estado });
    }
    App.comparacao = { projeto, lista: feitos, marcas };
    if (App.aba === 'comparar') compararMostrar(saida, feitos);
  }
  const MED = [['Tempo médio', 'ciclo', (r) => r.ciclo.media, T, -1], ['9 em cada 10 terminam em até', 'p90', (r) => r.p90.media, T, -1], ['Dentro do prazo', 'noPrazo', (r) => r.noPrazo?.media, pct, 1], ['Terminam por semana', 'terminam', (r) => r.terminam.media, qtd, 1], ['Custo por caso', 'custo', (r) => r.custoCaso.media, moeda, -1], ['Custo da equipe por semana', null, (r) => r.custoSemana.pago.media, moeda, -1], ['Em andamento ao mesmo tempo', null, (r) => r.wip.media, qtd, -1]];
  function compararMostrar(saida, l) {
    const b = l[0].r, dif = (v) => { const s = v > 0 ? '+' : ''; return s; };
    saida.replaceChildren(el('section', { class: 'bloco' }, el('h2', {}, 'Resultado lado a lado'), tabela(['', ...l.map((x) => x.nome)], MED.filter(([, , f]) => Number.isFinite(f(b))).map(([nome, k, f, fmt, bom]) => [nome, ...l.map((x, i) => {
      const v = f(x.r);
      if (!i) return fmt(v);
      const c = k ? Motor.comparar(b, x.r, k) : { media: v - f(b), clara: Math.abs(v - f(b)) > 1e-9 }, igual = Math.abs(c.media) < 1e-9;
      return el('div', {}, fmt(v), el('br'), el('small', { class: igual || !c.clara ? '' : c.media * bom > 0 ? 'melhor' : 'pior' }, igual ? 'igual' : !c.clara ? 'sem diferença clara' : dif(c.media) + (k === 'noPrazo' ? decimal(c.media * 100, 0) + ' pontos' : fmt(c.media))));
    })]).concat([['Mais ocupado', ...l.map((x) => { const u = x.r.recursos.slice().sort((p, q) => q.uso.media - p.uso.media)[0]; return u ? `${u.nome} (${pct(u.uso.media)})` : 'ninguém'; })], ['Situação', ...l.map((x) => { return el('span', { class: 'estado ' + x.estado }, NOMES[x.estado]); })]])),
      el('p', { class: 'fraco' }, '"Sem diferença clara" quer dizer que a mudança cabe na variação do acaso. Mais repetições deixam a comparação mais fina.')));
  }
})();
