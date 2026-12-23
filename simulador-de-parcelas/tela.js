(function () {
  'use strict';
  const { el, $, numero, moeda, decimal } = Base;
  const CHAVE = 'parcelas';
  const real = (c) => moeda(c / 100);
  const taxa = (i, casas = 2) => decimal(i * 100, casas) + '%';
  const vezes = (n) => (n === 1 ? '1 vez' : n + ' vezes');
  const campos = [...document.querySelectorAll('main input:not([type=range]), main select')];
  const resumos = {};
  let aba = 'parcela', dicaAberta = null;

  // ---- leitura dos campos ----
  function reclamar(id, motivo) {
    const c = $(id);
    c.setAttribute('aria-invalid', 'true');
    c.setAttribute('aria-describedby', id + '-erro');
    if (!$(id + '-erro')) c.closest('label').append(el('span', { class: 'erro-campo', id: id + '-erro' }, motivo));
  }
  function limparErros() {
    document.querySelectorAll('.erro-campo').forEach((e) => e.remove());
    for (const c of campos) { c.removeAttribute('aria-invalid'); c.removeAttribute('aria-describedby'); }
  }
  /** Lê um campo. Vazio devolve a reserva, ou null se for obrigatório. Texto ruim marca o campo e devolve NaN. */
  function ler(id, tipo, reserva = null) {
    const t = $(id).value.trim();
    if (!t) return reserva;
    const v = numero(t);
    if (Number.isNaN(v)) { reclamar(id, tipo === 'inteiro' ? 'Escreva só o número, como 12.' : tipo === 'taxa' ? 'Escreva como 2,99.' : 'Escreva como 1.299,90.'); return NaN; }
    if (tipo === 'taxa') return v / 100;
    if (tipo === 'inteiro') return v;
    if (Math.abs(v * 100 - Math.round(v * 100)) > 1e-4) { reclamar(id, 'Use no máximo dois números depois da vírgula.'); return NaN; }
    return Math.round(v * 100);
  }
  const noAto = (id) => $(id).value === 'ato';
  const falta = (...v) => v.some((x) => x === null), ruim = (...v) => v.some((x) => Number.isNaN(x));
  const nomeProduto = () => $('produto').value.trim();

  // ---- peças da tela ----
  const vazio = (texto) => el('div', { class: 'vazio' }, texto);
  const fatos = (l) => el('dl', { class: 'fatos' }, l.map(([r, v, forte]) => el('div', { class: forte && 'forte' }, el('dt', null, r), el('dd', null, v))));
  const valorGrande = (c) => { const m = decimal(c / 100); return el('span', { class: 'valor' }, el('small', null, 'R$ '), m); };
  const barra = (preco, juros, escala = preco + juros) => {
    const p = el('i', { class: 'cor-preco' }), j = el('i', { class: 'cor-juros' });
    p.style.width = (preco / escala) * 100 + '%';
    j.style.width = (juros / escala) * 100 + '%';
    return el('div', { class: 'barra', 'aria-hidden': 'true' }, p, juros > 0 && j);
  };
  const legendaBarra = (preco, juros) => el('p', { class: 'legenda' },
    el('span', null, el('i', { class: 'cor-preco' }), `Preço à vista ${real(preco)}`), el('span', null, el('i', { class: 'cor-juros' }), `${juros > 0 ? 'Juros' : 'Nada de juro'} ${real(juros)}`));
  const etiqueta = (...dentro) => el('div', { class: 'etiqueta' }, el('div', { class: 'etiqueta-dentro' }, dentro));
  const oQue = (extra) => (nomeProduto() || extra) && el('p', { class: 'oque' }, nomeProduto(), extra);
  /** De cada R$ 100 pagos, quanto passa do preço à vista. */
  const deCada = (aMais, tudo) => { const c = Math.round((aMais / tudo) * 100); return c >= 1 ? ['De cada R$ 100 que saem do seu bolso, ', el('strong', null, `R$ ${c}`), ' não são do produto: são o preço do prazo.'] : ['O prazo custa menos de R$ 1 em cada R$ 100 pagos.']; };

  /** Leitor de tela ouve só a resposta, e só quando a pessoa para de digitar. */
  let espera;
  const falar = (t) => { clearTimeout(espera); espera = setTimeout(() => ($('fala').textContent = t), 700); };
  function mostrar(qual, no, resumo) {
    $('r-' + qual).replaceChildren(no);
    resumos[qual] = resumo || null;
    if (qual === aba) falar(resumo ? `${resumo.antes} ${resumo.grande}, ${resumo.sub}` : no.innerText);
    document.querySelectorAll(`[data-imagem=${qual}], [data-copiar=${qual}]`).forEach((b) => (b.parentElement.hidden = !resumo));
  }

  // ---- 1. quanto fica a parcela ----
  let compra = null;
  function verParcela(preco) {
    const entrada = ler('entrada', 'dinheiro', 0), i = ler('juro', 'taxa'), n = ler('n', 'inteiro');
    if (Number.isInteger(n) && n > 0) $('arrasta').value = Math.min(n, 24);
    compra = null;
    $('mais-parcela').hidden = true;
    if (ruim(preco, entrada, i, n)) return mostrar('parcela', vazio('Corrija o campo marcado para ver a conta.'));
    if (falta(preco, i, n)) return mostrar('parcela', vazio('Escreva o preço à vista, o juro ao mês e o número de parcelas. Se a loja diz "sem juros", escreva 0.'));
    const s = Parcelas.simular({ preco, entrada, i, n, noAto: noAto('prim') });
    if (!s.ok) { reclamar(s.campo, s.motivo); return mostrar('parcela', vazio('Corrija o campo marcado para ver a conta.')); }
    compra = s;
    const quando = s.noAto ? 'primeira no ato da compra' : 'primeira em 30 dias';
    const sub = (entrada ? `mais ${real(entrada)} de entrada, ` : 'sem entrada, ') + quando;
    const ajuste = s.ultima !== s.parcela && n > 1 ? `A última é de ${real(s.ultima)}, para acertar os centavos.` : '';
    const lista = [['Total que você paga', real(s.pagoTudo), true], ['Paga a mais que à vista', real(s.aMais), true], ['Juro ao ano', taxa(s.anual)]];
    mostrar('parcela', etiqueta(oQue(),
      el('p', { class: 'preco' }, el('span', { class: 'vezes' }, n + 'x de'), valorGrande(s.parcela)),
      el('p', { class: 'sub' }, sub + '. ', ajuste),
      barra(preco, s.aMais), legendaBarra(preco, s.aMais), fatos(lista),
      s.aMais > 0 && el('p', { class: 'frase' }, deCada(s.aMais, s.pagoTudo))),
    { grande: real(s.parcela), antes: n + 'x de', sub, barra: [preco, s.aMais], fatos: [['Preço à vista', real(preco)], ['Juro ao mês', taxa(i)], ...lista], obs: ajuste });
    $('mais-parcela').hidden = false;
    desenharPrazos();
    $('t-meses').replaceChildren(tabela(['Parcela', 'Quando', 'Você paga', 'Vai para o juro', 'Abate da dívida', 'Ainda deve'],
      s.linhas.map((l) => [l.k, l.mes === 0 ? 'na compra' : l.mes === 1 ? '1 mês depois' : l.mes + ' meses depois', real(l.parcela), real(l.juros), real(l.abate), real(l.saldo)]), 2));
  }
  const tabela = (cab, linhas, numDe, escolhida = -1) => el('table', null,
    el('thead', null, el('tr', null, cab.map((c, k) => el('th', { scope: 'col', class: k >= numDe && 'num' }, c)))),
    el('tbody', null, linhas.map((l, q) => el('tr', { class: q === escolhida && 'escolhida' }, l.map((c, k) => el('td', { class: k >= numDe && 'num' }, c))))));

  // ---- gráficos em SVG, desenhados na largura real para o texto não encolher no celular ----
  const svg = (tag, a, ...f) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in a) e.setAttribute(k, a[k]); e.append(...f); return e; };
  const redondo = (max, partes) => { const bruto = max / partes, p = 10 ** Math.floor(Math.log10(bruto)); return [1, 2, 2.5, 5, 10].map((m) => m * p).find((v) => v >= bruto); };
  const curto = (c) => { const r = c / 100; return r >= 1e6 ? decimal(r / 1e6, 1) + ' mi' : r >= 10000 ? decimal(r / 1000, r % 1000 ? 1 : 0) + ' mil' : decimal(r, r < 10 && r % 1 ? 2 : 0); };
  /** Coluna reta embaixo e arredondada em cima. */
  const coluna = (x, y, w, h, classe) => { const r = Math.min(4, w / 2, h); return svg('path', { class: classe, d: `M${x} ${y + h}V${y + r}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}V${y + h}z` }); };
  function quadro(caixa, max, alt, rotulo) {
    const larg = Math.max(260, caixa.clientWidth), m = { e: 48, d: 8, t: 26, b: 26 };
    const s = svg('svg', { viewBox: `0 0 ${larg} ${alt}`, height: alt, role: 'img', 'aria-label': rotulo });
    const y = (v) => alt - m.b - (v / max) * (alt - m.t - m.b), passo = redondo(max, 4);
    for (let v = 0; v <= max; v += passo) { const t = svg('text', { x: m.e - 8, y: y(v) + 4, 'text-anchor': 'end' }); t.textContent = curto(v); s.append(svg('line', { class: 'grade', x1: m.e, x2: larg - m.d, y1: y(v), y2: y(v) }), t); }
    return { s, y, larg, m, alt, base: alt - m.b };
  }
  const texto = (x, y, t, classe = '', ancora = 'middle') => { const e = svg('text', { x, y, class: classe, 'text-anchor': ancora }); e.textContent = t; return e; };

  function desenharPrazos() {
    if (!compra) return;
    const s = compra, l = Parcelas.prazos({ preco: s.preco, entrada: s.entrada, i: s.i, noAto: s.noAto }, Math.max(24, s.n)), caixa = $('grafico');
    const max = Math.max(...l.map((p) => p.pagoTudo)), q = quadro(caixa, max, 270, `Total pago de 1 a ${l.length} vezes. Em ${vezes(s.n)}, ${real(s.pagoTudo)}. Os valores estão na tabela abaixo.`);
    const faixa = (q.larg - q.m.e - q.m.d) / l.length, w = Math.min(24, faixa - 3);
    $('t-grafico').textContent = `A mesma compra, de 1 a ${l.at(-1).n} vezes`;
    $('s-prazos').textContent = `Ver os ${l.length} prazos em tabela`;
    dicaAberta = el('div', { class: 'dica', hidden: true });
    l.forEach((p, k) => {
      const x = q.m.e + faixa * k + (faixa - w) / 2, meio = x + w / 2, yp = q.y(s.preco), yt = q.y(p.pagoTudo), atual = p.n === s.n;
      const g = svg('g', { class: 'coluna' + (atual ? '' : ' apagada') });
      const h = yp - 2 - yt;
      if (h >= 1) g.append(svg('rect', { class: 'f-preco', x, y: yp, width: w, height: q.base - yp }), coluna(x, yt, w, h, 'f-juros'));
      else g.append(coluna(x, yp, w, q.base - yp, 'f-preco'));
      const alvo = svg('rect', { class: 'alvo', x: q.m.e + faixa * k, y: 0, width: faixa, height: q.alt });
      alvo.addEventListener('pointerenter', () => {
        dicaAberta.replaceChildren(el('b', null, `${p.n}x de ${real(p.parcela)}`), `Total ${real(p.pagoTudo)}`, el('br'), `A mais ${real(p.aMais)}`);
        dicaAberta.hidden = false;
        const larg = dicaAberta.offsetWidth;
        dicaAberta.style.left = (meio + 16 + larg > q.larg ? meio - 16 - larg : meio + 16) + 'px';
      });
      alvo.addEventListener('pointerleave', () => (dicaAberta.hidden = true));
      alvo.addEventListener('click', () => { $('n').value = p.n; mudou(); });
      g.append(alvo);
      q.s.append(g);
      if (atual) q.s.append(texto(Math.min(Math.max(meio, q.m.e + 42), q.larg - 46), yt - 8, real(p.pagoTudo), 'vivo'));
      if (atual || (faixa >= 22 || p.n === 1 || p.n % 6 === 0) && (faixa >= 22 || Math.abs(p.n - s.n) > 1)) q.s.append(texto(meio, q.alt - 8, faixa >= 34 ? p.n + 'x' : p.n, atual ? 'vivo' : ''));
    });
    caixa.replaceChildren(q.s, dicaAberta);
    $('t-prazos').replaceChildren(tabela(['Prazo', 'Parcela', 'Total', 'A mais'], l.map((p) => [p.n + 'x', real(p.parcela), real(p.pagoTudo), real(p.aMais)]), 1, l.findIndex((p) => p.n === s.n)));
  }

  // ---- 2. descobrir o juro ----
  function verJuro(preco) {
    const entrada = ler('jEntrada', 'dinheiro', 0), parcela = ler('jParcela', 'dinheiro'), n = ler('jN', 'inteiro');
    if (ruim(preco, entrada, parcela, n)) return mostrar('juro', vazio('Corrija o campo marcado para ver a conta.'));
    if (falta(preco, parcela, n)) return mostrar('juro', vazio('Escreva o preço à vista, a parcela e em quantas vezes. O juro aparece aqui.'));
    const r = Parcelas.descobrirJuro({ preco, entrada, parcela, n, noAto: noAto('jPrim') });
    if (r.pagoTudo == null) { reclamar({ entrada: 'jEntrada', parcela: 'jParcela', n: 'jN' }[r.campo] || r.campo, r.motivo); return mostrar('juro', vazio('Corrija o campo marcado para ver a conta.')); }
    const cond = `${n}x de ${real(parcela)}${entrada ? ' mais ' + real(entrada) + ' de entrada' : ''}`;
    const lista = [['Total que você paga', real(r.pagoTudo), true], [r.aMais < 0 ? 'Paga a menos que à vista' : 'Paga a mais que à vista', real(Math.abs(r.aMais)), true]];
    if (!r.ok) {
      return mostrar('juro', etiqueta(oQue(), el('p', { class: 'veredito' }, { desconto: 'Aqui não há juro: sai mais barato', 'sem-taxa': 'Não é juro, é acréscimo no preço', absurdo: 'Esse valor não parece de parcela' }[r.tipo]),
        el('p', { class: 'sub' }, cond + '.'), el('p', { class: 'nota alerta' }, r.motivo), r.tipo !== 'absurdo' && fatos(lista)));
    }
    if (r.tipo === 'juro') lista.push(['Juro ao ano', taxa(r.anual), true]);
    const semJuro = r.tipo === 'sem-juro';
    mostrar('juro', etiqueta(oQue(),
      el('p', { class: 'preco' }, el('span', { class: 'vezes' }, semJuro ? 'Sem juro mesmo:' : 'Juro escondido de'), el('span', { class: 'valor' }, taxa(r.i), el('small', { class: 'depois' }, 'ao mês'))),
      el('p', { class: 'sub' }, cond + '.'),
      barra(preco, Math.max(0, r.aMais)), legendaBarra(preco, Math.max(0, r.aMais)), fatos(lista),
      el('p', { class: 'frase' }, semJuro ? 'As parcelas somam o preço à vista. Vale conferir se não existe desconto no Pix.' : deCada(r.aMais, r.pagoTudo))),
    { grande: taxa(r.i), antes: semJuro ? 'Sem juro mesmo' : 'Juro escondido, ao mês', sub: cond, barra: [preco, Math.max(0, r.aMais)], fatos: [['Preço à vista', real(preco)], ...lista] });
  }

  // ---- 3. comparar ----
  function verComparar(preco) {
    const of = (l) => ({ nome: $(l + 'Nome').value.trim() || 'Oferta ' + l.toUpperCase(), entrada: ler(l + 'Entrada', 'dinheiro', 0), parcela: ler(l + 'Parcela', 'dinheiro'), n: ler(l + 'N', 'inteiro'), noAto: noAto(l + 'Prim') });
    const o = { a: of('a'), b: of('b') }, todos = [preco, ...['a', 'b'].flatMap((l) => [o[l].entrada, o[l].parcela, o[l].n])];
    if (ruim(...todos)) return mostrar('comparar', vazio('Corrija o campo marcado para ver a comparação.'));
    if (falta(...todos)) return mostrar('comparar', vazio('Escreva o preço à vista, as parcelas e o valor de cada oferta.'));
    const c = Parcelas.comparar(preco, o.a, o.b);
    if (!c.ok) {
      for (const l of ['a', 'b']) if (!c[l].ok) reclamar(c[l].campo === 'preco' ? 'preco' : l + { entrada: 'Entrada', parcela: 'Parcela', n: 'N' }[c[l].campo], c[l].motivo);
      return mostrar('comparar', vazio('Corrija o campo marcado para ver a comparação.'));
    }
    const escala = Math.max(c.a.pagoTudo, c.b.pagoTudo), m = c.maisBarata, outra = m === 'a' ? 'b' : 'a';
    const veredito = m ? `${o[m].nome} custa ${real(c.dif)} a menos` : 'As duas custam o mesmo no total';
    const porem = !m ? 'Olhe a entrada e o prazo: a que pesa menos no mês é a diferença entre elas.'
      : c.menorParcela === outra ? `A parcela de ${o[outra].nome} é menor, mas no fim você paga mais. Parcela pequena não quer dizer compra barata.`
      : c.menorJuro === outra ? `${o[outra].nome} tem juro menor, mas sai mais cara no total porque o prazo é maior ou a entrada é menor.` : '';
    const juro = (x) => (x.achouJuro ? taxa(x.i) + ' ao mês' : x.tipo === 'desconto' ? 'sem juro, sai abaixo do à vista' : 'não dá para calcular');
    const cartao = (l) => { const x = c[l]; return etiqueta(
      el('p', { class: 'oque' }, o[l].nome, m === l && el('span', { class: 'selo' }, 'Mais barata')),
      el('p', { class: 'preco' }, el('span', { class: 'vezes' }, x.n + 'x de'), valorGrande(x.parcela)),
      el('p', { class: 'sub' }, x.entrada ? `mais ${real(x.entrada)} de entrada` : 'sem entrada', x.noAto ? ', primeira no ato' : ', primeira em 30 dias'),
      el('div', { class: 'trilho' }, barra(Math.min(preco, x.pagoTudo), Math.max(0, x.aMais), escala)),
      fatos([['Total', real(x.pagoTudo), true], [x.aMais < 0 ? 'A menos que à vista' : 'A mais que à vista', real(Math.abs(x.aMais))], ['Juro escondido', juro(x)]])); };
    mostrar('comparar', el('div', null, el('p', { class: 'veredito' }, veredito),
      el('div', { class: 'par' }, cartao('a'), cartao('b')),
      el('p', { class: 'legenda', style: 'margin-top:12px' }, el('span', null, el('i', { class: 'cor-preco' }), 'Preço à vista'), el('span', null, el('i', { class: 'cor-juros' }), 'O que passa dele')),
      porem && el('p', { class: 'frase' }, porem)),
    { grande: m ? real(c.dif) : 'Empate', antes: m ? `${o[m].nome} sai mais barata em` : 'No total', sub: 'para o mesmo produto, à vista por ' + real(preco),
      fatos: ['a', 'b'].flatMap((l) => [[o[l].nome, `${c[l].n}x de ${real(c[l].parcela)}`, true], ['Entrada', real(c[l].entrada)], ['Total', real(c[l].pagoTudo)], ['Juro', juro(c[l])]]) });
  }

  // ---- 4. guardar ----
  let plano = null;
  function verGuardar(preco) {
    const tem = ler('tem', 'dinheiro', 0), porMes = ler('porMes', 'dinheiro'), rende = ler('rende', 'taxa', 0);
    plano = null;
    if (ruim(preco, tem, porMes, rende)) return mostrar('guardar', vazio('Corrija o campo marcado para ver a conta.'));
    if (falta(preco, porMes)) return mostrar('guardar', vazio('Escreva o preço à vista e quanto dá para guardar por mês.'));
    const g = Parcelas.guardar({ preco, tem, porMes, rende });
    if (!g.ok) { reclamar(g.campo, g.motivo); return mostrar('guardar', vazio('Corrija o campo marcado para ver a conta.')); }
    if (g.meses === 0) return mostrar('guardar', etiqueta(oQue(), el('p', { class: 'veredito' }, 'Você já tem o dinheiro para pagar à vista'), fatos([['Sobra depois da compra', real(g.sobra), true]])));
    plano = g;
    const lista = [['Você deposita', real(tem + porMes * g.meses), true]];
    if (g.rendeu) lista.push(['O dinheiro rende', real(g.rendeu)]);
    lista.push(['Sobra depois da compra', real(g.sobra)]);
    const evita = compra && compra.aMais > 0 ? `Parcelando em ${vezes(compra.n)}, como na primeira aba, você pagaria ${real(compra.aMais)} a mais. Esperar evita esse gasto.` : '';
    const sub = `guardando ${real(porMes)} por mês${tem ? ' e começando com ' + real(tem) : ''}`, tempo = g.meses === 1 ? 'mês' : 'meses';
    mostrar('guardar', etiqueta(oQue(), el('p', { class: 'preco' }, el('span', { class: 'vezes' }, 'À vista em'), el('span', { class: 'valor' }, g.meses, el('small', { class: 'depois' }, tempo))),
      el('p', { class: 'sub' }, sub + '.'), el('div', { class: 'grafico', id: 'g-guardar' }), fatos(lista),
      evita && el('p', { class: 'frase' }, evita), el('p', { class: 'fraco' }, 'A conta supõe que o preço não muda até lá.')),
    { grande: `${g.meses} ${tempo}`, antes: 'Para pagar à vista', sub, fatos: [['Preço à vista', real(preco)], ...lista], obs: 'Supõe que o preço não muda até lá.' });
    desenharGuardar();
  }
  function desenharGuardar() {
    const caixa = $('g-guardar');
    if (!plano || !caixa || !caixa.clientWidth) return;
    const g = plano, passo = Math.ceil(g.saldos.length / 36), l = g.saldos.map((v, mes) => ({ v, mes })).filter((p) => (g.meses - p.mes) % passo === 0);
    const q = quadro(caixa, Math.max(...g.saldos), 210, `Dinheiro guardado mês a mês até passar de ${real(g.preco)} no mês ${g.meses}.`), faixa = (q.larg - q.m.e - q.m.d) / l.length, w = Math.min(24, faixa - 2);
    const cada = Math.ceil(26 / faixa);
    l.forEach((p, k) => {
      const x = q.m.e + faixa * k + (faixa - w) / 2, y = q.y(p.v), fim = k === l.length - 1;
      if (p.v > 0) { const c = coluna(x, y, w, q.base - y, 'f-preco'); c.append(svg('title', {}, `Mês ${p.mes}: ${real(p.v)}`)); if (!fim) c.style.fill = 'color-mix(in srgb, var(--c-preco) 50%, var(--bloco))'; q.s.append(c); }
      if ((l.length - 1 - k) % cada === 0) q.s.append(texto(x + w / 2, q.alt - 8, p.mes === 0 ? 'hoje' : p.mes, fim ? 'vivo' : ''));
    });
    q.s.append(svg('line', { class: 'meta', x1: q.m.e, x2: q.larg - q.m.d, y1: q.y(g.preco), y2: q.y(g.preco) }), texto(q.m.e + 4, q.y(g.preco) - 7, 'Preço à vista ' + real(g.preco), 'vivo', 'start'));
    caixa.replaceChildren(q.s);
  }

  // ---- imagem e texto do resumo ----
  const AVISO = 'Simulação. Não inclui tarifa, seguro nem IOF.';
  function textoResumo(r) {
    return [nomeProduto(), `${r.antes} ${r.grande}`, r.sub, '', ...r.fatos.map(([a, b]) => `${a}: ${b}`), r.obs, '', AVISO].filter((l, k, t) => l != null && (l !== '' || (k && t[k - 1] !== ''))).join('\n');
  }
  async function imagem(r) {
    await Promise.all(['800 90px Archivo', '500 34px Archivo', '700 34px Archivo'].map((f) => document.fonts.load(f)));
    const L = 1080, A = 1350, m = 90, c = el('canvas', { width: L, height: A }), x = c.getContext('2d');
    const fonte = (peso, tam) => (x.font = `${peso} ${tam}px Archivo, "Segoe UI", sans-serif`);
    const cabe = (t, peso, tam, larg) => { while (fonte(peso, tam) && x.measureText(t).width > larg && tam > 20) tam -= 2; return tam; };
    const cortar = (t, larg) => { if (x.measureText(t).width <= larg) return t; while (t && x.measureText(t + '...').width > larg) t = t.slice(0, -1); return t + '...'; };
    const linha = (t, y, cor, ancora = 'left', px = m) => { x.fillStyle = cor; x.textAlign = ancora; x.fillText(t, px, y); };
    x.fillStyle = '#e9ecee'; x.fillRect(0, 0, L, A);
    x.beginPath(); [[120, 40], [L - 40, 40], [L - 40, A - 40], [40, A - 40], [40, 120]].forEach(([a, b], k) => (k ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath();
    x.fillStyle = '#fff'; x.fill(); x.strokeStyle = '#16202a'; x.lineWidth = 5; x.stroke();
    x.beginPath(); x.arc(118, 118, 17, 0, 7); x.fillStyle = '#e9ecee'; x.fill(); x.stroke();
    fonte(700, 38); linha(cortar(nomeProduto() || 'Parcela sem susto', L - 170 - m), 132, '#16202a', 'left', 170);
    fonte(700, 46); linha(cortar(r.antes, L - 2 * m), 250, '#16202a');
    cabe(r.grande, 800, 170, L - 2 * m); linha(r.grande, 400, '#16202a');
    cabe(r.sub, 500, 34, L - 2 * m); linha(r.sub, 465, '#55626e');
    let y = 520;
    if (r.barra) {
      const [p, j] = r.barra, larg = L - 2 * m, lp = (larg * p) / (p + j);
      x.fillStyle = '#0a7a83'; x.fillRect(m, y, lp - (j ? 3 : 0), 44); x.fillStyle = '#c8501f'; x.fillRect(m + lp, y, larg - lp, 44);
      x.fillStyle = '#0a7a83'; x.fillRect(m, y + 66, 24, 24); fonte(500, 30); linha('Preço à vista', y + 88, '#16202a', 'left', m + 36);
      if (j) { x.fillStyle = '#c8501f'; x.fillRect(m + 280, y + 66, 24, 24); linha('Juros', y + 88, '#16202a', 'left', m + 316); }
      y += 130;
    }
    const alt = Math.min(78, (A - 150 - (r.obs ? 45 : 0) - y) / r.fatos.length);
    for (const [a, b, forte] of r.fatos) {
      x.fillStyle = '#c9d0d6'; x.fillRect(m, y, L - 2 * m, 2);
      const base = y + alt / 2 + 13;
      fonte(700, forte ? 42 : 36); const lb = x.measureText(b).width; linha(b, base, '#16202a', 'right', L - m);
      fonte(500, 34); linha(cortar(a, L - 2 * m - lb - 24), base, '#55626e');
      y += alt;
    }
    if (r.obs) { cabe(r.obs, 500, 30, L - 2 * m); linha(r.obs, y + 42, '#55626e'); }
    fonte(500, 28); linha(AVISO, A - 75, '#55626e');
    return new Promise((ok) => c.toBlob(ok, 'image/png'));
  }
  document.querySelectorAll('[data-imagem]').forEach((b) => b.addEventListener('click', async () => {
    const png = await imagem(resumos[b.dataset.imagem]);
    if (!png) return Base.recado('O navegador não conseguiu gerar a imagem. Use "Copiar resumo".');
    Base.baixar(Base.nomeArquivo(nomeProduto() || 'compra') + '-' + b.dataset.imagem + '.png', png);
    Base.recado('Imagem baixada. É só anexar na conversa.');
  }));
  document.querySelectorAll('[data-copiar]').forEach((b) => b.addEventListener('click', () => Base.copiar(textoResumo(resumos[b.dataset.copiar]), 'Resumo copiado. Cole na conversa.')));

  // ---- estado ----
  const EXEMPLO = { produto: 'Sofá de 3 lugares (exemplo)', preco: '2.400,00', entrada: '400,00', juro: '2,99', n: '12', prim: 'mes', jEntrada: '', jParcela: '239,90', jN: '12', jPrim: 'mes',
    aNome: 'Loja Exemplo 1', aEntrada: '', aN: '18', aParcela: '179,90', aPrim: 'mes', bNome: 'Loja Exemplo 2', bEntrada: '400,00', bN: '10', bParcela: '229,90', bPrim: 'mes', tem: '400,00', porMes: '250,00', rende: '0,5' };
  const estado = () => Object.fromEntries(campos.map((c) => [c.id, c.value]));
  const escrever = (e) => campos.forEach((c) => { c.value = typeof e[c.id] === 'string' ? e[c.id] : c.tagName === 'SELECT' ? 'mes' : ''; if (c.tagName === 'SELECT' && !c.value) c.value = 'mes'; });
  const digitado = () => campos.some((c) => c.tagName !== 'SELECT' && c.value.trim()) && campos.some((c) => c.value !== EXEMPLO[c.id]);
  let avisou = false;
  function atualizar() {
    limparErros();
    const preco = ler('preco', 'dinheiro');
    // A primeira conta alimenta a última aba, por isso roda sempre. Só a aba aberta marca erro.
    verParcela(preco);
    if (aba !== 'parcela') { limparErros(); const p = ler('preco', 'dinheiro'); ({ juro: verJuro, comparar: verComparar, guardar: verGuardar })[aba](p); }
  }
  function mudou() {
    atualizar();
    if (!Base.guardar(CHAVE, { campos: estado(), aba }) && !avisou) { avisou = true; Base.recado('O navegador não deixou guardar. Se fechar a página, os números somem.'); }
  }
  const abrir = Base.abas(document.querySelector('.abas'), (id) => { aba = id.slice(2); mudou(); });
  campos.forEach((c) => c.addEventListener('input', mudou));
  $('arrasta').addEventListener('input', () => { $('n').value = $('arrasta').value; mudou(); });
  $('exemplo').addEventListener('click', () => {
    if (digitado() && !confirm('O exemplo vai trocar os números que você digitou. Continuar?')) return;
    escrever(EXEMPLO);
    mudou();
  });
  $('limpar').addEventListener('click', () => {
    if (digitado() && !confirm('Apagar todos os números desta tela?')) return;
    escrever({});
    Base.esquecer(CHAVE);
    abrir('p-parcela');
    $('preco').focus();
  });
  let larg = 0;
  new ResizeObserver(() => { if (document.body.clientWidth === larg) return; larg = document.body.clientWidth; desenharPrazos(); desenharGuardar(); }).observe(document.body);

  const salvo = Base.ler(CHAVE);
  if (salvo && salvo.campos && typeof salvo.campos === 'object') escrever(salvo.campos);
  abrir(salvo && ['parcela', 'juro', 'comparar', 'guardar'].includes(salvo.aba) ? 'p-' + salvo.aba : 'p-parcela');
})();
