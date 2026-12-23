/* Gráficos em SVG, com dica ao passar o mouse. As tabelas da tela trazem os mesmos números. */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const s = (tag, a, ...f) => { const e = document.createElementNS(NS, tag); for (const k in a || {}) if (a[k] != null) e.setAttribute(k, a[k]); e.append(...f.flat().filter((x) => x != null)); return e; };
  let dica;
  function mostraDica(ev, linhas) {
    if (!dica) document.body.append((dica = Base.el('div', { class: 'dica-grafico', 'aria-hidden': 'true' })));
    (document.fullscreenElement || document.body).append(dica);
    dica.replaceChildren(...linhas.map((l, i) => Base.el(i ? 'span' : 'strong', {}, l)));
    dica.hidden = false;
    const r = dica.getBoundingClientRect();
    dica.style.left = Math.max(6, Math.min(innerWidth - r.width - 6, ev.clientX + 14)) + 'px';
    dica.style.top = Math.max(6, ev.clientY - r.height - 12) + 'px';
  }
  const some = () => dica && (dica.hidden = true);
  function passos(max, n = 4) {
    if (!(max > 0)) return [0, 1];
    const b = max / n, p = 10 ** Math.floor(Math.log10(b)), k = [1, 2, 2.5, 5, 10].find((x) => x * p >= b) * p, r = [];
    for (let v = 0; v < max + k * 0.999; v += k) r.push(Number(v.toPrecision(10)));
    return r;
  }
  /** Passos redondos para tempo em minutos. */
  function passosTempo(max, n = 4) {
    const b = max / n, u = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 180, 240, 360, 720, 1440, 2880, 4320, 7200, 10080, 20160, 40320].find((x) => x >= b);
    if (!u) return passos(max / 1440, n).map((x) => x * 1440);
    const r = [];
    for (let v = 0; v < max + u * 0.999; v += u) r.push(v);
    return r;
  }
  const L = 720, ML = 74, MR = 24, MT = 26;
  function moldura(alt, titulo, marcasY, fy) {
    const svg = s('svg', { viewBox: `0 0 ${L} ${alt}`, role: 'img', 'aria-label': titulo, class: 'grafico' }), topo = marcasY[marcasY.length - 1] || 1, base = alt - 40;
    const y = (v) => base - (v / topo) * (base - MT);
    for (const v of marcasY) svg.append(s('line', { x1: ML, x2: L - MR, y1: y(v), y2: y(v), class: v ? 'grade' : 'eixo' }), s('text', { x: ML - 8, y: y(v) + 4, class: 'marca', 'text-anchor': 'end' }, fy(v)));
    return { svg, y, base };
  }
  function referencia(svg, x, base, texto) {
    const lado = x > L * 0.68;
    svg.append(s('line', { x1: x, x2: x, y1: MT - 8, y2: base, class: 'ref' }), s('text', { x: x + (lado ? -6 : 6), y: MT - 6, class: 'marca forte', 'text-anchor': lado ? 'end' : 'start' }, texto));
  }
  /** Linha única. pontos: [x, y, dica[], estado?]. refs: [{x, texto}] */
  function linha({ titulo, pontos, fx, fy, marcasX, marcasY, refs = [], alt = 240, sombra, bolas }) {
    if (!pontos.length) return Base.el('p', { class: 'fraco' }, 'Nenhum caso medido do começo ao fim. Meça mais semanas.');
    const maxX = Math.max(...pontos.map((p) => p[0]), ...marcasX), minX = Math.min(...pontos.map((p) => p[0]), marcasX[0]), g = moldura(alt, titulo, marcasY, fy), x = (v) => ML + ((v - minX) / (maxX - minX || 1)) * (L - ML - MR);
    if (sombra) g.svg.append(s('rect', { x: x(sombra.de), width: Math.max(0, x(sombra.ate) - x(sombra.de)), y: MT, height: g.base - MT, class: 'sombra' }), s('text', { x: x(sombra.de) + 6, y: MT + 14, class: 'marca' }, sombra.texto));
    for (const v of marcasX) g.svg.append(s('text', { x: x(v), y: g.base + 18, class: 'marca', 'text-anchor': x(v) > L - 50 ? 'end' : 'middle' }, fx(v)));
    for (const r of refs) if (r.x >= minX && r.x <= maxX) referencia(g.svg, x(r.x), g.base, r.texto);
    const d = pontos.map((p, i) => (i ? 'L' : 'M') + x(p[0]).toFixed(1) + ' ' + g.y(p[1]).toFixed(1)).join('');
    g.svg.append(s('path', { d: `${d}L${x(pontos[pontos.length - 1][0])} ${g.base}L${x(pontos[0][0])} ${g.base}Z`, class: 'lavado' }), s('path', { d, class: 'tracado' }));
    if (bolas) for (const p of pontos) g.svg.append(s('circle', { cx: x(p[0]), cy: g.y(p[1]), r: 6, class: 'bola ' + (p[3] || '') }));
    const cursor = s('line', { y1: MT, y2: g.base, class: 'cursor', visibility: 'hidden' }), foco = s('circle', { r: 5, class: 'bola', visibility: 'hidden' });
    g.svg.append(cursor, foco);
    g.svg.addEventListener('pointermove', (ev) => {
      const r = g.svg.getBoundingClientRect(), px = ((ev.clientX - r.left) / r.width) * L;
      let m = pontos[0];
      for (const p of pontos) if (Math.abs(x(p[0]) - px) < Math.abs(x(m[0]) - px)) m = p;
      for (const [k, v] of [['x1', x(m[0])], ['x2', x(m[0])]]) cursor.setAttribute(k, v);
      cursor.setAttribute('visibility', 'visible');
      if (!bolas) { foco.setAttribute('cx', x(m[0])); foco.setAttribute('cy', g.y(m[1])); foco.setAttribute('visibility', 'visible'); }
      mostraDica(ev, m[2]);
    });
    g.svg.addEventListener('pointerleave', () => { some(); cursor.setAttribute('visibility', 'hidden'); foco.setAttribute('visibility', 'hidden'); });
    return g.svg;
  }
  /** Colunas de faixas contínuas (histograma). dados: [{de, ate, q, dica[]}] */
  function colunas({ titulo, dados, fx, fy, marcasX, marcasY, refs = [], alt = 240 }) {
    const g = moldura(alt, titulo, marcasY, fy), a = dados[0].de, b = dados[dados.length - 1].ate, x = (v) => ML + ((v - a) / (b - a || 1)) * (L - ML - MR);
    for (const v of marcasX) if (v >= a - 1e-9 && v <= b + 1e-9) g.svg.append(s('text', { x: x(v), y: g.base + 18, class: 'marca', 'text-anchor': 'middle' }, fx(v)));
    for (const d of dados) {
      const X = x(d.de) + 1, W = Math.max(1, x(d.ate) - x(d.de) - 2), Y = g.y(d.q), r = Math.min(4, W / 2, g.base - Y), alvo = s('rect', { x: X - 1, width: W + 2, y: MT, height: g.base - MT, fill: 'transparent' });
      if (d.q > 0) g.svg.append(s('path', { d: `M${X} ${g.base}V${Y + r}q0 ${-r} ${r} ${-r}H${X + W - r}q${r} 0 ${r} ${r}V${g.base}Z`, class: 'coluna' }));
      alvo.addEventListener('pointermove', (ev) => mostraDica(ev, d.dica));
      alvo.addEventListener('pointerleave', some);
      g.svg.append(alvo);
    }
    for (const r of refs) if (r.x >= a && r.x <= b) referencia(g.svg, x(r.x), g.base, r.texto);
    return g.svg;
  }
  /** Barra dividida com legenda. partes: [{nome, v, cor, texto}] */
  function partes(lista) {
    const t = lista.reduce((a, p) => a + p.v, 0), v = lista.filter((p) => p.v > 0);
    if (!t) return Base.el('p', { class: 'fraco' }, 'Sem tempo para dividir.');
    const bar = Base.el('div', { class: 'partes', role: 'img', 'aria-label': v.map((p) => `${p.nome}: ${p.texto}`).join('; ') }, v.map((p) => { const e = Base.el('i', { style: `flex:${p.v / t} 1 0;background:var(${p.cor})` }); e.addEventListener('pointermove', (ev) => mostraDica(ev, [p.nome, p.texto, Math.round((p.v / t) * 100) + '% do tempo'])); e.addEventListener('pointerleave', some); return e; }));
    return Base.el('div', {}, bar, Base.el('ul', { class: 'legenda' }, v.map((p) => Base.el('li', {}, Base.el('i', { style: `background:var(${p.cor})` }), p.nome + ' ', Base.el('b', {}, p.texto)))));
  }
  globalThis.Graficos = { linha, colunas, partes, passos, passosTempo };
})();
