/* Lê uma tabela em texto, aponta os problemas de cada coluna e conserta só o que a pessoa marcou. Puro, sem tela. */
(function () {
  'use strict';
  const Base = typeof require === 'function' ? require('./base/base.js') : globalThis.Base;

  const TIPOS = {
    texto: 'Texto', nome: 'Nome ou cidade', cpf: 'CPF', cnpj: 'CNPJ', documento: 'CPF ou CNPJ', telefone: 'Telefone', data: 'Data',
    numero: 'Número ou valor', email: 'E-mail', cep: 'CEP', uf: 'Estado (UF)', codigo: 'Código',
  };
  const semAcento = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const digitos = (s) => s.replace(/\D/g, '');

  /** Bytes do arquivo para texto. Lança erro com recado pronto quando não é texto. */
  function decodificar(bytes) {
    const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    if (b[0] === 0x50 && b[1] === 0x4b && b[2] < 9) throw new Error('xlsx');
    if (b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11) throw new Error('xls');
    if (b[0] === 0xff && b[1] === 0xfe) return { texto: new TextDecoder('utf-16le').decode(b), codificacao: 'UTF-16' };
    if (b[0] === 0xfe && b[1] === 0xff) return { texto: new TextDecoder('utf-16be').decode(b), codificacao: 'UTF-16' };
    if (b.subarray(0, 4000).includes(0)) throw new Error('binario');
    try {
      return { texto: new TextDecoder('utf-8', { fatal: true }).decode(b), codificacao: 'UTF-8' };
    } catch {
      return { texto: new TextDecoder('windows-1252').decode(b), codificacao: 'Windows-1252' };
    }
  }

  /** Separa em linhas e células. Diferente de Base.lerCsv, conta linha em branco, acusa aspa aberta e guarda o número da linha na planilha. */
  function lerTabela(texto) {
    let t = String(texto).replace(/^\ufeff/, '').replace(/\r\n?/g, '\n'), separador = '', pula = 0;
    const dica = /^sep=(.)\n/i.exec(t);
    if (dica) { separador = dica[1]; t = t.slice(dica[0].length); pula = 1; }
    if (!separador) {
      const conta = { '\t': 0, ';': 0, ',': 0 };
      let fora = true;
      for (const c of t) {
        if (c === '"') fora = !fora;
        else if (fora && c === '\n' && (conta['\t'] || conta[';'] || conta[','])) break;
        else if (fora && c in conta) conta[c]++;
      }
      separador = conta['\t'] ? '\t' : conta[';'] ? ';' : conta[','] ? ',' : ';';
    }
    const linhas = [], origem = [];
    let linha = [], i = 0, n = 1 + pula, brancas = 0, aspaAberta = 0;
    const fecha = () => { if (linha.some((c) => c.trim())) { linhas.push(linha); origem.push(n); } else brancas++; linha = []; n++; };
    while (i < t.length) {
      let campo = '';
      if (t[i] === '"') {
        i++;
        for (;;) {
          const f = t.indexOf('"', i);
          if (f < 0) { campo += t.slice(i); i = t.length; aspaAberta = n; break; }
          campo += t.slice(i, f);
          if (t[f + 1] === '"') { campo += '"'; i = f + 2; } else { i = f + 1; break; }
        }
      }
      let f = i;
      while (f < t.length && t[f] !== separador && t[f] !== '\n') f++;
      linha.push(campo + t.slice(i, f));
      i = f + 1;
      if (f >= t.length || t[f] === '\n') fecha(); else if (i >= t.length) { linha.push(''); fecha(); }
    }
    return { linhas, origem, separador, brancas, aspaAberta };
  }

  /** Título na primeira linha? Se ela tem e-mail, data, CPF ou valor, é dado. */
  const pareceTitulo = (l) => !l.some((c) => /@|^\s*(?:R\$\s?)?[\d.,\/-]{3,}\s*$/.test(c));

  function montar(leitura, temTitulo) {
    const corpo = temTitulo ? leitura.linhas.slice(1) : leitura.linhas, origem = temTitulo ? leitura.origem.slice(1) : leitura.origem;
    const titulo = temTitulo ? leitura.linhas[0] || [] : [];
    let largura = titulo.length, desiguais = 0;
    for (const l of corpo) if (l.length > largura) largura = l.length;
    for (const l of corpo) if (l.length !== largura) desiguais++;
    const colunas = Array.from({ length: largura }, (_, i) => titulo[i] ?? '');
    return { colunas, temTitulo, nomes: colunas.map((c, i) => espaco(c) || 'Coluna ' + (i + 1)), linhas: corpo.map((l) => (l.length < largura ? l.concat(new Array(largura - l.length).fill('')) : l)), origem, desiguais };
  }

  const espaco = (v) => v.replace(/[\u200b\u200e\u200f\u2060\ufeff]/g, '').replace(/[ \t\u00a0\u2000-\u200a\u202f\u3000]+/g, ' ').trim();
  const FALSO_VAZIO = /^(?:-+|\.+|n\/?a|n\/?d|null|nulo|none|nan|undefined|vazio|#n\/[ad]|#ref!|#valor!|#value!|#nome\?|#name\?|#div\/0!|#n[u\u00fa]m!)$/i;
  const CORTADO = /^\d(?:[.,]\d+)?E\+\d+$/i;

  function cpfValido(d) {
    if (!/^\d{11}$/.test(d) || /^(\d)\1+$/.test(d)) return false;
    return [9, 10].every((n) => {
      let s = 0;
      for (let i = 0; i < n; i++) s += d[i] * (n + 1 - i);
      return ((s * 10) % 11) % 10 === Number(d[n]);
    });
  }
  /** Aceita também o CNPJ com letras, em uso desde julho de 2026. */
  function cnpjValido(c) {
    if (!/^[0-9A-Z]{12}\d{2}$/.test(c) || /^(.)\1+$/.test(c)) return false;
    return [12, 13].every((n) => {
      let s = 0;
      for (let i = 0; i < n; i++) s += (c.charCodeAt(i) - 48) * (((n - 1 - i) % 8) + 2);
      return (s % 11 < 2 ? 0 : 11 - (s % 11)) === Number(c[n]);
    });
  }
  const comoCpf = (d) => d.replace(/(...)(...)(...)(..)/, '$1.$2.$3-$4');
  const comoCnpj = (d) => d.replace(/(..)(...)(...)(....)(..)/, '$1.$2.$3/$4-$5');
  const cru = (t) => (/^[\dA-Za-z.\/\s-]+$/.test(t) ? t.toUpperCase().replace(/[^0-9A-Z]/g, '') : '');

  function formatarDocumento(t, tipo) {
    const c = cru(t);
    if (tipo !== 'cnpj' && cpfValido(c)) return comoCpf(c);
    if (tipo !== 'cpf' && cnpjValido(c)) return comoCnpj(c);
    return null;
  }
  /** O Excel come o zero da frente. Só devolve quando, com o zero, o dígito verificador bate. CEP tem sempre 8 números. */
  function devolverZero(t, tipo) {
    if (tipo === 'cep') return /^\d{7}$|^\d{4}-\d{3}$/.test(t) ? '0' + t : null;
    if (!/^\d+$/.test(t)) return null;
    if (tipo !== 'cnpj' && t.length >= 8 && t.length <= 10 && cpfValido(t.padStart(11, '0'))) return t.padStart(11, '0');
    if (tipo !== 'cpf' && t.length >= 11 && t.length <= 13 && !(tipo === 'documento' && cpfValido(t)) && cnpjValido(t.padStart(14, '0'))) return t.padStart(14, '0');
    return null;
  }

  const DDDS = new Set('11 12 13 14 15 16 17 18 19 21 22 24 27 28 31 32 33 34 35 37 38 41 42 43 44 45 46 47 48 49 51 53 54 55 61 62 63 64 65 66 67 68 69 71 73 74 75 77 79 81 82 83 84 85 86 87 88 89 91 92 93 94 95 96 97 98 99'.split(' '));
  function formatarTelefone(t) {
    if (!/^\+?[\d\s().\/-]+$/.test(t)) return null;
    let d = digitos(t);
    if (t.startsWith('+') && !d.startsWith('55')) return null;
    if (d.length >= 12 && d.startsWith('55')) d = d.slice(2);
    if (d.length >= 11 && d.startsWith('0')) d = d.slice(1);
    if (!DDDS.has(d.slice(0, 2))) return null;
    if (d.length === 11 && d[2] === '9') return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
    if (d.length === 10 && d[2] >= '2') return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return null;
  }

  const MES = { jan: 1, fev: 2, feb: 2, mar: 3, abr: 4, apr: 4, mai: 5, may: 5, jun: 6, jul: 7, ago: 8, aug: 8, set: 9, sep: 9, out: 10, oct: 10, nov: 11, dez: 12, dec: 12 };
  const existe = (a, m, d) => { const x = new Date(Date.UTC(a, m - 1, d)); return a >= 1000 && x.getUTCMonth() === m - 1 && x.getUTCDate() === d; };
  /** {a, m, d, hora} ou {falta:'ordem'|'seculo'} quando só a pessoa sabe, ou null quando não é data. sinal: 'dma' ou 'mda' quando a própria data entrega a ordem. */
  function lerData(t, opc = {}) {
    const m = /^(.+?)(?:[ T](\d{1,2}:\d{2}(?::\d{2})?))?$/.exec(t);
    if (!m) return null;
    const hora = m[2] || '';
    if (hora && !/^(?:[01]?\d|2[0-3])(?::[0-5]\d){1,2}$/.test(hora)) return null; // hora que não existe
    let x = /^(\d{4})([\/.-])(\d{1,2})\2(\d{1,2})$/.exec(m[1]);
    if (x) return existe(+x[1], +x[3], +x[4]) ? { a: +x[1], m: +x[3], d: +x[4], hora } : null;
    x = /^(\d{1,2})[\u00ba\u00b0]?(?:\s+de\s+|[\s\/.-])([a-zç]{3,9})\.?(?:\s+de\s+|[\s\/.-])(\d{4}|\d{2})$/i.exec(m[1]);
    let p, q, ano, mes = 0;
    if (x) { mes = MES[semAcento(x[2]).slice(0, 3)]; if (!mes) return null; p = +x[1]; q = mes; ano = x[3]; }
    else {
      x = /^(\d{1,2})([\/.-])(\d{1,2})\2(\d{4}|\d{2})$/.exec(m[1]);
      if (!x) return null;
      p = +x[1]; q = +x[3]; ano = x[4];
    }
    let sinal = '';
    if (!mes) {
      if (p > 12 && q > 12) return null;
      if (p > 12) sinal = 'dma';
      else if (q > 12) { sinal = 'mda'; [p, q] = [q, p]; }
      else if (p !== q) {
        if (!opc.ordem) return existe(2000, q, p) || existe(2000, p, q) ? { falta: 'ordem' } : null;
        if (opc.ordem === 'mda') [p, q] = [q, p];
      }
    }
    if (ano.length === 2) {
      if (!existe(2000, q, p)) return null;
      if (!opc.seculo) return { falta: 'seculo', sinal };
      ano = opc.seculo + ano;
    }
    return existe(+ano, q, p) ? { a: +ano, m: q, d: p, hora, sinal } : null;
  }
  const dois = (n) => String(n).padStart(2, '0');
  const escreverData = (x, formato) => (formato === 'iso' ? `${x.a}-${dois(x.m)}-${dois(x.d)}` : `${dois(x.d)}/${dois(x.m)}/${x.a}`) + (x.hora ? ' ' + x.hora : '');

  /** Número como o Excel em português entende: vírgula nos centavos, sem R$ e sem ponto de milhar. {v} | {falta} | null. forma diz como estava escrito. */
  function lerNumero(t, opc = {}) {
    let s = t.replace(/^'/, '').replace(/^\((.+)\)$/, '-$1').replace(/R\$|\s/gi, '').replace(/reais$/i, '');
    if (/^[\d.,]+-$/.test(s)) s = '-' + s.slice(0, -1);
    s = s.replace(/^\+/, '');
    if (!/^-?[\d.,]*\d$/.test(s) || /^-?0\d/.test(s)) return null;
    const negativo = s.startsWith('-'), n = negativo ? s.slice(1) : s, com = (v) => ({ v: (negativo ? '-' : '') + v });
    const limpo = s === t;
    if (/^\d+$/.test(n)) return { ...com(n), forma: limpo ? 'ok' : 'sujo' };
    if (/^[1-9]\d{0,2}[.,]\d{3}$/.test(n)) {
      if (!opc.decimal) return { falta: 'decimal', forma: limpo ? 'milhar' : 'sujo' };
      const milhar = opc.decimal === 'br' ? n.includes('.') : n.includes(',');
      return { ...com(milhar ? n.replace(/[.,]/, '') : n.replace('.', ',')), forma: limpo ? 'milhar' : 'sujo' };
    }
    if (/^\d*,\d+$/.test(n)) return { ...com(n.replace(/^,/, '0,')), forma: limpo ? 'ok' : 'sujo', sinal: 'br' };
    // Milhar nunca começa com zero: 0.500 é meio, não quinhentos.
    if (/^[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(n)) return { ...com(n.replace(/\./g, '')), forma: limpo ? 'milhar' : 'sujo', sinal: 'br' };
    if (/^\d*\.\d+$/.test(n)) return { ...com(n.replace(/^\./, '0.').replace('.', ',')), forma: 'us', sinal: 'us' };
    if (/^[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(n)) return { ...com(n.replace(/,/g, '').replace('.', ',')), forma: 'us', sinal: 'us' };
    return null;
  }

  const SIGLAS = new Set('LTDA ME EPP MEI EIRELI SA S.A. S/A CIA II III IV VI VII VIII IX XI XII XIII XX XXI XXIII'.split(' '));
  const LIGACAO = new Set('da de do das dos e di del von van em no na para com'.split(' '));
  function arrumarCaixa(t, modo) {
    if (modo === 'alta') return t.toUpperCase();
    if (modo === 'baixa') return t.toLowerCase();
    const letras = t.replace(/[^\p{L}]/gu, '');
    if (letras.length < 3) return t;
    const toda = letras === letras.toUpperCase() || letras === letras.toLowerCase();
    let primeira = true;
    return t.replace(/[\p{L}\d][\p{L}\p{M}\d.'\u2019]*/gu, (p) => {
      const era = primeira;
      primeira = false;
      const alta = p.toUpperCase(), baixa = p.toLowerCase();
      if (SIGLAS.has(alta) && !era) return toda || p === baixa ? alta : p;
      if (!era && LIGACAO.has(baixa)) return baixa;
      // Palavra já escrita certo (McDonald, iPhone fora do começo) fica como está.
      if (!toda && !(p === baixa || /^\p{Ll}+\p{Lu}+$/u.test(p) || (p.length > 3 && p === alta))) return p;
      return baixa.replace(/^\p{L}(?:['\u2019]\p{L})?/u, (c) => c.toUpperCase());
    }).replace(/\bS\/a\b/, 'S/A');
  }

  const EMAIL = /^[^\s@,;]+@[^\s@,;.]+(?:\.[^\s@,;.]+)+$/;

  /** Tipo mais provável da coluna, pelo título e pelo conteúdo. A pessoa pode trocar. */
  function adivinharTipo(nome, valores) {
    const n = semAcento(nome).replace(/[^a-z]+/g, ' '), cheios = [];
    for (const v of valores) { const t = espaco(v); if (t && !FALSO_VAZIO.test(t)) cheios.push(t); if (cheios.length >= 400) break; }
    const taxa = (f) => (cheios.length ? cheios.filter(f).length / cheios.length : 0);
    const ehData = (t) => lerData(t) !== null, ehNumero = (t) => lerNumero(t) !== null || /%$/.test(t), comLetra = (t) => /\p{L}{2}/u.test(t) && !/\d/.test(t);
    const tem = (re) => re.test(n);
    if (tem(/cpf/) && tem(/cnpj/)) return 'documento';
    if (tem(/\bcpf\b/)) return 'cpf';
    if (tem(/\bcnpj\b/)) return 'cnpj';
    if (tem(/mail/)) return 'email';
    if (tem(/\bcep\b/)) return 'cep';
    if (tem(/\b(tel|telefone|telefones|fone|celular|cel|whats|whatsapp|zap)\b/)) return 'telefone';
    if (tem(/\b(uf|estado)\b/) && taxa((t) => /^\p{L}{2}$/u.test(t)) > 0.5) return 'uf';
    if (tem(/\b(data|dt|nascimento|vencimento|emissao|entrega|dia|date)\b/) && taxa((t) => ehData(t) || /^\d{5}$/.test(t)) > 0.4) return 'data';
    if (tem(/\b(codigo|cod|sku|id|matricula|pedido|referencia|ref|ean|ncm|nf|nota|processo|conta|agencia)\b/)) return 'codigo';
    if (tem(/\b(valor|preco|total|custo|quantidade|qtd|qtde|saldo|desconto|venda|vendas|estoque|peso|parcela)\b/) && taxa((t) => /\d/.test(t)) > 0.6) return 'numero';
    if (tem(/\b(nome|cliente|cidade|bairro|vendedor|vendedora|fornecedor|contato|responsavel|municipio|empresa|razao)\b/) && taxa((t) => /\p{L}/u.test(t)) > 0.6) return 'nome';
    if (taxa((t) => EMAIL.test(t)) > 0.7) return 'email';
    if (taxa((t) => formatarDocumento(t, 'documento')) > 0.6) return 'documento';
    if (taxa(ehData) > 0.7) return 'data';
    if (taxa((t) => /[()\s+-]/.test(t) && formatarTelefone(t)) > 0.5) return 'telefone';
    if (taxa((t) => /^\d{5}-\d{3}$/.test(t)) > 0.6) return 'cep';
    if (taxa((t) => /^0\d+$/.test(t)) > 0) return 'codigo';
    if (taxa(ehNumero) > 0.8) return 'numero';
    if (!tem(/\b(produto|descricao|obs|observacao|endereco|rua)\b/) && taxa(comLetra) > 0.9 && taxa((t) => t.length < 40) > 0.95 && taxa((t) => t === t.toUpperCase()) > 0 && taxa((t) => t !== t.toUpperCase()) > 0) return 'nome';
    return 'texto';
  }

  /** O que cada conserto faz com uma célula. Devolve o mesmo valor quando não há o que fazer. */
  function transformar(id, v, tipo, o) {
    if (id === 'espaco') return espaco(v);
    const t = espaco(v);
    if (id === 'vazio') return t === '' && o.preencher ? o.preencher : v;
    if (!t) return v;
    if (id === 'falsovazio') return FALSO_VAZIO.test(t) ? '' : v;
    let novo = null;
    if (id === 'zero') novo = devolverZero(t, tipo);
    else if (id === 'documento') novo = formatarDocumento(t, tipo);
    else if (id === 'cep') novo = /^\d{2}\.?\d{3}[ -]?\d{3}$/.test(t) ? digitos(t).replace(/(\d{5})/, '$1-') : null;
    else if (id === 'telefone') novo = formatarTelefone(t);
    else if (id === 'data') { const x = lerData(t, o); novo = x && !x.falta ? escreverData(x, o.formato) : null; }
    else if (id === 'numero') { const x = lerNumero(t, o); novo = x && !x.falta ? x.v : null; }
    else if (id === 'caixa') novo = FALSO_VAZIO.test(t) ? null : tipo === 'email' ? t.toLowerCase() : tipo === 'uf' ? t.toUpperCase() : arrumarCaixa(t, o.caixa);
    return novo === null || novo === t ? v : novo;
  }

  const TITULO = {
    espaco: 'Tirar espaço sobrando', falsovazio: 'Trocar "N/A", "-" e erro do Excel por vazio', zero: 'Devolver o zero que o Excel comeu', documento: 'Escrever todos no mesmo formato',
    cep: 'Escrever como 00000-000', telefone: 'Escrever como (11) 90000-0000', data: 'Escrever todas do mesmo jeito', numero: 'Deixar como número para o Excel (1299,90)', caixa: 'Arrumar maiúsculas', vazio: 'Preencher as vazias',
  };
  const DO_TIPO = { cpf: ['zero', 'documento'], cnpj: ['zero', 'documento'], documento: ['zero', 'documento'], cep: ['zero', 'cep'], telefone: ['telefone'], data: ['data'], numero: ['numero'], nome: ['caixa'], email: ['caixa'], uf: ['caixa'], texto: [], codigo: [] };
  const passos = (tipo) => ['espaco', 'falsovazio', ...DO_TIPO[tipo], 'vazio'];

  /** O que não dá para consertar sozinho nesta célula. */
  function avisar(v, tipo, o) {
    const t = espaco(v);
    if (!t || FALSO_VAZIO.test(t)) return '';
    if (CORTADO.test(t)) return 'cortado';
    if (tipo === 'cpf' || tipo === 'cnpj' || tipo === 'documento') return formatarDocumento(t, tipo) || devolverZero(t, tipo) ? '' : 'documento';
    if (tipo === 'telefone') return formatarTelefone(t) ? '' : 'telefone';
    if (tipo === 'data') { const x = lerData(t, o); return !x ? 'data' : x.falta === 'seculo' ? 'seculo' : x.falta && o.mostrarOrdem ? 'ordem' : ''; }
    if (tipo === 'numero') { const x = lerNumero(t, o); return !x ? (/^-?[\d.,]+ ?%$/.test(t) ? '' : /^0\d+$/.test(t) ? '' : 'numero') : x.falta ? 'decimal' : ''; }
    if (tipo === 'email') return EMAIL.test(t) ? '' : 'email';
    if (tipo === 'cep') return /^\d{2}\.?\d{3}[ -]?\d{3}$/.test(t) || devolverZero(t, 'cep') ? '' : 'cep';
    if (tipo === 'uf') return /^(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)$/i.test(t) ? '' : 'uf';
    return '';
  }
  const AVISO = {
    cortado: 'O Excel cortou o número (1,19E+10) e o original se perdeu', documento: 'O dígito verificador não bate ou falta número', telefone: 'Telefone sem DDD ou com número faltando', data: 'Data que não existe ou não entendi',
    ordem: 'Pode ser dia/mês ou mês/dia', seculo: 'Ano com só dois números', numero: 'Não é número', decimal: 'O ponto pode ser milhar ou centavo', email: 'E-mail incompleto', cep: 'CEP com número faltando', uf: 'Estado que não existe',
    vazia: 'Célula vazia', repetido: 'Valor que se repete',
  };

  /** Olha a coluna inteira antes: data e número dependem da vizinhança. */
  function preparar(tab, c, escolha = {}) {
    const tipo = escolha.tipo || adivinharTipo(tab.nomes[c], tab.linhas.map((l) => l[c]));
    const o = { formato: 'br', ...escolha };
    if (tipo === 'data') {
      const alvo = o.formato === 'iso' ? /^\d{4}-\d{2}-\d{2}/ : /^\d{2}\/\d{2}\/\d{4}/;
      // 03/04/2026 numa coluna toda em dia/mês não é problema. Só pergunta quando há mistura.
      for (const l of tab.linhas) {
        const t = espaco(l[c]);
        if (!t) continue;
        const x = lerData(t);
        if (x?.falta === 'seculo' || (x?.falta === 'ordem' && !/\d{4}/.test(t))) o.temSeculo = true;
        if (x && (x.sinal === 'mda' || (x.falta === 'ordem' && !alvo.test(t)))) o.mostrarOrdem = true;
      }
    }
    if (tipo === 'numero') {
      let us = false, sujo = false, duvida = false;
      for (const l of tab.linhas) { const x = lerNumero(espaco(l[c])); if (x?.sinal === 'us') us = true; if (x?.falta) duvida = true; if (x && (x.forma === 'us' || x.forma === 'sujo')) sujo = true; }
      o.perguntarDecimal = us && duvida;
      if (!us && !o.decimal) o.decimal = 'br';
      o.semProblema = !sujo;
    }
    return { tipo, o };
  }

  /** saiu(k) diz se a linha k já vai ser retirada: aviso nela não interessa mais. escolhas: {colunas: {c: {tipo, marcados: {id: true}, ordem, seculo, formato, decimal, caixa, preencher}}, repetidas, titulos} */
  function analisar(tab, escolhas = {}, saiu = () => false) {
    return tab.nomes.map((nome, c) => {
      const escolha = escolhas.colunas?.[c] || {}, { tipo, o } = preparar(tab, c, escolha);
      const ids = passos(tipo), conta = {}, amostras = {}, avisos = {}, vistos = new Map();
      const umAviso = (id, k, v) => { if (saiu(k)) return; const a = (avisos[id] ||= { id, texto: AVISO[id], quantos: 0, linhas: [], exemplo: v }); a.quantos++; if (a.linhas.length < 6) a.linhas.push(tab.origem[k]); };
      tab.linhas.forEach((l, k) => {
        const v = l[c], t = espaco(v);
        for (const id of ids) {
          if (id === 'vazio' || (id === 'numero' && o.semProblema)) continue;
          const novo = transformar(id, v, tipo, o);
          if (novo === v) continue;
          conta[id] = (conta[id] || 0) + 1;
          const a = (amostras[id] ||= []);
          if (a.length < 2) a.push([v, novo]);
        }
        const a = avisar(v, tipo, o);
        if (a) umAviso(a, k, t);
        if (!t) umAviso('vazia', k, '');
        else if (['cpf', 'cnpj', 'documento', 'email'].includes(tipo)) {
          const chave = tipo === 'email' ? t.toLowerCase() : devolverZero(t, tipo) || cru(t);
          if (vistos.has(chave)) umAviso('repetido', k, t); else vistos.set(chave, k);
        }
      });
      const vazias = avisos.vazia?.quantos || 0;
      const consertos = ids.filter((id) => conta[id]).map((id) => ({ id, titulo: TITULO[id], quantos: conta[id], amostras: amostras[id], marcado: !!escolha.marcados?.[id] }));
      return { c, nome, tipo, o, consertos, avisos: Object.values(avisos), vazias, todaVazia: vazias === tab.linhas.length };
    });
  }

  /** Aplica só o que está marcado. A tabela de entrada não muda. */
  function limpar(tab, escolhas = {}) {
    const plano = tab.nomes.map((_, c) => {
      const e = escolhas.colunas?.[c] || {}, marcados = e.marcados || {};
      if (!Object.values(marcados).some(Boolean)) return null;
      const { tipo, o } = preparar(tab, c, e);
      return { tipo, o, ids: passos(tipo).filter((id) => marcados[id] && !(id === 'numero' && o.semProblema)) };
    });
    let celulas = 0;
    const linhas = tab.linhas.map((l) => l.map((v, c) => {
      const p = plano[c];
      if (!p) return v;
      let novo = v;
      for (const id of p.ids) novo = transformar(id, novo, p.tipo, p.o);
      if (novo !== v) celulas++;
      return novo;
    }));
    // Repetida é igual em tudo depois dos consertos: " Ana " e "Ana" só batem depois de tirar o espaço.
    const vistas = new Map(), igualA = new Array(linhas.length).fill(-1);
    let repetidas = 0;
    linhas.forEach((l, k) => { const chave = JSON.stringify(l); if (vistas.has(chave)) { igualA[k] = vistas.get(chave); repetidas++; } else vistas.set(chave, k); });
    const titulosTortos = tab.colunas.filter((x) => x !== espaco(x)).length;
    return { linhas, colunas: escolhas.titulos ? tab.colunas.map(espaco) : tab.colunas, igualA, repetidas, titulosTortos, celulas, tira: !!escolhas.repetidas };
  }

  /** excel: true protege zero à esquerda, número comprido e "+55" com ="..." para o Excel não estragar. Devolve {texto, apostrofos}. */
  function gerarCsv(tab, res, { excel = true } = {}) {
    let apostrofos = 0;
    const aspas = (s) => '"' + s.replace(/"/g, '""') + '"';
    const campo = (v) => {
      if (excel && /^(?:0\d+|\d{12,}|\+[\d\s().-]+)$/.test(v)) return aspas(`="${v}"`);
      let s = v;
      // Texto que começa como fórmula rodaria ao abrir. Número negativo e telefone passam.
      // Espaço, quebra de linha e sinal de largura dupla na frente não podem servir de disfarce.
      if (/^(?:[\t\r]|[\s\u200b\ufeff]*[=+\-@\uff1d\uff0b\uff0d\uff20])/.test(s) && !/^\s*[+-]?[\d\s().,%-]+$/.test(s) && s.trim().length > 1) { s = "'" + s; apostrofos++; }
      return /[;"\n\r]/.test(s) || s !== s.trim() ? aspas(s) : s;
    };
    const corpo = res.linhas.filter((_, k) => !(res.tira && res.igualA[k] >= 0));
    const texto = '\ufeff' + (tab.temTitulo ? [res.colunas, ...corpo] : corpo).map((l) => l.map(campo).join(';')).join('\r\n') + '\r\n';
    return { texto, apostrofos, linhas: corpo.length };
  }

  const Planilha = { TIPOS, AVISO, decodificar, lerTabela, pareceTitulo, montar, espaco, cpfValido, cnpjValido, formatarTelefone, lerData, lerNumero, arrumarCaixa, adivinharTipo, avisar, analisar, limpar, gerarCsv, nomeArquivo: Base.nomeArquivo };
  if (typeof module !== 'undefined' && module.exports) module.exports = Planilha; else globalThis.Planilha = Planilha;
})();
