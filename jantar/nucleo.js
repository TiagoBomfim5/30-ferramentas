/* Regras do jantar: entende o que a pessoa escreve, confere cada receita com a despensa, ordena, sorteia e soma compras. Sem tela. */
(function () {
  'use strict';
  const no = typeof require === 'function' && typeof module !== 'undefined';
  const Base = no ? require('./base/base.js') : globalThis.Base;
  const { ING, TROCAS, GRUPOS, ALERGENOS } = no ? require('./despensa.js') : globalThis.Despensa;
  const { LISTA, TIPOS, EQUIP } = no ? require('./receitas.js') : globalThis.Receitas;
  const EVITAR = { carne: 'Carne, frango e peixe', porco: 'Porco', ...ALERGENOS };
  const DESCANSO = 7; // dias sem sugerir de novo o que a pessoa fez

  const existe = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
  const lista = (v) => (Array.isArray(v) ? v : []);
  /** Dia do calendário local como número inteiro, sem hora nem fuso no meio da conta. */
  const diaDe = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  const curto = (id) => { const n = ING[id].n.split(' (')[0]; return n[0].toLowerCase() + n.slice(1); };
  const juntarE = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' e ' + l.at(-1));

  // ---- receitas prontas para uso ----
  const receitas = LISTA.map((r) => ({
    ...r, id: Base.nomeArquivo(r.nome), eq: r.eq.split(',').filter((e) => e !== 'nenhuma'),
    ing: r.ing.split(',').map((t) => {
      const m = /^\s*(\w+)([?!]?)((?:~\w+)*)([?!]?)\s+(\d*\.?\d+)\s*$/.exec(t);
      if (!m) throw new Error(`Ingrediente mal escrito em "${r.nome}": ${t}`);
      const marca = m[2] + m[4];
      return { id: m[1], q: Number(m[5]), op: marca.includes('?'), trava: marca.includes('!'), alt: m[3].split('~').filter(Boolean) };
    }),
  }));
  const porId = Object.fromEntries(receitas.map((r) => [r.id, r]));

  // ---- entender o que a pessoa escreveu ----
  const chato = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const singular = (s) => s.split(' ').map((p) => (p.length < 4 ? p : p.replace(/oes$|aes$/, 'ao').replace(/([rz])es$/, '$1').replace(/ns$/, 'm').replace(/s$/, ''))).join(' ');
  const nomes = new Map(), frases = [];
  for (const pronto of [true, false]) for (const [id, d] of Object.entries(ING)) {
    if (d.sempre) continue;
    for (const s of pronto ? [d.n.split(' (')[0], d.n] : [d.pl, ...d.s]) {
      const c = singular(chato(s));
      if (c && !nomes.has(c)) { nomes.set(c, id); frases.push([c, id]); }
    }
  }
  const nomeCerto = { arroz: 'arroz', feijao: 'feijao', frango: 'frango', peixe: 'peixe', queijo: 'queijo' };
  for (const [k, v] of Object.entries(nomeCerto)) nomes.set(k, v);
  // Linguiça fresca é carne crua e calabresa costuma vir cozida: trocar uma pela outra calado seria perigoso.
  const AMBIGUOS = { linguica: ['calabresa', 'linguica'] };
  nomes.delete('linguica');
  function distancia(a, b) {
    let ant = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) {
      const linha = [i];
      for (let j = 1; j <= b.length; j++) linha[j] = Math.min(ant[j] + 1, linha[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      ant = linha;
    }
    return ant[b.length];
  }
  const RUIDO = /^(?:(?:\d+(?:[.,]\d+)?|meio|meia|duzias?|um|uma|uns|umas|dois|duas|tres|resto|sobra|pouco|bastante|kg|quilos?|g|gramas?|ml|litros?|latas?|pacotes?|caixas?|caixinhas?|macos?|pes?|cabecas?|potes?|tenho|tem|so|de|do|da|e) )+/;
  function umNome(bruto) {
    const t = singular(chato(bruto)), semRuido = singular(chato(bruto).replace(RUIDO, ''));
    return nomes.get(t) || nomes.get(semRuido) || null;
  }
  /** "2 ovos, aipim e jerimum" vira { achados: ids, duvidas: [{texto, talvez: ids}] }. Palavra desconhecida nunca vira ingrediente calada. */
  function reconhecer(texto) {
    const achados = [], duvidas = [];
    const por = (id) => { if (!achados.includes(id)) achados.push(id); };
    for (const parte of String(texto ?? '').split(/[,;\n\r.]+|\s\+\s/)) {
      if (!chato(parte)) continue;
      const inteiro = umNome(parte);
      if (inteiro) { por(inteiro); continue; }
      for (const pedaco of parte.split(/\s+(?:e|com)\s+/i)) {
        if (!chato(pedaco)) continue;
        const id = umNome(pedaco);
        if (id) { por(id); continue; }
        const so = singular(chato(pedaco).replace(RUIDO, ''));
        if (existe(AMBIGUOS, so)) { duvidas.push({ texto: so === 'linguica' ? 'linguiça' : so, talvez: AMBIGUOS[so], qual: true }); continue; }
        // sem vírgula ("ovo tomate arroz"): lê a maior sequência conhecida de cada vez
        const p = singular(chato(pedaco).replace(RUIDO, '')).split(' '), soltos = [], resto = [];
        let ligado = false, colado = -1;
        for (let i = 0; i < p.length;) {
          let n = Math.min(4, p.length - i);
          while (n && !nomes.has(p.slice(i, i + n).join(' '))) n--;
          if (n) { // "pão de queijo" e "farinha de milho" são outra coisa, não dois ingredientes
            if (i > 1 && /^d[aeo]$/.test(p[i - 1]) && resto.at(-1) === p[i - 1] && soltos.length && colado === i - 1) ligado = true;
            soltos.push(nomes.get(p.slice(i, i + n).join(' '))); i += n; colado = i;
          } else resto.push(p[i++]);
        }
        const sobra = resto.filter((x) => !RUIDO.test(x + ' ') && x.length > 1);
        if (soltos.length && !sobra.length && !ligado) soltos.forEach(por);
        else duvidas.push({ texto: pedaco.trim().slice(0, 40), talvez: parecidos(pedaco) });
      }
    }
    return { achados, duvidas };
  }
  function parecidos(texto) {
    const t = singular(chato(texto)), notas = new Map();
    if (t.length < 3) return [];
    for (const [f, id] of frases) {
      const d = distancia(t, f), limite = t.length <= 5 ? 1 : 2;
      const nota = d <= limite ? d : t.split(' ').some((p) => p.length > 3 && f.split(' ').includes(p)) ? 3 : Infinity;
      if (nota < (notas.get(id) ?? Infinity)) notas.set(id, nota);
    }
    return [...notas].filter(([, n]) => n < Infinity).sort((a, b) => a[1] - b[1]).slice(0, 3).map(([id]) => id);
  }
  /** Enquanto a pessoa digita: ingredientes cujo nome ou sinônimo começa assim. */
  function sugerir(pedaco, max = 4) {
    const t = singular(chato(pedaco));
    if (t.length < 2) return [];
    const ids = [];
    for (const teste of [(f) => f.startsWith(t), (f) => f.includes(' ' + t)]) for (const [f, id] of frases) if (teste(f) && !ids.includes(id)) ids.push(id);
    return ids.slice(0, max);
  }

  // ---- uma receita com a despensa desta pessoa ----
  const proibido = (id, evita) => [...evita].some((e) => (e === 'carne' ? ING[id].carne : e === 'porco' ? ING[id].carne === 'porco' : ING[id].al?.includes(e)));
  /**
   * Confere ingrediente por ingrediente. Devolve null se a receita não serve (a pessoa evita algo sem troca, ou falta a panela).
   * estado: tem | troca (usa outro que a pessoa tem) | falta | pula (é opcional e não tem)
   */
  function resolver(rec, c) {
    if (rec.eq.some((e) => c.semEq.has(e))) return null;
    const pode = (id) => !proibido(id, c.evita), tem = (id) => ING[id].sempre || c.tem.has(id) || c.sempre.has(id);
    let min = rec.min;
    const itens = [], eq = [...rec.eq];
    for (const g of rec.ing) {
      const trocas = TROCAS.filter((t) => t.falta === g.id && (g.alt.includes(t.usa) || (t.auto && !g.trava)) && pode(t.usa) && !(t.eq && c.semEq.has(t.eq)));
      const usar = (t, estado) => { min += t.min || 0; if (t.eq && !eq.includes(t.eq)) eq.push(t.eq); itens.push({ orig: g.id, id: t.usa, q: g.q * (t.x || 1), op: g.op, estado, troca: t }); };
      const direto = pode(g.id), troca = trocas.find((t) => tem(t.usa));
      if (direto && tem(g.id)) itens.push({ orig: g.id, id: g.id, q: g.q, op: g.op, estado: 'tem' });
      else if (troca) usar(troca, 'troca');
      else if (g.op) itens.push({ orig: g.id, id: g.id, q: g.q, op: true, estado: 'pula', evita: !direto });
      else {
        // "arroz pronto" não se compra: quem não tem nenhum dos dois precisa de arroz.
        const cru = g.id === 'arrozpronto' && trocas.find((t) => t.usa === 'arroz');
        if (direto && !cru) itens.push({ orig: g.id, id: g.id, q: g.q, op: false, estado: 'falta' });
        else if (cru || trocas[0]) usar(cru || trocas[0], 'falta');
        else return null;
      }
    }
    const usados = itens.filter((i) => i.estado !== 'pula').map((i) => i.id);
    const de = (campo) => Object.keys(ALERGENOS).filter((a) => usados.some((id) => ING[id][campo]?.includes(a)));
    const contem = de('al');
    return {
      rec, itens, min, eq, usados, contem, podeTer: de('pode').filter((a) => !contem.includes(a)),
      faltam: itens.filter((i) => i.estado === 'falta'), trocas: itens.filter((i) => i.estado === 'troca'), trocasVisiveis: itens.filter((i) => i.estado === 'troca' && !(['azeite', 'oleo'].includes(i.orig) && ['azeite', 'oleo'].includes(i.id))),
      rotulo: usados.filter((id) => ING[id].pode?.some((a) => c.evita.has(a))),
      logo: [...new Set(usados.filter((id) => c.logo.has(id)))], marcados: [...new Set(usados.filter((id) => c.tem.has(id) && !c.sempre.has(id)))],
    };
  }

  /** Junta o que está guardado com o dia de hoje no formato que as contas usam. */
  function contexto(e, hoje) {
    const p = e.prefs;
    return { tem: new Set(Object.keys(e.tem)), sempre: new Set(e.sempre), logo: new Set(e.logo.filter((id) => existe(e.tem, id) || e.sempre.includes(id))), evita: new Set(p.evita), semEq: new Set(p.semEq), tempo: p.tempo, tipo: p.tipo, fiz: e.fiz, escondidas: new Set(e.escondidas), semana: new Set(e.semana.filter((s) => !s.feito).map((s) => s.id)), hoje };
  }
  const ultimaVez = (id, fiz) => fiz.reduce((m, f) => (f.id === id && f.dia > m ? f.dia : m), -Infinity);
  /** Número fixo entre 0 e 1 para cada receita em cada dia: a ordem dos empates muda de um dia para o outro. */
  function giro(id, dia) {
    let h = 2166136261 ^ dia;
    for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
  }
  function pontuar(r, c) {
    const dias = c.hoje - ultimaVez(r.rec.id, c.fiz), recente = dias >= 0 && dias <= DESCANSO;
    r.dias = Number.isFinite(dias) ? dias : null;
    r.recente = recente;
    r.nota = r.logo.length * 100 - r.trocas.filter((t) => c.logo.has(t.id)).length * 45 + (c.semana.has(r.rec.id) ? 60 : 0) - (recente ? 300 : 0) + Math.min(5, r.marcados.length) * 5 - r.trocas.length * 5 - r.min / 4 + giro(r.rec.id, c.hoje) * 8;
    r.motivo = r.logo.length ? `Usa ${juntarE(r.logo.map(curto))}, que ${r.logo.length > 1 ? 'vão' : 'vai'} estragar logo`
      : recente ? `Você fez ${quando(dias)}, por isso está no fim`
      : c.semana.has(r.rec.id) ? 'Está na sua semana'
      : r.marcados.length ? `Usa ${r.marcados.length > 3 ? `${r.marcados.length} coisas que você marcou: ` : ''}${juntarE(r.marcados.slice(0, 3).map(curto))}${r.marcados.length > 3 ? '...' : ''}` : 'Só com o que você sempre tem';
    return r;
  }
  const quando = (d) => (d <= 0 ? 'hoje' : d === 1 ? 'ontem' : `há ${d} dias`);
  function listar(c) {
    const tudo = receitas.filter((r) => !c.escondidas.has(r.id) && (!c.tipo || r.tipo === c.tipo)).map((r) => resolver(r, c)).filter((r) => r && (!c.tempo || r.min <= c.tempo)).map((r) => pontuar(r, c)).sort((a, b) => b.nota - a.nota);
    const n = (r) => new Set(r.faltam.map((i) => i.id)).size;
    return { agora: tudo.filter((r) => n(r) === 0), falta1: tudo.filter((r) => n(r) === 1), falta2: tudo.filter((r) => n(r) === 2), total: tudo.length };
  }
  /** O ingrediente que, sozinho, libera mais receitas de "falta só 1". */
  function maisUtil(falta1) {
    const conta = {};
    for (const r of falta1) conta[r.faltam[0].id] = (conta[r.faltam[0].id] || 0) + 1;
    const [id, n] = Object.entries(conta).sort((a, b) => b[1] - a[1])[0] || [];
    return id && n > 1 ? { id, n } : null;
  }

  /** Sorteia entre as boas. Fora: as feitas nos últimos dias e as que já saíram hoje. Se todas saíram, recomeça e avisa. */
  function decidir(agora, sairam, rnd = Math.random) {
    const novas = agora.filter((r) => !r.recente);
    const base = novas.length ? novas : agora;
    if (!base.length) return null;
    let pool = base.filter((r) => !sairam.includes(r.rec.id)), recomecou = false;
    if (!pool.length) { pool = base; recomecou = true; if (pool.length > 1) pool = pool.filter((r) => r.rec.id !== sairam.at(-1)); }
    const urgentes = pool.filter((r) => r.logo.length);
    pool = (urgentes.length ? urgentes : pool).slice(0, 10);
    return { r: pool[Math.min(pool.length - 1, Math.floor(rnd() * pool.length))], recomecou, soRecentes: !novas.length, entre: pool.length };
  }

  // ---- semana e compras ----
  const familia = (r) => r.usados.map((id) => ING[id].carne).find(Boolean) || (r.usados.includes('ovo') ? 'ovo' : 'legumes');
  /** Completa até n jantares variando a base e comprando pouco. Mantém os já escolhidos. */
  function montarSemana(c, n, jaTem = [], rnd = Math.random) {
    const op = receitas.filter((r) => !c.escondidas.has(r.id)).map((r) => resolver(r, c)).filter((r) => r && (!c.tempo || r.min <= c.tempo)).map((r) => pontuar(r, c));
    const sorte = Object.fromEntries(op.map((r) => [r.rec.id, rnd() * 12]));
    const escolhidas = jaTem.map((id) => op.find((r) => r.rec.id === id)).filter(Boolean), ids = [...jaTem];
    while (ids.length < n) {
      const compras = new Set(escolhidas.flatMap((r) => r.faltam.map((i) => i.id))), fam = escolhidas.map(familia), logoJa = new Set(escolhidas.flatMap((r) => r.logo));
      let melhor = null, nota = -Infinity;
      for (const r of op) {
        if (ids.includes(r.rec.id)) continue;
        const f = familia(r), tipo = r.rec.tipo, iguais = escolhidas.filter((x) => x.rec.tipo === tipo).length;
        const v = sorte[r.rec.id] - (r.recente ? 200 : 0) + r.logo.filter((id) => !logoJa.has(id)).length * 40 - r.faltam.filter((i) => !compras.has(i.id)).length * 7 + r.marcados.length * 2
          - fam.filter((x) => x === f).length * 22 - (fam.at(-1) === f ? 10 : 0) - (tipo !== 'prato' && iguais ? 30 : 0) - r.min / 15;
        if (v > nota) { nota = v; melhor = r; }
      }
      if (!melhor) break;
      escolhidas.push(melhor);
      ids.push(melhor.rec.id);
    }
    return ids;
  }
  const comprado = (id, q) => { const [outro, x] = ING[id].compra || [id, 1]; return [outro, q * x]; };
  const nomeCompra = (id) => ({ arroz: 'Arroz', feijaocru: 'Feijão' }[id] || ING[id].n);
  /** Soma por ingrediente: o que falta e o que sai da despensa. itens: [{ r: resultado de resolver, pessoas }] */
  function somar(itens) {
    const faltam = new Map(), usa = new Map();
    for (const { r, pessoas } of itens) for (const i of r.itens) {
      if (i.estado === 'pula' || ING[i.id].sempre) continue;
      const falta = i.estado === 'falta', [id, q] = falta ? comprado(i.id, i.q * pessoas) : [i.id, i.q * pessoas], m = falta ? faltam : usa;
      const linha = m.get(id) || { id, q: 0, de: [] };
      linha.q += q;
      if (!linha.de.includes(r.rec.nome)) linha.de.push(r.rec.nome);
      m.set(id, linha);
    }
    return { faltam: [...faltam.values()], usa: [...usa.values()] };
  }
  const dec = (n) => String(Math.round(n * 100) / 100).replace('.', ',');
  const pesoOuVolume = (q, u) => (q >= 1000 ? dec(Math.ceil(q / 100 - 1e-9) / 10) + (u === 'g' ? ' kg' : ' litros').replace('litros', q > 1000 + 1e-9 ? 'litros' : 'litro') : `${q} ${u}`);
  /** Quantidade do jeito que se compra, arredondada para cima. null quando é tempero: basta ter. */
  function quantoComprar(id, q) {
    const d = ING[id];
    if (d.emb) {
      const n = Math.ceil(q / d.emb[0] - 1e-6), medida = d.u === 'g' || d.u === 'ml' ? ` (usa ${pesoOuVolume(Math.ceil(q / 5 - 1e-6) * 5, d.u)})` : '';
      return `${n} ${n > 1 ? d.emb[2] : d.emb[1]}${medida}`;
    }
    if (d.u === 'g' || d.u === 'ml') return pesoOuVolume(Math.ceil(q / 50 - 1e-6) * 50, d.u);
    if (d.u === 'lata') { const n = Math.ceil(q - 1e-6); return `${n} ${n > 1 ? 'latas' : 'lata'}`; }
    if (d.u === 'un') return String(Math.ceil(q - 1e-6));
    return null;
  }
  const paraMercado = (linhas, de) => linhas.map((l) => ({ nome: nomeCompra(l.id), quantidade: quantoComprar(l.id, l.q), de }));
  /** Acrescenta à fila da Lista do mercado. Mandar de novo da mesma origem atualiza a quantidade em vez de repetir. */
  function porNaFila(fila, novos) {
    const chave = (i) => `${chato(i.nome)}|${i.de}`, vai = new Set(novos.map(chave));
    return [...lista(fila).filter((i) => i && typeof i === 'object' && typeof i.nome === 'string' && !vai.has(chave(i))), ...novos];
  }

  // ---- quantidades na receita ----
  const metade = (n) => { const i = Math.floor(n), f = n - i; return f < 0.01 ? String(i) : f === 0.5 ? (i ? `${i} e 1/2` : '1/2') : f === 0.25 ? '1/4' : '3/4'; };
  /** { quanto: '300 g', perto: '2 unidades médias', nome: 'Batata' } */
  function quantidade(id, q) {
    const d = ING[id], nome = d.n.split(' (')[0];
    if (d.u === 'pitada') return { quanto: 'a gosto', nome };
    if (d.u === 'g' || d.u === 'ml') {
      const v = q < 20 ? Math.max(1, Math.round(q)) : Math.round(q / 5) * 5, out = { quanto: pesoOuVolume(v, d.u), nome };
      if (d.med || d.emb) {
        const [cada, um, muitos] = d.med || d.emb, n = Math.round((q / cada) * 2) / 2;
        if (n >= 0.5) out.perto = `${metade(n)} ${n > 1 ? muitos : um}`;
      }
      return out;
    }
    // Inteiro sobe; o resto vai de quarto em quarto até 1 e de meio em meio depois.
    const n = d.inteiro ? Math.ceil(q - 1e-6) : q < 1 ? Math.max(0.25, Math.round(q * 4) / 4) : Math.round(q * 2) / 2;
    if (d.u === 'un') return { quanto: metade(n), nome: n > 1 && d.pl ? d.pl[0].toUpperCase() + d.pl.slice(1) : nome };
    const u = { colher: ['colher de sopa', 'colheres de sopa'], colherinha: ['colher de chá', 'colheres de chá'], dente: ['dente', 'dentes'], folha: ['folha', 'folhas'], fatia: ['fatia', 'fatias'], lata: ['lata', 'latas'] }[d.u];
    return { quanto: `${metade(n)} ${n > 1 ? u[1] : u[0]}`, nome };
  }

  // ---- passos ----
  /** Quebra o texto em pedaços: { t }, { t, ing } ou { t, min }. */
  function partes(texto) {
    const out = [], re = /\{(\w+)(?::([^}]*))?\}|<(\d+)>/g;
    let i = 0, m;
    while ((m = re.exec(texto))) {
      if (m.index > i) out.push({ t: texto.slice(i, m.index) });
      out.push(m[3] ? { t: m[3] === '1' ? '1 minuto' : `${m[3]} minutos`, min: Number(m[3]) } : { t: m[2] || curto(m[1]), ing: m[1] });
      i = re.lastIndex;
    }
    if (i < texto.length) out.push({ t: texto.slice(i) });
    return out;
  }
  /** Passos já com as trocas desta pessoa. Cada um: { partes, itens, avisos, tempos } */
  function passos(r) {
    const antes = r.itens.filter((i) => i.troca?.antes && i.estado !== 'pula').map((i) => i.troca.antes);
    return [...antes.map((t) => [t, true]), ...r.rec.passos.map((t) => [t, false])].map(([texto, extra]) => {
      const itens = [], avisos = [];
      const ps = partes(texto).map((p) => {
        if (!p.ing) return p;
        const i = r.itens.find((x) => x.orig === p.ing);
        if (!i || itens.includes(i)) return p;
        itens.push(i);
        if (i.estado === 'pula') return { ...p, obs: i.evita ? ' (deixe de fora: você não come)' : ' (opcional, pode pular)', pula: true };
        if (!i.troca || extra) return p;
        if (!i.troca.antes && !['azeite', 'oleo', 'manteiga'].includes(i.orig)) avisos.push(i.troca.como);
        return i.troca.antes ? p : { ...p, obs: ` (use ${curto(i.id)})` };
      });
      return { partes: ps, itens: itens.filter((i) => i.estado !== 'pula' && !ING[i.id].sempre || i.id === 'agua'), avisos, tempos: [...new Set(ps.filter((p) => p.min).map((p) => p.min))], extra };
    });
  }
  const levas = (r, pessoas) => (pessoas > 3 && r.rec.eq.includes('frigideira') ? 'Para mais de 3 pessoas, faça na frigideira em levas ou use duas. O tempo total aumenta.' : pessoas > 3 && r.min > 0 && r.rec.eq.length ? 'Para mais de 3 pessoas, conte uns minutos a mais para ferver e dourar.' : null);

  // ---- o que fica guardado ----
  const BASICOS = Object.keys(ING).filter((id) => ING[id].basico);
  const novo = () => ({ v: 1, tem: {}, sempre: [...BASICOS], logo: [], fiz: [], escondidas: [], semana: [], compras: {}, sorteio: { dia: 0, ids: [] }, copia: 0, desde: 0, prefs: { pessoas: 2, tempo: 0, tipo: '', evita: [], semEq: [] } });
  /** Deixa passar só o que a ferramenta entende. Serve para o que veio do navegador e para arquivo trazido. */
  function limpar(x) {
    const e = novo();
    if (!x || typeof x !== 'object' || Array.isArray(x)) return e;
    const dia = (n) => Number.isInteger(n) && n > 0 && n < 60000, unicos = (v, ok) => [...new Set(lista(v).filter(ok))], ing = (id) => existe(ING, id) && !ING[id].sempre, rec = (id) => existe(porId, id);
    const mapa = (v) => Object.fromEntries(Object.entries(v && typeof v === 'object' && !Array.isArray(v) ? v : {}).filter(([k, d]) => ing(k) && dia(d)));
    e.tem = mapa(x.tem);
    e.compras = mapa(x.compras);
    if (Array.isArray(x.sempre)) e.sempre = unicos(x.sempre, ing);
    e.logo = unicos(x.logo, ing);
    e.escondidas = unicos(x.escondidas, rec);
    const visto = new Set();
    e.fiz = lista(x.fiz).filter((f) => f && rec(f.id) && dia(f.dia) && !visto.has(f.id + f.dia) && visto.add(f.id + f.dia)).map((f) => ({ id: f.id, dia: f.dia })).sort((a, b) => a.dia - b.dia).slice(-3000);
    const s = new Set();
    e.semana = lista(x.semana).filter((i) => i && rec(i.id) && !s.has(i.id) && s.add(i.id)).slice(0, 7).map((i) => ({ id: i.id, feito: i.feito === true }));
    if (x.sorteio && dia(x.sorteio.dia)) e.sorteio = { dia: x.sorteio.dia, ids: unicos(x.sorteio.ids, rec) };
    for (const k of ['copia', 'desde']) if (dia(x[k])) e[k] = x[k];
    const p = x.prefs && typeof x.prefs === 'object' ? x.prefs : {};
    if (Number.isInteger(p.pessoas) && p.pessoas >= 1 && p.pessoas <= 6) e.prefs.pessoas = p.pessoas;
    if ([15, 30, 45].includes(p.tempo)) e.prefs.tempo = p.tempo;
    if (existe(TIPOS, p.tipo)) e.prefs.tipo = p.tipo;
    e.prefs.evita = unicos(p.evita, (k) => existe(EVITAR, k));
    e.prefs.semEq = unicos(p.semEq, (k) => existe(EQUIP, k) && k !== 'nenhuma');
    return e;
  }
  const temAlgo = (e) => Object.keys(e.tem).length + e.fiz.length + e.semana.length + e.escondidas.length > 0;
  /** Lê uma cópia. Devolve { ok, dados } ou { ok: false, motivo }. */
  function lerCopia(texto) {
    let x;
    try { x = JSON.parse(texto); } catch { return { ok: false, motivo: 'Este arquivo não abriu. Escolha o arquivo .json que você baixou aqui.' }; }
    if (!x || x.ferramenta !== 'jantar' || !x.dados || typeof x.dados !== 'object') return { ok: false, motivo: 'Este arquivo não é uma cópia de "O que tem pra jantar?".' };
    if (x.dados.v !== 1) return { ok: false, motivo: 'Esta cópia é de uma versão que esta página não conhece. Atualize a página e tente de novo.' };
    const dados = limpar(x.dados);
    return temAlgo(dados) || lista(x.dados.sempre).length ? { ok: true, dados } : { ok: false, motivo: 'A cópia abriu, mas está vazia. Nada foi mudado.' };
  }
  const fazerCopia = (e) => JSON.stringify({ ferramenta: 'jantar', dados: e }, null, 1);
  /** Soma a cópia ao que existe. O que é só preferência continua como está. */
  function juntar(atual, outro) {
    const e = limpar(atual);
    for (const [id, d] of Object.entries(outro.tem)) e.tem[id] = Math.max(d, e.tem[id] || 0);
    e.logo = [...e.logo, ...outro.logo];
    e.sempre = [...e.sempre, ...outro.sempre];
    e.fiz = [...e.fiz, ...outro.fiz];
    e.escondidas = [...e.escondidas, ...outro.escondidas];
    // Quem evita algo não pode perder o filtro por juntar uma cópia.
    e.prefs.evita = [...e.prefs.evita, ...outro.prefs.evita];
    if (!e.semana.length) e.semana = outro.semana;
    return limpar(e);
  }
  /** Coisas que estragam e foram marcadas há mais dias do que costumam durar. */
  const conferir = (e, hoje) => Object.entries(e.tem).filter(([id, d]) => ING[id].dura && !e.sempre.includes(id) && hoje - d >= ING[id].dura).sort((a, b) => (hoje - b[1]) / ING[b[0]].dura - (hoje - a[1]) / ING[a[0]].dura).map(([id, d]) => ({ id, dias: hoje - d }));
  const pedirCopia = (e, hoje) => e.fiz.length >= 5 && hoje - Math.max(e.copia, e.desde) >= 30;

  /** Despensa inventada do botão "Ver exemplo". */
  function exemplo(hoje) {
    const e = novo();
    for (const [id, atras] of Object.entries({ ovo: 2, frango: 1, arroz: 6, arrozpronto: 1, feijao: 1, macarrao: 9, tomate: 4, abobrinha: 5, cenoura: 3, batata: 4, queijo: 2, molhotomate: 8, requeijao: 3, cheiroverde: 2 })) e.tem[id] = hoje - atras;
    e.logo = ['abobrinha', 'tomate'];
    e.fiz = [{ id: 'estrogonofe-de-frango', dia: hoje - 5 }, { id: 'omelete-de-queijo-e-tomate', dia: hoje - 2 }];
    e.desde = hoje;
    return e;
  }

  const X = { ING, TROCAS, GRUPOS, ALERGENOS, EVITAR, TIPOS, EQUIP, DESCANSO, BASICOS, receitas, porId, diaDe, curto, juntarE, quando, chato, reconhecer, sugerir, parecidos, resolver, contexto, listar, maisUtil, decidir, familia, montarSemana, somar, nomeCompra, quantoComprar, paraMercado, porNaFila, quantidade, partes, passos, levas, novo, limpar, temAlgo, lerCopia, fazerCopia, juntar, conferir, pedirCopia, exemplo };
  if (typeof module !== 'undefined' && module.exports) module.exports = X; else globalThis.Jantar = X;
})();
