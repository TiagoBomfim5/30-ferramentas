(function () {
  'use strict';
  const Base = typeof require === 'function' ? require('./base/base.js') : globalThis.Base;
  // Data aqui é um número inteiro de dias desde 01/01/1970, sem fuso. Guardada, ela é AAAA-MM-DD.
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const KM_MAX = 2000000, DIAS_ESTE_MES = 30, LONGE = 3653;
  const bissexto = (a) => (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0;
  const diasNoMes = (a, m) => [31, bissexto(a) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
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
  function deIso(t) {
    const r = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof t === 'string' ? t : '');
    if (!r) return null;
    const [a, m, d] = r.slice(1).map(Number);
    return a >= 1950 && a <= 2199 && m >= 1 && m <= 12 && d >= 1 && d <= diasNoMes(a, m) ? dia(a, m, d) : null;
  }
  const paraIso = (n) => { const p = partes(n); return `${p.a}-${dois(p.m)}-${dois(p.d)}`; };
  const br = (n) => { const p = partes(n); return `${dois(p.d)}/${dois(p.m)}/${p.a}`; };
  /** Soma meses sem passar do fim do mês: 31/01 + 1 mês é 28/02, ou 29/02 em ano bissexto. */
  function somarMeses(n, meses) {
    const p = partes(n), t = p.a * 12 + p.m - 1 + meses, a = Math.floor(t / 12), m = (t % 12) + 1;
    return dia(a, m, Math.min(p.d, diasNoMes(a, m)));
  }
  const somar = (n, quanto, u) => (u === 'm' ? somarMeses(n, quanto) : n + quanto);

  // ---- quilometragem ----
  /** Leituras do painel mais o km anotado nos serviços, em ordem. No mesmo dia fica o maior. Ponto que volta para trás é ignorado. */
  function pontosKm(lugar, feitos) {
    const m = new Map();
    const por = (iso, km) => { const d = deIso(iso); if (d !== null && Number.isInteger(km)) m.set(d, Math.max(km, m.get(d) ?? 0)); };
    for (const l of lugar.leituras || []) por(l.data, l.km);
    for (const f of feitos) if (f.lugar === lugar.id && f.km !== null && !f.aprox) por(f.data, f.km);
    const l = [];
    for (const [data, km] of [...m].sort((a, b) => a[0] - b[0])) if (!l.length || km >= l.at(-1).km) l.push({ data, km });
    return l;
  }
  /** Ritmo em km por dia. Usa até um ano de leituras; com menos de 14 dias entre elas, vale o que a pessoa informou. */
  function ritmoKm(pontos, kmMes) {
    const u = pontos.at(-1);
    if (u) {
      const longe = pontos.filter((p) => u.data - p.data >= 14), p = longe.find((x) => u.data - x.data <= 365) || longe.at(-1);
      if (p) return { porDia: (u.km - p.km) / (u.data - p.data), fonte: 'leituras' };
    }
    return Number.isInteger(kmMes) && kmMes > 0 ? { porDia: (kmMes * 12) / 365.25, fonte: 'informado' } : null;
  }
  /** Km num dia: {km, estimado} ou null se não há como saber. */
  function kmNoDia(uso, d) {
    const { pontos, ritmo } = uso;
    if (!pontos.length) return null;
    const exato = pontos.find((p) => p.data === d);
    if (exato) return { km: exato.km, estimado: false };
    const antes = pontos.filter((p) => p.data < d).at(-1), depois = pontos.find((p) => p.data > d);
    if (antes && depois) return { km: Math.round(antes.km + ((depois.km - antes.km) * (d - antes.data)) / (depois.data - antes.data)), estimado: true };
    if (!ritmo) return null;
    const p = antes || depois;
    return { km: Math.max(0, Math.round(p.km + ritmo.porDia * (d - p.data))), estimado: true };
  }
  function uso(lugar, feitos) {
    const pontos = pontosKm(lugar, feitos);
    return { pontos, ritmo: ritmoKm(pontos, lugar.kmMes), ultima: pontos.at(-1) || null };
  }
  /** Confere uma leitura nova contra as vizinhas. salto: true pede que a pessoa confirme. */
  function conferirKm(pontos, d, km) {
    if (!Number.isInteger(km) || km < 0 || km > KM_MAX) return { ok: false, motivo: 'Escreva o km do painel, só números, como 48200.' };
    const antes = pontos.filter((p) => p.data < d).at(-1), depois = pontos.find((p) => p.data > d), mesmo = pontos.find((p) => p.data === d);
    if (antes && km < antes.km) return { ok: false, motivo: `Em ${br(antes.data)} já eram ${mil(antes.km)} km. Confira o número, ou corrija a leitura antiga.` };
    if (depois && km > depois.km) return { ok: false, motivo: `Em ${br(depois.data)} eram ${mil(depois.km)} km. Nesta data não pode ser mais que isso.` };
    return { ok: true, salto: (!!antes && (km - antes.km) / (d - antes.data) > 1000) || (!!mesmo && Math.abs(km - mesmo.km) > 1000) };
  }
  const mil = (n) => Math.round(n).toLocaleString('pt-BR');

  // ---- quando é a próxima vez ----
  const doCuidado = (estado, id) => estado.feitos.map((f, i) => ({ f, i })).filter((x) => x.f.cuidado === id).sort((a, b) => (a.f.data < b.f.data ? -1 : a.f.data > b.f.data ? 1 : a.i - b.i)).map((x) => x.f);

  /** Quanto dura um botijão ou galão: dias por unidade nas últimas 6 trocas com data certa. */
  function duracao(feitos) {
    const l = [];
    for (let k = 1; k < feitos.length; k++) {
      const a = feitos[k - 1], b = feitos[k], dias = deIso(b.data) - deIso(a.data);
      if (!a.aprox && !b.aprox && dias > 0) l.push({ dias, un: a.qtd || 1 });
    }
    const u = l.slice(-6);
    if (!u.length) return null;
    const cada = u.map((x) => x.dias / x.un);
    return { media: u.reduce((t, x) => t + x.dias, 0) / u.reduce((t, x) => t + x.un, 0), trocas: u.length, menor: Math.min(...cada), maior: Math.max(...cada) };
  }

  /** Vencimento de data fixa: a base mais quantos períodos já foram pagos. Contar sempre da base evita o dia 31 virar 28 para sempre. */
  function proximoVencimento(c, feitos) {
    const b = deIso(c.base);
    if (b === null) return null;
    if (!c.n) return feitos.some((f) => f.base === c.base) ? null : b;
    const pago = Math.max(-Infinity, ...feitos.filter((f) => f.base === c.base && f.vencia).map((f) => deIso(f.vencia)));
    let k = 0, d = b;
    while (d <= pago && k < 5000) d = somar(b, ++k * c.n, c.u);
    return d;
  }

  /** O período depois do que está vencendo agora. */
  function vencimentoSeguinte(c, feitos) {
    const agora = proximoVencimento(c, feitos);
    if (agora === null || !c.n) return null;
    const b = deIso(c.base);
    let k = 0, d = b;
    while (d <= agora && k < 5000) d = somar(b, ++k * c.n, c.u);
    return d;
  }

  /**
   * Situação de um cuidado hoje.
   * tipo: pergunta (falta responder quando foi), confira (a pessoa não sabe), semdata (falta km ou data), data.
   * motivo: tempo, km, data ou duracao. estimado: a data saiu do ritmo de km ou da média de duração.
   */
  function situacao(estado, c, hoje, usos) {
    const lugar = estado.lugares.find((l) => l.id === c.lugar), feitos = doCuidado(estado, c.id), ultimo = feitos.at(-1) || null;
    const r = { c, lugar, feitos, ultimo, tipo: 'data', data: null, original: null, motivo: null, estimado: false, aprox: !!(ultimo && ultimo.aprox), adiado: false, usado: null, kmAlvo: null, kmFalta: null, kmEstimado: false, media: null };
    const adiar = deIso(c.adiado);
    const fechar = () => {
      r.original = r.data;
      if (adiar !== null && (r.data === null ? r.tipo === 'confira' : adiar > r.data)) { r.data = adiar; r.adiado = true; }
      return r;
    };
    if (c.pergunta && !ultimo) { r.tipo = 'pergunta'; return r; }
    if (c.modo === 'data') {
      r.data = proximoVencimento(c, feitos);
      r.motivo = 'data';
      if (r.data === null) r.tipo = ultimo ? 'semdata' : 'confira';
      return fechar();
    }
    if (c.modo === 'duracao') {
      r.motivo = 'duracao';
      r.media = duracao(feitos);
      if (!ultimo) { r.tipo = 'semdata'; return r; }
      const d = deIso(ultimo.data), q = ultimo.qtd || 1;
      if (r.media) { r.data = d + Math.max(1, Math.round(r.media.media * q)); r.estimado = true; } else if (c.n) r.data = somar(d, c.n * q, c.u);
      else { r.tipo = 'semdata'; return r; }
      r.usado = (hoje - d) / (r.data - d);
      return fechar();
    }
    if (!ultimo) { r.tipo = 'confira'; return fechar(); }
    const d = deIso(ultimo.data), porTempo = c.n ? somar(d, c.n, c.u) : null;
    let porKm = null, kmUsado = null;
    if (c.km && lugar) {
      const u = (usos && usos.get(lugar.id)) || uso(lugar, estado.feitos), la = ultimo.km !== null ? { km: ultimo.km, estimado: false } : kmNoDia(u, d), agora = kmNoDia(u, hoje) || (u.ultima && { km: u.ultima.km, estimado: false });
      if (la && agora) {
        r.kmAlvo = la.km + c.km;
        r.kmFalta = r.kmAlvo - agora.km;
        r.kmEstimado = la.estimado || agora.estimado;
        kmUsado = (agora.km - la.km) / c.km;
        const passou = u.pontos.find((p) => p.data >= d && p.km >= r.kmAlvo);
        if (passou) porKm = passou.data;
        else if (u.ritmo && u.ritmo.porDia > 0) porKm = Math.max(d, u.ultima.data) + Math.max(0, Math.ceil((r.kmAlvo - Math.max(la.km, u.ultima.km)) / u.ritmo.porDia));
        if (porKm !== null && porKm - hoje > LONGE) porKm = null;
        r.kmPassou = !!passou;
      }
    }
    if (porTempo === null && porKm === null) { r.tipo = 'semdata'; r.motivo = 'km'; r.usado = kmUsado; return fechar(); }
    if (porTempo === null || (porKm !== null && porKm < porTempo)) { r.data = porKm; r.motivo = 'km'; r.estimado = !r.kmPassou; r.usado = kmUsado; }
    else { r.data = porTempo; r.motivo = 'tempo'; r.usado = Math.max((hoje - d) / Math.max(1, porTempo - d), kmUsado ?? 0); }
    return fechar();
  }

  /** Separa tudo em Agora, Este mês (próximos 30 dias), Depois e sem data. */
  function linhaDoTempo(estado, hoje, lugarId) {
    const usos = new Map(estado.lugares.map((l) => [l.id, uso(l, estado.feitos)]));
    const r = { agora: [], mes: [], depois: [], semdata: [], perguntas: [], todas: [] };
    for (const c of estado.cuidados) {
      if (lugarId && c.lugar !== lugarId) continue;
      const s = situacao(estado, c, hoje, usos);
      r.todas.push(s);
      if (s.tipo === 'pergunta') r.perguntas.push(s);
      else if (s.data === null) (s.tipo === 'confira' ? r.agora : r.semdata).push(s);
      else (s.data <= hoje ? r.agora : s.data <= hoje + DIAS_ESTE_MES ? r.mes : r.depois).push(s);
    }
    // Quem tem data vem antes de quem só precisa conferir.
    const ordem = (a, b) => (a.data ?? Infinity) - (b.data ?? Infinity) || 0;
    const porData = (a, b) => (a.data === b.data ? 0 : ordem(a, b));
    for (const k of ['agora', 'mes', 'depois']) r[k].sort(porData);
    return r;
  }

  // ---- dinheiro ----
  function gastos(estado, ano) {
    const l = new Map(estado.lugares.map((x) => [x.id, { lugar: x, centavos: 0, vezes: 0, grupos: new Map() }]));
    let total = 0;
    for (const f of estado.feitos) {
      if (f.centavos === null || Number(f.data.slice(0, 4)) !== ano || !l.has(f.lugar)) continue;
      const x = l.get(f.lugar), nome = nomeDoFeito(estado, f);
      x.centavos += f.centavos; x.vezes++; total += f.centavos;
      x.grupos.set(nome, (x.grupos.get(nome) || 0) + f.centavos);
    }
    return { total, lugares: [...l.values()].map((x) => ({ ...x, grupos: [...x.grupos].sort((a, b) => b[1] - a[1]) })) };
  }
  const nomeDoCuidado = (c) => (c.grupo ? `${c.nome} (${c.grupo})` : c.nome);
  function nomeDoFeito(estado, f) {
    const c = f.cuidado && estado.cuidados.find((x) => x.id === f.cuidado);
    return c ? nomeDoCuidado(c) : f.nome || 'Serviço';
  }

  /** Lê dinheiro. Vazio é null; errado vem com motivo. */
  function lerDinheiro(texto) {
    const t = String(texto ?? '').trim();
    if (!t) return { ok: true, centavos: null };
    const v = Base.numero(t), c = Math.round(v * 100);
    if (Number.isNaN(v) || v < 0) return { ok: false, motivo: 'Escreva o valor como 89,90, ou deixe em branco.' };
    if (Math.abs(v * 100 - c) > 1e-4) return { ok: false, motivo: 'Use no máximo dois números depois da vírgula.' };
    if (c > 1e9) return { ok: false, motivo: 'O valor passa de R$ 10 milhões. Confira.' };
    return { ok: true, centavos: c };
  }
  /** Lê número inteiro escrito à brasileira. Vazio é null; errado é NaN. */
  function lerInteiro(texto) {
    const t = String(texto ?? '').trim().replace(/\s*km$/i, '');
    if (!t) return null;
    const v = /^[\d.]+$/.test(t) ? Base.numero(t) : NaN;
    return Number.isInteger(v) ? v : NaN;
  }

  const UNIDADES = { d: [1, 'dia', 'dias'], s: [7, 'semana', 'semanas'], m: [1, 'mês', 'meses'], a: [12, 'ano', 'anos'] };
  /** Mostra 12 meses como 1 ano e 14 dias como 2 semanas. */
  function partirIntervalo(n, u) {
    if (u === 'm') return n % 12 === 0 ? { n: n / 12, u: 'a' } : { n, u };
    return n % 7 === 0 ? { n: n / 7, u: 's' } : { n, u };
  }
  function juntarIntervalo(n, u) {
    const v = n * UNIDADES[u][0], base = u === 's' ? 'd' : u === 'a' ? 'm' : u;
    return Number.isInteger(n) && n >= 1 && v <= (base === 'd' ? 3650 : 240) ? { n: v, u: base } : null;
  }
  function frequencia(c) {
    const t = [];
    if (c.km) t.push(mil(c.km) + ' km');
    if (c.n) { const p = partirIntervalo(c.n, c.u); t.push(p.n + ' ' + UNIDADES[p.u][p.n === 1 ? 1 : 2]); }
    if (c.modo === 'duracao') return t.length ? `dura uns ${t[0]}` : 'pelo ritmo das trocas';
    if (!t.length) return c.modo === 'data' ? 'uma vez só' : 'sem intervalo';
    return `a cada ${t.join(' ou ')}`;
  }

  // ---- conferir dado guardado ou trazido de fora ----
  const novoId = () => { const b = new Uint8Array(10); globalThis.crypto.getRandomValues(b); return [...b].map((x) => (x % 36).toString(36)).join('') + Date.now().toString(36); };
  const vazio = (hojeIso) => ({ v: 1, criado: hojeIso, copia: null, mudancas: 0, aviso: 'dia', lugares: [], cuidados: [], feitos: [] });
  const texto = (t, max) => (typeof t === 'string' ? t.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').trim().slice(0, max) : '');
  const inteiro = (v, min, max) => (Number.isInteger(v) && v >= min && v <= max ? v : null);
  const data = (t) => (deIso(t) === null ? null : t);
  const idOk = (t) => typeof t === 'string' && /^[a-z0-9]{3,40}$/.test(t);
  const TETO = { lugares: 200, cuidados: 5000, feitos: 50000 };

  /** Devolve {ok, estado, perdidos}. O que não dá para entender fica de fora e é contado; nunca passa adiante. */
  function conferirDados(d) {
    if (!d || typeof d !== 'object' || Array.isArray(d)) return { ok: false, motivo: 'Isto não é uma cópia desta ferramenta.' };
    if (Number.isInteger(d.v) && d.v > 1) return { ok: false, novo: true, motivo: 'Estes dados são de uma versão mais nova da ferramenta. Atualize a página e tente de novo.' };
    if (d.v !== 1 || !Array.isArray(d.lugares) || !Array.isArray(d.cuidados) || !Array.isArray(d.feitos)) return { ok: false, motivo: 'Isto não é uma cópia desta ferramenta.' };
    let perdidos = 0;
    const unir = (lista, teto, f) => {
      const vistos = new Set(), s = [];
      for (const x of lista) {
        const y = x && typeof x === 'object' && idOk(x.id) && !vistos.has(x.id) && s.length < teto ? f(x) : null;
        if (!y) { perdidos++; continue; }
        vistos.add(x.id);
        s.push({ id: x.id, mod: inteiro(x.mod, 0, Number.MAX_SAFE_INTEGER) ?? 0, ...y });
      }
      return s;
    };
    const lugares = unir(d.lugares, TETO.lugares, (x) => {
      const nome = texto(x.nome, 40);
      if (!nome || !['casa', 'carro', 'moto'].includes(x.tipo)) return null;
      const porDia = new Map();
      for (const l of Array.isArray(x.leituras) ? x.leituras : []) if (l && data(l.data) && inteiro(l.km, 0, KM_MAX) !== null) porDia.set(l.data, l.km); else perdidos++;
      return { tipo: x.tipo, nome, detalhe: texto(x.detalhe, 80), kmMes: inteiro(x.kmMes, 1, 50000), leituras: [...porDia].map(([data, km]) => ({ data, km })).sort((a, b) => (a.data < b.data ? -1 : 1)) };
    });
    const temLugar = new Set(lugares.map((l) => l.id));
    const cuidados = unir(d.cuidados, TETO.cuidados, (x) => {
      const nome = texto(x.nome, 60);
      if (!nome || !temLugar.has(x.lugar) || !['intervalo', 'data', 'duracao'].includes(x.modo)) return null;
      const u = x.u === 'd' ? 'd' : 'm', n = inteiro(x.n, 1, u === 'd' ? 3650 : 240), km = x.modo === 'intervalo' ? inteiro(x.km, 1, 500000) : null;
      if (x.modo === 'intervalo' && !n && !km) return null;
      return { lugar: x.lugar, grupo: texto(x.grupo, 40), nome, chave: texto(x.chave, 40), modo: x.modo, n, u, km, base: x.modo === 'data' ? data(x.base) : null, adiado: data(x.adiado), pergunta: x.pergunta === true, agenda: x.agenda === 'agora' ? 'agora' : data(x.agenda) };
    });
    const temCuidado = new Map(cuidados.map((c) => [c.id, c]));
    const feitos = unir(d.feitos, TETO.feitos, (x) => {
      const c = temCuidado.get(x.cuidado), lugar = c ? c.lugar : x.lugar, nome = texto(x.nome, 80);
      if (!data(x.data) || !temLugar.has(lugar) || (!c && !nome)) return null;
      return { cuidado: c ? c.id : null, lugar, nome, data: x.data, aprox: x.aprox === true, km: inteiro(x.km, 0, KM_MAX), centavos: inteiro(x.centavos, 0, 1e9), onde: texto(x.onde, 60), nota: texto(x.nota, 200), qtd: inteiro(x.qtd, 1, 99) ?? 1, base: data(x.base), vencia: data(x.vencia) };
    });
    return { ok: true, perdidos, estado: { v: 1, criado: data(d.criado), copia: data(d.copia), mudancas: inteiro(d.mudancas, 0, 1e9) ?? 0, aviso: ['dia', 'vespera', 'semana'].includes(d.aviso) ? d.aviso : 'dia', lugares, cuidados, feitos } };
  }

  const COLECOES = ['lugares', 'cuidados', 'feitos'];
  /** Junta a cópia ao que já existe. Mesmo item nos dois lados: vale o que foi mexido por último. */
  function juntar(aqui, vem) {
    const r = { ...aqui };
    for (const col of COLECOES) {
      const m = new Map(aqui[col].map((x) => [x.id, x]));
      for (const y of vem[col]) {
        const x = m.get(y.id);
        let fica = !x || y.mod > x.mod ? y : x;
        if (x && col === 'lugares') { const l = new Map([...(fica === y ? x : y).leituras, ...fica.leituras].map((z) => [z.data, z.km])); fica = { ...fica, leituras: [...l].map(([data, km]) => ({ data, km })).sort((a, b) => (a.data < b.data ? -1 : 1)) }; }
        m.set(y.id, fica);
      }
      r[col] = [...m.values()];
    }
    return r;
  }
  /** O que mudou entre dois estados, para desfazer só isso, mesmo que outra aba tenha mexido em outra coisa. */
  function diferenca(antes, depois) {
    const l = [];
    for (const col of COLECOES) {
      const a = new Map(antes[col].map((x, i) => [x.id, { x, i }])), b = new Map(depois[col].map((x) => [x.id, x]));
      for (const [id, { x, i }] of a) if (!b.has(id) || JSON.stringify(b.get(id)) !== JSON.stringify(x)) l.push({ col, id, volta: x, i });
      for (const id of b.keys()) if (!a.has(id)) l.push({ col, id, volta: null });
    }
    return l;
  }
  function desfazer(estado, mudancas) {
    const r = { ...estado };
    for (const col of COLECOES) r[col] = [...estado[col]];
    for (const { col, id, volta, i } of mudancas) {
      const k = r[col].findIndex((x) => x.id === id);
      if (!volta) { if (k >= 0) r[col].splice(k, 1); } else if (k >= 0) r[col][k] = volta;
      else r[col].splice(Math.min(i, r[col].length), 0, volta);
    }
    return r;
  }
  /** Avisa se há bastante coisa nova e faz mais de 30 dias que não baixa cópia. */
  function faltaCopia(estado, hoje) {
    const d = deIso(estado.copia) ?? deIso(estado.criado);
    return d !== null && estado.mudancas >= 5 && hoje - d > 30 ? { dias: hoje - d, nunca: !estado.copia } : null;
  }

  // ---- arquivo de agenda (iCalendar, RFC 5545) ----
  const octetos = (c) => { const p = c.codePointAt(0); return p < 0x80 ? 1 : p < 0x800 ? 2 : p < 0x10000 ? 3 : 4; };
  /** Linha com mais de 75 octetos continua na de baixo, que começa com espaço. */
  function dobrar(linha) {
    let saida = '', usados = 0;
    for (const c of linha) {
      const t = octetos(c);
      if (usados + t > 75) { saida += '\r\n '; usados = 1; }
      saida += c; usados += t;
    }
    return saida;
  }
  const escapar = (t) => String(t).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');
  const compacta = (n) => paraIso(n).replace(/-/g, '');
  // Evento de dia inteiro começa à meia-noite: 9 horas depois é 9h do dia.
  const ALARMES = { dia: ['PT9H'], vespera: ['-PT15H', 'PT9H'], semana: ['-P6DT15H', 'PT9H'] };
  /** Em que dia pôr na agenda. O que já venceu, ou vence hoje depois das 9h, vai para o próximo 9h, senão o alarme não tocaria. */
  const diaNaAgenda = (d, hoje, hora) => { const cedo = hora < 9 ? hoje : hoje + 1; return d === null || d < cedo ? cedo : d; };
  /** eventos: [{id, data, titulo, descricao}]. agora: milissegundos. O mesmo cuidado leva sempre o mesmo UID, e o SEQUENCE sobe com o relógio: continua subindo mesmo depois de trazer uma cópia antiga. */
  function ics(eventos, agora, aviso = 'dia') {
    if (!eventos.length) throw new Error('sem eventos');
    const carimbo = new Date(agora).toISOString().replace(/[-:]|\.\d+/g, ''), seq = Math.max(0, Math.floor((agora - Date.UTC(2026, 0, 1)) / 1000));
    const l = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//30 ferramentas//Casa e carro em dia//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    for (const e of eventos) {
      l.push('BEGIN:VEVENT', `UID:${e.id}@casa-e-carro.local`, `SEQUENCE:${seq}`, `DTSTAMP:${carimbo}`, `LAST-MODIFIED:${carimbo}`, `DTSTART;VALUE=DATE:${compacta(e.data)}`, `DTEND;VALUE=DATE:${compacta(e.data + 1)}`, `SUMMARY:${escapar(e.titulo)}`);
      if (e.descricao) l.push(`DESCRIPTION:${escapar(e.descricao)}`);
      l.push('TRANSP:TRANSPARENT');
      for (const t of ALARMES[aviso] || ALARMES.dia) l.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapar(e.titulo)}`, `TRIGGER:${t}`, 'END:VALARM');
      l.push('END:VEVENT');
    }
    l.push('END:VCALENDAR');
    return l.map(dobrar).join('\r\n') + '\r\n';
  }

  /** Acrescenta à lista que a Lista do mercado consome, sem repetir. */
  function paraMercado(lista, nome) {
    const l = Array.isArray(lista) ? lista : [], igual = (x) => x && typeof x.nome === 'string' && x.nome.trim().toLowerCase() === nome.toLowerCase();
    return l.some(igual) ? l : [...l, { nome, quantidade: null, de: 'Casa e carro em dia' }];
  }

  const Casa = { MESES, KM_MAX, UNIDADES, dia, partes, deIso, paraIso, br, diasNoMes, somarMeses, somar, mil, pontosKm, ritmoKm, kmNoDia, uso, conferirKm, doCuidado, duracao, proximoVencimento, vencimentoSeguinte, situacao, linhaDoTempo, gastos, nomeDoCuidado, nomeDoFeito, lerDinheiro, lerInteiro, partirIntervalo, juntarIntervalo, frequencia, novoId, vazio, texto, conferirDados, juntar, diferenca, desfazer, faltaCopia, dobrar, diaNaAgenda, ics, paraMercado };
  if (typeof module !== 'undefined' && module.exports) module.exports = Casa; else globalThis.Casa = Casa;
})();
