/* Compara duas versões de um texto: primeiro por linha, depois por palavra dentro da linha que mudou. Puro, sem tela. */
(function () {
  'use strict';
  const Base = typeof require === 'function' ? require('./base/base.js') : globalThis.Base;

  /** Myers em espaço linear. a e b são listas de números. Devolve os trechos iguais [iniA, iniB, tamanho], em ordem. */
  function iguais(a, b) {
    // Item que só existe de um lado nunca casa: tirar antes deixa rápido o caso "tudo diferente".
    const emA = new Set(a), emB = new Set(b), ia = [], ib = [];
    a.forEach((x, i) => { if (emB.has(x)) ia.push(i); });
    b.forEach((x, i) => { if (emA.has(x)) ib.push(i); });
    const A = Int32Array.from(ia, (i) => a[i]), B = Int32Array.from(ib, (i) => b[i]);
    const total = A.length + B.length, meio = total + 1;
    const vf = new Int32Array(2 * total + 3), vb = new Int32Array(2 * total + 3);
    // Com texto muito grande e muito diferente aceita um corte bom em vez do perfeito, para não travar.
    const limite = Math.max(300, Math.min(5000, Math.floor(6e7 / (total + 1))));
    const pares = [], pilha = [[0, A.length, 0, B.length]];

    const cortar = (a0, a1, b0, b1) => {
      const n = a1 - a0, m = b1 - b0, delta = n - m, impar = delta & 1;
      vf[meio + 1] = 0; vb[meio + 1] = 0;
      let melhor = -1, mx = 0, my = 0;
      for (let d = 0; d <= (n + m + 1) >> 1; d++) {
        for (let k = -d; k <= d; k += 2) {
          let x = k === -d || (k !== d && vf[meio + k - 1] < vf[meio + k + 1]) ? vf[meio + k + 1] : vf[meio + k - 1] + 1;
          let y = x - k;
          const x0 = x, y0 = y;
          while (x < n && y < m && A[a0 + x] === B[b0 + y]) { x++; y++; }
          vf[meio + k] = x;
          if (x <= n && y <= m && y >= 0 && x + y > melhor) { melhor = x + y; mx = x; my = y; }
          const c = delta - k;
          if (impar && c >= -(d - 1) && c <= d - 1 && x + vb[meio + c] >= n) return [x0, y0, x, y];
        }
        for (let k = -d; k <= d; k += 2) {
          let x = k === -d || (k !== d && vb[meio + k - 1] < vb[meio + k + 1]) ? vb[meio + k + 1] : vb[meio + k - 1] + 1;
          let y = x - k;
          const x0 = x, y0 = y;
          while (x < n && y < m && A[a1 - 1 - x] === B[b1 - 1 - y]) { x++; y++; }
          vb[meio + k] = x;
          const c = delta - k;
          if (!impar && c >= -d && c <= d && x + vf[meio + c] >= n) return [n - x, m - y, n - x0, m - y0];
        }
        if (d > limite) return [mx, my, mx, my];
      }
      return [n, 0, n, 0];
    };

    while (pilha.length) {
      let [a0, a1, b0, b1] = pilha.pop();
      while (a0 < a1 && b0 < b1 && A[a0] === B[b0]) pares.push([a0++, b0++]);
      while (a0 < a1 && b0 < b1 && A[a1 - 1] === B[b1 - 1]) pares.push([--a1, --b1]);
      if (a0 >= a1 || b0 >= b1) continue;
      if (a1 - a0 === 1 || b1 - b0 === 1) {
        const um = a1 - a0 === 1, j = um ? B.subarray(b0, b1).indexOf(A[a0]) : A.subarray(a0, a1).indexOf(B[b0]);
        if (j >= 0) pares.push(um ? [a0, b0 + j] : [a0 + j, b0]);
        continue;
      }
      const [x0, y0, x1, y1] = cortar(a0, a1, b0, b1);
      for (let i = 0; i < x1 - x0; i++) pares.push([a0 + x0 + i, b0 + y0 + i]);
      pilha.push([a0, a0 + x0, b0, b0 + y0], [a0 + x1, a1, b0 + y1, b1]);
    }
    pares.sort((p, q) => p[0] - q[0]);
    const saida = [];
    for (const [i, j] of pares) {
      const u = saida[saida.length - 1], x = ia[i], y = ib[j];
      if (u && u[0] + u[2] === x && u[1] + u[2] === y) u[2]++; else saida.push([x, y, 1]);
    }
    return saida;
  }

  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const NUM_EXTENSO = 'dois|duas|tr[eê]s|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|quatorze|catorze|quinze|dezesseis|dezessete|dezoito|dezenove|vinte|trinta|quarenta|cinquenta|sessenta|setenta|oitenta|noventa|cem|cento|duzentos|duzentas|trezentos|trezentas|quatrocentos|quatrocentas|quinhentos|quinhentas|seiscentos|seiscentas|setecentos|setecentas|oitocentos|oitocentas|novecentos|novecentas|mil|milh[aã]o|milh[oõ]es';
  // Uma peça por vez, na ordem: dinheiro, data, data com mês por extenso, porcentagem, hora, número, número por extenso, palavra, sinal.
  const PECA = new RegExp([
    '(?<dinheiro>(?:(?<=^|[\\s(])-\\s?)?(?:R\\$|US\\$|U\\$|\\u20ac)\\s?-?\\d+(?:[.,]\\d+)*)',
    '(?<data>(?<!\\d)(?:\\d{1,2}([\\/.-])\\d{1,2}\\3\\d{4}|\\d{1,2}\\/\\d{1,2}\\/\\d{2}|\\d{4}-\\d{2}-\\d{2})(?!\\d))',
    `(?<dataextenso>(?<!\\d)\\d{1,2}[\\u00ba\\u00b0]?\\s+de\\s+(?:${MESES.join('|').replace('março', 'mar[cç]o')})(?:\\s+de\\s+\\d{4})?(?!\\p{L}))`,
    '(?<porcento>-?\\d+(?:[.,]\\d+)*\\s?%)',
    '(?<hora>(?<!\\d)\\d{1,2}(?::\\d{2}(?::\\d{2})?|h(?:\\d{2})?(?![\\p{L}\\d])))',
    '(?<numero>(?:(?<=^|[\\s(])-)?\\d+(?:[.,\\/-]\\d+)*)',
    `(?<extenso>(?<![\\p{L}\\d])(?:${NUM_EXTENSO})(?:\\s+e\\s+(?:${NUM_EXTENSO}|um|uma)|\\s+(?:${NUM_EXTENSO}))*(?![\\p{L}\\d]))`,
    "(?<palavra>[\\p{L}\\p{M}\\d_]+(?:['\\u2019-][\\p{L}\\p{M}\\d_]+)*)",
    '(?<sinal>[^\\s])',
  ].join('|'), 'giu');
  const SENTIDO = new Set(['não', 'nao', 'nunca', 'jamais', 'exceto', 'salvo', 'sem', 'vedado', 'vedada', 'proibido', 'proibida', 'isento', 'isenta']);

  function valorNumero(t) {
    // 1/2 não é 12 e 01/02 não é 102.
    if (t.includes('/')) return NaN;
    const s = t.replace(/[^\d.,-]/g, '');
    return Base.numero(s);
  }
  const dia = (a, m, d) => {
    const x = new Date(Date.UTC(a, m - 1, d));
    return a >= 1900 && x.getUTCMonth() === m - 1 && x.getUTCDate() === d ? x.getTime() / 864e5 : NaN;
  };
  function valorData(t) {
    let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
    if (m) return dia(+m[1], +m[2], +m[3]);
    m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/.exec(t);
    if (m) return dia(+m[3], +m[2], +m[1]);
    m = /^(\d{1,2})\D{1,2}de\s+(\p{L}+)\s+de\s+(\d{4})$/iu.exec(t);
    if (m) return dia(+m[3], MESES.indexOf(m[2].toLowerCase().replace('marco', 'março')) + 1, +m[1]);
    return NaN;
  }

  // "3." ou "2.1)" no começo da linha é número de item. "1.200,00" ou "30" sozinho na linha, como sai de tabela do Word, é valor.
  const rotuloDeItem = (ini, fim, texto) => ini < 24 && /^\d{1,3}(?:\.\d{1,2})*$/.test(texto.slice(ini, fim)) && (fim < texto.trimEnd().length || !!texto.slice(0, ini).trim()) && !texto.slice(0, ini).replace(/cl[aá]usula|item|par[aá]grafo|art(?:igo|\.)|\u00a7/i, '').trim() && /^\s*(?:[.)\u00ba\u00aa:-]|$)/.test(texto.slice(fim, fim + 9));

  function pecas(texto, caixa) {
    const saida = [];
    for (const m of texto.matchAll(PECA)) {
      const g = m.groups;
      let tipo = Object.keys(g).find((k) => g[k] !== undefined);
      if (tipo === 'dataextenso') tipo = 'data';
      if (tipo === 'palavra' && SENTIDO.has(m[0].toLowerCase())) tipo = 'sentido';
      if (tipo === 'numero' && rotuloDeItem(m.index, m.index + m[0].length, texto)) tipo = 'item';
      const t = m[0].replace(/\s+/g, ' ');
      saida.push({ ini: m.index, fim: m.index + m[0].length, t, tipo, chave: caixa ? t.toLowerCase() : t });
    }
    return saida;
  }

  const NUMERICO = new Set(['dinheiro', 'data', 'porcento', 'hora', 'numero', 'extenso', 'sentido']);

  const numerar = () => { const m = new Map(); return (k) => { let n = m.get(k); if (n === undefined) m.set(k, (n = m.size)); return n; }; };

  /** Diferença por palavra. partes: {op:'igual', a, b} | {op:'mudou', a, b}, com o espaço original dentro do texto. */
  function porPalavra(ta, tb, caixa) {
    const pa = pecas(ta, caixa), pb = pecas(tb, caixa), id = numerar();
    const comuns = iguais(pa.map((p) => id(p.chave)), pb.map((p) => id(p.chave)));
    // Palavrinha ou vírgula igual, perdida entre duas mudanças compridas, só atrapalha a leitura: entra na mudança.
    const vao = (k) => {
      const [x, y, n] = comuns[k - 1] || [0, 0, 0], [p, q] = comuns[k] || [pa.length, pb.length];
      return Math.max(p - x - n, q - y - n);
    };
    const fortes = comuns.filter(([x, , n], k) => n > 1 || NUMERICO.has(pa[x].tipo) || (pa[x].tipo === 'palavra' && pa[x].t.length > 3) || vao(k) < 2 || vao(k + 1) < 2);
    const partes = [];
    let i = 0, j = 0, ca = 0, cb = 0;
    const ate = (p, k, texto) => (k < p.length ? p[k].ini : texto.length);
    const por = (op, x, y) => {
      const fa = ate(pa, x, ta), fb = ate(pb, y, tb);
      if (fa > ca || fb > cb) partes.push({ op, a: ta.slice(ca, fa), b: tb.slice(cb, fb), pa: pa.slice(i, x), pb: pb.slice(j, y) });
      ca = fa; cb = fb; i = x; j = y;
    };
    for (const [x, y, n] of fortes) {
      if (x > i || y > j) por('mudou', x, y);
      por('igual', x + n, y + n);
    }
    if (i < pa.length || j < pb.length) por('mudou', pa.length, pb.length);
    return partes;
  }

  /** Semelhança de 0 a 1 entre duas listas ordenadas de palavras. */
  function semelhanca(x, y) {
    if (!x.length || !y.length) return 0;
    let i = 0, j = 0, c = 0;
    while (i < x.length && j < y.length) { if (x[i] === y[j]) { c++; i++; j++; } else if (x[i] < y[j]) i++; else j++; }
    return (2 * c) / (x.length + y.length);
  }

  /** Num bloco mudado, descobre qual linha antiga virou qual linha nova. Devolve pares em ordem. */
  function casar(sacoA, sacoB, a0, a1, b0, b1) {
    const n = a1 - a0, m = b1 - b0, pares = [];
    if (n * m > 60000) {
      let j = b0;
      for (let i = a0; i < a1 && j < b1; i++) {
        let melhor = 0.5, qual = -1;
        for (let k = j; k < Math.min(b1, j + 12); k++) { const s = semelhanca(sacoA(i), sacoB(k)); if (s > melhor) { melhor = s; qual = k; } }
        if (qual >= 0) { pares.push([i, qual]); j = qual + 1; }
      }
      return pares;
    }
    const L = m + 1, soma = new Float64Array((n + 1) * L), nota = new Float64Array(n * m);
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
      const s = semelhanca(sacoA(a0 + i), sacoB(b0 + j));
      nota[i * m + j] = s;
      const pula = Math.max(soma[(i + 1) * L + j], soma[i * L + j + 1]);
      soma[i * L + j] = s >= 0.4 ? Math.max(pula, s + soma[(i + 1) * L + j + 1]) : pula;
    }
    for (let i = 0, j = 0; i < n && j < m;) {
      const s = nota[i * m + j], aqui = soma[i * L + j];
      if (s >= 0.4 && aqui === s + soma[(i + 1) * L + j + 1]) pares.push([a0 + i++, b0 + j++]);
      else if (aqui === soma[(i + 1) * L + j]) i++; else j++;
    }
    return pares;
  }

  /** Texto copiado de PDF quebra a frase no meio: junta a linha com a próxima quando ela não terminou. */
  function juntarLinhas(texto) {
    const saida = [];
    for (const l of texto.split('\n')) {
      const u = saida[saida.length - 1];
      const nova = !l.trim() || !u || !u.trim() || /[.:;!?]\s*$/.test(u) || /^\s*(?:[-*\u2022]|\d+[.)]|[a-z]\)|cl[aá]usula|par[aá]grafo|\u00a7)/i.test(l);
      if (nova) saida.push(l); else saida[saida.length - 1] = u.trimEnd() + ' ' + l.trim();
    }
    return saida.join('\n');
  }

  const limpar = (t) => t.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n').replace(/[\u200b\u200e\u200f\u2060\ufeff\u00ad]/g, '').normalize('NFC');
  const emLinhas = (t) => { const l = t.split('\n'); while (l.length && !l[l.length - 1].trim()) l.pop(); return l; };

  /** opcoes: caixa (ignora maiúscula e minúscula), juntar (ignora quebra de linha). */
  function comparar(antes, depois, opcoes = {}) {
    let ta = limpar(antes), tb = limpar(depois);
    if (opcoes.juntar) { ta = juntarLinhas(ta); tb = juntarLinhas(tb); }
    const A = emLinhas(ta), B = emLinhas(tb), id = numerar();
    const chave = (l) => { const s = l.replace(/\s+/g, ' ').trim(); return opcoes.caixa ? s.toLowerCase() : s; };
    const ka = A.map((l) => id(chave(l))), kb = B.map((l) => id(chave(l)));

    const idPal = numerar(), guarda = [new Map(), new Map()];
    const saco = (lado, linhas) => (i) => {
      let s = guarda[lado].get(i);
      if (!s) guarda[lado].set(i, (s = Int32Array.from((linhas[i].toLowerCase().match(/[\p{L}\p{M}]+|\d+/gu) || []), idPal).sort()));
      return s;
    };
    const sacoA = saco(0, A), sacoB = saco(1, B);
    const linhas = [];
    const igual = (i, j) => linhas.push({ tipo: 'igual', a: i + 1, b: j + 1, ta: A[i], tb: B[j] });
    const saiu = (i) => linhas.push({ tipo: 'saiu', a: i + 1, ta: A[i], k: ka[i] });
    const entrou = (j) => linhas.push({ tipo: 'entrou', b: j + 1, tb: B[j], k: kb[j] });
    const mudou = (i, j) => linhas.push({ tipo: 'mudou', a: i + 1, b: j + 1, ta: A[i], tb: B[j], partes: porPalavra(A[i], B[j], opcoes.caixa) });
    const resto = (a0, a1, b0, b1) => { for (let i = a0; i < a1; i++) saiu(i); for (let j = b0; j < b1; j++) entrou(j); };

    const comuns = iguais(ka, kb);
    let i = 0, j = 0;
    for (const [x, y, n] of [...comuns, [A.length, B.length, 0]]) {
      if (x > i && y > j) {
        // Linha em que só o número mudou casa primeiro: é rápido e é o caso que mais importa.
        const idM = numerar(), molde = (l) => idM(l.toLowerCase().replace(/\d+(?:[.,]\d+)*/g, '#').replace(/\s+/g, ' ').trim());
        const util = (l) => /\p{L}{2}/u.test(l);
        let vazio = -1;
        const ma = A.slice(i, x).map((l) => (util(l) ? molde(l) : vazio--)), mb = B.slice(j, y).map((l) => (util(l) ? molde(l) : vazio--));
        let ci = i, cj = j;
        const vao = (a1, b1) => {
          if (a1 > ci && b1 > cj) for (const [p, q] of casar(sacoA, sacoB, ci, a1, cj, b1)) { resto(ci, p, cj, q); mudou(p, q); ci = p + 1; cj = q + 1; }
          resto(ci, a1, cj, b1);
        };
        for (const [p, q, t] of [...iguais(ma, mb), [x - i, y - j, 0]]) {
          vao(i + p, j + q);
          for (let z = 0; z < t; z++) mudou(i + p + z, j + q + z);
          ci = i + p + t; cj = j + q + t;
        }
      } else resto(i, x, j, y);
      for (let z = 0; z < n; z++) igual(x + z, y + z);
      i = x + n; j = y + n;
    }

    // Linha que saiu de um lugar e entrou igual em outro: mudou de lugar.
    const sobrou = new Map();
    for (const l of linhas) if (l.tipo === 'saiu' && sacoA(l.a - 1).length >= 4) (sobrou.get(l.k) || sobrou.set(l.k, []).get(l.k)).push(l);
    for (const l of linhas) if (l.tipo === 'entrou') { const par = sobrou.get(l.k)?.shift(); if (par) { par.moveu = l.b; l.moveu = par.a; } }

    // Linha em branco a mais ou a menos não é mudança para quem lê.
    const conta = { igual: 0, mudou: 0, saiu: 0, entrou: 0, moveu: 0 };
    let grupo = -1, dentro = false;
    for (const l of linhas) {
      l.branco = l.tipo !== 'igual' && l.tipo !== 'mudou' && !(l.ta ?? l.tb).trim();
      if (l.tipo === 'igual' || l.branco) { if (l.tipo === 'igual') { conta.igual++; dentro = false; } continue; }
      // Cada linha alterada é uma parada; linhas inteiras seguidas contam como uma só.
      if (!dentro || l.tipo === 'mudou') grupo++;
      dentro = l.tipo !== 'mudou';
      l.grupo = grupo;
      if (l.moveu) { if (l.tipo === 'entrou') conta.moveu++; } else conta[l.tipo]++;
    }
    return { linhas, conta, grupos: grupo + 1, importantes: importantes(linhas), linhasA: A.length, linhasB: B.length };
  }

  const NOME_TIPO = { dinheiro: 'Valor', data: 'Data', porcento: 'Porcentagem', hora: 'Hora', numero: 'Número', extenso: 'Número por extenso', sentido: 'Palavra que muda o sentido' };
  const valorDe = (p) => (p.tipo === 'data' ? valorData(p.t) : ['dinheiro', 'porcento', 'numero'].includes(p.tipo) ? valorNumero(p.t) : NaN);
  const mesmo = (x, y) => x.t.toLowerCase() === y.t.toLowerCase() || (x.tipo === y.tipo && valorDe(x) === valorDe(y) && x.t.replace(/[\d.,\s\/-]/g, '') === y.t.replace(/[\d.,\s\/-]/g, ''));

  /** Números, datas e palavras de negação que mudaram. {tipo, de, para, linha, contexto, diferenca} */
  function importantes(linhas) {
    const saida = [];
    linhas.forEach((l, linha) => {
      if (l.tipo === 'igual' || l.moveu) return;
      const marca = (de, para, frase, ini, fim) => {
        const tipo = (de || para).tipo;
        saida.push({ tipo, nome: NOME_TIPO[tipo], de: de?.t ?? null, para: para?.t ?? null, linha, contexto: contexto(frase, ini, fim), diferenca: de && para ? diferenca(de, para) : '' });
      };
      const texto = l.tb ?? l.ta;
      if (l.tipo !== 'mudou') {
        for (const p of pecas(texto, false)) if (NUMERICO.has(p.tipo)) l.tipo === 'saiu' ? marca(p, null, texto, p.ini, p.fim) : marca(null, p, texto, p.ini, p.fim);
        return;
      }
      const soltosA = [], soltosB = [], ordem = [];
      for (const parte of l.partes) {
        if (parte.op !== 'mudou') continue;
        const da = parte.pa.filter((p) => NUMERICO.has(p.tipo)), db = parte.pb.filter((p) => NUMERICO.has(p.tipo));
        // O que está igual dos dois lados do trecho não mudou, só veio junto.
        for (let k = da.length - 1; k >= 0; k--) { const q = db.findIndex((p) => mesmo(da[k], p)); if (q >= 0) { da.splice(k, 1); db.splice(q, 1); } }
        for (const p of da) {
          const q = p.tipo === 'sentido' ? -1 : db.findIndex((o) => o.tipo === p.tipo);
          if (q >= 0) ordem.push([p, db.splice(q, 1)[0]]); else soltosA.push(p);
        }
        soltosB.push(...db);
      }
      for (const p of soltosA) {
        const q = soltosB.findIndex((o) => mesmo(p, o));
        if (q >= 0) { soltosB.splice(q, 1); continue; }
        const r = p.tipo === 'sentido' ? -1 : soltosB.findIndex((o) => o.tipo === p.tipo);
        ordem.push([p, r >= 0 ? soltosB.splice(r, 1)[0] : null]);
      }
      for (const p of soltosB) ordem.push([null, p]);
      // Dois valores que trocaram de lugar entre si ("de 10 a 20" virou "de 20 a 10") são os mesmos números, mas o sentido mudou.
      const [va, vb] = ['pa', 'pb'].map((k) => l.partes.flatMap((x) => x[k]).filter((p) => NUMERICO.has(p.tipo)));
      if (va.length === vb.length && va.every((p, k) => p.tipo === vb[k].tipo)) ordem.splice(0, ordem.length, ...va.map((p, k) => [p, vb[k]]).filter(([p, q]) => !mesmo(p, q)));
      ordem.sort((x, y) => (x[1] || x[0]).ini - (y[1] || y[0]).ini);
      for (const [p, q] of ordem) q ? marca(p, q, l.tb, q.ini, q.fim) : marca(p, null, l.ta, p.ini, p.fim);
    });
    return saida;
  }
  function contexto(frase, ini, fim) {
    let a = Math.max(0, ini - 42), b = Math.min(frase.length, fim + 34);
    if (a > 0) a = frase.indexOf(' ', a) + 1 || a;
    if (a > ini) a = ini;
    if (b < frase.length) { const e = frase.lastIndexOf(' ', b); b = e > fim ? e : b; }
    return { antes: (a > 0 ? '\u2026' : '') + frase.slice(a, ini).trimStart(), alvo: frase.slice(ini, fim), depois: frase.slice(fim, b).trimEnd() + (b < frase.length ? '\u2026' : '') };
  }

  function diferenca(p, q) {
    if (p.tipo !== q.tipo) return '';
    const x = valorDe(p), y = valorDe(q);
    if (Number.isNaN(x) || Number.isNaN(y)) return '';
    if (p.tipo === 'data') { const d = y - x; return d ? `${Math.abs(d)} ${Math.abs(d) === 1 ? 'dia' : 'dias'} ${d > 0 ? 'depois' : 'antes'}` : ''; }
    if (p.tipo === 'porcento') return y === x ? '' : `${y > x ? 'subiu' : 'caiu'} ${casas(Math.abs(y - x))} ${Math.abs(y - x) === 1 ? 'ponto' : 'pontos'}`;
    if (p.tipo === 'dinheiro' && p.t.replace(/[\d.,\s-]/g, '') !== q.t.replace(/[\d.,\s-]/g, '')) return 'mudou a moeda';
    if (p.tipo !== 'dinheiro' || x <= 0 || y < 0 || x === y) return '';
    return `${y > x ? 'subiu' : 'caiu'} ${casas((Math.abs(y - x) / x) * 100)}%`;
  }
  const casas = (n) => { const r = Math.round(n * 10) / 10; return Base.decimal(r, Number.isInteger(r) ? 0 : 1); };

  /** Resumo em texto, para colar no e-mail ou no WhatsApp. */
  function resumo(r) {
    if (!r.grupos) return 'Os dois textos são iguais.';
    const c = r.conta, q = (n, um, v) => (n ? `${n} ${n === 1 ? um : v}` : null);
    const linhas = ['O que mudou: ' + [q(c.mudou, 'linha alterada', 'linhas alteradas'), q(c.entrou, 'linha nova', 'linhas novas'), q(c.saiu, 'linha retirada', 'linhas retiradas'), q(c.moveu, 'linha mudou de lugar', 'linhas mudaram de lugar')].filter(Boolean).join(', ') + '.'];
    if (r.importantes.length) {
      linhas.push('', 'Valores, datas e números:');
      for (const x of r.importantes) {
        const onde = ` (${(x.contexto.antes + x.contexto.alvo + x.contexto.depois).replace(/\s+/g, ' ').trim()})`;
        linhas.push('- ' + (x.de && x.para ? `mudou de ${x.de} para ${x.para}${x.diferenca ? ', ' + x.diferenca : ''}` : x.de ? `saiu ${x.de}` : `entrou ${x.para}`) + onde);
      }
    }
    const demais = r.linhas.filter((l) => l.grupo != null && !l.moveu && (l.tipo === 'saiu' || l.tipo === 'entrou'));
    if (demais.length) {
      linhas.push('', 'Linhas inteiras:');
      for (const l of demais.slice(0, 40)) linhas.push(`- ${l.tipo === 'saiu' ? 'saiu' : 'entrou'}: ${(l.ta ?? l.tb).trim()}`);
      if (demais.length > 40) linhas.push(`- e mais ${demais.length - 40}`);
    }
    return linhas.join('\n');
  }

  const Comparador = { NUMERICO, iguais, porPalavra, comparar, juntarLinhas, resumo };
  if (typeof module !== 'undefined' && module.exports) module.exports = Comparador; else globalThis.Comparador = Comparador;
})();
