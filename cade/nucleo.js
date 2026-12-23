/* Regras do Cadê?: datas, itens, procura, sugestão a partir do texto lido e agenda. Sem tela. */
(function () {
  'use strict';
  const Base = typeof require === 'function' ? require('./base/base.js') : globalThis.Base;

  const TIPOS = { nota: 'Nota fiscal', garantia: 'Garantia', documento: 'Documento', receita: 'Receita médica', exame: 'Exame', seguro: 'Seguro', manual: 'Manual', lugar: 'Onde guardei', outro: 'Outro' };
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const JANELA = 90;

  // ---- datas, sempre em texto AAAA-MM-DD ----
  const dois = (n) => String(n).padStart(2, '0');
  const diasNoMes = (a, m) => new Date(Date.UTC(a, m, 0)).getUTCDate();
  const iso = (a, m, d) => (Number.isInteger(a) && a >= 1900 && a <= 2199 && m >= 1 && m <= 12 && d >= 1 && d <= diasNoMes(a, m) ? `${a}-${dois(m)}-${dois(d)}` : '');
  const eData = (s) => { const p = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return !!p && iso(+p[1], +p[2], +p[3]) === s; };
  const numDia = (s) => { const [a, m, d] = s.split('-').map(Number); return Date.UTC(a, m - 1, d) / 864e5; };
  const deNum = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
  const somarDias = (s, n) => deNum(numDia(s) + n);
  /** Dia 31 em mês curto cai no último dia do mês. */
  const somarMeses = (s, n) => {
    const [a, m, d] = s.split('-').map(Number), t = a * 12 + m - 1 + n, ano = Math.floor(t / 12), mes = (t % 12) + 1;
    return iso(ano, mes, Math.min(d, diasNoMes(ano, mes)));
  };
  const faltam = (data, hoje) => numDia(data) - numDia(hoje);
  const br = (s) => (s ? s.split('-').reverse().join('/') : '');
  const hojeLocal = (d = new Date()) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
  const prazo = (n) => (n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n === -1 ? 'ontem' : n > 0 ? `em ${n} dias` : `há ${-n} dias`);

  // ---- item guardado ----
  const novoId = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  const linha = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').trim().slice(0, max) : '');
  const texto = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').slice(0, max) : '');
  const inteiro = (v, min, max) => (Number.isInteger(v) && v >= min && v <= max ? v : null);
  const eId = (v) => typeof v === 'string' && /^[a-z0-9-]{1,60}$/i.test(v);
  const eTipo = (v) => typeof v === 'string' && Object.hasOwn(TIPOS, v);
  const LEITURAS = ['fila', 'feita', 'vazia', 'erro', 'nao'];
  const MIDIAS = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'];
  function arrumarAnexo(a) {
    if (!a || !eId(a.id)) return null;
    return {
      id: a.id, nome: linha(a.nome, 120), tipo: MIDIAS.includes(a.tipo) ? a.tipo : 'application/octet-stream', tamanho: inteiro(a.tamanho, 0, 1e10) ?? 0,
      mini: typeof a.mini === 'string' && a.mini.length < 80000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(a.mini) ? a.mini : '',
      leitura: LEITURAS.includes(a.leitura) ? a.leitura : 'nao', tentou: inteiro(a.tentou, 0, 99) ?? 0, confianca: inteiro(a.confianca, 0, 100) ?? 0, texto: texto(a.texto, 40000),
    };
  }
  function arrumarSugestao(s) {
    if (!s || typeof s !== 'object') return null;
    const r = {};
    if (linha(s.nome, 80)) r.nome = linha(s.nome, 80);
    if (eTipo(s.tipo)) r.tipo = s.tipo;
    for (const k of ['compra', 'vence']) if (eData(s[k])) r[k] = s[k];
    if (inteiro(s.garantia, 1, 240)) r.garantia = s.garantia;
    if (inteiro(s.valor, 1, 1e11)) r.valor = s.valor;
    return Object.keys(r).length ? r : null;
  }
  /** Põe um item vindo do banco ou de uma cópia na forma certa. Campo estragado fica vazio; sem identificador, devolve null. */
  function arrumarItem(b) {
    if (!b || typeof b !== 'object' || !eId(b.id)) return null;
    const vistos = new Set(), agora = 0;
    return {
      id: b.id, nome: linha(b.nome, 80) || 'Sem nome', nomeAuto: b.nomeAuto === true, tipo: eTipo(b.tipo) ? b.tipo : 'outro', lugar: linha(b.lugar, 160), nota: texto(b.nota, 4000),
      compra: eData(b.compra) ? b.compra : '', garantia: inteiro(b.garantia, 1, 240), vence: eData(b.vence) ? b.vence : '', valor: inteiro(b.valor, 0, 1e11),
      anexos: (Array.isArray(b.anexos) ? b.anexos : []).slice(0, 100).map(arrumarAnexo).filter((a) => a && !vistos.has(a.id) && vistos.add(a.id)),
      sugestao: arrumarSugestao(b.sugestao), dispensados: (Array.isArray(b.dispensados) ? b.dispensados : []).filter(eData).slice(-30), agenda: (Array.isArray(b.agenda) ? b.agenda : []).filter(eData).slice(-30),
      criado: inteiro(b.criado, 0, 1e14) ?? agora, mudado: inteiro(b.mudado, 0, 1e14) ?? agora, exemplo: b.exemplo === true, apagado: inteiro(b.apagado, 0, 1e14) ?? 0,
    };
  }
  const criarItem = (dados, agora = Date.now()) => arrumarItem({ id: novoId(), criado: agora, mudado: agora, ...dados });

  /** Olha os primeiros bytes: a extensão e o tipo que o arquivo diz ter não provam nada. */
  function tipoReal(bytes) {
    const b = new Uint8Array(bytes.slice(0, 16)), t = String.fromCharCode(...b);
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
    if (t.startsWith('\x89PNG\r\n')) return 'image/png';
    if (t.startsWith('RIFF') && t.slice(8, 12) === 'WEBP') return 'image/webp';
    if (t.slice(4, 8) === 'ftyp' && /^(hei|hev|mif|msf)/.test(t.slice(8, 12))) return 'image/heic';
    if (t.startsWith('%PDF-')) return 'application/pdf';
    return '';
  }
  /** Lado maior em 2000. Cupom ou print comprido fica maior, senão a letra some. */
  function medida(w, h) {
    const maior = Math.max(w, h), menor = Math.min(w, h);
    let e = Math.min(1, 2000 / maior);
    if (maior > 2.5 * menor) e = Math.min(1, Math.max(e, 1000 / menor), Math.sqrt(12e6 / (w * h)), 12000 / maior);
    return { w: Math.max(1, Math.round(w * e)), h: Math.max(1, Math.round(h * e)), reduziu: e < 1 };
  }

  // ---- vencimentos ----
  function vencimentos(item) {
    const l = [];
    if (item.compra && item.garantia) { const data = somarMeses(item.compra, item.garantia); if (data) l.push({ chave: 'g', que: 'Garantia', data }); }
    if (item.vence) l.push({ chave: 'v', que: 'Vence', data: item.vence });
    return l;
  }
  function vencendo(itens, hoje, dias = JANELA) {
    const perto = [], passou = [];
    for (const item of itens) {
      if (item.apagado) continue;
      for (const v of vencimentos(item)) {
        const n = faltam(v.data, hoje);
        if (n > dias || item.dispensados.includes(v.data)) continue;
        (n < 0 ? passou : perto).push({ ...v, item, faltam: n });
      }
    }
    perto.sort((a, b) => a.faltam - b.faltam || a.item.nome.localeCompare(b.item.nome, 'pt-BR'));
    passou.sort((a, b) => b.faltam - a.faltam || a.item.nome.localeCompare(b.item.nome, 'pt-BR'));
    return { perto, passou };
  }

  // ---- palavras ----
  const limpo = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  /** Letras que o leitor de foto confunde viram uma só, dos dois lados da comparação. */
  const comoOcr = (w) => w.replace(/[1l|!]/g, 'i').replace(/0/g, 'o').replace(/5/g, 's').replace(/8/g, 'b').replace(/rn/g, 'm').replace(/vv/g, 'w');
  const raiz = (w) => (w.length < 4 ? w : w.replace(/(oes|aes)$/, 'ao').replace(/ais$/, 'al').replace(/eis$/, 'el').replace(/ns$/, 'm').replace(/([^s])s$/, '$1'));
  const PALAVRA = /\d{1,3}(?:\.\d{3})+(?!\d)|[\p{L}\p{N}\p{M}]+(?:[|!][\p{L}\p{N}\p{M}]+)*/gu;
  function palavras(t) {
    const l = [];
    for (const m of String(t ?? '').matchAll(PALAVRA)) {
      const n = limpo(m[0]).replace(/\./g, '');
      if (n) l.push({ n, f: comoOcr(n), r: raiz(n), num: /^\d+$/.test(n), i: m.index, fim: m.index + m[0].length });
    }
    return l;
  }
  /** Diferença de no máximo uma letra: trocada, a mais, a menos ou invertida com a vizinha. */
  function quaseIgual(a, b) {
    if (a === b) return true;
    if (Math.abs(a.length - b.length) > 1) return false;
    if (a.length > b.length) [a, b] = [b, a];
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    if (a.length !== b.length) return a.slice(i) === b.slice(i + 1);
    return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  }
  const PARENTES = [['rg', 'identidade'], ['cnh', 'habilitacao', 'motorista'], ['crlv', 'licenciamento'], ['tv', 'televisao', 'televisor'], ['celular', 'telefone', 'smartphone', 'iphone'], ['geladeira', 'refrigerador'],
    ['notebook', 'laptop', 'computador'], ['remedio', 'medicamento'], ['carro', 'veiculo', 'automovel'], ['fogao', 'cooktop'], ['lavadora', 'lavar'], ['oculos', 'lente'], ['nota', 'cupom', 'danfe'], ['fone', 'headset', 'headphone'], ['cama', 'colchao'], ['airfryer', 'fritadeira']];
  const parentes = new Map();
  for (const g of PARENTES) for (const w of g) parentes.set(raiz(w), new Set(g.filter((x) => x !== w).map(raiz)));
  const VAZIAS = new Set('cade onde esta estao ta guardei guardou coloquei botei deixei meu minha meus minhas o a os as de da do das dos no na nos nas em que foi com para pra e um uma eu ficou fica quando qual quero preciso achar acho procuro procurar'.split(' '));
  function lerConsulta(t) {
    const todas = palavras(t), uteis = todas.filter((p) => !VAZIAS.has(p.n));
    return (uteis.length ? uteis : todas).slice(0, 12).map((p) => ({ ...p, par: parentes.get(p.r) }));
  }

  /** De 0 a 1: quanto a palavra procurada q parece com a palavra guardada w. */
  function casa(q, w, folga) {
    if (q.n === w.n) return 1;
    if (q.num) return q.n.length > 1 && w.n.startsWith(q.n) ? 0.75 : !w.num && q.f === w.f ? 0.6 : 0;
    if (q.r === w.r) return 0.92;
    if (w.n.startsWith(q.n)) return q.n.length < 2 ? 0.3 : 0.7 + 0.2 * (q.n.length / w.n.length);
    if (q.f === w.f) return 0.72;
    if (q.f.length >= 3 && w.f.startsWith(q.f)) return 0.6;
    if (q.par?.has(w.r)) return 0.6;
    if (q.n.length >= 4 && w.n.includes(q.n)) return 0.5;
    if (w.num || q.f.length < folga) return 0;
    if (q.f.length === 4 && q.f[0] !== w.f[0]) return 0;
    if (quaseIgual(q.f, w.f)) return 0.45;
    // ainda digitando: compara com o começo da palavra
    if (q.f.length >= 5 && w.f.length > q.f.length + 1) for (const k of [0, -1, 1]) if (quaseIgual(q.f, w.f.slice(0, q.f.length + k))) return 0.35;
    return 0;
  }
  const CAMPOS = [
    ['nome', 10, '', (i) => i.nome], ['lugar', 7, 'Onde', (i) => i.lugar], ['nota', 5, 'Anotação', (i) => i.nota], ['tipo', 4, 'Tipo', (i) => TIPOS[i.tipo]],
    ['valor', 4, 'Valor', (i) => (i.valor ? Base.moeda(i.valor / 100) : '')],
    ['datas', 3, 'Data', (i) => [i.compra && `compra em ${br(i.compra)}, ${porExtenso(i.compra)}`, ...vencimentos(i).map((v) => `${v.que.toLowerCase()} até ${br(v.data)}, ${porExtenso(v.data)}`)].filter(Boolean).join('; ')],
    ['arquivo', 3, 'Arquivo', (i) => i.anexos.map((a) => a.nome).filter(Boolean).join('; ')], ['texto', 2, 'No papel', (i) => i.anexos.map((a) => a.texto).filter(Boolean).join('\n')],
  ];
  const porExtenso = (s) => `${MESES[+s.slice(5, 7) - 1]} de ${s.slice(0, 4)}`;
  const guardados = new WeakMap();
  function indice(item) {
    let r = guardados.get(item);
    if (!r) guardados.set(item, (r = CAMPOS.map(([campo, peso, rotulo, pega]) => { const t = pega(item) || ''; return { campo, peso, rotulo, t, ps: palavras(t) }; }).filter((c) => c.ps.length)));
    return r;
  }
  function acharNoCampo(q, c) {
    let nota = 0;
    const onde = [], folga = c.campo === 'texto' ? 5 : 4;
    c.ps.forEach((w, k) => {
      let v = casa(q, w, folga), fim = w.fim;
      const vizinha = c.ps[k + 1];
      if (!v && q.n.length >= 6 && vizinha && w.n + vizinha.n === q.n) { v = 0.5; fim = vizinha.fim; } // o leitor às vezes parte a palavra
      if (v) { onde.push({ i: w.i, fim, v }); nota = Math.max(nota, v); }
    });
    return nota && { nota, onde };
  }
  /** Separa o texto em pedaços, marcando o que casou. */
  function pedacos(t, marcas, de = 0, ate = t.length) {
    const l = [];
    let p = de;
    for (const m of [...marcas].sort((a, b) => a.i - b.i)) {
      if (m.i < p || m.fim > ate) continue;
      if (m.i > p) l.push({ t: t.slice(p, m.i), marca: false });
      l.push({ t: t.slice(m.i, m.fim), marca: true });
      p = m.fim;
    }
    if (p < ate) l.push({ t: t.slice(p, ate), marca: false });
    return l;
  }
  function recorte(t, marcas) {
    const alvo = marcas.reduce((a, b) => (b.v > a.v ? b : a));
    let de = Math.max(0, alvo.i - 36), ate = Math.min(t.length, alvo.fim + 60);
    if (de) { const e = t.slice(de, alvo.i).search(/\s/); if (e >= 0) de += e + 1; }
    if (ate < t.length) { const e = t.slice(alvo.fim, ate).search(/\s\S*$/); if (e > 0) ate = alvo.fim + e; }
    const l = pedacos(t, marcas, de, ate).map((p) => ({ ...p, t: p.t.replace(/\s+/g, ' ') }));
    if (de) l.unshift({ t: '... ', marca: false });
    if (ate < t.length) l.push({ t: ' ...', marca: false });
    return l;
  }
  /** Devolve { achados: [{ item, pontos, nome, lugar, trecho }], parcial }. parcial: nenhum item tinha todas as palavras. */
  function procurar(itens, consulta) {
    const qs = lerConsulta(consulta), inteira = palavras(consulta).map((p) => p.n).join(' ');
    if (!qs.length) return { achados: [], parcial: false };
    const l = [];
    for (const item of itens) {
      if (item.apagado) continue;
      const marcas = {}, idx = indice(item);
      let pontos = 0, casou = 0, extra = null;
      for (const q of qs) {
        let melhor = null, soma = 0, oculto = null;
        for (const c of idx) {
          const r = acharNoCampo(q, c);
          if (!r) continue;
          (marcas[c.campo] ||= []).push(...r.onde);
          const v = r.nota * c.peso;
          soma += v;
          if (!melhor || v > melhor.v) melhor = { v, c, nota: r.nota };
          if (c.campo !== 'nome' && c.campo !== 'lugar' && (!oculto || r.nota > oculto.nota)) oculto = { v, c, nota: r.nota };
        }
        if (!melhor) continue;
        casou++;
        pontos += melhor.v + 0.15 * (soma - melhor.v);
        // nome e lugar já estão na tela; o trecho explica o que não se vê, ou casou melhor lá
        const porque = ['nome', 'lugar'].includes(melhor.c.campo) ? oculto && oculto.nota > melhor.nota && oculto : melhor;
        if (porque && (!extra || porque.v > extra.v)) extra = porque;
      }
      if (!casou) continue;
      const nome = palavras(item.nome).map((p) => p.n).join(' ');
      if (nome === inteira || nome === qs.map((q) => q.n).join(' ')) pontos += 10;
      l.push({ item, pontos, casou, nome: pedacos(item.nome, marcas.nome || []), lugar: pedacos(item.lugar, marcas.lugar || []), trecho: extra && { rotulo: extra.c.rotulo, pedacos: recorte(extra.c.t, marcas[extra.c.campo]) } });
    }
    const todas = l.filter((r) => r.casou === qs.length), parcial = !todas.length && l.length > 0;
    return { achados: (parcial ? l : todas).sort((a, b) => b.casou - a.casou || b.pontos - a.pontos || b.item.mudado - a.item.mudado), parcial };
  }

  // ---- ler datas e valores no texto ----
  const conserta = (s) => +s.replace(/o/g, '0').replace(/[il]/g, '1').replace(/s/g, '5');
  const MES3 = MESES.map((m) => limpo(m).slice(0, 3));
  function ano(s, hoje) { const n = conserta(s); return s.length > 2 ? n : n + (n <= +hoje.slice(2, 4) + 20 ? 2000 : 1900); }
  /** Datas de uma linha já sem acento e minúscula. Recusa data que não existe. */
  function datasDe(l, hoje, soMes = false) {
    const r = [], por = (d, i, t) => d && r.push({ data: d, i, fim: i + t.length });
    for (const m of l.matchAll(/(^|[^0-9a-z/.-])([0-3oil]?[0-9oil])\s?[/.-]\s?([01oil]?[0-9oil])\s?[/.-]\s?([12][0-9oils]{3}|[0-9o]{2})(?![0-9])/g)) por(iso(ano(m[4], hoje), conserta(m[3]), conserta(m[2])), m.index + m[1].length, m[0].slice(m[1].length));
    for (const m of l.matchAll(/(^|\D)(\d{1,2})\s*(?:de\s+|[/.-]\s*|\s)(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*(?:\/[a-z]{3})?\.?\s*(?:de\s+|[/.-]\s*|\s)(\d{4}|\d{2})(?!\d)/g)) por(iso(ano(m[4], hoje), MES3.indexOf(m[3]) + 1, +m[2]), m.index + m[1].length, m[0].slice(m[1].length));
    if (soMes) for (const m of l.matchAll(/(^|[^0-9/])(0?[1-9]|1[0-2])\s?\/\s?(20\d\d)(?!\d)/g)) por(iso(+m[3], +m[2], diasNoMes(+m[3], +m[2])), m.index + m[1].length, m[0].slice(m[1].length));
    return r.sort((a, b) => a.i - b.i);
  }
  const DINHEIRO = /(^|[^\d.,])(\d{1,3}(?:\.\d{3})+|\d{1,7}),\s?(\d{2})(?![\d,]|\.\d)/g;
  const valoresDe = (l) => [...l.matchAll(DINHEIRO)].map((m) => +m[2].replace(/\./g, '') * 100 + +m[3]).filter((v) => v > 0);

  /** Data como se fala, logo depois de "vence": "março de 2027", "5 de março", "10/03", "em 5 meses". Sem ano, é a próxima vez que o dia chega. */
  function dataFalada(l, hoje) {
    const ini = /^[a-z]+\s*:?\s*(?:(?:em|no|ate|dia|para|mes|de)\s+)*/.exec(l)[0].length, r = l.slice(ini);
    const da = (m, data) => (data ? { data, i: ini, fim: ini + m[0].length } : null), proxima = (m, d) => { for (let a = +hoje.slice(0, 4), k = 0; k < 5; k++) { const x = iso(a + k, m, d); if (x >= hoje) return x; } return ''; };
    const NOMES = MESES.map(limpo).join('|');
    let m;
    if ((m = new RegExp(`^(${NOMES}|${MES3.join('|')})\\b\\.?\\s*(?:de\\s+|[/-]\\s*)?(2[01]\\d\\d)(?!\\d)`).exec(r))) { const k = MES3.indexOf(m[1].slice(0, 3)) + 1; return da(m, iso(+m[2], k, diasNoMes(+m[2], k))); }
    if ((m = new RegExp(`^(\\d{1,2})o?\\s*de\\s+(${NOMES})\\b(?!\\s*(?:de\\s*)?\\d)`).exec(r))) return da(m, proxima(MES3.indexOf(m[2].slice(0, 3)) + 1, +m[1]));
    if ((m = /^(\d{1,2})\s?\/\s?(\d{1,2})(?![\d/.-])/.exec(r))) return da(m, proxima(+m[2], +m[1]));
    if ((m = /^(\d{1,3}|um|uma|dois|duas|tres|seis)\s+(dias?|semanas?|mes|meses|anos?)\b/.exec(r)) && /^[a-z]+\s*:?\s*(em|daqui)\b/.test(l)) { const n = NUMEROS[m[1]] ?? +m[1]; return da(m, m[2][0] === 'd' ? somarDias(hoje, n) : m[2][0] === 's' ? somarDias(hoje, n * 7) : somarMeses(hoje, m[2][0] === 'a' ? n * 12 : n)); }
    if ((m = /^(hoje|amanha)\b/.exec(r))) return da(m, somarDias(hoje, m[1] === 'hoje' ? 0 : 1));
    return null;
  }
  // ---- anotação de uma linha: "passaporte: gaveta de cima do quarto" ----
  const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function separar(entrada, hoje = hojeLocal()) {
    let t = linha(entrada, 260).replace(/\s+/g, ' '), vence = '', semData = false;
    const plano = (s) => [...s].map((c) => limpo(c).charAt(0) || ' ').join(''); // mesmo comprimento, para cortar no lugar certo
    const v = /(^|[\s,;:(])(vence(m)?|vencimento|validade|valid[oa]|expira)(?=[\s:])/.exec(plano(t));
    if (v) {
      const de = v.index + v[1].length, resto = plano(t).slice(de);
      let d = datasDe(resto, hoje, true)[0];
      if (!d || d.i >= v[2].length + 16) d = dataFalada(resto, hoje);
      // falou de vencimento e a data não deu para entender: melhor dizer do que anotar "março" como lugar
      if (!d) semData = /^(vencem?|expira)$/.test(v[2]) && /^[a-z]+\s*:?\s*(em|no|dia|ate|\d)/.test(resto);
      else { vence = d.data; t = (t.slice(0, de) + ' ' + t.slice(de + d.fim)).replace(/\s+/g, ' ').replace(/[\s,;:(.-]+$/, '').trim(); }
    }
    if (semData) return { nome: maiuscula(t).slice(0, 80), lugar: '', vence, semData };
    let nome = t, lugar = '';
    const p = plano(t), corte = /\s*:(?!\d)\s*|\s+(?:=|->|-)\s+/.exec(p);
    if (corte && corte.index > 0) { nome = t.slice(0, corte.index); lugar = t.slice(corte.index + corte[0].length); }
    else {
      const m = /[\s,]+(?:(?:esta|estao|ta|tao|fica|ficam|ficou|guardad[oa]s?)\s+)?(no|na|nos|nas|em|num|numa|dentro|embaixo|debaixo|atras|sobre|perto|com o|com a)\s+(?=\S)/.exec(p);
      if (m) { nome = t.slice(0, m.index); lugar = t.slice(m.index + m[0].length); if (/^em$/.test(m[1]) && /^(cima|baixo|frente|volta)\b/i.test(lugar) || !/^(no|na|nos|nas|em|num|numa)$/.test(m[1])) lugar = m[1].replace('atras', 'atrás') + ' ' + lugar; }
    }
    nome = nome.replace(/^(?:(?:eu\s+)?(?:guardei|coloquei|deixei|botei|pus)\s+)?(?:(?:o|a|os|as)\s+)?(?:(?:meu|minha|meus|minhas)\s+)?(?=\S)/i, '').replace(/(?:[\s,;.]+|\s+e)+$/, '');
    lugar = lugar.replace(/^[\s,;.]+|[\s,;.]+$/g, '');
    return { nome: maiuscula(nome).slice(0, 80), lugar: maiuscula(lugar).slice(0, 160), vence };
  }
  const mesmoNome = (a, b) => { const f = (s) => palavras(s).filter((p) => !VAZIAS.has(p.n)).map((p) => p.r).join(' '); return !!f(a) && f(a) === f(b); };

  // ---- sugestões a partir do texto da foto ----
  const MIUDAS = new Set('de da do das dos e em com para a o por no na'.split(' ')), SIGLAS = new Set('tv lg hp led lcd usb ssd hd rg cpf cnh crlv sus ltda aoc jbl uhd smart'.split(' '));
  SIGLAS.delete('smart'); SIGLAS.delete('ltda');
  const titulo = (s) => s.split(/\s+/).filter(Boolean).map((w, i) => { const n = limpo(w); return SIGLAS.has(n) || /\d/.test(w) ? w.toUpperCase() : i && MIUDAS.has(n) ? w.toLowerCase() : maiuscula(w.toLowerCase()); }).join(' ');
  const letras = (s) => (s.match(/\p{L}/gu) || []).length;
  const DOCUMENTOS = [[/carteira nacional de hab|permissao para dirigir|\bcnh\b|driver license/, 'CNH'], [/\bpassaporte\b|\bpassport\b/, 'Passaporte'], [/registro e licenciamento|\bcrlv\b/, 'Documento do carro (CRLV)'], [/certidao de nascimento/, 'Certidão de nascimento'],
    [/certidao de casamento/, 'Certidão de casamento'], [/titulo (eleitoral|de eleitor)/, 'Título de eleitor'], [/carteira de trabalho/, 'Carteira de trabalho'], [/(carteira|cedula) de identidade|registro geral/, 'RG'],
    [/cartao nacional de saude|cartao (do )?sus\b/, 'Cartão do SUS'], [/(carteira|caderneta|cartao) de vacina/, 'Carteira de vacinação'], [/cadastro de pessoas? fisicas?/, 'CPF']];
  const EXAMES = [[/hemograma/, 'Hemograma'], [/ultrasso/, 'Ultrassom'], [/ressonancia/, 'Ressonância'], [/tomografia/, 'Tomografia'], [/radiografia|raio[ -]?x/, 'Raio X'], [/mamografia/, 'Mamografia'], [/eletrocardio/, 'Eletrocardiograma'], [/laboratorio|valores? de referencia|resultado d[eo]s? exames?|exames? de/, 'Exame de laboratório']];
  const NAO_ITEM = /total|troco|desconto|\bpix\b|cartao|credito|debito|dinheiro|tribut|imposto|\bicms\b|valor|pagamento|pagar|frete|parcela|acrescimo|\biss\b|\bitens\b|federal|estadual/;
  const NAO_LOJA = /cnpj|\bcpf\b|^(rua|r\.|av|avenida|rod|praca)\b|cupom|documento|danfe|nota fiscal|\bie\b|extrato|consumidor|\bvia\b|telefone|\bfone\b|\bcep\b|item|descricao|www|http|\btotal\b|r\$|garantia|emissao|\bdata\b|protocolo/;

  function lojaDe(crua, plana) {
    for (let i = 0; i < Math.min(6, plana.length); i++) {
      if (letras(plana[i]) < 5 || NAO_LOJA.test(plana[i]) || /\d{4}/.test(plana[i])) continue;
      const s = crua[i].replace(/\b(ltda|eireli|epp|me|s\/?a)\b\.?/gi, '').replace(/[^\p{L}\p{N}&' ]+/gu, ' ').trim();
      if (letras(s) >= 4) return titulo(s).slice(0, 50).trim();
    }
    return '';
  }
  /** O produto mais caro da nota, com o valor dele. */
  function produtoDe(crua, plana, rotulo) {
    let melhor = null;
    const limpa = (s) => s.replace(DINHEIRO, '$1').replace(/^\W*\d{1,4}\s+/, '').replace(/\b\d{6,14}\b/g, '').replace(/\s\d+(?:[.,]\d+)?\s*(?:un|und|pc|pç|kg|cx|x)\b.*$/i, '').replace(/R\$|[^\p{L}\p{N}/.,+" -]+/gu, ' ').replace(/[\s.,/-]+$/, '').replace(/\s+/g, ' ').trim();
    plana.forEach((l, i) => {
      const vs = valoresDe(l);
      if (!vs.length || NAO_ITEM.test(rotulo[i])) return;
      let nome = limpa(crua[i]);
      if (letras(nome) < 4 && i && !valoresDe(plana[i - 1]).length && !NAO_ITEM.test(rotulo[i - 1])) nome = limpa(crua[i - 1]);
      const v = vs.at(-1);
      if (letras(nome) >= 4 && (!melhor || v > melhor.v)) melhor = { v, nome: titulo(nome).slice(0, 60).trim() };
    });
    return melhor;
  }
  const NUMEROS = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, cinco: 5, seis: 6, dez: 10, doze: 12 };
  function garantiaDe(t) {
    let meses = 0, dias = 0;
    // "90 dias de garantia legal mais 9 meses do fabricante" é um prazo só: soma
    const soma = /garantia/.test(t) && /\b(?:90 dias|3 meses)\b[^.\d]{0,40}(?:\bmais\b|\+)\s*(\d{1,2}) meses\b/.exec(t);
    if (soma) return { meses: 3 + +soma[1], dias: 0 };
    const q = '(\\d{1,4}|um|uma|dois|duas|tres|cinco|seis|dez|doze)\\s*(?:\\([a-z ]+\\)\\s*)?(mes|meses|ano|anos|dias)\\b';
    for (const re of [new RegExp(`garantia[^.\\d]{0,60}?\\b${q}`, 'g'), new RegExp(`\\b${q}\\s+(?:de\\s+)?garantia`, 'g')]) for (const m of t.matchAll(re)) {
      const n = NUMEROS[m[1]] ?? +m[1];
      if (m[2] === 'dias') dias = Math.max(dias, n); else meses = Math.max(meses, m[2].startsWith('ano') ? n * 12 : n);
    }
    if (dias % 365 === 0) { meses = Math.max(meses, (dias / 365) * 12); dias = 0; }
    return { meses: meses <= 240 ? meses : 0, dias: dias <= 3650 ? dias : 0 };
  }
  /** Rascunho para a pessoa conferir. Só devolve o que achou; texto pouco legível não vira sugestão. */
  function sugerir(lido, { hoje = hojeLocal(), confianca = 100 } = {}) {
    const crua = String(lido || '').split('\n').map((l) => l.trim()).filter(Boolean), r = {};
    if (!crua.length || confianca < 60) return r;
    const plana = crua.map(limpo), rotulo = plana.map((l) => l.replace(/([a-z])0|0(?=[a-z])/g, (m, a) => (a || '') + 'o').replace(/([a-z])1|1(?=[a-z])/g, (m, a) => (a || '') + 'i')), t = rotulo.join('\n');
    const notaForte = /cupom fiscal|nota fiscal|danfe|\bnfc-?e\b|\bnf-?e\b/.test(t), doc = DOCUMENTOS.find(([re]) => re.test(t)), exame = EXAMES.find(([re]) => re.test(t));
    if (notaForte) r.tipo = 'nota';
    else if (/(certificado|termo) de garantia/.test(t)) r.tipo = 'garantia';
    else if (doc) { r.tipo = 'documento'; r.nome = doc[1]; }
    else if (/\bapolice\b|\bsegurad[oa]\b|\bseguradora\b/.test(t)) { r.tipo = 'seguro'; r.nome = 'Seguro' + (/veiculo|automovel|\bauto\b|\bplaca\b/.test(t) ? ' do carro' : /residenc/.test(t) ? ' da casa' : /\bvida\b/.test(t) ? ' de vida' : ''); }
    else if (/\bcrm\b|uso (oral|interno|topico)|comprimidos?|capsulas?|receituario|posologia/.test(t)) {
      r.tipo = 'receita';
      const i = plana.findIndex((l) => /\d\s?(mg|mcg|ml|ui)\b/.test(l) && letras(l) >= 6);
      const m = i >= 0 && /(\p{L}[\p{L} -]{3,40}?)\s*(\d+(?:[.,]\d+)?\s?(?:mg|mcg|ml|ui))\b/iu.exec(crua[i]);
      r.nome = m ? `Receita: ${titulo(m[1])} ${m[2].toLowerCase()}` : 'Receita médica';
    } else if (exame) { r.tipo = 'exame'; r.nome = exame[1]; }
    else if (/manual (do|de|da)\b|instrucoes de uso|guia rapido/.test(t)) { r.tipo = 'manual'; const i = plana.findIndex((l) => /manual (do|de|da)\b/.test(l)); r.nome = i >= 0 ? titulo(crua[i]).slice(0, 60) : 'Manual'; }
    else if (/\bcnpj\b/.test(t) && /\btotal\b/.test(t)) r.tipo = 'nota';

    const compra = r.tipo === 'nota' || r.tipo === 'garantia', antiga = somarMeses(hoje, -240), garantia = garantiaDe(plana.join(' '));
    if (compra) {
      const l = plana.map((x, i) => datasDe(x, hoje).filter((d) => d.data <= hoje && d.data > antiga).map((d) => ({ ...d, boa: /emissao|emitid|compra|venda|\bdata\b/.test(rotulo[i]) && !/nascimento|validade|vencimento/.test(rotulo[i]) }))).flat();
      const d = l.find((x) => x.boa) || l[0];
      if (d) r.compra = d.data;
      if (garantia.meses) r.garantia = garantia.meses;
      else if (garantia.dias && r.compra) r.vence = somarDias(r.compra, garantia.dias);
    }
    // na nota fiscal, "vencimento" costuma ser do boleto: só vale quando fala da garantia
    const rotuloVence = compra ? /garantia.{0,30}(ate|validade)|valid[oa] ate/ : /validade|valid[oa] ate|venc(imento|e|to)?\b|vigencia|expira|expiry|proximo exame|refazer/;
    let fim = '';
    plana.forEach((_, i) => {
      const m = rotuloVence.exec(rotulo[i]);
      if (!m) return;
      let ds = datasDe(plana[i].slice(m.index), hoje, true);
      for (let k = i + 1; !ds.length && k <= i + 2 && k < plana.length; k++) ds = datasDe(plana[k], hoje, true);
      for (const d of ds) if (d.data > fim) fim = d.data;
    });
    if (fim) r.vence = fim;

    if (compra || r.tipo === 'seguro') {
      let v = 0;
      for (const re of [/total a pagar|valor a pagar|valor total da nota|total da nota/, /valor total|total r\$|^total\b|\btotal\b/]) {
        for (let i = 0; i < plana.length && !v; i++) {
          if (!re.test(rotulo[i]) || /\bitens\b|tribut|imposto|desconto|sub ?-?total|troco|frete|federal/.test(rotulo[i])) continue;
          v = valoresDe(plana[i]).at(-1) || (i + 1 < plana.length && letras(plana[i + 1]) < 4 ? valoresDe(plana[i + 1]).at(-1) : 0) || 0;
        }
      }
      if (v) r.valor = v;
    }
    if (compra) {
      const loja = lojaDe(crua, plana), p = produtoDe(crua, plana, rotulo);
      // compra de um produto leva o nome dele; compra de mercado leva o nome da loja
      if (p && r.tipo === 'nota' && (!r.valor || p.v * 2 >= r.valor)) r.nome = p.nome;
      else if (loja) r.nome = (r.tipo === 'nota' ? 'Nota: ' : 'Garantia: ') + loja;
    }
    if (!r.nome && !r.tipo) { const i = crua.findIndex((l) => letras(l) >= 8 && l.split(/\s+/).length >= 2); if (i >= 0) r.nome = maiuscula(crua[i].slice(0, 60).trim()); }
    return arrumarSugestao(r) || {};
  }
  /** Junta o que foi achado numa foto ao item, sem mexer no que a pessoa já escreveu. */
  function juntarSugestao(item, s) {
    const r = { ...s, ...item.sugestao };
    if (!item.nomeAuto) delete r.nome;
    if (item.tipo !== 'outro') delete r.tipo;
    for (const k of ['compra', 'garantia', 'vence', 'valor']) if (item[k]) delete r[k];
    return arrumarSugestao(r);
  }

  // ---- arquivo de agenda (iCalendar) ----
  const octetos = (c) => { const p = c.codePointAt(0); return p < 0x80 ? 1 : p < 0x800 ? 2 : p < 0x10000 ? 3 : 4; };
  function dobrar(l) { let s = '', n = 0; for (const c of l) { const t = octetos(c); if (n + t > 75) { s += '\r\n '; n = 1; } s += c; n += t; } return s; }
  const escapar = (t) => String(t).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');
  /** Dois compromissos por vencimento, cada um com alarme às 9h: um dias antes e um no dia. Se a agenda ignorar o alarme, o compromisso de antes ainda aparece. */
  function ics(vencem, { hoje, antes = 30, agora = new Date() }) {
    const l = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//30 ferramentas//Cade//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'], carimbo = agora.toISOString().replace(/[-:]|\.\d+/g, '');
    let eventos = 0;
    const por = (chave, data, tit, desc, seq) => {
      if (data < hoje) return;
      eventos++;
      l.push('BEGIN:VEVENT', `UID:${chave}@cade.local`, `DTSTAMP:${carimbo}`, `SEQUENCE:${seq}`, `DTSTART;VALUE=DATE:${data.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${somarDias(data, 1).replace(/-/g, '')}`, `SUMMARY:${escapar(tit)}`, `DESCRIPTION:${escapar(desc)}`, 'TRANSP:TRANSPARENT',
        'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapar(tit)}`, 'TRIGGER;RELATED=START:PT9H', 'END:VALARM', 'END:VEVENT');
    };
    for (const v of vencem) {
      const nome = v.item.nome, desc = [`${v.que === 'Garantia' ? 'Garantia até' : 'Vence em'} ${br(v.data)}.`, v.item.lugar && `Está em: ${v.item.lugar}.`].filter(Boolean).join('\n'), seq = Math.floor((v.item.mudado || 0) / 1000) % 2147483647;
      const oque = v.que === 'Garantia' ? 'fim da garantia' : 'vencimento';
      if (antes > 0) por(`${v.item.id}-${v.chave}-antes`, somarDias(v.data, -antes), `Faltam ${antes} dias: ${oque} de ${nome}`, desc, seq);
      por(`${v.item.id}-${v.chave}-dia`, v.data, `Hoje: ${oque} de ${nome}`, desc, seq);
    }
    l.push('END:VCALENDAR');
    return { eventos, arquivo: l.map(dobrar).join('\r\n') + '\r\n' };
  }

  /** Quando lembrar da cópia. copia: { quando } da última; adiado: até quando a pessoa pediu sossego. Devolve null ou { novos, dias }. */
  function lembrarCopia({ itens, copia, adiado = 0, agora, iphone = false }) {
    const seus = itens.filter((i) => !i.exemplo && !i.apagado), espera = (iphone ? 7 : 30) * 864e5;
    if (agora < adiado || !seus.length) return null;
    const desde = copia?.quando || 0, novos = seus.filter((i) => i.mudado > desde).length;
    if (!novos) return null;
    if (!desde) return seus.length >= 5 || agora - Math.min(...seus.map((i) => i.criado)) > 3 * 864e5 ? { novos, dias: null } : null;
    return agora - desde > espera ? { novos, dias: Math.floor((agora - desde) / 864e5) } : null;
  }

  const Cade = { TIPOS, JANELA, iso, eData, somarDias, somarMeses, faltam, br, hojeLocal, prazo, novoId, criarItem, arrumarItem, tipoReal, medida, vencimentos, vencendo, palavras, quaseIgual, procurar, separar, mesmoNome, datasDe, valoresDe, sugerir, juntarSugestao, ics, lembrarCopia };
  if (typeof module !== 'undefined' && module.exports) module.exports = Cade; else globalThis.Cade = Cade;
})();
