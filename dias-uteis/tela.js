(function () {
  'use strict';
  const { el, $ } = Base, P = Prazos;
  const CHAVE = 'dias-uteis', NOMES_ABA = ['somar', 'contar', 'vencer'];
  const campos = ['nome', 'sInicio', 'sQuantos', 'sTipo', 'sSentido', 'sConta', 'cInicio', 'cFim', 'cConta', 'vDia', 'vVezes', 'vMes', 'vAno', 'modo', 'carnaval', 'corpus', 'folgaSabado'].map($);
  $('vMes').append(...P.MESES.map((m, k) => el('option', { value: k + 1 }, m)));
  const relogio = new Date(), HOJE = P.dia(relogio.getFullYear(), relogio.getMonth() + 1, relogio.getDate());
  const plural = (n, um, varios) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;

  let aba = 'somar', locais = [], editando = -1, anoLista = P.partes(HOJE).a, tudo = false, cal, saida = null, desenho = null, espera, avisou = false;

  // ---- campos ----
  const pegar = (c) => (c.type === 'checkbox' ? c.checked : c.value);
  const por = (c, v) => (c.type === 'checkbox' ? (c.checked = !!v) : (c.value = v));
  const PADRAO = { nome: '', sInicio: P.paraIso(HOJE), sQuantos: '', sTipo: 'uteis', sSentido: 'depois', sConta: false, cInicio: P.paraIso(HOJE), cFim: '', cConta: false, vDia: '', vVezes: '', vMes: String(P.partes(HOJE).m), vAno: String(P.partes(HOJE).a), modo: 'proximo', carnaval: false, corpus: false, folgaSabado: true };
  const EXEMPLO = { ...PADRAO, nome: 'Entrega do pedido (exemplo)', sInicio: '2026-12-22', sQuantos: '15', cInicio: '2027-01-01', cFim: '2027-03-31', vDia: '31', vVezes: '12', vMes: '1', vAno: '2027', carnaval: true, corpus: true };
  const LOCAL_EXEMPLO = { nome: 'Aniversário da cidade (exemplo)', data: '2027-01-12', todoAno: true };
  const estado = () => Object.fromEntries(campos.map((c) => [c.id, pegar(c)]));
  const escrever = (e) => campos.forEach((c) => { por(c, typeof e[c.id] === typeof PADRAO[c.id] ? e[c.id] : PADRAO[c.id]); if (c.tagName === 'SELECT' && !c.value) c.value = PADRAO[c.id]; });
  const igual = (m) => campos.every((c) => pegar(c) === m[c.id]);

  function reclamar(id, motivo) {
    const c = $(id);
    c.setAttribute('aria-invalid', 'true');
    c.setAttribute('aria-describedby', id + '-erro');
    if (!$(id + '-erro')) c.closest('label').append(el('span', { class: 'erro-campo', id: id + '-erro' }, motivo));
  }
  const perdoar = (dentro) => dentro.querySelectorAll('.erro-campo').forEach((e) => { const c = $(e.id.slice(0, -5)); c.removeAttribute('aria-invalid'); c.removeAttribute('aria-describedby'); e.remove(); });
  /** Vazio vira null. Escrito errado vira NaN e marca o campo. */
  function data(id) {
    const c = $(id);
    if (!c.value && !c.validity.badInput) return null;
    const n = P.deIso(c.value);
    if (n === null) { reclamar(id, 'Essa data não existe ou está incompleta.'); return NaN; }
    return n;
  }
  function inteiro(id) {
    const t = $(id).value.trim();
    if (!t) return null;
    if (/^\d{1,6}$/.test(t)) return Number(t);
    reclamar(id, 'Escreva só o número inteiro, como 15.');
    return NaN;
  }

  // ---- resposta ----
  const falar = (t) => { clearTimeout(espera); espera = setTimeout(() => ($('fala').textContent = t), 700); };
  function mostrar(no, s, d) {
    $('resultado').replaceChildren(no);
    saida = s || null;
    desenho = d || null;
    $('acoes').hidden = !s;
    falar(s ? s.fala : no.textContent);
    desenhar();
  }
  const vazio = (t) => mostrar(el('div', { class: 'vazio' }, t));
  const CORRIJA = 'Corrija o campo marcado para ver o resultado.';
  const nome = (reserva) => $('nome').value.trim() || reserva;
  const folhinha = (cabeca, numero, ...resto) => el('div', { class: 'folhinha' }, el('div', { class: 'cabeca' }, cabeca), el('div', { class: 'picote', 'aria-hidden': 'true' }), el('p', { class: 'numero' }, numero), resto);
  const conta = (l) => el('dl', { class: 'conta' }, l.map(([v, r]) => el('div', null, el('dt', null, r), el('dd', null, v.toLocaleString('pt-BR')))));
  function pulados(r) {
    const f = r.feriados.filter((x) => !x.emFolga), em = r.feriados.length - f.length, sab = !$('folgaSabado').checked;
    const nomes = f.slice(0, 6).map((x) => `${x.nome} (${P.br(x.data).slice(0, 5)})`).join(', ') + (f.length > 6 ? ` e mais ${f.length - 6}` : '');
    const partes = [r.folgas && plural(r.folgas, sab ? 'domingo' : 'dia de fim de semana', sab ? 'domingos' : 'dias de fim de semana'), f.length && `${plural(f.length, 'feriado', 'feriados')}: ${nomes}`].filter(Boolean);
    if (!partes.length && !em) return null;
    return (partes.length ? `Ficaram de fora ${partes.join(' e ')}. ` : '') + (em ? `${plural(em, 'feriado caiu', 'feriados caíram')} em dia de folga.` : '');
  }

  function verSomar() {
    const inicio = data('sInicio'), quantos = inteiro('sQuantos');
    if (Number.isNaN(inicio) || Number.isNaN(quantos)) return vazio(CORRIJA);
    if (inicio === null || quantos === null) return vazio('Escolha a data de partida e escreva quantos dias. O dia do prazo aparece aqui.');
    const tipo = $('sTipo').value, volta = $('sSentido').value === 'antes';
    const r = cal.somar({ inicio, quantos, tipo, volta, contaInicio: $('sConta').checked, modo: $('modo').value });
    if (!r.ok) { reclamar({ inicio: 'sInicio' }[r.campo] || 'sQuantos', r.motivo); return vazio(CORRIJA); }
    const p = P.partes(r.data), frase = `${plural(quantos, tipo === 'uteis' ? 'dia útil' : 'dia corrido', tipo === 'uteis' ? 'dias úteis' : 'dias corridos')} ${volta ? 'antes' : 'depois'} de ${P.br(inicio)}${$('sConta').checked && quantos ? ', contando o primeiro dia' : ''}`;
    const aviso = r.mudou ? `Cairia em ${P.br(r.nominal)}, ${r.motivo}. ${$('modo').value === 'anterior' ? 'Voltou para o dia útil anterior.' : 'Passou para o próximo dia útil.'}`
      : !cal.util(r.data) ? `Atenção: esse dia não é útil (${cal.porque(r.data)}).` : '';
    const p2 = pulados(r);
    mostrar(folhinha(`${P.MESES[p.m - 1]} de ${p.a}`, String(p.d).padStart(2, '0'), el('p', { class: 'semana' }, P.nomeSemana(r.data)), el('p', { class: 'porque' }, frase),
      aviso && el('p', { class: 'nota alerta' }, aviso),
      conta([[r.uteis, r.uteis === 1 ? 'dia útil no caminho' : 'dias úteis no caminho'], [r.corridos, r.corridos === 1 ? 'dia corrido' : 'dias corridos']]), p2 && el('p', { class: 'pulados' }, p2)),
    { fala: `${P.extenso(r.data)}. ${aviso}`, arquivo: 'prazo', texto: [nome('Prazo') + ': ' + P.extenso(r.data), frase + '.', aviso, p2],
      eventos: [{ data: r.data, titulo: nome('Prazo'), descricao: [frase + '.', aviso, 'Confira antes de confiar: prazo judicial e bancário têm regras próprias.'].filter(Boolean).join('\n'), chave: 'prazo-' + P.paraIso(inicio) + '-' + quantos + '-' + nome('') }] },
    { de: Math.min(inicio, r.data), ate: Math.max(inicio, r.data), inicio, fins: new Map([[r.data, 'prazo']]), volta, contaInicio: $('sConta').checked });
  }

  function verContar() {
    const inicio = data('cInicio'), fim = data('cFim');
    if (Number.isNaN(inicio) || Number.isNaN(fim)) return vazio(CORRIJA);
    if (inicio === null || fim === null) return vazio('Escolha as duas datas. A quantidade de dias úteis aparece aqui.');
    const r = cal.contar({ inicio, fim, contaInicio: $('cConta').checked });
    if (!r.ok) { reclamar(r.campo === 'inicio' ? 'cInicio' : 'cFim', r.motivo); return vazio(CORRIJA); }
    const frase = `de ${P.br(inicio)} a ${P.br(fim)}`, p2 = pulados(r), uteis = plural(r.uteis, 'dia útil', 'dias úteis');
    mostrar(folhinha(frase, r.uteis.toLocaleString('pt-BR'), el('p', { class: 'semana' }, r.uteis === 1 ? 'dia útil' : 'dias úteis'),
      el('p', { class: 'porque' }, $('cConta').checked ? 'O primeiro e o último dia entram na conta.' : 'O primeiro dia não entra na conta; o último entra.'),
      conta([[r.corridos, r.corridos === 1 ? 'dia corrido' : 'dias corridos'], [r.folgas, $('folgaSabado').checked ? 'em fim de semana' : 'em domingo'], [r.feriados.filter((f) => !f.emFolga).length, 'em feriado']]), p2 && el('p', { class: 'pulados' }, p2)),
    { fala: `${uteis} ${frase}, ${plural(r.corridos, 'dia corrido', 'dias corridos')}`, arquivo: 'data-final', texto: [`${nome('Período')}: ${uteis} ${frase}.`, plural(r.corridos, 'dia corrido', 'dias corridos') + '.', p2],
      eventos: [{ data: fim, titulo: nome('Data final'), descricao: `${uteis} ${frase}.`, chave: 'fim-' + P.paraIso(inicio) + '-' + nome('') }] },
    { de: inicio, ate: fim, inicio, fins: new Map([[fim, 'fim']]), contaInicio: $('cConta').checked });
  }

  function verVencer() {
    const diaDoMes = inteiro('vDia'), quantos = inteiro('vVezes'), ano = inteiro('vAno'), modo = $('modo').value;
    if ([diaDoMes, quantos, ano].some(Number.isNaN)) return vazio(CORRIJA);
    if ([diaDoMes, quantos, ano].includes(null)) return vazio('Escreva o dia do vencimento e por quantos meses. A lista aparece aqui.');
    const r = cal.vencimentos({ diaDoMes, ano, mes: Number($('vMes').value), quantos, modo });
    if (!r.ok) { reclamar({ dia: 'vDia', mes: 'vAno', vezes: 'vVezes' }[r.campo], r.motivo); return vazio(CORRIJA); }
    const mudam = r.lista.filter((v) => v.mudou).length, titulo = `${plural(quantos, 'vencimento', 'vencimentos')}, ${mudam ? plural(mudam, 'muda', 'mudam') + ' de dia' : 'nenhum muda de dia'}`;
    const porque = (v) => [v.mesCurto && 'mês sem dia ' + diaDoMes, v.mudou ? 'cairia em ' + v.motivo : !cal.util(v.data) && 'não é dia útil: ' + cal.porque(v.data)].filter(Boolean).join('; ');
    mostrar(el('div', { class: 'vence' }, el('p', { class: 'resumo-v' }, titulo), el('div', { class: 'rolagem', tabindex: '0', role: 'region', 'aria-label': 'Lista de vencimentos' }, el('table', null,
      el('thead', null, el('tr', null, ['', 'Vence', 'Pague em', 'Por quê'].map((t) => el('th', { scope: 'col' }, t || el('span', { class: 'so-leitor' }, 'Número'))))),
      el('tbody', null, r.lista.map((v) => el('tr', { class: v.mudou && 'mudou' }, el('td', { class: 'fraco' }, v.k), el('td', null, P.br(v.nominal)), el('td', null, el('b', null, P.br(v.data)), el('small', null, P.nomeSemana(v.data))), el('td', null, el('small', null, porque(v))))))))),
    { fala: titulo, arquivo: 'vencimentos', texto: [nome('Vencimentos') + ', ' + titulo + ':', ...r.lista.map((v) => `${v.k}. ${P.br(v.data)}, ${P.nomeSemana(v.data)}${v.mudou ? ` (era ${P.br(v.nominal)})` : ''}`)],
      eventos: r.lista.map((v) => ({ data: v.data, titulo: `${nome('Vencimento')} (${v.k} de ${quantos})`, descricao: v.mudou ? `Vencia em ${P.br(v.nominal)}, ${v.motivo}.` : '', chave: 'venc-' + P.paraIso(v.nominal) + '-' + nome('') })) },
    { de: r.lista[0].data, ate: r.lista[quantos - 1].data, fins: new Map(r.lista.map((v) => [v.data, 'vencimento'])), lista: true });
  }

  // ---- calendário ----
  const LETRAS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'], MESES_DE_UMA_VEZ = 12;
  function desenhar() {
    $('calendario').hidden = !desenho;
    if (!desenho) return;
    const d = desenho, a = P.partes(d.de), b = P.partes(d.ate), total = (b.a - a.a) * 12 + b.m - a.m + 1, ver = tudo ? total : Math.min(total, MESES_DE_UMA_VEZ);
    // Numera os dias úteis no sentido da conta, para a pessoa conferir com o dedo.
    const ordem = new Map();
    if (!d.lista) {
      const passo = d.volta ? -1 : 1, fim = d.volta ? d.de : d.ate;
      for (let n = d.inicio + (d.contaInicio ? 0 : passo), k = 0; d.volta ? n >= fim : n <= fim; n += passo) if (cal.util(n)) ordem.set(n, ++k);
    }
    const item = (classe, t) => el('span', null, el('i', { class: classe }), t);
    $('legenda').replaceChildren(...(d.lista ? [item('q-fim', 'Dia de pagar')] : [item('q-inicio', 'Começo'), item('q-conta', 'Dia útil, com a contagem'), item('q-fim', aba === 'somar' ? 'Prazo' : 'Data final')]), item('q-feriado', 'Feriado'));
    const casa = (n) => {
      if (n === null) return el('td');
      const f = cal.feriado(n), fim = d.fins.get(n), dentro = n >= d.de && n <= d.ate, k = ordem.get(n);
      const classe = fim ? 'q-fim' + (n === d.inicio ? ' q-inicio' : '') : f ? 'q-feriado' + (n === d.inicio ? ' q-inicio' : '') : [n === d.inicio && 'q-inicio', cal.folga(n) ? 'folga' : dentro && !d.lista && k ? 'q-conta' : n !== d.inicio && 'fora'].filter(Boolean).join(' ');
      const diz = [n === d.inicio && 'começo', fim, f && 'feriado, ' + f.nome].filter(Boolean).join(', ');
      return el('td', { class: classe, title: diz || (k ? `${k}º dia útil` : null) }, P.partes(n).d, el('small', null, k || ''), diz && el('span', { class: 'so-leitor' }, diz));
    };
    const quadros = Array.from({ length: ver }, (_, q) => {
      const t = a.m - 1 + q, ano = a.a + Math.floor(t / 12), m = (t % 12) + 1, fer = cal.doAno(ano).filter((f) => P.partes(f.data).m === m);
      return el('div', { class: 'mes' }, el('table', null, el('caption', null, `${P.MESES[m - 1]} de ${ano}`),
        el('thead', null, el('tr', null, LETRAS.map((l, s) => el('th', { scope: 'col', abbr: P.SEMANA[s] }, l)))),
        el('tbody', null, P.grade(ano, m).map((s) => el('tr', null, s.map(casa))))),
      fer.length > 0 && el('ul', null, fer.map((f) => el('li', null, el('b', null, P.partes(f.data).d), f.nome))));
    });
    $('meses').className = 'meses' + (ver <= 3 ? ' poucos' : '');
    $('meses').replaceChildren(...quadros);
    $('todos').hidden = total <= MESES_DE_UMA_VEZ;
    $('todos').textContent = tudo ? 'Mostrar só os primeiros 12 meses' : `Mostrar os ${total} meses`;
  }
  $('todos').addEventListener('click', () => { tudo = !tudo; desenhar(); });

  // ---- feriados locais ----
  function listarLocais() {
    $('locais').replaceChildren(...locais.map((f, k) => {
      const n = P.deIso(f.data);
      return el('li', null, el('span', null, f.nome, el('small', null, f.todoAno ? `todo ano em ${P.br(n).slice(0, 5)}` : `só em ${P.br(n)}`)),
        el('button', { type: 'button', 'aria-label': 'Editar ' + f.nome, onclick: () => editar(k) }, 'Editar'),
        el('button', { type: 'button', class: 'perigo', 'aria-label': 'Excluir ' + f.nome, onclick: () => { if (!confirm(`Excluir o feriado "${f.nome}"?`)) return; locais.splice(k, 1); editar(-1); mudou(); $('lNome').focus(); } }, 'Excluir'));
    }));
    if (!locais.length) $('locais').append(el('li', { class: 'fraco' }, 'Nenhum cadastrado. Consulte o calendário da prefeitura.'));
  }
  function editar(k) {
    editando = k;
    const f = locais[k] || { nome: '', data: '', todoAno: true };
    $('lNome').value = f.nome; $('lData').value = f.data; $('lTodo').checked = f.todoAno;
    $('lSalvar').textContent = k < 0 ? 'Adicionar feriado' : 'Salvar mudança';
    $('lCancelar').hidden = k < 0;
    perdoar($('f-local'));
    if (k >= 0) $('lNome').focus();
  }
  $('f-local').addEventListener('submit', (e) => {
    e.preventDefault();
    perdoar($('f-local'));
    const r = P.conferirLocal({ nome: $('lNome').value, data: $('lData').value, todoAno: $('lTodo').checked }, locais.filter((_, k) => k !== editando));
    if (!r.ok) { const id = r.campo === 'nome' ? 'lNome' : 'lData'; reclamar(id, r.motivo); return $(id).focus(); }
    if (editando < 0) locais.push(r.valor); else locais[editando] = r.valor;
    Base.recado(editando < 0 ? 'Feriado adicionado. A conta já mudou.' : 'Feriado alterado. A conta já mudou.');
    editar(-1);
    mudou();
  });
  $('lCancelar').addEventListener('click', () => editar(-1));

  function listarAno() {
    $('anoLista').textContent = anoLista;
    $('anoMenos').disabled = anoLista <= P.ANO_MIN;
    $('anoMais').disabled = anoLista >= P.ANO_MAX;
    $('listaAno').replaceChildren(...cal.doAno(anoLista).sort((x, y) => x.data - y.data).map((f) => el('li', null, el('b', null, P.br(f.data).slice(0, 5)), el('span', null, f.nome, el('small', null, P.nomeSemana(f.data) + { nacional: '', facultativo: ', ponto facultativo', local: ', local' }[f.tipo])))));
  }
  $('anoMenos').addEventListener('click', () => { anoLista--; listarAno(); });
  $('anoMais').addEventListener('click', () => { anoLista++; listarAno(); });

  // ---- levar embora ----
  function baixarAgenda(eventos, arquivo) {
    Base.baixar(arquivo + '.ics', P.ics(eventos, new Date().toISOString().replace(/[-:]|\.\d+/g, '')), 'text/calendar;charset=utf-8');
    Base.recado(`${plural(eventos.length, 'data', 'datas')} no arquivo. Abra ou importe na sua agenda.`);
  }
  $('agenda').addEventListener('click', () => baixarAgenda(saida.eventos, Base.nomeArquivo(nome(saida.arquivo), saida.arquivo)));
  $('agendaAno').addEventListener('click', () => baixarAgenda(cal.doAno(anoLista).map((f) => ({ data: f.data, titulo: f.nome, descricao: f.tipo === 'facultativo' ? 'Ponto facultativo.' : '', chave: 'feriado' })), 'feriados-' + anoLista));
  $('copiar').addEventListener('click', () => Base.copiar(saida.texto.filter(Boolean).join('\n'), 'Resultado copiado.'));

  // ---- estado ----
  function mudou() {
    perdoar(document.querySelector('.pedido'));
    cal = P.criar({ carnaval: $('carnaval').checked, corpus: $('corpus').checked, sabado: !$('folgaSabado').checked, locais });
    $('l-modo').hidden = aba === 'contar';
    ({ somar: verSomar, contar: verContar, vencer: verVencer })[aba]();
    listarLocais();
    listarAno();
    if (!Base.guardar(CHAVE, { campos: estado(), locais, aba, hoje: P.paraIso(HOJE) }) && !avisou) { avisou = true; Base.recado('O navegador não deixou guardar. Se fechar a página, os dados somem.'); }
  }
  const abrir = Base.abas(document.querySelector('.abas'), (id) => { aba = id.slice(2); tudo = false; mudou(); });
  campos.forEach((c) => c.addEventListener('input', () => {
    // O feriado inventado do exemplo não pode entrar na conta de verdade.
    const k = locais.findIndex((f) => f.nome === LOCAL_EXEMPLO.nome && f.data === LOCAL_EXEMPLO.data);
    if (k >= 0 && !igual(EXEMPLO)) { locais.splice(k, 1); editar(-1); Base.recado('Tirei o feriado inventado do exemplo.'); }
    mudou();
  }));
  $('exemplo').addEventListener('click', () => {
    if (!igual(PADRAO) && !igual(EXEMPLO) && !confirm('O exemplo vai trocar o que você preencheu. Seus feriados locais ficam. Continuar?')) return;
    escrever(EXEMPLO);
    if (!locais.length) locais.push({ ...LOCAL_EXEMPLO });
    anoLista = 2027;
    mudou();
  });
  $('limpar').addEventListener('click', () => {
    if ((!igual(PADRAO) || locais.length) && !confirm('Apagar tudo desta tela, inclusive os feriados que você cadastrou?')) return;
    escrever(PADRAO);
    locais = [];
    anoLista = P.partes(HOJE).a;
    editar(-1);
    abrir('p-somar');
    Base.esquecer(CHAVE);
  });

  const salvo = Base.ler(CHAVE);
  const antes = { ...PADRAO, ...(salvo && salvo.campos) };
  // Data que só estava lá por ser o "hoje" da última visita, sem conta feita, vira o hoje de agora.
  if (salvo && P.deIso(salvo.hoje) !== null) {
    const [ano, mes] = salvo.hoje.split('-');
    if (antes.sInicio === salvo.hoje && !antes.sQuantos) antes.sInicio = PADRAO.sInicio;
    if (antes.cInicio === salvo.hoje && !antes.cFim) antes.cInicio = PADRAO.cInicio;
    if (antes.vAno === ano && antes.vMes === String(Number(mes)) && !antes.vDia && !antes.vVezes) { antes.vAno = PADRAO.vAno; antes.vMes = PADRAO.vMes; }
  }
  escrever(antes);
  if (salvo && Array.isArray(salvo.locais)) for (const f of salvo.locais) { const r = P.conferirLocal(f || {}, locais); if (r.ok) locais.push(r.valor); }
  abrir('p-' + (salvo && NOMES_ABA.includes(salvo.aba) ? salvo.aba : 'somar'));
})();
