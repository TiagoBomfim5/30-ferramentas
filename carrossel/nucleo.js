/* Carrossel pronto: regras puras. O desenho fica em desenho.js. */
(function (raiz) {
  'use strict';
  const LIMITE = 20; // máximo de imagens por publicação no Instagram
  const FORMATOS = { '3x4': { l: 1080, a: 1440 }, '4x5': { l: 1080, a: 1350 } };
  const TRACOS = /^[ \t]*-{3,}[ \t]*$/m;

  /** Com uma linha "---" no texto, só ela separa slides (linha em branco vira respiro). Sem ela, linha em branco separa. */
  function separar(texto) {
    const t = String(texto ?? '').replace(/\r\n?/g, '\n');
    return t.split(TRACOS.test(t) ? /^[ \t]*-{3,}[ \t]*$/m : /\n(?:[ \t]*\n)+/).map((s) => s.trim()).filter(Boolean);
  }
  function juntar(slides) {
    const s = slides.map((x) => x.trim()).filter(Boolean);
    if (!s.some((x) => /\n[ \t]*\n/.test(x))) return s.join('\n\n');
    return s.join('\n\n---\n\n') + (s.length === 1 ? '\n\n---' : '');
  }
  /** Primeira linha é o título, o resto é o texto. Parágrafo único e comprido é só texto; lista sem título também. */
  function partes(slide) {
    const linhas = String(slide).trim().split('\n');
    if ((linhas.length === 1 && linhas[0].length > 110) || /^[-•]\s/.test(linhas[0])) return { titulo: '', corpo: linhas.join('\n') };
    return { titulo: linhas[0].trim(), corpo: linhas.slice(1).join('\n').trim() };
  }
  const semMarca = (t) => String(t).replace(/(^|[^\p{L}\p{N}*])\*([^\s*](?:[^*\n]*[^\s*])?)\*(?![\p{L}\p{N}])/gu, '$1$2');

  /** Texto em parágrafos de palavras; cada palavra é uma lista de pedaços { t, d } (d = destaque). */
  function marcar(texto) {
    return String(texto).split('\n').map((linha) => {
      const item = /^\s*[-•]\s+/.test(linha);
      const limpa = linha.replace(/^\s*[-•]\s+/, '').trim();
      const palavras = [[]];
      const por = (trecho, d) => trecho.split(/\s+/).forEach((t, i) => {
        if (i) palavras.push([]);
        if (t) palavras[palavras.length - 1].push({ t, d });
      });
      let fim = 0;
      for (const m of limpa.matchAll(/(^|[^\p{L}\p{N}*])\*([^\s*](?:[^*\n]*[^\s*])?)\*(?![\p{L}\p{N}])/gu)) {
        por(limpa.slice(fim, m.index) + m[1], false);
        por(m[2], true);
        fim = m.index + m[0].length;
      }
      por(limpa.slice(fim), false);
      return { item, palavras: palavras.filter((p) => p.length) };
    });
  }

  /** Quebra em linhas. medir(texto, destaque) devolve a largura no corpo 100. */
  function quebrar(paragrafos, medir, largura, tam, forcar) {
    const k = tam / 100, espaco = medir(' ', false) * k, linhas = [];
    let coube = true;
    for (const p of paragrafos) {
      if (!p.palavras.length) { linhas.push({ palavras: [], larg: 0, recuo: 0, vazia: true }); continue; }
      const recuo = p.item ? tam * 0.9 : 0, util = largura - recuo;
      let atual = { palavras: [], larg: 0, recuo, item: p.item };
      const fechar = () => { linhas.push(atual); atual = { palavras: [], larg: 0, recuo, item: false }; };
      const larguraDe = (w) => w.reduce((s, f) => s + medir(f.t, f.d) * k, 0);
      const colocar = (w) => {
        const larg = larguraDe(w), x = atual.palavras.length ? atual.larg + espaco : 0;
        if (x && x + larg > util) { fechar(); return colocar(w); }
        atual.palavras.push({ x, larg, frags: w });
        atual.larg = x + larg;
      };
      for (const w of p.palavras) {
        if (larguraDe(w) <= util) { colocar(w); continue; }
        coube = false;
        if (!forcar) return { linhas, coube };
        // Palavra maior que a linha (um link, por exemplo): parte por letra.
        let pedaco = [], soma = 0;
        for (const f of w) for (const c of f.t) {
          const lc = medir(c, f.d) * k;
          if (soma + lc > util && pedaco.length) { colocar(pedaco); fechar(); pedaco = []; soma = 0; }
          const u = pedaco[pedaco.length - 1];
          if (u && u.d === f.d) u.t += c; else pedaco.push({ t: c, d: f.d });
          soma += lc;
        }
        if (pedaco.length) colocar(pedaco);
      }
      fechar();
    }
    return { linhas, coube };
  }
  const alturaDe = (linhas, passo) => linhas.reduce((s, l) => s + (l.vazia ? passo * 0.5 : passo), 0);

  /** Estreita o título até o limite em que ele ainda tem o mesmo número de linhas: evita palavra sozinha no fim. */
  function equilibrar(par, medir, largura, tam) {
    const base = quebrar(par, medir, largura, tam).linhas;
    let ruim = largura * 0.5, bom = largura, melhor = base;
    for (let i = 0; i < 9; i++) {
      const meio = (ruim + bom) / 2, r = quebrar(par, medir, meio, tam);
      if (r.coube && r.linhas.length === base.length) { bom = meio; melhor = r.linhas; } else ruim = meio;
    }
    return melhor;
  }

  /**
   * Põe os blocos (título, texto) na área, no maior tamanho que couber, reduzindo os dois juntos e depois deixando cada um crescer no que sobrar.
   * bloco: { texto, medir, max, min, entrelinha, equilibrio }. Se nem no mínimo couber, corta com reticências e avisa em cortou.
   */
  function compor(blocos, largura, altura, vao) {
    const b = blocos.filter((x) => x.texto).map((x) => ({ ...x, par: marcar(x.texto) }));
    const montar = (ks, forcar) => {
      let total = 0, coube = true;
      const saida = b.map((x, i) => {
        const tam = Math.round(x.min + (x.max - x.min) * ks[i]), passo = tam * x.entrelinha;
        const r = quebrar(x.par, x.medir, largura, tam, forcar);
        coube = coube && r.coube;
        if (i) total += vao;
        total += alturaDe(r.linhas, passo);
        return { ...x, tam, passo, linhas: r.linhas };
      });
      return { blocos: saida, total, coube: coube && total <= altura };
    };
    let r, ks;
    for (let i = 50; i >= 0; i--) if ((r = montar((ks = b.map(() => i / 50)))).coube) break;
    // Palavra comprida no título não pode encolher o texto: cada bloco cresce sozinho enquanto couber.
    if (r.coube) for (let i = b.length - 1; i >= 0; i--) for (let k = ks[i] + 0.02; k <= 1.001; k += 0.02) {
      const tentativa = montar(ks.map((v, j) => (j === i ? Math.min(1, k) : v)));
      if (!tentativa.coube) break;
      r = tentativa;
      ks[i] = Math.min(1, k);
    }
    let cortou = false;
    if (!r.coube) {
      r = montar(b.map(() => 0), true);
      let livre = altura;
      r.blocos = r.blocos.filter((x, i) => {
        if (i) livre -= vao;
        const cabem = [];
        for (const l of x.linhas) {
          const h = l.vazia ? x.passo * 0.5 : x.passo;
          if (h > livre + 0.01) break;
          livre -= h;
          cabem.push(l);
        }
        if (cabem.length < x.linhas.length) {
          cortou = true;
          livre = 0;
          while (cabem.length && cabem[cabem.length - 1].vazia) cabem.pop();
          const u = cabem[cabem.length - 1];
          if (u) reticencias(u, x, largura);
        }
        x.linhas = cabem;
        return cabem.length;
      });
    }
    for (const x of r.blocos) {
      if (x.equilibrio && r.coube) x.linhas = equilibrar(x.par, x.medir, largura, x.tam);
      x.altura = alturaDe(x.linhas, x.passo);
    }
    r.total = r.blocos.reduce((s, x) => s + x.altura, 0) + Math.max(0, r.blocos.length - 1) * vao;
    return { blocos: r.blocos, total: r.total, cortou };
  }
  function reticencias(linha, bloco, largura) {
    const k = bloco.tam / 100, ponto = bloco.medir('…', false) * k;
    while (linha.palavras.length > 1 && linha.larg + ponto > largura - linha.recuo) {
      linha.palavras.pop();
      const u = linha.palavras[linha.palavras.length - 1];
      linha.larg = u.x + u.larg;
    }
    const u = linha.palavras[linha.palavras.length - 1];
    // Sobrou uma palavra que já ocupa a linha (um link): perde letras para as reticências caberem.
    if (linha.larg + ponto > largura - linha.recuo) {
      const frags = u.frags.map((f) => ({ ...f }));
      while (linha.larg + ponto > largura - linha.recuo && (frags.length > 1 || frags[0].t.length > 1)) {
        const f = frags[frags.length - 1], c = bloco.medir(f.t.slice(-1), f.d) * k;
        f.t = f.t.slice(0, -1);
        if (!f.t) frags.pop();
        u.larg -= c;
        linha.larg -= c;
      }
      u.frags = frags;
    }
    u.frags = [...u.frags, { t: '…', d: false }];
    u.larg += ponto;
    linha.larg += ponto;
  }

  /** Parte o slide cheio em dois, no fim de frase mais perto do meio. Devolve null se não houver onde partir. */
  function dividir(slide) {
    const { titulo, corpo } = partes(slide);
    // Ponto só fecha frase se depois vier espaço: "R$ 1.200" e "loja.com.br" ficam inteiros.
    const frases = corpo.match(/[^\n]*?[.!?…]+[)"”*]*(?=\s|$)[ \t]*\n*|[^\n]+\n*|\n+/g);
    if (!frases || frases.length < 2) return null;
    const total = corpo.length;
    let soma = 0, melhor = 1, dist = Infinity;
    for (let i = 1; i < frases.length; i++) {
      soma += frases[i - 1].length;
      if (Math.abs(soma - total / 2) < dist) { dist = Math.abs(soma - total / 2); melhor = i; }
    }
    const a = frases.slice(0, melhor).join('').trim(), b = frases.slice(melhor).join('').trim();
    if (!a || !b) return null;
    return titulo ? [titulo + '\n' + a, titulo + '\n' + b] : [a, b];
  }

  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const luz = (cor) => {
    const [r, g, b] = cor.map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const razao = (a, b) => { const x = luz(a), y = luz(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const contraste = (a, b) => razao(rgb(a), rgb(b));
  /** Das cores dadas, a que se lê melhor sobre o fundo. */
  const maisLegivel = (fundo, cores) => cores.reduce((m, c) => (contraste(c, fundo) > contraste(m, fundo) ? c : m));
  /** Pior contraste do texto sobre a foto coberta pela cor de fundo. pontos: amostra de [r,g,b] da foto. Ignora os 5% piores. */
  function contrasteNaFoto(texto, fundo, forca, pontos) {
    const f = rgb(fundo), t = rgb(texto);
    const r = pontos.map((p) => razao(t, p.map((v, i) => v * (1 - forca) + f[i] * forca))).sort((a, b) => a - b);
    return r[Math.floor(r.length * 0.05)];
  }

  // Cores: fundo, texto, destaque e apoio (papel da etiqueta, formas da Geometria, linhas da Revista e da Planta).
  const p = (fundo, texto, destaque, apoio) => ({ fundo, texto, destaque, apoio });
  const ESTILOS = {
    cartaz: { nome: 'Cartaz', apoio: null, paletas: [p('#cf2a1b', '#fff6e6', '#17130f', '#17130f'), p('#ffc21a', '#17130f', '#0a5c63', '#17130f'), p('#1b3a8f', '#ffffff', '#ffd9c9', '#ffffff')] },
    revista: { nome: 'Revista', apoio: 'Fios', paletas: [p('#f2dfdd', '#3a0f1d', '#a81f38', '#c99aa0'), p('#dfe8e1', '#17332b', '#8a3b12', '#92aa9c'), p('#23202b', '#f3ecf4', '#f0a58f', '#6d6480')] },
    planta: { nome: 'Planta', apoio: 'Quadriculado', paletas: [p('#0f3d66', '#f2f7fb', '#ffcf5c', '#7fb0d6'), p('#f4f7f8', '#14303f', '#b3261e', '#7ba3b8'), p('#24452f', '#f1f8f0', '#ffd36b', '#84b492')] },
    geometria: { nome: 'Geometria', apoio: 'Formas', paletas: [p('#cde2f1', '#10233f', '#b5260f', '#f6b93b'), p('#f7d6df', '#2b1240', '#8c1d6b', '#f2683c'), p('#123c3a', '#f0fbf4', '#ffcb5e', '#e8674a')] },
    etiqueta: { nome: 'Etiqueta', apoio: 'Papel', paletas: [p('#1f5a45', '#1c1c1a', '#ffd23f', '#fffdf6'), p('#e58a5b', '#2a1a14', '#bfe3dc', '#fffaf4'), p('#2f3a66', '#1a1d2e', '#ffc4b0', '#f6f7ff')] },
  };
  /** Pares que precisam ser lidos em cada estilo: [quem lê, sobre o quê, nome]. */
  function pares(estilo, c) {
    const auto = maisLegivel(c.destaque, [c.fundo, c.texto]);
    if (estilo === 'cartaz') return [[c.texto, c.fundo, 'texto e fundo'], [auto, c.destaque, 'letra e faixa de destaque']];
    if (estilo === 'etiqueta') return [[c.texto, c.apoio, 'texto e papel'], [c.texto, c.destaque, 'texto e destaque']];
    return [[c.texto, c.fundo, 'texto e fundo'], [c.destaque, c.fundo, 'destaque e fundo']];
  }
  function avisosDeCor(estilo, cores) {
    return pares(estilo, cores).map(([a, b, nome]) => ({ nome, valor: contraste(a, b) })).filter((x) => x.valor < 4.5);
  }

  const X = { LIMITE, FORMATOS, ESTILOS, separar, juntar, partes, semMarca, marcar, quebrar, compor, dividir, contraste, contrasteNaFoto, maisLegivel, pares, avisosDeCor };
  if (typeof module !== 'undefined' && module.exports) module.exports = X;
  else raiz.Carrossel = X;
})(typeof globalThis !== 'undefined' ? globalThis : this);
