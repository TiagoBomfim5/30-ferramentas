(function () {
  'use strict';
  // Data aqui é um número inteiro de dias desde 01/01/1970, calculado só com ano, mês e dia. Nenhum objeto Date, nenhum fuso.
  const ANO_MIN = 2003, ANO_MAX = 2099; // a lista nacional em vigor vem da Lei 10.607, de dezembro de 2002
  const SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

  const bissexto = (a) => (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0;
  const diasNoMes = (a, m) => [31, bissexto(a) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];

  /** Ano, mês (1 a 12) e dia viram número de dias. O ano começa em março para o 29 de fevereiro ficar no fim. */
  function dia(a, m, d) {
    const y = m <= 2 ? a - 1 : a, era = Math.floor(y / 400), ae = y - era * 400;
    return era * 146097 + ae * 365 + Math.floor(ae / 4) - Math.floor(ae / 100) + Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1 - 719468;
  }
  function partes(n) {
    const z = n + 719468, era = Math.floor(z / 146097), de = z - era * 146097;
    const ae = Math.floor((de - Math.floor(de / 1460) + Math.floor(de / 36524) - Math.floor(de / 146096)) / 365);
    const da = de - (365 * ae + Math.floor(ae / 4) - Math.floor(ae / 100)), mp = Math.floor((5 * da + 2) / 153);
    const m = mp < 10 ? mp + 3 : mp - 9;
    return { a: ae + era * 400 + (m <= 2 ? 1 : 0), m, d: da - Math.floor((153 * mp + 2) / 5) + 1 };
  }
  const dois = (n) => String(n).padStart(2, '0');
  /** Lê AAAA-MM-DD. Data que não existe, como 31 de fevereiro, vira null. */
  function deIso(t) {
    const r = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(t ?? ''));
    if (!r) return null;
    const [a, m, d] = r.slice(1).map(Number);
    return a >= 1 && m >= 1 && m <= 12 && d >= 1 && d <= diasNoMes(a, m) ? dia(a, m, d) : null;
  }
  const paraIso = (n) => { const p = partes(n); return `${String(p.a).padStart(4, '0')}-${dois(p.m)}-${dois(p.d)}`; };
  const br = (n) => { const p = partes(n); return `${dois(p.d)}/${dois(p.m)}/${p.a}`; };
  const semana = (n) => (((n + 4) % 7) + 7) % 7; // 01/01/1970 foi quinta-feira
  const nomeSemana = (n) => SEMANA[semana(n)];
  const extenso = (n) => { const p = partes(n); return `${nomeSemana(n)}, ${p.d === 1 ? '1º' : p.d} de ${MESES[p.m - 1]} de ${p.a}`; };
  const noAlcance = (n) => { const a = partes(n).a; return a >= ANO_MIN && a <= ANO_MAX; };

  /** Domingo de Páscoa no calendário gregoriano (conta de Meeus, Jones e Butcher). */
  function pascoa(a) {
    const g = a % 19, s = Math.floor(a / 100), r = a % 100;
    const h = (19 * g + s - Math.floor(s / 4) - Math.floor((s - Math.floor((s + 8) / 25) + 1) / 3) + 15) % 30;
    const l = (32 + 2 * (s % 4) + 2 * Math.floor(r / 4) - h - (r % 4)) % 7, m = Math.floor((g + 11 * h + 22 * l) / 451);
    const x = h + l - 7 * m + 114;
    return dia(a, Math.floor(x / 31), (x % 31) + 1);
  }

  const FIXOS = [[1, 1, 'Confraternização Universal'], [4, 21, 'Tiradentes'], [5, 1, 'Dia do Trabalho'], [9, 7, 'Independência'], [10, 12, 'Nossa Senhora Aparecida'],
    [11, 2, 'Finados'], [11, 15, 'Proclamação da República'], [11, 20, 'Zumbi e Consciência Negra', 2024], [12, 25, 'Natal']]; // 20/11: Lei 14.759/2023

  /** Feriados de um ano: [{data, nome, tipo: nacional | facultativo | local}], em ordem. */
  function feriadosDoAno(a, { carnaval = false, corpus = false, locais = [] } = {}) {
    const p = pascoa(a), l = FIXOS.filter((f) => a >= (f[3] || 0)).map(([m, d, nome]) => ({ data: dia(a, m, d), nome, tipo: 'nacional' }));
    l.push({ data: p - 2, nome: 'Sexta-feira Santa', tipo: 'nacional' });
    if (carnaval) l.push({ data: p - 48, nome: 'Carnaval (segunda)', tipo: 'facultativo' }, { data: p - 47, nome: 'Carnaval (terça)', tipo: 'facultativo' });
    if (corpus) l.push({ data: p + 60, nome: 'Corpus Christi', tipo: 'facultativo' });
    for (const f of locais) {
      const n = deIso(f.data);
      if (n === null) continue;
      const q = partes(n);
      if (f.todoAno ? q.d <= diasNoMes(a, q.m) : q.a === a) l.push({ data: dia(a, q.m, q.d), nome: f.nome, tipo: 'local' });
    }
    return l.sort((x, y) => x.data - y.data);
  }

  /** Confere um feriado local antes de guardar. */
  function conferirLocal({ nome, data, todoAno }, outros = []) {
    const n = deIso(data), limpo = String(nome ?? '').trim();
    if (!limpo) return { ok: false, campo: 'nome', motivo: 'Dê um nome ao feriado, como "Aniversário da cidade".' };
    if (n === null || !noAlcance(n)) return { ok: false, campo: 'data', motivo: `Escolha uma data entre ${ANO_MIN} e ${ANO_MAX}.` };
    const p = partes(n), igual = (o) => { const q = partes(deIso(o.data)); return q.d === p.d && q.m === p.m && (o.todoAno || todoAno || q.a === p.a); };
    const rep = outros.find(igual);
    if (rep) return { ok: false, campo: 'data', motivo: `Essa data já está na lista: ${rep.nome}.` };
    return { ok: true, valor: { nome: limpo.slice(0, 60), data, todoAno: !!todoAno } };
  }

  /** Calendário com as escolhas da pessoa. Guarda os feriados de cada ano para não refazer a conta. */
  function criar(opcoes = {}) {
    const anos = new Map();
    const doAno = (a) => { if (!anos.has(a)) { const m = new Map(); for (const f of feriadosDoAno(a, opcoes)) m.set(f.data, m.has(f.data) ? { ...m.get(f.data), nome: m.get(f.data).nome + ' e ' + f.nome } : f); anos.set(a, m); } return anos.get(a); };
    const feriado = (n) => doAno(partes(n).a).get(n) || null;
    const folga = (n) => { const s = semana(n); return s === 0 || (s === 6 && !opcoes.sabado); };
    const util = (n) => !folga(n) && !feriado(n);
    const porque = (n) => { const f = feriado(n); return f ? f.nome : folga(n) ? nomeSemana(n) : ''; };
    const ajustar = (n, modo = 'proximo') => { if (modo === 'nenhum') return n; const passo = modo === 'anterior' ? -1 : 1; while (!util(n)) n += passo; return n; };
    const fora = { ok: false, campo: 'data', motivo: `A conta sai do período de ${ANO_MIN} a ${ANO_MAX}.` };

    /** Soma (ou volta) dias. O dia de partida não conta, a não ser com contaInicio. */
    function somar({ inicio, quantos, tipo = 'uteis', volta = false, contaInicio = false, modo = 'proximo' }) {
      if (!Number.isInteger(inicio) || !noAlcance(inicio)) return { ok: false, campo: 'inicio', motivo: `Escolha uma data entre ${ANO_MIN} e ${ANO_MAX}.` };
      if (!Number.isInteger(quantos) || quantos < 0 || quantos > 3650) return { ok: false, campo: 'quantos', motivo: 'Use um número inteiro de 0 a 3650.' };
      const passo = volta ? -1 : 1;
      let n = inicio;
      if (tipo === 'corridos') n += passo * Math.max(0, quantos - (contaInicio ? 1 : 0));
      else {
        let faltam = quantos;
        if (contaInicio && faltam > 0 && util(n)) faltam--;
        while (faltam > 0) { n += passo; if (!noAlcance(n)) return fora; if (util(n)) faltam--; }
      }
      const nominal = n;
      n = ajustar(n, modo);
      if (!noAlcance(n) || !noAlcance(nominal)) return fora;
      // O caminho vai da partida ao prazo, nos dois sentidos: o prazo entra e a partida só entra se ela já conta.
      const partida = contaInicio && quantos > 0 ? 1 : 0, caminho = n < inicio ? resumo(n - 1, inicio - 1 + partida) : resumo(inicio - partida, n);
      return { ok: true, inicio, data: n, nominal, mudou: n !== nominal, motivo: n !== nominal ? porque(nominal) : '', ...caminho };
    }

    /** O que existe entre duas datas, sem contar a primeira e contando a última. */
    function resumo(de, ate) {
      const r = { corridos: ate - de, uteis: 0, folgas: 0, feriados: [] };
      for (let n = de + 1; n <= ate; n++) {
        const f = feriado(n);
        if (util(n)) r.uteis++; else if (folga(n)) r.folgas++;
        if (f) r.feriados.push({ ...f, emFolga: folga(n) });
      }
      return r;
    }
    function contar({ inicio, fim, contaInicio = false }) {
      for (const [campo, n] of [['inicio', inicio], ['fim', fim]]) if (!Number.isInteger(n) || !noAlcance(n)) return { ok: false, campo, motivo: `Escolha uma data entre ${ANO_MIN} e ${ANO_MAX}.` };
      if (fim < inicio) return { ok: false, campo: 'fim', motivo: 'A data final vem antes da inicial. Troque as duas.' };
      if (fim - inicio > 3660) return { ok: false, campo: 'fim', motivo: 'Use um período de até 10 anos.' };
      return { ok: true, inicio, fim, ...resumo(contaInicio ? inicio - 1 : inicio, fim) };
    }

    /** Vencimentos mês a mês. Dia 31 em mês curto cai no último dia, e volta a 31 no mês seguinte. */
    function vencimentos({ diaDoMes, ano, mes, quantos, modo = 'proximo' }) {
      if (!Number.isInteger(diaDoMes) || diaDoMes < 1 || diaDoMes > 31) return { ok: false, campo: 'dia', motivo: 'Use um dia de 1 a 31.' };
      if (!Number.isInteger(mes) || mes < 1 || mes > 12 || !Number.isInteger(ano) || ano < ANO_MIN || ano > ANO_MAX) return { ok: false, campo: 'mes', motivo: `Escolha um mês entre ${ANO_MIN} e ${ANO_MAX}.` };
      if (!Number.isInteger(quantos) || quantos < 1 || quantos > 60) return { ok: false, campo: 'vezes', motivo: 'Use de 1 a 60 vencimentos.' };
      const lista = [];
      for (let k = 0; k < quantos; k++) {
        const t = mes - 1 + k, a = ano + Math.floor(t / 12), m = (t % 12) + 1, d = Math.min(diaDoMes, a <= ANO_MAX ? diasNoMes(a, m) : 28), nominal = dia(a, m, d), data = ajustar(nominal, modo);
        if (!noAlcance(nominal) || !noAlcance(data)) return { ...fora, campo: 'vezes' };
        lista.push({ k: k + 1, nominal, data, mudou: data !== nominal, motivo: data !== nominal ? porque(nominal) : '', mesCurto: d < diaDoMes });
      }
      return { ok: true, lista };
    }
    return { feriado, folga, util, porque, ajustar, somar, contar, vencimentos, doAno: (a) => [...doAno(a).values()] };
  }

  /** Semanas de um mês, de domingo a sábado, com null fora do mês. */
  function grade(a, m) {
    const primeiro = dia(a, m, 1), casas = [...Array(semana(primeiro)).fill(null), ...Array.from({ length: diasNoMes(a, m) }, (_, k) => primeiro + k)];
    while (casas.length % 7) casas.push(null);
    return Array.from({ length: casas.length / 7 }, (_, k) => casas.slice(k * 7, k * 7 + 7));
  }

  // ---- arquivo de agenda (iCalendar, RFC 5545) ----
  const octetos = (c) => { const p = c.codePointAt(0); return p < 0x80 ? 1 : p < 0x800 ? 2 : p < 0x10000 ? 3 : 4; };
  /** Linha com mais de 75 octetos continua na de baixo, que começa com espaço. Nunca parte uma letra acentuada ao meio. */
  function dobrar(linha) {
    let saida = '', usados = 0;
    for (const c of linha) {
      const t = octetos(c);
      if (usados + t > 75) { saida += '\r\n '; usados = 1; }
      saida += c;
      usados += t;
    }
    return saida;
  }
  const escapar = (t) => String(t).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');
  const compacta = (n) => paraIso(n).replace(/-/g, '');
  /** Marca curta do texto (FNV-1a), para chaves parecidas ou só com acento não darem o mesmo identificador. */
  const marca = (t) => { let h = 0x811c9dc5; for (const c of t) h = Math.imul(h ^ c.codePointAt(0), 0x01000193) >>> 0; return h.toString(36); };
  /** eventos: [{data, titulo, descricao, chave}]. A agenda troca um evento por outro de mesma chave e data. Dia inteiro: DTEND é o dia seguinte, porque a norma não inclui o fim. carimbo: AAAAMMDDTHHMMSSZ. */
  function ics(eventos, carimbo) {
    if (!/^\d{8}T\d{6}Z$/.test(carimbo)) throw new Error('carimbo inválido');
    if (!eventos.length) throw new Error('sem eventos');
    const l = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//30 ferramentas//Dias uteis//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    for (const e of eventos) {
      const chave = String(e.chave).normalize('NFD').replace(/[^A-Za-z0-9-]/g, '').slice(0, 60) + '-' + marca(String(e.chave));
      l.push('BEGIN:VEVENT', `UID:${chave}-${compacta(e.data)}@dias-uteis.local`, `DTSTAMP:${carimbo}`, `DTSTART;VALUE=DATE:${compacta(e.data)}`, `DTEND;VALUE=DATE:${compacta(e.data + 1)}`, `SUMMARY:${escapar(e.titulo)}`);
      if (e.descricao) l.push(`DESCRIPTION:${escapar(e.descricao)}`);
      l.push('TRANSP:TRANSPARENT', 'END:VEVENT');
    }
    l.push('END:VCALENDAR');
    return l.map(dobrar).join('\r\n') + '\r\n';
  }

  const Prazos = { ANO_MIN, ANO_MAX, SEMANA, MESES, dia, partes, deIso, paraIso, br, semana, nomeSemana, extenso, diasNoMes, pascoa, feriadosDoAno, conferirLocal, criar, grade, dobrar, ics };
  if (typeof module !== 'undefined' && module.exports) module.exports = Prazos; else globalThis.Prazos = Prazos;
})();
