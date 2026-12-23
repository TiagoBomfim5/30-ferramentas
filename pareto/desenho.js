/* Desenho em peças simples. A mesma lista de peças vira SVG na tela, arquivo SVG e PNG.
   O PNG sai do canvas porque imagem SVG não enxerga a letra Archivo carregada pela página. */
(function (raiz) {
  'use strict';
  const LETRA = 'Archivo, "Segoe UI", Arial, sans-serif';
  // Cores do arquivo baixado: sempre claras, mesmo com a tela no escuro.
  const CLARO = { bloco: '#ffffff', campo: '#f5f7f8', texto: '#16202a', fraco: '#55626e', linha: '#c9d0d6', faixa: '#ffc21a', 'sobre-faixa': '#16202a', acao: '#0a5c63', 'sobre-acao': '#ffffff', realce: '#dcedee', erro: '#a5211b', 'erro-fundo': '#fbe5e3', apagado: '#94a2ad' };

  const limpar = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f\ufffe\uffff]/g, ' ').replace(/\s+/g, ' ').trim();
  /** Largura aproximada, para o Node. No navegador use medirNaTela. */
  const medirPorAlto = (s, tam) => [...s].length * tam * 0.56;

  /** Quebra o texto em linhas que cabem na largura. Palavra maior que a linha é partida com hífen. */
  function quebrar(s, largura, mede, maximo = Infinity) {
    const linhas = [];
    let atual = '';
    for (const palavra of limpar(s).split(' ')) {
      const junto = atual ? atual + ' ' + palavra : palavra;
      if (mede(junto) <= largura) { atual = junto; continue; }
      if (atual) linhas.push(atual);
      let letras = [...palavra];
      while (letras.length > 1 && mede(letras.join('')) > largura) {
        let n = 1;
        while (n < letras.length - 1 && mede(letras.slice(0, n + 1).join('') + '-') <= largura) n++;
        linhas.push(letras.slice(0, n).join('') + '-');
        letras = letras.slice(n);
      }
      atual = letras.join('');
    }
    if (atual) linhas.push(atual);
    if (linhas.length > maximo) {
      linhas.length = maximo;
      let fim = linhas[maximo - 1].replace(/-$/, '');
      while (fim && mede(fim + '…') > largura) fim = fim.slice(0, -1).trimEnd();
      linhas[maximo - 1] = fim + '…';
    }
    return linhas;
  }
  /** Várias linhas de texto; y é a base da primeira linha. */
  const textos = (linhas, x, y, passo, resto) => linhas.map((s, i) => ({ t: 'texto', s, x, y: y + i * passo, ...resto }));

  const Desenho = { LETRA, CLARO, limpar, medirPorAlto, quebrar, textos };

  if (typeof document !== 'undefined') {
    const NS = 'http://www.w3.org/2000/svg';
    let pincel;
    Desenho.medirNaTela = (s, tam, peso = 400) => {
      pincel ??= document.createElement('canvas').getContext('2d');
      pincel.font = `${peso} ${tam}px ${LETRA}`;
      return pincel.measureText(s).width;
    };
    /** paleta ausente: cores vivas da página (variáveis do CSS). */
    Desenho.svg = (d, paleta) => {
      const cor = (c) => (!c ? 'none' : paleta ? paleta[c] : `var(--${c})`);
      const no = (tag, at, ...filhos) => {
        const e = document.createElementNS(NS, tag);
        for (const [k, v] of Object.entries(at)) if (v != null) e.setAttribute(k, v);
        e.append(...filhos);
        return e;
      };
      const s = no('svg', { viewBox: `0 0 ${d.l} ${d.a}`, width: d.l, height: d.a, role: 'img', 'aria-label': d.descricao, 'font-family': LETRA });
      if (paleta) s.append(no('rect', { width: d.l, height: d.a, fill: paleta.bloco }));
      for (const p of d.pecas) {
        const risco = { stroke: cor(p.borda), 'stroke-width': p.borda ? p.grossura || 1 : null };
        let e;
        if (p.t === 'caixa') e = no('rect', { x: p.x, y: p.y, width: p.l, height: p.a, rx: p.raio || 0, fill: cor(p.cor), ...risco });
        else if (p.t === 'ponto') e = no('circle', { cx: p.x, cy: p.y, r: p.r, fill: cor(p.cor), ...risco });
        else if (p.t === 'forma') e = no('polygon', { points: p.pontos.join(' '), fill: cor(p.cor), ...risco });
        else if (p.t === 'traco') e = no('polyline', { points: p.pontos.join(' '), fill: 'none', stroke: cor(p.cor), 'stroke-width': p.grossura || 1, 'stroke-linejoin': 'round', 'stroke-dasharray': p.tracejado ? '6 5' : null });
        else e = no('text', { x: p.x, y: p.y, 'font-size': p.tam, 'font-weight': p.peso || 400, fill: cor(p.cor), 'text-anchor': p.ancora || 'start' }, p.s);
        if (p.dica) e.append(no('title', {}, p.dica));
        s.append(e);
      }
      return s;
    };
    Desenho.arquivoSvg = (d) => '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(Desenho.svg(d, CLARO));
    Desenho.png = (d, escala = 2) => {
      const tela = document.createElement('canvas');
      tela.width = Math.round(d.l * escala);
      tela.height = Math.round(d.a * escala);
      const c = tela.getContext('2d');
      c.scale(escala, escala);
      c.fillStyle = CLARO.bloco;
      c.fillRect(0, 0, d.l, d.a);
      c.lineJoin = 'round';
      for (const p of d.pecas) {
        c.beginPath();
        c.setLineDash(p.tracejado ? [6, 5] : []);
        if (p.t === 'texto') {
          c.font = `${p.peso || 400} ${p.tam}px ${LETRA}`;
          c.textAlign = { middle: 'center', end: 'right' }[p.ancora] || 'left';
          c.fillStyle = CLARO[p.cor];
          c.fillText(p.s, p.x, p.y);
          continue;
        }
        if (p.t === 'caixa') c.roundRect(p.x, p.y, p.l, p.a, p.raio || 0);
        else if (p.t === 'ponto') c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        else p.pontos.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
        if (p.t === 'forma') c.closePath();
        if (p.t !== 'traco' && p.cor) { c.fillStyle = CLARO[p.cor]; c.fill(); }
        const risco = p.t === 'traco' ? p.cor : p.borda;
        if (risco) { c.strokeStyle = CLARO[risco]; c.lineWidth = p.grossura || 1; c.stroke(); }
      }
      return new Promise((pronto, falhou) => tela.toBlob((b) => (b ? pronto(b) : falhou(new Error('imagem grande demais'))), 'image/png'));
    };
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = Desenho;
  else raiz.Desenho = Desenho;
})(typeof globalThis !== 'undefined' ? globalThis : this);
