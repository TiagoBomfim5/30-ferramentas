/* Desenho dos cinco estilos em canvas. Cada estilo recebe o slide e devolve true se o texto foi cortado. */
(function (raiz) {
  'use strict';
  const C = raiz.Carrossel;
  const archivo = (largura, peso, pesoD = peso) => (tam, d) => `${largura} ${d ? pesoD : peso} ${tam}px Archivo, "Segoe UI", sans-serif`;
  const serifa = (tam, d) => `${d ? 'italic ' : ''}400 ${tam}px Georgia, "Noto Serif", "Times New Roman", serif`;
  const serifaForte = (tam, d) => `${d ? 'italic ' : ''}700 ${tam}px Georgia, "Noto Serif", "Times New Roman", serif`;
  const mono = (tam) => `700 ${tam}px Consolas, "SF Mono", Menlo, "Roboto Mono", monospace`;
  const monoLeve = (tam, d) => `${d ? 700 : 400} ${tam}px Consolas, "SF Mono", Menlo, "Roboto Mono", monospace`;

  function medidor(ctx, fonte) {
    const visto = new Map();
    return (t, d) => {
      const k = (d ? '1' : '0') + t;
      if (!visto.has(k)) { ctx.font = fonte(100, d); visto.set(k, ctx.measureText(t).width); }
      return visto.get(k);
    };
  }
  const bloco = (ctx, texto, fonte, max, min, entrelinha, equilibrio) => ({ texto, fonte, medir: medidor(ctx, fonte), max, min, entrelinha, equilibrio });

  /** Pinta um bloco composto. dest.modo: cor, marca (tarja atrás) ou caixa (contorno). caixaAlta ajusta a tarja a letra sem perna. */
  function pintar(ctx, b, x, y, largura, { cor, dest, centro, caixaAlta }) {
    const t = b.tam, letras = [];
    // Lista centralizada fica torta: o conjunto vai para o centro e as linhas alinham pela esquerda.
    const temLista = b.linhas.some((l) => l.item), maior = Math.max(0, ...b.linhas.map((l) => l.larg + l.recuo));
    if (centro && temLista) { x += (largura - maior) / 2; centro = false; }
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    for (const l of b.linhas) {
      if (l.vazia) { y += b.passo * 0.5; continue; }
      const lx = x + l.recuo + (centro ? (largura - l.recuo - l.larg) / 2 : 0), base = y + b.passo / 2 + t * 0.345;
      if (l.item) { ctx.fillStyle = dest.modo === 'marca' ? cor : dest.cor; ctx.fillRect(lx - l.recuo + t * 0.1, base - t * 0.42, t * 0.34, t * 0.16); }
      const frags = [], tarjas = [];
      for (const w of l.palavras) {
        let fx = lx + w.x;
        for (const f of w.frags) {
          const larg = b.medir(f.t, f.d) * t / 100, ant = frags[frags.length - 1];
          if (f.d) {
            if (!ant?.f.d) tarjas.push({ ini: fx, acento: false });
            const m = tarjas[tarjas.length - 1];
            m.fim = fx + larg;
            m.acento ||= /[À-Ý]/.test(f.t);
          }
          frags.push({ f, fx });
          fx += larg;
        }
      }
      const folga = t * 0.07;
      for (const m of tarjas) {
        const cima = t * (caixaAlta ? (m.acento ? 0.93 : 0.76) : 0.82), alt = cima + t * (caixaAlta ? 0.07 : 0.24);
        if (dest.modo === 'marca') { ctx.fillStyle = dest.cor; ctx.fillRect(m.ini - folga, base - cima, m.fim - m.ini + 2 * folga, alt); }
        if (dest.modo === 'caixa') { ctx.strokeStyle = dest.cor; ctx.lineWidth = Math.max(2, t * 0.035); ctx.strokeRect(m.ini - folga, base - cima, m.fim - m.ini + 2 * folga, alt); }
      }
      for (const { f, fx } of frags) letras.push([f, fx, base]);
      y += b.passo;
    }
    // Letra depois de todas as tarjas: senão a tarja de uma linha cobre a cedilha da linha de cima.
    for (const [f, fx, base] of letras) {
      ctx.font = b.fonte(t, f.d);
      ctx.fillStyle = f.d ? dest.letra || dest.cor : cor;
      ctx.fillText(f.t, fx, base);
    }
    return y;
  }
  /** Pinta título e texto em sequência a partir de y. */
  function pintarTudo(ctx, r, x, y, largura, vao, modos) {
    r.blocos.forEach((b, i) => { y = pintar(ctx, b, x, y + (i ? vao : 0), largura, modos[b.papel] || modos.corpo); });
  }
  const papel = (b, p) => ({ ...b, papel: p });

  /** Uma linha só, que encolhe para caber. */
  function linha(ctx, texto, fonte, tam, x, y, { cor, lado = 'left', largura = 900 }) {
    if (!texto) return 0;
    ctx.font = fonte(tam);
    const w = ctx.measureText(texto).width;
    if (w > largura) ctx.font = fonte((tam *= largura / w));
    ctx.fillStyle = cor;
    ctx.textAlign = lado;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(texto, x, y);
    ctx.textAlign = 'left';
    return Math.min(w, largura);
  }
  function traco(ctx, pontos, cor, esp, tracejado = []) {
    ctx.strokeStyle = cor;
    ctx.lineWidth = esp;
    ctx.setLineDash(tracejado);
    ctx.beginPath();
    pontos.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
    ctx.setLineDash([]);
  }
  function seta(ctx, x1, x2, y, cor, esp) {
    const p = esp * 3.2;
    traco(ctx, [[x1, y], [x2, y]], cor, esp);
    traco(ctx, [[x2 - p, y - p], [x2, y], [x2 - p, y + p]], cor, esp);
  }
  const alfa = (hex, a) => hex + Math.round(a * 255).toString(16).padStart(2, '0');

  // ---------- Cartaz: letra estreita gigante, apoiada embaixo ----------
  function cartaz(ctx, s) {
    const { W, H, cores: c } = s, M = 84, L = W - 2 * M;
    const letraDest = C.maisLegivel(c.destaque, [c.fundo, c.texto]);
    const gigante = archivo('extra-condensed', 900), texto = archivo('semi-condensed', 550, 750);
    const fim = s.tipo === 'fim';
    if (fim) { ctx.fillStyle = c.destaque; ctx.fillRect(0, 0, W, H); }
    const cor = fim ? letraDest : c.texto;
    const dest = fim ? { modo: 'marca', cor: c.fundo, letra: C.maisLegivel(c.fundo, [c.texto, c.destaque]) } : { modo: 'marca', cor: c.destaque, letra: letraDest };
    const modos = { titulo: { cor, dest, caixaAlta: true }, corpo: { cor, dest } };
    const alta = s.titulo.toLocaleUpperCase('pt-BR');
    // Avanço: a barra do topo cresce de slide em slide.
    ctx.fillStyle = alfa(cor, 0.28);
    ctx.fillRect(M, M, L, 14);
    ctx.fillStyle = cor;
    ctx.fillRect(M, M, (L * (s.i + 1)) / s.total, 14);
    if (fim) {
      const faixa = s.perfil ? 230 : 0;
      const r = C.compor([papel(bloco(ctx, alta, gigante, 300, 90, 1, true), 'titulo'), papel(bloco(ctx, s.corpo, texto, 68, 40, 1.3), 'corpo')], L, H - 160 - faixa - 90, 44);
      pintarTudo(ctx, r, M, 160, L, 44, modos);
      if (faixa) {
        ctx.fillStyle = c.fundo;
        ctx.fillRect(0, H - faixa, W, faixa);
        linha(ctx, s.perfil, archivo('condensed', 800), 128, M, H - faixa / 2 + 42, { cor: C.maisLegivel(c.fundo, [c.texto, c.destaque]), largura: L });
      }
      return r.cortou;
    }
    const pe = H - 92;
    linha(ctx, s.perfil, archivo('condensed', 700), 42, M, pe, { cor, largura: 700 });
    seta(ctx, W - M - 150, W - M, pe - 14, cor, 9);
    if (s.tipo === 'capa') {
      const r = C.compor([papel(bloco(ctx, alta, gigante, 420, 96, 0.98, true), 'titulo'), papel(bloco(ctx, s.corpo, texto, 66, 42, 1.28, true), 'corpo')], L, H - 190 - 210, 46);
      pintarTudo(ctx, r, M, H - 200 - r.total, L, 46, modos);
      return r.cortou;
    }
    let r, num;
    for (num of s.numero ? [440, 280, 150] : [0]) {
      r = C.compor([papel(bloco(ctx, alta, gigante, 190, 76, 1.02, true), 'titulo'), papel(bloco(ctx, s.corpo, texto, 64, 38, 1.3), 'corpo')], L, H - 200 - (130 + num * 0.8 + 40), 36);
      if (!r.blocos.length || (!r.cortou && r.blocos[r.blocos.length - 1].tam >= 48)) break; // slide vazio enquanto a pessoa reescreve
    }
    if (num) linha(ctx, String(s.numero), gigante, num, M - num * 0.03, 130 + num * 0.72, { cor: c.destaque });
    pintarTudo(ctx, r, M, H - 200 - r.total, L, 36, modos);
    return r.cortou;
  }

  // ---------- Revista: serifa, fios finos e coluna de número ----------
  function revista(ctx, s) {
    const { W, H, cores: c } = s, M = 92, L = W - 2 * M;
    const dest = { modo: 'cor', cor: c.destaque }, normal = { cor: c.texto, dest };
    const modos = { titulo: normal, corpo: normal };
    if (s.tipo === 'fim') {
      ctx.strokeStyle = c.apoio;
      ctx.lineWidth = 3;
      ctx.strokeRect(56, 56, W - 112, H - 112);
      ctx.lineWidth = 1.5;
      ctx.strokeRect(72, 72, W - 144, H - 144);
      const r = C.compor([papel(bloco(ctx, s.titulo, serifa, 142, 60, 1.08, true), 'titulo'), papel(bloco(ctx, s.corpo, serifa, 54, 38, 1.42, true), 'corpo')], L - 80, H - 620, 56);
      const y = (H - r.total) / 2 - 40;
      pintarTudo(ctx, r, M + 40, y, L - 80, 56, { titulo: { ...normal, centro: true }, corpo: { ...normal, centro: true } });
      traco(ctx, [[W / 2 - 70, H - 262], [W / 2 + 70, H - 262]], c.destaque, 4);
      linha(ctx, s.perfil, (t) => serifa(t, true), 58, W / 2, H - 178, { cor: c.texto, lado: 'center', largura: L - 80 });
      return r.cortou;
    }
    traco(ctx, [[M, 96], [W - M, 96]], c.texto, 5);
    linha(ctx, s.perfil, (t) => serifa(t, true), 36, M, 150, { cor: c.texto, largura: 640 });
    linha(ctx, `${s.i + 1} de ${s.total}`, serifa, 36, W - M, 150, { cor: c.texto, lado: 'right' });
    traco(ctx, [[M, 178], [W - M, 178]], c.apoio, 2);
    if (s.tipo === 'capa') {
      const topo = 236, pe = H - 236;
      const r = C.compor([papel(bloco(ctx, s.titulo, serifa, 196, 70, 1.02, true), 'titulo'), papel(bloco(ctx, s.corpo, serifa, 54, 38, 1.4, true), 'corpo')], L, pe - topo - 60, 48);
      pintarTudo(ctx, r, M, topo, L, 48, modos);
      traco(ctx, [[M, pe], [W - M, pe]], c.apoio, 2);
      // Sumário em pauta: um tracinho por página, o da capa mais alto.
      const passo = Math.min(34, (L - 260) / s.total);
      for (let n = 0; n < s.total; n++) traco(ctx, [[M + 3 + n * passo, H - 92], [M + 3 + n * passo, H - (n ? 132 : 176)]], n ? c.apoio : c.destaque, n ? 4 : 7);
      seta(ctx, W - M - 170, W - M, H - 118, c.destaque, 6);
      return r.cortou;
    }
    const col = 316, x = col + 44, larg = W - M - x;
    if (s.numero) linha(ctx, String(s.numero), serifa, 260, M - 8, 404, { cor: c.destaque, largura: 205 });
    else traco(ctx, [[M, 262], [M + 130, 262]], c.destaque, 10);
    traco(ctx, [[col, 236], [col, H - 96]], c.apoio, 2);
    const r = C.compor([papel(bloco(ctx, s.titulo, serifaForte, 112, 52, 1.12, true), 'titulo'), papel(bloco(ctx, s.corpo, serifa, 66, 36, 1.42), 'corpo')], larg, H - 236 - 96, 34);
    pintarTudo(ctx, r, x, 232, larg, 34, modos);
    seta(ctx, M, M + 130, H - 112, c.destaque, 6);
    return r.cortou;
  }

  // ---------- Planta: papel quadriculado, cota e carimbo ----------
  function planta(ctx, s) {
    const { W, H, cores: c } = s, B = 48, M = 104, L = W - 2 * M;
    for (let x = 0, n = 0; x <= W; x += 36, n++) traco(ctx, [[x, 0], [x, H]], alfa(c.apoio, n % 5 ? 0.16 : 0.34), n % 5 ? 1.5 : 2);
    for (let y = 0, n = 0; y <= H; y += 36, n++) traco(ctx, [[0, y], [W, y]], alfa(c.apoio, n % 5 ? 0.16 : 0.34), n % 5 ? 1.5 : 2);
    ctx.strokeStyle = c.texto;
    ctx.lineWidth = 5;
    ctx.strokeRect(B, B, W - 2 * B, H - 2 * B);
    // Carimbo
    const alt = 104, cy = H - B - alt, celula = 270;
    ctx.fillStyle = c.fundo;
    ctx.fillRect(B + 2.5, cy, W - 2 * B - 5, alt - 2.5);
    traco(ctx, [[B, cy], [W - B, cy]], c.texto, 3);
    const temSeta = s.tipo !== 'fim';
    linha(ctx, `FOLHA ${s.i + 1}/${s.total}`, mono, 36, B + 32, cy + 64, { cor: c.texto, largura: celula - 50 });
    traco(ctx, [[B + celula, cy], [B + celula, H - B]], c.texto, 3);
    linha(ctx, s.perfil, monoLeve, 36, B + celula + 32, cy + 64, { cor: c.texto, largura: W - 2 * B - celula - (temSeta ? 250 : 60) });
    if (temSeta) { traco(ctx, [[W - B - 180, cy], [W - B - 180, H - B]], c.texto, 3); seta(ctx, W - B - 140, W - B - 40, cy + alt / 2, c.destaque, 7); }

    const modos = { titulo: { cor: c.texto, dest: { modo: 'caixa', cor: c.destaque } }, corpo: { cor: c.texto, dest: { modo: 'cor', cor: c.destaque } } };
    const capa = s.tipo === 'capa', fim = s.tipo === 'fim';
    let y0 = 210;
    if (capa || fim) {
      // Peça em três vistas: desenho técnico de uma mesinha (capa) ou só o alvo de centro (fim).
      const r = capa ? 0 : 92, cx = W - M - 120, cyy = 250;
      if (fim) {
        for (const k of [1, 0.55]) { ctx.beginPath(); ctx.arc(cx, cyy, r * k, 0, 7); ctx.strokeStyle = c.destaque; ctx.lineWidth = 4; ctx.stroke(); }
        traco(ctx, [[cx - 140, cyy], [cx + 140, cyy]], c.texto, 2.5, [26, 8, 6, 8]);
        traco(ctx, [[cx, cyy - 140], [cx, cyy + 140]], c.texto, 2.5, [26, 8, 6, 8]);
        y0 = 430;
      } else { mesa(ctx, M, 130, L, c); y0 = 500; }
    }
    const r = C.compor([papel(bloco(ctx, s.titulo, mono, capa ? 132 : 112, capa ? 58 : 50, 1.24, true), 'titulo'), papel(bloco(ctx, s.corpo, monoLeve, 62, 35, 1.42, capa), 'corpo')], L, cy - y0 - 60, 48);
    const larguraTitulo = Math.max(160, ...(r.blocos[0]?.linhas || []).map((l) => l.larg));
    if (!capa && !fim) {
      // Cota: mede de verdade a largura do título, em pixels da imagem.
      const y = 158;
      traco(ctx, [[M, y], [M + larguraTitulo, y]], c.destaque, 3);
      for (const x of [M, M + larguraTitulo]) { traco(ctx, [[x, y - 24], [x, y + 24]], c.destaque, 3); traco(ctx, [[x - 11, y + 11], [x + 11, y - 11]], c.destaque, 5); }
      if (s.numero) {
        const n = String(s.numero).padStart(2, '0');
        ctx.font = mono(48);
        const w = ctx.measureText(n).width + 28;
        ctx.fillStyle = c.fundo;
        ctx.fillRect(M + larguraTitulo / 2 - w / 2, y - 28, w, 56);
        linha(ctx, n, mono, 48, M + larguraTitulo / 2, y + 16, { cor: c.destaque, lado: 'center' });
      }
    }
    pintarTudo(ctx, r, M, y0, L, 48, modos);
    return r.cortou;
  }
  /** Mesa em vista de frente e de lado, com cotas. */
  function mesa(ctx, x, y, L, c) {
    const f = L * 0.6, alt = 230, t = 24, lado = L * 0.24, xl = x + L - lado;
    const caixa = (a, b, w, h) => { ctx.strokeStyle = c.texto; ctx.lineWidth = 4; ctx.strokeRect(a, b, w, h); };
    for (const [bx, w, pe] of [[x, f, 40], [xl, lado, 22]]) {
      caixa(bx, y, w, t);
      caixa(bx + pe, y + t, 20, alt - t);
      caixa(bx + w - pe - 20, y + t, 20, alt - t);
      traco(ctx, [[bx + w / 2, y - 22], [bx + w / 2, y + alt + 14]], c.destaque, 2.5, [26, 8, 6, 8]);
      const yc = y + alt + 44;
      traco(ctx, [[bx, yc], [bx + w, yc]], c.apoio, 3);
      for (const q of [bx, bx + w]) { traco(ctx, [[q, yc - 18], [q, yc + 18]], c.apoio, 3); traco(ctx, [[q - 9, yc + 9], [q + 9, yc - 9]], c.apoio, 5); }
    }
    caixa(x + 60, y + t + 26, f - 120, 46);
    traco(ctx, [[x + f / 2 - 26, y + t + 49], [x + f / 2 + 26, y + t + 49]], c.destaque, 7);
  }

  // ---------- Geometria: um fio atravessa o carrossel e as formas ficam metade em cada slide ----------
  function forma(ctx, tipo, x, y, r, c) {
    const parte = (cor, traca) => { ctx.fillStyle = cor; ctx.beginPath(); traca(); ctx.fill(); };
    const poligono = (...p) => () => p.forEach(([a, b], i) => (i ? ctx.lineTo(x + a, y + b) : ctx.moveTo(x + a, y + b)));
    const g = r * 1.15, q = r * 0.88, m = Math.PI / 2;
    // Cada metade é pintada sozinha: uma por cima da outra deixaria um filete da cor de baixo.
    if (tipo === 0) { parte(c.destaque, () => ctx.arc(x, y, r, m, -m)); parte(c.apoio, () => ctx.arc(x, y, r, -m, m)); }
    if (tipo === 1) { parte(c.destaque, poligono([0, -g], [g, 0], [-g, 0])); parte(c.apoio, poligono([-g, 0], [g, 0], [0, g])); }
    if (tipo === 2) { parte(c.destaque, poligono([-q, -q], [q, -q], [-q, q])); parte(c.apoio, poligono([-q, q], [q, -q], [q, q])); }
    if (tipo === 3) { parte(c.apoio, () => ctx.arc(x, y, r, 0, 7)); parte(c.destaque, () => ctx.arc(x, y, r * 0.52, 0, 7)); }
  }
  function geometria(ctx, s) {
    const { W, H, cores: c } = s, M = 88, L = W - 2 * M, y = H * 0.245, r = 214;
    const larga = archivo('expanded', 800), texto = archivo('normal', 500, 750);
    const dest = { modo: 'cor', cor: c.destaque }, modo = { cor: c.texto, dest }, modos = { titulo: modo, corpo: modo };
    const capa = s.tipo === 'capa', fim = s.tipo === 'fim';
    traco(ctx, [[capa ? M : 0, y], [fim ? W - M - 100 : W, y]], c.texto, 12);
    if (!capa) forma(ctx, (s.i - 1) % 4, 0, y, r, c);
    if (!fim) forma(ctx, s.i % 4, W, y, r, c);
    ctx.fillStyle = c.texto;
    ctx.beginPath();
    if (capa) { ctx.arc(M + 14, y, 26, 0, 7); ctx.fill(); }
    else {
      const x = fim ? W - M - 120 : W / 2;
      ctx.arc(x, y, fim ? 120 : s.numero ? 84 : 30, 0, 7);
      ctx.fill();
      if (fim) { ctx.beginPath(); traco(ctx, [[x - 48, y + 2], [x - 12, y + 40], [x + 52, y - 36]], c.fundo, 18); }
      else if (s.numero) linha(ctx, String(s.numero), larga, 84, x, y + 30, { cor: c.fundo, lado: 'center', largura: 120 });
    }
    const topo = y + r * 1.15 + 62, pe = H - 84;
    linha(ctx, s.perfil, archivo('semi-expanded', 650), 34, M, capa ? 118 : pe, { cor: c.texto, largura: 560 });
    linha(ctx, `${s.i + 1}/${s.total}`, archivo('semi-expanded', 650), 34, W - M, pe, { cor: c.texto, lado: 'right' });
    const area = pe - 70 - topo;
    const r2 = C.compor([papel(bloco(ctx, s.titulo, larga, capa ? 132 : 96, capa ? 56 : 48, 1.06, true), 'titulo'), papel(bloco(ctx, s.corpo, texto, capa ? 52 : 60, 35, 1.34, capa), 'corpo')], L, area, 30);
    pintarTudo(ctx, r2, M, topo, L, 30, modos);
    return r2.cortou;
  }

  // ---------- Etiqueta: papel pendurado, furo, picote e código de barras ----------
  function etiqueta(ctx, s) {
    const { W, H, cores: c } = s, fim = s.tipo === 'fim', capa = s.tipo === 'capa';
    const papelCor = fim ? c.destaque : c.apoio, x = 92, w = W - 184, y = 172, h = H - y - 92, corte = 120, furo = [W / 2, y + 82];
    ctx.save();
    ctx.translate(W / 2, 0);
    ctx.rotate((s.i % 2 ? 1 : -1) * 0.012);
    ctx.translate(-W / 2, 0);
    ctx.beginPath();
    ctx.moveTo(x + corte, y);
    for (const [a, b] of [[x + w - corte, y], [x + w, y + corte], [x + w, y + h], [x, y + h], [x, y + corte]]) ctx.lineTo(a, b);
    ctx.closePath();
    ctx.moveTo(furo[0] + 30, furo[1]);
    ctx.arc(furo[0], furo[1], 30, 0, 7, true);
    ctx.fillStyle = papelCor;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(furo[0], furo[1], 43, 0, 7);
    ctx.strokeStyle = c.texto;
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.lineCap = 'round';
    traco(ctx, [[W / 2 - 74, -30], [furo[0] - 6, furo[1] + 14]], c.apoio, 9);
    traco(ctx, [[W / 2 + 74, -30], [furo[0] + 6, furo[1] + 14]], c.apoio, 9);
    ctx.lineCap = 'butt';

    const M = x + 74, L = w - 148, picote = y + h - 236, topo = y + 200;
    const titulo = archivo('condensed', 800), texto = archivo('normal', 480, 700);
    traco(ctx, [[x + 34, picote], [x + w - 34, picote]], c.texto, 4, [16, 14]);
    // As barras saem do próprio texto: cada slide tem as suas. É enfeite, não é código que um leitor leia.
    let semente = 7;
    for (const l of s.titulo + s.corpo) semente = (semente * 31 + l.codePointAt(0)) >>> 0;
    ctx.fillStyle = c.texto;
    for (let bx = M, n = 0; bx < M + 300; n++) {
      semente = (semente * 1103515245 + 12345) >>> 0;
      const lb = 4 + ((semente >>> 16) % 4) * 3;
      if (n % 2 === 0) ctx.fillRect(bx, picote + 58, Math.min(lb, M + 300 - bx), 118);
      bx += lb;
    }
    linha(ctx, s.perfil, titulo, 50, x + w - 74, picote + 110, { cor: c.texto, lado: 'right', largura: L - 350 });
    linha(ctx, `${s.i + 1} de ${s.total}`, archivo('condensed', 550), 42, x + w - 74, picote + 170, { cor: c.texto, lado: 'right' });

    const dest = { modo: 'marca', cor: fim ? c.apoio : c.destaque, letra: c.texto }, modo = { cor: c.texto, dest, centro: true };
    const area = picote - 50 - topo;
    const r = C.compor([papel(bloco(ctx, s.titulo, titulo, capa || fim ? 190 : 118, capa ? 70 : 58, 1.04, true), 'titulo'), papel(bloco(ctx, s.corpo, texto, 56, 35, 1.38, true), 'corpo')], L, area, 42);
    pintarTudo(ctx, r, M, topo + (area - r.total) / 2, L, 42, { titulo: modo, corpo: modo });
    ctx.restore();
    return r.cortou;
  }

  const ESTILOS = { cartaz, revista, planta, geometria, etiqueta };
  /** Desenha o slide i. escala 1 = tamanho final. op: { estilo, cores, formato, perfil, numerar, foto, forca, fotoSoNaCapa }. */
  function desenhar(canvas, slide, i, total, tipo, op, escala = 1) {
    const { l: W, a: H } = C.FORMATOS[op.formato];
    canvas.width = Math.round(W * escala);
    canvas.height = Math.round(H * escala);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = op.cores.fundo;
    ctx.fillRect(0, 0, W, H);
    if (op.foto && (!op.fotoSoNaCapa || tipo === 'capa')) {
      const k = Math.max(W / op.foto.width, H / op.foto.height), w = op.foto.width * k, h = op.foto.height * k;
      ctx.drawImage(op.foto, (W - w) / 2, (H - h) / 2, w, h);
      ctx.fillStyle = alfa(op.cores.fundo, op.forca);
      ctx.fillRect(0, 0, W, H);
    }
    return ESTILOS[op.estilo](ctx, { W, H, i, total, tipo, cores: op.cores, perfil: op.perfil, numero: op.numerar && tipo === 'miolo' ? i : 0, ...C.partes(slide) });
  }
  raiz.Desenho = { desenhar };
})(globalThis);
