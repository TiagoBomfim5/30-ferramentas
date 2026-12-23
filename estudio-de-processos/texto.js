/* Mapa de processos: lê o processo escrito em português e devolve um BPMN 2.0 já desenhado. */
(function () {
  'use strict';
  const simples = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const UNIDADE = { s: 1 / 60, seg: 1 / 60, segundo: 1 / 60, segundos: 1 / 60, min: 1, minuto: 1, minutos: 1, h: 60, hora: 60, horas: 60, dia: 1440, dias: 1440, semana: 10080, semanas: 10080 };
  const TEMPO = /(\d+(?:[.,]\d+)?)\s*(segundos?|seg|s|minutos?|min|horas?|h|dias?|semanas?)\b/i;

  function minutos(texto) {
    const m = TEMPO.exec(texto);
    return m ? Number(m[1].replace(',', '.')) * UNIDADE[m[2].toLowerCase()] : null;
  }
  function duracao(min) {
    if (min < 1 && min > 0) return Math.round(min * 60) + ' s';
    let m = Math.round(min);
    const partes = [];
    for (const [n, um, varios] of [[1440, 'dia', 'dias'], [60, 'h', 'h'], [1, 'min', 'min']]) {
      const q = Math.floor(m / n);
      if (q) partes.push(`${q} ${q === 1 ? um : varios}`);
      m -= q * n;
    }
    return partes.slice(0, 2).join(' e ') || '0 min';
  }

  /** Texto -> árvore de passos. O recuo diz o que está dentro de quê. */
  function arvore(texto) {
    const erros = [], linhas = [];
    let nome = '';
    String(texto).split(/\r\n?|\n/).forEach((bruta, i) => {
      const t = bruta.trim().replace(/^[-*•]\s+/, '');
      if (!t || t.startsWith('#')) return;
      const p = /^processo\s*:\s*(.+)$/i.exec(t);
      if (p && !linhas.length) return void (nome = p[1].trim());
      linhas.push({ n: i + 1, recuo: /^[ \t]*/.exec(bruta)[0].replace(/\t/g, '    ').length, t });
    });
    let pos = 0;

    function passo(t, n) {
      const s = simples(t);
      let m;
      if (/^fim\b\s*(:|$)/.test(s)) return { tipo: 'fim', nome: t.includes(':') ? t.slice(t.indexOf(':') + 1).trim() : 'Fim', n };
      if (/^(inicio|comeca quando)\s*:/.test(s)) return { tipo: 'inicio', nome: t.slice(t.indexOf(':') + 1).trim(), n };
      if (/^(espera|aguarda|esperar|aguardar)\s*:/.test(s)) {
        const nomeE = t.slice(t.indexOf(':') + 1).trim();
        return { tipo: 'espera', nome: nomeE, min: minutos(nomeE), n };
      }
      if ((m = /^(volta|vai) para\s*:?\s*(.*)$/.exec(s))) return { tipo: 'salto', volta: m[1] === 'volta', alvo: m[2].replace(/[?.]$/, '').trim(), nome: t, n };
      if (/^ao mesmo tempo\s*:?$/.test(s)) return { tipo: 'paralelo', n, ramos: [] };
      let raia = null, acao = t;
      if ((m = /^([^:]{1,40}):\s+(.+)$/.exec(t))) [, raia, acao] = m;
      else if (/^[^:]{1,40}:$/.test(t)) return void erros.push({ n, texto: `Falta dizer o que ${t.slice(0, -1)} faz, depois dos dois pontos.` });
      const decisao = /\?\s*$/.test(acao);
      let min = null;
      const d = /\s*\(([^()]*)\)\s*$/.exec(acao);
      if (!decisao && d && TEMPO.test(d[1])) min = minutos(d[1]);
      return { tipo: decisao ? 'decisao' : 'tarefa', raia: raia && raia.trim(), nome: acao.trim(), chave: simples(min == null ? acao : acao.slice(0, d.index)).replace(/[?.]$/, ''), min, n, ramos: decisao ? [] : undefined };
    }

    function bloco(minimo) {
      const lista = [];
      while (pos < linhas.length && linhas[pos].recuo >= minimo) {
        const l = linhas[pos];
        if (/^se(nao)?\b.*:/.test(simples(l.t))) {
          erros.push({ n: l.n, texto: 'Este "se" está solto. Antes dele precisa vir uma pergunta terminada em "?", com o "se" logo abaixo.' });
          pos++;
          bloco(l.recuo + 1);
          continue;
        }
        pos++;
        const p = passo(l.t, l.n);
        if (!p) continue;
        lista.push(p);
        if (p.tipo === 'decisao') {
          let m;
          while (pos < linhas.length && linhas[pos].recuo >= l.recuo && (m = /^(?:se\s+([^:]+)|(sen[aã]o))\s*:\s*(.*)$/i.exec(linhas[pos].t))) {
            const s = linhas[pos];
            pos++;
            if (m[3]) linhas.splice(pos, 0, { n: s.n, recuo: s.recuo + 1, t: m[3] });
            p.ramos.push({ rotulo: (m[1] || 'Senão').trim(), n: s.n, passos: bloco(s.recuo + 1) });
          }
          if (!p.ramos.length) erros.push({ n: l.n, texto: 'A pergunta não tem caminhos. Escreva abaixo dela "se Sim:" e "se Não:", com os passos mais para dentro.' });
        } else if (p.tipo === 'paralelo') {
          const dentro = pos < linhas.length && linhas[pos].recuo > l.recuo ? linhas[pos].recuo : null;
          while (dentro != null && pos < linhas.length && linhas[pos].recuo > l.recuo) {
            const r = linhas[pos].recuo, inicio = pos;
            const cabeca = [];
            // Cada linha no primeiro recuo abre uma frente; o que vier mais para dentro continua nela.
            const guarda = linhas.slice(pos + 1).findIndex((x) => x.recuo <= r);
            const fim = guarda < 0 ? linhas.length : pos + 1 + guarda;
            const resto = linhas.splice(fim);
            const miolo = linhas.slice(inicio + 1).filter((x) => !/^(se\s|sen[aã]o)/i.test(x.t));
            if (!/\?\s*$/.test(linhas[inicio].t)) for (const x of miolo) x.recuo = Math.max(r, x.recuo - (miolo[0].recuo - r));
            cabeca.push(...bloco(r));
            linhas.push(...resto);
            if (cabeca.length) p.ramos.push({ passos: cabeca, n: linhas[inicio].n });
            if (pos === inicio) pos++;
          }
          if (p.ramos.length < 2) erros.push({ n: l.n, texto: '"Ao mesmo tempo" precisa de pelo menos duas linhas abaixo, mais para dentro.' });
        } else if (pos < linhas.length && linhas[pos].recuo > l.recuo) {
          erros.push({ n: linhas[pos].n, texto: 'Esta linha está mais para dentro sem motivo. Só recue abaixo de "se" ou de "ao mesmo tempo".' });
          const recuo = linhas[pos].recuo;
          for (let i = pos; i < linhas.length && linhas[i].recuo >= recuo; i++) linhas[i].recuo -= recuo - l.recuo;
        }
      }
      return lista;
    }
    const passos = linhas.length ? bloco(0) : [];
    return { nome: nome || 'Meu processo', passos, erros };
  }

  /** Árvore -> nós, ligações, raias, tempos e avisos. */
  function ler(texto) {
    const { nome, passos, erros } = arvore(texto);
    const nos = [], ligacoes = [], raias = [], saltos = [], avisos = [];
    let raia = null, par = [], trocas = 0;
    const cria = (tipo, dados = {}) => {
      const no = { id: `${{ inicio: 'Inicio', fim: 'Fim', tarefa: 'Passo', decisao: 'Decisao', paralelo: 'Juntos', juncao: 'Encontro', espera: 'Espera' }[tipo]}_${nos.length + 1}`, tipo, nome: '', raia, ordem: nos.length, par: par.join('/'), ...dados };
      nos.push(no);
      return no;
    };
    const usaRaia = (r) => {
      const achada = raias.find((x) => simples(x) === simples(r));
      if (!achada) raias.push(r);
      return achada || r;
    };
    const liga = (soltos, no) => { for (const s of soltos) ligacoes.push({ de: s.de, para: no.id, rotulo: s.rotulo || '' }); };
    // Dois caminhos alternativos não podem entrar direto num encontro de caminhos simultâneos.
    const umSo = (soltos) => {
      if (soltos.length < 2) return soltos;
      const j = cria('juncao', { raia: nos.find((x) => x.id === soltos[0].de).raia });
      liga(soltos, j);
      return [{ de: j.id }];
    };

    /** Primeira raia citada: o início e o "ao mesmo tempo" ficam na raia de quem vem depois. */
    const primeira = (lista) => {
      for (const p of lista) {
        if (p.raia) return p.raia;
        for (const r of p.ramos || []) { const x = primeira(r.passos); if (x) return x; }
      }
      return null;
    };

    function percorre(lista, soltos) {
      for (const p of lista) {
        if (p.tipo === 'inicio') { erros.push({ n: p.n, texto: 'O "início" só pode ser a primeira linha.' }); continue; }
        if (!soltos.length && !saltos.some((s) => !s.volta && s.alvo === p.chave)) {
          erros.push({ n: p.n, texto: 'Ninguém chega a este passo: o caminho acima já terminou ou voltou.' });
          return [];
        }
        if (p.tipo === 'salto') {
          for (const s of soltos) saltos.push({ ...s, volta: p.volta, alvo: p.alvo, n: p.n, ordem: nos.length, par: par.join('/') });
          soltos = [];
          continue;
        }
        if (p.raia) {
          const nova = usaRaia(p.raia);
          raia = nova;
        } else if (p.tipo === 'paralelo') raia = usaRaia(raia || primeira([p]) || 'Equipe');
        else if (!raia) {
          erros.push({ n: p.n, texto: 'Diga quem faz: escreva, por exemplo, "Vendedor: ' + p.nome + '".' });
          raia = usaRaia('Equipe');
        }
        if (p.tipo === 'fim') { liga(soltos, cria('fim', { nome: p.nome, n: p.n })); soltos = []; continue; }
        if (p.tipo === 'espera') {
          if (p.min == null) avisos.push({ n: p.n, texto: `"${p.nome}" não tem tempo. Escreva "espera: 2 dias" para entrar na conta.` });
          const no = cria('espera', { nome: p.nome, min: p.min, n: p.n, chave: simples(p.nome) });
          liga(soltos, no);
          soltos = [{ de: no.id }];
          continue;
        }
        if (p.tipo === 'paralelo') {
          soltos = umSo(soltos);
          const abre = cria('paralelo', { n: p.n }), volta = raia, fins = [];
          liga(soltos, abre);
          p.ramos.forEach((r, i) => {
            raia = volta;
            par.push(abre.id + ':' + i);
            const f = umSo(percorre(r.passos, [{ de: abre.id }]));
            par.pop();
            fins.push(...f);
          });
          raia = volta;
          if (fins.length < 2) soltos = fins;
          else {
            const fecha = cria('paralelo', { fecha: true });
            liga(fins, fecha);
            soltos = [{ de: fecha.id }];
          }
          continue;
        }
        const no = cria(p.tipo, { nome: p.nome, chave: p.chave, min: p.min, n: p.n });
        if (p.nome.length > 70) avisos.push({ n: p.n, texto: 'Texto longo para uma caixa. Tente até 60 letras: verbo e objeto.' });
        if (p.tipo === 'tarefa' && /\s(e depois|e também)\s/i.test(p.nome)) avisos.push({ n: p.n, texto: 'Parecem dois passos numa caixa só. Vale separar.' });
        liga(soltos, no);
        soltos = [{ de: no.id }];
        if (p.tipo === 'decisao') {
          const volta = raia;
          soltos = [];
          for (const r of p.ramos) {
            raia = volta;
            soltos.push(...percorre(r.passos, [{ de: no.id, rotulo: r.rotulo }]));
          }
          raia = volta;
          if (p.ramos.length === 1) {
            const s = simples(p.ramos[0].rotulo);
            soltos.push({ de: no.id, rotulo: s === 'sim' ? 'Não' : s === 'nao' ? 'Sim' : 'Senão' });
          }
        }
      }
      return soltos;
    }

    if (passos.length) {
      const primeiro = passos[0].tipo === 'inicio' ? passos.shift() : { nome: 'Início' };
      const p = primeira(passos);
      if (p) raia = usaRaia(p);
      const ini = cria('inicio', { nome: primeiro.nome, raia: raia || (raia = usaRaia('Equipe')) });
      if (!p) raia = null;
      const soltos = percorre(passos, [{ de: ini.id }]);
      if (soltos.length) liga(soltos, cria('fim', { nome: 'Fim', raia: nos.find((x) => x.id === soltos[0].de).raia }));
      for (const s of saltos) {
        const c = nos.filter((x) => x.chave && x.chave === s.alvo);
        const alvo = s.volta ? c.filter((x) => x.ordem < s.ordem).pop() : c.find((x) => x.ordem >= s.ordem) || c[0];
        if (!alvo) erros.push({ n: s.n, texto: `Não achei o passo "${s.alvo}"${s.volta ? ' antes daqui' : ''}. Copie o nome dele igual, sem a pessoa.` });
        else if (alvo.par !== s.par) erros.push({ n: s.n, texto: 'Não dá para entrar ou sair do "ao mesmo tempo" com um salto. Termine a frente antes.' });
        else ligacoes.push({ de: s.de, para: alvo.id, rotulo: s.rotulo || '', salto: true });
      }
    }
    if (!erros.length && nos.length) {
      const chega = new Set(nos.filter((x) => x.tipo === 'fim').map((x) => x.id));
      for (let mudou = true; mudou;) {
        mudou = false;
        for (const l of ligacoes) if (chega.has(l.para) && !chega.has(l.de)) mudou = !!chega.add(l.de);
      }
      const preso = nos.find((x) => !chega.has(x.id) && x.n);
      if (preso) erros.push({ n: preso.n, texto: 'A partir daqui o processo só dá voltas e nunca chega ao fim.' });
    }
    const porId = Object.fromEntries(nos.map((x) => [x.id, x]));
    for (const l of ligacoes) if (porId[l.de].raia !== porId[l.para].raia) trocas++;
    erros.sort((a, b) => a.n - b.n);
    return { nome, raias, nos, ligacoes, erros, avisos, numeros: { passos: nos.filter((x) => x.tipo === 'tarefa').length, decisoes: nos.filter((x) => x.tipo === 'decisao').length, trocas, ...tempos(passos, nos) } };
  }

  /** Menor e maior tempo do começo ao fim, sem contar repetição; trabalho por raia. */
  function tempos(passos, nos) {
    const soma = (a, b) => a && b && [a[0] + b[0], a[1] + b[1]];
    const junta = (a, b) => (!a ? b : !b ? a : [Math.min(a[0], b[0]), Math.max(a[1], b[1])]);
    let comSalto = false;
    function anda(lista) {
      let segue = [0, 0], fins = null;
      for (const p of lista) {
        if (!segue) break;
        if (p.tipo === 'fim') { fins = junta(fins, segue); segue = null; }
        else if (p.tipo === 'salto') { comSalto = true; segue = null; }
        else if (p.tipo === 'decisao') {
          let s = p.ramos.length === 1 ? [0, 0] : null;
          for (const r of p.ramos) { const x = anda(r.passos); s = junta(s, x.segue); fins = junta(fins, soma(segue, x.fins)); }
          segue = soma(segue, s);
        } else if (p.tipo === 'paralelo') {
          let s = [0, 0];
          for (const r of p.ramos) { const x = anda(r.passos), y = junta(x.segue, x.fins); if (y) s = [Math.max(s[0], y[0]), Math.max(s[1], y[1])]; }
          segue = soma(segue, s);
        } else segue = soma(segue, [p.min || 0, p.min || 0]);
      }
      return { segue, fins };
    }
    const t = anda(passos), total = junta(t.segue, t.fins);
    const porRaia = {};
    for (const n of nos) if (n.tipo === 'tarefa' && n.min) porRaia[n.raia] = (porRaia[n.raia] || 0) + n.min;
    const tarefas = nos.filter((n) => n.tipo === 'tarefa');
    return { tempo: total && total[1] > 0 ? total : null, espera: nos.reduce((s, n) => s + (n.tipo === 'espera' ? n.min || 0 : 0), 0), porRaia, semTempo: tarefas.filter((n) => n.min == null).length, comSalto };
  }

  const LARG = { tarefa: 132, decisao: 50, paralelo: 50, juncao: 50, inicio: 36, fim: 36, espera: 36 };
  const ALT = { tarefa: 80, decisao: 50, paralelo: 50, juncao: 50, inicio: 36, fim: 36, espera: 36 };
  const COL = 132, LINHA = 118, TRILHO = 14;

  /** Posição de cada caixa e o caminho de cada seta, sem seta por cima de caixa. */
  function desenhar(g) {
    const porId = Object.fromEntries(g.nos.map((n) => [n.id, { ...n }]));
    const nos = g.nos.map((n) => porId[n.id]);
    const lig = g.ligacoes.map((l, i) => ({ ...l, id: `Seta_${i + 1}`, a: porId[l.de], b: porId[l.para] }));
    const frente = lig.filter((l) => l.b.ordem > l.a.ordem);
    for (const n of nos) n.col = Math.max(0, ...frente.filter((l) => l.b === n).map((l) => l.a.col + 1));

    const linhas = {}; // raia -> lista de linhas; cada linha é um conjunto de colunas com caixa
    for (const r of g.raias) linhas[r] = [new Set()];
    for (const n of nos) {
      const antes = frente.filter((l) => l.b === n && l.a.raia === n.raia).map((l) => l.a.sub);
      const lista = linhas[n.raia], quer = antes.length ? Math.min(...antes) : 0;
      let s = quer;
      while (lista[s] && lista[s].has(n.col)) s++;
      while (lista.length <= s) lista.push(new Set());
      lista[s].add(n.col);
      n.sub = s;
    }
    const rotas = {}; // "raia|linha" -> trechos horizontais já usados
    const chave = (r, s) => r + '|' + s;
    const ordemLinha = (r, s) => g.raias.indexOf(r) * 1000 + s;
    const livre = (r, s, c1, c2) => { for (let c = c1; c <= c2; c++) if (linhas[r][s].has(c)) return false; return true; };
    const encaixa = (l, r, s, c1, c2) => {
      const usados = (rotas[chave(r, s)] ??= []);
      for (const desvio of [0, 1, -1, 2, -2, 3, -3]) {
        if (!usados.some((u) => u.desvio === desvio && u.c1 <= c2 && u.c2 >= c1 && u.l.a !== l.a && u.l.b !== l.b)) {
          usados.push({ l, c1, c2, desvio });
          return { r, s, desvio };
        }
      }
      return null;
    };
    for (const l of lig) {
      const { a, b } = l;
      l.tras = b.col <= a.col;
      const c1 = l.tras ? b.col : a.col + 1, c2 = l.tras ? a.col : b.col - 1;
      // Saída por cima ou por baixo do losango, quando a coluna está livre até a linha do destino.
      const desce = (r, s) => {
        if (a.tipo !== 'decisao' && !(a.tipo === 'paralelo' && !a.fecha)) return false;
        const de = ordemLinha(a.raia, a.sub), ate = ordemLinha(r, s);
        if (de === ate) return false;
        return nos.every((n) => n === a || n.col !== a.col || ordemLinha(n.raia, n.sub) < Math.min(de, ate) || ordemLinha(n.raia, n.sub) > Math.max(de, ate));
      };
      if (c1 > c2) {
        l.vertice = desce(b.raia, b.sub);
        if (l.vertice) l.corre = encaixa(l, b.raia, b.sub, a.col, a.col);
        if (l.vertice && l.corre.desvio) { l.vertice = false; l.corre = null; }
        continue;
      }
      const opcoes = [[b.raia, b.sub], [a.raia, a.sub]];
      for (const r of g.raias) linhas[r].forEach((_, s) => opcoes.push([r, s]));
      const custo = ([r, s]) => Math.abs(ordemLinha(r, s) - ordemLinha(a.raia, a.sub)) + Math.abs(ordemLinha(r, s) - ordemLinha(b.raia, b.sub));
      opcoes.sort((x, y) => custo(x) - custo(y));
      for (const [r, s] of opcoes) {
        if (g.raias.indexOf(r) < Math.min(g.raias.indexOf(a.raia), g.raias.indexOf(b.raia)) || g.raias.indexOf(r) > Math.max(g.raias.indexOf(a.raia), g.raias.indexOf(b.raia))) continue;
        if (livre(r, s, c1, c2) && (l.corre = encaixa(l, r, s, c1, c2))) break;
      }
      if (!l.corre) {
        linhas[b.raia].push(new Set());
        l.corre = encaixa(l, b.raia, linhas[b.raia].length - 1, c1, c2);
      }
      l.vertice = desce(l.corre.r, l.corre.s) && !l.corre.desvio;
    }

    const X0 = 160, Y0 = 80, raias = [], yLinha = {};
    let y = Y0;
    for (const r of g.raias) {
      const topo = y;
      y += 16;
      linhas[r].forEach((caixas, s) => {
        const alt = caixas.size ? LINHA : 40 + TRILHO * 2 * Math.max(0, ...(rotas[chave(r, s)] || []).map((u) => Math.abs(u.desvio)));
        yLinha[chave(r, s)] = y + alt / 2;
        y += alt;
      });
      y += 16;
      raias.push({ nome: r, y: topo, h: y - topo });
    }
    for (const n of nos) { n.w = LARG[n.tipo]; n.h = ALT[n.tipo]; n.cy = yLinha[chave(n.raia, n.sub)]; }

    // Corredores verticais entre colunas: setas que se cruzam no mesmo trecho ganham trilhos diferentes.
    const corredores = {};
    const trilho = (l, corredor, y1, y2) => {
      if (Math.abs(y1 - y2) < 1) return null;
      const t = { l, de: Math.min(y1, y2), ate: Math.max(y1, y2), i: 0 };
      const lista = (corredores[corredor] ??= []);
      while (lista.some((u) => u.i === t.i && u.de < t.ate + 6 && u.ate > t.de - 6 && u.l.a !== l.a && u.l.b !== l.b)) t.i++;
      lista.push(t);
      return t;
    };
    for (const l of lig) {
      l.yc = l.corre ? yLinha[chave(l.corre.r, l.corre.s)] + l.corre.desvio * TRILHO : l.b.cy;
      if (l.vertice) { if (Math.abs(l.yc - l.b.cy) >= 1) l.t2 = trilho(l, l.b.col - 1, l.yc, l.b.cy); continue; }
      l.t1 = trilho(l, l.a.col, l.a.cy, l.yc);
      if (l.corre) l.t2 = trilho(l, l.b.col - 1, l.yc, l.b.cy);
    }
    const colunas = Math.max(0, ...nos.map((n) => n.col)) + 1, xCol = [];
    const vao = (c) => 56 + TRILHO * Math.max(0, ...(corredores[c] || []).map((t) => t.i));
    let x = X0 + 60 + (corredores[-1] ? vao(-1) : 28);
    for (let c = 0; c < colunas; c++) { xCol[c] = x; x += COL + vao(c); }
    const largura = x - X0;
    const xTrilho = (c, t) => (c < 0 ? xCol[0] - 24 - TRILHO * t.i : xCol[c] + COL + 22 + TRILHO * t.i);
    for (const n of nos) { n.x = xCol[n.col] + (COL - n.w) / 2; n.y = n.cy - n.h / 2; n.cx = n.x + n.w / 2; }

    const rotulos = [];
    for (const l of lig) {
      const { a, b } = l, p = [];
      if (l.vertice) p.push([a.cx, l.yc > a.cy ? a.y + a.h : a.y], [a.cx, l.yc]);
      else {
        p.push([a.x + a.w, a.cy]);
        if (l.t1) { const xt = xTrilho(a.col, l.t1); p.push([xt, a.cy], [xt, l.yc]); }
      }
      if (l.t2) { const xt = xTrilho(b.col - 1, l.t2); p.push([xt, l.yc], [xt, b.cy]); }
      p.push([b.x, b.cy]);
      l.pontos = p.filter((q, i) => !i || i === p.length - 1 || !((p[i - 1][0] === q[0] && q[0] === p[i + 1][0]) || (p[i - 1][1] === q[1] && q[1] === p[i + 1][1]))).map(([u, v]) => ({ x: Math.round(u), y: Math.round(v) }));
      if (l.rotulo) {
        // Junto do trecho que só esta seta usa, para dois rótulos nunca caírem no mesmo lugar.
        const w = Math.min(110, 10 + l.rotulo.length * 7), x0 = l.vertice ? a.cx : l.t1 ? xTrilho(a.col, l.t1) : a.x + a.w;
        l.caixaRotulo = { x: l.tras ? x0 - w - 6 : x0 + 5, y: (l.vertice || l.t1 ? l.yc : a.cy) - 19, w, h: 15 };
        const bate = () => rotulos.find((r) => r.x < l.caixaRotulo.x + w && r.x + r.w > l.caixaRotulo.x && r.y < l.caixaRotulo.y + 15 && r.y + r.h > l.caixaRotulo.y);
        for (let r; (r = bate());) l.caixaRotulo.x = l.tras ? r.x - w - 4 : r.x + r.w + 4;
        rotulos.push(l.caixaRotulo);
      }
    }
    for (const n of nos) if (n.nome && n.tipo !== 'tarefa') {
      const sobe = lig.some((l) => l.vertice && l.a === n && l.yc < n.cy), w = 130, h = 16 * Math.ceil((n.nome.length * 7.2) / w);
      n.caixaRotulo = { x: n.cx - w / 2, y: n.tipo === 'decisao' && !sobe ? n.y - h - 4 : n.y + n.h + 5, w, h };
    }
    return { nome: g.nome, nos, ligacoes: lig, raias, x: X0, y: Y0, largura, altura: y - Y0 };
  }

  const esc = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/\n/g, '&#10;');

  const COR = { tarefa: ['#dcedee', '#0a5c63'], decisao: ['#ffedb3', '#7a5200'], juncao: ['#ffedb3', '#7a5200'], paralelo: ['#e6e9ec', '#3c4954'], espera: ['#fbe5e3', '#a5211b'], inicio: ['#dff1e5', '#1c6b3a'], fim: ['#e6e9ec', '#16202a'] };
  // O tempo vai para uma linha só dele dentro da caixa.
  const emLinhas = (n) => (n.tipo === 'tarefa' && n.min != null ? n.nome.replace(/\s*(\([^()]*\))\s*$/, '\n$1') : n.nome);

  /** Desenho -> arquivo BPMN 2.0, que abre em qualquer editor da norma. */
  function xml(d) {
    const TIPO = { inicio: 'startEvent', fim: 'endEvent', tarefa: 'task', decisao: 'exclusiveGateway', juncao: 'exclusiveGateway', paralelo: 'parallelGateway', espera: 'intermediateCatchEvent' };
    const r = (n) => Math.round(n);
    const caixa = (b) => `<dc:Bounds x="${r(b.x)}" y="${r(b.y)}" width="${r(b.w)}" height="${r(b.h)}" />`;
    const rotulo = (b) => (b ? `<bpmndi:BPMNLabel>${caixa(b)}</bpmndi:BPMNLabel>` : '');
    const s = ['<?xml version="1.0" encoding="UTF-8"?>',
      '<bpmn:definitions xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:bpmn="http://www.omg.org/spec/BPMN/20100524/MODEL" xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI" xmlns:dc="http://www.omg.org/spec/DD/20100524/DC" xmlns:di="http://www.omg.org/spec/DD/20100524/DI" xmlns:bioc="http://bpmn.io/schema/bpmn/biocolor/1.0" xmlns:color="http://www.omg.org/spec/BPMN/non-normative/color/1.0" id="Definicoes" targetNamespace="http://bpmn.io/schema/bpmn">',
      `<bpmn:collaboration id="Colaboracao"><bpmn:participant id="Piscina" name="${esc(d.nome)}" processRef="Processo" /></bpmn:collaboration>`,
      '<bpmn:process id="Processo" isExecutable="false">', '<bpmn:laneSet id="Raias">'];
    d.raias.forEach((x, i) => s.push(`<bpmn:lane id="Raia_${i + 1}" name="${esc(x.nome)}">${d.nos.filter((n) => n.raia === x.nome).map((n) => `<bpmn:flowNodeRef>${n.id}</bpmn:flowNodeRef>`).join('')}</bpmn:lane>`));
    s.push('</bpmn:laneSet>');
    for (const n of d.nos) {
      const entra = d.ligacoes.filter((l) => l.b === n).map((l) => `<bpmn:incoming>${l.id}</bpmn:incoming>`).join('');
      const sai = d.ligacoes.filter((l) => l.a === n).map((l) => `<bpmn:outgoing>${l.id}</bpmn:outgoing>`).join('');
      s.push(`<bpmn:${TIPO[n.tipo]} id="${n.id}"${n.nome ? ` name="${esc(emLinhas(n))}"` : ''}>${entra}${sai}${n.tipo === 'espera' ? `<bpmn:timerEventDefinition id="${n.id}_tempo" />` : ''}</bpmn:${TIPO[n.tipo]}>`);
    }
    for (const l of d.ligacoes) s.push(`<bpmn:sequenceFlow id="${l.id}"${l.rotulo ? ` name="${esc(l.rotulo)}"` : ''} sourceRef="${l.de}" targetRef="${l.para}" />`);
    s.push('</bpmn:process>', '<bpmndi:BPMNDiagram id="Diagrama"><bpmndi:BPMNPlane id="Plano" bpmnElement="Colaboracao">');
    s.push(`<bpmndi:BPMNShape id="Piscina_di" bpmnElement="Piscina" isHorizontal="true">${caixa({ x: d.x, y: d.y, w: d.largura, h: d.altura })}</bpmndi:BPMNShape>`);
    d.raias.forEach((x, i) => s.push(`<bpmndi:BPMNShape id="Raia_${i + 1}_di" bpmnElement="Raia_${i + 1}" isHorizontal="true">${caixa({ x: d.x + 30, y: x.y, w: d.largura - 30, h: x.h })}</bpmndi:BPMNShape>`));
    for (const n of d.nos) s.push(`<bpmndi:BPMNShape id="${n.id}_di" bpmnElement="${n.id}"${n.tipo === 'decisao' || n.tipo === 'juncao' ? ' isMarkerVisible="true"' : ''} bioc:stroke="${COR[n.tipo][1]}" bioc:fill="${COR[n.tipo][0]}" color:background-color="${COR[n.tipo][0]}" color:border-color="${COR[n.tipo][1]}">${caixa(n)}${rotulo(n.caixaRotulo)}</bpmndi:BPMNShape>`);
    for (const l of d.ligacoes) s.push(`<bpmndi:BPMNEdge id="${l.id}_di" bpmnElement="${l.id}">${l.pontos.map((p) => `<di:waypoint x="${p.x}" y="${p.y}" />`).join('')}${rotulo(l.caixaRotulo)}</bpmndi:BPMNEdge>`);
    s.push('</bpmndi:BPMNPlane></bpmndi:BPMNDiagram>', '</bpmn:definitions>');
    return s.join('\n');
  }

  const PEDIDO = `Transforme o processo que eu descrever no formato abaixo. Responda só com o texto no formato, sem explicação.

Regras do formato:
- Primeira linha: "processo: nome do processo". Segunda: "início: o que dispara o processo".
- Cada passo em uma linha: "Quem: o que faz". Comece com verbo e use até 60 letras. Se eu disser o tempo, ponha no fim entre parênteses: (15 min), (2 h), (1 dia).
- Decisão é uma pergunta terminada em "?": "Quem: pergunta?". Abaixo, com dois espaços de recuo, "se Sim:" e "se Não:", e os passos de cada caminho com quatro espaços.
- Quando os caminhos se encontram, volte o recuo ao nível da pergunta.
- Para repetir: "volta para: nome exato de um passo anterior", sem o nome da pessoa.
- Para passos simultâneos: "ao mesmo tempo:" e, abaixo, com recuo, uma linha para cada frente.
- Parado esperando: "espera: 2 dias". Para terminar um caminho: "fim: como termina".
- Não invente passo, tempo nem responsável. O que faltar, pergunte antes de escrever.

O processo é este:
`;

  const Mapa = { ler, desenhar, xml, duracao, minutos, PEDIDO };
  if (typeof module !== 'undefined' && module.exports) module.exports = Mapa;
  else globalThis.Mapa = Mapa;
})();
