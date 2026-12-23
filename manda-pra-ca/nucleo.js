/* Entende uma frase em português e separa em compromisso, tarefa, compra e conta. Sem DOM e sem relógio próprio: "hoje" entra por parâmetro. */
(function () {
  'use strict';
  const Lex = typeof require === 'function' ? require('./lexico.js') : globalThis.Lexico;
  const Base = typeof require === 'function' ? require('./base/base.js') : globalThis.Base;
  const TIPOS = ['compromisso', 'tarefa', 'compra', 'conta'];
  const LIMITE_TEXTO = 6000;

  // ---- datas: sempre 'AAAA-MM-DD', conta em UTC para o horário de verão não mexer no dia ----
  const dois = (n) => String(n).padStart(2, '0');
  const ms = (iso) => Date.parse(iso + 'T00:00:00Z');
  const deMs = (t) => new Date(t).toISOString().slice(0, 10);
  const somar = (iso, n) => deMs(ms(iso) + n * 864e5);
  const semana = (iso) => new Date(ms(iso)).getUTCDay();
  const partes = (iso) => iso.split('-').map(Number);
  const diasNoMes = (a, m) => new Date(Date.UTC(a, m, 0)).getUTCDate();
  const montar = (a, m, d) => (m >= 1 && m <= 12 && d >= 1 && a >= 1900 && a <= 2199 && d <= diasNoMes(a, m) ? `${a}-${dois(m)}-${dois(d)}` : null);
  const dataValida = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && montar(...partes(s)) === s;
  const horaValida = (s) => typeof s === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
  /** Soma meses; dia 31 em mês curto cai no último dia. */
  const somarMeses = (iso, n, diaFixo) => { const [a, m, d] = partes(iso), t = a * 12 + m - 1 + n, a2 = Math.floor(t / 12), m2 = (t % 12) + 1; return montar(a2, m2, Math.min(diaFixo || d, diasNoMes(a2, m2))); };
  const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'], CURTO = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const br = (iso, comAno) => { const [a, m, d] = partes(iso); return `${dois(d)}/${dois(m)}${comAno ? '/' + a : ''}`; };
  /** "hoje", "amanhã", "qui, 24/12"; com ano só quando não é o ano de hoje. */
  function dataCurta(iso, hoje) {
    const n = Math.round((ms(iso) - ms(hoje)) / 864e5);
    return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n === -1 ? 'ontem' : `${CURTO[semana(iso)]}, ${br(iso, iso.slice(0, 4) !== hoje.slice(0, 4) && Math.abs(n) > 180)}`;
  }
  const horaCurta = (h) => (h ? h.replace(/^0(\d)/, '$1').replace(/:00$/, 'h').replace(':', 'h') : '');

  // ---- texto ----
  /** Minúscula e sem acento, com o mesmo comprimento: a posição vale nos dois textos. */
  function plano(t) {
    let s = '';
    for (const c of String(t).split('')) { const d = c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); s += d.length === 1 ? d : c; }
    return s.replace(/[\u2190-\u21ff\u2300-\u27bf\u2b00-\u2bff\ufe0f]|[\ud83c-\ud83e][\udc00-\udfff]/g, (e) => ' '.repeat(e.length)); // figurinha vira espaço
  }
  const limpo = (t, max = 200) => String(t ?? '').normalize('NFC').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max).trim();
  const maiuscula = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);

  // ---- números por extenso ----
  const VAL = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16, dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100, cento: 100, duzentos: 200, trezentos: 300, quatrocentos: 400, quinhentos: 500, seiscentos: 600, setecentos: 700, oitocentos: 800, novecentos: 900, mil: 1000 };
  const PAL = Object.keys(VAL).sort((a, b) => b.length - a.length).join('|');
  const POR_EXTENSO = `(?:${PAL})(?:\\s+(?:e\\s+)?(?:${PAL})){0,9}`;
  /** "cento e vinte e nove e noventa" vira 12990 centavos: quando o número seguinte não cabe na conta, ele é o centavo. null se não fechar. */
  function extenso(s) {
    const w = s.trim().split(/\s+/).filter((x) => x !== 'e');
    let mil = 0, soma = 0, teto = 4, k = 0;
    for (; k < w.length; k++) {
      const v = VAL[w[k]];
      if (v === undefined) return null;
      if (v === 1000) { if (mil || (soma && teto === 4)) return null; mil = (soma || 1) * 1000; soma = 0; teto = 4; continue; }
      const ordem = v >= 100 ? 3 : v >= 20 ? 2 : v >= 10 ? 1.5 : 1;
      if (ordem >= teto || (ordem === 1.5 && teto === 2)) break;
      soma += v;
      teto = ordem === 1.5 || w[k] === 'cem' ? 0 : ordem;
    }
    let c = 0;
    if (k < w.length) { c = extenso(w.slice(k).join(' ')); if (c === null || c % 100 || c < 1000 || c > 9900) return null; c /= 100; }
    return { v: (mil + soma) * 100 + c, partido: k < w.length }.v;
  }
  const inteiro = (s) => { if (/^\d+$/.test(s)) return Number(s); if (s === 'primeiro' || s === '1o') return 1; const v = extenso(s); return v === null || v % 100 ? NaN : v / 100; };
  const centavos = (s) => { const n = /^\d+\.\d{2}$/.test(s) ? Number(s) : Base.numero(s); return Number.isFinite(n) && n < 1e8 ? Math.round(n * 100) : null; };

  // ---- o que se reconhece dentro da frase ----
  const PRE = '(?:\\b(?:ate|para|pra|pro|p/|no|na|nos|nas|em|de|do|da|ja|la pelo|pelo|antes de|antes do|antes da|a partir de|a partir do)\\s+(?:o\\s+|a\\s+)?)?';
  const D31 = '(?:\\d{1,2}|primeiro|trinta e um|vinte e (?:um|dois|tres|quatro|cinco|seis|sete|oito|nove)|' + PAL + ')';
  const DIAS_SEM = '(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:[- ]?feira)?';
  const HW = '(?:vinte e (?:uma?|duas|tres)|uma|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|treze|quatorze|catorze|quinze|dezesseis|dezessete|dezoito|dezenove|vinte)';
  const MW = '(?:meia|quinze|vinte(?: e cinco)?|trinta(?: e cinco)?|quarenta(?: e cinco)?|cinquenta(?: e cinco)?|dez|cinco|[0-5]\\d)';
  const PERIODO = '(?:\\s*,?\\s*(?:da|de|a|na|pela)\\s+(manha|madrugada|tarde|noite)\\b)?';
  const ANTES_H = '(?:\\b(?:ate|as|a|ate as|ate a|antes das|la pelas|pelas|por volta das|para as|pras)\\s+)?';
  const FECHA = /^\s*(?:$|[\n,.;!?()\u0001:-]|(?:e|com|no|na|nos|nas|em|para|pra|pro|de|da|do|la|hoje|amanha|ate|vence|todo|toda|todos|todas|dia|que|tem|tenho|preciso|em ponto|nao)\b)/;
  const NUM_SEM = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };

  /** Acha datas, horas, valores e repetições. Devolve os pedaços e o texto com eles cobertos por \u0001. */
  function reconhecer(f, original, hoje, minutos) {
    const achados = [], [A, M, D] = partes(hoje);
    let m = f;
    const cobrir = (i, n) => { m = m.slice(0, i) + '\u0001'.repeat(n) + m.slice(i + n); };
    function achar(re, fn) {
      const r = new RegExp(re, 'g');
      let x;
      while ((x = r.exec(m))) {
        if (!x[0]) { r.lastIndex++; continue; }
        const v = fn(x);
        if (!v) { r.lastIndex = x.index + Math.max(1, x[0].search(/\s/) + 1); continue; }
        const esq = x[0].length - x[0].trimStart().length, ini = x.index + esq, n = x[0].trim().length;
        achados.push({ ini, fim: ini + n, ...v });
        cobrir(ini, n);
      }
    }
    const data = (iso, motivo, extra) => ({ que: 'data', v: iso, motivo: motivo || null, ...extra });
    const depoisDe = (x) => m.slice(x.index + x[0].length);

    // Endereço de site, e-mail e telefone não são data nem valor.
    achar(/https?:\/\/\S+|www\.\S+|\S+@\S+\.\w+|\(?\b\d{2}\)?\s?9?\d{4}-\d{4}\b|\b9\d{4}-?\d{4}\b/, () => ({ que: 'cru' }));

    // "de 8 em 8 horas" é o intervalo do remédio, não "daqui a 8 horas".
    achar('\\b(?:de\\s+\\w+\\s+em|(?:a\\s+)?cada)\\s+\\w+\\s+(?:horas?|minutos?|hs?|min)\\b', () => ({ que: 'cru' }));

    // "todo primeiro domingo do mês": a repetição daqui não sabe isso; põe a próxima data e avisa.
    achar('\\b(?:tod[oa]\\s+)(primeir[oa]|segund[oa]|terceir[oa]|quart[oa]|ultim[oa])\\s+(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:[- ]feira)?\\s+d[eo]\\s+(?:cada\\s+)?mes\\b', (x) => {
      const w = NUM_SEM[x[2]], n = ['primeir', 'segund', 'terceir', 'quart'].indexOf(x[1].slice(0, -1));
      for (let k = 0; k < 3; k++) {
        const [a, b] = partes(somarMeses(hoje.slice(0, 8) + '01', k, 1)), dias = [];
        for (let d = 1; d <= diasNoMes(a, b); d++) if (semana(montar(a, b, d)) === w) dias.push(montar(a, b, d));
        const dia = n < 0 ? dias[dias.length - 1] : dias[n];
        if (dia >= hoje) return data(dia, `não sei repetir "${x[0].trim()}": pus só a próxima`);
      }
      return null;
    });

    // Repetição
    const diasDe = (s) => { const l = [...s.matchAll(/domingo|segunda|terca|quarta|quinta|sexta|sabado/g)].map((x) => NUM_SEM[x[0]]); return [...new Set(l)].sort(); };
    const mensal = (d) => { if (!(d >= 1 && d <= 31)) return null; let iso = montar(A, M, Math.min(d, diasNoMes(A, M))); if (iso < hoje) iso = somarMeses(`${A}-${dois(M)}-01`, 1, d); return { que: 'repete', v: { freq: 'mes', cada: 1, dia: d }, data: iso }; };
    const semanal = (dias) => { let iso = hoje; while (!dias.includes(semana(iso))) iso = somar(iso, 1); return { que: 'repete', v: { freq: 'semana', cada: 1, dias }, data: iso }; };
    achar(`\\b(?:todo|todos os)\\s+(?:o\\s+)?(?:mes(?:es)?,?\\s+(?:no\\s+)?)?dias?\\s+(${D31})\\b(?:\\s+d[eo]\\s+(?:cada\\s+)?mes)?`, (x) => mensal(inteiro(x[1])));
    achar(`\\bdia\\s+(${D31})\\s+(?:de\\s+)?(?:todo|cada)\\s+(?:o\\s+)?mes\\b`, (x) => mensal(inteiro(x[1])));
    achar('\\b(?:de\\s+)?segunda(?:[- ]feira)?\\s+a\\s+sexta(?:[- ]feira)?\\b', () => semanal([1, 2, 3, 4, 5]));
    achar(`\\b(?:toda|todo|todas as|todos os)\\s+(?:as?\\s+|os?\\s+)?${DIAS_SEM.replace('(', '(?:')}s?(?:(?:\\s*,\\s*|\\s+e\\s+)(?:(?:toda|todo)\\s+|na\\s+|no\\s+|de\\s+)?${DIAS_SEM.replace('(', '(?:')}s?\\b)*`, (x) => semanal(diasDe(x[0])));
    achar('(?:\\b(?:as|aos|nas|nos)\\s+)?\\b(?:segundas|tercas|quartas|quintas|sextas|sabados|domingos)(?:-feiras)?(?:(?:\\s*,\\s*|\\s+e\\s+)(?:segundas|tercas|quartas|quintas|sextas|sabados|domingos)(?:-feiras)?)*\\b', (x) => semanal(diasDe(x[0])));
    achar('\\btodo(?:s os)?\\s+(?:fim|final|fins|finais)\\s+de\\s+semana\\b', () => semanal([0, 6]));
    achar('\\ba cada\\s+(\\d{1,2}|dois|duas|tres|quinze)\\s+(dias|semanas|meses)\\b', (x) => { const n = inteiro(x[1]); return n >= 2 && n <= 90 ? { que: 'repete', v: { freq: { dias: 'dia', semanas: 'semana', meses: 'mes' }[x[2]], cada: n } } : null; });
    achar('\\bde\\s+(\\d{1,2}|quinze|dois|duas|tres)\\s+em\\s+(\\d{1,2}|quinze|dois|duas|tres)\\s+(dias|semanas|meses)\\b', (x) => { const n = inteiro(x[1]); return n >= 2 && n <= 90 && n === inteiro(x[2]) ? { que: 'repete', v: { freq: { dias: 'dia', semanas: 'semana', meses: 'mes' }[x[3]], cada: n } } : null; });
    achar('\\b(dia|semana)\\s+sim,?\\s+(?:e\\s+)?(?:outr[oa]|\\1)\\s+nao\\b', (x) => ({ que: 'repete', v: { freq: x[1], cada: 2 } }));
    achar('\\b(?:todo dia|todos os dias|diariamente|todo santo dia)\\b', () => ({ que: 'repete', v: { freq: 'dia', cada: 1 }, data: hoje }));
    achar('\\b(?:toda semana|todas as semanas|semanalmente)\\b', () => ({ que: 'repete', v: { freq: 'semana', cada: 1 } }));
    achar('\\b(?:todo mes|todos os meses|mensalmente)\\b', () => ({ que: 'repete', v: { freq: 'mes', cada: 1 } }));
    achar('\\b(?:todo ano|todos os anos|anualmente)\\b', () => ({ que: 'repete', v: { freq: 'ano', cada: 1 } }));

    // Valor com marca de dinheiro
    const PV = '(?:\\b(?:no valor de|valor de|valor|total de|total|de|por|deu|custa|custando|sao)\\s+)?';
    const valor = (c, motivo) => (c > 0 && c < 1e10 ? { que: 'valor', v: c, motivo: motivo || null } : null);
    achar(`${PV}r\\$\\s*(\\d[\\d.]*(?:,\\d{1,2}(?!\\d))?)(\\s*mil\\b)?`, (x) => valor(centavos(x[1].replace(/\.$/, '')) * (x[2] ? 1000 : 1)));
    const MOEDA = '(?:reais|real|contos?|pilas?|mangos?)\\b';
    achar(`${PV}\\b(\\d[\\d.]*(?:,\\d{1,2})?)\\s*(mil\\s+(?:e\\s+(${PAL}|\\d{3})\\s+)?)?(?:de\\s+)?${MOEDA}(?:\\s+e\\s+(\\d{1,2}|${POR_EXTENSO})(\\s+centavos)?\\b)?`, (x) => {
      let c = centavos(x[1]); if (c === null) return null;
      if (x[2]) c = c * 1000 + (x[3] ? inteiro(x[3]) * 100 : 0);
      if (!x[4]) return valor(c);
      const cent = inteiro(x[4]);
      return cent > 0 && cent < 100 && (x[5] || (cent >= 10 && FECHA.test(depoisDe(x)))) ? valor(c + cent) : null;
    });
    achar(`${PV}\\b(\\d[\\d.]*(?:,\\d{1,2})?)\\s*(mil\\s+)?${MOEDA}`, (x) => { const c = centavos(x[1]); return c === null ? null : valor(c * (x[2] ? 1000 : 1)); });
    achar(`${PV}\\b(${POR_EXTENSO})\\s+(?:de\\s+)?${MOEDA}(?:\\s+e\\s+(${POR_EXTENSO})\\s+centavos\\b)?`, (x) => { const c = extenso(x[1]), k = x[2] ? inteiro(x[2]) : 0; return c === null || c % 100 || !(k >= 0 && k < 100) ? null : valor(c + k); });
    achar(`${PV}\\b(\\d{1,3}(?:\\.\\d{3})+,\\d{2}|\\d+,\\d{2})(?![\\d%])`, (x) => (/^\s*(kg|quilos?|k|g|gramas?|m|metros?|cm|km|l|litros?|ml)\b/.test(depoisDe(x)) ? null : valor(centavos(x[1]))));

    achar(`\\b(?:no valor de|valor de|valor)\\s+(\\d{2,5})(?![\\w/%]|[.,]\\d)`, (x) => (FECHA.test(depoisDe(x)) ? valor(+x[1] * 100) : null));

    // Data
    achar(`\\b(?:dentro de|daqui a|daqui|em)\\s+(\\d{1,3}|${POR_EXTENSO})\\s+(minutos?|min|horas?|dias?|semanas?|mes|meses)\\b`, (x) => {
      const n = inteiro(x[1]), u = x[2];
      if (!(n >= 1 && n <= 999)) return null;
      if (/^(min|hora)/.test(u)) {
        if (minutos === null) return null;
        const t = minutos + n * (u[0] === 'h' ? 60 : 1);
        return data(somar(hoje, Math.floor(t / 1440)), null, { hora: `${dois(Math.floor((t % 1440) / 60))}:${dois(t % 60)}` });
      }
      return data(u[0] === 'd' ? somar(hoje, n) : u[0] === 's' ? somar(hoje, n * 7) : somarMeses(hoje, n));
    });
    achar(`${PRE}\\bdepois de amanha\\b`, () => data(somar(hoje, 2)));
    achar(`${PRE}\\b(?:amanha|amnh)\\b`, () => data(somar(hoje, 1)));
    achar(`${PRE}\\b(?:hoje|hj)\\b`, () => data(hoje));
    if (/\bvenc(eu|ida|ido|eram)\b/.test(m)) achar(`${PRE}\\b(anteontem|ontem)\\b`, (x) => data(somar(hoje, x[1] === 'ontem' ? -1 : -2)));

    const venceu = /\bvenc(eu|ida|ido|eram)\b/.test(m), mesQueVem = '(?:mes que vem|proximo mes)';
    achar(`${PRE}\\b${mesQueVem},?\\s+(?:no\\s+)?dia\\s+(${D31})\\b`, (x) => { const d = inteiro(x[1]); return d >= 1 && d <= 31 ? data(somarMeses(`${A}-${dois(M)}-01`, 1, d)) : null; });
    achar(`${PRE}\\bdia\\s+(${D31})\\s+(?:do|de)\\s+${mesQueVem}\\b`, (x) => { const d = inteiro(x[1]); return d >= 1 && d <= 31 ? data(somarMeses(`${A}-${dois(M)}-01`, 1, d)) : null; });
    // Dia e mês. Sem ano, é a próxima vez que esse dia chega.
    const diaMes = (d, mes, ano, fala) => {
      if (!(mes >= 1 && mes <= 12) || !(d >= 1 && d <= 31)) return null;
      if (ano) { const iso = montar(ano < 100 ? 2000 + ano : ano, mes, d); return iso ? data(iso) : { que: 'data', v: null, motivo: `${fala} não existe` }; }
      let a = A;
      const este = montar(A, mes, d);
      if (venceu) { if (este && este > hoje) a--; return montar(a, mes, d) ? data(montar(a, mes, d)) : null; }
      if (este && este < hoje) a++; else if (!este && d === 29 && mes === 2) while (!montar(a, 2, 29)) a++;
      const iso = montar(a, mes, d);
      if (!iso) return { que: 'data', v: null, motivo: `${fala} não existe` };
      const passou = este && este < hoje && ms(hoje) - ms(este) < 60 * 864e5;
      return data(iso, passou ? `${fala} já passou, então pus ${a}` : null);
    };
    // "dia 28 a 30", "de 4 a 18 de janeiro": a data é a do começo e o fim vai escrito no nome.
    const ateDia = (ini, d2) => { if (!ini || !ini.v || !(d2 >= 1 && d2 <= 31)) return null; const [a, mm] = partes(ini.v); for (let k = 0; k < 3; k++) { const [a2, m2] = partes(somarMeses(`${a}-${dois(mm)}-01`, k)), iso = montar(a2, m2, d2); if (iso && iso > ini.v) return { ...ini, ateDia: iso }; } return null; };
    const LIGA = '\\s+(?:a|ao|ate|ate o)\\s+(?:o\\s+)?(?:dia\\s+)?', MES = `(${MESES.join('|')})`, semCrase = (x) => !/\s[àÀ]\s/.test(original.slice(x.index, x.index + x[0].length));
    achar(`${PRE}(?:\\bdias?\\s+)?\\b(${D31})(?:\\s+de\\s+${MES})?${LIGA}(${D31})\\s+de\\s+${MES}\\b`, (x) => { const d1 = inteiro(x[1]), d2 = inteiro(x[3]), m2 = MESES.indexOf(x[4]) + 1; return x[2] || d1 < d2 ? ateDia(diaMes(d1, x[2] ? MESES.indexOf(x[2]) + 1 : m2, null, `${d1}/${m2}`), d2) : null; });
    achar(`${PRE}(?:\\bdias?\\s+)?(?<![\\d/])(\\d{1,2})/(\\d{1,2})${LIGA}(\\d{1,2})/(\\d{1,2})(?![\\d/])`, (x) => ateDia(diaMes(+x[1], +x[2], null, `${x[1]}/${x[2]}`), +x[3]));
    achar(`${PRE}(?:\\bdia\\s+)?(?<![\\d/])(?!24/7\\b)(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?(?![\\d/])`, (x) => {
      if (/(parcela|prestacao|cota|parte|pagina)\s+$/.test(m.slice(0, x.index) + (/^\s/.test(x[0]) ? ' ' : '')) || /^\s*(kg|quilo|k|xicara|litro|l|duzia|copo|colher|metro|m|pacote|pote|dose)\b/.test(depoisDe(x))) return null;
      // "sofá 4/10 R$ 230 vence dia 5": com outro dia na mesma linha e o valor ao lado, 4/10 é o número da parcela.
      const linha = m.slice(m.lastIndexOf('\n', x.index) + 1, x.index) + ' ' + depoisDe(x).split('\n')[0];
      if (!x[3] && +x[1] <= +x[2] && /^\s*(?:de\s+)?\u0001/.test(depoisDe(x)) && /\bdia\s+\d/.test(linha)) return null;
      return diaMes(+x[1], +x[2], x[3] && +x[3], x[0].match(/[\d/]+/)[0]);
    });
    achar(`${PRE}(?:\\bdia\\s+)?\\b(1[o\u00ba\u00b0]|${D31})\\s+de\\s+(${MESES.join('|')})\\b(?:\\s+(?:de|do ano de)\\s+(\\d{4}))?`, (x) => diaMes(inteiro(x[1].replace(/[\u00ba\u00b0]/, 'o')), MESES.indexOf(x[2]) + 1, x[3] && +x[3], x[0].replace(new RegExp('^' + PRE), '')));
    const soDia = (d) => {
      if (!(d >= 1 && d <= 31)) return null;
      if (venceu) { let k = 0, iso; do iso = (([a, mm]) => montar(a, mm, d))(partes(somarMeses(`${A}-${dois(M)}-01`, -k++))); while (!iso || iso > hoje); return iso; }
      for (let k = 0; k < 14; k++) { const [a, mm] = partes(somarMeses(`${A}-${dois(M)}-01`, k)), iso = montar(a, mm, d); if (iso && iso >= hoje) return iso; }
      return null;
    };
    const motivoDia = (d, iso) => (iso === hoje && !venceu ? `entendi dia ${d} como hoje` : d > diasNoMes(A, M) && d >= D && !venceu ? `este mês não tem dia ${d}` : null);
    achar(`${PRE}\\bdias\\s+(\\d{1,2})((?:\\s*,\\s*\\d{1,2})*)\\s+e\\s+(\\d{1,2})\\b`, (x) => { const l = [x[1], ...x[2].split(',').filter((s) => s.trim()), x[3]].map((s) => soDia(+s)); return l.every(Boolean) ? data(l[0], null, { mais: l.slice(1) }) : null; });
    achar(`${PRE}\\bdias?\\s+(${D31})${LIGA}(${D31})(?![\\w/:]|,\\d|\\s*(?:h|hs|horas?|da (?:manha|tarde|noite))\\b)`, (x) => { const d = inteiro(x[1]), iso = soDia(d); return iso && semCrase(x) ? ateDia(data(iso, motivoDia(d, iso)), inteiro(x[2])) : null; });
    achar(`${PRE}\\bdia\\s+(1[o\u00ba\u00b0]|${D31})(?![\\w/\u00ba\u00b0]|,\\d)`, (x) => { const d = inteiro(x[1].replace(/[\u00ba\u00b0]/, 'o')), iso = soDia(d); return iso && data(iso, motivoDia(d, iso)); });

    const semQueVem = '(?:semana que vem|proxima semana|outra semana)';
    const segundaQueVem = somar(hoje, ((8 - semana(hoje)) % 7) || 7);
    const nestaSemana = (w) => { const n = (w - semana(hoje) + 7) % 7; return n; };
    const naoEDia = /^\s+(via|vias|dose|doses|parcela|parcelas|vez|opiniao|parte|serie|fase|etapa|chamada|prestacao|cota|guerra|mao|turma|categoria|tentativa|divisao|santa|de cinzas)\b/;
    achar(`${PRE}\\b${DIAS_SEM},?\\s+(?:da|na|de)?\\s*${semQueVem}\\b`, (x) => data(somar(segundaQueVem, (NUM_SEM[x[1]] + 6) % 7)));
    achar(`${PRE}\\b(?:na\\s+)?${semQueVem},?\\s+(?:na|no|de)?\\s*${DIAS_SEM}\\b`, (x) => data(somar(segundaQueVem, (NUM_SEM[x[1]] + 6) % 7)));
    achar(`${PRE}(?:\\b(proxim[ao]|ess[ae]|est[ae]|nest[ae]|ness[ae])\\s+)?\\b${DIAS_SEM}(?:\\s+(que vem|agora))?\\b`, (x) => {
      if (naoEDia.test(depoisDe(x))) return null;
      const w = NUM_SEM[x[2]], n = nestaSemana(w), perto = /ss|st/.test(x[1] || '') || x[3] === 'agora';
      if (n === 0) return perto ? data(hoje) : data(somar(hoje, 7), `hoje é ${SEMANA[w]}: entendi a da semana que vem`, { semana: w });
      if (/^proxim/.test(x[1] || '') || x[3] === 'que vem') return data(somar(hoje, n), `entendi a ${SEMANA[w]} mais perto`.replace(/a (domingo|sábado)/, 'o $1'), { semana: w });
      return data(somar(hoje, n), null, { semana: w });
    });
    // "sab 19h", "3a às 7h30", "qua que vem". "ter", "dom" e "2a" também são outra coisa: só valem com hora, data ou fim de frase atrás.
    achar('\\b(?:de\\s+)?seg(?:unda)?\\s+a\\s+sex(?:ta)?\\b', () => semanal([1, 2, 3, 4, 5]));
    achar(`${PRE}\\b(dom|seg|ter|qua|qui|sex|sab|[2-6][a\u00aa])(?:[- ]?feira|\\.)?(?![\\w\u00aa])(\\s+que vem)?`, (x) => {
      const dep = depoisDe(x), k = x[1], so = x[0].trim() === k, forte = /^\s*,?\s*(?:$|\n|[,;!?)]|\u0001|\d{1,2}(?:\s*h|:\d)|(?:as|a)\s+\d|de manha|a noite|a tarde|cedo)/.test(dep);
      if (!forte && (/^(ter|dom|[2-6])/.test(k) ? so || !/^\s*(?:e|com|tem)\b/.test(dep) : !FECHA.test(dep))) return null;
      if (k === 'ter' && so && !/^\s*,?\s*(?:\d|as\s+\d|\u0001)/.test(dep)) return null;
      const w = /\d/.test(k) ? +k[0] - 1 : ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'].indexOf(k), n = nestaSemana(w);
      return n === 0 ? data(somar(hoje, 7), `hoje é ${SEMANA[w]}: entendi a da semana que vem`, { semana: w }) : data(somar(hoje, n), null, { semana: w });
    });
    achar(`${PRE}\\b${semQueVem}\\b`, () => data(segundaQueVem, 'semana que vem: pus na segunda'));
    achar(`${PRE}\\b(?:fim|final|ultimo dia)\\s+d[eo]\\s+${mesQueVem}\\b`, () => { const p = somarMeses(`${A}-${dois(M)}-01`, 1, 31); return data(p, 'fim do mês que vem: pus no último dia'); });
    achar(`${PRE}\\b(?:comeco|inicio)\\s+d[eo]\\s+(?:${mesQueVem}|mes)\\b`, () => data(somarMeses(`${A}-${dois(M)}-01`, 1, 1), 'começo do mês: pus no dia 1º'));
    achar(`${PRE}\\b(?:fim|final|ultimo dia)\\s+d[eo]\\s+mes\\b`, () => data(montar(A, M, diasNoMes(A, M)), 'fim do mês: pus no último dia'));
    achar(`${PRE}\\b${mesQueVem}\\b`, () => data(somarMeses(`${A}-${dois(M)}-01`, 1, 1), 'mês que vem: pus no dia 1º'));
    achar(`${PRE}\\b(?:(?:ess[ae]|est[ae]|ness[ae]|nest[ae]|proximo)\\s+)?(?:fim de semana|final de semana|fds|findi)(\\s+que vem)?\\b`, (x) => data(somar(hoje, nestaSemana(6)), 'fim de semana: pus no sábado'));
    achar(`${PRE}\\b(?:fim|final)\\s+d[eo]\\s+ano\\b`, () => data(`${A}-12-31`, 'fim do ano: pus em 31/12'));

    // Hora
    const hora = (h, min, extra) => (h >= 0 && h <= 23 && min >= 0 && min <= 59 ? { que: 'hora', h, min, ...extra } : null);
    const mn = (s) => (s === undefined ? 0 : s === 'meia' ? 30 : inteiro(s));
    const acabou = (dep) => { const w = (dep.match(/^\s+([\w-]+)/) || [])[1] || ''; return FECHA.test(dep) || Lex.compromissos.has(w) || ehVerbo(w); };
    const exata = (t) => /^0\d/.test(t);
    achar(`\\b(?:das|de|entre)\\s+(?:as\\s+)?(\\d{1,2})(?:(?:h|:)(\\d{2})?|\\s?hs)?\\s*(?:as|a|ate as|ate|e|e as)\\s+(\\d{1,2})(?:(h|:)(\\d{2})?|\\s?hs)?\\b${PERIODO}`, (x) => {
      if (/^\s*(de|entre)\b/.test(x[0]) && !/\dh|\d:\d|entre as/.test(x[0]) && !x[6]) return null;
      const h = hora(+x[1], mn(x[2]), { periodo: x[6], exato: exata(x[1]) }); return h && hora(+x[3], mn(x[5])) ? { ...h, ate: [+x[3], mn(x[5])] } : null;
    });
    achar('\\b(?:das|entre(?: as)?)\\s+(\\d{1,2})(?:(?:h|:)(\\d{2})?)?\\s+(?:ao|ate(?: o)?|e(?: o)?)\\s+meio[- ]dia\\b', (x) => { const h = hora(+x[1], mn(x[2]), { periodo: 'manha' }); return h && { ...h, ate: [12, 0] }; });
    achar(`\\b(\\d{1,2})(?:h|:)(\\d{2})?\\s*(?:as|a|ate as|ate|-)\\s*(\\d{1,2})(?:h|:)(\\d{2})?\\b${PERIODO}`, (x) => { const h = hora(+x[1], mn(x[2]), { periodo: x[5], exato: exata(x[1]) }); return h && hora(+x[3], mn(x[4])) ? { ...h, ate: [+x[3], mn(x[4])] } : null; });
    achar(`${ANTES_H}(?:\\b(?:ao|no)\\s+)?\\bmeio[- ]dia(?:\\s+e\\s+(${MW}))?\\b`, (x) => hora(12, mn(x[1]), { exato: true }));
    achar(`${ANTES_H}\\bmeia[- ]noite(?:\\s+e\\s+(${MW}))?\\b`, (x) => hora(0, mn(x[1]), { exato: true, motivo: 'meia-noite: confira o dia' }));
    achar(`(?:\\bas\\s+)?\\b(\\d{1,2}|dez|quinze|vinte|vinte e cinco|cinco)\\s+(?:minutos\\s+)?(?:pras|para as|pra|para a)\\s+(\\d{1,2}|${HW})\\b${PERIODO}`, (x) => { const f1 = inteiro(x[1]), h = inteiro(x[2]); return f1 >= 5 && f1 < 60 && h >= 1 && h <= 12 && acabou(depoisDe(x)) ? hora(h === 1 ? 12 : h - 1, 60 - f1, { periodo: x[3], base: h }) : null; });
    achar(`(?:\\b(ate as|ate a|ate|antes das|as|a|la pelas|pelas|por volta das|para as|pras)\\s+)?(?<![\\d/,.])\\b(\\d{1,2})\\s*(h|hs|hrs|horas?)(?:\\s*(?:e\\s+)?(\\d{2}|meia|quinze|trinta)\\b(?:\\s*min(?:utos)?\\b)?)?(?![\\w])(?:\\s+em ponto)?${PERIODO}`, (x) => {
      const antes = m.slice(0, x.index), dep = depoisDe(x);
      // "aula de 2h" e "estudar 2 horas" são duração, não horário.
      if (!x[1] && !x[5] && (/\b(de|por|durante|umas|uns|mais|faltam?)\s*$/.test(antes) || (/^\s+de\s/.test(dep) && +x[2] <= 6) || (/^horas?$/.test(x[3]) && +x[2] < 7))) return null;
      return hora(+x[2], mn(x[4]), { periodo: x[5], exato: exata(x[2]) });
    });
    achar(`${ANTES_H}(?<![\\d/])\\b(\\d{1,2}):(\\d{2})(?![\\d:])(?:\\s*h(?:s|oras)?\\b)?${PERIODO}`, (x) => hora(+x[1], +x[2], { periodo: x[3], exato: exata(x[1]) }));
    achar(`\\b(ate as|ate a|antes das|as|a|la pelas|pelas|por volta das|para as|pras)\\s+(\\d{1,2}|${HW})(?:\\s+horas?)?(?:\\s+e\\s+(${MW}))?(?:\\s+em ponto)?\\b${PERIODO}(?!\\s*[/%])`, (x) => {
      const k = x.index + x[0].search(/\S/) + (x[1].startsWith('ate') ? 4 : 0), acento = /[àÀ]/.test(original[k]), dep = depoisDe(x);
      if (/^\s*(kg|quilos?|reais|real|litros?|dias?|semanas?|meses|anos?|metros?|km|pessoas?|vezes)\b/.test(dep)) return null;
      if (/^,\d/.test(dep)) return null;
      const palavraA = /^(ate )?a$/.test(x[1]);
      if (palavraA && !acento && !x[4]) return null;
      if (!acento && !x[4] && !acabou(dep)) return null;
      return hora(inteiro(x[2]), mn(x[3]), { periodo: x[4] });
    });
    achar(`\\b(\\d{1,2}|${HW})(?:\\s+e\\s+(${MW}))?\\s+da\\s+(manha|madrugada|tarde|noite)\\b`, (x) => hora(inteiro(x[1]), mn(x[2]), { periodo: x[3] }));
    achar(`\\b(\\d{1,2}|${HW})\\s+e\\s+meia\\b(?!\\s+(?:duzia|xicara|colher|hora|garrafa))`, (x) => hora(inteiro(x[1]), 30, {}));
    // Parte do dia sem hora
    const parte = (p) => ({ que: 'periodo', v: p });
    achar('(?:\\b(?:de|a|na|pela|na parte da|no periodo da)\\s+)(manha|tarde|noite|madrugada)\\b', (x) => (/(cafe|jornal|sessao|turno)\s*$/.test(m.slice(0, x.index)) || /\b(boa|bom)\s*$/.test(m.slice(0, x.index)) ? null : parte(x[1])));
    achar('\\b(?:no\\s+)?(?:fim|final|finalzinho)\\s+d[ae]\\s+tarde\\b', () => parte('fim da tarde'));
    achar('(?<=\\u0001)\\s*(?:bem\\s+)?cedo\\b', () => parte('cedo'));
    achar('(?<=\\u0001)\\s*,?\\s*(?:a\\s+)?(noite|tarde)\\b', (x) => parte(x[1]));

    // Número que não pode ser partido no " e " nem na vírgula. Só vira valor se o item for conta.
    achar(`(?<![\\d/.,])\\b(\\d{1,3}(?:,\\d{1,2})?)\\s+mil(?:\\s+(?:e\\s+)?(\\d{2,3}|(?:${PAL})(?:\\s+e\\s+(?:${PAL})){0,2})(?![\\w/]))?\\b`, (x) => { const n = x[2] ? inteiro(x[2]) : 0, c = centavos(x[1]); return c === null || !(n >= 0 && n < 1000) || (n && c % 100) ? null : { que: 'num', v: c * 1000 + n * 100, partido: false }; });
    achar(`\\b(?:${PAL})(?:\\s+(?:e\\s+)?(?:${PAL})){1,9}\\b`, (x) => { const c = extenso(x[0]); return c === null ? null : { que: 'num', v: c, partido: c % 100 > 0 }; });
    achar(`\\b(\\d{2,4})\\s+e\\s+(\\d{2})\\b`, (x) => (FECHA.test(depoisDe(x)) ? { que: 'num', v: +x[1] * 100 + +x[2], partido: true } : null));
    achar('(?<![\\d/])\\b(\\d{1,3}(?:\\.\\d{3})+|\\d+\\.\\d{2}|\\d+,\\d+|\\d{2,5})\\b(?![/:%,]\\d)', (x) => { const c = centavos(x[1]); return c && { que: 'num', v: c, partido: /[.,]\d{2}$/.test(x[1]) }; });
    achados.sort((a, b) => a.ini - b.ini);
    // "segunda às 20h, não, é terça às 19h", "às 10 amanhã, aliás às 11": o que foi dito de novo substitui o igual de antes.
    const VOLTA = /^[\s,.]*(?:(?:e|eh|ou|ops|opa|melhor|desculpa|na verdade)[\s,.]+)*(?:nao|digo|opa|ops|pera|perai|espera|melhor|quer dizer|alias|minto|corrigindo|na verdade)(?:[\s,.]+(?:nao|e|eh|digo|melhor|pera|perai|espera|na verdade))*[\s,.]*$/, QUANDO = /^(?:data|hora)$/;
    for (let k = 1; k < achados.length; k++) {
      if (!QUANDO.test(achados[k - 1].que) || !QUANDO.test(achados[k].que) || !VOLTA.test(m.slice(achados[k - 1].fim, achados[k].ini))) continue;
      const colado = (x, y) => QUANDO.test(x.que) && QUANDO.test(y.que) && /^[\s,]*$/.test(m.slice(x.fim, y.ini));
      let i = k - 1, j = k;
      while (i > 0 && colado(achados[i - 1], achados[i])) i--;
      while (j + 1 < achados.length && colado(achados[j], achados[j + 1])) j++;
      const antes = achados.slice(i, k), novos = achados.slice(k, j + 1), velhos = antes.filter((x) => novos.some((y) => y.que === x.que));
      if (!velhos.length || antes.length + novos.length === 2) continue;
      const risco = { que: 'riscado', ini: achados[k - 1].fim, fim: achados[k].ini };
      for (const y of novos) if (velhos.some((x) => x.que === y.que)) y.motivo ||= 'você corrigiu: fiquei com o último';
      for (const x of velhos) x.que = 'riscado';
      cobrir(risco.ini, risco.fim - risco.ini);
      achados.splice(k, 0, risco);
      k = j + 1;
    }
    // "quinta, não, sexta": a pessoa se corrigiu, vale a última.
    for (let k = 1; k < achados.length; k++) {
      const a = achados[k - 1], b = achados[k];
      const mudou = a.que === b.que && /^(data|hora)$/.test(a.que) && /\b(?:mudou|mudaram|passou|passaram|trocou|trocaram|adiou|adiaram|foi|transferid[oa]|remarcad[oa])\s*$/.test(m.slice(0, a.ini)) && /^\s*(?:de|d[ao]|das)\b/.test(f.slice(a.ini)) && !m.slice(a.fim, b.ini).trim() && /^(?:pra|para|pro|p\/)/.test(f.slice(b.ini));
      const preco = a.que === 'num' && b.que === 'valor'; // "45, quer dizer, 54 reais"
      if (!mudou && ((a.que !== b.que && !preco) || !/^(data|hora|valor|num)$/.test(a.que) || !/^[\s,.]*(?:nao|digo|ou melhor|quer dizer|alias|opa|minto|corrigindo)(?:[\s,.]+(?:nao|e|eh|digo|melhor))?[\s,.]*$/.test(m.slice(a.fim, b.ini)))) continue;
      cobrir(a.ini, b.fim - a.ini);
      b.ini = a.ini; b.motivo ||= mudou ? 'mudou: fiquei com o novo' : 'você corrigiu: fiquei com o último';
      achados.splice(--k, 1);
    }
    return { achados, m };
  }

  // ---- palavras ----
  function ehVerbo(w) {
    if (!w) return false;
    w = w.split('-')[0];
    if (/^(ir|ver|ler|dar|ter|ser|por)$/.test(w)) return w !== 'por';
    return /^[a-z]{2,}(ar|er|ir)$/.test(w) && !Lex.naoVerbo.has(w);
  }
  const ENCHIMENTO = /^(?:(?:e o seguinte|eh o seguinte|o seguinte|e|mas|ta|so|se der|se puder|se possivel|se sobrar tempo|ai|dai|ah|oh|entao|bom|olha|tipo|ainda|tambem|tbm|depois(?! d[eoa]s?\b)|marquei|agendei|marcamos|marcaram|em seguida|alem disso|favor|por favor|pfv|pf|amor|anota ai|anota|anotar|lembrete|precisamos|preciso(?! de\b)|tenho que|tenho de|tem que|tem de|temos que|teria que|vou ter que|vou precisar(?! de\b)|vou|vamos|quero|queria|gostaria de|eu|a gente|(?:vc |voce )?me lembra(?:r)? de|me lembre de|me lembra|lembrar de|lembra de|lembre de|lembrar|nao (?:posso |pode |podemos |vou |vai )?(?:me |se )?(?:esquecer|esquece|esqueca|esquecam)(?: d[eoa]s?)?|nao deixar de|falta(?=\s+\w+(?:ar|er|ir)\b))\b[\s,:]*)+/;
  const LUGAR = '(?:super)?(?:mercado|mercadinho|padaria|farmacia|feira|acougue|hortifruti|sacolao|atacadao|atacado|shopping|loja|papelaria|deposito)';
  const COMPRA = new RegExp(`^(?:(?:(?:ir|passar|passa|dar um pulo|dar uma passada)\\s+)?(?:ao|no|na|a|pelo|pela|pro)\\s+${LUGAR}(?:\\s+(?:pra|para))?\\s+)?(?:comprar|compra|compre)\\b(?!\\s+d[oae]\\s+(?:mes|semana))\\s*`);
  const NA_LOJA = new RegExp(`\\b(?:ao|no|na|pelo|pela|pro)\\s+${LUGAR}[\\s\u0001]+$`);
  const LISTA = new RegExp(`^(?:lista\\s+d[eoa]\\s+(?:compras?|${LUGAR})|(?:compras?|${LUGAR})(?=[\\s\u0001]*:)|(?:no|do|pro)\\s+${LUGAR}(?=[\\s,:]+))[\\s,:]*`);
  const ACABOU = /^(?:ta |esta |estao |tao )?(?:falta|faltam|faltou|faltaram|faltando|acabou|acabaram|acabando|(?:to|tou|estou|estamos|tamo) sem)\s+(?:(?:o|a|os|as)\s+)?(?!luz\b|energia\b|internet\b|aula|agua\b|tempo\b|prazo\b|\d)/;
  const PAGA = /^(?:pagar|paga|pague|quitar|pagamento)\b(?:\s+d[eoa]s?\b)?\s*/;
  const DEVO = /^(?:devo|devemos|(?:to|tou|estou) devendo)\b\s*/;
  const PIX = /^(?:(?:fazer|faz|mandar|manda|passar|enviar|envia)\s+)?(?:um\s+|o\s+|uma\s+)?(?:pix|ted|transferencia|deposito)\b|^(?:transferir|depositar)\b/;
  const VENCE = /\b(?:que\s+)?(?:vence|vencem|vencendo|vencimento|venceu|venceram|vencida|vencido)\b(?:\s+(?:em|no))?/;
  const DE_CASA = /^(luz|agua|energia|internet|gas|telefone|aluguel|condominio|netflix)$/;
  /** "luz, água e internet vencem dia 10": o verbo só aparece no fim da lista. */
  const VENCE_LISTA = /^(?:(?:\s*,\s*|\s+e\s+|\s+)(?:luz|agua|energia|internet|gas|telefone|aluguel|condominio|netflix))+\s+vencem\b/;
  const ARTIGO = /^(?:o|a|os|as|um|uma|uns|umas|ao|aos|no|na|meu|minha)\s+/;
  const PREP = /^(?:de|do|da|dos|das|pra|pro|pras|pros|para|com|no|na|nos|nas|em|por|pelo|pela|sem|ou|ao|aos|que|se|porque|p\/)\b/;
  const SAUDACAO = /^(?:(?:oi+|ola|opa|bom dia|boa tarde|boa noite|tudo bem|tudo bom|tudo certo|como vai|obrigad[oa]|brigad[oa]|valeu|vlw|ok|blz|beleza|e isso|so isso|tchau|beijos?|bjs?|por favor|pfv|amor|gente|pessoal|ta|ta bom|certo|entao|ah|ai|hum|ne|viu|e|querid[oa]|mae|pai|filh[oa]|kk+)\b[\s!?.,]*)+$/;
  const CABECALHO = [
    ['compra', new RegExp(`^(?:lista\\s+)?(?:d[eoa]\\s+)?(?:compras?|comprar|${LUGAR})$`)], ['conta', /^(?:lista\s+)?(?:de\s+)?(?:contas?(?: a pagar| do mes)?|pagar|boletos?|pagamentos?)$/],
    ['tarefa', /^(?:lista\s+)?(?:de\s+)?(?:tarefas?|afazeres|fazer|pendencias|lembretes?|to ?do|coisas (?:pra|para|a) fazer)$/], ['compromisso', /^(?:compromissos?|agenda)$/],
  ];
  const palavras = (s) => s.replace(/\u0001+/g, ' ').match(/[a-z0-9\u00ba\u00aa$%/-]*[a-z0-9$%][a-z0-9\u00ba\u00aa$%/-]*/g) || [];
  const produto = (s) => { const w = palavras(s.replace(ARTIGO, '')).filter((x) => !/^\d+$/.test(x)); if (!w.length) return false; const semMedida = w.filter((x) => !UNIDADE.test(x) && x !== 'de' && x !== 'meia' && !VAL[x] && !/^\d+(kg|g|l|ml)$/.test(x)); return Lex.produtos.has(semMedida[0]); };
  const UNIDADE = /^(kg|kgs|quilos?|k|g|gramas?|litros?|l|ml|pacotes?|pct|caixas?|cx|duzias?|latas?|garrafas?|sacos?|sacolas?|unidades?|un|bandejas?|potes?|macos?|cabecas?|rolos?|fardos?|galao|galoes|botijao|botijoes|metros?|pares|par|vidros?|fatias?|barras?|cartelas?|pecas?)$/;
  const PREPS_FORA = /^(?:de|do|da|no|na|em|para|pra|pro|ate|a|as|e|o)$/;

  /** Olha um pedaço da frase e diz do que ele trata. */
  function analisar(m, achados, ini, fim, ctx) {
    const cru = m.slice(ini, fim), dentro = achados.filter((a) => a.ini >= ini && a.fim <= fim), tem = (q) => dentro.some((a) => a.que === q);
    let s = cru.replace(/^[\s,.;:!?\u0001-]+/, '').replace(ENCHIMENTO, '').replace(/^[\s,.;:\u0001-]+/, '').replace(ENCHIMENTO, '');
    let tinha = false;
    s = s.replace(/^(?:a gente\s+)?(?:tem|tenho|temos|vai ter|vou ter|teremos|havera)\s+(?!que\b|de\b)/, () => ((tinha = true), '')).replace(/^[\s,\u0001]+/, '');
    const corpo = s.replace(/\u0001+/g, ' ').replace(/\s+/g, ' ').trim(), ws = palavras(corpo), primeira = ws[0] || '';
    const lidos = dentro.filter((a) => a.que !== 'num' && a.que !== 'cru'), comeca = !!lidos[0] && !palavras(m.slice(ini, lidos[0].ini).replace(/^\s+/, '').replace(ENCHIMENTO, '')).length;
    // "300 de condomínio": o valor veio na frente do nome da conta.
    const frente = dentro.find((a) => a.que === 'num' || a.que === 'valor'), depoisDoValor = frente && !palavras(m.slice(ini, frente.ini).replace(/^\s+/, '').replace(ENCHIMENTO, '')).length && m.slice(frente.fim, fim).match(/^\s+d[eoa]s?\s+(?:meu\s+|minha\s+)?([a-z]+)/), deQuanto = !!depoisDoValor && (Lex.contas.has(depoisDoValor[1]) || Lex.contasFracas.has(depoisDoValor[1]));
    const util = ws.filter((w) => !PREPS_FORA.test(w)), temNum = tem('num');
    const pedido = !!Lex.pedidos[primeira] && !/^\S+\s+d[eoa]s?\b/.test(corpo) && ws.length > 1;
    const verbo = ehVerbo(primeira) || pedido ? (Lex.pedidos[primeira] && !ehVerbo(primeira) ? Lex.pedidos[primeira] : primeira) : null;
    const semArt = (deQuanto ? corpo.replace(/^d[eoa]s?\s+/, '') : corpo).replace(ARTIGO, '').replace(/^(?:ultima|primeira|proxima)\s+(?=(?:parcela|prestacao|mensalidade)\b)/, ''), w0 = palavras(semArt)[0] || '', w01 = semArt.split(' ').slice(0, 3).join(' ');
    const nomeComp = Lex.compromissos.has(w0) || [...Lex.compromissos].some((c) => c.includes(' ') && (semArt + ' ').startsWith(c + ' ')) || /^happy hour/.test(w01);
    const quando = tem('data') || tem('hora') || tem('periodo') || tem('repete');
    const num = dentro.find((a) => a.que === 'num'), numNoFim = !!num && num.v >= 1000 && (!palavras(m.slice(num.fim, fim)).length || SO_QUANDO.test(palavras(m.slice(num.fim, fim)).join(' ')));
    let tipo = null, incerto = false;
    if (COMPRA.test(corpo) || LISTA.test(cru.trim()) || (ACABOU.test(corpo) && !ehVerbo(palavras(corpo.replace(ACABOU, ''))[0])) || (/^(preciso|precisamos|precisar) de\b/.test(corpo) && produto(corpo.replace(/^\w+ de\s+/, '')))) tipo = 'compra';
    else if (PAGA.test(corpo) && !/^pagar (promessa|mico)/.test(corpo)) tipo = 'conta';
    else if ((DEVO.test(corpo) || deQuanto) && (tem('valor') || temNum)) tipo = 'conta';
    else if (ws.length && ws.every((w) => DE_CASA.test(w) || w === 'e') && VENCE_LISTA.test(m.slice(fim))) tipo = 'conta';
    else if (PIX.test(corpo) && (tem('valor') || temNum || /^(\w+\s+)?(um\s+|o\s+)?pix/.test(corpo))) tipo = 'conta';
    else if (!verbo && /\bcobrou\b/.test(corpo) && (tem('valor') || numNoFim)) { tipo = 'conta'; incerto = 'parece conta'; }
    else if (Lex.contas.has(w0) || /^conta d[eoa]\b/.test(semArt)) tipo = 'conta';
    else if (!verbo && VENCE.test(corpo) && !Lex.venceENaoPaga.test(corpo)) tipo = 'conta';
    else if (!verbo && Lex.contasFracas.has(w0) && (tem('valor') || ctx === 'conta' || (temNum && (util.length === 1 || numNoFim))) && !(nomeComp && tem('hora'))) tipo = 'conta';
    else if (!verbo && ctx === 'conta' && !tem('hora') && (tem('valor') || temNum)) tipo = 'conta';
    else if (verbo && !(primeira === 'jantar')) tipo = (Lex.saidas.has(verbo) && tem('hora')) || (Lex.saidasComData.has(verbo) && quando) || (/^(ir|vai)$/.test(verbo) && quando && palavras(corpo).slice(1, 4).some((w) => Lex.compromissos.has(w))) ? 'compromisso' : 'tarefa';
    else if (!nomeComp && produto(corpo) && !tem('hora') && /^\w+ (?:pr[ao]s?|para) /.test(semArt)) { tipo = 'compra'; incerto = 'parece compra'; }
    else if (!verbo && util.length === 1 && DE_CASA.test(w0) && w0 !== 'gas' && tem('data') && !tem('hora')) { tipo = 'conta'; incerto = 'parece conta'; }
    else if (nomeComp && !(w0 === 'troca')) tipo = 'compromisso';
    else if (tinha && quando) tipo = 'compromisso';
    else if (quando && ws.slice(0, 6).some((w) => Lex.compromissos.has(w))) tipo = 'compromisso';
    else if (ctx === 'compra' || ctx === 'conta') tipo = ctx;
    else if (produto(corpo) && !tem('hora')) { tipo = 'compra'; incerto = 'parece compra'; }
    else if (tem('hora')) { tipo = 'compromisso'; incerto = /^(remedio|antibiotico|vitamina|comprimido)/.test(semArt) ? false : 'tem hora marcada: pus em compromissos'; if (/^(remedio|antibiotico|vitamina|comprimido)/.test(semArt)) tipo = 'tarefa'; }
    else if (ctx) tipo = ctx;
    else { tipo = 'tarefa'; if (!ws.some(ehVerbo)) incerto = 'não reconheci o tipo: guardei como tarefa'; }
    return { corpo, ws, util, verbo, nomeComp, tipo, incerto, tinha, comeca, dentro, tem, so: !util.length && dentro.some((a) => a.que !== 'cru' && a.que !== 'num'), prep: PREP.test(corpo) && !comeca && !deQuanto, contaForte: Lex.contas.has(w0) || /^conta d[eoa]\b/.test(semArt), contaFraca: Lex.contasFracas.has(w0), produto: produto(corpo) };
  }

  // ---- onde a frase pode ser cortada ----
  function cortes(m, f, achados) {
    const dentro = (i) => achados.some((a) => i > a.ini && i < a.fim), l = [];
    const por = (i, n, sep) => { if (!dentro(i) && !dentro(i + n - 1)) l.push({ i, n, sep }); };
    for (const x of m.matchAll(/\n+/g)) por(x.index, x[0].length, 'linha');
    for (const x of m.matchAll(/[.!?;]+(?=\s|$)/g)) if (x[0] !== '.' || !/(?:^|\n)\s*\d{1,2}$|(^|[\s(])(dr|dra|drs|sr|sra|srta|av|r|prof|profa|apto|ap|n|no|tel|obs|ex|etc|min|hs|pg|pag|st|sto|sta|jd|[a-z])$/.test(m.slice(0, x.index))) por(x.index, x[0].length, 'ponto');
    for (const x of m.matchAll(/,|\s\+\s|[^\S\n][-\u2013\u2014]{1,2}\s|\u2022/g)) if (!(x[0] === ',' && /\d/.test(m[x.index - 1] || '') && /\d/.test(m[x.index + 1] || ''))) por(x.index, x[0].length, 'virgula');
    for (const x of m.matchAll(/\s(?:e|e tambem|tambem|e depois|depois|e ai|ai|dai|alem disso)(?=\s+(?!d[eoa]s?\b|que\b))/g)) if (m[x.index] !== '\n') por(x.index, x[0].length, 'e');
    // Só dentro da mesma linha: na outra, quem corta é a quebra de linha.
    // Ditado sem vírgula: verbo forte no meio da frase, ou assunto novo logo depois de uma hora ou data.
    for (const x of m.matchAll(/(?<=[a-z0-9\u0001)"][^\S\n]+)(?:(?:eu\s+)?(?:ainda\s+)?(?:preciso|tenho que|tem que|nao (?:posso )?esquecer(?: de)?|lembrar de)\s+(?=[a-z]+(?:ar|er|ir)\b)|([a-z]+)\b)/g)) {
      const antes = m.slice(0, x.index).match(/([a-z0-9]+|\u0001)[)"]?\s+$/), a = antes ? antes[1] : '';
      if (x[1] !== undefined && !Lex.fortes.has(x[1])) {
        const nomeSolto = Lex.produtos.has(a) && Lex.compromissos.has(x[1]) && m.slice(x.index).split(/[\n,.;]/)[0].includes('\u0001'); // "comprar pão dentista sexta"
      if (!nomeSolto) if (a !== '\u0001' || !(Lex.compromissos.has(x[1]) || Lex.contas.has(x[1]) || Lex.contasFracas.has(x[1]) || Lex.produtos.has(x[1]) || (ehVerbo(x[1]) && x[1] !== 'ir'))) continue;
        l.push({ i: x.index, n: 0, sep: 'nome' });
        continue;
      }
      if (x[1] === 'comprar' && NA_LOJA.test(m.slice(0, x.index))) continue;
      if (PREPS_FORA.test(a) || PREP.test(a) || ehVerbo(a) || /^(vou|vai|vamos|quero|queria|preciso|precisa|posso|pode|que|quanto|como|onde|nao|deixar|ajuda|conta|contas|ela|ele|voce|vc|eu|vem|depois|quando|antes|apos|tambem|ai|so|esquecer|lembra|um|uma|os|as|falta)$/.test(a)) continue;
      por(x.index, 0, 'junto');
    }
    for (const a of achados) if (a.que === 'data' && a.ini > 0 && /^\s+(?:tem|tenho|vai ter|vou)\b/.test(m.slice(a.fim))) l.push({ i: a.ini, n: 0, sep: 'junto' });
    // "às 9 tem reunião com o Cláudio às 11 dentista": quem começou pela hora continua começando pela hora.
    const horas = achados.filter((a) => a.que === 'hora');
    for (let k = 1; k < horas.length; k++) {
      const de = Math.max(m.lastIndexOf('\n', horas[k].ini), ...l.filter((c) => c.i < horas[k].ini && c.sep !== 'nome').map((c) => c.i + c.n), 0), antes = horas.filter((h) => h.ini >= de && h.ini < horas[k].ini);
      if (!antes.length || palavras(m.slice(de, antes[0].ini).trimStart().replace(ENCHIMENTO, '')).length || !palavras(m.slice(antes[0].fim, horas[k].ini)).length) continue;
      const w = palavras(m.slice(horas[k].fim))[0] || '';
      if (/^\s+[a-z]/.test(m.slice(horas[k].fim)) && !PREP.test(w) && w !== 'e') por(horas[k].ini, 0, 'junto');
    }
    l.sort((a, b) => a.i - b.i || b.n - a.n);
    return l.filter((c, k) => !k || c.i >= l[k - 1].i + l[k - 1].n);
  }

  function dividir(m, f, achados) {
    const pts = cortes(m, f, achados), pedacos = [];
    let i = 0, sep = 'linha';
    for (const c of [...pts, { i: m.length, n: 0, sep: 'fim' }]) {
      if (c.i > i || c.sep === 'linha') pedacos.push({ ini: i, fim: c.i, sep });
      sep = c.sep; i = c.i + c.n;
    }
    const grupos = [], fora = [];
    let atual = null, frase = 0, lista = 0, ctxLinha = null, dataLinha = null, ctxBloco = null, dataBloco = null, pendente = null;
    for (let k = 0; k < pedacos.length; k++) {
      const p = pedacos[k];
      let quebra = p.sep;
      // "dia 10 luz": a data ainda não tem assunto, então o nome que vem depois é dela.
      while (pedacos[k + 1] && pedacos[k + 1].sep === 'nome' && !analisar(m, achados, p.ini, p.fim, null).util.length) p.fim = pedacos.splice(k + 1, 1)[0].fim;
      // "às 11 e meia e à tarde pagar": o item já tem hora, então "à tarde" é do que vem depois.
      if (atual && (quebra === 'e' || quebra === 'virgula') && pedacos[k + 1] && /^(junto|nome)$/.test(pedacos[k + 1].sep)) {
        const y = analisar(m, achados, p.ini, p.fim, null), quando = (z) => [z.tem('data'), z.tem('hora') || z.tem('periodo')], [d1, h1] = quando(y), [d2, h2] = quando(atual.a);
        if (y.so && ((quebra === 'e' && y.dentro.every((x) => x.que === 'periodo')) || (d1 && d2) || (h1 && h2))) p.fim = pedacos.splice(k + 1, 1)[0].fim;
      }
      const vazio = !m.slice(p.ini, p.fim).replace(/[\s,.;:!?*\u2022\[\]()-]/g, '');
      if (quebra === 'linha') {
        if (/\n\s*\n/.test(m.slice(Math.max(0, p.ini - 3), p.ini))) { ctxBloco = null; dataBloco = null; }
        // Linha que termina em vírgula, "e" ou preposição continua na de baixo.
        if (atual && /(?:,|\b(?:e|de|do|da|com|para|pra|no|na|o|a|os|as|em|que))\s*$/.test(m.slice(atual.ini, p.ini).replace(/\n+$/, '')) && !vazio) quebra = 'virgula';
        else { atual = null; ctxLinha = null; dataLinha = null; }
      }
      if (vazio) continue;
      if (quebra === 'ponto' || quebra === 'linha') frase++;
      // Marcador de lista no começo da linha
      if (quebra === 'linha') {
        const marca = m.slice(p.ini, p.fim).match(/^\s*(?:[-*\u2022\u25cf\u25aa>]+|\[[ x]?\]|\(\s?\)|\d{1,2}[.)](?=\s))\s*/);
        if (marca) p.ini += marca[0].length;
        const linha = m.slice(p.ini, p.fim), cab = linha.replace(/[\s:*]+$/, '').trim(), dois = linha.indexOf(':'), fimDeLinha = !pedacos[k + 1] || pedacos[k + 1].sep === 'linha';
        const qual = (t) => (CABECALHO.find(([, r]) => r.test(t.trim())) || [])[0];
        if (fimDeLinha && qual(cab) && pedacos[k + 1] && (/:/.test(linha) || !/^(comprar|pagar|fazer)$/.test(cab))) { ctxBloco = qual(cab); continue; }
        if (dois > 0 && qual(linha.slice(0, dois).replace(/\u0001+/g, ' '))) { ctxLinha = qual(linha.slice(0, dois).replace(/\u0001+/g, ' ')); dataLinha = achados.find((a) => a.que === 'data' && a.ini >= p.ini && a.fim <= p.ini + dois) || null; p.ini += dois + 1; lista++; }
        else if (dois > 0 && !ctxLinha && !ctxBloco && !m.slice(p.ini, p.ini + dois).includes('\u0001') && /^\s+[a-z\d]/.test(linha.slice(dois + 1)) && produto(linha.slice(dois + 1)) && pedacos[k + 1] && /^(?:virgula|e)$/.test(pedacos[k + 1].sep) && !ehVerbo(palavras(linha)[0]) && !Lex.pedidos[palavras(linha)[0]] && palavras(linha.slice(0, dois)).length <= 5) { ctxLinha = 'compra'; fora.push({ ini: p.ini, fim: p.ini + dois }); p.ini += dois + 1; lista++; }
        const soData = analisar(m, achados, p.ini, p.fim, null);
        if (fimDeLinha && soData.so && soData.dentro.every((a) => a.que === 'data') && pedacos[k + 1]) { dataBloco = soData.dentro[0]; pendente = { ini: p.ini, fim: p.fim, frase }; ctxBloco = null; continue; }
      }
      if (SAUDACAO.test(m.slice(p.ini, p.fim).trim())) { if (!/^\s*(e|ai|ah|entao|ne|hum|ta|viu|mae|pai|amor)[\s!?.]*$/.test(m.slice(p.ini, p.fim))) fora.push({ ini: p.ini, fim: p.fim }); if (quebra === 'ponto') atual = null; continue; }
      const ctxBase = ctxLinha || ctxBloco;
      const herda = atual && atual.a.tipo !== 'tarefa' && atual.a.tipo !== 'compromisso' ? atual.a.tipo : ctxBase;
      const novo = analisar(m, achados, p.ini, p.fim, quebra === 'virgula' || quebra === 'e' ? herda : ctxBase);
      if (atual && (quebra === 'virgula' || quebra === 'e') && novo.incerto === 'parece compra' && atual.a.tipo === 'compra' && !atual.a.incerto) novo.incerto = false;
      const junta = atual && continua(atual, novo, quebra);
      if (!novo.corpo && !novo.dentro.length && atual) continue;
      if (junta) { atual.fim = p.fim; atual.a = analisar(m, achados, atual.ini, atual.fim, atual.ctx); continue; }
      if (!atual && !novo.ws.length && !novo.dentro.length) continue;
      const mesmaLista = atual && (quebra === 'virgula' || quebra === 'e') && !novo.verbo && !novo.comeca && atual.a.tipo === novo.tipo;
      if (!mesmaLista) lista++;
      atual = { ini: p.ini, fim: p.fim, a: novo, frase, lista, depois: /\bdepois\s*$/.test(m.slice(Math.max(0, p.ini - 12), p.ini)), ctx: quebra === 'virgula' || quebra === 'e' ? herda : ctxBase, bloco: dataLinha || dataBloco };
      grupos.push(atual);
      pendente = null;
    }
    if (pendente) grupos.push({ ini: pendente.ini, fim: pendente.fim, frase, lista: ++lista, ctx: null, bloco: null, a: analisar(m, achados, pendente.ini, pendente.fim, null) });
    return { grupos, fora };
  }

  const SO_QUANDO = /^(?:pagar|pago|vou pagar|(?:a |1a )?primeira(?: parcela)?|vence|vencimento)$/;
  /** O pedaço novo completa o item atual ou começa outro? */
  function continua(atual, novo, sep) {
    const a = atual.a;
    if (!a.util.length && (sep !== 'ponto' || a.so)) return true;
    if (!novo.util.length) return true;
    if (sep === 'junto' && !a.verbo && /^(depois|antes|quando|se|assim que|na volta|no caminho)\b/.test(a.corpo)) return true;
    if (sep !== 'linha' && a.tipo === 'compromisso' && /^(rua|av|avenida|praca|alameda|travessa|rodovia|endereco|local|sala)\b/.test(novo.corpo)) return true;
    if ((sep === 'virgula' || sep === 'junto' || sep === 'e') && a.tipo === 'conta' && !a.tem('data') && novo.tem('data') && !novo.tem('valor') && SO_QUANDO.test(novo.corpo)) return true;
    // "óculos novo pegar na ótica", "o Gabriel me deve 150 cobrar ele dia 5": o verbo fala do que veio antes.
    if (sep === 'junto' && !a.verbo && a.tipo === 'tarefa' && a.incerto && !a.tem('data') && !a.tem('hora') && /^\S+(?:$| (?:na|no|nas|nos|la|em|pra|pro|pras|pros|para|ele|ela|eles|elas|isso)\b)/.test(novo.corpo)) return true;
    if (sep === 'junto' && a.tipo === 'compra' && /^comprar (?:mais|outr[oa]s?)$/.test(novo.corpo)) return true;
    if (sep === 'ponto' || sep === 'junto') return false;
    if (sep === 'nome') return a.util.length <= (a.verbo ? 1 : 0) || !(a.nomeComp || a.verbo || a.tipo === 'conta' || a.tipo === 'compra');
    if (novo.prep && !COMPRA.test(novo.corpo) && !LISTA.test(novo.corpo)) return true;
    if (novo.verbo) return sep === 'e' && a.util.length === 1 && !!a.verbo && !novo.dentro.length && a.verbo !== 'comprar' && a.verbo !== 'pagar';
    if (a.tipo === 'compra' || a.tipo === 'conta') return false;
    if (novo.comeca || novo.tinha) return false;
    const repete = ['data', 'hora'].some((q) => a.tem(q) && novo.tem(q)), algum = novo.tem('data') || novo.tem('hora');
    if (novo.tipo === 'compra' || novo.tipo === 'conta') return !(sep === 'virgula' || algum || novo.tem('valor') || novo.contaForte) || (novo.incerto && /\bcom\b/.test(a.corpo) && !a.tem('hora') && !a.tem('data'));
    if (novo.nomeComp) return !algum && (!!a.verbo || /\bcom\b/.test(a.corpo));
    return !repete;
  }

  // ---- fechar cada item ----
  function fecharHora(v, solto, corpo) {
    let h = v.h, motivo = v.motivo || null;
    let p = v.periodo || solto;
    if (!v.periodo && p === 'tarde' && h > 7 && h < 12) p = null; // "às 11 ... à tarde": o período é de outra coisa
    if (v.ate && p === 'tarde' && h < 12 && v.ate[0] <= 12 && v.ate[0] < h) p = 'manha'; // das 10 às 2 da tarde
    if (h >= 13 || h === 0 || v.exato);
    else if (p === 'manha' || p === 'cedo') { if (h === 12 && v.periodo) h = 12; }
    else if (p === 'madrugada') h %= 12;
    else if (p === 'tarde' || p === 'fim da tarde') { if (h < 12) h += 12; }
    else if (p === 'noite') h = h === 12 ? 0 : h < 5 ? h : h + 12;
    else if (h !== 12) {
      const cedo = Lex.cedo.test(corpo), noite = Lex.noite.test(corpo), ref = v.base || h;
      if (cedo && ref >= 4) motivo = `entendi ${h} da manhã`;
      else if (ref <= 6) { h += 12; motivo = `entendi ${v.h} da tarde`; }
      else if (noite) { h += 12; motivo = `entendi ${v.h} da noite`; }
      else if (ref <= 9) motivo = `entendi ${v.h} da manhã`;
    }
    const txt = (a, b) => `${dois(a)}:${dois(b)}`;
    let fim = null;
    if (v.ate) { let [a, b] = v.ate; if (a < 12 && a * 60 + b <= h * 60 + v.min) a += 12; if (a * 60 + b > h * 60 + v.min || (v.ate[0] < 12 && h >= 18)) fim = txt(v.ate[0] < 12 && h >= 18 && a >= 12 && a * 60 + b <= h * 60 + v.min ? v.ate[0] : a, b); }
    return { hora: txt(h, v.min), fim, motivo };
  }
  const DO_PERIODO = { manha: ['09:00', 'de manhã: pus 9h'], cedo: ['08:00', 'cedo: pus 8h'], tarde: ['15:00', 'à tarde: pus 15h'], 'fim da tarde': ['17:30', 'fim da tarde: pus 17h30'], noite: ['20:00', 'à noite: pus 20h'], madrugada: ['04:00', 'de madrugada: pus 4h'] };

  function arrumarTitulo(t) {
    let s = t.replace(/\s+/g, ' '), antes;
    do {
      antes = s;
      s = s.replace(/^[\s,.;:!?*\-\u2013\u2014\u2022)\]]+/, '').replace(/[\s,.;:*\-\u2013\u2014\u2022(\[]+$/, '').replace(/\s+([,.;:!?])/g, '$1').replace(/([:,;.])(?:\s*[,;.])+/g, '$1').replace(/\(\s*\)/g, '');
      const f = plano(s), fim = f.match(/\s+(?:e|de|do|da|dos|das|no|na|nos|nas|em|para|pra|pro|ate|a|as|o|os|que|com|sera|vai ser|fica|ficou|passou|mudou|cai|foi|esta|marcad[oa]|cobrou|vem|as|por|ja|seja|sendo)$/);
      if (fim) s = s.slice(0, fim.index);
    } while (s !== antes);
    return s;
  }
  /** Tira do começo o que não é nome: "tenho que", "tem", artigo, "pagar". Trabalha no texto sem acento e corta o original no mesmo ponto. */
  function semComeco(t, ...regras) {
    let s = t;
    for (const r of regras) { const f = plano(s), vazio = f.search(/\S/), x = vazio < 0 ? null : f.slice(vazio).match(r); if (x && x[0] && x.index === 0) s = s.slice(vazio + x[0].length); }
    return s;
  }

  const QTD = new RegExp(`^(meia|meio|\\d+(?:[.,]\\d+)?(?:\\s*/\\s*\\d+)?|${PAL})\\s*(?:x\\s+)?(?:(kg|kgs|quilos?|k|g|gramas?|litros?|l|ml|pacotes?|pct|caixas?|cx|duzias?|latas?|garrafas?|sacos?|unidades?|un|bandejas?|potes?|macos?|cabecas?|rolos?|fardos?|galao|galoes|botijao|botijoes|metros?|pares|par|vidros?|fatias?|barras?|cartelas?|pecas?)\\b)?\\s*(e\\s+mei[oa]\\s+)?(?:de\\s+)?(?=\\S)`);
  const QTD_FIM = new RegExp(`\\s+(?:x\\s?)?(\\d+(?:[.,]\\d+)?|meia|${PAL})\\s*(kg|kgs|quilos?|g|gramas?|litros?|l|ml|pacotes?|caixas?|duzias?|latas?|garrafas?|sacos?|unidades?|un|rolos?|metros?)$`);
  /** "2 kg de carne" vira nome e quantidade. */
  function lerCompra(t) {
    let s = t.trim().replace(/\s*\((\d[^()]*)\)$/, ' $1'), f = plano(s), quantidade = null;
    const num = (w) => (/^\d/.test(w) ? w.replace(/\s/g, '').replace('.', ',') : /^mei[oa]$/.test(w) ? w : String(inteiro(w)));
    let x = /^\d+[ao\u00aa\u00ba]\s/.test(f) ? null : f.match(QTD); // "2a via" não é quantidade
    if (x && s.length > x[0].length && !/^(?:um|uma)$/.test(x[1] + (x[2] || ''))) {
      const n = num(x[1]), u = x[2] ? s.slice(f.indexOf(x[2], x[1].length), f.indexOf(x[2], x[1].length) + x[2].length) : '';
      quantidade = u ? `${n} ${u.toLowerCase()}` : /^mei/.test(n) ? null : n;
      if (quantidade && x[3]) quantidade += ' ' + x[3].trim();
      if (quantidade) s = s.slice(x[0].length);
    } else if (x && /^(?:um|uma)$/.test(x[1])) s = s.slice(f.match(/^uma?\s+/)[0].length);
    else if ((x = f.match(QTD_FIM))) { quantidade = `${num(x[1])} ${x[2]}`; s = s.slice(0, x.index); }
    else if ((x = f.match(/^\S+(\s+x?\s?(\d{1,2}))$/))) { quantidade = x[2]; s = s.slice(0, -x[1].length); }
    s = semComeco(s, /^(?:o|a|os|as|uns|umas)\s+/);
    return { nome: s, quantidade };
  }

  /** "comprar arroz integral feijão preto", dito sem pausa: corta antes de um produto conhecido. */
  function produtosJuntos(t) {
    const w = t.split(' '), f = plano(t).split(' '), l = [];
    let atual = [];
    // "1 kg de batata 2 cebolas": outra quantidade com outro produto atrás.
    const outra = (k) => { if (!(/^\d+$/.test(f[k]) || (VAL[f[k]] && !/^uma?$/.test(f[k])))) return false; const r = f.slice(k + 1), n = UNIDADE.test(r[0] || '') ? (r[1] === 'de' ? r[2] : r[1]) : r[0]; return Lex.produtos.has(n || ''); }, temProduto = (l) => l.some((x) => Lex.produtos.has(plano(x)));
    w.forEach((p, k) => {
      if (temProduto(atual) && !PREPS_FORA.test(f[k - 1]) && outra(k)) { l.push(atual.join(' ')); atual = [p]; return; }
      const ant = f[k - 1] || '';
      if (atual.length && Lex.produtos.has(f[k]) && f.length > 1 && (Lex.produtos.has(palavras(plano(atual.join(' '))).filter((y) => !/^\d/.test(y))[0]) || f.length === 2) && !PREP.test(ant) && !PREPS_FORA.test(ant) && (!Lex.levaSabor.has(ant) || Lex.nuncaSabor.has(f[k])) && !/^\d/.test(ant) && !VAL[ant] && !UNIDADE.test(ant)) { l.push(atual.join(' ')); atual = []; }
      atual.push(p);
    });
    l.push(atual.join(' '));
    return l.length > 1 && !l.slice(1).some((x) => /^\d/.test(x) || VAL[plano(x).split(' ')[0]]) && !Lex.produtos.has(f[0]) && !/^\d/.test(f[0]) && !VAL[f[0]] ? [t] : l;
  }

  function fechar(g, texto, m, achados) {
    const { a } = g, tipo = a.tipo, supostos = {}, usados = new Set(), sup = (c, t) => { if (t && !supostos[c]) supostos[c] = t; };
    if (a.incerto) sup('tipo', a.incerto);
    // Mais de uma data ou hora no mesmo item: "às 8 e às 20" são dois.
    const vezes = [{}];
    let ultimaData = null;
    for (const x of a.dentro) {
      const v = vezes[vezes.length - 1];
      if (x.que === 'data') {
        usados.add(x);
        const entre = ultimaData && m.slice(ultimaData.fim, x.ini);
        if (v.data && entre !== null && /^[\s,(]*$/.test(entre) && (ultimaData.semana !== undefined) !== (x.semana !== undefined)) {
          const [sem, dia] = x.semana !== undefined ? [x, ultimaData] : [ultimaData, x];
          v.data = dia;
          if (dia.v && semana(dia.v) !== sem.semana) v.data = { ...dia, motivo: `${br(dia.v)} cai ${/[06]/.test(semana(dia.v)) ? 'no' : 'na'} ${SEMANA[semana(dia.v)]}` };
        } else if (v.data) vezes.push({ data: x }); else v.data = x;
        for (const extra of x.mais || []) vezes.push({ data: { ...x, v: extra } });
        if (x.hora) vezes[vezes.length - 1].pronta = x.hora;
        ultimaData = x;
      } else if (x.que === 'riscado') usados.add(x);
      else if (x.que === 'hora') { usados.add(x); if (v.hora) vezes.push({ hora: x }); else v.hora = x; }
      else if (x.que === 'periodo') { usados.add(x); if (!a.tem('hora')) { if (v.per) vezes.push({ per: x }); else v.per = x; } }
    }
    for (let k = 1; k < vezes.length; k++) for (const c of ['data', 'hora', 'per']) vezes[k][c] ||= vezes[k - 1][c];
    for (let k = vezes.length - 2; k >= 0; k--) for (const c of ['data', 'hora', 'per']) vezes[k][c] ||= vezes[k + 1][c];
    const periodo = a.dentro.find((x) => x.que === 'periodo'), rep = a.dentro.find((x) => x.que === 'repete'), val = a.dentro.find((x) => x.que === 'valor');
    if (rep) usados.add(rep);
    let valor = null;
    if (val) { valor = val.v; usados.add(val); } else if (tipo === 'conta') {
      const n = a.dentro.find((x) => x.que === 'num' && x.v >= 200 && (x.partido || x.v >= 1000) && FECHA.test(m.slice(x.fim)) && !/\b(apto|ap|apartamento|numero|n|casa|rua|bloco|unidade|parcela|placa|contrato)\s*$/.test(m.slice(0, x.ini)));
      if (n) { valor = n.v; usados.add(n); n.solto = /\b(?:de|por|deu)\s+$/.exec(m.slice(g.ini, n.ini)); sup('valor', `entendi ${Base.moeda(n.v / 100)}`); }
    }

    // Nome: o trecho original sem o que já virou campo.
    let t = '', p = g.ini;
    for (const x of a.dentro) if (usados.has(x)) { t += texto.slice(p, x.ini - (x.solto ? x.solto[0].length : 0)) + (texto.slice(p, x.ini).endsWith(' ') || x.ini === p ? ' ' : ' '); p = x.fim; }
    t = arrumarTitulo((t + texto.slice(p, g.fim)).slice(0, 700));
    const inteiroOriginal = arrumarTitulo(texto.slice(g.ini, g.fim).slice(0, 700)), TEM = /^(?:a gente\s+)?(?:tem|tenho|temos|vai ter|vou ter|teremos|havera)\s+(?!que\b|de\b)/;
    t = semComeco(t, ENCHIMENTO, TEM, ENCHIMENTO);
    let quantidade = null, nomes = null;
    if (tipo === 'compra') {
      t = semComeco(t, COMPRA, LISTA, COMPRA, ACABOU, /^(?:preciso|precisamos|precisar) de\s+/, /^de\s+/);
      if (/^materia(?:l|is) escolar(?:es)?\s/.test(plano(t)) && produto(plano(t).replace(/^\S+ \S+\s+/, ''))) t = semComeco(t, /^\S+ \S+\s+/);
      t = t.replace(/(?:\s+(?:acabou|acabaram))?\s+comprar (?:mais|outr[oa]s?)$/i, '');
      nomes = produtosJuntos(t).map((n) => lerCompra(arrumarTitulo(n))).map((n) => ({ ...n, nome: arrumarTitulo(n.nome) })).filter((n) => n.nome);
      if (nomes[0]) ({ nome: t, quantidade } = nomes[0]);
    } else if (tipo === 'conta') {
      t = semComeco(t, PAGA, DEVO, /^(?:(?:de|do|da|dos|das|pra|pro|para|ao|a|o)\s+)+/, ARTIGO);
      t = t.replace(/[\s,]+(?:cobrou[\s,]+)?(?:pagar|pago|a? ?primeira(?: parcela)?)[\s,]*$/i, '');
      const f = plano(t), v = f.match(VENCE);
      if (v) t = semComeco(arrumarTitulo(t.slice(0, v.index) + ' ' + t.slice(v.index + v[0].length)), ARTIGO);
      const w = arrumarTitulo(t).split(' ');
      if (w.length > 1 && w.every((x) => DE_CASA.test(plano(x)))) nomes = w.map((nome) => ({ nome, quantidade: null }));
    } else t = semComeco(t, a.verbo && !/^(o|a|os|as) /.test(plano(t)) ? /^$/ : ARTIGO);
    t = maiuscula(limpo(arrumarTitulo(t), 160));
    const longo = a.dentro.find((x) => x.ateDia);
    if (longo && t) t = `${t.slice(0, 145)} (até ${br(longo.ateDia)})`;
    if (tipo === 'conta' && !/[a-z]{2}/i.test(t)) t = '';
    if (!t) { t = maiuscula(limpo(inteiroOriginal, 160)); if (tipo !== 'tarefa') sup('titulo', 'faltou dizer o quê'); }

    const comum = { tipo, titulo: t, valor, quantidade, repete: null, data: null, hora: null, fim: null, de: g.ini, ate: g.fim, dito: limpo(texto.slice(g.ini, g.fim), 300) };
    const itens = vezes.map((v) => {
      const it = { ...comum, supostos: { ...supostos } }, s = (c, x) => { if (x && !it.supostos[c]) it.supostos[c] = x; };
      if (v.data) { it.data = v.data.v; s('data', v.data.motivo); }
      if (v.pronta) it.hora = v.pronta;
      else if (v.hora) { const h = fecharHora(v.hora, periodo && periodo.v, a.corpo); it.hora = h.hora; it.fim = h.fim; s('hora', h.motivo); } else if (v.per) { [it.hora] = DO_PERIODO[v.per.v]; s('hora', DO_PERIODO[v.per.v][1]); }
      if (rep) { it.repete = { ...rep.v }; if (!it.data) it.data = rep.data || null; }
      return it;
    });
    if (nomes && nomes.length > 1) return nomes.map((n) => ({ ...itens[0], titulo: maiuscula(limpo(n.nome, 160)), quantidade: n.quantidade, supostos: { ...itens[0].supostos } }));
    return itens;
  }

  /**
   * Entende o texto. opcoes: { hoje: 'AAAA-MM-DD', minutos: minutos desde a meia-noite ou null }.
   * Devolve { itens, fora, texto }. itens[].supostos diz, campo a campo, o que foi adivinhado. de e ate são posições em texto.
   */
  function entender(entrada, opcoes) {
    const { hoje, minutos = null } = opcoes || {};
    if (!dataValida(hoje)) throw new Error('hoje inválido');
    const texto = arrumarEntrada(entrada), f = plano(texto), { achados, m } = reconhecer(f, texto, hoje, minutos), { grupos, fora } = dividir(m, f, achados);
    const lotes = grupos.map((g) => ({ g, itens: fechar(g, texto, m, achados) }));
    // Data dita uma vez vale para os irmãos da mesma frase.
    lotes.forEach((l, k) => {
      const { g } = l, semData = l.itens.every((i) => !i.data && !i.supostos.data);
      if (!semData) return;
      const por = (iso, motivo, repete) => l.itens.forEach((i) => { i.data = iso; if (motivo) i.supostos.data = motivo; if (repete && !i.repete) i.repete = { ...repete }; });
      if (g.bloco && g.bloco.v) return por(g.bloco.v, g.bloco.motivo);
      const irmaos = lotes.filter((x) => x.g.frase === g.frase), antes = irmaos.slice(0, irmaos.indexOf(l)), primeiro = irmaos[0];
      const daLista = lotes.filter((x) => x.g.lista === g.lista), comData = daLista.filter((x) => x.g.a.tem('data') || x.g.a.tem('repete')), fonte = (x) => x.itens[0];
      if (daLista.length > 1 && comData.length === 1) {
        const y = comData[0], pos = daLista.indexOf(y);
        if (pos === 0 && y.g.a.comeca) return por(fonte(y).data, g.a.tipo === 'compromisso' ? 'usei a data do começo da frase' : null, fonte(y).repete);
        if (pos === daLista.length - 1) return por(fonte(y).data, 'usei a mesma data para a lista toda', fonte(y).repete);
      }
      if (primeiro !== l && primeiro.g.a.comeca && fonte(primeiro).data && !primeiro.g.a.tem('repete') && (primeiro.g.a.tipo !== 'compromisso' || primeiro.g.a.verbo || g.depois) && g.a.tipo !== 'compromisso') return por(fonte(primeiro).data, 'usei a data do começo da frase');
      if (l.itens.some((i) => i.hora)) {
        const ant = [...antes].reverse().find((x) => fonte(x).data && !fonte(x).repete);
        if (ant) return por(fonte(ant).data, 'usei a data do item anterior');
        for (const i of l.itens) if (i.hora && !i.repete) {
          const passou = minutos !== null && Number(i.hora.slice(0, 2)) * 60 + Number(i.hora.slice(3)) <= minutos;
          i.data = passou ? somar(hoje, 1) : hoje;
          i.supostos.data = passou ? 'essa hora já passou hoje: pus amanhã' : 'não ouvi o dia: pus hoje';
        }
      }
    });
    const itens = lotes.flatMap((l) => l.itens);
    for (const i of itens) if (i.repete) {
      if (!i.data) { i.data = hoje; i.supostos.data = 'não ouvi quando começa: pus hoje'; }
      if (i.repete.freq === 'semana' && !i.repete.dias) i.repete.dias = [semana(i.data)];
      if (i.repete.freq === 'mes' && !i.repete.dia) i.repete.dia = partes(i.data)[2];
      if (i.repete.freq === 'dia' && i.repete.dias) delete i.repete.dias;
      // "todo dia às 8", dito às 10: a primeira é amanhã.
      const passou = i.data === hoje && i.hora && minutos !== null && Number(i.hora.slice(0, 2)) * 60 + Number(i.hora.slice(3)) <= minutos && lotes.some((l) => l.itens.includes(i) && !l.g.a.tem('data'));
      if (passou) i.data = i.repete.freq === 'mes' ? somarMeses(hoje.slice(0, 8) + '01', i.repete.cada, i.repete.dia) : i.repete.freq === 'ano' ? somarMeses(hoje, 12 * i.repete.cada) : somar(hoje, i.repete.freq === 'dia' ? i.repete.cada : 1);
      if (i.repete.freq === 'semana') while (!i.repete.dias.includes(semana(i.data))) i.data = somar(i.data, 1);
    }
    return { itens, texto, fora: fora.map((x) => ({ de: x.ini, ate: x.fim, texto: limpo(texto.slice(x.ini, x.fim)) })) };
  }

  function arrumarEntrada(t) {
    return String(t ?? '').normalize('NFC').replace(/\r\n?/g, '\n').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').replace(/[\u00a0\u202f\t\u0001]/g, ' ').slice(0, LIMITE_TEXTO)
      .split('\n').map((l) => l.replace(/^\s*\[?\d{1,2}[/:]\d{2}(?:\/\d{2,4})?(?::\d{2})?,?\s+\d{1,2}[/:]\d{2}(?:\/\d{2,4})?(?::\d{2})?\]?\s*(?:-\s*)?[^:]{1,40}:\s+/, '').trimEnd()).join('\n');
  }
  /** Texto lido de print: tira o horário das mensagens e emenda linha quebrada no meio da frase. */
  function limparPrint(t) {
    let l = arrumarEntrada(t).split('\n').map((x) => x.trim()).filter(Boolean);
    const SO_HORA = /^\d{1,2}:\d{2}(?:\s*[\u2713\u2714vVwW/\\]+)?$/, FIM_HORA = /^(.*\S)\s+\d{1,2}:\d(\d)(\s*[\u2713\u2714vVwW/\\]{1,4})?$/; // minuto quebrado (14:32) é horário de mensagem; "amanhã 14:30" pode ser compromisso
    const horario = (x) => { const y = x.match(FIM_HORA); return y && (y[3] || /[1-46-9]/.test(y[2]) || !/\b(?:as|a|ate|das|pelas|hoje|amanha|segunda|terca|quarta|quinta|sexta|sabado|domingo|feira|dia \d+)$|\d$/.test(plano(y[1]).trim())) ? y[1].trim() : null; };
    const conversa = l.filter((x) => SO_HORA.test(x) || horario(x)).length >= 2;
    if (conversa) l = l.map((x) => (SO_HORA.test(x) ? '' : horario(x) ? horario(x) + '\u0002' : x)).filter(Boolean);
    const s = [];
    for (const x of l) {
      const ant = s[s.length - 1];
      if (ant && !ant.endsWith('\u0002') && !/[.!?:;]$/.test(ant) && ant.length > 24 && /^[a-z\u00e0-\u00fc]/.test(x) && !ehVerbo(plano(x).split(/\s/)[0])) s[s.length - 1] = ant + ' ' + x; else s.push(x);
    }
    return s.join('\n').replace(/\u0002/g, '');
  }

  /** Frase que ainda espera continuação: termina em "com", "de", "e". */
  const incompleto = (t) => /(?:^|\s)(?:e|de|do|da|dos|das|com|para|pra|pro|no|na|em|o|a|os|as|as|ate|que|um|uma|dia|tem)$/.test(plano(t).trim());
  const Entende = { TIPOS, SEMANA, CURTO, MESES, LIMITE_TEXTO, somar, somarMeses, semana, partes, montar, diasNoMes, dataValida, horaValida, br, dataCurta, horaCurta, plano, limpo, maiuscula, extenso, lerCompra, ehVerbo, entender, limparPrint, incompleto };
  if (typeof module !== 'undefined' && module.exports) module.exports = Entende; else globalThis.Entende = Entende;
})();
