/* Desenha a arte em canvas. Tudo em unidades de 1080 de largura; a escala muda só o tamanho do arquivo. */
(function () {
  'use strict';
  const O = globalThis.Oferta;
  // topo e base: faixa que os botões do aplicativo cobrem. Nada escrito entra ali.
  const FORMATOS = {
    feed: { nome: 'Feed', w: 1080, h: 1440, topo: 64, base: 60 },
    story: { nome: 'Story', w: 1080, h: 1920, topo: 250, base: 320 },
    status: { nome: 'Status', w: 1080, h: 1920, topo: 150, base: 210 },
  };
  const M = 70, TINTA = '#14181c';

  const fonte = (tam, peso = 800, larg = 'condensed') => `${peso} ${larg} ${tam}px Archivo, "Arial Narrow", Arial, sans-serif`;
  /** Uma linha, com o topo das maiúsculas em y. Encolhe para caber em max. Devolve { w, h }. */
  function linha(c, txt, x, y, { tam, peso, larg, cor, lado = 'left', max = 1e9, risco }) {
    if (!txt) return { w: 0, h: 0 };
    c.font = fonte(tam, peso, larg);
    const w0 = c.measureText(txt).width;
    if (w0 > max) { tam *= max / w0; c.font = fonte(tam, peso, larg); }
    const w = Math.min(w0, max), h = tam * 0.69;
    c.textAlign = lado; c.textBaseline = 'alphabetic'; c.fillStyle = cor;
    c.fillText(txt, x, y + h);
    if (risco) {
      const ini = lado === 'center' ? x - w / 2 : lado === 'right' ? x - w : x;
      c.fillRect(ini - 4, y + h * 0.46, w + 8, Math.max(3, tam * 0.07));
    }
    return { w, h };
  }
  function quebrar(c, txt, max) {
    const linhas = [];
    let atual = '';
    for (const p of txt.split(' ')) {
      const t = atual ? atual + ' ' + p : p;
      if (atual && c.measureText(t).width > max) { linhas.push(atual); atual = p; } else atual = t;
    }
    if (atual) linhas.push(atual);
    return linhas;
  }
  /** Texto em até n linhas, no maior tamanho que couber na caixa. Só mede; use pintar() para desenhar. */
  function bloco(c, txt, w, h, { n = 2, tam: maior = 100, peso = 800, larg = 'condensed', alt = 1 }) {
    let linhas = [], tam;
    const cabe = (max) => {
      for (tam = maior; tam > 20; tam -= 2) {
        c.font = fonte(tam, peso, larg);
        linhas = quebrar(c, txt, w);
        if (linhas.length <= max && (linhas.length - 1) * tam * alt + tam * 0.69 <= h && linhas.every((l) => c.measureText(l).width <= w)) return true;
      }
    };
    // Uma linha um pouco menor fica melhor que duas com uma palavra sobrando embaixo.
    if (n > 1) { cabe(1); if (tam < maior * 0.68) cabe(n); } else cabe(1);
    for (let q = w; linhas.length > 1 && q > w * 0.5; q -= 10) { const l = quebrar(c, txt, q); if (l.length > linhas.length || l.some((x) => c.measureText(x).width > q)) break; linhas = l; }
    const altura = (linhas.length - 1) * tam * alt + tam * 0.69;
    return { altura, pintar: (x, y, cor, lado = 'left') => linhas.forEach((l, i) => linha(c, l, x, y + i * tam * alt, { tam, peso, larg, cor, lado })) };
  }

  /** O preço: R$ pequeno, inteiro enorme, centavos no alto e a forma de pagamento embaixo deles. Ocupa a caixa até onde couber. */
  function medirPreco(c, t, w, h) {
    const mede = (txt, tam, peso) => { c.font = fonte(tam, peso, 'condensed'); return c.measureText(txt).width; };
    const T = 100, palavras = t.forma.split(' '), forma = [palavras.slice(0, 2).join(' '), palavras.slice(2).join(' ')].filter(Boolean);
    const r = mede('R$', T * 0.3, 700), i = mede(t.inteiro, T, 900), v = mede(',', T * 0.46, 900), ct = mede(',' + t.cent, T * 0.46, 900);
    const f = v + 1 + Math.max(...forma.map((x) => mede(x, T * 0.155, 700)));
    const total = r + 5 + i + 3 + Math.max(ct, f), k = Math.min(w / total, h / (T * 0.69));
    return { k, r, i, v, forma, w: total * k, h: T * k * 0.69 };
  }
  function preco(c, t, x, y, w, h, cor, lado = 'left', corMenor = cor) {
    const m = medirPreco(c, t, w, h), s = 100 * m.k, py = y + h - m.h;
    let px = lado === 'center' ? x + (w - m.w) / 2 : x;
    linha(c, 'R$', px, py, { tam: s * 0.3, peso: 700, cor: corMenor });
    px += (m.r + 5) * m.k;
    linha(c, t.inteiro, px, py, { tam: s, peso: 900, cor });
    px += (m.i + 3) * m.k;
    linha(c, ',' + t.cent, px, py, { tam: s * 0.46, peso: 900, cor });
    // A forma de pagamento começa depois da cauda da vírgula, para não encostar nela.
    m.forma.forEach((f, i) => linha(c, f, px + (m.v + 1) * m.k, py + m.h - s * 0.107 - (m.forma.length - 1 - i) * s * 0.17, { tam: s * 0.155, peso: 700, cor: corMenor }));
    return { y: py, w: m.w, h: m.h };
  }

  /** Parcelas, total e juros. Sempre juntos: a parcela nunca aparece sem o total. */
  function prazo(c, t, x, y, w, cor, { lado = 'left', tam = 58, estreito = false } = {}) {
    if (!t.parcelas) return 0;
    let v = y;
    const p = (txt, tm, peso, gap) => { v += linha(c, txt, x, v, { tam: tm, peso, cor, lado, max: w }).h + gap; };
    if (t.entrada) p(t.entrada, tam * 0.62, 650, tam * 0.3);
    p(t.parcelas, tam, 850, tam * 0.34);
    const pequeno = Math.max(30, tam * 0.54);
    p(t.total, pequeno, 650, pequeno * 0.42);
    const juros = estreito ? t.juros.replace(')', '').split(' (') : [t.juros];
    juros.forEach((j, i) => p(j, pequeno, 550, i < juros.length - 1 ? pequeno * 0.42 : 0));
    return v - y;
  }
  const alturaPrazo = (t, tam, estreito) => { const q = Math.max(30, tam * 0.54); return !t.parcelas ? 0 : (t.entrada ? tam * 0.62 * 0.69 + tam * 0.3 : 0) + tam * 0.69 + tam * 0.34 + q * 0.69 * 2 + q * 0.42 + (estreito && t.juros.includes('(') ? q * 1.11 : 0); };

  function loja(c, d, x, y, w, h, cor, lado = 'left') {
    if (d.logo) {
      const k = Math.min(w / d.logo.width, h / d.logo.height), lw = d.logo.width * k, lh = d.logo.height * k;
      c.drawImage(d.logo, lado === 'right' ? x - lw : lado === 'center' ? x - lw / 2 : x, y + (h - lh) / 2, lw, lh);
      return lw;
    }
    const tam = Math.min(54, h);
    return linha(c, d.t.loja, x, y + (h - tam * 0.69) / 2, { tam, peso: 800, larg: 'normal', cor, lado, max: w }).w;
  }
  /** Validade e observação, de baixo para cima a partir de yBase. Devolve a altura usada. */
  function miudo(c, t, x, yBase, w, cor, lado = 'left', tam = 30) {
    let y = yBase;
    if (t.obs) { const b = bloco(c, t.obs, w, 70, { n: 2, tam: tam - 4, peso: 500, larg: 'semi-condensed', alt: 1.2 }); y -= b.altura; b.pintar(x, y, cor, lado); y -= 18; }
    if (t.validade) { y -= tam * 0.69; linha(c, t.validade, x, y, { tam, peso: 650, larg: 'semi-condensed', cor, lado, max: w }); }
    return yBase - y;
  }

  /** Foto na caixa. Recortada ou de fundo branco: inteira, apoiada embaixo. Foto comum: preenche a caixa. ate: altura em que a recortada para, para não cobrir o texto quando a pessoa aumenta ou desloca. */
  function foto(c, d, x, y, w, h, { cobre = d.foto.tipo === 'foto', apoio = 1, ate } = {}) {
    const f = d.foto, a = d.ajuste, k = (cobre ? Math.max(w / f.w, h / f.h) : Math.min(w / f.w, h / f.h)) * a.zoom;
    const fw = f.w * k, fh = f.h * k, sobraX = w - fw, sobraY = h - fh;
    c.save();
    c.beginPath(); c.rect(x, y, w, h);
    if (cobre) c.clip();
    else if (ate) { c.beginPath(); c.rect(0, y, 1080, ate - y); c.clip(); }
    if (f.tipo === 'branco' && !cobre) c.globalCompositeOperation = 'multiply';
    // Na foto que preenche, o deslize percorre só a sobra: nunca abre buraco na borda.
    const px = cobre ? x + sobraX * (0.5 - a.x / 2) : x + sobraX / 2 + (a.x * w) / 3;
    const py = cobre ? y + sobraY * (0.5 - a.y / 2) : y + sobraY * apoio + (a.y * h) / 3;
    c.drawImage(f.img, px, py, fw, fh);
    c.restore();
  }
  const retangulo = (c, x, y, w, h, r, cor) => { c.fillStyle = cor; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  const poligono = (c, pontos, cor) => { c.fillStyle = cor; c.beginPath(); pontos.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };

  /* 1. Cartaz: o cartaz de papel da vitrine. O preço atravessa a folha. */
  function cartaz(c, W, H, F, d) {
    const { t, a, b } = d, tinta = O.sobre(b), forte = O.legivel(a, b, 3.2), y1 = H - F.base, w = W - 2 * M;
    c.fillStyle = b; c.fillRect(0, 0, W, H);
    const fimFaixa = F.topo + 150;
    c.fillStyle = a; c.fillRect(0, 0, W, fimFaixa);
    const ch = bloco(c, t.chamada.toLocaleUpperCase('pt-BR'), w, 104, { n: 1, tam: 170, peso: 900, larg: 'semi-condensed' });
    ch.pintar(W / 2, F.topo + (H > 1500 ? 10 : 4) + (104 - ch.altura) / 2, O.legivel(b, a, 3), 'center');

    const lw = loja(c, d, M, y1 - 66, w * 0.46, 66, tinta);
    // O fio sobe quando a observação ocupa mais linhas: por cima da validade, ela pareceria riscada.
    let y = y1 - Math.max(92, miudo(c, t, W - M, y1, w - lw - 40, tinta, 'right') + 26);
    c.fillStyle = tinta; c.fillRect(M, y, w, 4);
    if (t.parcelas) { const tam = H > 1500 ? 70 : 60, ph = alturaPrazo(t, tam); y -= ph + 34; prazo(c, t, W / 2, y, w, tinta, { lado: 'center', tam }); }
    const hp = Math.min(330, (y1 - F.topo) * 0.25);
    y -= hp + (t.parcelas ? 40 : 60);
    const P = preco(c, t, M, y, w, hp, forte, 'center', tinta);
    y = P.y;
    if (t.de) { y -= 68; linha(c, t.de, W / 2, y, { tam: 54, peso: 650, cor: tinta, lado: 'center', risco: true }); }
    y -= 34;
    const nome = bloco(c, t.nome.toLocaleUpperCase('pt-BR'), w, 150, { n: 2, tam: 104, peso: 900, larg: 'extra-condensed', alt: 0.86 });
    let topo = fimFaixa + 38;
    nome.pintar(W / 2, topo, tinta, 'center'); topo += nome.altura;
    if (t.detalhe) { topo += 20; topo += linha(c, t.detalhe, W / 2, topo, { tam: 40, peso: 550, cor: tinta, lado: 'center', max: w }).h; }
    topo += 30;
    const alto = y - topo;
    retangulo(c, M, topo, w, alto, 10, '#ffffff');
    c.save(); c.beginPath(); c.roundRect(M, topo, w, alto, 10); c.clip();
    if (d.foto.tipo === 'foto') foto(c, d, M, topo, w, alto); else foto(c, d, M + 30, topo + 22, w - 60, alto - 36);
    c.restore();
    if (t.desconto) selo(c, d, W - M - 104, topo + 104, 104);
  }
  function selo(c, d, x, y, r) {
    c.fillStyle = d.a; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    const cor = O.sobre(d.a);
    linha(c, d.t.desconto, x, y - r * 0.4, { tam: r * 0.82, peso: 900, cor, lado: 'center' });
    linha(c, 'de desconto', x, y + r * 0.32, { tam: r * 0.31, peso: 650, cor, lado: 'center' });
  }

  /* 2. Vitrine: fundo claro, produto grande no chão da loja, texto de catálogo. */
  function vitrine(c, W, H, F, d) {
    const { t, a, b } = d, parede = O.misturar(a, '#ffffff', 0.9), piso = O.misturar(a, '#ffffff', 0.76), forte = O.legivel(a, '#ffffff', 4), y1 = H - F.base, w = W - 2 * M;
    c.fillStyle = parede; c.fillRect(0, 0, W, H);
    let y = F.topo;
    loja(c, d, M, y, w * 0.5, 64, TINTA);
    linha(c, t.chamada, W - M, y + 18, { tam: 40, peso: 650, larg: 'normal', cor: TINTA, lado: 'right', max: w * 0.42 });
    y += 64 + 46;
    const nome = bloco(c, t.nome, t.desconto ? w - 200 : w * 0.9, 210, { n: 2, tam: 128, peso: 800, larg: 'semi-condensed', alt: 0.98 });
    nome.pintar(M, y, forte);
    if (t.desconto) {
      const s = 164, sx = W - M - s;
      retangulo(c, sx, y, s, s, 6, b);
      linha(c, t.desconto, sx + s / 2, y + 36, { tam: 86, peso: 900, cor: O.sobre(b), lado: 'center', max: s - 24 });
      linha(c, 'de desconto', sx + s / 2, y + 114, { tam: 28, peso: 650, cor: O.sobre(b), lado: 'center' });
    }
    const ladoDoSelo = t.desconto && nome.altura + 34 < 164 + 12;
    y += nome.altura + 34;
    if (t.detalhe) y += linha(c, t.detalhe, M, y, { tam: 42, peso: 450, larg: 'normal', cor: TINTA, max: ladoDoSelo ? w - 200 : w }).h + 20;

    // Rodapé branco: preço de um lado, prazo do outro.
    const tam = 56, wp = t.parcelas ? w * 0.63 : w, ph = alturaPrazo(t, tam, true), altoDe = t.de ? 66 : 0;
    const hp = Math.max(medirPreco(c, t, wp, t.parcelas ? 230 : 260).h, ph - altoDe);
    const fimMiudo = y1 - miudo(c, t, M, y1, w, 'transparent');
    const yp = fimMiudo - 48 - hp, painel = yp - altoDe - 48;
    const chao = painel - Math.min(150, (painel - y) * 0.22);
    c.fillStyle = piso; c.fillRect(0, chao, W, painel - chao);
    if (d.foto.tipo === 'foto') { const fy = y + 14; c.fillStyle = parede; c.fillRect(0, chao, W, painel - chao); foto(c, d, M, fy, w, painel - fy - 40); }
    else foto(c, d, M, y + 6, w, painel - y - 6 - (painel - chao) * 0.36, { ate: painel });
    c.fillStyle = '#ffffff'; c.fillRect(0, painel, W, H - painel);
    c.fillStyle = b; c.fillRect(0, painel, W, 10);
    if (t.de) linha(c, t.de, M, painel + 48, { tam: 46, peso: 550, cor: '#4a545d', risco: true });
    const P = preco(c, t, M, yp, wp, hp, forte, 'left', TINTA);
    if (t.parcelas) {
      const xp = M + wp + 38;
      c.fillStyle = '#c9d0d6'; c.fillRect(xp - 18, painel + 48, 3, yp + hp - painel - 48);
      prazo(c, t, xp + 10, P.y + P.h - ph, W - M - xp - 10, TINTA, { tam, estreito: true });
    }
    miudo(c, t, M, y1, w, '#2b343c');
  }

  /* 3. Etiqueta: a etiqueta de preço pendurada no produto, sobre a cor da loja. */
  function etiqueta(c, W, H, F, d) {
    const { t, a, b } = d, tinta = O.sobre(a), sb = O.sobre(b), y1 = H - F.base, w = W - 2 * M;
    c.fillStyle = a; c.fillRect(0, 0, W, H);
    let y = F.topo;
    loja(c, d, M, y, w * 0.55, 64, tinta);
    if (t.desconto) linha(c, t.desconto + ' de desconto', W - M, y + 16, { tam: 46, peso: 800, cor: O.legivel(b, a, 3), lado: 'right', max: w * 0.42 });
    y += 64 + 44;
    const rodapeH = miudo(c, t, M, y1, w, tinta), tam = 62, ph = alturaPrazo(t, tam);
    let base = y1 - rodapeH - 44;
    if (t.parcelas) { base -= ph; prazo(c, t, M, base, w, tinta, { tam }); base -= 60; }

    const tw = W - 2 * M + 10, bico = 96, ix = bico + 46, iw = tw - ix - 56;
    const hp = medirPreco(c, t, iw, 260).h, th = 126 + hp + 60, ty = base - th;
    const nome = bloco(c, t.nome, w, 170, { n: 2, tam: 112, peso: 850, larg: 'condensed', alt: 0.96 });
    nome.pintar(M, y, tinta); y += nome.altura + 34;
    if (t.detalhe) y += linha(c, t.detalhe, M, y, { tam: 40, peso: 450, larg: 'normal', cor: tinta, max: w }).h + 20;
    // Círculo claro atrás do produto; a etiqueta cobre a parte de baixo.
    const fundoFoto = ty + 40, alto = fundoFoto - y - 10, r = Math.min(alto * 0.6, w * 0.5), cx = W * 0.55;
    if (d.foto.tipo === 'foto') { c.save(); c.beginPath(); c.roundRect(M, y + 10, w, alto + 40, 8); c.clip(); foto(c, d, M, y + 10, w, alto + 40); c.restore(); }
    else {
      c.fillStyle = O.misturar(a, '#ffffff', 0.86); c.beginPath(); c.arc(cx, y + 6 + r, r, 0, 7); c.fill();
      foto(c, d, cx - r * 1.05, y + 34, r * 2.1, alto - 34, { ate: ty + th - 30 });
    }
    c.save();
    c.translate(W / 2, ty + th / 2); c.rotate(-0.045); c.translate(-tw / 2, -th / 2);
    c.beginPath(); c.moveTo(bico, 0); c.lineTo(tw - 10, 0); c.quadraticCurveTo(tw, 0, tw, 10); c.lineTo(tw, th - 10); c.quadraticCurveTo(tw, th, tw - 10, th); c.lineTo(bico, th); c.lineTo(0, th * 0.66); c.lineTo(0, th * 0.34); c.closePath();
    c.fillStyle = b; c.fill();
    c.strokeStyle = sb; c.globalAlpha = 0.28; c.lineWidth = 3; c.setLineDash([14, 11]); c.strokeRect(bico + 14, 20, tw - bico - 36, th - 40); c.setLineDash([]); c.globalAlpha = 1;
    c.fillStyle = a; c.beginPath(); c.arc(54, th / 2, 21, 0, 7); c.fill();
    c.strokeStyle = O.misturar(b, '#ffffff', 0.55); c.lineWidth = 6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(54, th / 2); c.bezierCurveTo(-40, th * 0.3, -70, -40, -30, -th * 0.42); c.stroke();
    linha(c, t.chamada, ix, 48, { tam: 44, peso: 750, larg: 'normal', cor: sb, max: t.de ? iw * 0.48 : iw });
    if (t.de) linha(c, t.de, tw - 56, 46, { tam: 48, peso: 600, cor: sb, lado: 'right', max: iw * 0.48, risco: true });
    preco(c, t, ix, 126, iw, hp, O.legivel(a, b, 3.2), 'left', sb);
    c.restore();
  }

  /* 4. Corte: a foto toma o alto da arte e um corte inclinado traz o preço. */
  function corte(c, W, H, F, d) {
    const { t, a, b } = d, tinta = O.sobre(a), y1 = H - F.base, w = W - 2 * M;
    // Medidos antes de pintar o fundo, que cobre este rascunho: o rodapé cresce com a observação, e o fio não risca a validade.
    const lw = loja(c, d, M, y1 - 70, w * 0.45, 70, tinta), letrinha = miudo(c, t, W - M, y1, w - lw - 40, 'transparent', 'right');
    const sobe = 74, alturaLoja = Math.max(70, letrinha + 10), tam = 58, ph = alturaPrazo(t, tam);
    const nomeB = bloco(c, t.nome, w, 128, { n: 2, tam: 84, peso: 800, larg: 'condensed', alt: 0.98 });
    const hp = medirPreco(c, t, w, 270).h, altoDe = t.de ? 112 : 44;
    const h = sobe + 34 + nomeB.altura + (t.detalhe ? 56 : 0) + altoDe + hp + (t.parcelas ? ph + 46 : 0) + 40 + alturaLoja;
    const meio = y1 - h;
    c.fillStyle = O.misturar(b, '#ffffff', 0.62); c.fillRect(0, 0, W, H);
    if (d.foto.tipo === 'foto') foto(c, d, 0, 0, W, meio + sobe + 20);
    else {
      poligono(c, [[0, 0], [W * 0.62, 0], [W * 0.2, meio + 100], [0, meio + 100]], O.misturar(b, '#ffffff', 0.44));
      foto(c, d, W * 0.3, F.topo - 14, W * 0.7 - M + 20, meio - F.topo - 26);
      if (t.desconto) selo(c, d, M + 104, F.topo + 104, 104);
    }
    poligono(c, [[0, meio + sobe], [W, meio - sobe], [W, H], [0, H]], a);
    poligono(c, [[0, meio + sobe - 22], [W, meio - sobe - 22], [W, meio - sobe], [0, meio + sobe]], b);
    // Chamada numa tira inclinada, colada ao corte.
    c.save(); c.translate(M, meio + sobe - (M / W) * 2 * sobe); c.rotate(Math.atan2(-2 * sobe, W));
    const txt = t.chamada.toLocaleUpperCase('pt-BR');
    c.font = fonte(52, 900, 'condensed');
    const tl = Math.min(c.measureText(txt).width, w * 0.5);
    c.fillStyle = b; c.fillRect(0, -92, tl + 56, 92);
    linha(c, txt, 28, -64, { tam: 52, peso: 900, cor: O.sobre(b), max: tl });
    c.restore();
    let y = meio + sobe + 34;
    // O bloco começa abaixo do ponto mais baixo do corte; a folga vem do preço.
    nomeB.pintar(M, y, tinta); y += nomeB.altura;
    if (t.detalhe) { y += 28; y += linha(c, t.detalhe, M, y, { tam: 38, peso: 450, larg: 'normal', cor: tinta, max: w }).h; }
    const yl = y1 - alturaLoja, fimPreco = yl - 40 - (t.parcelas ? ph + 46 : 0);
    if (t.de) linha(c, t.de, M, y + 42, { tam: 52, peso: 600, cor: tinta, risco: true });
    y += altoDe;
    preco(c, t, M, y, w, fimPreco - y, O.legivel(b, a, 3), 'left', tinta);
    if (t.parcelas) prazo(c, t, M, fimPreco + 46, w, tinta, { tam });
    c.fillStyle = tinta; c.globalAlpha = 0.35; c.fillRect(M, yl - 16, w, 2); c.globalAlpha = 1;
    loja(c, d, M, y1 - 70, w * 0.45, 70, tinta);
    miudo(c, t, W - M, y1, w - lw - 40, tinta, 'right');
  }

  const COMPOSICOES = { cartaz: ['Cartaz', cartaz], vitrine: ['Vitrine', vitrine], etiqueta: ['Etiqueta', etiqueta], corte: ['Corte', corte] };
  function desenhar(tela, composicao, formato, d, escala = 1) {
    const F = FORMATOS[formato];
    tela.width = F.w * escala; tela.height = F.h * escala;
    const c = tela.getContext('2d');
    c.setTransform(escala, 0, 0, escala, 0, 0);
    COMPOSICOES[composicao][1](c, F.w, F.h, F, d);
  }

  /* Produtos do exemplo, desenhados aqui para não depender de foto de ninguém. */
  function novo(w, h) { const t = document.createElement('canvas'); t.width = w; t.height = h; return [t, t.getContext('2d')]; }
  const grad = (c, x0, y0, x1, y1, ...cores) => { const g = c.createLinearGradient(x0, y0, x1, y1); cores.forEach((q, i) => g.addColorStop(i / (cores.length - 1), q)); return g; };
  function sombra(c, x, y, rx, ry) { c.save(); c.translate(x, y); c.scale(1, ry / rx); const g = c.createRadialGradient(0, 0, rx * 0.2, 0, 0, rx); g.addColorStop(0, 'rgba(15,20,25,.42)'); g.addColorStop(1, 'rgba(15,20,25,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx, 0, 7); c.fill(); c.restore(); }

  function poltrona() {
    const [t, c] = novo(1200, 1120), forma = (f, cor) => { c.beginPath(); f(); c.closePath(); c.fillStyle = cor; c.fill(); };
    sombra(c, 600, 1062, 520, 46);
    // pés de madeira
    for (const [x, s] of [[268, -1], [932, 1]]) forma(() => { c.moveTo(x - 30, 880); c.lineTo(x + 30, 880); c.lineTo(x + s * 34 + 13, 1066); c.lineTo(x + s * 34 - 13, 1066); }, grad(c, x - 30, 0, x + 30, 0, '#8a5a34', '#b27a4a', '#6f4526'));
    for (const [x, s] of [[392, -1], [808, 1]]) forma(() => { c.moveTo(x - 20, 880); c.lineTo(x + 20, 880); c.lineTo(x + s * 14 + 9, 1022); c.lineTo(x + s * 14 - 9, 1022); }, '#5b3a21');
    // encosto
    const encosto = () => { c.moveTo(214, 760); c.bezierCurveTo(196, 420, 210, 214, 300, 128); c.bezierCurveTo(372, 62, 828, 62, 900, 128); c.bezierCurveTo(990, 214, 1004, 420, 986, 760); };
    forma(encosto, grad(c, 0, 70, 0, 760, '#d9774a', '#c9633a', '#9f4726'));
    c.save(); c.beginPath(); encosto(); c.clip();
    c.fillStyle = grad(c, 200, 0, 1000, 0, 'rgba(70,22,6,.5)', 'rgba(70,22,6,0)', 'rgba(255,215,185,.16)', 'rgba(70,22,6,0)', 'rgba(70,22,6,.5)'); c.fillRect(190, 60, 820, 720);
    // gomos verticais: sombra e luz lado a lado
    for (let i = 1; i < 7; i++) {
      const x = 270 + i * 94.3, d = (x - 600) * 0.1;
      for (const [dx, cor, lw] of [[0, 'rgba(84,28,10,.5)', 5], [8, 'rgba(255,205,170,.26)', 7]]) { c.strokeStyle = cor; c.lineWidth = lw; c.beginPath(); c.moveTo(x + d + dx, 60); c.quadraticCurveTo(x + d * 1.25 + dx, 400, x + dx, 780); c.stroke(); }
    }
    c.fillStyle = grad(c, 0, 520, 0, 700, 'rgba(60,18,6,0)', 'rgba(60,18,6,.55)'); c.fillRect(190, 520, 820, 200);
    c.restore();
    c.strokeStyle = 'rgba(255,214,184,.5)'; c.lineWidth = 5; c.beginPath(); c.moveTo(246, 250); c.bezierCurveTo(262, 186, 290, 150, 318, 130); c.bezierCurveTo(390, 78, 810, 78, 882, 130); c.stroke();
    // base e almofada
    forma(() => c.roundRect(226, 770, 748, 128, 26), grad(c, 0, 770, 0, 898, '#a94d2a', '#7e3519'));
    forma(() => c.roundRect(258, 612, 684, 196, 58), grad(c, 0, 612, 0, 808, '#e48a5c', '#cf6a40', '#a34926'));
    c.strokeStyle = 'rgba(90,30,10,.45)'; c.lineWidth = 4; c.beginPath(); c.moveTo(286, 716); c.quadraticCurveTo(600, 736, 914, 716); c.stroke();
    c.strokeStyle = 'rgba(255,224,200,.5)'; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(322, 630); c.quadraticCurveTo(600, 620, 878, 630); c.stroke();
    // braços
    for (const s of [1, -1]) {
      c.save(); c.translate(600, 0); c.scale(s, 1);
      const braco = () => { c.moveTo(-476, 890); c.bezierCurveTo(-492, 760, -500, 640, -486, 560); c.bezierCurveTo(-474, 486, -330, 478, -310, 560); c.bezierCurveTo(-296, 640, -300, 780, -306, 898); c.lineTo(-450, 906); c.quadraticCurveTo(-474, 906, -476, 890); };
      c.fillStyle = 'rgba(70,22,6,.34)'; c.beginPath(); c.roundRect(-318, 600, 40, 270, 18); c.fill();
      forma(braco, grad(c, -500, 0, -296, 0, '#b0522d', '#db7c50', '#bb5a34'));
      c.save(); c.beginPath(); braco(); c.clip(); c.fillStyle = grad(c, 0, 640, 0, 910, 'rgba(70,22,6,0)', 'rgba(70,22,6,.5)'); c.fillRect(-520, 640, 260, 280); c.restore();
      c.strokeStyle = 'rgba(255,220,195,.55)'; c.lineWidth = 6; c.beginPath(); c.moveTo(-466, 566); c.bezierCurveTo(-444, 510, -352, 506, -330, 562); c.stroke();
      c.restore();
    }
    // almofadinha
    c.save(); c.translate(716, 548); c.rotate(0.13);
    forma(() => { c.moveTo(-136, -120); c.quadraticCurveTo(0, -98, 136, -120); c.quadraticCurveTo(116, 0, 136, 122); c.quadraticCurveTo(0, 102, -136, 122); c.quadraticCurveTo(-116, 0, -136, -120); }, grad(c, -130, -120, 130, 120, '#fbf3e6', '#eaddc8', '#cbb999'));
    c.strokeStyle = '#d3a24a'; c.lineWidth = 7; for (const k of [-46, 0, 46]) { c.beginPath(); c.moveTo(-122, k); c.quadraticCurveTo(0, k + 8, 122, k); c.stroke(); }
    c.restore();
    return t;
  }

  function geladeira() {
    const [t, c] = novo(900, 1400), inox = (x0, x1) => grad(c, x0, 0, x1, 0, '#aeb7be', '#dfe5e9', '#f7f9fa', '#d3dade', '#b9c2c8', '#8f9aa2');
    sombra(c, 450, 1352, 380, 34);
    c.fillStyle = '#2b3237'; c.fillRect(196, 1318, 70, 30); c.fillRect(634, 1318, 70, 30);
    c.fillStyle = '#4b555c'; c.beginPath(); c.roundRect(152, 40, 596, 1290, 24); c.fill();
    for (const [y, h] of [[48, 386], [446, 862]]) { c.fillStyle = inox(160, 740); c.beginPath(); c.roundRect(160, y, 580, h, 18); c.fill(); c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(178, y + 3, 544, 4); c.fillStyle = 'rgba(30,40,48,.16)'; c.fillRect(166, y + h - 10, 568, 7); }
    // reflexo inclinado e puxadores
    c.save(); c.beginPath(); c.roundRect(160, 48, 580, 386, 18); c.roundRect(160, 446, 580, 862, 18); c.clip(); c.fillStyle = 'rgba(255,255,255,.2)'; c.beginPath(); c.moveTo(420, 40); c.lineTo(610, 40); c.lineTo(390, 1320); c.lineTo(200, 1320); c.fill(); c.restore();
    for (const [y, h] of [[212, 190], [482, 330]]) { c.fillStyle = 'rgba(30,40,48,.28)'; c.beginPath(); c.roundRect(212, y + 8, 30, h, 15); c.fill(); c.fillStyle = grad(c, 200, 0, 230, 0, '#6d777e', '#eef2f4', '#7b858c'); c.beginPath(); c.roundRect(200, y, 30, h, 15); c.fill(); }
    c.fillStyle = '#12181d'; c.beginPath(); c.roundRect(560, 104, 130, 74, 8); c.fill();
    c.fillStyle = '#7fe3ea'; c.font = '700 38px Archivo, Arial'; c.textAlign = 'center'; c.fillText('3 °C', 625, 154);
    return t;
  }

  globalThis.Desenho = { FORMATOS, COMPOSICOES, desenhar, poltrona, geladeira };
})();
