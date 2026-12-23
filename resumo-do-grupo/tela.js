(function () {
  'use strict';
  const { el, $ } = Base, R = Resumo, CHAVE = 'resumo-grupo', DIA = R.DIA;
  const agora = () => Leitor.relogio(new Date());
  const plural = (n, um, varios) => n.toLocaleString('pt-BR') + ' ' + (n === 1 ? um : varios);
  const curtoDia = (t) => R.NOME_SEMANA[R.semanaDe(t)].slice(0, 3);
  const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const isoDia = (t) => new Date(t).toISOString().slice(0, 10);
  /** O que está aberto agora. Some quando a página fecha. */
  let aberta = null, vez = 0;

  // ---- memória ----
  let memoria = lerMemoria(), avisouCota = false;
  function lerMemoria() {
    const m = R.arrumarMemoria(Base.ler(CHAVE));
    let cru = null;
    try { cru = localStorage.getItem('30f:' + CHAVE); } catch { /* sem armazenamento */ }
    if (cru && cru !== 'null' && !Array.isArray(Base.ler(CHAVE)?.grupos)) m.estragada = true;
    return m;
  }
  /** Lê de novo antes de gravar: outra aba pode ter mexido. */
  function gravar(mudar) {
    const m = lerMemoria();
    // O que veio estragado fica ao lado: gravar por cima apagaria de vez.
    if (m.estragada) try { localStorage.setItem('30f:' + CHAVE + ':estragado', localStorage.getItem('30f:' + CHAVE)); } catch { return Base.recado('Sem espaço para guardar. Esta página não vai lembrar do grupo.'); }
    delete m.estragada;
    mudar(m);
    m.desde ??= agora();
    memoria = R.arrumarMemoria(m);
    if (!Base.guardar(CHAVE, memoria) && !avisouCota) { avisouCota = true; Base.recado('O navegador não deixou guardar. Tudo funciona, mas esta página não vai lembrar do grupo.'); }
    desenharMemoria();
  }
  const grupoDe = (chave) => memoria.grupos.find((g) => g.chave === chave);
  function gravarGrupo(mudar) {
    if (!aberta) return;
    Object.assign(aberta.grupo, mudar);
    if (!aberta.chave || aberta.exemplo) return;
    gravar((m) => {
      const g = m.grupos.find((x) => x.chave === aberta.chave);
      if (g) Object.assign(g, mudar); else m.grupos.push({ ...aberta.grupo, ...mudar, chave: aberta.chave, nome: aberta.nome });
    });
  }

  // ---- trabalho em fatias, para a tela não travar ----
  let quadro = 0;
  /** De tempo em tempo espera a tela ser pintada: só o canal deixaria o andamento parado. O relógio cobre a aba escondida, que não pinta. */
  const respiro = () => new Promise((ok) => { if (performance.now() - quadro > 80) { const segue = () => { quadro = performance.now(); ok(); }; const t = setTimeout(segue, 60); requestAnimationFrame(() => { clearTimeout(t); segue(); }); return; } const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(); }; c.port2.postMessage(0); });
  /** Roda um gerador em pedaços curtos. Devolve undefined se outro trabalho tomou o lugar. */
  async function rodar(g, valeAinda, andou) {
    for (;;) {
      const fim = performance.now() + 14;
      let r;
      do { r = g.next(); if (r.done) return valeAinda() ? r.value : undefined; } while (performance.now() < fim);
      andou?.(r.value);
      await respiro();
      if (!valeAinda()) return undefined;
    }
  }

  // ---- abrir ----
  function erroAbrir(t) { $('abrir-erro').hidden = !t; $('abrir-erro').textContent = t || ''; }
  function lendo(sim, t = 'Lendo a conversa...') { $('lendo').hidden = !sim; $('lendo-texto').textContent = t; $('barra').value = 0; }
  async function abrirArquivo(arquivo) {
    if (!arquivo) return;
    const minha = ++vez;
    voltarAoInicio();
    lendo(true);
    try {
      const { texto, nome } = await Leitor.abrir(arquivo);
      if (minha === vez) await mostrarConversa(texto, { nome });
    } catch (x) {
      if (minha !== vez) return;
      lendo(false);
      erroAbrir(x instanceof Leitor.Falha ? x.message : 'Não consegui ler este arquivo. Se ele está na nuvem, baixe para o aparelho e tente de novo.');
      if (!(x instanceof Leitor.Falha)) console.warn(x);
      $('escolher').focus();
    }
  }
  async function mostrarConversa(texto, op = {}) {
    const minha = ++vez, vale = () => minha === vez;
    erroAbrir('');
    lendo(true);
    const conversa = await rodar(Leitor.ler(texto, { agora: agora(), ordem: op.ordem }), vale, (p) => ($('barra').value = p));
    if (!conversa) return;
    const gente = conversa.mensagens.filter((m) => m.autor != null);
    if (!gente.length) { lendo(false); erroAbrir('Não achei mensagens de ninguém aqui. Confira se copiou com o nome e a hora, como "[23/12, 10:05] Nome: texto".'); return; }
    const nome = op.nome || conversa.nomeGrupo || '', chave = R.chaveGrupo(nome), guardado = !op.exemplo && chave ? grupoDe(chave) : null;
    let ultima = -Infinity;
    for (const m of gente) if (m.t > ultima) ultima = m.t;
    const g = R.marcarLeitura(guardado ? { ...guardado } : { chave, nome, eu: '', apelidos: [], ate: null, antes: null, visto: null, feitos: [] }, ultima, agora());
    if (op.exemplo) Object.assign(g, { eu: Exemplo.eu.nome, apelidos: Exemplo.eu.apelidos });
    const nomes = conversa.participantes.map((p) => p.nome);
    if (!g.eu) {
      // Conversa a dois: o arquivo tem o nome da outra pessoa. Em grupo: o nome que você já usou em outro.
      if (nomes.length === 2 && !conversa.grupo && nomes.includes(nome)) g.eu = nomes.find((n) => n !== nome);
      else { const x = memoria.grupos.filter((k) => k.eu && nomes.includes(k.eu)).sort((a, b) => (b.visto || 0) - (a.visto || 0))[0]; if (x) { g.eu = x.eu; g.apelidos = x.apelidos; } }
    }
    aberta = { texto, conversa, nome, chave, exemplo: !!op.exemplo, grupo: g, ultima, primeira: gente[0].t, extras: [], fora: new Set(), periodo: op.periodo || (g.antes != null ? 'ultima' : gente.length <= 80 ? 'tudo' : '7d'), escolhida: op.escolhida || null };
    if (!op.exemplo) gravarGrupo({ eu: g.eu, apelidos: g.apelidos, ate: g.ate, antes: g.antes, visto: g.visto });
    await analisar();
    if (vale()) { window.scrollTo(0, 0); $('achei').focus({ preventScroll: true }); }
  }
  const desdeDe = (a) => ({ ultima: a.grupo.antes ?? -Infinity, '24h': a.ultima - DIA, '7d': a.ultima - 7 * DIA, tudo: -Infinity, escolher: a.escolhida ?? -Infinity })[a.periodo];
  let analise = 0;
  async function analisar() {
    const comeco = performance.now(), a = aberta, minha = ++analise, vale = () => minha === analise && a === aberta;
    if ($('resultado').hidden) lendo(true, 'Procurando o que importa...');
    const eu = a.grupo.eu ? { nome: a.grupo.eu, apelidos: a.grupo.apelidos } : null;
    const r = await rodar(R.achar(a.conversa, { desde: desdeDe(a), eu }), vale, (p) => { $('barra').value = p; if (performance.now() - comeco > 400) $('intervalo').textContent = 'Procurando no período... ' + Math.round(p * 100) + '%'; });
    if (!r) return;
    // Pedido que ficou aberto na leitura anterior não some só porque a página já tinha mostrado.
    if (eu && a.periodo === 'ultima' && a.grupo.antes != null) {
      const velhos = await rodar(R.achar(a.conversa, { desde: a.grupo.antes - 14 * DIA, eu }), vale);
      if (!velhos) return;
      const ja = new Set(r.pedidos.map((p) => p.i));
      a.r = r; r.pedidos.push(...velhos.pedidos.filter((p) => !ja.has(p.i) && p.respondi == null && a.conversa.mensagens[p.i].t < a.grupo.antes && !feito(p.i)).map((p) => ({ ...p, antigo: true })));
    }
    a.r = r; a.eu = eu; a.iaPronta = false;
    lendo(false);
    $('entrada').hidden = true; $('resultado').hidden = false; $('outra').hidden = false; $('subtitulo').hidden = true;
    $('memoria').hidden = false;
    desenhar();
    if ($('ia').open) fazerIA();
  }
  function voltarAoInicio() {
    aberta = null; analise++;
    $('resultado').hidden = true; $('entrada').hidden = false; $('outra').hidden = true; $('subtitulo').hidden = false;
    $('busca').value = ''; $('busca-lista').replaceChildren(); $('busca-conta').textContent = '';
    for (const id of ['ia-texto', 'ia-volta']) $(id).value = '';
    $('ia-final').hidden = true; $('ia').open = false;
    lendo(false); erroAbrir(''); desenharMemoria();
  }

  // ---- peças ----
  /** Texto com os trechos que dispararam a regra marcados. Texto comprido é cortado em volta da primeira marca. */
  function marcado(texto, faixas = [], limite = 280) {
    faixas = faixas.filter(([i, f]) => f > i).sort((a, b) => a[0] - b[0]);
    let ini = 0, fim = texto.length;
    if (texto.length > limite) { if (faixas[0] && faixas[0][0] > limite - 60) ini = Math.max(0, faixas[0][0] - 90); fim = Math.min(texto.length, ini + limite); }
    const saida = [ini ? '\u2026' : ''];
    let k = ini;
    for (const [i, f] of faixas) { if (i < k || f > fim) continue; saida.push(texto.slice(k, i), el('mark', null, texto.slice(i, f))); k = f; }
    saida.push(texto.slice(k, fim), fim < texto.length ? '\u2026' : '');
    return saida;
  }
  const quandoFoi = (m) => el('span', { class: 'hora' }, el('b', null, curtoDia(m.t) + ' ' + R.diaDe(m.t)), ' ', R.horaDe(m.t));
  const corpoDe = (m) => (m.tipo === 'enquete' ? 'Enquete: ' + m.pergunta + ' (' + m.opcoes.join('; ') + ')' : m.texto || (m.arquivo ? 'Arquivo: ' + m.arquivo : m.tipo === 'apagada' ? 'Mensagem apagada' : m.midia ? m.midia[0].toUpperCase() + m.midia.slice(1) : ''));
  function fala(i, faixas, classe) {
    const m = aberta.conversa.mensagens[i];
    return el('button', { type: 'button', class: 'fala ' + (classe || ''), title: 'Ver a conversa em volta', onclick: () => verContexto(i) },
      el('span', { class: 'cab' }, el('b', null, m.autor), quandoFoi(m)), el('span', { class: 'dito' }, marcado(corpoDe(m), faixas)));
  }
  const faixasDe = (texto, partes) => partes.map((p) => { const i = texto.indexOf(p); return [i, i < 0 ? -1 : i + p.length]; });
  const nota = (...t) => el('p', { class: 'meta' }, t);
  function lista(itens, desenhar, quantos = 5) {
    const ul = el('ul', { class: 'lista' });
    let k = 0;
    const mais = el('button', { type: 'button', class: 'mais', onclick: () => { const de = k; botar(50); ul.children[de]?.querySelector('button, input')?.focus(); } });
    const botar = (n) => {
      const pedaco = document.createDocumentFragment();
      for (const fim = Math.min(itens.length, k + n); k < fim; k++) pedaco.append(desenhar(itens[k]));
      ul.append(pedaco);
      mais.hidden = k >= itens.length;
      mais.textContent = 'Ver mais ' + Math.min(50, itens.length - k) + (itens.length - k > 50 ? ' de ' + (itens.length - k).toLocaleString('pt-BR') : '');
    };
    botar(itens.length <= quantos + 1 ? itens.length : quantos);
    return [ul, mais];
  }

  // ---- resultado ----
  const digital = (i) => { const m = aberta.conversa.mensagens[i]; return R.marca(m.t + '|' + m.autor + '|' + m.texto); };
  const feito = (i) => aberta.grupo.feitos.length > 0 && aberta.grupo.feitos.includes(digital(i));
  function marcarFeito(i, sim) {
    const d = digital(i), base = (aberta.chave && !aberta.exemplo && lerMemoria().grupos.find((g) => g.chave === aberta.chave)?.feitos) || aberta.grupo.feitos;
    gravarGrupo({ feitos: [...base.filter((x) => x !== d), ...(sim ? [d] : [])].slice(-400) });
    manchete(); indice();
  }
  const caixaFeito = (i, li) => el('label', { class: 'marca' }, el('input', { type: 'checkbox', checked: feito(i), onchange: (e) => { marcarFeito(i, e.target.checked); li().classList.toggle('feito', e.target.checked); } }), 'Feito');
  const datasVivas = () => aberta.r.datas.filter((d) => d.superada == null && !passou(d));
  const passou = (d) => { const n = agora(); return (d.ate ?? d.dia) + (d.min != null ? (d.minFim ?? d.min + 60) * 6e4 : DIA) <= n; };
  const paraAgenda = () => datasVivas().filter((d) => !aberta.fora.has(d));

  function manchete() {
    const { r, eu } = aberta, p = r.pedidos.filter((x) => x.respondi == null && !feito(x.i)).length, m = r.mudancas.filter((x) => x.ultima).length, d = datasVivas().length;
    const partes = [];
    if (p) partes.push(p === 1 ? '1 coisa espera você' : p + ' coisas esperam você');
    if (m) partes.push(m === 1 ? '1 plano mudou' : m + ' planos mudaram');
    if (d && partes.length < 2) partes.push(d === 1 ? '1 data pela frente' : d + ' datas pela frente');
    const inicio = !eu ? '' : p ? '' : 'Não achei pedido esperando você';
    $('manchete').textContent = (inicio ? inicio + (partes.length ? '. ' : '.') : '') + (partes.length ? partes.join(' e ') + '.' : inicio ? '' : 'Nada chamou a atenção das regras neste período.');
  }
  const SECOES = [
    ['pedidos', 'Pediram a você', 'para você'], ['mudancas', 'Mudou o plano', 'mudou'], ['combinados', 'Combinado', 'combinado'], ['datas', 'Datas', 'datas', 'data'], ['todos', 'Pediram a todos', 'para todos'],
    ['avisos', 'Avisos', 'avisos', 'aviso'], ['dinheiro', 'Dinheiro e Pix', 'dinheiro'], ['perguntas', 'Sem resposta', 'sem resposta'], ['links', 'Links', 'links', 'link'], ['arquivos', 'Arquivos e mídia', 'arquivos', 'arquivo'],
  ];
  const quantos = (id) => { const r = aberta.r; return id === 'mudancas' ? r.mudancas.filter((x) => x.ultima).length : id === 'pedidos' ? r.pedidos.filter((x) => !feito(x.i)).length : id === 'arquivos' ? Object.values(r.midias).reduce((a, b) => a + b, 0) : id === 'datas' ? datasVivas().length : r[id].length; };
  function indice() {
    const ir = (alvo, foco) => (e) => { e.preventDefault(); alvo.scrollIntoView(); foco.focus({ preventScroll: true }); };
    $('indice').replaceChildren(...SECOES.filter(([id]) => $('s-' + id)).map(([id, , varios, um]) => { const n = quantos(id), s = $('s-' + id); return el('a', { href: '#s-' + id, onclick: ir(s, s.querySelector('h3')) }, el('b', null, n.toLocaleString('pt-BR')), ' ', n === 1 && um ? um : varios); }),
      el('a', { href: '#procura', class: 'ir-busca', onclick: ir($('procura'), $('busca')) }, 'Procurar uma palavra'));
  }

  const DESENHO = {
    pedidos(p) {
      const m = aberta.conversa.mensagens[p.i], faixas = R.chamados(aberta.eu).flatMap((n) => { const i = m.n.indexOf(n); return i < 0 ? [] : [[i, i + n.length]]; }).slice(0, 1);
      const li = el('li', { class: feito(p.i) && 'feito' });
      li.append(fala(p.i, faixas), el('div', { class: 'pe' }, nota(p.antigo && el('b', null, 'De antes da última vez. '), p.talvez ? 'Talvez seja com você: ' + p.motivo + '. ' : p.motivo[0].toUpperCase() + p.motivo.slice(1) + '. ', p.respondi != null ? el('span', { class: 'ok' }, 'Você escreveu depois, ' + R.diaDe(aberta.conversa.mensagens[p.respondi].t) + ' ' + R.horaDe(aberta.conversa.mensagens[p.respondi].t) + '.') : el('strong', null, 'Você não escreveu depois.')), caixaFeito(p.i, () => li)));
      return li;
    },
    todos(p) { const li = el('li', { class: feito(p.i) && 'feito' }); li.append(fala(p.i), el('div', { class: 'pe' }, nota(p.respondi != null ? 'Você escreveu depois.' : ''), caixaFeito(p.i, () => li))); return li; },
    mudancas(x) {
      const n = x.corrente.length, novo = x.novo, velha = n > 1 && !x.talvez && aberta.r.datas.find((d) => d.mencoes.includes(x.corrente[n - 2]) && d.min != null);
      return el('li', { class: 'corrente' }, el('ol', null, x.corrente.map((i, k) => el('li', { class: k < n - 1 ? 'antes' + (x.talvez ? ' duvidoso' : '') : 'agora' }, el('span', { class: 'etapa' }, k < n - 1 ? (x.talvez ? 'Antes, talvez' : 'Antes') : x.caiu ? 'Caiu' : 'Depois'), fala(i, k === n - 1 && novo ? [[novo.ini, novo.fim]] : [])))),
        novo && nota('Ficou para ', el('strong', null, R.quandoTexto(novo)), novo.min == null && velha ? '. Antes era às ' + R.hora(velha.min) + '; a hora nova não foi dita.' : '.'),
        x.talvez && nota('Não tenho certeza de que as duas falam do mesmo plano. Toque para ler em volta.'),
        n === 1 && nota('Não achei a mensagem do plano antigo.'));
    },
    combinados(c) {
      const quem = [...new Set(c.tambem.map((i) => aberta.conversa.mensagens[i].autor))];
      return el('li', null, c.assunto != null && el('div', { class: 'assunto' }, fala(c.assunto, [], 'menor')), fala(c.i),
        nota(c.tipo === 'oferta' ? 'Ficou de fazer.' : c.assunto != null ? 'Em cima, o que parece ter sido combinado.' : c.completa ? '' : 'Não achei o assunto.', quem.length ? ' Também: ' + quem.slice(0, 4).join(', ') + '.' : '', c.mudouEm != null && el('strong', null, ' Mudou depois, em ' + R.diaDe(aberta.conversa.mensagens[c.mudouEm].t) + '.')));
    },
    datas(d) {
      const x = new Date(d.dia), hoje = R.inicioDoDia(agora()), falta = Math.round((d.dia - hoje) / DIA), viva = d.superada == null && !passou(d);
      const perto = d.superada != null ? 'mudou depois' : !viva ? 'já passou' : falta <= 0 ? 'hoje' : falta === 1 ? 'amanhã' : 'em ' + falta + ' dias';
      const m = aberta.conversa.mensagens[d.i], citadas = (m.datas || []).filter((k) => !k.negada), dd = (citadas.some((k) => k.dia === d.dia) ? citadas.filter((k) => k.dia === d.dia) : citadas).slice(0, 1).map((k) => [k.ini, k.fim]), nome = R.quandoTexto(d);
      return el('li', { class: 'data' + (viva ? '' : ' morta') }, el('div', { class: 'folha', 'aria-hidden': 'true' }, el('span', null, curtoDia(d.dia)), el('b', null, x.getUTCDate()), el('span', null, MES[x.getUTCMonth()])),
        el('div', null, el('p', { class: 'evento' }, el('b', null, d.titulo)), el('p', { class: 'meta' }, el('span', { class: 'so-leitor' }, nome + '. '), d.ate ? 'até ' + R.diaDe(d.ate) + ', ' : '', d.min != null ? el('strong', null, R.hora(d.min) + (d.minFim ? ' às ' + R.hora(d.minFim) : '')) : 'sem hora', ', ' + perto, d.incerta && el('span', { class: 'duvida' }, ' Confira: o dia ou a hora não ficou claro.'), viva && d.mexida != null && el('span', { class: 'duvida' }, ' Falaram de mudança depois, em ' + R.diaDe(aberta.conversa.mensagens[d.mexida].t) + '.')),
          fala(d.i, dd, 'menor'), viva && el('label', { class: 'marca' }, el('input', { type: 'checkbox', checked: !aberta.fora.has(d), 'aria-label': 'Levar para a agenda: ' + d.titulo + ', ' + nome, onchange: (e) => { if (e.target.checked) aberta.fora.delete(d); else aberta.fora.add(d); botaoAgenda(); } }), 'Levar para a agenda')));
    },
    avisos: (p) => el('li', null, fala(p.i)),
    dinheiro(d) {
      const m = aberta.conversa.mensagens[d.i];
      return el('li', null, fala(d.i, faixasDe(m.texto, [...d.valores, ...(d.pix ? [d.pix.chave] : [])])),
        d.pix && el('div', { class: 'pix' }, el('p', null, el('b', null, 'Chave Pix (' + d.pix.tipo + ')'), ', mandada por ', el('b', null, m.autor), '. ', 'Não dá para saber daqui se é verdadeira. Antes de pagar, confirme com a pessoa por ligação e confira o nome que o banco mostra.'), el('button', { type: 'button', onclick: () => Base.copiar(d.pix.chave, 'Chave copiada. Confira o nome no banco antes de pagar.') }, 'Copiar chave')));
    },
    perguntas: (p) => el('li', null, fala(p.i), p.enquete ? nota('Enquete. Veja no grupo se falta o seu voto.') : p.minha && nota(el('strong', null, 'Você perguntou.'))),
    links: (k) => el('li', { class: 'link' }, el('a', { href: k.url, target: '_blank', rel: 'noopener noreferrer' }, el('b', null, k.host), el('span', null, R.curto(k.url.replace(/^https?:\/\/(?:www\.)?/, ''), 90))), fala(k.i, [], 'menor')),
    arquivos: (k) => el('li', null, fala(k.i, [], 'menor')),
  };
  function secao(id, titulo, itens) {
    const dentro = [];
    if (id === 'datas') { const mortas = itens.filter((d) => d.superada != null || passou(d)); itens = itens.filter((d) => !mortas.includes(d)); if (itens.length) dentro.push(...lista(itens, DESENHO.datas, 6)); if (mortas.length) dentro.push(el('details', null, el('summary', null, plural(mortas.length, 'data que passou ou mudou', 'datas que passaram ou mudaram')), lista(mortas, DESENHO.datas, 20))); }
    else if (id === 'mudancas') dentro.push(...lista(itens.filter((x) => x.ultima), DESENHO.mudancas, 4));
    else if (id === 'arquivos') { dentro.push(el('p', { class: 'midias' }, Object.entries(aberta.r.midias).sort((a, b) => b[1] - a[1]).map(([t, n]) => el('span', null, el('b', null, n.toLocaleString('pt-BR')), ' ' + (n === 1 ? t : t === 'mídia' ? 'mídias' : t + 's'))))); if (itens.length) dentro.push(...lista(itens, DESENHO.arquivos, 3)); else dentro.push(nota('O arquivo foi exportado sem mídia: só dá para contar.')); }
    else dentro.push(...lista(itens, DESENHO[id]));
    return el('section', { id: 's-' + id, class: 'secao secao-' + id }, el('h3', { tabindex: '-1' }, titulo), dentro);
  }
  function desenhar() {
    const { r, conversa, grupo, nome } = aberta;
    $('grupo').textContent = nome || (aberta.conversa.participantes.length ? 'Mensagens coladas ou sem nome de grupo' : 'Conversa');
    $('intervalo').textContent = r.total ? `${plural(r.total, 'mensagem', 'mensagens')} de ${plural(r.pessoas, 'pessoa', 'pessoas')}, de ${curtoDia(r.primeira)} ${R.diaDe(r.primeira)} ${R.horaDe(r.primeira)} a ${curtoDia(r.ultima)} ${R.diaDe(r.ultima)} ${R.horaDe(r.ultima)}` : 'Nenhuma mensagem neste período.';
    const chips = [...(grupo.antes != null ? [['ultima', 'Desde a última vez']] : []), ['24h', 'Últimas 24 h'], ['7d', '7 dias'], ['tudo', 'Tudo'], ['escolher', 'Escolher o dia']];
    $('periodos').replaceChildren(...chips.map(([v, t]) => el('button', { type: 'button', 'aria-pressed': String(aberta.periodo === v), onclick: () => { aberta.periodo = v; if (v === 'escolher' && aberta.escolhida == null) aberta.escolhida = R.inicioDoDia(aberta.ultima); analisar(); } }, t)));
    $('de-quando').hidden = aberta.periodo !== 'escolher';
    Object.assign($('desde'), { min: isoDia(aberta.primeira), max: isoDia(aberta.ultima), value: isoDia(aberta.escolhida ?? aberta.ultima) });
    const troca = conversa.ordem === 'dma' ? 'mda' : 'dma';
    $('ordem-aviso').hidden = !conversa.ordemIncerta && !aberta.trocou;
    if (!$('ordem-aviso').hidden) $('ordem-aviso').replaceChildren(`Li as datas como ${conversa.ordem === 'dma' ? 'dia/mês' : 'mês/dia'}. `, el('button', { type: 'button', class: 'elo', onclick: async () => { const a = aberta; await mostrarConversa(a.texto, { nome: a.nome, exemplo: a.exemplo, ordem: troca }); if (aberta) { aberta.trocou = true; desenhar(); } } }, troca === 'mda' ? 'Está trocado, ler como mês/dia' : 'Voltar para dia/mês'));
    desenharEu();
    const tem = { ...r, arquivos: Object.keys(r.midias).length ? r.arquivos : [] };
    $('secoes').replaceChildren(...SECOES.filter(([id]) => (id === 'arquivos' ? Object.keys(r.midias).length : tem[id].length)).map(([id, t]) => secao(id, t, tem[id])),
      ...(r.citou.length ? [el('details', { class: 'secao' }, el('summary', null, 'Citaram você, sem pedir nada (' + r.citou.length + ')'), lista(r.citou, DESENHO.avisos))] : []),
      ...(r.assuntos.length ? [el('section', { class: 'secao', id: 's-assuntos' }, el('h3', null, 'Palavras mais repetidas'), el('div', { class: 'linha' }, r.assuntos.map((x) => el('button', { type: 'button', onclick: () => { $('busca').value = x.palavra; procurar(); $('procura').scrollIntoView(); } }, x.palavra, el('small', null, x.vezes)))))] : []));
    if (!$('secoes').children.length) $('secoes').append(el('p', { class: 'vazio' }, r.total ? 'As regras não acharam nada neste período. Escolha um período maior ou procure uma palavra embaixo.' : 'Nenhuma mensagem neste período. Escolha um período maior.'));
    manchete(); indice(); botaoAgenda();
  }
  function botaoAgenda() { const n = paraAgenda().length; $('agenda').hidden = !datasVivas().length; $('agenda').disabled = !n; $('agenda').textContent = n ? `Baixar ${plural(n, 'data', 'datas')} para a agenda` : 'Nenhuma data marcada'; }

  // ---- quem é você ----
  function desenharEu(abrir) {
    const { grupo, conversa } = aberta, caixa = $('eu');
    const escolher = (n) => { gravarGrupo({ eu: n, apelidos: n === grupo.eu ? grupo.apelidos : memoria.grupos.find((g) => g.eu === n)?.apelidos || [] }); analisar(); };
    if (grupo.eu && !abrir) {
      const apelidos = el('input', { type: 'text', id: 'apelidos', value: grupo.apelidos.join(', '), maxlength: 200, autocomplete: 'off', placeholder: 'Rê, Renatinha, mãe do Theo', onchange: (e) => { gravarGrupo({ apelidos: e.target.value.split(/[,;\n]/).map((x) => x.trim().slice(0, 40)).filter(Boolean).slice(0, 12) }); const aberto = caixa.querySelector('details').open; analisar().then(() => { const d = caixa.querySelector('details'); if (d) d.open = aberto; }); } });
      caixa.replaceChildren(el('details', { class: 'eu-sou' }, el('summary', null, el('span', null, 'Você é ', el('b', null, grupo.eu), grupo.apelidos.length ? el('span', { class: 'fraco' }, ' (' + grupo.apelidos.join(', ') + ')') : '')),
        el('label', { for: 'apelidos' }, 'Como mais chamam você aqui? ', el('small', null, 'separe por vírgula'), apelidos), el('button', { type: 'button', onclick: () => desenharEu(true) }, 'Não sou eu, trocar')));
      return;
    }
    const nomes = conversa.participantes.map((p) => p.nome), chips = el('div', { class: 'linha' });
    const botar = (ate) => chips.replaceChildren(...nomes.slice(0, ate).map((n) => el('button', { type: 'button', onclick: () => escolher(n) }, n)), ...(nomes.length > ate ? [el('button', { type: 'button', class: 'elo', onclick: () => botar(400) }, 'Ver os outros ' + (nomes.length - ate))] : []));
    botar(8);
    const campo = el('input', { type: 'text', id: 'meu-nome', maxlength: 60, autocomplete: 'off', placeholder: 'Seu nome' });
    const usar = () => { const v = campo.value.trim(); if (v.length > 1) escolher(v); else { campo.setAttribute('aria-invalid', 'true'); campo.focus(); } };
    campo.addEventListener('keydown', (e) => e.key === 'Enter' && usar());
    caixa.replaceChildren(el('div', { class: 'quem-sou' }, el('p', null, el('b', null, 'Quem é você nesta conversa?'), ' Toque no seu nome para eu separar o que pediram a você.'), chips, el('details', null, el('summary', null, 'Não estou na lista'), el('p', { class: 'fraco' }, 'A lista só tem quem escreveu. Digite como chamam você no grupo.'), el('label', { for: 'meu-nome' }, 'Seu nome', campo), el('button', { type: 'button', onclick: usar }, 'Usar este nome'))));
    if (abrir) caixa.querySelector('button')?.focus();
  }

  // ---- contexto ----
  let faixaCtx = null;
  function verContexto(i) {
    faixaCtx = { i, de: Math.max(0, i - 7), ate: Math.min(aberta.conversa.mensagens.length, i + 9) };
    desenharContexto();
    $('contexto').showModal();
    $('ctx-lista').querySelector('.alvo')?.scrollIntoView({ block: 'center' });
  }
  function desenharContexto() {
    const ms = aberta.conversa.mensagens, { i, de, ate } = faixaCtx, itens = [];
    if (de > 0) itens.push(el('button', { type: 'button', class: 'mais', onclick: () => { const l = $('ctx-lista'), alto = l.scrollHeight - l.scrollTop; faixaCtx.de = Math.max(0, de - 30); desenharContexto(); l.scrollTop = l.scrollHeight - alto; } }, 'Ver mais antes'));
    let dia = null;
    for (let k = de; k < ate; k++) {
      const m = ms[k], d = R.inicioDoDia(m.t);
      if (d !== dia) itens.push(el('p', { class: 'ctx-dia' }, `${R.NOME_SEMANA[R.semanaDe(d)]}, ${R.diaDe(d)}`));
      dia = d;
      itens.push(m.autor == null ? el('p', { class: 'ctx-sistema' }, R.curto(m.texto, 200)) : el('div', { class: 'ctx-msg' + (k === i ? ' alvo' : '') + (aberta.eu && m.autor === aberta.eu.nome ? ' minha' : ''), 'aria-current': k === i && 'true' }, el('p', { class: 'cab' }, el('b', null, m.autor), el('span', { class: 'hora' }, R.horaDe(m.t) + (m.editada ? ', editada' : ''))), el('p', { class: 'dito' }, R.curto(corpoDe(m), 1500) || 'Mensagem vazia')));
    }
    if (ate < ms.length) itens.push(el('button', { type: 'button', class: 'mais', onclick: () => { const t = $('ctx-lista').scrollTop; faixaCtx.ate = Math.min(ms.length, ate + 30); desenharContexto(); $('ctx-lista').scrollTop = t; } }, 'Ver mais depois'));
    $('ctx-lista').replaceChildren(...itens);
  }
  $('ctx-fechar').addEventListener('click', () => $('contexto').close());
  $('contexto').addEventListener('click', (e) => e.target === $('contexto') && $('contexto').close());

  // ---- busca ----
  let busca = 0, esperaBusca;
  async function procurar() {
    clearTimeout(esperaBusca);
    const minha = ++busca, a = aberta, termo = $('busca').value.trim();
    if (!a || termo.length < 2) { $('busca-lista').replaceChildren(); $('busca-conta').textContent = termo ? 'Escreva pelo menos duas letras.' : ''; return; }
    const achou = await rodar(R.buscar(a.conversa.mensagens, termo), () => minha === busca && a === aberta);
    if (!achou) return;
    const partes = R.norma(termo).split(/\s+/);
    $('busca-conta').textContent = achou.length ? plural(achou.length, 'mensagem', 'mensagens') + ', da mais nova para a mais antiga.' : 'Nada encontrado. Tente uma parte da palavra.';
    $('busca-lista').replaceChildren(...lista(achou, (i) => { const n = a.conversa.mensagens[i].n; return el('li', null, fala(i, partes.map((p) => [n.indexOf(p), n.indexOf(p) + p.length]).filter(([x]) => x >= 0))); }, 20));
  }
  $('busca').addEventListener('input', () => { clearTimeout(esperaBusca); esperaBusca = setTimeout(procurar, 250); });
  $('busca').addEventListener('search', procurar);

  // ---- saídas ----
  $('copiar').addEventListener('click', () => Base.copiar(R.resumoTexto(aberta.conversa, { ...aberta.r, datas: datasVivas() }, aberta.nome || 'conversa', aberta.eu), 'Resumo copiado. Confira antes de mandar para alguém.'));
  $('agenda').addEventListener('click', () => {
    const ms = aberta.conversa.mensagens, lista = paraAgenda();
    if (!lista.length) return;
    const eventos = lista.map((d) => ({ ...d, descricao: [...new Set([...(d.origem != null ? [d.origem] : []), d.i])].map((i) => `${ms[i].autor}, ${R.diaDe(ms[i].t)} ${R.horaDe(ms[i].t)}: "${R.curto(ms[i].texto, 300)}"`).join('\n') + (d.incerta ? '\nO dia ou a hora não ficou claro.' : '') + '\nAchado por regra numa conversa do WhatsApp. Confira no grupo.' }));
    Base.baixar(Base.nomeArquivo(aberta.nome, 'grupo') + '-datas.ics', R.ics(eventos, new Date().toISOString().replace(/[-:]|\.\d+/g, '')), 'text/calendar;charset=utf-8');
    Base.recado('Arquivo da agenda baixado. Abra ele para juntar as datas à sua agenda.');
  });

  // ---- pedido para a IA ----
  let cofre = null;
  function fazerIA() {
    const p = R.prepararIA(aberta.conversa, desdeDe(aberta), aberta.eu, aberta.extras);
    cofre = p.cofre; aberta.iaPronta = true;
    $('ia-texto').value = p.texto;
    const nomes = { NOME: ['nome', 'nomes'], TELEFONE: ['telefone', 'telefones'], EMAIL: ['e-mail', 'e-mails'], CPF: ['CPF', 'CPFs'], ENDERECO: ['endereço', 'endereços'] }, outros = Object.entries(p.conta).filter(([t]) => !nomes[t]).reduce((s, [, n]) => s + n, 0);
    $('ia-conta').textContent = `${plural(p.usadas, 'mensagem', 'mensagens')} no pedido. Troquei ${[...Object.entries(p.conta).filter(([t]) => nomes[t]).map(([t, n]) => plural(n, ...nomes[t])), ...(outros ? [plural(outros, 'outro dado', 'outros dados')] : [])].join(', ') || 'nada'}.` + (p.cortadas ? ` Ficaram de fora as ${plural(p.cortadas, 'mensagem mais antiga', 'mensagens mais antigas')}, para caber na IA. Escolha um período menor para ver tudo.` : '');
    $('ia-sobras').replaceChildren(...(p.sobras.length ? [el('p', null, el('b', null, 'Ficou à vista.'), ' Toque para esconder o que identifica alguém:'), el('div', { class: 'linha' }, p.sobras.map((s) => el('button', { type: 'button', onclick: () => { aberta.extras.push(s.texto); fazerIA(); Base.recado('"' + R.curto(s.texto, 40) + '" virou marca.'); } }, R.curto(s.texto, 40))))] : []));
    voltarNomes();
  }
  function voltarNomes() {
    const t = $('ia-volta').value;
    $('ia-final').hidden = !t.trim() || !cofre;
    if ($('ia-final').hidden) return;
    const d = R.Protetor.devolver(t, cofre);
    $('ia-final').replaceChildren(...d.partes.map((p) => (p.marca ? el('mark', null, p.texto) : p.texto)), ...(d.desconhecidas.length ? [el('p', { class: 'nota alerta' }, 'A IA inventou marca que não existe no pedido: ' + d.desconhecidas.slice(0, 5).join(', ') + '. Confira essa parte.')] : []));
  }
  $('ia').addEventListener('toggle', () => { if ($('ia').open && aberta && !aberta.iaPronta) fazerIA(); });
  $('ir-ia').addEventListener('click', () => { $('ia').open = true; $('ia').scrollIntoView(); $('ia').querySelector('summary').focus({ preventScroll: true }); });
  $('ia-copiar').addEventListener('click', () => Base.copiar($('ia-texto').value, 'Pedido copiado. Os nomes de volta só aparecem enquanto esta página estiver aberta.'));
  $('ia-volta').addEventListener('input', voltarNomes);

  // ---- memória na tela ----
  function desenharMemoria() {
    const g = [...memoria.grupos].sort((a, b) => (b.visto || 0) - (a.visto || 0)), ate = (x) => (x.ate ? 'você leu até ' + curtoDia(x.ate) + ' ' + R.diaDe(x.ate) + ' ' + R.horaDe(x.ate) : 'ainda não lido');
    $('lembrados').replaceChildren(...(g.length ? [el('div', { class: 'bloco' }, el('h2', null, 'Grupos que eu lembro'), el('p', { class: 'fraco' }, 'Exporte de novo e abra: mostro só o que chegou depois.'), el('ul', { class: 'lembra' }, g.slice(0, 5).map((x) => el('li', null, el('b', null, x.nome), el('span', null, ate(x))))))] : []));
    $('mem-lista').replaceChildren(g.length ? el('ul', { class: 'lembra' }, g.map((x) => el('li', null, el('span', null, el('b', null, x.nome), ' ' + ate(x) + (x.eu ? ', você é ' + x.eu : '')), el('button', { type: 'button', class: 'perigo', 'aria-label': 'Esquecer ' + x.nome, onclick: () => { if (confirm('Esquecer o grupo "' + x.nome + '"? Na próxima vez vou perguntar de novo quem é você.')) gravar((m) => (m.grupos = m.grupos.filter((k) => k.chave !== x.chave))); } }, 'Esquecer')))) : el('p', { class: 'fraco' }, 'Ainda nada.'));
    $('mem-baixar').disabled = !g.length;
    const dias = Math.floor((agora() - (memoria.copia ?? memoria.desde ?? agora())) / DIA);
    $('mem-aviso').hidden = !(memoria.estragada || (g.length >= 3 && dias >= 30));
    $('mem-aviso').textContent = memoria.estragada ? 'O que estava guardado aqui veio estragado e não deu para ler. Separo uma cópia neste navegador antes de guardar de novo. Se você tem uma cópia, toque em "Trazer cópia".' : `Faz ${dias} dias que você não baixa uma cópia. Se limpar o navegador, isto some.`;
    if (memoria.estragada) $('memoria').open = true;
  }
  $('mem-baixar').addEventListener('click', () => { gravar((m) => (m.copia = agora())); Base.baixar('memoria-dos-grupos.json', JSON.stringify({ tipo: 'resumo-do-grupo', ...memoria }, null, 1), 'application/json'); Base.recado('Cópia baixada. Ela tem nomes de grupos e o seu nome: guarde só com você.'); });
  $('mem-trazer').addEventListener('click', () => $('mem-arquivo').click());
  $('mem-arquivo').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    let x = null;
    try { if (f.size < 5e6) x = JSON.parse((await f.text()).replace(/^\ufeff/, '')); } catch { /* não é JSON */ }
    const nova = R.arrumarMemoria(x);
    if (x?.tipo !== 'resumo-do-grupo' || !nova.grupos.length) return Base.recado('Este arquivo não é uma cópia desta página. Procure por "memoria-dos-grupos.json".');
    const iguais = nova.grupos.filter((g) => grupoDe(g.chave)), trocar = iguais.length > 0 && confirm(plural(iguais.length, 'grupo da cópia já está aqui', 'grupos da cópia já estão aqui') + '. OK troca pelo que está na cópia. Cancelar mantém o que está aqui e traz só os outros.');
    gravar((m) => { for (const g of nova.grupos) { const k = m.grupos.findIndex((y) => y.chave === g.chave); if (k < 0) m.grupos.push(g); else if (trocar) m.grupos[k] = g; } });
    Base.recado('Cópia trazida: ' + plural(nova.grupos.length - (trocar ? 0 : iguais.length), 'grupo', 'grupos') + '.');
  });
  $('limpar').addEventListener('click', () => { if (!confirm('Apagar o que esta página lembra de todos os grupos e fechar a conversa?')) return; Base.esquecer(CHAVE); Base.esquecer(CHAVE + ':estragado'); memoria = lerMemoria(); voltarAoInicio(); $('texto').value = ''; $('como').open = true; Base.recado('Tudo limpo.'); });
  addEventListener('storage', (e) => { if (e.key !== '30f:' + CHAVE && e.key !== null) return; memoria = lerMemoria(); desenharMemoria(); });

  // ---- entradas ----
  $('escolher').addEventListener('click', () => $('arquivo').click());
  $('arquivo').addEventListener('change', (e) => { const f = e.target.files[0]; abrirArquivo(f); e.target.value = ''; });
  $('b-colar').addEventListener('click', () => { const abrir = $('colar').hidden; $('colar').hidden = !abrir; $('b-colar').setAttribute('aria-expanded', String(abrir)); if (abrir) $('texto').focus(); });
  $('ler-texto').addEventListener('click', () => {
    const t = $('texto').value;
    if (!t.trim()) return erroAbrir('Cole as mensagens primeiro.');
    if (!Leitor.acharEstilo(t)) return erroAbrir('Não achei data, hora e nome no que você colou. Copie duas ou mais mensagens de uma vez, ou exporte a conversa.');
    mostrarConversa(t, { periodo: 'tudo' });
  });
  $('outra').addEventListener('click', () => { vez++; voltarAoInicio(); $('escolher').focus(); });
  $('desde').addEventListener('change', (e) => { const t = Date.parse(e.target.value + 'T00:00:00Z'); if (Number.isFinite(t)) { aberta.escolhida = t; analisar(); } });
  $('exemplo').addEventListener('click', () => {
    if (aberta && !aberta.exemplo && !confirm('Fechar a conversa aberta e ver o exemplo?')) return;
    if (!aberta && $('texto').value.trim() && !confirm('Trocar o texto colado pelo exemplo?')) return;
    voltarAoInicio();
    mostrarConversa(Exemplo.conversa(agora()), { nome: Exemplo.nome + ' (exemplo)', exemplo: true, periodo: '7d' });
  });
  document.addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); $('solta').classList.add('soltando'); } });
  document.addEventListener('dragleave', (e) => !e.relatedTarget && $('solta').classList.remove('soltando'));
  document.addEventListener('drop', (e) => { if (!e.dataTransfer?.files.length) return; e.preventDefault(); $('solta').classList.remove('soltando'); abrirArquivo(e.dataTransfer.files[0]); });
  desenharMemoria();
  $('como').open = !memoria.grupos.length;
})();
