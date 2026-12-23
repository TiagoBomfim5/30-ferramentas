/*
 * Gerador de PIX estático (BR Code) para uso interno da loja.
 * Baseado em thalesog/pix-utils (MIT, Copyright (c) 2022 Thales Ogliari), commit 955a2a8.
 * O que mudou em relação ao original está em AUDITORIA.md.
 * Roda no navegador (window.PixLoja) e no Node (require), sem dependência e sem rede.
 */
(function (raiz, fabrica) {
  const api = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.PixLoja = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const GUI = 'br.gov.bcb.pix';
  const LIMITE_CAMPO = 99;
  const LIMITE_CENTAVOS = 999999999999; // o campo 54 aceita 13 caracteres: 9999999999.99

  class ErroPix extends Error {
    constructor(campo, mensagem) {
      super(mensagem);
      this.name = 'ErroPix';
      this.campo = campo;
    }
  }

  // CRC-16/CCITT-FALSE: polinômio 0x1021, início 0xFFFF, como pede o Manual do BR Code.
  function crc16(texto) {
    let crc = 0xffff;
    for (const byte of new TextEncoder().encode(texto)) {
      crc ^= byte << 8;
      for (let i = 0; i < 8; i++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
    return crc.toString(16).toUpperCase().padStart(4, '0');
  }

  // Sem acento e só com caracteres que todo aplicativo de banco lê.
  function limparTexto(texto) {
    return String(texto ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\x20-\x7e]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  const soDigitos = (v) => String(v).replace(/\D/g, '');

  function cpfValido(v) {
    if (!/^\d{11}$/.test(v) || /^(\d)\1{10}$/.test(v)) return false;
    for (const n of [9, 10]) {
      let soma = 0;
      for (let i = 0; i < n; i++) soma += Number(v[i]) * (n + 1 - i);
      if (((soma * 10) % 11) % 10 !== Number(v[n])) return false;
    }
    return true;
  }

  // Vale para o CNPJ só de números e para o alfanumérico (valor do caractere = código ASCII - 48).
  function cnpjValido(v) {
    if (!/^[0-9A-Z]{12}\d{2}$/.test(v) || /^(\d)\1{13}$/.test(v)) return false;
    for (const n of [12, 13]) {
      let soma = 0;
      let peso = n - 7;
      for (let i = 0; i < n; i++) {
        soma += (v.charCodeAt(i) - 48) * peso;
        peso = peso === 2 ? 9 : peso - 1;
      }
      const resto = soma % 11;
      if ((resto < 2 ? 0 : 11 - resto) !== Number(v[n])) return false;
    }
    return true;
  }

  // O tipo é sempre informado: 11 números podem ser CPF ou celular, e adivinhar mandaria dinheiro para outra pessoa.
  function normalizarChave(tipo, valor) {
    const bruto = String(valor ?? '').trim();
    if (!bruto) throw new ErroPix('chave', 'Informe a chave PIX.');
    if (tipo === 'cpf') {
      const v = soDigitos(bruto);
      if (!cpfValido(v)) throw new ErroPix('chave', 'CPF inválido. Confira os números.');
      return v;
    }
    if (tipo === 'cnpj') {
      const v = bruto.toUpperCase().replace(/[.\-/\s]/g, '');
      if (!cnpjValido(v)) throw new ErroPix('chave', 'CNPJ inválido. Confira os caracteres.');
      return v;
    }
    if (tipo === 'celular') {
      let v = soDigitos(bruto);
      if (v.length === 13 && v.startsWith('55')) v = v.slice(2);
      if (!/^[1-9][1-9]9\d{8}$/.test(v)) throw new ErroPix('chave', 'Celular inválido. Use DDD e os 9 números, começando com 9.');
      return '+55' + v;
    }
    if (tipo === 'email') {
      const v = bruto.toLowerCase();
      if (v.length > 77 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || /[^\x21-\x7e]/.test(v)) throw new ErroPix('chave', 'E-mail inválido.');
      return v;
    }
    if (tipo === 'aleatoria') {
      const v = bruto.toLowerCase();
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v)) throw new ErroPix('chave', 'Chave aleatória inválida. Copie de novo do aplicativo do banco.');
      return v;
    }
    throw new ErroPix('tipo', 'Escolha o tipo da chave.');
  }

  // Aceita 1.299,90 / 1299,90 / 1299 / R$ 89,9. Recusa o que for ambíguo, como 1.299.
  function paraCentavos(texto) {
    const v = String(texto ?? '').replace(/R\$/i, '').trim();
    if (!v) throw new ErroPix('valor', 'Informe o valor.');
    const m = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/.exec(v);
    if (!m) throw new ErroPix('valor', 'Valor inválido. Escreva como 1.299,90.');
    if (m[1].includes('.') && m[2] === undefined) throw new ErroPix('valor', 'Escreva também os centavos, como ' + v + ',00, para não confundir ponto com vírgula.');
    const centavos = Number(m[1].replace(/\./g, '')) * 100 + Number((m[2] || '').padEnd(2, '0'));
    conferirCentavos(centavos);
    return centavos;
  }

  function conferirCentavos(c) {
    if (!Number.isSafeInteger(c) || c < 1) throw new ErroPix('valor', 'O valor precisa ser de pelo menos R$ 0,01.');
    if (c > LIMITE_CENTAVOS) throw new ErroPix('valor', 'Valor alto demais para um PIX estático.');
  }

  const textoCentavos = (c) => Math.floor(c / 100) + '.' + String(c % 100).padStart(2, '0');

  function campo(id, valor) {
    if (valor.length > LIMITE_CAMPO) throw new ErroPix('codigo', 'Um campo passou de 99 caracteres e quebraria o código.');
    return id + String(valor.length).padStart(2, '0') + valor;
  }

  // Quantos caracteres sobram para a descrição: os quatro campos da conta dividem 99.
  const limiteDescricao = (chave) => Math.max(0, LIMITE_CAMPO - campo('00', GUI).length - campo('01', chave).length - 4);

  /**
   * centavos: inteiro. Para um PIX sem valor (o cliente digita), passe centavos: null e valorAberto: true.
   */
  function gerarPix({ tipo, chave, nome, cidade, centavos = null, valorAberto = false, pedido = '', descricao = '' }) {
    const chaveOk = normalizarChave(tipo, chave);
    const nomeOk = limparTexto(nome);
    const cidadeOk = limparTexto(cidade);
    if (!nomeOk) throw new ErroPix('nome', 'Informe o nome de quem recebe.');
    if (nomeOk.length > 25) throw new ErroPix('nome', 'O nome pode ter até 25 letras. Tem ' + nomeOk.length + '.');
    if (!cidadeOk) throw new ErroPix('cidade', 'Informe a cidade.');
    if (cidadeOk.length > 15) throw new ErroPix('cidade', 'A cidade pode ter até 15 letras. Tem ' + cidadeOk.length + '. Abrevie.');
    if (centavos === null || centavos === undefined) {
      if (!valorAberto) throw new ErroPix('valor', 'Informe o valor ou marque que o cliente vai digitar.');
    } else conferirCentavos(centavos);
    const pedidoOk = String(pedido ?? '').trim() || '***';
    if (pedidoOk !== '***' && !/^[A-Za-z0-9]{1,25}$/.test(pedidoOk)) throw new ErroPix('pedido', 'O identificador aceita só letras sem acento e números, até 25.');
    const descricaoOk = limparTexto(descricao);
    const limite = limiteDescricao(chaveOk);
    if (descricaoOk.length > limite) throw new ErroPix('descricao', 'Com esta chave, a descrição pode ter até ' + limite + ' letras. Tem ' + descricaoOk.length + '.');

    const conta = campo('00', GUI) + campo('01', chaveOk) + (descricaoOk ? campo('02', descricaoOk) : '');
    const semCrc =
      campo('00', '01') +
      campo('26', conta) +
      campo('52', '0000') +
      campo('53', '986') +
      (centavos == null ? '' : campo('54', textoCentavos(centavos))) +
      campo('58', 'BR') +
      campo('59', nomeOk) +
      campo('60', cidadeOk) +
      campo('62', campo('05', pedidoOk)) +
      '6304';
    const codigo = semCrc + crc16(semCrc);

    // Lê de volta antes de entregar: o que será pago tem de ser o que foi pedido.
    const lido = lerPix(codigo);
    if (lido.chave !== chaveOk || lido.centavos !== (centavos ?? null) || lido.nome !== nomeOk || lido.pedido !== pedidoOk) throw new ErroPix('codigo', 'O código gerado não conferiu na releitura. Não use.');
    return { codigo, ...lido };
  }

  function lerCampos(texto) {
    const campos = new Map();
    let i = 0;
    while (i < texto.length) {
      const id = texto.slice(i, i + 2);
      const tam = texto.slice(i + 2, i + 4);
      const valor = texto.slice(i + 4, i + 4 + Number(tam));
      if (!/^\d{2}$/.test(id) || !/^\d{2}$/.test(tam) || valor.length !== Number(tam) || campos.has(id)) throw new ErroPix('codigo', 'Código PIX malformado.');
      campos.set(id, valor);
      i += 4 + Number(tam);
    }
    return campos;
  }

  function lerPix(codigo) {
    const c = String(codigo ?? '').trim();
    if (!/6304[0-9A-Fa-f]{4}$/.test(c)) throw new ErroPix('codigo', 'Isto não parece um código PIX completo.');
    if (crc16(c.slice(0, -4)) !== c.slice(-4).toUpperCase()) throw new ErroPix('codigo', 'O código está incompleto ou foi alterado (verificação não confere).');
    const campos = lerCampos(c);
    let conta = null;
    for (let id = 26; id <= 51 && !conta; id++) {
      const bruto = campos.get(String(id));
      if (!bruto) continue;
      let sub;
      try { sub = lerCampos(bruto); } catch { continue; } // modelo de outro arranjo de pagamento
      if ((sub.get('00') || '').toLowerCase() === GUI) conta = sub;
    }
    if (!conta) throw new ErroPix('codigo', 'O código é de pagamento, mas não é PIX.');
    const valor = campos.get('54');
    if (valor !== undefined && !/^\d{1,10}(\.\d{1,2})?$/.test(valor)) throw new ErroPix('codigo', 'O valor dentro do código é inválido.');
    const [reais, cents = ''] = (valor || '').split('.');
    return {
      dinamico: conta.has('25'),
      chave: conta.get('01') || null,
      descricao: conta.get('02') || '',
      endereco: conta.get('25') || null,
      centavos: valor === undefined ? null : Number(reais) * 100 + Number(cents.padEnd(2, '0')),
      nome: campos.get('59') || '',
      cidade: campos.get('60') || '',
      pedido: campos.has('62') ? lerCampos(campos.get('62')).get('05') || '***' : '***',
    };
  }

  // Lote: uma cobrança por linha, "pedido;valor;descrição". Aceita também tabulação (colado do Excel).
  function lerLote(texto) {
    const itens = [];
    const erros = [];
    const vistos = new Map();
    String(texto ?? '').split(/\r?\n/).forEach((linha, i) => {
      if (!linha.trim()) return;
      const [pedido = '', valor = '', ...resto] = linha.split(linha.includes('\t') ? '\t' : ';').map((p) => p.trim());
      if (i === 0 && /^(pedido|identificador)$/i.test(pedido) && !/\d/.test(valor)) return; // cabeçalho
      try {
        const item = { linha: i + 1, pedido, centavos: paraCentavos(valor), descricao: resto.join(' ') };
        if (pedido && vistos.has(pedido)) throw new ErroPix('pedido', 'Identificador repetido (já está na linha ' + vistos.get(pedido) + ').');
        if (pedido) vistos.set(pedido, i + 1);
        itens.push(item);
      } catch (e) {
        erros.push({ linha: i + 1, mensagem: e.message });
      }
    });
    return { itens, erros };
  }

  const reais = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  return { ErroPix, crc16, cpfValido, cnpjValido, normalizarChave, paraCentavos, limiteDescricao, gerarPix, lerPix, lerLote, reais, limparTexto };
});
