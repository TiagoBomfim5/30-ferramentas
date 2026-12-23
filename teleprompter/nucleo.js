/* Teleprompter: regras puras. A posição é contada em palavras faladas, não em pixels: mudar letra ou tela não muda o ritmo. */
(function (raiz) {
  'use strict';
  const RITMO = { min: 60, max: 260, padrao: 140 };
  const PAUSA_MAX = 60;
  const DESTAQUE = /(^|[^\p{L}\p{N}*])\*([^\s*](?:[^*\n]*[^\s*])?)\*(?![\p{L}\p{N}])/gu;

  /**
   * Lê o roteiro. Devolve linhas (o que aparece), total (palavras faladas), pausas [{ em, seg }], trechos (onde cada frase começa) e avisos.
   * [pausa 2] para a rolagem; outro colchete é anotação: aparece apagada e não conta no tempo.
   */
  function analisar(texto) {
    const linhas = [], pausas = [], trechos = [], avisos = [];
    let total = 0, novaFrase = true;
    const falar = (pedaco, d, itens) => pedaco.split(/(\s+)/).forEach((t) => {
      if (!t) return;
      if (/^\s+$/.test(t)) { itens.push({ tipo: 'espaco' }); return; }
      const conta = /[\p{L}\p{N}]/u.test(t);
      if (conta && novaFrase) { trechos.push(total); novaFrase = false; }
      // Pontuação solta pertence à palavra anterior.
      itens.push({ tipo: 'palavra', t, d, i: conta ? total : Math.max(0, total - 1) });
      if (conta) total++;
      if (/[.!?…]["”')\]]*$/.test(t)) novaFrase = true;
    });
    for (const linha of String(texto ?? '').replace(/\r\n?/g, '\n').split('\n')) {
      const itens = [];
      novaFrase = true;
      for (const parte of linha.trim().split(/(\[[^\]]*\])/)) {
        const colchete = /^\[\s*(.*?)\s*\]$/.exec(parte);
        if (!colchete) {
          let fim = 0;
          for (const m of parte.matchAll(DESTAQUE)) {
            falar(parte.slice(fim, m.index) + m[1], false, itens);
            falar(m[2], true, itens);
            fim = m.index + m[0].length;
          }
          falar(parte.slice(fim), false, itens);
          continue;
        }
        const pausa = /^pausa(?:\s+(.*))?$/i.exec(colchete[1]);
        if (!pausa) { if (colchete[1]) itens.push({ tipo: 'nota', t: colchete[1] }); continue; }
        const n = pausa[1] === undefined ? 1 : /^\d+([.,]\d+)?\s*(s|seg|segundos?)?$/i.test(pausa[1]) ? parseFloat(pausa[1].replace(',', '.')) : NaN;
        if (!(n > 0 && n <= PAUSA_MAX)) {
          avisos.push(`Não entendi ${parte}. Escreva os segundos, de 0,5 a ${PAUSA_MAX}: [pausa 2].`);
          itens.push({ tipo: 'nota', t: colchete[1] });
          continue;
        }
        pausas.push({ em: total, seg: n });
        itens.push({ tipo: 'pausa', seg: n, em: total });
      }
      linhas.push({ itens, vazia: !itens.length });
    }
    while (linhas.length && linhas[linhas.length - 1].vazia) linhas.pop();
    while (linhas.length && linhas[0].vazia) linhas.shift();
    return { linhas, total, pausas, trechos, avisos };
  }

  const somaPausas = (ps) => ps.reduce((s, p) => s + p.seg, 0);
  const duracao = (r, ritmo) => (r.total / ritmo) * 60 + somaPausas(r.pausas);

  /** Tempo de cada bloco (separado por linha em branco; se for um bloco só, por linha). Pausa entra no bloco em que foi escrita. */
  function blocos(r, ritmo) {
    const grupos = [[]];
    for (const l of r.linhas) if (l.vazia) grupos.push([]); else grupos[grupos.length - 1].push(l);
    let g = grupos.filter((x) => x.length);
    if (g.length === 1) g = g[0].map((l) => [l]);
    let ini = 0;
    return g.map((ls) => {
      const itens = ls.flatMap((l) => l.itens);
      const palavras = itens.filter((x) => x.tipo === 'palavra' && /[\p{L}\p{N}]/u.test(x.t)).length;
      const pausa = somaPausas(itens.filter((x) => x.tipo === 'pausa'));
      const b = { ini, palavras, pausa, seg: (palavras / ritmo) * 60 + pausa, texto: itens.filter((x) => x.tipo === 'palavra').slice(0, 5).map((x) => x.t).join(' ') };
      ini += palavras;
      return b;
    }).filter((b) => b.seg > 0);
  }

  /** Estado da leitura: pos em palavras, pausa = segundos que ainda faltam parado, prox = próxima pausa. */
  function irPara(pos, r) {
    const p = Math.min(Math.max(0, pos), r.total);
    let prox = r.pausas.findIndex((x) => x.em > p || (p === 0 && x.em === 0));
    if (prox < 0) prox = r.pausas.length;
    return { pos: p, pausa: 0, prox, fim: false };
  }
  function avancar(e, dt, ritmo, r) {
    let { pos, pausa, prox, fim } = e;
    const porSegundo = ritmo / 60;
    while (dt > 0 && !fim) {
      if (pausa > 0) {
        const c = Math.min(dt, pausa);
        pausa -= c;
        dt -= c;
        if (pausa < 1e-9) pausa = 0;
        continue;
      }
      const alvo = prox < r.pausas.length ? r.pausas[prox].em : r.total;
      const falta = (alvo - pos) / porSegundo;
      if (falta > dt) { pos += dt * porSegundo; break; }
      pos = alvo;
      dt -= falta;
      if (prox < r.pausas.length) pausa = r.pausas[prox++].seg;
      else fim = true;
    }
    return { pos, pausa, prox, fim };
  }
  const restante = (e, ritmo, r) => ((r.total - e.pos) / ritmo) * 60 + e.pausa + somaPausas(r.pausas.slice(e.prox));

  /** Começo da frase atual; se acabou de começar, o da anterior. */
  function voltar(pos, trechos) {
    const antes = trechos.filter((t) => t < pos - 2);
    return antes.length ? antes[antes.length - 1] : 0;
  }
  const seguinte = (pos, r) => r.trechos.find((t) => t > pos) ?? r.total;

  /** pontos: [{ pos, y }] em ordem. Devolve a altura de uma posição e a posição de uma altura. */
  function alturaDe(pontos, pos) {
    let i = pontos.length - 1;
    while (i > 0 && pontos[i].pos > pos) i--;
    const a = pontos[i], b = pontos[i + 1];
    if (!b || b.pos === a.pos) return a.y;
    return a.y + ((b.y - a.y) * (pos - a.pos)) / (b.pos - a.pos);
  }
  function posicaoDe(pontos, y) {
    if (y <= pontos[0].y) return pontos[0].pos;
    let i = 0;
    while (i < pontos.length - 1 && pontos[i + 1].y <= y) i++;
    const a = pontos[i], b = pontos[i + 1];
    return b ? a.pos + ((b.pos - a.pos) * (y - a.y)) / (b.y - a.y) : a.pos;
  }

  function relogio(seg) {
    const s = Math.max(0, Math.round(seg));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }
  function porExtenso(seg) {
    const s = Math.round(seg), m = Math.floor(s / 60);
    return m ? `${m} min${s % 60 ? ` ${s % 60} s` : ''}` : `${s} s`;
  }
  /** Quanto falta ou sobra para a meta, em segundos e em palavras. */
  function contraMeta(seg, meta, ritmo) {
    const dif = Math.round(seg) - meta;
    return { dif, palavras: Math.ceil((Math.abs(dif) * ritmo) / 60) };
  }

  const X = { RITMO, analisar, duracao, blocos, irPara, avancar, restante, voltar, seguinte, alturaDe, posicaoDe, relogio, porExtenso, contraMeta };
  if (typeof module !== 'undefined' && module.exports) module.exports = X;
  else raiz.Prompter = X;
})(typeof globalThis !== 'undefined' ? globalThis : this);
