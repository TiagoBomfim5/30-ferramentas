/* Lê fatura e extrato (CSV, OFX, texto e linhas de PDF) e devolve lançamentos. Sem DOM. */
(function () {
  'use strict';
  const Base = typeof require === 'function' ? require('./base/base.js') : globalThis.Base;
  const Servicos = typeof require === 'function' ? require('./servicos.js') : globalThis.Servicos;

  const semAcento = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const norma = (t) => semAcento(t).toUpperCase().replace(/[^A-Z0-9+]+/g, ' ').trim();
  const espacos = (t) => String(t ?? '').replace(/[\u00a0\u2000-\u200b\u202f\ufeff]/g, ' ').replace(/[\u2212\u2012-\u2015]/g, '-');

  // ---- arquivo ----
  /** Bytes viram texto. Tenta UTF-8 à risca; se não for, é o latim do Windows. */
  function decodificar(bytes) {
    const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
    if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); }
  }
  /** O que o arquivo é, pelos primeiros bytes e não pelo nome. */
  function tipoDoArquivo(bytes) {
    const ini = String.fromCharCode(...bytes.slice(0, 1024));
    if (ini.includes('%PDF-')) return 'pdf';
    if (ini.startsWith('PK')) return 'xlsx';
    if (ini.startsWith('\u00d0\u00cf\u0011\u00e0')) return 'xls';
    if (/^(\u00ff\u00d8\u00ff|\u0089PNG|GIF8|RIFF....WEBP)|^....ftyp(heic|heif|mif1|avif)/.test(ini)) return 'imagem';
    const semBom = ini.startsWith('\u00ff\u00fe') || ini.startsWith('\u00fe\u00ff');
    if (!semBom && ini.includes('\u0000')) return 'outro';
    return 'texto';
  }

  // ---- dinheiro ----
  /** "R$ 1.234,56", "-55.90", "55,90 D", "(12,00)" em centavos inteiros. NaN se não for dinheiro. */
  function dinheiro(texto) {
    let s = espacos(texto).trim().toUpperCase(), sinal = 1;
    if (!s || /\d\s+\d/.test(s)) return NaN;
    const par = /^\((.+)\)$/.exec(s);
    if (par) { sinal = -1; s = par[1]; }
    s = s.replace(/R\$|US\$|\bBRL\b|\bUSD\b|\s/g, '');
    const fim = /(DB|CR|D|C|-|\+)$/.exec(s);
    if (fim) { if (/^(DB|D|-)$/.test(fim[1])) sinal = -sinal; s = s.slice(0, -fim[1].length); }
    if (/^[-+]/.test(s)) { if (s[0] === '-') sinal = -Math.abs(sinal); s = s.slice(1); }
    if (!/^\d[\d.,]*$/.test(s)) return NaN;
    const v = s.lastIndexOf(','), p = s.lastIndexOf('.');
    let int, dec = '';
    if (v >= 0 && p >= 0) {
      const c = v > p ? ',' : '.', m = c === ',' ? '.' : ',';
      if (s.split(c).length !== 2) return NaN;
      [int, dec] = s.split(c);
      if (!new RegExp(`^\\d{1,3}(\\${m}\\d{3})+$`).test(int)) return NaN;
      int = int.split(m).join('');
    } else if (v >= 0) {
      if (/^\d{1,3}(,\d{3}){2,}$/.test(s)) int = s.split(',').join('');
      else if (s.split(',').length === 2) [int, dec] = s.split(','); else return NaN;
    } else if (p >= 0) {
      if (/^\d{1,3}(\.\d{3})+$/.test(s)) int = s.split('.').join('');
      else if (s.split('.').length === 2) [int, dec] = s.split('.'); else return NaN;
    } else int = s;
    if (int.length > 10) return NaN;
    const cent = Number(int) * 100 + Math.round(Number('0.' + (dec || '0')) * 100);
    return cent === 0 ? 0 : sinal * cent;
  }
  const temCentavos = (t) => /[.,]\d{1,2}\)?\s*(D|C|DB|CR|-)?$/i.test(espacos(t).trim());

  // ---- data ----
  const MES3 = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
  const MES_EN = { FEB: 2, APR: 4, MAY: 5, AUG: 8, SEP: 9, OCT: 10, DEC: 12 };
  const NOMES = '(?:JAN(?:EIRO)?|FEV(?:EREIRO)?|MAR(?:CO|\\u00c7O)?|ABR(?:IL)?|MAIO?|JUN(?:HO)?|JUL(?:HO)?|AGO(?:STO)?|SET(?:EMBRO)?|OUT(?:UBRO)?|NOV(?:EMBRO)?|DEZ(?:EMBRO)?|FEB|APR|MAY|AUG|SEP|OCT|DEC)';
  const DATA_TXT = `\\b(?:\\d{4}-\\d{2}-\\d{2}|\\d{1,2}[\\/.-]\\d{1,2}[\\/.-](?:\\d{4}|\\d{2})|\\d{1,2}\\/\\d{2}|\\d{1,2}\\s*[\\/-]?\\s*(?:DE\\s+)?${NOMES}\\b\\.?(?:\\s*[\\/-]?\\s*(?:DE\\s+)?20\\d{2})?)(?![\\d\\/])`;
  const diasNoMes = (a, m) => new Date(Date.UTC(a, m, 0)).getUTCDate();
  const existe = (a, m, d) => m >= 1 && m <= 12 && d >= 1 && d <= diasNoMes(a ?? 2024, m) && (a == null || (a >= 1990 && a <= 2100));
  /** Texto de data em {a, m, d}. a é null quando o ano não está escrito. */
  function data(texto) {
    const s = semAcento(espacos(texto)).trim().toUpperCase();
    let x;
    const certo = (a, m, d) => (existe(a, m, d) ? { a, m, d } : null);
    if ((x = /^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})(?:[T\s].*)?$/.exec(s))) return certo(+x[1], +x[2], +x[3]);
    if ((x = /^(\d{4})(\d{2})(\d{2})(?:\d{6}.*|\[.*)?$/.exec(s))) return certo(+x[1], +x[2], +x[3]);
    if ((x = /^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4}|\d{2})(?:\s+\d{1,2}:.*|\s+[AS]S?\s.*)?$/.exec(s))) { const a = x[3].length === 2 ? 2000 + +x[3] : +x[3]; return certo(a, +x[2], +x[1]); }
    if ((x = /^(\d{1,2})\/(\d{1,2})$/.exec(s))) return certo(null, +x[2], +x[1]);
    if ((x = /^(\d{1,2})\s*[\/-]?\s*(?:DE\s+)?([A-Z]{3})[A-Z]*\.?(?:\s*[\/-]?\s*(?:DE\s+)?(\d{4}|\d{2}))?$/.exec(s))) {
      const m = MES3.indexOf(x[2]) + 1 || MES_EN[x[2]];
      return m ? certo(x[3] ? (x[3].length === 2 ? 2000 + +x[3] : +x[3]) : null, m, +x[1]) : null;
    }
    return null;
  }
  const iso = ({ a, m, d }) => `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const somaDias = (i, n) => new Date(Date.parse(i + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  /** Data que serve de referência para o ano: o vencimento, ou a data completa mais recente que não esteja no futuro distante. */
  function referencia(texto, hoje) {
    const t = semAcento(espacos(texto)).toUpperCase().slice(0, 400000), teto = somaDias(hoje, 45);
    const venc = new RegExp(`VENC(?:IMENTO|TO|E)?[^0-9]{0,40}(${DATA_TXT})`, 'g');
    for (const x of t.matchAll(venc)) { const d = data(x[1]); if (d?.a && iso(d) <= teto) return iso(d); }
    let maior = null;
    for (const x of t.matchAll(new RegExp(DATA_TXT, 'g'))) { const d = data(x[0]); if (d?.a && iso(d) <= teto && (!maior || iso(d) > maior)) maior = iso(d); }
    return maior || hoje;
  }
  /** Sem ano escrito, vale o ano mais recente que não passe da referência. */
  function comAno(d, ref) {
    if (d.a) return iso(d);
    let a = Number(ref.slice(0, 4));
    if (iso({ ...d, a }) > somaDias(ref, 3)) a--;
    while (!existe(a, d.m, d.d)) a--;
    return iso({ ...d, a });
  }

  // ---- sinal: qual lado é gasto ----
  const ENTRA = /\bRECEBID|\bESTORNO|\bREEMBOLSO|\bSALARIO|\bDEPOSITO|\bRENDIMENTO|\bRESGATE|\bCASHBACK|\bPROVENTO|\bDEVOLUCAO|\bCREDITO DE|\bPAGAMENTO ON ?LINE|^PAGAMENTO$|\bPAGAMENTO EFETUADO$|^PAGTO\b/;
  const SAI = /\bCOMPRA|\bENVIAD|\bDEBITO|\bDEB\b|\bSAQUE|\bTARIFA|\bPAGAMENTO DE\b|\bPARC(ELA)?\b/;
  function ladoDoGasto(lancs) {
    let neg = 0, pos = 0, nNeg = 0, nPos = 0;
    for (const l of lancs) {
      const t = norma(l.desc), s = Math.sign(l.bruto);
      if (!s) continue;
      if (s < 0) nNeg++; else nPos++;
      const peso = ENTRA.test(t) ? -3 : SAI.test(t) || Servicos.ASSINATURAS.some((a) => a[1].test(t)) ? 2 : 0;
      if (!peso) continue;
      if ((peso > 0) === (s < 0)) neg += Math.abs(peso); else pos += Math.abs(peso);
    }
    if (nNeg + nPos) { neg += (4 * nNeg) / (nNeg + nPos); pos += (4 * nPos) / (nNeg + nPos); }
    return neg > pos ? -1 : 1;
  }

  const PULAR = /^(SALDO|S A L D O|SDO\b|TOTAL|SUBTOTAL|LIMITE|VENCIMENTO|PAGAMENTO MINIMO|VALOR TOTAL|FATURA ANTERIOR|LANCAMENTOS|PROXIMA FATURA|DEMAIS FATURAS|MELHOR DIA|ENCARGOS|EMITID|EMISSAO|POSTAGEM|PERIODO|FECHAMENTO|DESPESAS DA FATURA|RESUMO)|\bSALDO (ANTERIOR|DO DIA|FINAL|INICIAL|ATUAL|TOTAL|DISPONIVEL|BLOQ|EM C)/;

  // ---- tabela (CSV) ----
  const papelDoCabecalho = (h) => {
    const t = norma(h);
    if (!t) return '';
    if (/\bSALDO|\bBALANCE/.test(t)) return 'saldo';
    if (/^(DATA|DATE|DT)\b/.test(t)) return /BALANCETE|CONTABIL|VENC|PAGAMENTO/.test(t) ? 'data2' : 'data';
    if (/\bUS\b|\bUSD\b|DOLAR|COTACAO|MOEDA|\bIOF\b/.test(t)) return 'outro';
    if (/^(CREDITO|ENTRADA|CREDIT)/.test(t)) return 'credito';
    if (/^(DEBITO|SAIDA|DEBIT)/.test(t)) return 'debito';
    if (/PARCELA|INSTALLMENT/.test(t) && !/VALOR/.test(t)) return 'parcela';
    if (/VALOR|AMOUNT|QUANTIA|MONTANTE|PRECO/.test(t)) return 'valor';
    if (/^(TIPO|D C|DC|NATUREZA|TIPO LANCAMENTO|TIPO DE)/.test(t)) return 'tipo';
    if (/CATEGOR|CARTAO|\bCPF|TITULAR|PORTADOR|SITUACAO|STATUS|IDENTIFICADOR|DEPENDENCIA|DOCTO|DOCUMENTO|\bDOC\b|NUMERO|\bAGENCIA|^ID$|^N\b|\bCONTA$|\bHORA/.test(t)) return 'outro';
    if (/DESCRI|TITULO|TITLE|LANCAMENTO|HISTORICO|ESTABELEC|\bMEMO|DETALHE|FAVORECID|MERCHANT|\bNOME|\bLOJA|\bTRANSACAO/.test(t)) return 'desc';
    return '';
  };
  function partirTabela(texto) {
    let melhor = null;
    for (const sep of [';', '\t', ',', '|']) {
      if (!texto.includes(sep)) continue;
      const linhas = Base.lerCsv(texto, sep);
      if (sep === ',') colarCentavos(linhas);
      let n = 0;
      for (const l of linhas) { const c = l.map((x) => x.trim()), d = c.findIndex((x) => x && data(x)); if (d >= 0 && c.length >= 3 && c.some((x, i) => i !== d && x && !data(x) && !Number.isNaN(dinheiro(x)))) n++; }
      if (!melhor || n > melhor.n) melhor = { sep, linhas, n };
    }
    return melhor;
  }
  // "05/11/2026,NETFLIX,55,90": vírgula separa coluna e também centavos. Se sobra uma célula em relação ao cabeçalho, cola as duas.
  function colarCentavos(linhas) {
    const cab = linhas.find((l) => l.filter((c) => papelDoCabecalho(c)).length >= 2);
    if (!cab) return;
    const n = cab.length, casos = linhas.filter((l) => l !== cab && l.length === n + 1);
    if (casos.length < (linhas.length - 1) * 0.6) return;
    for (const l of casos) for (let i = l.length - 2; i >= 1; i--) if (/^\s*-?\s*(R\$)?\s*-?[\d.]+$/.test(l[i]) && /^\d{2}\s*$/.test(l[i + 1])) { l.splice(i, 2, l[i] + ',' + l[i + 1]); break; }
  }
  /** Descobre o papel de cada coluna pelo conteúdo; o cabeçalho só desempata. */
  function acharColunas(linhas) {
    const nCols = Math.max(...linhas.map((l) => l.length)), idx = [...Array(nCols).keys()];
    const cel = (l, c) => (l[c] ?? '').trim();
    const comData = linhas.filter((l) => idx.some((c) => cel(l, c) && data(cel(l, c))));
    const mapa = { data: -1, desc: [], valor: -1, credito: -1, debito: -1, parcela: -1, tipo: -1 };
    if (!comData.length) return { mapa, cabecalho: null, nCols };
    const primeira = linhas.indexOf(comData[0]);
    let cabecalho = null;
    for (let i = primeira - 1; i >= 0 && i >= primeira - 6 && !cabecalho; i--) if (linhas[i].filter((c) => papelDoCabecalho(c)).length >= 2) cabecalho = linhas[i];
    const papel = idx.map((c) => (cabecalho ? papelDoCabecalho(cabecalho[c]) : ''));
    const parte = (c, f) => { const v = comData.map((l) => cel(l, c)).filter(Boolean); return v.length ? v.filter(f).length / v.length : 0; };
    const cheias = (c) => comData.filter((l) => cel(l, c)).length / comData.length;
    const datas = idx.filter((c) => parte(c, (x) => !!data(x)) >= 0.6 && cheias(c) >= 0.5);
    mapa.data = datas.find((c) => papel[c] === 'data') ?? datas.find((c) => papel[c] !== 'data2') ?? datas[0] ?? -1;
    const ehDinheiro = (c) => !datas.includes(c) && parte(c, (x) => !Number.isNaN(dinheiro(x))) >= 0.7;
    const din = idx.filter(ehDinheiro);
    mapa.credito = din.find((c) => papel[c] === 'credito') ?? idx.find((c) => papel[c] === 'credito') ?? -1;
    mapa.debito = din.find((c) => papel[c] === 'debito') ?? idx.find((c) => papel[c] === 'debito') ?? -1;
    if (mapa.credito < 0 || mapa.debito < 0) {
      mapa.credito = mapa.debito = -1;
      const comNome = din.filter((c) => papel[c] === 'valor');
      if (comNome.length) mapa.valor = comNome.find((c) => /R\$|\bBRL|REAIS/i.test(cabecalho[c])) ?? comNome[0];
      else {
        const cand = din.filter((c) => !['saldo', 'outro', 'parcela', 'desc'].includes(papel[c]) && parte(c, temCentavos) >= 0.5);
        mapa.valor = (cand.length > 1 ? cand.find((c) => !pareceSaldo(comData, c, cand, cel)) : cand[0]) ?? cand[0] ?? -1;
      }
    }
    const usadas = new Set([mapa.data, mapa.valor, mapa.credito, mapa.debito, ...datas]);
    const texto = idx.filter((c) => !usadas.has(c) && parte(c, (x) => /[A-Za-z\u00c0-\u00ff]{3}/.test(x)) >= 0.5);
    mapa.desc = texto.filter((c) => papel[c] === 'desc');
    if (!mapa.desc.length) {
      const nota = (c) => new Set(comData.map((l) => cel(l, c))).size * Math.min(12, comData.reduce((s, l) => s + cel(l, c).length, 0) / comData.length);
      const cand = texto.filter((c) => papel[c] === '').sort((a, b) => nota(b) - nota(a));
      if (cand.length) mapa.desc = [cand[0]];
    }
    mapa.parcela = idx.find((c) => papel[c] === 'parcela' && !usadas.has(c)) ?? -1;
    mapa.tipo = idx.find((c) => papel[c] === 'tipo' && !usadas.has(c)) ?? idx.find((c) => !usadas.has(c) && cheias(c) > 0.8 && parte(c, (x) => /^(D|C|DEBITO|CREDITO|ENTRADA|SAIDA)$/.test(norma(x))) === 1) ?? -1;
    return { mapa, cabecalho, nCols };
  }
  // Coluna de saldo: cada linha é a anterior mais (ou menos) o valor da outra coluna.
  function pareceSaldo(linhas, c, cand, cel) {
    let ok = 0, n = 0;
    for (const o of cand) {
      if (o === c) continue;
      ok = n = 0;
      for (let i = 1; i < linhas.length; i++) {
        const s0 = dinheiro(cel(linhas[i - 1], c)), s1 = dinheiro(cel(linhas[i], c)), v = Math.abs(dinheiro(cel(linhas[i], o))), v0 = Math.abs(dinheiro(cel(linhas[i - 1], o)));
        if ([s0, s1, v, v0].some(Number.isNaN)) continue;
        n++;
        const dif = Math.abs(s1 - s0);
        if (dif === v || dif === v0) ok++;
      }
      if (n && ok / n >= 0.6) return true;
    }
    return false;
  }
  function lerTabela(t, ref, mapaDado) {
    const linhas = t.linhas, achado = acharColunas(linhas), mapa = mapaDado || achado.mapa, cel = (l, c) => (c >= 0 ? (l[c] ?? '').trim() : '');
    const falta = mapa.data < 0 || !mapa.desc.length || (mapa.valor < 0 && (mapa.credito < 0 || mapa.debito < 0));
    const saida = { colunas: { mapa, nCols: achado.nCols, cabecalho: achado.cabecalho, amostra: linhas.filter((l) => l !== achado.cabecalho && l.length > 1).slice(-6).slice(0, 4) }, lancs: [], falta, fatura: false, extrato: false, descartadas: 0 };
    if (falta) return saida;
    const cab = (achado.cabecalho || []).map(norma).join(' | ');
    saida.fatura = /CARTAO|\bTITLE\b/.test(cab); saida.extrato = /\bSALDO\b|IDENTIFICADOR|DEPENDENCIA/.test(cab) || mapa.credito >= 0;
    // 11/25/2026: mês na frente, se algum segundo número passa de 12 e nenhum primeiro passa.
    const pares = linhas.map((l) => /^(\d{1,2})\/(\d{1,2})\/\d{2,4}/.exec(cel(l, mapa.data))).filter(Boolean);
    const mesNaFrente = pares.some((x) => +x[2] > 12) && !pares.some((x) => +x[1] > 12);
    let ultima = null, ultimaLinha = null;
    for (const l of linhas) {
      if (l === achado.cabecalho) continue;
      let txt = cel(l, mapa.data);
      if (mesNaFrente) txt = txt.replace(/^(\d{1,2})\/(\d{1,2})\//, '$2/$1/');
      const d = data(txt), desc = [...new Set(mapa.desc.map((c) => cel(l, c)).filter(Boolean))].join(' ').replace(/\s+/g, ' ');
      let bruto;
      if (mapa.valor >= 0) bruto = dinheiro(cel(l, mapa.valor));
      else { const c = dinheiro(cel(l, mapa.credito)), b = dinheiro(cel(l, mapa.debito)); bruto = (c || 0) !== 0 ? Math.abs(c) : (b || 0) !== 0 ? -Math.abs(b) : NaN; }
      if (d) ultima = comAno(d, ref);
      // Bradesco: a linha seguinte, sem data nem valor, continua a descrição.
      if (!d && !txt && Number.isNaN(bruto) && desc && ultimaLinha) { ultimaLinha.desc += ' ' + desc; continue; }
      if (txt && !d) { ultimaLinha = null; continue; }
      if (!ultima || Number.isNaN(bruto) || !desc) { if (d && desc && !PULAR.test(norma(desc))) saida.descartadas++; ultimaLinha = null; continue; }
      if (PULAR.test(norma(desc))) { ultimaLinha = null; continue; }
      const tp = norma(cel(l, mapa.tipo));
      if (bruto > 0 && /^(D|DEBITO|SAIDA)$/.test(tp)) bruto = -bruto;
      const p = /(\d{1,3})\s*(?:\/|DE)\s*(\d{1,3})/.exec(semAcento(cel(l, mapa.parcela)).toUpperCase()) || /PARCELA\s*(\d{1,3})\s*(?:\/|DE)\s*(\d{1,3})/.exec(semAcento(cel(l, mapa.tipo)).toUpperCase());
      ultimaLinha = { data: ultima, desc: p && +p[2] > 1 ? `${desc} PARCELA ${p[1]}/${p[2]}` : desc, bruto };
      saida.lancs.push(ultimaLinha);
    }
    return saida;
  }

  // ---- OFX (SGML e XML) ----
  const desescapar = (t) => t.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&apos;|&#39;/gi, "'").replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').trim();
  function lerOfx(texto) {
    const lancs = []; let descartadas = 0;
    for (const b of texto.split(/<STMTTRN>/i).slice(1)) {
      const corpo = b.split(/<\/STMTTRN>|<\/BANKTRANLIST>/i)[0];
      const campo = (n) => { const x = new RegExp(`<${n}>\\s*((?:<!\\[CDATA\\[[\\s\\S]*?\\]\\]>|[^<\\r\\n])*)`, 'i').exec(corpo); return x ? desescapar(x[1]) : ''; };
      const d = data(campo('DTPOSTED').slice(0, 8)), bruto = dinheiro(campo('TRNAMT')), nome = campo('NAME'), memo = campo('MEMO');
      const desc = !memo || norma(nome).startsWith(norma(memo)) ? nome : !nome || norma(memo).startsWith(norma(nome)) ? memo : `${nome} ${memo}`;
      if (!d?.a || Number.isNaN(bruto) || !desc) { descartadas++; continue; }
      if (PULAR.test(norma(desc)) || !bruto) continue;
      lancs.push({ data: iso(d), desc, bruto, trn: campo('TRNTYPE').toUpperCase() });
    }
    // Alguns bancos mandam tudo positivo e dizem o lado em TRNTYPE.
    if (lancs.length && lancs.every((l) => l.bruto > 0) && lancs.some((l) => l.trn === 'DEBIT') && lancs.some((l) => l.trn === 'CREDIT')) for (const l of lancs) if (l.trn === 'DEBIT') l.bruto = -l.bruto;
    return { lancs, descartadas, fatura: /<CREDITCARDMSGSRS|<CCSTMTRS/i.test(texto), extrato: /<BANKMSGSRS|<STMTRS>/i.test(texto) };
  }

  // ---- linhas soltas (PDF e texto colado) ----
  const VALOR_TXT = '(?:[-+]\\s*)?(?:R\\$|US\\$)?\\s*[-+]?\\s*(?:\\d{1,3}(?:\\.\\d{3})+|\\d+),\\d{2}(?!\\d)(?:\\s?(?:DB|CR|D|C)\\b|\\s?-(?=\\s|$))?';
  const VALOR_PONTO = '(?:-\\s*)?(?:R\\$|US\\$)?\\s*-?\\s*\\d+\\.\\d{2}(?![\\d.\\/])';
  const achar = (re, t) => [...t.matchAll(new RegExp(re, 'g'))].map((x) => { const s = x[0].trim(), i = x.index + x[0].indexOf(s); return { i, f: i + s.length, t: s }; });
  const limparPonta = (t) => t.replace(/[\u2022\u00b7*]{2,}\s*\d{4}\b/g, ' ').replace(/\b(R\$|US\$|USD|BRL|EUR)\s*$/i, '').replace(/^[\s|:;*.,\u2022-]+|[\s|:;\u2022-]+$/g, '').replace(/\s+/g, ' ').trim();
  function partirLinha(linha) {
    const maius = semAcento(linha).toUpperCase(); // mesmo tamanho: as letras acentuadas vêm compostas (NFC)
    const datas = achar(DATA_TXT, maius).filter((x) => data(x.t));
    let vals = achar(VALOR_TXT, maius);
    if (!vals.length) vals = achar(VALOR_PONTO, maius);
    return { datas, vals };
  }
  function lerLinhas(texto, ref, hoje, solto) {
    // Nenhuma linha de fatura passa disso; arquivo estranho com linha gigante travaria a tela.
    const linhas = texto.replace(/\r\n?/g, '\n').split('\n').map((l) => espacos(l.slice(0, 3000)).normalize('NFC').trim()).filter(Boolean);
    const partes = linhas.map((l) => ({ l, ...partirLinha(l) }));
    // Modo A: data, descrição e valor na mesma linha. Uma linha pode ter duas compras (fatura em duas colunas).
    const A = [];
    for (const { l, datas, vals } of partes) {
      if (!datas.length || !vals.length) continue;
      const inicios = datas.filter((d, k) => k === 0 || vals.some((v) => v.f <= d.i && !l.slice(v.f, d.i).trim()));
      inicios.forEach((d, k) => {
        const fim = inicios[k + 1]?.i ?? l.length;
        let ini = d.f;
        const segunda = datas.find((x) => x.i >= ini && x.i < fim && !l.slice(ini, x.i).trim());
        if (segunda && !vals.some((v) => v.i < segunda.f && v.f > segunda.i)) ini = segunda.f;
        const vs = vals.filter((v) => v.i >= ini && v.f <= fim);
        if (vs.length) A.push({ d: data(d.t), desc: limparPonta(l.slice(ini, vs[0].i)), vs: vs.map((v) => v.t) });
      });
    }
    const doisValores = A.filter((x) => x.vs.length > 1).length, falaSaldo = /\bSALDO\b/.test(norma(texto));
    const comSaldo = falaSaldo && doisValores >= A.length * 0.3 && !A.some((x) => /US\$/.test(x.vs[0]));
    for (const x of A) x.v = comSaldo ? x.vs[0] : x.vs[x.vs.length - 1];
    // Modo B: a data vem antes, em outra linha, e vale para as compras debaixo dela.
    const B = []; let atual = null, pendente = '', secao = 0;
    for (const { l, datas, vals } of partes) {
      const n = norma(l), sec = /TOTAL DE (ENTRADAS|SAIDAS)/.exec(n);
      if (sec) { secao = sec[1] === 'SAIDAS' ? -1 : 1; if (datas.length && datas[0].i < 3) atual = data(datas[0].t); pendente = ''; continue; }
      if (/^(HOJE|ONTEM)$/.test(n)) { atual = data(n === 'HOJE' ? hoje : somaDias(hoje, -1)); pendente = ''; continue; }
      const d0 = datas.find((d) => !vals.some((v) => v.i < d.f && v.f > d.i)), v = comSaldo ? vals[0] : vals[vals.length - 1];
      if (d0 && !vals.length) {
        atual = data(d0.t);
        const resto = limparPonta(l.slice(0, d0.i) + ' ' + l.slice(d0.f)).replace(/^(segunda|ter\u00e7a|terca|quarta|quinta|sexta|s\u00e1bado|sabado|domingo|hoje|ontem)(-feira)?\b,?\s*/i, '');
        if (/[A-Za-z]{3}/.test(resto)) pendente = resto;
        continue;
      }
      if (v) {
        const desc = limparPonta((d0 ? l.slice(d0.f, v.i) : l.slice(0, vals[0].i))) || pendente;
        const quando = d0 ? data(d0.t) : atual;
        if (quando && /[A-Za-z]{2}/.test(desc)) B.push({ d: quando, desc, v: v.t, secao });
        pendente = '';
      } else if (/[A-Za-z]{2}/.test(l) && !/^\d{1,2}:\d{2}$/.test(l)) pendente = limparPonta(l);
    }
    const bons = (r) => r.filter((x) => x.desc && !PULAR.test(norma(x.desc)));
    const a = bons(A), b = bons(B), usa = b.length > a.length * 2 || (a.length < 3 && b.length > a.length) || (secao && b.length > a.length) ? b : a;
    // "D" e "C" depois do valor: num extrato D é saída. Se só existe C, é fatura e C é crédito.
    const temD = usa.some((x) => /\bDB?$/i.test(x.v.replace(/(\d)([DC])/i, '$1 $2')));
    const lancs = usa.map((x) => {
      let bruto = dinheiro(x.v);
      if (/C(R)?$/i.test(x.v) && !temD) bruto = -Math.abs(bruto);
      if (x.secao && !/[-+]/.test(x.v)) bruto = x.secao * Math.abs(bruto);
      return { data: comAno(x.d, ref), desc: x.desc, bruto };
    }).filter((x) => x.bruto);
    const n = norma(texto.slice(0, 60000));
    const comValor = solto ? partes.filter((x) => x.vals.length && !PULAR.test(norma(limparPonta(x.l)))).length : 0;
    return { lancs, descartadas: Math.max(0, comValor - usa.length), fatura: /\bFATURA\b|LIMITE (TOTAL|DE CREDITO|DISPON)|PAGAMENTO MINIMO/.test(n) && !/EXTRATO (DE|DA|CONTA)/.test(n), extrato: /\bEXTRATO\b|SALDO (ANTERIOR|DO DIA|INICIAL)/.test(n) };
  }
  /** Pedaços de texto do PDF (com posição) viram linhas, de cima para baixo e da esquerda para a direita. */
  function linhasDoPdf(paginas) {
    const saida = [];
    for (const itens of paginas) {
      const linhas = [];
      for (const it of itens.filter((i) => i.t.trim()).sort((p, q) => q.y - p.y || p.x - q.x)) {
        const l = linhas.slice(-4).find((x) => Math.abs(x.y - it.y) <= Math.max(1.5, 0.35 * Math.min(it.a, x.a)));
        if (l) l.itens.push(it); else linhas.push({ y: it.y, a: it.a, itens: [it] });
      }
      for (const l of linhas) {
        let s = '', fim = null;
        for (const it of l.itens.sort((p, q) => p.x - q.x)) { if (fim !== null && it.x - fim > 0.12 * it.a) s += it.x - fim > 2.5 * it.a ? '   ' : ' '; s += it.t; fim = it.x + it.l; }
        saida.push(s);
      }
    }
    return saida.join('\n');
  }

  /** Porta de entrada. opcoes: { hoje: 'AAAA-MM-DD', mapa, saida: 1|-1, pdf: true }. */
  function ler(texto, opcoes) {
    const { hoje, mapa, pdf } = opcoes, t = espacos(texto);
    let r, formato, precisaMapa = false, colunas = null;
    if (!pdf && /<STMTTRN>/i.test(t)) { formato = 'OFX'; r = lerOfx(t); }
    else {
      const ref = referencia(t, hoje), tab = pdf ? null : partirTabela(t.replace(/^sep=.\r?\n/i, ''));
      const uteis = t.split(/\r?\n/).filter((l) => l.trim()).length;
      if (tab && (mapa || tab.n)) { r = lerTabela(tab, ref, mapa); formato = 'planilha'; colunas = r.colunas; precisaMapa = r.falta; }
      if (!mapa && (!r || r.falta || r.lancs.length < uteis * 0.4)) {
        const s = lerLinhas(t, ref, hoje, !pdf);
        if (s.lancs.length > (r?.lancs.length || 0) * 1.5) { r = s; formato = pdf ? 'PDF' : 'texto'; precisaMapa = false; colunas = null; }
      }
      if (!r && tab && tab.linhas.length > 2 && tab.linhas.filter((l) => l.length >= 3).length > tab.linhas.length / 2) { r = lerTabela(tab, ref); formato = 'planilha'; colunas = r.colunas; precisaMapa = true; }
      if (!r) r = { lancs: [], descartadas: 0 };
      formato = formato || (pdf ? 'PDF' : 'texto');
    }
    const saida = opcoes.saida || ladoDoGasto(r.lancs);
    const tipo = r.fatura && !r.extrato ? 'fatura' : r.extrato && !r.fatura ? 'extrato' : saida === 1 ? 'fatura' : 'extrato';
    return { formato, tipo, saida, precisaMapa, colunas, descartadas: r.descartadas || 0, lancamentos: r.lancs.map((l) => ({ data: l.data, desc: l.desc.slice(0, 160), bruto: l.bruto })) };
  }

  const Leitor = { decodificar, tipoDoArquivo, dinheiro, data, referencia, comAno, norma, semAcento, linhasDoPdf, ler };
  if (typeof module !== 'undefined' && module.exports) module.exports = Leitor; else globalThis.Leitor = Leitor;
})();
