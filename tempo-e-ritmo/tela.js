(function () {
  'use strict';
  const { el, $, recado } = Base, R = Ritmo, CHAVE = 'tempo-e-ritmo';
  const numerados = ['tolerancia', 'disponivel', 'demanda'];
  let e = Base.ler(CHAVE);
  if (!e || !Array.isArray(e.etapas) || !e.etapas.length || !Array.isArray(e.ciclos)) e = comUmaEtapa();
  const crono = R.criarCronometro(() => performance.now(), () => Date.now());
  let sessao = null, travaTela = null, editando = null, fecharCelula = null;

  function comUmaEtapa() { return { ...R.novoEstado(), etapas: [{ id: 'e1', nome: '', ritmo: '100' }] }; }
  const temTrabalho = () => e.ciclos.length > 0 || e.etapas.some((x) => x.nome.trim()) || !!e.tarefa.trim();
  const nomeDa = (i) => e.etapas[i].nome.trim() || 'Etapa ' + (i + 1);
  function guardar() {
    const ok = Base.guardar(CHAVE, e);
    $('aviso').hidden = ok;
    if (!ok) $('aviso').textContent = 'O navegador não deixou guardar. Use "Baixar medição" antes de fechar esta página.';
  }

  /* ---- Preparar ---- */
  function marcarErro(campo, input) {
    const msg = R.erroDe(campo, input.value), id = 'erro-' + (input.id || input.dataset.id);
    input.setAttribute('aria-invalid', String(!!msg));
    $(id)?.remove();
    if (msg) (input.closest('.etapa') || input.parentElement).append(el('span', { class: 'msg', id, role: 'alert' }, msg));
  }
  function desenharEtapas() {
    $('etapas').replaceChildren(...e.etapas.map((x, i) => {
      const nome = el('input', { value: x.nome, maxlength: 80, autocomplete: 'off', oninput: () => { x.nome = nome.value; guardar(); } });
      const ritmo = el('input', { value: x.ritmo, inputmode: 'decimal', autocomplete: 'off', 'data-id': x.id, oninput: () => { x.ritmo = ritmo.value; marcarErro('ritmo', ritmo); guardar(); } });
      const mover = (d) => { [e.etapas[i], e.etapas[i + d]] = [e.etapas[i + d], e.etapas[i]]; guardar(); desenharEtapas(); $('etapas').children[i + d].querySelector(d < 0 ? '.sobe' : '.desce').focus(); };
      const linha = el('div', { class: 'etapa' },
        el('span', { class: 'n' }, i + 1), el('label', {}, 'Etapa', nome), el('label', {}, 'Ritmo', ritmo),
        el('div', { class: 'linha' },
          el('button', { type: 'button', class: 'sobe', disabled: i === 0, 'aria-label': 'Subir ' + nomeDa(i), onclick: () => mover(-1) }, '↑'),
          el('button', { type: 'button', class: 'desce', disabled: i === e.etapas.length - 1, 'aria-label': 'Descer ' + nomeDa(i), onclick: () => mover(1) }, '↓'),
          el('button', { type: 'button', class: 'perigo', 'aria-label': 'Tirar ' + nomeDa(i), onclick: () => tirarEtapa(i) }, 'Tirar')));
      if (R.erroDe('ritmo', x.ritmo)) queueMicrotask(() => marcarErro('ritmo', ritmo));
      return linha;
    }));
  }
  function tirarEtapa(i) {
    const id = e.etapas[i].id, n = e.ciclos.filter((c) => c[id]).length;
    if (n && !confirm(`Tirar "${nomeDa(i)}" e as ${n} medidas dela?`)) return;
    e.etapas.splice(i, 1);
    e.ciclos.forEach((c) => delete c[id]);
    e.ciclos = e.ciclos.filter((c) => Object.keys(c).length);
    if (!e.etapas.length) e.etapas = comUmaEtapa().etapas;
    guardar(); desenharEtapas();
    $('nova-etapa').focus();
  }
  function desenharPreparar() {
    for (const k of ['tarefa', 'unidade', ...numerados]) $(k).value = e[k];
    numerados.forEach((k) => marcarErro(k, $(k)));
    desenharEtapas();
  }
  for (const k of ['tarefa', 'unidade', ...numerados]) $(k).addEventListener('input', () => { e[k] = $(k).value; if (numerados.includes(k)) marcarErro(k, $(k)); guardar(); });
  $('nova-etapa').onclick = () => {
    if (e.etapas.length >= 60) return recado('O limite é 60 etapas.');
    e.etapas.push({ id: 'e' + (1 + Math.max(0, ...e.etapas.map((x) => Number(x.id.slice(1)) || 0))), nome: '', ritmo: '100' });
    guardar(); desenharEtapas();
    $('etapas').lastChild.querySelector('input').focus();
  };

  /* ---- Medir ---- */
  async function manterTelaAcesa(liga) {
    try {
      if (liga && !travaTela) travaTela = await navigator.wakeLock.request('screen');
      else if (!liga && travaTela) { await travaTela.release(); travaTela = null; }
    } catch { travaTela = null; /* navegador sem esse recurso: a medida continua certa, a tela só pode apagar */ }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && crono.estado === 'rodando') { travaTela = null; manterTelaAcesa(true); } });

  function tocar() {
    if (crono.estado === 'parado') {
      sessao = { etapa: 0, marcas: [] };
      editando = null;
      crono.comecar();
      manterTelaAcesa(true);
      requestAnimationFrame(andar);
    } else if (crono.estado === 'pausado') { crono.continuar(); requestAnimationFrame(andar); }
    else {
      const m = crono.marcar();
      if (m.ms < 100) { crono.devolver(m.ms); return; } // toque duplo sem querer
      const nome = nomeDa(sessao.etapa);
      R.registrar(e, sessao, m.ms);
      guardar();
      if (m.suspeita) recado(`O aparelho parou no meio de "${nome}". Confira essa medida na folha.`);
    }
    desenharMedir();
  }
  function andar() {
    $('relogio').textContent = R.curto(Math.floor(crono.decorrido() / 100) * 100);
    if (crono.estado === 'rodando') requestAnimationFrame(andar);
  }
  $('toque').onclick = tocar;
  $('pausar').onclick = () => { if (crono.estado === 'pausado') { crono.continuar(); requestAnimationFrame(andar); } else crono.pausar(); desenharMedir(); $('toque').focus(); };
  $('desfazer').onclick = () => { const ms = R.desfazer(e, sessao); if (ms) { crono.devolver(ms); guardar(); recado('Toque desfeito: o tempo voltou para ' + nomeDa(sessao.etapa) + '.'); } desenharMedir(); $('toque').focus(); };
  $('parar').onclick = () => { parar(); desenharMedir(); $('toque').focus(); };
  function parar() { crono.parar(); sessao = null; manterTelaAcesa(false); }

  // Espaço vale como o botão grande, menos quando a pessoa está num campo ou em outro botão.
  const espacoVale = (ev) => ev.code === 'Space' && !$('p-medir').hidden && (ev.target === $('toque') || !ev.target.closest('input, textarea, select, button, a'));
  document.addEventListener('keydown', (ev) => { if (!espacoVale(ev)) return; ev.preventDefault(); if (!ev.repeat) tocar(); });
  document.addEventListener('keyup', (ev) => { if (espacoVale(ev)) ev.preventDefault(); });

  function desenharMedir() {
    const st = crono.estado, ligado = st !== 'parado', vez = ligado ? sessao.etapa : -1, n = e.etapas.length;
    $('trilho').replaceChildren(...e.etapas.map((_, i) => el('i', { class: i === vez ? 'vez' : i < vez ? 'feita' : '' })));
    $('ciclo').textContent = ligado ? 'Ciclo ' + (e.ciclos.length + (vez === 0 ? 1 : 0)) + ', etapa ' + (vez + 1) + ' de ' + n : e.ciclos.length ? e.ciclos.length + (e.ciclos.length === 1 ? ' ciclo medido' : ' ciclos medidos') : 'Nenhum ciclo medido';
    $('agora').textContent = ligado ? nomeDa(vez) : e.tarefa.trim() || 'Pronto para medir';
    $('relogio').classList.toggle('parado', st !== 'rodando');
    if (!ligado) $('relogio').textContent = '0,0'; else andarUmaVez();
    $('toque').textContent = st === 'parado' ? 'Começar' : st === 'pausado' ? 'Continuar' : 'Etapa feita';
    $('depois').textContent = ligado ? 'Depois: ' + (vez + 1 < n ? nomeDa(vez + 1) : 'novo ciclo') : 'Toque no botão, ou na tecla espaço, ao fim de cada etapa.';
    $('pausar').disabled = !ligado; $('parar').disabled = !ligado; $('desfazer').disabled = !ligado || !sessao.marcas.length;
    $('pausar').textContent = st === 'pausado' ? 'Continuar' : 'Pausar';
    $('campos').disabled = ligado; $('travado').hidden = !ligado;
    desenharFolha();
  }
  function andarUmaVez() { $('relogio').textContent = R.curto(Math.floor(crono.decorrido() / 100) * 100); }

  /** Clicar noutra medida com uma aberta: guarda a aberta antes. Se ela perdesse o foco primeiro, a folha seria refeita no meio do clique e ele se perderia. */
  const cliqueNaFolha = (ciclo, acao) => ({
    onmousedown: (ev) => ev.preventDefault(),
    onclick: () => { if (fecharCelula && !fecharCelula(true)) return; const c = e.ciclos.indexOf(ciclo); if (c >= 0) acao(c); },
  });
  function desenharFolha() {
    fecharCelula = null;
    if (!e.ciclos.length) return $('folha').replaceChildren(el('div', { class: 'vazio' }, 'As medidas aparecem aqui, uma coluna por ciclo. Toque em qualquer uma para corrigir ou apagar.'));
    const ligado = crono.estado !== 'parado', calc = R.calcular(e), ultimo = e.ciclos.length - 1;
    const tabela = el('table', { class: 'folha' },
      el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Etapa'), el('th', { scope: 'col', class: 'media' }, 'Média'),
        e.ciclos.map((ciclo, c) => el('th', { scope: 'col' }, el('button', { type: 'button', disabled: ligado, 'aria-label': 'Apagar o ciclo ' + (c + 1), title: 'Apagar o ciclo ' + (c + 1), ...cliqueNaFolha(ciclo, apagarCiclo) }, 'C' + (c + 1)))))),
      el('tbody', {}, e.etapas.map((x, i) => el('tr', {}, el('th', { scope: 'row' }, nomeDa(i)),
        el('td', { class: 'media' }, calc.etapas[i].n ? R.curto(calc.etapas[i].observado) : '-'),
        e.ciclos.map((ciclo, c) => el('td', { class: sessao && c === ultimo && ciclo[x.id] ? 'nova' : '' }, celula(ciclo, c, x, i, ligado)))))));
    const caixa = el('div', { class: 'rolagem', tabindex: 0, role: 'region', 'aria-label': 'Medidas por ciclo' }, tabela);
    $('folha').replaceChildren(caixa, el('p', { class: 'fraco' }, ligado ? 'Pare o cronômetro para corrigir medidas.' : 'Tempos em segundos, ou minutos:segundos. Toque na medida para corrigir; deixe vazio para apagar. Toque em C1, C2... para apagar o ciclo.'));
    if (ligado) caixa.scrollLeft = caixa.scrollWidth;
    const campo = $('folha').querySelector('input');
    if (campo) { campo.focus(); campo.select(); }
  }
  function celula(ciclo, c, x, i, ligado) {
    const rotulo = `${nomeDa(i)}, ciclo ${c + 1}`, v = ciclo[x.id];
    if (editando?.c !== c || editando?.id !== x.id) return el('button', { type: 'button', disabled: ligado, 'aria-label': rotulo + ': ' + (v ? R.curto(v) : 'sem medida') + '. Corrigir', ...cliqueNaFolha(ciclo, (c) => { editando = { c, id: x.id }; desenharFolha(); }) }, v ? R.curto(v) : '-');
    const input = el('input', { value: v ? R.curto(v) : '', 'aria-label': rotulo + ', tempo', autocomplete: 'off' });
    let fechou = false;
    const fechar = (salvar) => {
      if (fechou) return true;
      if (salvar && input.value.trim() !== (v ? R.curto(v) : '')) {
        if (input.value.trim() === '') delete ciclo[x.id];
        else {
          const ms = R.lerTempo(input.value);
          if (Number.isNaN(ms)) { input.setAttribute('aria-invalid', 'true'); recado('Escreva o tempo assim: 42,5 ou 1:05,2. Deixe vazio para apagar.'); return false; }
          ciclo[x.id] = ms;
        }
        if (!Object.keys(ciclo).length) e.ciclos.splice(c, 1);
        guardar();
      }
      fechou = true; editando = null; desenharMedir();
      return true;
    };
    fecharCelula = fechar;
    input.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') fechar(true); else if (ev.key === 'Escape') fechar(false); });
    input.addEventListener('blur', () => setTimeout(() => input.isConnected && fechar(true)));
    return input;
  }
  function apagarCiclo(c) {
    if (!confirm(`Apagar o ciclo ${c + 1} inteiro?`)) return;
    e.ciclos.splice(c, 1); editando = null; guardar(); desenharMedir();
  }

  /* ---- Resultado ---- */
  function desenharResultado() {
    const r = R.calcular(e), medidas = r.etapas.filter((x) => x.padrao != null), un = e.unidade.trim() || 'unidade';
    if (!medidas.length) return $('resultado').replaceChildren(el('div', { class: 'vazio' }, 'Ainda não há medida. Cronometre pelo menos um ciclo na aba Medir, ou veja o exemplo.'));
    let titulo, sub;
    if (r.faltam.length) { titulo = 'Falta medir: ' + r.faltam.join(', ') + '.'; sub = 'O tempo da tarefa só sai com todas as etapas medidas.'; }
    else if (!r.total) { titulo = 'Falta acertar um campo.'; sub = 'Há um ritmo ou uma tolerância fora da faixa na aba Preparar.'; }
    else if (!r.takt) { titulo = `A tarefa leva ${R.extenso(r.total.padrao)}. A etapa mais demorada é ${r.gargalo.nome}.`; sub = 'Informe o tempo de trabalho e a demanda do dia, na aba Preparar, para saber se dá conta.'; }
    else if (r.passa) { titulo = `${r.gargalo.nome} segura o trabalho.`; sub = `Leva ${R.extenso(r.gargalo.padrao)}, e precisa sair uma ${un} a cada ${R.extenso(r.takt)}. Com uma pessoa em cada etapa, saem até ${Base.decimal(r.porDia, 0)} por dia; a demanda é ${e.demanda}.`.replace('uma ' + un, '1 ' + un); }
    else { titulo = 'Todas as etapas cabem no ritmo da demanda.'; sub = `A mais demorada é ${r.gargalo.nome}, com ${R.extenso(r.gargalo.padrao)}. Precisa sair 1 ${un} a cada ${R.extenso(r.takt)}.`; }

    const escala = Math.max(r.takt || 0, ...medidas.map((x) => x.padrao)) * 1.06, pct = (v) => (v / escala) * 100;
    const pos = r.takt ? pct(r.takt) : 0;
    const barras = el('div', { class: 'barras' + (r.takt ? '' : ' sem-takt'), style: `--takt:${pos}%` },
      r.takt && el('div', { class: 'takt-rotulo' }, el('div', {}), el('div', { class: 'trecho' + (pos > 50 ? ' vira' : '') }, el('span', {}, 'Takt: ' + R.extenso(r.takt))), el('div', {})),
      r.etapas.map((x) => {
        const dentro = x.padrao == null ? 0 : r.takt ? Math.min(x.padrao, r.takt) : x.padrao;
        return el('div', { class: 'barra' },
          el('div', { class: 'nome' }, x.nome, x === r.gargalo && el('div', {}, el('span', { class: 'selo' }, 'Gargalo'))),
          el('div', { class: 'trecho' }, el('div', { class: 'pista' }, el('b', { style: `width:${pct(dentro)}%` }), x.padrao > dentro && el('b', { class: 'passou', style: `width:${pct(x.padrao - dentro)}%` }))),
          el('div', { class: 'valor' }, x.padrao == null ? 'sem medida' : R.extenso(x.padrao)));
      }));
    const ficha = (nome, valor, texto) => el('div', {}, el('dt', {}, nome), el('dd', { class: 'v' }, valor), el('dd', { class: 'd' }, texto));
    const t = r.total, minimo = Math.min(...r.etapas.map((x) => x.n));
    $('resultado').replaceChildren(el('div', { class: 'bloco' },
      e.tarefa.trim() && el('p', { class: 'fraco', style: 'margin:0 0 4px' }, e.tarefa.trim()),
      el('p', { class: 'manchete' }, titulo), el('p', { class: 'sub' }, sub), barras,
      t && el('dl', { class: 'fichas' },
        ficha('Tempo observado', R.extenso(t.observado), 'A média do que o cronômetro marcou, somando as etapas.'),
        ficha('Takt time', r.takt ? R.extenso(r.takt) : '-', 'De quanto em quanto tempo precisa sair uma unidade: tempo do dia dividido pela demanda.'),
        ficha('Tempo normal', R.extenso(t.normal), 'O observado corrigido pelo ritmo, como se fosse feito num passo que dura o dia todo.'),
        ficha('Pessoas necessárias', r.pessoas ? Base.decimal(r.pessoas, 0) : '-', r.pessoas ? `Tempo padrão dividido pelo takt dá ${Base.decimal(r.pessoasExatas, 2)}, arredondado para cima. É o mínimo, com o trabalho bem dividido.` : 'Tempo padrão dividido pelo takt, arredondado para cima.'),
        ficha('Tempo padrão', R.extenso(t.padrao), `O normal mais ${Base.numero(e.tolerancia).toLocaleString('pt-BR')}% de folga para cansaço e necessidades. É o que se usa para planejar.`),
        ficha('Gargalo', R.extenso(r.gargalo.padrao), `${r.gargalo.nome}: a etapa mais demorada. Melhorar outra não aumenta o que sai no dia.`)),
      minimo < 5 && !r.faltam.length && el('p', { class: 'nota alerta' }, `Há etapa com só ${minimo} ${minimo === 1 ? 'medida' : 'medidas'}. Meça pelo menos 5 ciclos, e mais se os tempos variam muito.`)),
    el('div', { class: 'linha acoes nao-imprime' }, el('button', { type: 'button', class: 'principal', onclick: () => Base.baixar(Base.nomeArquivo(e.tarefa, 'medicao') + '.csv', R.planilha(e), 'text/csv;charset=utf-8') }, 'Baixar planilha'), el('button', { type: 'button', onclick: () => print() }, 'Imprimir')));
  }

  /* ---- Geral ---- */
  const abrirAba = Base.abas(document.querySelector('.abas'), (id) => { if (id === 'p-medir') desenharMedir(); if (id === 'p-resultado') desenharResultado(); });
  $('ir-medir').onclick = () => { abrirAba('p-medir'); $('toque').focus(); };
  $('ver-resultado').onclick = () => { abrirAba('p-resultado'); $('t-resultado').focus(); };
  function trocar(novo, aba) { parar(); editando = null; e = novo; guardar(); desenharPreparar(); desenharMedir(); abrirAba(aba); }
  $('exemplo').onclick = () => { if (!temTrabalho() || confirm('Trocar a sua medição pelo exemplo? O que está na tela será apagado.')) trocar(R.exemplo(), 'p-resultado'); };
  $('limpar').onclick = () => { if (confirm('Apagar etapas e medidas? Não dá para desfazer.')) { trocar(comUmaEtapa(), 'p-preparar'); Base.esquecer(CHAVE); } };
  $('salvar').onclick = () => Base.baixar(Base.nomeArquivo(e.tarefa, 'medicao') + '.json', JSON.stringify({ tipo: 'tempo-e-ritmo', ...e }, null, 1), 'application/json');
  $('abrir').onclick = () => $('arquivo').click();
  $('arquivo').onchange = async () => {
    const f = $('arquivo').files[0];
    $('arquivo').value = '';
    if (!f) return;
    try {
      const novo = R.lerArquivo(await f.text());
      if (!temTrabalho() || confirm('Trocar a medição da tela pela do arquivo?')) { trocar(novo, novo.ciclos.length ? 'p-resultado' : 'p-preparar'); recado('Medição aberta.'); }
    } catch (err) { recado(err.message); }
  };
  addEventListener('beforeunload', (ev) => { if (crono.estado !== 'parado') ev.preventDefault(); });

  desenharPreparar(); desenharMedir();
  abrirAba(e.ciclos.length ? 'p-resultado' : 'p-preparar');
})();
