(function () {
  'use strict';
  const Base = typeof require === 'function' ? require('./base/base.js') : globalThis.Base;
  const { SETORES, PRODUTOS } = typeof require === 'function' ? require('./produtos.js') : globalThis.Produtos;
  const LIMITES = { lista: 300, compras: 3000, itensCompra: 400, nome: 60, vez: 100, link: 12000, itensLink: 200, preco: 10000000 };

  // ---- texto ----
  /** Tira caractere de controle e os invisíveis que mudam a direção do texto. */
  const limpo = (t, max = LIMITES.nome) => (typeof t === 'string' ? t.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max).trim() : '');
  const semAcento = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const singular = (p) => {
    if (p.length < 4 || p === 'acais') return p === 'acais' ? 'acai' : p;
    return p.replace(/(oes|aes)$/, 'ao').replace(/ns$/, 'm').replace(/([aeiou][rz])es$/, '$1').replace(/eses$/, 'es').replace(/([aeou])is$/, '$1l').replace(/s$/, '');
  };
  const palavras = (t) => semAcento(t).replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter((p) => p && !/^(de|do|da|dos|das)$/.test(p)).map(singular);
  /** "Pães de forma" e "pao forma" são o mesmo produto. */
  const chave = (nome) => palavras(nome).join(' ') || semAcento(nome).trim();

  // ---- setores ----
  const CODIGOS = SETORES.map((s) => s[0]), NOME_SETOR = new Map(SETORES);
  const DICIONARIO = new Map();
  for (const [setor, lista] of Object.entries(PRODUTOS)) for (const nome of lista.split(', ')) if (!DICIONARIO.has(chave(nome))) DICIONARIO.set(chave(nome), { nome, setor });
  /** Vale o trecho mais longo que se conhece; empatando, o que vem antes no nome. O que a pessoa ensinou vence o dicionário. */
  function setorDe(nome, aprendido = {}) {
    const p = palavras(nome);
    for (let n = p.length; n > 0; n--) for (let i = 0; i + n <= p.length; i++) {
      const k = p.slice(i, i + n).join(' ');
      if (Object.hasOwn(aprendido, k)) return aprendido[k];
      if (DICIONARIO.has(k)) return DICIONARIO.get(k).setor;
    }
    return 'outros';
  }

  // ---- quantidade ----
  const UNIDADES = {
    kg: ['kg', 'kg', 'kg|kgs|quilos?|quilogramas?|kilos?'], g: ['g', 'g', 'g|gr|grs|gramas?'], l: ['L', 'L', 'l|lts?|litros?'], ml: ['ml', 'ml', 'ml|mililitros?'],
    un: ['', '', 'x|un|und|uni|unid|unidades?'], pacote: ['pacote', 'pacotes', 'pacotes?|pcts?|pct|pc'], caixa: ['caixa', 'caixas', 'caixas?|cx|caixinhas?'], lata: ['lata', 'latas', 'latas?|latinhas?'],
    garrafa: ['garrafa', 'garrafas', 'garrafas?'], vidro: ['vidro', 'vidros', 'vidros?'], pote: ['pote', 'potes', 'potes?'], saco: ['saco', 'sacos', 'sacos?|saquinhos?'], maco: ['maço', 'maços', 'macos?|macinhos?'],
    duzia: ['dúzia', 'dúzias', 'duzias?'], bandeja: ['bandeja', 'bandejas', 'bandejas?'], fardo: ['fardo', 'fardos', 'fardos?|engradados?'], rolo: ['rolo', 'rolos', 'rolos?'], barra: ['barra', 'barras', 'barras?'],
    cabeca: ['cabeça', 'cabeças', 'cabecas?'], dente: ['dente', 'dentes', 'dentes?'], sache: ['sachê', 'sachês', 'saches?'], fatia: ['fatia', 'fatias', 'fatias?'] };
  const RE_UNIDADE = Object.fromEntries(Object.entries(UNIDADES).map(([u, v]) => [u, new RegExp(`^(${v[2]})$`)]));
  const unidadeDe = (t) => Object.keys(UNIDADES).find((u) => RE_UNIDADE[u].test(semAcento(t))) || null;
  const POR_EXTENSO = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, doze: 12, quinze: 15, vinte: 20, trinta: 30, cinquenta: 50, meio: 0.5, meia: 0.5, cem: 100, duzentos: 200, duzentas: 200, trezentos: 300, trezentas: 300, quatrocentos: 400, quinhentos: 500, quinhentas: 500 };
  const FATOR = { kg: ['kg', 1], g: ['kg', 0.001], l: ['l', 1], ml: ['l', 0.001] };
  const arredonda = (n, casas = 3) => Number(Number(n).toFixed(casas));
  function valor(t) {
    const s = semAcento(t);
    if (Object.hasOwn(POR_EXTENSO, s)) return POR_EXTENSO[s];
    const f = /^(\d{1,3})\/(\d{1,2})$/.exec(s), n = f ? (Number(f[2]) ? f[1] / f[2] : NaN) : Base.numero(s);
    return n > 0 && n <= 99999 && /\d/.test(s) ? arredonda(n) : NaN;
  }
  const NUM = String.raw`\d+(?:[.,]\d+)*(?:\/\d+)?`;
  const preparar = (t) => t.replace(/½/g, '1/2').replace(/¼/g, '1/4').replace(/¾/g, '3/4')
    .replace(/(^|\s)(\S+?)\s*(quilos?|kg|litros?|d[uú]zias?)\s+e\s+mei[oa](?=\s|$)/gi, (tudo, a, n, u) => { const v = valor(n); return v >= 1 ? `${a}${String(v + 0.5).replace('.', ',')} ${u}` : tudo; });

  /** "2", "1,5 kg", "meia dúzia" viram número e unidade. O resto fica como texto ("a gosto"). null se vazio. */
  function lerQuantidade(texto) {
    const s = preparar(limpo(texto, 40));
    if (!s) return { q: null, u: 'un', t: null };
    const m = new RegExp(`^(${NUM}|\\p{L}+)\\s*(\\p{L}*)$`, 'u').exec(s), v = m ? valor(m[1]) : NaN, u = m && (m[2] ? unidadeDe(m[2]) : 'un');
    return v > 0 && u ? { q: v, u, t: null } : { q: null, u: 'un', t: s };
  }
  const numeroCurto = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 3 });
  function quantidadeTexto({ q, u, t }) {
    if (t) return t;
    if (q == null) return '';
    if (u === 'duzia' && q === 0.5) return 'meia dúzia';
    const n = UNIDADES[u][q > 1 ? 1 : 0];
    return numeroCurto(q) + (n ? ' ' + n : '');
  }

  /** Um pedaço já separado: "2 leite", "1 kg de tomate", "arroz 5kg". */
  function lerItem(pedaco) {
    let s = limpo(pedaco, 120).replace(/^[-*•\u2022\u25a2\u2610\[\]\s]+/, '').replace(/^(?:(?:mais )?um pouco de|mais(?: de)?)\s+/i, '').replace(/^(?:comprar|pegar|trazer|falta(?:ndo)?|precis[oa](?: de)?)\s+/i, '').replace(/[.;:!]+$/, '').trim();
    s = preparar(s).replace(/(\p{L}{2,}\S*)\s+x\s*(\d{1,3})$/iu, '$1 $2');
    if (!/\p{L}/u.test(s) || /^(e|de|do|da)$/i.test(s)) return null;
    const pronto = (nome, q = null, u = 'un') => ({ nome: nomeBonito(nome), q, u, t: null });
    const de = (r) => {
      const n = r.replace(/^(de|do|da|dos|das)\s+/i, ''), p = new RegExp(`^(${NUM})\\s*(kg|g|l|ml)\\s+(?:de\\s+)?(.+)$`, 'iu').exec(n);
      return p ? `${p[3]} ${p[1]} ${p[2]}` : n; // "2 pacotes de 500 g de café": o tamanho faz parte do produto
    };
    const faixa = /^(\d{1,3}) (a|ou|até) (\d{1,3}) (\p{L}.*)$/iu.exec(s);
    if (faixa) return { ...pronto(faixa[4]), t: `${faixa[1]} ${faixa[2].toLowerCase()} ${faixa[3]}` };
    // Número colado em letra só é quantidade se a letra for unidade: "5kg de arroz" sim, "7up" não.
    let m = new RegExp(`^(${NUM})\\s*(\\p{L}+)\\.?(?:\\s+(.+))?$`, 'u').exec(s), v;
    if (m && (v = valor(m[1])) > 0) {
      const u = unidadeDe(m[2]), colado = /\d\p{L}/u.test(s.slice(0, m[1].length + 1));
      if (u && m[3] && !ehProduto(m[2] + ' ' + m[3])) return pronto(de(m[3]), v, u);
      if (!colado) return pronto(de(s.slice(m[1].length).trim()), v);
      return pronto(s);
    }
    m = new RegExp(`^(${NUM})\\s+(\\S.*)$`).exec(s);
    if (m && (v = valor(m[1])) > 0) return pronto(m[2], v);
    m = /^(\p{L}+)\s+(\p{L}+)(?:\s+(.+))?$/u.exec(s);
    if (m && (v = valor(m[1])) > 0 && !ehProduto(s)) {
      const u = unidadeDe(m[2]);
      if (u && m[3] && !ehProduto(m[2] + ' ' + m[3])) return pronto(de(m[3]), v, u);
      if (v >= 1) return pronto(s.slice(m[1].length).trim(), v);
    }
    m = new RegExp(`^(.*\\p{L}.*?)[\\s(]+(${NUM}|meia|meio|uma?|dois|duas)\\s*(\\p{L}*)\\)?$`, 'u').exec(s);
    if (m && (v = valor(m[2])) > 0 && !/\b(tamanho|tam|numero|nº|n|fps|tipo|ou|com|de|x|classe|linha)$/i.test(semAcento(m[1]))) {
      const u = m[3] ? unidadeDe(m[3]) : /\d/.test(m[2]) ? 'un' : null;
      if (u) return pronto(m[1].replace(/[\s,-]+$/, ''), v, u);
    }
    return pronto(s);
  }
  const ehProduto = (t) => { const p = palavras(t); for (let n = p.length; n > 1; n--) if (DICIONARIO.has(p.slice(0, n).join(' '))) return true; return false; };
  /** Se a pessoa digitou sem acento um nome conhecido, escreve direito. */
  function nomeBonito(nome) {
    const n = limpo(nome), d = DICIONARIO.get(chave(n));
    return maiuscula(d && semAcento(d.nome) === semAcento(n) ? d.nome : n);
  }

  /** Quem dita não diz a vírgula: "2 leite 3 pão" e "batata 2kg cebola 1kg" se partem pelo número. Na dúvida, fica inteiro. */
  function partirPorNumero(t) {
    const p = t.split(' '), ehNum = (x) => new RegExp(`^${NUM}$`).test(x), medida = new RegExp(`^${NUM}(\\p{L}+)$`, 'u');
    const fimDeMedida = (i) => (medida.test(p[i]) && !!unidadeDe(medida.exec(p[i])[1])) || (i > 0 && ehNum(p[i - 1]) && !!unidadeDe(p[i] || ''));
    const partes = [[p[0]]];
    if (ehNum(p[0])) for (let i = 1; i < p.length; i++) {
      const u = p[i + 1] && unidadeDe(p[i + 1]), novo = ehNum(p[i]) && i > 1 && (u ? p[i + 2] === 'de' : /^\p{L}{2}/u.test(p[i + 1] || '')) && !unidadeDe(p[i - 1]) && !/^(tamanho|tam|numero|n|fps|tipo|de|com|e|a|ou|ate)$/.test(semAcento(p[i - 1]));
      if (novo) partes.push([p[i]]); else partes.at(-1).push(p[i]);
    } else {
      for (let i = 1; i < p.length; i++) if (fimDeMedida(i - 1) && !/^(de|e)$/.test(p[i])) partes.push([p[i]]); else partes.at(-1).push(p[i]);
      if (partes.length > 1 && (!fimDeMedida(p.length - 1) || partes.some((x) => !/^\p{L}/u.test(x[0])))) return [t];
    }
    return partes.map((x) => x.join(' '));
  }
  /** "arroz, feijão e 2 leite" em itens. Vírgula entre algarismos é decimal; nome com "e" que se conhece fica inteiro. */
  function lerTexto(texto, conhecidos = []) {
    const inteiros = [...DICIONARIO.values()].map((d) => d.nome).concat(conhecidos).filter((n) => / e /i.test(n)).map((n) => semAcento(n));
    const saida = [];
    // Sem lookbehind: iPhone antigo recusaria o arquivo inteiro.
    for (const linha of String(texto ?? '').slice(0, 8000).replace(/(\d),(?=\d)/g, '$1\u0002').split(/[\n\r;,]+/)) {
      const s = preparar(limpo(linha.replace(/\u0002/g, ','), 300)), base = semAcento(s);
      let pedacos = [s];
      if (/\s(e|mais)\s/i.test(s)) {
        const guarda = inteiros.find((n) => (' ' + base + ' ').includes(' ' + n + ' '));
        const ini = guarda ? base.indexOf(guarda) : -1;
        // Só dá para usar a posição se tirar o acento não mudou o tamanho do texto.
        if (guarda && base.length === s.length) {
          const meio = s.slice(ini, ini + guarda.length).replace(/\se\s/gi, ' \u0001 ');
          pedacos = (s.slice(0, ini) + meio + s.slice(ini + guarda.length)).split(/\s+(?:e|mais)\s+/i).map((x) => x.replace(/\u0001/g, 'e'));
        } else pedacos = s.split(/\s+(?:e|mais)\s+/i);
      }
      for (const p of pedacos.flatMap(partirPorNumero)) {
        // "leite integral, 6 caixas": a medida sozinha é do item de antes.
        const so = lerQuantidade(p), antes = saida.at(-1);
        if (so.q && so.u !== 'un' && antes && antes.q == null && !antes.t) { Object.assign(antes, so); continue; }
        const it = lerItem(p.replace(/^e\s+/i, '')); if (it && it.nome) saida.push(it);
      }
    }
    return { itens: saida.slice(0, LIMITES.vez), sobrou: Math.max(0, saida.length - LIMITES.vez) };
  }

  // ---- lista ----
  const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
  const vazio = () => ({ v: 1, lista: [], compras: [], setores: {}, ordem: [...CODIGOS], adiados: {}, limite: null, comprando: false, copiaEm: null });

  function somarQuantidade(a, b) {
    const semA = a.q == null && !a.t, semB = b.q == null && !b.t;
    if (semB) return a;
    if (semA) return { q: b.q, u: b.u, t: b.t };
    if (a.q != null && b.q != null) {
      if (a.u === b.u && !(FATOR[a.u]?.[1] < 1 && a.q + b.q >= 1000)) return { q: arredonda(a.q + b.q), u: a.u, t: null };
      const fa = FATOR[a.u], fb = FATOR[b.u];
      if (fa && fb && fa[0] === fb[0]) return { q: arredonda(a.q * fa[1] + b.q * fb[1]), u: fa[0], t: null };
    }
    const ta = quantidadeTexto(a), tb = quantidadeTexto(b);
    return ta === tb && a.t ? a : { q: null, u: 'un', t: limpo(`${ta} + ${tb}`, 40) };
  }
  /** Preço "de tudo" cresce com a quantidade. Se a medida mudou, não há conta honesta e o preço sai. */
  function precoAoSomar(antes, depois) {
    const p = antes.preco;
    if (!p) return null;
    if (depois.t || baseDe(antes) !== baseDe(depois)) return null;
    if (p.m === 'cada') return p;
    const v = Math.round((p.v * fatorDe(depois)) / fatorDe(antes));
    return v <= LIMITES.preco ? { v, m: 'total' } : null;
  }
  /** Junta sem repetir. O que já está no carrinho não muda: pedir de novo cria outra linha. */
  function juntar(lista, novos, copia = false) {
    const saida = [...lista], conta = { novos: [], somados: [], repetidos: [], fora: 0 };
    for (const n of novos) {
      const k = chave(n.nome), i = saida.findIndex((x) => !x.ok && chave(x.nome) === k);
      if (i >= 0) {
        // Lista que chega por link é cópia: abrir o mesmo link duas vezes não dobra nada.
        const s = copia && quantidadeTexto(saida[i]) === quantidadeTexto(n) ? saida[i] : somarQuantidade(saida[i], n), mudou = quantidadeTexto(s) !== quantidadeTexto(saida[i]);
        if (mudou) saida[i] = { ...saida[i], q: s.q, u: s.u, t: s.t, preco: precoAoSomar(saida[i], s) };
        conta[mudou ? 'somados' : 'repetidos'].push(saida[i]);
      } else if (saida.length >= LIMITES.lista) conta.fora++;
      else { const it = { id: novoId(), nome: n.nome, q: n.q ?? null, u: n.u || 'un', t: n.t || null, ok: false, preco: null, de: n.de || null }; saida.push(it); conta.novos.push(it); }
    }
    return { lista: saida, ...conta };
  }
  function agrupar(lista, setores, ordem) {
    const g = new Map(ordem.map((s) => [s, []]));
    for (const it of lista) g.get(setorDe(it.nome, setores)).push(it);
    return [...g].filter(([, l]) => l.length).map(([setor, itens]) => ({ setor, nome: NOME_SETOR.get(setor), itens }));
  }

  // ---- preço ----
  const baseDe = (it) => (it.q != null && FATOR[it.u] ? FATOR[it.u][0] : it.u);
  const fatorDe = (it) => (it.q == null ? 1 : it.q * (FATOR[it.u] ? FATOR[it.u][1] : 1));
  /** preco: {v: centavos, m: 'cada' | 'total'}. Devolve total da linha em centavos e o preço de cada un, kg ou L. */
  function conta(it) {
    if (!it.preco) return null;
    const f = fatorDe(it), base = baseDe(it), { v, m } = it.preco;
    return m === 'total' ? { total: v, cada: v / f, base } : { total: Math.round(arredonda(v * f, 6)), cada: v, base };
  }
  const SUFIXO = { un: '', kg: '/kg', l: '/L' };
  const precoTexto = (cada, base) => Base.moeda(Math.round(cada) / 100) + (SUFIXO[base] ?? '/' + UNIDADES[base][0]);
  /** Fruta, carne e frios o mercado cobra por quilo. "Arroz 5 kg" é um pacote: o preço da prateleira é o do pacote. */
  function modoPadrao(it, setor, antes) {
    if (antes && antes.base === baseDe(it)) return antes.m;
    if (!FATOR[it.u] || it.q == null) return 'cada';
    return it.u === 'kg' && ['horti', 'carnes', 'frios'].includes(setor) ? 'cada' : 'total';
  }
  function somaCarrinho(lista) {
    let total = 0, semPreco = 0, itens = 0;
    for (const it of lista) if (it.ok) { itens++; const c = conta(it); if (c) total += c.total; else semPreco++; }
    return { total, semPreco, itens };
  }

  // ---- memória ----
  const DATA = /^(\d{4})-(\d{2})-(\d{2})$/;
  const dias = (iso) => { const m = DATA.exec(iso); return m ? Math.round(Date.UTC(m[1], m[2] - 1, m[3]) / 864e5) : NaN; };
  const deDias = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
  const dataValida = (iso) => typeof iso === 'string' && DATA.test(iso) && iso >= '2000-01-01' && deDias(dias(iso)) === iso;
  const isoLocal = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  /** Tudo o que se sabe de cada produto, da compra mais velha para a mais nova. */
  function memoria(compras) {
    const m = new Map();
    for (const c of [...compras].sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0))) for (const it of c.itens) {
      const k = chave(it.nome);
      if (!m.has(k)) m.set(k, { k, datas: [], precos: [] });
      const e = m.get(k), p = conta(it);
      Object.assign(e, { nome: it.nome, q: it.q, u: it.u, t: it.t });
      if (e.datas.at(-1) !== c.data) e.datas.push(c.data);
      if (p && p.cada > 0) e.precos.push({ data: c.data, local: c.local, cada: p.cada, base: p.base, m: it.preco.m, total: p.total, fator: fatorDe(it) });
    }
    return m;
  }
  /** Último, anterior e menor preço, só entre medidas iguais: quilo com quilo, pacote com pacote. */
  function precoLembrado(e, base) {
    if (!e || !e.precos.length) return null;
    const alvo = base || e.precos.at(-1).base, l = e.precos.filter((p) => p.base === alvo);
    if (!l.length) return null;
    const ultimo = l.at(-1), anterior = l.length > 1 ? l.at(-2) : null, menor = l.reduce((a, b) => (Math.round(b.cada) <= Math.round(a.cada) ? b : a));
    return { ultimo, anterior, menor, vezes: l.length, variacao: anterior ? variacao(ultimo.cada, anterior.cada) : null };
  }
  /** Em porcentagem inteira. 0 se a diferença não chega a um centavo ou a meio por cento. */
  const variacao = (agora, antes) => (Math.round(agora) === Math.round(antes) ? 0 : Math.round((agora / antes - 1) * 100));

  const mediana = (l) => { const s = [...l].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  /** De quanto em quanto tempo a pessoa compra. Precisa de compras em 3 dias diferentes. */
  function ritmo(datas, hoje) {
    const d = datas.map(dias), h = dias(hoje), n = d.length, faz = n ? h - d.at(-1) : null;
    if (n < 3) return { sabe: false, n, faz };
    const cada = Math.max(1, Math.round(mediana(d.slice(1).map((x, i) => x - d[i]).slice(-8))));
    const folga = cada >= 5 ? Math.max(1, Math.round(cada * 0.1)) : 0;
    // Quem passou muito do ponto provavelmente parou de comprar: não insiste.
    const parou = faz > Math.max(cada * 3, cada + 30);
    return { sabe: true, n, faz, cada, parou, naHora: faz >= 1 && faz >= cada - folga && !parou };
  }
  function sugestoes(estado, hoje, mem = memoria(estado.compras)) {
    const naLista = new Set(estado.lista.map((i) => chave(i.nome))), hora = [], aprendendo = [], costume = [];
    for (const e of mem.values()) {
      const r = ritmo(e.datas, hoje), x = { ...e, ...r };
      if (!r.sabe) aprendendo.push(x);
      if (naLista.has(e.k)) continue;
      const adiado = Object.hasOwn(estado.adiados, e.k) && estado.adiados[e.k] > hoje;
      if (r.naHora && !adiado) hora.push(x); else costume.push(x);
    }
    hora.sort((a, b) => b.faz / b.cada - a.faz / a.cada || (a.k < b.k ? -1 : 1));
    costume.sort((a, b) => b.n - a.n || (a.k < b.k ? -1 : 1));
    aprendendo.sort((a, b) => b.n - a.n || (a.k < b.k ? -1 : 1));
    return { hora, aprendendo, costume };
  }
  const adiarAte = (hoje, cada) => deDias(dias(hoje) + Math.max(2, Math.round(cada / 4)));

  /** Completar o que se digita: primeiro o que a pessoa já comprou, depois o dicionário. */
  function completar(trecho, mem, lista, max = 6) {
    const it = lerItem(trecho), alvo = it ? semAcento(it.nome).trim() : '';
    if (alvo.length < 2) return [];
    const fora = new Set(lista.map((i) => chave(i.nome))), achou = new Map();
    const nota = (nome) => { const s = semAcento(nome); return s.startsWith(alvo) ? 0 : s.includes(' ' + alvo) || s.includes('-' + alvo) ? 1 : 2; };
    const por = (nome, k, peso) => { const n = nota(nome); if (n < 2 && !fora.has(k) && !achou.has(k)) achou.set(k, { nome: maiuscula(nome), n: n + peso, tam: nome.length }); };
    for (const e of [...mem.values()].sort((a, b) => b.datas.length - a.datas.length)) por(e.nome, e.k, -5);
    for (const [k, d] of DICIONARIO) por(d.nome, k, 0);
    return [...achou.values()].sort((a, b) => a.n - b.n || (a.n < -3 ? 0 : a.tam - b.tam)).slice(0, max).map((x) => ({ nome: x.nome, q: it.q, u: it.u, t: it.t }));
  }

  /** Quanto a lista deve dar: preço de agora onde houver, último preço no resto. */
  function estimar(lista, mem) {
    let total = 0, com = 0;
    for (const it of lista) {
      const c = conta(it), p = !c && precoLembrado(mem.get(chave(it.nome)), baseDe(it));
      if (c) { total += c.total; com++; } else if (p) { total += Math.round(p.ultimo.cada * fatorDe(it)); com++; }
    }
    return { total, com, sem: lista.length - com };
  }

  function fecharCompra(estado, { data, local }) {
    const itens = estado.lista.filter((i) => i.ok).map(({ nome, q, u, t, preco }) => ({ nome, q, u, t, preco }));
    if (!itens.length) return null;
    const compra = { id: novoId(), data, local: limpo(local, 40), itens };
    return { compra, estado: { ...estado, compras: [...estado.compras, compra], lista: estado.lista.filter((i) => !i.ok), comprando: false } };
  }
  const totalCompra = (c) => c.itens.reduce((s, i) => s + (conta(i)?.total || 0), 0);
  /** Desfaz só o que mudou entre antes e depois, sem apagar o que outra aba fez no meio. */
  function desfazer(atual, antes, depois) {
    const volta = (campo) => {
      const a = new Map(antes[campo].map((x) => [x.id, x])), d = new Map(depois[campo].map((x) => [x.id, x]));
      const saida = atual[campo].filter((x) => a.has(x.id) || !d.has(x.id)).map((x) => (a.has(x.id) && JSON.stringify(a.get(x.id)) !== JSON.stringify(d.get(x.id)) ? a.get(x.id) : x));
      antes[campo].forEach((x, i) => { if (!d.has(x.id) && !saida.some((y) => y.id === x.id)) saida.splice(Math.min(i, saida.length), 0, x); });
      return saida;
    };
    const campo = (k) => (JSON.stringify(antes[k]) === JSON.stringify(depois[k]) ? atual[k] : antes[k]);
    return { ...atual, lista: volta('lista'), compras: volta('compras'), ...Object.fromEntries(['setores', 'adiados', 'comprando', 'limite', 'ordem', 'copiaEm'].map((k) => [k, campo(k)])) };
  }

  // ---- o que vem de fora: armazenamento, cópia, link, outra ferramenta ----
  const objeto = (x) => x && typeof x === 'object' && !Array.isArray(x);
  function limparItem(x, naLista) {
    if (!objeto(x)) return null;
    const nome = limpo(x.nome);
    if (!nome) return null;
    const temQ = typeof x.q === 'number' && x.q > 0 && x.q <= 99999, u = temQ && Object.hasOwn(UNIDADES, x.u) ? x.u : 'un';
    const p = objeto(x.preco) && Number.isInteger(x.preco.v) && x.preco.v > 0 && x.preco.v <= LIMITES.preco && ['cada', 'total'].includes(x.preco.m) ? { v: x.preco.v, m: x.preco.m } : null;
    const it = { nome, q: temQ ? x.q : null, u, t: temQ ? null : limpo(x.t, 40) || null, preco: p };
    return naLista ? { id: typeof x.id === 'string' && /^[a-z0-9]{4,40}$/.test(x.id) ? x.id : novoId(), ...it, ok: x.ok === true, de: limpo(x.de, 40) || null } : it;
  }
  const semRepetirId = (l) => { const v = new Set(); return l.map((x) => { const y = v.has(x.id) ? { ...x, id: novoId() } : x; v.add(y.id); return y; }); };
  /** Aproveita o que presta e conta o que se perdeu. null se não for nada desta ferramenta. */
  function validar(x) {
    if (!objeto(x) || (!Array.isArray(x.lista) && !Array.isArray(x.compras))) return null;
    const e = vazio();
    let perdidos = 0;
    const filtrar = (l, f, max) => { const bruto = Array.isArray(l) ? l : [], bons = bruto.map(f).filter(Boolean); perdidos += bruto.length - Math.min(bons.length, max); return bons.slice(0, max); };
    e.lista = semRepetirId(filtrar(x.lista, (i) => limparItem(i, true), LIMITES.lista));
    e.compras = semRepetirId(filtrar(x.compras, (c) => {
      if (!objeto(c) || !dataValida(c.data)) return null;
      const itens = filtrar(c.itens, (i) => limparItem(i, false), LIMITES.itensCompra);
      return itens.length ? { id: typeof c.id === 'string' && /^[a-z0-9]{4,40}$/.test(c.id) ? c.id : novoId(), data: c.data, local: limpo(c.local, 40), itens } : null;
    }, LIMITES.compras));
    if (objeto(x.setores)) e.setores = Object.fromEntries(Object.entries(x.setores).filter(([k, s]) => k && k.length <= 80 && k !== '__proto__' && CODIGOS.includes(s)).slice(0, 2000));
    if (objeto(x.adiados)) e.adiados = Object.fromEntries(Object.entries(x.adiados).filter(([k, d]) => k && k.length <= 80 && k !== '__proto__' && dataValida(d)).slice(0, 2000));
    if (Array.isArray(x.ordem)) { const o = [...new Set(x.ordem.filter((s) => CODIGOS.includes(s)))]; e.ordem = [...o, ...CODIGOS.filter((s) => !o.includes(s))]; }
    if (Number.isInteger(x.limite) && x.limite > 0 && x.limite <= LIMITES.preco) e.limite = x.limite;
    e.comprando = x.comprando === true;
    if (dataValida(x.copiaEm)) e.copiaEm = x.copiaEm;
    return { estado: e, perdidos };
  }
  const paraArquivo = (estado, em) => JSON.stringify({ app: 'lista-do-mercado', versao: 1, em, dados: estado }, null, 1);
  function deArquivo(texto) {
    let x;
    try { x = JSON.parse(texto); } catch { return { ok: false, motivo: 'Esse arquivo não abre como cópia da Lista do mercado. Escolha o arquivo que você baixou aqui, com nome que começa por lista-do-mercado.' }; }
    const v = objeto(x) && x.app === 'lista-do-mercado' ? validar(x.dados) : null;
    if (!v) return { ok: false, motivo: 'Esse arquivo é de outra coisa. Escolha o que você baixou aqui, com nome que começa por lista-do-mercado.' };
    if (!v.estado.lista.length && !v.estado.compras.length) return { ok: false, motivo: 'A cópia está vazia: não tem lista nem compra.' };
    return { ok: true, ...v, em: dataValida(x.em) ? x.em : null };
  }
  /** Junta a cópia ao que já existe. A mesma compra não entra duas vezes. */
  function juntarCopia(atual, copia) {
    const assinatura = (c) => JSON.stringify([c.data, c.local, c.itens]);
    const ids = new Set(atual.compras.map((c) => c.id)), iguais = new Set(atual.compras.map(assinatura));
    const novas = copia.compras.filter((c) => !ids.has(c.id) && !iguais.has(assinatura(c)));
    const doItem = new Set(atual.lista.map((i) => i.id)), tem = new Set(atual.lista.map((i) => chave(i.nome)));
    const itens = copia.lista.filter((i) => !doItem.has(i.id) && !tem.has(chave(i.nome)));
    return { estado: { ...atual, compras: [...atual.compras, ...novas].slice(0, LIMITES.compras), lista: [...atual.lista, ...itens].slice(0, LIMITES.lista), setores: { ...copia.setores, ...atual.setores } }, compras: novas.length, itens: itens.length };
  }
  /** Contrato 'mercado:entrada': [{nome, quantidade, de}]. */
  function lerEntrada(x) {
    if (!Array.isArray(x)) return [];
    return x.slice(0, LIMITES.lista).filter(objeto).map((i) => {
      const nome = limpo(i.nome);
      return nome ? { nome: nomeBonito(nome), ...lerQuantidade(typeof i.quantidade === 'number' ? String(i.quantidade).replace('.', ',') : i.quantidade), de: limpo(i.de, 40) || null } : null;
    }).filter(Boolean);
  }

  const ANTES_DO_LINK = '#lista=1.';
  const paraB64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const deB64 = (s) => new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
  /** Só nome e quantidade viajam: preço, histórico e carrinho ficam. null se não couber. */
  function paraHash(lista) {
    if (!lista.length || lista.length > LIMITES.itensLink) return null;
    const h = ANTES_DO_LINK + paraB64(JSON.stringify(lista.map((i) => (quantidadeTexto(i) ? [i.nome, quantidadeTexto(i)] : [i.nome]))));
    return h.length <= LIMITES.link ? h : null;
  }
  /** null se o endereço não traz lista. */
  function deHash(hash) {
    if (!String(hash).startsWith('#lista=')) return null;
    const ruim = { ok: false, motivo: 'O link da lista chegou incompleto ou não é desta versão. Peça para mandarem de novo.' };
    if (!hash.startsWith(ANTES_DO_LINK) || hash.length > LIMITES.link) return ruim;
    let x;
    try { x = JSON.parse(deB64(hash.slice(ANTES_DO_LINK.length).replace(/%.*$|[^\w-].*$/, ''))); } catch { return ruim; }
    if (!Array.isArray(x) || !x.length || x.length > LIMITES.itensLink || !x.every((l) => Array.isArray(l) && typeof l[0] === 'string')) return ruim;
    const itens = lerEntrada(x.map(([nome, quantidade]) => ({ nome, quantidade, de: null })));
    return itens.length ? { ok: true, itens } : ruim;
  }
  function paraTexto(lista, setores, ordem, link) {
    const l = ['*Lista do mercado*'];
    for (const g of agrupar(lista, setores, ordem)) l.push('', `*${g.nome}*`, ...g.itens.map((i) => { const q = quantidadeTexto(i); return `- ${i.nome}${q ? ` (${q})` : ''}`; }));
    if (link) l.push('', 'Abrir a lista para riscar no celular:', link);
    return l.join('\n');
  }

  // ---- qual compensa ----
  const MEDIDA = { g: ['peso', 0.001, 'kg'], kg: ['peso', 1, 'kg'], ml: ['volume', 0.001, 'L'], l: ['volume', 1, 'L'], un: ['unidade', 1, 'unidade'], m: ['metro', 1, 'metro'] };
  const NOME_MEDIDA = { g: 'g', kg: 'kg', ml: 'ml', l: 'L', un: 'un', m: 'm' };
  /** "500", "1,5 L", "12x30 m". A unidade escrita vence a escolhida no campo. */
  function lerTamanho(texto, u) {
    const s = limpo(texto, 40), m = new RegExp(`^(?:(\\d{1,4})\\s*[x×]\\s*)?(${NUM})\\s*(\\p{L}*)$`, 'iu').exec(s);
    const tam = m ? Base.numero(m[2]) : NaN, vezes = m && m[1] ? Number(m[1]) : 1;
    const dita = m && m[3] ? (/^(m|metros?|mts?)$/i.test(m[3]) ? 'm' : /^(rolos?|folhas?)$/i.test(m[3]) ? 'un' : /^x$/i.test(m[3]) ? null : unidadeDe(m[3])) : u;
    return tam > 0 && tam <= 1e6 && vezes > 0 && Object.hasOwn(MEDIDA, dita || '') ? { vezes, tam, u: dita } : null;
  }
  const tamanhoTexto = (o) => (o.vezes > 1 ? `${o.vezes} x ` : '') + numeroCurto(o.tam) + ' ' + NOME_MEDIDA[o.u];
  /** opcoes: [{preco (centavos), vezes, tam, u, promo: {tipo, leve, pague, pct}}]. */
  function comparar(opcoes) {
    if (opcoes.length < 2) return { ok: false, motivo: 'Preencha pelo menos duas embalagens.' };
    const tipo = MEDIDA[opcoes[0].u][0], outra = opcoes.findIndex((o) => MEDIDA[o.u][0] !== tipo);
    if (outra > 0) return { ok: false, incompativel: outra, motivo: `Não dá para comparar ${tipo} com ${MEDIDA[opcoes[outra].u][0]}. Use a mesma medida nas embalagens.` };
    const l = opcoes.map((o, i) => {
      const p = o.promo || { tipo: 'sem' };
      const levar = p.tipo === 'leve' ? p.leve : p.tipo === 'segunda' ? 2 : 1;
      const gasto = p.tipo === 'leve' ? p.pague * o.preco : p.tipo === 'segunda' ? o.preco + Math.round((o.preco * (100 - p.pct)) / 100) : o.preco;
      const conteudo = o.vezes * o.tam * MEDIDA[o.u][1] * levar;
      return { i, levar, gasto, conteudo, por: gasto / conteudo };
    }).sort((a, b) => a.por - b.por || a.gasto - b.gasto);
    const [a, b] = l, empate = b.por / a.por - 1 < 0.0005, maior = Math.max(...l.map((x) => x.conteudo));
    for (const x of l) x.aMais = Math.round((x.por / a.por - 1) * 100);
    return { ok: true, medida: MEDIDA[opcoes[0].u][2], linhas: l, empate, difPor: b.por - a.por, levando: maior, economia: Math.round((b.por - a.por) * maior) };
  }

  const M = { LIMITES, CODIGOS, NOME_SETOR, DICIONARIO, UNIDADES, limpo, semAcento, chave, setorDe, lerQuantidade, quantidadeTexto, lerItem, lerTexto, nomeBonito, novoId, vazio, juntar, agrupar, conta, baseDe, fatorDe, precoTexto, modoPadrao, somaCarrinho, dias, deDias, dataValida, isoLocal, memoria, precoLembrado, variacao, ritmo, sugestoes, adiarAte, completar, estimar, fecharCompra, totalCompra, desfazer, validar, paraArquivo, deArquivo, juntarCopia, lerEntrada, paraHash, deHash, paraTexto, lerTamanho, tamanhoTexto, comparar };
  if (typeof module !== 'undefined' && module.exports) module.exports = M; else globalThis.Mercado = M;
})();
