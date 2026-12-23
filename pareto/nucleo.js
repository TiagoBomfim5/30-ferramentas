/* Pareto na hora: lê a lista, conta, ordena, acha o corte de 80% e monta o desenho. Sem DOM. */
(function () {
  'use strict';
  const Base = typeof require === 'function' ? require('./base/base.js') : globalThis.Base;
  const Desenho = typeof require === 'function' ? require('./desenho.js') : globalThis.Desenho;

  const semAcento = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const chave = (s) => semAcento(s).replace(/[.,;:!]+$/, '').trim();
  const RESTO = /^(outros?|outras?|demais|diversos)( (motivos?|causas?))?$/;
  const CABECALHO = /^(quantidade|quant\.?|qtde?\.?|total|vezes|ocorrencias?|numero|valor|custo|frequencia|n)$/;
  const NUMERO_NO_FIM = /\S[\s:=,(-]+\d[\d.,]*\)?$/;
  const redondo = (n) => Math.round(n * 1e6) / 1e6;
  const pct = (n) => Base.decimal(n, 1) + '%';
  const qtd = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });

  /** Texto colado -> { itens: [{motivo, qtd}], erros: [{linha, texto}], linhas, comQuantidade, cabecalho } */
  function ler(texto) {
    const linhas = String(texto ?? '').replace(/^\ufeff/, '').split(/\r\n?|\n/).map((t, i) => ({ n: i + 1, t: t.replace(/[ \u00a0]+/g, ' ').trim() })).filter((l) => l.t);
    const sep = linhas.some((l) => l.t.includes(';')) ? ';' : linhas.some((l) => /\S\t+\S/.test(l.t)) ? '\t' : linhas.length && linhas.slice(1).concat(linhas.length > 1 ? [] : linhas).every((l) => /[^\s\d],\s*\d+$/.test(l.t)) ? ',' : null;
    const mapa = new Map(), erros = [];
    let lidas = 0, cabecalho = false;
    const somar = (motivo, n) => {
      const k = chave(motivo);
      const x = mapa.get(k) || { motivo, qtd: 0 };
      x.qtd = redondo(x.qtd + n);
      mapa.set(k, x);
      lidas++;
    };
    linhas.forEach(({ n, t }, i) => {
      if (!sep) {
        const motivo = t.replace(/^(?:[-*•]|\d+[.)])\s+/, '');
        return chave(motivo) ? somar(motivo, 1) : erros.push({ linha: n, texto: `Linha ${n}: não achei o motivo em "${t}".` });
      }
      const campos = (Base.lerCsv(t, sep)[0] || []).map((c) => c.trim());
      while (campos.length > 2 && !campos.at(-1)) campos.pop();
      const [motivo = '', valor = ''] = campos;
      if (i === 0 && CABECALHO.test(semAcento(valor))) return (cabecalho = true);
      const v = Base.numero(valor);
      let e = '';
      if (campos.length > 2) e = `tem ${campos.length} colunas. Deixe só motivo e quantidade.`;
      else if (!chave(motivo)) e = 'está sem o motivo.';
      else if (!valor) e = `"${motivo}" está sem quantidade. Escreva motivo;quantidade.`;
      else if (!Number.isFinite(v)) e = `"${valor}" não é um número. Escreva só a quantidade, como 12.`;
      else if (v < 0) e = `a quantidade ${valor} é negativa. Use zero ou mais.`;
      if (e) erros.push({ linha: n, texto: `Linha ${n}: ${e}` });
      else somar(motivo, v);
    });
    // "Atraso 12" em toda linha, sem repetir: contar 1 de cada daria "tudo empatado", um resultado falso.
    const comNumero = linhas.filter((l) => NUMERO_NO_FIM.test(l.t)), titulo = linhas.length - comNumero.length === 1 && comNumero[0] !== linhas[0] && CABECALHO.test(semAcento(linhas[0].t.split(/\s+/).at(-1)));
    if (!sep && comNumero.length > 1 && (titulo || comNumero.length === linhas.length) && mapa.size === lidas) erros.push({ linha: comNumero[0].n, texto: 'Toda linha termina em número. Se ele é a quantidade, separe com ponto e vírgula, como Atraso;12.' });
    return { itens: [...mapa.values()], erros, linhas: lidas, comQuantidade: !!sep, cabecalho };
  }

  /** Ordena, acumula e acha o corte. Empate na borda do corte entra junto: ordem alfabética não decide prioridade. */
  function analisar(itens, maximo = 8) {
    const zerados = itens.filter((x) => !x.qtd).map((x) => x.motivo);
    const vivos = itens.filter((x) => x.qtd > 0).map((x) => ({ ...x, resto: RESTO.test(chave(x.motivo)) }));
    const total = redondo(vivos.reduce((s, x) => s + x.qtd, 0));
    if (!total) return { total: 0, todos: [], barras: [], corte: 0, minimo: 0, zerados };
    vivos.sort((a, b) => a.resto - b.resto || b.qtd - a.qtd || a.motivo.localeCompare(b.motivo, 'pt-BR'));
    const completar = (lista) => {
      let soma = 0;
      return lista.map((x) => { soma = redondo(soma + x.qtd); return { ...x, parte: (x.qtd / total) * 100, soma, acumulado: (soma / total) * 100 }; });
    };
    const todos = completar(vivos);
    let corte = todos.findIndex((x) => x.soma * 5 >= total * 4 - 1e-6) + 1;
    const minimo = corte;
    while (corte < todos.length && !todos[corte].resto && todos[corte].qtd === todos[corte - 1].qtd) corte++;
    todos.forEach((x, i) => (x.prioridade = i < corte && !x.resto));

    const nomeados = todos.filter((x) => !x.resto), restos = todos.filter((x) => x.resto);
    let barras = todos;
    // Juntar um motivo só em "Outros" esconderia o nome dele sem poupar espaço.
    if (nomeados.length + (restos.length ? 1 : 0) > maximo + 1 || restos.length > 1) {
      const ficam = nomeados.length > maximo ? nomeados.slice(0, maximo) : nomeados, juntos = [...nomeados.slice(ficam.length), ...restos];
      barras = completar([...ficam, { motivo: 'Outros', qtd: redondo(juntos.reduce((s, x) => s + x.qtd, 0)), resto: true, prioridade: false, juntos: juntos.map((x) => x.motivo) }]);
    }
    return { total, todos, barras, corte, minimo, zerados };
  }

  const listar = (nomes) => (nomes.length < 2 ? nomes.join('') : nomes.slice(0, -1).join(', ') + ' e ' + nomes.at(-1));

  /** A frase do que atacar primeiro. */
  function frase(r) {
    if (!r.total) return null;
    const nomeados = r.todos.filter((x) => !x.resto), resto = r.total - nomeados.reduce((s, x) => s + x.qtd, 0);
    const doTotal = `do total de ${qtd(r.total)}`;
    if (!nomeados.length) return { titulo: 'Detalhe o que está em "Outros"', detalhe: 'Tudo caiu em "Outros". Sem o motivo de cada ocorrência não dá para saber por onde começar.' };
    const topo = nomeados.filter((x) => x.qtd === nomeados[0].qtd), n = nomeados.length;
    const aviso = resto / r.total > 0.25 ? ` Atenção: "Outros" soma ${pct((resto / r.total) * 100)}. Abra esse grupo antes de decidir.` : '';
    if (n === 1) return { titulo: `Só há um motivo: ${topo[0].motivo}`, detalhe: `Ele é ${pct(topo[0].parte)} ${doTotal}. O Pareto ajuda quando há pelo menos dois motivos para comparar.` + aviso };
    if (topo.length === n) return { titulo: 'Tudo empatado: nenhum motivo se destaca', detalhe: `Os ${n} motivos têm ${qtd(topo[0].qtd)} cada. Escolha pelo custo ou pela gravidade, não pela contagem.` + aviso };
    const grupo = r.todos.slice(0, r.corte).filter((x) => x.prioridade), alcance = r.todos[r.corte - 1].acumulado;
    const titulo = topo.length === 1 ? `Ataque primeiro: ${topo[0].motivo}` : topo.length <= 3 ? `Empate no topo: ${listar(topo.map((x) => x.motivo))}` : `Empate no topo entre ${topo.length} motivos`;
    let detalhe = topo.length === 1 ? `Sozinho, é ${pct(topo[0].parte)} ${doTotal}.` : `Cada um tem ${qtd(topo[0].qtd)} ${doTotal}. Comece pelo mais barato de resolver.`;
    const precisos = r.todos.slice(0, r.minimo).filter((x) => !x.resto).length;
    if (precisos > n / 2 && n >= 4) detalhe += ` Mas está espalhado: ${r.todos[r.corte - 1].resto ? 'nem todos os motivos com nome chegam a 80%' : `são precisos ${precisos} dos ${n} motivos para chegar a 80%`}.`;
    else if (grupo.length > topo.length && !r.todos[r.corte - 1].resto) {
      const mais = grupo.slice(topo.length).map((x) => x.motivo);
      detalhe += mais.length <= 3 ? ` Com ${listar(mais)}, chega a ${pct(alcance)}.` : ` Os ${grupo.length} primeiros motivos somam ${pct(alcance)}.`;
    }
    return { titulo, detalhe: detalhe + aviso };
  }

  /** Peças do gráfico. Quantidade e acumulado usam a mesma escala: o topo é o total, 100%. */
  function desenhar(r, { largura = 1200, medir = Desenho.medirPorAlto, titulo = '', completo = false } = {}) {
    const pecas = [], B = r.barras, n = B.length;
    const p = (...x) => pecas.push(...x);
    const dica = (b) => `${b.motivo}: ${qtd(b.qtd)}, ${pct(b.parte)} do total, acumulado ${pct(b.acumulado)}` + (b.juntos ? `. Reúne: ${b.juntos.join(', ')}` : '');
    const m = completo ? 32 : 0;
    let y = m;
    if (completo) {
      const f = frase(r);
      for (const [s, tam, peso, cor] of [[titulo, 18, 500, 'fraco'], [f.titulo, 30, 750, 'texto'], [f.detalhe, 18, 400, 'texto']]) {
        if (!Desenho.limpar(s)) continue;
        const ls = Desenho.quebrar(s, largura - 2 * m, (t) => medir(t, tam, peso));
        p(...Desenho.textos(ls, m, y + tam, tam * 1.3, { tam, peso, cor }));
        y += ls.length * tam * 1.3 + 6;
      }
      y += 14;
    }
    // Legenda
    let x = m;
    const estreito = largura < 560;
    for (const [tipo, s] of [['acao', 'Atacar primeiro'], ['apagado', 'Depois'], ['linha', 'Acumulado']]) {
      if (tipo === 'apagado' && B.every((b) => b.prioridade)) continue;
      if (tipo === 'acao' && !B.some((b) => b.prioridade)) continue;
      if (tipo === 'linha') p({ t: 'traco', pontos: [[x, y + 8], [x + 20, y + 8]], cor: 'texto', grossura: 2 }, { t: 'ponto', x: x + 10, y: y + 8, r: 4, cor: 'texto' });
      else p({ t: 'caixa', x, y: y + 2, l: 12, a: 12, raio: 2, cor: tipo });
      x += tipo === 'linha' ? 26 : 18;
      p({ t: 'texto', x, y: y + 13, s, tam: 13, cor: 'fraco' });
      x += medir(s, 13, 400) + (estreito ? 12 : 22);
    }
    y += 34;
    let fim;
    if (estreito) {
      // Celular: barras deitadas, nome à esquerda, acumulado descendo pela direita.
      const nome = Math.round(largura * 0.33), x0 = nome + 44, x1 = largura - 54, px = (v) => x0 + ((x1 - x0) * v) / 100;
      const topo = y + 16, linhas = B.map((b) => Desenho.quebrar(b.motivo, nome, (t) => medir(t, 13, 500), 3));
      let yy = topo;
      const pontos = [], itens = [];
      B.forEach((b, i) => {
        const alt = Math.max(44, linhas[i].length * 16 + 14), c = yy + alt / 2;
        itens.push({ t: 'caixa', x: x0, y: c - 11, l: Math.max(1.5, px(b.parte) - x0), a: 22, raio: 2, cor: b.prioridade ? 'acao' : 'apagado', dica: dica(b) });
        itens.push(...Desenho.textos(linhas[i], 0, c - (linhas[i].length - 1) * 8 + 4.5, 16, { tam: 13, peso: 500, cor: 'texto' }));
        itens.push({ t: 'texto', x: x0 - 8, y: c + 5, s: qtd(b.qtd), tam: 14, peso: 700, cor: 'texto', ancora: 'end' });
        itens.push({ t: 'texto', x: largura, y: c + 4.5, s: pct(b.acumulado), tam: 12, cor: 'fraco', ancora: 'end' });
        pontos.push([px(b.acumulado), c]);
        yy += alt;
      });
      p({ t: 'traco', pontos: [[x0, topo], [x0, yy]], cor: 'linha' }, { t: 'traco', pontos: [[px(80), topo], [px(80), yy]], cor: 'fraco', grossura: 1.5, tracejado: true });
      p({ t: 'caixa', x: px(80) - 18, y: topo - 19, l: 36, a: 18, raio: 2, cor: 'faixa' }, { t: 'texto', x: px(80), y: topo - 5.5, s: '80%', tam: 12, peso: 700, cor: 'sobre-faixa', ancora: 'middle' });
      p(...itens, { t: 'traco', pontos, cor: 'texto', grossura: 2 }, ...pontos.map(([a, b], i) => ({ t: 'ponto', x: a, y: b, r: 4.5, cor: 'texto', borda: 'bloco', grossura: 2, dica: dica(B[i]) })));
      fim = yy + 4;
    } else {
      const g = completo ? 1.2 : 1, x0 = m, x1 = largura - m - 52 * g, vao = (x1 - x0) / n, alt = completo ? 420 : 340, base = y + 14 + alt, py = (v) => base - (alt * v) / 100;
      for (const v of [0, 20, 40, 60, 100]) p({ t: 'traco', pontos: [[x0, py(v)], [x1, py(v)]], cor: 'linha' }, { t: 'texto', x: x1 + 8, y: py(v) + 4.5, s: v + '%', tam: 12 * g, cor: 'fraco' });
      p({ t: 'traco', pontos: [[x0, py(80)], [x1, py(80)]], cor: 'fraco', grossura: 1.5, tracejado: true });
      p({ t: 'caixa', x: x1 + 4, y: py(80) - 11 * g, l: 42 * g, a: 22 * g, raio: 2, cor: 'faixa' }, { t: 'texto', x: x1 + 4 + 21 * g, y: py(80) + 4.8 * g, s: '80%', tam: 13 * g, peso: 700, cor: 'sobre-faixa', ancora: 'middle' });
      const lb = Math.min(vao * 0.74, 120), cx = (i) => x0 + vao * (i + 0.5);
      const palavras = B.flatMap((b) => Desenho.limpar(b.motivo).split(' '));
      const tam = [14 * g, 13, 12, 11].find((t) => palavras.every((w) => medir(w, t, 500) <= vao - 10)) || 11;
      let maior = 0;
      B.forEach((b, i) => {
        const h = Math.max(1.5, base - py(b.parte));
        p({ t: 'caixa', x: cx(i) - lb / 2, y: base - h, l: lb, a: h, raio: h > 6 ? 3 : 0, cor: b.prioridade ? 'acao' : 'apagado', dica: dica(b) });
        p({ t: 'texto', x: cx(i), y: base + 22 * g, s: qtd(b.qtd), tam: 17 * g, peso: 750, cor: 'texto', ancora: 'middle' });
        const ls = Desenho.quebrar(b.motivo, vao - 10, (t) => medir(t, tam, 500), 5);
        maior = Math.max(maior, ls.length);
        p(...Desenho.textos(ls, cx(i), base + 42 * g, tam * 1.22, { tam, peso: 500, cor: 'fraco', ancora: 'middle' }));
      });
      p({ t: 'traco', pontos: [[x0, base], [x1, base]], cor: 'fraco', grossura: 1.5 });
      const pontos = B.map((b, i) => [cx(i), py(b.acumulado)]);
      p({ t: 'traco', pontos, cor: 'texto', grossura: 2.5 });
      pontos.forEach(([a, b], i) => {
        const s = pct(B[i].acumulado), t = 12.5 * g, l = medir(s, t, 600);
        p({ t: 'ponto', x: a, y: b, r: 5 * g, cor: 'texto', borda: 'bloco', grossura: 2, dica: dica(B[i]) });
        // Fundo atrás do número: a linha tracejada dos 80% pode passar por ali.
        p({ t: 'caixa', x: a - 6 - l - 3, y: b - 10 - t, l: l + 6, a: t + 4, cor: 'bloco' }, { t: 'texto', x: a - 6, y: b - 10, s, tam: t, peso: 600, cor: 'texto', ancora: 'end' });
      });
      fim = base + 42 * g + maior * tam * 1.22;
    }
    return { l: largura, a: Math.ceil(fim + m), pecas, descricao: `Gráfico de Pareto com ${n} barras. ` + frase(r).titulo + '. Os números estão na tabela.' };
  }

  function csv(r) {
    const virgula = (n) => String(n).replace('.', ',');
    return Base.escreverCsv([['Motivo', 'Quantidade', '% do total', '% acumulado', 'Atacar primeiro'], ...r.todos.map((x) => [x.motivo, virgula(x.qtd), Base.decimal(x.parte, 1), Base.decimal(x.acumulado, 1), x.prioridade ? 'sim' : 'não'])]);
  }

  const EXEMPLO = {
    titulo: 'Reclamações de entrega, loja fictícia, último mês',
    texto: Object.entries({ 'Entrega fora do prazo': 34, 'Produto riscado': 21, 'Peça faltando na caixa': 13, 'Montagem mal feita': 6, 'Cor diferente do pedido': 4, 'Endereço errado': 3, 'Nota fiscal errada': 2, 'Sem aviso de chegada': 1 })
      // Embaralha de um jeito fixo, para parecer lista de verdade e sair sempre igual.
      .flatMap(([m, q]) => Array.from({ length: q }, (_, i) => [((i + 0.5) / q + m.length * 0.013) % 1, m])).sort((a, b) => a[0] - b[0]).map((x) => x[1]).join('\n'),
  };

  const Pareto = { ler, analisar, frase, desenhar, csv, pct, qtd, EXEMPLO };
  if (typeof module !== 'undefined' && module.exports) module.exports = Pareto;
  else globalThis.Pareto = Pareto;
})();
