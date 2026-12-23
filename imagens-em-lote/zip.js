/* ZIP sem compressão (PNG, JPG e WebP já vêm comprimidos). Mesma cópia em carrossel e imagens-em-lote. */
(function (raiz) {
  'use strict';
  const tabela = new Uint32Array(256).map((_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n;
  });
  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = tabela[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  /** Repetido ganha -2, -3... O Windows não diferencia maiúscula. */
  function nomesUnicos(nomes) {
    const usados = new Set();
    return nomes.map((nome) => {
      const ponto = nome.lastIndexOf('.'), corte = ponto > 0 ? ponto : nome.length;
      let livre = nome;
      for (let n = 2; usados.has(livre.toLowerCase()); n++) livre = nome.slice(0, corte) + '-' + n + nome.slice(corte);
      usados.add(livre.toLowerCase());
      return livre;
    });
  }

  /**
   * arquivos: [{ nome, crc, tamanho, conteudo }]. O conteúdo não é lido aqui: pode ser Blob ou bytes.
   * Devolve as partes na ordem, prontas para new Blob(partes). Assim lote grande não precisa caber todo na memória.
   */
  function montar(arquivos, quando = new Date()) {
    if (arquivos.length > 65535) throw new Error('Um ZIP leva no máximo 65.535 arquivos.');
    const hora = (quando.getHours() << 11) | (quando.getMinutes() << 5) | (quando.getSeconds() >> 1);
    const dia = (Math.max(0, quando.getFullYear() - 1980) << 9) | ((quando.getMonth() + 1) << 5) | quando.getDate();
    const nomes = nomesUnicos(arquivos.map((a) => a.nome));
    const partes = [], indice = [];
    let posicao = 0, tamanhoIndice = 0;
    arquivos.forEach((a, i) => {
      const nome = new TextEncoder().encode(nomes[i]);
      const comum = (v, p) => {
        v.setUint16(p, 20, true); // versão para abrir
        v.setUint16(p + 2, 0x0800, true); // nome em UTF-8
        v.setUint16(p + 4, 0, true); // sem compressão
        v.setUint16(p + 6, hora, true);
        v.setUint16(p + 8, dia, true);
        v.setUint32(p + 10, a.crc, true);
        v.setUint32(p + 14, a.tamanho, true);
        v.setUint32(p + 18, a.tamanho, true);
        v.setUint16(p + 22, nome.length, true);
      };
      const local = new Uint8Array(30 + nome.length), l = new DataView(local.buffer);
      l.setUint32(0, 0x04034b50, true);
      comum(l, 4);
      local.set(nome, 30);
      const ficha = new Uint8Array(46 + nome.length), f = new DataView(ficha.buffer);
      f.setUint32(0, 0x02014b50, true);
      f.setUint16(4, 20, true);
      comum(f, 6);
      f.setUint32(42, posicao, true);
      ficha.set(nome, 46);
      partes.push(local, a.conteudo);
      indice.push(ficha);
      posicao += local.length + a.tamanho;
      tamanhoIndice += ficha.length;
      if (posicao + tamanhoIndice > 0xfffffff0) throw new Error('O ZIP passou de 4 GB. Baixe em duas partes.');
    });
    const fim = new Uint8Array(22), e = new DataView(fim.buffer);
    e.setUint32(0, 0x06054b50, true);
    e.setUint16(8, arquivos.length, true);
    e.setUint16(10, arquivos.length, true);
    e.setUint32(12, tamanhoIndice, true);
    e.setUint32(16, posicao, true);
    return [...partes, ...indice, fim];
  }

  const Zip = { crc32, nomesUnicos, montar };
  if (typeof module !== 'undefined' && module.exports) module.exports = Zip;
  else raiz.Zip = Zip;
})(typeof globalThis !== 'undefined' ? globalThis : this);
