/* Orçamento e recibo: contas em centavos, valor por extenso, conferência e texto para WhatsApp. Sem DOM. */
(function () {
  'use strict';
  const Base = typeof require === 'function' ? require('./base/base.js') : globalThis.Base;

  /** Texto em reais para centavos inteiros. NaN se não for dinheiro (letra, negativo, três casas). */
  function centavos(texto) {
    const n = /%/.test(texto) ? NaN : Base.numero(texto), c = Math.round(n * 100); // Base.numero aceita 10%: aqui viraria R$ 10
    return n >= 0 && n < 1e9 && Math.abs(n * 100 - c) < 1e-3 ? c : NaN;
  }
  /** Quantidade em milésimos (2,5 m² = 2500). */
  function milesimos(texto) {
    const n = /[%$]/.test(texto) ? NaN : Base.numero(texto), q = Math.round(n * 1000);
    return n > 0 && n < 1e6 && Math.abs(n * 1000 - q) < 1e-3 ? q : NaN;
  }
  const reais = (c) => Base.moeda(c / 100);
  const vazio = (t) => String(t ?? '').trim() === '';

  const ATE_19 = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
  const DEZENAS = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
  const CENTENAS = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
  const CLASSES = [['', ''], ['mil', 'mil'], ['milhão', 'milhões'], ['bilhão', 'bilhões']];

  function ate999(n) {
    if (n === 100) return 'cem';
    const c = Math.floor(n / 100), r = n % 100, partes = [];
    if (c) partes.push(CENTENAS[c]);
    if (r && r < 20) partes.push(ATE_19[r]);
    else if (r) partes.push(DEZENAS[Math.floor(r / 10)] + (r % 10 ? ' e ' + ATE_19[r % 10] : ''));
    return partes.join(' e ');
  }
  function inteiro(n) {
    if (n === 0) return 'zero';
    const grupos = [];
    for (let classe = 0; n > 0; classe++, n = Math.floor(n / 1000)) if (n % 1000) grupos.unshift({ v: n % 1000, classe });
    return grupos.map(({ v, classe }, i) => {
      const nome = classe === 1 && v === 1 ? 'mil' : ate999(v) + (classe ? ' ' + CLASSES[classe][v === 1 ? 0 : 1] : '');
      // O "e" entre classes só entra antes da última, quando ela é menor que cem ou centena redonda: mil e cem, mil duzentos e trinta.
      const e = i > 0 && i === grupos.length - 1 && (v < 100 || v % 100 === 0);
      return (i ? (e ? ' e ' : ' ') : '') + nome;
    }).join('');
  }
  /** Valor por extenso a partir de centavos inteiros, até 999 bilhões. */
  function extenso(c) {
    if (!Number.isInteger(c) || c < 0 || c >= 1e14) return '';
    const r = Math.floor(c / 100), cent = c % 100, partes = [];
    if (r || !cent) partes.push(inteiro(r) + (r >= 1e6 && r % 1e6 === 0 ? ' de reais' : r === 1 ? ' real' : ' reais'));
    if (cent) partes.push(inteiro(cent) + (cent === 1 ? ' centavo' : ' centavos'));
    return partes.join(' e ');
  }

  function dataValida(iso) {
    const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso ?? '');
    if (!m || m[1] < '2000' || m[1] > '2099') return false; // 26 digitado no campo de data vira o ano 0026
    const d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3]));
    return d.getUTCMonth() === m[2] - 1 && d.getUTCDate() === +m[3];
  }
  const somarDias = (iso, dias) => new Date(Date.parse(iso + 'T00:00:00Z') + dias * 864e5).toISOString().slice(0, 10);
  const dataBr = (iso) => iso.split('-').reverse().join('/');
  const MESES = 'janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro'.split(' ');
  function dataLonga(iso) {
    const [a, m, d] = iso.split('-').map(Number);
    return `${d === 1 ? '1º' : d} de ${MESES[m - 1]} de ${a}`;
  }

  /** Confere CPF (11 números) ou CNPJ (14, inclusive o com letras, de 2026). Vazio passa. Devolve { ok, bonito }. */
  function documento(texto) {
    if (vazio(texto)) return { ok: true, bonito: '' };
    const s = String(texto).toUpperCase().replace(/[^0-9A-Z]/g, '');
    if (/^(.)\1+$/.test(s)) return { ok: false };
    const digito = (corpo, pesos) => { const r = [...corpo].reduce((t, c, i) => t + (c.charCodeAt(0) - 48) * pesos[i], 0) % 11; return r < 2 ? 0 : 11 - r; };
    if (/^\d{11}$/.test(s)) {
      const a = digito(s.slice(0, 9), [10, 9, 8, 7, 6, 5, 4, 3, 2]), b = digito(s.slice(0, 10), [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
      return s.endsWith('' + a + b) ? { ok: true, bonito: s.replace(/(...)(...)(...)(..)/, '$1.$2.$3-$4') } : { ok: false };
    }
    if (/^[0-9A-Z]{12}\d\d$/.test(s)) {
      const p = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2], a = digito(s.slice(0, 12), p), b = digito(s.slice(0, 13), [6, ...p]);
      return s.endsWith('' + a + b) ? { ok: true, bonito: s.replace(/(..)(...)(...)(....)(..)/, '$1.$2.$3/$4-$5') } : { ok: false };
    }
    return { ok: false };
  }
  const ERRO_DOC = 'CPF ou CNPJ não confere. Corrija ou deixe em branco.';

  /** Soma o orçamento. Item em branco é ignorado. Devolve { erros, itens, subtotal, desconto, frete, total }; total null se houver erro. */
  function somar(d) {
    const erros = {}, itens = [];
    d.itens.forEach((it, i) => {
      if (vazio(it.descricao) && vazio(it.preco)) return;
      if (vazio(it.descricao)) erros[`itens.${i}.descricao`] = 'Escreva o que é este item.';
      const q = milesimos(it.qtd), p = centavos(it.preco);
      if (Number.isNaN(q)) erros[`itens.${i}.qtd`] = 'Quantidade maior que zero, como 2 ou 1,5.';
      if (Number.isNaN(p)) erros[`itens.${i}.preco`] = 'Preço como 1.299,90.';
      const total = Math.round((q * p) / 1000);
      itens.push({ i, descricao: String(it.descricao).trim(), qtd: q, preco: p, total });
    });
    if (!itens.length) erros.itens = 'Inclua pelo menos um item.';
    const subtotal = itens.reduce((s, x) => s + x.total, 0);
    let desconto = 0, frete = 0;
    if (!vazio(d.desconto)) {
      const porcento = d.descontoTipo === '%', v = centavos(porcento ? String(d.desconto).replace('%', '') : d.desconto);
      if (porcento && /\$/.test(d.desconto)) erros.desconto = 'O desconto está em %. Para tirar um valor em reais, escolha R$ ao lado.';
      else if (!porcento && /%/.test(d.desconto)) erros.desconto = 'O desconto está em R$. Para tirar uma porcentagem, escolha % ao lado.';
      else if (Number.isNaN(v)) erros.desconto = 'Escreva um número, como 5 ou 50,00.';
      else if (porcento) {
        if (v > 10000) erros.desconto = 'O desconto não pode passar de 100%.';
        else desconto = Math.round((subtotal * v) / 10000);
      } else if (v > subtotal && subtotal >= 0) erros.desconto = 'O desconto é maior que a soma dos itens.';
      else desconto = v;
    }
    if (!vazio(d.frete)) {
      frete = centavos(d.frete);
      if (Number.isNaN(frete)) erros.frete = 'Escreva um valor, como 80,00.';
    }
    const contaRuim = Object.keys(erros).length > 0;
    return { erros, itens, subtotal: contaRuim ? null : subtotal, desconto: contaRuim ? null : desconto, frete: contaRuim ? null : frete, total: contaRuim ? null : subtotal - desconto + frete };
  }

  /** Confere o documento inteiro. pronto = pode imprimir e copiar. */
  function conferir(doc, empresa) {
    const erros = {};
    if (vazio(empresa.nome)) erros['empresa.nome'] = 'Escreva o nome da empresa ou o seu.';
    if (!documento(empresa.documento).ok) erros['empresa.documento'] = ERRO_DOC;
    if (vazio(doc.cliente)) erros.cliente = doc.tipo === 'recibo' ? 'Escreva quem pagou.' : 'Escreva o nome do cliente.';
    if (!documento(doc.clienteDoc).ok) erros.clienteDoc = ERRO_DOC;
    if (!/^\d{1,8}$/.test(String(doc.numero).trim()) || Number(doc.numero) < 1) erros.numero = 'Use só números, a partir de 1.';
    if (!dataValida(doc.data)) erros.data = 'Confira a data. O ano leva quatro números, como 2026.';
    let conta = null, valor = null, validade = '';
    if (doc.tipo === 'recibo') {
      valor = centavos(doc.valor);
      if (vazio(doc.valor)) erros.valor = 'Escreva o valor recebido.';
      else if (Number.isNaN(valor)) erros.valor = 'Escreva o valor como 1.299,90.';
      else if (valor === 0) erros.valor = 'O valor precisa ser maior que zero.';
      if (erros.valor) valor = null;
      if (vazio(doc.referente)) erros.referente = 'Escreva a que se refere o pagamento.';
    } else {
      conta = somar(doc);
      Object.assign(erros, conta.erros);
      if (!vazio(doc.validade)) {
        if (!/^\s*\d{1,3}\s*$/.test(doc.validade) || Number(doc.validade) < 1) erros.validade = 'Use de 1 a 999 dias.';
        else if (!erros.data) validade = somarDias(doc.data, Number(doc.validade));
      }
    }
    return { erros, conta, valor, validade, extenso: valor ? extenso(valor) : '', pronto: Object.keys(erros).length === 0 };
  }

  const numeroBonito = (n) => String(Number(n)).padStart(4, '0');
  const qtdBonita = (q) => (q / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 3 });
  /** Próximo número da sequência: nunca repete, mesmo se o último documento foi excluído. */
  const proximo = (docs, tipo, ultimo = 0) => Math.max(ultimo || 0, 0, ...docs.filter((d) => d.tipo === tipo).map((d) => Number(d.numero) || 0)) + 1;

  /** Pessoa física (CPF) recebe no singular; empresa, no plural. */
  const recebi = (empresa) => (documento(empresa.documento).bonito?.length === 14 ? 'Recebi' : 'Recebemos');

  function textoWhatsapp(doc, empresa) {
    const r = conferir(doc, empresa);
    if (!r.pronto) return '';
    const l = [];
    if (doc.tipo === 'recibo') {
      l.push(`*Recibo nº ${numeroBonito(doc.numero)}*`, empresa.nome.trim(), '', `${recebi(empresa)} de ${doc.cliente.trim()} o valor de *${reais(r.valor)}* (${r.extenso}).`, `Referente a: ${doc.referente.trim()}`);
      if (!vazio(doc.pagamento)) l.push(`Forma de pagamento: ${doc.pagamento.trim()}`);
      l.push(`Data: ${dataBr(doc.data)}`);
    } else {
      const c = r.conta;
      l.push(`*Orçamento nº ${numeroBonito(doc.numero)}*`, empresa.nome.trim(), `Para: ${doc.cliente.trim()}`, '');
      for (const i of c.itens) l.push(`• ${qtdBonita(i.qtd)} x ${i.descricao}: ${reais(i.total)}`);
      l.push('');
      if (c.desconto || c.frete) l.push(`Soma dos itens: ${reais(c.subtotal)}`);
      if (c.desconto) l.push(`Desconto: ${reais(-c.desconto)}`);
      if (c.frete) l.push(`Frete: ${reais(c.frete)}`);
      l.push(`*Total: ${reais(c.total)}*`);
      if (!vazio(doc.condicoes)) l.push('', doc.condicoes.trim());
      if (r.validade) l.push('', `Válido até ${dataBr(r.validade)}.`);
    }
    l.push('', '_Não é nota fiscal._');
    return l.join('\n');
  }

  const CAMPOS_DOC = ['cliente', 'clienteDoc', 'clienteContato', 'data', 'validade', 'desconto', 'descontoTipo', 'frete', 'condicoes', 'valor', 'referente', 'pagamento', 'cidade', 'assina'];
  const CAMPOS_EMPRESA = ['nome', 'documento', 'telefone', 'endereco', 'cor', 'logo'];
  /** Aceita só cópia feita aqui: tipos conferidos campo a campo, logo só como imagem embutida. Lança Error com texto para a tela. */
  function lerCopia(texto) {
    let c;
    try { c = JSON.parse(texto); } catch { throw new Error('Este arquivo não é uma cópia desta ferramenta.'); }
    if (!c || c.ferramenta !== 'orcamento-e-recibo' || !Array.isArray(c.docs) || typeof c.empresa !== 'object' || !c.empresa) throw new Error('Este arquivo não é uma cópia desta ferramenta.');
    if (c.docs.length > 5000) throw new Error('O arquivo tem documentos demais.');
    const txt = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, 4000) : '');
    const empresa = Object.fromEntries(CAMPOS_EMPRESA.map((k) => [k, k === 'logo' ? (typeof c.empresa.logo === 'string' && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(c.empresa.logo) ? c.empresa.logo : '') : txt(c.empresa[k])]));
    if (!/^#[0-9a-f]{6}$/i.test(empresa.cor)) empresa.cor = '#0a5c63';
    const docs = c.docs.map((d, i) => {
      if (!d || !['orcamento', 'recibo'].includes(d.tipo)) throw new Error(`O documento ${i + 1} do arquivo está com defeito. Nada foi alterado.`);
      const itens = Array.isArray(d.itens) ? d.itens.slice(0, 500).map((x) => ({ descricao: txt(x?.descricao), qtd: txt(x?.qtd), preco: txt(x?.preco) })) : [];
      return { ...Object.fromEntries(CAMPOS_DOC.map((k) => [k, txt(d[k])])), tipo: d.tipo, descontoTipo: d.descontoTipo === '%' ? '%' : 'R$', numero: txt(d.numero), vias: d.vias !== false, itens: itens.length ? itens : [{ descricao: '', qtd: '1', preco: '' }] };
    });
    const ultimo = {};
    for (const t of ['orcamento', 'recibo']) ultimo[t] = Number.isInteger(c.ultimo?.[t]) && c.ultimo[t] >= 0 && c.ultimo[t] < 1e8 ? c.ultimo[t] : 0;
    return { empresa, docs, ultimo };
  }

  const X = { centavos, milesimos, reais, extenso, dataValida, somarDias, dataBr, dataLonga, documento, somar, conferir, numeroBonito, qtdBonita, proximo, recebi, textoWhatsapp, lerCopia };
  if (typeof module !== 'undefined' && module.exports) module.exports = X; else globalThis.Orcamento = X;
})();
