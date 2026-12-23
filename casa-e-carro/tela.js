(function () {
  'use strict';
  const { $ } = Base, C = Casa, K = Catalogo;
  const el = (tag, attrs, ...filhos) => Base.el(tag, attrs, ...filhos.flat(Infinity)); // aceita listas dentro de listas
  const CHAVE = 'casa-e-carro', BRUTO = '30f:' + CHAVE, ESTRAGADO = CHAVE + ':estragado';
  const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const real = (c) => Base.moeda(c / 100), km = (n) => C.mil(n) + ' km', plural = (n, um, muitos) => `${n} ${n === 1 ? um : muitos}`;
  // Estimativa sai arredondada: "uns 2.800 km", não 2.785.
  const uns = (n) => 'uns ' + km(Math.round(n / (n < 1000 ? 10 : 100)) * (n < 1000 ? 10 : 100));
  const hoje = () => { const d = new Date(); return C.dia(d.getFullYear(), d.getMonth() + 1, d.getDate()); };
  const hojeIso = () => C.paraIso(hoje());
  const veiculo = (l) => l.tipo !== 'casa';
  const NOME_TIPO = { casa: 'Casa', carro: 'Carro', moto: 'Moto' };

  // ---- guardar ----
  let estado = C.vazio(hojeIso()), exemplo = false, soMemoria = false, travado = '', lugarFiltro = '', aba = 'p-fazer', diaDesenhado = 0;
  let itemHist = '', anoGasto = 0, quantosHist = 30, tudoDepois = false, tudoConfira = false, folhaDe = '', folhaCusto = false;
  const kmDepois = new Set(), escolhidas = new Set();

  function lerGuardado() {
    let bruto = null;
    try { bruto = localStorage.getItem(BRUTO); } catch { soMemoria = true; }
    if (!bruto) return C.vazio(hojeIso());
    let r;
    try { r = C.conferirDados(JSON.parse(bruto)); } catch { r = { ok: false }; }
    if (r.ok && !r.perdidos) return r.estado;
    if (r.novo) { travado = r.motivo; return C.vazio(hojeIso()); }
    // Parte ou tudo ilegível: o texto original fica à parte antes de qualquer gravação por cima.
    const novo = r.ok ? r.estado : C.vazio(hojeIso());
    if (Base.guardar(ESTRAGADO, [...Base.ler(ESTRAGADO, []), bruto])) Base.guardar(CHAVE, novo);
    else travado = 'O que estava guardado tem uma parte ilegível e não há espaço para separar o original. Baixe o original antes de continuar.';
    return novo;
  }
  function gravar(novo) {
    estado = novo;
    if (exemplo) return;
    soMemoria = !Base.guardar(CHAVE, novo);
  }
  /** Lê o que está guardado agora (outra aba pode ter mexido), muda, grava e oferece desfazer. fn devolve null se o item sumiu. */
  function mudar(fn, recado, semDesfazer) {
    if (travado && !exemplo) { avisar('Os dados estão travados. Veja o aviso no alto da página.'); return false; }
    const antes = exemplo || soMemoria ? estado : lerGuardado(), depois = fn(antes);
    if (!depois) { estado = antes; desenhar(); avisar('Este item mudou em outra aba. A tela foi atualizada.'); return false; }
    depois.mudancas = Math.min(1e9, antes.mudancas + 1);
    const volta = C.diferenca(antes, depois);
    gravar(depois);
    desenhar();
    if (recado) avisar(typeof recado === 'function' ? recado() : recado, semDesfazer ? null : () => mudar((e) => C.desfazer(e, volta), 'Desfeito.', true));
    return true;
  }
  const com = (e, col, id, muda) => (e[col].some((x) => x.id === id) ? { ...e, [col]: e[col].map((x) => (x.id === id ? { ...x, ...muda, mod: Date.now() } : x)) } : null);
  const novoFeito = (o) => ({ id: C.novoId(), mod: Date.now(), cuidado: null, lugar: '', nome: '', data: hojeIso(), aprox: false, km: null, centavos: null, onde: '', nota: '', qtd: 1, base: null, vencia: null, ...o });

  // ---- recado com botão de desfazer ----
  let relogio;
  function avisar(texto, desfazer) {
    let r = $('aviso');
    if (!r) document.body.append((r = el('div', { class: 'recado acao', role: 'status', id: 'aviso' })));
    clearTimeout(relogio);
    const some = () => { if (r.contains(document.activeElement)) relogio = setTimeout(some, 3000); else r.hidden = true; };
    r.replaceChildren(el('span', null, texto), desfazer ? el('button', { type: 'button', id: 'desfazer', onclick: () => { r.hidden = true; desfazer(); } }, 'Desfazer') : '');
    r.hidden = false;
    // Dentro de um diálogo aberto, o recado precisa morar nele para ser visto e tocado.
    ($('janela').open ? $('janela') : document.body).append(r);
    relogio = setTimeout(some, desfazer ? 12000 : 5000);
  }

  // ---- janela ----
  const janela = $('janela');
  function abrir(titulo, corpo, aoEnviar) {
    const f = el('form', { novalidate: true, onsubmit: (e) => { e.preventDefault(); aoEnviar?.(); } },
      el('div', { class: 'janela-topo' }, el('h2', { id: 'janela-titulo', tabindex: '-1' }, titulo), el('button', { type: 'button', class: 'fechar', onclick: fechar }, 'Fechar')),
      el('div', { class: 'pilha' }, corpo));
    const recado = $('aviso');
    janela.replaceChildren(f);
    if (recado && !recado.hidden) janela.append(recado);
    if (!janela.open) janela.showModal();
    janela.scrollTop = 0;
    (f.querySelector('[data-primeiro]') || $('janela-titulo')).focus();
  }
  function fechar() { if (janela.open) janela.close(); }
  janela.addEventListener('close', () => { if (janela.open) return; if ($('aviso')) document.body.append($('aviso')); janela.replaceChildren(); refocar(); });
  janela.addEventListener('mousedown', (e) => { if (e.target === janela && !janela.querySelector('input, select')) fechar(); });
  const enviar = (texto = 'Guardar') => el('div', { class: 'linha acoes' }, el('button', { type: 'submit', class: 'principal' }, texto));

  // O foco volta para o mesmo botão depois que a tela é redesenhada.
  let focoEm = '';
  document.addEventListener('focusin', (e) => { if (e.target.dataset?.foco) focoEm = e.target.dataset.foco; });
  function refocar() {
    if (janela.open || (document.activeElement && document.activeElement !== document.body)) return;
    const a = focoEm && [...document.querySelectorAll('main [data-foco]')].find((x) => x.dataset.foco === focoEm && x.offsetParent);
    (a || [...document.querySelectorAll('main h2')].find((h) => h.offsetParent))?.focus({ preventScroll: true });
  }

  // ---- campos ----
  function campo(id, rotulo, attrs, valor, dica) {
    const i = el('input', { id, type: 'text', autocomplete: 'off', ...attrs });
    i.value = valor ?? '';
    i.addEventListener('input', () => limpo(id));
    return el('label', { for: id }, rotulo, i, dica && el('small', null, dica));
  }
  function escolha(id, rotulo, opcoes, valor, aoMudar) {
    const s = el('select', { id, onchange: aoMudar }, opcoes.map(([v, t]) => el('option', { value: v }, t)));
    s.value = valor;
    return el('label', { for: id }, rotulo, s);
  }
  function limpo(id) { $(id).removeAttribute('aria-invalid'); $(id).removeAttribute('aria-describedby'); $(id + '-erro')?.remove(); }
  function reclamar(id, motivo) {
    limpo(id);
    const c = $(id);
    c.setAttribute('aria-invalid', 'true');
    c.setAttribute('aria-describedby', id + '-erro');
    const d = c.closest('details');
    if (d) d.open = true;
    c.closest('label').append(el('span', { class: 'erro-campo', id: id + '-erro' }, motivo));
    if (!janela.querySelector('[aria-invalid=true]') || janela.querySelector('[aria-invalid=true]') === c) c.focus();
    return undefined;
  }
  // Cada leitor devolve undefined quando o campo está errado, já com o motivo na tela.
  function lerData(id, { vazio, futuro } = {}) {
    const c = $(id), t = c.value;
    if (!t && !c.validity.badInput && vazio) return null;
    if (C.deIso(t) === null) return reclamar(id, 'Escolha uma data que exista.');
    if (!futuro && C.deIso(t) > hoje()) return reclamar(id, 'Esta data ainda não chegou.');
    return t;
  }
  function lerCusto(id) { const r = C.lerDinheiro($(id).value); return r.ok ? r.centavos : reclamar(id, r.motivo); }
  let saltoVisto = '';
  /** Confere o km contra as outras leituras. Um salto enorme só passa no segundo toque. */
  function lerKm(id, lugar, data, foraFeito, trocaLeitura) {
    const v = C.lerInteiro($(id).value);
    if (v === null) return null;
    const l = trocaLeitura ? { ...lugar, leituras: lugar.leituras.filter((x) => x.data !== data) } : lugar, r = C.conferirKm(C.pontosKm(l, estado.feitos.filter((f) => f.id !== foraFeito)), C.deIso(data), v);
    if (!r.ok) return reclamar(id, r.motivo);
    if (r.salto && saltoVisto !== data + v) { saltoVisto = data + v; return reclamar(id, `Está longe da outra leitura. Se ${km(v)} está certo, guarde de novo.`); }
    return v;
  }

  // ---- textos ----
  function distancia(n) {
    const a = Math.abs(n), t = a < 14 ? plural(a, 'dia', 'dias') : a < 60 ? plural(Math.round(a / 7), 'semana', 'semanas') : a < 700 ? plural(Math.round(a / 30.44), 'mês', 'meses') : 'mais de ' + plural(Math.floor(a / 365.25), 'ano', 'anos');
    return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n === -1 ? 'ontem' : n > 0 ? 'em ' + t : 'há ' + t;
  }
  function explicar(s, h) {
    const c = s.c, t = [];
    if (s.tipo === 'confira' && s.data === null) return c.modo === 'data' ? 'Falta a data. Veja no documento.' : 'Você não sabe quando foi. Confira e marque.';
    if (s.tipo === 'semdata') return c.modo === 'duracao' ? 'Anote a próxima troca para começar a conta.' : c.modo === 'data' ? 'Falta a próxima data.' : 'Falta o km do painel para saber quando.';
    const n = s.data - h;
    if (s.adiado) t.push(`Adiado para ${distancia(n)}`);
    else if (n > 0) t.push(distancia(n)[0].toUpperCase() + distancia(n).slice(1));
    else if (c.modo === 'data') t.push(n === 0 ? 'Vence hoje' : 'Venceu ' + distancia(n));
    else if (s.motivo === 'duracao') t.push(!s.media ? 'Pode estar acabando' : n === 0 ? 'Pela conta, acaba hoje' : 'Pela conta, já deve ter acabado');
    else if (s.motivo === 'km' && s.estimado) t.push('Pelo seu ritmo, chegou a hora. Confira o painel');
    else t.push(n === 0 ? 'É hoje' : (s.aprox ? 'Deve ter passado da hora ' : 'Passou da hora ') + distancia(n));
    if (s.kmFalta !== null && s.kmFalta !== undefined && (s.motivo === 'km' || s.kmFalta < c.km / 2)) t.push(`${s.kmFalta >= 0 ? 'faltam' : 'passou'} ${(s.kmEstimado ? uns : km)(Math.abs(s.kmFalta))}${s.kmEstimado ? ' (estimativa)' : ''}`);
    else if (s.motivo === 'duracao') t.push(s.media ? `dura ${Math.round(s.media.media)} dias em média` : 'ainda é um chute: a média da sua casa sai na próxima troca');
    return t.join(', ');
  }
  const doLugar = (s) => (estado.lugares.length > 1 && !lugarFiltro ? s.lugar.nome : '');

  // ---- linha do tempo ----
  function linha(s, h, tipo) {
    const id = s.c.id, p = s.data === null ? null : C.partes(s.data), semData = s.c.modo === 'data' && s.data === null;
    const chama = (f) => () => f(id), falta = semData ? 'Pôr a data' : s.tipo === 'semdata' && s.c.modo === 'intervalo' ? 'Anotar km' : null;
    const bot = falta ? el('button', { type: 'button', class: tipo === 'agora' && 'principal', 'data-foco': 'f' + id, 'aria-label': `${falta}: ${C.nomeDoCuidado(s.c)}`, onclick: semData ? chama(abrirData) : () => abrirKm(s.lugar.id) }, falta)
      : tipo !== 'depois' && el('button', { type: 'button', class: tipo === 'agora' && 'principal', 'data-foco': 'f' + id, 'aria-label': `Feito: ${C.nomeDoCuidado(s.c)}`, onclick: chama(abrirFeito) }, 'Feito');
    const usado = s.usado === null || s.data === null ? null : Math.max(0, Math.min(1, s.usado)), barra = usado !== null && el('i');
    if (barra) barra.style.width = usado * 100 + '%';
    return el('li', { class: `evento ${tipo}${s.data === null ? ' duvida' : ''}` },
      p ? el('div', { class: 'quando' }, el('b', null, p.d), el('span', null, MES3[p.m - 1]), p.a !== C.partes(h).a && el('small', null, p.a)) : el('div', { class: 'quando sem' }, el('b', { 'aria-label': 'sem data' }, '?')),
      el('div', { class: 'oque' },
        el('button', { type: 'button', class: 'nome', 'data-foco': 'n' + id, onclick: chama(abrirFicha) }, C.nomeDoCuidado(s.c)),
        el('p', null, doLugar(s) && el('strong', null, doLugar(s) + '. '), explicar(s, h) + (/\.$/.test(explicar(s, h)) ? '' : '.')),
        barra && el('div', { class: 'medidor', 'aria-hidden': 'true' }, barra)),
      el('div', { class: 'botoes' }, bot, tipo === 'agora' && el('button', { type: 'button', class: 'quieto', 'data-foco': 'a' + id, 'aria-label': `Adiar: ${C.nomeDoCuidado(s.c)}`, onclick: chama(abrirAdiar) }, 'Adiar')));
  }
  const titulo = (t, sub, n) => el('h2', { tabindex: '-1' }, t, n > 0 && el('span', { class: 'conta' }, n), sub && el('small', null, sub));

  function desenharFazer() {
    const h = hoje(), t = C.linhaDoTempo(estado, h, lugarFiltro);
    $('filtro').hidden = estado.lugares.length < 2;
    $('filtro').replaceChildren(...[['', 'Tudo'], ...estado.lugares.map((l) => [l.id, l.nome])].map(([id, nome]) => el('button', { type: 'button', 'aria-pressed': String(lugarFiltro === id), 'data-foco': 'l' + id, onclick: () => { lugarFiltro = id; desenhar(); } }, nome)));

    const comData = t.agora.filter((s) => s.data !== null), conf = t.agora.filter((s) => s.data === null), corta = !tudoConfira && conf.length > 4;
    const prox = [...t.mes, ...t.depois][0], n = t.agora.length;
    const placar = n ? el('div', { class: comData.length ? 'placar cheio' : 'placar talvez' }, el('b', null, n), el('div', null, el('h2', { tabindex: '-1' }, n === 1 ? 'coisa para agora' : 'coisas para agora'), el('p', null, [comData.length && plural(comData.length, 'na hora', 'na hora'), conf.length && plural(conf.length, 'para conferir', 'para conferir')].filter(Boolean).join(' e ') + '.')))
      : el('div', { class: 'placar' }, el('b', null, '0'), el('div', null, el('h2', { tabindex: '-1' }, t.todas.length ? 'tudo em dia' : 'nenhum cuidado ainda'), el('p', null, prox ? `Próximo: ${C.nomeDoCuidado(prox.c)}, ${distancia(prox.data - h)}.` : t.todas.length ? 'Nenhuma data marcada.' : 'Acrescente em "Meus itens".')));
    $('agora').replaceChildren(...[pergunta(t.perguntas, h), (n > 0 || !t.perguntas.length) && el('section', { class: 'bloco' }, placar, n > 0 && el('ul', { class: 'trilha' }, [...comData, ...(corta ? conf.slice(0, 3) : conf)].map((s) => linha(s, h, 'agora'))),
      corta && el('button', { type: 'button', class: 'mais', 'data-foco': 'maisc', onclick: () => { tudoConfira = true; desenhar(); } }, `Ver mais ${conf.length - 3} para conferir`))].filter(Boolean));

    $('lado').replaceChildren(...lado(t, h));
    const cortaDepois = !tudoDepois && t.depois.length > 8, mudou = foraDaAgenda(t.todas);
    $('resto').replaceChildren(...[
      el('section', { class: 'bloco' }, titulo('Este mês', 'próximos 30 dias', t.mes.length), t.mes.length ? el('ul', { class: 'trilha' }, t.mes.map((s) => linha(s, h, 'mes'))) : el('p', { class: 'fraco' }, 'Nada marcado para os próximos 30 dias.')),
      (t.depois.length > 0 || t.semdata.length > 0) && el('section', { class: 'bloco' }, titulo('Depois', null, t.depois.length), t.depois.length > 0 && el('ul', { class: 'trilha' }, (cortaDepois ? t.depois.slice(0, 6) : t.depois).map((s) => linha(s, h, 'depois'))),
        cortaDepois && el('button', { type: 'button', class: 'mais', 'data-foco': 'maisd', onclick: () => { tudoDepois = true; desenhar(); } }, `Ver mais ${t.depois.length - 6}`),
        t.semdata.length > 0 && [el('h3', null, 'Sem data ainda'), el('ul', { class: 'trilha' }, t.semdata.map((s) => linha(s, h, 'semdata')))]),
      t.todas.some((s) => s.data !== null) && el('section', { class: 'bloco agenda' }, el('div', null, el('h2', { tabindex: '-1' }, 'Quer ser avisado?'), el('p', { class: 'fraco' }, mudou ? `${plural(mudou, 'data mudou', 'datas mudaram')} desde a última vez que você levou para a agenda.` : 'Com esta página fechada, ela não avisa. A agenda do celular avisa.')), el('button', { type: 'button', class: mudou && 'principal', 'data-foco': 'agenda', onclick: () => abrirAgenda() }, mudou ? 'Atualizar a agenda' : 'Pôr tudo na agenda')),
    ].filter(Boolean));
  }
  /** Data que saiu do ritmo mexe um pouco todo dia: só conta como mudança acima de uma semana. */
  const foraDaAgenda = (todas) => todas.filter((s) => { const a = C.deIso(s.c.agenda); return a !== null && s.data !== null && Math.abs(s.data - a) > (s.estimado ? 7 : 0); }).length;

  function lado(t, h) {
    const r = [], ls = estado.lugares.filter((l) => !lugarFiltro || l.id === lugarFiltro);
    for (const l of ls.filter(veiculo)) {
      const u = C.uso(l, estado.feitos), k = u.ultima && (C.kmNoDia(u, h) || { km: u.ultima.km, estimado: false, velho: true });
      r.push(el('section', { class: 'bloco painel-carro' }, el('h2', { tabindex: '-1' }, l.nome),
        el('div', { class: 'linha espalha' }, k ? el('div', { class: 'odometro', role: 'img', 'aria-label': `${km(k.km)}${k.estimado ? ', estimativa' : ''}` }, [...String(k.km).padStart(6, '0')].map((d, i, a) => el('i', { class: i < a.length - String(k.km).length && 'zero' }, d)), el('span', null, 'km')) : el('p', { class: 'fraco' }, 'Anote o km do painel para contar as trocas por km.'), el('button', { type: 'button', 'data-foco': 'k' + l.id, 'aria-label': `Atualizar o km: ${l.nome}`, onclick: () => abrirKm(l.id) }, k ? 'Atualizar' : 'Anotar o km')),
        k && el('p', { class: 'fraco' }, k.estimado ? `Estimativa para hoje. Última leitura: ${km(u.ultima.km)} em ${C.br(u.ultima.data)}.` : `Leitura de ${C.br(u.ultima.data)}.`, u.ritmo ? ` Roda uns ${km(Math.round((u.ritmo.porDia * 30.44) / 10) * 10)} por mês.` : k.velho || !u.ritmo ? ' Com outra leitura daqui a duas semanas, dá para estimar.' : '')));
    }
    const dur = t.todas.filter((s) => s.media);
    if (dur.length) r.push(el('section', { class: 'bloco' }, el('h2', { tabindex: '-1' }, 'Quanto está durando'), el('div', { class: 'duracoes' }, dur.map((s) => {
      const m = s.media, un = K.achar(s.c.chave, 'casa')?.unidade;
      return el('div', null, el('p', { class: 'numerao' }, String(Math.round(m.media)), el('small', null, m.media < 1.5 ? ' dia' : ' dias')), el('p', null, C.nomeDoCuidado(s.c).replace(/^(Trocar|Comprar) o? ?/, '').replace(/^./, (x) => x.toUpperCase()), el('span', { class: 'fraco' }, `. Média por ${un || 'unidade'} em ${plural(m.trocas, 'troca', 'trocas')}${m.trocas > 1 ? `, de ${Math.round(m.menor)} a ${Math.round(m.maior)} dias` : ''}. Próxima por volta de ${C.br(s.data).slice(0, 5)}.`)));
    }))));
    const a = C.partes(h).a, g = C.gastos(estado, a), usa = g.lugares.filter((x) => x.centavos > 0 && (!lugarFiltro || x.lugar.id === lugarFiltro));
    if (usa.length) r.push(el('section', { class: 'bloco' }, el('h2', { tabindex: '-1' }, `Gasto anotado em ${a}`), el('dl', { class: 'fatos' }, usa.map((x) => el('div', null, el('dt', null, x.lugar.nome), el('dd', null, real(x.centavos))))), el('button', { type: 'button', 'data-foco': 'vergasto', onclick: () => irPara('p-historico') }, 'Ver histórico e gastos')));
    return r;
  }

  // ---- perguntas do começo: uma por vez, um toque cada ----
  function opcoes(c) {
    const dias = c.n ? (c.u === 'm' ? c.n * 30 : c.n) : 365;
    return dias <= 12 ? [[0, 'd', 'Hoje'], [1, 'd', 'Ontem'], [3, 'd', '3 dias'], [7, 'd', '1 semana']] : dias <= 60 ? [[0, 'd', 'Hoje'], [7, 'd', '1 semana'], [14, 'd', '2 semanas'], [1, 'm', '1 mês'], [2, 'm', '2 meses']]
      : dias <= 400 ? [[0, 'd', 'Hoje'], [1, 'm', '1 mês'], [3, 'm', '3 meses'], [6, 'm', '6 meses'], [12, 'm', '1 ano']] : [[1, 'm', '1 mês'], [6, 'm', '6 meses'], [12, 'm', '1 ano'], [24, 'm', '2 anos'], [36, 'm', '3 anos']];
  }
  function pergunta(lista, h) {
    if (!lista.length) return null;
    const semKm = estado.lugares.find((l) => veiculo(l) && !l.leituras.length && !kmDepois.has(l.id) && lista.some((s) => s.c.lugar === l.id && s.c.km));
    const cartao = (alto, texto, ...resto) => el('section', { class: 'pergunta', 'data-qual': semKm ? 'km' + semKm.id : lista[0].c.id, 'aria-label': 'Perguntas do começo' }, el('p', { class: 'alto' }, alto), el('h2', { tabindex: '-1' }, texto), resto);
    if (semKm) {
      const guarda = () => {
        const v = lerKm('q-km', semKm, C.paraIso(h));
        if (v === undefined) return;
        if (v === null) return reclamar('q-km', 'Escreva o km do painel, ou toque em "Depois".');
        focoEm = '';
        mudar((e) => com(e, 'lugares', semKm.id, { leituras: [{ data: C.paraIso(h), km: v }], kmMes: Number($('q-mes').value) || null }), `${semKm.nome}: ${km(v)}.`);
      };
      return cartao(semKm.nome, 'Quantos km marca o painel?', el('form', { class: 'pilha', novalidate: true, onsubmit: (e) => { e.preventDefault(); guarda(); } }, el('div', { class: 'campos' }, campo('q-km', 'Km de hoje', { inputmode: 'numeric', placeholder: 'ex.: 48200' }),
        escolha('q-mes', 'Quanto roda por mês', [['', 'Não sei'], ['300', 'Pouco, uns 300 km'], ['800', 'Uns 800 km'], ['1200', 'Uns 1.200 km'], ['2000', 'Uns 2.000 km'], ['3500', 'Muito, uns 3.500 km']], '')),
      el('div', { class: 'linha' }, el('button', { type: 'submit', class: 'principal' }, 'Guardar'), el('button', { type: 'button', onclick: () => { kmDepois.add(semKm.id); focoEm = ''; desenhar(); } }, 'Depois'))));
    }
    const s = lista[0], c = s.c, total = estado.cuidados.filter((x) => !lugarFiltro || x.lugar === lugarFiltro).length, feitas = total - lista.length;
    const responde = (feito, muda) => { focoEm = ''; mudar((e) => { const r = com(e, 'cuidados', c.id, { pergunta: false, ...muda }); return r && feito ? { ...r, feitos: [...r.feitos, novoFeito({ cuidado: c.id, lugar: c.lugar, ...feito })] } : r; }, `${C.nomeDoCuidado(c)}: ${feito || muda ? 'anotado' : 'fica para conferir'}.`); };
    const naoSei = el('button', { type: 'button', class: 'quieto', onclick: () => responde(null) }, 'Não sei');
    const dataId = 'q-data', ehData = c.modo === 'data';
    const formData = el('form', { class: 'linha com-data', novalidate: true, onsubmit: (e) => { e.preventDefault(); const d = lerData(dataId, { futuro: ehData }); if (d) responde(ehData ? null : { data: d }, ehData ? { base: d } : {}); } }, campo(dataId, ehData ? 'Vence em' : 'Data', { type: 'date', max: ehData ? '2199-12-31' : C.paraIso(h) }), el('button', { type: 'submit', class: ehData && 'principal' }, 'Guardar'), ehData && naoSei);
    return cartao(`${s.lugar.nome}. Pergunta ${feitas + 1} de ${total}`, C.nomeDoCuidado(c), el('p', null, ehData ? 'Qual é a próxima data?' : 'Faz quanto tempo que você fez? Pode ser mais ou menos.'),
      ehData ? formData : [el('div', { class: 'linha opcoes' }, opcoes(c).map(([n, u, t]) => el('button', { type: 'button', onclick: () => responde({ data: C.paraIso(C.somar(h, -n, u)), aprox: n > 1 || u === 'm' }) }, t)), naoSei), el('details', null, el('summary', null, 'Sei a data certa'), formData)],
      el('p', { class: 'fraco pe' }, `${c.modo === 'data' ? '' : `Sugestão: ${C.frequencia(c)}. `}${K.achar(c.chave, s.lugar.tipo)?.dica || ''}`),
      lista.length > 1 && el('button', { type: 'button', class: 'quieto', 'data-foco': 'naosei', onclick: () => { const ids = new Set(lista.map((x) => x.c.id)); mudar((e) => ({ ...e, cuidados: e.cuidados.map((x) => (ids.has(x.id) ? { ...x, pergunta: false, mod: Date.now() } : x)) }), `${lista.length} itens foram para conferir.`); } }, `Não sei nenhuma das ${lista.length} que faltam`));
  }

  // ---- começo ----
  function desenharComeco() {
    const n = () => K.COISAS.filter((c) => escolhidas.has(c.id)).reduce((t, c) => t + c.cuidados.filter((x) => x.so !== 'mais').length, 0);
    const conta = el('button', { type: 'button', class: 'principal', id: 'montar', onclick: montarLista });
    const acerta = () => { conta.disabled = !n(); conta.textContent = n() ? `Montar minha lista (${plural(n(), 'cuidado', 'cuidados')})` : 'Toque no que você tem'; };
    acerta();
    $('comeco').replaceChildren(el('h2', { tabindex: '-1' }, 'O que você tem?'), el('p', { class: 'fraco' }, 'Toque em tudo que vale. Você já sai com a lista de cuidados e ajusta depois.'),
      el('div', { class: 'coisas' }, K.COISAS.map((c) => el('button', { type: 'button', 'aria-pressed': String(escolhidas.has(c.id)), 'data-coisa': c.id, onclick: (e) => { const tem = !escolhidas.delete(c.id); if (tem) escolhidas.add(c.id); e.currentTarget.setAttribute('aria-pressed', String(tem)); acerta(); } }, c.nome))),
      el('div', { class: 'barra-fixa' }, conta), el('p', { class: 'fraco' }, 'Já usa em outro aparelho? ', el('button', { type: 'button', class: 'quieto', onclick: () => $('arquivo').click() }, 'Trazer cópia')));
  }
  function montarLista() {
    const lista = K.COISAS.filter((c) => escolhidas.has(c.id)), mod = Date.now();
    focoEm = '';
    if (mudar((e) => {
      const lugares = ['carro', 'moto', 'casa'].filter((t) => lista.some((c) => c.tipo === t)).map((t) => ({ id: C.novoId(), mod, tipo: t, nome: NOME_TIPO[t], detalhe: '', kmMes: null, leituras: [] }));
      return { ...e, criado: e.criado || hojeIso(), lugares: [...e.lugares, ...lugares], cuidados: [...e.cuidados, ...lista.flatMap((c) => K.montar(c, lugares.find((l) => l.tipo === c.tipo).id, '', C.novoId, mod))] };
    }, 'Lista montada. Agora, um toque por pergunta.')) { escolhidas.clear(); scrollTo(0, 0); refocar(); }
  }

  // ---- feito, adiar, data, km ----
  const pegar = (id) => { const c = estado.cuidados.find((x) => x.id === id); if (!c) avisar('Este item não existe mais.'); return c && C.situacao(estado, c, hoje()); };
  function camposFeito(f, lugar, c, visivel) {
    const h = hojeIso(), u = lugar && veiculo(lugar) ? C.uso(lugar, estado.feitos) : null, e = u && C.kmNoDia(u, hoje());
    const kmCampo = u && campo('f-km', el('span', null, 'Km do painel ', el('small', null, '(opcional)')), { inputmode: 'numeric', maxlength: 12, placeholder: e ? uns(e.km) : '' }, f.km === null ? '' : C.mil(f.km));
    const mais = [campo('f-data', 'Quando foi', { type: 'date', max: h }, f.data), c && c.modo === 'duracao' && campo('f-qtd', 'Quantos você pôs', { inputmode: 'numeric', maxlength: 2 }, f.qtd), u && !(c && c.km) && kmCampo, campo('f-onde', 'Onde ou com quem', { maxlength: 60 }, f.onde), campo('f-nota', 'Observação', { maxlength: 200 }, f.nota)];
    const custo = campo('f-custo', el('span', null, 'Quanto custou ', el('small', null, '(opcional)')), { inputmode: 'decimal', maxlength: 16, placeholder: 'R$', 'data-primeiro': !visivel }, f.centavos === null ? '' : Base.decimal(f.centavos / 100));
    return visivel ? [el('div', { class: 'campos' }, mais[0], u && kmCampo, custo), ...mais.slice(1).filter((x) => x && x !== kmCampo)] : [el('div', { class: 'campos' }, custo, c && c.km && kmCampo), el('details', null, el('summary', null, u && !(c && c.km) ? 'Outra data, km, onde e observação' : 'Outra data, onde e observação'), el('div', { class: 'pilha' }, mais))];
  }
  function lerFeito(lugar, foraId) {
    const data = lerData('f-data'), centavos = lerCusto('f-custo'), k = $('f-km') ? (data ? lerKm('f-km', lugar, data, foraId) : null) : null;
    let qtd = 1;
    if ($('f-qtd')) { const q = C.lerInteiro($('f-qtd').value); qtd = q >= 1 && q <= 99 ? q : reclamar('f-qtd', 'Escreva de 1 a 99.'); }
    if ([data, centavos, k, qtd].includes(undefined)) return null;
    return { data, centavos, km: k, qtd, onde: C.texto($('f-onde').value, 60), nota: C.texto($('f-nota').value, 200) };
  }
  function abrirFeito(id) {
    const s = pegar(id);
    if (!s) return;
    const c = s.c, ehData = c.modo === 'data', seg = ehData ? C.vencimentoSeguinte(c, s.feitos) : null;
    abrir(C.nomeDoCuidado(c), [camposFeito(novoFeito({}), s.lugar, c), ehData && campo('f-prox', c.n ? 'Próxima data' : 'Nova data', { type: 'date' }, seg === null ? '' : C.paraIso(seg), c.n ? 'Corrija se o próximo vencimento for em outro dia.' : 'Deixe em branco se não vai ter outra.'), enviar('Marcar como feito')], () => {
      const f = lerFeito(s.lugar);
      if (!f) return;
      const muda = { adiado: null, pergunta: false };
      if (ehData) {
        const p = lerData('f-prox', { vazio: !c.n, futuro: true });
        if (p === undefined) return;
        if (p && s.original !== null && C.deIso(p) <= s.original) return reclamar('f-prox', `Tem de ser depois de ${C.br(s.original)}, que é o que você está marcando como feito.`);
        if (p && (seg === null || C.deIso(p) !== seg)) muda.base = p;
      }
      fechar();
      mudar((e) => { const r = com(e, 'cuidados', id, muda); return r && { ...r, feitos: [...r.feitos, novoFeito({ ...f, cuidado: id, lugar: c.lugar, base: ehData ? c.base : null, vencia: ehData && s.original !== null ? C.paraIso(s.original) : null })] }; }, () => {
        const d = C.situacao(estado, estado.cuidados.find((x) => x.id === id), hoje());
        return (d.data === null ? 'Feito.' : `Feito. Próxima vez: ${C.br(d.data)}${d.estimado ? ' (estimativa)' : ''}.`) + (c.agenda && d.data !== null ? ' Atualize a agenda.' : '');
      });
    });
  }
  function abrirAdiar(id) {
    const s = pegar(id);
    if (!s) return;
    const de = Math.max(hoje(), s.data ?? 0);
    const vai = (d) => { fechar(); mudar((e) => com(e, 'cuidados', id, { adiado: C.paraIso(d) }), `Adiado para ${C.br(d)}.`); };
    abrir('Adiar para quando?', [el('p', { class: 'fraco' }, `${C.nomeDoCuidado(s.c)}. O prazo de verdade continua guardado.`), el('div', { class: 'linha opcoes' }, [[1, 'd', '1 dia'], [3, 'd', '3 dias'], [7, 'd', '1 semana'], [15, 'd', '15 dias'], [1, 'm', '1 mês']].map(([n, u, t]) => { const d = C.somar(de, n, u); return el('button', { type: 'button', onclick: () => vai(d) }, t, el('small', null, C.br(d).slice(0, 5))); }))]);
  }
  function abrirData(id) {
    const s = pegar(id);
    if (!s) return;
    abrir(C.nomeDoCuidado(s.c), [campo('d-data', 'Próxima data', { type: 'date', 'data-primeiro': true }, s.c.base && !s.ultimo ? s.c.base : ''), el('p', { class: 'fraco' }, K.achar(s.c.chave, s.lugar.tipo)?.dica), enviar()], () => {
      const d = lerData('d-data', { futuro: true });
      if (!d) return;
      fechar();
      mudar((e) => com(e, 'cuidados', id, { base: d, pergunta: false, adiado: null }), `Anotado para ${C.br(C.deIso(d))}.`);
    });
  }
  function abrirKm(id) {
    const l = estado.lugares.find((x) => x.id === id);
    if (!l) return;
    const u = C.uso(l, estado.feitos), e = C.kmNoDia(u, hoje());
    const doFeito = estado.feitos.filter((f) => f.lugar === id && f.km !== null).map((f) => ({ data: f.data, km: f.km, feito: f }));
    const lista = [...l.leituras, ...doFeito].sort((a, b) => (a.data < b.data ? 1 : -1)).slice(0, 40);
    abrir(`Km de ${l.nome}`, [campo('k-km', 'O que marca o painel hoje', { inputmode: 'numeric', maxlength: 12, 'data-primeiro': true, class: 'grande', placeholder: e && e.estimado ? uns(e.km) : '' }, '', u.ultima ? `Última leitura: ${km(u.ultima.km)} em ${C.br(u.ultima.data)}.` : 'Com duas leituras, a ferramenta estima o seu ritmo.'), enviar(),
      el('details', null, el('summary', null, 'Leitura de outro dia'), campo('k-data', 'Data', { type: 'date', max: hojeIso() }, hojeIso())),
      lista.length > 0 && el('details', null, el('summary', null, 'Corrigir leituras antigas'), el('ul', { class: 'lista' }, lista.map((x) => el('li', null, el('span', null, `${C.br(C.deIso(x.data))}: ${km(x.km)}`, x.feito && el('small', null, ' ' + C.nomeDoFeito(estado, x.feito))), x.feito ? el('button', { type: 'button', onclick: () => editarFeito(x.feito.id) }, 'Editar') : el('button', { type: 'button', 'aria-label': `Excluir a leitura de ${C.br(C.deIso(x.data))}`, onclick: () => { mudar((e2) => { const y = e2.lugares.find((z) => z.id === id); return y && com(e2, 'lugares', id, { leituras: y.leituras.filter((z) => z.data !== x.data) }); }, 'Leitura excluída.'); abrirKm(id); } }, 'Excluir')))))], () => {
      const data = lerData('k-data');
      if (!data) return;
      const v = lerKm('k-km', l, data, null, true);
      if (v === undefined) return;
      if (v === null) return reclamar('k-km', 'Escreva o km do painel, só números, como 48200.');
      fechar();
      mudar((e2) => { const y = e2.lugares.find((z) => z.id === id); return y && com(e2, 'lugares', id, { leituras: [...y.leituras.filter((z) => z.data !== data), { data, km: v }].sort((a, b) => (a.data < b.data ? -1 : 1)) }); }, `${l.nome}: ${km(v)} anotado.`);
    });
  }

  // ---- ficha do cuidado ----
  function abrirFicha(id) {
    const s = pegar(id);
    if (!s) return;
    const c = s.c, h = hoje(), cat = K.achar(c.chave, s.lugar.tipo), ult = s.ultimo;
    const fato = (a, b) => b && el('div', null, el('dt', null, a), el('dd', null, b));
    const acao = c.modo === 'data' && s.data === null ? ['Pôr a data', abrirData] : ['Feito', abrirFeito];
    abrir(C.nomeDoCuidado(c), [
      el('div', { class: 'linha' }, el('button', { type: 'button', class: 'principal', onclick: () => acao[1](id) }, acao[0]), (s.data !== null || s.tipo === 'confira') && el('button', { type: 'button', onclick: () => abrirAdiar(id) }, 'Adiar'), el('button', { type: 'button', onclick: () => abrirAjuste(id) }, 'Ajustar')),
      el('dl', { class: 'fatos' }, fato('Onde', s.lugar.nome), fato('Intervalo', C.frequencia(c)), fato('Última vez', ult ? (ult.aprox ? 'por volta de ' : '') + C.br(C.deIso(ult.data)) : 'não sei'), fato('Próxima', s.data === null ? 'sem data' : C.br(s.data) + (s.estimado ? ' (estimativa)' : '')), s.adiado && fato('Prazo original', s.original === null ? 'conferir' : C.br(s.original)), s.kmAlvo !== null && fato('Km da próxima', (s.kmEstimado ? uns : km)(s.kmAlvo)), s.media && fato('Dura em média', `${Math.round(s.media.media)} dias`)),
      cat && c.nome === cat.nome && el('p', { class: 'nota' }, cat.dica),
      el('h3', null, 'O que já foi feito'), s.feitos.length ? listaFeitos([...s.feitos].reverse().slice(0, 12), false) : el('p', { class: 'fraco' }, 'Nada anotado ainda.'),
      s.feitos.length > 12 && el('button', { type: 'button', class: 'mais', onclick: () => { itemHist = 'c:' + id; fechar(); irPara('p-historico'); } }, 'Ver tudo no histórico'),
      el('div', { class: 'linha' }, s.data !== null && el('button', { type: 'button', onclick: () => abrirAgenda(id) }, 'Pôr este na agenda'), cat?.compra && el('button', { type: 'button', onclick: () => mercado(cat.compra) }, 'Pôr na lista do mercado')),
    ]);
  }
  function mercado(nome) {
    if (exemplo) return avisar('No exemplo, nada vai para a lista do mercado.');
    avisar(Base.guardar('mercado:entrada', C.paraMercado(Base.ler('mercado:entrada', []), nome)) ? `${nome} vai aparecer na Lista do mercado.` : 'O navegador não deixou guardar. Nada foi para a lista.');
  }
  function abrirAjuste(id, lugarNovo) {
    const novo = !id, c = novo ? { nome: '', grupo: '', modo: 'intervalo', n: 6, u: 'm', km: null, base: null, chave: '' } : estado.cuidados.find((x) => x.id === id), l = c && estado.lugares.find((x) => x.id === (novo ? lugarNovo : c.lugar));
    if (!l) return;
    const p = c.n ? C.partirIntervalo(c.n, c.u) : { n: '', u: 'm' };
    const mostra = () => { const m = $('c-modo').value; $('c-km-caixa')?.toggleAttribute('hidden', m !== 'intervalo'); $('c-base-caixa').hidden = m !== 'data'; $('c-n-rotulo').textContent = m === 'duracao' ? 'Dura mais ou menos' : m === 'data' ? 'Repete a cada (em branco: uma vez só)' : 'A cada'; };
    abrir(novo ? `Novo cuidado em ${l.nome}` : 'Ajustar cuidado', [
      campo('c-nome', 'O que precisa fazer', { maxlength: 60, 'data-primeiro': novo }, c.nome), campo('c-grupo', el('span', null, 'Qual ', el('small', null, '(opcional, se tem mais de um)')), { maxlength: 40, placeholder: 'ex.: quarto' }, c.grupo),
      escolha('c-modo', 'Como conta o prazo', [['intervalo', 'De tempos em tempos'], ['data', 'Vence numa data certa'], ['duracao', 'Acaba e troca (gás, galão, ração)']], c.modo, mostra),
      el('div', { class: 'campos' }, campo('c-n', el('span', { id: 'c-n-rotulo' }, 'A cada'), { inputmode: 'numeric', maxlength: 4 }, p.n), escolha('c-u', 'Unidade', [['d', 'dias'], ['s', 'semanas'], ['m', 'meses'], ['a', 'anos']], p.u)),
      veiculo(l) && el('div', { id: 'c-km-caixa' }, campo('c-km', el('span', null, 'Ou a cada quantos km ', el('small', null, '(o que vier primeiro)')), { inputmode: 'numeric', maxlength: 9 }, c.km ? C.mil(c.km) : '')),
      el('div', { id: 'c-base-caixa' }, campo('c-base', 'Próxima data', { type: 'date' }, c.modo === 'data' && !novo ? (() => { const v = C.proximoVencimento(c, C.doCuidado(estado, id)); return v === null ? '' : C.paraIso(v); })() : '')),
      el('div', { class: 'linha acoes' }, el('button', { type: 'submit', class: 'principal' }, 'Guardar'), !novo && el('button', { type: 'button', class: 'perigo', onclick: () => excluirCuidado(id) }, 'Excluir')),
    ], () => {
      const nome = C.texto($('c-nome').value, 60), modo = $('c-modo').value, n = C.lerInteiro($('c-n').value), k = $('c-km') && modo === 'intervalo' ? C.lerInteiro($('c-km').value) : null;
      let ok = true;
      const erro = (i, m) => { reclamar(i, m); ok = false; };
      if (!nome) erro('c-nome', 'Escreva um nome, como "Trocar a lâmpada".');
      const iv = n === null ? null : C.juntarIntervalo(n, $('c-u').value);
      if (n !== null && !iv) erro('c-n', 'Use um número inteiro, de 1 dia até 20 anos.');
      if (k !== null && !(k >= 1 && k <= 500000)) erro('c-km', 'Escreva de 1 a 500.000 km.');
      if (modo === 'intervalo' && n === null && k === null) erro('c-n', veiculo(l) ? 'Diga de quanto em quanto tempo ou de quantos em quantos km.' : 'Diga de quanto em quanto tempo.');
      const b = modo === 'data' ? lerData('c-base', { vazio: true, futuro: true }) : null;
      if (!ok || b === undefined) return;
      const muda = { nome, grupo: C.texto($('c-grupo').value, 40), modo, n: iv ? iv.n : null, u: iv ? iv.u : 'm', km: k };
      if (modo === 'data') { const v = novo || c.modo !== 'data' ? null : C.proximoVencimento(c, C.doCuidado(estado, id)), mesmo = b && v !== null && C.deIso(b) === v; if (!mesmo || muda.n !== c.n || muda.u !== c.u) muda.base = b; } else muda.base = null;
      fechar();
      if (novo) { if (mudar((e) => (e.lugares.some((x) => x.id === l.id) ? { ...e, cuidados: [...e.cuidados, { id: C.novoId(), mod: Date.now(), lugar: l.id, chave: '', adiado: null, pergunta: true, agenda: null, ...muda, ...(muda.base ? { pergunta: false } : {}) }] } : null), `${nome}: acrescentado.`)) irPara('p-fazer'); } else mudar((e) => com(e, 'cuidados', id, { ...muda, ...(muda.base ? { pergunta: false } : {}), ...(muda.base !== undefined && modo === 'data' ? { adiado: null } : {}) }), 'Ajustado.');
    });
    mostra();
  }
  function excluirCuidado(id) {
    const c = estado.cuidados.find((x) => x.id === id);
    if (!c) return fechar();
    fechar();
    // O que já foi feito fica no histórico, com o nome que tinha.
    mudar((e) => (e.cuidados.some((x) => x.id === id) ? { ...e, cuidados: e.cuidados.filter((x) => x.id !== id), feitos: e.feitos.map((f) => (f.cuidado === id ? { ...f, cuidado: null, nome: C.nomeDoCuidado(c).slice(0, 80), mod: Date.now() } : f)) } : null), `${c.nome}: excluído. O histórico ficou.${c.agenda ? ' Apague também na agenda.' : ''}`);
  }

  // ---- histórico ----
  function listaFeitos(lista, comNome) {
    return el('ul', { class: 'lista' }, lista.map((f) => el('li', null, el('div', null, comNome && el('strong', null, C.nomeDoFeito(estado, f)), el('span', { class: comNome ? 'fraco' : null }, [(f.aprox ? 'por volta de ' : '') + C.br(C.deIso(f.data)), comNome && estado.lugares.length > 1 && estado.lugares.find((l) => l.id === f.lugar)?.nome, f.km !== null && km(f.km), f.qtd > 1 && `${f.qtd} unidades`, f.centavos !== null && real(f.centavos), f.onde, f.nota].filter(Boolean).join(', '))), el('button', { type: 'button', 'data-foco': 'h' + f.id, 'aria-label': `Editar: ${C.nomeDoFeito(estado, f)}, ${C.br(C.deIso(f.data))}`, onclick: () => editarFeito(f.id) }, 'Editar'))));
  }
  function editarFeito(id) {
    const f = estado.feitos.find((x) => x.id === id);
    if (!f) return;
    const c = estado.cuidados.find((x) => x.id === f.cuidado) || null, l = estado.lugares.find((x) => x.id === f.lugar);
    abrir(c ? C.nomeDoCuidado(c) : 'Editar anotação', [!c && campo('f-nome', 'O que foi feito', { maxlength: 80 }, f.nome), camposFeito(f, l, c, true), f.aprox && el('p', { class: 'fraco' }, 'Esta data é aproximada. Trocando, ela passa a valer como certa.'), el('div', { class: 'linha acoes' }, el('button', { type: 'submit', class: 'principal' }, 'Guardar'), el('button', { type: 'button', class: 'perigo', onclick: () => { fechar(); mudar((e) => (e.feitos.some((x) => x.id === id) ? { ...e, feitos: e.feitos.filter((x) => x.id !== id) } : null), 'Anotação excluída.'); } }, 'Excluir'))], () => {
      const v = lerFeito(l, id), nome = c ? f.nome : C.texto($('f-nome').value, 80);
      if (!c && !nome) return reclamar('f-nome', 'Escreva o que foi feito.');
      if (!v) return;
      fechar();
      mudar((e) => com(e, 'feitos', id, { ...v, nome, aprox: f.aprox && v.data === f.data }), 'Anotação corrigida.');
    });
  }
  function abrirAnotar() {
    let l = estado.lugares.find((x) => x.id === lugarFiltro) || estado.lugares.find(veiculo) || estado.lugares[0];
    const monta = () => abrir('Anotar algo feito', [el('p', { class: 'fraco' }, 'Para conserto ou serviço que não se repete. O que se repete, marque em "O que fazer".'), escolha('f-lugar', 'Onde', estado.lugares.map((x) => [x.id, x.nome]), l.id, () => { const n = $('f-nome').value; l = estado.lugares.find((x) => x.id === $('f-lugar').value); monta(); $('f-nome').value = n; }), campo('f-nome', 'O que foi feito', { maxlength: 80, placeholder: veiculo(l) ? 'ex.: troca de amortecedor' : 'ex.: conserto do chuveiro', 'data-primeiro': true }), camposFeito(novoFeito({}), l, null, true), enviar()], () => {
      const nome = C.texto($('f-nome').value, 80);
      if (!nome) return reclamar('f-nome', 'Escreva o que foi feito.');
      const v = lerFeito(l);
      if (!v) return;
      fechar();
      mudar((e) => (e.lugares.some((x) => x.id === l.id) ? { ...e, feitos: [...e.feitos, novoFeito({ ...v, nome, lugar: l.id })] } : null), 'Anotado.');
    });
    monta();
  }
  function desenharHistorico() {
    const anos = [...new Set([C.partes(hoje()).a, ...estado.feitos.map((f) => Number(f.data.slice(0, 4)))])].sort((a, b) => b - a);
    if (!anos.includes(anoGasto)) anoGasto = anos[0];
    const g = C.gastos(estado, anoGasto), maior = Math.max(1, ...g.lugares.map((x) => x.centavos)), semCusto = estado.feitos.filter((f) => f.centavos === null && Number(f.data.slice(0, 4)) === anoGasto).length;
    const [t, id] = itemHist.split(':');
    if (id && !estado[t === 'l' ? 'lugares' : 'cuidados'].some((x) => x.id === id)) itemHist = '';
    const vale = estado.feitos.filter((f) => !itemHist || (t === 'l' ? f.lugar : f.cuidado) === id).sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : b.mod - a.mod));
    $('p-historico').replaceChildren(
      el('section', { class: 'bloco gastos' }, el('div', { class: 'linha espalha' }, el('h2', { tabindex: '-1' }, 'Quanto você gastou'), el('label', { for: 'ano' }, el('span', { class: 'so-leitor' }, 'Ano'), el('select', { id: 'ano', 'data-foco': 'ano', onchange: (e) => { anoGasto = Number(e.target.value); desenhar(); } }, anos.map((a) => { const o = el('option', { value: a }, a); o.selected = a === anoGasto; return o; })))),
        el('p', { class: 'numerao' }, real(g.total)), el('p', { class: 'fraco' }, semCusto ? `Só o que foi anotado. ${plural(semCusto, 'anotação', 'anotações')} de ${anoGasto} sem custo.` : 'Só o que foi anotado aqui.'),
        g.lugares.filter((x) => x.centavos).map((x) => { const b = el('i'); b.style.width = Math.max(1, (x.centavos / maior) * 100) + '%'; return el('details', { class: 'gasto' }, el('summary', null, el('span', null, x.lugar.nome), el('b', null, real(x.centavos)), el('span', { class: 'medidor', 'aria-hidden': 'true' }, b)), el('dl', { class: 'fatos' }, x.grupos.map(([n, v]) => el('div', null, el('dt', null, n), el('dd', null, real(v)))))); })),
      el('section', { class: 'bloco' }, el('div', { class: 'linha espalha' }, el('h2', { tabindex: '-1' }, 'Tudo o que foi feito'), el('div', { class: 'linha' }, el('button', { type: 'button', 'data-foco': 'anotar', onclick: abrirAnotar }, 'Anotar algo feito'), estado.lugares.filter(veiculo).map((l) => el('button', { type: 'button', 'data-foco': 'folha' + l.id, onclick: () => abrirFolha(l.id) }, `Folha para a venda: ${l.nome}`)))),
        el('label', { for: 'item' }, 'Mostrar', el('select', { id: 'item', 'data-foco': 'item', onchange: (e) => { itemHist = e.target.value; quantosHist = 30; desenhar(); } }, el('option', { value: '' }, 'Tudo'), estado.lugares.map((l) => el('optgroup', { label: l.nome }, [['l:' + l.id, `Tudo de ${l.nome}`], ...estado.cuidados.filter((c) => c.lugar === l.id).map((c) => ['c:' + c.id, C.nomeDoCuidado(c)])].map(([v, n]) => { const o = el('option', { value: v }, n); o.selected = v === itemHist; return o; }))))),
        vale.length ? listaFeitos(vale.slice(0, quantosHist), true) : el('p', { class: 'fraco' }, 'Nada anotado ainda. Marque um "Feito" e ele aparece aqui.'),
        vale.length > quantosHist && el('button', { type: 'button', class: 'mais', 'data-foco': 'maish', onclick: () => { quantosHist += 60; desenhar(); } }, `Ver mais (${vale.length - quantosHist})`)));
  }

  // ---- folha do carro ----
  function abrirFolha(id) { folhaDe = id; desenhar(); scrollTo(0, 0); $('folha-voltar').focus(); }
  function dadosFolha(l) {
    const u = C.uso(l, estado.feitos), fs = estado.feitos.filter((f) => f.lugar === l.id).sort((a, b) => (a.data < b.data ? 1 : -1));
    return { u, linhas: fs.map((f) => ({ data: (f.aprox ? 'cerca de ' : '') + C.br(C.deIso(f.data)), km: f.km === null ? 'não anotado' : C.mil(f.km), nome: C.nomeDoFeito(estado, f), onde: [f.onde, f.nota].filter(Boolean).join('. '), custo: f.centavos === null ? '' : real(f.centavos) })) };
  }
  const RESSALVA = 'Anotado por quem usa o veículo. Não é laudo nem garantia.';
  function textoFolha(l) {
    const { u, linhas } = dadosFolha(l);
    return [`${exemplo ? 'EXEMPLO INVENTADO. ' : ''}Histórico de cuidados: ${l.nome}`, l.detalhe, u.ultima && `Última leitura do painel: ${km(u.ultima.km)} em ${C.br(u.ultima.data)}`, '', ...linhas.map((x) => `${x.data} | km ${x.km} | ${x.nome}${x.onde ? ' | ' + x.onde : ''}${folhaCusto && x.custo ? ' | ' + x.custo : ''}`), '', `${RESSALVA} Folha feita em ${C.br(hoje())}.`].filter((x) => x !== null && x !== undefined && x !== false).join('\n').replace(/\n{3,}/g, '\n\n');
  }
  function desenharFolha() {
    const l = estado.lugares.find((x) => x.id === folhaDe);
    if (!l) { folhaDe = ''; return; }
    const { u, linhas } = dadosFolha(l), temOnde = linhas.some((x) => x.onde);
    $('folha').replaceChildren(
      el('div', { class: 'nao-imprime pilha' }, el('div', { class: 'linha' }, el('button', { type: 'button', id: 'folha-voltar', onclick: () => { folhaDe = ''; desenhar(); refocar(); } }, 'Voltar'), el('button', { type: 'button', class: 'principal', onclick: () => print() }, 'Imprimir ou salvar em PDF'), el('button', { type: 'button', onclick: () => Base.copiar(textoFolha(l), 'Texto copiado. Cole na conversa.') }, 'Copiar como texto'), navigator.share && el('button', { type: 'button', onclick: () => navigator.share({ title: `Histórico: ${l.nome}`, text: textoFolha(l) }).catch((e) => e.name !== 'AbortError' && avisar('O aparelho não deixou mandar. Use "Copiar como texto".')) }, 'Mandar')),
        el('label', { class: 'marca' }, el('input', { type: 'checkbox', checked: folhaCusto, onchange: (e) => { folhaCusto = e.target.checked; desenhar(); } }), 'Mostrar quanto custou'), el('p', { class: 'fraco' }, 'Leia antes de mandar: onde fez e observação também aparecem.')),
      el('article', { class: 'papel' }, exemplo && el('p', { class: 'nota alerta' }, 'Exemplo inventado'), el('p', { class: 'alto' }, 'Histórico de cuidados'), el('h2', { tabindex: '-1' }, l.nome), l.detalhe && el('p', null, l.detalhe),
        el('dl', { class: 'resumo' }, [['Última leitura', u.ultima ? `${km(u.ultima.km)} em ${C.br(u.ultima.data)}` : 'não anotada'], ['Serviços anotados', linhas.length], ['Primeira anotação', linhas.length ? linhas.at(-1).data : 'nenhuma']].map(([a, b]) => el('div', null, el('dt', null, a), el('dd', null, b)))),
        linhas.length ? el('div', { class: 'rolagem', tabindex: '0', role: 'region', 'aria-label': 'Serviços feitos' }, el('table', null, el('thead', null, el('tr', null, el('th', null, 'Data'), el('th', { class: 'num' }, 'Km'), el('th', null, 'O que foi feito'), temOnde && el('th', null, 'Onde e observação'), folhaCusto && el('th', { class: 'num' }, 'Custo'))), el('tbody', null, linhas.map((x) => el('tr', null, el('td', { class: 'data' }, x.data), el('td', { class: 'num' }, x.km), el('td', null, x.nome), temOnde && el('td', null, x.onde), folhaCusto && el('td', { class: 'num' }, x.custo)))))) : el('p', null, 'Nada anotado ainda.'),
        el('p', { class: 'fraco' }, `${RESSALVA} Folha feita em ${C.br(hoje())}.`)));
  }

  // ---- meus itens ----
  function desenharItens() {
    const h = hoje(), dias = C.deIso(estado.copia);
    $('p-itens').replaceChildren(
      ...estado.lugares.map((l) => { const cs = estado.cuidados.filter((c) => c.lugar === l.id); return el('section', { class: 'bloco lugar' }, el('div', { class: 'linha espalha' }, el('div', null, el('h2', { tabindex: '-1' }, l.nome), l.detalhe && el('p', { class: 'fraco' }, l.detalhe)), el('div', { class: 'linha' }, el('button', { type: 'button', 'data-foco': 'mais' + l.id, 'aria-label': `Acrescentar cuidado em ${l.nome}`, onclick: () => abrirAcrescentar(l.id) }, 'Acrescentar'), veiculo(l) && el('button', { type: 'button', 'data-foco': 'km' + l.id, 'aria-label': `Km de ${l.nome}`, onclick: () => abrirKm(l.id) }, 'Km'), el('button', { type: 'button', 'data-foco': 'ed' + l.id, 'aria-label': `Editar ${l.nome}`, onclick: () => abrirLugar(l.id) }, 'Editar'))),
        cs.length ? el('ul', { class: 'lista' }, cs.map((c) => el('li', null, el('div', null, el('strong', null, C.nomeDoCuidado(c)), el('span', { class: 'fraco' }, C.frequencia(c))), el('button', { type: 'button', 'data-foco': 'v' + c.id, 'aria-label': `Ver ${C.nomeDoCuidado(c)}`, onclick: () => abrirFicha(c.id) }, 'Ver')))) : el('p', { class: 'fraco' }, 'Nenhum cuidado aqui. Toque em Acrescentar.')); }),
      el('section', { class: 'bloco' }, el('h2', { tabindex: '-1' }, 'Tem mais algum?'), el('div', { class: 'linha' }, [['carro', 'Outro carro'], ['moto', 'Outra moto'], ['casa', 'Outra casa']].map(([t, n]) => el('button', { type: 'button', 'data-foco': 'novo' + t, onclick: () => abrirLugar(null, t) }, estado.lugares.some((l) => l.tipo === t) ? n : n.replace(/^Outr[ao] /, '').replace(/^./, (x) => x.toUpperCase()))))),
      el('section', { class: 'bloco' }, el('h2', { tabindex: '-1' }, 'Cópia dos seus dados'), el('p', { class: 'fraco' }, `Tudo fica só neste navegador, e ele pode apagar dados de página que você não abre há tempo. ${dias === null ? 'Você ainda não baixou uma cópia.' : `Última cópia: ${C.br(dias)}, ${distancia(dias - h)}.`}`),
        el('div', { class: 'linha' }, el('button', { type: 'button', 'data-foco': 'baixar', onclick: baixarCopia }, 'Baixar cópia'), el('button', { type: 'button', 'data-foco': 'trazer', onclick: () => $('arquivo').click() }, 'Trazer cópia'), !exemplo && el('button', { type: 'button', 'data-foco': 'exemplo', onclick: entrarExemplo }, 'Ver exemplo'), el('button', { type: 'button', class: 'perigo', id: 'limpar', onclick: limparTudo }, 'Limpar tudo'))));
  }
  function limparTudo() {
    if (exemplo) return sairExemplo();
    if (!confirm('Apagar todos os itens, o histórico e os gastos deste aparelho?')) return;
    mudar(() => C.vazio(hojeIso()), 'Tudo apagado.');
  }
  function abrirLugar(id, tipo) {
    const l = id ? estado.lugares.find((x) => x.id === id) : { tipo, nome: NOME_TIPO[tipo] + (estado.lugares.some((x) => x.tipo === tipo) ? ' ' + (estado.lugares.filter((x) => x.tipo === tipo).length + 1) : ''), detalhe: '', kmMes: null };
    if (!l) return;
    const v = veiculo(l);
    abrir(id ? `Editar ${l.nome}` : `Acrescentar ${NOME_TIPO[tipo].toLowerCase()}`, [campo('g-nome', 'Nome', { maxlength: 40, 'data-primeiro': !id }, l.nome, v ? 'Um apelido que você reconheça, como "Carro prata".' : 'Como "Casa" ou "Casa da praia".'), campo('g-detalhe', el('span', null, v ? 'Modelo e ano ' : 'Detalhe ', el('small', null, '(opcional)')), { maxlength: 80 }, l.detalhe, v && 'Aparece na folha para a venda.'), v && campo('g-mes', el('span', null, 'Km que roda por mês ', el('small', null, '(opcional)')), { inputmode: 'numeric', maxlength: 7 }, l.kmMes ? C.mil(l.kmMes) : '', 'Só vale enquanto não houver duas leituras com 14 dias entre elas.'),
      el('div', { class: 'linha acoes' }, el('button', { type: 'submit', class: 'principal' }, id ? 'Guardar' : 'Acrescentar'), id && el('button', { type: 'button', class: 'perigo', onclick: () => {
        const fs = estado.feitos.filter((f) => f.lugar === id).length;
        if (!confirm(`Excluir ${l.nome}, os cuidados e ${plural(fs, 'anotação', 'anotações')} do histórico?`)) return;
        fechar();
        mudar((e) => ({ ...e, lugares: e.lugares.filter((x) => x.id !== id), cuidados: e.cuidados.filter((x) => x.lugar !== id), feitos: e.feitos.filter((x) => x.lugar !== id) }), `${l.nome}: excluído.`);
      } }, 'Excluir'))], () => {
      const nome = C.texto($('g-nome').value, 40), m = v ? C.lerInteiro($('g-mes').value) : null;
      if (!nome) return reclamar('g-nome', 'Dê um nome.');
      if (estado.lugares.some((x) => x.id !== id && x.nome.toLowerCase() === nome.toLowerCase())) return reclamar('g-nome', 'Já existe um com este nome. Use outro para não confundir.');
      if (m !== null && !(m >= 1 && m <= 50000)) return reclamar('g-mes', 'Escreva só números, como 1000.');
      const muda = { nome, detalhe: C.texto($('g-detalhe').value, 80), kmMes: m };
      fechar();
      if (id) return void mudar((e) => com(e, 'lugares', id, muda), 'Guardado.');
      const novo = C.novoId(), mod = Date.now();
      if (mudar((e) => ({ ...e, lugares: [...e.lugares, { id: novo, mod, tipo, leituras: [], ...muda }], cuidados: v ? [...e.cuidados, ...K.montar(K.COISAS.find((c) => c.id === tipo), novo, '', C.novoId, mod)] : e.cuidados }), `${nome}: acrescentado.`)) { if (v) irPara('p-fazer'); else abrirAcrescentar(novo); }
    });
  }
  function abrirAcrescentar(id) {
    const l = estado.lugares.find((x) => x.id === id);
    if (!l) return;
    const tem = (ch) => estado.cuidados.some((c) => c.lugar === id && c.chave === ch);
    abrir(`O que acrescentar em ${l.nome}?`, [el('button', { type: 'button', onclick: () => abrirAjuste(null, id) }, 'Escrever um cuidado meu'),
      K.COISAS.filter((c) => c.tipo === l.tipo).map((c) => el('fieldset', { class: 'sugestoes' }, el('legend', null, veiculo(l) ? 'Sugestões' : c.nome), c.cuidados.map((x) => el('label', { class: 'marca' }, el('input', { type: 'checkbox', value: x.chave }), el('span', null, x.nome, el('small', null, ` ${x.modo === 'data' ? 'você põe a data' : C.frequencia(x)}${tem(x.chave) ? ', já tem' : ''}`)))))),
      campo('n-grupo', el('span', null, 'Qual ', el('small', null, '(se tem mais de um)')), { maxlength: 40, placeholder: 'ex.: quarto' }), el('p', { class: 'erro-campo', id: 'n-erro', role: 'alert' }), el('div', { class: 'barra-fixa' }, el('button', { type: 'submit', class: 'principal' }, 'Acrescentar marcados'))], () => {
      const quais = [...janela.querySelectorAll('input[type=checkbox]:checked')].map((x) => x.value), grupo = C.texto($('n-grupo').value, 40);
      if (!quais.length) return void ($('n-erro').textContent = 'Marque pelo menos um.');
      const igual = quais.find((q) => estado.cuidados.some((c) => c.lugar === id && c.chave === q && c.grupo.toLowerCase() === grupo.toLowerCase()));
      if (igual) return void reclamar('n-grupo', `Já tem "${K.achar(igual, l.tipo).nome}". Diga qual é este, como "quarto", para não confundir.`);
      fechar();
      if (mudar((e) => (e.lugares.some((x) => x.id === id) ? { ...e, cuidados: [...e.cuidados, ...K.COISAS.filter((c) => c.tipo === l.tipo).flatMap((c) => K.montar(c, id, grupo, C.novoId, Date.now(), quais))] } : null), `${plural(quais.length, 'cuidado acrescentado', 'cuidados acrescentados')}. Diga há quanto tempo fez.`)) irPara('p-fazer');
    });
  }

  // ---- agenda ----
  function abrirAgenda(id) {
    const h = hoje(), todas = C.linhaDoTempo(estado, h, id ? '' : lugarFiltro).todas.filter((s) => !id || s.c.id === id), vao = todas.filter((s) => s.data !== null), fora = todas.length - vao.length;
    if (!vao.length) return;
    abrir(id ? 'Pôr na agenda' : `Pôr ${plural(vao.length, 'data', 'datas')} na agenda`, [
      escolha('a-aviso', 'Avisar', [['dia', 'No dia, às 9h'], ['vespera', 'Na véspera e no dia, às 9h'], ['semana', 'Uma semana antes e no dia, às 9h']], estado.aviso),
      el('p', { class: 'fraco' }, `Baixa um arquivo. Abra e confirme na agenda do aparelho. Mudou alguma data? Baixe de novo: cada item leva sempre o mesmo código, para a agenda trocar em vez de repetir. ${fora ? `${plural(fora, 'item sem data fica', 'itens sem data ficam')} de fora. ` : ''}O que já passou entra no próximo dia, às 9h.`),
      el('details', null, el('summary', null, 'O arquivo não abriu?'), el('p', null, 'No Google Agenda, a importação é pelo computador: Configurações, depois Importar e exportar. No iPhone, abra o arquivo pelo app Arquivos ou mande para você por e-mail.')),
      enviar('Baixar para a agenda')], () => {
      const aviso = $('a-aviso').value, agora = new Date();
      const ev = vao.map((s) => ({ id: s.c.id, data: C.diaNaAgenda(s.data, h, agora.getHours()), titulo: `${exemplo ? 'EXEMPLO: ' : ''}${C.nomeDoCuidado(s.c)}, ${s.lugar.nome}`, descricao: [`${s.adiado ? 'Adiado para' : s.c.modo === 'data' ? 'Vence em' : 'Previsto para'} ${C.br(s.data)}${s.estimado && !s.adiado ? ' (estimativa)' : ''}.`, `Intervalo: ${C.frequencia(s.c)}.`, s.kmAlvo !== null && `Km da próxima: ${(s.kmEstimado ? uns : km)(s.kmAlvo)}.`, 'Depois de fazer, marque em Casa e carro em dia.'].filter(Boolean).join('\n') }));
      Base.baixar(id ? `agenda-${Base.nomeArquivo(vao[0].c.nome)}.ics` : 'casa-e-carro.ics', C.ics(ev, agora.getTime(), aviso), 'text/calendar;charset=utf-8');
      fechar();
      const datas = new Map(vao.map((s) => [s.c.id, C.paraIso(s.data)]));
      mudar((e) => ({ ...e, aviso, cuidados: e.cuidados.map((c) => (datas.has(c.id) ? { ...c, agenda: datas.get(c.id) } : c)) }), 'Arquivo baixado. Abra para confirmar na agenda.', true);
    });
  }

  // ---- cópia ----
  function baixarCopia() {
    Base.baixar(`casa-e-carro${exemplo ? '-exemplo' : ''}-${hojeIso()}.json`, JSON.stringify({ ferramenta: CHAVE, ...estado, copia: hojeIso(), mudancas: 0 }), 'application/json');
    if (exemplo || travado) return;
    if (!soMemoria) estado = lerGuardado();
    gravar({ ...estado, copia: hojeIso(), mudancas: 0 });
    desenhar();
    avisar('Cópia baixada. Guarde fora deste aparelho.');
  }
  $('arquivo').addEventListener('change', async () => {
    const a = $('arquivo').files[0];
    $('arquivo').value = '';
    if (!a) return;
    if (a.size > 3e7) return avisar('O arquivo é grande demais para ser uma cópia desta ferramenta.');
    let r;
    try { r = C.conferirDados(JSON.parse(await a.text())); } catch { r = { ok: false, motivo: 'O arquivo não pôde ser lido. Escolha o .json que você baixou aqui.' }; }
    if (!r.ok) return avisar(r.motivo);
    if (exemplo) sairExemplo();
    const v = r.estado, tem = estado.lugares.length + estado.feitos.length > 0, resumo = `${plural(v.lugares.length, 'lugar', 'lugares')}, ${plural(v.cuidados.length, 'cuidado', 'cuidados')} e ${plural(v.feitos.length, 'anotação', 'anotações')}.${r.perdidos ? ` ${plural(r.perdidos, 'parte ilegível fica', 'partes ilegíveis ficam')} de fora.` : ''}`;
    const juntar = () => { fechar(); mudar((e) => C.juntar(e, v), 'Cópia trazida.'); }, trocar = () => { fechar(); mudar((e) => ({ ...v, criado: e.criado, copia: e.copia }), 'Trocado pela cópia.'); };
    if (!tem && !r.perdidos) return trocar();
    abrir('Trazer cópia', [el('p', null, `A cópia tem ${resumo}`), tem ? el('p', { class: 'fraco' }, 'Juntar não apaga nada. No que existe dos dois lados, vale o que foi mexido por último, e o que você excluiu aqui pode voltar.') : null, el('div', { class: 'linha' }, el('button', { type: 'button', class: 'principal', 'data-primeiro': true, onclick: tem ? juntar : trocar }, tem ? 'Juntar com o que tenho' : 'Trazer'), tem && el('button', { type: 'button', class: 'perigo', onclick: () => confirm('Trocar tudo que está aqui pelo que está na cópia?') && trocar() }, 'Trocar tudo pela cópia'))]);
  });

  // ---- exemplo: só na memória, nunca por cima do que a pessoa tem ----
  function entrarExemplo() {
    if (soMemoria && !exemplo && estado.lugares.length && !confirm('O que você anotou não está guardado e se perde ao abrir o exemplo. Continuar?')) return;
    exemplo = true; folhaDe = itemHist = lugarFiltro = ''; tudoDepois = tudoConfira = false;
    estado = dadosExemplo();
    irPara('p-fazer');
  }
  function sairExemplo() { exemplo = false; folhaDe = itemHist = lugarFiltro = ''; estado = lerGuardado(); irPara('p-fazer'); }
  function dadosExemplo() {
    const h = hoje(), d = (n) => C.paraIso(h - n), e = C.vazio(d(400)), id = C.novoId;
    const casa = { id: id(), mod: 1, tipo: 'casa', nome: 'Casa', detalhe: '', kmMes: null, leituras: [] };
    const carro = { id: id(), mod: 1, tipo: 'carro', nome: 'Carro prata', detalhe: 'Hatch 1.0, ano 2019', kmMes: null, leituras: [[210, 41800], [120, 44350], [58, 46100], [12, 47420]].map(([n, k]) => ({ data: d(n), km: k })) };
    e.lugares = [carro, casa];
    const poe = (l, ch, feitos, muda) => { const x = K.achar(ch, l.tipo), c = { ...K.montar({ cuidados: [x] }, l.id, '', id, 1, [ch])[0], pergunta: false, ...muda }; e.cuidados.push(c); for (const [n, centavos, k, onde] of feitos) e.feitos.push(novoFeito({ mod: 1, cuidado: c.id, lugar: l.id, data: d(n), centavos: centavos ?? null, km: k ?? null, onde: onde || '' })); return c; };
    poe(carro, 'oleo', [[640, 21000, 28900, 'Oficina do bairro'], [318, 23500, 38100, 'Oficina do bairro']]);
    poe(carro, 'pneus', [[36], [9]]);
    poe(carro, 'rodizio', [[330, 16000, 37800, 'Loja de pneus'], [52, 18000, 46280, 'Loja de pneus']]);
    poe(carro, 'freios', []);
    poe(carro, 'filtro-ar', [[318, 6500, 38100, 'Oficina do bairro']]);
    poe(carro, 'ipva', [], { base: C.paraIso(h + 24) });
    poe(carro, 'seguro', [[205, 189000]], { base: C.paraIso(h + 160) });
    e.feitos.push(novoFeito({ mod: 1, lugar: carro.id, nome: 'Troca da bateria', data: d(149), centavos: 42000, km: 43500, onde: 'Autoelétrica' }));
    poe(casa, 'gas', [[196, 11500], [149, 11500], [100, 12000], [52, 12000]]);
    poe(casa, 'refil', [[380, 8990], [195, 9490]]);
    poe(casa, 'galao', [[31, 1400], [22, 1400], [14, 1400], [5, 1500]]);
    poe(casa, 'ar-filtro', [[62], [18]]);
    poe(casa, 'caixa', [[120, 18000, null, 'Diarista']]);
    poe(casa, 'raiva', [[290, 0, null, 'Campanha da prefeitura']]);
    poe(casa, 'extintor', [], { base: C.paraIso(h + 75) });
    return e;
  }

  // ---- desenhar tudo ----
  function desenharAvisos() {
    const r = [], h = hoje(), nota = (cl, t, ...b) => el('div', { class: 'nota ' + cl }, el('p', null, t), b.length && el('div', { class: 'linha' }, b));
    if (exemplo) r.push(nota('alerta exemplo', 'Exemplo inventado. Mexa à vontade: nada daqui é guardado.', el('button', { type: 'button', id: 'sair-exemplo', onclick: sairExemplo }, 'Usar com as minhas coisas')));
    else {
      if (travado) r.push(nota('erro', travado, el('button', { type: 'button', onclick: () => { let b = ''; try { b = localStorage.getItem(BRUTO) || ''; } catch { /* sem acesso */ } Base.baixar('casa-e-carro-original.json', b, 'application/json'); } }, 'Baixar o original')));
      if (soMemoria) r.push(nota('erro', 'Este navegador não está guardando: pode estar sem espaço ou em aba anônima. Baixe uma cópia antes de fechar a página.', estado.lugares.length > 0 && el('button', { type: 'button', onclick: baixarCopia }, 'Baixar cópia')));
      const est = Base.ler(ESTRAGADO, null);
      if (Array.isArray(est) && est.length) r.push(nota('alerta', 'Uma parte do que estava guardado não pôde ser lida. O original foi separado.', el('button', { type: 'button', onclick: () => est.forEach((t, i) => Base.baixar(`casa-e-carro-original-${i + 1}.txt`, String(t))) }, 'Baixar o original'), el('button', { type: 'button', onclick: () => { if (confirm('Apagar o original separado?')) { Base.esquecer(ESTRAGADO); desenhar(); } } }, 'Apagar o original')));
      const f = C.faltaCopia(estado, h);
      if (f && estado.feitos.length) r.push(nota('', f.nunca ? 'Você já tem bastante coisa anotada e nenhuma cópia fora daqui.' : `Faz ${f.dias} dias que você não baixa uma cópia.`, el('button', { type: 'button', onclick: baixarCopia }, 'Baixar cópia')));
    }
    $('avisos').replaceChildren(...r);
    $('avisos').hidden = !r.length;
  }
  function desenhar() {
    diaDesenhado = hoje();
    if (lugarFiltro && !estado.lugares.some((l) => l.id === lugarFiltro)) lugarFiltro = '';
    const tem = estado.lugares.length > 0;
    document.body.classList.toggle('tem-dados', tem);
    if (folhaDe && tem) desenharFolha(); else folhaDe = '';
    $('comeco').hidden = tem || !!travado; $('uso').hidden = !tem || !!folhaDe; $('folha').hidden = !folhaDe;
    desenharAvisos();
    if (!tem) desenharComeco();
    else if (!folhaDe) ({ 'p-fazer': desenharFazer, 'p-historico': desenharHistorico, 'p-itens': desenharItens })[aba]();
    if (document.activeElement === document.body || !document.activeElement) if (focoEm) refocar();
  }
  const trocaAba = Base.abas(document.querySelector('.abas'), (id) => { aba = id; desenhar(); });
  function irPara(id) { aba = id; focoEm = ''; trocaAba(id); scrollTo(0, 0); }

  $('exemplo').addEventListener('click', entrarExemplo);
  addEventListener('storage', (e) => { if ((e.key === null || e.key === BRUTO) && !exemplo) { const novo = lerGuardado(); if (!soMemoria) { estado = novo; semPerder(); } } });
  /** Outra aba gravou: redesenha sem apagar o que está sendo digitado na pergunta. */
  function semPerder() {
    const qual = () => document.querySelector('.pergunta')?.dataset.qual;
    const era = qual(), lidos = [...document.querySelectorAll('.pergunta input, .pergunta select')].map((x) => [x.id, x.value]), foco = document.activeElement?.id;
    desenhar();
    if (!era || qual() !== era) return;
    for (const [id, v] of lidos) if ($(id)) $(id).value = v;
    if (lidos.some(([id]) => id === foco)) $(foco)?.focus({ preventScroll: true });
  }
  // Página aberta de um dia para o outro: refaz as contas ao voltar.
  const virouDia = () => { if (!document.hidden && !janela.open && hoje() !== diaDesenhado) desenhar(); };
  document.addEventListener('visibilitychange', virouDia);
  setInterval(virouDia, 60000);
  addEventListener('beforeunload', (e) => { if (soMemoria && !exemplo && estado.mudancas) e.preventDefault(); });
  estado = lerGuardado();
  desenhar();
})();
