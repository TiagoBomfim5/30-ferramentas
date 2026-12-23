/* Dados reais: lê o registro do que aconteceu (CSV de qualquer sistema), mede tempos, caminhos e chegadas, alimenta o processo e desenha o caminho mais comum.
   Tempo sempre em minutos. Os instantes contam a partir de uma segunda-feira 00:00, como no motor. */
(function () {
  'use strict';
  const noNode = typeof module !== 'undefined' && module.exports;
  const usa = { Motor: () => (noNode ? require('./motor.js') : globalThis.Motor), Mapa: () => (noNode ? require('./texto.js') : globalThis.Mapa), Extrair: () => (noNode ? require('./extrair.js') : globalThis.Extrair) };
  const INICIO = '(início)', FIM = '(fim)', SEMANA = 10080;
  const simples = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const limpa = (s) => String(s ?? '').slice(0, 2000).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ').replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '').replace(/\s+/g, ' ').trim().slice(0, 120).replace(/[\ud800-\udbff]$/, '').trim();
  const r6 = (x) => Math.round(x * 1e6) / 1e6;
  const cresce = (a, b) => a - b;
  const quantil = (o, p) => { if (!o.length) return null; const i = (o.length - 1) * p, a = Math.floor(i); return r6(o[a] + (o[Math.min(a + 1, o.length - 1)] - o[a]) * (i - a)); };
  const media = (v) => { if (!v.length) return null; let s = 0; for (const x of v) s += x; return r6(s / v.length); };
  const br = (x, casas = 1) => String(Number(Number(x).toFixed(casas))).replace('.', ',');
  /** Junta problemas iguais: um texto, quantas vezes e a primeira linha. */
  function coletor() {
    const m = new Map();
    return { por(texto, n = null) { const p = m.get(texto); if (p) p.vezes++; else m.set(texto, { n, vezes: 1, texto }); }, lista: () => [...m.values()] };
  }

  // ---------- CSV ----------
  /** Uma passada só, mesmo com aspas que nunca fecham: nesse caso elas passam a valer como texto dali em diante. */
  function separar(t, sep, maximo = Infinity) {
    const reg = [], s = sep.charCodeAt(0);
    let linha = [], i = 0, aspas = true, quebrou = false;
    const N = t.length, fecha = () => { if (linha.length > 1 || linha[0].trim()) reg.push(linha.map((c) => c.trim())); linha = []; };
    while (i <= N && reg.length < maximo) {
      let campo = '';
      if (aspas && t.charCodeAt(i) === 34) {
        const volta = i;
        let j = i + 1, fechou = false;
        for (;;) {
          const k = t.indexOf('"', j);
          if (k < 0) break;
          campo += t.slice(j, k);
          if (t.charCodeAt(k + 1) !== 34) { i = k + 1; fechou = true; break; }
          campo += '"';
          j = k + 2;
        }
        if (!fechou) { aspas = false; quebrou = true; campo = ''; i = volta; }
      }
      let j = i, c;
      while (j < N && (c = t.charCodeAt(j)) !== s && c !== 10 && c !== 13) j++;
      linha.push(campo + t.slice(i, j));
      if (j >= N) { fecha(); break; }
      if (c === s) { i = j + 1; continue; }
      fecha();
      i = c === 13 && t.charCodeAt(j + 1) === 10 ? j + 2 : j + 1;
    }
    return { reg, quebrou };
  }

  // ---------- Datas e números ----------
  const DATA = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?:[\s,T]+(?:[àa]s\s+)?(\d{1,2})[:h](\d{2})(?::(\d{2})(?:[.,](\d{1,9}))?)?(?:\s*([ap])\.?m\.?)?)?$/i;
  const ISO = /^(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})(?:[\sT]+(\d{1,2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,9}))?)?\s*(Z|[+-]\d{2}:?\d{2})?)?$/i;
  const eData = (s) => s.length < 45 && (DATA.test(s) || ISO.test(s));
  /** "1.299,5", "12,5", "12.5". Ponto sozinho com 3 casas é milhar, como na base das ferramentas. */
  function numero(s) {
    if (s.length > 25 || !/^\d[\d.,]*$/.test(s)) return NaN;
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) && s[0] !== '0') return Number(s.replace(/\./g, '').replace(',', '.'));
    return /^\d+([.,]\d+)?$/.test(s) ? Number(s.replace(',', '.')) : NaN;
  }
  const QUINTA = 3 * 1440; // 01/01/1970 foi quinta: somar 3 dias põe a segunda no zero
  function lerData(s, mesAntes, marca) {
    if (s.length > 44) return NaN;
    let m = DATA.exec(s), a, me, d, fuso = null;
    if (m) {
      [d, me] = mesAntes ? [+m[2], +m[1]] : [+m[1], +m[2]];
      a = +m[3] + (m[3].length === 2 ? 2000 : 0);
    } else if ((m = ISO.exec(s))) { a = +m[1]; me = +m[2]; d = +m[3]; fuso = m[8]; } else return NaN;
    let h = +(m[4] || 0);
    if (fuso == null && m[8]) h = (h % 12) + (/p/i.test(m[8]) ? 12 : 0);
    const mi = +(m[5] || 0), sg = +(m[6] || 0);
    if (me < 1 || me > 12 || d < 1 || d > new Date(Date.UTC(a, me, 0)).getUTCDate() || h > 24 || mi > 59 || sg > 60) return NaN;
    if (m[4] != null) marca.hora = true;
    let ms = Date.UTC(a, me - 1, d, h, mi, sg) + (m[7] ? Number('0.' + m[7]) * 1000 : 0);
    if (fuso) { // com fuso escrito, passa para o relógio deste computador
      marca.fuso = true;
      if (!/z/i.test(fuso)) { const x = fuso.replace(':', ''); ms -= (x[0] === '-' ? -1 : 1) * (+x.slice(1, 3) * 60 + +x.slice(3, 5)) * 60000; }
      ms -= new Date(ms).getTimezoneOffset() * 60000;
    }
    return ms / 60000 + QUINTA;
  }
  /** Descobre como as colunas de tempo foram escritas e devolve o leitor de cada célula. */
  function relogio(linhas, colunas, prob) {
    let datas = 0, nums = 0, min = Infinity, max = -Infinity, dia1 = 0, dia2 = 0;
    for (const l of linhas) for (const c of colunas) {
      const s = l[c];
      if (!s) continue;
      const m = s.length < 45 && DATA.exec(s);
      if (m) { datas++; if (+m[1] > dia1) dia1 = +m[1]; if (+m[2] > dia2) dia2 = +m[2]; } else if (eData(s)) datas++;
      else { const v = numero(s); if (Number.isFinite(v)) { nums++; if (v < min) min = v; if (v > max) max = v; } }
    }
    if (nums > datas) {
      const desde = (f) => { prob.por('As horas vieram como número de data de sistema. Converti para data; confira o período.'); return { eData: true, marca: { hora: true }, ler: f }; };
      const v = (s) => { const x = numero(s); return Number.isFinite(x) ? x : NaN; };
      const local = (ms) => (ms - new Date(ms).getTimezoneOffset() * 60000) / 60000 + QUINTA;
      if (min >= 36526 && max < 54789) return desde((s) => (v(s) - 25569) * 1440 + QUINTA); // data do Excel, de 2000 a 2050
      if (min >= 9e8 && max < 5e9) return desde((s) => local(v(s) * 1000));
      if (min >= 9e11 && max < 5e12) return desde((s) => local(v(s)));
      return { eData: false, marca: { hora: true }, ler: (s) => { const x = v(s); return x <= 1e8 ? x : NaN; } };
    }
    const marca = { hora: false, fuso: false }, mesAntes = dia2 > 12 && dia1 <= 12;
    if (mesAntes) prob.por('As datas vieram com o mês antes do dia. Li assim; confira o período.');
    return { eData: true, marca, ler: (s) => lerData(s, mesAntes, marca) };
  }
  const p2 = (n) => String(n).padStart(2, '0');
  function escrito(t, eData) {
    if (t == null || !Number.isFinite(t)) return '';
    if (!eData) return 'minuto ' + br(t, 1);
    const d = new Date(Math.round((t - QUINTA) * 60000));
    return `${p2(d.getUTCDate())}/${p2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`;
  }

  // ---------- Ler ----------
  const NOMES = {
    caso: [[/\b(caso|case)\b/, 4], [/\b(pedido|protocolo|ticket|chamado|processo|ordem|os|contrato|venda|order|nf|nota)\b/, 3], [/\b(id|numero|n|no|codigo|cod|matricula)\b/, 2]],
    atividade: [[/\b(atividade|activity|etapa|tarefa|passo|task|step)\b/, 4], [/\b(evento|event|status|fase|operacao|servico|acao|situacao)\b/, 3], [/\b(descricao|nome)\b/, 1.5]],
    inicio: [[/\b(inicio|start|started|comeco|inicial|iniciado|abertura)\b/, 4], [/\b(entrada|begin)\b/, 3], [/\b(data|hora|timestamp|date|time|quando|momento)\b/, 1.5]],
    fim: [[/\b(fim|final|end|ended|termino|conclusao|concluido|encerramento|encerrado|complete|completed|finalizado|finalizacao)\b/, 4], [/\b(saida|fechamento)\b/, 3]],
    pessoa: [[/\b(pessoa|responsavel|resource|recurso|funcionario|colaborador|executor|operador|atendente|quem)\b/, 4], [/\b(usuario|user|setor|equipe|area|departamento|operator|vendedor|tecnico)\b/, 3]],
  };
  function sugerir(colunas, linhas) {
    const passo = Math.max(1, Math.floor(linhas.length / 400)), so = linhas.filter((_, i) => i < 400 || i % passo === 0).slice(0, 900);
    const col = colunas.map((nome, c) => {
      const v = so.map((l) => l[c]).filter(Boolean), n = v.length || 1, dist = new Set(v).size;
      const datas = v.filter(eData).length / n, nums = v.filter((s) => Number.isFinite(numero(s))).length / n;
      return { c, chave: simples(nome.slice(0, 200)).replace(/[^a-z0-9]+/g, ' '), cheia: v.length, dist, parte: dist / n, datas, nums, texto: v.filter((s) => /\p{L}/u.test(s) && !eData(s)).length / n };
    });
    const ponto = (k, x) => { for (const [re, p] of NOMES[k]) if (re.test(x.chave)) return p; return 0; };
    const notas = [];
    for (const x of col) {
      const tempo = x.datas >= 0.5;
      for (const k of ['inicio', 'fim']) { const p = ponto(k, x); if (p && (tempo || (p >= 3 && x.nums >= 0.8))) notas.push([p, k, x.c]); }
      if (tempo || !x.cheia) continue;
      const pc = ponto('caso', x), pa = ponto('atividade', x), pp = ponto('pessoa', x);
      if (pc) notas.push([pc + (x.parte < 1 ? 0.6 : 0), 'caso', x.c]);
      if (pa) notas.push([pa + (x.texto > 0.5 ? 0.6 : 0), 'atividade', x.c]);
      if (pp) notas.push([pp, 'pessoa', x.c]);
      // sem nome que ajude: o caso repete pouco, a atividade é texto que repete muito
      if (x.dist > 1 && x.parte < 1) notas.push([0.5 + x.parte / 2, 'caso', x.c]);
      if (x.dist > 1 && x.texto > 0.5 && x.parte <= 0.5) notas.push([0.6 + (1 - x.parte) / 2, 'atividade', x.c]);
    }
    notas.sort((a, b) => b[0] - a[0] || a[2] - b[2]);
    const s = { caso: null, atividade: null, inicio: null, fim: null, pessoa: null }, usada = new Set();
    for (const [, k, c] of notas) if (s[k] == null && !usada.has(c)) { s[k] = c; usada.add(c); }
    if (s.inicio == null && s.fim == null) {
      const marca = {}, m = (c) => { const v = so.map((l) => lerData(l[c] || '', false, marca)).filter(Number.isFinite); return v.length ? media(v) : Infinity; };
      const livres = col.filter((x) => x.datas >= 0.5 && !usada.has(x.c)).map((x) => [m(x.c), x.c]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      if (livres.length) s.inicio = livres[0][1];
      if (livres.length > 1) s.fim = livres[1][1];
    }
    return s;
  }
  /** Texto do CSV -> colunas (nomes sem repetição), linhas ({ [coluna]: texto }) e o palpite de qual coluna é o quê (nome da coluna, ou null). */
  function ler(textoCsv) {
    const prob = coletor();
    let t = String(textoCsv ?? '').replace(/^\ufeff/, ''), sep = null;
    const dito = /^sep=([^\r\n])\r?\n/i.exec(t.slice(0, 20));
    if (dito) { sep = dito[1]; t = t.slice(dito[0].length); }
    if (!sep) {
      const comeco = t.slice(0, 200000);
      let melhor = 0;
      sep = ';';
      for (const s of [';', '\t', ',', '|']) {
        const { reg } = separar(comeco, s, 40), n = reg.length ? reg[0].length : 0, nota = n > 1 ? reg.filter((l) => l.length === n).length / reg.length : 0;
        if (nota > melhor + 1e-9) { melhor = nota; sep = s; }
      }
    }
    const { reg, quebrou } = separar(t, sep);
    if (quebrou) prob.por('Há aspas que abrem e não fecham. Daquele ponto em diante, li as aspas como texto comum.');
    const nada = { caso: null, atividade: null, inicio: null, fim: null, pessoa: null };
    if (!reg.length) { prob.por('O arquivo está vazio.'); return { colunas: [], linhas: [], sugestao: nada, problemas: prob.lista() }; }
    const semTitulo = reg[0].some(eData);
    if (semTitulo) prob.por('A primeira linha já tem dados, sem o nome das colunas. Numerei as colunas.');
    const linhas = semTitulo ? reg : reg.slice(1), usados = new Set(), vez = new Map();
    const colunas = reg[0].map((c, i) => {
      let base = semTitulo ? '' : limpa(c);
      if (!base || base === '__proto__') base = 'Coluna ' + (i + 1);
      let n = base, k = vez.get(base) || 1;
      while (usados.has(n)) n = `${base} ${++k}`;
      vez.set(base, k);
      usados.add(n);
      return n;
    });
    linhas.forEach((l, i) => {
      if (l.length === colunas.length) return;
      prob.por('Linha com número de colunas diferente do cabeçalho. Completei com vazio ou deixei a sobra de fora.', i + (semTitulo ? 1 : 2));
      while (l.length < colunas.length) l.push('');
    });
    const sugestao = { ...nada };
    if (linhas.length) for (const [k, c] of Object.entries(sugerir(colunas, linhas))) if (c != null) sugestao[k] = colunas[c];
    if (!linhas.length) prob.por('O arquivo só tem o cabeçalho.');
    else {
      if (sugestao.caso == null) prob.por('Não achei a coluna que identifica cada caso (número do pedido, protocolo). Escolha qual é.');
      if (sugestao.atividade == null) prob.por('Não achei a coluna com o nome da atividade. Escolha qual é.');
      if (sugestao.inicio == null && sugestao.fim == null) prob.por('Não achei coluna com data e hora. Escolha qual é.');
    }
    return { colunas, linhas: linhas.map((l) => { const o = {}; for (let c = 0; c < colunas.length; c++) o[colunas[c]] = l[c]; return o; }), sugestao, problemas: prob.lista() };
  }

  // ---------- Analisar ----------
  /** mapaDeColunas: { caso, atividade, inicio, fim, pessoa }, cada um com o nome da coluna (ou a posição, se as linhas forem listas). */
  function analisar(linhas, mapaDeColunas) {
    const prob = coletor(), L = Array.isArray(linhas) ? linhas : [], m = mapaDeColunas || {};
    const col = (k) => ((Number.isInteger(m[k]) && m[k] >= 0) || (typeof m[k] === 'string' && m[k]) ? m[k] : null);
    const cC = col('caso'), cA = col('atividade'), cI = col('inicio'), cF = col('fim'), cP = col('pessoa');
    const r = { casos: 0, eventos: 0, abertos: 0, periodo: { inicio: '', fim: '', dias: 0 }, atividades: [], transicoes: [], variantes: [], chegada: { intervalosMin: [], porSemana: null, porHora: Array(24).fill(0), porDiaDaSemana: Array(7).fill(0), instantes: [], semHora: false }, ciclo: { media: null, mediana: null, p90: null }, problemas: [] };
    if (cC == null || cA == null) { prob.por('Diga qual coluna identifica o caso e qual tem o nome da atividade.'); r.problemas = prob.lista(); return r; }
    const doTempo = [cI, cF].filter((c) => c != null), rel = relogio(L, doTempo, prob);
    if (!doTempo.length) prob.por('Sem coluna de data e hora, usei a ordem das linhas. Não há tempo nem chegada para medir.');
    else if (cI == null || cF == null) prob.por(`Só há uma coluna de hora. Sem o ${cF == null ? 'fim' : 'início'} de cada atividade não dá para medir a duração dela, só o tempo entre uma e outra.`);

    const casos = new Map(), porCru = new Map(), porChave = new Map(), at = [], repetidas = new Set();
    const atividade = (cru) => { // mesma atividade com maiúscula, acento ou espaço diferente conta como uma só
      let x = porCru.get(cru);
      if (x === undefined) {
        let nome = limpa(cru);
        if (nome === INICIO || nome === FIM) nome = nome.slice(1, -1);
        const k = simples(nome);
        if (!k) x = null;
        else {
          let i = porChave.get(k);
          if (i === undefined) { i = at.length; porChave.set(k, i); at.push({ grafias: new Map(), vezes: 0, inter: [], pessoas: new Map() }); }
          x = { i, nome };
        }
        porCru.set(cru, x);
      }
      return x;
    };
    for (let n = 0; n < L.length; n++) {
      const l = L[n], caso = limpa(l[cC]), a = atividade(String(l[cA] ?? ''));
      if (!caso) { prob.por('Linha sem o número do caso. Ficou de fora.', n + 2); continue; }
      if (!a) { prob.por('Linha sem o nome da atividade. Ficou de fora.', n + 2); continue; }
      const cru = (c) => (c == null ? '' : String(l[c] ?? '').trim());
      const sI = cru(cI), sF = cru(cF);
      let ini = sI ? rel.ler(sI) : NaN, fim = sF ? rel.ler(sF) : NaN;
      if ((sI && Number.isNaN(ini)) || (sF && Number.isNaN(fim))) prob.por('Data ou hora que não entendi. Use dia/mês/ano hora:minuto.', n + 2);
      if (doTempo.length && Number.isNaN(ini) && Number.isNaN(fim)) { prob.por('Linha sem data e hora que sirva. Ficou de fora.', n + 2); continue; }
      if (fim < ini) { prob.por('O fim vem antes do início. Usei só o início.', n + 2); fim = NaN; }
      const pessoa = cP == null ? '' : limpa(l[cP]);
      const igual = `${caso}\u0001${a.i}\u0001${ini}\u0001${fim}\u0001${pessoa}`;
      if (doTempo.length) { if (repetidas.has(igual)) { prob.por('Linha repetida, igual a outra. Contei uma vez só.', n + 2); continue; } repetidas.add(igual); }
      const x = at[a.i];
      x.vezes++;
      x.grafias.set(a.nome, (x.grafias.get(a.nome) || 0) + 1);
      if (pessoa) x.pessoas.set(pessoa, (x.pessoas.get(pessoa) || 0) + 1);
      if (fim >= ini) x.inter.push([r6(ini), r6(fim)]);
      const t = Number.isNaN(ini) ? fim : ini;
      let c = casos.get(caso);
      if (!c) casos.set(caso, (c = []));
      c.push({ a: a.i, t, ini, fim, o: n });
      r.eventos++;
    }
    const comTempo = doTempo.length > 0;
    if (comTempo && rel.eData && r.eventos && !rel.marca.hora) { prob.por('As datas não têm hora. Os tempos só saem em dias inteiros e não dá para ver a hora de pico.'); r.chegada.semHora = true; }
    if (rel.marca.fuso) prob.por('As horas vieram com fuso. Passei para o relógio deste computador.');
    const maisUsada = (g) => { let n = '', q = 0; for (const [k, v] of g) if (v > q) { n = k; q = v; } return n; };
    const nomes = at.map((x) => maisUsada(x.grafias));

    let t0 = Infinity, t1 = -Infinity;
    const lista = [];
    for (const ev of casos.values()) {
      ev.sort((x, y) => (x.t - y.t || (x.fim || 0) - (y.fim || 0) || 0) || x.o - y.o);
      let fim = -Infinity;
      for (const e of ev) { const u = e.fim >= e.t ? e.fim : e.t; if (u > fim) fim = u; }
      const c = { ev, ini: ev[0].t, fim, aberto: false };
      if (c.ini < t0) t0 = c.ini;
      if (fim > t1) t1 = fim;
      lista.push(c);
    }
    r.casos = lista.length;
    if (comTempo && lista.length) {
      r.periodo = { inicio: escrito(t0, rel.eData), fim: escrito(t1, rel.eData), dias: r6((t1 - t0) / 1440) };
      // Parou perto do fim do registro em um passo onde quase ninguém termina: ainda está em andamento.
      const meio = quantil(lista.map((c) => c.fim - c.ini).sort(cresce), 0.5), recente = (c) => t1 - c.fim <= meio, acaba = new Float64Array(at.length), passa = new Float64Array(at.length);
      let velhos = 0;
      for (const c of lista) if (!recente(c)) { velhos++; acaba[c.ev[c.ev.length - 1].a]++; for (const e of c.ev) passa[e.a]++; }
      if (velhos >= 20) for (const c of lista) { const u = c.ev[c.ev.length - 1].a; if (recente(c) && passa[u] && acaba[u] / passa[u] < 0.05) { c.aberto = true; r.abertos++; } }
      if (r.abertos) prob.por(`${r.abertos} ${r.abertos === 1 ? 'caso parece' : 'casos parecem'} ainda em andamento quando o registro acaba. Não entram no tempo total nem nos caminhos.`);
    }

    const N = at.length + 2, pares = new Map(), caminhos = new Map(), ciclos = [];
    const conta = (a, b, espera) => { const k = a * N + b; let p = pares.get(k); if (!p) pares.set(k, (p = { a, b, vezes: 0, e: [] })); p.vezes++; if (espera >= 0) p.e.push(espera); };
    for (const c of lista) {
      const ev = c.ev;
      conta(N - 2, ev[0].a, NaN);
      for (let i = 1; i < ev.length; i++) conta(ev[i - 1].a, ev[i].a, cF == null || cI == null ? ev[i].t - ev[i - 1].t : Math.max(0, ev[i].ini - ev[i - 1].fim));
      if (c.aberto) continue;
      conta(ev[ev.length - 1].a, N - 1, NaN);
      const k = ev.map((e) => e.a).join();
      const v = caminhos.get(k);
      if (v) v.vezes++; else caminhos.set(k, { c: ev.map((e) => e.a), vezes: 1 });
      if (comTempo) ciclos.push(c.fim - c.ini);
    }
    const nomeDe = (i) => (i === N - 2 ? INICIO : i === N - 1 ? FIM : nomes[i]);
    r.atividades = at.map((x, i) => {
      x.inter.sort((a, b) => a[1] - a[0] - (b[1] - b[0]));
      const d = x.inter.map(([a, b]) => r6(b - a));
      return { nome: nomes[i], vezes: x.vezes, duracoes: d, mediana: quantil(d, 0.5), media: media(d), pessoas: [...x.pessoas].map(([nome, vezes]) => ({ nome, vezes })).sort((a, b) => b.vezes - a.vezes), intervalos: x.inter };
    }).sort((a, b) => b.vezes - a.vezes);
    r.transicoes = [...pares.values()].map((p) => ({ de: nomeDe(p.a), para: nomeDe(p.b), vezes: p.vezes, esperaMediana: quantil(p.e.sort(cresce), 0.5) })).sort((a, b) => b.vezes - a.vezes);
    const fechados = r.casos - r.abertos;
    r.variantes = [...caminhos.values()].map((v) => ({ caminho: v.c.map((i) => nomes[i]), vezes: v.vezes, parte: v.vezes / fechados })).sort((a, b) => b.vezes - a.vezes);
    ciclos.sort(cresce);
    r.ciclo = { media: media(ciclos), mediana: quantil(ciclos, 0.5), p90: quantil(ciclos, 0.9) };
    if (comTempo) {
      const ch = r.chegada, v = (ch.instantes = lista.map((c) => r6(c.ini)).sort(cresce));
      for (let i = 1; i < v.length; i++) ch.intervalosMin.push(r6(v[i] - v[i - 1]));
      for (const t of v) { const s = ((t % SEMANA) + SEMANA) % SEMANA; if (rel.marca.hora) ch.porHora[Math.floor((s % 1440) / 60) % 24]++; ch.porDiaDaSemana[Math.min(6, Math.floor(s / 1440))]++; }
      const vao = v.length ? v[v.length - 1] - v[0] : 0;
      // com menos de uma semana de registro, multiplicar inventaria movimento
      if (v.length) ch.porSemana = r6(vao >= SEMANA ? ((v.length - 1) / vao) * SEMANA : v.length);
      if (v.length > 1 && vao < SEMANA) prob.por('O registro cobre menos de uma semana de chegadas. O movimento por semana pode ser maior.');
    }
    r.problemas = prob.lista();
    return r;
  }

  // ---------- Ajustar ----------
  const GRADE = [1440, 60, 30, 15, 10, 5, 1, 1 / 60];
  /** Escolhe a forma de tempo que melhor acompanha as medições (distância de Kolmogorov-Smirnov: a maior diferença entre as duas curvas acumuladas). */
  function ajustar(valores) {
    const todos = Array.isArray(valores) ? valores : [], x = todos.filter((v) => typeof v === 'number' && Number.isFinite(v) && v >= 0).sort(cresce), n = x.length, fora = todos.length - n;
    const nota = fora ? ` ${fora} ${fora === 1 ? 'valor ficou' : 'valores ficaram'} de fora por não ser tempo válido.` : '';
    if (!n) return { sugestao: null, candidatas: [], n: 0, resumo: 'Sem medições para ajustar.' + nota };
    let v = x;
    if (n > 500) { v = []; for (let k = 0; k < 500; k++) { let s = 0; const a = Math.floor((k * n) / 500), b = Math.floor(((k + 1) * n) / 500); for (let i = a; i < b; i++) s += x[i]; v.push(r6(s / (b - a))); } } // média de cada fatia: mantém a média do todo
    const amostra = { tipo: 'amostra', valores: v };
    if (n < 20) return { sugestao: amostra, candidatas: [{ dist: amostra, erro: 0 }], n, resumo: `Só ${n} ${n === 1 ? 'medição' : 'medições'}: é pouco para dizer a forma. Usei as próprias medições; junte pelo menos 20.` + nota };

    const { phi, mediaDe } = usa.Motor(), arr = (y) => Number(y.toPrecision(6));
    let soma = 0, sl = 0;
    for (const y of x) { soma += y; sl += Math.log(y); }
    const med = soma / n, ml = sl / n, min = x[0], max = x[n - 1];
    let q = 0, ql = 0;
    for (const y of x) { q += (y - med) ** 2; ql += (Math.log(y) - ml) ** 2; }
    const dp = Math.sqrt(q / (n - 1));
    const vals = [], ac = [];
    x.forEach((y, i) => { if (i && y === x[i - 1]) ac[ac.length - 1] = (i + 1) / n; else { vals.push(y); ac.push((i + 1) / n); } });
    // Tempo anotado em minuto cheio: compara no meio do passo, senão todo ajuste pareceria ruim.
    const passo = GRADE.find((p) => x.every((y) => Math.abs(y / p - Math.round(y / p)) < 1e-3)) || 0;
    const erro = (F) => {
      let d = 0;
      for (let k = 0; k < vals.length; k++) {
        if (passo) d = Math.max(d, Math.abs(ac[k] - F(vals[k] + passo / 2)), k ? 0 : F(vals[0] - passo / 2));
        else { const f = F(vals[k]); d = Math.max(d, Math.abs(ac[k] - f), Math.abs((k ? ac[k - 1] : 0) - f)); }
      }
      return Math.round(d * 1e4) / 1e4;
    };
    const cand = [], por = (dist, F) => cand.push({ dist, erro: erro(F) });
    const cte = arr(quantil(x, 0.5));
    cand.push({ dist: { tipo: 'constante', valor: cte }, erro: Math.round(Math.max(x.filter((y) => y < cte - 1e-9).length, x.filter((y) => y > cte + 1e-9).length) / n * 1e4) / 1e4 });
    if (max - min > 1e-9) {
      const folga = (max - min) / (n - 1), a = arr(Math.max(0, min - folga)), b = arr(max + folga);
      por({ tipo: 'uniforme', min: a, max: b }, (y) => Math.min(1, Math.max(0, (y - a) / (b - a))));
      // Triangular: a amostra quase nunca toca as pontas; empurra as duas pelo quanto se espera que falte e fecha a moda pela média.
      let ta = min, tb = max, tm = med;
      for (let i = 0; i < 60; i++) {
        tm = Math.min(tb, Math.max(ta, 3 * med - ta - tb));
        const T = tb - ta;
        ta = Math.max(0, min - 0.886 * Math.sqrt((T * (tm - ta)) / n));
        tb = max + 0.886 * Math.sqrt((T * (tb - tm)) / n);
      }
      tm = Math.min(tb, Math.max(ta, 3 * med - ta - tb));
      ta = arr(ta); tb = arr(tb); tm = Math.min(tb, Math.max(ta, arr(tm)));
      por({ tipo: 'triangular', min: ta, moda: tm, max: tb }, (y) => (y <= ta ? 0 : y >= tb ? 1 : y < tm ? (y - ta) ** 2 / ((tb - ta) * (tm - ta)) : 1 - (tb - y) ** 2 / ((tb - ta) * (tb - tm))));
      const e = arr(med), s = arr(dp);
      por({ tipo: 'exponencial', media: e }, (y) => (y <= 0 ? 0 : 1 - Math.exp(-y / e)));
      const corte = phi(-e / s);
      por({ tipo: 'normal', media: e, desvio: s }, (y) => (y < 0 ? 0 : (phi((y - e) / s) - corte) / (1 - corte)));
      if (min > 0) { // a média fica igual à medida, para não mudar a carga do processo
        const s2 = ql / (n - 1), sg = Math.sqrt(s2), mi = Math.log(e) - s2 / 2, desvio = arr(e * Math.sqrt(Math.exp(s2) - 1));
        if (sg > 0 && Number.isFinite(desvio)) por({ tipo: 'lognormal', media: e, desvio }, (y) => (y <= 0 ? 0 : phi((Math.log(y) - mi) / sg)));
      }
    }
    cand.sort((a, b) => a.erro - b.erro);
    const serve = cand.find((c) => Math.abs(mediaDe(c.dist) - med) <= 0.1 * med + 1e-9), teto = Math.max(0.05, 1 / Math.sqrt(n));
    const boa = serve && serve.erro <= teto ? serve : null, melhor = (serve || cand[0]).erro;
    const NOME = { constante: 'o tempo fixo', uniforme: 'a uniforme', triangular: 'a triangular', exponencial: 'a exponencial', normal: 'a normal', lognormal: 'a lognormal' };
    const resumo = (boa
      ? `${n} medições, média de ${br(med)} min. A forma que melhor acompanha é ${NOME[boa.dist.tipo]}, com diferença máxima de ${br(boa.erro * 100)}%.`
      : `${n} medições, média de ${br(med)} min. Nenhuma forma pronta acompanha bem (a melhor erra ${br(melhor * 100)}%). Usei as próprias medições; pode haver dois tipos de caso misturados.`) + nota;
    cand.push({ dist: amostra, erro: 0 });
    return { sugestao: boa ? boa.dist : amostra, candidatas: cand, n, resumo };
  }

  // ---------- Casar nomes ----------
  const LIGA = new Set('o a os as um uma de do da dos das e em no na nos nas ao para pra por com'.split(' ')), FINAL = /^(a|e|o|i|s|r|ar|er|ir|or|as|es|os|am|em|ou|iu|eu)?$/;
  const palavras = (s) => simples(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter((p, i, v) => p && (!LIGA.has(p) || i === v.length - 1)); // no fim do nome é letra de verdade: "Linha A"
  function umErro(a, b) {
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0, j = 0;
    while (i < a.length && a[i] === b[i]) i++;
    while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
    return Math.max(a.length, b.length) - i - j <= 1;
  }
  /** Mesma palavra com outro final (analisa, analisar) ou um erro de digitação. O começo tem de ser igual: aprova não é reprova. */
  function parecida(a, b) {
    if (a === b) return true;
    if (/\d/.test(a + b) || a.slice(0, 3) !== b.slice(0, 3)) return false;
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    if (i >= 3 && FINAL.test(a.slice(i)) && FINAL.test(b.slice(i))) return true;
    return Math.min(a.length, b.length) >= 7 && umErro(a, b);
  }

  // ---------- Aplicar ----------
  /** Percorre o desenho com cada caminho do registro e conta por onde cada desvio saiu. */
  function contarDesvios(grafo, atDe, nosDe, seqs) {
    const nos = grafo.nos.map((n, i) => ({ ...n, i, entra: 0, sai: [], bordas: [], at: atDe.has(n.id) ? atDe.get(n.id) : -1 })), por = new Map(nos.map((n) => [n.id, n]));
    const ouve = new Set((grafo.mensagens || []).map((x) => x.para));
    for (const f of grafo.fluxos) { const a = por.get(f.de), b = por.get(f.para); if (a && b) { a.sai.push({ id: f.id, b }); b.entra++; } }
    for (const n of nos) if (n.tipo === 'borda' && n.interrompe !== false && por.get(n.anexadoA)) por.get(n.anexadoA).bordas.push(n);
    // O subprocesso é atravessado por dentro: entra pelo início dele e, no fim, sai pelas setas do bloco.
    for (const n of nos) {
      const dentro = n.tipo === 'sub' ? nos.filter((x) => x.pai === n.id && x.tipo === 'inicio') : [];
      n.vai = dentro.length ? dentro.map((b) => ({ id: null, b })) : n.sai;
    }
    for (const n of nos) if (n.pai && !n.sai.length && n.tipo !== 'sub' && n.tipo !== 'borda' && por.get(n.pai)) n.vai = por.get(n.pai).sai;
    const ACABOU = -2, eJunta = (n) => n.tipo === 'and' && n.entra > 1, cacheA = new Map();
    /** Encontros que a própria frente de n alcança. Neles, as outras frentes já vêm por conta delas. */
    function daFrente(n) {
      const r = new Set(), visto = new Set([n]), pilha = [n];
      while (pilha.length) {
        const x = pilha.pop();
        if (eJunta(x)) { r.add(x); continue; }
        if (x.at < 0 && (x.tipo === 'xor' || x.tipo === 'or' || x.vai.length < 2)) for (const f of x.vai) if (!visto.has(f.b)) { visto.add(f.b); pilha.push(f.b); }
      }
      return r;
    }
    /** Atividades que podem vir primeiro a partir de n, sem passar por outra medida. Um encontro só é atravessado quando todas as frentes dele podem ser puladas. */
    function alcance(n, semJunta, evita) {
      const k = n.i * 2 + (semJunta ? 1 : 0) + (evita ? evita.i + 1 : 0) * nos.length * 2;
      let r = cacheA.get(k);
      if (r) return r;
      cacheA.set(k, (r = new Set()));
      const visto = new Set([n]), pilha = [n], minhas = semJunta ? null : daFrente(n), chegou = new Map();
      while (pilha.length) {
        const x = pilha.pop();
        if (x === evita) continue;
        if (x.at >= 0) { r.add(x.at); continue; }
        if (semJunta && eJunta(x)) continue;
        if (!x.vai.length) { r.add(ACABOU); continue; }
        for (const f of x.vai) {
          if (visto.has(f.b)) continue;
          if (!semJunta && eJunta(f.b) && !minhas.has(f.b)) { const q = (chegou.get(f.b) || 0) + 1; chegou.set(f.b, q); if (q < f.b.entra) continue; }
          visto.add(f.b);
          pilha.push(f.b);
        }
      }
      return r;
    }
    const cacheE = new Map();
    /** Primeiro ponto por onde todas as saídas empatadas passam antes de chegar na atividade, e os desvios que ficam no meio. */
    function encontro(n, saidas, alvo) {
      const k = n.i + '|' + alvo + '|' + saidas.map((f) => f.b.i).join();
      if (cacheE.has(k)) return cacheE.get(k);
      const anda = (de, sem) => { const v = new Set(), p = [de]; while (p.length) { const x = p.shift(); if (x === sem || x === n || v.has(x)) continue; v.add(x); if (x.at < 0) for (const f of x.vai) p.push(f.b); } return v; };
      const chega = (v) => { for (const x of v) if (alvo === ACABOU ? x.at < 0 && !x.vai.length : x.at === alvo) return true; return false; };
      const r = { no: null, talvez: new Set() };
      for (const c of anda(saidas[0].b, null)) if (saidas.every((f) => !chega(anda(f.b, c)))) { r.no = c; break; }
      for (const f of saidas) for (const x of anda(f.b, r.no)) if (x.tipo === 'xor') r.talvez.add(x.id);
      cacheE.set(k, r);
      return r;
    }
    const conta = new Map(), duvida = new Map(), soma = (m, k, w) => m.set(k, (m.get(k) || 0) + w);
    let fora = 0, total = 0;
    const inicios = nos.filter((n) => n.tipo === 'inicio' && !n.pai && !ouve.has(n.id));
    for (const { s, w } of seqs) {
      const T = s.length, onde = new Map(), dono = [], juntas = new Map();
      s.forEach((a, i) => { if (!onde.has(a)) onde.set(a, []); onde.get(a).push(i); });
      const prox = (a, i) => { if (a === ACABOU) return T; const v = onde.get(a); if (!v) return Infinity; let x = 0, y = v.length; while (x < y) { const m = (x + y) >> 1; if (v[m] <= i) x = m + 1; else y = m; } return x < v.length ? v[x] : Infinity; };
      const cedo = (c, i, menos) => { let k = Infinity; for (const a of c) if (!menos || !menos.has(a)) k = Math.min(k, prox(a, i)); return k; };
      let passos = 0;
      function avancar(n, i, bloco) {
        while (++passos < 5000) {
          if (n.at >= 0) { const k = prox(n.at, i); if (k < T && !dono[k]) dono[k] = { n, bloco }; return; }
          if (eJunta(n)) { // só segue quando todas as frentes chegaram
            const q = (juntas.get(n) || 0) + 1;
            if (q < n.entra) { juntas.set(n, q); return; }
            juntas.delete(n);
            bloco = bloco && bloco.pai;
          }
          n = escolher(n, n.vai, i, bloco);
          if (!n) return;
        }
      }
      /** Devolve o próximo nó, ou null quando a ficha para aqui ou se divide. */
      function escolher(n, saidas, i, bloco) {
        if (!saidas.length) return null;
        if (saidas.length === 1) return saidas[0].b;
        if (n.tipo !== 'xor' && n.tipo !== 'or') {
          const b = { dentro: new Set(), pai: bloco };
          for (const f of saidas) for (const a of alcance(f.b, true, null)) b.dentro.add(a);
          for (const f of saidas) avancar(f.b, i, b);
          return null;
        }
        const ks = saidas.map((f) => (bloco ? Math.min(cedo(alcance(f.b, true, n), i), cedo(alcance(f.b, false, n), i, bloco.dentro)) : cedo(alcance(f.b, false, n), i)));
        const k = Math.min(...ks);
        if (k === Infinity) return null;
        const boas = saidas.filter((_, j) => ks[j] === k);
        if (boas.length > 1 || saidas.some((f) => !alcance(f.b, false, n).size)) soma(duvida, n.id, w);
        else soma(conta, boas[0].id, w);
        if (boas.length === 1) return boas[0].b;
        const e = encontro(n, boas, k === T ? ACABOU : s[k]);
        for (const id of e.talvez) soma(duvida, id, w); // desvios que o caso pode ter visitado sem deixar rastro
        return e.no;
      }
      let partida = null, melhor = Infinity;
      for (const n of inicios) { const k = cedo(alcance(n, false, null), -1); if (k < melhor) { melhor = k; partida = n; } }
      if (partida) avancar(partida, -1, null);
      for (let k = 0; k < T; k++) {
        total += w;
        passos = 0;
        let d = dono[k];
        if (!d) { fora += w; const c = nosDe[s[k]]; if (c.length !== 1) continue; d = { n: por.get(c[0]), bloco: null }; }
        const n = d.n, ate = (x) => cedo(alcance(x, false, null), k);
        if (n.bordas.length) {
          const reto = Math.min(Infinity, ...n.vai.map((f) => ate(f.b))), b = n.bordas.reduce((a, x) => (ate(x) < ate(a) ? x : a));
          if (ate(b) < reto) { avancar(b, k, d.bloco); continue; }
        }
        const x = escolher(n, n.vai, k, d.bloco);
        if (x) avancar(x, k, d.bloco);
      }
    }
    return { conta, duvida, fora, total };
  }

  /** Põe no processo o que o registro mostrou. Não apaga nada: o que não foi medido fica como estava. */
  function aplicar(analise, grafo, dados) {
    const d = JSON.parse(JSON.stringify(dados || {})), avisos = [], avisa = (id, texto) => avisos.push({ id, texto });
    const ats = (analise && analise.atividades) || [], g = { nos: (grafo && grafo.nos) || [], fluxos: (grafo && grafo.fluxos) || [], mensagens: (grafo && grafo.mensagens) || [] };
    const Motor = usa.Motor(), { semTempo } = usa.Extrair(), rot = (n) => `"${n.nome || n.id}"`;
    const tarefas = g.nos.filter((n) => n.tipo === 'tarefa').map((n) => ({ n, p: palavras(semTempo(n.nome)) })), casados = [];

    // 1. nomes: primeiro os iguais, depois os parecidos, um para um
    const atDe = new Map(), nosDe = ats.map(() => []), pAt = ats.map((a) => palavras(semTempo(a.nome))), porNome = new Map(), porComeco = new Map();
    pAt.forEach((p, i) => { const k = p.join(' '); if (k && !porNome.has(k)) porNome.set(k, i); });
    const casa = (t, i, exato) => { atDe.set(t.n.id, i); nosDe[i].push(t.n.id); casados.push({ no: t.n.id, atividade: ats[i].nome, exato }); };
    for (const t of tarefas) { const i = porNome.get(t.p.join(' ')); if (i !== undefined) casa(t, i, true); }
    const indice = (p) => p.length + '|' + (p[0] || '').slice(0, 3);
    pAt.forEach((p, i) => { if (p.length && !nosDe[i].length) { const k = indice(p); if (!porComeco.has(k)) porComeco.set(k, []); porComeco.get(k).push(i); } });
    for (const t of tarefas) if (!atDe.has(t.n.id) && t.p.length) {
      let melhor = -1, nota = -1;
      for (const i of porComeco.get(indice(t.p)) || []) if (!nosDe[i].length && t.p.every((x, k) => parecida(x, pAt[i][k]))) { const q = t.p.filter((x, k) => x === pAt[i][k]).length; if (q > nota) { nota = q; melhor = i; } }
      if (melhor >= 0) casa(t, melhor, false);
    }
    const semPar = { atividades: ats.filter((_, i) => !nosDe[i].length).map((a) => a.nome), nos: tarefas.filter((t) => !atDe.has(t.n.id)).map((t) => t.n.id) };

    // 2. tempo de cada tarefa, descontando a hora fechada de quem faz
    const cals = new Map((d.calendarios || []).map((c) => [c.id, c])), cal = (id) => (cals.has(id) ? Motor.calendario(cals.get(id).faixas) : null), rec = new Map((d.recursos || []).map((r) => [r.id, r]));
    const horario = (e) => {
      if (d.execucao && d.execucao.fimDoTurno === 'termina') return null;
      const rs = (e.recursos || []).map((q) => rec.get(q.id)).filter(Boolean);
      if (!rs.length) return cal(e.calendario);
      if (e.modo === 'qualquer') return rs.every((r) => r.calendario === rs[0].calendario) ? cal(rs[0].calendario) : null;
      return rs.reduce((c, r) => Motor.cruzar(c, cal(r.calendario)), null);
    };
    for (const { n } of tarefas) if (atDe.has(n.id)) {
      const a = ats[atDe.get(n.id)];
      if (!a.duracoes.length) { avisa(n.id, `${rot(n)}: o registro não tem início e fim para medir o tempo. Deixei o tempo como estava.`); continue; }
      const antes = (d.elementos || {})[n.id] || {}, h = horario(antes);
      let fora = 0;
      const v = h && h.total && a.intervalos ? a.intervalos.map(([x, y]) => { const u = r6(h.entre(x, y)); if (y > x && u < 1e-6) { fora++; return r6(y - x); } return u; }) : a.duracoes;
      if (fora > v.length * 0.05) avisa(n.id, `${rot(n)}: ${br((fora / v.length) * 100, 0)}% das vezes foi feita fora do horário cadastrado. Confira o horário da equipe.`);
      const x = ajustar(v);
      if (v.length < 20) avisa(n.id, `${rot(n)}: ${x.resumo}`);
      (d.elementos ??= {})[n.id] = { ...antes, tempo: x.sugestao };
    }

    // 3. chance de cada caminho
    const indiceAt = new Map(ats.map((a, i) => [a.nome, i]));
    const seqs = ((analise && analise.variantes) || []).map((v) => ({ s: v.caminho.map((a) => indiceAt.get(a)).filter((i) => i !== undefined && nosDe[i].length), w: v.vezes })).filter((x) => x.s.length);
    if (seqs.length) {
      const c = contarDesvios(g, atDe, nosDe, seqs);
      if (c.fora > c.total * 0.1) avisa(null, `${br((c.fora / c.total) * 100, 0)}% das atividades do registro aconteceram em ordem que o desenho não prevê. As chances saíram do restante.`);
      for (const n of g.nos) if (n.tipo === 'xor' || n.tipo === 'or') {
        const sai = g.fluxos.filter((f) => f.de === n.id);
        if (sai.length < 2) continue;
        if (n.tipo === 'or') { avisa(n.id, `${rot(n)}: pode seguir por mais de um caminho ao mesmo tempo. Informe as chances à mão.`); continue; }
        const v = sai.map((f) => c.conta.get(f.id) || 0), t = v.reduce((a, b) => a + b, 0), q = c.duvida.get(n.id) || 0;
        if (q > (t + q) * 0.05) { avisa(n.id, `${rot(n)}: o registro não mostra por qual caminho cada caso foi. Informe as chances à mão.`); continue; }
        if (!t) { avisa(n.id, `${rot(n)}: nenhum caso do registro passou por aqui. Deixei as chances como estavam.`); continue; }
        const p = v.map((x) => Math.round((x / t) * 1000)), maior = p.indexOf(Math.max(...p));
        p[maior] += 1000 - p.reduce((a, b) => a + b, 0);
        sai.forEach((f, i) => { (d.fluxos ??= {})[f.id] = { ...(d.fluxos[f.id] || {}), prob: p[i] / 10 }; });
        if (t < 30) avisa(n.id, `${rot(n)}: só ${t} ${t === 1 ? 'passagem' : 'passagens'} no registro. A chance ainda pode mudar bastante.`);
      }
    }

    // 4. chegada
    const ouve = new Set(g.mensagens.map((m) => m.para)), inicios = g.nos.filter((n) => n.tipo === 'inicio' && !n.pai && !ouve.has(n.id)), ch = analise && analise.chegada;
    if (ch && ch.instantes && ch.instantes.length > 1 && ch.instantes[ch.instantes.length - 1] > ch.instantes[0]) {
      if (inicios.length > 1) avisa(null, 'O desenho tem mais de um início e o registro não diz qual foi usado. Informe a chegada à mão.');
      else if (inicios.length) (d.chegadas ??= {})[inicios[0].id] = chegadaDe(ch, d, (d.chegadas || {})[inicios[0].id] || {}, inicios[0].id, avisa);
    }
    return { dados: d, casados, semPar, avisos };
  }

  /** Intervalo entre chegadas no mesmo relógio do motor: só conta hora aberta e, com hora de pico, o relógio anda mais depressa nela. */
  function chegadaDe(ch, d, antes, id, avisa) {
    const Motor = usa.Motor(), t = ch.instantes, r = { ...antes }, cals = (d.calendarios || []).filter((c) => c && Array.isArray(c.faixas));
    let base = cals.find((c) => c.id === antes.calendario);
    if (!base && t.length >= 20 && !ch.semHora) {
      const servem = cals.map((c) => ({ c, k: Motor.calendario(c.faixas) })).filter(({ k }) => k && k.total && t.filter((x) => k.aberto(x)).length >= t.length * 0.95).sort((a, b) => a.k.total - b.k.total);
      if (servem.length) { base = servem[0].c; r.calendario = base.id; avisa(id, `Quase todos os casos chegam dentro do horário "${limpa(base.nome)}". Usei esse horário na chegada.`); }
    }
    const faixas = [];
    for (const [a, b] of base ? base.faixas : [[0, SEMANA]]) for (let m = a; m < b;) { const f = Math.min(b, (Math.floor(m / 60) + 1) * 60); faixas.push([m, f, Math.floor(m / 60) % 24]); m = f; }
    const aberto = Array(24).fill(0), veio = Array(24).fill(0), k0 = base ? Motor.calendario(base.faixas) : null;
    for (const [a, b, h] of faixas) aberto[h] += b - a;
    let n = 0;
    for (const x of t) if (!k0 || k0.aberto(x)) { const h = Math.floor((((x % 1440) + 1440) % 1440) / 60) % 24; if (aberto[h]) { veio[h]++; n++; } }
    const tot = aberto.reduce((a, b) => a + b, 0);
    if (!ch.semHora && n >= 100) { // só usa hora de pico quando a diferença entre as horas é maior que o acaso
      let qui = 0, gl = -1;
      aberto.forEach((m, h) => { if (m) { const e = (n * m) / tot; qui += (veio[h] - e) ** 2 / e; gl++; } });
      if (gl > 0 && qui > gl + 3 * Math.sqrt(2 * gl)) r.porHora = aberto.map((m, h) => (m ? Math.round((veio[h] / m / (n / tot)) * 100) / 100 : 0));
    }
    let k = k0;
    if (Array.isArray(r.porHora) && r.porHora.length === 24) {
      const peso = (h) => Math.max(0, Number(r.porHora[h]) || 0), s = faixas.reduce((a, [x, y, h]) => a + (y - x) * peso(h), 0);
      if (s > 0) k = Motor.calendario(faixas.map(([a, b, h]) => [a, b, (peso(h) * tot) / s]));
    }
    const entre = (a, b) => (k ? k.entre(a, b) : b - a), quando = [], quantos = [];
    for (const x of t) if (quando.length && x === quando[quando.length - 1]) quantos[quantos.length - 1]++; else { quando.push(x); quantos.push(1); }
    const lote = quantos[0], emLote = lote > 1 && !ch.semHora && quantos.filter((q) => q === lote).length >= quantos.length * 0.95, v = emLote ? quando : t;
    if (emLote || antes.juntos > 1) r.juntos = emLote ? lote : 1;
    const total = entre(t[0], t[t.length - 1]);
    if (!(total > 0)) { avisa(id, 'As chegadas do registro caem fora do horário cadastrado. Deixei a chegada como estava.'); return antes; }
    if (ch.semHora) { r.intervalo = { tipo: 'exponencial', media: r6(total / (t.length - 1)) }; avisa(id, 'Sem hora no registro, a chegada saiu só da média de casos por dia.'); return r; }
    const x = ajustar(v.slice(1).map((y, i) => r6(entre(v[i], y))));
    r.intervalo = x.sugestao;
    avisa(id, 'A chegada foi medida pelo começo da primeira atividade. Se há espera antes dela, o caso chegou mais cedo do que isso.');
    if (x.n < 20) avisa(id, 'Chegada: ' + x.resumo);
    const dias = ch.porDiaDaSemana;
    if (!base && t.length >= 50 && dias.some((q) => q < t.length / 70)) avisa(id, 'Em alguns dias da semana quase ninguém chega. Escolha um horário na chegada para a simulação respeitar isso.');
    return r;
  }

  // ---------- Descobrir ----------
  const NAO_CABE = new Error('não cabe');
  /** Divide as sequências em blocos (desvio, sequência, simultâneo, repetição) até sobrar uma atividade por bloco. O bloco sempre aceita todas as sequências dadas. */
  function minerar(entrada) {
    const L = [...new Map(entrada.map((s) => [s.join(), s])).values()], cheias = L.filter((s) => s.length);
    if (!cheias.length) return null;
    if (cheias.length < L.length) { const f = minerar(cheias); return f.t === 'xor' ? { ...f, pula: true } : { t: 'xor', f: [f], pula: true }; }
    const seg = new Map(), S = new Set(), E = new Set();
    for (const s of L) { S.add(s[0]); E.add(s[s.length - 1]); s.forEach((a, i) => { if (!seg.has(a)) seg.set(a, new Set()); if (i) seg.get(s[i - 1]).add(a); }); }
    const A = [...seg.keys()];
    if (A.length === 1) return L.every((s) => s.length === 1) ? { t: 'a', a: A[0] } : { t: 'laco', corpo: { t: 'a', a: A[0] }, refaz: null };
    const grupos = (itens, junta) => { // componentes ligados
      const de = new Map(itens.map((a) => [a, a])), raiz = (a) => { while (de.get(a) !== a) a = de.get(a); return a; };
      for (let i = 0; i < itens.length; i++) for (let j = i + 1; j < itens.length; j++) if (junta(itens[i], itens[j])) de.set(raiz(itens[j]), raiz(itens[i]));
      const m = new Map();
      for (const a of itens) { const r = raiz(a); if (!m.has(r)) m.set(r, new Set()); m.get(r).add(a); }
      return [...m.values()];
    };
    const liga = (a, b) => seg.get(a).has(b), projeta = (g) => L.map((s) => s.filter((a) => g.has(a)));

    let g = grupos(A, (a, b) => liga(a, b) || liga(b, a));
    if (g.length > 1) return { t: 'xor', f: g.map((x) => minerar(L.filter((s) => x.has(s[0])))) };

    const alc = new Map(A.map((a) => { const v = new Set(), p = [a]; while (p.length) for (const b of seg.get(p.pop())) if (!v.has(b)) { v.add(b); p.push(b); } return [a, v]; }));
    g = grupos(A, (a, b) => alc.get(a).has(b) === alc.get(b).has(a));
    if (g.length > 1) { g.sort((x, y) => (alc.get([...x][0]).has([...y][0]) ? -1 : 1)); return { t: 'seq', f: g.map((x) => minerar(projeta(x))) }; }

    g = grupos(A, (a, b) => !(liga(a, b) && liga(b, a)));
    const inteiro = (x) => [...x].some((a) => S.has(a)) && [...x].some((a) => E.has(a)), bons = g.filter(inteiro);
    if (bons.length > 1) { for (const x of g) if (!bons.includes(x)) for (const a of x) bons[0].add(a); return { t: 'and', f: bons.map((x) => minerar(projeta(x))) }; }

    const corpo = new Set([...S, ...E]), volta = [];
    for (const x of grupos(A.filter((a) => !corpo.has(a)), (a, b) => liga(a, b) || liga(b, a))) {
      const so = [...x].every((c) => A.every((b) => x.has(b) || ((!liga(b, c) || E.has(b)) && (!liga(c, b) || S.has(b)))));
      if (so) volta.push(x);
    }
    const naVolta = new Map(volta.flatMap((x, i) => [...x].map((a) => [a, i])));
    const partes = (corta) => { const r = []; for (const s of L) { let p = [s[0]]; for (let i = 1; i < s.length; i++) if (corta(s[i - 1], s[i])) { r.push(p); p = [s[i]]; } else p.push(s[i]); r.push(p); } return r; };
    if (volta.length) {
      const p = partes((a, b) => naVolta.get(a) !== naVolta.get(b)), f = volta.map((_, i) => minerar(p.filter((s) => naVolta.get(s[0]) === i)));
      return { t: 'laco', corpo: minerar(p.filter((s) => !naVolta.has(s[0]))), refaz: f.length > 1 ? { t: 'xor', f } : f[0] };
    }
    const p = partes((a, b) => E.has(a) && S.has(b));
    if (p.length > L.length) return { t: 'laco', corpo: minerar(p), refaz: null };
    throw NAO_CABE;
  }

  const RESERVADA = /^(fim|inicio|comeca|espera|esperar|aguarda|aguardar|volta|vai|ao mesmo tempo|se|senao|processo)\b|^[#*•-]/;
  const PARENTESE = /\s*\(([^()]*\d\s*(?:segundos?|seg|s|minutos?|min|horas?|h|dias?|semanas?)\b[^()]*)\)\s*$/i;
  const tempoEscrito = (m) => (!(m > 0) ? '' : m < 1 ? (Math.round(m * 60) ? ` (${Math.round(m * 60)} s)` : '') : m < 120 ? ` (${br(m)} min)` : m < 2880 ? ` (${br(m / 60)} h)` : ` (${br(m / 1440)} dias)`);

  /** Nomes que o formato de texto aceita, sem repetir. */
  function preparaNomes(ats) {
    const usados = new Set(), { semTempo } = usa.Extrair();
    const unico = (nome) => { let n = nome; for (let k = 2; usados.has(simples(n)); k++) n = `${nome} ${k}`; usados.add(simples(n)); return n; };
    const passo = new Map(ats.map((a) => {
      let n = a.nome;
      for (let x; (x = semTempo(n)) !== n;) n = x;
      while (PARENTESE.test(n)) n = n.replace(PARENTESE, ' $1');
      n = limpa(n).replace(/[?.!:;,\s]+$/, '') || 'Passo sem nome';
      const tot = a.pessoas.reduce((s, p) => s + p.vezes, 0), dono = a.pessoas[0] && a.pessoas[0].vezes >= tot * 0.6 ? a.pessoas[0].nome : '';
      let raia = limpa(dono.replace(/:/g, ' ')).slice(0, 40).trim() || 'Equipe';
      if (RESERVADA.test(simples(raia))) raia = ('Equipe ' + raia).slice(0, 40).trim();
      return [a.nome, { nome: unico(n), raia, tempo: tempoEscrito(a.mediana), misto: !!tot && !dono }];
    }));
    return { passo, unico };
  }
  function escrever(arv, ats) {
    const { passo, unico } = preparaNomes(ats), ctx = { nome: null, raia: null };
    const primeiro = (n) => (n.t === 'a' ? n.a : n.t === 'laco' ? primeiro(n.corpo) : primeiro(n.f[0]));
    const pergunta = (r, t) => { const q = unico(t); return { r, t: `${ctx.raia}: ${q}?`, alvo: q }; };
    // Dentro de "ao mesmo tempo" o leitor puxa os passos para a esquerda, mas não os "se": lá, o "se" fica no recuo da pergunta e os passos ganham folga.
    const recuos = (b, junto) => (junto ? [b, b + 2 + 2 * junto] : [b + 2, b + 4]);
    function bloco(n, b, junto) {
      if (!n) return [];
      if (n.t === 'a') { const p = passo.get(n.a); ctx.nome = p.nome; ctx.raia = p.raia; return [{ r: b, t: `${p.raia}: ${p.nome}${p.tempo}`, alvo: p.nome }]; }
      if (n.t === 'seq') return n.f.flatMap((f) => bloco(f, b, junto));
      if (n.t === 'and') {
        ctx.raia ??= passo.get(primeiro(n)).raia;
        const raia = ctx.raia, r = [{ r: b, t: 'ao mesmo tempo:' }];
        for (const f of n.f) { const l = bloco(f, b + 4, junto + 1); l[0].r = b + 2; r.push(...l); }
        ctx.nome = null; ctx.raia = raia;
        return r;
      }
      if (n.t === 'laco') {
        const l = bloco(n.corpo, b, junto), alvo = l[0].alvo;
        if (!alvo) throw NAO_CABE; // não há como voltar para um "ao mesmo tempo"
        const raia = ctx.raia, q = pergunta(b, `Volta para "${alvo}"`), [rs, rp] = recuos(b, junto);
        l.push(q, { r: rs, t: 'se Sim:' }, ...bloco(n.refaz, rp, junto), { r: rp, t: 'volta para: ' + alvo });
        ctx.nome = null; ctx.raia = raia;
        return l;
      }
      ctx.raia ??= passo.get(primeiro(n)).raia;
      const raia = ctx.raia, [rs, rp] = recuos(b, junto), so = n.f.length === 1;
      const r = [pergunta(b, so ? `Passa por "${passo.get(primeiro(n)).nome}"` : ctx.nome ? `Qual caminho depois de "${ctx.nome}"` : 'Qual é o próximo passo')], rotulos = new Set();
      for (const f of n.f) {
        const nome = passo.get(primeiro(f)).nome.replace(/:/g, ' ').replace(/\s+/g, ' ').trim() || 'Outro';
        let rot = so ? 'Sim' : nome;
        for (let k = 2; rotulos.has(rot); k++) rot = `${nome} ${k}`;
        rotulos.add(rot);
        ctx.nome = null; ctx.raia = raia;
        r.push({ r: rs, t: `se ${rot}:` }, ...bloco(f, rp, junto));
      }
      if (n.pula && !so) r.push({ r: rs, t: 'se Nenhum desses:' });
      ctx.nome = null; ctx.raia = raia;
      return r;
    }
    const texto = ['processo: Processo tirado do registro', ...bloco(arv, 0, 0).map((l) => ' '.repeat(l.r) + l.t)].join('\n');
    if (usa.Mapa().ler(texto).erros.length) throw NAO_CABE;
    return { texto, mistas: [...passo.values()].filter((p) => p.misto).length };
  }

  /** Escreve o processo com os caminhos mais comuns, no formato do texto.js. O que não couber vai para os avisos. */
  function descobrir(analise, op) {
    const pedido = Number(op && op.cobertura), alvo = pedido > 0 && pedido <= 1 ? pedido : 0.8, vs = (analise && analise.variantes) || [], avisos = [], total = vs.reduce((s, v) => s + v.vezes, 0);
    if (!total) return { texto: '', avisos: ['Não há casos no registro para desenhar.'], fora: [], cobertura: 0 };
    const fora = [], MAX_PASSOS = 300, MAX_ATIV = 60, MAX_TENTA = 60, atDe = new Map(analise.atividades.map((a) => [a.nome, a]));
    const tenta = (cs) => {
      const nomes = new Set(cs.flat());
      if (nomes.size > MAX_ATIV || cs.some((c) => c.length > MAX_PASSOS)) return null;
      const num = new Map([...nomes].map((n, i) => [n, i])), lista = [...nomes];
      const troca = (n) => n && { ...n, a: n.t === 'a' ? lista[n.a] : undefined, f: n.f && n.f.map(troca), corpo: n.corpo && troca(n.corpo), refaz: n.refaz && troca(n.refaz) };
      try { return escrever(troca(minerar(cs.map((c) => c.map((x) => num.get(x))))), lista.map((n) => atDe.get(n))); } catch (e) { if (e === NAO_CABE) return null; throw e; }
    };
    const quer = [];
    let soma = 0;
    for (const v of vs) { if (soma >= alvo * total - 1e-9 || quer.length >= MAX_TENTA) break; quer.push(v); soma += v.vezes; }
    const curto = (c) => c.slice(0, 8).join(' > ') + (c.length > 8 ? ' > ...' : ''), casos = (n) => `${n} ${n === 1 ? 'caso' : 'casos'} (${br((n / total) * 100)}%)`;
    let r = tenta(quer.map((v) => v.caminho)), dentro = r ? quer.slice() : [];
    if (!r) for (const v of quer) { // um por um, do mais comum ao mais raro
      const x = tenta([...dentro, v].map((y) => y.caminho));
      if (x) { r = x; dentro.push(v); } else { avisos.push(`${casos(v.vezes)} com um caminho que não dá para desenhar junto dos outros: ${curto(v.caminho)}.`); fora.push({ caminho: v.caminho, vezes: v.vezes }); }
    }
    if (!r) {
      r = tenta([[...new Set(vs[0].caminho)].slice(0, MAX_ATIV)]);
      avisos.push('Os caminhos são grandes ou repetidos demais. Desenhei só a ordem do mais comum, sem as repetições.');
    }
    const coberto = dentro.reduce((s, v) => s + v.vezes, 0), resto = total - quer.reduce((s, v) => s + v.vezes, 0);
    if (resto) { avisos.push(`${casos(resto)} ${resto === 1 ? 'segue outro caminho, menos comum, que ficou' : 'seguem outros caminhos, menos comuns, que ficaram'} fora do desenho.`); for (const v of vs.slice(quer.length)) fora.push({ caminho: v.caminho, vezes: v.vezes }); }
    if (/\?$/m.test(r.texto)) avisos.push('O registro mostra os desvios, mas não o motivo. Troque as perguntas pelo critério de verdade.');
    if (/^\s*ao mesmo tempo:$/m.test(r.texto)) avisos.push('"Ao mesmo tempo" saiu de passos que aparecem em ordem trocada. Confira se são mesmo simultâneos.');
    if (r.mistas) avisos.push(`Em ${r.mistas} ${r.mistas === 1 ? 'passo' : 'passos'}, ninguém faz a maior parte. Pus "Equipe" no lugar da pessoa.`);
    return { texto: r.texto, avisos, fora, cobertura: r6(coberto / total) };
  }

  // ---------- Medições coladas ----------
  const UN = [[/^(semanas?)$/, SEMANA], [/^(dias?|d)$/, 1440], [/^(horas?|hrs?|hs?)$/, 60], [/^(minutos?|mins?|m)$/, 1], [/^(segundos?|segs?|s)$/, 1 / 60]];
  const unidade = (s) => { const u = s && UN.find(([re]) => re.test(s.toLowerCase())); return u ? u[1] : 0; };
  /** "12, 15,5 8min 1h20 00:14:30" -> minutos. Número sem unidade já é minuto. */
  function listarMedicoes(texto) {
    const valores = [], ignorados = [], avisos = [], t = String(texto ?? '');
    const pecas = t.match(/[^\s;|]+|[;|\t\r\n]/g) || [], ignora = (p) => { const x = limpa(p).slice(0, 40); if (x && ignorados.length < 50) ignorados.push(x); };
    let aberta = null; // medida composta em andamento: "1 h 20 min"
    const fecha = () => { if (aberta) valores.push(r6(aberta.v)); aberta = null; };
    for (let i = 0; i < pecas.length; i++) {
      const p = pecas[i].replace(/^[,(["']+|[,)\]"']+$/g, ''), virgula = /,$/.test(pecas[i]);
      if (/^[-*•;|\s]?$/.test(p)) { fecha(); continue; }
      if (p === 'e' && aberta) continue;
      let m = /^(\d{1,4}):([0-5]\d)(?::([0-5]\d)(?:[.,](\d{1,6}))?)?$/.exec(p);
      if (m) {
        fecha();
        valores.push(r6(+m[1] * 60 + +m[2] + (m[3] ? Number(m[3] + '.' + (m[4] || 0)) / 60 : 0)));
        if (!m[3] && !avisos.length) avisos.push(`Li "${p}" como ${+m[1]} h e ${+m[2]} min. Se era minuto e segundo, escreva 00:${p2(+m[1])}:${m[2]}.`);
        continue;
      }
      if (/^\d+(,\d+){2,}$/.test(p) && p.length < 5000) { fecha(); for (const x of p.split(',')) valores.push(Number(x)); continue; }
      // pedaços número+unidade dentro da mesma palavra: 1h20, 1h20min, 1min30s
      const partes = [...p.slice(0, 60).matchAll(/([\d.,]+)([a-zà-ú]*)/gi)];
      if (p.length > 60 || !partes.length || partes.map((x) => x[0]).join('') !== p) { fecha(); ignora(p); continue; }
      const lidas = partes.map(([, n, u]) => ({ n: numero(n), u: unidade(u), cru: u }));
      if (lidas.length === 1 && !lidas[0].cru && unidade((pecas[i + 1] || '').replace(/[,.]$/, ''))) { const s = pecas[++i]; lidas[0].u = unidade(s.replace(/[,.]$/, '')); lidas[0].cru = s; lidas[0].para = /,$/.test(s); }
      let v = 0, ultima = Infinity, ok = true;
      for (const [k, x] of lidas.entries()) {
        const u = x.u || (!x.cru ? (k ? (ultima === 60 ? 1 : ultima === 1 ? 1 / 60 : 0) : 1) : 0); // 1h20: o 20 é minuto; 1min30: o 30 é segundo
        if (!Number.isFinite(x.n) || !u || u >= ultima) { ok = false; break; }
        v += x.n * u;
        ultima = u;
      }
      if (!ok) { fecha(); ignora(p); continue; }
      const comUnidade = !!lidas[lidas.length - 1].u;
      if (aberta && comUnidade && lidas[0].u < aberta.u) { aberta.v += v; aberta.u = ultima; } else { fecha(); aberta = { v, u: ultima }; }
      if (!comUnidade || virgula || lidas[0].para) fecha();
    }
    fecha();
    return { valores, ignorados, avisos };
  }

  const DadosReais = { ler, analisar, ajustar, aplicar, descobrir, listarMedicoes, INICIO, FIM };
  if (noNode) module.exports = DadosReais;
  globalThis.DadosReais = DadosReais;
})();
