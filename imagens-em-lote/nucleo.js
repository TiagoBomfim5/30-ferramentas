/* Imagens em lote: regras puras. Lê o cabeçalho dos arquivos, calcula corte e tamanho, monta nomes. */
(function (raiz) {
  'use strict';
  const Base = typeof require === 'function' ? require('./base/base.js') : raiz.Base;
  const LIMITES = { fotos: 300, megapixels: 100, arquivo: 80 * 1048576, resultado: 1500 * 1048576 };
  const FORMATOS = {
    reduzir: { nome: 'Só reduzir', modo: 'reduzir' },
    feed: { nome: 'Feed 3:4', l: 1080, a: 1440, modo: 'cortar' },
    story: { nome: 'Story 9:16', l: 1080, a: 1920, modo: 'cortar' },
    quadrado: { nome: 'Quadrado', l: 1080, a: 1080, modo: 'cortar' },
    status: { nome: 'Status leve', l: 720, a: 1280, modo: 'cortar' },
    catalogo: { nome: 'Catálogo', l: 1080, a: 1080, modo: 'encaixar' },
  };
  const TIPOS = { jpg: 'image/jpeg', webp: 'image/webp', png: 'image/png' };

  // ---------- cabeçalho do arquivo ----------
  const letras = (b, i, n) => String.fromCharCode(...b.subarray(i, i + n));
  /** Bloco TIFF do EXIF: orientação (1 a 8) e se há coordenada de GPS. Nunca lê fora do bloco. */
  function lerTiff(b) {
    const r = { orientacao: 1, gps: false };
    if (b.length < 8) return r;
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), ordem = letras(b, 0, 2);
    if (ordem !== 'II' && ordem !== 'MM') return r;
    const le = ordem === 'II';
    const entradas = (ini) => {
      if (ini < 8 || ini + 2 > b.length) return [];
      const n = Math.min(v.getUint16(ini, le), Math.floor((b.length - ini - 2) / 12));
      return Array.from({ length: n }, (_, i) => ini + 2 + i * 12);
    };
    for (const p of entradas(v.getUint32(4, le))) {
      const marca = v.getUint16(p, le);
      if (marca === 0x0112) { const o = v.getUint16(p + 8, le); if (o >= 1 && o <= 8) r.orientacao = o; }
      if (marca === 0x8825) r.gps = entradas(v.getUint32(p + 8, le)).some((q) => [2, 4].includes(v.getUint16(q, le)));
    }
    return r;
  }
  const temGpsNoXmp = (b) => /GPSLatitude|GPSLongitude/.test(new TextDecoder('latin1').decode(b));

  /** Diz o que o arquivo é pelo conteúdo, não pelo nome. largura e altura são as gravadas, antes de girar. */
  function reconhecer(b) {
    const r = { tipo: null, largura: 0, altura: 0, orientacao: 1, gps: false, extras: false };
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    const exif = (t) => { Object.assign(r, { ...lerTiff(t), gps: r.gps || lerTiff(t).gps, extras: true }); };
    if (b.length < 12) return r;
    if (b[0] === 0xff && b[1] === 0xd8) {
      r.tipo = 'jpeg';
      for (let p = 2; p + 4 <= b.length && b[p] === 0xff; ) {
        const m = b[p + 1];
        if (m === 0xff) { p++; continue; }
        if (m === 0xda || m === 0xd9) break;
        const n = v.getUint16(p + 2), corpo = b.subarray(p + 4, p + 2 + n);
        if (n < 2) break;
        if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m) && corpo.length >= 5) { r.altura = v.getUint16(p + 5); r.largura = v.getUint16(p + 7); }
        if (m === 0xe1) {
          if (letras(corpo, 0, 4) === 'Exif') exif(corpo.subarray(6));
          else { r.extras = true; r.gps ||= temGpsNoXmp(corpo); }
        }
        p += 2 + n;
      }
    } else if (letras(b, 1, 3) === 'PNG' && b.length > 24) {
      r.tipo = 'png';
      r.largura = v.getUint32(16);
      r.altura = v.getUint32(20);
      for (let p = 8; p + 12 <= b.length; ) {
        const n = v.getUint32(p), t = letras(b, p + 4, 4), corpo = b.subarray(p + 8, p + 8 + n);
        if (t === 'eXIf') exif(corpo);
        if (t === 'iTXt' || t === 'tEXt') { r.extras = true; r.gps ||= temGpsNoXmp(corpo); }
        p += 12 + n;
      }
    } else if (letras(b, 0, 4) === 'RIFF' && letras(b, 8, 4) === 'WEBP') {
      r.tipo = 'webp';
      for (let p = 12; p + 8 <= b.length; ) {
        const t = letras(b, p, 4), n = v.getUint32(p + 4, true), c = p + 8, corpo = b.subarray(c, c + n);
        if (t === 'VP8X' && corpo.length >= 10) { r.largura = 1 + (corpo[4] | (corpo[5] << 8) | (corpo[6] << 16)); r.altura = 1 + (corpo[7] | (corpo[8] << 8) | (corpo[9] << 16)); }
        if (t === 'VP8 ' && !r.largura && corpo.length >= 10) { r.largura = v.getUint16(c + 6, true) & 0x3fff; r.altura = v.getUint16(c + 8, true) & 0x3fff; }
        if (t === 'VP8L' && !r.largura && corpo.length >= 5) { const x = v.getUint32(c + 1, true); r.largura = (x & 0x3fff) + 1; r.altura = ((x >>> 14) & 0x3fff) + 1; }
        if (t === 'EXIF') exif(letras(corpo, 0, 4) === 'Exif' ? corpo.subarray(6) : corpo);
        if (t === 'XMP ') { r.extras = true; r.gps ||= temGpsNoXmp(corpo); }
        p = c + n + (n & 1);
      }
    } else if (letras(b, 0, 3) === 'GIF') {
      r.tipo = 'gif';
      r.largura = v.getUint16(6, true);
      r.altura = v.getUint16(8, true);
    } else if (letras(b, 4, 4) === 'ftyp') {
      const marcas = letras(b, 8, Math.min(40, v.getUint32(0) - 8, b.length - 8));
      r.tipo = /avi[fs]/.test(marcas) ? 'avif' : /hei|hev|mif1|msf1/.test(marcas) ? 'heic' : null;
    } else if (letras(b, 0, 2) === 'BM') r.tipo = 'bmp';
    return r;
  }

  // ---------- corte e tamanho ----------
  /**
   * Onde cortar na foto (sx, sy, sw, sh), tamanho da saída (l, a) e onde desenhar nela (dx, dy, dw, dh).
   * Foto menor que o pedido não é esticada: sai menor, na mesma proporção, com pequena = true. Com aumentar, estica e também avisa.
   */
  function planejar(w, h, op) {
    const foco = op.foco || { x: 0.5, y: 0.5 };
    if (op.modo === 'reduzir') {
      const pedido = op.lado / Math.max(w, h), k = op.aumentar ? pedido : Math.min(1, pedido);
      const l = Math.max(1, Math.round(w * k)), a = Math.max(1, Math.round(h * k));
      return { l, a, sx: 0, sy: 0, sw: w, sh: h, dx: 0, dy: 0, dw: l, dh: a, pequena: pedido > 1 };
    }
    const cortar = op.modo === 'cortar', k = (cortar ? Math.max : Math.min)(op.l / w, op.a / h);
    const pequena = k > 1, reduz = pequena && !op.aumentar ? 1 / k : 1;
    const l = Math.max(1, Math.round(op.l * reduz)), a = Math.max(1, Math.round(op.a * reduz)), z = k * reduz;
    if (cortar) {
      const sw = Math.min(w, l / z), sh = Math.min(h, a / z);
      const prender = (v, max) => Math.min(Math.max(0, v), max);
      return { l, a, sx: prender(foco.x * w - sw / 2, w - sw), sy: prender(foco.y * h - sh / 2, h - sh), sw, sh, dx: 0, dy: 0, dw: l, dh: a, pequena };
    }
    const dw = Math.min(l, Math.round(w * z)), dh = Math.min(a, Math.round(h * z));
    return { l, a, sx: 0, sy: 0, sw: w, sh: h, dx: Math.round((l - dw) / 2), dy: Math.round((a - dh) / 2), dw, dh, pequena };
  }
  /** Canto da marca. pos em duas letras: c/m/b (cima, meio, baixo) e e/c/d (esquerda, centro, direita). */
  function lugarDaMarca(l, a, w, h, pos) {
    const m = Math.round(Math.min(l, a) * 0.035);
    return { x: { e: m, c: (l - w) / 2, d: l - w - m }[pos[1]], y: { c: m, m: (a - h) / 2, b: a - h - m }[pos[0]] };
  }

  // ---------- nomes e números ----------
  function nomeSaida(original, i, total, op) {
    if (op.manterNome) return Base.nomeArquivo(original.replace(/\.[^.]+$/, ''), 'foto') + '.' + op.tipo;
    const casas = Math.max(2, String(op.comeco + total - 1).length);
    return `${Base.nomeArquivo(op.prefixo, 'foto')}-${String(op.comeco + i).padStart(casas, '0')}.${op.tipo}`;
  }
  function peso(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return Math.round(bytes / 1024) + ' KB';
    return Base.decimal(bytes / 1048576, 1) + ' MB';
  }
  /** Quanto encolheu, em % inteira. Negativo = cresceu. Nunca arredonda para 100. */
  function reducao(antes, depois) {
    if (!antes) return 0;
    const p = Math.round((1 - depois / antes) * 100);
    return p >= 100 && depois > 0 ? 99 : p;
  }
  /** Motivo para recusar antes de abrir, ou null. */
  function recusar(info, tamanho) {
    if (tamanho > LIMITES.arquivo) return `Tem ${peso(tamanho)}. O limite é ${peso(LIMITES.arquivo)} por foto, para não travar o navegador.`;
    const mp = (info.largura * info.altura) / 1e6;
    if (mp > LIMITES.megapixels) return `Tem ${Math.round(mp)} megapixels. O limite é ${LIMITES.megapixels}, para não faltar memória.`;
    if (!info.tipo) return 'Não é uma foto que eu conheça. Use JPG, PNG ou WebP.';
    return null;
  }

  const X = { LIMITES, FORMATOS, TIPOS, lerTiff, reconhecer, planejar, lugarDaMarca, nomeSaida, peso, reducao, recusar };
  if (typeof module !== 'undefined' && module.exports) module.exports = X;
  else raiz.Lote = X;
})(typeof globalThis !== 'undefined' ? globalThis : this);
