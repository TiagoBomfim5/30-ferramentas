(function () {
  'use strict';
  const { el, $ } = Base, J = Jantar, { ING } = J;
  const CHAVE = 'jantar', FOGAO = 'jantar:fogao', FILA = 'mercado:entrada', DE_SEMANA = 'Jantares da semana';
  const hoje = () => J.diaDe(new Date());
  const plural = (n, um, muitos) => `${n} ${n === 1 ? um : muitos}`;
  const maiuscula = (s) => s[0].toUpperCase() + s.slice(1);
  const minutos = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}`);
  const dataBr = (dia) => new Date(dia * 864e5).toLocaleDateString('pt-BR', { timeZone: 'UTC', day: '2-digit', month: '2-digit', year: 'numeric' });

  // ---- memória ----
  let noExemplo = false, soMemoria = false, estragado = false, estado;
  function carregar() {
    let bruto = null;
    try { bruto = localStorage.getItem('30f:' + CHAVE); } catch { return J.limpar(null); }
    if (bruto === null) return J.limpar(null);
    try { return J.limpar(JSON.parse(bruto)); } catch {
      // Guarda o texto estragado à parte: gravar por cima apagaria a única chance de recuperar.
      try { localStorage.setItem('30f:' + CHAVE + ':estragado', bruto); localStorage.removeItem('30f:' + CHAVE); } catch { /* sem espaço */ }
      estragado = true;
      return J.limpar(null);
    }
  }
  /** Lê de novo antes de mudar, para não apagar o que outra aba acabou de guardar. */
  function mudar(f, pintarTudo = true) {
    if (!noExemplo && !soMemoria) estado = carregar();
    if (!estado.desde) estado.desde = hoje();
    f(estado);
    estado = J.limpar(estado);
    if (!noExemplo) soMemoria = !Base.guardar(CHAVE, estado);
    if (pintarTudo) pintar();
  }
  estado = carregar();

  // ---- estado só desta visita ----
  const abertos = new Set(), naoDa = new Set(), somem = new Set(), trocadas = new Set();
  let despensaAberta = !Object.keys(estado.tem).length, quantas = { agora: 6, falta1: 4, falta2: 4 }, contas, ctx, avisoCompra = Object.keys(estado.compras).length > 0;
  let duvidas = [], rolagem = 0, trocandoRota = false, rota = { nome: 'hoje' }, escolhendo = false, pedindoSelecao = null;

  function marcarTem(ids, sim = true) {
    mudar((e) => { for (const id of ids) if (sim) { e.tem[id] = hoje(); delete e.compras[id]; } else { delete e.tem[id]; e.logo = e.logo.filter((x) => x !== id); } });
  }

  // ---- peças ----
  const ficha = (texto, ligada, onclick, mais = {}) => el('button', { type: 'button', class: 'ficha', 'aria-pressed': String(!!ligada), onclick, ...mais }, texto);
  const nota = (tipo, texto, ...botoes) => el('div', { class: 'nota ' + tipo }, el('p', null, texto), botoes.length && el('div', { class: 'linha' }, botoes));
  const botao = (texto, onclick, classe, mais) => el('button', { type: 'button', class: classe, onclick, ...mais }, texto);
  const ligacao = (r, texto) => el('a', { class: 'nome', href: '#receita/' + r.id }, texto || r.nome);
  const faltaTexto = (r) => [r.faltam.length === 1 ? 'Falta ' : 'Faltam ', J.juntarE(r.faltam.map((i) => J.curto(i.id)))].join('');
  const trocaTexto = (t) => `${J.curto(t.id)} no lugar de ${J.curto(t.orig)}`;
  const panelas = (r) => (r.eq.length ? J.juntarE(r.eq.map((e) => J.EQUIP[e].toLowerCase())) : 'sem fogo');
  const pessoasTexto = () => plural(estado.prefs.pessoas, 'pessoa', 'pessoas');
  const resolvida = (id) => (J.porId[id] ? contas.por.get(id) : null);
  function passador() {
    const n = estado.prefs.pessoas, muda = (d) => mudar((e) => { e.prefs.pessoas = Math.min(6, Math.max(1, n + d)); });
    return el('div', { class: 'passo-n' }, botao('-', () => muda(-1), null, { 'aria-label': 'Uma pessoa a menos', disabled: n <= 1, 'data-k': 'p-' }), el('output', { 'aria-live': 'polite' }, pessoasTexto()), botao('+', () => muda(1), null, { 'aria-label': 'Uma pessoa a mais', disabled: n >= 6, 'data-k': 'p+' }));
  }

  // ---- hoje: despensa ----
  function alternar(id) { marcarTem([id], !(id in estado.tem)); }
  function pintarDespensa() {
    const tem = Object.keys(estado.tem), lado = $('fichas');
    $('abre-despensa').textContent = despensaAberta ? 'Pronto' : 'Mudar';
    $('abre-despensa').setAttribute('aria-expanded', String(despensaAberta));
    const curta = !despensaAberta && estreita.matches;
    $('despensa').classList.toggle('curta', curta);
    $('despensa-dentro').hidden = curta;
    $('resumo-despensa').hidden = !curta;
    const filtros = textoFiltros();
    $('resumo-despensa').replaceChildren(el('p', null, tem.length ? `${plural(tem.length, 'coisa', 'coisas')}: ${tem.map(J.curto).join(', ')}.` : 'Nada marcado ainda.'), ctx.logo.size > 0 && el('p', null, el('span', { class: 'pega' }, `Usar logo: ${J.juntarE([...ctx.logo].map(J.curto))}`)) || '', filtros && el('p', null, `Filtros: ${filtros}.`) || '');
    lado.replaceChildren(...Object.entries(J.GRUPOS).map(([g, titulo]) => {
      const ids = Object.keys(ING).filter((id) => ING[id].g === g && !ING[id].sempre && !estado.sempre.includes(id));
      const aVista = ids.filter((id) => ING[id].comum || id in estado.tem || abertos.has(g)), resto = ids.length - aVista.length;
      return el('div', { role: 'group', 'aria-label': titulo }, el('p', { class: 'grupo' }, titulo), el('div', { class: 'fichas' },
        aVista.map((id) => ficha(ING[id].n.split(' (')[0], id in estado.tem, () => alternar(id), { 'data-k': 'f-' + id })),
        (resto > 0 || abertos.has(g)) && el('button', { type: 'button', class: 'ficha mais', 'data-k': 'm-' + g, 'aria-expanded': String(abertos.has(g)), onclick: () => { abertos.has(g) ? abertos.delete(g) : abertos.add(g); pintar(); } }, abertos.has(g) ? 'Mostrar menos' : `Mais ${resto}`)));
    }));
    const estraga = [...tem, ...estado.sempre].filter((id) => ING[id].dura && ING[id].dura <= 15 || estado.logo.includes(id)).sort((a, b) => ING[a].dura - ING[b].dura);
    $('logo').hidden = !estraga.length;
    $('logo').replaceChildren(el('h3', null, 'O que vai estragar logo?'), el('div', { class: 'fichas' }, estraga.map((id) => ficha(ING[id].n.split(' (')[0], estado.logo.includes(id), () => mudar((e) => { e.logo = e.logo.includes(id) ? e.logo.filter((x) => x !== id) : [...e.logo, id]; }), { 'data-k': 'l-' + id }))));
    const candidatos = Object.keys(ING).filter((id) => !ING[id].sempre && (ING[id].basico || ING[id].g === 'tempero' || ING[id].g === 'graos' && !ING[id].dura || estado.sempre.includes(id)));
    $('fichas-sempre').replaceChildren(...candidatos.map((id) => ficha(ING[id].n.split(' (')[0], estado.sempre.includes(id), () => mudar((e) => {
      if (e.sempre.includes(id)) { e.sempre = e.sempre.filter((x) => x !== id); e.logo = e.logo.filter((x) => x !== id || x in e.tem); } else e.sempre.push(id);
    }), { 'data-k': 's-' + id })));
    $('n-sempre').textContent = estado.sempre.length ? estado.sempre.slice(0, 3).map(J.curto).join(', ') + (estado.sempre.length > 3 ? ` e mais ${estado.sempre.length - 3}` : '') : 'nada';
  }
  function pintarDuvidas() {
    $('duvidas').replaceChildren(...duvidas.map((d, k) => el('div', { class: 'nota alerta' }, el('p', null, d.qual ? `Qual ${d.texto}? A fresca é crua e precisa cozinhar por completo; a calabresa costuma vir cozida e defumada.` : d.talvez.length ? `Não conheço "${d.texto}". Quis dizer:` : `Não conheço "${d.texto}". Nenhuma receita daqui usa.`),
      el('div', { class: 'fichas' }, d.talvez.map((id) => botao(ING[id].n, () => { duvidas.splice(k, 1); pintarDuvidas(); marcarTem([id]); $('escrever').focus(); }, 'ficha')), botao('Dispensar', () => { duvidas.splice(k, 1); pintarDuvidas(); $('escrever').focus(); }, 'ficha mais')))));
  }
  $('f-escrever').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const campo = $('escrever'), r = J.reconhecer(campo.value);
    if (!campo.value.trim()) { Base.recado('Escreva o que você tem, separado por vírgula.'); return; }
    duvidas = r.duvidas.map((d) => ({ ...d, talvez: d.talvez.length ? d.talvez : J.sugerir(d.texto, 3) }));
    campo.value = '';
    sugestoes();
    pintarDuvidas();
    if (!r.achados.length) return;
    const novos = r.achados.filter((id) => !(id in estado.tem) && !estado.sempre.includes(id)), jaSempre = r.achados.filter((id) => estado.sempre.includes(id));
    marcarTem(r.achados.filter((id) => !estado.sempre.includes(id)));
    Base.recado(novos.length ? `Marquei ${J.juntarE(novos.map(J.curto))}.` : jaSempre.length ? `${maiuscula(J.juntarE(jaSempre.map(J.curto)))} já está em "Sempre tenho".` : 'Já estava marcado.');
  });
  function sugestoes() {
    const v = $('escrever').value, pedaco = v.split(/[,;]/).at(-1), ids = J.sugerir(pedaco).filter((id) => !(id in estado.tem) && !estado.sempre.includes(id));
    $('sugestoes').hidden = !ids.length;
    $('sugestoes').replaceChildren(...ids.map((id) => botao('Pôr ' + J.curto(id), () => { $('escrever').value = v.slice(0, v.length - pedaco.length); sugestoes(); marcarTem([id]); $('escrever').focus(); }, 'ficha')));
  }
  $('escrever').addEventListener('input', sugestoes);
  $('abre-despensa').addEventListener('click', () => { despensaAberta = !despensaAberta; pintar(); });

  // ---- hoje: filtros ----
  const alternarEm = (campo, k) => mudar((e) => { e.prefs[campo] = e.prefs[campo].includes(k) ? e.prefs[campo].filter((x) => x !== k) : [...e.prefs[campo], k]; });
  const textoFiltros = () => { const p = estado.prefs; return [p.tempo && `até ${p.tempo} min`, p.tipo && 'só ' + J.TIPOS[p.tipo].toLowerCase(), ...p.evita.map((k) => 'sem ' + J.EVITAR[k].split(',')[0].toLowerCase()), ...p.semEq.map((k) => 'sem ' + J.EQUIP[k].toLowerCase())].filter(Boolean).join(', '); };
  function pintarFiltros() {
    const p = estado.prefs, um = (id, campo, ops) => $(id).replaceChildren(...ops.map(([v, t]) => ficha(t, p[campo] === v, () => mudar((e) => { e.prefs[campo] = v; }), { 'data-k': campo + v })));
    um('fi-tempo', 'tempo', [[0, 'Tanto faz'], [15, '15 min'], [30, '30 min'], [45, '45 min']]);
    um('fi-tipo', 'tipo', [['', 'Tanto faz'], ...Object.entries(J.TIPOS)]);
    $('fi-evita').replaceChildren(...Object.entries(J.EVITAR).map(([k, t]) => ficha(t, p.evita.includes(k), () => alternarEm('evita', k), { 'data-k': 'e-' + k })));
    $('fi-eq').replaceChildren(...['pressao', 'forno', 'liquidificador', 'cuscuzeira'].map((k) => ficha(J.EQUIP[k], p.semEq.includes(k), () => alternarEm('semEq', k), { 'data-k': 'q-' + k })));
    $('n-filtros').textContent = textoFiltros() || 'nenhum';
  }

  // ---- hoje: resultado ----
  function pedido(r, comBotao = true) {
    const mostraMotivo = !r.faltam.length || r.logo.length || r.recente;
    return el('div', { class: 'pedido' }, el('div', { class: 'tempo' }, String(r.min), el('small', null, 'min')),
      el('div', null, ligacao(r.rec), r.faltam.length > 0 && el('p', null, el('span', { class: 'pega' }, faltaTexto(r))), mostraMotivo && el('p', null, r.motivo), r.trocasVisiveis.length > 0 && el('p', null, 'Troca: ' + r.trocasVisiveis.map(trocaTexto).join('; '))),
      comBotao && r.faltam.length > 0 && botao('Pôr na lista', () => mandar(r), null, { 'aria-label': `Pôr ${J.juntarE(r.faltam.map((i) => J.curto(i.id)))} na Lista do mercado`, 'data-k': 'c-' + r.rec.id }));
  }
  const escolhidaHoje = () => {
    const s = estado.sorteio, id = s.dia === hoje() && s.ids.at(-1), base = contas.agora.length ? contas.agora : contas.falta1;
    return { sorteada: base.find((r) => r.rec.id === id) || null, primeira: base[0] || null };
  };
  function decidir() {
    const base = contas.agora.length ? contas.agora : contas.falta1, s = estado.sorteio.dia === hoje() ? estado.sorteio.ids : [], d = J.decidir(base, s);
    if (!d) { Base.recado('Marque o que você tem em casa primeiro.'); return; }
    mudar((e) => { e.sorteio = { dia: hoje(), ids: d.recomecou ? [d.r.rec.id] : [...s, d.r.rec.id] }; });
    if (d.recomecou && base.length > 1) Base.recado('Você já viu todas de hoje. Comecei de novo.');
    else if (d.soRecentes) Base.recado('Tudo o que dá para fazer você fez nesta semana. Sorteei assim mesmo.');
    if (estreita.matches) { despensaAberta = false; pintar(); }
    $('resultado').scrollIntoView({ block: 'start' });
  }
  function comanda() {
    const { sorteada, primeira } = escolhidaHoje(), r = sorteada || primeira;
    if (!r) return null;
    const so = contas.agora.length + (contas.agora.length ? 0 : contas.falta1.length);
    return el('div', null, el('div', { class: 'trilho' }), el('div', { class: 'comanda' },
      el('p', { class: 'selo' }, sorteada ? 'Decidido: hoje tem' : r.faltam.length ? 'Quase dá' : 'Melhor opção agora'),
      el('h2', null, ligacao(r.rec)),
      el('p', { class: 'dados' }, el('span', null, minutos(r.min)), el('span', null, pessoasTexto()), el('span', null, maiuscula(panelas(r)))),
      r.faltam.length > 0 && el('p', { class: 'motivo' }, el('span', { class: 'pega' }, faltaTexto(r))),
      el('p', { class: 'motivo' }, r.logo.length ? el('span', { class: 'pega' }, r.motivo) : r.motivo, r.trocasVisiveis.length > 0 && `. Troca: ${r.trocasVisiveis.map(trocaTexto).join('; ')}`, '.'),
      el('p', { class: 'itens' }, r.itens.filter((i) => i.estado !== 'pula' && !ING[i.id].sempre && i.id !== 'sal').map((i) => { const q = J.quantidade(i.id, i.q * estado.prefs.pessoas); return q.quanto === 'a gosto' ? q.nome.toLowerCase() : `${q.quanto} ${/^[\d/ e]+$/.test(q.quanto) ? '' : 'de '}${q.nome.toLowerCase()}`; }).join(' · ')),
      el('div', { class: 'linha acoes' }, el('a', { class: 'botao', href: '#receita/' + r.rec.id }, 'Ver receita'), botao('Cozinhar agora', () => comecar(r.rec.id), 'principal', { 'data-k': 'cozinhar' }), so > 1 && botao(sorteada ? 'Outra' : 'Decide por mim', decidir, null, { 'data-k': 'decide' }))), el('div', { class: 'serra' }));
  }
  function bloco(chave, titulo, regra, lista) {
    if (!lista.length) return [];
    const n = quantas[chave], vista = lista.slice(0, n);
    return [el('div', { class: 'topo-lista' }, el('h2', null, titulo)), regra && el('p', { class: 'regra' }, regra), el('div', { class: 'lista' }, vista.map((r) => pedido(r))),
      lista.length > n ? botao(`Ver mais ${Math.min(10, lista.length - n)}`, () => { quantas[chave] = n + 10; pintar(); }, 'ver-mais', { 'data-k': 'v-' + chave }) : el('div', { class: 'ver-mais' })];
  }
  function pintarResultado() {
    const { agora, falta1, falta2 } = contas, vazio = !Object.keys(estado.tem).length && !agora.length, c = vazio ? null : comanda(), util = J.maisUtil(falta1);
    $('comanda').replaceChildren(...[c || el('div', { class: 'vazio' }, vazio ? 'Toque no que você tem em casa. O jantar aparece aqui.' : contas.total ? 'Ainda não dá para fechar um jantar com o que está marcado. Marque mais alguma coisa.' : 'Nenhuma receita passa pelos seus filtros. Tire algum em "Tempo, restrições e panelas".')].filter(Boolean));
    const heroi = (escolhidaHoje().sorteada || escolhidaHoje().primeira)?.rec.id, sem = (l) => l.filter((r) => r.rec.id !== heroi);
    $('listas').replaceChildren(
      c && el('div', { class: 'topo-lista' }, el('p', { class: 'regra' }, 'Quantidade para'), passador()),
      ...bloco('agora', `Dá para fazer agora: ${agora.length}`, 'Primeiro o que usa o que vai estragar, depois o que aproveita mais do que você marcou e é mais rápido. O que você fez nos últimos 7 dias vai para o fim.', sem(agora)),
      ...bloco('falta1', `Falta só 1 coisa: ${falta1.length}`, util && `Com ${J.curto(util.id)} em casa, você libera mais ${util.n} jantares.`, vazio ? [] : sem(falta1)),
      ...(agora.length + falta1.length < 6 && !vazio ? bloco('falta2', `Faltam 2 coisas: ${falta2.length}`, null, sem(falta2)) : []));
    $('barra-baixo').replaceChildren(botao(agora.length ? `Ver ${plural(agora.length, 'jantar', 'jantares')}` : falta1.length && !vazio ? `Falta 1 coisa: ver ${falta1.length}` : 'Nada marcado', () => { despensaAberta = false; pintar(); scrollTo({ top: 0 }); $('resultado').focus({ preventScroll: true }); }, null, { disabled: vazio, 'data-k': 'b-ver' }), botao('Decide por mim', decidir, 'principal', { disabled: vazio || !(agora.length + falta1.length), 'data-k': 'b-decide' }));
    pintarBusca();
    pintarMemoria();
  }
  function achar(texto, max = 12) {
    const t = J.chato(texto);
    if (t.length < 2) return [];
    const lido = J.reconhecer(texto), ids = [...lido.achados, ...lido.duvidas.filter((d) => d.qual).flatMap((d) => d.talvez)];
    return J.receitas.filter((r) => J.chato(r.nome).includes(t) || ids.some((id) => r.ing.some((i) => i.id === id))).slice(0, max);
  }
  function pintarBusca() {
    const v = $('busca').value, l = achar(v);
    $('n-receitas').textContent = `${J.receitas.length} receitas`;
    $('achadas').replaceChildren(...l.map((r) => { const x = resolvida(r.id); return x ? pedido(x, false) : el('div', { class: 'pedido' }, el('div', { class: 'tempo' }, String(r.min), el('small', null, 'min')), el('div', null, ligacao(r), el('p', null, 'Fora dos seus filtros'))); }));
    if (v.trim().length > 1 && !l.length) $('achadas').replaceChildren(el('p', { class: 'fraco' }, 'Nada com esse nome.'));
  }
  $('busca').addEventListener('input', pintarBusca);

  // ---- memória na tela ----
  function pintarMemoria() {
    const f = [...estado.fiz].reverse(), esc = estado.escondidas;
    $('n-fiz').textContent = f.length ? `último: ${J.quando(hoje() - f[0].dia)}` : 'nada ainda';
    $('historico').replaceChildren(f.length ? el('div', null, f.slice(0, abertos.has('historico') ? 200 : 6).map((x) => el('div', { class: 'compra' }, el('div', null, ligacao(J.porId[x.id]), el('small', null, dataBr(x.dia))),
      botao('Tirar', () => mudar((e) => { e.fiz = e.fiz.filter((y) => y.id !== x.id || y.dia !== x.dia); }), null, { 'aria-label': `Tirar ${J.porId[x.id].nome} de ${dataBr(x.dia)}` }))),
    f.length > 6 && !abertos.has('historico') && botao(`Ver todos (${f.length})`, () => { abertos.add('historico'); pintar(); }, 'ver-mais')) : el('p', { class: 'fraco' }, 'Quando você tocar em "Fiz essa", o jantar aparece aqui e demora 7 dias para voltar a ser sugerido.'),
    esc.length > 0 && el('div', null, el('h3', null, 'Não sugerir'), el('div', { class: 'fichas' }, esc.map((id) => botao(`Voltar a sugerir ${J.porId[id].nome}`, () => mudar((e) => { e.escondidas = e.escondidas.filter((x) => x !== id); }), 'ficha')))));
    $('t-copia').textContent = estado.copia ? `Última cópia baixada ${J.quando(hoje() - estado.copia)}. Trazer uma cópia não apaga o que está aqui sem perguntar.` : 'A despensa e o histórico ficam só neste navegador. Baixe uma cópia de vez em quando.';
  }
  function baixarCopia() {
    if (noExemplo) { Base.recado('Isto é o exemplo. Saia dele para baixar a sua cópia.'); return; }
    mudar((e) => { e.copia = hoje(); });
    Base.baixar(`jantar-copia-${new Date().toLocaleDateString('sv-SE')}.json`, J.fazerCopia(estado), 'application/json');
  }
  $('baixar-copia').addEventListener('click', baixarCopia);
  $('trazer-copia').addEventListener('change', async (ev) => {
    const arq = ev.target.files[0];
    ev.target.value = '';
    if (!arq) return;
    if (arq.size > 3e6) { Base.recado('Arquivo grande demais para ser uma cópia daqui.'); return; }
    let r;
    try { r = J.lerCopia(await arq.text()); } catch { r = { ok: false, motivo: 'Não consegui ler o arquivo. Tente de novo.' }; }
    if (!r.ok) { Base.recado(r.motivo); return; }
    sairDoExemplo();
    const usar = (junta) => { mudar((e) => { const novo = junta ? J.juntar(e, r.dados) : r.dados; for (const k of Object.keys(e)) delete e[k]; Object.assign(e, novo); }); Base.recado(soMemoria ? 'A cópia abriu, mas o navegador não deixou guardar.' : 'Cópia trazida.'); };
    if (!J.temAlgo(estado)) { usar(false); return; }
    abrirDialogo('A cópia abriu', [el('p', null, `Ela tem ${plural(Object.keys(r.dados.tem).length, 'ingrediente', 'ingredientes')} e ${plural(r.dados.fiz.length, 'jantar feito', 'jantares feitos')}. O que fazer com o que já está aqui?`)],
      [['Juntar os dois', () => usar(true), 'principal'], ['Trocar tudo pela cópia', () => usar(false), 'perigo'], ['Cancelar', () => {}]]);
  });
  $('limpar').addEventListener('click', () => {
    if (noExemplo) { sairDoExemplo(); pintar(); return; }
    abrirDialogo('Apagar tudo?', [el('p', null, 'Some a despensa, o histórico, a semana e as restrições deste navegador. Não dá para desfazer. O que já foi para a Lista do mercado continua lá.')], [['Apagar tudo', () => {
      Base.esquecer(CHAVE); Base.esquecer(FOGAO); Base.esquecer(CHAVE + ':estragado');
      estado = J.limpar(null); fogao = null; relogios = []; despensaAberta = true; naoDa.clear(); avisoCompra = false; pintarRelogios(); pintar(); Base.recado('Tudo apagado.');
    }, 'perigo'], ['Cancelar', () => {}]]);
  });
  function abrirDialogo(titulo, corpo, botoes) {
    const d = $('fiz');
    d.replaceChildren(el('h2', { id: 't-fiz' }, titulo), ...corpo, el('div', { class: 'linha', style: 'margin-top:16px' }, botoes.map(([t, f, c]) => botao(t, () => { d.close(); f(); }, c))));
    if (!d.open) d.showModal();
  }

  // ---- lista do mercado ----
  /** Manda e lembra o que mandou, para perguntar depois se a pessoa comprou. */
  function mandarLinhas(linhas, de) {
    const envia = () => {
      const itens = J.paraMercado(linhas, noExemplo ? 'Exemplo do jantar' : de), atual = Base.ler(FILA, []);
      if (!Base.guardar(FILA, J.porNaFila(atual, itens))) { abrirDialogo('O navegador não deixou guardar', [el('p', null, 'A Lista do mercado não recebeu os itens. Copie e cole onde preferir.')], [['Copiar lista', () => copiarLinhas(linhas), 'principal'], ['Fechar', () => {}]]); return; }
      mudar((e) => { for (const l of linhas) e.compras[l.id] = hoje(); });
      avisoCompra = false;
      pedindoSelecao = null;
      abrirDialogo(plural(itens.length, 'item na Lista do mercado', 'itens na Lista do mercado'), [el('p', null, itens.map((i) => i.nome + (i.quantidade ? `: ${i.quantidade}` : '')).join('; ') + '.'), el('p', { class: 'fraco' }, 'Quando você voltar aqui, eu pergunto se comprou e já marco na despensa.')],
        [['Continuar aqui', () => {}, 'principal'], ['Abrir a Lista do mercado', () => { location.href = '../mercado/index.html'; }], ['Copiar', () => copiarLinhas(linhas)]]);
    };
    if (!noExemplo) { envia(); return; }
    abrirDialogo('Isto é o exemplo', [el('p', null, 'Estes itens são inventados. Quer mesmo pôr na sua Lista do mercado?')], [['Pôr assim mesmo', envia], ['Não', () => {}, 'principal']]);
  }
  const copiarLinhas = (linhas) => Base.copiar(J.paraMercado(linhas, '').map((i) => i.nome + (i.quantidade ? `: ${i.quantidade}` : '')).join('\n'), 'Lista copiada.');
  const mandar = (r) => mandarLinhas(J.somar([{ r, pessoas: estado.prefs.pessoas }]).faltam, `Jantar: ${r.rec.nome}`);

  // ---- receita ----
  function textoReceita(r) {
    const p = estado.prefs.pessoas;
    return [r.rec.nome, `${minutos(r.min)}, ${pessoasTexto()}`, '', ...r.itens.filter((i) => i.estado !== 'pula').map((i) => { const q = J.quantidade(i.id, i.q * p); return `- ${q.nome}: ${q.quanto}${q.perto ? ` (${q.perto})` : ''}`; }), '', ...J.passos(r).map((x, k) => `${k + 1}. ${x.partes.map((y) => y.t + (y.obs || '')).join('')}`)].join('\n');
  }
  const fala = (partes) => partes.map((p) => (p.ing ? [el('strong', null, p.t), p.obs && el('em', null, p.obs)] : p.min ? el('span', { class: 'tempo-dito' }, p.t) : p.t)).flat();
  function pintarReceita() {
    const id = rota.id, rec = J.porId[id], v = $('v-receita'), filtrada = !resolvida(id);
    // Fora dos filtros a receita abre do mesmo jeito, mas diz por quê.
    const r = resolvida(id) || J.resolver(rec, { ...ctx, evita: new Set(), semEq: new Set() }), n = estado.prefs.pessoas;
    const linha = (i) => {
      const q = J.quantidade(i.id, i.q * n);
      return el('li', { class: i.estado === 'pula' && 'nao' }, el('b', null, q.quanto), el('span', null, i.estado === 'falta' ? el('span', { class: 'pega' }, 'Falta: ', q.nome.toLowerCase()) : q.nome, i.op && el('small', null, i.evita ? 'deixe de fora: você não come' : i.estado === 'pula' ? 'opcional, pode pular' : 'opcional'), q.perto && el('small', null, 'perto de ' + q.perto),
        i.troca && el('small', null, `No lugar de ${J.curto(i.orig)}. ${i.troca.como}`), ING[i.id].nota && i.estado !== 'pula' && el('small', null, ING[i.id].nota)));
    };
    const naSemana = estado.semana.some((s) => s.id === id), contem = r.contem.map((a) => J.ALERGENOS[a].toLowerCase()), pode = r.podeTer.map((a) => J.ALERGENOS[a].toLowerCase()), levas = J.levas(r, n), vezes = estado.fiz.filter((f) => f.id === id);
    const motivoFora = filtrada && [...ctx.evita].some((e) => J.resolver(rec, { ...ctx, evita: new Set([e]), semEq: new Set() }) === null) ? 'Esta receita tem algo que você marcou em "Não como".' : 'Esta receita pede uma panela ou aparelho que você marcou que não tem.';
    v.replaceChildren(botao('Voltar', voltar, 'voltar', { id: 'voltar' }), el('div', { class: 'trilho' }), el('div', { class: 'comanda receita' },
      el('div', { class: 'largo' }, el('p', { class: 'selo' }, J.TIPOS[rec.tipo]), el('h2', { id: 't-receita', tabindex: '-1' }, rec.nome),
        el('p', { class: 'dados' }, el('span', null, minutos(r.min)), el('span', null, maiuscula(panelas(r))), vezes.length > 0 && el('span', null, `Você fez ${vezes.length === 1 ? 'uma vez' : vezes.length + ' vezes'}, a última ${J.quando(hoje() - vezes.at(-1).dia)}`)),
        filtrada && el('p', { class: 'nota erro', style: 'margin-top:12px' }, motivoFora),
        r.rotulo.length > 0 && !filtrada && el('p', { class: 'nota alerta', style: 'margin-top:12px' }, `Confira o rótulo de ${J.juntarE([...new Set(r.rotulo)].map(J.curto))}: algumas marcas têm o que você evita.`),
        el('div', { class: 'linha acoes' }, botao('Cozinhar passo a passo', () => comecar(id), 'principal'), botao('Fiz essa', () => fizEssa(r)), r.faltam.length > 0 && botao('Pôr o que falta na lista', () => mandar(r)),
          botao(naSemana ? 'Tirar da semana' : 'Pôr na semana', () => { if (!naSemana && estado.semana.length >= 7) { Base.recado('A semana já tem 7 jantares. Tire um antes.'); return; } mudar((e) => { e.semana = naSemana ? e.semana.filter((s) => s.id !== id) : [...e.semana, { id, feito: false }]; }); Base.recado(naSemana ? 'Tirei da semana.' : 'Está na semana.'); }, null, { 'data-k': 'na-semana' }))),
      el('div', null, el('div', { class: 'topo-lista' }, el('h3', null, 'Ingredientes'), passador()), el('ul', { class: 'ings' }, r.itens.map(linha)),
        el('p', { class: 'miudo' }, contem.length ? `Contém: ${contem.join(', ')}. ` : 'Nenhum alérgeno comum na lista de ingredientes. ', pode.length ? `Conforme a marca, pode ter: ${pode.join(', ')}. ` : '', 'Confira o rótulo.')),
      el('div', null, el('h3', null, 'Como fazer'), el('ol', { class: 'passos' }, J.passos(r).map((p) => el('li', null, el('div', null, fala(p.partes), p.avisos.map((a) => el('small', { class: 'fraco' }, a)))))),
        rec.com && el('p', { class: 'miudo' }, `Vai bem com ${rec.com}.`), rec.dica && el('p', { class: 'miudo' }, rec.dica), levas && el('p', { class: 'miudo' }, levas)),
      el('div', { class: 'largo linha', style: 'margin-top:20px' }, botao('Copiar receita', () => Base.copiar(textoReceita(r), 'Receita copiada.')),
        botao(estado.escondidas.includes(id) ? 'Voltar a sugerir' : 'Não sugerir mais', () => { const estava = estado.escondidas.includes(id); mudar((e) => { e.escondidas = estava ? e.escondidas.filter((x) => x !== id) : [...e.escondidas, id]; }); Base.recado(estava ? 'Volta a aparecer.' : 'Não aparece mais. Para desfazer, abra "Já fiz, cópia e limpeza".'); }, null, { 'data-k': 'esconde' }))), el('div', { class: 'serra' }));
  }
  function fizEssa(r) {
    const usados = [...new Set(r.itens.filter((i) => i.estado !== 'pula' && !ING[i.id].sempre).map((i) => i.id))].filter((id) => id in estado.tem || estado.sempre.includes(id)), acabou = new Set();
    const pelaLista = el('input', { type: 'checkbox', checked: true });
    const guardar = () => {
      const ids = [...acabou], d = hoje();
      mudar((e) => {
        if (!e.fiz.some((f) => f.id === r.rec.id && f.dia === d)) e.fiz.push({ id: r.rec.id, dia: d });
        for (const id of ids) delete e.tem[id];
        e.logo = e.logo.filter((x) => !acabou.has(x));
        e.sempre = e.sempre.filter((x) => !acabou.has(x));
        e.semana = e.semana.map((s) => (s.id === r.rec.id ? { ...s, feito: true } : s));
      });
      let aviso = 'Guardei. Ela volta a ser sugerida daqui a uma semana.';
      if (ids.length && pelaLista.checked && !noExemplo) {
        // Acabou o arroz pronto, mas tem o cru: não é compra.
        const comprar = [...new Set(ids.map((id) => ING[id].compra?.[0] || id))].filter((id) => !(id in estado.tem) && !estado.sempre.includes(id));
        if (comprar.length) {
          const ok = Base.guardar(FILA, J.porNaFila(Base.ler(FILA, []), comprar.map((id) => ({ nome: J.nomeCompra(id), quantidade: null, de: 'Acabou no jantar' }))));
          if (ok) mudar((e) => { for (const id of comprar) e.compras[id] = d; });
          avisoCompra = false;
          aviso = ok ? `Guardei. ${maiuscula(J.juntarE(comprar.map((id) => J.nomeCompra(id).toLowerCase())))} foi para a Lista do mercado.` : 'Guardei o jantar, mas a Lista do mercado não recebeu o que acabou.';
        }
      }
      apagarFogao();
      if (rota.nome !== 'hoje') location.hash = '#hoje';
      Base.recado(aviso);
    };
    abrirDialogo('Fiz essa. O que acabou?', [
      usados.length ? el('p', { class: 'fraco' }, 'Toque só no que terminou. Se nada acabou, é só guardar.') : el('p', { class: 'fraco' }, 'Nada desta receita estava na sua despensa.'),
      el('div', { class: 'fichas' }, usados.map((id) => { const b = ficha(ING[id].n.split(' (')[0], false, () => { acabou.has(id) ? acabou.delete(id) : acabou.add(id); b.setAttribute('aria-pressed', String(acabou.has(id))); }); return b; })),
      usados.length > 0 && !noExemplo && el('label', { class: 'marca' }, pelaLista, 'Pôr o que acabou na Lista do mercado')].filter(Boolean), [['Guardar', guardar, 'principal'], ['Cancelar', () => {}]]);
  }

  // ---- semana ----
  function pintarSemana() {
    const itens = estado.semana.map((s) => ({ ...s, rec: J.porId[s.id], r: resolvida(s.id) })), valem = itens.filter((i) => i.r && !i.feito), n = estado.prefs.pessoas;
    const soma = J.somar(valem.map((i) => ({ r: i.r, pessoas: n })));
    const extras = soma.usa.filter((l) => naoDa.has(l.id)), compras = [...soma.faltam];
    for (const x of extras) { const [id, q] = ING[x.id].compra ? [ING[x.id].compra[0], x.q * ING[x.id].compra[1]] : [x.id, x.q], ja = compras.find((c) => c.id === id); if (ja) compras[compras.indexOf(ja)] = { ...ja, q: ja.q + q }; else compras.push({ ...x, id, q }); }
    const completar = () => { const ids = J.montarSemana(ctx, 5, estado.semana.map((s) => s.id)); mudar((e) => { e.semana = ids.map((id) => e.semana.find((s) => s.id === id) || { id, feito: false }); }); };
    const trocar = (id) => {
      const ids = estado.semana.map((s) => s.id), k = ids.indexOf(id), fica = ids.filter((x) => x !== id), sem = { ...ctx, escondidas: new Set([...ctx.escondidas, id, ...trocadas]) };
      let novo = J.montarSemana(sem, fica.length + 1, fica).find((x) => !fica.includes(x));
      if (!novo) { trocadas.clear(); novo = J.montarSemana({ ...ctx, escondidas: new Set([...ctx.escondidas, id]) }, fica.length + 1, fica).find((x) => !fica.includes(x)); }
      if (!novo) { Base.recado('Não achei outra que passe pelos seus filtros.'); return; }
      trocadas.add(id);
      mudar((e) => { e.semana[k] = { id: novo, feito: false }; });
    };
    const feitas = itens.filter((i) => i.feito).length;
    const esquerda = el('div', { class: 'bloco' }, el('div', { class: 'cabeca' }, el('h2', null, itens.length ? `${plural(itens.length, 'jantar', 'jantares')} na semana` : 'Jantares da semana'), passador()),
      !itens.length && el('p', { class: 'fraco' }, 'Monte 5 jantares de uma vez. A escolha varia a carne, usa o que você já tem e compra pouco. Depois você troca o que não quiser.'),
      itens.map((i, k) => el('div', { class: 'vaga' + (i.feito ? ' feita' : '') }, el('b', null, String(k + 1)), el('div', null, ligacao(i.rec), el('p', { class: 'fraco' }, i.feito ? 'Feito.' : !i.r ? 'Fora dos seus filtros: não entra na lista.' : [minutos(i.r.min), i.r.faltam.length ? faltaTexto(i.r).toLowerCase() : 'você tem tudo'].join(', ')),
        el('div', { class: 'linha' }, !i.feito && botao('Trocar', () => trocar(i.id), null, { 'aria-label': 'Trocar ' + i.rec.nome, 'data-k': 't-' + k }), botao('Tirar', () => mudar((e) => { e.semana = e.semana.filter((s) => s.id !== i.id); }), null, { 'aria-label': 'Tirar ' + i.rec.nome, 'data-k': 'r-' + k }))))),
      el('div', { class: 'linha', style: 'margin-top:16px' }, itens.length < 5 && botao(itens.length ? `Completar até 5` : 'Montar 5 jantares', completar, 'principal', { 'data-k': 'montar' }), itens.length < 7 && botao(escolhendo ? 'Fechar' : 'Escolher uma', () => { escolhendo = !escolhendo; pintar(); $('busca-semana')?.focus(); }, null, { 'aria-expanded': String(escolhendo), 'data-k': 'escolher' }),
        feitas > 0 && botao('Tirar os feitos', () => mudar((e) => { e.semana = e.semana.filter((s) => !s.feito); })), itens.length > 0 && botao('Recomeçar', () => { const antes = estado.semana; mudar((e) => { e.semana = []; }); naoDa.clear(); abrirDialogo('Semana vazia', [el('p', null, 'Tirei todos os jantares da semana.')], [['Certo', () => {}, 'principal'], ['Desfazer', () => mudar((e) => { e.semana = antes; })]]); })),
      escolhendo && el('div', { style: 'margin-top:14px' }, el('label', { for: 'busca-semana' }, 'Nome ou ingrediente'), el('input', { id: 'busca-semana', type: 'search', autocomplete: 'off', maxlength: '60', oninput: listarEscolha }), el('div', { id: 'escolha', class: 'lista' })));
    const linhaCompra = (l) => el('div', { class: 'compra' }, el('div', null, el('strong', null, J.nomeCompra(l.id)), J.quantoComprar(l.id, l.q) ? `: ${J.quantoComprar(l.id, l.q)}` : '', el('small', null, l.de.join(', '))), naoDa.has(l.id) || extras.some((x) => (ING[x.id].compra?.[0] || x.id) === l.id) ? botao('Tirar', () => { for (const x of extras) if ((ING[x.id].compra?.[0] || x.id) === l.id) naoDa.delete(x.id); pintar(); }) : botao('Já tenho', () => marcarTem([l.id]), null, { 'aria-label': `Já tenho ${J.curto(l.id)}`, 'data-k': 'j-' + l.id }));
    const usa = soma.usa.filter((l) => !naoDa.has(l.id) && ING[l.id].u !== 'pitada').sort((a, b) => Number(estado.sempre.includes(a.id)) - Number(estado.sempre.includes(b.id)));
    const direita = !valem.length ? el('div', { class: 'vazio' }, itens.length ? 'Tudo feito. Monte a próxima semana.' : 'A lista de compras aparece aqui, já somada.') : el('div', { class: 'pilha' }, el('div', { class: 'bloco' }, el('h2', null, compras.length ? `Falta comprar: ${plural(compras.length, 'item', 'itens')}` : 'Você já tem tudo'),
      compras.map(linhaCompra), compras.length > 0 && el('div', { class: 'linha', style: 'margin-top:14px' }, botao('Pôr na Lista do mercado', () => mandarLinhas(compras, DE_SEMANA), 'principal', { 'data-k': 'mandar' }), botao('Copiar lista', () => copiarLinhas(compras)))),
    usa.length > 0 && el('details', { class: 'bloco', open: abertos.has('usa'), ontoggle: (ev) => { ev.target.open ? abertos.add('usa') : abertos.delete('usa'); } }, el('summary', null, el('span', null, 'Confira se o que você tem dá'), el('small', null, plural(usa.length, 'item', 'itens'))), el('p', { class: 'fraco' }, 'A despensa sabe o que você tem, não quanto. Este é o total que a semana usa.'),
      usa.map((l) => { const q = J.quantidade(l.id, l.q); return el('div', { class: 'compra' }, el('div', null, el('strong', null, q.nome), `: ${q.quanto}`, q.perto && el('small', null, 'perto de ' + q.perto)), botao('Não dá', () => { naoDa.add(l.id); pintar(); }, null, { 'aria-label': `Não dá: pôr ${J.curto(l.id)} na lista` })); })));
    const busca = $('busca-semana')?.value || '';
    $('v-semana').replaceChildren(esquerda, direita);
    if (escolhendo) { $('busca-semana').value = busca; listarEscolha(); }
  }
  function listarEscolha() {
    const v = $('busca-semana').value, l = v.trim().length > 1 ? achar(v, 20) : [...contas.agora, ...contas.falta1].slice(0, 8).map((r) => r.rec);
    $('escolha').replaceChildren(...l.filter((r) => !estado.semana.some((s) => s.id === r.id)).map((r) => { const x = resolvida(r.id); return el('div', { class: 'compra' }, el('div', null, el('strong', null, r.nome), el('small', null, x ? `${minutos(x.min)}, ${x.faltam.length ? faltaTexto(x).toLowerCase() : 'você tem tudo'}` : 'fora dos seus filtros')),
      botao('Pôr', () => { if (estado.semana.length >= 7) return; escolhendo = estado.semana.length < 4; mudar((e) => { e.semana.push({ id: r.id, feito: false }); }); }, null, { 'aria-label': 'Pôr ' + r.nome })); }));
    if (!$('escolha').children.length) $('escolha').append(el('p', { class: 'fraco' }, v ? 'Nada com esse nome.' : 'Escreva para procurar.'));
  }

  // ---- fogão: passo a passo ----
  let fogao = null, relogios = [], trava = null, pedindoTrava = false, som = null, apito = null, tique = null;
  /** Guarda onde a pessoa está: se a tela apagar ou a página recarregar, volta no mesmo passo e o tempo não se perde. */
  function lerFogao() {
    const f = Base.ler(FOGAO), agora = Date.now();
    if (!f || !J.porId[f.id] || !Number.isInteger(f.passo) || f.passo < 0 || !(agora - f.em < 6 * 36e5) || f.em > agora + 6e4) return;
    fogao = { id: f.id, passo: f.passo, em: f.em };
    relogios = (Array.isArray(f.relogios) ? f.relogios : []).filter((t) => t && Number.isFinite(t.fim) && Number.isInteger(t.min) && t.min > 0 && agora - t.fim < 36e5 && t.fim - agora < 36e5 * 3).slice(0, 6).map((t) => ({ fim: t.fim, min: t.min, nome: String(t.nome || '').slice(0, 60), tocou: agora - t.fim > 5000 }));
  }
  const guardarFogao = () => { if (noExemplo) return; if (fogao) Base.guardar(FOGAO, { ...fogao, em: Date.now(), relogios }); else Base.esquecer(FOGAO); };
  function apagarFogao() { fogao = null; relogios = []; guardarFogao(); pintarRelogios(); }
  function comecar(id) {
    if (fogao?.id !== id) fogao = { id, passo: 0 };
    guardarFogao();
    location.hash = '#cozinhar/' + id;
  }
  async function manterAcesa(sim) {
    try {
      if (sim && !trava && !pedindoTrava && navigator.wakeLock) { pedindoTrava = true; trava = await navigator.wakeLock.request('screen').finally(() => (pedindoTrava = false)); trava.addEventListener('release', () => (trava = null)); if (rota.nome !== 'cozinhar') manterAcesa(false); }
      else if (!sim && trava) { const t = trava; trava = null; await t.release(); }
    } catch { trava = null; }
    if (rota.nome === 'cozinhar') $('sem-trava')?.toggleAttribute('hidden', !!trava);
  }
  function pintarFogao() {
    const id = rota.id, r = resolvida(id) || J.resolver(J.porId[id], { ...ctx, evita: new Set(), semEq: new Set() }), ps = J.passos(r), n = estado.prefs.pessoas;
    if (fogao?.id !== id) fogao = { id, passo: 0 };
    fogao.passo = Math.min(fogao.passo, ps.length - 1);
    const k = fogao.passo, p = ps[k], ultimo = k === ps.length - 1;
    const ir = (d) => { fogao.passo = k + d; guardarFogao(); pintarFogao(); $('fala-passo').focus({ preventScroll: true }); $('v-cozinhar').querySelector('.meio').scrollTop = 0; };
    $('v-cozinhar').replaceChildren(el('header', null, el('p', null, r.rec.nome), botao('Fechar', voltar, null, { id: 'fecha-fogao' })),
      el('div', { class: 'meio' }, el('div', { class: 'andar', 'aria-hidden': 'true' }, ps.map((_, i) => el('i', { class: i <= k && 'foi' }))),
        el('p', { class: 'qual' }, `Passo ${k + 1} de ${ps.length}`), el('p', { class: 'fala', id: 'fala-passo', tabindex: '-1' }, fala(p.partes)),
        p.avisos.map((a) => el('p', { class: 'nota' }, a)),
        p.tempos.length > 0 && el('div', { class: 'disparar' }, p.tempos.map((m) => botao(`Contar ${m} min`, () => contar(m, `passo ${k + 1}`), null, { 'aria-label': `Começar a contar ${m} minutos` }))),
        k === 0 && r.faltam.length > 0 && el('p', { class: 'nota alerta' }, `${faltaTexto(r)}. Veja se você tem antes de começar.`),
        p.itens.length > 0 && el('ul', { class: 'neste', 'aria-label': 'Quantidades deste passo' }, p.itens.map((i) => { const q = J.quantidade(i.id, i.q * n); return el('li', null, el('b', null, q.quanto), ' ', q.nome.toLowerCase(), q.perto && el('span', { class: 'fraco' }, `, perto de ${q.perto}`)); }), el('li', { class: 'fraco' }, `Total da receita para ${pessoasTexto()}.`)),
        el('p', { class: 'fraco miudo', id: 'sem-trava', hidden: !!trava || !!navigator.wakeLock }, 'Este navegador não deixa a página segurar a tela acesa. Aumente o tempo de tela nos ajustes do aparelho.')),
      el('footer', null, botao('Voltar', () => ir(-1), null, { disabled: k === 0, id: 'passo-antes' }), ultimo ? botao('Terminei', () => fizEssa(r), 'principal', { id: 'passo-depois' }) : botao('Próximo passo', () => ir(1), 'principal', { id: 'passo-depois' })));
  }
  function acordarSom() {
    try { som ||= new (window.AudioContext || window.webkitAudioContext)(); if (som.state !== 'running') som.resume().catch(() => {}); } catch { som = null; }
  }
  function bipe() {
    if (som?.state !== 'running') return;
    const t = som.currentTime;
    for (const [d, f] of [[0, 880], [0.22, 1175], [0.44, 880]]) {
      const o = som.createOscillator(), g = som.createGain();
      o.frequency.value = f; o.type = 'square';
      g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.25, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.18);
      o.connect(g).connect(som.destination); o.start(t + d); o.stop(t + d + 0.2);
    }
  }
  function contar(min, nome) {
    acordarSom();
    if (relogios.length >= 6) { Base.recado('Já há 6 tempos contando. Tire um antes.'); return; }
    relogios.push({ fim: Date.now() + min * 6e4, min, nome, tocou: false });
    guardarFogao();
    pintarRelogios();
  }
  const tempoFalta = (t) => { const s = Math.max(0, Math.ceil((t.fim - Date.now()) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const acabou = (t) => t.fim <= Date.now();
  function pintarRelogios() {
    const caixa = $('relogios');
    caixa.hidden = !relogios.length;
    caixa.replaceChildren(...relogios.map((t) => {
      const fim = acabou(t);
      t.no = el('b', { role: 'timer', 'aria-live': 'off' }, fim ? '0:00' : tempoFalta(t));
      t.visto = fim;
      const tira = () => { relogios = relogios.filter((x) => x !== t); guardarFogao(); pintarRelogios(); };
      return el('div', { class: 'relogio' + (fim ? ' acabou' : ''), role: fim ? 'alert' : null }, t.no, el('span', null, fim ? `Acabou: ${t.min} min, ${t.nome}` : `${t.min} min, ${t.nome}`), botao('+1 min', () => { t.fim = Math.max(Date.now(), t.fim) + 6e4; t.tocou = false; guardarFogao(); pintarRelogios(); }), botao(fim ? 'Parar' : 'Tirar', tira));
    }));
    document.body.style.setProperty('--altura-relogios', caixa.hidden ? '0px' : caixa.offsetHeight + 'px');
    clearInterval(tique);
    if (relogios.length) tique = setInterval(bater, 250);
    bater();
  }
  function bater() {
    if (relogios.some((t) => acabou(t) && !t.visto)) { pintarRelogios(); return; }
    for (const t of relogios) if (!t.visto) t.no.textContent = tempoFalta(t);
    const tocando = relogios.some((t) => acabou(t) && !t.tocou);
    if (tocando && !apito) { const ate = Date.now() + 12e4; const toca = () => { bipe(); navigator.vibrate?.([300, 150, 300]); if (Date.now() > ate) { relogios.forEach((t) => { if (acabou(t)) t.tocou = true; }); clearInterval(apito); apito = null; } }; toca(); apito = setInterval(toca, 1500); }
    if (!tocando && apito) { clearInterval(apito); apito = null; }
    const prox = relogios.filter((t) => !acabou(t)).sort((a, b) => a.fim - b.fim)[0];
    document.title = tocando ? 'Acabou o tempo!' : prox ? `${tempoFalta(prox)} O que tem pra jantar?` : 'O que tem pra jantar?';
  }
  // Depois de recarregar, o navegador só libera o som quando a pessoa toca na tela.
  addEventListener('pointerdown', () => { if (relogios.length) acordarSom(); });
  addEventListener('keydown', (ev) => {
    if (rota.nome !== 'cozinhar' || $('fiz').open || ev.ctrlKey || ev.altKey || ev.metaKey) return;
    if (ev.key === 'ArrowRight' && !$('passo-depois').classList.contains('fim')) { if ($('passo-depois').textContent !== 'Terminei') $('passo-depois').click(); } else if (ev.key === 'ArrowLeft') $('passo-antes').click(); else if (ev.key === 'Escape') voltar();
  });

  // ---- avisos do alto ----
  function pintarAvisos() {
    const a = [], d = hoje();
    if (noExemplo) a.push(nota('alerta', 'Exemplo inventado. Nada fica guardado.', botao('Sair', () => { sairDoExemplo(); location.hash = '#hoje'; pintar(); }, null, { 'data-k': 'sai' })));
    if (soMemoria && !noExemplo) a.push(nota('erro', 'O navegador não deixou guardar: pode estar sem espaço ou em janela anônima. Se fechar a página, você perde o que marcou agora. Baixe uma cópia para não perder.', botao('Baixar cópia', baixarCopia)));
    if (estragado) a.push(nota('erro', 'O que estava guardado veio estragado e não abriu. Comecei do zero e separei a parte ruim. Se você tem uma cópia, traga em "Já fiz, cópia e limpeza".', botao('Entendi', () => { estragado = false; pintar(); })));
    if (rota.nome === 'hoje' || rota.nome === 'semana') {
      if (fogao && !noExemplo) a.push(nota('', `Você está cozinhando: ${J.porId[fogao.id].nome}, passo ${fogao.passo + 1}.`, botao('Voltar ao fogão', () => { location.hash = '#cozinhar/' + fogao.id; }, 'principal'), botao('Parei', () => { apagarFogao(); pintar(); })));
      const comprados = Object.keys(estado.compras).filter((id) => !(id in estado.tem) && !estado.sempre.includes(id));
      if (avisoCompra && comprados.length && !noExemplo) {
        pedindoSelecao ||= new Set(comprados);
        a.push(el('div', { class: 'nota' }, el('p', null, el('strong', null, 'Você já comprou? '), 'Isto foi para a Lista do mercado. Desligue o que não veio.'), el('div', { class: 'fichas' }, comprados.map((id) => ficha(J.nomeCompra(id).split(' (')[0], pedindoSelecao.has(id), () => { pedindoSelecao.has(id) ? pedindoSelecao.delete(id) : pedindoSelecao.add(id); pintar(); }, { 'data-k': 'k-' + id }))),
          el('div', { class: 'linha' }, botao('Comprei, marcar na despensa', () => { const ids = comprados.filter((id) => pedindoSelecao.has(id)); avisoCompra = false; pedindoSelecao = null; mudar((e) => { e.compras = {}; for (const id of ids) e.tem[id] = d; }); Base.recado(ids.length ? 'Marquei na despensa.' : 'Nada marcado.'); }, 'principal'), botao('Ainda não', () => { avisoCompra = false; pedindoSelecao = null; pintar(); }))));
      } else {
        // Uma pergunta por vez, para o alto da tela não virar formulário.
        const velho = !noExemplo && J.conferir(estado, d).find((x) => !somem.has(x.id));
        if (velho) a.push(nota('', `${ING[velho.id].n.split(' (')[0]} está marcado ${J.quando(velho.dias)}. Ainda tem e está bom?`, botao('Tenho', () => marcarTem([velho.id]), null, { 'data-k': 'v-sim' }), botao('Acabou', () => marcarTem([velho.id], false), null, { 'data-k': 'v-nao' }), botao('Depois', () => { somem.add(velho.id); pintar(); })));
        else if (!noExemplo && J.pedirCopia(estado, d) && !somem.has('copia')) a.push(nota('', estado.copia ? `Faz ${d - estado.copia} dias que você não baixa uma cópia do seu histórico.` : 'Seu histórico está só neste navegador. Vale baixar uma cópia.', botao('Baixar cópia', baixarCopia), botao('Depois', () => { somem.add('copia'); pintar(); })));
      }
    }
    $('avisos').replaceChildren(...a);
  }

  // ---- exemplo ----
  function sairDoExemplo() { if (!noExemplo) return; noExemplo = false; fogao = null; relogios = []; estado = carregar(); despensaAberta = !Object.keys(estado.tem).length; naoDa.clear(); lerFogao(); pintarRelogios(); }
  $('exemplo').addEventListener('click', () => {
    if (!noExemplo) { noExemplo = true; fogao = null; relogios = []; pintarRelogios(); }
    estado = J.exemplo(hoje());
    duvidas = []; naoDa.clear(); despensaAberta = false; quantas = { agora: 6, falta1: 4, falta2: 4 };
    pintarDuvidas();
    if (rota.nome !== 'hoje') location.hash = '#hoje'; else pintar();
    scrollTo({ top: 0 });
  });

  // ---- rotas e pintura ----
  const estreita = matchMedia('(max-width: 860px)');
  estreita.addEventListener('change', () => pintar());
  function lerRota() {
    const [nome, id] = location.hash.slice(1).split('/');
    return nome === 'semana' ? { nome } : (nome === 'receita' || nome === 'cozinhar') && Object.hasOwn(J.porId, id || '') ? { nome, id } : { nome: 'hoje' };
  }
  // Cada entrada do histórico sabe a sua altura. Assim "Voltar" nunca tira a pessoa da ferramenta, nem depois de recarregar.
  let altura = history.state?.altura || 0;
  function voltar() {
    if (altura > 0) { history.back(); return; }
    trocandoRota = true;
    location.replace(rota.nome === 'cozinhar' ? '#receita/' + rota.id : '#hoje');
  }
  function pintar() {
    const foco = document.activeElement?.dataset?.k;
    ctx = J.contexto(estado, hoje());
    contas = J.listar(ctx);
    const todas = J.listar({ ...ctx, tempo: 0, tipo: '', escondidas: new Set() });
    // A busca, a semana e a receita aberta não dependem do filtro de tempo.
    contas.por = new Map(J.receitas.map((rec) => [rec.id, null]));
    for (const l of [todas.agora, todas.falta1, todas.falta2]) for (const r of l) contas.por.set(r.rec.id, r);
    for (const [id, r] of contas.por) if (!r) contas.por.set(id, J.resolver(J.porId[id], ctx));
    pintarAvisos();
    $('barra-baixo').hidden = !(rota.nome === 'hoje' && despensaAberta);
    if (rota.nome === 'hoje') { pintarDespensa(); pintarFiltros(); pintarResultado(); }
    if (rota.nome === 'semana') pintarSemana();
    if (rota.nome === 'receita') pintarReceita();
    if (rota.nome === 'cozinhar') pintarFogao();
    if (foco && document.activeElement?.dataset?.k !== foco) [...document.querySelectorAll(`[data-k="${CSS.escape(foco)}"]`)].find((x) => x.offsetParent)?.focus({ preventScroll: true });
  }
  function navegar() {
    if ($('fiz').open) $('fiz').close();
    if (rota.nome === 'hoje') rolagem = scrollY;
    const antes = rota.nome;
    rota = lerRota();
    for (const v of ['hoje', 'semana', 'receita', 'cozinhar']) $('v-' + v).hidden = v !== rota.nome;
    for (const v of ['hoje', 'semana']) $('ir-' + v)[v === rota.nome ? 'setAttribute' : 'removeAttribute']('aria-current', 'page');
    document.body.classList.toggle('cozinhando', rota.nome === 'cozinhar');
    pintar();
    manterAcesa(rota.nome === 'cozinhar');
    if (rota.nome === 'receita') { scrollTo({ top: 0 }); $('t-receita').focus({ preventScroll: true }); }
    else if (rota.nome === 'cozinhar') $('fala-passo').focus({ preventScroll: true });
    else if (antes !== rota.nome) scrollTo({ top: rota.nome === 'hoje' ? rolagem : 0 });
  }
  addEventListener('hashchange', () => {
    if (Number.isInteger(history.state?.altura)) altura = history.state.altura;
    else { if (!trocandoRota) altura++; history.replaceState({ altura }, ''); }
    trocandoRota = false;
    navegar();
  });
  addEventListener('storage', (ev) => { if (noExemplo || (ev.key !== null && ev.key !== '30f:' + CHAVE)) return; estado = carregar(); pintar(); });
  let diaPintado = hoje();
  const acordou = () => {
    if (document.hidden) return;
    if (rota.nome === 'cozinhar') manterAcesa(true);
    if (diaPintado !== hoje()) { diaPintado = hoje(); avisoCompra = Object.keys(estado.compras).length > 0; somem.clear(); pintar(); }
  };
  document.addEventListener('visibilitychange', acordou);
  addEventListener('pageshow', (ev) => { if (ev.persisted && !noExemplo) { estado = carregar(); pintar(); } acordou(); });

  history.replaceState({ altura }, '');
  lerFogao();
  navegar();
  pintarRelogios();
})();
