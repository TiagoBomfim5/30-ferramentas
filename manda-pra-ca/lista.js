/* A lista guardada: agrupar por dia, concluir, conferir o que vem de fora e montar as saídas. Sem DOM. */
(function () {
  'use strict';
  const E = typeof require === 'function' ? require('./nucleo.js') : globalThis.Entende;
  const Base = typeof require === 'function' ? require('./base/base.js') : globalThis.Base;
  const VERSAO = 1, MAX_ITENS = 3000;
  const NOME = { compromisso: 'Compromissos', tarefa: 'Tarefas', compra: 'Compras', conta: 'Contas a pagar' };
  const { somar, somarMeses, semana, partes, dataValida, horaValida, plano } = E;
  const objeto = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const vazio = () => ({ v: VERSAO, itens: [], mudancas: 0, copia: null });
  let serie = 0;
  const novoId = () => Date.now().toString(36) + (serie++).toString(36) + Math.random().toString(36).slice(2, 8);
  const criar = (p, agora = Date.now()) => ({ id: novoId(), tipo: p.tipo, titulo: p.titulo, data: p.data, hora: p.hora, fim: p.fim || null, valor: p.valor, quantidade: p.quantidade || null, repete: p.repete || null, supostos: { ...p.supostos }, dito: p.dito || '', criado: agora, mod: agora, feito: null, mercado: false, agenda: false, vezes: 0 });

  // ---- repetição ----
  /** Primeira ocorrência depois do dia dado. */
  function proxima(i, depois) {
    const r = i.repete; if (!r || !i.data) return null;
    const cada = r.cada || 1;
    if (r.freq === 'dia') { let d = i.data; const falta = Math.round((Date.parse(depois) - Date.parse(d)) / 864e5); if (falta >= 0) d = somar(d, (Math.floor(falta / cada) + 1) * cada); return d; }
    if (r.freq === 'semana') {
      const seg = (d) => somar(d, -((semana(d) + 6) % 7)), base = Date.parse(seg(i.data)), dias = r.dias && r.dias.length ? r.dias : [semana(i.data)];
      let d = depois < i.data ? i.data : somar(depois, 1);
      for (let k = 0; k < 7 * cada + 8; k++, d = somar(d, 1)) if (dias.includes(semana(d)) && Math.round((Date.parse(seg(d)) - base) / 6048e5) % cada === 0) return d;
      return null;
    }
    const passo = (r.freq === 'ano' ? 12 : 1) * cada, dia = r.dia || partes(i.data)[2], base = i.data.slice(0, 8) + '01';
    for (let k = 0; k < 2400; k++) { const d = somarMeses(base, k * passo, dia); if (d > depois && d >= i.data) return d; }
    return null;
  }
  /** Marca como feito. O que se repete anda para a próxima vez e continua na lista. */
  function concluir(i, hoje, agora = Date.now()) {
    if (i.repete && i.data) { const d = proxima(i, i.data > hoje ? i.data : hoje); if (d) return { ...i, data: d, vezes: (i.vezes || 0) + 1, supostos: {}, mod: agora }; }
    return { ...i, feito: hoje, mod: agora };
  }
  /** Remédio de todo dia que ficou sem marcar ontem é tarefa de hoje, não atraso. Conta continua atrasada. */
  function emDia(e, hoje) {
    const diario = (r) => r && ((r.freq === 'dia' && (r.cada || 1) === 1) || (r.freq === 'semana' && (r.cada || 1) === 1 && r.dias.length >= 5));
    return e.itens.some((i) => !i.feito && i.data < hoje && i.data && i.tipo !== 'conta' && diario(i.repete)) ? { ...e, itens: e.itens.map((i) => (!i.feito && i.data && i.data < hoje && i.tipo !== 'conta' && diario(i.repete) ? { ...i, data: proxima(i, somar(hoje, -1)) } : i)) } : e;
  }
  function fala(r, data) {
    if (!r) return '';
    const n = r.cada || 1;
    if (r.freq === 'dia') return n === 1 ? 'todo dia' : `a cada ${n} dias`;
    if (r.freq === 'mes') return n === 1 ? `todo dia ${r.dia || partes(data)[2]}` : `a cada ${n} meses`;
    if (r.freq === 'ano') return n === 1 ? 'todo ano' : `a cada ${n} anos`;
    const d = [...(r.dias && r.dias.length ? r.dias : [semana(data)])].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
    if (n > 1) return `a cada ${n} semanas`;
    if (d.join() === '1,2,3,4,5') return 'de segunda a sexta';
    return d.length === 7 ? 'todo dia' : `${/[06]/.test(d[0]) ? 'todo' : 'toda'} ${d.map((x) => E.SEMANA[x]).join(', ').replace(/, ([^,]*)$/, ' e $1')}`;
  }

  // ---- grupos da tela ----
  const ordem = (a, b) => (a.data || '9').localeCompare(b.data || '9') || (a.hora || '').localeCompare(b.hora || '') || a.criado - b.criado;
  function agrupar(itens, hoje) {
    const abertos = itens.filter((i) => !i.feito).sort(ordem), semanaQue = somar(hoje, 7), g = [];
    const por = (chave, nome, l) => l.length && g.push({ chave, nome, itens: l });
    const cedo = (i) => i.data && i.data <= hoje, loja = (i) => i.tipo === 'compra' && !cedo(i);
    por('atrasados', 'Atrasados', abertos.filter((i) => i.data && i.data < hoje));
    por('hoje', 'Hoje', abertos.filter((i) => i.data === hoje));
    const resto = abertos.filter((i) => !cedo(i) && !loja(i));
    por('amanha', 'Amanhã', resto.filter((i) => i.data === somar(hoje, 1)));
    por('semana', 'Próximos 7 dias', resto.filter((i) => i.data > somar(hoje, 1) && i.data <= semanaQue));
    por('depois', 'Mais para frente', resto.filter((i) => i.data > semanaQue));
    por('semdata', 'Sem data', resto.filter((i) => !i.data));
    por('compras', 'Compras', abertos.filter(loja));
    por('feitos', 'Feitos', itens.filter((i) => i.feito).sort((a, b) => b.feito.localeCompare(a.feito) || b.mod - a.mod));
    return g;
  }
  /** Contas abertas que vencem até o fim deste mês, com as atrasadas. semValor conta as que entraram sem preço. */
  function contasDoMes(itens, hoje) {
    const [a, m] = partes(hoje), fim = E.montar(a, m, E.diasNoMes(a, m)), l = itens.filter((i) => i.tipo === 'conta' && !i.feito && i.data && i.data <= fim);
    return { quantas: l.length, total: l.reduce((s, i) => s + (i.valor || 0), 0), semValor: l.filter((i) => !i.valor).length };
  }

  // ---- conferir o que foi guardado ou veio de arquivo ----
  function conferirItem(x) {
    if (!objeto(x) || typeof x.id !== 'string' || !/^[\w-]{1,60}$/.test(x.id) || !E.TIPOS.includes(x.tipo)) return null;
    const titulo = E.limpo(x.titulo, 160); if (!titulo) return null;
    const n = (v, r) => (Number.isFinite(v) && v >= 0 ? v : r), agora = Date.now(), data = dataValida(x.data) ? x.data : null, r = x.repete;
    let repete = null;
    if (data && objeto(r) && ['dia', 'semana', 'mes', 'ano'].includes(r.freq)) {
      repete = { freq: r.freq, cada: Number.isInteger(r.cada) && r.cada >= 1 && r.cada <= 99 ? r.cada : 1 };
      if (r.freq === 'semana') { repete.dias = Array.isArray(r.dias) ? [...new Set(r.dias.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort() : []; if (!repete.dias.length) repete.dias = [semana(data)]; }
      if (r.freq === 'mes') repete.dia = Number.isInteger(r.dia) && r.dia >= 1 && r.dia <= 31 ? r.dia : partes(data)[2];
    }
    const supostos = {};
    if (objeto(x.supostos)) for (const c of ['tipo', 'titulo', 'data', 'hora', 'valor']) if (typeof x.supostos[c] === 'string') supostos[c] = E.limpo(x.supostos[c], 120);
    return { id: x.id, tipo: x.tipo, titulo, data, hora: horaValida(x.hora) ? x.hora : null, fim: horaValida(x.fim) && horaValida(x.hora) ? x.fim : null, valor: Number.isInteger(x.valor) && x.valor > 0 && x.valor < 1e10 ? x.valor : null, quantidade: x.quantidade ? E.limpo(x.quantidade, 40) || null : null, repete, supostos, dito: E.limpo(x.dito, 300), criado: n(x.criado, agora), mod: n(x.mod, agora), feito: dataValida(x.feito) ? x.feito : null, mercado: x.mercado === true, agenda: x.agenda === true, vezes: Number.isInteger(x.vezes) && x.vezes > 0 ? x.vezes : 0 };
  }
  function conferir(x) {
    if (!objeto(x) || !Array.isArray(x.itens)) return { ok: false, motivo: 'não é uma lista desta ferramenta' };
    if (x.v !== undefined && !(Number.isInteger(x.v) && x.v >= 1)) return { ok: false, motivo: 'não é uma lista desta ferramenta' };
    if (x.v > VERSAO) return { ok: false, novo: true, motivo: 'foi guardada por uma versão mais nova desta ferramenta' };
    const vistos = new Set(), itens = x.itens.map(conferirItem).filter((i) => i && !vistos.has(i.id) && vistos.add(i.id)).slice(0, MAX_ITENS);
    return { ok: true, perdidos: x.itens.length - itens.length, estado: { v: VERSAO, itens, mudancas: Number.isInteger(x.mudancas) && x.mudancas > 0 ? x.mudancas : 0, copia: dataValida(x.copia) ? x.copia : null } };
  }
  const paraArquivo = (e, hoje) => JSON.stringify({ ferramenta: 'manda-pra-ca', ...e, mudancas: 0, copia: hoje });
  function deArquivo(t) {
    let x;
    try { x = JSON.parse(String(t).replace(/^\ufeff/, '')); } catch { return { ok: false, motivo: 'Este arquivo não é uma cópia desta ferramenta, ou chegou incompleto.' }; }
    if (!objeto(x) || x.ferramenta !== 'manda-pra-ca') return { ok: false, motivo: 'Este arquivo não é uma cópia do Manda pra cá.' };
    const r = conferir(x);
    return r.ok ? r : { ok: false, motivo: `Não deu para trazer: a cópia ${r.motivo}.` };
  }
  /** Junta a cópia com o que já existe. O que está na tela ganha: nada é trocado nem apagado. */
  function juntarCopia(e, copia) {
    const ids = new Set(e.itens.map((i) => i.id)), marca = (i) => [i.tipo, plano(i.titulo), i.data, i.hora, i.valor, !!i.feito].join('|'), iguais = new Set(e.itens.map(marca));
    const novos = copia.itens.filter((i) => !ids.has(i.id) && !iguais.has(marca(i))), cabem = novos.slice(0, Math.max(0, MAX_ITENS - e.itens.length));
    return { estado: { ...e, itens: [...e.itens, ...cabem] }, novos: cabem.length, fora: novos.length - cabem.length };
  }
  /** Lembrete de cópia: só depois de bastante coisa mudar e de um bom tempo sem baixar. */
  function pedeCopia(e, hoje) {
    if (e.mudancas < 15 || !e.itens.length) return false;
    if (e.copia) return e.copia <= somar(hoje, -30);
    return new Date(Math.min(...e.itens.map((i) => i.criado))).toISOString().slice(0, 10) <= somar(hoje, -14);
  }

  // ---- saídas ----
  const emMinuscula = (t) => { const p = plano(t).split(' ')[0]; return /^[A-ZÀ-Ý][a-zà-ÿ]/.test(t) && (LEX.contas.has(p) || LEX.contasFracas.has(p) || LEX.produtos.has(p)) ? t[0].toLowerCase() + t.slice(1) : t; };
  const LEX = typeof require === 'function' ? require('./lexico.js') : globalThis.Lexico;
  /** O nome por inteiro, para fora da ferramenta: "Pagar internet", "Comprar gás". */
  function nomeInteiro(i) {
    const f = plano(i.titulo);
    if (i.tipo === 'conta' && !/^(pagar|quitar|fazer|mandar|transferir|depositar|pix|enviar|passar)\b/.test(f)) return 'Pagar ' + emMinuscula(i.titulo);
    if (i.tipo === 'compra' && !/^comprar\b/.test(f)) return `Comprar ${i.quantidade ? i.quantidade + (/^\d+(,\d+)?$/.test(i.quantidade) ? ' ' : ' de ') : ''}${emMinuscula(i.titulo)}`;
    return i.titulo;
  }
  const comValor = (i) => nomeInteiro(i) + (i.valor ? ` ${Base.moeda(i.valor / 100)}` : '');

  function texto(itens, hoje) {
    const l = [];
    for (const tipo of ['compromisso', 'tarefa', 'conta', 'compra']) {
      const g = itens.filter((i) => i.tipo === tipo && !i.feito).sort(ordem);
      if (!g.length) continue;
      if (l.length) l.push('');
      l.push(`*${NOME[tipo]}*`);
      for (const i of g) {
        const q = [i.data && `${E.CURTO[semana(i.data)]} ${E.br(i.data, i.data.slice(0, 4) !== hoje.slice(0, 4))}`, i.hora && E.horaCurta(i.hora) + (i.fim ? ` às ${E.horaCurta(i.fim)}` : '')].filter(Boolean).join(', ');
        l.push(`- ${i.titulo}${i.quantidade ? ` (${i.quantidade})` : ''}${i.valor ? `, ${Base.moeda(i.valor / 100)}` : ''}${q ? `: ${q}` : ''}${i.repete ? ` (${fala(i.repete, i.data)})` : ''}`);
      }
    }
    return l.join('\n');
  }

  /**
   * Uma linha para a captura rápida do Life Planner. A data vai na frente porque o leitor de lá usa a primeira que acha,
   * e palavra de dia solta no nome ("segunda via") é escrita de um jeito que ele não confunde com data.
   */
  function linhaPlanner(i) {
    let t = comValor(i).replace(/\bhoje\b/gi, 'hj').replace(/\bdepois de amanh[ãa]/gi, 'em dois dias').replace(/(^|\s)amanh[ãa](?=\s|$|[,.])/gi, '$1no dia seguinte').replace(/\bem (\d{1,3} dias?)\b/gi, 'dentro de $1').replace(/(\d{1,2})\/(\d{1,2})(?!\d)/g, '$1 de $2').replace(/!(?=\p{L})/gu, '');
    if (!i.data) {
      const n = { segunda: '2ª', terca: '3ª', quarta: '4ª', quinta: '5ª', sexta: '6ª', sabado: 'sáb.', domingo: 'dom.' };
      t = t.replace(/(?<![\p{L}\p{N}])(segunda|ter[çc]a|quarta|quinta|sexta|s[áa]bado|domingo)(?:-feira)?(?![\p{L}\p{N}])/giu, (x) => n[plano(x).replace('-feira', '')]);
      return t;
    }
    if (i.repete) t += ` (${fala(i.repete, i.data)})`;
    const d = E.br(i.data, true);
    return i.hora ? `${d} às ${i.hora} ${t}` : `até ${d} ${t}`;
  }
  const paraPlanner = (itens) => itens.filter((i) => !i.feito).sort(ordem).map(linhaPlanner).join('\n');

  /** Acrescenta as compras na chave combinada com a Lista do mercado, sem repetir. */
  function paraMercado(entrada, itens) {
    const l = Array.isArray(entrada) ? entrada.filter((x) => objeto(x) && typeof x.nome === 'string') : [], tem = new Set(l.map((x) => plano(x.nome) + '|' + (x.quantidade || '')));
    for (const i of itens) { const k = plano(i.titulo) + '|' + (i.quantidade || ''); if (!tem.has(k)) { tem.add(k); l.push({ nome: i.titulo, quantidade: i.quantidade, de: 'Manda pra cá' }); } }
    return l;
  }
  /** Desfaz o envio: tira só o que ainda está na chave. */
  const tirarDoMercado = (entrada, itens) => (Array.isArray(entrada) ? entrada.filter((x) => !(objeto(x) && x.de === 'Manda pra cá' && itens.some((i) => i.titulo === x.nome && (i.quantidade || null) === (x.quantidade || null)))) : []);

  // ---- agenda (.ics, RFC 5545). Hora sem fuso: 15h é 15h no aparelho de quem abrir. ----
  const octetos = (c) => { const p = c.codePointAt(0); return p < 0x80 ? 1 : p < 0x800 ? 2 : p < 0x10000 ? 3 : 4; };
  /** Linha de mais de 75 octetos continua na de baixo, que começa com espaço. Não parte letra acentuada. */
  function dobrar(linha) {
    let s = '', n = 0;
    for (const c of linha) { const t = octetos(c); if (n + t > 75) { s += '\r\n '; n = 1; } s += c; n += t; }
    return s;
  }
  const escapar = (t) => String(t).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');
  const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  function rrule(r, data) {
    const cada = r.cada > 1 ? `;INTERVAL=${r.cada}` : '';
    if (r.freq === 'dia') return 'FREQ=DAILY' + cada;
    if (r.freq === 'semana') return `FREQ=WEEKLY${cada};WKST=MO;BYDAY=${(r.dias && r.dias.length ? r.dias : [semana(data)]).map((d) => BYDAY[d]).join()}`;
    if (r.freq === 'ano') return 'FREQ=YEARLY' + cada;
    // Dia 29, 30 e 31: em mês curto vale o último dia, e a norma pularia o mês.
    return `FREQ=MONTHLY${cada};` + (r.dia > 28 ? `BYMONTHDAY=${[28, 29, 30, 31].filter((d) => d <= r.dia).join()};BYSETPOS=-1` : `BYMONTHDAY=${r.dia}`);
  }
  function ics(itens, carimbo) {
    if (!/^\d{8}T\d{6}Z$/.test(carimbo)) throw new Error('carimbo inválido');
    const l = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//30 ferramentas//Manda pra ca//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'], cola = (d) => d.replace(/-/g, '');
    let quantos = 0;
    for (const i of itens) {
      if (!i.data || i.feito || i.tipo === 'compra') continue;
      quantos++;
      const nome = comValor(i), alarmes = i.hora ? (i.tipo === 'compromisso' ? ['-PT1H'] : ['PT0S']) : i.tipo === 'compromisso' ? ['-PT4H'] : i.tipo === 'conta' ? ['-PT15H', 'PT9H'] : ['PT9H'];
      l.push('BEGIN:VEVENT', `UID:${i.id}@manda-pra-ca.local`, `DTSTAMP:${carimbo}`, `SEQUENCE:${Math.max(0, Math.min(2e9, Math.floor((i.mod - i.criado) / 1000)))}`);
      if (i.hora) {
        const [h, m] = i.hora.split(':').map(Number), dur = i.tipo === 'compromisso' ? 60 : 30;
        let fim = h * 60 + m + dur;
        if (i.fim) { const [h2, m2] = i.fim.split(':').map(Number); fim = h2 * 60 + m2; if (fim <= h * 60 + m) fim += 1440; }
        const p = (n) => String(n).padStart(2, '0');
        l.push(`DTSTART:${cola(i.data)}T${p(h)}${p(m)}00`, `DTEND:${cola(somar(i.data, Math.floor(fim / 1440)))}T${p(Math.floor((fim % 1440) / 60))}${p(fim % 60)}00`);
      } else l.push(`DTSTART;VALUE=DATE:${cola(i.data)}`, `DTEND;VALUE=DATE:${cola(somar(i.data, 1))}`, 'TRANSP:TRANSPARENT');
      if (i.repete) l.push('RRULE:' + rrule(i.repete, i.data));
      l.push(`SUMMARY:${escapar(nome)}`);
      const duvida = Object.values(i.supostos || {}).filter(Boolean), nota = [i.dito && `Você disse: ${i.dito}`, duvida.length && `Confira: ${duvida.join('; ')}.`].filter(Boolean).join('\n');
      if (nota) l.push(`DESCRIPTION:${escapar(nota)}`);
      for (const a of alarmes) l.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapar(nome)}`, `TRIGGER:${a}`, 'END:VALARM');
      l.push('END:VEVENT');
    }
    if (!quantos) throw new Error('nada com data');
    l.push('END:VCALENDAR');
    return l.map(dobrar).join('\r\n') + '\r\n';
  }

  const Lista = { emDia, VERSAO, MAX_ITENS, NOME, vazio, novoId, criar, proxima, concluir, fala, agrupar, contasDoMes, conferir, conferirItem, paraArquivo, deArquivo, juntarCopia, pedeCopia, nomeInteiro, texto, linhaPlanner, paraPlanner, paraMercado, tirarDoMercado, dobrar, ics };
  if (typeof module !== 'undefined' && module.exports) module.exports = Lista; else globalThis.Lista = Lista;
})();
