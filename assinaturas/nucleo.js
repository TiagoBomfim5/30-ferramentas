/* Acha assinatura no meio dos lançamentos. Regra pura, sem DOM. Dinheiro sempre em centavos; gasto é positivo. */
(function () {
  'use strict';
  const Servicos = typeof require === 'function' ? require('./servicos.js') : globalThis.Servicos;
  const Leitor = typeof require === 'function' ? require('./leitor.js') : globalThis.Leitor;
  const { norma, semAcento } = Leitor;

  // ---- datas ----
  const ms = (i) => Date.parse(i + 'T00:00:00Z');
  const dias = (a, b) => Math.round((ms(b) - ms(a)) / 864e5);
  const somaDias = (i, n) => new Date(ms(i) + n * 864e5).toISOString().slice(0, 10);
  const ehIso = (i) => typeof i === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(i) && !Number.isNaN(ms(i)) && new Date(ms(i)).toISOString().slice(0, 10) === i;
  /** Mesmo dia n meses depois. 31 de janeiro mais um mês é o último dia de fevereiro. */
  function somaMeses(i, n, diaCerto) {
    const [a, m, d] = i.split('-').map(Number), t = a * 12 + m - 1 + n, ano = Math.floor(t / 12), mes = (t % 12) + 1;
    return `${ano}-${String(mes).padStart(2, '0')}-${String(Math.min(diaCerto || d, new Date(Date.UTC(ano, mes, 0)).getUTCDate())).padStart(2, '0')}`;
  }

  // ---- nome do estabelecimento ----
  const CIDADES = 'SAO PAULO?|RIO DE JANE\\w*|BELO HORIZ\\w*|CURITIBA|PORTO ALEGRE?|SALVADOR|FORTALEZA|RECIFE|BRASILIA|MANAUS|BELEM|GOIANIA|CAMPINAS|OSASCO|BARUERI|GUARULHOS|SANTO ANDRE|SAO BERNARDO\\w*( DO( CAMPO?)?)?|SAO CAETANO( DO SUL?)?|DIADEMA|SANTOS|SOROCABA|RIBEIRAO PRETO?|SAO JOSE DOS( CAMPOS?)?|SAO JOSE DO RIO( PRETO)?|JUNDIAI|PIRACICABA|LONDRINA|MARINGA|JOINVILLE|FLORIANOPOL\\w*|BLUMENAU|VITORIA|VILA VELHA|SERRA|UBERLANDIA|CONTAGEM|BETIM|JUIZ DE FORA|NITEROI|DUQUE DE CAXIAS|NOVA IGUACU|SAO LUIS|TERESINA|NATAL|JOAO PESSOA|MACEIO|ARACAJU|CUIABA|CAMPO GRANDE|PALMAS|PORTO VELHO|RIO BRANCO|MACAPA|BOA VISTA|APARECIDA DE G\\w*|FEIRA DE SANTANA?|CAXIAS DO SUL?|PELOTAS|CANOAS|COTIA|MOGI DAS CRUZES?|SUZANO|TABOAO DA SERRA?|LIMEIRA|BAURU|FRANCA|AMERICANA|INDAIATUBA|SANTANA DE P\\w*|DUBLIN|STOCKHOLM|SAN FRANCISCO|LOS GATOS|AMSTERDAM|LUXEMBOURG|SINGAPORE';
  const UF = 'AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO|CA|NY';
  const FIM_CIDADE = new RegExp(`^(.*\\S) (?:${CIDADES})$`), FIM_UF = new RegExp(`^(.*\\S) (?:${UF})$`);
  const COMECOS = [
    /^COMPRA( (NO|COM|DE|EM|VIA|A|CARTAO|DEBITO|DEB|CREDITO|CRED|VISTA|NUPAY|VISA|MASTERCARD|MASTER|MC|ELO|INTERNACIONAL|NACIONAL|ONLINE))*(?= |$|[-:*])/,
    /^(DEBITO|CREDITO) (DE|NO) CARTAO\b/,
    /^(DEB(ITO)?\.? ?(EM )?(AUTOMATICO|AUTOMAT|AUTOM|AUT|CONTA)\b\.?|PIX AUTOMATICO|PAGAMENTO RECORRENTE|PAGAMENTO EFETUADO|(PAGAMENTO|PAGTO)( (DE|ELETRON|ELETRONICO|COBRANCA|CONTAS?|BOLETO|TITULO|EFETUADO))+|BOLETO (PAGO|DE COBRANCA)|PARCELADO)\b/,
    /^(RSHOP|RSCCB|RSCSS|RCHLO|PAY)[ -]+/,
    /^(ESTORNO|REEMBOLSO|DEVOLUCAO|CANCELAMENTO|CREDITO)( (DE|DA|DO|REF))*( COMPRA)?\b/,
    /^(PAGSEGURO|PAG|PG|MP|MERCADO ?PAGO|MERPAGO|MERCPAGO|EC|PP|PAYPAL|SUMUP|STONE|TON|CIELO|GETNET|REDE|PICPAY|ASAAS|EBN|EBANX|DL|DM|ZP|PAGARME|IUGU|VINDI|PAYU|DLOCAL|HTM|HOTMART|KIWIFY|EDUZZ|SQ|FS|FSP|CKO|STRIPE|INFINITEPAY|IP|NUPAY|ADYEN|CR|TICTO|GREENN|PADDLE(\.NET)?) ?\* ?/,
    /^(WWW\.|HELP\.|HTTPS?:\/\/)/,
    /^[\s\-:*.,|#"']+/,
  ];
  const GENERICO = /^(ACADEMIA|CLUBE|ESCOLA|COLEGIO|LOJA|CURSO|STUDIO|ESTUDIO|INSTITUTO|CENTRO|CLINICA|ASSOCIACAO|SEGURO|GRUPO|CASA|PLANO|SPORT|FITNESS|HOTEL)$/;
  const IGNORAR = /\bPAGAMENTO (RECEBIDO|EFETUADO$|DE FATURA|DA FATURA|FATURA|DE CARTAO|CARTAO|ON ?LINE|DEBITO AUTO|COM SALDO)|\bPAG(TO|AMENTO)?\.? (FATURA|CARTAO|CART CRED|FAT)|\bFATURA (PAGA|DE CARTAO|CARTAO|DO CARTAO)|^PAGAMENTO$|^PAGTO$|\bPAG(TO|AMENTO)? (POR|VIA) DEB|\bAPLICACAO|\bAPLIC\b|\bRESGATE|\bIOF\b|RENDIMENTO|\bCDB\b|\bJUROS|\bMULTA\b|\bENCARGO|ROTATIVO|\bSALDO\b|\bSAQUE|CREDITO ?EM ?CONTA|\bDINHEIRO GUARDADO/;
  const TRANSFERE = /\bPIX\b|\bTED\b|\bDOC \d|^DOC\b|\bTRANSF/;

  /** Tira da descrição o que não é o nome: maquininha, cidade, código, data e parcela. */
  function limpar(desc, contexto = {}) {
    let t = semAcento(desc).toUpperCase().replace(/\s+/g, ' ').trim();
    const bruto = norma(t), anuidade = /ANUIDADE/.test(bruto);
    const automatico = /PIX AUTOMATICO|DEB(ITO)? ?(EM )?(AUT|CONTA)/.test(bruto);
    const estorno = /\bESTORNO|\bREEMBOLSO|\bDEVOLUCAO|\bCANCELAMENTO/.test(bruto), transferencia = TRANSFERE.test(bruto) && !automatico, ignorar = IGNORAR.test(bruto) && !estorno;
    // 3/10 é parcela; 05/11 num extrato, perto do dia do lançamento, é a data da compra.
    let parcela = null;
    const ehData = (n, m) => contexto.tipo === 'extrato' && contexto.data && m <= 12 && n <= 31 && [0, -1, 1].some((k) => { const d = `${Number(contexto.data.slice(0, 4)) + k}-${String(m).padStart(2, '0')}-${String(n).padStart(2, '0')}`; return ehIso(d) && Math.abs(dias(d, contexto.data)) <= 7; });
    const dita = /\b(?:PARC(?:ELA)?|PCL?)\.? ?:? ?(\d{1,2}) ?(?:\/|DE|-) ?(\d{1,2})\b/.exec(t);
    const x = dita || [...t.matchAll(/(?:^|[\s\-*(])(\d{1,2}) ?(?:\/| DE ) ?(\d{1,2})(?![\d/])\)?/g)].find((y) => +y[1] >= 1 && +y[1] <= +y[2] && +y[2] >= 2 && +y[2] <= 72 && !ehData(+y[1], +y[2]));
    if (x && +x[1] >= 1 && +x[1] <= +x[2] && +x[2] >= 2) { if (!anuidade) parcela = { n: +x[1], de: +x[2] }; t = t.replace(x[0], ' '); }
    t = t.replace(/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/g, ' ').replace(/\b\d{1,2}(:|H)\d{2}(:\d{2})?\b/g, ' ').replace(/\s+/g, ' ').trim();
    for (let k = 0, antes = ''; k < 8 && antes !== t; k++) { antes = t; for (const c of COMECOS) t = t.replace(c, '').trim(); }
    if (transferencia) t = t.replace(/^(PIX|TED|DOC|TRANSF\w*)( (ENVIAD[AO]|RECEBID[AO]|TRANSF|QRS|QR CODE|DES|REM|EST|PARA|DE|PELO|PIX|ENTRE CONTAS|INTERNET|AGENDAD[AO]))*[ \-:]*/, '');
    t = t.replace(/ (USD|EUR|US\$) ?\d.*$/, '').replace(/^IFD ?\*/, 'IFOOD ');
    const servico = norma(t) || bruto;
    let s = servico.split(' ').filter((p, i) => !(/\d{5}/.test(p) || (/^\d{3,}$/.test(p) && i > 0) || (p.length >= 6 && /[A-Z]/.test(p) && (p.match(/\d/g) || []).length >= 2))).join(' ');
    let cortou = false;
    const tira = (re) => { const y = re.exec(s); if (y && y[1] && !GENERICO.test(y[1]) && y[1].length >= 3) { s = y[1]; return true; } return false; };
    if (tira(/^(.*\S) (?:BRA|BR|BRASIL|USA|US)$/)) cortou = true;
    const semUf = FIM_UF.exec(s);
    if (semUf && (cortou || FIM_CIDADE.test(semUf[1]))) tira(FIM_UF);
    tira(FIM_CIDADE);
    while (tira(/^(.*\S) (?:LTDA|S A|SA|EIRELI|EPP|ME|MEI|COM BR|COM|INC|LLC|\d{3,})$/));
    s = s.trim() || servico || 'SEM NOME';
    return { chave: s, servico, parcela, estorno, transferencia, ignorar, mensal: anuidade && !!x };
  }
  const MINUSCULAS = /^(DE|DA|DO|DAS|DOS|E|EM|NO|NA)$/;
  const bonito = (chave) => chave.split(' ').map((p, i) => (i && MINUSCULAS.test(p) ? p.toLowerCase() : p.length <= 2 && i ? p : p[0] + p.slice(1).toLowerCase())).join(' ');

  function reconhecer(servico) {
    for (const [nome, re, tipo, marcas = ''] of Servicos.ASSINATURAS) if (re.test(servico)) return { nome, tipo, avulso: marcas.includes('a'), dolar: marcas.includes('d'), anual: marcas.includes('n') };
    for (const [nome, re] of Servicos.CASA) if (re.test(servico)) return { nome, casa: true, tipo: 'casa' };
    return null;
  }

  // ---- juntar nomes parecidos ----
  function umaTroca(a, b) { // distância de edição no máximo 1
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    let j = 0; while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
    const ra = a.slice(i, a.length - j), rb = b.slice(i, b.length - j);
    return ra.length <= 1 && rb.length <= 1 && !/\d/.test(ra + rb);
  }
  /** Mesmo lugar escrito de dois jeitos: nome cortado pelo banco ou uma letra trocada. "Loja 1" e "Loja 2" continuam separadas. */
  function mesmoLugar(a, b) {
    if (a === b || semEspaco(a) === semEspaco(b)) return true;
    return quaseIgual(a, b);
  }
  const semEspaco = (t) => t.replace(/ /g, '');
  function quaseIgual(a, b) {
    const [c, l] = a.length < b.length ? [a, b] : [b, a];
    if (c.length < 10) return false;
    if (l.startsWith(c) && (l[c.length] !== ' ' || c.length >= 20) && !/\d/.test(l.slice(c.length))) return true;
    if (l.length - c.length > 1 || !umaTroca(a, b)) return false;
    // A letra trocada tem de estar numa palavra comprida: "Loja Sol" e "Loja Sul" são lugares diferentes.
    const pa = a.split(' '), pb = b.split(' '), i = pa.findIndex((p, k) => p !== pb[k]);
    return pa.length === pb.length && Math.min(pa[i].length, pb[i].length) >= 6;
  }
  function agruparChaves(chaves) {
    const pai = new Map(chaves.map((c) => [c, c]));
    const raiz = (c) => { while (pai.get(c) !== c) c = pai.get(c); return c; };
    const colado = new Map(), baldes = new Map();
    for (const c of chaves) { const k = semEspaco(c); if (colado.has(k)) pai.set(c, colado.get(k)); else colado.set(k, c); }
    for (const c of colado.values()) { const b = c.slice(0, 3); if (!baldes.has(b)) baldes.set(b, []); baldes.get(b).push(c); }
    for (const b of baldes.values()) for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) if (quaseIgual(b[i], b[j])) { const p = raiz(b[i]), q = raiz(b[j]); if (p !== q) pai.set(q, p); }
    return raiz;
  }

  // ---- períodos lidos ----
  function unirPeriodos(ps) {
    const r = [];
    for (const [a, b] of ps.filter((p) => ehIso(p?.[0]) && ehIso(p?.[1]) && p[0] <= p[1]).sort((x, y) => (x[0] < y[0] ? -1 : 1))) {
      const u = r[r.length - 1];
      if (u && dias(u[1], a) <= 14) { if (b > u[1]) u[1] = b; } else r.push([a, b]);
    }
    return r;
  }
  const coberto = (ps, d) => ps.some(([a, b]) => a <= d && d <= b);

  // ---- ritmo ----
  /** Dias entre cobranças. Mês que falta só é perdoado se nenhum arquivo cobre aquela data. */
  function ritmo(datas, periodos) {
    const g = datas.slice(1).map((d, i) => dias(datas[i], d));
    if (!g.length) return { ciclo: null, parte: 0 };
    if (g.every((x) => x >= 350 && x <= 380)) return { ciclo: 'ano', parte: 1 };
    if (g.length >= 3 && g.filter((x) => x >= 6 && x <= 8).length / g.length >= 0.7) return { ciclo: 'semana', parte: 1 };
    let bons = 0;
    g.forEach((x, i) => {
      const k = Math.round(x / 30.44);
      if (k < 1 || Math.abs(x - k * 30.44) > (k > 1 ? 7 : 6)) return;
      for (let j = 1; j < k; j++) { const m = somaMeses(datas[i], j); if (coberto(periodos, somaDias(m, -4)) && coberto(periodos, somaDias(m, 4))) return; }
      bons++;
    });
    return { ciclo: bons / g.length >= 0.6 ? 'mes' : 'irregular', parte: bons / g.length };
  }
  const VEZES = { mes: 12, ano: 1, semana: 52 };
  const porAno = (valor, ciclo) => valor * (VEZES[ciclo] || 12);

  // ---- séries dentro de um grupo ----
  const novaSerie = (extra) => ({ itens: [], id: null, ...extra });
  const distancia = (s, d) => s.itens.reduce((m, x) => { const n = Math.abs(dias(x.data, d)); return !m || n < m.n ? { n, x } : m; }, null);
  function encaixar(series, tx, folga) {
    let melhor = null;
    for (const s of series) {
      const perto = distancia(s, tx.data);
      if (!perto) continue;
      if (perto.n < ({ semana: 5, ano: 300 }[s.ciclo] || 20)) continue;
      const r = Math.max(tx.valor, perto.x.valor) / Math.min(tx.valor, perto.x.valor);
      if (r > (s.livre ? 50 : folga)) continue;
      const base = { semana: 7, ano: 365.25 }[s.ciclo] || 30.44, k = Math.max(1, Math.round(perto.n / base));
      const custo = Math.log(r) * 10 + Math.abs(perto.n - k * base) / 8 + (k - 1) * 0.2;
      if (!melhor || custo < melhor.custo) melhor = { s, custo };
    }
    if (melhor) melhor.s.itens.push({ ...tx, qtd: 1 });
    return !!melhor;
  }
  /** Separa cobranças de um mesmo nome em séries: a família com dois Spotify tem duas. */
  function separarSeries(txs, sementes, folga) {
    const series = sementes, sobra = [];
    const resto = txs.map((t) => ({ ...t }));
    for (const s of series) for (const c of s.itens) { const t = resto.find((x) => x.data === c.data && x.valor === c.valor); if (t) t.qtd -= c.qtd; }
    for (const t of resto) for (let k = 0; k < t.qtd; k++) sobra.push({ data: t.data, valor: t.valor });
    if (!series.length) { // semanal: mesmo valor a cada 7 dias
      for (const v of new Set(sobra.map((x) => x.valor))) {
        const l = sobra.filter((x) => x.valor === v);
        if (l.length >= 4 && ritmo(l.map((x) => x.data), []).ciclo === 'semana') { series.push(novaSerie({ ciclo: 'semana', itens: l.map((x) => ({ ...x, qtd: 1 })) })); for (const x of l) sobra.splice(sobra.indexOf(x), 1); }
      }
    }
    for (const t of sobra) if (!encaixar(series, t, folga)) series.push(novaSerie({ itens: [{ ...t, qtd: 1 }] }));
    // Sozinha, no mesmo dia e com o mesmo valor de outra: é cobrança em dobro, não outra assinatura.
    for (const s of [...series].reverse()) {
      if (s.id || s.itens.length !== 1) continue;
      const u = s.itens[0], par = series.find((o) => o !== s && o.itens.some((x) => x.data === u.data && x.valor === u.valor));
      if (par) { par.itens.find((x) => x.data === u.data && x.valor === u.valor).qtd++; series.splice(series.indexOf(s), 1); }
    }
    for (const s of series) s.itens.sort((a, b) => (a.data < b.data ? -1 : 1));
    return series;
  }

  function aumentoDe(itens) {
    const n = itens.length;
    if (n < 2) return null;
    const mudou = itens.slice(1).filter((x, i) => x.valor !== itens[i].valor).length;
    if (n >= 3 && mudou / (n - 1) > 0.5) return null; // muda quase todo mês: é câmbio ou consumo, não reajuste
    for (let i = n - 1; i > 0; i--) {
      const de = itens[i - 1].valor, para = itens[i].valor, dif = para - de;
      if (dif < 0) return null;
      if (dif >= 50 && dif / de >= 0.02) return { de, para, data: itens[i].data, dif };
    }
    return null;
  }

  // ---- análise ----
  const TIPO_FORTE = [[/ACADEMIA|FITNESS|CROSSFIT|PILATES/, 'academia'], [/SEGURO/, 'seguro'], [/CLUBE/, 'clube'], [/DOACAO/, 'doacao']];
  const tipoDaChave = (c) => (TIPO_FORTE.find(([re]) => re.test(c)) || [0, 'outro'])[1];

  /**
   * arquivos: [{ tipo, saida, lancamentos: [{ data, desc, bruto }] }]. estado: o que ficou guardado (ver estadoVazio).
   * Nada do que é lido fica no estado: quem guarda é atualizar(), e só o resumo das assinaturas.
   */
  function analisar(arquivos, estado, hoje) {
    const itens = Object.values(estado?.itens || {}), lancs = [], faixas = [];
    let total = 0;
    arquivos.forEach((a, f) => {
      let ini = null, fim = null;
      for (const l of a.lancamentos) {
        if (!ehIso(l.data) || !Number.isSafeInteger(l.bruto) || !l.bruto) continue;
        total++;
        const c = limpar(l.desc, { tipo: a.tipo, data: l.data });
        if (l.data <= somaDias(hoje, 45) && !c.parcela) { if (!ini || l.data < ini) ini = l.data; if (!fim || l.data > fim) fim = l.data; }
        if (c.ignorar) continue;
        const k = c.transferencia ? null : reconhecer(c.servico);
        lancs.push({ f, data: l.data, valor: c.estorno ? -Math.abs(l.bruto) : l.bruto * a.saida, desc: l.desc, k, ...c });
      }
      if (ini) faixas.push([ini, fim]);
    });
    const periodos = unirPeriodos([...(estado?.periodos || []), ...faixas].map((p) => [...p])), fim = periodos.length ? periodos[periodos.length - 1][1] : null, inicio = periodos[0]?.[0] || null;

    // Grupos: serviço conhecido pelo nome dele; o resto, por nome parecido.
    const chaves = [...new Set([...itens.filter((i) => i.grupo.startsWith('?')).map((i) => i.grupo.slice(1)), ...lancs.filter((l) => !l.k).map((l) => (l.transferencia ? 'PIX ' : '') + l.chave)])];
    const raiz = agruparChaves(chaves), grupos = new Map();
    const grupo = (id) => { if (!grupos.has(id)) grupos.set(id, { id, txs: [], k: null }); return grupos.get(id); };
    for (const l of lancs) {
      const id = l.k ? (l.k.casa ? 'casa:' + l.k.nome + ':' + l.chave : '=' + l.k.nome) : '?' + raiz((l.transferencia ? 'PIX ' : '') + l.chave);
      const g = grupo(id); g.k = l.k; g.transferencia = l.transferencia; g.chave = g.chave && g.chave.length <= l.chave.length ? g.chave : l.chave; g.txs.push(l);
    }
    for (const i of itens) {
      const id = i.grupo.startsWith('?') ? '?' + raiz(i.grupo.slice(1)) : i.grupo, g = grupo(id);
      (g.itens = g.itens || []).push(i);
      if (!g.k && id.startsWith('=')) { const s = Servicos.ASSINATURAS.find((a) => a[0] === id.slice(1)); if (s) g.k = { nome: s[0], tipo: s[2], avulso: (s[3] || '').includes('a'), dolar: (s[3] || '').includes('d'), anual: (s[3] || '').includes('n') }; }
      g.chave = g.chave || id.replace(/^[=?]|^casa:/, '');
    }

    const R = { assinaturas: [], confirmar: [], casa: [], parcelas: [], repetidas: [], dobros: [], periodos, inicio, fim, total };
    for (const g of grupos.values()) {
      const nome = g.k ? (g.k.casa ? (norma(g.k.nome) === g.chave ? g.k.nome : `${g.k.nome}: ${bonito(g.chave)}`) : g.k.nome) : bonito(g.chave.replace(/^PIX /, ''));
      const sementes = (g.itens || []).map((i) => novaSerie({ id: i.id, item: i, ciclo: i.cicloManual || (i.cobrancas.length > 1 ? i.ciclo : null), livre: i.forcada || i.decisao === 'nao-e', itens: i.cobrancas.map(([data, valor, qtd]) => ({ data, valor, qtd: qtd || 1 })) }));
      const { parcelas, compras, estornos, juntos } = semRepetir(g, sementes);
      for (const p of parcelas) R.parcelas.push({ nome, ...p });
      const txs = descontar(compras, estornos, sementes);
      const ficha = { grupo: g.id, chave: g.chave, nome, tipo: g.k?.tipo || tipoDaChave(g.chave), dolar: !!g.k?.dolar, avulso: !!g.k?.avulso, estornos };
      for (const d of [...parcelas.filter((p) => p.qtd > 1), ...txs.filter((t) => t.qtd > 1)]) {
        const vistos = sementes.some((s) => s.itens.length > 1) || txs.filter((t) => t.qtd > 1).length > 1;
        if (!g.transferencia && !Servicos.DOBRO_NORMAL.test(g.chave) && !Servicos.DOBRO_NORMAL.test(norma(nome)) && d.valor >= 300) R.dobros.push({ nome, data: d.data, valor: d.valor, qtd: d.qtd, grupo: g.id, repete: vistos });
      }
      if (!txs.length && !sementes.length) continue;
      if (g.itens?.some((i) => i.decisao === 'nao-e') && g.id[0] === '?' ) { for (const s of separarSeries(txs, sementes, 1.6).filter((x) => x.id)) R.assinaturas.push(montar(s, ficha, 'provavel', periodos, fim, hoje)); continue; }
      const forcada = sementes.find((s) => s.item.forcada);
      if (forcada) { for (const t of txs) if (!forcada.itens.some((x) => x.data === t.data && x.valor === t.valor)) forcada.itens.push({ ...t }); forcada.itens.sort((a, b) => (a.data < b.data ? -1 : 1)); R.assinaturas.push(montar(forcada, ficha, 'provavel', periodos, fim, hoje)); continue; }
      if (!sementes.length && (g.k?.casa || g.transferencia)) { const c = conta(txs, periodos); if (g.k?.casa || (c.ciclo === 'mes' && c.parecido)) R.casa.push({ ...ficha, ...c, transferencia: !!g.transferencia }); continue; }
      const conhecida = !!g.k && !g.k.casa, forte = Servicos.PALAVRA_FORTE.test(g.chave), rotina = !conhecida && !forte && Servicos.ROTINA.test(g.chave);
      if (!conhecida && !sementes.length && txs.length > 150) { R.repetidas.push({ ...ficha, ...conta(txs, periodos) }); continue; }
      const series = separarSeries(txs, sementes, conhecida ? (g.k.avulso ? 1.35 : 4) : 1.6), soma = txs.reduce((s, t) => s + t.qtd, 0);
      const antes = R.assinaturas.length + R.confirmar.length;
      const emSerie = series.filter((s) => s.itens.length > 1).reduce((s, x) => s + x.itens.reduce((q, i) => q + i.qtd, 0), 0);
      let deFora = 0;
      for (const s of series) {
        const n = s.itens.length, rit = ritmo(s.itens.map((x) => x.data), periodos);
        s.ciclo = s.item?.cicloManual || (rit.ciclo && rit.ciclo !== 'irregular' ? rit.ciclo : s.ciclo) || null;
        if (n === 1 && !s.item?.cicloManual) { // uma cobrança só não mostra o ritmo
          if (s.item) s.ciclo = s.item.ciclo; else if (conhecida && pareceAnual(g, s.itens[0].valor)) s.ciclo = 'ano';
          s.palpite = s.ciclo === 'ano';
        }
        const certeza = avaliar(s, { n, rit, conhecida, avulso: !!g.k?.avulso, forte, rotina, parte: emSerie / soma, sozinha: series.length === 1 });
        if (certeza === 'fora') { deFora += n; continue; }
        (certeza === 'confirmar' ? R.confirmar : R.assinaturas).push(montar(s, ficha, certeza, periodos, fim, hoje));
      }
      if (antes === R.assinaturas.length + R.confirmar.length && soma >= 3) {
        const c = conta(txs, periodos);
        (c.ciclo === 'mes' && !rotina && c.parecido ? R.casa : R.repetidas).push({ ...ficha, ...c });
      }
    }
    nomear(R);
    const ordem = (a, b) => b.anual - a.anual || (a.nome < b.nome ? -1 : 1);
    R.assinaturas.sort(ordem); R.confirmar.sort(ordem);
    R.casa.sort((a, b) => b.valor - a.valor); R.repetidas.sort((a, b) => b.soma - a.soma);
    R.dobros.sort((a, b) => (a.data < b.data ? 1 : -1));
    R.parcelas = juntarParcelas(R.parcelas, hoje);
    return R;

    /** O mesmo lançamento em dois arquivos conta uma vez; duas vezes no mesmo arquivo são duas cobranças. */
    function semRepetir(g, sementes) {
      const porChave = new Map();
      const soma = (f, l) => { const c = `${l.data}|${l.valor}|${l.parcela ? l.parcela.n + '/' + l.parcela.de : ''}`; if (!porChave.has(c)) porChave.set(c, { l, porArq: new Map() }); const p = porChave.get(c).porArq; p.set(f, (p.get(f) || 0) + (l.qtd || 1)); };
      for (const l of g.txs) soma(l.f, l);
      for (const s of sementes) { for (const c of s.itens) soma('memoria', c); for (const [data, v] of s.item.estornos || []) soma('memoria', { data, valor: -v }); }
      const parcelas = [], compras = [], estornos = [];
      for (const { l, porArq } of porChave.values()) {
        const qtd = Math.max(...porArq.values());
        if (l.valor < 0) estornos.push({ data: l.data, valor: -l.valor, qtd });
        else if (l.parcela) parcelas.push({ data: l.data, valor: l.valor, qtd, n: l.parcela.n, de: l.parcela.de });
        else compras.push({ data: l.data, valor: l.valor, qtd });
      }
      const porData = (a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : a.valor - b.valor);
      return { parcelas, compras: compras.sort(porData), estornos: estornos.sort(porData) };
    }
    /** Estorno do mesmo valor apaga a cobrança mais recente antes dele. O que não casa fica como desconto à parte. */
    function descontar(compras, estornos, sementes) {
      for (const e of estornos) for (let k = 0; k < e.qtd; k++) {
        const alvo = [...compras].reverse().find((c) => c.valor === e.valor && c.qtd > 0 && c.data <= e.data && dias(c.data, e.data) <= 120);
        if (!alvo) continue;
        alvo.qtd--; e.casou = true;
        for (const s of sementes) { const c = s.itens.find((x) => x.data === alvo.data && x.valor === alvo.valor && x.qtd > alvo.qtd); if (c) { c.qtd = alvo.qtd; break; } }
      }
      for (const s of sementes) s.itens = s.itens.filter((c) => c.qtd > 0);
      return compras.filter((c) => c.qtd > 0);
    }
  }
  // Ninguém paga R$ 360 por mês de antivírus: valor alto, visto uma vez, é o plano de um ano.
  const TETO_MENSAL = { video: 13000, musica: 6000, noticia: 13000 };
  const pareceAnual = (g, valor) => !g.txs.some((l) => l.mensal) && valor >= (g.k.anual ? 9000 : TETO_MENSAL[g.k.tipo] || Infinity);
  function conta(txs, periodos) {
    const v = txs.map((t) => t.valor), min = Math.min(...v), max = Math.max(...v), rit = ritmo([...new Set(txs.map((t) => t.data))], periodos);
    return { valor: v[v.length - 1], min, max, vezes: txs.length, soma: txs.reduce((s, t) => s + t.valor * t.qtd, 0), ultima: txs[txs.length - 1].data, ciclo: rit.ciclo, parecido: max / min <= 2.5, cobrancas: txs.map((t) => [t.data, t.valor, t.qtd]) };
  }
  function avaliar(s, o) {
    const v = s.itens.map((x) => x.valor), trocas = v.slice(1).filter((x, i) => x !== v[i]).length;
    if (s.id && !['confirmar'].includes(s.item.certeza)) return o.n >= 3 && o.rit.parte === 1 ? 'alta' : s.item.certeza === 'um-mes' && o.n > 1 ? (o.rit.ciclo === 'irregular' ? 'provavel' : 'alta') : s.item.certeza;
    if (!o.n) return s.id ? 'confirmar' : 'fora';
    const estavel = trocas / Math.max(1, o.n - 1) <= 0.5 && Math.max(...v) / Math.min(...v) <= 1.6;
    if (o.conhecida) {
      if (o.n === 1) return o.avulso ? 'confirmar' : 'um-mes';
      if (o.rit.ciclo !== 'irregular') return o.avulso && !estavel ? 'provavel' : 'alta';
      return o.avulso ? (o.n === 1 ? 'confirmar' : 'fora') : 'provavel';
    }
    if (o.n === 1) return o.forte && o.sozinha && !o.rotina ? 'confirmar' : s.id ? 'confirmar' : 'fora';
    if (o.rit.ciclo === 'irregular' || o.parte < 0.75) return 'fora';
    if (o.rotina) return 'fora';
    if (o.n === 2) return trocas === 0 || (o.forte && estavel) ? 'provavel' : 'fora';
    if (!estavel) return 'fora';
    return o.rit.parte === 1 ? 'alta' : 'provavel';
  }
  function montar(s, ficha, certeza, periodos, fim, hoje) {
    const it = s.itens, u = it[it.length - 1], item = s.item || {}, ciclo = item.cicloManual || s.ciclo || 'mes';
    const valor = u?.valor ?? item.valor ?? 0, passo = { mes: 30.44, ano: 365.25, semana: 7 }[ciclo];
    let proxima = null;
    if (u) {
      const dia = Math.max(...it.slice(-3).map((x) => (Math.abs(+x.data.slice(8) - +u.data.slice(8)) <= 3 ? +x.data.slice(8) : 0)));
      for (let k = 1; k < 700 && (!proxima || proxima < hoje); k++) proxima = ciclo === 'semana' ? somaDias(u.data, 7 * k) : somaMeses(u.data, ciclo === 'ano' ? 12 * k : k, dia);
    }
    const atraso = u && fim ? dias(u.data, fim) - passo : 0;
    const a = {
      id: s.id, grupo: ficha.grupo, chave: ficha.chave, nome: ficha.nome, tipo: ficha.tipo, dolar: ficha.dolar, certeza, ciclo, palpite: !!s.palpite, valor, anual: porAno(valor, ciclo), cobrancas: it.map((x) => [x.data, x.valor, x.qtd]), ultima: u?.data || null, desde: it[0]?.data || null, proxima,
      aumento: ficha.dolar ? null : aumentoDe(it), dobro: it.filter((x) => x.qtd > 1).map((x) => ({ data: x.data, valor: x.valor, qtd: x.qtd })),
      // Uma falta pode ser outro cartão ou fatura que não veio. Duas: parou.
      faltou: ciclo !== 'semana' && atraso > 10, sumiu: atraso > passo + 6 && certeza !== 'confirmar',
      nova: it.length > 0 && periodos.length > 0 && periodos.some(([x, y]) => x <= it[0].data && it[0].data <= y && dias(x, it[0].data) > 45) && ciclo === 'mes' && fim && dias(it[0].data, fim) < 62,
      estornos: ficha.estornos.filter((e) => it.length === 0 || e.valor <= valor * 3).map((e) => [e.data, e.valor]), estornoSolto: ficha.estornos.filter((e) => !e.casou).map((e) => [e.data, e.valor]),
      decisao: item.decisao || null, canceladaEm: item.canceladaEm || null, apelido: item.apelido || '', forcada: !!item.forcada, aindaPago: !!item.aindaPago,
    };
    a.cobrouDepois = a.decisao === 'cancelada' && a.canceladaEm ? it.filter((x) => x.data > a.canceladaEm).map((x) => ({ data: x.data, valor: x.valor })) : [];
    return a;
  }
  /** Dá um identificador que não muda de um mês para o outro. A segunda série do mesmo nome vira "#2". */
  function nomear(R) {
    const todas = [...R.assinaturas, ...R.confirmar], usados = new Set(todas.map((a) => a.id).filter(Boolean));
    for (const a of todas.filter((x) => !x.id).sort((x, y) => ((x.desde || '') < (y.desde || '') ? -1 : 1))) { let id = a.grupo, n = 1; while (usados.has(id)) id = `${a.grupo}#${++n}`; usados.add(id); a.id = id; }
    const porGrupo = new Map();
    for (const a of todas) { if (!porGrupo.has(a.grupo)) porGrupo.set(a.grupo, []); porGrupo.get(a.grupo).push(a); }
    for (const l of porGrupo.values()) { const vivas = l.filter((a) => a.decisao !== 'nao-e' && a.decisao !== 'cancelada' && !a.sumiu && a.certeza !== 'confirmar'); for (const a of vivas) a.irmas = vivas.length; }
  }
  /** Parcelas da mesma compra viram uma linha: quantas faltam e quanto. */
  function juntarParcelas(ps, hoje) {
    const m = new Map();
    for (const p of ps) {
      const c = `${p.nome}|${p.de}`, l = m.get(c) || m.set(c, []).get(c);
      const o = l.find((x) => Math.abs(x.valor - p.valor) <= Math.max(5, x.valor * 0.02) && !x.vistas.has(p.n)); // a primeira parcela costuma ter centavos a mais
      if (o) { o.vistas.add(p.n); if (p.n > o.n) Object.assign(o, { n: p.n, valor: p.valor, data: p.data }); } else l.push({ nome: p.nome, n: p.n, de: p.de, valor: p.valor, data: p.data, vistas: new Set([p.n]) });
    }
    return [...m.values()].flat().map(({ vistas, ...p }) => ({ ...p, faltam: p.de - p.n, resta: (p.de - p.n) * p.valor })).sort((a, b) => b.resta - a.resta);
  }

  const DENTRO = (a) => a.decisao !== 'nao-e' && a.decisao !== 'cancelada' && (!a.sumiu || a.aindaPago || a.decisao === 'nao-uso') && (a.certeza !== 'confirmar' || a.decisao === 'uso' || a.decisao === 'nao-uso');
  /** O número do alto: quanto por mês, quanto por ano, em quantas, e quanto sai se cortar o que não usa. */
  function somar(lista) {
    const dentro = lista.filter(DENTRO), ano = dentro.reduce((s, a) => s + a.anual, 0), cortar = dentro.filter((a) => a.decisao === 'nao-uso').reduce((s, a) => s + a.anual, 0);
    return { n: dentro.length, ano, mes: Math.round(ano / 12), cortar, nCortar: dentro.filter((a) => a.decisao === 'nao-uso').length, parecem: dentro.filter((a) => a.certeza === 'provavel' && !a.decisao).length, vistasUmaVez: dentro.filter((a) => a.certeza === 'um-mes' && !a.decisao).length, cortado: lista.filter((a) => a.decisao === 'cancelada' && !a.cobrouDepois.length).reduce((s, a) => s + a.anual, 0) };
  }

  // ---- o que fica guardado ----
  const estadoVazio = () => ({ v: 1, itens: {}, periodos: [], lidoEm: null, copiaEm: null, mudancas: 0 });
  const DECISOES = ['uso', 'nao-uso', 'nao-e', 'cancelada'];
  /** Guarda só o resumo por assinatura (nome, valor e datas das cobranças dela). O resto do extrato não entra. */
  function atualizar(estado, analise, hoje) {
    const itens = { ...estado.itens };
    for (const a of [...analise.assinaturas, ...analise.confirmar]) {
      const antes = itens[a.id] || {};
      itens[a.id] = { ...antes, id: a.id, grupo: a.grupo, nome: a.nome, tipo: a.tipo, certeza: a.certeza, ciclo: a.ciclo, valor: a.valor, cobrancas: a.cobrancas.slice(a.decisao === 'nao-e' ? -3 : -24), estornos: a.estornos.slice(-6), aindaPago: !!antes.aindaPago && a.sumiu, decisao: antes.decisao || null, mexido: antes.mexido || 0 };
    }
    return { ...estado, itens, periodos: analise.periodos.slice(-24), lidoEm: hoje, mudancas: (estado.mudancas || 0) + 1 };
  }
  function decidir(estado, a, mudanca, agora) {
    const antes = estado.itens[a.id] || { id: a.id, grupo: a.grupo, nome: a.nome, tipo: a.tipo || 'outro', certeza: a.certeza || 'provavel', ciclo: ['mes', 'ano', 'semana'].includes(a.ciclo) ? a.ciclo : 'mes', valor: a.valor, cobrancas: a.cobrancas.slice(-24), estornos: [] };
    return { ...estado, mudancas: (estado.mudancas || 0) + 1, itens: { ...estado.itens, [a.id]: { ...antes, ...mudanca, mexido: agora } } };
  }
  const curto = (t, n) => (typeof t === 'string' ? t.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n) : '');
  /** Confere campo a campo o que veio de fora. Devolve null se não for uma cópia desta ferramenta. */
  function validar(d) {
    if (!d || typeof d !== 'object' || d.v !== 1 || !d.itens || typeof d.itens !== 'object' || Array.isArray(d.itens)) return null;
    const e = estadoVazio(), cent = (v) => Number.isSafeInteger(v) && v > 0 && v < 1e11;
    for (const i of Object.values(d.itens).slice(0, 2000)) {
      if (!i || typeof i !== 'object') continue;
      const id = curto(i.id, 200), grupo = curto(i.grupo, 200), nome = curto(i.nome, 120);
      if (!id || !nome || !/^([=?]|casa:)./.test(grupo) || !/^([=?]|casa:)./.test(id)) continue;
      const cob = (Array.isArray(i.cobrancas) ? i.cobrancas : []).filter((c) => Array.isArray(c) && ehIso(c[0]) && cent(c[1])).map((c) => [c[0], c[1], Number.isInteger(c[2]) && c[2] > 0 && c[2] < 50 ? c[2] : 1]).sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(-24);
      if (!cob.length && !cent(i.valor)) continue;
      const ciclo = (c) => (Object.hasOwn(VEZES, c) ? c : null);
      e.itens[id] = { id, grupo, nome, tipo: curto(i.tipo, 20) || 'outro', certeza: ['alta', 'provavel', 'um-mes', 'confirmar'].includes(i.certeza) ? i.certeza : 'provavel', ciclo: ciclo(i.ciclo) || 'mes', cicloManual: ciclo(i.cicloManual), valor: cob.length ? cob[cob.length - 1][1] : i.valor, cobrancas: cob, estornos: (Array.isArray(i.estornos) ? i.estornos : []).filter((c) => Array.isArray(c) && ehIso(c[0]) && cent(c[1])).map((c) => [c[0], c[1]]).slice(-6), decisao: DECISOES.includes(i.decisao) ? i.decisao : null, canceladaEm: ehIso(i.canceladaEm) ? i.canceladaEm : null, apelido: curto(i.apelido, 60), forcada: i.forcada === true, aindaPago: i.aindaPago === true, mexido: Number.isFinite(i.mexido) && i.mexido > 0 ? i.mexido : 0 };
    }
    e.periodos = unirPeriodos((Array.isArray(d.periodos) ? d.periodos : []).slice(0, 200).map((p) => (Array.isArray(p) ? [p[0], p[1]] : null)).filter(Boolean)).slice(-24);
    e.lidoEm = ehIso(d.lidoEm) ? d.lidoEm : null; e.copiaEm = ehIso(d.copiaEm) ? d.copiaEm : null; e.mudancas = Number.isInteger(d.mudancas) && d.mudancas > 0 ? d.mudancas : 0;
    return e;
  }
  /** Junta dois estados sem perder nada. Na mesma assinatura vale a decisão mais nova. */
  function juntar(a, b) {
    const itens = { ...a.itens };
    for (const i of Object.values(b.itens)) {
      const o = itens[i.id];
      if (!o) { itens[i.id] = i; continue; }
      const m = new Map();
      for (const c of [...o.cobrancas, ...i.cobrancas]) { const k = c[0] + '|' + c[1], x = m.get(k); if (!x || c[2] > x[2]) m.set(k, c); }
      const cobrancas = [...m.values()].sort((x, y) => (x[0] < y[0] ? -1 : 1)).slice(-24);
      const est = new Map([...o.estornos, ...i.estornos].map((c) => [c.join('|'), c]));
      itens[i.id] = { ...((i.mexido || 0) > (o.mexido || 0) ? i : o), cobrancas, estornos: [...est.values()].slice(-6), valor: cobrancas.length ? cobrancas[cobrancas.length - 1][1] : o.valor };
    }
    return { ...a, itens, periodos: unirPeriodos([...a.periodos, ...b.periodos].map((p) => [...p])).slice(-24), lidoEm: [a.lidoEm, b.lidoEm].filter(Boolean).sort().pop() || null, mudancas: (a.mudancas || 0) + 1 };
  }
  /** Lembrete discreto de cópia: há o que perder e faz 30 dias (ou nunca foi feita). */
  function faltaCopia(e, hoje) {
    const decididas = Object.values(e.itens).filter((i) => i.decisao).length;
    if (decididas < 3 || !e.mudancas) return null;
    if (!e.copiaEm) return { nunca: true };
    const n = dias(e.copiaEm, hoje);
    return n >= 30 ? { dias: n } : null;
  }

  // ---- lembrete na agenda ----
  const escapar = (t) => String(t).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');
  function dobrar(linha) { // RFC 5545: no máximo 75 bytes por linha
    let saida = '', usados = 0;
    for (const c of linha) { const t = new TextEncoder().encode(c).length; if (usados + t > 75) { saida += '\r\n '; usados = 1; } saida += c; usados += t; }
    return saida;
  }
  /** Três dias antes da próxima cobrança; se já passou, amanhã. */
  function diaDoLembrete(a, hoje) { const d = a.proxima ? somaDias(a.proxima, -3) : null; return d && d > hoje ? d : somaDias(hoje, 1); }
  function ics({ id, titulo, texto, data }, agora) {
    const carimbo = new Date(agora).toISOString().replace(/[-:]|\.\d+/g, ''), dia = data.replace(/-/g, '');
    let h = 0; for (const c of id) h = (Math.imul(h, 31) + c.codePointAt(0)) >>> 0;
    // Hora sem fuso: toca às 9h de onde o celular estiver.
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//30 ferramentas//Assinaturas esquecidas//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT', `UID:cancelar-${h.toString(36)}-${dia}@assinaturas.local`, `DTSTAMP:${carimbo}`, `DTSTART:${dia}T090000`, `DTEND:${dia}T091500`, `SUMMARY:${escapar(titulo)}`, `DESCRIPTION:${escapar(texto)}`, 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapar(titulo)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].map(dobrar).join('\r\n') + '\r\n';
  }

  /** O caminho geral para cancelar, por tipo. Sem link nem telefone: isso muda e quem confirma é a empresa. */
  function comoCancelar(tipo) {
    const fim = 'Guarde o e-mail ou o número de protocolo e confira a próxima fatura.';
    const p = {
      loja: ['Abra as assinaturas da sua conta na loja do celular (nos ajustes do iPhone ou no Google Play).', 'Ache o aplicativo que cobra esse valor e cancele por lá. Apagar o aplicativo não cancela.'],
      academia: ['Leia no contrato se há prazo mínimo, multa ou aviso prévio.', 'Peça o cancelamento por escrito, no aplicativo ou na recepção.'],
      banco: ['Procure a tarifa ou o serviço no aplicativo do banco, ou peça no atendimento.', 'Pergunte pelo pacote gratuito de serviços essenciais e se dá para zerar a cobrança.'],
      seguro: ['Peça ao banco ou à seguradora o cancelamento e pergunte até quando vale a cobertura.', 'Veja antes se você não depende desse seguro.'],
      clube: ['Entre na sua conta do clube e procure assinatura ou plano.', 'Use antes os pontos ou créditos que se perdem no cancelamento.'],
      doacao: ['Escreva para a instituição pedindo para encerrar a doação mensal.'],
    }[tipo] || ['Entre na sua conta, no site ou no aplicativo do serviço, e procure assinatura, plano ou cobrança.', 'Se você assinou pela loja do celular, cancele nas assinaturas da loja. Apagar o aplicativo não cancela.'];
    return [...p, fim];
  }

  const Assinaturas = { limpar, bonito, reconhecer, mesmoLugar, ritmo, analisar, somar, dentro: DENTRO, porAno, atualizar, decidir, validar, juntar, faltaCopia, estadoVazio, comoCancelar, diaDoLembrete, ics, somaMeses, somaDias, dias, ehIso };
  if (typeof module !== 'undefined' && module.exports) module.exports = Assinaturas; else globalThis.Assinaturas = Assinaturas;
})();
